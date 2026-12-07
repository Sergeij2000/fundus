<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The bookmarklet's code and the iPhone/iPad shortcut "Fundus+" made from it. No Nextcloud
 * classes: tools/make_shortcut.php uses this on the Mac too (the update script signs the result).
 */
class Shortcut {
	/**
	 * Version of the bookmarklet's code: a short fingerprint of what actually runs (without
	 * comments and line breaks – a changed comment is no new version). The bookmarklet and the
	 * shortcut send it along: the collect page tells only when an installed one is outdated.
	 */
	public static function version(string $file): string {
		return substr(sha1(self::code($file)), 0, 10);
	}

	/** js/bookmarklet.js without comments and line breaks, sending to $target. */
	public static function source(string $file, string $target): string {
		return str_replace(['__URL__', '__VER__'], [$target, self::version($file)], self::code($file));
	}

	/** What the shortcut asks when it is added on the iPhone, pre-filled (Jo: not a real Fundus server). */
	public const ASK_DEFAULT = 'https://';

	/** Marks the place of the asked address in the shortcut's JavaScript (see plist()). */
	private const SLOT = "\u{FFFC}";

	/**
	 * The bookmarklet's code for the shortcut: one shortcut for every server. The receiving address
	 * comes from the Nextcloud address asked once when the shortcut is added (import question) –
	 * cleaned of spaces and a trailing slash, https:// added when missing.
	 */
	public static function shortcutSource(string $file): string {
		// (an address with a photo key from 1.0.4.48–57 still works: that part goes)
		$expr = "(function(b){b=String(b).trim().replace(/#.*$/,'').replace(/\\/index\\.php\\/apps\\/fundus\\/k\\/.*$/,'').replace(/\\/+$/,'');"
			. "return (/^https?:\\/\\//i.test(b)?b:'https://'+b)+'/index.php/apps/fundus/collect/in';})('" . self::SLOT . "')";
		return str_replace(["'__URL__'", '__VER__'], [$expr, self::version($file)], self::code($file));
	}

	private static function code(string $file): string {
		$src = (string)@file_get_contents($file);
		$src = preg_replace('#/\*.*?\*/#s', '', $src) ?? '';
		// Whole-line // comments too: on one line they would swallow all code after them
		$src = preg_replace('#^[ \t]*//[^\n]*$#m', '', $src) ?? '';
		return trim(preg_replace('/\s*\n\s*/', '', $src) ?? '');
	}

	/**
	 * The shortcut as an unsigned property list: share menu of Safari; a text action with the
	 * Nextcloud address (asked when the shortcut is added, pre-filled with ASK_DEFAULT), then
	 * "Run JavaScript on web page" with $js (from shortcutSource(): the address goes in at its
	 * slot). iOS takes it only signed ("shortcuts sign" on a Mac).
	 */
	public static function plist(string $js, string $comment = '', string $question = 'Your Nextcloud address / Adresse deiner Nextcloud'): string {
		$x = fn (string $t) => htmlspecialchars($t, ENT_XML1 | ENT_QUOTES, 'UTF-8');
		$uuid = 'F0D05000-0000-4000-8000-00000000C0DE';
		$textIndex = $comment !== '' ? 1 : 0;
		// the slot's place counts in UTF-16 units, as the Shortcuts app counts
		$at = strpos($js, self::SLOT);
		$range = $at === false ? '' : '{' . (int)(strlen((string)mb_convert_encoding(substr($js, 0, $at), 'UTF-16LE', 'UTF-8')) / 2) . ', 1}';
		$jsValue = $range === ''
			? '<string>' . $x($js) . '</string>'
			: '<dict><key>Value</key><dict><key>string</key><string>' . $x($js) . '</string>'
				. '<key>attachmentsByRange</key><dict><key>' . $range . '</key><dict>'
				. '<key>OutputName</key><string>Text</string><key>OutputUUID</key><string>' . $uuid . '</string>'
				. '<key>Type</key><string>ActionOutput</string></dict></dict></dict>'
				. '<key>WFSerializationType</key><string>WFTextTokenString</string></dict>';
		return '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
			. '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">' . "\n"
			. '<plist version="1.0"><dict>'
			. '<key>WFWorkflowClientVersion</key><string>2302.0.4</string>'
			. '<key>WFWorkflowMinimumClientVersion</key><integer>900</integer>'
			. '<key>WFWorkflowMinimumClientVersionString</key><string>900</string>'
			. '<key>WFWorkflowIcon</key><dict><key>WFWorkflowIconStartColor</key><integer>4251333119</integer>'
			. '<key>WFWorkflowIconGlyphNumber</key><integer>59511</integer></dict>'
			. '<key>WFWorkflowTypes</key><array><string>ActionExtension</string></array>'
			. '<key>WFWorkflowInputContentItemClasses</key><array><string>WFSafariWebPageContentItem</string></array>'
			. '<key>WFWorkflowOutputContentItemClasses</key><array/>'
			. '<key>WFWorkflowHasShortcutInputVariables</key><true/>'
			. '<key>WFWorkflowHasOutputFallback</key><false/>'
			. '<key>WFWorkflowImportQuestions</key><array><dict>'
			. '<key>ActionIndex</key><integer>' . $textIndex . '</integer>'
			. '<key>Category</key><string>Parameter</string>'
			. '<key>DefaultValue</key><string>' . $x(self::ASK_DEFAULT) . '</string>'
			. '<key>ParameterKey</key><string>WFTextActionText</string>'
			. '<key>Text</key><string>' . $x($question) . '</string>'
			. '</dict></array>'
			. '<key>WFQuickActionSurfaces</key><array/>'
			. '<key>WFWorkflowActions</key><array>'
			// a comment first: shown when adding and opening the shortcut (name, version, server)
			. ($comment !== '' ? '<dict><key>WFWorkflowActionIdentifier</key><string>is.workflow.actions.comment</string>'
				. '<key>WFWorkflowActionParameters</key><dict><key>WFCommentActionText</key><string>' . $x($comment) . '</string></dict></dict>' : '')
			// the Nextcloud address (the import question fills it in)
			. '<dict><key>WFWorkflowActionIdentifier</key><string>is.workflow.actions.gettext</string>'
			. '<key>WFWorkflowActionParameters</key><dict><key>UUID</key><string>' . $uuid . '</string>'
			. '<key>WFTextActionText</key><string>' . $x(self::ASK_DEFAULT) . '</string></dict></dict>'
			. '<dict>'
			. '<key>WFWorkflowActionIdentifier</key><string>is.workflow.actions.runjavascriptonwebpage</string>'
			. '<key>WFWorkflowActionParameters</key><dict>'
			. '<key>WFInput</key><dict><key>Value</key><dict><key>Type</key><string>ExtensionInput</string></dict>'
			. '<key>WFSerializationType</key><string>WFTextTokenAttachment</string></dict>'
			. '<key>WFJavaScript</key>' . $jsValue
			. '</dict></dict></array>'
			. '</dict></plist>' . "\n";
	}

