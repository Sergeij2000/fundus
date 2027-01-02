<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE FILING AS KEPT BETWEEN TWO REQUESTS (1.3.6.42, Jo: "working the filing out takes very long after the start and blocks browsing; also when it is done, every
 * change to another binder or tab takes long"). The part of BinderService that puts away what placed() worked out, and reads it a piece at a time.
 *
 * Why it was slow: (a) every new mail and PDF had everything counted anew (IndexStore::settle()), (b) the first request that found the result outdated counted
 * itself and kept the reader waiting, though the last result was there, (c) every step unpacked the whole filing – every number in every binder – to show one.
 *
 * What is kept (FilingCache):
 *   sets-<user>        the head: what the result depends on (key, parts, common), the entries' number and time (n, at), when all was worked out (made), when it
 *                      was last looked at (seen, touch), the tabs that made themselves (virt), and for each binder and tab, and the inbox, where its piece is (ids)
 *   set-<user>-<id>-a  a piece: the entries of one binder or tab, and those lying in none of its tabs (l; null: it has no tabs)
 *   num-<user>-…       the numbers beside the names, worked out from the pieces once
 *
 * RULES
 *  1. Browsing reads the head and the piece asked for, never the whole: head(), setOf(), numbers(). Only what changes the filing unpacks it all (placed()).
 *  2. Somebody who looks never waits for a count. Is the result outdated, he gets the last one, marked as old (last()); the app then asks for the count in a
 *     request of its own (browse with work=1) and shows the new one when it is there.
 *     Binders whose own rules changed show no number until then (unsure()) – the old ones would be plainly wrong.
 *  3. The background has it ready (freshen()), and works all out once a day – so that nothing small that went wrong stays.
 *  4. A piece is written only when it changed, and into the other of two places (a, b): a request still reading by the old head finds what that head means.
 *     Every piece bears its own mark; one lost or of another writing is noticed, and all is worked out anew.
 *     It lies on the disk as well (FilingKept, 1.3.6.72): an update or a restart of the server leaves it there, and it is shown at once.
 *  5. What was read, changed or filed by hand a moment ago is right at once all the same: these few entries are worked out alone and laid over the pieces
 *     ("over"). Only the numbers follow with the count.
 * Tests: server/binders_kept.php (the same as from the whole; what is read), ui/ablage_kept.js, ui/ablage_pending.js.
 */
trait BinderKept {
	/** How long it is kept, in seconds. */
	private const KEEP = 8 * 86400;
	/** The background works all out anew after this long … */
	private const RENEW = 20 * 3600;
	/** … and a request does when the background did not, e.g. because it does not see the same cache. */
	private const AGED = 48 * 3600;
	/** Entries read within so many seconds before a count are looked at once more: see "STILL BEING READ" in placed(). */
	private const SETTLE = 30;
	/** So many entries are worked out while somebody waits. */
	private const FEW = 300;
	/** The inbox among the pieces. */
	private const IN = 0;

	/** All is to be worked out anew, however right it looks (freshen()). */
	private bool $renew = false;

	/** Not too old, and worked out by the program as it is now (FilingCache::by()). */
	private function young(array $head): bool {
		return (int)($head['made'] ?? 0) > time() - self::AGED && ($head['by'] ?? '') === FilingCache::by();
	}

	/** Nothing read or changed since that would have to be looked at once more. */
	private function settled(array $head, string $touch): bool {
		$seen = (int)($head['seen'] ?? 0);
		return ($head['touch'] ?? '') === $touch && ($seen >= (int)$head['at'] + self::SETTLE || time() - $seen < 5);
	}

	/**
	 * What is kept, if it is right as it stands – nothing unpacked. null: placed() has to look.
	 * After last() in the same request: the old one, so that one answer is of one piece.
	 */
	private function head(string $uid): ?array {
		if (isset($this->setsOf[$uid])) {
			return $this->setsOf[$uid]['head'] ?? null;
		}
		try {
			$cache = FilingCache::open();
			$touch = (string)$cache->get('touch');
			$h = $cache->get('sets-' . md5($uid));
			if (!is_array($h) || !isset($h['ids']) || !$this->young($h) || !$this->settled($h, $touch) || $h['key'] !== $this->setsKey($uid, $this->nodes($uid))
				|| $this->docCount($uid) !== [(int)$h['n'], (int)$h['at']]) {
				return null;
			}
			$this->setsOf[$uid] = ['head' => $h];
			return $h;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** Rules 2 and 5: the last result with the few entries that are others since. $filed: only after a filing by hand. null: there is none. */
	private function last(string $uid, bool $filed = false): ?array {
		if (isset($this->setsOf[$uid]['sets'])) {
			return null;
		}
		try {
			$h = FilingCache::open()->get('sets-' . md5($uid));
			$nodes = $this->nodes($uid);
			if (!is_array($h) || !isset($h['ids']) || $nodes === []) {
				return null;
			}
			$key = $this->setsKey($uid, $nodes);
			$few = $h['key'] === $key ? [] : $this->touchedSince($uid, (string)$h['key'], $key);   // null: something else changed, too
			if ($filed && ($few === null || $h['key'] === $key)) {
				return null;
			}
			$h['virt'] = array_filter($h['virt'], fn ($v) => $this->rootOf($v, $h['virt'], $nodes));
			[$h['virt'], $h['src']] = $this->rebased($uid, $h['virt']);
			foreach ($h['src'] as $new => $was) {   // the pieces are read where they were written
				$h['ids'][$new] = $h['ids'][$was] ?? '';
			}
			$h['ids'] = array_intersect_key($h['ids'], $nodes + $h['virt'] + [self::IN => 1]);
			$h['old'] = true;
			$h['sure'] = $few !== null;   // no rule changed
			if ($few !== null) {
				$since = (int)$h['seen'] < (int)$h['at'] + self::SETTLE ? max(0, (int)$h['at'] - self::SETTLE) : (int)$h['at'];
				$few = array_values(array_unique(array_merge($few, $this->idsSince($uid, $since, self::FEW) ?? [])));
				[$sets, $in] = $this->alone($uid, $nodes, $few, $h['virt']);
				$there = $sets + array_filter($h['ids'], fn ($x) => $x !== '');
				$h['virt'] = self::settle($h['virt'], $there);
				$h['over'] = ['gone' => array_fill_keys($few, true), 'sets' => [self::IN => $in] + array_intersect_key($sets, $nodes + $h['virt'])];
			}
			$this->setsOf[$uid] = ['head' => $h];
			return $h;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** Never worked out (or lost), though there is something to work out and a place to keep it. Without such a place it is worked out each time, as ever. */
	private function unseen(string $uid): bool {
		try {
			return !isset($this->setsOf[$uid]) && $this->keeps() && $this->nodes($uid) !== [] && !is_array(FilingCache::open()->get('sets-' . md5($uid)));
		} catch (\Throwable $e) {
			return false;
		}
	}

	/** Rule 2: the binders and tabs, below $h being old, whose own rules changed since. @return array<int,true> */
	private function unsure(string $uid, ?array $h): array {
		if (empty($h['old']) || !empty($h['sure'])) {
			return [];
		}
		$nodes = $this->nodes($uid);
		$now = $this->treeKeys($uid, $nodes);
		return array_fill_keys(array_keys(array_filter($this->topsOf($nodes + $h['virt']), fn ($top) => strtok(($now[$top] ?? '') . '.', '.') !== strtok(($h['parts'][$top] ?? '') . '.', '.'))), true);
	}

	private static function pieceKey(string $uid, int $id, string $at): string {
		return 'set-' . md5($uid) . '-' . $id . '-' . $at[0];
	}

	/** @return array{f:string,l:?string}|null */
	private function piece(string $uid, int $id, string $at): ?array {
		if ($at === '') {
			return ['f' => '', 'l' => null];
		}
		$p = FilingCache::open()->get(self::pieceKey($uid, $id, $at));
		return is_array($p) && ($p['h'] ?? '') === substr($at, 1) ? $p : null;
	}

	/** @return array<int,true> */
	private static function numbersOf(string $list): array {
		return $list === '' ? [] : array_fill_keys(array_map('intval', explode(',', $list)), true);
	}

	/** One binder or tab, or the inbox (IN); $loose: only what lies in none of its tabs. @return array<int,true> */
	private function setOf(string $uid, int $id, bool $loose = false): array {
		$h = $this->head($uid);
		if ($h !== null) {
			$p = $this->piece($uid, $h['src'][$id] ?? $id, $h['ids'][$id] ?? '');
			if ($p !== null) {
				$set = self::numbersOf($loose && $p['l'] !== null ? $p['l'] : $p['f']);
				if (isset($h['over'])) {
					$new = $h['over']['sets'][$id] ?? [];
					foreach ($loose ? $h['over']['sets'] : [] as $kid => $x) {
						if ($kid !== self::IN && (($this->nodes($uid)[$kid] ?? $h['virt'][$kid] ?? [])['parent'] ?? null) === $id) {
							$new = array_diff_key($new, $x);
						}
					}
					$set = array_diff_key($set, $h['over']['gone']) + $new;
				}
				return $set;
			}
			unset($this->setsOf[$uid]);   // a piece is lost: worked out anew
		}
		$p = $this->placed($uid);
		if ($id === self::IN) {
			return $p['inbox'];
		}
		return $loose ? self::looseIn($id, $p['sets'], self::below($this->nodes($uid) + $p['virt'], $p['sets'])) : ($p['sets'][$id] ?? []);
	}

	/** Which tabs lie below a binder or tab, those that hold something. @return array<int,list<int>> */
	private static function below(array $nodes, array $sets): array {
		$out = [];
		foreach ($nodes as $id => $n) {
			if (($sets[$id] ?? []) !== []) {
				$out[$n['parent']][] = $id;
			}
		}
		return $out;
	}

	/** What lies in none of its tabs. */
	private static function looseIn(int $id, array $sets, array $below): array {
		$held = [];
		foreach ($below[$id] ?? [] as $kid) {
			$held += $sets[$kid];
		}
		return array_diff_key($sets[$id] ?? [], $held);
	}

	/** Everything unpacked. null: a piece is missing. @return array{0:array<int,array<int,true>>,1:array<int,true>}|null the binders and tabs, the inbox */
	private function unpacked(string $uid, array $h): ?array {
		$sets = [];
		foreach ($h['ids'] as $id => $at) {
			$p = $this->piece($uid, $h['src'][$id] ?? (int)$id, $at);
			if ($p === null) {
				return null;
			}
			$sets[(int)$id] = self::numbersOf($p['f']);
		}
		$in = $sets[self::IN] ?? [];
		unset($sets[self::IN]);
		return [$sets, $in];
	}

	private function keepSets($cache, string $uid, string $touch, string $key, int $n, int $at, int $made, array $sets, array $inbox, array $virt = [], array $parts = [], string $common = ''): void {
		if ($cache === null) {
			return;
		}
		try {
			$was = $cache->get('sets-' . md5($uid));
			$before = is_array($was) && isset($was['ids']) ? $was['ids'] : [];
			$again = (int)($was['made'] ?? 0) === $made && ($was['by'] ?? '') === FilingCache::by();   // else every piece is written, or it would run out before the head does
			$below = self::below($this->nodes($uid) + $virt, $sets);
			$ids = [];
			foreach ([self::IN => $inbox] + $sets as $id => $set) {
				if ($set === []) {
					$ids[$id] = '';
					continue;
				}
				$f = implode(',', array_keys($set));
				$l = $id !== self::IN && isset($below[$id]) ? implode(',', array_keys(self::looseIn($id, $sets, $below))) : null;
				$hash = md5($f . '|' . ($l ?? '-'));
				$old = $before[$id] ?? '';
				if ($again && $old !== '' && substr($old, 1) === $hash) {
					$ids[$id] = $old;
					continue;
				}
				$ids[$id] = ($old !== '' && $old[0] === 'a' ? 'b' : 'a') . $hash;   // rule 4
				$cache->set(self::pieceKey($uid, $id, $ids[$id]), ['h' => $hash, 'f' => $f, 'l' => $l], self::KEEP);
			}
			$cache->set('sets-' . md5($uid), ['key' => $key, 'parts' => $parts, 'common' => $common, 'by' => FilingCache::by(), 'n' => $n, 'at' => $at, 'made' => $made, 'ids' => $ids, 'virt' => $virt,
				'seen' => time(), 'touch' => $touch, 'mark' => md5((string)json_encode($ids))], self::KEEP);
		} catch (\Throwable $e) {
			// without the cache
		}
	}

	/**
	 * The numbers beside the names: in each binder and tab, in none of its tabs (loose), in the inbox, and in all together – without the files of the private
	 * area while that is locked (1.2.7.86). @return array{counts:array<int,int>,loose:array<int,int>,inbox:int,all:int}
	 */
	private function numbers(string $uid): array {
		$n = $this->numbersKept($uid);
		foreach ($this->head($uid)['over']['sets'] ?? [] as $id => $set) {   // a tab that has just come into being
			if ($id !== self::IN && !isset($n['counts'][$id])) {
				$n['counts'][$id] = $n['loose'][$id] = count($set);
			}
		}
		return $n;
	}

	private function numbersKept(string $uid): array {
		$hide = $this->privateIds($uid);
		$h = $this->head($uid);
		$cache = null;
		$ck = 'num-' . md5($uid) . ($hide === [] ? '-o' : '-l');
		$mark = $h === null ? '' : $h['mark'] . '.' . count($h['ids']) . (empty($h['src']) ? '' : md5(json_encode($h['src']) ?: '')) . ($hide === [] ? '' : md5(implode(',', array_keys($hide))));
		if ($h !== null) {
			try {
				$cache = FilingCache::open();
				$c = $cache->get($ck);
				if (is_array($c) && ($c['mark'] ?? '') === $mark) {
					return $c;
				}
			} catch (\Throwable $e) {
				$cache = null;
			}
		}
		$all = $h === null ? null : $this->unpacked($uid, $h);
		if ($all === null) {
			$cache = null;
			if ($h !== null) {
				unset($this->setsOf[$uid]);
			}
			$p = $this->placed($uid);
			$all = [$p['sets'], $p['inbox']];
			$virt = $p['virt'];
		} else {
			$virt = $h['virt'];
		}
		[$sets, $inbox] = $all;
		unset($all);
		if ($hide !== []) {
			$sets = array_map(fn ($set) => array_diff_key($set, $hide), $sets);
			$inbox = array_diff_key($inbox, $hide);
		}
		$nodes = $this->nodes($uid) + $virt;
		$below = self::below($nodes, $sets);
		$loose = [];
		$whole = $inbox;
		foreach ($sets as $id => $set) {
			$loose[$id] = isset($below[$id]) ? count(self::looseIn($id, $sets, $below)) : count($set);
			if (($nodes[$id]['parent'] ?? null) === 0) {
				$whole += $set;
			}
		}
		$out = ['mark' => $mark, 'counts' => array_map('count', $sets), 'loose' => $loose, 'inbox' => count($inbox), 'all' => count($whole)];
		try {
			$cache?->set($ck, $out, self::KEEP);
		} catch (\Throwable $e) {
			// worked out again next time
		}
		return $out;
	}

	/**
	 * Rule 3, from the background job. Only what is outdated is worked out; a filing that is right costs a look at its head.
	 * Where the background does not see what the web server keeps, there is nothing to gain – and nothing is done.
	 * @param list<string> $uids
	 */
	public function freshen(array $uids): void {
		if (!FilingCache::shared()) {
			return;
		}
		$lang = \OCP\Server::get(LangService::class);
		$mine = $this->l;
		try {
			foreach ($uids as $uid) {
				$this->setsOf = $this->nodesOf = [];   // one user's filing in memory at a time
				if (!FilingSwitch::on($uid) || $this->nodes($uid) === []) {
					continue;
				}
				$h = FilingCache::open()->get('sets-' . md5($uid));
				$this->renew = is_array($h) && ((int)($h['made'] ?? 0) < time() - self::RENEW || !$this->young($h));
				$this->l = $lang->l10nOf($uid);   // the months' names in the reader's language
				if (!$this->renew && $this->head($uid) !== null && !$this->loosen($uid)) {
					continue;
				}
				$this->placed($uid);
				$this->renew = false;
				if ($this->loosen($uid)) {
					$this->placed($uid);
				}
				unset($this->setsOf[$uid]);
				$this->numbers($uid);
			}
		} finally {
			$this->l = $mine;
			$this->renew = false;
			$this->setsOf = $this->nodesOf = [];
		}
	}
}
