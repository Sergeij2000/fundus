<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Makes an unencrypted working copy of a PDF that is encrypted with an EMPTY user password –
 * typical for bought magazines ("copy licensed to …"): anyone may open, print and copy them,
 * but the PDF library Fundus uses cannot read encrypted files at all.
 *
 * Standard security handler of the PDF specification (ISO 32000): RC4 40/128 bit (R2–R4),
 * AES-128 (R4, AESV2) and AES-256 (R5/R6, AESV3). PDFs that need a real password stay unread.
 *
 * The original file is never changed; the copy is written to the given target path and only
 * used for reading the text. Objects in object streams are written out as plain objects, and
 * a fresh cross-reference table is built, so the copy needs no knowledge of the original's
 * structure beyond the objects themselves. No other dependencies (PHP, zlib, openssl).
 */
class PdfDecryptor {

	private const PAD = "\x28\xBF\x4E\x5E\x4E\x75\x8A\x41\x64\x00\x4E\x56\xFF\xFA\x01\x08"
		. "\x2E\x2E\x00\xB6\xD0\x68\x3E\x80\x2F\x0C\xA9\xFE\x64\x53\x69\x7A";

	private string $key = '';
	private int $v = 0;
	private int $r = 0;
	private string $stmMethod = 'none';   // rc4 | aes128 | aes256 | none
	private string $strMethod = 'none';
	private bool $encryptMetadata = true;

	/** True if the file has an /Encrypt entry. Reads only the end of the file. */
	public static function isEncrypted(string $path): bool {
		$size = @filesize($path);
		$fh = @fopen($path, 'rb');
		if ($fh === false || !$size) {
			return false;
		}
		// The trailer (or the cross-reference stream) is near the end; a large tail covers incremental updates.
		fseek($fh, max(0, $size - 2 * 1024 * 1024));
		$tail = (string)fread($fh, 2 * 1024 * 1024);
		fclose($fh);
		return (bool)preg_match('#/Encrypt\s+\d+\s+\d+\s+R#', $tail);
	}

	/**
	 * Writes the decrypted copy to $target.
	 *
	 * @throws \RuntimeException if the file cannot be decrypted (password needed, unknown method …)
	 */
	public function decrypt(string $source, string $target): void {
		$data = file_get_contents($source);
		if ($data === false) {
			throw new \RuntimeException('cannot read PDF');
		}
		$objects = $this->scanObjects($data);
		if (!preg_match_all('#/Encrypt\s+(\d+)\s+(\d+)\s+R#', $data, $m)) {
			throw new \RuntimeException('not encrypted');
		}
		$encNum = (int)end($m[1]);
		if (!isset($objects[$encNum])) {
			throw new \RuntimeException('encryption dictionary not found');
		}
		$id0 = $this->firstId($data);
		$this->setup($objects[$encNum]['dict'], $id0);

		$root = preg_match_all('#/Root\s+(\d+)\s+(\d+)\s+R#', $data, $mr) ? (int)end($mr[1]) . ' ' . (int)end($mr[2]) . ' R' : null;
		$info = preg_match_all('#/Info\s+(\d+)\s+(\d+)\s+R#', $data, $mi) ? (int)end($mi[1]) . ' ' . (int)end($mi[2]) . ' R' : null;
		if ($root === null) {
			throw new \RuntimeException('no document root');
		}
		unset($data);

		$out = [];      // num => [pos, text]
		foreach ($objects as $num => $o) {
			if ($num === $encNum) {
				continue;
			}
			$dict = $o['dict'];
			if ($o['stream'] !== null && preg_match('#/Type\s*/XRef\b#', $dict)) {
				continue;   // old cross-reference stream: replaced by a fresh table
			}
			$objKey = $this->objectKey($num, $o['gen'], $this->strMethod);
			$dict = $this->decryptStrings($dict, $objKey, $this->strMethod);
			if ($o['stream'] === null) {
				$this->put($out, $num, $o['pos'], $num . ' ' . $o['gen'] . " obj\n" . $dict . "\nendobj\n");
				continue;
			}
			$stream = $o['stream'];
			$isMeta = (bool)preg_match('#/Type\s*/Metadata\b#', $dict);
			if (!($isMeta && !$this->encryptMetadata) && !preg_match('#/Identity\b#', $this->streamFilterName($dict))) {
				$stream = $this->crypt($stream, $this->objectKey($num, $o['gen'], $this->stmMethod), $this->stmMethod);
			}
			if (preg_match('#/Type\s*/ObjStm\b#', $dict)) {
				$this->expandObjectStream($out, $dict, $stream, $o['pos']);
				continue;
			}
			$dict = $this->setLength($dict, strlen($stream));
			$this->put($out, $num, $o['pos'], $num . ' ' . $o['gen'] . " obj\n" . $dict . "\nstream\r\n" . $stream . "\r\nendstream\nendobj\n");
		}

		ksort($out);
		$fh = fopen($target, 'wb');
		if ($fh === false) {
			throw new \RuntimeException('cannot write working copy');
		}
		$pos = 0;
		$write = function (string $s) use ($fh, &$pos): void {
			fwrite($fh, $s);
			$pos += strlen($s);
		};
		$write("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n");
		$offsets = [];
		foreach ($out as $num => $o) {
			$offsets[$num] = $pos;
			$write($o[1]);
		}
		$size = ($out === [] ? 0 : max(array_keys($out))) + 1;
		$xref = $pos;
		$write("xref\n0 " . $size . "\n0000000000 65535 f \n");
		for ($i = 1; $i < $size; $i++) {
			$write(isset($offsets[$i]) ? sprintf("%010d 00000 n \n", $offsets[$i]) : "0000000000 00000 f \n");
		}
		$write('trailer' . "\n<< /Size " . $size . ' /Root ' . $root . ($info !== null ? ' /Info ' . $info : '') . " >>\nstartxref\n" . $xref . "\n%%EOF\n");
		fclose($fh);
	}

