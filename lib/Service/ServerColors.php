<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The accent colour of this Nextcloud for the design "Nextcloud" (1.3.3.20): what the administrator – or the user in the
 * appearance settings – has chosen, light and dark, as Nextcloud itself works it out (readable text on it included).
 *
 * Asked from Nextcloud's own theme classes, not worked out again here: Fundus as an app is a page without Nextcloud
 * around it, so its style sheets are not there – and loading them would change the other designs too, because some
 * of Fundus' dialogs use Nextcloud's names where there are any. These classes are no public interface: whatever goes wrong
 * (another Nextcloud, theming switched off), css() is empty and the style sheet falls back to Nextcloud's own blue.
 */
class ServerColors {
	private const NAMES = [
		'el' => '--color-primary-element',
		'elt' => '--color-primary-element-text',
		'soft' => '--color-primary-light',
		'softt' => '--color-primary-light-text',
	];

	/** ":root{--nc-l-el:#00679e;…}" – l light, d dark; el-rgb: the same as "0, 103, 158" for a breath of it */
	public static function css(): string {
		$out = '';
		foreach (['l' => 'LightTheme', 'd' => 'DarkTheme'] as $look => $class) {
			try {
				$vars = \OCP\Server::get('OCA\\Theming\\Themes\\' . $class)->getCSSVariables();
			} catch (\Throwable $e) {
				continue;
			}
			foreach (self::NAMES as $short => $name) {
				$v = strtolower(trim((string)($vars[$name] ?? '')));
				if (!preg_match('/^#[0-9a-f]{6}$/', $v)) {
					continue;   // only plain colours – this goes into the page as it is
				}
				$out .= '--nc-' . $look . '-' . $short . ':' . $v . ';';
				if ($short === 'el') {
					$out .= '--nc-' . $look . '-rgb:' . implode(', ', array_map('hexdec', str_split(substr($v, 1), 2))) . ';';
				}
			}
		}
		return $out === '' ? '' : ':root{' . $out . '}';
	}
}
