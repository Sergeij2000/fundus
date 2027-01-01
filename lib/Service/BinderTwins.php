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
 *  6. ONE PLACE (1.3.6.46, for rules 1.3.6.47): what lies in a tab of the reader's own – by hand, as the fellow of such a paper, or because the tab's rules
 *     take it – gets no tab beside it. Until then a paper put into "Estate" lay in "Sample Bank › Account › 2021" next to it as well, and one brought into
 *     "Manuals" by its folder stayed in the tab of its maker (Jo: "it was not sorted anew").
 *
 * FIRM TABS (1.3.6.46, Jo: "I must be able to make a new tab right below one that made itself"). A tab that made itself is no row in the table, nothing can
 * hang on it. When one is made below it, the tabs on the way become own ones and remember what they stand for: rules['of'] = [level, key, name].
 *  a. Such a tab is found by its key as well as by its name: renamed, or its name become an alias, it is still the same (twinIn()).
 *  b. For everything that files or sorts it goes on as one that made itself: homeOf() leads to the binder whose order it is of. Filed into it, a paper gets
 *     its names (withTab()), and the panel shows and changes the order of that binder.
 *  c. It stands for its name only as long as that order has its level (stands()). Then it is an own tab like others.
 *  d. Empty, with nothing below it and nothing the reader has said of it, it goes again, as one that made itself does (loosen(), 1.3.6.83, Jo: "Accounting" stood
 *     there empty after its mails had gone to the company, and he had to remove it by hand). Should a paper bear the name again, it makes itself again.
 * Asked for by evaluate() (who holds it) and autoTabs() (which tabs are made), both through orderOf() and groupsOf() – never worked out a second way.
 * Tests: tests/server/binder_twins.php, tests/server/binder_firm.php
 */
trait BinderTwins {
	/** @var array<int,array<int,true>> own tab => papers it holds by rule 1 alone, as the last evaluate() found */
	private array $twinOf = [];
	/** @var array<string,array<string,array<int,mixed>>> values just read, for autoTabs() right after */
	private array $twinVals = [];

	/** @var array<int,array<int,array<int,true>>> node => own tab below it => papers in that tab or deeper (rule 6), as the last evaluate() found */
	private array $held = [];

	/** Rule 6: what the own tabs hold by themselves – rules, lessons, by hand –, for the nodes above them that have an order. */
	private function holdBelow(array $nodes, array $auto): void {
		$this->held = [];
		if (array_filter($nodes, fn ($n) => ($n['rules']['auto'] ?? []) !== [] || ($n['rules']['like'] ?? []) !== []) === []) {
			return;   // nothing makes tabs here
		}
		foreach ($auto as $id => $set) {
			for ($n = $nodes[$id] ?? null, $g = 0; $set !== [] && $n !== null && $n['parent'] !== 0 && $g <= self::MAX_DEPTH; $n = $nodes[$n['parent']] ?? null, $g++) {
				$this->held[$n['parent']][$n['id']] = ($this->held[$n['parent']][$n['id']] ?? []) + $set;
			}
		}
	}

	/**
	 * One level of the order below an own node: groupsOf(), each with the own tab it leads to (rules 1 and a), without what lies in another own tab (rule 6).
	 * @return array<string,array{name:string,sort:int,set:array<int,true>,own:?int}>
	 */
	private function groupsAt(string $uid, array $o, int $li, array $set, array $u, array $nodes, int $id): array {
		$groups = $this->groupsOf($uid, $o, $li, $set, $u);
		$tabs = self::ownTabs($nodes, $id);
		$held = array_intersect_key($this->held[$id] ?? [], $nodes);
		foreach ($groups as $k => $g) {
			$c = $tabs === [] || $g['sort'] === 1 ? null : $this->twinIn($uid, $nodes, $tabs, $id, $o['levels'][$li], (string)$k, $g['name']);
			foreach ($held as $tab => $in) {
				if ($tab !== $c) {
					$g['set'] = array_diff_key($g['set'], array_diff_key($in, $held[$c ?? 0] ?? []));
				}
			}
			if ($g['set'] === []) {
				unset($groups[$k]);
			} else {
				$groups[$k] = $g + ['own' => $c];
			}
		}
		return $groups;
	}

