<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * ONE PDF READ BY THE LIBRARY – THE ONE DOOR (1.3.6.36). The process of its own (lib/Pdf/pdf_text.php) and the web server (TextExtractor::pdfOnce()) each
 * had a copy of this; what was put right in one was missing in the other. No Nextcloud in here: the process has none.
 * pdf_font_fix.php must be loaded before, as it replaces a class of the library.
 */
final class PdfReader {
	/** What read() says when the PDF needs a real password (the code of the exception). */
	public const ENCRYPTED = 3;

	/** Good UTF-8, or one stray byte (Windows-1252). */
	private const UTF8_OR_BYTE = '/[\x00-\x7F]+|[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]'
		. '|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xED[\x80-\x9F][\x80-\xBF]|\xF0[\x90-\xBF][\x80-\xBF]{2}'
		. '|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2}|(.)/s';

	/** @return array{text:string,title:?string,meta:string,pages:int,lines:?array} title as it stands in the PDF; lines: PdfLines */
	public static function read(string $path): array {
		if (!PdfDecryptor::isEncrypted($path)) {
			return self::parse($path);
		}
		// encrypted with an empty password (bought magazines): read an unencrypted working copy
		$copy = (string)tempnam(sys_get_temp_dir(), 'fundus_pdf_');
		register_shutdown_function(static function () use ($copy): void {   // out of memory ends the process without "finally"
			@unlink($copy);
		});
		try {
			try {
				(new PdfDecryptor())->decrypt($path, $copy);
			} catch (\Throwable $e) {
				throw new \RuntimeException('encrypted: ' . $e->getMessage(), self::ENCRYPTED, $e);
			}
			return self::parse($copy);
		} finally {
			@unlink($copy);
		}
	}

	private static function parse(string $path): array {
		$config = new \Smalot\PdfParser\Config();
		if (method_exists($config, 'setRetainImageContent')) {
			$config->setRetainImageContent(false);
		}
		if (method_exists($config, 'setDecodeMemoryLimit')) {
			$config->setDecodeMemoryLimit(64 * 1024 * 1024);
		}
		// a damaged table of object positions: read from a repaired copy (1.2.4.18)
		[$pdf, $text] = PdfXrefRepair::read(static function (string $p) use ($config): array {
			$pdf = (new \Smalot\PdfParser\Parser([], $config))->parseFile($p);
			return [$pdf, PdfFormText::complete($pdf, (string)$pdf->getText())];   // with an OCR layer in a form (1.1.1.80)
		}, $path);
		$title = null;
		$meta = '';
		try {
			$details = $pdf->getDetails();
			if (!empty($details['Title']) && is_string($details['Title'])) {
				$title = trim($details['Title']) ?: null;
			}
			foreach (['Author', 'Subject', 'Keywords'] as $k) {
				if (!empty($details[$k]) && is_string($details[$k])) {
					$meta .= $k . ': ' . $details[$k] . "\n";
				}
			}
		} catch (\Throwable $e) {
			// no details: the text is what counts
		}
		$pages = 0;
		try {
			$pages = count($pdf->getPages());   // OCR: little text per page means a scan (1.1.1.71)
		} catch (\Throwable $e) {
			// unknown
		}
		return ['text' => self::utf8((string)$text), 'title' => $title, 'meta' => $meta, 'pages' => $pages, 'lines' => PdfLines::of($pdf)];
	}

	/** Bytes that are not UTF-8 converted one by one (Windows-1252), the rest stays as it is. */
	public static function utf8(string $s): string {
		if (mb_check_encoding($s, 'UTF-8')) {
			return $s;
		}
		return (string)preg_replace_callback(self::UTF8_OR_BYTE, static function (array $m): string {
			return isset($m[1]) && $m[1] !== '' ? mb_convert_encoding($m[1], 'UTF-8', 'Windows-1252') : $m[0];
		}, $s);
	}
}
