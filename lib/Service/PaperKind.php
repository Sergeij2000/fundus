<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHAT A PAPER IS – THE ONE DOOR (1.3.6.60). Jo: "poking around without a strategy" – and he was right. Until then the kind came from words anywhere in the
 * first 2,500 characters, each worth some points. A bank's letter with an invoice number in a sentence, a payment order with the invoices paid in its table: all
 * were invoices, and all invoices nobody else wanted became purchase receipts. Now a paper is what it says of ITSELF. Pure functions, no database.
 *
 * RULES
 *  1. What counts is where a word stands. A line has parts (columns); a word of a kind counts only at the beginning of a part, as a heading or as the name of a
 *     field. In a sentence, and in the rows of a table, things are mentioned.
 *  2. First the heading: a short part that begins with the kind's word and is no field and no sentence, the topmost one above the running text and the table.
 *     Then, one standing alone in the text.
 *  3. Without a heading: its own number, "Invoice no. 4711" as a field above the table. Then the fields: two different ones of a kind, or for an invoice two
 *     sums with an amount beside them. Then title and file name. They come late, for a file is often named after what it belongs to.
 *  4. Terms of an insurance, findings, flight papers have no such heading, they are told by their vocabulary: four words of it, two different ones. Never the
 *     kinds of the money going to and fro (invoice, reminder, offer, contract, delivery): those words stand in every letter.
 *  5. The issuer has a say: what a bank writes is no invoice, whatever is printed on it.
 *  6. A word of the administrator's own decides alone, wherever it stands (DocWords, rule 5).
 *  7. In doubt nothing: '' goes to the inbox.
 * A paper without places (a mail, Word, a text) is read the same way, its lines one below the other; of a mail the subject is the heading.
 * The words: DocWords, 'kind_…'. Who asks: DocTypes::classify(), PaperRoles (is it a bank's paper?), IndexStore::compare(). Test: tests/server/paper_kind.php
 */
final class PaperKind {
	/**
	 * A new way of recognising is only let loose on what is there when the administrator has seen what it would change (1.3.6.60, Jo agreed: "a command that only
	 * reads and shows what would change"). occ fundus:compare shows it, with --apply it says so; until then only new entries are read the new way.
	 */
	public const EDITION = '2';

	/** Kinds told by what they talk about (rule 4). */
	private const TOPICS = ['insurance', 'medical', 'lab', 'flight', 'travel', 'boarding', 'notice', 'securities', 'manual'];
	/** A kind and its own number (rule 3). */
	private const NUMBERS = ['invoice' => 'no_invoice', 'offer' => 'no_offer', 'insurance' => 'no_policy'];
	private const AMOUNT = '/(?<![\d.,])\d{1,3}(?:[. ]?\d{3})*[.,]\d{2}(?![\d])/u';

	/**
	 * @param list<array{0:float,1:float,2:float,3:string}> $lines the first page (PdfLines), or lines()
	 * @param list<string> $off kinds switched off
	 * @param array<string,string> $own kinds and the pattern of the administrator's own words, his own kinds first (rule 6)
	 * @return array{0:string,1:string,2:string} the kind, what told it (own, heading, number, fields, title, text, ''), and the words it was told by
	 */
	public static function of(array $lines, string $title, string $name, string $head, bool $bank = false, bool $mail = false, array $off = [], array $own = []): array {
		$parts = self::parts($lines);
		$body = self::bodyAt($parts);
		$all = array_values(array_diff(array_keys(DocWords::TYPES), ['letter'], $off));
		$kinds = $bank ? array_values(array_diff($all, ['invoice'])) : $all;
		foreach ($own as $k => $re) {
			if (preg_match('/(?<![\p{L}\p{N}])(?:' . $re . ')(?![\p{L}\p{N}])/iu', $title . "\n" . self::spoken($name) . "\n" . $head, $m)) {
				return [(string)$k, 'own', $m[0]];
			}
		}
		if (!in_array('statement', $off, true) && Slots::isStatement($head)) {
			return ['statement', 'heading', ''];
		}
		if ($mail && ($t = self::named($kinds, $title)) !== null) {
			return [$t[0], 'title', $t[1]];
		}
		if (in_array('travel', $kinds, true) && self::journey($title . "\n" . $head)) {
			return ['travel', 'heading', ''];
		}
		foreach ([true, false] as $above) {
			foreach ($parts as $p) {
				foreach (($p['y'] < $body) === $above && !$p['row'] && ($above || $p['alone']) ? preg_split('/\s+[–—-]\s*(?=\p{Lu})|\s+·\s+/u', $p['t']) ?: [] : [] as $piece) {
					if (($h = self::heading($kinds, $piece)) !== null) {
						return [$h[0], 'heading', $h[1]];
					}
				}
			}
		}
		if (!$bank && preg_match('/\b(zugferd|factur-x|xrechnung)\b/iu', $head, $m) && in_array('invoice', $kinds, true)) {
			return ['invoice', 'number', $m[1]];
		}
		foreach (self::NUMBERS as $k => $list) {
			if (in_array($k, $kinds, true) && ($n = self::number($parts, $list, $body)) !== '') {
				return [$k, 'number', $n];
			}
		}
		if (in_array('lab', $kinds, true) && preg_match_all('/(?<![\p{L}\d])\d+[.,]?\d*\s*(?:' . DocWords::of('units') . ')(?![\p{L}\d])/iu', $head, $m) >= 3 && self::topic(['lab'], $head) !== null) {
			return ['lab', 'text', implode(', ', array_slice(array_unique($m[0]), 0, 3))];
		}
		if (($f = self::fields($kinds, $parts)) !== null) {
			return [$f[0], 'fields', $f[1]];
		}
		if (($t = self::named($kinds, $title) ?? self::named($kinds, self::spoken($name))) !== null) {
			return [$t[0], 'title', $t[1]];
		}
		if (($t = self::topic(array_values(array_intersect(self::TOPICS, $kinds)), $head, $bank ? $parts : null)) !== null) {
			return [$t[0], 'text', $t[1]];
		}
		if (!in_array('letter', $off, true) && preg_match('/(?<!\p{L})(?:' . DocWords::of('kind_letter') . ')(?!\p{L})/iu', $head, $m)) {
			return ['letter', 'text', $m[0]];
		}
		return ['', '', ''];
	}

	/** Does the page call itself this, or is it told by its own number? For PaperRoles, which has to know before the issuer is read. */
	public static function says(array $lines): string {
		[$k, $by] = self::of($lines, '', '', implode("\n", array_column($lines, 3)));
		return in_array($by, ['heading', 'number'], true) ? $k : '';
	}

	/** Lines of a text without places, as if they stood on a sheet one below the other. */
	public static function lines(string $text, int $most = 90): array {
		$out = [];
		foreach (preg_split('/\R/u', $text) ?: [] as $l) {
			if (trim($l) === '') {
				continue;
			}
			$x = 20.0;
			foreach (preg_split('/\t+| {4,}/', trim($l)) ?: [] as $p) {
				$p = trim((string)preg_replace('/\s+/u', ' ', $p));
				if ($p !== '') {
					$w = 1.9 * mb_strlen($p, 'UTF-8');
					$out[] = [$x, 10.0 + 4 * count($out), $x + $w, mb_substr($p, 0, 300, 'UTF-8')];
					$x += $w + 10;
				}
			}
			if (count($out) >= $most) {
				break;
			}
		}
		return $out;
	}

	/**
	 * The lines as parts of rows. row: in a table – a row of three or more parts that hold no field; alone: no other part beside it, short.
	 * @return list<array{x:float,y:float,t:string,row:bool,alone:bool,right:string}> right: what stands beside it
	 */
	private static function parts(array $lines): array {
		usort($lines, fn ($a, $b) => $a[1] <=> $b[1] ?: $a[0] <=> $b[0]);
		$rows = [];
		foreach ($lines as $l) {
			$r = count($rows) - 1;
			if ($r >= 0 && abs($rows[$r][0][1] - $l[1]) < 1.6) {
				$rows[$r][] = $l;
			} else {
				$rows[] = [$l];
			}
		}
		$out = [];
		foreach ($rows as $row) {
			usort($row, fn ($a, $b) => $a[0] <=> $b[0]);
			$table = count($row) >= 3 && array_filter($row, fn ($l) => str_ends_with(rtrim($l[3]), ':')) === [];
			foreach ($row as $i => $l) {
				$out[] = ['x' => $l[0], 'y' => $l[1], 't' => trim($l[3]), 'row' => $table, 'alone' => count($row) === 1 && mb_strlen($l[3], 'UTF-8') < 70,
					'right' => trim($row[$i + 1][3] ?? '')];
			}
		}
		return $out;
	}

	/** Where the letter itself or its table begins: below it things are mentioned. */
	private static function bodyAt(array $parts): float {
		foreach ($parts as $i => $p) {
			if ($p['y'] > 50 && $p['row'] || preg_match('/^(?:' . DocWords::of('kind_letter') . ')(?!\p{L})/iu', $p['t'])) {
				return $p['y'];
			}
			if (self::sentence($p['t']) && isset($parts[$i + 1]) && mb_strlen($parts[$i + 1]['t'], 'UTF-8') > 20) {
				return $p['y'];
			}
		}
		return 1000;
	}

	/** Running text: long, and most of its words small. */
	private static function sentence(string $t): bool {
		return mb_strlen($t, 'UTF-8') > 60 && preg_match_all('/(?<!\p{L})\p{Ll}+/u', $t) >= 4;
	}

	/** A booking is one of a journey only when it speaks of one: a school confirms a booked lesson in the same words (1.3.6.61). */
	private static function journey(string $t): bool {
		if (!preg_match('/(?<!\p{L})(?:' . DocWords::of('reserved') . ')(?!\p{L})/iu', mb_substr($t, 0, 800, 'UTF-8')) || preg_match_all('/(?<!\p{L})(?:' . DocWords::of('journey') . ')(?!\p{L})/iu', $t, $m) < 2) {
			return false;
		}
		return count(array_unique(array_map(fn ($w) => mb_strtolower($w, 'UTF-8'), $m[0]))) >= 2;
	}

	/** Rule 2. @return ?array{0:string,1:string} */
	private static function heading(array $kinds, string $t): ?array {
		if (mb_strlen($t, 'UTF-8') > 110 || self::sentence($t)) {
			return null;
		}
		$hit = null;
		foreach ($kinds as $k) {
			// "Your invoice", "Rechnung Nr. 4711", "Rechnung/Lieferschein": a word or two with a capital may stand before it
			if (!preg_match('/^((?:\p{Lu}\p{L}*[.]? ){0,2})(' . DocWords::of('kind_' . $k) . ')(?![\p{L}\p{N}])(.*)$/iu', $t, $m) || preg_match('/^\p{Ll}/u', $t)) {
				continue;
			}
			[, $before, $word, $rest] = $m;
			if (preg_match('/^\s*:/u', $rest) || preg_match('/^\s+(?:' . DocWords::of('sentence') . ')(?!\p{L})/u', $rest)) {
				continue;   // the name of a field; a sentence, or "Invoice to" above an address
			}
			$at = mb_strlen($before, 'UTF-8');
			if ($hit === null || $at < $hit[2] || ($at === $hit[2] && mb_strlen($word, 'UTF-8') > mb_strlen($hit[1], 'UTF-8'))) {
				$hit = [$k, $word, $at];
			}
		}
		return $hit === null ? null : [$hit[0], $hit[1]];
	}

	/** Rule 3: its own number, a field above the table and the running text. */
	private static function number(array $parts, string $list, float $body): string {
		foreach ($parts as $p) {
			if ($p['y'] < $body && !$p['row'] && preg_match('/^(?:' . DocWords::of($list) . ')\s*[:#.]?\s*(.*)$/iu', $p['t'], $m)
				&& preg_match('/^\S{0,12}\d\S*(?:\s|$)/u', $m[1] !== '' ? $m[1] : $p['right'], $n)) {
				return trim($n[0]);
			}
		}
		return '';
	}

	/** Rule 3: names of fields, heads of columns. @return ?array{0:string,1:string} */
	private static function fields(array $kinds, array $parts): ?array {
		$best = null;
		foreach ($kinds as $k) {
			$got = [];
			foreach ($parts as $p) {
				if (mb_strlen($p['t'], 'UTF-8') < 60 && preg_match('/^(' . DocWords::of('kind_' . $k) . ')(?![\p{L}\p{N}])/iu', $p['t'], $m)) {
					$got[mb_strtolower($m[1], 'UTF-8')] = $m[1];
				}
				if ($k === 'invoice' && preg_match('/^(' . DocWords::of('money') . ')(?![\p{L}\p{N}])/iu', $p['t'], $m) && preg_match(self::AMOUNT, $p['t'] . ' ' . $p['right'])) {
					$got[mb_strtolower($m[1], 'UTF-8')] = $m[1];
				}
			}
			if (count($got) >= 2 && ($best === null || count($got) > count($best[1]))) {
				$best = [$k, $got];
			}
		}
		return $best === null ? null : [$best[0], implode(', ', $best[1])];
	}

	/** A kind named in a title or file name; the first one counts. @return ?array{0:string,1:string} */
	private static function named(array $kinds, string $t): ?array {
		$hit = null;
		foreach ($t === '' ? [] : $kinds as $k) {
			if (preg_match('/(?<![\p{L}\p{N}])(?:' . DocWords::of('kind_' . $k) . '|' . DocWords::of('say_' . $k) . ')(?![\p{L}\p{N}])/iu', $t, $m, PREG_OFFSET_CAPTURE)
				&& ($hit === null || $m[0][1] < $hit[2])) {
				$hit = [$k, $m[0][0], $m[0][1]];
			}
		}
		return $hit === null ? null : [$hit[0], $hit[1]];
	}

	/** Rule 4. @return ?array{0:string,1:string} */
	private static function topic(array $kinds, string $head, ?array $bank = null): ?array {
		$best = null;
		foreach ($kinds as $k) {
			$n = preg_match_all('/(?<![\p{L}\p{N}])(?:' . DocWords::of('kind_' . $k) . ')(?![\p{L}\p{N}])/iu', $head, $m);
			$words = array_unique(array_map(fn ($w) => mb_strtolower($w, 'UTF-8'), $m[0]));
			// a bank writes about accounts or securities: one word tells which – unless it is only mentioned in the letter's sentences (1.3.6.71)
			$enough = $bank !== null && $k === 'securities' ? count($words) >= 2 || ($n > 0 && self::apart($bank, $m[0])) : $n >= 4 && count($words) >= 2;
			if ($enough && ($best === null || $n > $best[2])) {
				$best = [$k, implode(', ', $words), $n];
			}
		}
		return $best === null ? null : [$best[0], $best[1]];
	}

	/** Does one of these words stand outside running text – in a heading, a field, a table? */
	private static function apart(array $parts, array $words): bool {
		$re = '/(?<![\p{L}\p{N}])(?:' . implode('|', array_map(fn ($w) => preg_quote($w, '/'), array_unique($words))) . ')(?![\p{L}\p{N}])/iu';
		return array_filter($parts, fn ($p) => !self::sentence($p['t']) && preg_match($re, $p['t'])) !== [];
	}

	/** "emailReceipt_20250520.pdf" → "email Receipt 20250520" */
	private static function spoken(string $name): string {
		$n = preg_replace('/\.[A-Za-z0-9]{1,5}$/', '', $name) ?? $name;
		$n = preg_replace('/(?<=\p{Ll})(?=\p{Lu})|(?<=\p{L})(?=\d)|(?<=\d)(?=\p{L})/u', ' ', $n) ?? $n;
		return trim(preg_replace('/[_\-.+\s]+/u', ' ', $n) ?? $n);
	}
}
