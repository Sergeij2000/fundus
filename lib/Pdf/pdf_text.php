<?php

/*
 * Fundus – reads the text of ONE PDF in a process of its own.
 *
 * Called by TextExtractor::pdf() when indexing runs from cron or occ. Some PDFs make the PDF
 * library use more memory than PHP allows (a font of 300 MB); that used to kill the whole
 * cron run – again and again on the same file – and indexing stood still. Here only this
 * small process dies; Fundus marks the PDF as "content not readable" and goes on.
 *
 * Usage (command line only): php pdf_text.php <file> [plain]  → JSON {text, title, meta, pages, lines} on stdout.
 * lines: with their place on the sheet (PdfLines, 1.3.6.36), null without.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
	http_response_code(404);
	exit;
}
$path = $argv[1] ?? '';
if ($path === '' || !is_readable($path)) {
	fwrite(STDERR, "cannot read file\n");
	exit(2);
}
$GLOBALS['FUNDUS_PDF_PLAIN'] = ($argv[2] ?? '') === 'plain';   // without the PDF's own tables of letters (TextSound)
require __DIR__ . '/../../vendor/autoload.php';

require_once __DIR__ . '/pdf_font_fix.php';

// No Nextcloud and no autoloader for Fundus' own classes in here
foreach (['PdfDecryptor', 'PdfFormText', 'PdfXrefRepair', 'PdfLines', 'PdfReader'] as $class) {
	require_once __DIR__ . '/../Service/' . $class . '.php';
}
// The PDF library gives up on a PDF with an exception: its reason goes to stderr and the exit code 4
// says "read, but not readable" – before, PHP ended with 255 and the reason was lost (#12, 1.2.4.18).
try {
	$read = \OCA\Fundus\Service\PdfReader::read($path);
} catch (\Throwable $e) {
	if ($e->getCode() === \OCA\Fundus\Service\PdfReader::ENCRYPTED && str_starts_with($e->getMessage(), 'encrypted: ')) {
		fwrite(STDERR, $e->getMessage() . "\n");
		exit(3);   // not readable (a real password is needed) – no second try in the main process
	}
	fwrite(STDERR, 'reason: ' . preg_replace('/\s+/', ' ', substr($e->getMessage(), 0, 300)) . ' (' . basename(str_replace('\\', '/', get_class($e))) . ")\n");
	exit(4);
}
echo json_encode($read, JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_UNESCAPED_UNICODE);
