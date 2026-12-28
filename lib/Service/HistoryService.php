<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\AppInfo\Application;
use OCP\IConfig;

/**
 * Search history per user: the search terms only (filters stay as they are when one is picked
 * again). Kept in the user's Nextcloud settings, so it is the same on every device (app and web
 * page). Newest first; the same term again moves to the top instead of appearing twice.
 */
class HistoryService {

	public const MAX = 30;
	private const KEY = 'search_history';

	public function __construct(
		private IConfig $config,
	) {
	}

	/** @return list<array{q:string,t:int}> */
	public function get(string $uid): array {
		$list = json_decode($this->config->getUserValue($uid, Application::APP_ID, self::KEY, '[]'), true);
		if (!is_array($list)) {
			return [];
		}
		$out = [];
		foreach ($list as $e) {
			if (is_array($e) && isset($e['q']) && is_string($e['q']) && trim($e['q']) !== '') {
				$out[] = ['q' => trim($e['q']), 't' => (int)($e['t'] ?? 0)];
			}
		}
		return $out;
	}

	public function add(string $uid, string $q): array {
		$q = mb_substr(trim($q), 0, 300);
		if ($q === '') {
			return $this->get($uid);
		}
		$key = self::key($q);
		$list = array_values(array_filter($this->get($uid), fn ($x) => self::key($x['q']) !== $key));
		array_unshift($list, ['q' => $q, 't' => time()]);
		return $this->put($uid, array_slice($list, 0, self::MAX));
	}

	/** Removes one term, or all of them ($q === null). */
	public function remove(string $uid, ?string $q): array {
		if ($q === null) {
			return $this->put($uid, []);
		}
		$key = self::key($q);
		return $this->put($uid, array_values(array_filter($this->get($uid), fn ($x) => self::key($x['q']) !== $key)));
	}

	private function put(string $uid, array $list): array {
		$this->config->setUserValue($uid, Application::APP_ID, self::KEY, json_encode($list, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
		return $list;
	}

	/** Same term: case and spacing ignored. */
	private static function key(string $q): string {
		return mb_strtolower(preg_replace('/\s+/u', ' ', trim($q)) ?? $q);
	}
}