	// ------------------------------------------------------------------ reading the file

	/**
	 * All top-level objects, in file order; a later definition of the same number (incremental
	 * update) replaces the earlier one.
	 *
	 * @return array<int,array{gen:int,pos:int,dict:string,stream:?string}>
	 */
	private function scanObjects(string $data): array {
		$objects = [];
		$len = strlen($data);
		$pos = 0;
		while ($pos < $len && preg_match('#(?<![0-9])(\d+)\s+(\d+)\s+obj\b#', $data, $m, PREG_OFFSET_CAPTURE, $pos)) {
			$start = $m[0][1];
			$num = (int)$m[1][0];
			$gen = (int)$m[2][0];
			$body = $start + strlen($m[0][0]);
			if (!preg_match('#\bstream(\r\n|\n|\r)|\bendobj\b#', $data, $k, PREG_OFFSET_CAPTURE, $body)) {
				break;
			}
			if (str_starts_with($k[0][0], 'endobj')) {
				$objects[$num] = ['gen' => $gen, 'pos' => $start, 'dict' => trim(substr($data, $body, $k[0][1] - $body)), 'stream' => null];
				$pos = $k[0][1] + 6;
				continue;
			}
			$dict = trim(substr($data, $body, $k[0][1] - $body));
			$dataStart = $k[0][1] + strlen($k[0][0]);
			$length = null;
			if (preg_match('#/Length\s+(\d+)(?!\s+\d+\s+R)#', $dict, $lm)) {
				$length = (int)$lm[1];
				// a wrong /Length (it happens): trust "endstream" instead
				if (!preg_match('#^\s*endstream#', substr($data, $dataStart + $length, 32))) {
					$length = null;
				}
			}
			if ($length === null) {
				$end = strpos($data, 'endstream', $dataStart);
				if ($end === false) {
					break;
				}
				$length = $end - $dataStart;
				// the end-of-line before "endstream" is not part of the data
				if ($length > 0 && $data[$dataStart + $length - 1] === "\n") {
					$length--;
				}
				if ($length > 0 && $data[$dataStart + $length - 1] === "\r") {
					$length--;
				}
			}
			$stream = substr($data, $dataStart, $length);
			$after = strpos($data, 'endobj', $dataStart + $length);
			if ($after === false) {
				break;
			}
			$objects[$num] = ['gen' => $gen, 'pos' => $start, 'dict' => $dict, 'stream' => $stream];
			$pos = $after + 6;
		}
		return $objects;
	}

