<?php

declare(strict_types=1);

namespace OCA\Fundus\Service\Imap;

/**
 * A small IMAP client (RFC 3501) for Fundus' mail index (1.1.1.120) – no PHP extension and no
 * library: a TLS socket, the few commands Fundus needs (LOGIN, LIST, EXAMINE, UID SEARCH,
 * UID FETCH) and a parser for the server's answers (atoms, quoted strings, literals, lists).
 * Reading changes nothing: every mailbox is opened with EXAMINE and bodies are fetched with
 * BODY.PEEK. Changes only on purpose: a mail opened in Fundus marked read (markSeen, 1.1.2.38),
 * moving into the trash or the spam folder (select, moveUid).
 */
class ImapClient {
	/** @var resource|null */
	private $fp = null;
	private int $tag = 0;
	private array $caps = [];

	public function __construct(private int $timeout = 30) {
	}

	public function __destruct() {
		$this->close();
	}

	/**
	 * Connects and signs in. $security: 'ssl' (implicit TLS, usually port 993), 'starttls'
	 * (usually 143) or 'none' (only for a server on the same machine or network).
	 */
	public function connect(string $host, int $port, string $security, string $user, string $pass, bool $verify = true, string $cafile = ''): void {
		$ssl = [
			'verify_peer' => $verify, 'verify_peer_name' => $verify, 'allow_self_signed' => !$verify,
			'SNI_enabled' => true, 'peer_name' => $host,
		];
		if ($cafile !== '' && is_readable($cafile)) {
			$ssl['cafile'] = $cafile;   // Nextcloud's own certificate list (a snap's PHP may know none)
		}
		$ctx = stream_context_create(['ssl' => $ssl]);
		$scheme = $security === 'ssl' ? 'ssl' : 'tcp';
		$errno = 0;
		$err = '';
		$fp = @stream_socket_client($scheme . '://' . $host . ':' . $port, $errno, $err, $this->timeout, STREAM_CLIENT_CONNECT, $ctx);
		if ($fp === false) {
			throw new ImapException('connect', 'cannot connect to ' . $host . ':' . $port . ($err !== '' ? ' – ' . $err : ''));
		}
		$this->fp = $fp;
		stream_set_timeout($fp, $this->timeout);
		$greeting = $this->readLine();
		if (!str_starts_with($greeting, '* OK') && !str_starts_with($greeting, '* PREAUTH')) {
			throw new ImapException('connect', 'unexpected greeting: ' . substr($greeting, 0, 200));
		}
		if ($security === 'starttls') {
			$this->command('STARTTLS');
			if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
				throw new ImapException('connect', 'STARTTLS failed');
			}
		}
		try {
			$this->command('LOGIN ' . $this->quote($user) . ' ' . $this->quote($pass));
		} catch (ImapException $e) {
			throw new ImapException('login', 'sign-in refused: ' . $e->getMessage());
		}
		$this->capabilities();
	}

	public function close(): void {
		if (is_resource($this->fp)) {
			try {
				@fwrite($this->fp, 'Z LOGOUT' . "\r\n");
			} catch (\Throwable $e) {
				// gone anyway
			}
			@fclose($this->fp);
		}
		$this->fp = null;
	}

	public function capabilities(): array {
		$r = $this->command('CAPABILITY');
		$caps = [];
		foreach ($r['untagged'] as $u) {
			if (strtoupper((string)($u['tokens'][0] ?? '')) === 'CAPABILITY') {
				foreach (array_slice($u['tokens'], 1) as $c) {
					if (is_string($c)) {
						$caps[strtoupper($c)] = true;
					}
				}
			}
		}
		return $this->caps = $caps;
	}

	/**
	 * All mailboxes. @return array<int,array{raw:string,name:string,flags:string[],delim:string}>
	 * raw: the name as the server knows it (modified UTF-7), name: readable.
	 */
	public function folders(): array {
		$r = $this->command('LIST "" "*"');
		$out = [];
		foreach ($r['untagged'] as $u) {
			$t = $u['tokens'];
			if (strtoupper((string)($t[0] ?? '')) !== 'LIST' || !isset($t[3])) {
				continue;
			}
			$flags = is_array($t[1]) ? array_map(fn ($f) => strtolower((string)$f), $t[1]) : [];
			$raw = (string)$t[3];
			$out[] = ['raw' => $raw, 'name' => self::decodeUtf7($raw), 'flags' => $flags, 'delim' => is_string($t[2]) ? $t[2] : '/'];
		}
		return $out;
	}

	/** Opens a mailbox read-only. @return array{validity:int,exists:int,uidnext:int} */
	public function examine(string $raw): array {
		$r = $this->command('EXAMINE ' . $this->quote($raw));
		$out = ['validity' => 0, 'exists' => 0, 'uidnext' => 0];
		foreach ($r['untagged'] as $u) {
			if (preg_match('/\[UIDVALIDITY (\d+)\]/i', $u['line'], $m)) {
				$out['validity'] = (int)$m[1];
			}
			if (preg_match('/\[UIDNEXT (\d+)\]/i', $u['line'], $m)) {
				$out['uidnext'] = (int)$m[1];
			}
			if (preg_match('/^\* (\d+) EXISTS/i', $u['line'], $m)) {
				$out['exists'] = (int)$m[1];
			}
		}
		return $out;
	}

	/** Opens a mailbox for changes (1.1.2.23: moving a mail into the trash). */
	public function select(string $raw): void {
		$this->command('SELECT ' . $this->quote($raw));
	}

	/** Marks one message of the selected mailbox as read (1.1.2.38, Jo: opened in Fundus = read). */
	public function markSeen(int $uid): void {
		$this->command('UID STORE ' . $uid . ' +FLAGS.SILENT (\\Seen)');
	}

	/** Whether the server offers an extension (MOVE, UIDPLUS …). */
	public function has(string $cap): bool {
		return isset($this->caps[strtoupper($cap)]);
	}

	/**
	 * Moves one message of the selected mailbox into another (1.1.2.23). With MOVE in one step;
	 * without it a copy, then the original is marked deleted and – with UIDPLUS – removed alone
	 * (a plain EXPUNGE would also remove other mails a client has only marked).
	 */
	public function moveUid(int $uid, string $toRaw): void {
		if ($this->has('MOVE')) {
			$this->command('UID MOVE ' . $uid . ' ' . $this->quote($toRaw));
			return;
		}
		$this->command('UID COPY ' . $uid . ' ' . $this->quote($toRaw));
		$this->command('UID STORE ' . $uid . ' +FLAGS.SILENT (\\Deleted)');
		if ($this->has('UIDPLUS')) {
			$this->command('UID EXPUNGE ' . $uid);
		}
	}

	/**
	 * @return int[] the message UIDs of the opened mailbox, ascending – without those marked deleted
	 * (1.1.1.139: a mail deleted in a client that only marks it leaves Fundus at once, not only when
	 * the client removes it for good)
	 */
	public function allUids(int $since = 0): array {
		// only those that arrived on or after a day (1.1.5.1: the admin's period for mails); IMAP counts
		// whole days in the server's time zone
		$r = $this->command('UID SEARCH UNDELETED' . ($since > 0 ? ' SINCE ' . gmdate('j-M-Y', $since) : ''));
		$out = [];
		foreach ($r['untagged'] as $u) {
			if (preg_match('/^\* SEARCH\b(.*)$/i', $u['line'], $m)) {
				foreach (preg_split('/\s+/', trim($m[1]), -1, PREG_SPLIT_NO_EMPTY) as $n) {
					$out[] = (int)$n;
				}
			}
		}
		sort($out);
		return $out;
	}

	/**
	 * The messages of the open folder not read yet (no \\Seen flag) – for the dot on unread mails (1.1.2.80).
	 *
	 * @return int[]
	 */
	public function unseenUids(): array {
		$r = $this->command('UID SEARCH UNSEEN UNDELETED');
		$out = [];
		foreach ($r['untagged'] as $u) {
			if (preg_match('/^\* SEARCH\b(.*)$/i', $u['line'], $m)) {
				foreach (preg_split('/\s+/', trim($m[1]), -1, PREG_SPLIT_NO_EMPTY) as $n) {
					$out[] = (int)$n;
				}
			}
		}
		return $out;
	}

	/**
	 * When each message of the folder arrived on the server (INTERNALDATE, 1.1.2.83): uid => time.
	 * Only the dates, cheap also for a big folder.
	 *
	 * @return array<int,int>
	 */
	public function arrivals(): array {
		$r = $this->command('UID FETCH 1:* (UID INTERNALDATE)');
		$out = [];
		foreach ($r['untagged'] as $u) {
			$items = $this->fetchItems($u['tokens']);
			if ($items === null || !isset($items['UID'], $items['INTERNALDATE'])) {
				continue;
			}
			$t = (int)(strtotime((string)$items['INTERNALDATE']) ?: 0);
			if ($t > 0) {
				$out[(int)$items['UID']] = $t;
			}
		}
		return $out;
	}

	/**
	 * Envelope, structure, size and date of some messages.
	 *
	 * @param int[] $uids
	 * @return array<int,array{uid:int,size:int,internal:int,envelope:array,structure:mixed}> uid => …
	 */
	public function fetchMeta(array $uids): array {
		if ($uids === []) {
			return [];
		}
		$r = $this->command('UID FETCH ' . implode(',', array_map('intval', $uids)) . ' (UID RFC822.SIZE INTERNALDATE ENVELOPE BODYSTRUCTURE)');
		$out = [];
		foreach ($r['untagged'] as $u) {
			$items = $this->fetchItems($u['tokens']);
			if ($items === null || !isset($items['UID'])) {
				continue;
			}
			$uid = (int)$items['UID'];
			$out[$uid] = [
				'uid' => $uid,
				'size' => (int)($items['RFC822.SIZE'] ?? 0),
				'internal' => isset($items['INTERNALDATE']) ? (int)(strtotime((string)$items['INTERNALDATE']) ?: 0) : 0,
				'envelope' => self::envelope($items['ENVELOPE'] ?? null),
				'structure' => $items['BODYSTRUCTURE'] ?? null,
			];
		}
		return $out;
	}

	/**
	 * Some parts of one message, each at most $max bytes (still in their transfer encoding).
	 *
	 * @param string[] $sections e.g. ['1', '2.1']
	 * @return array<string,string> section => bytes
	 */
	public function fetchSections(int $uid, array $sections, int $max): array {
		if ($sections === []) {
			return [];
		}
		$items = implode(' ', array_map(fn ($s) => 'BODY.PEEK[' . preg_replace('/[^0-9.]/', '', $s) . ']<0.' . $max . '>', $sections));
		$r = $this->command('UID FETCH ' . $uid . ' (UID ' . $items . ')');
		$out = [];
		foreach ($r['untagged'] as $u) {
			$f = $this->fetchItems($u['tokens']);
			if ($f === null || (int)($f['UID'] ?? 0) !== $uid) {
				continue;
			}
			foreach ($f as $k => $v) {
				if (preg_match('/^BODY\[([0-9.]+)\]/', (string)$k, $m)) {
					$out[$m[1]] = is_string($v) ? $v : '';
				}
			}
		}
		return $out;
	}

	// ------------------------------------------------------------------ structure helpers

	/**
	 * The leaves of a BODYSTRUCTURE with their section numbers.
	 *
	 * @return array<int,array{section:string,type:string,subtype:string,params:array,encoding:string,size:int,disposition:string,filename:string}>
	 */
	public static function leaves($bs, string $prefix = ''): array {
		if (!is_array($bs) || $bs === []) {
			return [];
		}
		if (is_array($bs[0])) {
			// multipart: the children first, then the subtype
			$out = [];
			$n = 0;
			foreach ($bs as $child) {
				if (!is_array($child)) {
					break;
				}
				$n++;
				$out = array_merge($out, self::leaves($child, $prefix === '' ? (string)$n : $prefix . '.' . $n));
			}
			return $out;
		}
		$type = strtolower((string)($bs[0] ?? ''));
		$sub = strtolower((string)($bs[1] ?? ''));
		$params = self::pairs($bs[2] ?? null);
		$enc = strtolower((string)($bs[5] ?? '7bit'));
		$size = (int)($bs[6] ?? 0);
		// the disposition comes after the type-specific fields: text has one more (lines),
		// message/rfc822 three more (envelope, body, lines)
		$extra = $type === 'text' ? 8 : ($type === 'message' && $sub === 'rfc822' ? 10 : 7);
		$dispo = '';
		$dParams = [];
		$d = $bs[$extra + 1] ?? null;   // after md5
		if (is_array($d) && isset($d[0]) && is_string($d[0])) {
			$dispo = strtolower($d[0]);
			$dParams = self::pairs($d[1] ?? null);
		}
		$filename = self::paramValue($dParams, 'filename');
		if ($filename === '') {
			$filename = self::paramValue($params, 'name');
		}
		$cid = is_string($bs[3] ?? null) ? trim((string)$bs[3], " <>\t") : '';
		return [[
			'section' => $prefix === '' ? '1' : $prefix,
			'type' => $type, 'subtype' => $sub, 'params' => $params, 'encoding' => $enc, 'size' => $size,
			'disposition' => $dispo, 'filename' => $filename, 'cid' => $cid,
		]];
	}

	/**
	 * The parts to read (plain and html text), the attachments (only their names) and the pictures
	 * shown inside the HTML (inline: Content-ID => section, 1.1.1.125).
	 */
	public static function textParts(array $leaves): array {
		$plain = [];
		$html = [];
		$att = [];
		$inline = [];
		foreach ($leaves as $l) {
			if (($l['cid'] ?? '') !== '' && $l['type'] === 'image' && $l['disposition'] !== 'attachment'
				&& in_array($l['subtype'], ['png', 'jpeg', 'jpg', 'gif', 'webp', 'bmp'], true)) {
				$inline[$l['cid']] = $l['section'];
				continue;
			}
			$isText = $l['type'] === 'text' && in_array($l['subtype'], ['plain', 'html'], true);
			if ($isText && $l['disposition'] !== 'attachment' && ($l['filename'] === '' || $l['disposition'] === 'inline')) {
				if ($l['subtype'] === 'plain') {
					$plain[] = $l;
				} else {
					$html[] = $l;
				}
			} elseif ($l['filename'] !== '' || $l['disposition'] === 'attachment' || !in_array($l['type'], ['text', 'multipart'], true)) {
				$att[] = ['name' => $l['filename'] !== '' ? $l['filename'] : $l['type'] . '/' . $l['subtype'], 'size' => $l['size'], 'type' => $l['type'] . '/' . $l['subtype'],
					'part' => $l['section'], 'encoding' => $l['encoding']];   // to download it (1.1.1.124); its encoding (1.2.6.46)
			}
		}
		return ['plain' => $plain, 'html' => $html, 'attachments' => $att, 'inline' => $inline];
	}

	/** Undoes the transfer encoding and turns the charset into UTF-8. */
	public static function decodePart(string $data, array $leaf): string {
		if ($leaf['encoding'] === 'base64') {
			$data = (string)base64_decode((string)preg_replace('/[^A-Za-z0-9+\/=]/', '', $data), false);
		} elseif ($leaf['encoding'] === 'quoted-printable') {
			$data = quoted_printable_decode($data);
		}
		$cs = strtoupper(trim((string)($leaf['params']['charset'] ?? 'UTF-8')));
		if ($cs !== '' && $cs !== 'UTF-8' && $cs !== 'US-ASCII') {
			$c = @mb_convert_encoding($data, 'UTF-8', $cs === 'ISO-8859-1' ? 'Windows-1252' : $cs);
			if (!is_string($c) || $c === '') {
				$c = function_exists('iconv') ? @iconv($cs, 'UTF-8//IGNORE', $data) : false;
			}
			if (is_string($c)) {
				$data = $c;
			}
		}
		if (!mb_check_encoding($data, 'UTF-8')) {
			$data = mb_convert_encoding($data, 'UTF-8', 'Windows-1252');
		}
		return $data;
	}

	/** Undoes only the transfer encoding (attachments: their bytes as they are). */
	public static function decodeBytes(string $data, string $encoding): string {
		if ($encoding === 'base64') {
			return (string)base64_decode((string)preg_replace('/[^A-Za-z0-9+\/=]/', '', $data), false);
		}
		if ($encoding === 'quoted-printable') {
			return quoted_printable_decode($data);
		}
		return $data;
	}

	/** Header words like =?UTF-8?Q?Gr=C3=BC=C3=9Fe?= in plain text. */
	public static function mimeWords(string $s): string {
		if (!str_contains($s, '=?')) {
			return $s;
		}
		if (function_exists('iconv_mime_decode')) {
			$d = @iconv_mime_decode($s, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
			if (is_string($d)) {
				return $d;
			}
		}
		return mb_decode_mimeheader($s);
	}

	/** Modified UTF-7 (mailbox names, RFC 3501 5.1.3) to UTF-8. */
	public static function decodeUtf7(string $s): string {
		return (string)preg_replace_callback('/&([A-Za-z0-9+,]*)-/', function ($m) {
			if ($m[1] === '') {
				return '&';
			}
			$b = base64_decode(strtr($m[1], ',', '/'), false);
			$u = $b === false ? false : @mb_convert_encoding($b, 'UTF-8', 'UTF-16BE');
			return is_string($u) ? $u : $m[0];
		}, $s);
	}

	/** @return array{date:int,subject:string,from:array,to:array,cc:array,messageId:string} */
	public static function envelope($e): array {
		$addr = function ($list): array {
			$out = [];
			foreach (is_array($list) ? $list : [] as $a) {
				if (!is_array($a) || !isset($a[2])) {
					continue;
				}
				$mail = (string)($a[2] ?? '') . (isset($a[3]) && $a[3] !== null ? '@' . $a[3] : '');
				$out[] = ['name' => self::mimeWords((string)($a[0] ?? '')), 'mail' => $mail];
			}
			return $out;
		};
		$e = is_array($e) ? $e : [];
		$date = isset($e[0]) && is_string($e[0]) ? strtotime(preg_replace('/\s*\([^)]*\)\s*$/', '', $e[0])) : false;
		return [
			'date' => $date ?: 0,
			'subject' => trim(self::mimeWords((string)($e[1] ?? ''))),
			'from' => $addr($e[2] ?? null),
			'to' => $addr($e[5] ?? null),
			'cc' => $addr($e[6] ?? null),
			'messageId' => (string)($e[9] ?? ''),
		];
	}

	/** "Name <mail>, …" for display and the index. */
	public static function addrLine(array $list): string {
		return implode(', ', array_map(fn ($a) => $a['name'] !== '' ? $a['name'] . ' <' . $a['mail'] . '>' : $a['mail'], $list));
	}

	/** A parameter, also in RFC 2231 form (filename*=UTF-8''%C3%9C…, split into filename*0*, *1* …). */
	private static function paramValue(array $p, string $key): string {
		$star = null;
		$parts = [];
		foreach ($p as $k => $v) {
			if ($k === $key . '*') {
				$star = (string)$v;
			} elseif (preg_match('/^' . preg_quote($key, '/') . '\*(\d+)(\*?)$/', $k, $m)) {
				$parts[(int)$m[1]] = [(string)$v, $m[2] === '*'];
			}
		}
		if ($parts !== []) {
			ksort($parts);
			$enc = $parts[array_key_first($parts)][1];
			$star = implode('', array_map(fn ($x) => $x[0], $parts));
			if (!$enc) {
				return self::mimeWords($star);
			}
		}
		if ($star !== null) {
			if (preg_match("/^([^']*)'[^']*'(.*)$/s", $star, $m)) {
				$cs = $m[1] !== '' ? strtoupper($m[1]) : 'UTF-8';
				$v = rawurldecode($m[2]);
				$c = $cs === 'UTF-8' ? $v : @mb_convert_encoding($v, 'UTF-8', $cs);
				return is_string($c) ? $c : $v;
			}
			return rawurldecode($star);
		}
		return self::mimeWords((string)($p[$key] ?? ''));
	}

	private static function pairs($l): array {
		$out = [];
		if (is_array($l)) {
			for ($i = 0; $i + 1 < count($l); $i += 2) {
				$out[strtolower((string)$l[$i])] = (string)$l[$i + 1];
			}
		}
		return $out;
	}

	// ------------------------------------------------------------------ protocol

	/** "* 12 FETCH (KEY value KEY value …)" → [KEY => value]; null for other answers. */
	private function fetchItems(array $t): ?array {
		if (count($t) < 3 || strtoupper((string)$t[1]) !== 'FETCH' || !is_array($t[2])) {
			return null;
		}
		$l = $t[2];
		$out = [];
		for ($i = 0; $i + 1 < count($l); $i += 2) {
			$out[strtoupper((string)$l[$i])] = $l[$i + 1];
		}
		return $out;
	}

	private function quote(string $s): string {
		if (preg_match('/[\x00-\x1f\x7f-\xff]/', $s)) {
			// a literal for anything outside plain ASCII (passwords with umlauts)
			return "\x00LIT" . base64_encode($s) . "\x00";
		}
		return '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], $s) . '"';
	}

	/**
	 * Sends one command and reads until its tagged answer.
	 *
	 * @return array{untagged:array<int,array{line:string,tokens:array}>,status:string}
	 */
	private function command(string $cmd): array {
		if (!is_resource($this->fp)) {
			throw new ImapException('connect', 'not connected');
		}
		$tag = 'F' . (++$this->tag);
		// literals ({n} + continuation) for the parts quote() marked
		$parts = preg_split('/\x00LIT([A-Za-z0-9+\/=]*)\x00/', $tag . ' ' . $cmd, -1, PREG_SPLIT_DELIM_CAPTURE);
		for ($i = 0; $i < count($parts); $i++) {
			if ($i % 2 === 0) {
				$chunk = $parts[$i];
				if ($i + 1 < count($parts)) {
					$lit = (string)base64_decode($parts[$i + 1]);
					$this->write($chunk . '{' . strlen($lit) . "}\r\n");
					$cont = $this->readLine();
					if (!str_starts_with($cont, '+')) {
						throw new ImapException('protocol', 'literal refused');
					}
					$parts[$i + 1] = '';
					$this->write($lit);
					$i++;
					continue;
				}
				$this->write($chunk . "\r\n");
			}
		}
		$untagged = [];
		while (true) {
			[$line, $tokens] = $this->readResponse();
			if (str_starts_with($line, $tag . ' ')) {
				$rest = substr($line, strlen($tag) + 1);
				if (stripos($rest, 'OK') !== 0) {
					throw new ImapException('command', trim(preg_replace('/^(NO|BAD)\s*/i', '', $rest) ?? $rest));
				}
				return ['untagged' => $untagged, 'status' => $rest];
			}
			if (str_starts_with($line, '* ')) {
				array_shift($tokens);   // the "*"
				$untagged[] = ['line' => $line, 'tokens' => $tokens];
			}
			// "+ …" continuation lines are not expected here
		}
	}

	private function write(string $s): void {
		$len = strlen($s);
		$off = 0;
		while ($off < $len) {
			$n = @fwrite($this->fp, substr($s, $off));
			if ($n === false || $n === 0) {
				throw new ImapException('connect', 'connection lost while sending');
			}
			$off += $n;
		}
	}

	private function readLine(): string {
		$l = @fgets($this->fp);
		if ($l === false) {
			$meta = is_resource($this->fp) ? stream_get_meta_data($this->fp) : [];
			throw new ImapException('connect', !empty($meta['timed_out']) ? 'the server does not answer' : 'connection lost');
		}
		return rtrim($l, "\r\n");
	}

	private function readBytes(int $n): string {
		$out = '';
		while (strlen($out) < $n) {
			$chunk = @fread($this->fp, min(65536, $n - strlen($out)));
			if ($chunk === false || $chunk === '') {
				$meta = stream_get_meta_data($this->fp);
				if (!empty($meta['timed_out']) || feof($this->fp)) {
					throw new ImapException('connect', 'connection lost while reading');
				}
				continue;
			}
			$out .= $chunk;
		}
		return $out;
	}

	/**
	 * One whole answer (a line, plus the literals and further lines it announces) as text of
	 * its first line and as a token tree.
	 *
	 * @return array{0:string,1:array}
	 */
	private function readResponse(): array {
		$first = $this->readLine();
		$segments = [];   // ['t', text] or ['l', literal]
		$line = $first;
		while (true) {
			if (preg_match('/\{(\d+)\+?\}$/', $line, $m)) {
				$segments[] = ['t', substr($line, 0, -strlen($m[0]))];
				$segments[] = ['l', $this->readBytes((int)$m[1])];
				$line = $this->readLine();
				continue;
			}
			$segments[] = ['t', $line];
			break;
		}
		$tokens = [];
		foreach ($segments as [$k, $v]) {
			if ($k === 'l') {
				$tokens[] = ['s', $v];
			} else {
				foreach (self::tokenize($v) as $t) {
					$tokens[] = $t;
				}
			}
		}
		$pos = 0;
		return [$first, self::tree($tokens, $pos)];
	}

	/** @return array<int,array> tokens: ['(' ], [')'], ['s', string], ['n'] (NIL) */
	private static function tokenize(string $s): array {
		$out = [];
		$i = 0;
		$n = strlen($s);
		while ($i < $n) {
			$c = $s[$i];
			if ($c === ' ') {
				$i++;
			} elseif ($c === '(' || $c === ')') {
				$out[] = [$c];
				$i++;
			} elseif ($c === '"') {
				$v = '';
				$i++;
				while ($i < $n && $s[$i] !== '"') {
					if ($s[$i] === '\\' && $i + 1 < $n) {
						$i++;
					}
					$v .= $s[$i];
					$i++;
				}
				$i++;
				$out[] = ['s', $v];
			} else {
				$v = '';
				while ($i < $n && $s[$i] !== ' ' && $s[$i] !== '(' && $s[$i] !== ')') {
					if ($s[$i] === '[') {
						// "BODY[1.2]", "[UIDVALIDITY 5]": brackets belong to the atom, spaces and all
						$j = strpos($s, ']', $i);
						$j = $j === false ? $n - 1 : $j;
						$v .= substr($s, $i, $j - $i + 1);
						$i = $j + 1;
						continue;
					}
					$v .= $s[$i];
					$i++;
				}
				$out[] = strtoupper($v) === 'NIL' ? ['n'] : ['s', $v];
			}
		}
		return $out;
	}

	private static function tree(array $tokens, int &$pos): array {
		$out = [];
		while ($pos < count($tokens)) {
			$t = $tokens[$pos++];
			if ($t[0] === '(') {
				$out[] = self::tree($tokens, $pos);
			} elseif ($t[0] === ')') {
				return $out;
			} elseif ($t[0] === 'n') {
				$out[] = null;
			} else {
				$out[] = $t[1];
			}
		}
		return $out;
	}
}