	/** Rules 1 and a: the own tab for a value of a level. $tabs: ownTabs() */
	private function twinIn(string $uid, array $nodes, array $tabs, int $id, string $kind, string $key, string $name): ?int {
		if (isset($tabs[self::twinKey($name)])) {
			return $tabs[self::twinKey($name)];
		}
		foreach ($nodes as $c => $n) {
			$of = $n['parent'] === $id ? $n['rules']['of'] ?? null : null;
			if ($of === null || $of[0] !== $kind) {
				continue;
			}
			if ($of[1] === $key) {
				return $c;
			}
			// its name was entered since, or became an alias
			$s = $this->slotStore($uid);
			$as = in_array($kind, Slots::PLAIN, true) ? null : $this->enteredAs($s, $kind, $of[2]);
			if ($as !== null && in_array($key, [Slots::nameKey($as), self::renamed($s['names'][$kind] ?? [], [Slots::nameKey($as), $as])[0]], true)) {
				return $c;
			}
		}
		foreach ($kind === 'person' && ($firm = Firms::recipientKey($name)) !== '' ? $nodes : [] as $c => $n) {   // made firm when a recipient's tab had the legal form (Firms, rule 8)
			$of = $n['parent'] === $id ? $n['rules']['of'] ?? null : null;
			if ($of !== null && $of[0] === $kind && Firms::recipientKey((string)$of[2]) === $firm) {
				return $c;
			}
		}
		// made firm when company names were cut (Firms, rule 7)
		foreach ($kind !== 'person' && (in_array($kind, Slots::NAMES, true) || Slots::own($kind)) ? Firms::once($name) : [] as $o) {
			foreach ($nodes as $c => $n) {
				$of = $n['parent'] === $id ? $n['rules']['of'] ?? null : null;
				if ($of !== null && $of[0] === $kind && in_array($of[1], [mb_strtolower($o, 'UTF-8'), Slots::nameKey($o)], true)) {
					return $c;
				}
			}
		}
		return null;
	}

	/** Rule c: does this own tab stand for a value of the order above it? */
	private static function stands(array $nodes, array $n): bool {
		$of = $n['rules']['of'] ?? null;
		if ($of === null || ($n['rules']['auto'] ?? []) !== []) {
			return false;
		}
		for ($m = $nodes[$n['parent']] ?? null, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
			if (($m['rules']['auto'] ?? []) !== []) {
				return in_array($of[0], $m['rules']['auto'], true);
			}
			if (!isset($m['rules']['of'])) {
				return false;
			}
		}
		return false;
	}

	/** Rule b: the binder or tab whose order a place belongs to; an own one that stands for nothing: itself. */
	private function homeOf(string $uid, int $id): int {
		$id = $this->realOf($uid, $id);
		$nodes = $this->nodes($uid);
		for ($g = 0; isset($nodes[$id]) && $g <= self::MAX_DEPTH && self::stands($nodes, $nodes[$id]); $g++) {
			$id = $nodes[$id]['parent'];
		}
		return $id;
	}

	/** The firm tabs of a binder's order. @return list<int> */
	private function firmBelow(array $nodes, int $home): array {
		return array_values(array_filter($this->subtree($nodes, $home), fn ($x) => $x !== $home && self::stands($nodes, $nodes[$x])));
	}

	/**
	 * A new binder or tab, also below a tab that made itself: that one, and those above it that made themselves, become firm.
	 * @return array{id:int,made:list<int>} made: all that came into being, from the top (they go when the step is taken back)
	 */
	public function addTab(string $uid, int $parent, string $name): array {
		return OneCommit::run($this->db, function () use ($uid, $parent, $name): array {
			$made = [];
			if ($parent < 0) {
				[$parent, $made] = $this->firm($uid, $parent);
			}
			$id = $this->add($uid, $parent, $name);
			return ['id' => $id, 'made' => array_merge($made, [$id])];
		});
	}

