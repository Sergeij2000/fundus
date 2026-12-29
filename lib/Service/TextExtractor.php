<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Reads text and metadata from a local file. Pure PHP, no Nextcloud
 * dependencies, so it can be tested on its own.
 *
 * Result keys:
 *   kind    'text' | 'markdown' | 'office' | 'html' | 'mail' | 'pdf' | 'image' | 'none'
 *   status  'ok' | 'nameonly' | 'failed'
 *   title   ?string
 *   tags    string[]   (Markdown front matter)
 *   text    string     (body text)
 *   meta    string     (metadata as searchable text, e.g. EXIF, mail headers)
 *   note    ?string    (why content was skipped)
 */
class TextExtractor {

	/** Max characters kept per file. */
	public const MAX_CHARS = 1000000;

	/** Size limits in bytes per kind. */
	private const LIMITS = [
		'text' => 20 * 1024 * 1024,
		'markdown' => 500 * 1024 * 1024,   // read in pieces, embedded pictures dropped on the way
		'html' => 20 * 1024 * 1024,
		'mail' => 30 * 1024 * 1024,
		'office' => 60 * 1024 * 1024,
		'pdf' => 40 * 1024 * 1024,
		'image' => 80 * 1024 * 1024,
		'audio' => PHP_INT_MAX,   // only the tags are read (AudioTags), never the sound
	];

	private const OFFICE_MIMES = [
		'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
		'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'xlsx',
		'application/vnd.openxmlformats-officedocument.presentationml.presentation' => 'pptx',
		'application/vnd.oasis.opendocument.text' => 'odf',
		'application/vnd.oasis.opendocument.spreadsheet' => 'odf',
		'application/vnd.oasis.opendocument.presentation' => 'odf',
	];

	/** Which kind of extraction a file gets, by MIME type and extension. */
	public function kindFor(string $mime, string $name): string {
		$ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		if ($ext === 'md' || $ext === 'markdown' || $mime === 'text/markdown') {
			return 'markdown';
		}
		if (isset(self::OFFICE_MIMES[$mime]) || in_array($ext, ['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'], true)) {
			return 'office';
		}
		if ($mime === 'application/pdf' || $ext === 'pdf') {
			return 'pdf';
		}
		if ($mime === 'text/html' || $ext === 'html' || $ext === 'htm') {
			return 'html';
		}
		if ($mime === 'message/rfc822' || $ext === 'eml') {
			return 'mail';
		}
		// music: title, artist, album and year from its tags (1.1.0.66)
		if (AudioTags::isAudio($mime, $name)) {
			return 'audio';
		}
		// program files (CodeTypes, the endings MiniMark colours): their text, as plain text –
		// also those Nextcloud gives no text/… type (.swift, .go, .ts …)
		if (!str_starts_with($mime, 'image/') && !str_starts_with($mime, 'video/') && !str_starts_with($mime, 'audio/')
			&& CodeTypes::isCode($name)) {
			return 'text';
		}
		if (in_array($mime, ['image/jpeg', 'image/tiff', 'image/heic', 'image/heif'], true)
			|| in_array($ext, ['jpg', 'jpeg', 'tif', 'tiff', 'heic'], true)) {
			return 'image';
		}
		if (str_starts_with($mime, 'text/')
			|| in_array($ext, ['txt', 'csv', 'tsv', 'log', 'json', 'xml', 'ini', 'yml', 'yaml'], true)) {
			return 'text';
		}
		return 'none';
	}

	public function sizeLimit(string $kind): int {
		return self::LIMITS[$kind] ?? 0;
	}

	public function pdfAvailable(): bool {
		return class_exists('\Smalot\PdfParser\Parser');
	}

	public function exifAvailable(): bool {
		return function_exists('exif_read_data');
	}

	public function zipAvailable(): bool {
		return class_exists('\ZipArchive');
	}

	/**
	 * @return array{kind:string,status:string,title:?string,tags:string[],text:string,meta:string,note:?string}
	 */
	public function extract(string $path, string $mime, string $name): array {
		$kind = $this->kindFor($mime, $name);
		$res = ['kind' => $kind, 'status' => 'ok', 'title' => null, 'tags' => [], 'text' => '', 'meta' => '', 'note' => null];
		if ($kind === 'none') {
			// Nothing to read (video, archive, …): name and folders are the full index.
			return $res;
		}
		try {
			switch ($kind) {
				case 'text':
					$res['text'] = $this->readText($path);
					break;
				case 'markdown':
					$res = array_merge($res, $this->markdown($this->readMarkdown($path)));
					break;
				case 'html':
					$res = array_merge($res, $this->html($this->readText($path)));
					break;
				case 'mail':
					$res = array_merge($res, $this->mail((string)file_get_contents($path)));
					break;
				case 'office':
					if (!$this->zipAvailable()) {
						return $this->skip($res, 'zip extension missing');
					}
					$res = array_merge($res, $this->office($path, $name));
					break;
				case 'pdf':
					if (!$this->pdfAvailable()) {
						return $this->skip($res, 'pdf library not installed');
					}
					$res = array_merge($res, $this->pdf($path));
					break;
				case 'audio':
					$res = array_merge($res, $this->audio($path));
					break;
				case 'image':
					if (!$this->exifAvailable()) {
						return $this->skip($res, 'exif extension missing');
					}
					$res['meta'] = $this->exif($path);
					break;
			}
		} catch (\Throwable $e) {
			$res['status'] = 'failed';
			$res['note'] = mb_substr($e->getMessage(), 0, 200);
			$res['text'] = '';
		}
		$res['text'] = $this->clean($res['text']);
		$res['meta'] = $this->clean($res['meta']);
		return $res;
	}

