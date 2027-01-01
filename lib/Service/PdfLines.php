<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use Smalot\PdfParser\Document;
use Smalot\PdfParser\Element\ElementXRef;
use Smalot\PdfParser\Font;
use Smalot\PdfParser\Page;
use Smalot\PdfParser\XObject\Form;

/**
 * LINES WITH THEIR PLACE (1.3.6.36, Jo: guessing the recipient from the text although there is an address field is useless). The PDF library gives
 * the text without its place, so nobody could tell the address field from the bookings. This reads the same pages once more, for the place alone;
 * what the lines mean: PaperRoles; where they are kept: PaperLines.
 *
 *  1. A line: [x, y, end, text] in millimetres from the top left corner of the sheet, turned as the page is shown. The first page whole, of the next
 *     ones what stands at the top (the number of the account is on each of them, and a letter misread on one is right on another).
 *  2. The text laid over a scan lies in a "form" that the library does not find by its name. It belongs to the pages in their order – taken only when
 *     there is exactly one for each page that calls for one, else no lines: a wrong page is worse than none.
 *  3. Never the reason why a PDF cannot be read: any trouble here means "no lines". A page of more than MAX_PAGE bytes is a drawing, not a letter.
 *  4. The blanks between the words come from the reading text: spelled() (1.3.6.71).
 * Used by lib/Pdf/pdf_text.php (a process of its own, no Nextcloud there) and TextExtractor. Test: tests/server/paper_roles.php
 */
final class PdfLines {
	private const PAGES = 6;
	private const TOP = 105;            // mm of the pages after the first
	private const MAX_PAGE = 3000000;
	private const MAX_LINES = 400;
	private const MM = 2.834646;
	private const SPELLED = 30000;      // signs of the text the lines are looked for in (rule 4)

	/** @return ?list<list<array{0:float,1:float,2:float,3:string}>> the pages; null: nothing with a place */
	public static function of(Document $pdf): ?array {
		try {
			$pages = $pdf->getPages();
			$calls = array_values(array_filter(array_keys($pages), fn ($i) => str_contains(self::content($pages[$i]), '/OCR-')));
			$forms = $calls === [] ? [] : self::unnamed($pdf, $pages);
			$own = count($forms) === count($calls) ? array_combine($calls, $forms) : [];
			$out = [];
			foreach (array_slice($pages, 0, self::PAGES, true) as $i => $p) {
				$lines = strlen(self::content($p)) > self::MAX_PAGE ? [] : self::page($p, $own[$i] ?? null);
				$out[] = $i === 0 ? $lines : array_values(array_filter($lines, fn ($l) => $l[1] < self::TOP));
			}
			return array_filter($out) === [] ? null : $out;
		} catch (\Throwable $e) {
			return null;   // rule 3
		}
	}

