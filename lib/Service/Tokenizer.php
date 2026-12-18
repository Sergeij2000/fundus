<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Splits text into words and reduces them to stems.
 *
 * Uses the bundled Snowball stemmers (wamania/php-stemmer) for German and
 * English when available, otherwise a small built-in suffix stripper.
 * A word is indexed under both its German and its English stem, so
 * "Rechnungen" finds "Rechnung" and "invoices" finds "invoice".
 * Index and query always go through the same instance, so both sides agree.
 */
class Tokenizer {

	public const MIN_LEN = 2;
	public const MAX_LEN = 40;

	/** Stems are stored in a 64-char column. */
	public const MAX_STEM = 64;

	private const STOPWORDS = [
		// German
		'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'eines', 'einem', 'einen',
		'und', 'oder', 'aber', 'als', 'auch', 'auf', 'aus', 'bei', 'bis', 'durch', 'für', 'mit',
		'nach', 'von', 'vor', 'zu', 'zum', 'zur', 'im', 'in', 'ist', 'sind', 'war', 'wird', 'werden',
		'hat', 'haben', 'nicht', 'sich', 'es', 'er', 'sie', 'wir', 'ihr', 'ich', 'du', 'man', 'so',
		'wie', 'wenn', 'dass', 'da', 'an', 'am', 'um', 'über', 'unter', 'noch', 'nur', 'kann',
		// English
		'the', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'was', 'be', 'for', 'on', 'with', 'as',
		'at', 'by', 'it', 'this', 'that', 'from', 'an', 'not', 'but',
	];

	/** @var array<string,bool> */
	private array $stop;

	/** @var array<string,string> */
	private array $cache = [];

	/** @var array<string,string[]> */
	private array $stemsCache = [];

	private ?object $stemmer = null;
	private ?object $stemmerEn = null;
	private string $kind = 'simple';

	public function __construct() {
		$this->stop = array_fill_keys(self::STOPWORDS, true);
		try {
			if (class_exists('\Wamania\Snowball\StemmerFactory')) {
				$this->stemmer = \Wamania\Snowball\StemmerFactory::create('de');
				$this->kind = 'snowball';
			} elseif (class_exists('\Wamania\Snowball\Stemmer\German')) {
				$this->stemmer = new \Wamania\Snowball\Stemmer\German();
				$this->kind = 'snowball';
			} elseif (class_exists('\Wamania\Snowball\German')) {
				$this->stemmer = new \Wamania\Snowball\German();
				$this->kind = 'snowball';
			}
		} catch (\Throwable $e) {
			$this->stemmer = null;
			$this->kind = 'simple';
		}
		try {
			if (class_exists('\Wamania\Snowball\StemmerFactory')) {
				$this->stemmerEn = \Wamania\Snowball\StemmerFactory::create('en');
			} elseif (class_exists('\Wamania\Snowball\Stemmer\English')) {
				$this->stemmerEn = new \Wamania\Snowball\Stemmer\English();
			} elseif (class_exists('\Wamania\Snowball\English')) {
				$this->stemmerEn = new \Wamania\Snowball\English();
			}
		} catch (\Throwable $e) {
			$this->stemmerEn = null;
		}
	}

	/** True if English word forms are merged too. */
	public function hasEnglish(): bool {
		return $this->stemmerEn !== null;
	}

	/** 'snowball' or 'simple' — part of the index version. */
	public function getKind(): string {
		return $this->kind;
	}