	private function firstId(string $data): string {
		if (!preg_match_all('#/ID\s*\[\s*(<[0-9A-Fa-f\s]*>|\()#', $data, $m, PREG_OFFSET_CAPTURE)) {
			return '';
		}
		$at = end($m[1])[1];
		[$str] = $this->readString($data, $at);
		return $str;
	}

	/** Objects packed in an object stream, written out one by one. */
	private function expandObjectStream(array &$out, string $dict, string $stream, int $pos): void {
		$raw = $this->decodeFlate($dict, $stream);
		if ($raw === null || !preg_match('#/N\s+(\d+)#', $dict, $n) || !preg_match('#/First\s+(\d+)#', $dict, $f)) {
			return;
		}
		$first = (int)$f[1];
		$nums = preg_split('/\s+/', trim(substr($raw, 0, $first))) ?: [];
		$pairs = [];
		for ($i = 0; $i + 1 < count($nums) && count($pairs) < (int)$n[1]; $i += 2) {
			$pairs[] = [(int)$nums[$i], (int)$nums[$i + 1]];
		}
		foreach ($pairs as $i => [$num, $off]) {
			$end = isset($pairs[$i + 1]) ? $first + $pairs[$i + 1][1] : strlen($raw);
			$text = trim(substr($raw, $first + $off, $end - $first - $off));
			// Strings inside object streams are not encrypted on their own.
			$this->put($out, $num, $pos, $num . " 0 obj\n" . $text . "\nendobj\n");
		}
	}

	/** Later in the file wins (incremental updates). */
	private function put(array &$out, int $num, int $pos, string $text): void {
		if (!isset($out[$num]) || $out[$num][0] <= $pos) {
			$out[$num] = [$pos, $text];
		}
	}

	private function decodeFlate(string $dict, string $stream): ?string {
		if (!preg_match('#/Filter\s*(\[\s*)?/FlateDecode#', $dict)) {
			return preg_match('#/Filter#', $dict) ? null : $stream;
		}
		$raw = @gzuncompress($stream);
		if ($raw === false) {
			$raw = @gzinflate(substr($stream, 2));
		}
		return $raw === false ? null : $raw;
	}

	private function setLength(string $dict, int $length): string {
		$n = 0;
		$dict = (string)preg_replace('#/Length\s+\d+(\s+\d+\s+R)?(?=[\s/>\]])#', '/Length ' . $length, $dict, 1, $n);
		if ($n === 0) {
			$dict = (string)preg_replace('#^<<#', '<< /Length ' . $length, $dict, 1);
		}
		return $dict;
	}

	private function streamFilterName(string $dict): string {
		return preg_match('#/Filter\s*\[\s*/Crypt#', $dict) ? '/Identity' : '';
	}

	// ------------------------------------------------------------------ strings in dictionaries

	/** Copies a dictionary/array text, decrypting every string in it (written back as hex). */
	private function decryptStrings(string $s, string $key, string $method): string {
		if ($method === 'none') {
			return $s;
		}
		$out = '';
		$len = strlen($s);
		$i = 0;
		while ($i < $len) {
			$c = $s[$i];
			if ($c === '(' || ($c === '<' && ($s[$i + 1] ?? '') !== '<')) {
				[$str, $next] = $this->readString($s, $i);
				$out .= '<' . bin2hex($this->crypt($str, $key, $method)) . '>';
				$i = $next;
			} elseif ($c === '<') {
				$out .= '<<';   // dictionary start (a single "<" was a hex string above)
				$i += 2;
			} elseif ($c === '%') {
				$e = strcspn($s, "\r\n", $i);
				$out .= substr($s, $i, $e);
				$i += $e;
			} else {
				$out .= $c;
				$i++;
			}
		}
		return $out;
	}

