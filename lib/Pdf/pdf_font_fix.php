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

    /** How wide these pieces are drawn, in parts of the font's size; null: not told for every letter. */
    public function fxWidth(array $commands): ?float
    {
        if (null === $this->fxWidths) {
            $this->fxWidths = [];
            try {
                if (!$this->has('DescendantFonts') && $this->has('Widths') && $this->has('FirstChar')) {
                    $first = (int) (string) $this->get('FirstChar');
                    $list = $this->get('Widths');
                    foreach (method_exists($list, 'getContent') && \is_array($list->getContent()) ? array_values($list->getContent()) : [] as $i => $w) {
                        $this->fxWidths[$first + $i] = (float) (string) $w;
                    }
                }
            } catch (\Throwable $e) {
                $this->fxWidths = [];
            }
        }
        if ([] === $this->fxWidths) {
            return null;
        }
        $sum = 0.0;
        foreach ($commands as $c) {
            if ('n' === $c[PDFObject::TYPE]) {
                $sum -= (float) trim($c[PDFObject::COMMAND]);
                continue;
            }
            $t = '<' === $c[PDFObject::TYPE] ? self::decodeHexadecimal('<'.$c[PDFObject::COMMAND].'>') : self::decodeOctal((string) $c[PDFObject::COMMAND]);
            for ($i = 0, $n = \strlen($t); $i < $n; ++$i) {
                $w = $this->fxWidths[\ord($t[$i])] ?? 0.0;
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
				"        \$current_position = ['x' => false, 'y' => false];\n" => "        \$current_position = ['x' => false, 'y' => false];\n        \$fxEnd = null;\n",
				"                        // If there is no ActualText pending then write\n" => <<<'PHP'
                        $fxSize = abs($current_font_size * $current_position_tm['a']);
                        $fxWide = $fxSize > 0 && null !== $current_font && !$actual_text ? $current_font->fxWidth($command[self::COMMAND]) : null;
                        $fxEnd = $fxSize <= 0 || $actual_text ? null : [null === $fxWide ? null : $currentX + $fxWide * $fxSize, $fxSize, mb_strlen(trim($newtext)), $currentX];

                        // If there is no ActualText pending then write

PHP,
			]);
		}
		if ($src !== null) {
			eval('?>' . $src);   // else an unknown library version: normal loading
		}
	}, true, true);
}
