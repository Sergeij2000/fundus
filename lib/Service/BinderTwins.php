<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * ONE NAME, ONE TAB (1.3.6.34, Jo: "the clips always have two equal places now"). A binder can have tabs of the reader's own and an order that makes
 * tabs by itself ("Sorted by"). Both came to a tab "Newspaper" – one made by hand or by a proposal, one made by the order –, and each paper lay in both.
 * It had been so since tabs make themselves (1.2.7.46); it showed as soon as a binder had both.
 *
 * RULES
 *  1. Where the first level of a binder's order leads to a name the binder has a tab of its own for, that tab takes the paper. No second one beside it.
 *  2. The further levels go on inside it, unless it has an order of its own.
 *  3. What the reader said wins: taken out of the tab by hand, or sent away from it by example ('unlike'), a paper does not come back this way – it
 *     lies in the binder itself then, not in a tab of the same name.
 *  4. Filed into the binder itself the paper follows the order as always: that is no second place to be cleared away (twinOf).
 *  5. Compared as names are everywhere: Slots::nameKey().
 * Asked for by evaluate() (who holds it) and autoTabs() (which tabs are made), both through orderOf() and groupsOf() – never worked out a second way.
 * Test: tests/server/binder_twins.php
 */
trait BinderTwins {
	/** @var array<int,array<int,true>> own tab => papers it holds by rule 1 alone, as the last evaluate() found */
	private array $twinOf = [];
	/** @var array<string,array<string,array<int,mixed>>> values just read, for autoTabs() right after */
	private array $twinVals = [];

	/** The own tabs right below a node, by their names. @return array<string,int> */
	private static function ownTabs(array $nodes, int $id): array {
		$out = [];
		foreach ($nodes as $c => $n) {
			if ($n['parent'] === $id && $c !== $id && ($k = self::twinKey($n['name'])) !== '') {
				$out[$k] ??= $c;
			}
		}
		return $out;
	}

	private static function twinKey(string $name): string {
		return Slots::nameKey($name) ?: mb_strtolower(trim($name), 'UTF-8');
	}

	/** Rule 1, for evaluate(): $auto with the papers the order leads to the own tabs. $hand: what was done by hand. */
	private function twins(string $uid, array $nodes, array $u, array $auto, array $hand): array {
		$this->twinOf = $this->twinVals = [];
		$sorted = array_filter($nodes, fn ($n) => ($n['rules']['auto'] ?? []) !== []);
		uasort($sorted, fn ($a, $b) => $a['depth'] <=> $b['depth']);   // from the top: what a tab takes may go on into a tab of its own
		foreach ($uid === '' ? [] : $sorted as $id => $n) {
			$o = self::ownTabs($nodes, $id) === [] || ($auto[$id] ?? []) === [] ? null : $this->orderOf($uid, $nodes, $n, $auto[$id], $u, true);
			if ($o !== null) {
				$auto = $this->twinsBelow($uid, $nodes, $o, $id, 0, $o['set'], $u, $auto, $hand);
			}
		}
		return $auto;
	}

	/** Rules 1 and 3 for the own tabs below $id; then on into them with the next level, as autoSplit() goes (rule 2). */
	private function twinsBelow(string $uid, array $nodes, array $o, int $id, int $li, array $set, array $u, array $auto, array $hand): array {
		$own = $li < count($o['levels']) && $set !== [] ? self::ownTabs($nodes, $id) : [];
		foreach ($own === [] ? [] : $this->groupsOf($uid, $o, $li, $set, $u) as $g) {
			$c = $g['sort'] === 1 ? null : $own[self::twinKey($g['name'])] ?? null;
			if ($c === null) {
				continue;
			}
			$come = array_filter(array_diff_key($g['set'], $auto[$c] ?? []), fn ($f) => ($hand[$f][$c] ?? 0) >= 0, ARRAY_FILTER_USE_KEY);
			foreach ($come === [] ? [] : $nodes[$c]['rules']['unlike'] ?? [] as $p) {
				$come = array_diff_key($come, $this->alikeSet($p, array_intersect_key($u, $come)));
			}
			if ($come !== []) {
				$auto[$c] = ($auto[$c] ?? []) + $come;
				$this->twinOf[$c] = ($this->twinOf[$c] ?? []) + $come;
			}
			if (($nodes[$c]['rules']['auto'] ?? []) === []) {
				$auto = $this->twinsBelow($uid, $nodes, $o, $c, $li + 1, array_intersect_key($g['set'], $auto[$c] ?? []), $u, $auto, $hand);
			}
		}
		return $auto;
	}