	/**
	 * Reads a literal "( … )" or hex "< … >" string starting at $i.
	 *
	 * @return array{0:string,1:int} bytes, position after the string
	 */
	private function readString(string $s, int $i): array {
		$len = strlen($s);
		if ($s[$i] === '<') {
			$e = strpos($s, '>', $i);
			$e = $e === false ? $len : $e;
			$hex = (string)preg_replace('/[^0-9A-Fa-f]/', '', substr($s, $i + 1, $e - $i - 1));
			if (strlen($hex) % 2) {
				$hex .= '0';
			}
			return [(string)hex2bin($hex), $e + 1];
		}
		$out = '';
		$depth = 1;
		$i++;
		while ($i < $len) {
			$c = $s[$i];
			if ($c === '\\') {
				$n = $s[$i + 1] ?? '';
				$map = ['n' => "\n", 'r' => "\r", 't' => "\t", 'b' => "\x08", 'f' => "\x0C", '(' => '(', ')' => ')', '\\' => '\\'];
				if (isset($map[$n])) {
					$out .= $map[$n];
					$i += 2;
				} elseif ($n >= '0' && $n <= '7') {
					$oct = $n;
					$j = $i + 2;
					while (strlen($oct) < 3 && ($s[$j] ?? '') >= '0' && ($s[$j] ?? '') <= '7') {
						$oct .= $s[$j++];
					}
					$out .= chr(octdec($oct) & 0xFF);
					$i = $j;
				} elseif ($n === "\r") {
					$i += ($s[$i + 2] ?? '') === "\n" ? 3 : 2;   // line continuation
				} elseif ($n === "\n") {
					$i += 2;
				} else {
					$out .= $n;
					$i += 2;
				}
				continue;
			}
			if ($c === '(') {
				$depth++;
			} elseif ($c === ')') {
				if (--$depth === 0) {
					return [$out, $i + 1];
				}
			}
			$out .= $c;
			$i++;
		}
		return [$out, $len];
	}

	// ------------------------------------------------------------------ keys and ciphers

	private function setup(string $enc, string $id0): void {
		if (!preg_match('#/Filter\s*/Standard\b#', $enc)) {
			throw new \RuntimeException('unsupported security handler');
		}
		$this->v = preg_match('#/V\s+(\d+)#', $enc, $m) ? (int)$m[1] : 0;
		$this->r = preg_match('#/R\s+(\d+)#', $enc, $m) ? (int)$m[1] : 0;
		$bits = preg_match('#/Length\s+(\d+)#', $enc, $m) ? (int)$m[1] : 40;
		$p = preg_match('#/P\s+(-?\d+)#', $enc, $m) ? (int)$m[1] : 0;
		$this->encryptMetadata = !preg_match('#/EncryptMetadata\s+false#', $enc);
		$o = $this->stringValue($enc, 'O');
		$u = $this->stringValue($enc, 'U');

		if ($this->v === 4 || $this->v === 5) {
			$this->stmMethod = $this->cryptFilter($enc, 'StmF');
			$this->strMethod = $this->cryptFilter($enc, 'StrF');
		} else {
			$this->stmMethod = $this->strMethod = 'rc4';
		}

		if ($this->r >= 5) {
			$ue = $this->stringValue($enc, 'UE');
			$salt = substr($u, 40, 8);
			$hash = $this->r === 5 ? hash('sha256', $salt, true) : $this->hash2B('', $salt, '');
			$key = openssl_decrypt(substr($ue, 0, 32), 'aes-256-cbc', $hash, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, str_repeat("\0", 16));
			if ($key === false || strlen($key) !== 32) {
				throw new \RuntimeException('cannot derive the key (password needed?)');
			}
			// check: the empty user password must open the file
			$check = $this->r === 5 ? hash('sha256', substr($u, 32, 8), true) : $this->hash2B('', substr($u, 32, 8), '');
			if ($check !== substr($u, 0, 32)) {
				throw new \RuntimeException('a password is needed');
			}
			$this->key = $key;
			return;
		}

		// V4: always 128 bit (a "/Length 16" there belongs to the crypt filter and counts bytes)
		$n = $this->r === 2 ? 5 : ($this->v === 4 ? 16 : max(5, min(16, intdiv($bits, 8))));
		$h = md5(self::PAD . substr($o, 0, 32) . pack('V', $p & 0xFFFFFFFF) . $id0
			. ($this->r >= 4 && !$this->encryptMetadata ? "\xFF\xFF\xFF\xFF" : ''), true);
		if ($this->r >= 3) {
			for ($i = 0; $i < 50; $i++) {
				$h = md5(substr($h, 0, $n), true);
			}
		}
		$this->key = substr($h, 0, $n);
		// check against /U: the empty user password must open the file
		if ($this->r === 2) {
			$ok = $this->rc4($this->key, self::PAD) === substr($u, 0, 32);
		} else {
			$x = $this->rc4($this->key, md5(self::PAD . $id0, true));
			for ($i = 1; $i <= 19; $i++) {
				$k = '';
				for ($j = 0; $j < strlen($this->key); $j++) {
					$k .= chr(ord($this->key[$j]) ^ $i);
				}
				$x = $this->rc4($k, $x);
			}
			$ok = $x === substr($u, 0, 16);
		}
		if (!$ok) {
			throw new \RuntimeException('a password is needed');
		}
	}

