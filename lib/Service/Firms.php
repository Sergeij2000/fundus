<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * NAMES OF COMPANIES – THE ONE DOOR (1.3.6.69, Jo: "company names, too, may be built in complex ways and should be recognised rightly"). Until then a name was
 * cut to two words: "Sample & Sons Ltd" was "Sample", "Verein der Freunde des Museums e.V." was "Verein". Persons: Names.
 *
 * RULES
 *  1. The whole name counts, without its legal form and what follows that ("Sample Ltd, London branch"). Who owns it, a branch, a slogan behind a dash end it, too.
 *  2. Signs do not count: quotes of any kind, brackets with what is in them, blanks around a hyphen.
 *  3. "&", "und" join two names and stay – unless only a filler follows ("Sample & Co."). Small words inside stay: "Hotel am See", "Gesellschaft für Technik".
 *  4. Fillers ("Distribution", "International", "Deutschland") end the name: "Sample Distribution International" is "Sample". So do words that only say what kind of
 *     company it is – at the end of it: "Kommunale Wohnungsbaugesellschaft Musterstadt" stays whole.
 *  5. Before the name a document's word ("Invoice"), a number ("24 Firma 1") and "Firma" are left out; "1&1" is a name.
 *  6. The words all stand in DocWords and can be changed: legal forms, joining words, small words, fillers, what ends a name.
 *  7. WHAT WAS CUT BEFORE. Rules look for their words in the sender and go on. Entries, aliases, tabs renamed, made firm or filled by hand know the short name: once() says
 *     which one a name had. Asked for only when nothing knows the whole name – two companies alike in their first words are two as soon as the reader says so.
 *  9. WHAT IS NO PART OF IT (1.3.6.80, Jo: mails from "Accounting - Sample Online Ltd" lay in a tab "Accounting"): a name in parts – parted by a dash, a stroke, a colon, or
 *     with one in brackets – is not simply its first part. A department (DocWords, 'department') is passed over wherever it stands; nothing but one is no name. ofMail(): the web
 *     address says which part is the company, and that "Sample Accounting" from sample.com is "Sample".
 *  8. RECIPIENTS go by the same rules (1.3.6.70, Jo): one tab for all spellings, without the legal form. What PaperRoles reads and the properties show is the name
 *     as it is printed. recipient() says whether one is a company for sure; persons and practices are not touched.
 * Test: tests/server/firms.php
 */
final class Firms {
	private const WORDS = 14;   // a line longer than that is a sentence

	/** Rule 2. */
	public static function tidy(string $n): string {
		$n = preg_replace('/<[^<>]*@[^<>]*>|["“”„‟«»‹›<>]|(?<!\p{L})[\'’‘‚`´]|[\'’‘‚`´](?!\p{L})|\(.*?\)/u', ' ', $n) ?? $n;
		return Names::joined(trim(preg_replace('/\s+([,.;])|\s+/u', ' $1', $n) ?? $n));
	}

	/** @param string $in where it is looked for: in a line all in capitals it is written so, too, "SAMPLE GMBH" – but "EG" is the ground floor then */
	private static function form(string $in): string {
		return (mb_strtoupper($in, 'UTF-8') === $in ? '(?i:(?!EG|EK)' : '(?:') . '(?!(?:' . DocWords::of('states') . ') ?\d{5}(?!\d)|AG-\p{L})(?:' . DocWords::of('forms') . '))(?![\p{L}\d])';
	}

	/** Does a legal form stand behind a name here? */
	public static function hasForm(string $n): bool {
		$n = self::tidy($n);
		return preg_match('/\S[ ,\-]+' . self::form($n) . '/u', $n) === 1;
	}

	/** The name a company is filed by; '' when there is none in it. */
	public static function name(string $n): string {
		return self::kept('name', $n, fn () => self::read(self::part($n)));
	}

	/** Worked out once per name: asked for every document, of far fewer names. */
	private static function kept(string $what, string $n, callable $do): string {
		static $kept = [];
		$at = $what . DocWords::mark();
		if (count($kept[$at] ?? []) > 20000) {
			$kept[$at] = [];
		}
		return $kept[$at][$n] ??= $do();
	}

	/** The parts of a name, those in brackets last (rule 9). @return list<string> */
	private static function parts(string $n): array {
		preg_match_all('/\(([^()]{2,60})\)/u', $n, $in);
		$out = preg_split('/\s+[-–—|·•\/]+\s+|\s*[|·•]\s*|:\s+/u', trim((string)preg_replace('/\([^()]*\)/u', ' ', $n))) ?: [];
		return array_values(array_filter(array_map('trim', array_merge($out, $in[1])), fn ($p) => preg_match('/\p{L}{2}/u', $p) === 1));
	}

