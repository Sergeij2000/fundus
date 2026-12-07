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
