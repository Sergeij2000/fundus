<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHAT MAKES TWO PAPERS ALIKE (1.3.6.7). The text side of filing by example; how it is used: FILING BY EXAMPLE in BinderAlike.
 *
 * A "mark" is something that must stand on the paper: [kind, value] with kind
 *   text   – these words, in this order, in the name, the title, the subject or the beginning of the text (HEAD characters)
 *   sender – the sender Fundus recognised
 *   type   – the document type Fundus recognised
 * A "pattern" is a list of marks that must ALL hold – not one of them, as with the words of a binder's rules: "electricity bill" and "Main
 * Street 9 right" together tell the papers of one flat, each alone does not.
 * Pure functions on text, no database. Test: tests/server/alike.php
 */
final class Alike {
	/** So far into a text is looked: the first page or two. */
	public const HEAD = 6000;
	public const MAX_MARKS = 8;

	/** Kinds of numbers that stay the same from paper to paper, by the words before them. */
	private const LABELS = 'kunden|kd|vertrags|vertragskonto|konto|zähler|zaehler|versicherungsschein|versicherungs|policen|police|mitglieds|objekt|wohnungs|mieter|patienten|depot|kassenzeichen|steuer|'
		. 'customer|contract|account|meter|policy|member|patient|tenant';
	private const PLACES = 'lieferstelle|verbrauchsstelle|abnahmestelle|entnahmestelle|objekt|liegenschaft|wohnung|wohneinheit|einheit|lage der wohnung|leistungsort|property|premises|supply address|site';
	private const STREET = 'straße|strasse|str\.|weg|allee|platz|ring|damm|ufer|gasse|chaussee|steig|pfad|promenade';
	private const SIDE = 'links|rechts|mitte|vorn|vorne|hinten|vorderhaus|hinterhaus|seitenflügel|erdgeschoss|dachgeschoss|EG|DG|VH|HH|SF|\d{1,2}\.\s?(?:OG|Stock|Etage)|left|right|front|rear';
	/** Lines whose value is another one on every paper. */
	private const PASSING = '/rechnungs?(-|\s)?(nr|nummer)|beleg|datum|date|betrag|summe|saldo|amount|total|balance|invoice (no|number)|seite|page|kwh|verbrauch|zählerstand|stand\b|fällig|due|zeitraum|period|uhr\b|mwst|ust\b|vat\b/iu';

	private const MONTH = '(?:jan|feb|mär|mrz|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)(?:uar|ruar|uary|ruary|z|ch|il|i|e|y|ust|t|tember|ober|ember)?';

