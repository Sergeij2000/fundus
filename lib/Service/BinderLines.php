<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE LINES OF A BINDER'S RULES (1.3.6.38). Jo: the papers to Erika that name Garden Road belong into the tab "Garden Road", and besides all papers to the
 * company that owns the house. "That has to be definable somewhere in the rules of a tab." The part of BinderService for it; in the browser: comesIn() in
 * js/binders 01-lines.js.
 *
 * RULES
 *  1. "Comes in" is a list of lines: one of them is enough, within a line everything has to hold. A line of one word, sender or folder stands where it always
 *     stood (words, senders, folders); all others in 'lines': a list of parts [kind, value] – to: recipient, from: sender, word, folder,
 *     and a level of the kind "name" (KINDS in Slots, 1.3.6.39): doctor, bank, sender ("from": addresses, and names of before 1.3.6.40), one's own ("p:…") – named after the level it was entered at.
 *  2. A recipient is whom PaperRoles read on the paper, or the patient of a letter to a practice. Written in any order; what was put together or renamed at the
 *     tabs "Recipient" counts here, too. Doctor and bank are senders. At a level of one's own it is either: a property manager's letters and those to him.
 *  3. A line with a recipient (or a level of one's own, which may be one) holds by itself, whatever the binders above ask for (Jo agreed, 30.12.): all letters to the company come, also those without the
 *     word the binder above wants. It is no way round "Not from", private and closed folders. All other lines are cut with the binders above, as ever.
 *  4. Beside a recipient a word is looked for in the whole text, for whom the paper is for is certain already; "Garden Str." is "Garden Straße". Without one it
 *     has to stand in the name, the title or at the beginning, like every rule word; joined with something else it is no weak sign (BinderJoined, rule 3).
 *  5. "-word": must not be there. A line needs something that must.
 *  6. Recipients and levels of one's own are somebody's own: no template carries them (withoutPersons()).
 *  8. A name goes with all it was entered as at its level: its other spellings (aliases, BinderOrder::levelAlso()) and what a star means (Names, rule 7).
 *  7. A name is typed nowhere but at a level that takes one (Jo, 30.12.), and there the known ones are shown before anything is typed: namesFor(), the one
 *     list for all such fields (js/ask 06-names.js). Either order of the name, any part of it.
 * Tests: tests/server/binder_lines.php, tests/ui/rule_lines.js
 *
 * A NAMED FOLDER GOES FIRST (1.3.6.48, Jo: "a folder named explicitly shall always hold and show the documents in it; that goes before other rules")
 *  a. A line that is one folder and nothing else holds by itself, like one with a recipient (rule 3): whatever the binders above ask for. Until then a tab
 *     "Manuals" with the folder of all manuals showed only those Fundus had recognised as manuals, because the binder above asked for that.
 *  b. A document in such a folder lies in no binder or tab that wants it for another reason – a word, a sender, a kind of paper. Above and below the tab that
 *     names the folder all stays as it is, and two that name it both show it.
 *  c. Before it goes only what was done with the document itself: filed by hand, along with one like it, or taken out (then it lies in the inbox).
 *  d. Papers only. Photos and clips have binders that take all of their kind; "All photos" would lose those of a folder with a tab of its own.
 *  e. A folder joined with something ("folder and word") is a condition, not a place: rules as ever. So is one in a binder that asks for kinds of paper.
 * One change of a folder rule counts all binders anew, since each may lose or get papers (treeKeys()). Test: tests/server/binder_folders.php
 */
trait BinderLines {
	/** The folders named by rule a, in lower case, with those who name them. @return array<string,list<int>> */
	private static function namedFolders(array $nodes): array {
		$out = [];
		foreach ($nodes as $id => $n) {
			if (($n['rules']['types'] ?? []) === [] && ($n['rules']['media'] ?? '') === '') {
				foreach ($n['rules']['folders'] ?? [] as $f) {
					$out[mb_strtolower(rtrim($f, '/'), 'UTF-8')][] = $id;
				}
			}
		}
		ksort($out);
		return $out;
	}

	/** Rule b: $auto without what a named folder keeps for others. $all: all of the user's nodes, $auto may be of some of them. */
	private function foldersFirst(array $all, array $u, array $auto): array {
		$named = self::namedFolders($all);
		if ($named === []) {
			return $auto;
		}
		$mine = [];   // folder of a document => the nodes that may have what lies in it, null: all
		$mayOf = function (string $dir) use (&$mine, $named, $all): ?array {
			if (!array_key_exists($dir, $mine)) {
				$may = [];
				for ($d = $dir; $d !== ''; $d = substr($d, 0, (int)strrpos($d, '/'))) {
					foreach ($named[$d] ?? [] as $id) {
						$may += $this->wayUp($all, $id) + array_fill_keys($this->subtree($all, $id), true);
					}
				}
				$mine[$dir] = $may === [] ? null : $may;
			}
			return $mine[$dir];
		};
		foreach ($auto as $id => $set) {
			foreach ($set as $f => $_) {
				$d = $u[$f];
				if (!empty($d['image']) || !empty($d['clip'])) {
					continue;   // rule d
				}
				$low = mb_strtolower((string)$d['path'], 'UTF-8');
				$may = $mayOf(substr($low, 0, (int)strrpos($low, '/')));
				if ($may !== null && !isset($may[$id])) {
					unset($auto[$id][$f]);
				}
			}
		}
		return $auto;
	}

	private const PARTS = ['to', 'doctor', 'bank', 'sender', 'from', 'word', 'folder'];
	private const LEVEL = ['to' => 'person', 'from' => 'sender'];
	private const SINGLE = ['word' => 'words', 'from' => 'senders', 'folder' => 'folders'];

	/** @var array<string,array<int,true>> user and recipient => all entries (one request) */
	private array $toMem = [];

	/** For cleanRules(): the lines as they are kept, and what of them belongs to words, senders and folders (rule 1). @return array{0:list<list<array{0:string,1:string}>>,1:array<string,list<string>>} */
	private static function cleanLines(mixed $in): array {
		$out = [];
		$single = [];
		foreach (is_array($in) ? array_slice($in, 0, 200) : [] as $line) {
			$parts = [];
			$must = false;
			foreach (is_array($line) ? array_slice($line, 0, 8) : [] as $p) {
				$k = is_array($p) ? (string)($p[0] ?? '') : '';
				$v = is_array($p) && is_scalar($p[1] ?? null) ? mb_substr(trim(preg_replace('/\s+/u', ' ', (string)$p[1]) ?? ''), 0, 200, 'UTF-8') : '';
				if ($k === 'folder') {
					$v = '/' . trim(str_replace('\\', '/', $v), '/');
				}
				if ($k === 'from' && Names::isWild($v)) {
					$k = 'sender';
				}
				if ((!in_array($k, self::PARTS, true) && !(Slots::own($k) && Slots::ok($k))) || in_array($v, ['', '/', '-'], true)) {
					continue;
				}
				$parts[$k . ' ' . mb_strtolower($v, 'UTF-8')] = [$k, $v];
				$must = $must || !($k === 'word' && $v[0] === '-');
			}
			$parts = array_values($parts);
			if (!$must) {
				continue;   // rule 5
			}
			if (count($parts) === 1 && isset(self::SINGLE[$parts[0][0]])) {
				$single[self::SINGLE[$parts[0][0]]][] = $parts[0][1];
			} else {
				$out[json_encode($parts)] = $parts;
			}
		}
		return [array_slice(array_values($out), 0, 100), $single];
	}

	/** "Comes in" as the reader sees it: every line, those of one word, sender or folder first. */
	private static function linesOf(array $rules): array {
		$out = [];
		foreach (self::SINGLE as $k => $list) {
			foreach ($rules[$list] ?? [] as $v) {
				$out[] = [[$k, $v]];
			}
		}
		return array_merge($out, $rules['lines'] ?? []);
	}

	/** The rules of one line alone. */
	private static function oneLine(array $line, array $types = []): array {
		return self::cleanRules(['lines' => [$line], 'types' => $types]);
	}

	/** Rule 3. */
	private static function free(array $line): bool {
		return array_filter($line, fn ($p) => $p[0] === 'to' || Slots::own($p[0])) !== [];
	}

	/** The rules with nothing but what holds by itself: lines with a recipient, named folders (rule a); null: there is none. */
	private static function freeRules(array $rules): ?array {
		$lines = array_values(array_filter($rules['lines'] ?? [], fn ($l) => self::free($l)));
		$folders = $rules['folders'] ?? [];
		return $lines === [] && $folders === [] ? null : ['lines' => $lines, 'folders' => $folders] + self::cleanRules(['types' => $rules['types'] ?? [], 'media' => $rules['media'] ?? '']);
	}

	/** Rule 6. */
	public static function withoutPersons(array $rules): array {
		return ['lines' => array_values(array_filter($rules['lines'] ?? [], fn ($l) => !self::free($l)))] + $rules;
	}

	/**
	 * What comes in when two binders are made one – the one place for the filing and the templates (1.3.6.38). One without rules of its own takes the other's.
	 * Lessons and "Not from" are for the caller to join.
	 */
	public static function mergedRules(array $into, array $from): array {
		$empty = fn ($r) => self::linesOf($r) === [] && $r['types'] === [] && ($r['media'] ?? '') === '';
		if ($empty($from)) {
			return $into;
		}
		if ($empty($into)) {
			// what comes in, and nothing else of it: its order went with the rest, and with it all tabs that had made themselves (1.3.6.85)
			return array_intersect_key($from, array_flip(['words', 'senders', 'folders', 'lines', 'types', 'years', 'media'])) + (($into['auto'] ?? []) === [] ? ['auto' => $from['auto'] ?? []] : []) + $into;
		}
		$r = $into;
		foreach (['words', 'senders', 'folders', 'lines'] as $k) {
			$r[$k] = array_values(array_unique(array_merge($into[$k], $from[$k]), SORT_REGULAR));
		}
		// both only some types: both sets; one of them all types: all
		$r['types'] = $into['types'] !== [] && $from['types'] !== [] ? array_values(array_unique(array_merge($into['types'], $from['types']))) : [];
		$r['media'] = ($from['media'] ?? '') !== '' ? $from['media'] : ($into['media'] ?? '');
		return $r;
	}

	/** All folders a binder's rules name. @return list<string> */
	private static function foldersOf(array $rules): array {
		$out = $rules['folders'] ?? [];
		foreach ($rules['lines'] ?? [] as $l) {
			foreach ($l as [$k, $v]) {
				if ($k === 'folder') {
					$out[] = $v;
				}
			}
		}
		return $out;
	}

	/** The levels whose names the count of a binder depends on: its order, and the names a line goes by. */
	private static function namedLevels(array $rules): array {
		$out = $rules['auto'] ?? [];
		foreach (array_merge([], ...($rules['lines'] ?? [])) as [$k]) {
			$out[] = self::LEVEL[$k] ?? (Slots::ok($k) ? $k : null);
		}
		return array_values(array_unique(array_filter($out)));
	}

	/** The entries of $u one of these lines holds for. @return array<int,true> */
	private function linesSet(array $lines, array $u): array {
		$out = [];
		foreach ($lines as $l) {
			$out += $this->lineSet($l, $u);
		}
		return $out;
	}

	private function lineSet(array $line, array $u): array {
		$free = self::free($line);
		$order = array_flip(self::PARTS);
		usort($line, fn ($a, $b) => ($order[$a[0]] ?? 0) <=> ($order[$b[0]] ?? 0));   // the recipient first: it leaves the fewest to look at
		$set = $u;
		$not = [];
		foreach ($line as [$k, $v]) {
			if ($set === []) {
				return [];
			}
			if ($k === 'word' && $v[0] === '-') {
				$not[] = substr($v, 1);
				continue;
			}
			$have = match ($k) {
				'to' => $this->sentTo((string)(reset($u)['owner'] ?? ''), $v),
				'word' => $this->wordIn($v, $set, $free),
				'folder', 'from' => $this->levelSet(self::cleanRules([self::SINGLE[$k] => [$v]]), $set) ?? [],
				default => $this->byName((string)(reset($u)['owner'] ?? ''), $k, $v, $set),
			};
			$set = array_intersect_key($set, $have);
		}
		foreach ($not as $v) {
			$set = array_diff_key($set, $set === [] ? [] : $this->wordIn($v, $set, $free));
		}
		return array_map(fn () => true, $set);
	}

	/** Rule 4. @return array<int,mixed> */
	private function wordIn(string $w, array $u, bool $whole): array {
		$out = [];
		foreach (self::isJoined($w) ? [$w] : self::spelled($w) as $x) {
			$c = $this->wordSet($x, $u);
			$out += $c === [] ? [] : ($whole ? $this->textHits($x, $c) : $this->headHits($x, $c));
		}
		return $out;
	}

	/** A street is written in three ways. @return list<string> */
	private static function spelled(string $w): array {
		return preg_match('/^(.*\p{L})?(stra(?:ß|ss)e|str\.?)(\s+\d.*)?$/iu', $w, $m) === 1 && ($m[1] ?? '') !== ''
			? array_map(fn ($s) => $m[1] . $s . ($m[3] ?? ''), ['straße', 'strasse', 'str']) : [$w];
	}

	/** Those of $c whose name, title or text has these words side by side. One word: the index has said it already. @return array<int,true> */
	private function textHits(string $w, array $c): array {
		if (self::isJoined($w) || !str_contains(trim(Alike::norm($w)), ' ')) {
			return $c;
		}
		$hits = [];
		foreach (array_chunk(array_keys($c), 100) as $some) {
			$docs = $this->store->docs($some);
			$text = $this->store->contents($some);
			foreach ($some as $f) {
				if (Alike::has(Alike::norm(($docs[$f]['name'] ?? '') . "\n" . ($docs[$f]['title'] ?? '')) . Alike::norm((string)($text[$f] ?? '')), $w)) {
					$hits[$f] = true;
				}
			}
		}
		return $hits;
	}

	/** Rule 2. @return array<int,true> of all users: cut with $u by the caller */
	private function sentTo(string $uid, string $name): array {
		return $this->toMem[$uid . '|' . $name] ??= $this->store->paper()->sentTo(...$this->keysOf($uid, $name));
	}

	/** Rule 2, the levels but recipient and sender: those of $u this name sent, at a level of one's own also those it got. @return array<int,mixed> */
	private function byName(string $uid, string $k, string $name, array $u): array {
		$all = $this->namesAt($uid, $k, $name);
		$wild = array_filter($all, Names::isWild(...));
		$ones = $this->onesOf($all);
		$from = $wild === [] ? [] : array_filter($u, fn ($d) => self::meant($wild, $d['line']));
		return $from + ($this->levelSet(self::cleanRules(['senders' => array_diff($all, $wild)]), $u) ?? []) + array_filter($u, fn ($d) => $d['sender'] !== '' && isset($ones[Names::one($d['sender'])])) + (Slots::own($k) ? $this->gotBy($uid, $k, $name) : []);
	}

	/** These names as senders are compared (Names::one()). @param list<string> $names @return array<string,true> */
	private function onesOf(array $names): array {
		return array_fill_keys(array_filter(array_map(fn ($n) => Names::isWild($n) ? '' : Names::one($n), $names), fn ($x) => $x !== '' && $x !== '+'), true);
	}

	/** Is one of these names with a star in this sender's line? */
	private static function meant(array $wild, string $line): bool {
		return array_filter($wild, fn ($w) => Names::hits($w, Slots::bothWays($line)) !== null) !== [];
	}

	/** The recipients a name with a star means. @return list<string> their keys */
	private function keysLike(string $uid, string $wild): array {
		return array_column(array_filter($this->store->paper()->names($uid, Names::tame($wild)), fn ($x) => Names::fits($wild, $x['n'])), 'k');
	}

	/** Whom it is for, a name of a level of one's own: also as a part of the whole ("Sample Management" in "Sample Management Ltd"), as at its tab (Slots). */
	private function gotBy(string $uid, string $k, string $name): array {
		return $this->toMem[$uid . '|' . $k . '|' . $name] ??= $this->store->paper()->sentTo(array_merge([], ...array_map(function (string $n) use ($uid): array {
			if (Names::isWild($n)) {
				return $this->keysLike($uid, $n);
			}
			$c = Slots::core($n);
			return array_merge(Names::forms($n), Firms::recipientKey($n) === '' ? [] : $this->firmKeys($uid, Names::forms($n), []), self::withTitles('person', [$n], []), $c === '' ? [] : array_column(array_filter($this->store->paper()->names($uid, $c), fn ($x) => str_contains(' ' . $x['k'] . ' ', ' ' . $c . ' ')), 'k'));
		}, $this->namesAt($uid, $k, $name))), array_values(array_filter($this->namesAt($uid, $k, $name), Names::isWild(...))));
	}

	/** The entries of a level that mean this name, each with all it was entered as: the exact ones; only without one the same person with or without "Dr.". @return list<list<string>> */
	private static function entriesOf(string $k, array $vals, string $name): array {
		$exact = $title = [];
		foreach ($vals as $v) {
			$all = array_map('strval', array_merge([$v['n']], (array)$v['w']));
			if (self::toldAs($k, [['n' => $v['n'], 'w' => $all]], $name) !== null) {
				$is = Names::alike(Slots::allForms($k, $all), Slots::forms($k, $name));
				$is === 1 ? $title[] = $all : $exact[] = $all;
			}
		}
		return $exact !== [] ? $exact : $title;
	}

	/** The same persons with and without "Dr." (Names, rule 9), as forms() writes them – without what the reader has entered as somebody else. @param list<string> $names @return list<string> */
	private static function withTitles(string $k, array $names, array $vals): array {
		$out = [];
		$own = Slots::allForms($k, $names);
		foreach ($own as $f) {
			$p = Names::untitled($f);
			foreach ($p === $f && Names::untitled('dr ' . $f) !== $f ? [] : [$p, 'dr ' . $p] as $x) {
				if (!in_array($x, $own, true) && array_filter($vals, fn ($v) => in_array($x, Slots::allForms($k, array_merge([$v['n']], (array)$v['w'])), true)) === []) {
					$out[] = $x;
				}
			}
		}
		return array_values(array_unique($out));
	}

	/** This name of a level with all it was entered as there, and what was renamed to it. @return list<string> */
	private function namesAt(string $uid, string $k, string $name): array {
		$out = [$name];
		$s = $uid === '' ? [] : $this->slotStore($uid);
		$out = array_merge($out, ...self::entriesOf($k, $s['vals'][$k] ?? [], $name));
		if (in_array($k, Slots::NAMES, true) || Slots::own($k)) {
			$out = array_merge($out, self::withTitles($k, $out, $s['vals'][$k] ?? []));
		}
		foreach ($s['names'][$k] ?? [] as $from => $n) {
			if (Slots::nameKey((string)$n) === Slots::nameKey($name)) {
				$out[] = (string)$from;
			}
		}
		return array_values(array_unique($out));
	}

	/** All keys a recipient may have on a paper: his name in either order, what was entered as his, what was renamed to it. @return array{0:list<string>,1:list<string>} the names with a star beside them */
	private function keysOf(string $uid, string $name): array {
		$out = Names::forms(Names::tame($name));
		$wild = Names::isWild($name) ? [$name] : [];
		$s = $uid === '' ? [] : $this->slotStore($uid);
		foreach (self::entriesOf('person', $s['vals']['person'] ?? [], $name) as $all) {
			$out = array_merge($out, Slots::allForms('person', $all));
			$wild = array_merge($wild, array_filter($all, Names::isWild(...)));
		}
		$out = array_merge($out, self::withTitles('person', $out, $s['vals']['person'] ?? []));
		if ($wild === [] && Firms::recipientKey($name) !== '') {
			$out = array_merge($out, $this->firmKeys($uid, $out, $s['vals']['person'] ?? []));
		}
		$key = Slots::nameKey($name);
		foreach ($s['names']['person'] ?? [] as $k => $n) {
			if (Slots::nameKey((string)$n) === $key) {
				$out = array_merge($out, [(string)$k], Names::forms((string)$k));   // on a letter to a practice it stands in either order
			}
		}
		$wild = array_values(array_unique($wild));
		foreach ($wild as $w) {
			$out = array_merge($out, $this->keysLike($uid, $w));
		}
		return [array_values(array_unique(array_map(fn ($k) => mb_substr((string)$k, 0, 190, 'UTF-8'), $out))), $wild];
	}

	/** The keys under which the papers have this company otherwise written (Firms, rule 8) – without what the reader has entered as another one. @param list<string> $forms @return list<string> */
	private function firmKeys(string $uid, array $forms, array $vals): array {
		$want = Names::loose($forms);
		$words = explode(' ', $want[0] ?? '');
		usort($words, fn ($a, $b) => mb_strlen($b, 'UTF-8') <=> mb_strlen($a, 'UTF-8'));
		$out = [];
		foreach ($words[0] === '' ? [] : $this->store->paper()->names($uid, $words[0]) as $x) {
			if (!in_array($x['k'], $forms, true) && in_array(Firms::recipientKey($x['n']), $want, true)
				&& array_filter($vals, fn ($v) => in_array($x['k'], Slots::allForms('person', array_merge([$v['n']], (array)$v['w'])), true)) === []) {
				$out[] = $x['k'];
			}
		}
		return $out;
	}

	/** What a line may hold, from the indexes alone: rather too many than too few (BinderBranches, rule 1). @return array<int,true> */
	private function lineMay(string $uid, array $line, array $takes): array {
		$to = array_values(array_filter($line, fn ($p) => $p[0] === 'to'));
		if ($to !== []) {
			return $this->sentTo($uid, $to[0][1]);
		}
		foreach ($line as [$k, $v]) {
			if ($k !== 'word' || $v[0] !== '-') {
				if (!isset(self::SINGLE[$k])) {
					$wild = array_filter($this->namesAt($uid, $k, $v), Names::isWild(...));
					$ones = $this->onesOf($this->namesAt($uid, $k, $v));
					return $this->store->ofSenders(fn (string $s) => isset($ones[Names::one($s)])) + ($wild === [] ? [] : $this->store->sentBy(fn (string $s) => self::meant($wild, $s), $uid)) + ($this->mayHold($uid, self::cleanRules(['senders' => array_merge($all = $this->namesAt($uid, $k, $v), array_map(fn ($n) => Slots::firm($n), $all))]), $takes) ?? []) + (Slots::own($k) ? $this->gotBy($uid, $k, $v) : []);
				}
				$out = [];
				foreach ($k === 'word' && !self::isJoined($v) ? self::spelled($v) : [$v] as $x) {
					$out += $this->mayHold($uid, self::cleanRules([self::SINGLE[$k] => [$x]]), $takes) ?? [];
				}
				return $out;
			}
		}
		return [];
	}

	/** How many of all documents each line holds, in the order of linesOf(). $rules: those of a proposal, which is not kept yet. @return list<int> */
	public function lineCounts(string $uid, int $id, ?array $rules = null): array {
		$r = $rules !== null ? self::cleanRules(array_intersect_key($rules, array_flip(['words', 'senders', 'folders', 'lines', 'types']))) : $this->own($uid, $id)['rules'];
		$hide = $this->privateIds($uid);
		$out = [];
		foreach (self::linesOf($r) as $l) {   // commits: caught() only reads; a note when the folder tree is short
			$out[] = count(array_diff_key($this->caught($uid, self::oneLine($l, $r['types'])), $hide));
		}
		return $out;
	}

	/**
	 * Rule 7: the names for a field of this level, the most frequent first – recipients, senders, or both at a level of one's own ('': one just being made) –,
	 * among them what was entered there. Doctors and banks: those that call themselves so; typing looks through all senders. They come out of NameList, at once.
	 * All spellings of one entry (aliases, a star) are one line.
	 * Of a level with words or numbers: valuesFor().
	 * @param string $q what is typed: each word the beginning of a word of the name, in any order; '': the first 2000, the page looks through them itself
	 * @return array{names:list<array{v:string,n:int,also?:list<string>}>,more:int,pending:bool,old:bool} n: how many documents; pending:
	 *   recipients and senders are still being worked out; old: documents have changed since the list was made
	 */
	public function namesFor(string $uid, string $k, string $q, bool $fresh = false): array {
		$own = $k === '' || Slots::own($k);
		$s = $this->slotStore($uid);
		if ($k !== '' && $this->kindOf($s, $k) !== 'name') {
			return $this->valuesFor($uid, $k, $q, $s);
		}
		$lists = \OCP\Server::get(NameList::class);
		$all = $fresh ? $lists->keep($uid) : $lists->of($uid);
		$hide = array_keys($this->privateIds($uid));   // taken off each time (NameList, rule 3)
		$q = self::short($q, 100);
		if ($q !== '' && !Names::isWild($q)) {   // typed whole: without what makes no other name, a legal form, a title
			$q = Firms::hasForm($q) ? Firms::bare($q) : (Names::person($q) !== '' ? Names::untitled(Slots::core(Names::natural($q))) : Names::typed($q));
		}
		$want = Alike::words(Alike::norm($q));
		$form = fn (string $x): bool => preg_match('/^(?:co|' . DocWords::of('forms') . ')$/iu', $x) === 1 || DocWords::has('joins', $x);
		$bare = array_values(array_filter($want, fn ($x) => !$form($x))) ?: $want;   // a sender is kept without "GmbH": typed with it he is found all the same
		$fits = function (string $n) use ($bare): bool {
			$w = $bare === [] ? '' : ' ' . trim(Alike::norm($n));
			foreach ($bare as $x) {
				if (!str_contains($w, ' ' . $x)) {
					return false;
				}
			}
			return true;
		};
		$vals = $s['vals'][$k] ?? [];
		$told = [];   // key => the name as it was entered
		foreach ($vals as $v) {
			$told[Slots::nameKey((string)$v['n'])] = (string)$v['n'];
		}
		$also = $this->alsoAt($uid, $k);   // told beside the name (1.3.6.42, Jo)
		$out = [];
		$firms = $seen = $wait = [];
		$put = function (string $v, int $n) use (&$firms, &$seen, &$wait, &$out, $s, $k, $uid, $vals, $told, $fits, $also, $own): void {
			$as = $vals === [] ? null : self::toldAs($k, $vals, $v);
			if ($as === null) {   // one line for all spellings, as they have one tab
				$firm = $k === 'person' || $own ? Firms::recipientKey($v) : '';
				$as = $firm !== '' && ($k === 'person' || $this->firmTo($uid, $firm) !== null) ? $firms[$firm] ??= $v   // the most frequent one, with its "Ltd": without it, it could be a person's name
					: ($k === 'person' ? $this->onePerson($uid, [Names::forms($v)[0], $v], [])[1] : $this->oneSpelling($uid, ['', $v], [])[1]);
			}
			[$key, $name] = self::renamed($s['names'][$k] ?? [], self::asBefore($k === 'person' ? [] : $s['names'][$k] ?? [], [Slots::nameKey($as ?? $v), $as ?? $v]));
			$is = isset($seen[$key]) || $fits($v) || $fits($name);
			if (!$is) {
				$wait[$key] = ($wait[$key] ?? 0) + $n;   // another spelling of it may be the one typed
				return;
			}
			$seen[$key] = true;
			$n += $wait[$key] ?? 0;
			unset($wait[$key]);
			if (!isset($out[$key])) {
				$as = $this->shownAt($uid, $k === '' ? 'sender' : $k, $told[$key] ?? $name);
				$out[$key] = ['v' => $as, 'n' => 0] + (isset($also[$as]) ? ['also' => $also[$as]] : []);
			}
			$out[$key]['n'] += $n;
		};
		foreach ($told as $n) {
			$put($n, 0);
		}
		$whole = [];   // "Sample Management" => "Sample Management GmbH": the sender and the recipient are one name at a level of one's own
		if ($own || $k === 'person') {
			$less = $hide === [] ? [] : array_column($this->store->paper()->names($uid, '', $hide), 'c', 'k');
			foreach ($all['to'] as $key => [$n, $c]) {
				if ($c > ($less[$key] ?? 0)) {
					$put($n, $c - ($less[$key] ?? 0));
					if ($own) {
						$whole[Slots::core(Slots::firm($n, false))] = $n;
					}
				}
			}
		}
		if ($k !== 'person') {
			$only = $want === [] ? Slots::firmOf($k) : '';
			$less = $hide === [] ? [] : $this->store->senders($uid, $hide);
			$right = $this->misread($uid);
			foreach ($all['from'] as $v => $n) {
				$v = (string)$v;
				if ($n > ($less[$v] ?? 0) && ($only === '' || preg_match($only, $v))) {
					$as = $right[$v][0] ?? $v;   // counted with the right one (Misread)
					$put($whole === [] ? $as : ($whole[Slots::core(Slots::firm($as, false))] ?? $as), $n - ($less[$v] ?? 0));
				}
			}
		}
		if ($k === 'bank') {   // known by its IBAN alone: it has a tab and never sent a paper (1.3.6.55)
			$p = $this->countedNow($uid);
			foreach ($p['virt'] ?? [] as $v) {
				if ($v['auto'] === $k && empty($v['none']) && ($c = count(array_diff_key($p['sets'][$v['id']] ?? [], array_flip($hide)))) > 0 && !isset($out[Slots::nameKey((string)$v['name'])])) {
					$put((string)$v['name'], $c);
				}
			}
		}
		// a level of one's own: what was entered there stands first, it is what the level is about
		uksort($out, fn ($a, $b) => [$own && isset($told[$b]), $out[$b]['n'], $out[$a]['v']] <=> [$own && isset($told[$a]), $out[$a]['n'], $out[$b]['v']]);
		$most = $want === [] ? 2000 : 60;
		return ['names' => array_values(array_slice($out, 0, $most)), 'more' => max(0, count($out) - $most), 'pending' => $this->store->classesLeft($uid) > 0,
			'old' => !$fresh && $lists->isOld($all)];
	}

	/** What a level of words or numbers has on the papers now, to choose an entry or an alias from (1.3.6.43): the tabs it made, all of a value together. */
	private function valuesFor(string $uid, string $k, string $q, array $s): array {
		if (!$this->takesNames($s, $k)) {
			throw new \InvalidArgumentException('level');
		}
		$p = $this->countedNow($uid);
		$hide = $this->privateIds($uid);
		$also = $this->alsoAt($uid, $k);
		$out = [];
		foreach (array_column($s['vals'][$k] ?? [], 'n') as $n) {
			$out[$this->shownAt($uid, $k, (string)$n)] = 0;
		}
		foreach ($p['virt'] ?? [] as $v) {
			if ($v['auto'] === $k && empty($v['none'])) {
				$key = (string)$v['key'];
				$name = $k === 'account' && Slots::entryKey($k, $key) !== '' ? Slots::accountName($key) : (string)$v['name'];
				$name = $this->enteredAs($s, $k, $name) ?? $name;   // "4711 08" entered, "4711-08" on the paper: one line
				$out[$name] = ($out[$name] ?? 0) + count(array_diff_key($p['sets'][$v['id']] ?? [], $hide));
			}
		}
		$want = Slots::numberKey($q);
		$out = array_filter($out, fn ($x) => $want === '' || str_contains(Slots::numberKey((string)$x), $want), ARRAY_FILTER_USE_KEY);
		uksort($out, fn ($a, $b) => [$out[$b], (string)$a] <=> [$out[$a], (string)$b]);
		$rows = [];
		foreach (array_slice($out, 0, 2000, true) as $n => $c) {
			$rows[] = ['v' => (string)$n, 'n' => $c] + (isset($also[$n]) ? ['also' => $also[$n]] : []);
		}
		return ['names' => $rows, 'more' => max(0, count($out) - 2000), 'pending' => $p === null,
			'old' => true];   // other with every count, and quickly made: the page shows what it has and asks again each time the field opens
	}
}