	/** Is this only what somebody does in a company: "Accounting", "Customer Service", "Your billing team"? */
	public static function isDepartment(string $p): bool {
		$words = preg_split('/[\s,.;&+\/]+/u', mb_strtolower($p, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$is = array_filter($words, fn ($w) => DocWords::has('department', $w));
		return $is !== [] && array_filter($words, fn ($w) => !DocWords::has('department', $w) && !DocWords::has('firmsmall', $w) && !DocWords::has('joins', $w) && !DocWords::has('nofirm', $w) && !DocWords::has('before', $w) && !DocWords::has('short', $w)) === [];
	}

	/** Rule 9: the part that is the company. Without a department in front all stays as it is, a slogan behind a dash is cut by read(). */
	private static function part(string $n): string {
		$all = self::parts($n);
		if ($all === [] && !self::isDepartment($n)) {
			return $n;
		}
		if (count($all) < 2) {
			$comma = explode(',', $n, 2);   // "Accounting, Sample Ltd"
			return self::isDepartment($n) ? '' : (isset($comma[1]) && self::isDepartment($comma[0]) ? trim($comma[1]) : $n);
		}
		if (!self::isDepartment($all[0]) && self::read($all[0]) !== '') {   // "Invoice | Sample Ltd"
			return $n;
		}
		$left = array_values(array_filter($all, fn ($p) => !self::isDepartment($p)));
		foreach ($left as $p) {
			if (self::hasForm($p)) {
				return $p;
			}
		}
		return $left[0] ?? '';
	}

	/** The company a mail is from, by the name it gives and its address's domain, without the ending; '' none. */
	public static function ofMail(string $n, string $domain): string {
		$bare = fn (string $s): string => str_replace(['-', '&', '.', 'ä', 'ö', 'ü', 'ß'], ['', '', '', 'ae', 'oe', 'ue', 'ss'], mb_strtolower($s, 'UTF-8'));
		$d = $bare($domain);
		$parts = strlen($d) < 3 ? [] : self::parts($n);
		foreach ($parts as $p) {
			$w = explode(' ', $p);
			$from = null;
			foreach ($w as $i => $x) {
				if (str_starts_with($bare(implode('', array_slice($w, $i))), $d) || (strlen($bare($x)) > 3 && str_starts_with($d, $bare($x)))) {
					$from = $i;
					break;
				}
			}
			if ($from === null) {
				continue;
			}
			if ($from > 0 && self::isDepartment(implode(' ', array_slice($w, 0, $from)))) {
				$w = array_slice($w, $from);
			}
			while (count($w) > 1 && self::isDepartment((string)end($w)) && !(str_starts_with($bare(implode('', $w)), $d) && strlen($bare(implode('', array_slice($w, 0, -1)))) < strlen($d))) {   // "Sample Accounting" from sample-accounting.com is called so
				array_pop($w);
			}
			if (($s = self::name(implode(' ', $w))) !== '' && (count($parts) > 1 || count($w) < count(explode(' ', $p)))) {
				return $s;
			}
		}
		return Names::person($n) !== '' ? Names::listed($n) : self::name($n);   // "Muster, Max" and "Max Muster" are one sender (1.3.6.32, Jo)
	}

	private static function read(string $n): string {
		$n = self::tidy($n);
		$n = preg_replace('/^(.*?\p{L}.*?)(?:[ ,]+|(?<=\p{L}{3})-)' . self::form($n) . '.*$/u', '$1', $n) ?? $n;
		$n = preg_replace('/^(.*?\p{L}{2}.*?)(?:[ ,;]+(?:' . DocWords::of('firmend') . ')(?!\p{L})| *[|·•]| [-–—] ).*$/iu', '$1', $n) ?? $n;
		$all = explode(' ', self::listed($n));
		$is = fn (string $list, string $w): bool => DocWords::has($list, mb_strtolower(rtrim($w, ',.'), 'UTF-8')) || DocWords::has($list, mb_strtolower(rtrim($w, ','), 'UTF-8'));
		$keep = [];
		$open = false;   // behind a title: the name is still to come (Names, rule 8)
		for ($i = 0; $i < count($all) && count($keep) < self::WORDS; $i++) {
			$w = $all[$i];
			$next = $all[$i + 1] ?? '';
			if (($t = Names::titles($all, $i)) > 0) {
				array_push($keep, ...array_slice($all, $i, $t));
				$i += $t - 1;
				$open = true;
				continue;
			}
			if ($keep === [] && ((!preg_match('/\p{L}/u', $w) && !preg_match('/^\d+[&+]\d+$/', $w)) || $is('before', $w))) {   // rule 5
				continue;
			}
			if ($is('joins', $w)) {
				if ($keep === [] || $next === '' || $is('short', $next) || $is('joins', $next)) {
					if ($keep === []) {
						continue;
					}
					break;
				}
				$keep[] = $w;
				continue;
			}
			if ($keep !== [] && $is('firmsmall', $w) && $next !== '') {
				$keep[] = $w;
				continue;
			}
			$goes = $next !== '' && $is('firmsmall', $next) && isset($all[$i + 2]);   // "Gesellschaft für …", "Stiftung Deutschland im …"
			if (!$goes && preg_match('/(?<!\p{L})(?:' . DocWords::of('firmkind') . ')(?!\p{L})/u', mb_strtolower(rtrim($w, ',.'), 'UTF-8'))) {
				// "Immobilienverwaltungsgesellschaft": the trade before it is part of the name (1.2.6.45)
				$trade = preg_match('/^(\p{L}{6,}?)s?-?gesellschaft/iu', rtrim($w, ',.'), $m) && !preg_match('/handels|vertriebs|holding|beteiligungs|^verwaltungs$/u', mb_strtolower($m[1], 'UTF-8') . 's');
				if ($trade && $next !== '' && !$is('short', $next)) {
					$keep[] = $w;   // "Kommunale Wohnungsbaugesellschaft Musterstadt"
					$open = false;
					continue;
				}
				if ($trade) {
					$keep[] = $keep === [] ? $w : $m[1];
				}
				if ($keep !== []) {
					$open = false;
					break;
				}
				continue;
			}
			if (!$goes && $is('short', $w)) {
				if ($keep === [] || self::isOpen($keep)) {
					if ($keep !== []) {
						$keep[] = $w;   // "Hotel International" is cut, "St. International" not
					}
					continue;
				}
				break;
			}
			$keep[] = $w;
			$open = false;
		}
		while ($keep !== [] && ($is('joins', end($keep)) || (count($keep) > 1 && $is('firmsmall', end($keep))))) {
			array_pop($keep);
		}
		if ($keep === [] || $open) {
			return '';   // "Praxis Dr. med.": whose? Half a name would put all doctors into one tab
		}
		// "Immobilienverwaltungs GmbH": no joining s left over (1.2.6.45, Jo)
		$i = count($keep) - 1;
		$keep[$i] = (string)preg_replace('/(\p{L}{3}(ung|heit|keit|schaft|ion|ität))s-?$/u', '$1', rtrim($keep[$i], ',.'));
		$s = trim(implode(' ', $keep), ' ,.-');
		// a name needs letters, no sentence start ("Sehr", "Ihre"); "MO DI MI DO FR" are days
		return !preg_match('/\p{L}{2}/u', $s) || preg_match('/^(' . DocWords::of('nofirm') . ')\b/iu', $s) || (count($keep) > 2 && !preg_match('/\p{L}{3}/u', $s)) ? '' : $s;
	}

	/** "Sample, Example & Partner" is one name; any other comma ends it. */
	private static function listed(string $n): string {
		if (!str_contains($n, ',') || preg_match('/^(?:\p{Lu}[\p{L}\-.]*(?: \p{Lu}[\p{L}\-.]*)?, ?)+\p{Lu}[\p{L}\-.]*(?: \p{Lu}[\p{L}\-.]*)? (?:' . DocWords::of('joins') . ') /u', $n)) {
			return $n;
		}
		$p = explode(',', $n, 2);
		return preg_match('/\p{L}{2}/u', $p[0]) ? $p[0] : $n;
	}

	/** Is a name unfinished behind these words: "St.", "H.", a given name? @param list<string> $keep */
	private static function isOpen(array $keep): bool {
		$w = (string)end($keep);
		return preg_match('/^(?:\p{L}|St)\.$/u', $w) === 1 || Names::isSmall($w) || DocWords::has('given', mb_strtolower($w, 'UTF-8'));
	}

	/** What two spellings of a company have in common: small letters, no signs, no legal form, no "&" or "und". */
	public static function key(string $n): string {
		return self::kept('key', $n, fn () => self::plain(' ' . (preg_replace('/(?<=\p{L}) (?:' . DocWords::normed('forms') . ')$/u', '', Slots::nameKey($n)) ?? '') . ' '));
	}

	/** A name as Alike::norm() writes it, without joining words: "sample und sons" → "sample sons". */
	public static function plain(string $norm): string {
		return trim(preg_replace('/ (?:' . DocWords::normed('joins') . ')(?= )/u', '', $norm) ?? $norm);
	}

	/** Rule 8: the name a company among the recipients is filed by; '' when it is none for sure. */
	public static function recipient(string $n): string {
		return self::kept('recipient', $n, fn () => self::hasForm($n) && !Slots::isDoctor($n) && Names::person($n) === '' ? self::name($n) : '');
	}

	/** What all spellings of a recipient's company have in common, also of one without its legal form; '' a person, a practice. */
	public static function recipientKey(string $n): string {
		$r = self::recipient($n);
		return $r !== '' ? self::key($r) : (str_contains($n, ',') || Slots::isDoctor($n) || Names::person($n) !== '' ? '' : self::key(self::tidy($n)));
	}

	/** Of several spellings the one to be shown: with small letters, hyphens and capitals. */
	public static function rank(string $n): array {
		return [preg_match('/\p{Ll}/u', $n), substr_count($n, '-'), preg_match_all('/(?<!\p{L})\p{Lu}/u', $n)];
	}

	/** Does a company's name in an address go on in the next line? "Sample Estates" / "GmbH & Co. KG", "Hotel „Golden" / "Lion“ GmbH", "Sample &" / "Sons Ltd";
	 *  a single word above a line with the legal form: "Sailingschool" / "Golden Lion Ltd" */
	public static function goesOn(string $line, string $next): bool {
		$last = mb_strtolower((string)preg_replace('/^.* /u', '', $line), 'UTF-8');
		return preg_match('/^' . self::form($next) . '/u', $next) === 1 || DocWords::has('joins', $last) || DocWords::has('firmsmall', $last)
			|| (preg_match('/^["“„«»\'‚]?\p{Lu}[\p{L}\-]{3,}$/u', $line) === 1 && !DocWords::has('short', $last) && self::hasForm($next))
			|| (preg_match_all('/["“”„«»]/u', $line) === 1 && preg_match_all('/["“”„«»]/u', $next) === 1);
	}

	/** Does this line begin in the middle of a name, "and Water Ltd"? */
	public static function begunBefore(string $line): bool {
		$w = mb_strtolower((string)strtok(trim($line), ' '), 'UTF-8');
		return DocWords::has('joins', $w) || DocWords::has('firmsmall', $w);
	}

	/**
	 * Rule 7: the names this one was cut to until 1.3.6.68 – two words, and as many more as it needed to be one; "Musikschule Hans" for a double name until 1.3.6.60.
	 * @return list<string> without the name itself
	 */
	public static function once(string $n): array {
		if (!str_contains($n, ' ') || str_contains($n, ',') || Slots::isDoctor($n)) {
			return [];   // never cut: one word, a person, a practice
		}
		$all = explode(' ', $n);
		$keep = [];
		foreach ($all as $i => $w) {
			$lw = mb_strtolower($w, 'UTF-8');
			if ($keep !== [] && !self::isOpen($keep) && (DocWords::has('joins', $lw) || in_array($lw, ['der', 'die', 'the'], true))) {
				break;
			}
			$keep[] = $w;
			if (count($keep) >= 2 && !self::isOpen($keep) && !preg_match('/^(?:\p{Ll}{2,4}|[&+])$/u', $w) && !Names::isSmall($all[$i + 1] ?? '')) {
				break;
			}
		}
		$out = [implode(' ', $keep)];
		if (preg_match('/^(\S+ (\p{L}+))[ \-]\p{L}/u', $n, $m) && self::isOpen([$m[2]])) {
			$out[] = $m[1];
		}
		return array_values(array_diff(array_unique($out), [$n]));
	}

	// ------------------------------------------------------------------ in a text

	/** The company in this line, with its legal form: from the form backwards, as far as it can be a name. '' none. */
	public static function inLine(string $line): string {
		$line = preg_replace('/^.*(?:' . DocWords::of('closing') . ')/iu', '', $line) ?? $line;   // "Kind regards Sample Ltd"
		if (!preg_match('/^(.*?\p{L}.*?)([ ,]+|(?<=\p{L}{3})-)(' . self::form($line) . ')/u', $line, $m)) {
			return '';
		}
		$words = preg_split('/\s+/u', trim($m[1]), -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$out = [];
		$joined = $quoted = false;   // within quotes, small letters are part of the name: "Zum goldenen Löwen"
		foreach (array_reverse($words) as $i => $raw) {
			$w = self::tidy($raw);
			$quoted = $quoted || preg_match('/["“”«»\'’‘]$/u', $raw) === 1;
			if ($w === '' || $quoted) {   // a bracket: "Sample Logistics (UK) Ltd"
				array_unshift($out, $raw);
				$quoted = $quoted && !preg_match('/^["„“”«»\'‘‚]/u', $raw);
				if (count($out) >= self::WORDS) {
					break;
				}
				continue;
			}
			$lw = mb_strtolower(rtrim($w, ',.'), 'UTF-8');
			$join = DocWords::has('joins', $lw) || DocWords::has('joins', mb_strtolower($w, 'UTF-8'));
			if (preg_match('/[:;@\/|·•]/u', $raw) || ($i > 0 && str_ends_with($raw, ',') && !$joined) || preg_match('/^[-–—]$/u', $raw) || count($out) >= self::WORDS
				|| (preg_match('/^\d+$/', $w) && $i > 0) || (preg_match('/\p{L}{6,}\.$/u', $raw) && $i > 0)
				|| (!$join && !preg_match('/^(?:\p{Ll}{0,5}\p{Lu}|\d)/u', $w) && !DocWords::has('firmsmall', $lw))
				|| (preg_match('/^\p{Lu}/u', $w) && preg_match('/^(?:' . DocWords::of('nofirm') . ')$/iu', $w) && !DocWords::has('firmsmall', $w))) {
				break;
			}
			$joined = $joined || $join;
			array_unshift($out, $raw);
		}
		while ($out !== [] && (DocWords::has('joins', mb_strtolower($out[0], 'UTF-8')) || DocWords::has('firmsmall', $out[0]))) {
			array_shift($out);
		}
		if ($out !== [] && preg_match('/^(?:' . DocWords::of('firmend') . ')(?!\p{L})/iu', implode(' ', $out))) {   // "Sample Cars, Owner Max Sample e.K."
			return preg_match('/^\p{Lu}[^:@,;]{1,60}(?=[,;] *(?:' . DocWords::of('firmend') . ')(?!\p{L}))/iu', $line, $x) ? $x[0] : '';
		}
		return $out === [] ? '' : implode(' ', $out) . $m[2] . $m[3];
	}

	/** The line of a letterhead that begins with a company, up to its legal form; '' none. */
	public static function atStart(string $line): string {
		if (Names::isTown($line) || !preg_match('/^["“”„«»‹›\'’‘‚]?((?:\p{Lu}|\p{Ll}{1,5}\p{Lu}|\d+[&+]\d|(?!(?:' . DocWords::of('joins') . '|' . DocWords::of('firmsmall') . ')(?!\p{L}))\p{Ll}{3,} (?=(?:\p{Lu}\p{L}+ )?' . self::form($line) . '$))[^:@]{0,80}?(?:[ ,\-"“”„«»‹›\'’‘‚]+|(?<!\p{L}))' . self::form($line) . ')/u', $line, $m)) {
			return '';
		}
		$n = trim($m[1]);
		if (self::name($n) === '' || (str_contains($n, ',') && self::listed($n) !== $n)) {   // "Your Sample Ltd"; "Registered at Sampletown, Sample Ltd"
			$n = self::inLine($line);
		}
		return self::name($n) === '' ? '' : $n;
	}

	/** All companies with a legal form in a text, as they are filed => how often. @return array<string,int> */
	public static function inText(string $text): array {
		$out = [];
		$before = '';
		foreach (preg_split('/\R/u', $text) ?: [] as $l) {
			$l = trim($l);
			if (preg_match('/^' . self::form($l) . '/u', $l) && preg_match('/\p{L}{2}/u', $before)) {   // the form alone in the next line
				$l = $before . ' ' . $l;
			}
			$before = $l;
			$s = Names::isTown($l) ? '' : self::name(self::inLine(SenderName::lead($l)));
			if ($s !== '' && !Names::isPlace($s)) {
				$out[$s] = ($out[$s] ?? 0) + 1;
			}
		}
		return $out;
	}
}
