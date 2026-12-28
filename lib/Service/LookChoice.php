<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * How Fundus looks (light or dark, and the theme), as last chosen in the app – for the window of Fundus+ (1.3.3.24, Jo: Fundus
 * was set to "Fundus", the bookmarklet's window came in "Apple"). The app keeps its look in the browser (js/theme.js), and every
 * browser has a store of its own: the app was Safari's, the bookmarklet runs in Chrome; on the iPhone the app on the home screen
 * and Safari are apart as well. So the choice is told to the server too, and the page of Fundus+ gets it with it.
 *
 * Kept per kind of device, not one for all: an iPad may look different from the Mac. The app itself never reads it – a browser
 * nobody has chosen anything in stays automatic.
 */
class LookChoice {
	private const KEY = 'look';
	private const SYSTEMS = ['mac', 'ios', 'android', 'windows', 'other'];
	private const THEMES = ['auto', 'light', 'dark'];
	private const DESIGNS = ['auto', 'fundus', 'nextcloud', 'apple', 'android', 'windows'];

	public function __construct(private IConfig $config) {
	}

	/** @return array<string,array{theme:string,design:string}> */
	public function all(string $uid): array {
		$j = json_decode($this->config->getUserValue($uid, 'fundus', self::KEY, ''), true);
		$out = [];
		foreach (self::SYSTEMS as $s) {
			if (is_array($j[$s] ?? null) && ($c = self::clean($j[$s])) !== null) {
				$out[$s] = $c;
			}
		}
		return $out;
	}

	/** $first: chosen before the server knew of it – only where nothing is known yet, a later choice is never undone. */
	public function set(string $uid, string $system, array $look, bool $first = false): bool {
		$c = self::clean($look);
		$all = $this->all($uid);
		if ($c === null || !in_array($system, self::SYSTEMS, true) || ($first && isset($all[$system]))) {
			return false;
		}
		$all[$system] = $c;
		$this->config->setUserValue($uid, 'fundus', self::KEY, (string)json_encode($all));
		return true;
	}

	private static function clean(array $v): ?array {
		$t = $v['theme'] ?? '';
		$d = $v['design'] ?? '';
		return in_array($t, self::THEMES, true) && in_array($d, self::DESIGNS, true) ? ['theme' => $t, 'design' => $d] : null;
	}
}
