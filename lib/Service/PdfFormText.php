<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Text kept in a PDF's form objects (1.1.1.80). OCR programs – ocrmypdf, and many scanner apps – put
 * the recognised text as an invisible layer into a "form" laid over the page image. The PDF library
 * reads the text of the pages themselves only, so such a scan seemed to have no text: Fundus did not
 * find its words, and OCR saw it as a scan again. Taken only when a PDF's page text is sparse, so a
 * normal PDF's repeated logos and headers are not counted twice.
 */
class PdfFormText {
	/** Fewer letters than this per page (on average): the forms are read too (as OcrService::SPARSE). */
	public const SPARSE = 200;

	/** The page text, with the forms' text added when the pages alone hold (almost) none. */
	public static function complete(\Smalot\PdfParser\Document $pdf, string $text): string {
		try {
			$pages = max(1, count($pdf->getPages()));
		} catch (\Throwable $e) {
			$pages = 1;
		}
		if (mb_strlen((string)preg_replace('/\s+/u', '', $text)) >= self::SPARSE * $pages) {
			return $text;
		}
		$more = [];
		try {
			foreach ($pdf->getObjectsByType('XObject') as $x) {
				if ($x instanceof \Smalot\PdfParser\XObject\Form) {
					$t = trim(self::wide((string)$x->getText()));
					if ($t !== '') {
						$more[] = $t;
					}
				}
			}
		} catch (\Throwable $e) {
			// what was read so far stays
		}
		return $more === [] ? $text : trim($text . "\n" . implode("\n", $more));
	}

	/**
	 * Some OCR layers come out as two bytes per letter (UTF-16 that the PDF library leaves as it is –
	 * "G\0e\0s\0…", with single bytes for line breaks between): the empty bytes go. Latin letters
	 * (ä, ß, é …) are then single bytes, which the text reading turns into UTF-8 afterwards.
	 */
	private static function wide(string $t): string {
		$len = strlen($t);
		if ($len < 4 || substr_count($t, "\0") < $len / 4) {
			return $t;
		}
		return str_replace("\0", '', $t);
	}
}
