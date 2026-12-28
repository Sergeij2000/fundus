<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The Markdown of a clip: one file per clip with front matter (as Obsidian and Joplin do it).
 * No Nextcloud dependencies, so it can be tested on its own.
 *
 *   ---
 *   title: "…"
 *   source: "https://…"
 *   author: "…"
 *   created: 2026-11-26T15:30
 *   tags: [a, b]
 *   fundus: clip          ← marks the file as a clip (list: preview, filter "Clip")
 *   image: "Bilder/x.jpg" ← first image, for the preview
 *   ---
 *   # Title
 *   *Note* / > marked text / content
 *
 * Links to images are relative (Bilder/…), so they work when the folder is shared, synced or
 * opened in Obsidian or MiniMark on the Mac.
 */
class ClipMarkdown {

	public const KINDS = ['note', 'link', 'clip', 'page', 'full', 'doc'];

	/** Folder / file name the user typed → safe name, or '' if nothing usable is left. */
	public static function cleanName(string $name, int $max = 120): string {
		$name = preg_replace('/[\x00-\x1F\x7F\/\\\\:*?"<>|]+/u', ' ', $name) ?? '';
		$name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
		$name = trim(ltrim($name, '.'));   // no hidden folders/files, no "." or ".."
		$name = rtrim($name, ' .');
		if (mb_strlen($name) > $max) {
			$name = rtrim(mb_substr($name, 0, $max), ' .');
		}
		return $name;
	}

	/** File name for a saved web page, from its title. */
	public static function pageFileName(string $title): string {
		$n = self::cleanName($title, 80);
		return ($n === '' ? 'Seite' : $n) . '.md';
	}

	/** "name.ext" → "name (2).ext" … until $exists says no. */
	public static function freeName(string $name, callable $exists): string {
		if (!$exists($name)) {
			return $name;
		}
		$dot = strrpos($name, '.');
		$base = $dot > 0 ? substr($name, 0, $dot) : $name;
		$ext = $dot > 0 ? substr($name, $dot) : '';
		// "Name (1).pdf", "Name (2).pdf" … as macOS keeps both (1.2.6.43, Jo)
		for ($i = 1; $i < 1000; $i++) {
			$try = $base . ' (' . $i . ')' . $ext;
			if (!$exists($try)) {
				return $try;
			}
		}
		return $base . ' (' . uniqid() . ')' . $ext;
	}

	/** Relative path from folder $fromDir to $to (both relative to the user's files, with or without leading /). */
	public static function relPath(string $fromDir, string $to): string {
		$a = array_values(array_filter(explode('/', $fromDir), fn ($s) => $s !== ''));
		$b = array_values(array_filter(explode('/', $to), fn ($s) => $s !== ''));
		$i = 0;
		while ($i < count($a) && $i < count($b) - 1 && $a[$i] === $b[$i]) {
			$i++;
		}
		return str_repeat('../', count($a) - $i) . implode('/', array_slice($b, $i));
	}

	/**
	 * Link target in Markdown: characters that would end or confuse the link are encoded,
	 * everything else (umlauts too) stays readable.
	 */
	public static function target(string $path): string {
		return strtr($path, [
			'%' => '%25', ' ' => '%20', '(' => '%28', ')' => '%29', '<' => '%3C', '>' => '%3E',
			'[' => '%5B', ']' => '%5D', '#' => '%23', '?' => '%3F', "\t" => '%09',
		]);
	}

	/** Text inside [ ] of a link, or a heading: one line, brackets escaped. */
	public static function inline(string $s): string {
		$s = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
		return strtr($s, ['\\' => '\\\\', '[' => '\\[', ']' => '\\]']);
	}

	public static function link(string $text, string $target): string {
		return '[' . self::inline($text) . '](' . self::target($target) . ')';
	}

	/**
	 * A link to a web page (1.2.4.31): its address as it is – "?", "#" and "%" belong to it (target() is
	 * for file paths and made "?x=1" into "%3Fx=1", a page not found); only what ends a Markdown link
	 * is encoded.
	 */
	public static function webLink(string $text, string $url): string {
		return '[' . self::inline($text) . '](' . self::webTarget($url) . ')';
	}

	/** A web address as a Markdown link target (see webLink). */
	public static function webTarget(string $url): string {
		return strtr($url, [' ' => '%20', '(' => '%28', ')' => '%29', '<' => '%3C', '>' => '%3E']);
	}

	/** Host of a web address for the source link ("www." dropped). */
	public static function host(string $url): string {
		$h = (string)parse_url($url, PHP_URL_HOST);
		return preg_replace('/^www\./i', '', $h) ?: $url;
	}

	/** Text as a block quote (every line, empty lines kept as ">"). */
	public static function quote(string $text): string {
		$lines = preg_split('/\r\n|\r|\n/', trim($text)) ?: [];
		// "7. Januar" is a date, no list item (see MENUS, SERIES AND DATES in PageConverter.php, 1.3.5.4)
		return implode("\n", array_map(fn ($l) => rtrim('> ' . preg_replace('/^(\s*\d{1,9})([.)])(?=\s)/u', '$1\\\\$2', rtrim($l))), $lines));
	}

