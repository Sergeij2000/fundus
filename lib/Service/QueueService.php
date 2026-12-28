<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\Config\IUserMountCache;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;
use OCP\IUser;
use OCP\IUserManager;
use Psr\Log\LoggerInterface;

/**
 * Work list of files to (re)index. One entry per file; the worker decides
 * what to do by looking at the file (gone → removed from the index).
 */
class QueueService {

	public function __construct(
		private IDBConnection $db,
		private IRootFolder $root,
		private IUserManager $userManager,
		private LoggerInterface $logger,
		private IUserMountCache $mountCache,
	) {
	}

	/** Stage 0: name and folder still to record (fast). Stage 1: content still to read (slow). */
	public const STAGE_NAME = 0;
	public const STAGE_CONTENT = 1;

	/** "Changed since": modification times this far ahead still count (clocks differ a little). */
	private const FUTURE_SLACK = 3600;

	/** Who adds entries right now (stored with each entry, for tracing refills). */
	public string $origin = 'other';

	/** Nextcloud's own areas inside a storage – never indexed (trash, versions, uploads …). */
	private const SKIP_SQL = ' AND `f`.`path` NOT LIKE \'files\\_trashbin/%\' AND `f`.`path` NOT LIKE \'files\\_versions/%\''
		. ' AND `f`.`path` NOT LIKE \'files\\_encryption/%\' AND `f`.`path` NOT LIKE \'uploads/%\''
		. ' AND `f`.`path` NOT LIKE \'cache/%\' AND `f`.`path` NOT LIKE \'thumbnails/%\'';

	/** True for paths inside Nextcloud's own areas of a storage. */
	public static function isInternalPath(string $path): bool {
		return (bool)preg_match('#^(files_trashbin|files_versions|files_encryption|uploads|cache|thumbnails)(/|$)#', $path);
	}

	public function enqueue(string $uid, int $fileId): void {
		// Already waiting: nothing to add. Asked first with a plain read, which never waits: inserting
		// over a row the background run holds in its batch waited for that batch (up to 90 s seen
		// while saving a clip).
		$qb = $this->db->getQueryBuilder();
		$qb->select('id')->from('fundus_queue')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
			->setMaxResults(1);
		$r = $qb->executeQuery();
		$there = $r->fetchOne() !== false;
		$r->closeCursor();
		if ($there) {
			return;
		}
		DbBusy::retry($this->db, fn () => $this->db->insertIgnoreConflict('fundus_queue', [
			'user_id' => $uid,
			'file_id' => $fileId,
			'attempts' => 0,
			'created' => time(),
			'origin' => substr($this->origin, 0, 32),
		]));
	}

