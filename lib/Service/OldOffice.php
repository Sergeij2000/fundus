<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * TEXT OF OLD OFFICE FILES (1.3.6.79): Word 6 to 2003 (.doc, .dot), Excel 5 to 2003 (.xls), PowerPoint 97 to 2003 (.ppt). Until then they were in the index by name and
 * folder only. Plain PHP, no program on the server and no library. Like TextExtractor without Nextcloud, so it can be tested on its own.
 *
 * RULES
 *  1. The file is a small file system of its own (OLE compound file): streams in chains of sectors. Only the streams directly below its root count – an embedded
 *     table or letter brings streams of the same names.
 *  2. Nothing in the file is believed: every length and every chain has its end in the size of the file. What is not there is not read; a file that makes no sense
 *     throws, and the entry says that it could not be read.
 *  3. Encrypted files throw, too. Their text would be noise.
 *  4. What a reader sees comes out in its order: text, then foot notes and head lines; of a field its result, not its code; of a presentation the slides, not the
 *     master; of a table the words, not the numbers (as for .xlsx).
 *  5. The title kept inside comes from the template a letter was begun with, more often than not ("INVOICE" in each of them). It counts only when a line of the text begins with it.
 *  6. An ending says little: a ".doc" may be RTF, HTML or the new format. read() goes by the first bytes.
 * Test: tests/server/old_office.php
 */
final class OldOffice {
	private const END = 0xFFFFFFFA;   // from here on no sector's number
	private const MAGIC = "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1";
	private const CHARS = 4000000;    // bytes of text, more is never kept

	/** @var array<string,array{at:int,size:int}> */
	private array $streams = [];
	private int $sector;
	/** @var list<int> */
	private array $fat = [];
	/** @var list<int> */
	private array $miniFat = [];
	private string $mini = '';

	private function __construct(private string $d) {
		$this->sector = 1 << min(16, self::u16($d, 30));
		if ($this->sector !== 512 && $this->sector !== 4096) {
			throw new \RuntimeException('damaged file');
		}
		$list = array_values(unpack('V109', str_pad(substr($d, 76, 436), 436, "\xFF")) ?: []);
		for ($n = self::u32($d, 68), $i = 0; $n < self::END && $i < 2048; $i++) {
			$more = self::longs($this->at($n));
			$n = $more === [] ? self::END : array_pop($more);
			array_push($list, ...$more);
		}
		foreach ($list as $s) {
			$part = $s < self::END ? $this->at($s) : '';
			if ($part !== '') {
				array_push($this->fat, ...self::longs(str_pad($part, $this->sector, "\xFF")));
			}
		}
		$this->directory($this->chain(self::u32($d, 48)));
		$this->miniFat = self::longs($this->chain(self::u32($d, 60)));
	}

	/** Is this an old Office file by its first bytes? */
	public static function is(string $head): bool {
		return str_starts_with($head, self::MAGIC);
	}

	/** @return array{title:?string,text:string} */
	public static function read(string $path): array {
		$d = (string)file_get_contents($path);
		if (!self::is($d)) {
			throw new \RuntimeException('not a file of Word, Excel or PowerPoint 95 to 2003');
		}
		$o = new self($d);
		$text = match (true) {
			isset($o->streams['worddocument']) => $o->word(),
			isset($o->streams['powerpoint document']) => $o->slides(),
			isset($o->streams['workbook']) || isset($o->streams['book']) => $o->cells(),
			isset($o->streams['encryptedpackage']) => throw new \RuntimeException('encrypted'),
			default => throw new \RuntimeException('no text in a known format'),
		};
		$text = (string)preg_replace('/[\x00-\x08\x0e-\x1f]/', '', $text);
		$title = $o->title();
		return ['title' => $title !== '' && preg_match('/^[ \t]*' . preg_quote($title, '/') . '(?![\p{L}\d])/mu', $text) === 1 ? $title : null, 'text' => $text];   // rule 5
	}

	// ------------------------------------------------------------------ the file (rules 1, 2)

	private static function u16(string $s, int $o): int {
		return $o >= 0 && $o + 2 <= strlen($s) ? ord($s[$o]) | ord($s[$o + 1]) << 8 : 0;
	}

	private static function u32(string $s, int $o): int {
		return self::u16($s, $o) | self::u16($s, $o + 2) << 16;
	}

