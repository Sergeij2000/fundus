<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

/**
 * The small icons in front of the groups of the settings pages (1.2.7.39, Jo: grouped on a toned ground as in
 * Chrome) – outline icons drawn in the text colour, so they follow light and dark.
 */
class Icons {
	private static function svg(string $paths): string {
		return '<svg class="fundus-group-ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $paths . '</svg>';
	}

	/** Filing: binders */
	public static function filing(): string {
		return self::svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 21h12a2 2 0 0 0 2-2v-8"/>');
	}

	/** AI: sparkles */
	public static function ai(): string {
		return self::svg('<path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>');
	}

	/** Collecting: inbox */
	public static function collect(): string {
		return self::svg('<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z"/>');
	}

	/** Service and storage: server */
	public static function service(): string {
		return self::svg('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>');
	}

	/** The private area (1.2.7.86): a lock */
	public static function privacy(): string {
		return self::svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
	}

	/** Photos and music */
	public static function media(): string {
		return self::svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>');
	}

	/** What Fundus reads (1.3.3.18): a page under a magnifier */
	public static function reading(): string {
		return self::svg('<path d="M12 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l4 4v3"/><path d="M14 3v4h4"/><circle cx="16" cy="16" r="3.5"/><path d="M18.6 18.6L21 21"/>');
	}
}
