<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHAT CAN BE A SENDER'S NAME – THE ONE DOOR (1.3.6.77). Checked against a mixture of several hundred real papers: a third of the senders found was no name but a title
 * ("Power of Attorney"), a month, a street, a form's label, half a word, or the maker of the program that printed the sheet. Each way of finding a sender let its own
 * part of that through. Now every find, by its place on the sheet (PaperRoles) or out of a text (DocTypes), goes through ok(); one that is none is passed over and
 * the next place is looked at, in doubt the sender stays open.
 *
 * RULES
 *  1. No name: fewer than three letters, a place, a street, a month, a title or label (DocWords, 'nosender'), half a sentence, words parted by a slash. A company with
 *     its legal form may begin with such a word: "Agenda Software Ltd" – but not "Application of Sample Ltd".
 *  2. What stands before the name in the same line goes: "Copyright © 2020 by", "Published by", "VAT number of" ('leadin').
 *  3. The small line of an address ends at its street, whether or not a sign parts them: "Max Sample Sample Street 9 12345 Town" is "Max Sample".
 *  4. A name cut short or torn apart is taken as the letterhead writes it: "SAMPLE Estate Man. Ltd", "Sam ple" (fuller()).
 *  5. Lines are made ready first: a legal form glued to the next word, a line printed twice, a name over two lines (lines()).
 * Test: tests/server/sender_name.php
 */
final class SenderName {
	/** Rule 1. */
	public static function ok(string $n): bool {
		$n = trim($n);
		$form = Firms::hasForm($n);
		$bare = $form ? Firms::name($n) : $n;
		$bare = $bare === '' && preg_match_all('/\p{L}/u', $n) > 5 ? $n : $bare;
		if (preg_match('/^(?:' . DocWords::of('firmend') . ')(?!\p{L})/iu', $n) || preg_match('/^\p{L}*gesellschaft$/iu', $bare)
			|| preg_match_all('/(?<!\S)\p{L}(?!\S)/u', $bare) > max(2, substr_count($bare, ' ') / 2)) {
			return false;   // "Owner Max Sample"; what kind of company it is, without its name; letters set apart
		}
		if (preg_match_all('/\p{L}/u', $bare) < 3 || Names::isPlace($n) || Names::isPlace($bare) || self::street($bare) === '' || preg_match('/[|;]|:$|(?<!\p{L})[A-Z]{1,2}\d{1,2}[A-Z]? \d(?: ?[A-Z]{2})?$/u', $n)
			|| preg_match('/^(?:\d|[A-Z]{1,2}\d)[A-Z\d]{0,3}(?: |$)/u', $bare)) {   // "7TH", "ZZ9 9ZZ"
			return false;
		}
		if (preg_match('/^\p{L}{5,}$/u', $bare) && !preg_match('/[aeiouyäöü]/iu', $bare)) {
			return false;   // no word at all: a scan
		}
		if (preg_match('/^(\p{L}+)\.?(?: \d{2,4})?$/u', $bare, $m) && isset(DocWords::pairs('months')[trim(Alike::norm($m[1]))])) {
			return false;
		}
		if (preg_match('/^(?:' . DocWords::of('nosender') . ')(?!\p{L})(.*)$/iu', $n, $m) && (!$form || preg_match('/^(?:' . DocWords::of('nosender') . ')$/iu', $bare) || preg_match('/^[^\p{L}]*(?:\p{Ll}|(?i:' . DocWords::of('firm') . ')(?!\p{L}))/u', $m[1]))) {
			return false;
		}
		if (preg_match('/ (?:' . DocWords::of('nosender') . ') (?:der|des|von|of|for)(?!\p{L})/iu', $bare)) {
			return false;   // "Staff Agenda of the week"
		}
		if (!$form && preg_match('#\p{L}\)? ?/|/ ?$#u', $n)) {
			return false;
		}
		if (Firms::isDepartment($bare)) {
			return false;   // "Accounting"
		}
		$small = 0;
		foreach (explode(' ', $bare) as $w) {
			$small += preg_match('/^\p{Ll}{2,}$/u', $w) && !DocWords::has('firmsmall', $w) && !DocWords::has('joins', $w) ? 1 : 0;
		}
		return $small < 2;
	}

	/** Rule 2. */
	public static function lead(string $line): string {
		$w = '(?:' . DocWords::of('leadin') . ')';
		$line = preg_replace('/^.*(?=©)/u', '', $line) ?? $line;
		$line = preg_replace('/^.*[.,;] (?=' . $w . ')/iu', '', $line) ?? $line;   // "© The Authors. Published by Sample Ltd"
		return preg_match('/^\W*' . $w . '/iu', $line) ? trim((string)preg_replace('/^(?:[\s\d,.:;©\-–]+|(?:' . DocWords::of('leadin') . '|by|von|der|des|the|of|c)(?!\p{L}))+/iu', '', $line)) : $line;
	}

	/** Is this the line a program prints below every sheet? Its maker comes last. */
	public static function isCopyright(string $line): bool {
		return preg_match('/©|\(c\)|copyright/iu', $line) === 1;
	}