	private function cryptFilter(string $enc, string $which): string {
		if (!preg_match('#/' . $which . '\s*/(\w+)#', $enc, $m) || $m[1] === 'Identity') {
			return 'none';
		}
		$name = $m[1];
		if (preg_match('#/' . preg_quote($name, '#') . '\s*<<(.*?)>>#s', $enc, $cf) && preg_match('#/CFM\s*/(\w+)#', $cf[1], $cfm)) {
			return match ($cfm[1]) {
				'AESV2' => 'aes128',
				'AESV3' => 'aes256',
				'V2' => 'rc4',
				default => 'none',
			};
		}
		return 'rc4';
	}

	private function stringValue(string $dict, string $name): string {
		if (!preg_match('#/' . $name . '\s*([(<])#', $dict, $m, PREG_OFFSET_CAPTURE)) {
			return '';
		}
		[$s] = $this->readString($dict, $m[1][1]);
		return $s;
	}

	private function objectKey(int $num, int $gen, string $method): string {
		if ($this->r >= 5 || $method === 'aes256') {
			return $this->key;
		}
		$k = $this->key . substr(pack('V', $num), 0, 3) . substr(pack('V', $gen), 0, 2) . ($method === 'aes128' ? 'sAlT' : '');
		return substr(md5($k, true), 0, min(strlen($this->key) + 5, 16));
	}

	private function crypt(string $data, string $key, string $method): string {
		switch ($method) {
			case 'rc4':
				return $this->rc4($key, $data);
			case 'aes128':
			case 'aes256':
				if (strlen($data) < 32) {
					return strlen($data) === 16 ? '' : $data;   // just the IV (empty string) or not encrypted
				}
				$cipher = $method === 'aes128' ? 'aes-128-cbc' : 'aes-256-cbc';
				$body = substr($data, 16, intdiv(strlen($data) - 16, 16) * 16);
				$plain = openssl_decrypt($body, $cipher, $key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, substr($data, 0, 16));
				if ($plain === false) {
					return '';
				}
				$pad = ord(substr($plain, -1));
				return ($pad >= 1 && $pad <= 16) ? substr($plain, 0, -$pad) : $plain;
			default:
				return $data;
		}
	}

	private function rc4(string $key, string $data): string {
		$s = range(0, 255);
		$j = 0;
		$kl = strlen($key);
		for ($i = 0; $i < 256; $i++) {
			$j = ($j + $s[$i] + ord($key[$i % $kl])) & 0xFF;
			[$s[$i], $s[$j]] = [$s[$j], $s[$i]];
		}
		$i = $j = 0;
		$out = '';
		$n = strlen($data);
		for ($y = 0; $y < $n; $y++) {
			$i = ($i + 1) & 0xFF;
			$j = ($j + $s[$i]) & 0xFF;
			[$s[$i], $s[$j]] = [$s[$j], $s[$i]];
			$out .= chr(ord($data[$y]) ^ $s[($s[$i] + $s[$j]) & 0xFF]);
		}
		return $out;
	}

	/** Algorithm 2.B of ISO 32000-2 (AES-256, revision 6). */
	private function hash2B(string $pwd, string $salt, string $udata): string {
		$k = hash('sha256', $pwd . $salt . $udata, true);
		$i = 0;
		do {
			$k1 = str_repeat($pwd . $k . $udata, 64);
			$e = openssl_encrypt($k1, 'aes-128-cbc', substr($k, 0, 16), OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, substr($k, 16, 16));
			$sum = 0;
			for ($j = 0; $j < 16; $j++) {
				$sum += ord($e[$j]);
			}
			$k = hash([0 => 'sha256', 1 => 'sha384', 2 => 'sha512'][$sum % 3], $e, true);
			$i++;
		} while ($i < 64 || ord(substr($e, -1)) > $i - 32);
		return substr($k, 0, 32);
	}
}