	/** Fingerprint of the extension's code (its files and the bookmarklet's code). */
	public static function extensionVersion(string $appPath): string {
		$all = self::code($appPath . '/js/bookmarklet.js');
		foreach (self::EXT_FILES as $f) {
			$all .= "\n" . (string)@file_get_contents($appPath . '/extension/' . $f);
		}
		return substr(sha1($all), 0, 10);
	}

	// the texts in Chrome's language (German or English, _locales/), as the Fundus page and app do
	private const EXT_FILES = ['manifest.json', 'background.js', 'hook.js', 'send.html', 'send.js',
		'_locales/en/messages.json', '_locales/de/messages.json'];

	/**
	 * The Chrome extension "Fundus+" as a zip (folder extension/ with this server's
	 * addresses and the bookmarklet's code filled in). '' when PHP cannot write zip files.
	 */
	public static function extensionZip(string $appPath, string $target, string $version): string {
		if (!class_exists(\ZipArchive::class)) {
			return '';
		}
		$parts = parse_url($target);
		$origin = ($parts['scheme'] ?? 'https') . '://' . ($parts['host'] ?? '') . (isset($parts['port']) ? ':' . $parts['port'] : '');
		// Chrome takes up to four numbers, each below 65536
		$ver = implode('.', array_slice(array_map(fn ($n) => (string)min(65535, (int)$n), explode('.', $version)), 0, 4));
		$xv = self::extensionVersion($appPath);
		$fill = fn (string $t) => str_replace(['__URL__', '__ORIGIN__', '__HOST__', '__VERSION__', '__XV__'], [$target, $origin, (string)($parts['host'] ?? ''), $ver, $xv], $t);
		$tmp = tempnam(sys_get_temp_dir(), 'fundus-ext');
		$zip = new \ZipArchive();
		if ($tmp === false || $zip->open($tmp, \ZipArchive::OVERWRITE) !== true) {
			return '';
		}
		$dir = $appPath . '/extension/';
		foreach (self::EXT_FILES as $f) {
			$zip->addFromString('fundus-extension/' . $f, $fill((string)@file_get_contents($dir . $f)));
		}
		$zip->addFromString('fundus-extension/bookmarklet.js', self::source($appPath . '/js/bookmarklet.js', $target));
		$zip->addFile($appPath . '/img/pwa/icon-192.png', 'fundus-extension/icon.png');
		$zip->close();
		$data = (string)@file_get_contents($tmp);
		@unlink($tmp);
		return $data;
	}
}