	/**
	 * Lower-cased words, stopwords removed, in order of appearance.
	 *
	 * @return string[]
	 */
	public function words(string $text): array {
		if ($text === '') {
			return [];
		}
		$text = mb_strtolower($text, 'UTF-8');
		$parts = preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY);
		if ($parts === false) {
			return [];
		}
		$out = [];
		foreach ($parts as $w) {
			$len = mb_strlen($w, 'UTF-8');
			if ($len < self::MIN_LEN || $len > self::MAX_LEN) {
				continue;
			}
			if (isset($this->stop[$w])) {
				continue;
			}
			$out[] = $w;
		}
		return $out;
	}

	public function stem(string $word): string {
		if (isset($this->cache[$word])) {
			return $this->cache[$word];
		}
		$stem = $word;
		if (!preg_match('/^\p{N}+$/u', $word)) {
			if ($this->stemmer !== null) {
				try {
					$s = $this->stemmer->stem($word);
					if (is_string($s) && $s !== '') {
						$stem = $s;
					}
				} catch (\Throwable $e) {
					$stem = $this->simpleStem($word);
				}
			} else {
				$stem = $this->simpleStem($word);
			}
		}
		if (mb_strlen($stem, 'UTF-8') > self::MAX_STEM) {
			$stem = mb_substr($stem, 0, self::MAX_STEM, 'UTF-8');
		}
		if (count($this->cache) > 50000) {
			$this->cache = [];
		}
		return $this->cache[$word] = $stem;
	}

	/** English stem of a word, or null without the English stemmer. */
	public function stemEn(string $word): ?string {
		if ($this->stemmerEn === null || preg_match('/^\p{N}+$/u', $word)) {
			return null;
		}
		// Words with German letters are not English; skip them.
		if (preg_match('/[äöüß]/u', $word)) {
			return null;
		}
		try {
			$s = $this->stemmerEn->stem($word);
		} catch (\Throwable $e) {
			return null;
		}
		if (!is_string($s) || $s === '') {
			return null;
		}
		return mb_strlen($s, 'UTF-8') > self::MAX_STEM ? mb_substr($s, 0, self::MAX_STEM, 'UTF-8') : $s;
	}

	/**
	 * All stems of a word: German first, then English if it differs.
	 *
	 * @return string[]
	 */
	public function stems(string $word): array {
		if (isset($this->stemsCache[$word])) {
			return $this->stemsCache[$word];
		}
		$out = [$this->stem($word)];
		$en = $this->stemEn($word);
		if ($en !== null && $en !== $out[0]) {
			$out[] = $en;
		}
		if (count($this->stemsCache) > 50000) {
			$this->stemsCache = [];
		}
		return $this->stemsCache[$word] = $out;
	}

	/**
	 * A searched word as typed and in its other German spelling (1.2.6.10, Jo: "Mueller" should find
	 * "Müller"): ä/ö/ü ↔ ae/oe/ue. "Muller" ↔ "Müller" and ß ↔ ss the German stemmer already joins.
	 *
	 * @return string[] the word first
	 */
	public function spellings(string $word): array {
		$out = [$word];
		if (preg_match('/[äöü]/u', $word)) {
			$out[] = strtr($word, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue']);
		} elseif (preg_match('/[aou]e/u', $word)) {
			$out[] = strtr($word, ['ae' => 'ä', 'oe' => 'ö', 'ue' => 'ü']);
		}
		return array_values(array_unique($out));
	}

	/**
	 * The stems a searched word is looked up by: those of every spelling (spellings()).
	 *
	 * @return string[]
	 */
	public function searchStems(string $word): array {
		$out = [];
		foreach ($this->spellings($word) as $w) {
			array_push($out, ...$this->stems($w));
		}
		return array_values(array_unique($out));
	}

	/**
	 * Counts stems in a text.
	 *
	 * @return array<string,int> stem => occurrences
	 */
	public function stemCounts(string $text): array {
		$counts = [];
		foreach ($this->words($text) as $w) {
			foreach ($this->stems($w) as $s) {
				$counts[$s] = ($counts[$s] ?? 0) + 1;
			}
		}
		return $counts;
	}

	/**
	 * Letters and digits joined by punctuation, with a digit in it ("v1_2_6_6", "17.12.2026", "IMG_1234"),
	 * as index terms (1.2.6.9, Jo: "1_2_6_6" must find "fundus_v1_2_6_6.zip" quickly): the parts joined by
	 * "_", from every part on and from where letters and digits meet inside a part ("v1" → "1"), so the
	 * search finds a sequence by the start of a term. Only stretches with a separator, at most MAX_STEM.
	 *
	 * @return array<string,int> term => occurrences
	 */
	public function compounds(string $text): array {
		if ($text === '' || !preg_match('/\p{N}/u', $text)
			|| !preg_match_all('/[\p{L}\p{N}]+(?:[^\p{L}\p{N}\s]+[\p{L}\p{N}]+)+/u', mb_strtolower($text, 'UTF-8'), $m)) {
			return [];
		}
		$out = [];
		foreach ($m[0] as $c) {
			foreach (self::sequenceTerms($c) as $suf) {
				$out[$suf] = ($out[$suf] ?? 0) + 1;
			}
		}
		return $out;
	}

	/**
	 * The sequences of a text as written ("12,50", "v1.2.6.6", "0x4000_5400"), lower case – what compounds()
	 * makes its terms from (1.2.6.24, for the measurement in occ fundus:status --space).
	 * @return string[]
	 */
	public function rawSequences(string $text): array {
		if ($text === '' || !preg_match('/\p{N}/u', $text)
			|| !preg_match_all('/[\p{L}\p{N}]+(?:[^\p{L}\p{N}\s]+[\p{L}\p{N}]+)+/u', mb_strtolower($text, 'UTF-8'), $m)) {
			return [];
		}
		return array_values(array_filter($m[0], fn ($c) => preg_match('/\p{N}/u', $c) === 1));
	}

	/**
	 * The terms one sequence as written gives: its key ("v1_2_6_6") and its ends from each switch between
	 * letters and digits ("1_2_6_6", "2_6_6" …) that still hold a "_" and a digit. One door for compounds()
	 * and the measurement (1.2.6.24).
	 * @return string[]
	 */
	public static function sequenceTerms(string $c): array {
		if (!preg_match('/\p{N}/u', $c)) {
			return [];
		}
		$key = self::compoundKey($c);
		$out = [];
		foreach (self::compoundStarts($key) as $s) {
			$suf = mb_substr($key, $s, null, 'UTF-8');
			if (str_contains($suf, '_') && mb_strlen($suf, 'UTF-8') <= self::MAX_STEM && preg_match('/\p{N}/u', $suf)) {
				$out[] = $suf;
			}
		}
		return $out;
	}

	/**
	 * Sequence terms of running text at most (1.2.6.16): the most frequent ones of a document. 200 since
	 * 1.2.6.20 (2 000 before): on Jo's server ~100 entries per 500 – tables of amounts, addresses, figures –
	 * each gave the full 2 000, 150 s per step; an ordinary text has a handful.
	 */
	public const MAX_TEXT_COMPOUNDS = 200;

	/**
	 * The sequence terms of running text (body, metadata), by an allow-list since 1.2.6.28 (Jo, 18.12.2026:
	 * the word lists held 3.7 million sequence terms, ~1.2 GB of the database's memory, most of them figures
	 * nobody searches): only sequences indexSequence() accepts give terms; of those, two numbers alone are
	 * kept only as the whole sequence ("12_50" from "12,50", not "234_56" from "1.234,56"); and a document
	 * gives at most MAX_TEXT_COMPOUNDS, its most frequent ones. Everything else is still found – the search
	 * falls back to the single words and checks the exact spelling (SearchService::phraseCandidates).
	 *
	 * @return array<string,int> term => occurrences
	 */
	public function textCompounds(string $text): array {
		// encoded data first out (1.2.6.20: texts stored before 1.2.6.18 still hold it)
		$text = TextExtractor::stripBlobs($text);
		$out = [];
		foreach ($this->rawSequences($text) as $c) {
			if (!self::indexSequence($c)) {
				continue;
			}
			$key = self::compoundKey($c);
			foreach (self::sequenceTerms($c) as $t) {
				if ($t === $key || !preg_match('/^\p{N}+_\p{N}+$/u', $t)) {
					$out[$t] = ($out[$t] ?? 0) + 1;
				}
			}
		}
		if (count($out) > self::MAX_TEXT_COMPOUNDS) {
			// most frequent first, equal ones by the term (the same text always gives the same terms)
			uksort($out, fn ($a, $b) => ($out[$b] <=> $out[$a]) ?: strcmp((string)$a, (string)$b));
			$out = array_slice($out, 0, self::MAX_TEXT_COMPOUNDS, true);
		}
		return $out;
	}

	/**
	 * The sequence terms of names, folders, titles, tags and headings (1.2.6.28): as compounds(), without
	 * web-address pieces and garble – "Rechnung-FSHG-250912-55" keeps all its ends.
	 *
	 * @return array<string,int> term => occurrences
	 */
	public function nameCompounds(string $text): array {
		$out = [];
		foreach ($this->rawSequences($text) as $c) {
			if (self::isUrlPiece($c) || self::isGarble($c)) {
				continue;
			}
			foreach (self::sequenceTerms($c) as $t) {
				$out[$t] = ($out[$t] ?? 0) + 1;
			}
		}
		return $out;
	}

	/**
	 * The allow-list for sequences of running text (1.2.6.28, Jo, 18.12.2026). A sequence as written,
	 * lower case, gives terms only if it is one of:
	 * e-mail address; version or IP address ("v1.2.6.6", "server.example.com"); date ("17.12.2026", "2026-12-17",
	 * "12/17/2026"); time with seconds or timestamp ("10:30:15", "2026-12-17t10:30"); amount with two
	 * decimals ("19,90", "1.234,56", "19.90", "1,234.56"); hex number ("0x4000_5400"); a sequence joined by "_"
	 * ("img_1234", "lh_6lv464"); digits joined by "-", "/" or brackets (invoice, tax and phone numbers:
	 * "250912-55", "9116/802/00132", "49(0)89").
	 * Not on it: web-address pieces, garble, coordinates, a word joined to a number ("co2-bilanz"), codes of
	 * letters and digits with other separators ("a320-214"), other pairs ("3.4", "10:30", "12,5").
	 */
	public static function indexSequence(string $c): bool {
		if (self::isUrlPiece($c) || self::isGarble($c)) {
			return false;
		}
		$patterns = [
			'/^[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}.\-]+\.\p{L}{2,}$/u',          // e-mail address
			'/^v?\d+(\.\d+){2,}$/',                                          // version, IP, date with dots
			'/^\d{4}-\d{1,2}-\d{1,2}$/',                                       // ISO date
			'~^\d{1,2}/\d{1,2}/(\d{2}|\d{4})$~',                                // date with slashes
			'/^\d{1,2}:\d{2}:\d{2}([.,]\d+)?$/',                                // time with seconds
			'/^\d{4}-\d{2}-\d{2}t\d{2}:\d{2}(:\d{2}([.,]\d+)?)?(z|[+-]\d{2}:?\d{2})?$/', // timestamp
			'/^\d{1,3}(\.\d{3})+,\d{2}$/',                                     // 1.234,56
			'/^\d+[.,]\d{2}$/',                                                // 19,90 / 19.90
			'/^\d{1,3}(,\d{3})+\.\d{2}$/',                                     // 1,234.56
			'/^0x[0-9a-f_]+$/',                                                 // hex number
			'/^[\p{L}\p{N}]+(_[\p{L}\p{N}]+)+$/u',                               // joined by "_"
			'~^\d+([-/()]+\d+)+\)?$~',                                           // invoice, tax, phone numbers
		];
		foreach ($patterns as $re) {
			if (preg_match($re, $c)) {
				return true;
			}
		}
		return false;
	}

	/** A piece of a web address ("innovation.html#faq_2", "www.x24.de"). */
	private static function isUrlPiece(string $c): bool {
		return (bool)preg_match('~://|^www\.|\.(html?|php|aspx?|jsp)\b|[?&#=]~', $c);
	}

	/** Garble from binary files: odd characters, or a long piece switching between letters and digits 4+ times. */
	private static function isGarble(string $c): bool {
		if (preg_match('/[^\p{L}\p{N}._\-\/:,@%+()]/u', $c)) {
			return true;
		}
		foreach (preg_split('/[^\p{L}\p{N}]+/u', $c, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $p) {
			if (mb_strlen($p, 'UTF-8') >= 10 && preg_match_all('/\p{L}+|\p{N}+/u', $p) >= 5) {
				return true;
			}
		}
		return false;
	}

	/** "V1.2.6.6" → "v1_2_6_6": lower case, every run of other characters one "_". */
	public static function compoundKey(string $s): string {
		return implode('_', preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($s, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: []);
	}

	/** @return int[] character positions in a compound key where a term may start */
	private static function compoundStarts(string $key): array {
		$starts = [];
		$chars = preg_split('//u', $key, -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$prev = '';
		foreach ($chars as $i => $ch) {
			$kind = $ch === '_' ? '_' : (preg_match('/\p{N}/u', $ch) ? 'n' : 'l');
			if ($kind !== '_' && ($prev === '' || $prev === '_' || $prev !== $kind)) {
				$starts[] = $i;
			}
			$prev = $kind;
		}
		return array_slice($starts, -16);   // a very long sequence: its last stretches
	}

	/** Fallback when the Snowball stemmer is not bundled. */
	private function simpleStem(string $w): string {
		$len = mb_strlen($w, 'UTF-8');
		if ($len <= 5) {
			return $w;
		}
		foreach (['ungen', 'ung', 'en', 'er', 'es', 'em', 'e', 'n', 's'] as $suffix) {
			$sl = mb_strlen($suffix, 'UTF-8');
			if ($len - $sl >= 4 && mb_substr($w, -$sl, null, 'UTF-8') === $suffix) {
				return mb_substr($w, 0, $len - $sl, 'UTF-8');
			}
		}
		return $w;
	}
}