	/** Free text (note): line endings unified, outer blank lines away. */
	public static function text(string $text): string {
		return trim(preg_replace('/\r\n|\r/', "\n", $text) ?? '');
	}

	/** Line breaks as typed stay line breaks in Markdown (two spaces at the end of the line). */
	public static function breaks(string $text): string {
		return preg_replace('/(\S)[ \t]*\n(?=[ \t]*\S)/u', "$1  \n", $text) ?? $text;
	}

	/**
	 * Text nobody wrote as Markdown (a mail, 1.3.5.17) so that it shows as it was typed: "-- " above a signature is no heading,
	 * "#4711" none, "7. Januar" no list, *stars* stay stars. Quoted lines (">") stay quotes, "- " stays a list, web addresses whole.
	 * $flowed: format=flowed (RFC 3676) – a space at the end of a line means the line goes on.
	 */
	public static function literal(string $text, bool $flowed = false): string {
		$lines = preg_split('/\r\n|\r|\n/', trim($text, "\r\n")) ?: [];
		if ($flowed) {
			$out = [];
			$open = null;   // the quote depth of the line that goes on
			foreach ($lines as $l) {
				preg_match('/^((?:>[ ]?)*)(.*)$/su', $l, $m);
				$depth = substr_count($m[1] ?? '', '>');
				$rest = preg_replace('/^ (?=[ >]|From )/', '', $m[2] ?? '') ?? '';
				if ($open === $depth && $out !== []) {
					$out[count($out) - 1] .= $rest;
				} else {
					$out[] = ($depth ? str_repeat('>', $depth) . ' ' : '') . $rest;
				}
				$open = $rest !== '-- ' && str_ends_with($rest, ' ') ? $depth : null;
			}
			$lines = $out;
		}
		$lines = array_map(function (string $l): string {
			preg_match('/^(\s*(?:>[ ]?)*)(.*)$/su', $l, $m);
			$rest = trim($m[2] ?? $l);
			$parts = preg_split('#(https?://[^\s<>]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)#u', $rest, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$rest];
			foreach ($parts as $i => $p) {
				if ($i % 2 === 0) {
					$parts[$i] = preg_replace('/([\\\\`*_\[\]<|~])/u', '\\\\$1', $p) ?? $p;
				}
			}
			$rest = implode('', $parts);
			$rest = preg_replace('/^\\\\\*(?=\s)/u', '-', $rest) ?? $rest;                 // "* item"
			$rest = preg_replace('/^([#=+]|-(?=-|$))/u', '\\\\$1', $rest) ?? $rest;          // heading, line below a heading, rule
			$rest = preg_replace('/^(\d{1,9})([.)])(?=\s|$)/u', '$1\\\\$2', $rest) ?? $rest;
			return trim(str_replace(' ', '', $m[1] ?? '')) . (trim($m[1] ?? '') !== '' ? ' ' : '') . $rest;
		}, $lines);
		// the end of a quote is said by an empty line, else what follows belongs to it
		$out = [];
		foreach ($lines as $l) {
			if ($out !== [] && str_starts_with((string)end($out), '>') && !str_starts_with($l, '>') && $l !== '') {
				$out[] = '';
			}
			$out[] = rtrim($l);
		}
		return self::breaks(preg_replace("/\n{3,}/", "\n\n", trim(implode("\n", $out))) ?? '');
	}

	/**
	 * One Markdown line as plain text (for a title): heading/quote/list marks, emphasis, code
	 * marks and links ([text](target) → text) away; escaped characters unescaped.
	 */
	public static function plainLine(string $line): string {
		$s = trim(preg_replace('/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)+/u', '', $line) ?? $line);
		$s = preg_replace('/!?\[([^\]]*)\]\([^)]*\)/u', '$1', $s) ?? $s;
		$s = preg_replace('/(\*\*|__|~~|==)(.+?)\1/u', '$2', $s) ?? $s;
		$s = preg_replace('/(?<![\w*])[*_](\S(?:.*?\S)?)[*_](?![\w*])/u', '$1', $s) ?? $s;
		$s = preg_replace('/`([^`]*)`/u', '$1', $s) ?? $s;
		$s = preg_replace('/<[^>]+>/u', '', $s) ?? $s;
		$s = preg_replace('/\\\\([\\\\`*_{}\[\]()#+\-.!>|~])/u', '$1', $s) ?? $s;
		return trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
	}

