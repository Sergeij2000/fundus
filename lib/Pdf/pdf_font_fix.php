<?php

declare(strict_types=1);

/*
 * Repair for a bug in smalot/pdfparser (Font::loadTranslateTable): a character table entry of
 * the form "<20> <FB> [ … ]" directly followed by "endbfrange" (no space – Elsevier PDFs) is not
 * recognised; the library then reads pieces of the list as ranges like 0x203A…0x660069 and
 * tries to build millions (or billions) of entries – out of memory. The library's own file
 * stays untouched; this process loads a corrected copy of the class instead:
 *  - the closing space after an entry is optional,
 *  - ranges longer than the 256 codes the PDF standard allows are skipped.
 *
 * 1.3.6.20 (statements made by "XEP 4.28": "01KJanuar2020", "123OO67" – no IBAN, no name, nothing to file by):
 *  - A simple font (not Type0) has codes of ONE byte. A table that comes with codes of two (glyph numbers) does not belong to it: the font's
 *    own encoding is taken. The library read two letters at a time and looked the odd last one up in the wrong table.
 *  - Words set one by one: whether there is a gap between two pieces of a line is measured by the widths of the letters, where the font tells
 *    them. The library guesses half the font's size for each letter and wants two more before it sees a space.
 * 1.3.6.22 (scans recognised long ago came back as "DearMrsExample" and went to the OCR again): scanner programs and older OCR lay every word by
 *    itself, without a space, and squeeze or stretch it (Tz) to fit the picture. Their fonts tell no widths in the usual place: one of the standard
 *    fonts (its widths are given by the PDF standard) or a font with codes of two bytes (W, DW). Both are measured now, Tz too.
 *    Test: tests/server/pdf_repair.php.
 *
 * If the library ever changes so that the patterns are not found, it is used as it is.
 */
