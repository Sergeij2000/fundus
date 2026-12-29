<?php

/*
 * Fundus – reads the text of ONE PDF in a process of its own.
 *
 * Called by TextExtractor::pdf() when indexing runs from cron or occ. Some PDFs make the PDF
 * library use more memory than PHP allows (a font of 300 MB); that used to kill the whole
 * cron run – again and again on the same file – and indexing stood still. Here only this
 * small process dies; Fundus marks the PDF as "content not readable" and goes on.
 *
 * Usage (command line only): php pdf_text.php <file> [plain]  → JSON {text, title, meta} on stdout.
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

$config = new \Smalot\PdfParser\Config();
if (method_exists($config, 'setRetainImageContent')) {
	$config->setRetainImageContent(false);
}
if (method_exists($config, 'setDecodeMemoryLimit')) {
	$config->setDecodeMemoryLimit(64 * 1024 * 1024);
}
// Encrypted with an empty password (bought magazines): read an unencrypted working copy.
require_once __DIR__ . '/../Service/PdfDecryptor.php';
$copy = null;
if (\OCA\Fundus\Service\PdfDecryptor::isEncrypted($path)) {
	$copy = tempnam(sys_get_temp_dir(), 'fundus_pdf_');
	try {
		(new \OCA\Fundus\Service\PdfDecryptor())->decrypt($path, $copy);
	} catch (\Throwable $e) {
		@unlink($copy);
		fwrite(STDERR, 'encrypted: ' . $e->getMessage() . "\n");
		exit(3);   // not readable (e.g. a real password is needed) – no second try in the main process
	}
	$path = $copy;
	register_shutdown_function(static function () use ($copy): void {
		@unlink($copy);
	});
}
// The PDF library gives up on a PDF with an exception: its reason goes to stderr and the exit code 4
// says "read, but not readable" – before, PHP ended with 255 and the reason was lost (#12, 1.2.4.18).
// A damaged table of object positions: read from a repaired copy (PdfXrefRepair, 1.2.4.18).
require_once __DIR__ . '/../Service/PdfFormText.php';
require_once __DIR__ . '/../Service/PdfXrefRepair.php';
try {
	[$pdf, $text] = \OCA\Fundus\Service\PdfXrefRepair::read(static function (string $p) use ($config): array {
		$pdf = (new \Smalot\PdfParser\Parser([], $config))->parseFile($p);
		return [$pdf, \OCA\Fundus\Service\PdfFormText::complete($pdf, (string)$pdf->getText())];   // with an OCR layer in a form (1.1.1.80)
	}, $path);
} catch (\Throwable $e) {
	fwrite(STDERR, 'reason: ' . preg_replace('/\s+/', ' ', substr($e->getMessage(), 0, 300)) . ' (' . basename(str_replace('\\', '/', get_class($e))) . ")\n");
	exit(4);
}
$title = null;
$meta = '';
try {
	$details = $pdf->getDetails();
	if (!empty($details['Title']) && is_string($details['Title'])) {
		$title = trim($details['Title']) ?: null;   // TextExtractor leaves out empty words like "Foto" (1.1.1.88)
	}
	foreach (['Author', 'Subject', 'Keywords'] as $k) {
		if (!empty($details[$k]) && is_string($details[$k])) {
			$meta .= $k . ': ' . $details[$k] . "\n";
		}
	}
} catch (\Throwable $e) {
}
// Stray bytes that are not UTF-8: converted one by one (Windows-1252), the rest stays as it is –
// same rule as TextExtractor::toUtf8(), so nothing is lost on the way through JSON.
if (!mb_check_encoding($text, 'UTF-8')) {
	$text = (string)preg_replace_callback('/[\x00-\x7F]+|[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]'
		. '|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xED[\x80-\x9F][\x80-\xBF]|\xF0[\x90-\xBF][\x80-\xBF]{2}'
		. '|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2}|(.)/s', static function (array $m): string {
			return isset($m[1]) && $m[1] !== '' ? mb_convert_encoding($m[1], 'UTF-8', 'Windows-1252') : $m[0];
		}, $text);
}
$pages = 0;
try {
	$pages = count($pdf->getPages());   // OCR: little text per page means a scan (Fundus 1.1.1.71)
} catch (\Throwable $e) {
}
echo json_encode(['text' => $text, 'title' => $title, 'meta' => $meta, 'pages' => $pages],
	JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_UNESCAPED_UNICODE);
