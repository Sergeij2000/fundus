<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHY AN ENTRY LIES WHERE IT LIES (1.3.6.16, Jo: "a document was filed quite wrongly, and it cannot be seen by which criteria"; "too much is filed
 * wrongly without one knowing why"). The part of BinderService that says it.
 *
 * RULES
 *  1. Nothing is worked out a second way: each single word, sender and folder of a rule is asked through the very functions the filing uses
 *     (levelSet(), headHits(), alikeSet(), saidYears(), DirTree::monthFrom()). What is said here is therefore what happened, never a guess at it.
 *  2. Everyday words, one line for each binder or tab on the way: "Flying: “weather” in the file name or title". No numbers, no scores.
 *  3. Asked for one entry when it is looked at; never for a list.
 * Tests: tests/server/binder_why.php, ui/place.js
 */
trait BinderWhy {
	/** For each place of the entry the lines that say why. @param list<array> $places as placesOf() @return list<array> the same with 'why' => list<string> */
	private function reasons(string $uid, int $id, string $path, array $places): array {
		$nodes = $this->nodes($uid);
		$u = $places === [] ? [] : $this->universe($uid, [$id], [$id => $path]);
		foreach ($places as &$p) {
			$p['why'] = !empty($p['priv']) ? [$this->l->t('It lies in one of your private folders.')]
				: (isset($nodes[$p['id']], $u[$id]) ? $this->nodeWhy($uid, $nodes, (int)$p['id'], $id, $u) : []);
		}
		$read = $places === [] ? '' : (string)($this->store->classesOf([$id])[$id][1] ?? '');
		if ($read !== '' && isset($u[$id]) && $u[$id]['sender'] !== $read && ($x = $this->misread($uid)[$read] ?? null) !== null) {
			$places[0]['why'][] = str_replace(['{read}', '{name}', '{what}'], [$read, $x[0], ['iban' => $this->l->t('IBAN'), 'phone' => $this->l->t('phone number'), 'tax' => $this->l->t('tax number')][$x[1]] ?? $this->l->t('web address')],
				$this->l->t('The sender was read as “{read}” and counts as “{name}”: the same {what} stands on the documents of both.'));
		}
		if ($places !== [] && TextSound::marked((string)($this->store->heads([$id], 4, false)[$id] ?? ''))) {
			$places[0]['why'][] = $this->l->t('The text inside this PDF is damaged: Fundus only goes by its name, folder and sender.');
		}
		return $places;
	}

	/** @return list<string> */
	private function nodeWhy(string $uid, array $nodes, int $node, int $f, array $u): array {
		$n = $nodes[$node];
		if (($this->handOf($uid, [$f])[$f][$node] ?? 0) === 1) {
			return [$this->l->t('You put it here.')];
		}
		$out = [];
		foreach ($n['rules']['like'] ?? [] as $p) {
			if (!isset($this->alikeSet($p, $u)[$f])) {
				continue;
			}
			$m = Alike::must($p['m']);
			if (array_filter($m, fn ($x) => $x[0] === 'doc') !== []) {
				return [$this->l->t('You put it here.')];
			}
			$types = array_column($this->types(), 'name', 'id');
			$out[] = str_replace('{list}', implode(', ', array_map(fn ($x) => $x[0] === 'type' ? ($types[$x[1]] ?? $x[1]) : str_replace('{name}', $x[1], $this->l->t('“{name}”')), $m)),
				$this->l->t('Like a document you filed here: {list} is on it, too.'));
		}
		$free = array_filter($n['rules']['lines'], fn ($l) => self::free($l) && $this->lineSet($l, $u) !== []);
		if ($free !== []) {   // holds by itself, whatever the binders above say (BinderLines, rule 3)
			return array_merge($out, array_map(fn ($l) => $n['name'] . ': ' . $this->lineSaid($uid, $l), array_values($free)));
		}
		// by the rules: every level on the way with rules of its own has to agree (evaluate())
		$way = [];
		for ($m = $n, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
			array_unshift($way, $m);
		}
		$lines = [];
		foreach (self::cleanWhy($n) ? $way : [] as $m) {
			$r = $this->ruleWhy($nodes, $m, $f, $u);
			if ($r === null) {
				$lines = [];   // this level does not hold it: it is here for the reason above
				break;
			}
			if ($r !== []) {
				$lines[] = $m['name'] . ': ' . implode('; ', $r);
			}
		}
		$out = array_merge($out, $lines);
		$up = $nodes[$n['parent']] ?? null;
		if ($up !== null && isset($this->twinOf[$node][$f])) {   // by the order of the binder above (BinderTwins)
			$out[] = $up['name'] . ': ' . $this->l->t('Sorted by') . ' ' . $this->levelName($uid, (string)($up['rules']['auto'][0] ?? 'year'));
		}
		if ($up !== null && isset($this->ownYears($nodes, $up['id'])[(int)$n['name']]) && ($this->saidYears($up, $u)[$f] ?? 0) === (int)$n['name']) {
			$out[] = str_replace('{year}', $n['name'], $this->l->t('The year {year} stands on it.'));
		}
		return $out;
	}

	/** Has the node rules of its own? One without gets nothing by the rules of those above (evaluate()). */
	private static function cleanWhy(array $n): bool {
		foreach (self::KINDS as $k) {
			if (($n['rules'][$k] ?? []) !== []) {
				return true;
			}
		}
		return ($n['rules']['lines'] ?? []) !== [] || ($n['rules']['media'] ?? '') !== '';
	}

	/** What of one level's rules holds for the entry; []: it has none; null: they do not hold it. @return ?list<string> */
	private function ruleWhy(array $nodes, array $n, int $f, array $u): ?array {
		$rules = self::cleanRules($n['rules']);
		$speaking = [];   // as in evaluate(): the types the tabs below ask for
		foreach ($this->subtree($nodes, $n['id']) as $s) {
			$speaking = $s === $n['id'] ? $speaking : array_merge($speaking, array_intersect($nodes[$s]['rules']['types'] ?? [], self::SPEAKING_TYPES));
		}
		$set = $this->levelSet($rules + ['speaking' => $speaking], $u);
		if ($set === null) {
			return [];
		}
		if (!isset($set[$f])) {
			return null;
		}
		$u = [$f => $u[$f]];
		$none = self::cleanRules([]);
		$one = fn (string $k, string $v): bool => isset(($this->levelSet([$k => [$v]] + $none, $u) ?? [])[$f]);
		$put = fn (string $text, string $name): string => str_replace('{name}', $name, $text);
		$out = [];
		foreach ($rules['words'] as $w) {
			$at = $this->headHits($w, $this->wordSet($w, $u))[$f] ?? null;
			if ($at !== null) {
				$to = (string)($this->store->paper()->rolesOf([$f])[$f]['to'] ?? '');
				$out[] = $put(Names::isCommunity($to) && preg_match('/(?<!\p{L})' . preg_quote($w, '/') . '(?!\p{L})/iu', $to) === 1 ? $this->l->t('“{name}” in the recipient') : ($at === 'top' && !self::isJoined($w) ? $this->l->t('“{name}” in the file name or title') : $this->l->t('“{name}” in the text')), $w);
			}
		}
		foreach ($rules['senders'] as $x) {
			if ($one('senders', $x)) {
				$out[] = $put($this->l->t('sender “{name}”'), $x);
			}
		}
		foreach ($rules['folders'] as $x) {
			if ($one('folders', $x)) {
				$out[] = $put($this->l->t('it lies in the folder {name}'), $x);
			}
		}
		foreach ($rules['lines'] as $l) {
			if ($this->lineSet($l, $u) !== []) {
				$out[] = $this->lineSaid((string)$u[$f]['owner'], $l);
			}
		}
		foreach ($rules['years'] as $x) {
			if ($one('years', (string)$x)) {
				$out[] = $put($this->l->t('taken in {name}'), (string)$x);
			}
		}
		if (in_array($u[$f]['doctype'] ?? '', $rules['types'], true)) {
			$only = self::linesOf($rules) === [] && $rules['years'] === [];   // no line beside it: it takes them all, and that has to be said (1.3.6.73)
			$out[] = $put($only ? $this->l->t('takes every document of the kind “{name}”, whoever it is from') : $this->l->t('recognised as “{name}”'), array_column($this->types(), 'name', 'id')[$u[$f]['doctype']] ?? $u[$f]['doctype']);
		}
		if ($rules['types'] !== [] && !in_array($u[$f]['doctype'] ?? '', $rules['types'], true) && $this->ofKinds($u, $rules['types'], $u) !== []) {
			$out[] = $this->l->t('invoice to an owners’ community');
		}
		if (($rules['media'] ?? '') !== '') {
			$out[] = $rules['media'] === 'images' ? $this->l->t('it is a photo or video') : $this->l->t('it is a web clip');
		}
		return $out;
	}

	/** A line of the rules in words: 'recipient “Muster, Max” and “Musterweg” in the text' (BinderLines). */
	private function lineSaid(string $uid, array $line): string {
		$say = ['to' => $this->l->t('recipient “{name}”'), 'from' => $this->l->t('sender “{name}”'), 'word' => $this->l->t('“{name}” in the text'), 'folder' => $this->l->t('it lies in the folder {name}')];
		return implode(' ' . $this->l->t('and') . ' ', array_map(fn ($p) => $p[0] === 'word' && $p[1][0] === '-' ? str_replace('{name}', substr($p[1], 1), $this->l->t('without “{name}”'))
			: str_replace('{name}', $p[1], $say[$p[0]] ?? ($this->levelName($uid, $p[0]) ?: $this->l->t('Name')) . ' ' . $this->l->t('“{name}”')), $line));
	}

	/** The month the filing goes by at this node, "YYYY-MM" ("YYYY-00": the year alone), and where it is from. @return array{0:string,1:string} */
	private function monthWhy(string $uid, int $node, int $f, array $u): array {
		$n = $this->nodes($uid)[$node];
		$ym = $this->docDates($u, [$f])[$f] ?? '';
		$said = $this->saidYears($n, $u);
		if (isset($said[$f])) {
			return $said[$f] === 0 ? ['', $this->l->t('no year at the spot you marked')] : [self::inYear($ym, $said[$f], 'year'), $this->l->t('from the spot you marked on such documents')];
		}
		if ($ym === '') {
			return ['', ''];
		}
		$d = $u[$f];
		$path = (string)$d['path'];
		// the month is kept, its source is not: the same rule asked once more (DirTree, rule 3)
		$from = DirTree::monthFrom($path, (int)$d['mtime'], $this->store->tree()->saidBy($f), !empty($d['image']))[1];
		return [$ym, match ($from) {
			'taken' => $this->l->t('from when the picture was taken'),
			'name' => str_replace('{name}', basename($path), $this->l->t('from the date in the file name “{name}”')),
			'paper' => $this->l->t('from the date on the document'),
			default => ($d['kind'] ?? '') === MailService::KIND ? $this->l->t('from the date of the mail')
				: str_replace('{date}', date('d.m.Y', (int)$d['mtime']), $this->l->t('from the date of the file ({date}) – Fundus found none on the document')),
		}];
	}

	/** Where the name of a level is from. @param ?array{0:string,1:string} $v */
	private function levelWhy(string $uid, string $k, int $f, ?array $v): string {
		if ($v === null) {
			return '';
		}
		if (isset($this->slotStore($uid)['docs'][$k][$f])) {
			return $this->l->t('set by you');
		}
		[$top, $text] = $this->raws([$f])[$f] ?? ['', ''];
		$paper = in_array($k, ['person', 'account'], true) ? ($this->store->paper()->rolesOf([$f])[$f] ?? null) : null;
		if ($k === 'account') {
			return !empty($paper['statement']) ? $this->l->t('it stands on this statement') : $this->l->t('found in the text');
		}
		$sender = $k === 'bank' ? (string)($this->universe($uid, [$f])[$f]['sender'] ?? '') : '';
		if ($k === 'person') {   // asked as the filing asks it (rule 1)
			$p = Slots::person((array)$this->slotDef($uid, $k), [Slots::plainText(Alike::norm($top)), '', '', '', '', '', $paper]);
			$word = $this->store->wordBefore($f, (string)($p[2] ?? ''));
			return match ($p[2] ?? '') {
				'address' => $this->l->t('from the address field'),
				'holder' => $word !== '' ? str_replace('{word}', $word, $this->l->t('stands behind “{word}”')) : $this->l->t('printed as account holder'),
				'patient' => $this->l->t('the patient named in the letter'),
				'mail' => $this->l->t('the mail was sent there'),
				'title' => $this->l->t('found in the file name or title'),
				default => $this->l->t('recognised by Fundus'),
			};
		}
		if ($k === 'bank') {
			[$n, $from] = Slots::bank($text, Slots::plainText(Alike::norm($text)), $sender, $this->slotStore($uid)['banks']);
			if ($n === $v[1] && $from !== 'text') {
				return $from === 'learned' ? $this->l->t('you named this bank on another document') : ($from === 'code' ? $this->l->t('from the bank code in the IBAN or the BIC') : ($from === 'near'
					? str_replace('{name}', $sender, $this->l->t('read as “{name}”')) : $this->l->t('it is the sender')));
			}
		}
		$ways = [$v[1]];   // an alias on the paper is as good as the name
		foreach ($this->slotStore($uid)['vals'][$k] ?? [] as $x) {
			$ways = $this->shownAt($uid, $k, (string)$x['n']) === $v[1] ? array_merge($ways, array_map('strval', (array)$x['w'])) : $ways;
		}
		$in = fn (string $where): bool => array_filter($ways, fn ($w) => Alike::has($where, Names::natural($w)) || Alike::has($where, $w)) !== [];
		if ($this->kindOf($this->slotStore($uid), $k) === 'name') {   // KINDS in Slots: never from the text
			$forms = Slots::allForms($k, $ways);
			$on = fn (string $x): bool => Names::alike($forms, Slots::forms($k, $x)) > 0 || array_filter($forms, fn ($w) => str_contains(Slots::bothWays($x), ' ' . $w . ' ')) !== [];
			$to = $this->store->paper()->rolesOf([$f])[$f] ?? [];
			return match (true) {
				$on((string)($this->universe($uid, [$f])[$f]['sender'] ?? '')) => $this->l->t('it is the sender'),
				Slots::own($k) && $on((string)($to['to'] ?? '')) => $this->l->t('it is the recipient'),
				Slots::own($k) && PaperRoles::patient((string)($to['near'] ?? ''), $ways) !== '' => $this->l->t('the patient named in the letter'),
				$in(Alike::norm($top)) => $this->l->t('found in the file name or title'),
				default => $this->l->t('recognised by Fundus'),
			};
		}
		return $in(Alike::norm($top)) ? $this->l->t('found in the file name or title')
			: ($in(Alike::norm($text)) ? $this->l->t('found in the text') : $this->l->t('recognised by Fundus'));
	}

	/** For the panel: the places with their reasons. */
	public function why(string $uid, int $id): array {
		$path = $this->seen($uid, $id);
		return ['places' => $this->reasons($uid, $id, $path, $this->placesOf($uid, [$id], [$id => $path])[$id] ?? [])];
	}
}