	/**
	 * How a node sorts these entries: its levels, the entries that take part, the years read on them, its folders and the values of its placeholders.
	 * null: it does not. $keep: the values are kept for the next call. @return ?array{levels:list<string>,set:array<int,true>,years:array,folders:list<string>,vals:array}
	 */
	private function orderOf(string $uid, array $nodes, array $n, array $set, array $u, bool $keep = false): ?array {
		$id = $n['id'];
		$levels = $n['rules']['auto'] ?? [];
		// years marked on the papers (1.3.6.7, rule 11 in BinderAlike): tabs by them, also where no tabs were asked for
		$said = array_filter($n['rules']['like'] ?? [], fn ($p) => Alike::yearMark($p['m']) !== null) !== [];
		if (($levels === [] && !$said) || $n['depth'] >= self::ORDER_DEPTH) {
			return null;
		}
		$mine = array_intersect_key($set, $u);
		$years = $said ? $this->saidYears($n, array_intersect_key($u, $mine)) : [];
		if ($levels === []) {
			$levels = ['year'];
			$mine = array_intersect_key($mine, array_filter($years));   // only papers of that lesson, and only with a year on them
		}
		foreach ($years === [] ? [] : $this->ownYears($nodes, $id) as $y => $_) {
			$mine = array_diff_key($mine, array_filter($years, fn ($x) => $x === $y));   // they lie in the reader's own tab
		}
		// a tab below names a closed folder: what it holds is counted here, but gets no year or folder tab beside it
		$ways = null;
		foreach ($mine as $f => $_) {
			if (isset($u[$f]['closed']) && !self::names($ways ??= self::namedOnTheWay($nodes, $id), $u[$f])) {
				unset($mine[$f]);
			}
		}
		if ($mine === []) {
			return null;
		}
		// "folder below": below the folder in its rules or the nearest one above it; none: the folder a document lies in
		$folders = [];
		for ($m = $n, $g = 0; $m !== null && $folders === [] && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
			$folders = array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), $m['rules']['folders'] ?? []);
		}
		// texts are read for these values: what evaluate() asked a moment ago is not asked again
		$mk = $id . '|' . implode(',', $levels) . '|' . $this->slotKey($uid, $levels);
		$had = $this->twinVals[$mk] ?? ['ids' => [], 'vals' => []];
		unset($this->twinVals[$mk]);
		$vals = $had['vals'];
		foreach ($this->slotValues($uid, $levels, array_keys(array_diff_key($mine, $had['ids'])), $u) as $k => $list) {
			$vals[$k] = ($vals[$k] ?? []) + $list;
		}
		if ($keep) {
			$this->twinVals[$mk] = ['ids' => $mine, 'vals' => $vals];
		}
		$levels = array_values(array_filter($levels, fn ($k) => in_array($k, Slots::PLAIN, true) || isset($vals[$k])));   // an own placeholder that is gone
		return $levels === [] ? null : ['levels' => $levels, 'set' => $mine, 'years' => $years, 'folders' => $folders, 'vals' => $vals];
	}

	/** One level: the entries by what it says of them; without an entry here: they stay in the tab above. $o: orderOf(). @return array<string,array{name:string,sort:int,set:array<int,true>}> */
	private function groupsOf(string $uid, array $o, int $li, array $set, array $u): array {
		['levels' => $levels, 'years' => $years, 'folders' => $folders, 'vals' => $vals] = $o;
		$kind = $levels[$li];
		$dates = $kind === 'year' || $kind === 'month' ? $this->docDates($u, array_keys($set)) : [];
		foreach ($dates === [] && $years === [] ? [] : array_intersect_key($years, $set) as $f => $y) {
			if (in_array($kind, ['year', 'month'], true)) {
				$dates[$f] = self::inYear($dates[$f] ?? '', $y, $kind);
			}
		}
		$groups = [];
		foreach ($set as $f => $_) {
			$d = $u[$f];
			$k = null;
			if ($kind === 'year' || $kind === 'month') {
				$ym = $dates[$f] ?? '';
				if ($ym === '') {
					continue;
				}
				if ($kind === 'year') {
					[$k, $name, $sort] = [substr($ym, 0, 4), substr($ym, 0, 4), -(int)substr($ym, 0, 4)];
				} elseif ($li > 0 && $levels[$li - 1] === 'year') {
					$mm = (int)substr($ym, 5, 2);
					// the month's name alone (1.2.7.47, Jo: "06 Juni" looked bad) – sorted by its number all the same
					[$k, $name, $sort] = [sprintf('%02d', $mm), $this->monthName($mm), -$mm];
				} else {
					[$k, $name, $sort] = [$ym, $this->monthName((int)substr($ym, 5, 2)) . ' ' . substr($ym, 0, 4), -(int)str_replace('-', '', $ym)];
				}
			} elseif ($kind === 'folder') {
				$p = (string)$d['path'];
				$low = mb_strtolower($p, 'UTF-8');
				$seg = null;
				// the how-manieth folder level (1.2.7.50: "per folder below" again below it goes one level deeper)
				$nth = count(array_filter(array_slice($levels, 0, $li), fn ($x) => $x === 'folder'));
				foreach ($folders as $fo) {
					if (str_starts_with($low, $fo . '/')) {
						$parts = explode('/', mb_substr($p, mb_strlen($fo, 'UTF-8') + 1, null, 'UTF-8'));
						array_pop($parts);   // the file's own name
						$seg = $parts[$nth] ?? null;   // none: it lies higher up – it stays in the tab above
						break;
					}
				}
				if ($folders === []) {
					// without a folder in the rules: the folder a document lies in – nothing deeper below it
					$dir = dirname($p);
					$seg = $nth > 0 || $dir === '/' || $dir === '.' ? null : basename($dir);
				}
				if ($seg === null || trim($seg) === '') {
					continue;
				}
				[$k, $name, $sort] = [mb_strtolower($seg, 'UTF-8'), $seg, 0];
			} else {
				$v = $vals[$kind][$f] ?? null;
				if ($v === null && $kind === 'sender') {
					continue;   // as with senders of one or two papers: in the tab above
				}
				// last of all, in sight (BinderOrder, rule 4); the key is no word a paper could have
				[$k, $name, $sort] = $v === null ? ['-', str_replace('{name}', $this->levelName($uid, $kind), $this->l->t('without {name}')), 1] : [$v[0], $v[1], 0];
			}
			$groups[$k] ??= ['name' => $name, 'sort' => $sort, 'set' => []];
			$groups[$k]['set'][$f] = true;
		}
		return $groups;
	}
}
