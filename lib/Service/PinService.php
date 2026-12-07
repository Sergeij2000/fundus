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
			$qb = $this->db->getQueryBuilder();
			$qb->insert('fundus_pins')->values([
				'uid' => $qb->createNamedParameter($uid),
				'file_id' => $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT),
				'pinned_at' => $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT),
			])->executeStatement();
		}
		unset($this->cache[$uid]);
		$this->store->markChanged();   // open lists (other windows, devices) show the pin
		return ['pinned' => $on, 'rev' => self::rev()];
	}
}
