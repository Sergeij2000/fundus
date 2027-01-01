<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * PLACEHOLDERS, the text side (1.3.6.14, Jo: "Health → recipient → kind → doctor → year … placeholders for the real words in the documents; the
 * list must be extendable, best by marking words in a document" and "no technocratic approach with hundreds of definitions").
 *
 * KINDS (1.3.6.39, Jo: "a name must be enterable at a level that consumes a name – recipient, doctor, company, property manager – and nowhere else; when a
 * level of one's own is made it has to be chosen whether it is a name or something else"). kind() is the one place that says it:
 *   name    recipient, sender, doctor, bank, own ones made as such. Only who sent the paper or whom it is for counts, a patient, and the reader's own words in
 *           the file name or title; where no sender could be read, its first lines (letterhead()). Merely mentioned in the text – in a booking, in a letter about somebody – a name never counts, at no level.
 *   word    kind of document, own ones made as such: looked for in the whole text
 *   number  account, number plate, own ones by what stands before the number
 *   self    year, month, folder: nothing to enter
 * ALIASES (1.3.6.40 for names, 1.3.6.43 for all others, Jo: "solves many problems quickly … build it into the other levels, too, own ones as well"): an entry
 *   may have other spellings; what the entry says is what the tab is called. Names and words are looked for in all their spellings. A NUMBER is never looked
 *   for: Fundus reads the paper's own (its account, not one in a booking), and only that one is compared (sameNumber()). An entry with numbers as its
 *   aliases may be called anything: "Household alias 1234567 alias 7654321".
 *   WHAT FUNDUS READS BY ITSELF GOES THROUGH THE ENTRIES, TOO (1.3.6.55, Jo: aliases "not only at the recipient, but also at sender, bank, doctor and so on"):
 *   a bank known by its IBAN stands nowhere on the paper by name, so it was never compared with what was entered – entryOf() for all names read.
 *   The name of a kind of document, entered at the level "Kind" to get an alias, is not looked for in the text of a paper whose kind is known: "invoice" stands in many a letter.
 * How they are used: THE ORDER INSIDE A BINDER in BinderOrder. Pure functions on text, no database. Test: tests/server/slots.php
 *
 * A placeholder is a level of the order ("Doctor"); what it stands for on one paper is its value ("Dr. Beispiel"). Kinds of finding the value:
 *   words   – one of the names the reader tapped in a document; the only kind with a list, and nobody has to look after it
 *   label   – what stands behind the same words as on the paper tapped ("Customer no. 4711-08")
 *   account, plate – recognised by their shape
 *   name    – a person or a company (1.3.6.39), see KINDS below
 *   sender, doctor, bank, kind – what Fundus knows of the paper already (sender, document type), until a name is tapped
 */
final class Slots {
	/** Levels everybody has. year, month and folder are worked out in BinderService::autoSplit() as they always were. */
	public const BUILTIN = ['person', 'account', 'bank', 'doctor', 'kind', 'plate', 'sender', 'year', 'month', 'folder'];
	/** Levels whose value is read from the paper's text or class – all but year, month, folder and the bare sender. */
	public const PLAIN = ['year', 'month', 'folder'];
	/** Levels of the kind "name" everybody has. */
	public const NAMES = ['person', 'sender', 'doctor', 'bank'];
	public const MAX_LEVELS = 6;
	/** Raise when a value is read otherwise from the same text: what is kept of the filing is counted anew (BinderOrder::slotKey()). 1: 1.3.6.31; 2: Names, 1.3.6.32; 3: PaperRoles, 1.3.6.38; 4: names only by their place, 1.3.6.39; 5: the star, 1.3.6.40; 6: aliases of words and numbers, 1.3.6.43; 7: the star takes couples, 1.3.6.45; 8: what was read by itself goes through the entries, 1.3.6.55 */
	public const RULE = 12;

	private const PLATE = '(?:[A-ZÄÖÜ]{1,3}-[A-Z]{1,2}[ ]?\d{1,4}[HE]?|D-[A-Z]{4}|D-\d{4}|(?:OE|HB|PH|OK|SP|OY|SE|LN|OO|LX)-[A-Z]{3}|[GFI]-[A-Z]{4})';
	private const IBAN = '[A-Z]{2}\d{2}(?:[ ]?[A-Z\d]{4}){3,7}(?:[ ]?[A-Z\d]{1,3})?';
	/** Is it the name of a doctor, a practice, a hospital? The words: DocWords, 'practice'. */
	public static function isDoctor(string $s): bool {
		return preg_match(self::firmOf('doctor'), $s) === 1;
	}

	/** Is it the name of a bank? The words: DocWords, 'banks'. */
	public static function isBank(string $s): bool {
		return preg_match(self::firmOf('bank'), $s) === 1;
	}

	/** Did a bank send it? One in the directory, or "Bank" as a word of its own: a garden bench ("Gartenbank") sends invoices. */
	public static function ofBank(string $sender): bool {
		return $sender !== '' && (Banks::named(self::plainText(Alike::norm($sender))) !== '' || preg_match('/(?<!\p{L})(?:' . DocWords::of('banks') . ')(?!\p{L})/iu', $sender) === 1);
	}

	/** The pattern for a level that wants one kind of company: doctor, bank; '' any other. */
	public static function firmOf(string $k): string {
		return ['doctor' => '/(?<!\p{L})(?:' . DocWords::of('practice') . ')(?!\p{L})/iu', 'bank' => '/' . DocWords::of('banks') . '/iu'][$k] ?? '';
	}

	/** Is this a level? Own ones are "p:" and six signs. */
	public static function ok(mixed $k): bool {
		return is_string($k) && (in_array($k, self::BUILTIN, true) || preg_match('/^p:[a-f0-9]{6}$/', $k) === 1);
	}

	public static function own(string $k): bool {
		return str_starts_with($k, 'p:');
	}

	/** KINDS above. @param string $how as kept with an own level: words, name, label */
	public static function kind(string $k, string $how = ''): string {
		return match (true) {
			self::own($k) => ['name' => 'name', 'label' => 'number'][$how] ?? 'word',
			in_array($k, self::NAMES, true) => 'name',
			in_array($k, self::PLAIN, true) => 'self',
			default => $k === 'kind' ? 'word' : 'number',
		};
	}

	/** What stands before a number, as it is kept: "Kundennummer" and "Kunden-Nr." are one. */
	public static function label(string $s): string {
		return trim(preg_replace('/ ?(?:nummer|nr)$/u', ' nr', trim(Alike::norm($s))) ?? '');
	}

	/** A name without what stands around it now and then, as norm() writes it, without the outer spaces. */
	public static function core(string $words, bool $old = false): string {
		$n = trim($old ? Alike::norm($words) : self::plainTitles(Alike::norm($words)));
		$c = trim(preg_replace('/ +/', ' ', preg_replace('/(?<!\S)(?:' . DocWords::normed('around') . ')(?!\S)/u', '', $n) ?? $n) ?? $n);
		return str_contains($c, ' ') || $c === $n ? $c : $n;   // one word left of several says too little: "Praxis Beispiel" stays whole
	}

	/** A company as senders are written (Firms): "Sample Management GmbH" → "Sample Management".
	 *  @param bool $only only of what has such a form, else '' */
	public static function firm(string $n, bool $only = true): string {
		return !Firms::hasForm($n) || self::isDoctor($n) ? ($only ? '' : $n) : Firms::bare($n);
	}

	/** The ways a name of a level may stand on a paper, as core() writes them, the usual one first; persons: Names. @return list<string> */
	public static function forms(string $k, string $w): array {
		$w = Names::tame($w);
		return $k === 'person' || Names::person($w) !== '' ? Names::forms($w) : array_values(array_unique(array_filter([self::core(Names::natural($w)), self::core($w),
			str_contains($s = $k === 'kind' ? '' : self::firm($w), ' ') ? self::core($s) : '', $k !== 'kind' && str_contains($p = Firms::plain(' ' . self::core(self::firm($w, false)) . ' '), ' ') ? $p : ''], fn ($x) => $x !== '')));   // one word alone says too little: valueOf()
	}

	/** All forms of several names. @param array $words @return list<string> */
	public static function allForms(string $k, array $words): array {
		return array_merge([], ...array_map(fn ($w) => self::forms($k, (string)$w), array_values($words)));
	}

	/** What a tab with this name is known by: "Muster, Max" and "Max Muster" are one (Names, rule 2). */
	public static function nameKey(string $n): string {
		return trim(Alike::norm(Names::natural(Names::tame($n))));
	}

	/**
	 * What a tab that made itself from a sender is known by – THE ONE DOOR (1.3.6.82; written out at six places before). Not nameKey(): the numbers of these tabs and
	 * the names given to them are kept under it since 1.3.6.14, signs and all.
	 */
	public static function tabKey(string $n): string {
		return mb_strtolower(Names::natural($n), 'UTF-8');
	}

	/** A name of a level as it is shown (Names, rule 1). */
	public static function shown(string $k, string $n): string {
		return $k === 'person' || $k === 'sender' ? Names::listed($n, $k === 'person') : $n;
	}

	/** The first three lines of a paper no sender was read on – there stands who sent it –, without the one it is addressed to. */
	private static function letterhead(string $raw, string $to): string {
		$l = array_slice(array_values(array_filter(array_map('trim', preg_split('/\R/u', mb_substr($raw, 0, 1500, 'UTF-8')) ?: []), fn ($x) => $x !== '')), 0, 3);
		return implode('', array_map(fn ($x) => self::plainText(Alike::norm($x)), array_filter($l, fn ($x) => $to === '' || !str_contains($x, $to))));
	}

	/** A name read on a paper, to look for one in: as it stands there and in the natural order. */
	public static function bothWays(string $n): string {
		$t = Names::natural($n);
		return self::plainText(Alike::norm($t === trim($n) ? $n : $n . ' ' . $t));
	}

	/** "dr rer nat habil" → "dr", "dipl ing" → nothing, in a text made by Alike::norm(): what stands behind a title makes nobody else (Names, rule 8). */
	private static function plainTitles(string $norm): string {
		if (!preg_match('/ (?:dr|mag|prof|dipl|doz|ing) /', $norm)) {
			return $norm;
		}
		$f = '(?: (?:' . DocWords::normed('faculty') . '|fh|et)(?: (?:' . DocWords::normed('subject_of') . '))?)+';
		return preg_replace(['/ priv(?: doz)(?= )| dipl' . $f . '(?= )| ing (?:' . DocWords::normed('subject_of') . ')(?= )/u', '/( dr| mag| prof)(?: in| a)?(?:' . $f . ')?(?= )/u'], ['', '$1'], $norm) ?? $norm;
	}

	/** A text (made by Alike::norm()) as core() writes names. */
	public static function plainText(string $norm): string {
		$norm = self::plainTitles($norm);
		return preg_replace('/ (?:' . DocWords::normed('around') . ')(?= )/u', '', $norm) ?? $norm;
	}

	/** Where these words stand in the text: the offset, or null. */
	private static function pos(string $norm, string $w): ?int {
		if ($w === '' || ($p = strpos($norm, ' ' . $w)) === false) {
			return null;
		}
		return preg_match('/ ' . preg_quote($w, '/') . (preg_match('/\p{L}{4}$/u', $w) ? '(?:e|en|n|s|es|er|ern)?' : '') . ' /u', $norm, $m, PREG_OFFSET_CAPTURE, $p) === 1 ? $m[0][1] : null;
	}

	/**
	 * "Haftpflicht" in "Haftpflichtversicherung" and "Privathaftpflicht" (1.3.6.15): German joins words. One word of five letters or more; at the end of
	 * a longer one only behind four letters – "Rechnung" is not meant by "Abrechnung".
	 */
	private static function partOf(string $norm, string $w): ?int {
		if (mb_strlen($w, 'UTF-8') < 5 || preg_match('/^\p{L}+$/u', $w) !== 1 || !str_contains($norm, $w)) {
			return null;
		}
		return preg_match('/ (?:\p{L}{4,})?' . preg_quote($w, '/') . '/u', $norm, $m, PREG_OFFSET_CAPTURE) === 1 ? $m[0][1] : null;
	}

	/** All names entered at the level, those with a star as they were entered. @return list<string> */
	public static function told(array $slot): array {
		return array_merge(array_column($slot['vals'], 'n'), ...array_map(fn ($v) => $v['wild'] ?? [], $slot['vals']));
	}

	/** The entry a name read by itself belongs to: the same in either order, one of its aliases, or meant by a star. @return ?array{0:string,1:string} */
	private static function entryOf(array $slot, string $name): ?array {
		$forms = self::forms($slot['id'], $name);
		if (($v = self::entryWith($slot, $forms, $name)) !== null) {
			return [self::nameKey($v['n']), $v['n']];
		}
		foreach (self::kind($slot['id'], $slot['how'] ?? '') === 'name' && $slot['id'] !== 'person' ? Firms::once($name) : [] as $cut) {   // entered when names were cut (Firms, rule 7)
			if (($v = self::entryWith($slot, self::forms($slot['id'], $cut), $cut)) !== null) {
				return [self::nameKey($v['n']), $v['n']];
			}
		}
		return null;
	}

	/** The entry of the list that is this name: the exact one first, then one with a star, then the same person with or without "Dr.", the same company with or without its legal form (Names::loose()). @param list<string> $forms */
	private static function entryWith(array $slot, array $forms, string $name): ?array {
		if ($slot['vals'] === []) {
			return null;
		}
		$at = $slot['at'] ?? self::index($slot['vals']);
		$first = fn (array $map, array $keys): int => min([PHP_INT_MAX, ...array_values(array_intersect_key($map, array_fill_keys($keys, true)))]);
		$i = $first($at['exact'], $forms);
		foreach ($at['wild'] as $n) {
			if ($n < $i && array_filter($slot['vals'][$n]['wild'], fn ($w) => Names::fits($w, $name)) !== []) {
				$i = $n;
			}
		}
		if ($i === PHP_INT_MAX && self::kind($slot['id'], $slot['how'] ?? '') === 'name') {
			$loose = Names::loose($forms);
			if ($slot['id'] === 'person' && ($firm = Firms::recipient($name)) !== '') {
				$loose[] = Firms::key($firm);
			}
			$i = $first($at['loose'], $loose);
		}
		return $slot['vals'][$i] ?? null;
	}

	/** The entries of a level, to be found by their forms: a document is not compared with each of them. @return array{exact:array<string,int>,loose:array<string,int>,wild:list<int>} the first one that has it */
	public static function index(array $vals): array {
		$at = ['exact' => [], 'loose' => [], 'wild' => []];
		foreach ($vals as $i => $v) {
			$at['exact'] += array_fill_keys($v['c'], $i);
			$at['loose'] += array_fill_keys(Names::loose($v['c']), $i);
			if (($v['wild'] ?? []) !== []) {
				$at['wild'][] = $i;
			}
		}
		return $at;
	}

	/** The name of the level's list that stands first here. @return ?array{0:string,1:string} */
	private static function known(array $slot, string $where, bool $part): ?array {
		$best = null;
		foreach ($slot['vals'] as $v) {
			foreach ($v['c'] as $c) {
				$p = $part ? self::partOf($where, $c) : self::pos($where, $c);
				if ($p !== null && ($best === null || $p < $best[0] || ($p === $best[0] && strlen($c) > $best[1]))) {
					$best = [$p, strlen($c), $v['n']];
				}
			}
			foreach ($part ? [] : $v['wild'] ?? [] as $w) {   // Names, rule 7
				$p = Names::hits($w, $where);
				if ($p !== null && ($best === null || $p < $best[0])) {
					$best = [$p, 0, $v['n']];
				}
			}
		}
		return $best === null ? null : [self::nameKey($best[2]), $best[2]];
	}

	/**
	 * The value of one placeholder on one paper: [key, name], or null when nothing on it says so.
	 * A tapped name counts first in the sender, then in the title (the reader's own words). Of a name never the text (KINDS). A person: person(); an account: PaperRoles, where the paper was read by its places.
	 * @param array $slot id, how, label, vals: list of [name, words…] with 'c' => their core()
	 * @param array{0:string,1:string,2:string,3:string,4:string,5:string,6?:?array} $doc title and name (plain), text (plain), raw text, sender, document type's name, sender (plain), PaperRoles
	 */
	public static function valueOf(array $slot, array $doc): ?array {
		[$top, $text, $raw, $sender, $type, $from] = $doc;
		$paper = $doc[6] ?? null;
		if ($slot['id'] === 'person') {
			$v = self::person($slot, $doc);
			return $v === null ? null : [$v[0], $v[1]];
		}
		$kind = self::kind($slot['id'], $slot['how']);
		foreach ($kind === 'name' && trim($sender) !== '' ? $slot['vals'] : [] as $x) {
			if (($f = self::core(self::firm($x['n']))) !== '' && $f === self::core(self::firm($sender, false))) {
				return [self::nameKey($x['n']), $x['n']];
			}
		}
		if ($kind === 'name' && trim($sender) !== '' && ($as = self::entryOf($slot, trim($sender))) !== null) {
			return $as;   // whole, with its aliases: below, "practice" and the like are left out of the line, and "Practice Sampletown" was never found (1.3.6.55)
		}
		if ($kind === 'name' && self::own($slot['id'])) {   // whoever of its names sent the paper, or got it
			$p = PaperRoles::patient((string)($paper['near'] ?? ''), self::told($slot));
			$to = (string)($paper['to'] ?? '');
			return self::known($slot, $from, false) ?? ($to === '' ? null : self::entryOf($slot, $to)) ?? self::known($slot, self::bothWays($to), false)
				?? ($p !== '' ? [self::nameKey($p), $p] : self::known($slot, $top, false)) ?? (trim($sender) === '' ? self::known($slot, self::letterhead($raw, ''), false) : null);
		}
		$look = array_map(fn ($w) => [$w, false], $kind === 'name' ? [$from, $top] : ($kind === 'number' ? [] : [$from, $top, $text]));
		if ($kind === 'word') {
			$look = array_merge($look, [[$top, true], [$text, true]]);   // as a part of a longer word, when it stands nowhere by itself
			if ($slot['how'] === 'kind' && $type !== '') {
				$look[] = [self::plainText(Alike::norm($type)), false];   // the kind Fundus knows, entered here under another word
			}
		}
		if ($slot['how'] === 'kind' && $type !== '') {   // the reader's own words in the name and title, then the kind known, then what stands in the text – but no other kind's name
			$v = self::known($slot, $from, false) ?? self::known($slot, $top, false) ?? self::entryOf($slot, $type);
			if ($v !== null) {
				return $v;
			}
			$kinds = self::allForms('kind', $slot['types'] ?? []);
			$slot['vals'] = array_map(fn ($v) => ['c' => array_values(array_diff($v['c'], $kinds))] + $v, $slot['vals']);
		}
		foreach ($look as [$where, $part]) {
			if (($v = self::known($slot, $where, $part)) !== null) {
				return $v;
			}
		}
		$v = $slot['how'] === 'account' && !empty($paper['statement']) ? (string)$paper['account'] : match ($slot['how']) {
			'label' => self::behind($raw, (string)$slot['label']),
			'plate' => preg_match('/(?<![\p{L}\d\-])' . self::PLATE . '(?![\p{L}\d\-])/u', $raw, $m) ? $m[0] : '',
			'account' => self::account($raw),
			'sender' => trim($sender),
			'doctor' => self::isDoctor($sender) ? trim($sender) : '',
			'bank' => self::bank($raw, $text, $sender, $slot['banks'] ?? [])[0],
			'kind' => $type,
			default => '',
		};
		if ($v === '') {
			return $kind === 'name' && trim($sender) === '' ? self::known($slot, self::letterhead($raw, (string)($paper['to'] ?? '')), false) : null;
		}
		$key = in_array($slot['how'], ['label', 'plate', 'account'], true) ? self::numberKey($v) : self::tabKey($v);
		if ($kind === 'name' && ($as = self::entryOf($slot, $v)) !== null) {
			return $as;
		}
		if ($slot['how'] === 'account') {
			$key = self::accountKey($v);
			$v = self::accountName($key);
		}
		return $kind === 'number' ? self::sameNumber($slot, [$key, $v]) : [$key, $v];
	}

	/** What a number entered at a level is known by. '': it is none, but a name for some. */
	public static function entryKey(string $how, string $n): string {
		$key = $how === 'account' ? self::accountKey($n) : self::numberKey($n);
		return preg_match($how === 'account' ? '/^(?:x\d{4}|\d{3,}|[a-z]{2}\d{2}[a-z0-9]{11,30})$/' : '/\d/', $key) ? $key : '';
	}

	/** A number read on a paper, or given by hand, as the level's entries have it (ALIASES). @param array{0:string,1:string} $v key, name */
	public static function sameNumber(array $slot, array $v): array {
		foreach ($slot['vals'] as $x) {
			if (in_array((string)$v[0], $x['keys'] ?? [], true)) {
				$key = self::entryKey($slot['how'], $x['n']);
				if ($key === (string)$v[0]) {
					return $v;
				}
				return $key === '' ? [self::nameKey($x['n']), $x['n']] : [$key, $slot['how'] === 'account' ? self::accountName($key) : $x['n']];
			}
		}
		return $v;
	}

	/**
	 * Whom a paper is for, and where that is from (1.3.6.38, Jo: "the recipient stands on top in the address field"): the patient of a letter to a practice, when
	 * known; the address field, or the holder printed – PaperRoles has read them. Only without one a name entered that stands in the title, the reader's own
	 * words. A name in the text never makes a recipient. A name entered that is the same person gives its spelling.
	 * @return ?array{0:string,1:string,2:string} key, name, where from: patient, address, holder, mail, title
	 */
	public static function person(array $slot, array $doc): ?array {
		$paper = $doc[6] ?? null;
		$to = (string)($paper['to'] ?? '');
		$p = PaperRoles::patient((string)($paper['near'] ?? ''), self::told($slot));
		if ($p !== '') {
			return [self::nameKey($p), $p, 'patient'];
		}
		if ($to !== '') {
			$forms = Names::forms($to);
			if (($v = self::entryWith($slot, $forms, $to)) !== null) {
				return [self::nameKey($v['n']), $v['n'], (string)$paper['toFrom']];
			}
			return [$forms[0], Names::listed($to, !empty($paper['said'])), (string)$paper['toFrom']];
		}
		$v = self::known($slot, $doc[0], false);
		return $v === null ? null : [$v[0], $v[1], 'title'];
	}

	/**
	 * An account as it is shown: whole (1.3.6.17, Jo: "shortened without need so that they cannot be told"), an IBAN in groups of four. Made from the
	 * key, not from what stands on one paper: "123 45 67" and "1234567" are one tab, and its name must not depend on which paper comes first.
	 */
	public static function accountName(string $key): string {
		$k = mb_strtoupper($key, 'UTF-8');
		if (preg_match('/^X(\d{4})$/', $k, $m)) {
			return '…' . $m[1];   // a credit card, printed masked
		}
		return preg_match('/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/', $k) ? implode(' ', str_split($k, 4)) : $k;
	}

	/** What stands behind these words ("kunden nr" → "4711-08"): it has a digit in it, and is no date and no amount. */
	public static function behind(string $raw, string $label): string {
		$w = array_map(fn ($x) => $x === 'nr' ? '(?:nr|nummer)' : preg_quote($x, '/'), Alike::words(Alike::norm($label)));
		if ($w === []) {
			return '';
		}
		$re = '/(?<!\p{L})' . implode('[^\p{L}\p{N}]{0,3}', $w) . '[\s.:#\-]{0,6}((?=[^\s]*\d)[\p{L}\d][\p{L}\d\/.\-]{1,30}(?:[ ]\d{2,8}(?![\d.,]))*)/iu';
		foreach (preg_match_all($re, $raw, $m) ? $m[1] : [] as $v) {
			$v = rtrim($v, ' .-/');
			if (!Alike::passes($v) || preg_match('/^(?!19|20)\d{4}-\d{2}$/', $v)) {   // "4711-08" is no month
				return $v;
			}
		}
		return '';
	}

	/**
	 * The date a paper bears, "YYYY-MM", '' without: one that is named so ("Datum:", "Rechnungsdatum", "vom") or stands behind a town
	 * ("Musterstadt, 02.05.2026"), near the top; last of all when it was brought up to date or printed ("Stand:", "letzte Aktualisierung:", 1.3.6.16). Any other date on a paper may be a due date or a birthday: not taken.
	 */
	public static function dated(string $raw): string {
		$top = mb_substr($raw, 0, 2500, 'UTF-8');
		$day = '(0?[1-9]|[12]\d|3[01])[. \/\-]{1,2}(0?[1-9]|1[0-2]|\p{L}{3,9})[. \/\-]{1,2}((?:19|20)\d\d)(?!\d)';
		// a statement's period is its date, by the last day (1.3.6.28): "Kontoauszug vom 01.11.2025 bis 28.11.2025"
		if (self::isStatement($top) && preg_match('/(?:' . DocWords::of('periodof') . ')\D{0,20}\s*(?:0?[1-9]|[12]\d|3[01])\.(?:0?[1-9]|1[0-2])\.(?:(?:19|20)\d\d)?\s*(?:' . DocWords::of('until') . '|-|–)\s*(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.((?:19|20)\d\d)(?!\d)/iu', $top, $m)
			&& checkdate((int)$m[2], (int)$m[1], (int)$m[3]) && mktime(0, 0, 0, (int)$m[2], (int)$m[1], (int)$m[3]) <= time() + 31 * 86400) {
			return sprintf('%04d-%02d', $m[3], $m[2]);
		}
		// Since 1.3.6.16 this decides the year in every binder, so it has to be sure rather than find something: not when somebody was born, a
		// contract began or a law was made, not another letter's date, not the first day of a period.
		$not = '/(?<!\p{L})(?:' . DocWords::of('notdated') . ')(?!\p{L})/iu';
		// "Musterstadt, 02.05.2026", not "Max Muster, 01.02.1980": two words with a capital are a person unless they begin or go on like a town
		$town = '(?:\p{Lu}[\p{L}\-]{2,30}|(?:' . DocWords::of('townwords') . ')[ ]\p{Lu}[\p{L}\-]+|\p{Lu}[\p{L}\-]+(?:[ ]\/?[ ]?(?:am|an|der|im|in|bei|ob|vor|a\.|d\.)){1,2}[ ]\p{Lu}?[\p{L}.\-]+)';
		$named = 'den\s+|dem\s+';
		foreach (['(?<!\p{L})(?:' . DocWords::of('dated') . ')\s*[:.]?\s*(?:\p{L}+,?\s+)?(?:den\s+)?', '(?m:^)\s*(?:' . $town . ',\s*(?:' . $named . ')?|\p{Lu}[\p{L}\-\/ ]{2,30},\s*(?:' . $named . '))',
			'(?<!\p{L})(?:' . DocWords::of('datedof') . ')\s+',
			'(?<!\p{L})(?:' . DocWords::of('datedlast') . ')(?:\s+am)?\s*[:.]?\s*'] as $before) {
			$best = 0;
			if (preg_match_all('/' . $before . $day . '/u' . 'i', $top, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
				foreach ($m as $x) {
					// "i" lets a small letter pass as a capital: the town's own is looked at here
					if (preg_match('/^\s*\p{Ll}/u', $x[0][0]) && str_contains($before, $named)) {
						continue;
					}
					$mo = ctype_digit($x[2][0]) ? (int)$x[2][0] : (BinderService::monthOfName($x[2][0]) ?? 0);
					$line = (string)strrchr("\n" . substr($top, 0, (int)$x[0][1]), "\n");
					if (preg_match($not, mb_substr($line, -45, null, 'UTF-8') . $x[0][0]) || preg_match('/^\s*(?:' . DocWords::of('until') . '|-|–)\s*\d/iu', substr($top, $x[0][1] + strlen($x[0][0]), 24))) {
						continue;
					}
					$t = $mo > 0 && checkdate($mo, (int)$x[1][0], (int)$x[3][0]) ? (int)mktime(0, 0, 0, $mo, (int)$x[1][0], (int)$x[3][0]) : 0;
					if ($t > $best && $t <= time() + 31 * 86400) {   // dated ahead a little, never next year's; several of a kind: the latest
						$best = $t;
					}
				}
			}
			if ($best > 0) {
				return date('Y-m', $best);
			}
		}
		return '';
	}

	/**
	 * The account a paper is about: the first one on it, named so or an IBAN – several statements in one file go by the first (1.3.6.18). An IBAN
	 * IS an account number (1.3.6.17, Jo): where the number named is that of an IBAN on the same paper, only written with the branch before it or
	 * without the sub-account behind it, the IBAN counts.
	 */
	private static function account(string $raw): string {
		// The account a statement is about is never one it paid to (1.3.6.28, Jo: his bank's statements stood under the bank of a standing order);
		// when no other number can be read, the statement has none – rather none than a wrong one.
		$raw = self::ownPart($raw);
		$ibans = self::ibans($raw);
		$first = [];   // where => what
		foreach (array_merge(DocWords::words('accountlabel'), DocWords::bare(DocWords::addedWords('accountno'))) as $l) {
			$v = self::behind($raw, $l);
			$n = self::accountKey($v);
			// neither a statement's number nor a reference of 20 digits
			if (preg_match('/^' . self::IBAN . '$/', $v) || strlen(preg_replace('/\D/', '', $v) ?? '') < 5) {
				continue;
			}
			$at = (int)strpos($raw, $v);
			if (preg_match('/^[\dOoIl .\/\-]+$/', $v)) {
				$v = strtr($v, ['O' => '0', 'o' => '0', 'I' => '1', 'l' => '1']);   // a scan's letters among digits (1.3.6.21, Jo)
				$n = self::accountKey($v);
			}
			$long = strlen(preg_replace('/\D/', '', $n) ?? '') > 13;
			foreach ($ibans as $i => $p) {
				$k = self::accountKey($i);
				// also with the branch before it or the bank's code behind it ("2000145399/0800")
				if ($k === $n || (strlen($k) >= 6 && str_contains($n, $k)) || $k === $n . '00') {
					$v = (string)$i;
					$long = false;
					break;
				}
			}
			if (!$long && (Banks::codeOf($v) !== '' || strlen(preg_replace('/\D/', '', $n) ?? '') >= 5)) {   // "00001024" is a number of something else
				$first[$at] ??= $v;
			}
		}
		foreach ($ibans as $i => $p) {
			$first[$p] ??= (string)$i;
			break;
		}
		ksort($first);
		return (string)(reset($first) ?: '');
	}

	/**
	 * Is this a bank's statement of an account? THE ONE PLACE THAT SAYS SO (1.3.6.29): the kind (DocTypes), the account, the bank and the date all
	 * ask here. Told by its heading, or by a balance together with the head of the list of bookings. Not by the word alone: invoices, reminders and
	 * donation receipts speak of a bank statement, too – taken for one they lost their account and got another kind and date (1.3.6.28).
	 */
	public static function isStatement(string $raw): bool {
		$top = mb_substr($raw, 0, 4000, 'UTF-8');
		$word = '(?:' . DocWords::of('statement') . ')';
		$said = '/^(?:' . DocWords::of('statementsaid') . ')$/iu';
		// "Kontoauszug vom 01.11.2025", "Bank statement 5/2026": the word goes on like a heading, and no sentence leads to it
		preg_match_all('/(?:(?<![^\s])(\S+)[ \t]+)?(?<!\p{L})' . $word . '[ \t]*[:\-]?[ \t]*(?:(?:' . DocWords::of('statementof') . ')(?!\p{Ll})|\d)/iu', $top, $m);
		foreach ($m[1] as $before) {
			if (preg_match($said, $before) !== 1 && preg_match('/^\p{Ll}+$/u', $before) !== 1) {
				return true;
			}
		}
		// the word alone on its line, at most the bank's name before it
		preg_match_all('/^[ \t]*((?:\p{Lu}\S*[ \t]+){0,4})(?i:' . $word . ')[ \t:]*$/mu', $top, $m);
		foreach ($m[1] as $before) {
			if (array_filter(preg_split('/\s+/u', trim($before)) ?: [], fn ($w) => preg_match($said, $w) === 1) === []) {
				return true;
			}
		}
		return preg_match('/(?:' . DocWords::of('balance') . ')/iu', $top) === 1 && preg_match('/(?<!\p{L})(?:' . DocWords::of('booked') . ')(?!\p{L})/iu', $top) === 1;
	}

	private const BOOKING_LONG = 220;   // bytes behind the words of a booking that belong to it

	/**
	 * What a statement says of itself: without its bookings, for the accounts, bank codes and BICs in them are those of others. Any other paper whole.
	 * Used for every number looked for (1.3.6.29: "Konto-Nr." of a booking still counted, only IBANs were passed over).
	 */
	private static function ownPart(string $raw): string {
		if (!self::isStatement($raw) || !preg_match_all('/' . DocWords::of('booking') . '/iu', $raw, $m, PREG_OFFSET_CAPTURE)) {
			return $raw;
		}
		$out = '';
		$at = 0;
		foreach ($m[0] as [$w, $p]) {
			if ($p > $at) {
				$out .= substr($raw, $at, $p - $at) . "\n";
			}
			$at = max($at, $p + strlen(mb_strcut($raw, $p, strlen($w) + self::BOOKING_LONG, 'UTF-8')));
		}
		return $out . substr($raw, $at);
	}

	/**
	 * The bank a paper is of: the sender when it is one, else the bank of the account, a bank code or BIC, a name anywhere at the beginning, last
	 * the sender with a letter misread. @return array{0:string,1:string} name and where from: sender, code, learned, text, near, ''
	 * @param array<string,string> $learned Banks::codeOf(), or "#" and the account => name
	 */
	public static function bank(string $raw, string $text, string $sender, array $learned = []): array {
		$from = trim($sender);
		if ($from !== '' && ($n = Banks::named(self::plainText(Alike::norm($from)))) !== '') {
			return [$n, 'sender'];
		}
		$iban = self::accountIban($raw);
		$n = Banks::ofIban($iban);
		if ($n === '' && $iban !== '' && isset($learned[Banks::codeOf($iban)])) {
			return [(string)$learned[Banks::codeOf($iban)], 'learned'];   // no list knows it: the name tapped on another of its papers
		}
		$n = $n ?: (preg_match('/(?<!\p{L})(?:' . DocWords::of('bankcode') . ')[^\d\n]{0,6}(\d{3}[ ]?\d{3}[ ]?\d{2})(?!\d)/iu', $say = self::ownPart($raw), $m) ? Banks::ofCode($m[1]) : '') ?: Banks::ofBic($say);
		if ($n !== '') {
			return [$n, 'code'];
		}
		$a = $learned === [] ? '' : self::accountOf($raw);
		if ($a !== '' && isset($learned['#' . $a])) {
			return [(string)$learned['#' . $a], 'learned'];   // the account's bank, said on another of its papers (1.3.6.20)
		}
		if (($n = Banks::named($text)) !== '') {
			return [$n, 'text'];
		}
		if (self::isBank($from)) {
			$n = Banks::misread($from);
			return $n !== '' ? [$n, 'near'] : [$from, 'sender'];
		}
		foreach (self::ibans($say) as $i => $p) {
			if (($n = Banks::ofIban((string)$i)) !== '') {
				return [$n, 'code'];
			}
		}
		return ['', ''];
	}

	/**
	 * The IBANs on a paper, those whose check digits are right first – of every country that has them, by its own make-up (lib/Data/iban.php,
	 * 1.3.6.19). A scan's O for 0 and l for 1 are read as digits where the country has digits, and the groups may be set apart in any way.
	 * @param bool $sure only those with right check digits @return array<string,int> IBAN => where it stands
	 */
	public static function ibans(string $raw, bool $sure = false): array {
		$good = $rest = [];
		preg_match_all('/(?<![\p{L}\d])([A-Z]{2})[ ]?([\dOIl]{2})(?=[ ]{0,2}[A-Za-z\d])/u', $raw, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
		foreach ($m as $x) {
			$signs = Banks::iban($x[1][0])[0] ?? null;
			if ($signs === null) {
				continue;
			}
			$tail = '';
			$p = $x[0][1] + strlen($x[0][0]);
			for ($n = strlen($signs), $i = 0; $i < $n; $i++, $p++) {
				for ($gap = 0; $gap < 2 && ($raw[$p] ?? '') === ' '; $gap++) {
					$p++;
				}
				$c = $raw[$p] ?? '';
				$c = $signs[$i] === 'n' ? strtr($c, 'OIl', '011') : $c;
				if (!preg_match(['n' => '/^\d$/', 'a' => '/^[A-Z]$/', 'c' => '/^[A-Za-z\d]$/'][$signs[$i]], $c)) {
					continue 2;
				}
				$tail .= strtoupper($c);
			}
			$on = preg_match('/^[\p{L}\d]/u', mb_strcut($raw, $p, 8, 'UTF-8')) === 1;   // it goes on: something else …
			$iban = $x[1][0] . strtr($x[2][0], 'OIl', '011') . $tail;
			$rem = 0;
			foreach (str_split(substr($iban, 4) . substr($iban, 0, 4)) as $c) {
				$rem = (int)(($rem . (ctype_digit($c) ? $c : (string)(ord($c) - 55))) % 97);
			}
			if ($on && $rem !== 1) {
				continue;   // … unless its check digits are right: then the number of the next cell sticks to it (1.3.6.28)
			}
			$rem === 1 ? $good[$iban] ??= $x[0][1] : $rest[$iban] ??= $x[0][1];
		}
		return $sure ? $good : $good + $rest;
	}

	/** The IBAN of the account a paper is about, '' when it bears none. */
	public static function accountIban(string $raw): string {
		$a = self::account($raw);
		return Banks::codeOf($a) !== '' ? $a : '';
	}

	/** The account a paper is about, by its key; '' none. */
	public static function accountOf(string $raw): string {
		$a = self::account($raw);
		return $a === '' ? '' : self::accountKey($a);
	}

	/** Is one account the other one with a sign or two misread ("12O4567" for "1204567")? */
	public static function misreadAccount(string $a, string $b): bool {
		return $a !== $b && strlen($a) >= 6 && strlen($a) === strlen($b) && strlen($a) < 40 && !ctype_digit($a) && levenshtein($a, $b) <= 2;
	}

	/** A number however it is set apart: "4711-08" and "4711 08" are one. */
	public static function numberKey(string $v): string {
		return mb_strtolower(preg_replace('/[^\p{L}\p{N}]+/u', '', $v) ?? $v, 'UTF-8');
	}

	/** What an account is known by, however it is written: the account number, for an IBAN the one in it (Banks::iban()), without leading zeros. */
	public static function accountKey(string $v): string {
		if (preg_match('/^…(\d{4})$/u', $v, $m)) {
			return 'x' . $m[1];   // a card (PaperRoles::card()): its last four digits are no account number
		}
		$k = self::numberKey($v);
		$m = preg_match('/^[a-z]{2}\d{2}/', $k) ? Banks::iban(strtoupper(substr($k, 0, 2))) : null;
		$n = $m !== null && $m[4] > 0 && strlen($k) === 4 + strlen($m[0]) ? ltrim(substr($k, 4 + $m[3], $m[4]), '0') : $k;
		if ($n !== $k && strlen($n) < 4) {
			return $k;   // hardly a number: the IBAN itself
		}
		return ctype_digit($n) ? (ltrim($n, '0') ?: $k) : $n;
	}

	/**
	 * One word tapped, the whole of it meant: "Beispiel" in "Praxis Dr. Beispiel, Musterweg 1" → "Praxis Dr. Beispiel". Names are runs of words
	 * with a capital letter; numbers go with the groups of digits beside them. Stroked over words are never widened.
	 */
	public static function widen(string $line, string $v): string {
		if (preg_match('/\d/', $v)) {
			// a date is whole as it stands: the time or a number behind it is something else (1.3.6.16: "12.07.2026 04:50 UTC" became "12.07.2026 04")
			if (preg_match('/^\D{0,2}(\d{1,2}[.\/\-]\d{1,2}[.\/\-](?:\d{4}|\d\d)|(?:19|20)\d\d-\d\d(?:-\d\d)?)\D{0,2}$/u', $v, $m)) {
				return $m[1];
			}
			foreach ([self::IBAN, self::PLATE, '\d[\d\/.\-]*(?:[ ]\d{2,8})+'] as $re) {
				foreach (preg_match_all('/(?<![\p{L}\d\-])' . $re . '(?![\p{L}\d\-])/u', $line, $m) ? $m[0] : [] as $x) {
					if (str_contains($x, trim($v, " ,;:.()"))) {
						return $x;
					}
				}
			}
			return trim($v, " ,;:.()");
		}
		$t = preg_split('/\s+/u', trim($line)) ?: [];
		$bare = fn (string $x): string => trim($x, " ,;:()„“\"");
		$i = array_search($bare($v), array_map($bare, $t), true);
		if ($i === false) {
			return trim($v, " ,;:()");
		}
		$name = fn (string $x): bool => preg_match('/^[(„"]?(?:\p{Lu}[\p{L}\p{M}.&\'’\-]*|&|e\.V\.|med\.|dent\.|von|van|der|de|und)[,;:)“"]?$/u', $x) === 1;
		$a = $b = (int)$i;
		while ($a > 0 && $name($t[$a - 1]) && !preg_match('/[,;:)]$/u', $t[$a - 1]) && $b - $a < 6) {
			$a--;
		}
		while ($b < count($t) - 1 && $name($t[$b + 1]) && !preg_match('/[,;:)]$/u', $t[$b]) && $b - $a < 6) {
			$b++;
		}
		$low = '/^(?:von|van|der|de|und|&|herrn?|frau|an|mr\.?|mrs\.?|ms\.?)$/iu';
		while ($a < $i && preg_match($low, $t[$a])) {
			$a++;
		}
		while ($b > $i && preg_match($low, $t[$b])) {
			$b--;
		}
		return trim(implode(' ', array_slice($t, $a, $b - $a + 1)), " ,;:()„“\"");
	}

	/**
	 * What a tapped value is by itself, without asking: ['k' => level] or ['how' => 'label', 'label' =>, 'name' =>], else null.
	 */
	public static function shape(string $line, string $v): ?array {
		// a date with more behind it (a time, stroked over) is still a date and never a number with a name
		if (preg_match('/^(?:\D{0,3}\d{1,2}[.\/\- ]{1,2}\d{1,2}[.\/\- ]{1,2})?((?:19|20)\d\d)$/', $v, $m) || preg_match('/^\d{1,2}[.\/\-]\d{1,2}[.\/\-]((?:19|20)\d\d)(?!\d)/', $v, $m) || preg_match('/^((?:19|20)\d\d)-\d\d(?:-\d\d)?$/', $v, $m)) {
			return ['k' => 'year', 'v' => $m[1]];
		}
		if (preg_match('/^' . self::PLATE . '$/u', $v)) {
			return ['k' => 'plate'];
		}
		if (preg_match('/^' . self::IBAN . '$/u', $v)) {
			return ['k' => 'account'];
		}
		$at = preg_match('/\d/', $v) ? mb_strpos($line, $v, 0, 'UTF-8') : false;
		if ($at === false) {
			return null;
		}
		$before = rtrim(mb_substr($line, 0, $at, 'UTF-8'), ' :.#');
		if (preg_match('/(?<!\p{L})(\p{L}[\p{L}]*(?:[ \-.]{1,2}(?:Nr|Nummer|No|Number|ID|Kennzeichen))?)$/iu', $before, $m) !== 1 || mb_strlen($m[1], 'UTF-8') < 4) {
			return null;
		}
		$label = self::label($m[1]);
		if (preg_match('/^(?:' . DocWords::normed('accountlabel') . '|depot|account.*|iban)$/u', $label)) {
			return ['k' => 'account'];
		}
		return ['how' => 'label', 'label' => $label, 'name' => trim($m[1]) . (preg_match('/(?:Nr|No)$/i', $m[1]) ? '.' : '')];
	}

	/** What a name may be, the likeliest first; only what its words speak for. @return list<string> */
	public static function likely(string $v): array {
		return array_keys(array_filter(['doctor' => self::isDoctor($v), 'bank' => self::isBank($v)]));
	}
}