	/** @return list<int> */
	private static function longs(string $s): array {
		$n = intdiv(strlen($s), 4);
		return $n === 0 ? [] : array_values(unpack('V' . $n, $s) ?: []);
	}

	private function at(int $sector): string {
		return substr($this->d, ($sector + 1) * $this->sector, $this->sector);
	}

	private function chain(int $s): string {
		$out = '';
		for ($left = intdiv(strlen($this->d), $this->sector) + 1; $s < self::END && $left > 0; $left--) {
			$part = $this->at($s);
			if ($part === '') {
				break;
			}
			$out .= str_pad($part, $this->sector, "\0");
			$s = $this->fat[$s] ?? self::END;
		}
		return $out;
	}

	private function directory(string $raw): void {
		$all = intdiv(strlen($raw), 128);
		$todo = [self::u32($raw, 76)];   // the root's first child; then the tree of its brothers
		$this->mini = $this->chain(self::u32($raw, 116));
		for ($seen = []; $todo !== [];) {
			$i = array_pop($todo);
			if ($i >= $all || isset($seen[$i])) {
				continue;
			}
			$seen[$i] = true;
			$e = substr($raw, $i * 128, 128);
			$todo[] = self::u32($e, 68);
			$todo[] = self::u32($e, 72);
			if (ord($e[66]) === 2) {
				$this->streams[strtolower(self::wide(substr($e, 0, max(0, min(64, self::u16($e, 64)) - 2))))] = ['at' => self::u32($e, 116), 'size' => self::u32($e, 120)];
			}
		}
	}

	private function stream(string $name): string {
		$e = $this->streams[strtolower($name)] ?? null;   // some programs write "WORKBOOK"
		if ($e === null) {
			return '';
		}
		if ($e['size'] >= 4096) {
			return substr($this->chain($e['at']), 0, $e['size']);
		}
		$out = '';
		for ($s = $e['at'], $left = 64; $s < self::END && $left > 0; $left--) {
			$out .= substr($this->mini, $s * 64, 64);
			$s = $this->miniFat[$s] ?? self::END;
		}
		return substr($out, 0, $e['size']);
	}

	private static function wide(string $s): string {
		return mb_convert_encoding(strlen($s) % 2 ? substr($s, 0, -1) : $s, 'UTF-8', 'UTF-16LE');
	}

	private static function narrow(string $s, string $page = 'CP1252'): string {
		$r = @iconv($page, 'UTF-8//IGNORE', $s);
		return is_string($r) ? $r : mb_convert_encoding($s, 'UTF-8', 'Windows-1252');
	}

	// ------------------------------------------------------------------ Word

	private function word(): string {
		$w = $this->stream('WordDocument');
		$flags = self::u16($w, 10);
		if ($flags & 0x0100) {
			throw new \RuntimeException('encrypted');
		}
		$old = self::u16($w, 2) < 0xC1;   // Word 6 and 95: one byte a letter, by the language's code page
		$page = $old ? self::page(self::u16($w, 6)) : 'CP1252';
		if ($old && $page === 'CP1252' && ($raw = substr($w, self::u32($w, 24), 4000)) !== '' && preg_match_all('/[\xC0-\xFF]/', $raw) > 2 * preg_match_all('/[A-Za-z]/', $raw)) {
			$page = 'CP1251';   // a Cyrillic text that says it was German: hardly any letter without an accent
		}
		if ($old && !($flags & 0x0004)) {
			$text = self::narrow(substr($w, self::u32($w, 24), max(0, self::u32($w, 28) - self::u32($w, 24))), $page);
		} else {
			$text = $this->pieces($w, $old ? substr($w, self::u32($w, 0x0160), self::u32($w, 0x0164))
				: substr($this->stream($flags & 0x0200 ? '1Table' : '0Table'), self::u32($w, 0x01A2), self::u32($w, 0x01A6)), $old, $page);
		}
		// a field: its code between 13 and 14 goes, its result between 14 and 15 stays (rule 4); fields stand within fields
		for ($i = 0; $i < 6 && str_contains($text, "\x13"); $i++) {
			$text = preg_replace('/\x13[^\x13\x14\x15]*+(?:\x14([^\x13\x15]*+))?\x15/u', '$1', $text) ?? $text;
		}
		$text = strtr($text, ["\r" => "\n", "\x07" => "\n", "\x0b" => "\n", "\x0c" => "\n", "\x0e" => "\n", "\x1e" => '-', "\x1f" => '', "\x13" => '', "\x14" => '', "\x15" => '']);
		return preg_replace('/(?<=[^\t\n ])[ ]*\t{2,}[ ]*(?=\S)/u', "\n", $text) ?? $text;   // the date far to the right of "Mr": no part of that line
	}

