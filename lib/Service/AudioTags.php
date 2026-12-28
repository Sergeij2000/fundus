<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Title, artist, album, year and the embedded cover of a music file (1.1.0.66) – read straight from
 * the file, without a library: MP3 (ID3v2.2/2.3/2.4, ID3v1 at the end), M4A/AAC/ALAC (MP4 atoms,
 * also when "moov" sits at the end), FLAC (Vorbis comments, PICTURE block), OGG/Opus (comments only).
 * Only the parts where these stand are read, never the whole sound.
 */
class AudioTags {

	/** A cover larger than this is left out (a broken tag would otherwise make us read megabytes). */
	private const COVER_MAX = 12 * 1024 * 1024;

	/** File endings read as music. */
	public const EXT = ['mp3', 'm4a', 'm4b', 'aac', 'mp4a', 'flac', 'ogg', 'oga', 'opus'];

	/** Separator of the slots in the stored text (title, artist, album, album artist, year, place). */
	private const SEP = ' · ';

	/**
	 * The tags as stored in the index: always the same slots, so "Artist" finds the artist only.
	 * Slot 5 (1.1.0.72) is the place on the album as "n" + disc (2 digits) + track (3 digits), e.g.
	 * "n01003" – a sort key, not shown and not a word anybody types.
	 */
	public static function line(array $t): string {
		$slots = array_map(fn ($k) => str_replace(self::SEP, ' ', (string)($t[$k] ?? '')),
			['title', 'artist', 'album', 'albumartist', 'year']);
		$track = (int)($t['track'] ?? 0);
		$disc = (int)($t['disc'] ?? 0);
		$slots[] = $track > 0 ? sprintf('n%02d%03d', max(1, min(99, $disc)), min(999, $track)) : '';
		return implode(self::SEP, $slots);
	}

	/** @return string[] the six slots of a stored line (older lines: five, the place empty) */
	public static function slots(string $line): array {
		// a "·" standing alone separates (a tag never holds the separator: line() replaces it); not
		// explode() on " · ": empty slots at the start or end lose their space to trim()
		return array_pad(preg_split('/\s*(?<!\S)·(?!\S)\s*/u', trim($line)) ?: [''], 6, '');
	}

	/** Place on the album for sorting: disc * 1000 + track, 0 when unknown. */
	public static function place(string $line): int {
		$s = self::slots($line)[5];
		return preg_match('/^n(\d{2})(\d{3})$/', $s, $m) ? (int)$m[1] * 1000 + (int)$m[2] : 0;
	}

	/** The stored line for reading: the filled slots, album artist only when not the artist. */
	public static function pretty(string $line): string {
		$s = array_slice(self::slots($line), 0, 5);
		if ($s[3] === $s[1]) {
			$s[3] = '';
		}
		return implode(self::SEP, array_values(array_filter(array_map('trim', $s), fn ($v) => $v !== '')));
	}