	/** @return array{0:int,1:list<int>} the own tab in its place, and what was made for it */
	private function firm(string $uid, int $tab): array {
		$virt = $this->placed($uid, true)['virt'] ?? $this->last($uid)['virt'] ?? [];
		$way = [];
		for ($id = $tab, $g = 0; $id < 0 && isset($virt[$id]) && $g <= self::ORDER_DEPTH; $g++) {
			array_unshift($way, $virt[$id]);
			$id = $virt[$id]['parent'];
		}
		if ($id <= 0 || $way === [] || array_filter($way, fn ($v) => !empty($v['none'])) !== []) {
			throw new \InvalidArgumentException($this->l->t('That filing binder is not there any more.'));
		}
		if ($this->own($uid, $id)['depth'] + count($way) >= self::MAX_DEPTH) {   // before anything is made
			throw new \InvalidArgumentException($this->l->t('At most %s levels.', [self::MAX_DEPTH]));
		}
		$made = [];
		foreach ($way as $v) {   // commits: a few tabs, inside the one commit
			$nodes = $this->nodes($uid);
			$have = $this->twinIn($uid, $nodes, self::ownTabs($nodes, $id), $id, $v['auto'], (string)$v['key'], $v['name']);   // made firm a moment ago
			if ($have === null) {
				$have = $this->add($uid, $id, $v['name']);
				$this->set($uid, $have, null, ['of' => [$v['auto'], (string)$v['key'], $v['name']]]);
				$made[] = $have;
			}
			$id = $have;
		}
		return [$id, $made];
	}

	/**
	 * Rule d, after a count. @param int $not a tab somebody is looking at right now @return bool some went
	 */
	private function loosen(string $uid, int $not = 0): bool {
		$nodes = $this->nodes($uid);
		$firm = array_filter($nodes, fn ($n) => isset($n['rules']['of']) && $n['id'] !== $not && $n['name'] === $n['rules']['of'][2] && self::stands($nodes, $n)
			&& $n['rules'] == self::cleanRules(['of' => $n['rules']['of']]));   // neither renamed nor given rules
		$count = $firm === [] ? [] : $this->numbers($uid)['counts'];   // kept: a look costs nothing. Without the private files while those are locked, so only a hint
		$firm = array_filter($firm, fn ($n) => ($count[$n['id']] ?? 0) === 0);
		if ($firm === []) {
			return false;
		}
		$p = $this->placed($uid);
		if (!empty($p['stale'])) {
			return false;   // the last result, not today's
		}
		$hand = [];
		foreach ($this->handOf($uid) as $marks) {
			$hand += $marks;
		}
		$gone = false;
		uasort($firm, fn ($a, $b) => $b['depth'] <=> $a['depth']);   // from below: one may hang on another
		foreach ($firm as $id => $n) {   // commits: one per tab, hardly ever more than one
			if (($p['sets'][$id] ?? []) === [] && !isset($hand[$id]) && array_filter($nodes, fn ($x) => $x['parent'] === $id) === []
				&& array_filter($p['virt'], fn ($v) => $v['parent'] === $id && ($p['sets'][$v['id']] ?? []) !== []) === []) {
				$this->delete($uid, $id);
				unset($nodes[$id]);
				$gone = true;
			}
		}
		return $gone;
	}

	/**
	 * The tabs that made themselves, of a result from before some of them became firm: those go, and what hung on them hangs on the own ones, with the
	 * numbers it will have after the next count. Without this each stood there twice until then. @return array{0:array<int,array>,1:array<int,int>} the tabs; new number => old number
	 */
	private function rebased(string $uid, array $virt): array {
		$nodes = $this->nodes($uid);
		if (array_filter($nodes, fn ($n) => isset($n['rules']['of'])) === []) {
			return [$virt, []];
		}
		uasort($virt, fn ($a, $b) => $a['depth'] <=> $b['depth']);
		$to = [];
		$out = [];
		foreach ($virt as $id => $v) {
			$up = $to[$v['parent']] ?? $v['parent'];
			$own = $up > 0 && empty($v['none']) ? $this->twinIn($uid, $nodes, self::ownTabs($nodes, $up), $up, $v['auto'], (string)$v['key'], $v['name']) : null;
			$new = $own ?? ($up === $v['parent'] ? $id : self::autoId($up, $v['auto'], (string)$v['key']));
			if ($new !== $id) {
				$to[$id] = $new;
			}
			if ($own === null) {
				$out[$new] = ['id' => $new, 'parent' => $up] + $v;
			}
		}
		return [$out, array_flip($to)];
	}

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
		$this->holdBelow($nodes, $auto);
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
		foreach ($own === [] ? [] : $this->groupsAt($uid, $o, $li, $set, $u, $nodes, $id) as $g) {
			$c = $g['own'];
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