	/** A text saved in pieces: where each begins (letters), and where its bytes are. */
	private function pieces(string $w, string $c, bool $old, string $page): string {
		for ($p = 0; $p < strlen($c) && $c[$p] === "\x01";) {
			$p += 3 + self::u16($c, $p + 1);
		}
		if (($c[$p] ?? '') !== "\x02") {
			throw new \RuntimeException('damaged file');
		}
		$t = substr($c, $p + 5, self::u32($c, $p + 1));
		$n = intdiv(strlen($t) - 4, 12);
		$text = '';
		for ($i = 0; $i < $n && strlen($text) < self::CHARS; $i++) {
			$len = self::u32($t, 4 * $i + 4) - self::u32($t, 4 * $i);
			$at = self::u32($t, 4 * ($n + 1) + 8 * $i + 2);
			if ($len <= 0 || $len > strlen($w)) {
				continue;
			}
			$text .= match (true) {
				$old => self::narrow(substr($w, $at, $len), $page),
				($at & 0x40000000) !== 0 => self::narrow(substr($w, ($at & 0x3FFFFFFF) >> 1, $len)),
				default => self::wide(substr($w, $at, 2 * $len)),
			};
		}
		return $text;
	}

	/** The code page Windows used for a language. */
	private static function page(int $lid): string {
		return match ($lid & 0x3FF) {
			0x05, 0x0E, 0x15, 0x18, 0x1A, 0x1B, 0x1C, 0x24 => 'CP1250',   // Czech, Hungarian, Polish, Romanian, Croatian, Slovak, Albanian, Slovene
			0x02, 0x19, 0x22, 0x23, 0x2F => 'CP1251',                      // Bulgarian, Russian, Ukrainian, Belarusian, Macedonian
			0x08 => 'CP1253',
			0x1F => 'CP1254',
			0x0D => 'CP1255',
			0x01, 0x20, 0x29 => 'CP1256',
			0x25, 0x26, 0x27 => 'CP1257',
			default => 'CP1252',
		};
	}

	// ------------------------------------------------------------------ PowerPoint

	private function slides(): string {
		if (self::u32($this->stream('Current User'), 12) === 0xF3D1C4DF) {
			throw new \RuntimeException('encrypted');
		}
		$out = [];
		$this->atoms($this->stream('PowerPoint Document'), $out, 0);
		return strtr(implode("\n", array_keys($out)), ["\r" => "\n", "\x0b" => "\n"]);   // saved quickly, a slide is in there once more: each text once
	}

	/** @param array<string,true> $out */
	private function atoms(string $d, array &$out, int $deep): void {
		for ($p = 0, $n = strlen($d); $p + 8 <= $n;) {
			$type = self::u16($d, $p + 2);
			$len = min(self::u32($d, $p + 4), $n - $p - 8);
			if ((self::u16($d, $p) & 15) === 15) {
				if ($deep < 20 && $type !== 0x03F8 && $type !== 0x0FC9) {   // not the master of slides and handouts ("Click to edit …")
					$this->atoms(substr($d, $p + 8, $len), $out, $deep + 1);
				}
			} elseif ($type === 0x0FA0 || $type === 0x0FA8) {
				$t = trim($type === 0x0FA0 ? self::wide(substr($d, $p + 8, $len)) : mb_convert_encoding(substr($d, $p + 8, $len), 'UTF-8', 'ISO-8859-1'));
				if ($t !== '' && $t !== '*') {
					$out[$t] = true;
				}
			}
			$p += 8 + $len;
		}
	}

	// ------------------------------------------------------------------ Excel