	/** Rule 3: a name without the street behind it; '' when nothing but a street is there. */
	public static function street(string $n): string {
		$s = '(?i:' . DocWords::of('streets') . ')';
		// "Sample-Lane", "Samplestr.", "Lower Lane"; a sign or a bullet misread as a letter may part them
		if (!preg_match('/^(.*?)(?:^|[\s,|·•»«*+]+)(?:\p{Ll} )?((?:(?:Am|An der|Zur|Zum|Alte[rns]?|Neue[rns]?|Große[rns]?|Kleine[rns]?|Unter den|\p{Lu}[\p{L}.\-]*er) )?\p{Lu}?[\p{L}.\-]*' . $s . ')\.?[ \-]?\d{0,4}\p{Ll}?$/u', $n, $m)) {
			return preg_match('/^(?:Am|An der|Im|Zum|Zur) \p{Lu}[\p{L}\-]+$/u', $n) ? '' : $n;   // "Am Flugplatz 64": nothing of a name
		}
		$name = trim($m[1], " .,-–»«*+•·");
		return $name === '' ? '' : (str_contains($name, ' ') || Firms::hasForm($name) || preg_match('/^\p{Lu}[\p{L};]{2,}$/u', $name) ? $name : '');
	}

	/** A name over two lines, or a legal form glued to the next word, the way it is meant (rule 5). @param list<array{0:float,1:float,2:float,3:string}> $lines */
	public static function lines(array $lines): array {
		$form = '(?:GmbH|mbH|UG|AG|KG|SE)';
		foreach ($lines as $i => $l) {
			$t = preg_replace('/(?<=[ &.])(' . $form . ')(?=\p{Lu}\p{Ll}|(?<=H|UG|KG)\d)/u', '$1 ', $l[3]) ?? $l[3];
			$t = preg_replace('/(?<!\S)(\S.{5,}?)(?: \1)+(?!\S)/u', '$1', $t) ?? $t;
			$lines[$i][3] = self::lead(preg_replace('/^\d{1,2} (?=\p{Lu}.* ' . $form . '(?!\p{L}))/u', '', $t) ?? $t);
		}
		$gone = [];
		foreach ($lines as $i => $l) {
			if (isset($gone[$i]) || !preg_match('/^["„“]?\p{Lu}[^\d:@|]{1,60}$/u', $l[3])) {
				continue;
			}
			foreach ($lines as $j => $o) {
				if ($j === $i || isset($gone[$j]) || abs($o[0] - $l[0]) > 3 || $o[1] <= $l[1] + 1 || $o[1] > $l[1] + 7.5) {
					continue;
				}
				$last = mb_strtolower((string)preg_replace('/^.* /u', '', $l[3]), 'UTF-8');
				$open = DocWords::has('firmsmall', $last) || DocWords::has('joins', $last);
				$alone = preg_match('/^(?:' . DocWords::of('forms') . '|Aktiengesellschaft)\.?$/u', $o[3]) === 1;   // "Sample Bank" / "Aktiengesellschaft"
				$kind = preg_match('/^\p{L}{4,}gesellschaft(?: |$)/u', $o[3]) === 1 && Firms::hasForm($o[3]) && !str_contains($l[3], ' ');   // "SAMPLE" / "Steuerberatungsgesellschaft mbH"
				if (($open || $alone || $kind) && !Firms::hasForm($l[3]) && preg_match('/^[\p{L}"„“(]/u', $o[3])) {
					$lines[$i][3] = $l[3] . ' ' . ($alone && str_starts_with($o[3], 'Aktien') ? 'AG' : $o[3]);
					$gone[$j] = true;
				}
				break;
			}
		}
		return array_values(array_diff_key($lines, $gone));
	}

	/** Rule 4. @param list<array> $lines */
	public static function fuller(string $n, array $lines): string {
		$bare = fn (string $s): string => mb_strtolower((string)preg_replace('/[^\p{L}\d]+/u', '', $s), 'UTF-8');
		$short = $bare(Firms::hasForm($n) ? (Firms::name($n) ?: $n) : $n);
		if (mb_strlen($short, 'UTF-8') < 6) {
			return $n;
		}
		if (preg_match('/^(\p{Lu})\.(?:-? ?\p{Lu}\.)* ?(\p{Lu}\p{L}+)$/u', $n, $i)) {   // "M. Sample", whole in the letterhead or below the letter
			foreach ($lines as $l) {
				$whole = trim((string)preg_replace('/[\x{00A0}\x{0080}-\x{009F}\x{E000}-\x{F8FF}\s]+/u', ' ', $l[3]));
				if (preg_match('/^' . $i[1] . '\p{Ll}[\p{L}\- ]* ' . $i[2] . '$/u', $whole) && Names::person($whole) !== '') {
					return $whole;
				}
			}
		}
		foreach ($lines as $l) {
			$whole = Firms::atStart($l[3]) ?: (preg_match('/^\p{Lu}[^\d:@|]{3,60}$/u', $l[3]) ? trim((string)preg_replace('/[\x{00A0}\x{0080}-\x{009F}\x{E000}-\x{F8FF}\s]+/u', ' ', $l[3])) : '');
			$b = $bare($whole);
			if (mb_strlen($b, 'UTF-8') > 7 && $b !== $short && str_starts_with($short, $b) && str_contains($whole, ' ') && substr_count($n, ' ') > substr_count($whole, ' ') && Names::person($whole) !== '') {
				return $whole;   // torn apart so that a piece of the street was left
			}
			if ($whole === '' || $whole === $n || !str_starts_with($b, $short)) {
				continue;
			}
			if ($b === $short ? !Firms::hasForm($n) && !str_contains($whole, '&') && substr_count($whole, ' ') < substr_count($n, ' ') : self::inWord($whole, $short, $bare) && Firms::hasForm($whole)) {
				return $whole;
			}
		}
		return $n;
	}

	/** Does the short name end in the middle of a word of the whole one? */
	private static function inWord(string $whole, string $short, callable $bare): bool {
		$s = '';
		foreach (preg_split('/[ \-]/u', $whole) ?: [] as $w) {
			$s .= $bare($w);
			if ($s === $short) {
				return false;
			}
			if (strlen($s) > strlen($short)) {
				return true;
			}
		}
		return false;
	}
}
