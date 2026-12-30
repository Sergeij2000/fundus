<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * IS THE TEXT OF A PDF WHAT STANDS ON ITS PAGES? (1.3.6.20, Jo: "there will always be such faulty PDFs in the stock. Build in safeguards.")
 *
 * A PDF looks right and yields nonsense when its table of letters is wrong, is missing, or its words come without their spaces. Then nothing in it
 * is found, and the filing goes by nonsense: a misread number got a tab of its own.
 *
 * RULES
 *  1. Checked when a PDF is read (TextExtractor::pdf()). Suspicious only with evidence – broken() –, never because a language is unknown.
 *  2. Then other ways are tried, the best by real words wins: without the PDF's own tables, with all letters moved back by the same step.
 *  3. Still nonsense: the pages are recognised from their picture by the OCR service, when there is one. The PDF itself is never changed for this;
 *     the text is kept beside it (OcrService, NOTE_READ).
 *     A scan the OCR service has recognised already comes there again only when its text is nonsense, not when merely the spaces are missing: the
 *     service would write the same once more. One waiting whose text turns out sound is taken off the list (OcrService::noteIndexed(), 1.3.6.22).
 *  4. Until then, and without the service, its text carries MARK in front. What files by the text – names, numbers, dates, learned patterns –
 *     takes such a text for none, and the panel says why. The file's name, its folder and its sender count as ever.
 * Tests: tests/server/text_sound.php
 */
class TextSound {
	/** In front of a text that is nonsense: no letter, not seen. */
	public const MARK = "\u{2063}";
	private const SAMPLE = 6000;

	public static function marked(string $text): bool {
		return str_starts_with($text, self::MARK);
	}

	/** The text to file by: none where it is nonsense (rule 4) – also one read by an earlier version and not read again yet, by the cheap sign. */
	public static function usable(string $text): string {
		return self::marked($text) || (self::glued($text) && preg_match_all('/\p{Latin}/u', $text) > 0.3 * mb_strlen($text, 'UTF-8')) ? '' : $text;
	}

	public static function broken(string $text): bool {
		$t = mb_substr($text, 0, self::SAMPLE, 'UTF-8');
		$n = mb_strlen($t, 'UTF-8');
		if ($n < 120) {
			return false;   // too little to judge
		}
		// signs that are no writing: control characters, "unknown", private ones
		if (self::signs($t)) {
			return true;
		}
		$letters = preg_match_all('/\p{L}/u', $t);
		if ($letters < 60 || preg_match_all('/\p{Latin}/u', $t) < 0.6 * $letters) {
			return false;   // a table of numbers; another script, some have no spaces
		}
		if (self::glued($t)) {
			return true;   // before the words: "KontoauszugVomErsten" begins like one
		}
		$q = OcrQuality::score($t);
		if ($q !== null && $q >= OcrQuality::GARBLED) {
			return false;
		}
		if ($q === null) {
			return false;
		}
		// capitals in the middle of words ("hontoauszug abrTaba"), and hardly a word: or the letters are moved by one step
		$words = preg_split('/\s+/u', $t, -1, PREG_SPLIT_NO_EMPTY) ?: [''];
		$odd = count(array_filter($words, fn ($w) => preg_match('/\p{Ll}\p{Lu}|\p{L}\d\p{L}|\p{Lu}{2}\p{Ll}\p{Lu}/u', $w) === 1));
		return $odd > 0.2 * count($words) || self::moved($t) !== null;
	}

	/** Control characters, "unknown", private ones. */
	private static function signs(string $t): bool {
		return preg_match_all('/[\x{01}-\x{08}\x{0E}-\x{1F}\x{FFFD}\x{E000}-\x{F8FF}]/u', $t) > 0.03 * mb_strlen($t, 'UTF-8');
	}

	/** Nonsense for more than missing spaces: recognising the pages once more can help even where it was done before. */
	public static function unreadable(string $text): bool {
		$t = self::marked($text) ? mb_substr($text, mb_strlen(self::MARK, 'UTF-8'), null, 'UTF-8') : $text;
		$t = mb_substr($t, 0, self::SAMPLE, 'UTF-8');
		return self::broken($t) && (!self::glued($t) || self::signs($t) || (($m = self::moved($t)) !== null && !self::glued($m)));
	}

	/** Every seventh sign of a text is a space, in tables every tenth; below one in twelve the words stick together. */
	public static function glued(string $text): bool {
		$n = mb_strlen($text, 'UTF-8');
		return $n >= 200 && preg_match_all('/\s/u', $text) < 0.08 * $n;
	}

	/** Many words stick together, though not all: no reason to doubt the text, but to read the file again after the reader has got better (1.3.6.22). */
	public static function tight(string $text): bool {
		$n = mb_strlen($text, 'UTF-8');
		return $n >= 200 && preg_match_all('/\s/u', $text) < 0.115 * $n && preg_match_all('/\p{Latin}/u', $text) > 0.4 * $n;
	}

	/**
	 * Cells of a table or words that stick together here and there ("31.10.2025IBAN", "SeiteAuszug", "12,34EUR"): the text as a whole is fine, but the
	 * account's number beside them could not be told (1.3.6.28). Read again after the reader has got better, like tight().
	 */
	public static function joined(string $text): bool {
		return preg_match_all('/\d\.(?:19|20)\d\d\p{L}{3}|\d,\d\dEUR|\p{Ll}{3}\p{Lu}\p{Ll}{3}|(?<!\p{L})IBAN\p{L}{3}/u', mb_substr($text, 0, self::SAMPLE, 'UTF-8')) >= 2;
	}

	/** Letters all moved by the same step in the table: the whole text moved back, when that gives real words. */
	public static function moved(string $text): ?string {
		$t = mb_substr($text, 0, 1500, 'UTF-8');
		$best = [OcrQuality::score($t) ?? 0.0, 0];
		for ($by = -64; $by <= 64; $by++) {
			if ($by !== 0 && ($q = OcrQuality::score(self::by($t, $by))) !== null && $q > $best[0]) {
				$best = [$q, $by];
			}
		}
		return $best[1] !== 0 && $best[0] >= OcrQuality::GARBLED + 0.1 ? self::by($text, $best[1]) : null;
	}

	private static function by(string $t, int $by): string {
		return (string)preg_replace_callback('/[\x{01}-\x{08}\x{0B}\x{0C}\x{0E}-\x{1F}\x{21}-\x{7E}]/u', function ($m) use ($by) {
			$c = ord($m[0]) + $by;
			return $c >= 0x20 && $c <= 0xFF && ($c <= 0x7E || $c >= 0xA1) ? mb_chr($c, 'UTF-8') : $m[0];
		}, $t);
	}

	/**
	 * Rule 2: the text as read, or a better one. @param callable(): string $plain reads once more without the PDF's own tables
	 * @return string marked when nothing helped
	 */
	public static function best(string $text, callable $plain): string {
		if (!self::broken($text)) {
			return $text;
		}
		$try = [];
		try {
			$p = $plain();
			if (trim($p) !== '' && !self::broken($p)) {
				$try[] = $p;
			}
		} catch (\Throwable $e) {
			// the first reading stays
		}
		if ($try === [] && ($m = self::moved($text)) !== null && !self::glued($m)) {
			$try[] = $m;
		}
		return $try[0] ?? self::MARK . $text;
	}
}
