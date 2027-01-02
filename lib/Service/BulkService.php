<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\App\IAppManager;
use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\Node;
use OCP\IConfig;
use OCP\IDBConnection;
use Psr\Log\LoggerInterface;

/**
 * Many entries at once (1.3.5.13, Jo): what the selection in the list asks for – deleting files, folders and mails together,
 * and changing their properties.
 *
 * THE RULES – each with its check in tests/nc_bulk.php (a real Nextcloud), 7 in tests/server/bulk_mail.php:
 *  1. One request for many entries, never one per entry: on Jo's server every request costs seconds. It stops after a while
 *     (BUDGET) and says what is left; the app asks again with the rest. So no request runs into the web server's time limit,
 *     and the app can say how far it is.
 *  2. One entry that cannot be deleted never holds up the others: it comes back with the reason.
 *  3. Gone already (deleted elsewhere, or with a folder of the same selection) counts as deleted.
 *  4. Only what is the user's own. A file or folder shared by someone else is never touched.
 *  5. A full folder goes with all that is in it – the app has asked before, with the number of files (look()). With something
 *     private inside while the private area is locked it stays: nobody would know what goes with it.
 *  6. Files go one after the other through Nextcloud (trash bin, versions, shares): never in one database transaction of ours –
 *     broken off in the middle, the files would be moved on the disk and still stand in the database.
 *  7. Mails of one account go over one connection (MailService::trashMany), not one sign-in each.
 *  8. Properties: only what was changed is written, everything else of an entry stays (change()). A folder stands for the files in it,
 *     all levels – which ones is worked out once (gather()) and told to the app, so that exactly those are changed that were counted.
 *  9. Properties are our own tables: BATCH entries are one commit (OneCommit).
 */
class BulkService {
	private const BATCH = 100;
	private const MANY = 20000;   // entries a selection may stand for, with those in its folders

	private const BUDGET = 15.0;   // seconds one request goes on for

	public function __construct(
		private IDBConnection $db,
		private IRootFolder $root,
		private MailService $mail,
		private PrivacyService $privacy,
		private IAppManager $apps,
		private IndexStore $store,
		private ClassService $class,
		private BinderService $binders,
		private IConfig $config,
		private LoggerInterface $logger,
	) {
	}

	/**
	 * Before deleting: how many files are in these folders, and whether Nextcloud has a trash bin at all.
	 * @param list<string> $folders
	 * @return array{trash: bool, files: array<string, int>}
	 */
	public function look(string $uid, array $folders): array {
		$files = [];
		$home = $this->root->getUserFolder($uid);
		foreach (array_slice($folders, 0, 2000) as $p) {
			try {
				$n = $home->get(ltrim((string)$p, '/'));
				$files[(string)$p] = $n instanceof Folder ? $this->filesIn($n) : 0;
			} catch (\Throwable $e) {
				$files[(string)$p] = 0;
			}
		}
		return ['trash' => $this->apps->isEnabledForUser('files_trashbin'), 'files' => $files];
	}

	/**
	 * Deletes them until the time is up.
	 * @param array<mixed> $items list of {k: the app's name for it, id, path, folder?: bool}
	 * @return array{done: list<string>, failed: list<array{k: string, why: string}>, left: int}
	 */
	public function delete(string $uid, array $items, float $budget = self::BUDGET): array {
		$end = microtime(true) + $budget;
		$items = array_values(array_filter(array_slice($items, 0, 2000), 'is_array'));
		$done = [];
		$failed = [];
		$seen = 0;
		$mails = [];
		foreach ($items as $it) {
			if (MailService::isMail((int)($it['id'] ?? 0))) {
				$mails[(int)$it['id']] = (string)($it['k'] ?? '');
			}
		}
		if ($mails !== []) {
			$r = $this->mail->trashMany($uid, array_keys($mails), $end);
			foreach ($r['done'] as $id) {
				$done[] = $mails[$id];
			}
			foreach ($r['failed'] as $id => $why) {
				$failed[] = ['k' => $mails[$id], 'why' => $why];
			}
		}
		$locked = $this->privacy->hides($uid);
		$below = [];
		foreach ($items as $it) {
			if (MailService::isMail((int)($it['id'] ?? 0))) {
				continue;
			}
			if ($seen > 0 && microtime(true) > $end) {
				break;   // rule 1 – but at least one each time, so it always comes to an end
			}
			$seen++;
			$k = (string)($it['k'] ?? '');
			try {
				$below[] = $this->one($uid, (int)($it['id'] ?? 0), (string)($it['path'] ?? ''), !empty($it['folder']), $locked);
				$done[] = $k;
			} catch (\Throwable $e) {
				if (!$e instanceof \InvalidArgumentException) {
					$this->logger->warning('Fundus: could not delete an entry of a selection', ['app' => 'fundus', 'exception' => $e]);
				}
				$failed[] = ['k' => $k, 'why' => $e instanceof \InvalidArgumentException ? $e->getMessage() : ($e instanceof \OCP\Lock\LockedException ? 'locked' : 'error')];
			}
		}
		$below = array_merge(...$below);
		if ($below !== []) {
			$this->store->removeDocs($below);
			$this->store->markChanged();
		}
		return ['done' => $done, 'failed' => $failed, 'left' => count($items) - count($done) - count($failed)];
	}

