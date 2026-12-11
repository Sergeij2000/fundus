<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\AppInfo\Application;
use OCP\IConfig;

/**
 * Learning from the user's habits (1.1.9.3, Jo): "Best match" moves up what the user opens.
 *
 *  - opens: how often (and how lately) a file was opened – a file opened often ranks higher in
 *    every search it matches;
 *  - pairs: which files were opened after which search words – the next search with the same
 *    or nearly the same words ranks those files higher, so they come up together.
 *
 * Only opened files that were open for a few seconds count (the app and the page report them).
 * Everything fades: an open a quarter of a year ago counts half. The bonus only adds to the
 * score of files that match anyway (all words must still occur) and at most doubles it; the hits
 * with the words in name or title stay in front (SearchService::literalFirst). Invisible, per
 * user, kept in the user's Nextcloud settings (all devices); "Clear history" clears it too.
 */
class LearnService {

	private const KEY = 'learn';
	private const HALF = 91 * 86400;   // a quarter of a year: an old open counts half
	private const MAX_OPENS = 600;
	private const MAX_PAIRS = 300;
	private const MAX_PAIR_FILES = 20;

	public function __construct(
		private IConfig $config,
		private Tokenizer $tokenizer,
	) {
	}

	/** @return array{o: array<array-key, array{s: float, t: int}>, p: array<array-key, array<array-key, array{s: float, t: int}>>} */
	private function load(string $uid): array {
		$d = json_decode($this->config->getUserValue($uid, Application::APP_ID, self::KEY, ''), true);
		return [
			'o' => is_array($d['o'] ?? null) ? $d['o'] : [],
			'p' => is_array($d['p'] ?? null) ? $d['p'] : [],
		];
	}

	private function save(string $uid, array $d): void {
		$this->config->setUserValue($uid, Application::APP_ID, self::KEY, (string)json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
	}

	/** The value of an entry now: its count faded by its age. */
	private static function now(array $e, int $t): float {
		$age = max(0, $t - (int)($e['t'] ?? $t));
		return (float)($e['s'] ?? 0) * (0.5 ** ($age / self::HALF));
	}

	/** One more open of an entry, the older ones faded. */
	private static function bump(?array $e, int $t): array {
		return ['s' => round(($e === null ? 0.0 : self::now($e, $t)) + 1.0, 3), 't' => $t];
	}

	/** The search words as a key: their word stems, sorted ("HUK Versicherungsrechnungen" = "huk versicherungsrechnung"). */
	private function stems(string $q): array {
		$out = [];
		foreach ($this->tokenizer->words($q) as $w) {
			$out[$this->tokenizer->stem($w)] = true;
		}
		$s = array_keys($out);
		sort($s);
		return $s;
	}

	/** A file opened (for a few seconds) after the search $q (may be empty). */
	public function record(string $uid, int $fileId, string $q): void {
		if ($fileId <= 0) {
			return;
		}
		$t = time();
		$d = $this->load($uid);
		$id = (string)$fileId;
		$d['o'][$id] = self::bump($d['o'][$id] ?? null, $t);
		$st = $this->stems($q);
		if ($st !== []) {
			$k = implode(' ', $st);
			$files = $d['p'][$k] ?? [];
			$files[$id] = self::bump($files[$id] ?? null, $t);
			if (count($files) > self::MAX_PAIR_FILES) {
				uasort($files, fn ($a, $b) => self::now($b, $t) <=> self::now($a, $t));
				$files = array_slice($files, 0, self::MAX_PAIR_FILES, true);
			}
			unset($d['p'][$k]);
			$d['p'] = [$k => $files] + $d['p'];   // the newest first: the oldest go when there are too many
		}
		// too many: what counts least now goes
		if (count($d['o']) > self::MAX_OPENS) {
			uasort($d['o'], fn ($a, $b) => self::now($b, $t) <=> self::now($a, $t));
			$d['o'] = array_slice($d['o'], 0, self::MAX_OPENS, true);
		}
		if (count($d['p']) > self::MAX_PAIRS) {
			$d['p'] = array_slice($d['p'], 0, self::MAX_PAIRS, true);
		}
		$this->save($uid, $d);
	}

	/**
	 * The factor for each file the user's habits lift for the search $q: 1 = nothing learnt,
	 * at most 2. Opened often: up to +0.5; opened after (nearly) the same words: up to +1.
	 * @return array<int, float> file id → factor (> 1 only)
	 */
	public function factors(string $uid, string $q): array {
		$d = $this->load($uid);
		if ($d['o'] === [] && $d['p'] === []) {
			return [];
		}
		$t = time();
		$bonus = [];
		foreach ($d['o'] as $id => $e) {
			$v = self::now($e, $t);
			if ($v >= 0.5) {
				// 1 open: +0.1, 3: +0.2, 7: +0.3 … at most +0.5
				$bonus[(int)$id] = min(0.5, 0.1 * log(1 + $v, 2));
			}
		}
		$qs = $this->stems($q);
		if ($qs !== []) {
			foreach ($d['p'] as $k => $files) {
				$ks = explode(' ', (string)$k);
				$both = count(array_intersect($qs, $ks));
				if ($both === 0) {
					continue;
				}
				// the same words: 1; nearly the same ("HUK Rechnung" – "HUK Rechnung 2024"): less; under half shared: nothing
				$share = $both / count(array_unique(array_merge($qs, $ks)));
				if ($share < 0.5) {
					continue;
				}
				foreach ((array)$files as $id => $e) {
					$v = self::now((array)$e, $t);
					if ($v >= 0.3) {
						// 1 open after these words: +0.5, 2: +0.8, 3 and more: +1
						$b = $share * min(1.0, 0.5 * log(1 + $v, 2));
						$bonus[(int)$id] = min(1.0, ($bonus[(int)$id] ?? 0) + $b);
					}
				}
			}
		}
		$out = [];
		foreach ($bonus as $id => $b) {
			if ($b > 0.001) {
				$out[$id] = 1 + min(1.0, $b);
			}
		}
		return $out;
	}

	/** Everything learnt goes ("Clear history"). */
	public function clear(string $uid): void {
		$this->config->deleteUserValue($uid, Application::APP_ID, self::KEY);
	}
}