	/**
	 * A Markdown text's own front matter (MiniMark writes its document properties there, e.g. a font
	 * size): [lines without our own keys, text after it]. Without one: [[], text].
	 */
	public static function splitFront(string $md): array {
		// Also with trailing spaces on the lines (MiniMark may write hard line breaks "  " there) and blank lines before
		if (!preg_match('/^\x{FEFF}?\s*---[ \t]*\n(.*?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/su', $md, $m)) {
			return [[], $md];
		}
		$own = ['title', 'source', 'author', 'created', 'tags', 'fundus', 'image'];
		$keep = [];
		$skip = false;   // the indented lines below one of our own keys go with it
		foreach (explode("\n", $m[1]) as $line) {
			if (preg_match('/^([A-Za-z0-9_-]+)\s*:/', $line, $k)) {
				$skip = in_array(strtolower($k[1]), $own, true);
			}
			if (!$skip && trim($line) !== '') {
				$keep[] = rtrim($line);
			}
		}
		return [$keep, (string)substr($md, strlen($m[0]))];
	}

	/** Short title from the first line of a text. */
	public static function titleFrom(string $text, int $max = 70): string {
		$first = trim((string)strtok(self::text($text), "\n"));
		$first = trim(preg_replace('/^[#>*\-\s]+/u', '', $first) ?? '');
		if (mb_strlen($first) > $max) {
			$cut = mb_substr($first, 0, $max);
			$sp = mb_strrpos($cut, ' ');
			$first = ($sp !== false && $sp > $max / 2 ? mb_substr($cut, 0, $sp) : $cut) . ' …';
		}
		return $first;
	}

	/** "a, b; #c" → ['a', 'b', 'c'] (also an array). */
	public static function tags(string|array $in): array {
		$list = is_array($in) ? $in : (preg_split('/[,;\n]+/u', $in) ?: []);
		$out = [];
		foreach ($list as $t) {
			$t = trim(preg_replace('/\s+/u', ' ', (string)$t) ?? '', " \t#\"'");
			if ($t !== '' && !in_array(mb_strtolower($t), array_map('mb_strtolower', $out), true)) {
				$out[] = mb_substr($t, 0, 60);
			}
		}
		return $out;
	}

	/** A value in the front matter: quoted, so ":" "#" and the like do no harm. */
	public static function yaml(string $v): string {
		$v = trim(preg_replace('/\s+/u', ' ', $v) ?? '');
		return '"' . strtr($v, ['\\' => '\\\\', '"' => '\\"']) . '"';
	}

	/**
	 * The whole clip file.
	 *   $m: title, source, author, created, tags (list), image (relative path, optional),
	 *       sourceLink (true: the source as a link under the heading)
	 *   $note: the user's own note; $quote: marked text; $body: the page as Markdown (or link text)
	 */
	public static function document(array $m, string $note, string $quote, string $body, string $noteLabel = 'Note'): string {
		$fm = ['---', 'title: ' . self::yaml((string)$m['title'])];
		if (!empty($m['source'])) {
			$fm[] = 'source: ' . self::yaml((string)$m['source']);
		}
		if (!empty($m['author'])) {
			$fm[] = 'author: ' . self::yaml((string)$m['author']);
		}
		$fm[] = 'created: ' . $m['created'];
		$tags = $m['tags'] ?? [];
		$fm[] = 'tags: [' . implode(', ', array_map([self::class, 'yaml'], $tags)) . ']';
		$fm[] = 'fundus: clip';
		if (!empty($m['image'])) {
			$fm[] = 'image: ' . self::yaml((string)$m['image']);
		}
		// further lines kept as they came (a note written in MiniMark: its document properties)
		foreach ((array)($m['extra'] ?? []) as $line) {
			$fm[] = (string)$line;
		}
		$fm[] = '---';
		// the document's own main heading stands further down (a converted document, 1.2.3.5): none on top
		$out = implode("\n", $fm) . "\n" . (empty($m['ownHeading']) ? "\n# " . self::inline((string)$m['title']) . "\n" : '');
		// a clipped web page: the link to it right under the heading (1.2.4.31, Jo) – one click back to the
		// page, also in MiniMark, Obsidian or a shared copy, where the header is not shown
		if (!empty($m['sourceLink']) && !empty($m['source'])) {
			$out .= "\n" . self::webLink((string)$m['source'], (string)$m['source']) . "\n";
		}
		$note = self::text($note);
		if ($note !== '') {
			$out .= "\n**" . self::inline($noteLabel) . ":** " . self::breaks($note) . "\n";
		}
		$quote = self::text($quote);
		if ($quote !== '') {
			$out .= "\n" . self::breaks(self::quote($quote)) . "\n";
		}
		$body = trim($body);
		if ($body !== '') {
			$out .= "\n" . $body . "\n";
		}
		return $out;
	}

	/** First image link in Markdown (relative paths only – for the preview). */
	public static function firstImage(string $md): string {
		if (preg_match_all('/!\[[^\]]*\]\(([^)\s]+)/', $md, $m)) {
			foreach ($m[1] as $src) {
				if (!preg_match('#^[a-z][a-z0-9+.-]*:#i', $src)) {
					return $src;
				}
			}
		}
		return '';
	}
}