	private function cells(): string {
		$new = isset($this->streams['workbook']);   // Excel 97 and later; before, one byte a letter
		$d = $this->stream($new ? 'Workbook' : 'Book');
		$n = strlen($d);
		$page = 'CP1252';
		$shared = $out = [];
		$size = 0;
		for ($p = 0; $p + 4 <= $n && $size < self::CHARS;) {
			$type = self::u16($d, $p);
			$r = substr($d, $p + 4, self::u16($d, $p + 2));
			$p += 4 + self::u16($d, $p + 2);
			$t = null;
			switch ($type) {
				case 0x2F:
					throw new \RuntimeException('encrypted');
				case 0x42:
					$cp = self::u16($r, 0);
					$page = $cp === 10000 || $cp === 32768 ? 'MACINTOSH' : ($cp >= 437 && $cp <= 1258 ? 'CP' . $cp : 'CP1252');
					break;
				case 0xFC:   // all texts of the workbook, going on in the records behind
					$parts = [$r];
					while ($p + 4 <= $n && self::u16($d, $p) === 0x3C) {
						$parts[] = substr($d, $p + 4, self::u16($d, $p + 2));
						$p += 4 + self::u16($d, $p + 2);
					}
					$shared = self::shared($parts);
					break;
				case 0xFD:
					$t = $shared[self::u32($r, 6)] ?? null;
					break;
				case 0x85:   // the name of a sheet
					$t = $new ? self::short($r, 7, ord($r[6] ?? "\0")) : self::narrow(substr($r, 7, ord($r[6] ?? "\0")), $page);
					break;
				case 0x204:
				case 0xD6:
					$t = $new ? self::short($r, 8, self::u16($r, 6)) : self::narrow(substr($r, 8, self::u16($r, 6)), $page);
					break;
			}
			if ($t !== null && trim($t) !== '') {
				$out[] = $t;
				$size += strlen($t);
			}
		}
		return implode("\n", $out);
	}

	/** A text with its sign for the width of a letter before it. */
	private static function short(string $r, int $at, int $len): string {
		return ord($r[$at] ?? "\0") & 1 ? self::wide(substr($r, $at + 1, 2 * $len)) : mb_convert_encoding(substr($r, $at + 1, $len), 'UTF-8', 'ISO-8859-1');
	}

	/** @param list<string> $parts @return list<string> */
	private static function shared(array $parts): array {
		$i = 0;
		$o = 8;
		$take = function (int $n) use (&$i, &$o, $parts): string {
			for ($s = ''; $n > 0 && isset($parts[$i]);) {
				$x = substr($parts[$i], $o, $n);
				$s .= $x;
				$n -= strlen($x);
				$o += strlen($x);
				if ($n > 0) {
					$i++;
					$o = 0;
				}
			}
			return $s;
		};
		$out = [];
		for ($left = self::u32($parts[0], 4); $left > 0 && isset($parts[$i]); $left--) {
			$h = $take(3);
			if (strlen($h) < 3) {
				break;
			}
			$len = self::u16($h, 0);
			$f = ord($h[2]);
			$skip = ($f & 8 ? 4 * self::u16($take(2), 0) : 0) + ($f & 4 ? self::u32($take(4), 0) : 0);
			for ($s = ''; $len > 0 && isset($parts[$i]);) {
				$w = $f & 1 ? 2 : 1;
				$m = min($len, intdiv(max(0, strlen($parts[$i]) - $o), $w));
				$x = substr($parts[$i], $o, $m * $w);
				$s .= $w === 2 ? self::wide($x) : mb_convert_encoding($x, 'UTF-8', 'ISO-8859-1');
				$o += $m * $w;
				$len -= $m;
				if ($len > 0) {   // the text goes on in the next record, which says the width of its letters anew
					$i++;
					$f = ord($parts[$i][0] ?? "\0") & 1;
					$o = 1;
				}
			}
			if ($skip > 0) {
				$take($skip);
			}
			$out[] = $s;
		}
		return $out;
	}

	// ------------------------------------------------------------------ the title

	private function title(): string {
		$s = $this->stream("\x05SummaryInformation");
		$at = self::u32($s, 44);
		$page = 'CP1252';
		$title = '';
		for ($i = 0, $n = min(50, self::u32($s, $at + 4)); $i < $n; $i++) {
			$v = $at + self::u32($s, $at + 12 + 8 * $i);
			$id = self::u32($s, $at + 8 + 8 * $i);
			if ($id === 1) {
				$cp = self::u16($s, $v + 4);
				$page = $cp === 65001 ? 'UTF-8' : ($cp === 10000 ? 'MACINTOSH' : ($cp >= 437 && $cp <= 1258 ? 'CP' . $cp : 'CP1252'));
			} elseif ($id === 2 && self::u16($s, $v) === 0x1E) {
				$title = rtrim(substr($s, $v + 8, min(400, self::u32($s, $v + 4))), "\0");
			}
		}
		return trim(self::narrow(explode("\0", $title)[0], $page));
	}
}
