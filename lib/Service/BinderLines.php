<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE LINES OF A BINDER'S RULES (1.3.6.38). Jo: the papers to Erika that name Garden Road belong into the tab "Garden Road", and besides all papers to the
 * company that owns the house. "That has to be definable somewhere in the rules of a tab." The part of BinderService for it; in the browser: comesIn() in
 * js/binders 00-editor.js.
 *
 * RULES
 *  1. "Comes in" is a list of lines: one of them is enough, within a line everything has to hold. A line of one word, sender or folder stands where it always
 *     stood (words, senders, folders); all others in 'lines': a list of parts [kind, value] – to: recipient, from: sender, word, folder.
 *  2. A recipient is whom PaperRoles read on the paper, or the patient of a letter to a practice. Written in any order; what was put together or renamed at the
 *     tabs "Recipient" counts here, too.
 *  3. A line with a recipient holds by itself, whatever the binders above ask for (Jo agreed, 30.12.): all letters to the company come, also those without the
 *     word the binder above wants. It is no way round "Not from", private and closed folders. All other lines are cut with the binders above, as ever.
 *  4. Beside a recipient a word is looked for in the whole text, for whom the paper is for is certain already; "Garden Str." is "Garden Straße". Without one it
 *     has to stand in the name, the title or at the beginning, like every rule word; joined with something else it is no weak sign (BinderJoined, rule 3).
 *  5. "-word": must not be there. A line needs something that must.
 *  6. Recipients are somebody's own: no template carries them (withoutPersons()).
 * Tests: tests/server/binder_lines.php, tests/ui/rule_lines.js
 */
trait BinderLines {
	private const PARTS = ['to', 'from', 'word', 'folder'];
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
				if (!in_array($k, self::PARTS, true) || in_array($v, ['', '/', '-'], true)) {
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
		return in_array('to', array_column($line, 0), true);
	}

	/** The rules with nothing but their lines with a recipient; null: there are none. */
	private static function freeRules(array $rules): ?array {
		$lines = array_values(array_filter($rules['lines'] ?? [], fn ($l) => self::free($l)));
		return $lines === [] ? null : ['lines' => $lines] + self::cleanRules(['types' => $rules['types'] ?? [], 'media' => $rules['media'] ?? '']);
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
		if ($empty($into) || $empty($from)) {
			return $empty($into) ? $from : $into;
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

	/** The levels whose names the count of a binder depends on: its order, and the recipients when a line names one. */
	private static function namedLevels(array $rules): array {
		return array_merge($rules['auto'] ?? [], self::freeRules($rules) !== null ? ['person'] : []);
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
		usort($line, fn ($a, $b) => $order[$a[0]] <=> $order[$b[0]]);   // the recipient first: it leaves the fewest to look at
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
				default => $this->levelSet(self::cleanRules([self::SINGLE[$k] => [$v]]), $set) ?? [],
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
		return $this->toMem[$uid . '|' . $name] ??= $this->store->paper()->sentTo($this->keysOf($uid, $name));
	}

	/** All keys a recipient may have on a paper: his name in either order, what was entered as his, what was renamed to it. @return list<string> */
	private function keysOf(string $uid, string $name): array {
		$out = Names::forms($name);
		$s = $uid === '' ? [] : $this->slotStore($uid);
		foreach ($s['vals']['person'] ?? [] as $v) {
			$c = Slots::allForms('person', array_merge([$v['n']], (array)$v['w']));
			if (array_intersect($c, $out) !== []) {
				$out = array_merge($out, $c);
			}
		}
		$key = Slots::nameKey($name);
		foreach ($s['names']['person'] ?? [] as $k => $n) {
			if (Slots::nameKey((string)$n) === $key) {
				$out = array_merge($out, [(string)$k], Names::forms((string)$k));   // on a letter to a practice it stands in either order
			}
		}
		return array_values(array_unique(array_map(fn ($k) => mb_substr($k, 0, 190, 'UTF-8'), $out)));
	}

	/** What a line may hold, from the indexes alone: rather too many than too few (BinderBranches, rule 1). @return array<int,true> */
	private function lineMay(string $uid, array $line, array $takes): array {
		$to = array_values(array_filter($line, fn ($p) => $p[0] === 'to'));
		if ($to !== []) {
			return $this->sentTo($uid, $to[0][1]);
		}
		foreach ($line as [$k, $v]) {
			if ($k !== 'word' || $v[0] !== '-') {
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
	 * What the letters typed may mean: recipients and senders of the user's own papers, the most frequent first.
	 * @return list<array{k:string,v:string,n:int}>
	 */
	public function suggest(string $uid, string $q): array {
		$q = self::short($q, 100);
		if (count(Alike::words(Alike::norm($q))) === 0 || mb_strlen($q, 'UTF-8') < 2) {
			return [];
		}
		$hide = $this->privateIds($uid);
		$s = $this->slotStore($uid);
		$to = [];
		foreach ($this->store->paper()->names($uid, $q, null, $hide) as $x) {   // by the name the filing gives them
			$n = self::renamed($s['names']['person'] ?? [], [$x['k'], $x['n']])[1];
			$to[$n] = ($to[$n] ?? 0) + $x['c'];
		}
		foreach ($this->persons($uid) as $n) {
			if (!isset($to[$n]) && array_filter(Names::forms($n), fn ($f) => str_contains($f, trim(Alike::norm($q)))) !== []) {
				$to[$n] = 0;
			}
		}
		$from = [];
		$want = DocTypes::sameName($q);
		$qb = $this->db->getQueryBuilder();
		$qb->select('c.file_id', 'c.sender')->from('fundus_class', 'c')->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id')
			->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->iLike('c.sender', $qb->createNamedParameter('%' . $this->db->escapeLikeParameter(explode(' ', $q)[0]) . '%')));
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			if (!isset($hide[(int)$row['file_id']]) && str_contains(Names::said((string)$row['sender']), $want)) {
				$from[(string)$row['sender']] = ($from[(string)$row['sender']] ?? 0) + 1;
			}
		}
		$r->closeCursor();
		$out = [];
		foreach (['to' => $to, 'from' => $from] as $k => $list) {
			arsort($list);
			$list = array_slice($list, 0, 6, true);
			if ($k === 'to') {   // the number the line will show, letters to a practice included
				foreach ($list as $v => $_) {   // commits: caught() only reads; a note when the folder tree is short
					$list[$v] = count(array_diff_key($this->caught($uid, self::oneLine([['to', (string)$v]])), $hide));
				}
				arsort($list);
			}
			foreach ($list as $v => $n) {
				$out[] = ['k' => $k, 'v' => (string)$v, 'n' => $n];
			}
		}
		return $out;
	}
}