	/**
	 * A music file: its tags in five slots (AudioTags::line: searchable, and "Title", "Artist", "Album"
	 * in the filter look into one of them), and whether it carries a cover (list preview).
	 */
	private function audio(string $path): array {
		$h = fopen($path, 'rb');
		if ($h === false) {
			throw new \RuntimeException('cannot read file');
		}
		try {
			$t = AudioTags::read($h, false);
		} finally {
			fclose($h);
		}
		$filled = array_filter([$t['title'], $t['artist'], $t['album'], $t['albumartist'], $t['year']], fn ($v) => $v !== null && $v !== '');
		return ['text' => $filled === [] ? '' : AudioTags::line($t), 'cover' => $t['hasCover']];
	}

	private function skip(array $res, string $note): array {
		$res['status'] = 'nameonly';
		$res['note'] = $note;
		return $res;
	}

	/**
	 * Markdown may carry images embedded as text (clips: "data:image/jpeg;base64,…", several MB each;
	 * a converted magazine 24 MB in all). They are no words: the file is read in pieces and the
	 * picture data dropped on the way, so the text after them is read too and memory stays small.
	 * Before 1.0.4.37 such a clip over 20 MB was "too large to read" and not shown as a clip.
	 */
	private function readMarkdown(string $path): string {
		$h = fopen($path, 'rb');
		if ($h === false) {
			return '';
		}
		$out = '';
		$carry = '';
		$inData = false;
		$re = '~data:[a-z]+/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]*+~i';
		while (strlen($out) < self::MAX_CHARS * 2) {
			$chunk = fread($h, 1024 * 1024);
			$eof = $chunk === false || $chunk === '' || feof($h);
			$buf = $carry . (string)$chunk;
			$carry = '';
			if ($inData) {
				// the rest of a picture that began in the piece before
				$skip = strspn($buf, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/= \t\r\n");
				$buf = substr($buf, $skip);
				if ($buf === '' && !$eof) {
					continue;
				}
				$inData = false;
			}
			// a picture reaching the end of the piece goes on in the next one
			if (!$eof && preg_match('~data:[a-z]+/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]*+\z~i', $buf) === 1) {
				$inData = true;
			}
			$buf = preg_replace($re, '', $buf) ?? $buf;
			if (!$eof && !$inData) {
				// keep the last bytes back: they may be the start of "data:image/…" cut in two
				$carry = substr($buf, -64);
				$buf = (string)substr($buf, 0, -64);
			}
			$out .= $buf;
			if ($eof) {
				break;
			}
		}
		fclose($h);
		if (strlen($out) > self::MAX_CHARS * 2) {
			$out = substr($out, 0, self::MAX_CHARS * 2);
		}
		return $this->toUtf8($out);
	}

	private function readText(string $path): string {
		$s = (string)file_get_contents($path, false, null, 0, self::MAX_CHARS * 2);
		// a text file with something else behind it (an installer script with its archive): only the
		// text part – the archive's bytes only gave nonsense words (as MiniMark 1.4.0.4 stops there too)
		$nul = strpos($s, "\0");
		if ($nul !== false) {
			$s = substr($s, 0, $nul);
		}
		return $this->toUtf8($s);
	}

	private function toUtf8(string $s): string {
		if (str_starts_with($s, "\xEF\xBB\xBF")) {
			$s = substr($s, 3);
		}
		if (!mb_check_encoding($s, 'UTF-8')) {
			// Convert only the bytes that are not valid UTF-8. Before 1.0.0.71 one stray byte made
			// the WHOLE text count as Windows-1252, and every correct umlaut, € or » became "Ã–",
			// "â‚¬", "Â»" (PDF texts are UTF-8 with the odd broken byte).
			$s = (string)preg_replace_callback(self::UTF8_OR_BYTE, static function (array $m): string {
				return isset($m[1]) && $m[1] !== '' ? mb_convert_encoding($m[1], 'UTF-8', 'Windows-1252') : $m[0];
			}, $s);
		}
		return $s;
	}

	/** A valid UTF-8 run or sequence – or (group 1) a single byte that is not. */
	private const UTF8_OR_BYTE = '/[\x00-\x7F]+|[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]'
		. '|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xED[\x80-\x9F][\x80-\xBF]|\xF0[\x90-\xBF][\x80-\xBF]{2}'
		. '|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2}|(.)/s';

	/**
	 * Encoded data in a text (1.2.6.18, Jo: an invoice JSON with its logo and PDF as base64 gave 68 000 random
	 * "words"): data:…;base64,… addresses, runs of at least 200 base64 characters without a space, and blocks
	 * of 3 or more lines of 60+ base64 characters (mail, PEM). The same limits as MiniMark 1.4.4.12 uses to
	 * fold them. Each block becomes one space.
	 */
	public static function stripBlobs(string $s): string {
		if (strlen($s) < 180) {
			return $s;
		}
		$s = preg_replace('~data:[\w.+/-]+;base64,[A-Za-z0-9+/=\s]*~', ' ', $s) ?? $s;
		$s = preg_replace('~(?:^[ \t]*[A-Za-z0-9+/]{60,}={0,2}[ \t]*\r?$\n?){3,}~m', ' ', $s) ?? $s;
		// a long run counts only with digits, capitals and small letters in it – as encoded data has, unlike a
		// long path or address made of words and slashes
		return preg_replace_callback('~(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{200,}={0,2}~',
			static fn (array $m): string => preg_match('/\d/', $m[0]) && preg_match('/[A-Z]/', $m[0]) && preg_match('/[a-z]/', $m[0]) ? ' ' : $m[0],
			$s) ?? $s;
	}

	/** Whether a text holds encoded data that stripBlobs() takes out (for the one-off clean-up, 1.2.6.18). */
	public static function hasBlobs(string $s): bool {
		return strlen($s) >= 180 && self::stripBlobs($s) !== $s;
	}

	private function clean(string $s): string {
		$s = str_replace("\0", '', $s);
		$s = self::stripBlobs($s);   // encoded data: no words in it (1.2.6.18)
		$s = preg_replace('/[ \t\x{00A0}]+/u', ' ', $s) ?? $s;
		$s = preg_replace('/\s*\n\s*\n\s*/u', "\n\n", $s) ?? $s;
		$s = trim($s);
		if (mb_strlen($s, 'UTF-8') > self::MAX_CHARS) {
			$s = mb_substr($s, 0, self::MAX_CHARS, 'UTF-8');
		}
		return $s;
	}

	// ---------------------------------------------------------------- Markdown

	/** Front matter (title, tags, date) plus body. */
	public function markdown(string $s): array {
		$title = null;
		$tags = [];
		$meta = '';
		$body = $s;
		$clip = false;
		$image = '';
		if (preg_match('/\A---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(\r?\n|\z)/s', $s, $m)) {
			$body = substr($s, strlen($m[0]));
			$fm = $this->parseFrontMatter($m[1]);
			if (isset($fm['title']) && is_string($fm['title'])) {
				$title = $fm['title'];
			}
			// A clip made by "Collect" (fundus: clip)
			$clip = ($fm['fundus'] ?? '') === 'clip';
			foreach (['tags', 'tag', 'keywords'] as $k) {
				if (isset($fm[$k])) {
					$tags = array_merge($tags, is_array($fm[$k]) ? $fm[$k] : preg_split('/\s*,\s*/', (string)$fm[$k]));
				}
			}
			foreach ($fm as $k => $v) {
				if (!in_array($k, ['title', 'tags', 'tag', 'keywords', 'fundus', 'image'], true)) {
					$meta .= $k . ': ' . (is_array($v) ? implode(', ', $v) : $v) . "\n";
				}
			}
		}
		// Clip preview: '@' when the clip carries a picture itself – embedded (its data were taken out
		// before, the link is empty now) or a file next to it; the first one counts. Only a clip
		// without any picture of its own takes the first one that stayed on the web (the server
		// could not convert it, e.g. WebP) – its address, the browser shows it.
		$srcs = $clip ? self::imageSources($body) : [];
		if ($srcs !== []) {
			$web = '';
			foreach ($srcs as $t) {
				if ($t === '' || stripos($t, 'data:image') === 0 || !preg_match('#^[a-z][a-z0-9+.-]*:#i', $t)) {
					$image = '@';
					break;
				}
				if ($web === '' && preg_match('#^https?://#i', $t) && strlen($t) <= 1000) {
					$web = $t;
				}
			}
			if ($image === '' && $web !== '') {
				$image = $web;
			}
		}
		if ($title === null && preg_match('/^#\s+(.+)$/m', $body, $h)) {
			$title = trim($h[1]);
		}
		$tags = array_values(array_unique(array_filter(array_map(
			fn ($t) => trim((string)$t, " \t\"'#"), $tags), fn ($t) => $t !== '')));
		// All headings (outside code blocks): they weigh more in the index
		$headings = [];
		$fence = false;
		foreach (preg_split('/\r?\n/', $body) ?: [] as $line) {
			if (preg_match('/^\s{0,3}(```|~~~)/', $line)) {
				$fence = !$fence;
			} elseif (!$fence && preg_match('/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/', $line, $hm)) {
				$headings[] = preg_replace('/\[([^\]]*)\]\([^)]*\)/', '$1', $hm[1]) ?? $hm[1];
			}
		}
		// A clip's own link to its page under the heading (1.2.4.31): the address is in the header already –
		// not again at the start of the list's text piece
		if ($clip && isset($fm['source']) && is_string($fm['source']) && $fm['source'] !== '') {
			$body = preg_replace('/^\[[^\]\n]*\]\(' . preg_quote(\OCA\Fundus\Service\ClipMarkdown::webTarget($fm['source']), '/') . '\)[ \t]*\r?\n/m', '', $body, 1) ?? $body;
		}
		// A bare address as Markdown writes it, "<https://…>" (MiniMark on saving a clip): the address alone – the marks stood in
		// the list's text piece and came along when it was copied (1.3.5.5, Jo; test tests/server/page_series.php)
		if ($clip && isset($fm['source']) && is_string($fm['source']) && $fm['source'] !== '') {
			$body = preg_replace('/^<' . preg_quote($fm['source'], '/') . '>[ \t]*\r?\n/m', '', $body, 1) ?? $body;   // its own link, as above
		}
		$body = preg_replace('/<((?:https?:\/\/|mailto:)[^<>\s]+)>/i', '$1', $body) ?? $body;
		// Strip Markdown syntax that adds noise; keep link text and URLs.
		// Pictures → their description only (embedded ones arrive with the data already taken out: "![x]()")
		$text = preg_replace_callback('/!\[([^\]\n]*)\]\([^)\n]*\)/', fn ($m) => ' ' . self::altText($m[1]) . ' ', $body) ?? $body;
		// HTML in Markdown (MiniMark writes sized pictures as <img …>, centred parts as <div align>): pictures → their
		// description, every other tag goes; the text between the tags stays (clip list showed "<img src="" …>", 1.0.4.20)
		$text = preg_replace_callback('/<img\b[^>]*>/i', fn ($m) => ' ' . (preg_match('/\balt\s*=\s*(?:"([^"]*)"|\'([^\']*)\')/i', $m[0], $a)
			? self::altText(($a[1] ?? '') !== '' ? $a[1] : ($a[2] ?? '')) : '') . ' ', $text) ?? $text;
		$text = preg_replace('/<!--.*?-->|<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/is', ' ', $text) ?? $text;
		if (isset($fm['mail'])) {   // a mail's attachments: the name is said already, its "%20" form is no word (1.3.5.17)
			$text = preg_replace('/\[([^\]]*)\]\((?![a-z][a-z0-9+.-]*:)[^)\n]*\)/i', '$1', $text) ?? $text;
		}
		$text = preg_replace('/\[([^\]]*)\]\(([^)\s]*)[^)]*\)/', '$1 $2', $text) ?? $text;
		$text = preg_replace('/^[#>\-*+|\s]+/m', '', $text) ?? $text;
		$text = str_replace(['**', '__', '`', '~~'], ' ', $text);
		$text = preg_replace('/\\\\([!-\/:-@\[-`{-~])/', '$1', $text) ?? $text;   // "7\. Januar", "\|": the mark only guards the sign (1.3.5.4)
		return ['title' => $title, 'tags' => $tags, 'text' => $text, 'meta' => $meta, 'headings' => implode("\n", $headings),
			'clip' => $clip, 'image' => $image];
	}

	/**
	 * The pictures of a Markdown text in the order they appear: "![…](address)" and "<img src=…>"
	 * (MiniMark writes a picture with a set width as HTML). Embedded data stay as they are (or empty
	 * when they were taken out before). Shared with the list preview (CollectService::thumb).
	 *
	 * @return list<string>
	 */
	public static function imageSources(string $md): array {
		if (!preg_match_all('/!\[[^\]\n]*\]\(\s*<?(data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=\s]++|[^)\s>]*)'
			. '|<img\b[^>]*?\ssrc\s*=\s*(?:"([^"]*+)"|\'([^\']*+)\')/i', $md, $m, PREG_SET_ORDER)) {
			return [];
		}
		$out = [];
		foreach ($m as $x) {
			$out[] = trim(($x[1] ?? '') !== '' ? $x[1] : (($x[2] ?? '') !== '' ? $x[2] : ($x[3] ?? '')));
		}
		return $out;
	}

	/**
	 * A picture's description for the index: entities and Markdown escapes resolved. A single word
	 * with a digit or a file ending ("12A3456_001", "foto.jpg") is a file name, not a description.
	 */
	private static function altText(string $alt): string {
		$alt = trim(html_entity_decode(preg_replace('/\\\\([\\\\`*_{}\[\]()#+\-.!])/', '$1', $alt) ?? $alt, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
		if ($alt !== '' && !preg_match('/\s/u', $alt) && preg_match('/\d|\.[a-z0-9]{2,4}$/i', $alt)) {
			return '';
		}
		return $alt;
	}

	/** Minimal YAML subset: "key: value", "key: [a, b]", and "- item" lists. */
	/**
	 * A YAML value as text: "…" with its escapes (\" \\ \n …) undone, '…' with '' as ', else as it is.
	 */
	public static function scalar(string $v): string {
		$v = trim($v);
		if (strlen($v) >= 2 && $v[0] === '"' && str_ends_with($v, '"')) {
			return preg_replace_callback('/\\\\(u[0-9a-fA-F]{4}|.)/u', function ($m) {
				if ($m[1][0] === 'u' && strlen($m[1]) === 5) {
					return mb_chr(hexdec(substr($m[1], 1)), 'UTF-8');
				}
				return ['n' => "\n", 't' => "\t", 'r' => "\r", '0' => '', '/' => '/', ' ' => ' '][$m[1]] ?? $m[1];
			}, substr($v, 1, -1)) ?? substr($v, 1, -1);
		}
		if (strlen($v) >= 2 && $v[0] === "'" && str_ends_with($v, "'")) {
			return str_replace("''", "'", substr($v, 1, -1));
		}
		return trim($v, "\"'");
	}

	private function parseFrontMatter(string $yaml): array {
		$out = [];
		$current = null;
		foreach (preg_split('/\r?\n/', $yaml) as $line) {
			if (preg_match('/^\s+-\s*(.+)$/', $line, $m) || preg_match('/^-\s*(.+)$/', $line, $m)) {
				if ($current !== null) {
					if (!is_array($out[$current])) {
						$out[$current] = [];
					}
					$out[$current][] = self::scalar($m[1]);
				}
				continue;
			}
			if (preg_match('/^([A-Za-z0-9_\-]+)\s*:\s*(.*)$/', $line, $m)) {
				$key = strtolower($m[1]);
				$val = trim($m[2]);
				$current = $key;
				if ($val === '') {
					$out[$key] = [];
				} elseif (preg_match('/^\[(.*)\]$/', $val, $a)) {
					$out[$key] = array_map(fn ($x) => self::scalar($x), explode(',', $a[1]));
				} else {
					$out[$key] = self::scalar($val);
				}
			}
		}
		return $out;
	}

	// ------------------------------------------------------------------- HTML

	public function html(string $s): array {
		$title = null;
		if (preg_match('/<title[^>]*>(.*?)<\/title>/is', $s, $m)) {
			$title = trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
		}
		return ['title' => $title ?: null, 'text' => $this->htmlToText($s)];
	}

	private function htmlToText(string $s): string {
		$s = preg_replace('/<(script|style|head|noscript)[^>]*>.*?<\/\1>/is', ' ', $s) ?? $s;
		$s = preg_replace('/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/i', "\n", $s) ?? $s;
		$s = strip_tags($s);
		return html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
	}

	// ------------------------------------------------------------------- Mail

	public function mail(string $raw): array {
		[$head, $body] = $this->splitHeaderBody($raw);
		$headers = $this->parseHeaders($head);
		$subject = isset($headers['subject']) ? $this->decodeHeader($headers['subject']) : null;
		$meta = '';
		foreach (['from', 'to', 'cc', 'date'] as $h) {
			if (isset($headers[$h])) {
				$meta .= ucfirst($h) . ': ' . $this->decodeHeader($headers[$h]) . "\n";
			}
		}
		$text = $this->mailBody($headers, $body, 0);
		return ['title' => $subject, 'text' => $text, 'meta' => $meta];
	}

	private function splitHeaderBody(string $raw): array {
		$parts = preg_split('/\r?\n\r?\n/', $raw, 2);
		return [$parts[0] ?? '', $parts[1] ?? ''];
	}

	/** @return array<string,string> lower-case header name => raw value */
	private function parseHeaders(string $head): array {
		$head = preg_replace('/\r?\n[ \t]+/', ' ', $head) ?? $head; // unfold
		$out = [];
		foreach (preg_split('/\r?\n/', $head) as $line) {
			if (preg_match('/^([A-Za-z0-9\-]+):\s*(.*)$/', $line, $m)) {
				$k = strtolower($m[1]);
				if (!isset($out[$k])) {
					$out[$k] = $m[2];
				}
			}
		}
		return $out;
	}

	private function decodeHeader(string $v): string {
		if (function_exists('iconv_mime_decode')) {
			$d = @iconv_mime_decode($v, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
			if ($d !== false) {
				return $d;
			}
		}
		return mb_decode_mimeheader($v);
	}

	private function mailBody(array $headers, string $body, int $depth): string {
		$ctype = strtolower($headers['content-type'] ?? 'text/plain');
		if ($depth < 5 && str_starts_with($ctype, 'multipart/')
			&& preg_match('/boundary="?([^";]+)"?/i', $headers['content-type'] ?? '', $b)) {
			$plain = '';
			$html = '';
			foreach (explode('--' . $b[1], $body) as $part) {
				$part = ltrim($part, "\r\n");
				if ($part === '' || str_starts_with($part, '--')) {
					continue;
				}
				[$ph, $pb] = $this->splitHeaderBody($part);
				$pheaders = $this->parseHeaders($ph);
				$pt = strtolower($pheaders['content-type'] ?? 'text/plain');
				if (str_contains(strtolower($pheaders['content-disposition'] ?? ''), 'attachment')) {
					continue;
				}
				if (str_starts_with($pt, 'multipart/')) {
					$plain .= $this->mailBody($pheaders, $pb, $depth + 1) . "\n";
				} elseif (str_starts_with($pt, 'text/plain')) {
					$plain .= $this->decodePart($pheaders, $pb) . "\n";
				} elseif (str_starts_with($pt, 'text/html')) {
					$html .= $this->htmlToText($this->decodePart($pheaders, $pb)) . "\n";
				}
			}
			return trim($plain) !== '' ? $plain : $html;
		}
		$text = $this->decodePart($headers, $body);
		return str_starts_with($ctype, 'text/html') ? $this->htmlToText($text) : $text;
	}

	private function decodePart(array $headers, string $body): string {
		$enc = strtolower(trim($headers['content-transfer-encoding'] ?? ''));
		if ($enc === 'base64') {
			$body = (string)base64_decode(preg_replace('/\s+/', '', $body) ?? '', false);
		} elseif ($enc === 'quoted-printable') {
			$body = quoted_printable_decode($body);
		}
		$charset = 'UTF-8';
		if (preg_match('/charset="?([^";\s]+)"?/i', $headers['content-type'] ?? '', $c)) {
			$charset = strtoupper($c[1]);
		}
		if ($charset !== 'UTF-8') {
			$conv = @mb_convert_encoding($body, 'UTF-8', $charset);
			if (is_string($conv)) {
				$body = $conv;
			}
		}
		return $this->toUtf8($body);
	}

	// ----------------------------------------------------------------- Office

	public function office(string $path, string $name): array {
		$zip = new \ZipArchive();
		if ($zip->open($path, defined('ZipArchive::RDONLY') ? \ZipArchive::RDONLY : 0) !== true) {
			throw new \RuntimeException('cannot open archive');
		}
		$ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		$entries = [];
		$titleXml = null;
		if ($zip->locateName('content.xml') !== false) {        // OpenDocument
			$entries = ['content.xml'];
			$titleXml = $zip->getFromName('meta.xml') ?: null;
		} elseif ($zip->locateName('word/document.xml') !== false) {
			$entries = ['word/document.xml'];
			for ($i = 0; $i < $zip->numFiles; $i++) {
				$n = $zip->getNameIndex($i);
				if (preg_match('#^word/(header|footer|footnotes)\d*\.xml$#', (string)$n)) {
					$entries[] = $n;
				}
			}
		} elseif ($zip->locateName('xl/sharedStrings.xml') !== false || $ext === 'xlsx') {
			$entries = ['xl/sharedStrings.xml'];
			for ($i = 0; $i < $zip->numFiles; $i++) {
				$n = (string)$zip->getNameIndex($i);
				if (preg_match('#^xl/worksheets/sheet\d+\.xml$#', $n)) {
					$entries[] = $n; // inline strings
				}
			}
		} else {
			$slides = [];
			for ($i = 0; $i < $zip->numFiles; $i++) {
				$n = (string)$zip->getNameIndex($i);
				if (preg_match('#^ppt/(slides/slide|notesSlides/notesSlide)(\d+)\.xml$#', $n, $m)) {
					$slides[$n] = (int)$m[2] + ($m[1] === 'slides/slide' ? 0 : 100000);
				}
			}
			asort($slides);
			$entries = array_keys($slides);
		}
		if ($titleXml === null) {
			$titleXml = $zip->getFromName('docProps/core.xml') ?: null;
		}
		$text = '';
		$budget = self::MAX_CHARS * 4;
		foreach ($entries as $e) {
			$xml = $zip->getFromName($e);
			if ($xml === false) {
				continue;
			}
			if (str_contains($e, 'worksheets/')) {
				// Only inline strings; values are numbers and add little.
				if (!preg_match_all('/<is>(.*?)<\/is>/s', $xml, $mm)) {
					continue;
				}
				$xml = implode("\n", $mm[1]);
			}
			$text .= $this->xmlToText($xml) . "\n";
			if (strlen($text) > $budget) {
				break;
			}
		}
		$zip->close();
		$title = null;
		if ($titleXml !== null && preg_match('/<dc:title>(.*?)<\/dc:title>/s', $titleXml, $t)) {
			$title = trim(html_entity_decode(strip_tags($t[1]), ENT_QUOTES | ENT_XML1, 'UTF-8')) ?: null;
		}
		return ['title' => TitleFilter::useful($title), 'text' => $text];
	}

	private function xmlToText(string $xml): string {
		$xml = preg_replace('/<(w:tab|text:tab|text:s)\b[^>]*\/>/', ' ', $xml) ?? $xml;
		$xml = preg_replace('/<\/(w:p|a:p|text:p|text:h|si|is|table:table-cell)>/', "\n", $xml) ?? $xml;
		$xml = preg_replace('/<(w:br|text:line-break)\b[^>]*\/>/', "\n", $xml) ?? $xml;
		// Runs (<w:t>, <a:t>) may split a word, so no separator is added between them.
		$text = strip_tags($xml);
		return html_entity_decode($text, ENT_QUOTES | ENT_XML1, 'UTF-8');
	}

	// -------------------------------------------------------------------- PDF

	public function pdf(string $path): array {
		// without the empty bytes that fonts with codes of two bytes leave between the letters – clean() drops them later anyway. Judged with
		// them in it, half as many spaces were counted and a sound scan went to the OCR again (1.3.6.22)
		$once = function (bool $plain) use ($path): array {
			$r = $this->pdfOnce($path, $plain);
			return ['text' => str_replace("\0", '', $r['text'])] + $r;
		};
		$r = $once(false);
		// nonsense instead of the text on the pages: other ways are tried, at the worst it is marked (TextSound, 1.3.6.20)
		$r['text'] = TextSound::best($r['text'], fn (): string => $once(true)['text']);
		$r['broken'] = TextSound::marked($r['text']);
		return $r;
	}

	private function pdfOnce(string $path, bool $plain = false): array {
		// From cron/occ: in a process of its own, so a PDF that needs too much memory cannot
		// take the whole run down with it (see lib/Pdf/pdf_text.php).
		if (PHP_SAPI === 'cli' && function_exists('proc_open') && PHP_BINARY !== '') {
			try {
				return $this->pdfIsolated($path, $plain);
			} catch (\RuntimeException $e) {
				if ($e->getCode() === self::PDF_TOO_HEAVY) {
					throw $e;   // too much memory or time: not readable – and not again in here
				}
				// The separate process could not do it for another reason (e.g. it could not
				// start properly): read it here, as before 1.0.0.68 – never mark a PDF unreadable
				// only because of the helper process.
			}
		}
		require_once __DIR__ . '/../Pdf/pdf_font_fix.php';   // same repair as in the PDF process (lib/Pdf since 1.2.3.36: tools/ is not in the store package)
		$GLOBALS['FUNDUS_PDF_PLAIN'] = $plain;
		if (PdfDecryptor::isEncrypted($path)) {
			$copy = $this->tempPath();
			try {
				(new PdfDecryptor())->decrypt($path, $copy);
				return $this->pdfParse($copy);
			} finally {
				@unlink($copy);
			}
		}
		return $this->pdfParse($path);
	}

	private function tempPath(): string {
		return (string)tempnam(sys_get_temp_dir(), 'fundus_pdf_');
	}

	private function pdfParse(string $path): array {
		$config = null;
		if (class_exists('\Smalot\PdfParser\Config')) {
			$config = new \Smalot\PdfParser\Config();
			if (method_exists($config, 'setRetainImageContent')) {
				$config->setRetainImageContent(false);
			}
			if (method_exists($config, 'setDecodeMemoryLimit')) {
				$config->setDecodeMemoryLimit(64 * 1024 * 1024);
			}
		}
		$parser = $config !== null ? new \Smalot\PdfParser\Parser([], $config) : new \Smalot\PdfParser\Parser();
		// a damaged table of object positions: read from a repaired copy (1.2.4.18, as lib/Pdf/pdf_text.php)
		[$pdf, $text] = PdfXrefRepair::read(static function (string $p) use ($parser): array {
			$pdf = $parser->parseFile($p);
			return [$pdf, PdfFormText::complete($pdf, (string)$pdf->getText())];   // with an OCR layer in a form (1.1.1.80)
		}, $path);
		$title = null;
		$meta = '';
		try {
			$details = $pdf->getDetails();
			if (!empty($details['Title']) && is_string($details['Title'])) {
				$title = trim($details['Title']) ?: null;
			}
			foreach (['Author', 'Subject', 'Keywords'] as $k) {
				if (!empty($details[$k]) && is_string($details[$k])) {
					$meta .= $k . ': ' . $details[$k] . "\n";
				}
			}
		} catch (\Throwable $e) {
		}
		$pages = 0;
		try {
			$pages = count($pdf->getPages());   // OCR: little text per page means a scan (1.1.1.71)
		} catch (\Throwable $e) {
		}
		return ['title' => TitleFilter::useful($title), 'text' => $this->toUtf8((string)$text), 'meta' => $meta, 'pages' => $pages];
	}

	private const PDF_TIMEOUT = 90;          // seconds per PDF
	private const PDF_MEMORY = '768M';       // memory for the PDF process

	public const PDF_TOO_HEAVY = 1;
	private const PDF_PROCESS_FAILED = 2;

	private function pdfIsolated(string $path, bool $plain = false): array {
		// Same PHP settings as this process (the Nextcloud snap starts PHP with "-c <its config>";
		// without it the helper would miss extensions the PDF library needs).
		$cmd = [PHP_BINARY];
		$ini = php_ini_loaded_file();
		if (is_string($ini) && $ini !== '') {
			$cmd[] = '-c';
			$cmd[] = $ini;
		}
		$env = null;
		$scanned = php_ini_scanned_files();
		if (is_string($scanned) && $scanned !== '' && getenv('PHP_INI_SCAN_DIR') === false) {
			$first = trim(explode(',', $scanned)[0]);
			$env = getenv() + ['PHP_INI_SCAN_DIR' => dirname($first)];
		}
		array_push($cmd, '-d', 'memory_limit=' . self::PDF_MEMORY, __DIR__ . '/../Pdf/pdf_text.php', $path, ...($plain ? ['plain'] : []));
		$proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, $env);
		if (!is_resource($proc)) {
			throw new \RuntimeException('cannot start PDF reader', self::PDF_PROCESS_FAILED);
		}
		stream_set_blocking($pipes[1], false);
		stream_set_blocking($pipes[2], false);
		$out = '';
		$err = '';
		$until = microtime(true) + self::PDF_TIMEOUT;
		while (true) {
			$r = [$pipes[1], $pipes[2]];
			$w = null;
			$e = null;
			if (@stream_select($r, $w, $e, 1) > 0) {
				foreach ($r as $p) {
					$chunk = fread($p, 65536);
					if ($chunk !== false) {
						if ($p === $pipes[1]) {
							$out .= $chunk;
						} else {
							$err .= substr($chunk, 0, 2000);
						}
					}
				}
			}
			$st = proc_get_status($proc);
			if (!$st['running']) {
				$out .= (string)stream_get_contents($pipes[1]);
				break;
			}
			if (microtime(true) > $until) {
				proc_terminate($proc, 9);
				fclose($pipes[1]);
				fclose($pipes[2]);
				proc_close($proc);
				throw new \RuntimeException('PDF takes too long (> ' . self::PDF_TIMEOUT . ' s)', self::PDF_TOO_HEAVY);
			}
		}
		fclose($pipes[1]);
		fclose($pipes[2]);
		$code = $st['exitcode'];
		proc_close($proc);
		$data = json_decode($out, true);
		if ($code !== 0 || !is_array($data)) {
			throw self::pdfFailure((int)$code, $err, $out);
		}
		return ['title' => TitleFilter::useful(isset($data['title']) ? (string)$data['title'] : null), 'text' => $this->toUtf8((string)($data['text'] ?? '')), 'meta' => (string)($data['meta'] ?? ''),
			'pages' => (int)($data['pages'] ?? 0)];
	}

	/**
	 * What the PDF helper's end says, as the error shown with the file. With the helper's reason where
	 * it gave one (#12, 1.2.4.18, Jo: "reader stopped, code 255" told nothing).
	 */
	public static function pdfFailure(int $code, string $err, string $out): \RuntimeException {
		if ($code === 3) {
			return new \RuntimeException('PDF ' . trim(substr($err, 0, 200)), self::PDF_TOO_HEAVY);
		}
		if ($code === 4 && preg_match('/reason: ([^\n]+)/', $err, $m)) {
			return new \RuntimeException('PDF not readable: ' . trim(substr($m[1], 0, 240)), self::PDF_TOO_HEAVY);
		}
		$said = $err . "\n" . substr($out, 0, 2000);
		if (str_contains($said, 'memory size')) {
			return new \RuntimeException('PDF too complex (memory)', self::PDF_TOO_HEAVY);
		}
		// Read here again only if the helper could not start at all. A helper that started and
		// died on the PDF (out of memory with the message somewhere else, killed, a fatal error)
		// counts as "too heavy": reading it in this process ran out of memory and took the whole
		// cron job down, every few minutes on the same PDF (1.1.2.84, Jo's log: 1 GB exhausted
		// in the PDF library from cron.php).
		$startup = $code === 126 || $code === 127 || $code === 2
			|| preg_match('/Could not open input file|Failed opening required|Unable to load dynamic library/i', $said);
		if (!$startup) {
			// a fatal error of PHP itself (not an exception of the PDF library): its line, when there is one
			$why = preg_match('/(?:Fatal error|Uncaught)[: ]+([^\n]{1,200})/i', $said, $m) ? ': ' . trim($m[1]) : '';
			return new \RuntimeException('PDF not readable (reader stopped, code ' . $code . ')' . $why, self::PDF_TOO_HEAVY);
		}
		return new \RuntimeException('PDF helper failed: ' . trim(substr($err, 0, 300)), self::PDF_PROCESS_FAILED);
	}

	// ------------------------------------------------------------------- EXIF

	public function exif(string $path): string {
		$data = @exif_read_data($path, null, false);
		if (!is_array($data)) {
			return '';
		}
		$out = [];
		if (!empty($data['DateTimeOriginal'])) {
			$out[] = 'Aufnahme ' . str_replace(':', '-', substr((string)$data['DateTimeOriginal'], 0, 10));
		}
		$cam = trim(($data['Make'] ?? '') . ' ' . ($data['Model'] ?? ''));
		if ($cam !== '') {
			$out[] = 'Kamera ' . $cam;
		}
		if (!empty($data['GPSLatitude']) && !empty($data['GPSLongitude'])) {
			$lat = $this->gps($data['GPSLatitude'], $data['GPSLatitudeRef'] ?? 'N');
			$lon = $this->gps($data['GPSLongitude'], $data['GPSLongitudeRef'] ?? 'E');
			if ($lat !== null && $lon !== null) {
				$out[] = sprintf('GPS %.5f, %.5f', $lat, $lon);
			}
		}
		foreach (['ImageDescription', 'Artist', 'Copyright'] as $k) {
			if (!empty($data[$k]) && is_string($data[$k])) {
				$out[] = $this->toUtf8($data[$k]);
			}
		}
		return implode("\n", $out);
	}

	/**
	 * The photo data for the (i) panel (1.1.0.17): read from an open stream (any storage), only the
	 * fields worth showing. Empty when the file has none (or the exif extension is missing).
	 *
	 * @param resource $stream
	 * @return array<string,mixed>
	 */
	public function exifDetails($stream): array {
		if (!$this->exifAvailable() || !is_resource($stream)) {
			return [];
		}
		$d = @exif_read_data($stream, null, true);
		if (!is_array($d)) {
			return [];
		}
		$flat = [];
		foreach ($d as $sec) {
			if (is_array($sec)) {
				$flat += $sec;
			}
		}
		$num = function ($v): ?float {
			if (is_string($v) && str_contains($v, '/')) {
				[$a, $b] = explode('/', $v, 2);
				return (float)$b != 0.0 ? (float)$a / (float)$b : null;
			}
			return is_numeric($v) ? (float)$v : null;
		};
		$str = fn ($k) => isset($flat[$k]) && is_string($flat[$k]) && trim($flat[$k]) !== '' ? $this->toUtf8(trim($flat[$k])) : null;
		$out = [];
		$t = $str('DateTimeOriginal') ?? $str('DateTimeDigitized') ?? $str('DateTime');
		if ($t !== null && preg_match('/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/', $t, $m) && $m[1] !== '0000') {
			$out['taken'] = "$m[1]-$m[2]-$m[3]T$m[4]:$m[5]:" . ($m[6] ?? '00');
		}
		$make = $str('Make');
		$model = $str('Model');
		if ($model !== null) {
			// "Apple iPhone 16 Pro" → the model alone when it names the maker already
			$out['camera'] = ($make !== null && stripos($model, $make) === false && !preg_match('/^(apple|canon|nikon|sony|samsung|google)$/i', (string)$make) ? $make . ' ' : '') . $model;
		} elseif ($make !== null) {
			$out['camera'] = $make;
		}
		$lens = $str('UndefinedTag:0xA434') ?? $str('LensModel');
		if ($lens !== null) {
			$out['lens'] = $lens;
		}
		foreach (['FocalLength' => 'focal', 'FNumber' => 'fnumber', 'ExposureTime' => 'exposure'] as $k => $o) {
			$v = isset($flat[$k]) ? $num($flat[$k]) : null;
			if ($v !== null && $v > 0) {
				$out[$o] = $v;
			}
		}
		if (isset($flat['FocalLengthIn35mmFilm']) && (int)$flat['FocalLengthIn35mmFilm'] > 0) {
			$out['focal35'] = (int)$flat['FocalLengthIn35mmFilm'];
		}
		$iso = $flat['ISOSpeedRatings'] ?? $flat['PhotographicSensitivity'] ?? null;
		if (is_array($iso)) {
			$iso = $iso[0] ?? null;
		}
		if (is_numeric($iso) && (int)$iso > 0) {
			$out['iso'] = (int)$iso;
		}
		$w = (int)($flat['ExifImageWidth'] ?? $flat['Width'] ?? 0);
		$h = (int)($flat['ExifImageLength'] ?? $flat['Height'] ?? 0);
		if ($w > 0 && $h > 0) {
			$out['width'] = $w;
			$out['height'] = $h;
		}
		if (!empty($flat['GPSLatitude']) && !empty($flat['GPSLongitude'])) {
			$lat = $this->gps($flat['GPSLatitude'], (string)($flat['GPSLatitudeRef'] ?? 'N'));
			$lon = $this->gps($flat['GPSLongitude'], (string)($flat['GPSLongitudeRef'] ?? 'E'));
			if ($lat !== null && $lon !== null && ($lat != 0.0 || $lon != 0.0)) {
				$out['lat'] = round($lat, 6);
				$out['lon'] = round($lon, 6);
				$alt = isset($flat['GPSAltitude']) ? $num($flat['GPSAltitude']) : null;
				if ($alt !== null) {
					$out['alt'] = round(((int)($flat['GPSAltitudeRef'] ?? 0) === 1 ? -$alt : $alt));
				}
			}
		}
		return $out;
	}

	private function gps($parts, string $ref): ?float {
		if (!is_array($parts) || count($parts) < 3) {
			return null;
		}
		$f = function ($v): float {
			if (is_string($v) && str_contains($v, '/')) {
				[$a, $b] = explode('/', $v, 2);
				return (float)$b != 0.0 ? (float)$a / (float)$b : 0.0;
			}
			return (float)$v;
		};
		$deg = $f($parts[0]) + $f($parts[1]) / 60 + $f($parts[2]) / 3600;
		return in_array(strtoupper($ref), ['S', 'W'], true) ? -$deg : $deg;
	}
}
