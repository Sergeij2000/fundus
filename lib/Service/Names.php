<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * NAMES OF PERSONS – THE ONE DOOR (1.3.6.32, Jo: "sender and recipient: the names must be recognised through one door"). Before, the recipient
 * knew that "Muster, Max" is "Max Muster"; the sender did not, so mails of one person had two senders.
 *
 * RULES
 *  1. Shown and filed as "Muster, Max" (listed()), sender and recipient alike (Jo: "the family name is looked for first, all given names stand below
 *     it", and only so names can be sorted). "von" and "de" stand behind the given names: "Beispiel, Max von" is found under B.
 *  2. Compared by the natural order (natural(), same()): "Max Muster" and "Muster, Max" are one, wherever a name is from – a mail, an address, the
 *     rules, a search. What was kept before under "max muster" keeps its key.
 *  3. Turned round is only what is a person for sure: "Muster GmbH, Berlin" and "Thomas Cook Reisen" stay as they are.
 *  4. Whom a paper is for and from whom it is says its place on the sheet: PaperRoles (1.3.6.38). Here only who signed a letter: sender(). In doubt: none.
 *  5. Rules saved before 1.3.6.32 may hold "Muster Max" out of a mail from "Muster, Max": said() keeps finding them.
 *  6. The words this goes by stand in DocWords, given names as well. No database, no settings here.
 *  8. What belongs to a name besides its words (1.3.6.66, Jo: "this concerns many names … in other countries similar parts may exist"). In this order: TITLES, any
 *     number of them, each with what goes with it ("Prof. Dr. med. dent.", "Dr. h.c. mult.", "Dipl.-Ing. (FH)", "Ing. E-Technik", "Mag.a", "JUDr. et Mgr.",
 *     "Dott.ssa", "mgr inż."), given names, small words ("von der", "Graf zu"), the family name – with its own small word when that has a capital ("Van Der
 *     Velde" is found under V) –, FATHER OR SON ("jun.", "III"), degrees BEHIND the name ("MBA", "Ph.D."). A title never ends a name; it is shown with it,
 *     "med." and the like make no second person. Degrees behind are left out. Not told apart, for nothing on the paper says so: a family name that comes first
 *     without a comma (Hungary, China), two family names without a known given name before them (Spain).
 *     Sources: W3C "Personal names around the world"; oesterreich.gv.at, muni.cz and Wikipedia ("Pre-nominal letters") on titles.
 *  7. "*" stands for whatever follows (1.3.6.40, Jo: "Sample, Erika" and "Sample, Erika Maria Luise" are one person; a wildcard instead of putting tabs together):
 *     "Sample, Erika*" is everybody of that family whose given names begin so, "Sample, Erika und Max" as well (1.3.6.45, Jo; before, a couple was left out), "North*" every name that begins so. fits(): this whole name; hits(): somewhere
 *     in a text. The name without the star (tame()) is what the tab is called and known by.
 *  9. WITH AND WITHOUT "Dr." (1.3.6.68, Jo): "Dr. Erika Sample" and "Erika Sample" are one person – with a known given name only. "Dr. Sample" alone is not
 *     "Sample", and "jun." stays somebody else. untitled() and alike() say so; forms() goes on telling them apart, for what the reader entered as two stays two:
 *     whoever looks for a name among entries takes the exact one first.
 * 10. OWNERS' COMMUNITIES (1.3.6.71, Jo) are called by their street: "WEG Sample Street 18" is a name, no address. isCommunity(), words: DocWords, 'community'.
 * 11. COUPLES (1.3.6.71): "Max Sample und Frau Erika Sample" is "Max und Erika Sample", listed as "Sample, Max und Erika". couple(), asked by natural() and with it by all.
 * Test: tests/server/names.php
 */
final class Names {
	/** A postcode with its town as a line of an address, the German way, the American ("Sample Town, NV 12345") and the British. */
	public const TOWN = '/^(?:[A-Z]{1,2} ?- ?)?\d{4,5} \p{Lu}[\p{L}.\-\/() ]{2,40}\d{0,2}(?:, ?\p{Lu}[\p{L} ]{1,20})?$|^\p{Lu}[\p{L} .\-]+,? (?:[A-Z]{2} \d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})$|^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/u';
	private const WORD = '\p{Lu}[\p{L}\'’\-]*\p{L}';

	/** One title with all that goes with it, and the blank behind (rule 8). */
	private static function title(): string {
		static $re = [];
		$k = DocWords::of('title') . DocWords::of('titledot') . DocWords::of('faculty') . DocWords::of('subject_of');
		return $re[$k] ??= '(?:(?:(?:' . DocWords::of('title') . ')(?:\.(?:in|a|ssa)(?![\p{L}]))?\.?|(?:' . DocWords::of('titledot') . ')\.(?:(?:in|a)\.?(?![\p{L}]))?)'   // "Dr.", "Dr.in", "Ing."
			. '(?:(?<=\.)[-–]\p{Lu}\p{L}*\.?|[-–]\p{Lu}\p{L}*\.|(?<=Dipl)-\p{Lu}\p{L}*)*'   // "Dipl.-Ing.", "Univ.-Prof.", "Dipl-Ing" – not "RA-MICRO"
			. '(?: ?(?:' . DocWords::of('faculty') . ')(?:\.|(?= ))| ?\(\p{L}[\p{L}. ]{0,12}\)| (?:' . DocWords::of('subject_of') . ')(?= (?!' . DocWords::of('forms') . ')\p{Lu}\p{L}))*'
			. '(?: et)?[ ]+)';
	}

	/** How many of these words, from $i on, are titles; the name is still to come then. @param list<string> $words */
	public static function titles(array $words, int $i = 0): int {
		$s = implode(' ', array_slice($words, $i)) . ' ';
		$all = mb_strtoupper($s, 'UTF-8') === $s ? 'i' : '';   // "DR. MED. MEISE"
		return preg_match('/^' . self::title() . '+/u' . $all, $s, $m) === 1 ? count(explode(' ', trim(preg_replace('/ +/', ' ', $m[0]) ?? $m[0]))) : 0;
	}

	/** Does this line break off behind a title, "Praxis Dr. med.", or is it nothing but one? */
	public static function unfinished(string $line): bool {
		$w = preg_split('/\s+/u', trim($line), -1, PREG_SPLIT_NO_EMPTY) ?: [];
		for ($i = 0; $i < count($w); $i++) {
			if (($n = self::titles($w, $i)) > 0) {
				if ($i + $n === count($w)) {
					return true;
				}
				$i += $n - 1;
			}
		}
		return false;
	}

	/** "jun.", "III" behind the name. */
	private static function generation(): string {
		return '(?:' . DocWords::of('generation') . ')\.?';
	}

	public static function isGeneration(string $w): bool {
		return preg_match('/^' . self::generation() . '$/u', $w) === 1;
	}

	/** A family name, with the small words written with a capital: "Van Der Velde", "De Vries". */
	private static function family(): string {
		return '(?:' . self::capital() . ' )*(?!' . self::generation() . '(?: |$))' . self::WORD;
	}

	private static function capital(): string {
		static $re = [];
		$k = DocWords::of('small');
		return $re[$k] ??= '(?:' . (implode('|', array_map('ucfirst', preg_grep('/^(?!das$|des$)\p{Ll}{2,5}$/u', DocWords::words('small')) ?: [])) ?: '(?!)') . ')';
	}

	/** Does a name go on behind or with this word? "von", "Van". */
	public static function isSmall(string $w): bool {
		return preg_match('/^(?:' . self::small() . '|' . self::capital() . ')$/u', $w) === 1;
	}

	/** Without the degrees behind it: "Erika Muster, M.Sc., MBA" → "Erika Muster". */
	private static function bare(string $n): string {
		$t = preg_replace('/(?:,? (?:' . DocWords::of('aftername') . ')\.?)+$/u', '', $n) ?? $n;
		return str_contains($t, ' ') ? $t : $n;
	}

	/** "von", "de": between given name and family name. */
	private static function small(): string {
		return '(?:' . DocWords::of('small') . ')';
	}

	private static function part(): string {
		return '(?:' . self::small() . ' )*';
	}

	/** "Muster, Max-Peter Dr." → "Dr. Max-Peter Muster"; anything else as it is. $known: it is a person's name for sure (entered as a recipient). */
	public static function natural(string $n, bool $known = false): string {
		$n = self::community(trim(preg_replace('/\s+/u', ' ', trim($n, " \t\n\r\"'„“”")) ?? $n));
		if (($t = self::bare($n)) !== $n && ($known || self::person($t) !== '')) {
			$n = $t;
		}
		$n = preg_replace('/^([^,]+,[^,]+), ?(?=' . self::title() . '+$)/u', '$1 ', $n . ' ') ?? $n;   // "Muster, Max, Dr."
		$n = trim($n);
		if (substr_count($n, ',') !== 1) {
			return $n;
		}
		$given = '(?!' . self::generation() . '(?: |$))(?:' . self::WORD . '|\p{Lu}\.?|und|&)';
		$family = $known ? '[\p{L}\'’\- ]+?' : self::part() . self::family();
		if (!preg_match('/^(' . $family . ') ?, ?(' . self::title() . '*)(' . $given . '(?: ' . $given . '){0,4})((?: ' . self::small() . ')*)((?: ' . self::generation() . ')?)((?: ' . self::title() . '+)?) ?$/u', $n . ' ', $m)
			|| preg_match('/(?<!\p{L})(?:' . DocWords::of('forms') . ')(?!\p{L})/u', $n) || (!$known && self::noPerson($n))) {
			return $n;
		}
		return implode(' ', array_filter(array_map('trim', [$m[6], $m[2], $m[3], $m[4], $m[1], $m[5]]), fn ($x) => $x !== ''));
	}

	/** Rule 10: "Wohnungseigentümergemeinschaft Ahornstraße 18" is "WEG Ahornstraße 18", and rule 11. */
	private static function community(string $n): string {
		return self::isCommunity($n) ? preg_replace('/^(?=\p{L}*gemeinschaft)(?:' . DocWords::of('community') . '),? (?:der |des )?(?=\p{Lu})/u', 'WEG ', $n) ?? $n : self::couple($n);
	}

	/** A name as it is being typed: the long word for "WEG" counts from its first eight letters on. */
	public static function typed(string $q): string {
		$low = mb_strtolower($q, 'UTF-8');
		$long = mb_strlen($q, 'UTF-8') < 8 ? [] : array_filter(DocWords::words('community'), fn ($w) => str_ends_with((string)$w, 'gemeinschaft') && str_starts_with((string)$w, $low));
		return $long !== [] ? 'WEG' : (self::isCommunity($q) ? self::natural($q) : $q);
	}

	private const AND = '(?:und|and|u\.|&|\+)(?= \p{Lu})';   // "von und zu" joins no two


	/** Rule 11: one family name for both, no "Mrs" in between; anything else as it is. */
	private static function couple(string $n): string {
		$mr = '(?i:(?:' . DocWords::of('mr') . ')\.? )';
		if (!preg_match('/ ' . self::AND . ' /u', $n) || str_contains($n, ',') || !preg_match('/^' . $mr . '?(.+?) (' . self::AND . ') ' . $mr . '?(.+)$/u', $n, $m)
			|| preg_match('/^' . $mr . '$/u', $m[1] . ' ')) {
			return $n;
		}
		[, $a, $and, $b] = $m;
		$family = (string)preg_replace('/^.* /u', '', $b);
		if ($family === $b || self::person($b) === '') {
			return $n;
		}
		if (str_ends_with($a, ' ' . $family) && self::person($a) !== '') {
			$a = substr($a, 0, -strlen($family) - 1);
		}
		return self::person($a . ' ' . $family) !== '' ? $a . ' ' . $and . ' ' . $b : $n;
	}

	// ------------------------------------------------------------------ rule 7

	public static function isWild(string $n): bool {
		return str_contains($n, '*');
	}

	/** "Sample, Erika*" → "Sample, Erika" */
	public static function tame(string $n): string {
		return self::isWild($n) ? trim(preg_replace('/\s+/u', ' ', str_replace('*', ' ', $n)) ?? $n, ' ,') : $n;
	}

	/** Is this whole name meant by "Sample, Erika*"? */
	public static function fits(string $wild, string $name): bool {
		$re = self::wildRe($wild, true);
		foreach ($re === '' ? [] : self::forms($name) as $f) {
			if (preg_match($re, ' ' . self::plainWild($f, $wild) . ' ') === 1) {
				return true;
			}
		}
		return false;
	}

	/** Where it stands in this text (as Alike::norm() or Slots::bothWays() write it), or null. */
	public static function hits(string $wild, string $norm): ?int {
		$re = self::wildRe($wild, false);
		return $re !== '' && preg_match($re, ' ' . self::plainWild($norm, $wild) . ' ', $m, PREG_OFFSET_CAPTURE) === 1 ? $m[0][1] : null;
	}

	/** "Dr." stands in a name or is left out as it comes – unless it was entered. */
	private static function plainWild(string $norm, string $wild): string {
		return preg_match('/(?<!\p{L})dr(?!\p{L})/iu', $wild) ? $norm : (preg_replace('/(?<!\S)dr(?!\S) ?/u', '', $norm) ?? $norm);
	}

	private static function wildRe(string $wild, bool $whole): string {
		static $kept = [];
		if (isset($kept[$k = ($whole ? '1' : '0') . $wild])) {
			return $kept[$k];
		}
		$words = function (string $s): array {   // [word, with a star]; the star through norm() as letters no word ends with
			$n = trim(Alike::norm(str_replace('*', 'qxqxq', preg_replace('/\s+\*/u', '*', $s) ?? $s)));
			return array_map(fn ($w) => [str_replace('qxqxq', '', $w), str_contains($w, 'qxqxq')], $n === '' ? [] : explode(' ', $n));
		};
		$re = fn (array $l): string => implode(' ', array_map(fn ($w) => preg_quote($w[0], '/') . ($w[1] ? '[\p{L}\p{N}]*' : ''), $l));
		$starred = fn (array $l): bool => array_filter($l, fn ($w) => $w[1]) !== [];
		$all = $words($wild);
		[$family, $given] = substr_count($wild, ',') === 1 ? array_map($words, explode(',', $wild)) : (count($all) > 1 && $starred(array_slice($all, 0, -1)) ? [[end($all)], array_slice($all, 0, -1)] : [[], []]);
		if ($family !== [] && $given !== []) {
			$g = $re($given) . ($starred($given) ? '(?: \p{L}+){0,4}' : '');   // further given names, and "und Max", too (1.3.6.45, Jo: "Sample, Erika*" is to take "Sample, Erika und Max")
			$x = $re($family) . ' ' . $g . '|' . $g . ' ' . $re($family);
		} else {
			$x = $re($all) . ($whole && $starred($all) ? '(?: [\p{L}\p{N}]+)*' : '');
		}
		$kept = array_slice($kept, -500, null, true);
		return $kept[$k] = mb_strlen(str_replace(' ', '', implode('', array_column($all, 0))), 'UTF-8') < 3 ? '' : ($whole ? '/^ (?:' : '/ (?:') . $x . ($whole ? ') $/u' : ') /u');
	}

	/** Rule 1: "Dr. Max von Beispiel" → "Beispiel, Dr. Max von". Only a person: person(), or $known. */
	public static function listed(string $n, bool $known = false): string {
		if (self::isWild($n)) {
			return preg_match('/^([^,]*\*) ([^ ,*]+)$/u', trim($n), $m) ? $m[2] . ', ' . $m[1] : trim($n);   // "Erika* Sample"
		}
		$t = self::natural($n, $known);
		if ($known && preg_match('/(?<!\p{L})(?:' . DocWords::of('forms') . ')(?!\p{L})/u', $n)) {
			return $n;   // a company entered among the recipients
		}
		if (!$known && ($t = self::person($n)) === '') {
			return $n;
		}
		if (preg_match('/ ' . self::AND . ' /u', $t) && self::person($t) === '' && !str_contains($n, ',')) {
			return $n;   // two with a family name each: under none of them
		}
		if ($known && $t === trim($n) && str_contains($t, ',')) {
			return $t;
		}
		return preg_match('/^(' . self::title() . '*)(.+?)((?: ' . self::small() . ')*) (' . self::family() . ')((?: ' . self::generation() . ')?)$/u', $t, $m) ? $m[4] . ', ' . $m[1] . $m[2] . $m[3] . $m[5] : $t;
	}

	/** Was it written with the family name first, and turned round? */
	private static function turned(string $n): bool {
		return str_contains($n, ',') && !str_contains(self::natural($n), ',');
	}

	private static function noPerson(string $n): bool {
		return preg_match('/(?<!\p{L})(?:' . DocWords::of('noperson') . ')(?!\p{L})/iu', $n) === 1;
	}

	/**
	 * A double name torn apart, as scans and some letterheads write it: "Hans - Lerche", "Hans- Lerche" → "Hans-Lerche" (1.3.6.61). Only behind a given name, and not
	 * before a street or a number: "Erika Muster, Erika - Musterweg 1" is the sender's small line, where the dash parts the name from the address.
	 */
	public static function joined(string $s): string {
		return preg_replace_callback('/(?<![\p{L}\-])(\p{Lu}\p{L}+)(?: [-–\x{2011}] ?|[-–\x{2011}] )(\p{Lu}[\p{L}\-]+)(?!\p{L}|\.? ?\d)/u',
			fn ($m) => DocWords::has('given', mb_strtolower($m[1], 'UTF-8')) && !preg_match('/(?:' . DocWords::of('streets') . ')$/iu', $m[2]) ? $m[1] . '-' . $m[2] : $m[0], $s) ?? $s;
	}

	/** A name as compared: the natural order, small letters, a hyphen like a space ("N tv" also takes "n-tv", 1.3.5.3). */
	public static function same(string $s): string {
		if (str_contains($s, ',') || preg_match('/ ' . self::AND . ' |(?:' . DocWords::of('community') . ') /u', $s)) {
			$s = implode("\n", array_map(fn ($l) => self::isCommunity($l) ? preg_replace('/(?:straße|strasse|str\.)(?!\p{L})/iu', 'str', self::natural($l)) ?? $l : self::natural($l), explode("\n", $s)));
		}
		if (preg_match('/["“”„«»‹›\'’‘‚]/u', $s)) {   // quotes are no part of a name (Firms, rule 2); "L'Angolo" keeps its sign
			$s = preg_replace(['/["“”„«»‹›]|(?<!\p{L})[\'’‘‚]|[\'’‘‚](?!\p{L})/u', '/  +/'], ['', ' '], $s) ?? $s;
		}
		$s = strtr(mb_strtolower($s, 'UTF-8'), ['-' => ' ', "\u{2011}" => ' ']);
		if (preg_match('/(?<!\p{L})dr(?!\p{L})/u', $s)) {   // rule 9
			$s = preg_replace_callback('/(?<!\p{L})dr\.?(?: ?(?:' . DocWords::normed('faculty') . ')\.?(?= ))* +(\p{L}+)(?= )/u', fn ($m) => DocWords::has('given', $m[1]) ? $m[1] : $m[0], $s) ?? $s;
		}
		return preg_replace('/ (?:' . self::joins() . ') (?=\S)/u', ' ', $s) ?? $s;   // "Sample & Sons", "Sample and Sons" (Firms, rule 3)
	}

	private static function joins(): string {
		static $re = [];
		return $re[DocWords::mark()] ??= implode('|', array_map(fn ($w) => preg_quote($w, '/'), DocWords::words('joins'))) ?: '(?!)';
	}

	/**
	 * What all spellings of ONE sender have in common (rule 9; Firms::key()): "Praxis Dr. med. Meise" and "Dr. Meise", "Dr. Erika Sample" and "Erika Sample", a company
	 * however its signs and capitals are. Whoever asks whether two senders are the same asks this; for a name IN a line said() and same().
	 */
	public static function one(string $n): string {
		static $kept = [];
		$mark = DocWords::mark();
		if (count($kept[$mark] ?? []) > 20000) {
			$kept = [];
		}
		return $kept[$mark][$n] ??= Slots::isDoctor($n) || self::person($n) !== '' ? '+' . self::untitled(Slots::core(self::natural($n))) : Firms::key(Firms::hasForm($n) ? (Firms::name($n) ?: $n) : $n);
	}

	/** The sender lines of an entry, to look for a name in (same()), and rule 5. */
	public static function said(string ...$lines): string {
		$out = [];
		foreach ($lines as $l) {
			$out[] = self::same($l);
			if (self::turned($l)) {   // rule 5
				$out[] = strtr(self::same(str_replace(',', ' ', $l)), ['  ' => ' ']);
			}
		}
		return implode("\n", $out);
	}

	/** The person's whole name when this is surely one, else '' – for a mail's sender: a company is cut to two words, a person is not. */
	public static function person(string $n): string {
		$u = self::natural($n);
		if (self::turned($n)) {
			return $u;
		}
		if (preg_match('/^(.+?) ' . self::AND . ' (.+ (\S+))$/u', $u, $c)) {   // rule 11
			return self::person($c[1] . ' ' . $c[3]) !== '' && self::person($c[2]) !== '' ? $u : '';
		}
		if (!preg_match('/^(' . self::title() . '*)(' . self::WORD . ')((?: (?!(?:' . self::capital() . '|' . self::small() . ') )(?:' . self::WORD . '|\p{Lu}\.)){0,2}) ' . self::part() . self::family() . '(?: ' . self::generation() . ')?$/u', $u, $m) || self::noPerson($u)) {
			return '';
		}
		foreach (array_merge([$m[2]], array_filter(explode(' ', trim($m[3])))) as $w) {
			if (!preg_match('/^\p{Lu}\.$/u', $w) && !DocWords::has('given', mb_strtolower(explode('-', $w)[0], 'UTF-8'))) {
				return '';   // every word before the last has to be a given name: "Thomas Cook Reisen" is none
			}
		}
		return $u;
	}

	/** The ways a person's name may stand on a paper, as Slots::core() writes them, the usual one first. @return list<string> */
	public static function forms(string $w): array {
		static $kept = [];   // asked for every document, of far fewer names
		$mark = DocWords::mark();
		if (!isset($kept[$mark][$w])) {
			$kept = [$mark => count($kept[$mark] ?? []) < 20000 ? $kept[$mark] ?? [] : []];
			$kept[$mark][$w] = self::formsOf($w);
		}
		return $kept[$mark][$w];
	}

	private static function formsOf(string $w): array {
		$out = [$first = Slots::core($n = self::natural($w, true)), Slots::core($w), Slots::core($n, true)];   // the last one as it was kept until 1.3.6.65
		$t = explode(' ', $first);
		if (count($t) > 1) {
			$last = array_pop($t);
			$out[] = $last . ' ' . implode(' ', $t);
		}
		return array_values(array_unique($out));
	}

	/** Rule 9: a name as forms() writes it, without its title: "dr erika sample" → "erika sample", "dr sample" stays. */
	public static function untitled(string $form): string {
		return preg_match('/^(?:(?:dr|mag) )+((\p{L}+) \p{L}.*)$/u', $form, $m) && DocWords::has('given', $m[2]) ? $m[1] : $form;
	}

	/** What of a name counts when its title (rule 9) or a company's legal form (Firms, rule 1) is left aside. @param list<string> $forms as forms() @return list<string> */
	public static function loose(array $forms): array {
		static $kept = [];
		$out = [];
		$mark = DocWords::mark();
		foreach ($forms as $f) {
			if (!isset($kept[$mark][$f])) {
				$kept = [$mark => count($kept[$mark] ?? []) < 20000 ? $kept[$mark] ?? [] : []];
				$kept[$mark][$f] = [self::untitled($f), Firms::key($f)];
			}
			array_push($out, ...$kept[$mark][$f]);
		}
		return array_values(array_filter(array_unique($out), fn ($x) => $x !== ''));
	}

	/** Two names by their forms(): 2 the same, 1 but for what loose() leaves aside, 0 others. @param list<string> $a @param list<string> $b */
	public static function alike(array $a, array $b): int {
		return array_intersect($a, $b) !== [] ? 2 : (array_intersect(self::loose($a), self::loose($b)) !== [] ? 1 : 0);
	}

	/** A town with its postcode or state, and nothing else: "12345 Sample Town", "Sample Town, NV 12345", "Sample Town, NV". */
	public static function isTown(string $s): bool {
		$s = trim($s);
		return preg_match(self::TOWN, $s) === 1
			|| preg_match('/^\p{Lu}[\p{L} .\'\-]+(?:, (?:' . DocWords::of('states') . ')(?: [A-Z\d][A-Z\d \-]*)?|,? (?:' . DocWords::of('states') . ') (?:\d{5}.*|[A-Z]\d[A-Z] ?\d[A-Z]\d))(?:,? (?:USA|Canada))?$/u', $s) === 1;   // "Sample Town, NV" is no "Sample Town N.V."
	}

	/** A street with its number or a postcode with its town: never anybody's name. */
	public static function isPlace(string $s): bool {
		if (self::isCommunity($s)) {
			return false;
		}
		$s = trim($s);
		$street = '(?i:' . DocWords::of('streets') . ')';
		return self::isTown($s)
			|| preg_match('/^\d{1,5} [\p{Lu}\d][^@:]*' . $street . '\.?(?:,.*)?$/u', $s) === 1   // "1200 Sample Boulevard, Ste 17"
			|| preg_match('/^(?:D-? ?)?\d{4,5} \p{Lu}|' . $street . '\.? \d/u', $s) === 1;
	}

	/** Rule 10: an owners' community with its street, "WEG Sample Street 18", or "Sample Street Homeowners Association". */
	public static function isCommunity(string $s): bool {
		$w = '(?:' . DocWords::of('community') . ')';
		return preg_match('/^\s*' . $w . '(?:,? (?:der |des )?\p{Lu}|\s*$)|^\s*[\p{Lu}\d][^@:]* (?!WEG)' . $w . '\s*$/u', $s) === 1;
	}

	// ------------------------------------------------------------------ on a paper

	/** Who wrote it, when a person did: the address on top, whose name also stands below the closing words – or, on a paper without a company, above
	 *  the address of somebody addressed with "Mr"/"Mrs". '' else: an address on top alone may as well be the recipient's. */
	public static function sender(string $text, bool $company): string {
		$l = self::filled(preg_split('/\R/u', mb_substr($text, 0, 2500, 'UTF-8')) ?: []);
		$all = self::inAddress($l);
		$one = $all[0] ?? null;
		if ($one === null || !$one['town'] || $one['said'] || $one['at'] > 2 || Slots::isDoctor($one['n'])) {
			return '';
		}
		$key = self::forms($one['n'])[0];
		if (preg_match_all('/^[ \t]*(?:' . DocWords::of('closing') . ')[^\n]{0,30}\R/imu', $text, $m, PREG_OFFSET_CAPTURE)) {
			[$w, $p] = end($m[0]);
			$below = implode(' ', array_slice(self::filled(preg_split('/\R/u', mb_strcut($text, $p + strlen($w), 400, 'UTF-8')) ?: []), 0, 5));
			if (str_contains(' ' . Slots::core($below) . ' ', ' ' . $key . ' ')) {
				return $one['n'];
			}
		}
		foreach ($company ? [] : array_slice($all, 1) as $x) {
			if ($x['said'] && $x['town'] && self::forms($x['n'])[0] !== $key) {
				return $one['n'];
			}
		}
		return '';
	}

	/** All names standing in an address (addressed()). @return list<string> */
	private static function addressees(string $raw): array {
		return array_values(array_unique(array_merge(...array_map(fn ($l) => array_column(self::inAddress($l), 'n'), self::columns($raw)))));
	}

	/** Does this name, just tapped, stand like a recipient: in an address, or alone behind a form of address? */
	public static function addressed(string $raw, string $v): bool {
		if (Slots::isDoctor($v)) {
			return false;
		}
		return array_intersect(array_merge([], ...array_map(fn ($n) => self::forms($n), self::addressees($raw))), self::forms($v)) !== []
			|| preg_match('/^[ \t]*(?:an[ \t]+)?(?:(?:' . self::form() . ')\.?|an)[:.]?\s+' . preg_quote($v, '/') . '[ \t]*$/imu', $raw) === 1;
	}

	private static function form(): string {
		return DocWords::of('mr');
	}

	/** @return list<string> */
	private static function filled(array $lines): array {
		return array_values(array_filter(array_map('trim', $lines), fn ($x) => $x !== ''));
	}

	/** Beside the address often stands the sender's block: once the left column alone, once each piece as a line of its own. @return array{0:list<string>,1:list<string>} */
	private static function columns(string $raw): array {
		return [array_map(fn ($x) => (preg_split('/\t| {3,}/u', trim($x)) ?: [''])[0], preg_split('/\R/u', $raw) ?: []), preg_split('/\R|\t| {3,}/u', $raw) ?: []];
	}

	/** @param array<string> $lines @return list<array{n:string,said:bool,town:bool,block:string,at:int}> name, a form of address with it, street and town below it, these lines, where */
	private static function inAddress(array $lines): array {
		$l = self::filled($lines);
		$one = '\p{Lu}[\p{L}\'’\-]+';
		$name = '/^' . self::title() . "*$one(?: (?:\p{Lu}\.|" . self::small() . "|und|u\.|&|$one)){0,4} $one(?: " . self::generation() . ')?$/u';
		$out = [];
		foreach ($l as $i => $x) {
			$said = preg_match('/^(?:an )?(?:' . self::form() . '|an|to)\.?(?: und (?:' . self::form() . '))?[:.]?$/iu', $l[$i - 1] ?? '') === 1;
			$x = self::natural(preg_replace('/^(?:an )?(?:' . self::form() . ')\.?(?: und (?:' . self::form() . '))? /iu', '', $x, 1, $with) ?? $x);
			if (mb_strlen($x, 'UTF-8') > 60 || preg_match($name, $x) !== 1 || self::noPerson($x)) {
				continue;
			}
			// the street in the next line, or after one more (a second name, "c/o"), and the town below it
			$town = false;
			foreach ([1, 2] as $k) {
				$town = $town || preg_match('/^\p{L}.*\d.* (?:D-? ?)?\d{4,5} \p{Lu}/u', $l[$i + $k] ?? '') === 1   // street and town in one line
					|| (preg_match('/^\p{L}.*\d/u', $l[$i + $k] ?? '') === 1 && preg_match('/^(?:D-? ?)?\d{4,5} \p{Lu}/u', $l[$i + $k + 1] ?? '') === 1);
			}
			// ("Mr Example, phone 030 …" is who works on it)
			if ($town || (($said || $with > 0) && preg_match('/^(?!.*(?:tel|fon|phone|fax|durchwahl|mobil|raum|zimmer|@)).*\d/iu', $l[$i + 1] ?? '') === 1)) {
				$out[] = ['n' => mb_strtoupper($x, 'UTF-8') === $x ? mb_convert_case($x, MB_CASE_TITLE, 'UTF-8') : $x, 'said' => $said || $with > 0, 'town' => $town,
					'block' => implode("\n", array_slice($l, $i, 3)), 'at' => $i];
			}
		}
		return $out;
	}
}
