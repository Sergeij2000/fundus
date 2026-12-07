<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Program files ("Code"): the file name endings MiniMark opens with syntax colours.
 *
 * The list is taken from the bundled MiniMark (its CODE_EXT and CODE_NAME in minimark/index.html),
 * so Fundus follows when MiniMark learns more languages. Endings with a viewer of their own stay
 * out: pictures (svg), web pages (html, htm), Markdown and plain text.
 */
class CodeTypes {

	/** Used when the bundled MiniMark cannot be read (the list of MiniMark 1.4.0.0; 1.4.0.1 brought many more). */
	private const FALLBACK = ['c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'hh', 'ino', 'cs', 'css', 'scss', 'less', 'go', 'java',
		'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'json', 'kt', 'kts', 'lua', 'm', 'mm', 'pl', 'pm', 'php', 'py', 'r', 'rb', 'rs',
		'sh', 'bash', 'zsh', 'sql', 'swift', 'vb', 'yaml', 'yml', 'ini', 'cfg', 'conf', 'toml', 'xml', 'plist', 'graphql', 'gql',
		'diff', 'patch', 'mk'];
	private const FALLBACK_NAMES = ['makefile', 'gnumakefile', 'dockerfile'];
	private const NOT_CODE = ['svg', 'html', 'htm', 'md', 'markdown', 'txt'];

	/** @var array{0: array<string,true>, 1: array<string,true>}|null endings, whole names */
	private static ?array $lists = null;

	/** @return array{0: array<string,true>, 1: array<string,true>} */
	private static function lists(): array {
		if (self::$lists !== null) {
			return self::$lists;
		}
		// MiniMark's page is 2 MB: read once per version, then from APCu (if there) – not per request
		$file = __DIR__ . '/../../minimark/index.html';
		$key = 'fundus_codetypes_' . (int)@filemtime($file);
		if (function_exists('apcu_fetch')) {
			$c = @apcu_fetch($key);
			if (is_array($c) && count($c) === 2) {
				return self::$lists = $c;
			}
		}
		$ext = self::FALLBACK;
		$names = self::FALLBACK_NAMES;
		$html = @file_get_contents($file);
		if (is_string($html)) {
			if (preg_match('/var CODE_EXT=\{(.*?)\};/s', $html, $m) && count($k = self::keys($m[1])) > 10) {
				$ext = $k;
			}
			if (preg_match('/var CODE_NAME=\{(.*?)\};/s', $html, $m) && ($k = self::keys($m[1])) !== []) {
				$names = $k;
			}
		}
		$ext = array_diff(array_map('strtolower', $ext), self::NOT_CODE);
		self::$lists = [array_fill_keys($ext, true), array_fill_keys(array_map('strtolower', $names), true)];
		if (function_exists('apcu_store')) {
			@apcu_store($key, self::$lists, 86400);
		}
		return self::$lists;
	}

	/**
	 * The keys of a JavaScript object literal like {c:'c','c++':'cpp',bash_profile:'bash'} – with and
	 * without quotes, with "+", "_", "." and "-" (MiniMark 1.4.0.1).
	 *
	 * @return string[]
	 */
	private static function keys(string $body): array {
		if (!preg_match_all("/(?:^|[,{\\s])(?:'([^']+)'|\"([^\"]+)\"|([A-Za-z0-9_+.\\-]+))\\s*:\\s*['\"]/", $body, $k, PREG_SET_ORDER | PREG_UNMATCHED_AS_NULL)) {
			return [];
		}
		return array_values(array_unique(array_map(fn ($x) => strtolower((string)($x[1] ?? $x[2] ?? $x[3] ?? '')), $k)));
	}

	/** Whether a file of this name is a program file. */
	public static function isCode(string $name): bool {
		[$ext, $names] = self::lists();
		$n = strtolower($name);
		if (isset($names[$n])) {
			return true;
		}
		$e = strtolower(pathinfo($n, PATHINFO_EXTENSION));
		return $e !== '' && isset($ext[$e]);
	}

	/** @return string[] the endings (without dot) */
	public static function extensions(): array {
		return array_keys(self::lists()[0]);
	}

	/** @return string[] whole file names without ending (Makefile …), lower case */
	public static function names(): array {
		return array_keys(self::lists()[1]);
	}

	/**
	 * Whether an index entry is a program file – the one rule for the list's kind "Code" and for
	 * the mark kept in the database (1.1.0.49): folders, pictures, videos and sound never are.
	 */
	public static function isCodeDoc(string $mime, string $name): bool {
		if ($mime === 'httpd/unix-directory' || preg_match('#^(image|video|audio)/#', $mime)) {
			return false;
		}
		return self::isCode($name);
	}

	/** Changes when the list of endings changes (a MiniMark that knows more languages). */
	public static function fingerprint(): string {
		[$ext, $names] = self::lists();
		$e = array_keys($ext);
		$n = array_keys($names);
		sort($e);
		sort($n);
		return md5(implode(',', $e) . '|' . implode(',', $n));
	}
}
