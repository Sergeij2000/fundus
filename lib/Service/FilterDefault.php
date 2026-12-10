<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * The filter list and order a user saved as default (1.1.2.75, Jo): "Reset" brings it back, in the app and
 * on the Nextcloud page alike. Kept per user, so every device has the same. Only the filter itself –
 * kinds, folder, order, artist/album/title list, favourites – no search words, no dates.
 */
class FilterDefault {
	private const KEY = 'filter_default';
	private const SORTS = ['score', 'date', 'date_asc', 'name', 'name_desc', 'smart', 'ocr'];

	public function __construct(private IConfig $config) {
	}

	/** @return array<string,string>|null */
	public function get(string $uid): ?array {
		$j = json_decode($this->config->getUserValue($uid, 'fundus', self::KEY, ''), true);
		return is_array($j) ? $this->clean($j) : null;
	}

	/** @param array<string,mixed>|null $v null: forget it (Reset as built in) */
	public function set(string $uid, ?array $v): ?array {
		if ($v === null) {
			$this->config->deleteUserValue($uid, 'fundus', self::KEY);
			return null;
		}
		$c = $this->clean($v);
		$this->config->setUserValue($uid, 'fundus', self::KEY, (string)json_encode($c));
		return $c;
	}

	/** @param array<string,mixed> $v @return array<string,string> */
	private function clean(array $v): array {
		$s = fn ($k, $max) => mb_substr(trim((string)($v[$k] ?? '')), 0, $max);
		$sort = $s('sort', 20);
		return [
			'type' => (string)preg_replace('/[^a-z0-9,\-_]/i', '', $s('type', 300)),
			'folder' => $s('folder', 1000),
			'sort' => in_array($sort, self::SORTS, true) ? $sort : 'date',
			'afield' => (string)preg_replace('/[^a-z_]/i', '', $s('afield', 20)),
			'fav' => $s('fav', 10) === 'only' ? 'only' : '',
		];
	}
}
