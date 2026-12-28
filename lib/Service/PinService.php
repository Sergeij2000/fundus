<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;

/**
 * Pinned entries: a user's own marks in Fundus, independent of the Nextcloud favourites.
 * The list shows them with a pin, the kind filter "Pinned" shows only them.
 */
class PinService {

	/** @var array<string, array<int, true>> per user, for one request */
	private array $cache = [];

	public function __construct(
		private IDBConnection $db,
		private IRootFolder $root,
		private IndexStore $store,
	) {
	}

	/** @return array<int, true> file id => true, for every entry the user pinned */
	public function of(string $uid): array {
		if (isset($this->cache[$uid])) {
			return $this->cache[$uid];
		}
		$out = [];
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_pins')
				->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = true;
			}
			$r->closeCursor();
		} catch (\Throwable $e) {
			// table not there yet (update still running): nothing pinned
		}
		return $this->cache[$uid] = $out;
	}

	/**
	 * The favourites' stand number (1.1.1.56): the server's clock in microseconds. Every answer that
	 * tells favourites carries it – a list taken before a change has a smaller one than the change, so
	 * the app and the page know which of two answers is newer. Taken before reading (lists, one
	 * entry) and after writing (switching): an answer never claims to be newer than it is.
	 */
	public static function rev(): int {
		return (int)round(microtime(true) * 1000000);
	}

	public function isPinned(string $uid, int $fileId): bool {
		return isset($this->of($uid)[$fileId]);
	}

	/** Pins or unpins one entry the user can reach. @return array{pinned:bool, rev:int} */
	public function set(string $uid, int $fileId, bool $on): array {
		// a mail (1.1.1.120): its index entry must be the user's own; a file: it must be there for him
		$exists = MailService::isMail($fileId)
			? (($d = $this->store->getDoc($fileId)) !== null && (string)$d['owner'] === $uid)
			: $fileId > 0 && $this->root->getUserFolder($uid)->getById($fileId) !== [];
		if (!$exists) {
			throw new \InvalidArgumentException('not found');
		}
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_pins')
			->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
			->executeStatement();
		if ($on) {
			// there already: another window or a second tap in the same moment (1.2.7.100)
			$this->db->insertIgnoreConflict('fundus_pins', ['uid' => $uid, 'file_id' => $fileId, 'pinned_at' => time()]);
		}
		unset($this->cache[$uid]);
		$this->store->markChanged();   // open lists (other windows, devices) show the pin
		return ['pinned' => $on, 'rev' => self::rev()];
	}

	/**
	 * Many at once (1.3.5.13, the selection in the list): one request, one commit. What is not there any more is left out.
	 * @param list<int> $ids
	 * @return array{pinned: bool, ids: list<int>, rev: int}
	 */
	public function setMany(string $uid, array $ids, bool $on): array {
		$ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn ($i) => $i > 0)));
		$known = [];
		foreach (array_chunk($ids, 500) as $some) {   // the index knows most of them – asked together, not one by one
			$qb = $this->db->getQueryBuilder();
			$r = $qb->select('file_id')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)))->executeQuery();
			while (($id = $r->fetchOne()) !== false) {
				$known[(int)$id] = true;
			}
			$r->closeCursor();
		}
		$home = null;
		foreach ($ids as $id) {
			if (!isset($known[$id]) && !MailService::isMail($id)) {   // e.g. shared by someone: there for him?
				$home ??= $this->root->getUserFolder($uid);
				if ($home->getById($id) !== []) {
					$known[$id] = true;
				}
			}
		}
		$ids = array_values(array_filter($ids, fn ($i) => isset($known[$i])));
		OneCommit::run($this->db, function () use ($uid, $ids, $on): void {
			foreach (array_chunk($ids, 500) as $some) {
				if ($on) {
					OneCommit::rows($this->db, 'fundus_pins', ['uid', 'file_id', 'pinned_at'], array_map(fn ($i) => [$uid, $i, time()], $some));
					continue;
				}
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_pins')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))
					->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
			}
		});
		unset($this->cache[$uid]);
		$this->store->markChanged();
		return ['pinned' => $on, 'ids' => $ids, 'rev' => self::rev()];
	}
}
