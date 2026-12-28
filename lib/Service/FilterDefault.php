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

	/*
	 * Saved filters (1.1.2.82, Jo): besides the default, filter combinations under a name of the user's
	 * own – kinds, folder, period, order, list, favourites, and the search words if asked for. One list
	 * per user, the same on every device and on the Nextcloud page.
	 */
	private const PRESETS = 'filter_presets';
	private const MAX_PRESETS = 30;

	/*
	 * Three examples a user finds the first time (1.2.1.1, Jo) – once only: deleted ones do not come back,
	 * and a user who already saved filters of their own gets none.
	 */
	private const SEEDED = 'filter_presets_seeded';
	private const EXAMPLES = [
		['name' => 'Good Morning', 'type' => 'mail', 'span' => 'last:24h', 'sort' => 'date'],   // the mails of the last 24 hours
		['name' => 'Mucke', 'type' => 'audio', 'afield' => 'artist', 'sort' => 'name'],          // music only, by artist
		['name' => 'Favorite Clips', 'type' => 'pinned,clip', 'fav' => 'only', 'sort' => 'date'], // clips marked as favourites
	];

	/** @return list<array<string,string>> */
	public function presets(string $uid): array {
		$raw = $this->config->getUserValue($uid, 'fundus', self::PRESETS, '');
		if ($raw === '' && $this->config->getUserValue($uid, 'fundus', self::SEEDED, '') === '') {
			$this->config->setUserValue($uid, 'fundus', self::SEEDED, '1');
			return $this->setPresets($uid, self::EXAMPLES);
		}
		if ($raw !== '' && $this->config->getUserValue($uid, 'fundus', self::SEEDED, '') === '') {
			$this->config->setUserValue($uid, 'fundus', self::SEEDED, '1');   // filters of their own: no examples
		}
		$j = json_decode($raw, true);
		return is_array($j) ? $this->cleanList($j) : [];
	}

	/** @param array<mixed> $list the whole list, in its order @return list<array<string,string>> */
	public function setPresets(string $uid, array $list): array {
		$c = $this->cleanList($list);
		if ($c === []) {
			$this->config->deleteUserValue($uid, 'fundus', self::PRESETS);
		} else {
			$this->config->setUserValue($uid, 'fundus', self::PRESETS, (string)json_encode($c));
		}
		return $c;
	}

	/** @param array<mixed> $list @return list<array<string,string>> */
	private function cleanList(array $list): array {
		$out = [];
		$seen = [];
		foreach ($list as $v) {
			if (!is_array($v)) {
				continue;
			}
			$name = mb_substr(trim((string)preg_replace('/\s+/u', ' ', (string)($v['name'] ?? ''))), 0, 40);
			if ($name === '' || isset($seen[mb_strtolower($name)])) {
				continue;   // no name, or a name twice: the first one counts
			}
			$seen[mb_strtolower($name)] = true;
			$day = fn ($k) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($v[$k] ?? '')) ? (string)$v[$k] : '';
			$out[] = ['name' => $name] + $this->clean($v) + [
				'from' => $day('from'),
				'to' => $day('to'),
				// a period relative to now (1.1.8.22): stays relative when the filter is chosen again
				'span' => preg_match('/^(today|yesterday|week|month|year|range|last:\d{1,4}[hdw])$/', (string)($v['span'] ?? '')) ? (string)$v['span'] : '',
				'q' => mb_substr(trim((string)($v['q'] ?? '')), 0, 300),
			];
			if (count($out) >= self::MAX_PRESETS) {
				break;
			}
		}
		return $out;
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
