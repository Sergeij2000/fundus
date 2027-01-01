<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * THE NAMES THERE ARE, READY (1.3.6.40, Jo: looking for names "takes much, much too long … best by a ready cache with the names found"). Who receives and who
 * sends the papers of a user, with how many each, is one question over all his entries; asked for every letter typed it took seconds. The answer is kept in a
 * table, one row per user, and is there at once – also after a restart, unlike the memory cache.
 *
 * RULES
 *  1. of() never counts when something is kept, however old: a list some minutes behind is of more use than one to wait for. The page asks once more for a
 *     fresh one behind the reader's back when it is told that this one is old.
 *  2. Made anew by the background job when documents have changed since (keep()), and where nothing is kept yet.
 *  3. Kept are the bare totals. What is private is taken off by the caller each time (BinderLines::namesFor()): no list may show a name for longer than the
 *     private area is open.
 *  4. For looking up and choosing only. What is filed where goes by the entries themselves (PaperLines, IndexStore).
 * Test: tests/server/binder_order.php
 */
final class NameList {
	private const MAX = 20000;   // of each; the most frequent

	public function __construct(private IDBConnection $db, private IndexStore $store) {
	}

	/** @return array{to:array<string,array{0:string,1:int}>,from:array<string,int>,at:int} to: key => [name, papers]; from: name => papers; at: made when (ms) */
	public function of(string $uid): array {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('data', 'made')->from('fundus_names')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			$row = $r->fetch();
			$r->closeCursor();
			$d = $row === false ? null : json_decode(is_resource($row['data']) ? (string)stream_get_contents($row['data']) : (string)$row['data'], true);
			if (is_array($d) && isset($d['to'], $d['from'])) {
				return $d + ['at' => (int)$row['made']];
			}
		} catch (\Throwable $e) {
			return $this->count($uid);   // the table not there yet (before the update ran)
		}
		return $this->keep($uid);
	}

	/** Have documents changed since this list was made? */
	public function isOld(array $list): bool {
		return $this->store->changedAt() > $list['at'];
	}

	/** Counted now, and kept. */
	public function keep(string $uid): array {
		$d = $this->count($uid);
		$row = ['data' => (string)json_encode(['to' => $d['to'], 'from' => $d['from']], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), 'made' => $d['at']];
		if ($this->db->insertIgnoreConflict('fundus_names', ['uid' => $uid] + $row) === 0) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_names')->set('data', $qb->createNamedParameter($row['data']))->set('made', $qb->createNamedParameter($row['made'], IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
		}
		return $d;
	}

	/** Rule 2, for the background job; and the senders read wrongly among them (Misread). @param list<string> $uids */
	public function refresh(array $uids): void {
		foreach ($uids as $uid) {   // commits: one per user
			$qb = $this->db->getQueryBuilder();
			$qb->select('made')->from('fundus_names')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			$at = $r->fetchOne();
			$r->closeCursor();
			if ($at === false || $this->isOld(['at' => (int)$at]) || $this->store->classesLeft($uid) > 0) {
				$old = $at === false ? null : $this->of($uid);
				$new = $this->keep($uid);
				$from = $new['from'];
				if ($old !== null) {   // who belongs together by the new list (1.3.6.68)
					[$by, $to] = BinderService::movedBy($old, $new);
					$ids = array_keys(($by === [] ? [] : array_fill_keys($this->store->withSender($uid, $by), true)) + $this->store->paper()->sentTo($to));
					if (array_diff_key($old['from'], $new['from']) !== [] || array_diff_key($new['from'], $old['from']) !== []) {
						$ids = array_merge($ids, \OCP\Server::get(BinderService::class)->byHandAtSenders($uid));
					}
					if ($ids !== []) {
						$this->store->touched($ids);
					}
				}
			} else {
				$from = null;
			}
			if ($this->store->classesLeft($uid) === 0) {
				$told = \OCP\Server::get(BinderService::class)->toldSenders($uid);
				$ids = \OCP\Server::get(Misread::class)->refresh($uid, $from ?? $this->of($uid)['from'], $told);
				if ($ids !== []) {
					$this->store->touched($ids);
				}
			}
		}
	}

	private function count(string $uid): array {
		$at = (int)round(microtime(true) * 1000);
		$to = [];
		foreach (array_slice($this->store->paper()->names($uid), 0, self::MAX) as $x) {
			$to[$x['k']] = [$x['n'], $x['c']];
		}
		return ['to' => $to, 'from' => array_slice($this->store->senders($uid), 0, self::MAX, true), 'at' => $at];
	}
}