	public static function isAudio(string $mime, string $name): bool {
		$ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		return in_array($ext, self::EXT, true)
			|| in_array($mime, ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/flac', 'audio/x-flac', 'audio/ogg', 'audio/opus'], true);
	}

	/**
	 * @param resource $h a readable stream (seekable for M4A with its tags at the end and for ID3v1)
	 * @param bool $withCover false: the cover is only noted (cover = true/false), not returned
	 * @return array{title:?string,artist:?string,album:?string,albumartist:?string,year:?string,cover:?array{mime:string,data:string},hasCover:bool}
	 */
	public static function read($h, bool $withCover = true): array {
		$out = ['title' => null, 'artist' => null, 'album' => null, 'albumartist' => null, 'year' => null, 'track' => null, 'disc' => null, 'cover' => null, 'hasCover' => false];
		if (!is_resource($h)) {
			return $out;
		}
		$head = (string)fread($h, 12);
		$t = new self($h, $withCover);
		try {
			if (str_starts_with($head, 'ID3')) {
				$t->id3v2($head);
			} elseif (str_starts_with($head, 'fLaC')) {
				$t->flac();
			} elseif (substr($head, 4, 4) === 'ftyp') {
				$t->mp4();
			} elseif (str_starts_with($head, 'OggS')) {
				$t->ogg();
			}
			if ($t->tags['title'] === null && $t->tags['artist'] === null) {
				$t->id3v1();
			}
		} catch (\Throwable $e) {
			// a broken tag: what was read so far
		}
		$out = array_merge($out, $t->tags);
		$out['hasCover'] = $t->hasCover;
		$out['cover'] = $withCover ? $t->cover : null;
		return $out;
	}

	/** @var resource */
	private $h;
	private bool $withCover;
	private array $tags = ['title' => null, 'artist' => null, 'album' => null, 'albumartist' => null, 'year' => null, 'track' => null, 'disc' => null];
	private ?array $cover = null;
	private bool $hasCover = false;

	/** @param resource $h */
	private function __construct($h, bool $withCover) {
		$this->h = $h;
		$this->withCover = $withCover;
	}

	private function at(int $pos, int $len): string {
		if ($len <= 0 || fseek($this->h, $pos) !== 0) {
			return '';
		}
		$s = '';
		while (strlen($s) < $len && !feof($this->h)) {
			$c = fread($this->h, min(1 << 20, $len - strlen($s)));
			if ($c === false || $c === '') {
				break;
			}
			$s .= $c;
		}
		return $s;
	}

	private function set(string $key, ?string $v): void {
		$v = $v === null ? null : trim(str_replace("\0", ' ', $v));
		if (($key === 'track' || $key === 'disc') && $v !== null) {
			$v = preg_match('/^\d+/', $v, $m) && (int)$m[0] > 0 ? (string)(int)$m[0] : null;   // "3/12" → "3"
		}
		if ($v !== null && $v !== '' && $this->tags[$key] === null) {
			$this->tags[$key] = mb_substr($v, 0, 300);
		}
	}

	private function picture(string $mime, string $data): void {
		if ($data === '' || $this->hasCover) {
			return;
		}
		$this->hasCover = true;
		if ($this->withCover && strlen($data) <= self::COVER_MAX) {
			$mime = strtolower($mime);
			if ($mime === '' || $mime === 'jpg' || $mime === 'image/jpg') {
				$mime = str_starts_with($data, "\x89PNG") ? 'image/png' : 'image/jpeg';
			} elseif ($mime === 'png') {
				$mime = 'image/png';
			}
			$this->cover = ['mime' => $mime, 'data' => $data];
		}
	}

	// ------------------------------------------------------------------ ID3

	/** Text of an ID3 text frame: first byte = encoding. */
	private static function id3Text(string $b, ?int $enc = null): string {
		if ($b === '') {
			return '';
		}
		if ($enc === null) {
			$enc = ord($b[0]);
			$b = substr($b, 1);
		}
		$s = match ($enc) {
			1 => self::utf16($b, null),
			2 => self::utf16($b, false),
			3 => $b,
			default => mb_convert_encoding($b, 'UTF-8', 'ISO-8859-1'),
		};
		// several values (v2.4) are separated by NUL: the first one
		$s = explode("\0", $s)[0];
		return mb_check_encoding($s, 'UTF-8') ? $s : mb_convert_encoding($s, 'UTF-8', 'ISO-8859-1');
	}

	private static function utf16(string $b, ?bool $le): string {
		if ($le === null) {
			$bom = substr($b, 0, 2);
			$le = $bom !== "\xFE\xFF";
			if ($bom === "\xFF\xFE" || $bom === "\xFE\xFF") {
				$b = substr($b, 2);
			}
		}
		// cut at the first 2-byte NUL
		for ($i = 0; $i + 1 < strlen($b); $i += 2) {
			if ($b[$i] === "\0" && $b[$i + 1] === "\0") {
				$b = substr($b, 0, $i);
				break;
			}
		}
		return (string)@mb_convert_encoding($b, 'UTF-8', $le ? 'UTF-16LE' : 'UTF-16BE');
	}

	/** Position after a NUL-terminated string in the given encoding (0/3: one byte, 1/2: two). */
	private static function skipString(string $b, int $pos, int $enc): int {
		if ($enc === 1 || $enc === 2) {
			for ($i = $pos; $i + 1 < strlen($b); $i += 2) {
				if ($b[$i] === "\0" && $b[$i + 1] === "\0") {
					return $i + 2;
				}
			}
			return strlen($b);
		}
		$z = strpos($b, "\0", $pos);
		return $z === false ? strlen($b) : $z + 1;
	}

	private static function syncsafe(string $b): int {
		return (ord($b[0]) << 21) | (ord($b[1]) << 14) | (ord($b[2]) << 7) | ord($b[3]);
	}

	private function id3v2(string $head): void {
		$ver = ord($head[3]);
		$flags = ord($head[5]);
		$size = self::syncsafe(substr($head, 6, 4));
		if ($ver < 2 || $ver > 4 || $size <= 0) {
			return;
		}
		if (!$this->withCover && !($ver < 4 && ($flags & 0x80))) {
			$this->id3Frames($ver, $flags, $size);   // indexing: frame by frame, the picture not read
			return;
		}
		$tag = $this->at(10, min($size, 40 * 1024 * 1024));
		if ($ver < 4 && ($flags & 0x80)) {
			$tag = str_replace("\xFF\x00", "\xFF", $tag);   // whole-tag unsynchronisation (v2.2/2.3)
		}
		$p = 0;
		if ($flags & 0x40) {   // extended header
			$p = $ver === 4 ? self::syncsafe(substr($tag, 0, 4)) : 4 + (int)unpack('N', substr($tag, 0, 4))[1];
		}
		$v2 = $ver === 2;
		$hl = $v2 ? 6 : 10;
		$map = $v2
			? ['TT2' => 'title', 'TP1' => 'artist', 'TAL' => 'album', 'TP2' => 'albumartist', 'TYE' => 'year', 'TRK' => 'track', 'TPA' => 'disc']
			: ['TIT2' => 'title', 'TPE1' => 'artist', 'TALB' => 'album', 'TPE2' => 'albumartist', 'TYER' => 'year', 'TDRC' => 'year', 'TRCK' => 'track', 'TPOS' => 'disc'];
		while ($p + $hl <= strlen($tag)) {
			$id = substr($tag, $p, $v2 ? 3 : 4);
			if (!preg_match('/^[A-Z0-9]{3,4}$/', $id)) {
				break;   // padding
			}
			if ($v2) {
				$fs = (ord($tag[$p + 3]) << 16) | (ord($tag[$p + 4]) << 8) | ord($tag[$p + 5]);
				$ff = 0;
			} else {
				$fs = $ver === 4 ? self::syncsafe(substr($tag, $p + 4, 4)) : (int)unpack('N', substr($tag, $p + 4, 4))[1];
				$ff = ord($tag[$p + 9]);
			}
			$body = substr($tag, $p + $hl, $fs);
			$p += $hl + $fs;
			if ($fs <= 0) {
				continue;
			}
			if ($ver === 4 && ($ff & 0x02)) {
				$body = str_replace("\xFF\x00", "\xFF", $body);   // frame unsynchronisation (v2.4)
			}
			if ($ver === 4 && ($ff & 0x01)) {
				$body = substr($body, 4);   // data length indicator
			}
			if (isset($map[$id])) {
				$v = self::id3Text($body);
				$this->set($map[$id], $map[$id] === 'year' ? substr($v, 0, 4) : $v);
			} elseif (($id === 'APIC' || $id === 'PIC') && strlen($body) > 4) {
				$enc = ord($body[0]);
				if ($id === 'PIC') {
					$mime = substr($body, 1, 3);
					$q = 4;
				} else {
					$z = strpos($body, "\0", 1);
					$mime = $z === false ? '' : substr($body, 1, $z - 1);
					$q = $z === false ? strlen($body) : $z + 1;
				}
				$q++;   // picture type
				$q = self::skipString($body, $q, $enc);   // description
				$this->picture($mime, substr($body, $q));
			}
		}
	}

	/**
	 * The text frames one by one straight from the file (1.1.0.68): only their small bodies are read;
	 * a picture frame is only noted. Reading the whole tag read the embedded cover too – several MB per
	 * song while indexing, which made reading music slow on a disk.
	 */
	private function id3Frames(int $ver, int $flags, int $size): void {
		$end = 10 + $size;
		$p = 10;
		if ($flags & 0x40) {
			$x = $this->at(10, 4);
			if (strlen($x) < 4) {
				return;
			}
			$p += $ver === 4 ? self::syncsafe($x) : 4 + (int)unpack('N', $x)[1];
		}
		$v2 = $ver === 2;
		$hl = $v2 ? 6 : 10;
		$map = $v2
			? ['TT2' => 'title', 'TP1' => 'artist', 'TAL' => 'album', 'TP2' => 'albumartist', 'TYE' => 'year', 'TRK' => 'track', 'TPA' => 'disc']
			: ['TIT2' => 'title', 'TPE1' => 'artist', 'TALB' => 'album', 'TPE2' => 'albumartist', 'TYER' => 'year', 'TDRC' => 'year', 'TRCK' => 'track', 'TPOS' => 'disc'];
		for ($n = 0; $n < 512 && $p + $hl <= $end; $n++) {
			$hd = $this->at($p, $hl);
			$id = substr($hd, 0, $v2 ? 3 : 4);
			if (strlen($hd) < $hl || !preg_match('/^[A-Z0-9]{3,4}$/', $id)) {
				return;   // padding
			}
			if ($v2) {
				$fs = (ord($hd[3]) << 16) | (ord($hd[4]) << 8) | ord($hd[5]);
				$ff = 0;
			} else {
				$fs = $ver === 4 ? self::syncsafe(substr($hd, 4, 4)) : (int)unpack('N', substr($hd, 4, 4))[1];
				$ff = ord($hd[9]);
			}
			if ($fs <= 0) {
				$p += $hl;
				continue;
			}
			if (isset($map[$id])) {
				$body = $this->at($p + $hl, min($fs, 64 * 1024));
				if ($ver === 4 && ($ff & 0x02)) {
					$body = str_replace("\xFF\x00", "\xFF", $body);
				}
				if ($ver === 4 && ($ff & 0x01)) {
					$body = substr($body, 4);
				}
				$v = self::id3Text($body);
				$this->set($map[$id], $map[$id] === 'year' ? substr($v, 0, 4) : $v);
			} elseif ($id === 'APIC' || $id === 'PIC') {
				$this->hasCover = true;   // there is one; its bytes are not needed here
			}
			$p += $hl + $fs;
		}
	}

	/** ID3v1: the last 128 bytes ("TAG"), 30 characters each – only when nothing else was found. */
	private function id3v1(): void {
		$st = fstat($this->h);
		$size = is_array($st) ? (int)($st['size'] ?? 0) : 0;
		if ($size < 128) {
			return;
		}
		$b = $this->at($size - 128, 128);
		if (!str_starts_with($b, 'TAG')) {
			return;
		}
		$f = fn ($s) => mb_convert_encoding(rtrim(substr($b, $s[0], $s[1]), "\0 "), 'UTF-8', 'ISO-8859-1');
		$this->set('title', $f([3, 30]));
		$this->set('artist', $f([33, 30]));
		$this->set('album', $f([63, 30]));
		$this->set('year', $f([93, 4]));
		if ($b[125] === "\0" && ord($b[126]) > 0) {
			$this->set('track', (string)ord($b[126]));   // ID3v1.1: track number in the last comment byte
		}
	}

	// ------------------------------------------------------------------ FLAC / Vorbis comments

	private function flac(): void {
		$p = 4;
		for ($n = 0; $n < 64; $n++) {
			$hd = $this->at($p, 4);
			if (strlen($hd) < 4) {
				return;
			}
			$type = ord($hd[0]) & 0x7F;
			$last = (ord($hd[0]) & 0x80) !== 0;
			$len = (ord($hd[1]) << 16) | (ord($hd[2]) << 8) | ord($hd[3]);
			if ($type === 4) {
				$this->vorbisComments($this->at($p + 4, $len));
			} elseif ($type === 6) {
				if ($this->withCover) {
					$this->flacPicture($this->at($p + 4, min($len, self::COVER_MAX + 4096)));
				} else {
					$this->hasCover = $this->hasCover || $len > 0;   // noted, not read (indexing)
				}
			}
			$p += 4 + $len;
			if ($last) {
				return;
			}
		}
	}

	/** The comments block: vendor, then "KEY=value" entries (little-endian lengths). */
	private function vorbisComments(string $b): void {
		if (strlen($b) < 8) {
			return;
		}
		$p = 4 + (int)unpack('V', substr($b, 0, 4))[1];
		$n = (int)unpack('V', substr($b, $p, 4))[1];
		$p += 4;
		$map = ['TITLE' => 'title', 'ARTIST' => 'artist', 'ALBUM' => 'album', 'ALBUMARTIST' => 'albumartist', 'DATE' => 'year', 'YEAR' => 'year', 'TRACKNUMBER' => 'track', 'DISCNUMBER' => 'disc'];
		for ($i = 0; $i < $n && $p + 4 <= strlen($b); $i++) {
			$l = (int)unpack('V', substr($b, $p, 4))[1];
			$c = substr($b, $p + 4, $l);
			$p += 4 + $l;
			$eq = strpos($c, '=');
			if ($eq === false) {
				continue;
			}
			$k = strtoupper(substr($c, 0, $eq));
			$v = substr($c, $eq + 1);
			if (isset($map[$k])) {
				$this->set($map[$k], $map[$k] === 'year' ? substr($v, 0, 4) : $v);
			} elseif ($k === 'METADATA_BLOCK_PICTURE') {
				$this->flacPicture((string)base64_decode($v, true));
			}
		}
	}

	/** A FLAC PICTURE block (also base64 in an OGG comment). */
	private function flacPicture(string $b): void {
		if (strlen($b) < 32) {
			$this->hasCover = $this->hasCover || $b !== '';
			return;
		}
		$p = 4;
		$ml = (int)unpack('N', substr($b, $p, 4))[1];
		$mime = substr($b, $p + 4, $ml);
		$p += 4 + $ml;
		$dl = (int)unpack('N', substr($b, $p, 4))[1];
		$p += 4 + $dl + 16;
		$len = (int)unpack('N', substr($b, $p, 4))[1];
		$this->picture($mime, substr($b, $p + 4, $len));
	}

	// ------------------------------------------------------------------ OGG / Opus

	/** The comment header in the first pages (title, artist, album; a cover only when it fits there). */
	private function ogg(): void {
		$b = $this->at(0, 512 * 1024);
		// the packets without the page headers in between
		$data = '';
		$p = 0;
		while ($p + 27 <= strlen($b) && substr($b, $p, 4) === 'OggS') {
			$segs = ord($b[$p + 26]);
			$len = 0;
			for ($i = 0; $i < $segs; $i++) {
				$len += ord($b[$p + 27 + $i]);
			}
			$data .= substr($b, $p + 27 + $segs, $len);
			$p += 27 + $segs + $len;
		}
		foreach (["\x03vorbis", 'OpusTags'] as $mark) {
			$i = strpos($data, $mark);
			if ($i !== false) {
				$this->vorbisComments(substr($data, $i + strlen($mark)));
				return;
			}
		}
	}

	// ------------------------------------------------------------------ MP4 / M4A

	private function mp4(): void {
		$st = fstat($this->h);
		$size = is_array($st) ? (int)($st['size'] ?? 0) : PHP_INT_MAX;
		$moov = $this->findAtom(0, $size, 'moov');
		if ($moov === null) {
			return;
		}
		$udta = $this->findAtom($moov[0], $moov[1], 'udta');
		$meta = $udta === null ? null : $this->findAtom($udta[0], $udta[1], 'meta');
		if ($meta === null) {
			return;
		}
		// "meta" is a full box: 4 bytes version/flags before its children
		$ilst = $this->findAtom($meta[0] + 4, $meta[1] - 4, 'ilst');
		if ($ilst === null) {
			return;
		}
		$map = ["\xA9nam" => 'title', "\xA9ART" => 'artist', "\xA9alb" => 'album', 'aART' => 'albumartist', "\xA9day" => 'year'];
		$p = $ilst[0];
		$end = $ilst[0] + $ilst[1];
		while ($p + 8 <= $end) {
			$hd = $this->at($p, 8);
			$len = (int)unpack('N', substr($hd, 0, 4))[1];
			$type = substr($hd, 4, 4);
			if ($len < 8) {
				break;
			}
			if ($type === 'covr' && !$this->withCover) {
				$this->hasCover = $len > 16;   // noted, not read (indexing)
			} elseif ($type === 'trkn' || $type === 'disk') {
				// binary: data atom header (16 bytes), 2 bytes padding, 2 bytes number, 2 bytes total
				$item = $this->at($p + 8, min($len - 8, 64));
				if (substr($item, 4, 4) === 'data' && strlen($item) >= 22) {
					$this->set($type === 'trkn' ? 'track' : 'disc', (string)unpack('n', substr($item, 18, 2))[1]);
				}
			} elseif (isset($map[$type]) || $type === 'covr') {
				$item = $this->at($p + 8, $type === 'covr' ? min($len - 8, self::COVER_MAX + 64) : min($len - 8, 64 * 1024));
				// the "data" atom inside: size, 'data', type (4), locale (4), value
				if (substr($item, 4, 4) === 'data') {
					$dl = (int)unpack('N', substr($item, 0, 4))[1];
					$kind = (int)unpack('N', substr($item, 8, 4))[1] & 0xFFFFFF;
					$val = substr($item, 16, $dl - 16);
					if ($type === 'covr') {
						$this->picture($kind === 14 ? 'image/png' : 'image/jpeg', $val);
					} else {
						$this->set($map[$type], $map[$type] === 'year' ? substr($val, 0, 4) : $val);
					}
				}
			}
			$p += $len;
		}
	}

	/** [start of its content, length of its content] of the first child atom of this type, or null. */
	private function findAtom(int $from, int $len, string $type): ?array {
		$p = $from;
		$end = $from + $len;
		for ($n = 0; $n < 4096 && $p + 8 <= $end; $n++) {
			$hd = $this->at($p, 16);
			if (strlen($hd) < 8) {
				return null;
			}
			$size = (int)unpack('N', substr($hd, 0, 4))[1];
			$hl = 8;
			if ($size === 1) {
				$size = (int)unpack('J', substr($hd, 8, 8))[1];   // 64-bit size
				$hl = 16;
			} elseif ($size === 0) {
				$size = $end - $p;   // to the end
			}
			if ($size < $hl) {
				return null;
			}
			if (substr($hd, 4, 4) === $type) {
				return [$p + $hl, $size - $hl];
			}
			$p += $size;
		}
		return null;
	}
}
