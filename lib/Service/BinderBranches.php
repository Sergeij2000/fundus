<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE FILING FROM THE BRANCHES (1.3.5.7, Jo: "walk into the directory tree and count there, without loading the whole stock into
 * memory"). The part of BinderService that works out what the binders hold.
 *
 * A top binder with all below it is a unit ("top" here). What it may hold is asked of the database's indexes (mayHold()): a
 * folder rule walks down its branch of the folder tree (DirTree), a word goes through the word index, types and senders through
 * theirs. Only these entries are then looked at – with the very same evaluate() and autoTabs() as before, so what a rule means is
 * written in one place only. A binder on folders, years or photos alone does not even read the entries: folder, kind and month
 * stand in the small table (entries(), light).
 *
 * RULES
 *  1. mayHold() gives too many rather than too few; evaluate() decides.
 *  2. Only the changed tops are worked out (treeKeys(): names, rules, marks by hand – and the rules of the binders named under
 *     "Not from"). The others keep what they hold. Everything anew only when something common changed (commonKey()): how words
 *     are looked for, the folders never filed, a type or sender recognised anew – and once a day (BinderKept).
 *  3. The inbox follows: out goes what a changed top now holds, in comes what it let go and nobody else holds.
 *  4. New entries are added afterwards as always (BinderService::placed()).
 * Until the folder tree is filled, wholeInParts() answers.
 * Test: tests/server/binders_branch.php – after every kind of change the same as wholeInParts().
 */
trait BinderBranches {
	/** @var array<int,int> file id => YYYYMM from the folder tree (DirTree, rule 3), 0: no date (one part, or one request) */
	private array $ymOf = [];

	/** The entries' months as kept in the database – no text is read for them. Not there yet: missing here. @return array<int,int> */
	private function monthsOf(array $ids): array {
		$miss = array_values(array_filter($ids, fn ($f) => !isset($this->ymOf[$f])));
		if ($miss !== [] && $this->store->tree()->filled()) {
			$this->ymOf += $this->store->tree()->months($miss);
		}
		return array_intersect_key($this->ymOf, array_fill_keys($ids, true));
	}

	/**
	 * Marks that this request works the filing out; the mark goes when it ends early (memory, time; 1.3.5.5) – it stood for 3
	 * minutes otherwise, and everybody was given the last result meanwhile. Given back: how far it got, 0 … 1, for the progress
	 * bar (1.2.7.45), told in steps of binders and tabs; written at most once a second – also the sign of life.
	 */
	private function startBuilding($cache, string $bk, array $nodes, bool &$over): callable {
		$over = false;
		if ($cache !== null) {
			register_shutdown_function(function () use ($cache, $bk, &$over) {
				if (!$over) {
					self::unmarkBuilding($cache, $bk);
				}
			});
		}
		$last = 0;
		$tick = function (float $share) use ($cache, $bk, $nodes, &$last) {
			if ($cache === null || time() === $last) {
				return;
			}
			$last = time();
			try {
				$cache->set($bk, ['t' => $last, 'done' => (int)floor($share * count($nodes)), 'total' => count($nodes) + 1], 600);
			} catch (\Throwable $e) {
				// no bar
			}
		};
		$tick(0);
		return $tick;
	}

	private static function unmarkBuilding($cache, string $bk): void {
		try {
			$cache?->set($bk, 0, 1);
		} catch (\Throwable $e) {
			// it runs out by itself
		}
	}

	/** The folder tree could not be used: the old way answers, and the log says why. */
	private function branchesFailed(\Throwable $e): void {
		try {
			\OCP\Server::get(\Psr\Log\LoggerInterface::class)->warning('Fundus: filing without the folder tree: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		} catch (\Throwable $x) {
			// no log
		}
	}

	/** What every top binder's result depends on. @return array<int,string> top => key */
	private function treeKeys(string $uid, array $nodes): array {
		$marks = [];
		foreach ($this->handOf($uid) as $f => $m) {
			foreach ($m as $id => $mode) {
				$marks[$id][$f] = $mode;
			}
		}
		$tops = $this->topsOf($nodes);
		$mine = [];
		$rules = [];
		$not = [];
		foreach ($nodes as $id => $n) {
			$m = $marks[$id] ?? [];
			ksort($m);
			$mine[$tops[$id]][$id] = [$n, $m, $this->slotKey($uid, self::namedLevels($n['rules']))];
			$rules[$tops[$id]][$id] = [$n['parent'], $n['rules']];
			foreach ($n['rules']['except'] ?? [] as $x) {
				if (isset($tops[$x])) {
					$not[$tops[$id]][$tops[$x]] = true;
				}
			}
		}
		$out = [];
		$named = '.' . md5((string)json_encode(self::namedFolders($nodes)));   // each may keep papers from every other binder (BinderLines, A NAMED FOLDER GOES FIRST)
		foreach ($mine as $top => $m) {
			$out[$top] = md5(json_encode([$m, array_map(fn ($t) => $rules[$t], array_keys($not[$top] ?? []))]) ?: uniqid('', true)) . $named;   // before the dot: its own rules (unsure() in BinderKept)
		}
		return $out;
	}

	private function commonKey(string $uid): string {
		return md5(json_encode([$this->store->classStamp(), $this->closedOf($uid), $this->privateFolders($uid), 'branch7']) ?: '');
	}

	/** @return array<int,int> node => its top binder */
	private function topsOf(array $nodes): array {
		$out = [];
		foreach ($nodes as $id => $n) {
			$m = $n;
			for ($g = 0; isset($nodes[$m['parent']]) && $g <= self::MAX_DEPTH + 2; $g++) {
				$m = $nodes[$m['parent']];
			}
			$out[$id] = $m['id'];
		}
		return $out;
	}

	/**
	 * @param list<int> $changed the tops to work out
	 * @param ?list<int> $old tops whose former tabs and entries go; null: there is nothing yet, the inbox is worked out whole
	 * @return array{0:array,1:array,2:array} sets, inbox, virt as wholeInParts()
	 */
	private function branches(string $uid, array $nodes, array $changed, ?array $old, array $sets, array $inbox, array $virt, callable $tick): array {
		@set_time_limit(900);
		$left = [];
		if ($old !== null) {
			// what belonged to them: their tabs as they are now, the automatic ones, and tabs deleted since (known no more)
			$drop = array_fill_keys($old, true);
			$tops = $this->topsOf($nodes + $virt);
			foreach (array_keys($sets) as $id) {
				if (isset($drop[$id]) || !isset($tops[$id]) || isset($drop[$tops[$id]]) || (!isset($nodes[$tops[$id]]))) {
					$left += $sets[$id];
					unset($sets[$id]);
				}
			}
			$virt = array_filter($virt, fn ($v) => isset($sets[$v['id']]));
		}
		$hand = $this->handOf($uid);
		$tops = $this->topsOf($nodes);
		$new = [];
		$all = count($changed) + 1;
		foreach (array_values($changed) as $i => $top) {
			$mine = array_filter($nodes, fn ($n) => $tops[$n['id']] === $top);
			[$s, $v] = $this->branch($uid, $nodes, $tops, $mine, $hand, fn (float $x) => $tick(($i + $x) / $all));
			$sets = $s + $sets;
			$virt = $v + $virt;
			foreach ($s as $set) {
				$new += $set;
			}
		}
		if ($old === null) {
			$rest = array_diff_key($this->store->tree()->ofKind($uid, [DirTree::DOC]) + array_filter($hand, fn ($m) => isset($m[self::inboxId($uid)])), $new);
		} else {
			$inbox = array_diff_key($inbox, $new);
			$rest = array_diff_key($left, $new);
			foreach ($sets as $set) {
				$rest = array_diff_key($rest, $set);
			}
		}
		foreach (array_chunk(array_keys($rest), 5000) as $chunk) {
			foreach ($this->entries($uid, $chunk, false) as $f => $d) {
				if (self::toInboxish($uid, $d, $hand[$f] ?? [])) {
					$inbox[$f] = true;
				}
			}
			$tick(count($changed) / $all);
		}
		return [$sets, $inbox, $virt];
	}

	/** One top binder with all below it. @return array{0:array<int,array<int,true>>,1:array<int,array>} the entries by node and tab, the automatic tabs */
	private function branch(string $uid, array $nodes, array $tops, array $mine, array $hand, callable $tick): array {
		// the binders named under "Not from": their rules are asked too, for the entries looked at
		$ask = $mine;
		$takes = [DirTree::DOC => true];
		$closed = $this->closedOf($uid);
		foreach ($mine as $n) {
			foreach ($n['rules']['except'] ?? [] as $x) {
				if (isset($tops[$x])) {
					$ask += array_filter($nodes, fn ($m) => $tops[$m['id']] === $tops[$x]);
				}
			}
			$media = $n['rules']['media'] ?? '';
			foreach (self::foldersOf($n['rules']) as $f) {   // CLOSED FOLDERS, rule 3: named, all kinds of it
				foreach ($closed as $c) {
					if (self::under(mb_strtolower(rtrim($f, '/'), 'UTF-8'), $c)) {
						$takes[DirTree::PICTURE] = $takes[DirTree::CLIP] = true;
					}
				}
			}
			if (array_filter($n['rules']['like'] ?? [], fn ($p) => $p['clip']) !== []) {
				$takes[DirTree::CLIP] = true;
			}
			$takes[$media === 'images' ? DirTree::PICTURE : ($media === 'clips' ? DirTree::CLIP : DirTree::DOC)] = true;
		}
		$light = true;
		foreach ($ask as $n) {
			$r = $n['rules'];
			$light = $light && ($r['words'] ?? []) === [] && ($r['senders'] ?? []) === [] && ($r['types'] ?? []) === [] && ($r['lines'] ?? []) === [] && array_diff($r['auto'] ?? [], Slots::PLAIN) === []
				&& ($r['like'] ?? []) === [] && ($r['unlike'] ?? []) === [];
		}
		$sets = array_fill_keys(array_keys($mine), []);
		$tabs = [];
		$virt = [];
		$was = $this->wordPack;
		$this->wordPack = [];
		try {
			$may = [];
			$walk = function (array $n) use (&$walk, &$may, $mine, $uid, $takes): void {
				$own = $this->mayHold($uid, $n['rules'], array_keys($takes));
				if ($own !== null) {
					$may += $own;   // those below hold no more than it
					return;
				}
				foreach ($mine as $m) {
					if ($m['parent'] === $n['id']) {
						$walk($m);
					}
				}
			};
			foreach ($mine as $n) {
				if (!isset($mine[$n['parent']])) {
					$walk($n);
				}
			}
			foreach (array_filter($mine, fn ($n) => !empty($n['rules']['alone'])) as $n) {   // what stands alone below a binder with a rule (BinderAlone)
				$may += $this->mayHold($uid, $n['rules'], array_keys($takes)) ?? [];
			}
			foreach ($mine as $n) {   // lessons hold whatever the binders above say: asked for each of them
				foreach ($n['rules']['like'] ?? [] as $p) {
					$may += $this->alikeMay($uid, $p);
				}
				foreach (array_filter($n['rules']['lines'] ?? [], fn ($l) => self::free($l)) as $l) {   // so do lines with a recipient
					$may += $this->lineMay($uid, $l, array_keys($takes));
				}
				foreach ($n['rules']['folders'] ?? [] as $fo) {   // and named folders
					$may += $this->store->tree()->inDirs($this->store->tree()->branch($uid, $fo), array_keys($takes));
				}
			}
			foreach ($hand as $f => $marks) {
				foreach ($marks as $id => $mode) {
					if ($mode > 0 && isset($mine[$id])) {
						$may[$f] = true;
					}
				}
			}
			$ids = array_keys($may);
			unset($may);
			sort($ids);
			$count = count($ids);
			for ($i = 0; $i < $count; $i += self::PART) {
				$part = array_slice($ids, $i, self::PART);
				$this->partOf = [$part[0], $part[count($part) - 1]];
				$u = $this->entries($uid, $part, $light);
				$some = $this->evaluate($ask, $u, array_intersect_key($hand, $u), fn (int $done) => $tick(($i + self::PART * $done / count($ask)) / ($count + self::PART)), $uid);
				$some = array_intersect_key($some, $mine);
				foreach ($some as $id => $set) {
					$sets[$id] += $set;
				}
				foreach ($this->autoTabs($mine, $some, $u, $virt, $uid) as $id => $set) {
					$tabs[$id] = ($tabs[$id] ?? []) + $set;
				}
				// read for this part only
				$this->headOf = $this->yearOf = $this->monthOf = $this->takenOf = $this->ymOf = $this->normOf = [];
				$this->idxMemo = null;
				unset($u, $some);
			}
		} finally {
			$this->wordPack = $was;
		}
		$virt = self::settle(self::withoutFew($virt, $tabs), $tabs);
		return [$sets + array_intersect_key($tabs, $virt), $virt];
	}

	/**
	 * What a level's rules may hold, from the indexes: rather too many than too few (rule 1). null: the level has no rules.
	 * @param int[] $takes the kinds the binder takes at all (DirTree::DOC …) @return array<int,true>|null
	 */
	private function mayHold(string $uid, array $rules, array $takes): ?array {
		$tree = $this->store->tree();
		$media = $rules['media'] ?? '';
		$what = $media === 'images' ? [DirTree::PICTURE] : ($media === 'clips' ? [DirTree::CLIP] : $takes);
		$out = [];
		$asked = false;
		foreach ($rules['folders'] ?? [] as $fo) {
			$out += $tree->inDirs($tree->branch($uid, $fo), $what);
			$asked = true;
		}
		foreach ($rules['lines'] ?? [] as $l) {
			$out += $this->lineMay($uid, $l, $takes);
			$asked = true;
		}
		foreach ($rules['years'] ?? [] as $y) {
			$out += $tree->ofKind($uid, [DirTree::PICTURE], (int)$y);
			$asked = true;
		}
		$words = $rules['words'] ?? [];
		$names = [];
		foreach ($rules['senders'] ?? [] as $x) {
			$low = mb_strtolower(trim($x), 'UTF-8');
			if (DocTypes::isAddress($low)) {
				$words[] = preg_replace('/[^\p{L}\p{N}]+/u', ' ', ltrim($low, '@')) ?? $low;   // as addressSet() looks for it
			} else {
				$names[] = DocTypes::sameName(ltrim($x, '@'));
			}
			$asked = true;
		}
		foreach ($words as $w) {
			$key = mb_strtolower($w, 'UTF-8');
			$pack = $this->wordPack[$key] ?? $this->packWord($w);
			if ($this->wordPack !== null) {
				$this->wordPack[$key] = $pack;
			}
			$out += self::unpackPart($pack, 0, PHP_INT_MAX - 1);
			$asked = true;
		}
		$names = array_filter($names, fn ($x) => $x !== '');
		if ($names !== []) {
			$out += $this->store->sentBy(function (string $s) use ($names): bool {
				$s = Names::said($s);
				foreach ($names as $x) {
					if (str_contains($s, $x)) {
						return true;
					}
				}
				return false;
			}, $uid);
		}
		if ($asked) {
			return $out;
		}
		if (($rules['types'] ?? []) !== []) {
			// (an invoice to an owners' community counts as its statement of charges: ofKinds())
			return $this->store->ofTypes(array_merge($rules['types'], in_array('settlement', $rules['types'], true) ? ['invoice'] : []));
		}
		return $media === 'images' || $media === 'clips' ? $tree->ofKind($uid, $what) : null;
	}

	/**
	 * The user's entries among $ids (in order) as universe() gives them – light: from the folder tree alone, for rules that ask
	 * for nothing but folder, kind and month (sender and type are empty then, the file is called "-").
	 */
	private function entries(string $uid, array $ids, bool $light): array {
		if ($ids === []) {
			return [];
		}
		if (!$light) {
			$hand = $this->handOf($uid, $ids);
			return array_filter($this->universe($uid, $ids), fn ($d, $f) => $d['owner'] === $uid && (self::filable($d) || max($hand[$f] ?? [0]) > 0), ARRAY_FILTER_USE_BOTH);
		}
		$tree = $this->store->tree();
		$last = $ids[count($ids) - 1];
		// many of them close together: one walk over the range instead of a question for every 500
		$rows = count($ids) >= self::PART / 2 && $last - $ids[0] < 20 * count($ids)
			? array_intersect_key($tree->rows($uid, [], [$ids[0], $last]), array_fill_keys($ids, true)) : $tree->rows($uid, $ids);
		$dirs = [];
		foreach ($rows as $r) {
			$dirs[$r['dir']] = true;
		}
		$paths = $tree->pathsOf(array_keys($dirs));
		$out = [];
		foreach ($rows as $f => $r) {
			$this->ymOf[$f] = $r['ym'];
			$out[$f] = ['path' => ($paths[$r['dir']] ?? '') . '/-', 'sender' => '', 'line' => '', 'doctype' => '', 'kind' => '', 'mime' => '', 'owner' => $uid,
				'image' => $r['what'] === DirTree::PICTURE, 'clip' => $r['what'] === DirTree::CLIP, 'mtime' => 0, 'only' => $r['what'] === DirTree::OTHER];
		}
		return $this->withoutClosed($uid, $out);
	}

	/** All the user's entries, PART at a time. @return \Generator<array<int,array>> */
	private function inParts(string $uid): \Generator {
		$ids = $this->idsSince($uid, -1, PHP_INT_MAX) ?? [];
		foreach ($this->handOf($uid) as $f => $marks) {
			if (max($marks) > 0) {
				$ids[] = $f;   // put there by hand: also what is no entry of the user's own list
			}
		}
		$ids = array_values(array_unique($ids));
		sort($ids);
		for ($i = 0, $n = count($ids); $i < $n; $i += self::PART) {
			yield $this->universe($uid, null, [], [$ids[$i], $ids[min($n, $i + self::PART) - 1]]);
		}
	}

	/**
	 * All entries at once, for the proposal, its draft and the trial of a template, which look at them again and again (1.3.5.8).
	 * A stock is mostly photos, and of a photo the rules ask nothing but its folder: all photos of a folder share ONE row here
	 * (its file is called "-"), and words that come again and again (type, sender, kind) are kept once. 400,000 entries, 40,000 of
	 * them documents: 60 MB instead of 540. Who shows a photo from this reads its path (docRows()).
	 */
	private function lean(string $uid): array {
		$out = [];
		$rows = [];
		$text = [];
		$tree = $this->store->tree();
		$ready = $tree->ready($uid, $this->docCount($uid)[0]);
		if ($ready) {
			// the photos from the small table, the others as they are
			$ids = $tree->ofKind($uid, [DirTree::DOC, DirTree::CLIP]);
			foreach ($this->handOf($uid) as $f => $marks) {
				if (max($marks) > 0) {
					$ids[$f] = true;
				}
			}
			$ids = array_keys($ids);
			sort($ids);
		}
		foreach ($ready ? $this->someEntries($uid, $ids) : $this->inParts($uid) as $u) {
			foreach ($u as $f => $d) {
				if ($d['image'] && !$d['only']) {
					$dir = DirTree::dirOf($d['path']);
					$out[$f] = $rows[$dir] ??= ['path' => $dir . '/-', 'sender' => '', 'line' => '', 'doctype' => '', 'kind' => '', 'mime' => 'image/-', 'owner' => $uid,
						'image' => true, 'clip' => false, 'mtime' => 0, 'only' => false] + (isset($d['closed']) ? ['closed' => $d['closed']] : []);
					continue;
				}
				foreach (['sender', 'line', 'doctype', 'kind', 'mime', 'owner'] as $k) {
					$d[$k] = $text[$d[$k]] ??= $d[$k];
				}
				$out[$f] = $d;
			}
		}
		if ($ready) {
			$paths = [];
			foreach ($tree->pictures($uid) as $f => $dir) {
				if (!isset($rows[$dir])) {
					$paths[$dir] ??= [];
					$paths[$dir][] = $f;
				}
			}
			foreach (array_chunk(array_keys($paths), 5000) as $chunk) {
				$never = $this->withoutClosed($uid, array_map(fn ($p) => ['path' => $p . '/-'], $tree->pathsOf($chunk)), false);
				foreach ($never as $dir => $p) {
					$row = $rows[DirTree::dirOf($p['path'])] ??= ['path' => $p['path'], 'sender' => '', 'line' => '', 'doctype' => '', 'kind' => '', 'mime' => 'image/-', 'owner' => $uid,
						'image' => true, 'clip' => false, 'mtime' => 0, 'only' => false] + (isset($p['closed']) ? ['closed' => $p['closed']] : []);
					foreach ($paths[$dir] as $f) {
						$out[$f] ??= $row;
					}
				}
			}
		}
		return $out;
	}

	private function someEntries(string $uid, array $ids): \Generator {
		foreach (array_chunk($ids, 5000) as $chunk) {
			yield $this->entries($uid, $chunk, false);
		}
	}

	/** What the rules catch, without what lies in a closed folder they do not name. */
	private function open(array $rules, array $u): array {
		$ways = array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), self::foldersOf($rules));
		return array_filter($this->levelSet($rules, $u) ?? [], fn ($f) => !isset($u[$f]['closed']) || self::names($ways, $u[$f]), ARRAY_FILTER_USE_KEY);
	}

	/** What these rules alone catch among all the user's entries (what one rule brings, a proposed rule). @return array<int,true> */
	private function caught(string $uid, array $rules): array {
		if (!$this->store->tree()->ready($uid, $this->docCount($uid)[0])) {
			// the tree still being filled: all entries, but a part at a time (1.3.5.8, Jo: "Counting …" for five minutes – they were
			// taken into memory at once here, and the request ended at PHP's limit without an answer)
			$out = [];
			foreach ($this->inParts($uid) as $u) {
				$out += $this->open($rules, $u);
				$this->headOf = [];
				$this->idxMemo = null;
			}
			return $out;
		}
		$ids = array_keys($this->mayHold($uid, $rules, [DirTree::DOC, DirTree::PICTURE, DirTree::CLIP]) ?? []);
		sort($ids);
		$out = [];
		foreach (array_chunk($ids, self::PART) as $part) {
			$out += $this->open($rules, $this->entries($uid, $part, false));
			$this->headOf = [];
			$this->idxMemo = null;
		}
		return $out;
	}

	/** A sender with one or two papers gets no tab of its own unless the reader entered it, nor anything below it. */
	private static function withoutFew(array $virt, array $tabs): array {
		foreach ($virt as $id => $v) {
			if ($v['auto'] === 'sender' && empty($v['told']) && count($tabs[$id] ?? []) < 3) {
				unset($virt[$id]);
			}
		}
		do {
			$gone = array_filter($virt, fn ($v) => $v['parent'] < 0 && !isset($virt[$v['parent']]));
			$virt = array_diff_key($virt, $gone);
		} while ($gone !== []);
		return $virt;
	}
}
