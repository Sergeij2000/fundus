<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;

/**
 * BACK INTO THE INBOX (1.3.6.8, Jo: "I have to play around to get a feeling for the filing … for that I must be able to undo things"): a binder or
 * tab emptied or deleted, chosen entries taken out. The part of BinderService for it.
 *
 * RULES
 *  1. What is taken out lies in the inbox – always, wherever it lay before (Jo). Not in the binder above, not in one whose rule would catch it
 *     now, not where it lay before it was filed. Only "Undo" brings that back.
 *  2. Emptying or deleting takes only THIS place away. A document that also stands in another binder at the same time stays there; the
 *     question before says how many. Chosen entries lose all their places: "into the inbox" means just that.
 *  3. What was learned by example for the place is forgotten (BinderAlike, 'like'), also what was said not to belong there – the next try begins
 *     anew. The rules typed by hand stay when it is emptied, and so does what was sent away from it ('unlike': else papers filed elsewhere came in).
 *  4. A rule that would hold a document all the same is kept from it by a mark: -2, "out, but not judged" – filing by example may take it in again,
 *     which it does not with -1, "does not belong here" (said of chosen entries).
 *  5. The inbox shows PDF and office files by itself. A text file or clip put back gets a mark (inboxId()), so it is there, too: it would be
 *     nowhere otherwise. Photos and videos never: thousands of them would bury the papers. Those a rule holds stay where they are when a
 *     binder is emptied – they are what the rule says.
 *  6. One step, taken back whole with the same undo as filing by example (undoAlike), deleted binders and tabs with their numbers included.
 *  7. One door: the × in the settings goes the same way.
 * Tests: server/binder_back.php, ui/place.js, ui/nc_place.js
 */
trait BinderBack {
	/** The "binder" of the marks "put into the inbox": beyond all real numbers, one per user (a shared file may lie in two inboxes). */
	private static function inboxId(string $uid): int {
		return (1 << 40) + crc32($uid);
	}

	/** Does it lie in the inbox when it has no place? $marks: what was done by hand with it. */
	private static function toInboxish(string $uid, array $d, array $marks): bool {
		return self::inboxish($d) || (($marks[self::inboxId($uid)] ?? 0) > 0 && !isset($d['closed']));
	}

	/**
	 * A binder or tab emptied ($delete: gone, too). $look: only what would happen, for the question before.
	 * @return array{token?:string,n:int,stay:int,pics:int,tabs:int,path:string} n: into the inbox; stay: standing elsewhere, too; pics: photos and videos
	 */
	public function emptyNode(string $uid, int $id, bool $delete, bool $look = false): array {
		$nodes = $this->nodes($uid);
		$real = $this->realOf($uid, $id);
		if (!isset($nodes[$real]) || ($id < 0 && $delete)) {
			throw new \InvalidArgumentException($this->l->t('That filing binder is not there any more.'));
		}
		$sub = $this->subtree($nodes, $real);
		$path = $id < 0 ? ($this->allNodes($uid)[$id]['path'] ?? $nodes[$real]['path']) : $nodes[$real]['path'];
		$held = $this->docsIn($uid, '#' . $id) ?? [];
		$res = ['n' => 0, 'stay' => 0, 'pics' => 0, 'tabs' => $id < 0 ? 0 : count($sub) - 1, 'path' => implode(' › ', $path), 'name' => (string)end($path)];
		$docs = [];
		$pics = [];
		$else = [];   // where else they stand
		foreach (array_chunk(array_keys($held), 2000) as $some) {
			$u = $this->universe($uid, $some);
			$paths = array_map(fn ($d) => $d['path'], $u);
			foreach ($u as $f => $d) {
				$d['image'] || !empty($d['only']) ? $pics[$f] = true : $docs[$f] = true;
			}
			foreach ($this->placesOf($uid, array_keys(array_intersect_key($docs, $u)), $paths) as $f => $list) {
				$at = array_values(array_diff(array_map(fn ($p) => $this->realOf($uid, $p['id']), $list), $sub, array_keys($this->wayUp($nodes, $real))));
				if ($at !== []) {
					$else[$f] = $at;
				}
			}
		}
		$res['stay'] = count($else);
		$res['n'] = count($docs) - count($else);
		$res['pics'] = count($pics);
		if ($look) {
			return $res;
		}
		return OneCommit::run($this->db, function () use ($uid, $id, $real, $delete, $nodes, $sub, $docs, $pics, $else, $res): array {
			$raw = $this->handOf($uid, null, true);
			$mine = array_filter($raw, fn ($m) => array_intersect_key($m, array_flip($sub)) !== []);
			$files = array_keys($docs + $pics + ($id < 0 ? [] : $mine));
			$undo = ['token' => bin2hex(random_bytes(8)), 'rules' => [], 'made' => [], 'files' => $files, 'marks' => array_intersect_key($raw, array_flip($files)), 'nodes' => []];
			if ($delete) {
				foreach ($sub as $s) {   // commits: read only
					$undo['nodes'][] = [$s, $nodes[$s]['parent'], $nodes[$s]['name'], $nodes[$s]['rules']];
				}
				$this->delete($uid, $real);
			} else {
				foreach ($id < 0 ? [] : $sub as $s) {   // commits: a few tabs, inside the one commit (rule 3)
					if ($nodes[$s]['rules']['like'] !== []) {
						$undo['rules'][$s] = $nodes[$s]['rules'];
						$this->set($uid, $s, null, ['like' => []] + $nodes[$s]['rules']);
					}
				}
				$this->clearMarks($uid, $sub, $id < 0 ? array_keys($docs) : null);
				$out = [];
				foreach ($id < 0 ? [] : $mine as $f => $m) {   // judged before: out all the same, but the next try may take it in
					foreach (array_intersect_key($m, array_flip($sub)) as $n => $mode) {
						if ($mode < 0) {
							$out[] = [$n, $f, $uid, -2];
						}
					}
				}
				OneCommit::rows($this->db, 'fundus_binder_doc', ['binder_id', 'file_id', 'uid', 'mode'], $out);
			}
			unset($this->nodesOf[$uid], $this->setsOf[$uid]);
			$this->keepOut($uid, array_keys($docs), $else, -2);
			$this->keepUndo($uid, $undo);
			return ['token' => $undo['token']] + $res;
		});
	}