	/**
	 * Many files at once: what already waits is left as it is, the rest goes in with few statements and one commit – one by one,
	 * 14 000 files took minutes. The one way for all who queue more than one file (1.3.5.8): the scan of a storage, the check of
	 * the index and the one-time repairs had a commit for every file.
	 *
	 * @param array<int,array{file_id:int,owner:string}> $rows
	 * @return int how many were added
	 */
	public function enqueueMany(array $rows): int {
		$want = [];
		foreach ($rows as $row) {
			if ((int)$row['file_id'] > 0) {
				$want[(int)$row['file_id']] ??= (string)$row['owner'];
			}
		}
		$now = time();
		$origin = substr($this->origin, 0, 32);
		$n = 0;
		foreach (array_chunk($want, 500, true) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_queue')->where($qb->expr()->in('file_id', $qb->createNamedParameter(array_keys($chunk), IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while (($id = $r->fetchOne()) !== false) {
				unset($chunk[(int)$id]);
			}
			$r->closeCursor();
			$add = [];
			foreach ($chunk as $id => $uid) {
				$add[] = [$uid, $id, 0, $now, $origin];
			}
			DbBusy::retry($this->db, fn () => OneCommit::rows($this->db, 'fundus_queue', ['user_id', 'file_id', 'attempts', 'created', 'origin'], $add));
			$n += count($add);
		}
		return $n;
	}

	public function dequeue(int $fileId): void {
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_queue')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
			->executeStatement();
	}

	/**
	 * Next entries of one stage. Content is read newest file first (highest id), so recent
	 * documents become searchable first.
	 *
	 * @return array<int,array{id:int,user_id:string,file_id:int,attempts:int}>
	 */
	public function next(int $limit, int $stage = self::STAGE_NAME): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('id', 'user_id', 'file_id', 'attempts')->from('fundus_queue')
			->where($qb->expr()->eq('stage', $qb->createNamedParameter($stage, IQueryBuilder::PARAM_INT)))
			->orderBy('file_id', $stage === self::STAGE_CONTENT ? 'DESC' : 'ASC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = [
				'id' => (int)$row['id'],
				'user_id' => (string)$row['user_id'],
				'file_id' => (int)$row['file_id'],
				'attempts' => (int)$row['attempts'],
			];
		}
		$r->closeCursor();
		return $out;
	}

	/** Marks an attempt before work starts, so a crash cannot loop forever. */
	public function markAttempt(int $id): void {
		DbBusy::retry($this->db, function () use ($id) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_queue')
				->set('attempts', $qb->createFunction('attempts + 1'))
				->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
				->executeStatement();
		});
	}

	/**
	 * Attempts for a whole batch in one statement (committed before the work starts, so a
	 * crash in the middle still counts) – one write to the disk instead of one per file.
	 *
	 * @param int[] $ids
	 */
	public function markAttempts(array $ids, int $delta = 1): void {
		if ($ids === []) {
			return;
		}
		DbBusy::retry($this->db, function () use ($ids, $delta) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_queue')
				->set('attempts', $qb->createFunction('attempts ' . ($delta >= 0 ? '+ ' : '- ') . abs($delta)))
				->where($qb->expr()->in('id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)))
				->executeStatement();
		});
	}

	/** Name recorded: the entry waits for its content to be read. */
	public function toContentStage(int $id): void {
		DbBusy::retry($this->db, function () use ($id) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_queue')
				->set('stage', $qb->createNamedParameter(self::STAGE_CONTENT, IQueryBuilder::PARAM_INT))
				->set('attempts', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
				->executeStatement();
		});
	}

	/** @param int[] $fileIds */
	public function dequeueMany(array $fileIds): void {
		foreach (array_chunk($fileIds, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_queue')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->executeStatement();
		}
	}

	/** @param int[] $ids */
	public function removeMany(array $ids): void {
		foreach (array_chunk($ids, 500) as $chunk) {
			DbBusy::retry($this->db, function () use ($chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_queue')
					->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
			});
		}
	}

	/** @param int[] $ids */
	public function toContentStageMany(array $ids): void {
		foreach (array_chunk($ids, 500) as $chunk) {
			DbBusy::retry($this->db, function () use ($chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->update('fundus_queue')
					->set('stage', $qb->createNamedParameter(self::STAGE_CONTENT, IQueryBuilder::PARAM_INT))
					->set('attempts', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT))
					->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
			});
		}
	}

	public function remove(int $id): void {
		DbBusy::retry($this->db, function () use ($id) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_queue')
				->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
				->executeStatement();
		});
	}

	/**
	 * The first waiting entries with their place in Nextcloud (for "occ fundus:status": what waits).
	 *
	 * @return list<array{user_id:string,file_id:int,stage:int,attempts:int,origin:string,created:int,path:string}>
	 */
	public function waiting(?string $uid, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('q.user_id', 'q.file_id', 'q.stage', 'q.attempts', 'q.origin', 'q.created', 'f.path')
			->from('fundus_queue', 'q')
			->leftJoin('q', 'filecache', 'f', $qb->expr()->eq('f.fileid', 'q.file_id'))
			->orderBy('q.created', 'ASC')->setMaxResults($limit);
		if ($uid !== null) {
			$qb->where($qb->expr()->eq('q.user_id', $qb->createNamedParameter($uid)));
		}
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = [
				'user_id' => (string)$row['user_id'], 'file_id' => (int)$row['file_id'], 'stage' => (int)$row['stage'],
				'attempts' => (int)$row['attempts'], 'origin' => (string)($row['origin'] ?? ''),
				'created' => (int)$row['created'], 'path' => preg_replace('~^files(?=/)~', '', (string)($row['path'] ?? '')),   // file cache: "files/…" → "/…"
			];
		}
		$r->closeCursor();
		return $out;
	}

	public function count(?string $uid = null, ?int $stage = null): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_queue');
		if ($uid !== null) {
			$qb->andWhere($qb->expr()->eq('user_id', $qb->createNamedParameter($uid)));
		}
		if ($stage !== null) {
			$qb->andWhere($qb->expr()->eq('stage', $qb->createNamedParameter($stage, IQueryBuilder::PARAM_INT)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * Queues every file in a user's home storage; with $since only files written to the
	 * storage since then (unix time); with $onlyMissing only home files that have no index
	 * entry yet. Returns the number of files queued.
	 */
	public function enqueueUser(string $uid, ?int $since = null, bool $onlyMissing = false): int {
		try {
			$userFolder = $this->root->getUserFolder($uid);
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: no files for user ' . $uid, ['exception' => $e]);
			return 0;
		}
		$storageId = $userFolder->getStorage()->getCache()->getNumericStorageId();
		$n = $this->enqueueByPath($uid, $storageId, 'files/', $since, $onlyMissing);
		if ($onlyMissing) {
			return $n;   // repair of the home storage only
		}
		// Everything else the user sees in Files: external storages, group folders, shares.
		// Their roots are queued; the worker expands folders into their files.
		$n += $this->enqueueOtherMounts($uid, $storageId, $since);
		return $n;
	}

	private function enqueueOtherMounts(string $uid, int $homeStorageId, ?int $since): int {
		$user = $this->userManager->get($uid);
		if ($user === null) {
			return 0;
		}
		$n = 0;
		try {
			foreach ($this->mountCache->getMountsForUser($user) as $mount) {   // commits: one per mount
				if ($mount->getStorageId() === $homeStorageId
					|| !str_starts_with($mount->getMountPoint(), '/' . $uid . '/files/')) {
					continue;
				}
				$root = rtrim($mount->getRootInternalPath(), '/');
				$n += $this->enqueueByPath($uid, $mount->getStorageId(), $root === '' ? '' : $root . '/', $since);
				if ($since === null) {
					$this->enqueue($uid, $mount->getRootId());   // a single shared file
				}
			}
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: could not list mounts of ' . $uid, ['exception' => $e]);
		}
		return $n;
	}

	/**
	 * Queues every file below a folder (e.g. after a folder was renamed or moved).
	 * With $onlyNew, only entries not yet in the index (a folder copied in, new files on an
	 * external storage) – so walking a folder does not queue its already indexed files again.
	 */
	public function enqueueFolder(string $uid, Folder $folder, bool $onlyNew = false): int {
		$storageId = $folder->getStorage()->getCache()->getNumericStorageId();
		$internal = rtrim($folder->getInternalPath(), '/');
		return $this->enqueueByPath($uid, $storageId, $internal === '' ? '' : $internal . '/', null, $onlyNew);
	}

	public function enqueueAllUsers(?int $since = null): int {
		$n = 0;
		$this->userManager->callForSeenUsers(function (IUser $user) use (&$n, $since) {
			$n += $this->enqueueUser($user->getUID(), $since);
		});
		return $n;
	}

	/**
	 * Compares the index with Nextcloud's file list and queues every entry that is out of
	 * date: file gone (deleted, in the trash) or moved/renamed. The worker then removes or
	 * updates it. Returns the number of entries queued.
	 */
	public function checkIndex(): int {
		$this->origin = 'check';
		$last = 0;
		$n = 0;
		do {   // commits: one per 1000 files
			$qb = $this->db->getQueryBuilder();
			$qb->select('d.file_id', 'd.owner', 'd.path')
				->selectAlias('f.path', 'fpath')
				->selectAlias('s.id', 'sid')
				->from('fundus_docs', 'd')
				->leftJoin('d', 'filecache', 'f', $qb->expr()->eq('f.fileid', 'd.file_id'))
				->leftJoin('f', 'storages', 's', $qb->expr()->eq('s.numeric_id', 'f.storage'))
				->where($qb->expr()->gt('d.file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				// files only: indexed mails (1.1.1.120) have no file
				->andWhere($qb->expr()->lt('d.file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
				->orderBy('d.file_id', 'ASC')
				->setMaxResults(1000);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			$moved = [];
			foreach ($rows as $row) {
				$last = (int)$row['file_id'];
				if (!self::samePlace((string)$row['path'], $row['fpath'], $row['sid'])) {
					$moved[] = ['file_id' => $last, 'owner' => (string)$row['owner']];
				}
			}
			$this->enqueueMany($moved);
			$n += count($moved);
		} while (count($rows) === 1000);
		return $n;
	}

	/**
	 * True if an indexed entry still sits where the index says.
	 * Home storage: the storage path is "files/<path below the user's Files>" – compared exactly.
	 * Other storages (external storages, group folders, shares) only know their own inner path;
	 * the indexed path is "<mount point>/<inner path>", so the indexed path must END with it.
	 * Before, those entries never matched and were all queued again after every update.
	 */
	public static function samePlace(string $path, ?string $fpath, ?string $storageId): bool {
		if ($fpath === null) {
			return false;                        // gone from Nextcloud
		}
		$sid = (string)$storageId;
		if (str_starts_with($sid, 'home::') || str_starts_with($sid, 'object::user:')) {
			return 'files' . $path === $fpath;
		}
		$inner = trim($fpath, '/');
		if (str_starts_with($inner, 'files/')) {
			$inner = substr($inner, 6);          // group folders keep their files below "files/"
		}
		if ($inner === '' || $inner === 'files') {
			return true;                         // the mount point itself
		}
		return str_ends_with($path, '/' . $inner);
	}

	/**
	 * Queues all files of a storage below a path prefix with ONE statement (fast also for
	 * 100 000 files). Falls back to row-by-row inserts if the database refuses it.
	 */
	private function enqueueByPath(string $uid, int $storageId, string $prefix, ?int $since = null, bool $onlyNew = false): int {
		// Files AND folders: folders are indexed by name, so one can search for a folder.
		$like = $this->db->escapeLikeParameter($prefix) . '%';
		$sql = 'INSERT INTO `*PREFIX*fundus_queue` (`user_id`, `file_id`, `attempts`, `created`, `origin`) '
			. 'SELECT ?, `f`.`fileid`, 0, ?, ? FROM `*PREFIX*filecache` `f` '
			. 'LEFT JOIN `*PREFIX*fundus_queue` `q` ON `q`.`file_id` = `f`.`fileid` '
			. ($onlyNew ? 'LEFT JOIN `*PREFIX*fundus_docs` `d` ON `d`.`file_id` = `f`.`fileid` ' : '')
			. 'WHERE `f`.`storage` = ? AND `f`.`path` LIKE ? AND `q`.`file_id` IS NULL'
			. ($onlyNew ? ' AND `d`.`file_id` IS NULL' : '')
			. self::SKIP_SQL;
		$params = [$uid, time(), substr($this->origin, 0, 32), $storageId, $like];
		if ($since !== null) {
			// Not files dated in the future (a camera with a wrong clock): they would come back
			// with every catch-up, though nothing changed.
			$sql .= ' AND `f`.`storage_mtime` >= ? AND `f`.`storage_mtime` <= ?';
			$params[] = $since;
			$params[] = time() + self::FUTURE_SLACK;
		}
		try {
			return (int)DbBusy::retry($this->db, fn () => $this->db->executeStatement($sql, $params));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: bulk queueing failed, queueing row by row', ['exception' => $e]);
		}
		return $this->enqueueByPathSlow($uid, $storageId, $prefix, $since, $onlyNew);
	}

	private function enqueueByPathSlow(string $uid, int $storageId, string $prefix, ?int $since = null, bool $onlyNew = false): int {
		$last = 0;
		$n = 0;
		do {   // commits: one per 1000 files
			$qb = $this->db->getQueryBuilder();
			$qb->select('fileid', 'path')->from('filecache')
				->where($qb->expr()->eq('storage', $qb->createNamedParameter($storageId, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->gt('fileid', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->orderBy('fileid', 'ASC')
				->setMaxResults(1000);
			if ($prefix !== '') {
				$qb->andWhere($qb->expr()->like('path', $qb->createNamedParameter($this->db->escapeLikeParameter($prefix) . '%')));
			}
			if ($since !== null) {
				$qb->andWhere($qb->expr()->gte('storage_mtime', $qb->createNamedParameter($since, IQueryBuilder::PARAM_INT)));
				$qb->andWhere($qb->expr()->lte('storage_mtime', $qb->createNamedParameter(time() + self::FUTURE_SLACK, IQueryBuilder::PARAM_INT)));
			}
			$r = $qb->executeQuery();
			$ids = [];
			$internal = [];
			while ($row = $r->fetch()) {
				$ids[] = (int)$row['fileid'];
				if (self::isInternalPath((string)$row['path'])) {
					$internal[(int)$row['fileid']] = true;
				}
			}
			$r->closeCursor();
			$known = $internal;
			if ($onlyNew && $ids !== []) {
				$qd = $this->db->getQueryBuilder();
				$qd->select('file_id')->from('fundus_docs')
					->where($qd->expr()->in('file_id', $qd->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)));
				$rd = $qd->executeQuery();
				while ($row = $rd->fetch()) {
					$known[(int)$row['file_id']] = true;
				}
				$rd->closeCursor();
			}
			$new = [];
			foreach ($ids as $id) {
				$last = $id;
				if (!isset($known[$id])) {
					$new[] = ['file_id' => $id, 'owner' => $uid];
				}
			}
			$this->enqueueMany($new);
			$n += count($new);
		} while (count($ids) === 1000);
		return $n;
	}
}