	/** @return list<int> what lay in it, a folder's contents – to leave the index with it */
	private function one(string $uid, int $id, string $path, bool $folder, bool $locked): array {
		$home = $this->root->getUserFolder($uid);
		if ($path === '' && $id > 0 && !$folder) {   // by its number alone: the short form the app sends while it closes
			$n = $home->getById($id)[0] ?? null;
			if ($n === null) {
				return [];   // rule 3
			}
			$path = (string)$home->getRelativePath($n->getPath());
		}
		$path = '/' . trim($path, '/');
		if ($path === '/') {
			throw new \InvalidArgumentException('not found');
		}
		try {
			$node = $home->get(ltrim($path, '/'));
		} catch (\OCP\Files\NotFoundException $e) {
			return [];   // rule 3
		}
		// another file has this name by now: the one that was chosen is gone, this one was never seen
		if (($node instanceof Folder) !== $folder || ($id > 0 && !$folder && (int)$node->getId() !== $id)) {
			throw new \InvalidArgumentException('changed');
		}
		$owner = $node->getOwner();
		if (($owner !== null && $owner->getUID() !== $uid) || !$node->isDeletable()) {
			throw new \InvalidArgumentException('not yours');
		}
		if ($locked && $this->privateIn($uid, $path, $node)) {
			throw new \InvalidArgumentException('private');
		}
		// what lies in the folder leaves the index with it – else it would stay in the list until the next background run
		$below = $node instanceof Folder ? $this->idsIn($node) : [];
		$node->delete();
		return $below;
	}

	/** @return list<int> everything below the folder, folders too */
	private function idsIn(Folder $node): array {
		$r = $this->below($node, 'f.fileid')->executeQuery();
		$ids = [];
		while (($id = $r->fetchOne()) !== false) {
			$ids[] = (int)$id;
		}
		$r->closeCursor();
		return $ids;
	}

