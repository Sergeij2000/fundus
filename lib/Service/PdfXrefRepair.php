<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * A PDF whose table of object positions (xref) points to the wrong places (#12, 1.2.4.18, Jo: a
 * scanned prescription, "reader stopped, code 255" – the PDF library said "Missing catalog").
 * Viewers such as Preview rebuild that table silently; the PDF library does not. Here: when the
 * library gives up on a PDF, a copy gets a fresh table built from where the objects really are,
 * and the copy is read. The file itself is never changed.
 */
final class PdfXrefRepair {
	/** Larger PDFs are not copied for this (the reading is bounded anyway). */
	private const MAX_BYTES = 200 * 1024 * 1024;

	/**
	 * $parse($path) as it is; when it throws, once more on a repaired copy. When the copy does not
	 * help either, the first error goes on – it says what was wrong with the file itself.
	 *
	 * @template T
	 * @param callable(string): T $parse
	 * @return T
	 */
	public static function read(callable $parse, string $path) {
		try {
			return $parse($path);
		} catch (\Throwable $first) {
			$copy = self::repairedCopy($path);
			if ($copy === null) {
				throw $first;
			}
			try {
				return $parse($copy);
			} catch (\Throwable $e) {
				throw $first;
			} finally {
				@unlink($copy);
			}
		}
	}

	/** A temporary copy with a new xref table at its end, or null when the file gives none. */
	public static function repairedCopy(string $path): ?string {
		$size = @filesize($path);
		if ($size === false || $size < 20 || $size > self::MAX_BYTES) {
			return null;
		}
		$data = (string)@file_get_contents($path);
		$xref = self::table($data);
		if ($xref === null) {
			return null;
		}
		$copy = tempnam(sys_get_temp_dir(), 'fundus_pdfx_');
		if ($copy === false || @file_put_contents($copy, $data . $xref) === false) {
			if ($copy !== false) {
				@unlink($copy);
			}
			return null;
		}
		return $copy;
	}

	/** The new xref section, trailer and startxref for $data (appended at its end), or null. */
	public static function table(string $data): ?string {
		// every "n g obj" at the start of a line: where it really is (a later one replaces an earlier,
		// as an update appended to the file does)
		if (!preg_match_all('/(?:\A|[\r\n])[ \t]*(\d{1,7})[ \t\r\n]+(\d{1,5})[ \t\r\n]+obj\b/', $data, $m, PREG_OFFSET_CAPTURE)) {
			return null;
		}
		$at = [];
		foreach ($m[1] as $i => [$num, $off]) {
			$at[(int)$num] = [(int)$off, (int)$m[2][$i][0]];
		}
		unset($at[0]);
		if ($at === []) {
			return null;
		}
		$root = self::lastRef($data, 'Root');
		if ($root === null || !isset($at[$root[0]])) {
			// no usable trailer: the object that is the catalog
			$root = null;
			foreach ($at as $num => [$off, $gen]) {
				if (preg_match('/^[^>]{0,200}\/Type\s*\/Catalog\b/', substr($data, $off, 400))) {
					$root = [$num, $gen];
				}
			}
		}
		if ($root === null) {
			return null;
		}
		$info = self::lastRef($data, 'Info');
		$max = max(array_keys($at));
		$eol = "\r\n";   // with it each entry is exactly 20 bytes
		$out = $eol . 'xref' . $eol . '0 ' . ($max + 1) . $eol . '0000000000 65535 f' . $eol;
		for ($n = 1; $n <= $max; $n++) {
			$out .= isset($at[$n])
				? sprintf('%010d %05d n', $at[$n][0], $at[$n][1]) . $eol
				: '0000000000 00001 f' . $eol;
		}
		$start = strlen($data) + 2;   // after the line break that begins $out
		$out .= 'trailer' . $eol . '<< /Size ' . ($max + 1) . ' /Root ' . $root[0] . ' ' . $root[1] . ' R'
			. ($info !== null && isset($at[$info[0]]) ? ' /Info ' . $info[0] . ' ' . $info[1] . ' R' : '')
			. ' >>' . $eol . 'startxref' . $eol . $start . $eol . '%%EOF' . $eol;
		return $out;
	}

	/** The last "/Key n g R" in the file (the trailer's, normally), or null. */
	private static function lastRef(string $data, string $key): ?array {
		if (!preg_match_all('/\/' . $key . '\s+(\d+)\s+(\d+)\s+R\b/', $data, $m)) {
			return null;
		}
		$k = count($m[1]) - 1;
		return [(int)$m[1][$k], (int)$m[2][$k]];
	}
}
