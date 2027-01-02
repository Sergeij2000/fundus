<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE NEW FILING BESIDE THE PRESENT ONE (1.3.6.87): works out where each paper would lie by the rules of Filing, and where it lies today. Reads only. It is there
 * so that the two can be compared on real documents before anything is changed over (Jo: "a move nobody can explain: no change-over").
 *
 *  1. Papers only. Photos and clips have binders that take all of their kind; nothing of that changes.
 *  2. Today the rule of a binder narrows the tabs below it. In the new filing every rule stands by itself – so what narrows a tab today is counted as part of its
 *     own rule ("number plate" above, "insurance" below: "number plate and insurance"). Without that a tab "Invoices" below a car would claim all invoices.
 *  3. Not taken over: what was learned from examples (like, unlike) and "not from" (except). What lies somewhere only because of them is told apart.
 * Part of BinderService, for the rules are read there. To go when the new filing has taken over.
 */
trait BinderNext {
	/**
	 * @param callable(int,array):void $each a paper's number and { path, was: list<int>, now: int, by, fit: list<int>, learned: bool, inbox: bool }
	 * @return array<int,array> the user's binders and tabs
	 */
	public function besideNew(string $uid, callable $each): array {
		$nodes = $this->nodes($uid);
		$parent = array_map(fn ($n) => (int)$n['parent'], $nodes);
		$hand = $this->handOf($uid);
		$ids = array_values(array_unique(array_merge($this->idsSince($uid, -1, PHP_INT_MAX) ?? [], array_keys(array_filter($hand, fn ($m) => max($m) > 0)))));
		sort($ids);
		$this->wordPack = [];
		try {
			foreach (array_chunk($ids, self::PART) as $some) {
				$this->partOf = [$some[0], $some[count($some) - 1]];
				$u = $this->universe($uid, null, [], $this->partOf);
				$marks = array_intersect_key($hand, $u);
				$was = $this->evaluate($nodes, $u, $marks, null, $uid);
				$papers = array_filter($u, fn ($d) => empty($d['image']) && empty($d['clip']) && !isset($d['closed']));
				$claims = $this->claims($nodes, array_filter($papers, fn ($d) => empty($d['only'])));
				foreach ($papers as $f => $d) {
					$in = array_keys(array_filter($was, fn ($set) => isset($set[$f])));
					$mine = $claims[$f] ?? [];
					$own = [];
					foreach ($marks[$f] ?? [] as $id => $mode) {
						if (!isset($nodes[$id])) {
							continue;
						}
						if ($mode > 0) {
							$own[] = $id;
						} else {
							$mine = array_diff_key($mine, array_fill_keys($this->subtree($nodes, $id), true));
						}
					}
					usort($own, fn ($a, $b) => $nodes[$b]['depth'] <=> $nodes[$a]['depth'] ?: $a <=> $b);
					$r = Filing::decide($mine, $own, $parent);
					$low = array_values(array_filter($in, fn ($id) => array_filter($in, fn ($x) => ($parent[$x] ?? 0) === $id) === []));
					$each((int)$f, ['path' => (string)$d['path'], 'was' => $low, 'now' => $r['at'], 'by' => $r['by'], 'fit' => $r['fit'],
						'learned' => $low !== [] && array_intersect_key($mine, array_flip($low)) === [] && $own === [], 'inbox' => self::inboxish($d)]);
				}
				$this->headOf = $this->yearOf = $this->monthOf = $this->takenOf = $this->ymOf = $this->normOf = [];
				$this->idxMemo = null;
			}
		} finally {
			$this->wordPack = null;
			$this->partOf = [0, 0];
		}
		return $nodes;
	}

	/** Who claims what, and how exactly. @return array<int,array<int,array{0:int,1:int,2:int}>> file => node => Filing::exact() */
	private function claims(array $nodes, array $u): array {
		if ($u === []) {
			return [];
		}
		$speaking = [];
		foreach ($nodes as $n) {   // as evaluate(): a kind asked for by a tab is the second sign for a word of the binders above it
			$ty = array_intersect($n['rules']['types'] ?? [], self::SPEAKING_TYPES);
			for ($m = $nodes[$n['parent']] ?? null, $g = 0; $ty !== [] && $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				$speaking[$m['id']] = array_values(array_unique(array_merge($speaking[$m['id']] ?? [], $ty)));
			}
		}
		$own = [];
		$this->uIdx = count($u) > 2000 ? self::indexOf($u) : null;   // folders and senders looked up once for all lines, as in evaluate()
		try {
			foreach ($nodes as $id => $n) {
				$own[$id] = $this->ownClaims($n['rules'], $speaking[$id] ?? [], $u);
			}
		} finally {
			$this->uIdx = null;
		}
		$out = [];
		foreach ($nodes as $id => $n) {
			foreach ($own[$id] ?? [] as $f => $c) {
				if (!$c['free']) {
					foreach (array_slice(self::narrowing($nodes, $n), 1) as $m) {   // rule 2
						if ($own[$m['id']] === null) {
							continue;
						}
						$more = $own[$m['id']][$f] ?? null;
						if ($more === null) {
							continue 2;
						}
						$c['parts'] = array_merge($c['parts'], $more['parts']);
					}
				}
				$out[$f][$id] = Filing::exact(array_values(array_unique($c['parts'], SORT_REGULAR)));
			}
		}
		return $out;
	}

	/** What one rule takes by itself, each with the things asked for by its most exact line. null: no rule. @return array<int,array{parts:array,free:bool}>|null */
	private function ownClaims(array $rules, array $speaking, array $u): ?array {
		$all = $this->levelSet($rules + ['speaking' => $speaking], $u);
		if ($all === null) {
			return null;
		}
		$types = ($rules['types'] ?? []) === [] ? [] : [['type', implode(' ', $rules['types'])]];
		$out = [];
		$lines = self::linesOf($rules);
		usort($lines, fn ($a, $b) => Filing::exact(array_merge($b, $types)) <=> Filing::exact(array_merge($a, $types)));
		foreach ($lines as $l) {
			$left = array_intersect_key($u, array_diff_key($all, $out));
			if ($left === []) {
				break;
			}
			$free = self::free($l) || (count($l) === 1 && $l[0][0] === 'folder' && $types === []);
			foreach (array_intersect_key($this->levelSet(self::oneLine($l, $rules['types'] ?? []) + ['speaking' => $speaking], $left) ?? [], $left) as $f => $_) {   // (the index knows more than $left)
				$out[$f] = ['parts' => array_merge($l, $types), 'free' => $free];
			}
		}
		foreach (array_diff_key($all, $out) as $f => $_) {   // only kinds of paper, or two weak words that hold together
			$out[$f] = ['parts' => $lines === [] ? $types : array_merge([['word', '']], $types), 'free' => false];
		}
		return $out;
	}
}
