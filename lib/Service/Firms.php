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
 *     with one in brackets – is not simply its first part. A department (DocWords, 'department') is passed over wherever it stands; nothing but one is no name.
 * 10. A MAIL's own web address says which company it is, the name how that is written (1.3.6.81): "Sample Booking", "Sample Travel ID" and "Anna from Sample" from sample.com are
 *     all "Sample". Checked against some nine hundred senders. ofMail()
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

	/** A company without its legal form, all else as it is written – THE ONE DOOR (1.3.6.82; written out at six places before): "Sample Ltd" is "Sample", "Town Hall" stays. */
	public static function bare(string $n): string {
		return self::hasForm($n) ? (self::name($n) ?: $n) : $n;
	}

	/**
	 * THE COMPANIES WEB AND MAIL ADDRESSES IN A TEXT STAND FOR – THE ONE DOOR (1.3.6.82). Five places read them by five patterns, and only one knew that
	 * "sample.co.uk" is "sample". Mail providers are left out ('nomail'). @param bool $mail only behind an @ @param bool $known only with an ending of the list
	 * ('domains'), for texts read from a scan @return list<array{0:string,1:string}> name ("sample") and address ("sample.co.uk"), small, in the order of the text
	 */
	public static function webs(string $text, bool $mail = false, bool $known = false): array {
		preg_match_all('/(?:' . ($mail ? '@' : 'www\.|@|https?:\/\/') . ')(?:[a-z0-9-]+\.)*?(([a-z0-9-]{2,})\.(?:(?:co|com|go|gov|ac|or|org|net|edu)\.(?=[a-z]{2}(?![a-z0-9-])))?(?:'
			. ($known ? DocWords::of('domains') : '[a-z]{2,20}') . '))(?![a-z0-9-]|\.[a-z0-9])/i', $text, $m, PREG_SET_ORDER);
		$out = array_map(fn ($x) => [strtolower($x[2]), strtolower($x[1])], $m);
		return array_values(array_filter($out, fn ($x) => !DocWords::has('nomail', $x[0])));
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

	/**
	 * Rule 11: a mail's own name as the filing may look into it beside the recognised sender: without departments. "Accounting - Sample Ltd" was recognised as
	 * "Sample", and lay under "Accounting" all the same as soon as that name had been entered once: the first word of the raw line won (1.3.6.82, Jo).
	 */
	public static function ofLine(string $line): string {
		return self::kept('line', $line, function () use ($line): string {
			$all = self::parts($line);
			$out = [];
			foreach ($all ?: [trim($line)] as $p) {
				$w = preg_split('/\s+/u', $p, -1, PREG_SPLIT_NO_EMPTY) ?: [];
				while ($w !== [] && self::isDepartment($w[0])) {
					array_shift($w);
				}
				while ($w !== [] && self::isDepartment((string)end($w))) {
					array_pop($w);
				}
				$out[] = trim(implode(' ', $w), ' ,');
			}
			$out = array_filter($out, fn ($x) => $x !== '');
			return implode(' ', $out) === implode(' ', $all ?: [trim($line)]) ? $line : implode(' - ', $out);
		});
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

	/**
	 * Rule 10: the company a mail is from. Its own web address says which one it is, the name how that is written; what stands behind belongs to one of its services.
	 * Without the address in the name the name counts as it is – many send through somebody else. @param string $domain without its ending, '' unknown or a mail provider's
	 */
	public static function ofMail(string $n, string $domain): string {
		if (Names::person($n) !== '') {
			return Names::listed($n);   // "Muster, Max" and "Max Muster" are one sender (1.3.6.32, Jo)
		}
		$n = trim((string)preg_replace('/\[[^\]]*\]/u', ' ', $n));
		$parts = self::parts($n);
		if (count($parts) > 1 && preg_match('/^(?:via|über) /iu', (string)end($parts)) && self::hasForm($parts[0])) {
			return self::name($parts[0]);   // "Sample Ltd (via Shopsystem)"
		}
		foreach (self::domainForms($domain) as $d) {
			foreach (str_contains($n, ',') ? array_merge($parts, array_map('trim', explode(',', $n))) : $parts as $p) {
				[$from, $to] = self::within($p, $d) ?? [-1, 0];
				if ($from < 0) {
					continue;
				}
				$before = trim(mb_substr($p, 0, $from, 'UTF-8'));
				if ($before !== '' && preg_match('/(?:^| )(via|über)$/iu', $before, $by) && self::hasForm(mb_substr($before, 0, -mb_strlen($by[1], 'UTF-8'), 'UTF-8'))) {
					return self::name($before);   // "Sample Ltd via Shopsystem"
				}
				$leave = !preg_match('/[\p{L}\d]/u', $before) || self::isDepartment($before) || Names::person($before) !== '' || preg_match('/(?:^| )(?:via|über|from|by|at|at the|auf|von|meine?|deine?|ihre?|the|der|die|das)$/iu', $before) === 1;
				$rest = $leave ? mb_substr($p, $from, null, 'UTF-8') : $p;
				if (self::hasForm($rest) && ($s = self::name($rest)) !== '') {
					return $s;   // the whole name as on its papers
				}
				return self::tidy((string)preg_replace('/[\s\-–.,]+$/u', '', $leave ? mb_substr($p, $from, $to - $from, 'UTF-8') : mb_substr($p, 0, $to, 'UTF-8')));
			}
		}
		// "Anna Sample - EXAMPLE Ltd" from example-sports.com: the part that is a company, and has the first word of the address
		$first = explode('-', strtolower($domain))[0];
		foreach (count($parts) > 1 && strlen($first) > 3 ? $parts : [] as $p) {
			if (self::hasForm($p) && preg_match('/(?<![\p{L}\d])' . preg_quote($first, '/') . '(?!\p{L})/iu', $p)) {
				return self::name($p);
			}
		}
		$w = explode(' ', $n);
		while (count($w) > 1 && strlen($w[0]) > 3 && str_starts_with(strtolower($domain), strtolower($w[0])) && self::isDepartment((string)end($w))) {
			array_pop($w);
		}
		return self::name(implode(' ', $w));
	}

	/** The domain, and what of it may be the name: without "-shop", "-service", "my", "get". @return list<list<string>> each as its words, small letters */
	private static function domainForms(string $domain): array {
		$w = array_values(array_filter(explode('-', strtolower($domain)), fn ($x) => $x !== ''));
		if (strlen(implode('', $w)) < 3) {
			return [];
		}
		$out = [$w];
		while (count($w) > 1 && (DocWords::has('department', end($w)) || DocWords::has('short', end($w)))) {
			array_pop($w);
			$out[] = $w;
		}
		if (count($w) === 1 && preg_match('/^(?:(?:my|get)([a-z0-9]{4,})|([a-z0-9]{4,}?)(?:e?mail|group|shop|app))$/', $w[0], $m)) {
			$out[] = [($m[1] ?? '') !== '' ? $m[1] : $m[2]];
		}
		return $out;
	}

	/** Where in a part of a name this domain stands: from, to. @param list<string> $d its words @return ?array{0:int,1:int} */
	private static function within(string $p, array $d): ?array {
		$c = mb_str_split($p, 1, 'UTF-8');
		$n = count($c);
		$letter = fn (int $i): bool => $i >= 0 && $i < $n && preg_match('/[\p{L}\d]/u', $c[$i]) === 1;
		$ends = fn (int $i): bool => !$letter($i) || (preg_match('/\p{Lu}/u', $c[$i]) === 1 && preg_match('/\p{Ll}/u', $c[$i - 1]) === 1) || (preg_match('/\d/', $c[$i]) === 1 && preg_match('/\D/u', $c[$i - 1]) === 1);
		$plain = ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss', 'é' => 'e', 'è' => 'e', 'á' => 'a'];
		$whole = implode('', $d);
		$all = array_values(array_unique([$whole, (string)preg_replace('/(?<=[a-z]{3})(?:and|und)(?=[a-z]{3})/', '', $whole)]));   // "Sample & More"
		for ($j = 0; $j < 2 * $n; $j++) {   // all places for the whole domain first, then for a part of it
			$i = $j % $n;
			$part = $j >= $n;
			if (!$letter($i) || $letter($i - 1)) {
				continue;
			}
			for ($k = $i, $s = ''; $k < $n && strlen($s) < strlen($whole); $k++) {
				$x = mb_strtolower($c[$k], 'UTF-8');
				$s .= $letter($k) ? ($plain[$x] ?? $x) : '';
				if (in_array($s, $all, true) && $ends($k + 1)) {
					return [$i, $k + 1];
				}
				// the name is the beginning of the domain: "Sample" and sample-nord.com, "Sampler" and samplers.com
				if ($part && !$letter($k + 1) && str_starts_with($whole, $s) && (($k + 1 === $n && strlen($s) > 3) || (strlen($s) > 5 && strlen($whole) - strlen($s) < 3))) {
					return [$i, $k + 1];
				}
				if (!str_starts_with($all[0], $s) && !str_starts_with($all[1] ?? $all[0], $s)) {
					break;
				}
			}
		}
		if (count($d) > 1 && min(array_map('strlen', $d)) > 3 && preg_match('/(?<!\p{L})' . implode('(?!\p{L})(.*?)(?<!\p{L})', array_map(fn ($w) => preg_quote($w, '/'), $d)) . '(?!\p{L})/iu', $p, $m, PREG_OFFSET_CAPTURE)) {
			$at = mb_strlen(substr($p, 0, $m[0][1]), 'UTF-8');   // "School "Anna Sample"" and school-sample.com
			return [$at, $at + mb_strlen($m[0][0], 'UTF-8')];
		}
		return null;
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