if (!defined('FUNDUS_PDF_FONT_FIX')) {
	define('FUNDUS_PDF_FONT_FIX', true);
	/** The library's class as text with these places changed, or null when it is another version. @param array<string,string> $swap */
	$load = static function (string $name, array $swap): ?string {
		$src = @file_get_contents(__DIR__ . '/../../vendor/smalot/pdfparser/src/Smalot/PdfParser/' . $name . '.php');
		if ($src === false) {
			return null;
		}
		$n = 0;
		foreach ($swap as $from => $to) {
			$src = str_replace($from, $to, $src, $k);
			$n += $k;
		}
		return $n > 0 ? $src : null;
	};
	spl_autoload_register(function (string $class) use ($load): void {
		$src = null;
		if ($class === 'Smalot\PdfParser\Font') {
			$src = $load('Font', [
				"(?P<dest><[0-9A-F]+>|\\[[\\r\\n<>0-9A-F ]+\\])[ \\r\\n]+/is" => "(?P<dest><[0-9A-F]+>|\\[[\\r\\n<>0-9A-F ]+\\])[ \\r\\n]*/is",
				"\$char_to = hexdec(\$matches['to'][\$key]);" => "\$char_to = hexdec(\$matches['to'][\$key]);\n                        if (\$char_to < \$char_from || \$char_to - \$char_from > 255) { continue; }",
				// the same missing space before "endbfchar" would drop the last character of a list
				"<(?P<to>[0-9A-F]+)>[ \\r\\n]+/is" => "<(?P<to>[0-9A-F]+)>[ \\r\\n]*/is",
				"        if (\$this->has('ToUnicode')) {\n            return \$this->decodeContentByToUnicodeCMapOrDescendantFonts(\$text);" =>
					"        if (\$this->has('ToUnicode') && !\$this->fxForeignTable()) {\n            return \$this->decodeContentByToUnicodeCMapOrDescendantFonts(\$text);",
				"    public function decodeContent(string \$text, ?bool &\$unicode = null): string\n" => <<<'PHP'
    private ?bool $fxForeign = null;
    private ?array $fxWidths = null;

    /** Codes of two bytes in the table of a font that has codes of one, and an encoding to go by instead. */
    private function fxForeignTable(): bool
    {
        // asked for (TextSound, rule 2): without any table, by the encodings alone
        return $this->fxForeign ??= (!empty($GLOBALS['FUNDUS_PDF_PLAIN']) || 2 === (int) ($this->tableSizes['from'] ?? 1)) && $this->has('Encoding') && !$this->has('DescendantFonts')
            && \in_array((string) $this->get('Subtype'), ['TrueType', 'Type1', 'MMType1'], true);
    }

    private int $fxBytes = 1;       // of a code
    private float $fxElse = 0.0;    // the width of a letter the list does not name; 0: not told

    /** The standard fonts every program has: a PDF need not tell their widths. @return array<int,float> */
    private static function fxStandard(string $name): array
    {
        $sets = [
            'helv' => '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
            'time' => '250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541',
        ];
        if (1 === preg_match('/courier/i', $name)) {
            return array_fill(32, 224, 600.0);
        }
        $key = 1 === preg_match('/helvetica|arial/i', $name) ? 'helv' : (1 === preg_match('/times/i', $name) ? 'time' : '');
        if ('' === $key) {
            return [];
        }
        $list = array_combine(range(32, 126), array_map('floatval', explode(' ', $sets[$key])));
        // letters with accents are as wide as those without
        foreach (['A' => [192, 197], 'E' => [200, 203], 'I' => [204, 207], 'O' => [210, 214], 'U' => [217, 220], 'a' => [224, 229], 'e' => [232, 235], 'i' => [236, 239], 'o' => [242, 246], 'u' => [249, 252]] as $as => [$from, $to]) {
            $list += array_fill($from, $to - $from + 1, $list[\ord($as)]);
        }

        return $list + array_fill(127, 129, 556.0);
    }

    /** A list of numbers, lists among them – also one that is an object of its own ("/Widths 12 0 R": its entries are where a header is kept). */
    private static function fxNumbers($list): array
    {
        $c = $list instanceof PDFObject ? $list->getHeader()->getElements() : (\is_object($list) && method_exists($list, 'getContent') ? $list->getContent() : $list);

        return \is_array($c) ? array_map(static fn ($e) => \is_array(\is_object($e) && method_exists($e, 'getContent') ? $e->getContent() : $e) || $e instanceof PDFObject
            ? self::fxNumbers($e) : (float) (string) $e, array_values($c)) : [];
    }

    /** The widths of a font with codes of two bytes: "W" as [first [w w w] first last w …], "DW" for the others. */
    private function fxWide(): void
    {
        $font = $this->get('DescendantFonts');
        $font = method_exists($font, 'getContent') && \is_array($font->getContent()) ? (array_values($font->getContent())[0] ?? null) : null;
        if (!\is_object($font) || 1 !== preg_match('/^Identity-H$/', (string) $this->get('Encoding'))) {
            return;
        }
        $this->fxBytes = 2;
        $this->fxElse = $font->has('DW') ? (float) (string) $font->get('DW') : 1000.0;
        $w = $font->has('W') ? self::fxNumbers($font->get('W')) : [];
        for ($i = 0, $n = \count($w); $i + 1 < $n;) {
            if (\is_array($w[$i + 1])) {
                foreach ($w[$i + 1] as $k => $x) {
                    $this->fxWidths[(int) $w[$i] + $k] = $x;
                }
                $i += 2;
            } elseif ($i + 2 < $n && !\is_array($w[$i + 2])) {
                for ($c = (int) $w[$i], $to = min((int) $w[$i + 1], $c + 65535); $c <= $to; ++$c) {
                    $this->fxWidths[$c] = $w[$i + 2];
                }
                $i += 3;
            } else {
                break;
            }
        }
    }

    /** How wide these pieces are drawn, in parts of the font's size; null: not told for every letter. */
    public function fxWidth(array $commands): ?float
    {
        if (null === $this->fxWidths) {
            $this->fxWidths = [];
            try {
                if (!$this->has('DescendantFonts') && $this->has('Widths') && $this->has('FirstChar')) {
                    $first = (int) (string) $this->get('FirstChar');
                    $list = $this->get('Widths');
                    foreach (self::fxNumbers($list) as $i => $w) {
                        $this->fxWidths[$first + $i] = \is_array($w) ? 0.0 : $w;
                    }
                } elseif ($this->has('DescendantFonts')) {
                    $this->fxWide();
                } else {
                    $this->fxWidths = self::fxStandard((string) $this->get('BaseFont'));
                }
            } catch (\Throwable $e) {
                $this->fxWidths = [];
                $this->fxElse = 0.0;
            }
        }
        if ([] === $this->fxWidths && $this->fxElse <= 0.0) {
            return null;
        }
        $sum = 0.0;
        foreach ($commands as $c) {
            if ('n' === $c[PDFObject::TYPE]) {
                $sum -= (float) trim($c[PDFObject::COMMAND]);
                continue;
            }
            $t = '<' === $c[PDFObject::TYPE] ? self::decodeHexadecimal('<'.$c[PDFObject::COMMAND].'>') : self::decodeOctal((string) $c[PDFObject::COMMAND]);
            for ($i = 0, $n = \strlen($t); $i < $n; $i += $this->fxBytes) {
                $w = $this->fxWidths[1 === $this->fxBytes ? \ord($t[$i]) : 256 * \ord($t[$i]) + \ord($t[$i + 1] ?? "\0")] ?? $this->fxElse;
                if ($w <= 0.0) {
                    return null;
                }
                $sum += $w;
            }
        }

        return $sum / 1000;
    }

    public function decodeContent(string $text, ?bool &$unicode = null): string

PHP,
			]);
		} elseif ($class === 'Smalot\PdfParser\PDFObject') {
			$src = $load('PDFObject', [
				"                                if (\$curX >= abs(\$factorX * 7)) {" => <<<'PHP'
                                // the gap as it is drawn: a space is 0.25 to 0.3 of the size, squeezed 0.15. Letters set apart one by one stay together
                                if (false === $reverse_text && null !== $fxEnd && $curX < abs($factorX * 2)) {
                                    $fxGap = null === $fxEnd[0] ? 0 : ($currentX - $fxEnd[0]) / max(0.01, $fxEnd[1]);
                                    $fxHere = 0;
                                    foreach ($command[self::COMMAND] as $fxC) {
                                        $fxHere += 'n' === $fxC[self::TYPE] ? 0 : \strlen((string) $fxC[self::COMMAND]);
                                    }
                                    // a table written from the right to the left: its next cell begins before this one did
                                    // (each sign may be set by itself, as in "11": a step back or a gap beside a digit counts all the same, 1.3.6.21)
                                    $fxBack = $currentX < $fxEnd[3] - 0.5 * $fxEnd[1];
                                    $fxRtl = 1 === preg_match('/[\x{0590}-\x{08FF}]/u', (string) end($text));
                                    if (($fxBack && (!$fxRtl || $fxEnd[2] > 1 || $fxHere > 1))
                                        || ($fxGap >= 0.12 && ($fxEnd[2] > 1 || $fxHere > 1)) || ($fxGap >= 0.2 && 1 === preg_match('/\d$/', (string) end($text)))) {
                                        $whiteSpace = ' ';
                                    }
                                }
                                if ($curX >= abs($factorX * 7)) {
PHP,
				"        \$current_position = ['x' => false, 'y' => false];\n" => "        \$current_position = ['x' => false, 'y' => false];\n        \$fxEnd = null;\n        \$fxTz = 1.0;\n        \$fxTzs = [];\n",
				// squeezed or stretched letters; kept and given back with the rest of the state
				"                    case 'Tz':\n" => "                    case 'Tz':\n                        \$fxTz = max(0.01, (float) trim((string) \$command[self::COMMAND]) / 100);\n                        break;\n\n                    case 'fxNone':\n",
				"                        \$clipped_position_cm[] = \$current_position_cm;\n" => "                        \$clipped_position_cm[] = \$current_position_cm;\n                        \$fxTzs[] = \$fxTz;\n",
				"                        \$current_position_cm = array_pop(\$clipped_position_cm);\n" => "                        \$current_position_cm = array_pop(\$clipped_position_cm);\n                        \$fxTz = array_pop(\$fxTzs) ?? 1.0;\n",
				"                        // If there is no ActualText pending then write\n" => <<<'PHP'
                        $fxSize = abs($current_font_size * $current_position_tm['a']);
                        $fxWide = $fxSize > 0 && null !== $current_font && !$actual_text ? $current_font->fxWidth($command[self::COMMAND]) : null;
                        $fxEnd = $fxSize <= 0 || $actual_text ? null : [null === $fxWide ? null : $currentX + $fxWide * $fxSize * $fxTz, $fxSize, mb_strlen(trim($newtext)), $currentX];

                        // If there is no ActualText pending then write

PHP,
			]);
		}
		if ($src !== null) {
			eval('?>' . $src);   // else an unknown library version: normal loading
		}
	}, true, true);
}