	/** Compared are words only: lower case, street written one way ("Straße", "Strasse", "Str."), no signs. With a space at both ends. */
	public static function norm(string $s): string {
		$s = mb_strtolower(str_replace("\u{ad}", '', $s), 'UTF-8');
		$s = preg_replace('/(?:straße|strasse|str\.)(?!\p{L})/u', 'str', $s) ?? $s;
		return ' ' . trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $s) ?? '') . ' ';
	}

	/** Do these words stand in the text (made by norm())? The last one also with an ending: "Rechnung" – "Rechnungen". */
	public static function has(string $norm, string $words): bool {
		$w = trim(self::norm($words));
		if ($w === '') {
			return false;
		}
		if (str_contains($norm, ' ' . $w . ' ')) {
			return true;
		}
		return preg_match('/\p{L}{4}$/u', $w) === 1 && preg_match('/ ' . preg_quote($w, '/') . '(?:e|en|n|s|es|er|ern) /u', $norm) === 1;
	}

	/** The words by which the index narrows the search down: long enough, no street (written in several ways). @return list<string> */
	public static function handles(string $words): array {
		return array_values(array_filter(explode(' ', trim(self::norm($words))), fn ($t) => mb_strlen($t, 'UTF-8') >= 3 && !preg_match('/str$/u', $t)));
	}

	/**
	 * Marks as they came from the browser or the database: [kind, value, place]. kind: text, sender, type, doc (this one entry only, by its
	 * number: when nothing on it tells its fellows), find (words joined with AND and OR, BinderJoined) – or year (1.3.6.7): nothing that has to be
	 * there, but where the year is read by which the papers go into tabs; then [.., word before it, word after it].
	 * place: how many words stand before it in the text of the paper it was marked on; -1: it may stand anywhere; none: not looked up yet.
	 * @return list<array>
	 */
	public static function cleanMarks(mixed $list): array {
		$out = [];
		foreach (is_array($list) ? $list : [] as $m) {
			$k = is_array($m) ? (string)($m[0] ?? '') : '';
			$v = is_array($m) && is_scalar($m[1] ?? null) ? trim(preg_replace('/\s+/u', ' ', (string)$m[1]) ?? '') : '';
			if (!in_array($k, ['text', 'sender', 'type', 'year', 'doc', 'find'], true) || $v === '' || ($k === 'text' && trim(self::norm($v)) === '')
				|| ($k === 'year' && !preg_match('/^(?:19|20)\d\d$/', $v)) || ($k === 'doc' && !ctype_digit($v))) {
				continue;
			}
			$c = [$k, mb_substr($v, 0, $k === 'find' ? 500 : 160, 'UTF-8')];
			if (($k === 'text' || $k === 'year') && is_numeric($m[2] ?? null)) {
				$c[2] = max(-1, min(100000, (int)$m[2]));
				if ($k === 'year' && isset($m[3])) {
					array_push($c, mb_substr(trim(self::norm((string)$m[3])), 0, 60, 'UTF-8'), mb_substr(trim(self::norm((string)($m[4] ?? ''))), 0, 60, 'UTF-8'));
				}
			}
			$out[$k === 'year' ? $k : $k . ':' . ($k === 'text' ? self::norm($v) : mb_strtolower($v, 'UTF-8'))] = $c;   // one year only
		}
		return array_slice(array_values($out), 0, self::MAX_MARKS);
	}

	/** What has to hold: the marks without the year. */
	public static function must(array $marks): array {
		return array_values(array_filter($marks, fn ($m) => $m[0] !== 'year'));
	}

	/** The mark the year is read by, or null. */
	public static function yearMark(array $marks): ?array {
		foreach ($marks as $m) {
			if ($m[0] === 'year') {
				return $m;
			}
		}
		return null;
	}

	// ------------------------------------------------------------------ where words stand (1.3.6.7)
	/*
	 * Jo: "papers with the words in another connection (spread over the text at the back instead of together in the letterhead) are not to be taken".
	 * His idea was one hash over words and places. A hash holds or does not: one letter misread by the text recognition, one line more in the
	 * address, and the paper is out without anybody seeing why. So words and places are kept as they are and compared with some room:
	 *   - ZONE: a mark stands about as far from the beginning as on the paper it was marked on (60 words, more the further down it stood);
	 *   - TOGETHER: marks stand as close to each other as there (half as far again and 20 words). The order may differ: the text of columns
	 *     is read now this way, now that.
	 * A place is counted in words of the text, not in millimetres: Fundus keeps the text of a paper, not its layout.
	 */

	/** The words of a normed text. @return list<string> */
	public static function words(string $norm): array {
		$t = trim($norm);
		return $t === '' ? [] : (preg_split('/ +/', $t) ?: []);
	}

	/** Where these words begin in the text. @param list<string> $text @return list<int> */
	public static function spots(array $text, string $words): array {
		$w = self::words(self::norm($words));
		$n = count($w);
		$out = [];
		if ($n === 0) {
			return $out;
		}
		foreach (array_keys($text, $w[0], true) as $i) {
			for ($k = 1; $k < $n - 1; $k++) {
				if (($text[$i + $k] ?? '') !== $w[$k]) {
					continue 2;
				}
			}
			if ($n === 1 || self::ends($text[$i + $n - 1] ?? '', $w[$n - 1])) {
				$out[] = $i;
			}
		}
		if ($n === 1 && $out === []) {
			foreach ($text as $i => $t) {
				if (self::ends($t, $w[0])) {
					$out[] = $i;
				}
			}
		}
		return $out;
	}

	/** The word itself or with an ending, as has(). */
	private static function ends(string $t, string $w): bool {
		return $t === $w || (str_starts_with($t, $w) && preg_match('/\p{L}{4}$/u', $w) === 1 && in_array(substr($t, strlen($w)), ['e', 'en', 'n', 's', 'es', 'er', 'ern'], true));
	}

	/** Do the marks that have a place stand like on their paper: in the same zone, and together? @param list<string> $text */
	public static function placed(array $marks, array $text): bool {
		$m = array_values(array_filter($marks, fn ($x) => $x[0] === 'text' && ($x[2] ?? -1) >= 0));
		if ($m === []) {
			return true;
		}
		$at = [];
		foreach ($m as $i => $x) {
			$room = 60 + (int)(0.6 * $x[2]);
			$at[$i] = array_values(array_filter(self::spots($text, $x[1]), fn ($q) => abs($q - $x[2]) <= $room));
			if ($at[$i] === []) {
				return false;
			}
		}
		foreach ($at[0] as $q0) {
			foreach ($m as $i => $x) {
				$far = 1.5 * abs($x[2] - $m[0][2]) + 20;
				if ($i > 0 && !array_filter($at[$i], fn ($q) => abs($q - $q0) <= $far)) {
					continue 2;
				}
			}
			return true;
		}
		return false;
	}

	/** Places for the marks that have none yet: where they stand on this paper – the spot nearest to what the browser says, else to the others. */
	public static function setPlaces(array $marks, array $text, array $hint = []): array {
		foreach ($marks as $i => $m) {
			if ($m[0] === 'text' && ($m[2] ?? 0) !== -1) {
				$at = self::spots($text, $m[1]);
				if ($at === []) {
					$marks[$i] = [$m[0], $m[1], -1];   // only in the title or the file's name
					continue;
				}
				$to = $m[2] ?? null;
				if ($to !== null) {
					usort($at, fn ($a, $b) => abs($a - $to) <=> abs($b - $to));
				}
				$marks[$i] = [$m[0], $m[1], $at[0]];
			} elseif ($m[0] === 'year' && !isset($m[3])) {
				$at = array_keys(array_filter(self::years($text), fn ($y) => $y === (int)$m[1]));
				if ($at === []) {
					unset($marks[$i]);
					continue;
				}
				$to = $m[2] ?? $at[0];
				usort($at, fn ($a, $b) => abs($a - $to) <=> abs($b - $to));
				$marks[$i] = ['year', $m[1], $at[0], self::beside($text, $at[0], -1), self::beside($text, $at[0], 1)];
			}
		}
		return array_values($marks);
	}

	/**
	 * The words of the line a year stands in, without what changes ("Certificate for the year 2010" → "Certificate for the year"): on the next
	 * paper of the kind the same words stand beside another year. '' when there is nothing but a date.
	 */
	public static function yearLine(string $raw, int $year, int $place): string {
		$at = 0;
		$best = null;
		foreach (self::lines($raw, 400) as $l) {
			$w = self::words(self::norm($l));
			foreach (self::years($w) as $i => $y) {
				if ($y === $year && ($best === null || abs($at + $i - $place) < $best[0])) {
					$best = [abs($at + $i - $place), $l];
				}
			}
			$at += count($w);
		}
		if ($best === null) {
			return '';
		}
		$l = preg_replace('/(?<!\p{L})(?:' . self::MONTH . ')(?!\p{L})/iu', '|', $best[1]) ?? $best[1];
		$g = self::gist($l);
		return mb_strlen($g, 'UTF-8') >= 8 ? $g : '';
	}

	/** The years in a text: "2024", "01.02.2024", "01.02.24". @param list<string> $text @return array<int,int> place => year */
	public static function years(array $text): array {
		$out = [];
		$max = (int)date('Y') + 2;
		foreach ($text as $i => $t) {
			if (!ctype_digit($t)) {
				continue;
			}
			$y = 0;
			if (strlen($t) === 4) {
				$y = (int)$t;
			} elseif (strlen($t) === 2 && $i >= 2 && ctype_digit($text[$i - 1]) && ctype_digit($text[$i - 2]) && strlen($text[$i - 1]) <= 2 && strlen($text[$i - 2]) <= 2
				&& checkdate(max(1, (int)$text[$i - 1]) % 100, max(1, (int)$text[$i - 2]) % 100, 2000)) {
				$y = 2000 + (int)$t <= $max ? 2000 + (int)$t : 1900 + (int)$t;
			}
			if ($y >= 1950 && $y <= $max) {
				$out[$i] = $y;
			}
		}
		return $out;
	}

	/** The nearest word before or after a place that does not change with the date: no number, no month. */
	private static function beside(array $text, int $i, int $dir): string {
		for ($k = 1; $k <= 6; $k++) {
			$t = $text[$i + $dir * $k] ?? '';
			if (preg_match('/^\p{L}{3,}$/u', $t) && !preg_match('/^(?:' . self::MONTH . ')$/u', $t)) {
				return $t;
			}
		}
		return '';
	}

	/**
	 * The year on another paper at the spot marked: beside the same word, else at the same place when only one year stands there. 0: not to be
	 * told – it is not guessed (the paper then stays in the tab above, in sight).
	 */
	public static function yearAt(array $mark, array $text): int {
		$best = null;
		$near = [];
		foreach (self::years($text) as $i => $y) {
			$v = (($mark[3] ?? '') !== '' && self::beside($text, $i, -1) === $mark[3] ? 2 : 0) + (($mark[4] ?? '') !== '' && self::beside($text, $i, 1) === $mark[4] ? 1 : 0);
			$off = abs($i - ($mark[2] ?? 0));
			if (($v >= 2 || ($v === 1 && $off <= 30)) && ($best === null || [$v, -$off] > $best[0])) {
				$best = [[$v, -$off], $y];
			}
			if ($off <= 12) {
				$near[$y] = true;
			}
		}
		return $best !== null ? $best[1] : (count($near) === 1 ? (int)array_key_first($near) : 0);
	}

	/** Patterns as kept in a binder's rules. @return list<array{m:list<array{0:string,1:string}>,clip:bool}> */
	public static function cleanPatterns(mixed $list): array {
		$out = [];
		foreach (is_array($list) ? $list : [] as $p) {
			$m = self::cleanMarks(is_array($p) ? ($p['m'] ?? null) : null);
			if (self::must($m) !== []) {
				$out[self::key($m) . json_encode(array_map(fn ($x) => $x[2] ?? null, $m))] = ['m' => $m, 'clip' => !empty($p['clip'])];
			}
		}
		return array_slice(array_values($out), 0, 200);
	}

	/** The same marks in another order are the same pattern. */
	public static function key(array $marks): string {
		$k = array_map(fn ($m) => $m[0] . ':' . ($m[0] === 'text' ? self::norm($m[1]) : mb_strtolower($m[1], 'UTF-8')), self::must($marks));
		sort($k);
		return implode('|', $k);
	}

	/**
	 * What on this paper stays the same on its fellows: addresses, customer, contract and meter numbers, number plates.
	 * @return array<string,array{slot:string,value:string,score:int}> by norm of the value; slot: which kind, to compare two papers by
	 */
	public static function anchors(string $raw): array {
		$out = [];
		$add = function (string $slot, string $v, int $score) use (&$out): void {
			$v = trim(preg_replace('/\s+/u', ' ', $v) ?? '', " \t,;:.-");
			$n = trim(self::norm($v));
			if (mb_strlen($n, 'UTF-8') >= 4 && mb_strlen($v, 'UTF-8') <= 80 && ($out[$n]['score'] ?? 0) < $score) {
				$out[$n] = ['slot' => $slot, 'value' => $v, 'score' => $score];
			}
		};
		foreach (preg_split('/\R/u', $raw) ?: [] as $line) {
			$line = trim(preg_replace('/[ \t\x{a0}]+/u', ' ', $line) ?? '');
			if ($line === '' || mb_strlen($line, 'UTF-8') > 400) {
				continue;
			}
			if (preg_match('/(?<!\p{L})(?:' . self::PLACES . ')\s*[:\-]?\s+(.{4,70})$/iu', $line, $m)) {
				$add('place', $m[1], 6);
			}
			if (preg_match_all('/(?<!\p{L})[\p{Lu}][\p{L}.\-]*(?:[ ][\p{Lu}][\p{L}.\-]*){0,2}?[ ]?(?:' . self::STREET . ')[ ]\d{1,4}[ ]?[a-z]?(?![\p{L}\d])(?:[ ]?,?[ ]?(?:' . self::SIDE . ')(?!\p{L}))?/iu', $line, $m)) {
				foreach ($m[0] as $v) {
					$add('address', $v, preg_match('/(?:' . self::SIDE . ')$/iu', $v) ? 6 : 4);
				}
			}
			if (preg_match_all('/(?<!\d)\d{1,4}[a-z]?[ ][A-Z][a-z]+(?:[ ][A-Z][a-z]+)?[ ](?:Street|Road|Avenue|Lane|Drive|Court|Square|Close|Terrace)(?!\p{L})/u', $line, $m)) {
				foreach ($m[0] as $v) {
					$add('address', $v, 4);
				}
			}
			if (preg_match_all('/(?<!\p{L})(' . self::LABELS . ')[\p{L}\-]*\.?[ ]?-?[ ]?(?:nr|nummer|no|number|id)?\.?[ ]?[:.]?[ ]{0,2}((?=[^\s]*\d|[A-Z\d]{2,4}[ ]\d)[\p{L}\d][\p{L}\d\/.\-]{2,24}(?:[ ]\d{2,8}){0,5})/iu', $line, $m, PREG_SET_ORDER)) {
				foreach ($m as $x) {
					if (!self::passes($x[2]) && !preg_match('/zählerstand|kontostand/iu', $x[0])) {
						$add(mb_strtolower($x[1], 'UTF-8'), $x[2], 5);
					}
				}
			}
			if (preg_match_all('/(?<![\p{L}\d\-])(?:[A-ZÄÖÜ]{1,3}-[A-Z]{1,2}[ ]?\d{1,4}[HE]?|D-[A-Z]{4})(?![\p{L}\d\-])/u', $line, $m)) {
				foreach ($m[0] as $v) {
					$add('plate', $v, 5);
				}
			}
		}
		return $out;
	}

	/** A date, a year, an amount, a share: another one on the next paper. */
	public static function passes(string $v): bool {
		return (bool)preg_match('/^\s*(?:\d{1,2}\.\s?\d{1,2}\.\s?(?:\d{2,4})?|\d{4}-\d{2}(?:-\d{2})?|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:19|20)\d\d(?:\s?[\/-]\s?(?:\d{2}|\d{4}))?|[\d.]*\d,\d\d|\d[\d,]*\.\d\d|\d{1,3}\s?%)\s*(?:€|eur|euro|usd|gbp|£|\$)?\s*$/iu', $v);
	}

	/** What stands on the paper: without the file's own details, which TextExtractor puts at the end so that they are found ("Author: …", "Subject: …"). */
	public static function page(string $raw): string {
		return preg_replace('/(?:\R(?:Author|Subject|Keywords|Title):[^\r\n]*)+\s*$/u', '', $raw) ?? $raw;
	}

	/** The lines a reader sees first, for the marker: at most $max, none longer than 160 characters. @return list<string> */
	public static function lines(string $raw, int $max = 60): array {
		$out = [];
		foreach (preg_split('/\R/u', $raw) ?: [] as $l) {
			$l = trim(preg_replace('/\s+/u', ' ', $l) ?? '');
			while ($l !== '' && count($out) < $max) {
				if (mb_strlen($l, 'UTF-8') <= 160) {
					$out[] = $l;
					break;
				}
				$cut = mb_strrpos(mb_substr($l, 0, 160, 'UTF-8'), ' ', 0, 'UTF-8') ?: 160;
				$out[] = mb_substr($l, 0, $cut, 'UTF-8');
				$l = ltrim(mb_substr($l, $cut, null, 'UTF-8'));
			}
			if (count($out) >= $max) {
				break;
			}
		}
		return $out;
	}

	/**
	 * Where two nearly equal papers differ, the telling places first. $names: the names on the way to the two places in the filing ("Main Street 9
	 * right") – a difference that says the same is the best. $more: texts (norm) of other papers of the second place: a value none of
	 * them has either changes from paper to paper. @return list<array{a:string,b:string,label:string}> a '' b: '' when only one has it
	 */
	public static function differences(string $rawA, string $rawB, array $names = [], array $more = []): array {
		$na = self::norm($rawA);
		$nb = self::norm($rawB);
		$found = [];
		$add = function (string $a, string $b, string $label, int $score) use (&$found, $names, $more, $na, $nb): void {
			if ($a === '' && $b === '' || trim(self::norm($a)) === trim(self::norm($b)) || ($a !== '' && self::has($nb, $a)) || ($b !== '' && self::has($na, $b))) {
				return;   // not telling: the other paper has it, too
			}
			if (self::passes($a) || self::passes($b) || preg_match(self::PASSING, $label)) {
				return;
			}
			foreach ($names as $n) {
				$t = self::norm($n);
				if (($a !== '' && (str_contains($t, self::norm($a)) || self::has(self::norm($a), $n))) || ($b !== '' && (str_contains($t, self::norm($b)) || self::has(self::norm($b), $n)))) {
					$score += 8;
					break;
				}
			}
			if (count($more) >= 2) {
				$with = count(array_filter($more, fn ($t) => $b !== '' && self::has($t, $b)));
				$score += $with * 2 >= count($more) ? 4 : ($with === 0 && !array_filter($more, fn ($t) => $a !== '' && self::has($t, $a)) ? -6 : 0);
			}
			$k = trim(self::norm($a)) . '|' . trim(self::norm($b));
			if ($score > 0 && ($found[$k]['score'] ?? 0) < $score) {
				$found[$k] = ['a' => $a, 'b' => $b, 'label' => $label, 'score' => $score];
			}
		};
		// by kind: the same kind of number or address on both
		$xa = self::anchors($rawA);
		$xb = self::anchors($rawB);
		foreach ($xa as $n => $x) {
			if (self::has($nb, $x['value'])) {
				continue;
			}
			$pair = null;
			foreach ($xb as $y) {
				if ($y['slot'] === $x['slot'] && !self::has($na, $y['value'])) {
					$pair = $y;
					break;
				}
			}
			$add($x['value'], $pair['value'] ?? '', '', $x['score'] + ($pair ? 1 : -2));
		}
		// by line: lines that begin the same way or share most of their words
		$la = array_values(array_filter(self::lines($rawA, 80), fn ($l) => !str_contains($nb, self::norm($l))));
		$lb = array_values(array_filter(self::lines($rawB, 80), fn ($l) => !str_contains($na, self::norm($l))));
		foreach ($la as $a) {
			$best = null;
			$ta = explode(' ', trim(self::norm($a)));
			foreach ($lb as $b) {
				$tb = explode(' ', trim(self::norm($b)));
				$pre = 0;
				while ($pre < min(count($ta), count($tb)) && $ta[$pre] === $tb[$pre]) {
					$pre++;
				}
				$same = count(array_intersect($ta, $tb)) / max(count($ta), count($tb));
				$v = $same + ($pre > 0 ? 0.3 : 0);
				if ($v >= 0.5 && ($best === null || $v > $best[0])) {
					$best = [$v, $b];
				}
			}
			if ($best === null || mb_strlen($a, 'UTF-8') > 120) {
				continue;
			}
			// the value behind a label ("Supply address: …"), else the words between the common beginning and end
			if (preg_match('/^([^:]{2,40}):\s*(.+)$/u', $a, $ma) && preg_match('/^([^:]{2,40}):\s*(.+)$/u', $best[1], $mb) && self::norm($ma[1]) === self::norm($mb[1])) {
				$add($ma[2], $mb[2], $ma[1], 3);
				continue;
			}
			[$da, $db, $before] = self::middle($a, $best[1]);
			$add($da, $db, $before, 2);
		}
		usort($found, fn ($x, $y) => $y['score'] <=> $x['score']);
		// one place in the filing's own words is enough: a shorter piece of a better one goes
		$out = [];
		foreach ($found as $f) {
			foreach ($out as $o) {
				if ($f['a'] !== '' && str_contains(self::norm($o['a']), self::norm($f['a'])) || $f['b'] !== '' && str_contains(self::norm($o['b']), self::norm($f['b']))) {
					continue 2;
				}
			}
			$out[] = ['a' => $f['a'], 'b' => $f['b'], 'label' => $f['label']];
		}
		return array_slice($out, 0, 6);
	}

	/** The words of two lines without their common beginning and end. @return array{0:string,1:string,2:string} the third: the beginning */
	private static function middle(string $a, string $b): array {
		$x = explode(' ', $a);
		$y = explode(' ', $b);
		$i = 0;
		while ($i < min(count($x), count($y)) && self::norm($x[$i]) === self::norm($y[$i])) {
			$i++;
		}
		$e = 0;
		while ($e < min(count($x), count($y)) - $i && self::norm($x[count($x) - 1 - $e]) === self::norm($y[count($y) - 1 - $e])) {
			$e++;
		}
		return [trim(implode(' ', array_slice($x, $i, count($x) - $i - $e)), ' ,;:.'), trim(implode(' ', array_slice($y, $i, count($y) - $i - $e)), ' ,;:.'),
			implode(' ', array_slice($x, max(0, $i - 3), min(3, $i)))];
	}

	/** The words of a title or file name that are no number: "Stromrechnung 2025_03" → "Stromrechnung". The longest run, '' without. */
	public static function gist(string $s): string {
		$s = preg_replace('/\.[A-Za-z0-9]{1,5}$/', '', $s) ?? $s;
		$best = '';
		// a word with a digit in it goes whole: a piece of it would be found on no paper
		$s = preg_replace('/\S*\d\S*/u', '|', strtr($s, ['_' => ' '])) ?? $s;
		foreach (preg_split('/[^\p{L}\s]+/u', $s) ?: [] as $run) {
			$run = trim(preg_replace('/\s+/u', ' ', $run) ?? '');
			if (preg_match('/\p{L}{4}/u', $run) && mb_strlen($run, 'UTF-8') > mb_strlen($best, 'UTF-8')) {
				$best = $run;
			}
		}
		$w = explode(' ', $best);
		return preg_match('/^(scan|scanned|document|dokument|image|img|datei|file|unbenannt|untitled|unspecified|anonymous|anhang|attachment)$/iu', $best) ? '' : implode(' ', array_slice($w, 0, 6));
	}
}