	/**
	 * Rule 4. Where the words of a line end is worked out from the average width of a letter, so a name may be torn ("M uster") or run together ("ErikaMuster").
	 * The reading text has its blanks from the library and is mostly right: every line found in it, leaving all blanks aside, takes them from there. A blank only
	 * the line has goes when it cuts off a single capital; else it stays, for a text may be run together, too. Applied where lines and text meet
	 * (IndexStore::recognise()), so lines kept before are read right without reading a PDF again. @param list<list<array>> $pages @return list<list<array>>
	 */
	public static function spelled(array $pages, string $text): array {
		$text = mb_substr($text, 0, self::SPELLED, 'UTF-8');
		$bare = '';
		$blank = [];   // where in $bare a blank stands before the sign
		foreach (preg_split('/[\s\x{00A0}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $w) {
			$blank[strlen($bare)] = true;
			$bare .= $w;
		}
		if ($bare === '') {
			return $pages;
		}
		foreach ($pages as &$lines) {
			foreach ($lines as &$l) {
				$words = explode(' ', $l[3]);
				$key = implode('', $words);
				if (mb_strlen($key, 'UTF-8') < 5 || ($at = strpos($bare, $key)) === false) {
					continue;
				}
				$mine = [];
				$n = 0;
				foreach ($words as $i => $w) {
					if ($n > 0 && !(!isset($blank[$at + $n]) && preg_match('/^\p{Lu}$/u', $words[$i - 1]) && preg_match('/^\p{Ll}/u', $w))) {
						$mine[$n] = true;
					}
					$n += strlen($w);
				}
				for ($i = 1; $i < $n; $i++) {
					if (isset($blank[$at + $i])) {
						$mine[$i] = true;
					}
				}
				ksort($mine);
				$t = '';
				$from = 0;
				foreach (array_keys($mine) as $i) {
					$t .= substr($key, $from, $i - $from) . ' ';
					$from = $i;
				}
				$l[3] = mb_substr($t . substr($key, $from), 0, 200, 'UTF-8');
			}
			unset($l);
		}
		unset($lines);
		return $pages;
	}

	/** The forms no page names, in their order. @param array<Page> $pages @return list<Form> */
	private static function unnamed(Document $pdf, array $pages): array {
		$named = [];
		foreach ($pages as $p) {
			foreach ($p->getXObjects() as $x) {
				$named[spl_object_id($x)] = true;
			}
		}
		return array_values(array_filter($pdf->getObjectsByType('XObject'), fn ($x) => $x instanceof Form && !isset($named[spl_object_id($x)])));
	}

	private static function content(Page $p): string {
		if ($p instanceof Form) {
			return (string)$p->getContent();
		}
		$o = $p->get('Contents');
		$c = $o->getContent();
		if (is_array($c)) {
			return implode("\n", array_map(fn ($x) => (string)$x->getContent(), $c));
		}
		if ((string)$c !== '' || !method_exists($o, 'getHeader')) {
			return (string)$c;
		}
		$s = '';
		foreach ($o->getHeader()->getElements() as $e) {
			$s .= ($e instanceof ElementXRef ? $e->getObject() : $e)->getContent() . "\n";
		}
		return $s;
	}

	/** @return list<array{0:float,1:float,2:float,3:string}> */
	private static function page(Page $p, ?Form $ocr): array {
		$words = [];
		self::walk($p, [1, 0, 0, 1, 0, 0], $words, $ocr);
		$d = $p->getDetails();
		$box = array_map('floatval', is_array($d['MediaBox'] ?? null) && count($d['MediaBox']) === 4 ? array_values($d['MediaBox']) : [0, 0, 595, 842]);
		$turn = (((int)($d['Rotate'] ?? 0)) % 360 + 360) % 360;
		$w = $box[2] - $box[0];
		$h = $box[3] - $box[1];
		$lines = [];
		foreach ($words as [$x, $y, $long, $size, $t]) {
			$x -= $box[0];
			$y -= $box[1];
			[$x, $y] = match ($turn) {   // from the top left corner of the page as it is shown
				90 => [$y, $x],
				180 => [$w - $x, $y],
				270 => [$h - $y, $w - $x],
				default => [$x, $h - $y],
			};
			$x /= self::MM;
			$y /= self::MM;
			$long /= self::MM;
			foreach ($lines as &$l) {
				$gap = $x - $l[2];
				if (abs($l[1] - $y) < 1.4 && $x >= $l[0] - 1 && $gap < 5) {
					$l[3] .= ($gap > 0.12 * $size / self::MM ? ' ' : '') . $t;
					$l[2] = max($l[2], $x + $long);
					continue 2;
				}
			}
			unset($l);
			if (count($lines) < self::MAX_LINES) {
				$lines[] = [$x, $y, $x + $long, $t];
			}
		}
		unset($l);
		$out = [];
		foreach ($lines as $l) {
			$t = trim((string)preg_replace('/\s+/u', ' ', $l[3]));
			if ($t !== '') {
				$out[] = [round($l[0], 1), round($l[1], 1), round($l[2], 1), mb_substr($t, 0, 200, 'UTF-8')];
			}
		}
		usort($out, fn ($a, $b) => $a[1] <=> $b[1] ?: $a[0] <=> $b[0]);
		return $out;
	}

	/** Two matrices, one after the other. */
	private static function mul(array $a, array $b): array {
		return [$a[0] * $b[0] + $a[1] * $b[2], $a[0] * $b[1] + $a[1] * $b[3], $a[2] * $b[0] + $a[3] * $b[2], $a[2] * $b[1] + $a[3] * $b[3],
			$a[4] * $b[0] + $a[5] * $b[2] + $b[4], $a[4] * $b[1] + $a[5] * $b[3] + $b[5]];
	}

	/** How wide a letter of this font is on average, in thousandths of its size – exact for the invisible text over a scan, near enough else. */
	private static function letter(Font $font): float {
		static $known = null;
		$known ??= new \WeakMap();
		if (!isset($known[$font])) {
			$w = $font->getDetails()['Widths'] ?? null;
			$w = is_array($w) ? array_filter(array_map('floatval', array_filter($w, 'is_numeric')), fn ($x) => $x > 0) : [];
			$known[$font] = $w === [] ? 500.0 : array_sum($w) / count($w);
		}
		return $known[$font];
	}

	/** The drawing commands one by one; each text shown goes to $out: [x, y, length, size, text] in points. */
	private static function walk(Page $o, array $ctm, array &$out, ?Form $ocr): void {
		$stack = [];
		$tm = $line = [1, 0, 0, 1, 0, 0];
		$lead = 0.0;
		$font = null;
		$size = 1.0;
		$wide = 100.0;
		$a = [];
		$list = null;
		$say = function (array $parts) use (&$out, &$tm, &$ctm, &$font, &$size, &$wide): void {
			$t = '';
			foreach ($parts as $p) {
				if ($p[0] === '(' || $p[0] === '<') {
					$t .= $font === null ? '' : str_replace("\0", '', $font->decodeText([['t' => $p[0], 'c' => substr($p, 1, -1)]]));
				} elseif ((float)$p < -180) {
					$t .= ' ';   // so far apart: a space
				}
			}
			$t = mb_check_encoding($t, 'UTF-8') ? $t : mb_convert_encoding($t, 'UTF-8', 'Windows-1252');
			if (trim($t) === '') {
				return;   // a space over a scan is stretched as far as the next word, over a gap between two columns, too
			}
			$m = self::mul($tm, $ctm);
			$s = $size * hypot($m[2], $m[3]);
			$w = self::letter($font) * mb_strlen($t, 'UTF-8');
			if (count($out) < 20000) {
				$out[] = [$m[4], $m[5], $w / 1000 * $size * hypot($m[0], $m[1]) * $wide / 100, $s, $t];
			}
		};
		foreach (self::tokens(self::content($o)) as $t) {
			if ($list !== null) {
				if ($t === ']') {
					$a[] = $list;
					$list = null;
				} else {
					$list[] = $t;
				}
				continue;
			}
			if ($t === '[') {
				$list = [];
				continue;
			}
			if (!preg_match('/^[A-Za-z\'"]/', $t)) {
				$a[] = $t;
				continue;
			}
			$n = array_map('floatval', array_values(array_filter($a, 'is_string')));
			$last = $a === [] ? null : end($a);
			switch ($t) {
				case 'q':
					$stack[] = $ctm;
					break;
				case 'Q':
					$ctm = array_pop($stack) ?? $ctm;
					break;
				case 'cm':
					$ctm = count($n) >= 6 ? self::mul(array_slice($n, -6), $ctm) : $ctm;
					break;
				case 'BT':
					$tm = $line = [1, 0, 0, 1, 0, 0];
					break;
				case 'Tf':
					$font = is_string($a[0] ?? null) ? $o->getFont(ltrim($a[0], '/')) : null;
					$size = (float)(is_string($last) ? $last : 1);
					break;
				case 'Tz':
					$wide = $n[0] ?? 100.0;
					break;
				case 'TL':
					$lead = $n[0] ?? 0.0;
					break;
				case 'Tm':
					$tm = $line = count($n) >= 6 ? array_slice($n, -6) : $tm;
					break;
				case 'TD':
				case 'Td':
					$lead = $t === 'TD' ? -($n[1] ?? 0) : $lead;
					$tm = $line = self::mul([1, 0, 0, 1, $n[0] ?? 0, $n[1] ?? 0], $line);
					break;
				case 'T*':
				case "'":
				case '"':
					$tm = $line = self::mul([1, 0, 0, 1, 0, -$lead], $line);
					if ($t !== 'T*' && is_string($last)) {
						$say([$last]);
					}
					break;
				case 'Tj':
					if (is_string($last) && $last !== '') {
						$say([$last]);
					}
					break;
				case 'TJ':
					if (is_array($last)) {
						$say($last);
					}
					break;
				case 'Do':
					$x = is_string($last) && $ocr !== null && str_starts_with($last, '/OCR-') ? $ocr : null;
					if ($x === null && is_string($last) && !$o instanceof Form) {   // letterheads often lie in a form of their own
						$x = $o->getXObject(ltrim($last, '/'));
					}
					if ($x instanceof Form && strlen((string)$x->getContent()) <= self::MAX_PAGE) {
						self::walk($x, $ctm, $out, null);
					}
					break;
			}
			$a = [];
		}
	}

	/** The signs of a page's content: numbers, names, strings with their brackets, commands. @return \Generator<string> */
	private static function tokens(string $s): \Generator {
		$white = " \n\r\t\f\0";
		$n = strlen($s);
		for ($i = 0; $i < $n;) {
			$c = $s[$i];
			if (strpos($white, $c) !== false || $c === '>' || $c === ')' || $c === '{' || $c === '}') {
				$i++;
			} elseif ($c === '%') {
				$i += strcspn($s, "\r\n", $i);
			} elseif ($c === '(') {
				for ($d = 0, $j = $i; $j < $n; $j++) {
					if ($s[$j] === '\\') {
						$j++;
					} elseif ($s[$j] === '(') {
						$d++;
					} elseif ($s[$j] === ')' && --$d === 0) {
						break;
					}
				}
				yield substr($s, $i, $j - $i + 1);
				$i = $j + 1;
			} elseif ($c === '<' && ($s[$i + 1] ?? '') === '<') {
				$i += 2;
			} elseif ($c === '<') {
				$j = strpos($s, '>', $i);
				if ($j === false) {
					return;
				}
				yield substr($s, $i, $j - $i + 1);
				$i = $j + 1;
			} elseif ($c === '[' || $c === ']') {
				yield $c;
				$i++;
			} else {
				$l = 1 + strcspn($s, $white . '()<>[]{}/%', $i + 1);
				$t = substr($s, $i, $l);
				$i += $l;
				if ($t === 'BI') {   // a picture right in the page
					$i = preg_match('/\sEI\s/', $s, $m, PREG_OFFSET_CAPTURE, $i) ? $m[0][1] + 3 : $n;
				} else {
					yield $t;
				}
			}
		}
	}
}
