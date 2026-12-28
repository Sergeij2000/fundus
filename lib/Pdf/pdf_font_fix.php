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
 * If the library ever changes so that the patterns are not found, it is used as it is.
 */
if (!defined('FUNDUS_PDF_FONT_FIX')) {
	define('FUNDUS_PDF_FONT_FIX', true);
	spl_autoload_register(function (string $class): void {
	if ($class !== 'Smalot\PdfParser\Font') {
		return;
	}
	$file = __DIR__ . '/../../vendor/smalot/pdfparser/src/Smalot/PdfParser/Font.php';
	$src = @file_get_contents($file);
	if ($src === false) {
		return;
	}
	$fixed = str_replace(
		"(?P<dest><[0-9A-F]+>|\\[[\\r\\n<>0-9A-F ]+\\])[ \\r\\n]+/is",
		"(?P<dest><[0-9A-F]+>|\\[[\\r\\n<>0-9A-F ]+\\])[ \\r\\n]*/is",
		$src, $n1);
	$fixed = str_replace(
		"\$char_to = hexdec(\$matches['to'][\$key]);",
		"\$char_to = hexdec(\$matches['to'][\$key]);\n                        if (\$char_to < \$char_from || \$char_to - \$char_from > 255) { continue; }",
		$fixed, $n2);
	// the same missing space before "endbfchar" would drop the last character of a list
	$fixed = str_replace(
		"<(?P<to>[0-9A-F]+)>[ \\r\\n]+/is",
		"<(?P<to>[0-9A-F]+)>[ \\r\\n]*/is",
		$fixed, $n3);
	if ($n1 + $n2 + $n3 === 0) {
		return;   // unknown library version: normal loading
	}
	eval('?>' . $fixed);
}, true, true);
}
