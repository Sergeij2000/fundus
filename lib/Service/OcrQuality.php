<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Whether a recognised text is real words or nonsense (1.2.6.53, Jo: a prescription scanned sideways became
 * "ELL easuehny] 29622 ‘Bevan ined s}yoaiqy"). The share of words of three letters or more found in MiniMark's
 * German and English spelling dictionaries (or starting with one of their words, for the endings): nonsense
 * read from a page lying sideways gives about 0.07, real text 0.6–0.85. The same measure as the OCR service's.
 */
class OcrQuality {
	public const GARBLED = 0.3;

	/** For the checks: the words instead of the dictionaries. */
	public static ?array $words = null;

	private static function words(): array {
		if (self::$words === null) {
			$w = [];
			foreach (['de', 'en'] as $lang) {
				$f = dirname(__DIR__, 2) . '/minimark/dict/' . $lang . '.dic';
				$h = @fopen($f, 'rb');
				if ($h === false) {
					continue;
				}
				fgets($h);   // the number of words
				while (($line = fgets($h)) !== false) {
					$x = mb_strtolower(trim(explode('/', $line, 2)[0]), 'UTF-8');
					if (mb_strlen($x, 'UTF-8') >= 3 && preg_match('/^\p{L}+$/u', $x)) {
						$w[$x] = true;
					}
				}
				fclose($h);
			}
			self::$words = $w;
		}
		return self::$words;
	}

	/** Share of real words; null: too little text to judge (fewer than 12 words) or no dictionaries. */
	public static function score(string $text): ?float {
		$w = self::words();
		if ($w === []) {
			return null;
		}
		$toks = [];
		foreach (preg_split('/\s+/u', mb_substr($text, 0, 20000, 'UTF-8')) ?: [] as $t) {
			if ($t !== '' && preg_match('/\p{L}/u', $t) && mb_strlen((string)preg_replace('/[\W\d_]/u', '', $t), 'UTF-8') >= 3) {
				$toks[] = $t;
			}
		}
		if (count($toks) < 12) {
			return null;
		}
		$known = 0;
		foreach ($toks as $t) {
			$t = trim($t, "\"'„“‚‘(");
			if (!preg_match('/^\p{L}+[.,:;!?)]?$/u', $t)) {
				continue;
			}
			$x = mb_strtolower((string)preg_replace('/[^\p{L}]/u', '', $t), 'UTF-8');
			if (isset($w[$x])) {
				$known++;
				continue;
			}
			for ($n = mb_strlen($x, 'UTF-8') - 1; $n >= 4; $n--) {
				if (isset($w[mb_substr($x, 0, $n, 'UTF-8')])) {
					$known++;
					break;
				}
			}
		}
		return $known / count($toks);
	}

	public static function garbled(string $text): bool {
		$q = self::score($text);
		return $q !== null && $q < self::GARBLED;
	}
}