	/** Nextcloud's file table, below this folder – no walk through the folders. */
	private function below(Folder $node, string ...$cols): IQueryBuilder {
		$qb = $this->db->getQueryBuilder();
		$inner = trim($node->getInternalPath(), '/');
		if ($cols !== []) {
			$qb->select(...$cols);
		}
		return $qb->from('filecache', 'f')
			->where($qb->expr()->eq('f.storage', $qb->createNamedParameter((int)$node->getMountPoint()->getNumericStorageId(), IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->like('f.path', $qb->createNamedParameter($this->db->escapeLikeParameter($inner === '' ? '' : $inner . '/') . '%')));
	}

	/** Is it private, or does the folder hold something private? */
	private function privateIn(string $uid, string $path, Node $node): bool {
		if ($this->privacy->inFolders($uid, $path)) {
			return true;
		}
		$marked = array_map('intval', array_keys($this->privacy->marked($uid)));
		if (!$node instanceof Folder) {
			return in_array((int)$node->getId(), $marked, true);
		}
		$low = mb_strtolower($path, 'UTF-8') . '/';
		foreach ($this->privacy->folders($uid) as $f) {
			if (str_starts_with(mb_strtolower('/' . trim((string)$f, '/'), 'UTF-8') . '/', $low)) {
				return true;
			}
		}
		foreach (array_chunk($marked, 500) as $some) {
			if ($this->filesIn($node, $some) > 0) {
				return true;
			}
		}
		return false;
	}

	/** Files below a folder. @param list<int>|null $only only these are counted */
	private function filesIn(Folder $node, ?array $only = null): int {
		$qb = $this->below($node);
		$qb->select($qb->func()->count('f.fileid', 'n'))
			->innerJoin('f', 'mimetypes', 'm', $qb->expr()->eq('m.id', 'f.mimetype'))
			->andWhere($qb->expr()->neq('m.mimetype', $qb->createNamedParameter('httpd/unix-directory')));
		if ($only !== null) {
			$qb->andWhere($qb->expr()->in('f.fileid', $qb->createNamedParameter($only, IQueryBuilder::PARAM_INT_ARRAY)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * For the dialogs "Properties" and "File" of a selection: which entries it stands for, what they have in common, where they stand.
	 * @param list<int> $ids files and mails
	 * @param list<string> $folders their files, all levels
	 */
	public function common(string $uid, array $ids, array $folders): array {
		$all = $this->gather($uid, $ids, $folders);
		if (count($all) > self::MANY) {
			throw new \InvalidArgumentException('too many');
		}
		$out = $this->class->common($uid, $all);
		$by = [];
		$none = 0;
		foreach (array_chunk($out['ids'], 500) as $some) {
			$places = $this->binders->placesOf($uid, $some);
			foreach ($some as $id) {
				$none += ($places[$id] ?? []) === [] ? 1 : 0;
				foreach ($places[$id] ?? [] as $p) {
					$by[$p['path']] = ($by[$p['path']] ?? 0) + 1;
				}
			}
		}
		arsort($by);
		$marked = $this->privacy->on($uid) ? $this->privacy->marked($uid) : [];
		$filing = FilingSwitch::on($uid);
		return $out + ['places' => array_map(fn ($p, $n) => ['path' => (string)$p, 'n' => $n], array_keys($by), $by), 'unfiled' => $filing ? $none : 0,
			'nodes' => $filing ? $this->binders->tree($uid) : [], 'recent' => $filing ? $this->binders->recent($uid) : [],
			'private' => ['on' => $this->privacy->on($uid), 'n' => count(array_filter($out['ids'], fn ($i) => isset($marked[$i])))]];
	}

	/** @return list<int> the entries of the index a selection stands for; private ones not while they are locked */
	private function gather(string $uid, array $ids, array $folders): array {
		$out = array_fill_keys(array_filter(array_map('intval', $ids), fn ($i) => $i > 0), true);
		foreach ($folders as $f) {
			$f = '/' . trim((string)$f, '/');
			if ($f === '/') {
				continue;
			}
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->like('path', $qb->createNamedParameter($this->db->escapeLikeParameter($f . '/') . '%')))
				->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')))->setMaxResults(self::MANY + 1);
			$r = $qb->executeQuery();
			while (($id = $r->fetchOne()) !== false) {
				$out[(int)$id] = true;
			}
			$r->closeCursor();
		}
		if ($this->privacy->hides($uid)) {
			$marked = $this->privacy->marked($uid);
			foreach (array_chunk(array_keys($out), 500) as $some) {
				foreach ($this->store->docs($some) as $id => $d) {
					if (isset($marked[$id]) || $this->privacy->inFolders($uid, (string)$d['path'])) {
						unset($out[$id]);
					}
				}
			}
		}
		return array_keys($out);
	}

	/**
	 * Changes the properties of many entries until the time is up (rules 1, 2, 8, 9).
	 * @param array<mixed> $ids
	 * @param array<string, mixed> $change doctype, sender, subject (null: as recognised), tagsAdd, tagsDel, private (bool)
	 * @return array{done: list<int>, failed: list<array{id: int, why: string}>}
	 */
	public function change(string $uid, array $ids, array $change, float $budget = self::BUDGET): array {
		$end = microtime(true) + $budget;
		$private = array_key_exists('private', $change) ? (bool)$change['private'] : null;
		$own = array_intersect_key($change, ['doctype' => 1, 'sender' => 1, 'subject' => 1, 'tagsAdd' => 1, 'tagsDel' => 1]);
		if ($private === false && $this->privacy->hides($uid)) {
			throw new \InvalidArgumentException('private');
		}
		$out = ['done' => [], 'failed' => []];
		$fresh = [];
		foreach (array_chunk(array_values(array_unique(array_map('intval', array_slice($ids, 0, self::MANY)))), self::BATCH) as $i => $some) {
			if ($i > 0 && microtime(true) > $end) {
				break;
			}
			OneCommit::run($this->db, function () use ($uid, $some, $own, $private, &$out, &$fresh): void {
				foreach ($some as $id) {
					try {
						$mine = MailService::isMail($id) ? array_diff_key($own, ['sender' => 1]) : $own;   // a mail's sender is its address
						if ($mine !== []) {
							$fresh = array_merge($fresh, $this->class->apply($uid, $id, $mine));
						}
						if ($private !== null && !MailService::isMail($id)) {
							$this->privacy->mark($uid, $id, $private);
						}
						$out['done'][] = $id;
					} catch (\InvalidArgumentException $e) {   // not there any more, not his
						$out['failed'][] = ['id' => $id, 'why' => $e->getMessage()];
					}
				}
			});
		}
		PropsService::touchTags($this->config, $uid, array_values(array_unique($fresh)));
		$this->store->markChanged();
		return $out;
	}
}
