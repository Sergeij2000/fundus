<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Titles stored inside documents that say nothing (1.1.1.88, Jo: a scanned page showed up as
 * "Foto"). Phones, scanner apps and office programs write such words into a PDF's or an office file's
 * title; Fundus then showed them above the file instead of its name. Such a title is left out, and
 * the file name is shown.
 */
class TitleFilter {
	// the words: DocWords, part "title" (1.3.6.51)

	/** Extensions of files a title may end with (the name the writing program gave it). */
	private const EXT = '(docx?|dotx?|xlsx?|pptx?|odt|ods|odp|rtf|txt|pdf|pages|numbers|key|indd|qxd|qxp|ps|eps|ai|psd|tiff?|jpe?g|png|rpt|frx|xml|html?|tmp|wpd|wps|xps|vsd|dwg|msg|eml|csv)';

	/** The title when it says something, else null. */
	public static function useful(?string $title): ?string {
		if ($title === null) {
			return null;
		}
		$t = trim(preg_replace('/\s+/u', ' ', $title) ?? '');
		if ($t === '') {
			return null;
		}
		// what the program that made the PDF wrote in (1.2.6.45, Jo: "Microsoft Word - 00012345.docx" above a
		// Wirtschaftsplan): the program's name, a path and the file's extension go; what is left is judged
		$t = preg_replace('/^(?:' . DocWords::of('titleprogram') . ')\s*[-–:]\s*/iu', '', $t) ?? $t;
		// "Crystal Reports ActiveX Designer - 00012346.RPT", "Acrobat PDFMaker - Brief.doc" (1.2.6.46): any program, then
		// a file name – the file name is what is left
		if (preg_match('/^.{2,80}?\s[-–]\s+(\S+\.[a-z][a-z0-9]{1,3}|.+\.' . self::EXT . ')$/iu', $t, $fm)) {
			$t = $fm[1];
		}
		if (preg_match('#^([a-z]:\\\\|\\\\\\\\|/|file:)#i', $t)) {
			$t = (string)preg_replace('#^.*[\\\\/]#', '', $t);   // a path: its last part
		}
		$t = trim((string)preg_replace('/\.' . self::EXT . '$/iu', '', $t));
		if ($t === '') {
			return null;
		}
		$low = mb_strtolower($t);
		if (preg_match('/^(?:' . DocWords::of('reportprogram') . ')\b[\p{L}\s.&]*[\d.]*$/u', $low)) {
			return null;   // the report writer's own name (1.3.6.18), on every statement alike
		}
		// "Scan", "Ohne Titel", and with numbers behind: "Scan 12", "IMG_4711", "Dokument1", "Foto 2025-03-01 14.22.10"; what a bank's program writes into
		// each of its papers (1.3.6.28)
		if (preg_match('/^(?:' . DocWords::of('emptytitle') . '|' . DocWords::of('titleprogram') . ')[\s_\-]*[\d\s_\-.:]*$/u', $low)) {
			return null;
		}
		if (!preg_match('/\p{L}{3}/u', $t)) {
			return null;   // numbers and signs only, or a code ("00012345", "A4 3b")
		}
		return $t;
	}

	/** The same list for a database query (lower case). @return string[] */
	public static function emptyWords(): array {
		return DocWords::words('emptytitle');
	}
}