	/** Chosen entries out of all their places (rule 2): said not to belong where they were (rule 4). */
	public function toInbox(string $uid, array $ids): array {
		$ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
		$paths = [];
		foreach ($ids as $f) {
			$paths[$f] = $this->seen($uid, $f);
			$this->notPrivate($uid, $paths[$f], $f);
		}
		return OneCommit::run($this->db, function () use ($uid, $ids, $paths): array {
			$undo = ['token' => bin2hex(random_bytes(8)), 'rules' => [], 'made' => [], 'files' => $ids, 'marks' => $this->handOf($uid, $ids, true), 'nodes' => []];
			$was = array_filter($this->placesOf($uid, $ids, $paths));
			$out = [];
			foreach ($undo['marks'] as $f => $m) {
				foreach ($m as $n => $mode) {
					if ($mode < 0) {
						$out[] = [$n, $f, $uid, $mode];
					}
				}
			}
			$this->clearMarks($uid, null, $ids);
			OneCommit::rows($this->db, 'fundus_binder_doc', ['binder_id', 'file_id', 'uid', 'mode'], $out);
			unset($this->setsOf[$uid]);
			$this->keepOut($uid, $ids, [], -1, $paths);
			$this->keepUndo($uid, $undo);
			return ['token' => $undo['token'], 'n' => count($was)];
		});
	}

	/** Rules 1, 4 and 5: none of $ids stands anywhere but in $else (file id => nodes) any more, and what has no place is seen in the inbox. */
	private function keepOut(string $uid, array $ids, array $else, int $mode, array $paths = []): void {
		$nodes = $this->nodes($uid);
		$ways = [];
		foreach (array_chunk($ids, 2000) as $some) {
			$u = $this->universe($uid, $some, array_intersect_key($paths, array_flip($some)));
			$rows = [];
			foreach ($this->placesOf($uid, $some, array_map(fn ($d) => $d['path'], $u)) as $f => $list) {
				$keep = [];
				foreach ($else[$f] ?? [] as $n) {
					$keep += $ways[$n] ??= $this->wayUp($nodes, $n);
				}
				foreach ($list as $p) {
					$n = $this->realOf($uid, $p['id']);
					if (!isset($nodes[$n]) || isset($keep[$n])) {
						continue;
					}
					$rows[$n . '|' . $f] = [$n, $f, $uid, $mode];
					// the binders above, too, up to one that leads to a place it keeps
					for ($m = $nodes[$nodes[$n]['parent']] ?? null, $g = 0; $m !== null && !isset($keep[$m['id']]) && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
						$rows[$m['id'] . '|' . $f] ??= [$m['id'], $f, $uid, -2];
					}
				}
			}
			foreach ($u as $f => $d) {
				if (!isset($else[$f]) && !$d['image'] && empty($d['only']) && !self::inboxish($d)) {
					$rows['i|' . $f] = [self::inboxId($uid), $f, $uid, 1];
				}
			}
			OneCommit::rows($this->db, 'fundus_binder_doc', ['binder_id', 'file_id', 'uid', 'mode'], array_values($rows));
		}
		unset($this->setsOf[$uid]);
	}

	/** Marks by hand gone: of these nodes (null: all), of these files (null: all); $below: only marks of this kind and lower. */
	private function clearMarks(string $uid, ?array $nodes, ?array $files, ?int $below = null): void {
		foreach ($files === null ? [null] : array_chunk($files, 500) as $some) {   // commits: one statement per 500 papers, called inside the one commit
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_binder_doc')->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
			if ($nodes !== null) {
				$qb->andWhere($qb->expr()->in('binder_id', $qb->createNamedParameter($nodes, IQueryBuilder::PARAM_INT_ARRAY)));
			}
			if ($some !== null) {
				$qb->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			}
			if ($below !== null) {
				$qb->andWhere($qb->expr()->lte('mode', $qb->createNamedParameter($below, IQueryBuilder::PARAM_INT)));
			}
			$qb->executeStatement();
		}
	}

	/** Binders and tabs back with their numbers (undoAlike). @param list<array{0:int,1:int,2:string,3:array}> $list */
	private function nodesBack(string $uid, array $list): void {
		OneCommit::rows($this->db, 'fundus_binder', ['id', 'uid', 'parent', 'name', 'rules'],
			array_map(fn ($n) => [(int)$n[0], $uid, (int)$n[1], (string)$n[2], (string)json_encode(self::cleanRules($n[3]))], $list));
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
	}
}
