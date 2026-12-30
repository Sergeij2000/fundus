<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\Http\Client\IClientService;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\ITempManager;
use Psr\Log\LoggerInterface;

/**
 * Text recognition for scanned PDFs (1.1.1.71).
 *
 * The OCR itself is done by ocrmypdf on the server, behind a small local service
 * (tools/ocr/fundus_ocr.py, set up with tools/ocr/fundus_ocr_setup.sh): Fundus in a Nextcloud
 * snap or container cannot start programs of the host, but it can ask a local address. The
 * setup script tells Nextcloud the address and a shared key (app values ocr_url, ocr_key);
 * without them – a hosted Nextcloud, say – the admin page does not offer OCR at all.
 *
 * The admin switches it on for everyone and picks the languages. Indexing notes PDFs with
 * little text per page; the background job (OcrJob) looks at each again, sends it to the
 * service, and saves the answer as a new version of the same file (the original stays in
 * Nextcloud's version history; the file keeps its date). Pages with text stay as they are.
 */
class OcrService {
	public const ST_QUEUED = 0;
	public const ST_DONE = 1;
	public const ST_FAILED = 2;
	public const ST_HASTEXT = 3;
	public const ST_SKIPPED = 4;
	/** Handed to the service, the result not fetched yet (1.1.1.78). */
	public const ST_SENT = 5;

	/** The service this Fundus brings along (SERVICE in tools/ocr/fundus_ocr.py); an older one is told on the admin page. */
	public const SERVICE = 18;

	/** Fewer letters than this per page (on average): a scan. A page of text has a few thousand. */
	public const SPARSE = 200;
	public const MAX_BYTES = 300 * 1024 * 1024;
	public const DEFAULT_LANGS = ['deu', 'eng'];
	private const MAX_TRIES = 3;
	/**
	 * Notes of PDFs set aside for good (1.2.6.45, Jo: the same signed PDFs failed again on every "try again"):
	 * signed ones cannot be changed without breaking their signature; the admin sets others aside by hand.
	 */
	public const NOTE_SIGNED = 'signed – cannot be changed';
	public const NOTE_HIDDEN = 'set aside: ';
	/** Waiting to be recognised once more: its earlier recognition gave nonsense (1.2.6.53). */
	public const NOTE_REDO = 'redo';
	/** Its own text is nonsense (1.3.6.20, TextSound, rule 3): the pages are read from their picture, the text is kept beside the file, which stays as it is. */
	public const NOTE_READ = 'read';
	/** As NOTE_ALL, but from a service before 17: that one kept the first pages as if they were all when its time was over (cutShort()). */
	public const NOTE_BESIDE = 'text kept beside the file';
	/** The text of all pages lies beside the file (1.3.6.33) … */
	public const NOTE_ALL = 'text of all pages kept beside the file';
	/** … but for these: "12, 15-17". */
	public const NOTE_LACKS = 'text kept beside the file; not readable: ';
	/** Recognised, the text is in the file – but not of these pages (service 18, 1.3.6.35: very large ones, or recognising them took too long). */
	public const NOTE_LEFT = 'recognised; pages left without text: ';
	/** A service before 17 read this many pages in one go: up to here nothing can be missing. */
	private const ONE_GO = 20;
	private const NOTE_OLD = 'read: waits for a newer OCR service';
	public const NOTE_NOGAIN = 'recognised again – no better text';
	/** PDFs handed to the service at a time: it works on one, the next waits there. */
	// PDFs handed to the service at a time (1.1.1.92, Jo: no progress to be seen): with only 2 the
	// service idled most of the 5 minutes between two runs – about 24 PDFs an hour at most. The
	// service takes up to 20.
	private const MAX_OUT = 16;

	private ?array $infoCache = null;

	public function __construct(
		private IConfig $config,
		private IDBConnection $db,
		private IClientService $http,
		private IRootFolder $root,
		private ITempManager $temp,
		private TextExtractor $extractor,
		private LoggerInterface $logger,
	) {
	}

	// ------------------------------------------------------------------ settings

	/** Address and key set by the setup script: only then is there anything to offer. */
	public function configured(): bool {
		return $this->url() !== '' && $this->key() !== '';
	}

	/** @var array<string,array{0:float,1:string}> */
	private array $freshCache = [];

	/**
	 * A setting as it is in the database now (1.1.1.87): a background run lasts minutes and Nextcloud
	 * keeps the settings it read at its start – switching OCR off or choosing another folder on the
	 * admin page did not reach a run already going, which then went on adding PDFs of the old folder.
	 * Read anew at most every 10 seconds.
	 */
	private function fresh(string $key, string $default): string {
		$now = microtime(true);
		if (isset($this->freshCache[$key]) && $now - $this->freshCache[$key][0] < 10) {
			return $this->freshCache[$key][1];
		}
		$v = null;
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('configvalue')->from('appconfig')
				->where($qb->expr()->eq('appid', $qb->createNamedParameter('fundus')))
				->andWhere($qb->expr()->eq('configkey', $qb->createNamedParameter($key)));
			$r = $qb->executeQuery();
			$row = $r->fetch();
			$r->closeCursor();
			$v = $row === false ? $default : (string)$row['configvalue'];
		} catch (\Throwable $e) {
			$v = $this->config->getAppValue('fundus', $key, $default);
		}
		$this->freshCache[$key] = [$now, $v];
		return $v;
	}

	/** Configured and switched on by the admin. */
	public function active(): bool {
		return $this->configured() && $this->fresh('ocr_on', '0') === '1';
	}

	private function url(): string {
		$u = rtrim(trim($this->config->getAppValue('fundus', 'ocr_url', '')), '/');
		return preg_match('#^https?://[^\s]+$#i', $u) ? $u : '';
	}

	private function key(): string {
		return trim($this->config->getAppValue('fundus', 'ocr_key', ''));
	}

	/** The chosen languages (tesseract codes), Deutsch and English unless the admin chose others. */
	public function langs(): array {
		$v = trim($this->config->getAppValue('fundus', 'ocr_langs', ''));
		$l = $v === '' ? self::DEFAULT_LANGS : array_values(array_filter(explode('+', $v), fn ($x) => preg_match('/^[a-z][a-z_]{1,15}$/', $x)));
		return $l !== [] ? $l : self::DEFAULT_LANGS;
	}

	/**
	 * Which PDFs of a user are recognised – each user's own choice in the personal settings
	 * (1.1.1.97, Jo; before, one folder for all on the admin page): own switch (on by default),
	 * folders to recognise in ('' in the list = all files, the default) and folders to leave out
	 * (none by default). Paths in the user's files.
	 * @return array{on:bool, folders:list<string>, skip:list<string>, oversample:bool}
	 */
	public function userScope(string $uid): array {
		if (isset($this->scopeCache[$uid])) {
			return $this->scopeCache[$uid];
		}
		$f = self::normList($this->config->getUserValue($uid, 'fundus', 'ocr_folders', ''), true);
		return $this->scopeCache[$uid] = [
			'on' => $this->config->getUserValue($uid, 'fundus', 'ocr_user_on', '1') === '1',
			'folders' => $f === [] ? [''] : $f,
			'skip' => self::normList($this->config->getUserValue($uid, 'fundus', 'ocr_skip', '')),
			'oversample' => $this->config->getUserValue($uid, 'fundus', 'ocr_oversample', '0') === '1',   // off by default (Jo)
		];
	}

	/** @var array<string, array{on:bool, folders:list<string>, skip:list<string>, oversample:bool}> */
	private array $scopeCache = [];

	public static function normFolder(string $f): string {
		$f = trim(str_replace('\\', '/', $f));
		$f = '/' . trim((string)preg_replace('#/+#', '/', $f), '/');
		return $f === '/' ? '' : $f;
	}

	/**
	 * @return list<string> the folders of a list written with commas, semicolons or line breaks;
	 * with $root '/' stays as '' (all files), otherwise it is dropped
	 */
	public static function normList(string $s, bool $root = false): array {
		$out = [];
		foreach (preg_split('/[,;\n\r]+/', $s) ?: [] as $x) {
			if (trim($x) === '') {
				continue;
			}
			$f = self::normFolder($x);
			if (($f !== '' || $root) && !in_array($f, $out, true)) {
				$out[] = $f;
			}
		}
		return in_array('', $out, true) ? [''] : $out;
	}

	private static function under(string $path, string $folder): bool {
		return $folder === '' || $path === $folder || str_starts_with($path, $folder . '/');
	}

	/** Is this PDF of this user to be recognised? (path relative to the owner's files, starting with "/") */
	public function inScope(string $uid, string $path): bool {
		// a failed result kept for looking at (badName) is no scan to recognise
		if (str_ends_with(mb_strtolower($path, 'UTF-8'), self::BAD_SUFFIX)) {
			return false;
		}
		$sc = $this->userScope($uid);
		if (!$sc['on']) {
			return false;
		}
		$in = false;
		foreach ($sc['folders'] as $f) {
			if (self::under($path, $f)) {
				$in = true;
				break;
			}
		}
		if (!$in) {
			return false;
		}
		foreach ($sc['skip'] as $x) {
			if (self::under($path, $x)) {
				return false;
			}
		}
		return true;
	}

	/** For the personal settings. */
	public function userSettings(string $uid): array {
		$sc = $this->userScope($uid);
		return ['on' => $sc['on'], 'folders' => array_map(fn ($f) => $f === '' ? '/' : $f, $sc['folders']), 'skip' => $sc['skip'],
			'oversample' => $sc['oversample'],
			'adminOn' => $this->active()];
	}

	/**
	 * The user's own choice saved; when it changed, this user's waiting PDFs are looked through
	 * anew at the next run. @return the new settings
	 */
	public function saveUser(string $uid, array $p): array {
		$before = $this->userScope($uid);
		if (array_key_exists('on', $p)) {
			$v = $p['on'] === true || $p['on'] === 1 || $p['on'] === '1' || $p['on'] === 'true';
			$this->config->setUserValue($uid, 'fundus', 'ocr_user_on', $v ? '1' : '0');
		}
		if (array_key_exists('oversample', $p)) {
			$v = $p['oversample'] === true || $p['oversample'] === 1 || $p['oversample'] === '1' || $p['oversample'] === 'true';
			$this->config->setUserValue($uid, 'fundus', 'ocr_oversample', $v ? '1' : '0');
		}
		foreach (['folders' => true, 'skip' => false] as $k => $root) {
			if (!array_key_exists($k, $p)) {
				continue;
			}
			$raw = is_array($p[$k]) ? implode(',', array_map('strval', $p[$k])) : (string)$p[$k];
			if (preg_match('#(^|/)\.\.(/|$)#', str_replace('\\', '/', $raw))) {
				throw new \InvalidArgumentException('invalid folder');
			}
			$list = self::normList($raw, true);
			if (!$root && in_array('', $list, true)) {
				// "/" left out would mean nothing at all – that is what the switch is for (Jo)
				throw new \InvalidArgumentException('root not allowed');
			}
			$this->config->setUserValue($uid, 'fundus', $k === 'folders' ? 'ocr_folders' : 'ocr_skip',
				implode("\n", $k === 'folders' ? ($list === [''] ? [] : $list) : $list));
		}
		unset($this->scopeCache[$uid]);
		$now = $this->userScope($uid);
		unset($now['oversample'], $before['oversample']);   // the size of recognition changes no list
		if ($now != $before) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_ocr')->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_QUEUED, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
			$qb->executeStatement();
			$this->config->setAppValue('fundus', 'ocr_backfill', '');
		}
		return $this->userSettings($uid);
	}

	/**
	 * Small scans recognised larger (1.1.1.83, Jo: a small photo read "CX1ABC…" for "X1ABC…"):
	 * the pages are taken at 400 dpi for the recognition; the pictures in the PDF stay as they are.
	 * Each user's own choice since 1.1.1.98 (Jo; before, the admin's for all), off by default.
	 */
	public const OVERSAMPLE = 400;

	public function oversample(string $uid): bool {
		return $this->userScope($uid)['oversample'];
	}

	/** What the service says about itself: {service, ocrmypdf, langs}, null if it does not answer. */
	public function info(int $timeout = 4): ?array {
		if ($this->infoCache !== null) {
			return $this->infoCache;
		}
		if (!$this->configured()) {
			return null;
		}
		try {
			$r = $this->http->newClient()->get($this->url() . '/info', [
				'timeout' => $timeout,
				'headers' => ['X-Fundus-Key' => $this->key()],
				'nextcloud' => ['allow_local_address' => true],
				'http_errors' => false,
			]);
			if ($r->getStatusCode() !== 200) {
				return null;
			}
			$d = json_decode((string)$r->getBody(), true);
			if (!is_array($d) || !isset($d['langs']) || !is_array($d['langs'])) {
				return null;
			}
			// the service's self-test at its start (service 10, Fundus 1.2.2.5): pending, ok or failed + detail
			$st = is_array($d['selftest'] ?? null) ? $d['selftest'] : null;
			return $this->infoCache = ['service' => (string)($d['service'] ?? ''), 'ocrmypdf' => (string)($d['ocrmypdf'] ?? ''), 'jobs' => (int)($d['jobs'] ?? 0),
				'ffmpeg' => (string)($d['ffmpeg'] ?? ''),   // service 12 (1.2.7.83): stills of videos
				'langs' => array_values(array_map('strval', $d['langs'])),
				'osd' => isset($d['osd']) ? (bool)$d['osd'] : null,   // page orientation model (1.2.6.53; dropped here until 1.2.7.108)
				'selftest' => $st === null ? null : ['state' => (string)($st['state'] ?? ''), 'detail' => (string)($st['detail'] ?? ''), 't' => (int)($st['t'] ?? 0)]];
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** The number of the service that answers (SERVICE), 0: none does. */
	private function serviceNo(): int {
		return (int)(($this->info() ?? [])['service'] ?? 0);
	}

	/** The service answered and its self-test failed (an old service without a self-test: never). */
	public function selftestFailed(): bool {
		$i = $this->info();
		$failed = ($i['selftest']['state'] ?? '') === 'failed';
		$was = $this->config->getAppValue('fundus', 'ocr_selftest_failed', '') === '1';
		if ($failed !== $was && $i !== null) {
			$this->config->setAppValue('fundus', 'ocr_selftest_failed', $failed ? '1' : '');
			if ($failed) {
				$this->logger->error('Fundus OCR: the service failed its self-test, no PDFs are sent: ' . ($i['selftest']['detail'] ?? ''), ['app' => 'fundus']);
			}
		}
		return $failed;
	}

	/** For the admin page; null = no service set up – the page shows no OCR part at all. */
	public function settings(): ?array {
		if (!$this->configured()) {
			return null;
		}
		$this->settleSigned();
		$info = $this->info();
		return [
			'aside' => $this->asideCounts(),
			'on' => $this->config->getAppValue('fundus', 'ocr_on', '0') === '1',
			'url' => $this->url(),
			'reachable' => $info !== null,
			'selftest' => $info['selftest'] ?? null,
			'version' => $info['ocrmypdf'] ?? '',
			'jobs' => $info['jobs'] ?? 0,
			'osd' => $info['osd'] ?? null,   // page orientation model there (1.2.6.53); null: an older service
			'available' => $info['langs'] ?? [],
			'langs' => $this->langs(),
			'halt' => $this->halted(),
			'speed' => $this->speed(),
			'counts' => $this->counts(),
			'failedList' => $this->failedList(),
		];
	}

	/** Admin changes: on (bool), lang ({code: bool}). @return the new settings */
	public function save(array $p): array {
		$this->freshCache = [];
		if (!$this->configured()) {
			throw new \InvalidArgumentException('no OCR service');
		}
		if (array_key_exists('on', $p)) {
			$on = $p['on'] === true || $p['on'] === 1 || $p['on'] === '1' || $p['on'] === 'true';
			$was = $this->config->getAppValue('fundus', 'ocr_on', '0') === '1';
			$this->config->setAppValue('fundus', 'ocr_on', $on ? '1' : '0');
			$this->freshCache = [];
			if ($on) {
				$this->config->deleteAppValue('fundus', 'ocr_halt');   // switched on again: goes on after a stop
			}
			if ($on && !$was) {
				// the PDFs read before: looked through once by the background job
				$this->config->setAppValue('fundus', 'ocr_backfill', '');
			}
		}
		if (isset($p['lang']) && is_array($p['lang'])) {
			$l = $this->langs();
			foreach ($p['lang'] as $code => $want) {
				$code = (string)$code;
				if (!preg_match('/^[a-z][a-z_]{1,15}$/', $code)) {
					continue;
				}
				$want = $want === true || $want === 1 || $want === '1' || $want === 'true';
				$l = $want ? array_values(array_unique(array_merge($l, [$code]))) : array_values(array_diff($l, [$code]));
			}
			if ($l === []) {
				throw new \InvalidArgumentException('at least one language');
			}
			$this->config->setAppValue('fundus', 'ocr_langs', implode('+', $l));
		}
		$this->freshCache = [];   // what was just written counts at once
		return $this->settings() ?? [];
	}

	// ------------------------------------------------------------------ the list of PDFs

	/** Few letters per page? (the same rule at indexing and before sending) */
	public static function sparse(string $text, int $pages): bool {
		$letters = mb_strlen((string)preg_replace('/\s+/u', '', $text));
		return $letters < self::SPARSE * max(1, $pages);
	}

	/**
	 * Indexing read a PDF: little text per page → it waits for OCR (once – unless the file has
	 * changed since its row was settled).
	 */
	public function noteIndexed(int $fileId, string $owner, string $path, string $text, int $pages, int $mtime, bool $broken = false): void {
		if ($pages <= 0) {
			return;
		}
		try {
			// waiting because its text was taken for nonsense, and now it is read rightly, or only its spaces are missing and the service has recognised
			// it before (TextSound, rule 3; 1.3.6.22: 1 000 scans recognised long ago waited for days)
			$row = $this->row($fileId);
			$ours = $row !== null && ($row['ms'] ?? null) !== null && (int)$row['mtime'] === $mtime;
			$again = $broken && !($ours && !TextSound::unreadable($text));
			if ($row !== null && (int)$row['state'] === self::ST_QUEUED && ($row['note'] ?? '') === self::NOTE_READ && !$again) {
				if ($broken || $ours || !self::sparse($text, $pages)) {
					$this->setState($fileId, $ours ? self::ST_DONE : self::ST_HASTEXT, null, (int)$row['tries'], $mtime, true);
					return;
				}
				$this->setState($fileId, self::ST_QUEUED, null, 0, $mtime);   // too little text: a scan like any other
			}
			if ($broken && !$again) {
				return;
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: could not settle a PDF: ' . $e->getMessage(), ['app' => 'fundus']);
		}
		if (!$this->active() || !$this->inScope($owner, $path) || (!$broken && !self::sparse($text, $pages))) {
			return;
		}
		try {
			$row = $this->row($fileId);
			if ($row === null) {
				$this->db->insertIgnoreConflict('fundus_ocr', ['file_id' => $fileId, 'owner' => $owner, 'state' => self::ST_QUEUED,
					'tries' => 0, 'mtime' => $mtime, 'updated' => time()] + ($broken ? ['note' => self::NOTE_READ] : []));
			} elseif ($broken) {
				if (!in_array((int)$row['state'], [self::ST_QUEUED, self::ST_SENT], true)
					&& ((int)$row['mtime'] !== $mtime || !in_array((string)($row['note'] ?? ''), [self::NOTE_NOGAIN, self::NOTE_OLD], true))) {
					$this->setState($fileId, self::ST_QUEUED, self::NOTE_READ, 0, $mtime);
				}
			} elseif ((int)$row['state'] !== self::ST_QUEUED && (int)$row['mtime'] !== $mtime) {
				$this->setState($fileId, self::ST_QUEUED, null, 0, $mtime);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: could not note a PDF: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/**
	 * All users' PDFs by state; sent = of the waiting ones those at the service now, hour = settled
	 * in the last hour, last = when the last one was recognised (1.1.1.92).
	 * @return array{queued:int, done:int, failed:int, hastext:int, skipped:int, sent:int, hour:int, last:int}
	 */
	public function counts(): array {
		$c = ['queued' => 0, 'done' => 0, 'failed' => 0, 'hastext' => 0, 'skipped' => 0, 'sent' => 0, 'hour' => 0, 'last' => 0];
		$names = [self::ST_QUEUED => 'queued', self::ST_SENT => 'queued', self::ST_DONE => 'done', self::ST_FAILED => 'failed', self::ST_HASTEXT => 'hastext', self::ST_SKIPPED => 'skipped'];
		try {
			$qb = $this->db->getQueryBuilder();
			// only files that still exist (1.1.1.82, Jo: deleted ones stayed in the counts)
			$qb->select('o.state')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_ocr', 'o')
				->innerJoin('o', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'o.file_id'))->groupBy('o.state');
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$k = $names[(int)$row['state']] ?? null;
				if ($k !== null) {
					$c[$k] += (int)$row['n'];
				}
				if ((int)$row['state'] === self::ST_SENT) {
					$c['sent'] = (int)$row['n'];
				}
			}
			$r->closeCursor();
			$c['hour'] = $this->settledSince(time() - 3600, null);
			$qb = $this->db->getQueryBuilder();
			$qb->selectAlias($qb->func()->max('updated'), 'm')->from('fundus_ocr')
				->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_DONE, IQueryBuilder::PARAM_INT)));
			$r = $qb->executeQuery();
			$c['last'] = (int)(($r->fetch() ?: [])['m'] ?? 0);
			$r->closeCursor();
		} catch (\Throwable $e) {
		}
		return $c;
	}

	/**
	 * The failed PDFs for the admin page, newest first (1.1.1.94, Jo): when, whose, where, why and a
	 * link that opens the Files app in its folder (/f/<id> – works for the owner of the file).
	 * @return list<array{id:int, owner:string, path:string, t:int, why:string, url:string}>
	 */
	public function failedList(int $max = 200): array {
		$out = [];
		try {
			$url = \OCP\Server::get(\OCP\IURLGenerator::class);
			$qb = $this->db->getQueryBuilder();
			$qb->select('o.file_id', 'o.owner', 'o.note', 'o.updated', 'd.path')->from('fundus_ocr', 'o')
				->innerJoin('o', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'o.file_id'))
				->where($qb->expr()->eq('o.state', $qb->createNamedParameter(self::ST_FAILED, IQueryBuilder::PARAM_INT)))
				->orderBy('o.updated', 'DESC')->setMaxResults($max);
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$id = (int)$row['file_id'];
				$out[] = ['id' => $id, 'owner' => (string)$row['owner'], 'path' => (string)$row['path'], 't' => (int)$row['updated'],
					'why' => (string)($row['note'] ?? ''), 'url' => $url->linkToRoute('files.view.showFile', ['fileid' => $id])];
			}
			$r->closeCursor();
		} catch (\Throwable $e) {
		}
		return $out;
	}

	/**
	 * The failed PDFs as one zip, for looking at them (1.1.2.38, Jo: to hand them on for diagnosis).
	 * Only the files the admin $uid may open himself – his own and those shared with him; another
	 * user's files are left out (only counted). Beside each PDF its kept failed result, if there is
	 * one, and failed.txt with date, path and reason of each.
	 * @return array{path: string, files: int, left: int}|null  null: no zip possible here
	 */
	public function failedZip(string $uid, int $maxBytes = 500 * 1024 * 1024): ?array {
		if (!class_exists(\ZipArchive::class)) {
			return null;
		}
		$mine = $this->root->getUserFolder($uid);
		$tmp = $this->temp->getTemporaryFile('.zip');
		$zip = new \ZipArchive();
		if ($tmp === false || $zip->open($tmp, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
			return null;
		}
		$lines = [];
		$files = 0;
		$left = 0;
		$bytes = 0;
		$used = [];
		foreach ($this->failedList(1000) as $f) {
			$node = $mine->getById((int)$f['id'])[0] ?? null;
			if (!$node instanceof File) {
				$left++;   // not his to see
				continue;
			}
			$rel = ltrim((string)$mine->getRelativePath($node->getPath()), '/');
			if ($rel === '' || isset($used[$rel])) {
				continue;
			}
			$size = (int)$node->getSize();
			if ($bytes + $size > $maxBytes) {
				$lines[] = $this->localTime('Y-m-d H:i', (int)$f['t']) . "\t" . $rel . "\tNOT IN THE ZIP (size limit)\t" . $f['why'];
				continue;
			}
			try {
				$this->zipAdd($zip, $rel, $node);
			} catch (\Throwable $e) {
				$lines[] = $this->localTime('Y-m-d H:i', (int)$f['t']) . "\t" . $rel . "\tNOT READABLE: " . $e->getMessage() . "\t" . $f['why'];
				continue;
			}
			$used[$rel] = true;
			$bytes += $size;
			$files++;
			$lines[] = $this->localTime('Y-m-d H:i', (int)$f['t']) . "\t" . $rel . "\t" . $f['why'];
			// the failed result kept beside it (an implausible OCR result)
			try {
				$bad = self::badName($node->getName());
				$dir = $node->getParent();
				if ($dir->nodeExists($bad)) {
					$b = $dir->get($bad);
					if ($b instanceof File && $bytes + (int)$b->getSize() <= $maxBytes) {
						$this->zipAdd($zip, dirname($rel) === '.' ? $bad : dirname($rel) . '/' . $bad, $b);
						$bytes += (int)$b->getSize();
					}
				}
			} catch (\Throwable $e) {
			}
		}
		try {
			$ver = (string)\OCP\Server::get(\OCP\App\IAppManager::class)->getAppVersion('fundus');
		} catch (\Throwable $e) {
			$ver = '';
		}
		$head = "Fundus " . $ver . " – failed OCR PDFs, " . $this->localTime('Y-m-d H:i') . "\n"
			. $files . " PDF(s) in this zip" . ($left > 0 ? ", " . $left . " of other users left out (not shared with you)" : '') . "\n\n"
			. "date\tpath\treason\n";
		$zip->addFromString('failed.txt', $head . implode("\n", $lines) . "\n");
		$zip->close();
		return ['path' => $tmp, 'files' => $files, 'left' => $left];
	}

	/** One file into the zip by way of a temporary copy – read only when the zip is closed, not held in memory. */
	private function zipAdd(\ZipArchive $zip, string $name, File $node): void {
		$tmp = $this->temp->getTemporaryFile();
		if ($tmp === false) {
			throw new \RuntimeException('cannot be read');
		}
		$this->copyTo($node, $tmp);
		if (!$zip->addFile($tmp, $name)) {
			throw new \RuntimeException('cannot be put in the zip');
		}
	}

	/** PDFs settled (recognised, had text, failed, skipped) since then – of one owner or of all. */
	private function settledSince(int $since, ?string $owner): int {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select($qb->func()->count('*'))->from('fundus_ocr')
				->where($qb->expr()->in('state', $qb->createNamedParameter([self::ST_DONE, self::ST_FAILED, self::ST_HASTEXT, self::ST_SKIPPED], IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->gte('updated', $qb->createNamedParameter($since, IQueryBuilder::PARAM_INT)));
			if ($owner !== null) {
				$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
			}
			$r = $qb->executeQuery();
			$n = (int)$r->fetchOne();
			$r->closeCursor();
			return $n;
		} catch (\Throwable $e) {
			return 0;
		}
	}

	/**
	 * For the progress display (1.1.1.73): {done, total} of this user's PDFs on the list while some
	 * still wait; null when nothing waits or OCR is off.
	 */
	public function progress(string $uid): ?array {
		$halt = !$this->active() && $this->configured() ? $this->halted() : null;
		if (!$this->active() && $halt === null) {
			return null;
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('o.state')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_ocr', 'o')
				->innerJoin('o', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'o.file_id'))
				->where($qb->expr()->eq('o.owner', $qb->createNamedParameter($uid)))->groupBy('o.state');
			$r = $qb->executeQuery();
			$total = 0;
			$queued = 0;
			while ($row = $r->fetch()) {
				$total += (int)$row['n'];
				if ((int)$row['state'] === self::ST_QUEUED || (int)$row['state'] === self::ST_SENT) {
					$queued += (int)$row['n'];
				}
			}
			$r->closeCursor();
		} catch (\Throwable $e) {
			return null;
		}
		if ($halt !== null) {
			// stopped after an error (1.1.1.80): the row says so until the admin switches OCR on again
			return $queued > 0 ? ['done' => $total - $queued, 'total' => $total, 'halted' => true] : null;
		}
		// hour: this user's PDFs settled in the last hour – shows that and how fast it goes (1.1.1.92)
		return $queued > 0 ? ['done' => $total - $queued, 'total' => $total, 'hour' => $this->settledSince(time() - 3600, $uid)] : null;
	}

	/**
	 * OCR state of these files for the list and the viewer (1.1.1.79, Jo's "3", failed ones in red):
	 * file id => ['s' => 'done', 't' => when, 'miss' => pages that could not be read] or ['s' => 'failed', 'why' => reason]. Shown also after
	 * OCR was switched off – the text layer stays in the file.
	 * @param int[] $ids
	 * @return array<int,array>
	 */
	/** A user's PDFs that went through text recognition (filter "OCR", 1.1.1.106). @return array<int,bool> */
	public function doneOrFailed(string $uid): array {
		$out = [];
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'updated')->from('fundus_ocr')
				->where($qb->expr()->in('state', $qb->createNamedParameter([self::ST_DONE, self::ST_FAILED], IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = max(1, (int)$row['updated']);   // when it was settled (1.1.2.81: "Recently recognised")
			}
			$r->closeCursor();
		} catch (\Throwable $e) {
		}
		return $out;
	}

	public function stateMap(array $ids): array {
		if ($ids === []) {
			return [];
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'state', 'updated', 'note')->from('fundus_ocr')
				->where($qb->expr()->in('state', $qb->createNamedParameter([self::ST_DONE, self::ST_FAILED], IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter(array_values(array_unique($ids)), IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			$out = [];
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = (int)$row['state'] === self::ST_DONE
					? ['s' => 'done', 't' => (int)$row['updated']] + self::missOf((string)($row['note'] ?? ''))
					: ['s' => 'failed', 'why' => (string)($row['note'] ?? '')];
			}
			$r->closeCursor();
			return $out;
		} catch (\Throwable $e) {
			return [];   // no table yet (before the migration): nothing to show
		}
	}

	/** The pages missing, as noted by readNote() or leftNote(). @return array{miss?:string} */
	private static function missOf(string $note): array {
		foreach ([self::NOTE_LACKS, self::NOTE_LEFT] as $p) {
			if (str_starts_with($note, $p)) {
				return ['miss' => substr($note, strlen($p))];
			}
		}
		return [];
	}

	/**
	 * Stopped after an error (1.1.1.80, Jo: not let loose on all data unchecked): OCR switches itself
	 * off, the file in question stays as it was, and the admin page says which file and why. Only
	 * switching it on again on the admin page goes on. @return {t, path, owner, why} or null
	 */
	public function halted(): ?array {
		$h = json_decode($this->config->getAppValue('fundus', 'ocr_halt', ''), true);
		return is_array($h) ? $h : null;
	}

	private bool $stopped = false;
	/** How long ocrmypdf worked on the PDF being fetched (seconds, from the service) and its pages. */
	private ?float $lastSecs = null;
	/** The service's state of the PDF collect() last asked about. */
	private string $lastState = '';
	private int $lastPages = 0;
	/** The service's recognised text of the result being written (1.1.2.92), null when it sent none. */
	private ?string $sideText = null;
	/** The result was too big for Fundus' PDF reader: its text is kept from the service's text. */
	private bool $sideNeeded = false;

	/** The error: noted at the file, OCR off, the reason kept for the admin page and the log. */
	private function halt(int $fileId, string $owner, string $why, int $tries, int $mtime, ?\OCP\Files\Node $node = null): void {
		$this->setState($fileId, self::ST_FAILED, mb_substr($why, 0, 250), $tries, $mtime);
		$path = '';
		try {
			$node = $node ?? ($this->root->getUserFolder($owner)->getById($fileId)[0] ?? null);
			$path = $node !== null ? (string)$this->root->getUserFolder($owner)->getRelativePath($node->getPath()) : '';
		} catch (\Throwable $e) {
		}
		$this->config->setAppValue('fundus', 'ocr_on', '0');
		$this->freshCache = [];
		$this->config->setAppValue('fundus', 'ocr_halt', (string)json_encode(['t' => time(), 'path' => $path, 'owner' => $owner, 'why' => mb_substr($why, 0, 300)]));
		$this->stopped = true;
		$this->logger->warning('Fundus OCR stopped after an error – ' . $owner . ':' . $path . ': ' . $why
			. ' – the file is unchanged; switch OCR on again in the administration settings → Fundus', ['app' => 'fundus']);
	}

	/**
	 * "Empty the queue" on the admin page (1.1.1.85, Jo): the waiting PDFs and those handed to the
	 * service leave the list; the files stay as they are. What the service is working on is given
	 * up there too. Switching OCR on again later looks through the folder anew. @return how many
	 */
	public function clearQueue(): int {
		$jobs = [];
		foreach ($this->rows(self::ST_SENT, 1000) as $row) {
			if ((string)($row['job'] ?? '') !== '') {
				$jobs[] = (string)$row['job'];
			}
		}
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_ocr')->where($qb->expr()->in('state', $qb->createNamedParameter([self::ST_QUEUED, self::ST_SENT], IQueryBuilder::PARAM_INT_ARRAY)));
		$n = $qb->executeStatement();
		if ($this->configured()) {
			foreach ($jobs as $job) {
				[$code] = $this->ask('DELETE', '/jobs/' . rawurlencode($job), ['timeout' => 5]);
				if ($code === 0) {
					break;   // the service is not there: it forgets them by itself after a day
				}
			}
		}
		return $n;
	}

	/** ocrmypdf refused a PDF because of its digital signature (1.2.6.45). */
	public static function signed(string $why): bool {
		return (bool)preg_match('/DigitalSignatureError|has a digital signature/i', $why);
	}

	/**
	 * The signed PDFs that failed before 1.2.6.45 set aside for good (each time the admin page or the job looks):
	 * they would fail again on every "try again". @return how many
	 */
	public function settleSigned(): int {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_ocr')->set('state', $qb->createNamedParameter(self::ST_SKIPPED, IQueryBuilder::PARAM_INT))
				->set('note', $qb->createNamedParameter(self::NOTE_SIGNED))
				->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_FAILED, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->like('note', $qb->createNamedParameter('%DigitalSignatureError%')));
			return $qb->executeStatement();
		} catch (\Throwable $e) {
			return 0;
		}
	}

	/**
	 * Failed PDFs set aside by the admin (1.2.6.45): out of the list of failed ones and out of "try again" –
	 * unless the file changes (noteIndexed puts a changed one on the list again). @return how many
	 */
	public function setAside(array $ids): int {
		return OneCommit::run($this->db, fn () => $this->setAsideInOne($ids));
	}

	private function setAsideInOne(array $ids): int {
		$n = 0;
		foreach (array_unique(array_map('intval', $ids)) as $id) {
			$row = $this->row($id);
			if ($row !== null && (int)$row['state'] === self::ST_FAILED) {
				$this->setState($id, self::ST_SKIPPED, mb_substr(self::NOTE_HIDDEN . (string)($row['note'] ?? ''), 0, 250), (int)$row['tries'], (int)$row['mtime']);
				$n++;
			}
		}
		return $n;
	}

	/** The PDFs the admin set aside back among the failed ones (1.2.6.45). @return how many */
	public function bringBack(): int {
		return OneCommit::run($this->db, fn () => $this->bringBackInOne());
	}

	private function bringBackInOne(): int {
		$n = 0;
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'note', 'tries', 'mtime')->from('fundus_ocr')
			->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_SKIPPED, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->like('note', $qb->createNamedParameter($this->db->escapeLikeParameter(self::NOTE_HIDDEN) . '%')));
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		foreach ($rows as $row) {
			$this->setState((int)$row['file_id'], self::ST_FAILED, mb_substr((string)$row['note'], strlen(self::NOTE_HIDDEN)), (int)$row['tries'], (int)$row['mtime']);
			$n++;
		}
		return $n;
	}

	/** How many are set aside: signed ones and by hand (1.2.6.45). @return array{signed:int, hand:int} */
	public function asideCounts(): array {
		$out = ['signed' => 0, 'hand' => 0];
		try {
			foreach (['signed' => self::NOTE_SIGNED, 'hand' => $this->db->escapeLikeParameter(self::NOTE_HIDDEN) . '%'] as $k => $like) {
				$qb = $this->db->getQueryBuilder();
				$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_ocr')
					->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_SKIPPED, IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->like('note', $qb->createNamedParameter($like)));
				$r = $qb->executeQuery();
				$out[$k] = (int)$r->fetchOne();
				$r->closeCursor();
			}
		} catch (\Throwable $e) {
		}
		return $out;
	}

	/**
	 * Once (1.2.6.53, Jo: a page scanned sideways carried nonsense text): PDFs recognised before whose text
	 * is nonsense – few real words – are recognised once more, turned upright where needed; the earlier text layer is
	 * replaced. In steps, as far as the time goes. @return how many were put on the list
	 */
	public function findGarbled(float $deadline): int {
		if ($this->config->getAppValue('fundus', 'ocr_redo_done', '') === '1') {
			return 0;
		}
		$n = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of 100
			$last = (int)$this->config->getAppValue('fundus', 'ocr_redo_last', '0');
			try {
				$qb = $this->db->getQueryBuilder();
				$qb->select('o.file_id', 'o.tries', 'o.mtime', 'd.content')->from('fundus_ocr', 'o')
					->innerJoin('o', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'o.file_id'))
					->where($qb->expr()->eq('o.state', $qb->createNamedParameter(self::ST_DONE, IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->gt('o.file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
					->orderBy('o.file_id')->setMaxResults(100);
				$r = $qb->executeQuery();
				$rows = $r->fetchAll();
				$r->closeCursor();
			} catch (\Throwable $e) {
				return $n;
			}
			if ($rows === []) {
				$this->config->setAppValue('fundus', 'ocr_redo_done', '1');
				if ($n > 0) {
					$this->logger->info('Fundus OCR: ' . $n . ' PDFs with nonsense text put on the list again', ['app' => 'fundus']);
				}
				return $n;
			}
			OneCommit::run($this->db, function () use ($rows, &$n, &$last): void {
				foreach ($rows as $row) {
					$text = is_resource($row['content']) ? (string)stream_get_contents($row['content']) : (string)$row['content'];
					if (OcrQuality::garbled($text)) {
						$this->setState((int)$row['file_id'], self::ST_QUEUED, self::NOTE_REDO, 0, (int)$row['mtime']);
						$n++;
					}
					$last = (int)$row['file_id'];
				}
			});
			$this->config->setAppValue('fundus', 'ocr_redo_last', (string)$last);
		}
		return $n;
	}

	/** "Try the failed ones again" on the admin page. @return how many */
	public function retryFailed(): int {
		// OCR stopped after an error: switched on again in the same go (1.1.2.88, Jo: "the button can do
		// that itself, in the right order") – first the failed ones back on the list, then on. Only after
		// a stop: switched off by hand it stays off.
		$stopped = $this->config->getAppValue('fundus', 'ocr_halt', '') !== ''
			&& $this->config->getAppValue('fundus', 'ocr_on', '0') !== '1';
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_ocr')->set('state', $qb->createNamedParameter(self::ST_QUEUED, IQueryBuilder::PARAM_INT))
			->set('tries', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT))->set('note', $qb->createNamedParameter(null, IQueryBuilder::PARAM_NULL))
			->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_FAILED, IQueryBuilder::PARAM_INT)));
		$n = $qb->executeStatement();
		if ($stopped && $this->configured()) {
			$this->config->setAppValue('fundus', 'ocr_nover', '0');
			$this->config->setAppValue('fundus', 'ocr_on', '1');
			$this->config->deleteAppValue('fundus', 'ocr_halt');
			$this->freshCache = [];
		}
		return $n;
	}

	/**
	 * Once after switching on: the PDFs read before with little text are put on the list. The
	 * pages are not known here, so every PDF with a short text comes; the job looks at each again.
	 */
	private function backfill(): int {
		$n = 0;
		$last = 0;
		do {   // commits: one per step of 500
			$qb = $this->db->getQueryBuilder();
			$qb->select('d.file_id', 'd.owner', 'd.mtime', 'd.path')->from('fundus_docs', 'd')
				->leftJoin('d', 'fundus_ocr', 'o', $qb->expr()->eq('o.file_id', 'd.file_id'))
				->where($qb->expr()->eq('d.mimetype', $qb->createNamedParameter('application/pdf')))
				->andWhere($qb->expr()->in('d.status', $qb->createNamedParameter([IndexStore::STATUS_OK, IndexStore::STATUS_NAMEONLY], IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->isNull('o.file_id'))
				->andWhere($qb->expr()->gt('d.file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->orX(
					$qb->expr()->isNull('d.content'),
					$qb->expr()->lt($qb->func()->octetLength('d.content'), $qb->createNamedParameter(self::SPARSE * 20, IQueryBuilder::PARAM_INT))
				))
				->orderBy('d.file_id')->setMaxResults(500);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			OneCommit::run($this->db, function () use ($rows, &$n, &$last): void {
				foreach ($rows as $row) {
					$last = (int)$row['file_id'];
					if (!$this->inScope((string)$row['owner'], (string)$row['path'])) {
						continue;   // each user's own folders (1.1.1.97)
					}
					$n += $this->db->insertIgnoreConflict('fundus_ocr', ['file_id' => $last, 'owner' => (string)$row['owner'],
						'state' => self::ST_QUEUED, 'tries' => 0, 'mtime' => 0, 'updated' => time()]);
				}
			});
		} while (count($rows) === 500);
		return $n;
	}

	// ------------------------------------------------------------------ the background work

	/**
	 * One run of the background job (1.1.1.78): results the service has finished are fetched and
	 * saved, then new PDFs are handed over – it never waits for ocrmypdf itself (before, a long
	 * PDF held up all of Nextcloud's background jobs for up to half an hour). @return PDFs handed over
	 */
	public function run(float $deadline): int {
		if (!$this->active()) {
			return 0;
		}
		// the server's storage full (1.2.0.2): pause instead of failing PDF after PDF; goes on by itself
		$guard = \OCP\Server::get(SpaceGuard::class);
		$guard->watch();
		if ($guard->critical()) {
			return 0;
		}
		// the service failed its self-test (1.2.2.5): no PDF is sent – each would only fail; the admin
		// page names the reason; after the service is repaired and restarted it goes on by itself
		if ($this->selftestFailed()) {
			return 0;
		}
		$this->stopped = false;
		$this->forgetGone();
		$this->settleSigned();
		$this->readAgain();
		$this->cutShort(min($deadline, microtime(true) + 30));
		$this->findGarbled($deadline);
		if ($this->config->getAppValue('fundus', 'ocr_backfill', '') !== '1') {
			$added = $this->backfill();
			$this->config->setAppValue('fundus', 'ocr_backfill', '1');
			if ($added > 0) {
				$this->logger->info('Fundus OCR: ' . $added . ' PDFs read before are looked at', ['app' => 'fundus']);
			}
		}
		// 1. what the service has finished
		$out = 0;
		$parked = [];
		foreach ($this->rows(self::ST_SENT, 50) as $row) {   // commits: one per PDF handed to or taken from the OCR service
			if ($this->stopped) {
				return 0;
			}
			$r = $this->collect($row);
			if ($r === 'down') {
				return 0;
			}
			if ($r === 'waiting') {
				$out++;
				if ($this->lastState === 'queued') {
					$parked[(string)$row['owner']][] = $row;   // at the service, not started yet
				}
			}
		}
		// 2. new PDFs for the service – the users take turns (1.1.1.123): one user's thousands of
		// old PDFs no longer hold up another user's new one. Each user's newest file first.
		$sent = 0;
		$seen = [];
		[$waiting, $atService] = $this->perOwner();
		$out -= $this->rebalance($waiting, $atService, $parked);
		while (!$this->stopped && $out < self::MAX_OUT && microtime(true) < $deadline && $waiting !== []) {   // commits: one per PDF handed to or taken from the OCR service
			$owner = self::nextOwner($waiting, $atService, self::MAX_OUT);
			if ($owner === null) {
				break;   // every waiting user has their share at the service
			}
			$qb = $this->db->getQueryBuilder();
			$qb->select('*')->from('fundus_ocr')
				->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_QUEUED, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)))
				->orderBy('mtime', 'DESC')->addOrderBy('file_id', 'DESC')->setMaxResults(1);
			if ($seen !== []) {
				$qb->andWhere($qb->expr()->notIn('file_id', $qb->createNamedParameter(array_keys($seen), IQueryBuilder::PARAM_INT_ARRAY)));
			}
			$r = $qb->executeQuery();
			$row = $r->fetch();
			$r->closeCursor();
			if ($row === false) {
				unset($waiting[$owner]);
				continue;
			}
			$seen[(int)$row['file_id']] = true;
			$res = $this->hand($row);
			if ($res === 'down' || $res === 'busy') {
				break;
			}
			if ($res === 'sent') {
				$sent++;
				$out++;
				$atService[$owner] = ($atService[$owner] ?? 0) + 1;
			}
			if (--$waiting[$owner] <= 0) {
				unset($waiting[$owner]);
			}
		}
		return $sent;
	}

	/**
	 * Places at the service shared fairly (1.1.1.123): a user with more than an equal share there
	 * gives back PDFs the service has not started yet, as many as others need who have PDFs
	 * waiting – they go back on the list (the newest last handed over first). @return how many
	 * @param array<string,int> $waiting
	 * @param array<string,int> $atService
	 * @param array<string,list<array>> $parked
	 */
	private function rebalance(array &$waiting, array &$atService, array $parked): int {
		$users = array_unique(array_merge(array_keys(array_filter($waiting)), array_keys(array_filter($atService))));
		if (count($users) < 2) {
			return 0;
		}
		$share = max(1, intdiv(self::MAX_OUT, count($users)));
		$need = 0;
		foreach ($waiting as $u => $n) {
			if ($n > 0) {
				$need += max(0, min($n, $share - ($atService[(string)$u] ?? 0)));
			}
		}
		$back = 0;
		foreach ($parked as $u => $rows) {
			$u = (string)$u;
			while ($need > 0 && ($atService[$u] ?? 0) > $share && $rows !== []) {   // commits: one per PDF handed to or taken from the OCR service
				$row = array_pop($rows);
				[$code] = $this->ask('DELETE', '/jobs/' . rawurlencode((string)$row['job']), ['timeout' => 5]);
				if ($code === 0) {
					return $back;   // the service is not there
				}
				$this->setState((int)$row['file_id'], self::ST_QUEUED, self::wanted($row), (int)$row['tries'], (int)$row['mtime']);
				$atService[$u]--;
				$waiting[$u] = ($waiting[$u] ?? 0) + 1;
				$need--;
				$back++;
			}
		}
		return $back;
	}

	/** What is wanted of a PDF that goes back on the list: only its text, its text once more, or (null) simply recognised (1.3.6.35: "once more" was forgotten). */
	private static function wanted(array $row): ?string {
		return in_array($row['note'] ?? '', [self::NOTE_READ, self::NOTE_REDO], true) ? $row['note'] : null;
	}

	/** Per user: PDFs waiting and PDFs at the service now. @return array{0:array<string,int>,1:array<string,int>} */
	private function perOwner(): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('owner', 'state')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_ocr')
			->where($qb->expr()->in('state', $qb->createNamedParameter([self::ST_QUEUED, self::ST_SENT], IQueryBuilder::PARAM_INT_ARRAY)))
			->groupBy('owner', 'state');
		$r = $qb->executeQuery();
		$waiting = [];
		$atService = [];
		while ($row = $r->fetch()) {
			if ((int)$row['state'] === self::ST_QUEUED) {
				$waiting[(string)$row['owner']] = (int)$row['n'];
			} else {
				$atService[(string)$row['owner']] = (int)$row['n'];
			}
		}
		$r->closeCursor();
		return [$waiting, $atService];
	}

	/**
	 * Whose PDF goes next: the waiting user with the fewest at the service (ties: by name, so the
	 * order is the same every time). A user gets at most an equal share of the places while
	 * others wait too – the places of one who has nothing waiting are free for the others.
	 * @param array<string,int> $waiting
	 * @param array<string,int> $atService
	 */
	public static function nextOwner(array $waiting, array $atService, int $places): ?string {
		if ($waiting === []) {
			return null;
		}
		$share = max(1, intdiv($places, count($waiting)));
		$best = null;
		foreach ($waiting as $owner => $n) {
			$owner = (string)$owner;
			$have = $atService[$owner] ?? 0;
			if ($n <= 0 || (count($waiting) > 1 && $have >= $share)) {
				continue;
			}
			if ($best === null || $have < ($atService[$best] ?? 0) || ($have === ($atService[$best] ?? 0) && strcmp($owner, $best) < 0)) {
				$best = $owner;
			}
		}
		return $best;
	}

	/**
	 * Rows of files that no longer exist (deleted, or left Fundus' index) go (1.1.1.82): they were
	 * still counted on the admin page and in the progress bar.
	 */
	private function forgetGone(): void {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('o.file_id')->from('fundus_ocr', 'o')
				->leftJoin('o', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'o.file_id'))
				->where($qb->expr()->isNull('d.file_id'))
				->andWhere($qb->expr()->neq('o.state', $qb->createNamedParameter(self::ST_SENT, IQueryBuilder::PARAM_INT)))
				->setMaxResults(1000);
			$r = $qb->executeQuery();
			$ids = array_map('intval', array_column($r->fetchAll(), 'file_id'));
			$r->closeCursor();
			if ($ids !== []) {
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_ocr')->where($qb->expr()->in('file_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)));
				$qb->executeStatement();
			}
		} catch (\Throwable $e) {
			// tidied next time
		}
	}

	/** @return list<array> rows in one state */
	private function rows(int $state, int $max): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('*')->from('fundus_ocr')->where($qb->expr()->eq('state', $qb->createNamedParameter($state, IQueryBuilder::PARAM_INT)))
			->orderBy('updated')->setMaxResults($max);
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		return $rows;
	}

	/** One request to the service. @return [status code, body] – code 0: no answer */
	private function ask(string $method, string $path, array $opt = []): array {
		$opt += ['timeout' => 30];
		$opt['headers'] = ($opt['headers'] ?? []) + ['X-Fundus-Key' => $this->key()];
		$opt['nextcloud'] = ['allow_local_address' => true];
		$opt['http_errors'] = false;
		try {
			$client = $this->http->newClient();
			$resp = match ($method) {
				'POST' => $client->post($this->url() . $path, $opt),
				'DELETE' => $client->delete($this->url() . $path, $opt),
				default => $client->get($this->url() . $path, $opt),
			};
			$body = isset($opt['sink']) ? '' : (string)$resp->getBody();
			return [$resp->getStatusCode(), $body];
		} catch (\Throwable $e) {
			// an answer with an error status may come as an exception: then it is still an answer
			$r = method_exists($e, 'getResponse') ? $e->getResponse() : null;
			if ($r === null) {
				$this->logger->warning('Fundus OCR: the service does not answer: ' . $e->getMessage(), ['app' => 'fundus']);
				return [0, ''];
			}
			return [(int)$r->getStatusCode(), (string)$r->getBody()];
		}
	}

	/**
	 * A still of a video from the service (1.2.7.83): $body holds the first $head bytes of the video, then its last
	 * ones ($size in all), or the whole video. @return [status code, the JPEG or the error answer] – 0: no answer
	 */
	public function still(int $size, int $head, $body, int $length): array {
		return $this->ask('POST', '/still?size=' . $size . '&head=' . $head, [
			'body' => $body,
			'headers' => ['Content-Type' => 'application/octet-stream', 'Content-Length' => (string)$length],
			'timeout' => $length < $size ? 120 : 900,
		]);
	}

	/** The error text of a service answer. */
	private static function why(int $code, string $body): string {
		$d = json_decode($body, true);
		return mb_substr(is_array($d) ? trim(($d['error'] ?? 'error') . (!empty($d['detail']) ? ': ' . $d['detail'] : '')) : 'HTTP ' . $code, 0, 250);
	}

	/** A PDF handed over before: finished? Then saved. @return 'done' | 'waiting' | 'down' */
	private function collect(array $row): string {
		$fileId = (int)$row['file_id'];
		$job = (string)($row['job'] ?? '');
		$tries = (int)$row['tries'];
		if ($job === '') {
			$this->setState($fileId, self::ST_QUEUED, null, $tries, 0);
			return 'done';
		}
		[$code, $body] = $this->ask('GET', '/jobs/' . rawurlencode($job), ['timeout' => 15]);
		if ($code === 0 || $code === 403 || $code >= 500) {
			if ($code !== 0) {
				$this->logger->warning('Fundus OCR: service answered ' . $code . ' (' . self::why($code, $body) . ')', ['app' => 'fundus']);
			}
			return 'down';
		}
		if ($code === 404) {
			// the service lost it (restarted, or an older service without jobs): handed over again – with what is wanted of it (1.3.6.26: "only the text" was forgotten)
			$this->setState($fileId, self::ST_QUEUED, self::wanted($row), $tries, 0);
			return 'done';
		}
		$st = json_decode($body, true);
		$state = is_array($st) ? (string)($st['state'] ?? '') : '';
		$this->lastSecs = is_array($st) && isset($st['secs']) ? (float)$st['secs'] : null;
		$this->lastState = $state;
		if ($state === 'queued' || $state === 'running') {
			return 'waiting';
		}
		if ($state !== 'done') {
			// ocrmypdf could not read this PDF (e.g. encrypted): only this one fails, OCR goes on (1.1.1.93)
			$why = 'ocrmypdf: ' . self::why(422, $body);
			if (self::signed($why)) {
				// signed (1.2.6.45): it stays as it is, for good – no failure, nothing to try again
				$this->setState($fileId, self::ST_SKIPPED, self::NOTE_SIGNED, $tries + 1, (int)$row['mtime']);
				$this->ask('DELETE', '/jobs/' . rawurlencode($job), ['timeout' => 15]);
				return 'done';
			}
			$this->setState($fileId, self::ST_FAILED, mb_substr($why, 0, 250), $tries + 1, (int)$row['mtime']);
			$this->logger->warning('Fundus OCR: ' . $row['owner'] . ': file ' . $fileId . ': ' . $why, ['app' => 'fundus']);
			$this->ask('DELETE', '/jobs/' . rawurlencode($job), ['timeout' => 15]);
			return 'done';
		}
		if (($row['note'] ?? '') === self::NOTE_READ) {
			[$tc, $tb] = $this->ask('GET', '/jobs/' . rawurlencode($job) . '/text', ['timeout' => 120]);
			if ($tc === 0) {
				return 'down';
			}
			$this->keepRead($row, $tc === 200 ? $this->sideClean((string)$tb) : '', is_array($st['missing'] ?? null) ? self::readNote($st['missing']) : self::NOTE_BESIDE);
			$this->ask('DELETE', '/jobs/' . rawurlencode($job), ['timeout' => 15]);
			return 'done';
		}
		$out = $this->ownTemp();
		if ($out === false) {
			return 'waiting';
		}
		try {
			[$code] = $this->ask('GET', '/jobs/' . rawurlencode($job) . '/pdf', ['timeout' => 300, 'sink' => $out]);
			if ($code === 0) {
				return 'down';
			}
			clearstatcache(true, $out);
			$head = (string)@file_get_contents($out, false, null, 0, 1024);
			if ($code !== 200 || filesize($out) < 100 || !str_contains($head, '%PDF')) {
				$this->halt($fileId, (string)$row['owner'], 'no PDF came back from the OCR service', $tries + 1, (int)$row['mtime']);
			} else {
				// the recognised text as plain text, from service 6 on (1.1.2.92): checks and indexes a
				// result too big for Fundus' PDF reader
				$this->sideText = null;
				[$tc, $tb] = $this->ask('GET', '/jobs/' . rawurlencode($job) . '/text', ['timeout' => 120]);
				if ($tc === 200 && is_string($tb)) {
					$this->sideText = $tb;
				}
				$this->writeResult($row, $out, is_array($st['missing'] ?? null) ? self::leftNote($st['missing']) : null);
				$this->sideText = null;
			}
			$this->ask('DELETE', '/jobs/' . rawurlencode($job), ['timeout' => 15]);
			return 'done';
		} finally {
			@unlink($out);
		}
	}

	/**
	 * The PDF with text replaces the file – unless it changed meanwhile, and only when the result is
	 * plausible (1.1.1.80, Jo): it can be read, has as many pages as the original, is neither far
	 * smaller nor far larger, and now holds text. Anything else stops OCR (halt) and the file stays
	 * as it was. No text recognised at all (a photo, an empty page) is no error: the file stays too.
	 */
	/**
	 * Name of the failed result beside the PDF: "Scan.pdf" → "Scan.ocrmypdf_error.pdf" (1.1.1.100,
	 * Jo: still a PDF that opens with a tap; before "Scan.pdf.ocrmypdf_error")
	 */
	public static function badName(string $pdf): string {
		$base = preg_replace('/\.pdf$/i', '', $pdf) ?? $pdf;
		return $base . self::BAD_SUFFIX;
	}

	public const BAD_SUFFIX = '.ocrmypdf_error.pdf';

	/** The failed result beside the PDF (badName); @return its name, null if not possible */
	private function keepBad(File $node, string $pdf): ?string {
		try {
			$dir = $node->getParent();
			$name = self::badName($node->getName());
			$this->dropOld($dir, $node->getName());
			$fh = fopen($pdf, 'rb');
			if ($fh === false) {
				return null;
			}
			try {
				if ($dir->nodeExists($name)) {
					$bad = $dir->get($name);
					if (!$bad instanceof File) {
						return null;
					}
					$bad->putContent($fh);
				} else {
					$dir->newFile($name, $fh);
				}
			} finally {
				if (is_resource($fh)) {
					fclose($fh);
				}
			}
			return $name;
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: the failed result could not be kept: ' . $e->getMessage(), ['app' => 'fundus']);
			return null;
		}
	}

	/** The failed result under its name before 1.1.1.100 ("Scan.pdf.ocrmypdf_error") goes. */
	private function dropOld(\OCP\Files\Folder $dir, string $pdfName): void {
		try {
			if ($dir->nodeExists($pdfName . '.ocrmypdf_error')) {
				$dir->get($pdfName . '.ocrmypdf_error')->delete();
			}
		} catch (\Throwable $e) {
		}
	}

	/** A failed result of an earlier try goes once the PDF is recognised. */
	private function dropBad(File $node): void {
		try {
			$dir = $node->getParent();
			$name = self::badName($node->getName());
			if ($dir->nodeExists($name)) {
				$dir->get($name)->delete();
			}
			$this->dropOld($dir, $node->getName());
		} catch (\Throwable $e) {
		}
	}

	/** @param ?string $left the note about pages the service left without text (leftNote()) */
	private function writeResult(array $row, string $pdf, ?string $left = null): void {
		$fileId = (int)$row['file_id'];
		$owner = (string)$row['owner'];
		$mtime = (int)$row['mtime'];
		$tries = (int)$row['tries'];
		$orig = false;
		try {
			$node = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? null;
			if (!$node instanceof File) {
				$this->delete($fileId);   // gone meanwhile
				return;
			}
			if ((int)$node->getMTime() !== $mtime) {
				$this->setState($fileId, self::ST_QUEUED, null, $tries, 0);   // changed: looked at anew
				return;
			}
			// the plausibility check
			$orig = $this->ownTemp();
			if ($orig === false) {
				return;   // no room for a copy now: fetched again next time
			}
			$this->copyTo($node, $orig);
			// A crash guard (1.1.2.84): reading the PDFs for the check could run out of memory and end
			// the whole cron job – then the same PDF came again every few minutes. The file is noted
			// before and cleared after; found still noted, the check is skipped as "too heavy".
			$mark = $this->config->getAppValue('fundus', 'ocr_reading', '');
			if ($mark === (string)$fileId) {
				$this->config->deleteAppValue('fundus', 'ocr_reading');
				$kept = $this->keepBad($node, $pdf);
				$note = 'the PDF is too heavy for Fundus\' PDF reader (the check ran out of memory) – the file is unchanged' . ($kept !== null ? '; the result is kept as ' . $kept : '');
				$this->setState($fileId, self::ST_FAILED, mb_substr($note, 0, 250), $tries + 1, $mtime);
				return;
			}
			$this->config->setAppValue('fundus', 'ocr_reading', (string)$fileId);
			try {
				$why = $this->implausible($orig, $pdf, ($row['note'] ?? '') === self::NOTE_REDO);
			} finally {
				$this->config->deleteAppValue('fundus', 'ocr_reading');
			}
			if ($why === 'nogain' || ($why === 'notext' && ($row['note'] ?? '') === self::NOTE_REDO)) {
				$this->setState($fileId, self::ST_DONE, self::NOTE_NOGAIN, $tries + 1, $mtime);   // stays as it is, not tried again
				return;
			}
			if ($why === 'notext' && $left !== null) {
				$this->setState($fileId, self::ST_DONE, $left, $tries + 1, $mtime);   // nothing to save, but not because nothing is on it: said as such
				return;
			}
			if ($why === 'notext') {
				$this->setState($fileId, self::ST_SKIPPED, 'no text recognised', $tries + 1, $mtime);
				return;
			}
			if ($why !== null) {
				// An implausible result marks this one PDF as failed and OCR goes on (1.1.1.93, Jo: a
				// much smaller result stopped everything). The file stays unchanged; the result is put
				// beside it as "<name>.ocrmypdf_error.pdf" to be looked at (badName).
				$kept = $this->keepBad($node, $pdf);
				$note = $why . ' – the file is unchanged' . ($kept !== null ? '; the result is kept as ' . $kept : '');
				$this->setState($fileId, self::ST_FAILED, mb_substr($note, 0, 250), $tries + 1, $mtime);
				$rel = (string)$this->root->getUserFolder($owner)->getRelativePath($node->getPath());
				$this->logger->warning('Fundus OCR: ' . $owner . ':' . $rel . ': ' . $note, ['app' => 'fundus']);
				return;
			}
			// the original must be kept by Nextcloud's versions (1.1.1.86, Jo: no older version was
			// there): without the versions app nothing is replaced
			$vm = $this->versionManager();
			$user = $this->ownerUser($owner);
			if ($vm === null || $user === null) {
				$this->halt($fileId, $owner, 'Nextcloud versions are not available – the original could not be kept, so the file was not replaced', $tries + 1, $mtime, $node);
				return;
			}
			$origSize = (int)filesize($orig);
			$origHash = (string)hash_file('sha256', $orig);   // before the write (1.1.2.87, see ownTemp)
			$want = filesize($pdf);
			// Nextcloud keeps the version before a write only for the user signed in – in the
			// background nobody is (1.1.2.32, Jo: "Nextcloud kept no version", the version list held only
			// the file itself). So the write happens as the file's owner.
			$this->asOwner($user, function () use ($node, $pdf) {
				$fh = @fopen($pdf, 'rb');
				if (!is_resource($fh)) {
					throw new \RuntimeException('the OCR result is not readable – nothing was written');   // never an empty file (1.1.2.87)
				}
				try {
					$node->putContent($fh);   // a new version; the one before stays in the version history
				} finally {
					if (is_resource($fh)) {
						fclose($fh);
					}
				}
			});
			// The file keeps the date of now for the moment; once the original is found in the version
			// list it gets the original's date plus one minute (below). (1.1.1.71–85 gave it back the
			// very same old date: Nextcloud names versions by date, so the kept original then counted
			// as the current file and vanished from the version list.)
			$now = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? null;
			if (!$now instanceof File || (int)$now->getSize() !== $want) {
				$this->halt($fileId, $owner, 'the new file has not the expected size after saving – check its version history', $tries + 1, $mtime, $node);
				return;
			}
			// is the original in the version list? If not, it is put back and OCR stops
			if (!$this->originalKept($vm, $user, $now, $origHash, $origSize, $mtime)) {
				// what Nextcloud had right after the write (before the putting back changes the list)
				$diag = $this->versionDiag($vm, $user, $now, $origSize) . $this->fsDiag();
				// a second later, so the putting back gets its own date: in the same second Nextcloud
				// took it for the same version and kept none of it (1.1.2.24, Jo: the file stayed the
				// OCR result although the note said the original was put back)
				sleep(1);
				// Never write without the original in hand (1.1.2.87, Jo: the copy was gone, nothing was
				// read – and the file was saved EMPTY). The copy here, else the original from the
				// version list; neither of them: the file is left as it is (the OCR result).
				$this->asOwner($user, function () use ($now, $orig, $origHash, $origSize, $vm, $user) {
					clearstatcache(true, $orig);
					$fh = is_file($orig) && (int)filesize($orig) === $origSize ? fopen($orig, 'rb') : false;
					if (!is_resource($fh)) {
						$fh = $this->versionStream($vm, $user, $now, $origHash);
					}
					if (!is_resource($fh)) {
						return;
					}
					try {
						$now->putContent($fh);
					} finally {
						if (is_resource($fh)) {
							fclose($fh);
						}
					}
				});
				// what Nextcloud had (1.1.2.23, Jo: "now and then"): the versions found and the kind of
				// storage, so the cause shows on the admin page and in the log
				$back = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? $now;
				$ok = $back instanceof File && (int)$back->getSize() === $origSize;
				$why = 'Nextcloud kept no version of the original (' . $diag
					. ') – ' . ($ok ? 'the original was put back, the file is unchanged'
						: 'putting the original back FAILED – the file holds ' . ($back instanceof File ? $back->getSize() . ' bytes' : 'nothing')
						. ' (original ' . $origSize . ') – look at the version history');
				// Only this PDF fails, OCR goes on (1.1.2.27, Jo: "every time OCR stops") – the original
				// is back in place. OCR stops only if putting back failed, or after 3 such PDFs in a
				// row (then something is wrong with the versions in general).
				$row = (int)$this->config->getAppValue('fundus', 'ocr_nover', '0') + 1;
				$this->config->setAppValue('fundus', 'ocr_nover', (string)$row);
				if (!$ok || $row >= 3) {
					$this->config->setAppValue('fundus', 'ocr_nover', '0');
					$this->halt($fileId, $owner, $why . ($ok ? ' (' . $row . ' PDFs in a row)' : ''), $tries + 1, $back instanceof File ? (int)$back->getMTime() : 0, $back);
					return;
				}
				$this->setState($fileId, self::ST_FAILED, mb_substr($why, 0, 250), $tries + 1, $back instanceof File ? (int)$back->getMTime() : 0);
				$rel = (string)$this->root->getUserFolder($owner)->getRelativePath($back->getPath());
				$this->logger->warning('Fundus OCR: ' . $owner . ':' . $rel . ': ' . $why, ['app' => 'fundus']);
				return;
			}
			// The OCR result gets the original's date plus one minute (1.1.2.80, Jo: the date of now put
			// every converted PDF back among the newest files). Only now, after the original is known
			// to be in the version list: the kept original carries its own date, the current file one
			// minute more, so Nextcloud sees two different versions. Never later than now.
			$want = min($mtime + 60, (int)$now->getMTime());
			if ($want > $mtime && $want !== (int)$now->getMTime()) {
				try {
					$this->asOwner($user, function () use ($now, $want) {
						$now->touch($want);
					});
					$now = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? $now;
				} catch (\Throwable $e) {
					$this->logger->info('Fundus OCR: date not set back: ' . $e->getMessage(), ['app' => 'fundus']);
				}
			}
			$mtime = (int)$now->getMTime();
			$this->config->setAppValue('fundus', 'ocr_nover', '0');   // a PDF with its original kept: the count starts anew
			$this->setState($fileId, self::ST_DONE, $left, $tries + 1, $mtime);
			$this->noteSpeed($fileId);
			$this->dropBad($now);
			if ($this->sideNeeded) {
				$this->sideKeep($fileId, $owner, $mtime, (int)$now->getSize(), $this->sideClean((string)$this->sideText));
			}
		} catch (\OCP\Lock\LockedException $e) {
			// in use right now: fetched and saved again next time
			if ($tries + 1 >= self::MAX_TRIES) {
				$this->halt($fileId, $owner, 'the file stayed locked (in use)', $tries + 1, 0);
			} else {
				$this->setState($fileId, self::ST_QUEUED, 'locked', $tries + 1, 0);
			}
		} catch (\Throwable $e) {
			$this->halt($fileId, $owner, 'saving failed: ' . $e->getMessage(), $tries + 1, $mtime);
			$this->logger->warning('Fundus OCR: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		} finally {
			if ($orig !== false) {
				@unlink($orig);
			}
		}
	}

	/** Time and pages of a recognised PDF, for the speed on the admin page (1.1.1.88). */
	private function noteSpeed(int $fileId): void {
		if ($this->lastSecs === null || $this->lastPages <= 0) {
			return;
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_ocr')
				->set('ms', $qb->createNamedParameter((int)round($this->lastSecs * 1000), IQueryBuilder::PARAM_INT))
				->set('pages', $qb->createNamedParameter($this->lastPages, IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
			$qb->executeStatement();
		} catch (\Throwable $e) {
			// no column yet (before the migration): nothing to note
		}
	}

	/**
	 * Speed of the last 20 recognised PDFs: {files, pages, secs, perPage} – null when none was timed.
	 */
	public function speed(): ?array {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('ms', 'pages')->from('fundus_ocr')
				->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_DONE, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->isNotNull('ms'))
				->andWhere($qb->expr()->gt('pages', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT)))
				->orderBy('updated', 'DESC')->setMaxResults(20);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
		} catch (\Throwable $e) {
			return null;
		}
		if ($rows === []) {
			return null;
		}
		$ms = array_sum(array_map(fn ($x) => (int)$x['ms'], $rows));
		$pages = array_sum(array_map(fn ($x) => (int)$x['pages'], $rows));
		return ['files' => count($rows), 'pages' => $pages, 'secs' => round($ms / 1000, 1), 'perPage' => $pages > 0 ? round($ms / 1000 / $pages, 1) : 0];
	}

	/** Nextcloud's versions (files_versions), null when that app is off. */
	protected function versionManager(): ?object {
		$cls = 'OCA\\Files_Versions\\Versions\\IVersionManager';
		if (!interface_exists($cls)) {
			return null;
		}
		try {
			$app = \OCP\Server::get(\OCP\App\IAppManager::class);
			if (!$app->isEnabledForUser('files_versions')) {
				return null;
			}
			return \OCP\Server::get($cls);
		} catch (\Throwable $e) {
			return null;
		}
	}

	/**
	 * Runs $fn with $user as the active user (only for this request, nothing is signed in) – the
	 * versions app keeps the old content on a write only then. The user before comes back after.
	 */
	private function asOwner(object $user, callable $fn): void {
		$session = null;
		$before = null;
		try {
			$session = \OCP\Server::get(\OCP\IUserSession::class);
			$before = $session->getUser();
			if ($before === null || $before->getUID() !== $user->getUID()) {
				if (method_exists($session, 'setVolatileActiveUser')) {
					$session->setVolatileActiveUser($user);
				} else {
					$session->setUser($user);
				}
			} else {
				$session = null;   // already the owner
			}
		} catch (\Throwable $e) {
			$session = null;
		}
		// 1.1.2.37 (Jo: still "kept no version" after 1.1.2.32): the versions app keeps the old content
		// through Nextcloud's file system of the user being worked for (Storage::store asks it whether
		// the file exists). In a background job that is not set up for the file's owner – so the write
		// went through, but no version was made. Set up for the owner before the write.
		$this->ownerFs((string)$user->getUID());
		try {
			$fn();
		} finally {
			if ($session !== null) {
				try {
					if (method_exists($session, 'setVolatileActiveUser')) {
						$session->setVolatileActiveUser($before);
					} else {
						$session->setUser($before);
					}
				} catch (\Throwable $e) {
					// the job goes on without a user, as before
				}
			}
		}
	}

	/** Nextcloud's file system of $uid as the one in use (its home and mounts), as for a signed-in user. */
	private function ownerFs(string $uid): void {
		if ($uid === '' || !class_exists('\\OC\\Files\\Filesystem')) {
			return;
		}
		try {
			$root = '/' . $uid . '/files';
			$now = \OC\Files\Filesystem::getRoot();
			if ($now === $root) {
				return;
			}
			// set up for another user (the job before) or for nothing: anew for the owner – init()
			// does nothing while another one is in use; the mounts are set up again when used
			if ($now !== null) {
				\OC\Files\Filesystem::tearDown();
			}
			\OC\Files\Filesystem::init($uid, $root);
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: file system of ' . $uid . ' not set up: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/** The file system in use, for the error note: whose it is. */
	private function fsDiag(): string {
		try {
			return class_exists('\\OC\\Files\\Filesystem') ? '; fs ' . ((string)\OC\Files\Filesystem::getRoot() ?: 'none') : '';
		} catch (\Throwable $e) {
			return '; fs none';
		}
	}

	protected function ownerUser(string $owner): ?object {
		try {
			return \OCP\Server::get(\OCP\IUserManager::class)->get($owner);
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** A version of the file with the original's size, older than the current file? */
	/** Versions Nextcloud lists for the file and where the file lies – for the error note. */
	private function versionDiag(object $vm, object $user, File $file, int $origSize): string {
		$sizes = [];
		try {
			foreach ($vm->getVersionsForFile($user, $file) as $v) {
				$sizes[] = (int)$v->getSize();
			}
			$found = $sizes === [] ? 'no versions' : count($sizes) . ' versions, sizes ' . implode('/', array_slice($sizes, 0, 5)) . ', original ' . $origSize;
		} catch (\Throwable $e) {
			$found = 'versions unreadable: ' . $e->getMessage();
		}
		$where = '';
		try {
			$mount = $file->getMountPoint();
			$type = method_exists($mount, 'getMountType') ? (string)$mount->getMountType() : '';
			$where = '; storage ' . ($type !== '' ? $type : 'home') . ($file->getOwner() !== null && $file->getOwner()->getUID() !== $user->getUID() ? ', owner ' . $file->getOwner()->getUID() : '');
			if ($file->getStorage()->instanceOfStorage('\\OCA\\Files_External\\Lib\\Storage\\SMB') || $type === 'external') {
				$where .= ' – external storage keeps no versions';
			}
		} catch (\Throwable $e) {
		}
		return $found . $where;
	}

	/**
	 * Is the original among the file's versions? Compared by content (1.1.2.24, Jo: the original was
	 * in the version history, yet the size check missed it), else by the original's date and size.
	 * Nextcloud may write the version list a moment late: looked at up to three times.
	 */
	private function originalKept(object $vm, object $user, File $file, string $hash, int $size, int $origMtime): bool {
		for ($i = 0; $i < 3; $i++) {
			if ($i > 0) {
				sleep(1);
			}
			try {
				foreach ($vm->getVersionsForFile($user, $file) as $v) {
					// every listed version by its content – also one dated like the file now (1.1.2.27,
					// Jo: "1 version, size of the original" was passed over); the file as it is now has
					// the OCR result, so its content never matches the original
					$fh = null;
					try {
						$fh = method_exists($vm, 'read') ? $vm->read($v) : null;
					} catch (\Throwable $e) {
						$fh = null;
					}
					if (is_resource($fh)) {
						$ctx = hash_init('sha256');
						hash_update_stream($ctx, $fh);
						fclose($fh);
						if (hash_final($ctx) === $hash) {
							return true;
						}
						continue;
					}
					// not readable here: the original's date or its size (not the entry of the file now)
					if ((int)$v->getTimestamp() !== (int)$file->getMTime() && ((int)$v->getTimestamp() === $origMtime || (int)$v->getSize() === $size)) {
						return true;
					}
				}
			} catch (\Throwable $e) {
				$this->logger->warning('Fundus OCR: versions could not be read: ' . $e->getMessage(), ['app' => 'fundus']);
			}
		}
		return false;
	}

	/** A time in the user's time zone (1.1.2.94: the zip listed the server's UTC). */
	public function localTime(string $fmt, ?int $t = null): string {
		try {
			$tz = \OCP\Server::get(\OCP\IDateTimeZone::class)->getTimeZone();
			return (new \DateTime('@' . ($t ?? time())))->setTimezone($tz)->format($fmt);
		} catch (\Throwable $e) {
			return date($fmt, $t ?? time());
		}
	}

	/** The text recognised from the pages of a PDF whose own is nonsense: kept beside it when it is real words, the file is not touched. */
	private function keepRead(array $row, string $text, string $note): void {
		$fileId = (int)$row['file_id'];
		$owner = (string)$row['owner'];
		$tries = (int)$row['tries'] + 1;
		try {
			$node = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? null;
		} catch (\Throwable $e) {
			$node = null;
		}
		if (!$node instanceof File) {
			$this->delete($fileId);
			return;
		}
		$mtime = (int)$node->getMTime();
		if ($mtime !== (int)$row['mtime']) {
			$this->setState($fileId, self::ST_QUEUED, self::NOTE_READ, (int)$row['tries'], $mtime);   // changed meanwhile: looked at anew
			return;
		}
		if (trim($text) === '' || TextSound::broken($text)) {
			$this->setState($fileId, self::ST_SKIPPED, self::NOTE_NOGAIN, $tries, $mtime);
			return;
		}
		$this->sideKeep($fileId, $owner, $mtime, (int)$node->getSize(), $text);
		$this->setState($fileId, self::ST_DONE, $note, $tries, $mtime);
	}

	/** What is noted about a text kept beside the file. @param array<mixed> $missing pages the service could not read */
	public static function readNote(array $missing): string {
		return self::pagesNote(self::NOTE_LACKS, $missing) ?? self::NOTE_ALL;
	}

	/** What is noted about a file with its text in it. @param array<mixed> $missing pages the service left without text */
	public static function leftNote(array $missing): ?string {
		return self::pagesNote(self::NOTE_LEFT, $missing);
	}

	/** "…: 12, 15-17", null when no page is missing. @param array<mixed> $missing */
	private static function pagesNote(string $say, array $missing): ?string {
		$p = array_values(array_unique(array_filter(array_map('intval', $missing), fn ($x) => $x > 0)));
		sort($p);
		$out = [];
		foreach ($p as $x) {
			$l = count($out) - 1;
			if ($l >= 0 && $out[$l][1] === $x - 1) {
				$out[$l][1] = $x;
			} else {
				$out[] = [$x, $x];
			}
		}
		if ($out === []) {
			return null;
		}
		$t = $say . implode(', ', array_map(fn ($r) => $r[0] === $r[1] ? (string)$r[0] : $r[0] . '-' . $r[1], $out));
		return mb_strlen($t, 'UTF-8') > 250 ? mb_substr($t, 0, (int)mb_strrpos(mb_substr($t, 0, 248, 'UTF-8'), ',', 0, 'UTF-8'), 'UTF-8') . ' …' : $t;
	}

	/**
	 * Texts read by a service before 17 (1.3.6.33): when its time was over, the first pages were kept as if they were all. Long PDFs are read once
	 * more – until then the text there is stays –, short ones cannot be concerned. As far as the time goes. @return how many are on the list again
	 */
	public function cutShort(float $deadline): int {
		if ($this->serviceNo() < 17) {
			return 0;
		}
		$n = 0;
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'tries', 'mtime')->from('fundus_ocr')
			->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_DONE, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('note', $qb->createNamedParameter(self::NOTE_BESIDE)))
			->orderBy('file_id')->setMaxResults(500);
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		foreach ($rows as $row) {   // commits: one per PDF opened to count its pages
			if (microtime(true) > $deadline) {
				break;
			}
			$long = $this->pagesOf($row) > self::ONE_GO;
			$this->setState((int)$row['file_id'], $long ? self::ST_QUEUED : self::ST_DONE, $long ? self::NOTE_READ : self::NOTE_ALL, (int)$row['tries'], (int)$row['mtime'], true);
			$n += $long ? 1 : 0;
		}
		if ($n > 0) {
			$this->logger->info('Fundus OCR: ' . $n . ' long PDFs are read once more, pages may be missing', ['app' => 'fundus']);
		}
		return $n;
	}

	/** The pages of a PDF on the list; PHP_INT_MAX when they cannot be counted, 0 when the file is gone or not to be recognised any more. */
	protected function pagesOf(array $row): int {
		$tmp = false;
		try {
			$home = $this->root->getUserFolder((string)$row['owner']);
			$node = $home->getById((int)$row['file_id'])[0] ?? null;
			if (!$node instanceof File || !$this->inScope((string)$row['owner'], (string)$home->getRelativePath($node->getPath()))) {
				return 0;
			}
			$tmp = $this->ownTemp();
			if ($tmp === false) {
				return PHP_INT_MAX;
			}
			$this->copyTo($node, $tmp);
			return (int)($this->extractor->pdf($tmp)['pages'] ?? 0) ?: PHP_INT_MAX;
		} catch (\Throwable $e) {
			return PHP_INT_MAX;
		} finally {
			if ($tmp !== false) {
				@unlink($tmp);
			}
		}
	}

	/** The file's content into a file of ownTemp(). @throws \RuntimeException */
	private function copyTo(File $node, string $path): void {
		$src = $node->fopen('r');
		$dst = fopen($path, 'wb');
		if ($src === false || $dst === false) {
			throw new \RuntimeException('cannot read file');
		}
		stream_copy_to_stream($src, $dst);
		fclose($src);
		fclose($dst);
	}

	/** Those that waited for a service that can do it (the installer brings it): on the list again. */
	private function readAgain(): void {
		if ($this->serviceNo() < 14) {
			return;
		}
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_ocr')->set('state', $qb->createNamedParameter(self::ST_QUEUED, IQueryBuilder::PARAM_INT))->set('note', $qb->createNamedParameter(self::NOTE_READ))
			->where($qb->expr()->eq('state', $qb->createNamedParameter(self::ST_SKIPPED, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('note', $qb->createNamedParameter(self::NOTE_OLD)))->executeStatement();
	}

	/** The service's text without ocrmypdf's notes for pages it left alone. */
	private function sideClean(string $t): string {
		$t = (string)preg_replace('/\[(?:OCR skipped on page\(s\)[^\]]*|skipped page)\]/i', '', $t);
		return str_replace("\f", "\n\n", $t);
	}

	private function sideFolder(): \OCP\Files\SimpleFS\ISimpleFolder {
		$app = \OCP\Server::get(\OCP\Files\AppData\IAppDataFactory::class)->get('fundus');
		try {
			return $app->getFolder('ocrtext');
		} catch (\OCP\Files\NotFoundException $e) {
			return $app->newFolder('ocrtext');
		}
	}

	/**
	 * Keeps the recognised text of a PDF too big for Fundus' reader (1.1.2.92), tied to the file's date
	 * and size – changed later, the text no longer counts. The indexer is told to read the file again.
	 */
	private function sideKeep(int $fileId, string $owner, int $mtime, int $size, string $text): void {
		try {
			// recognised again (a changed file): the kept text is replaced, not added beside it
			$body = $mtime . ' ' . $size . "\n" . mb_substr($text, 0, 2000000);
			$dir = $this->sideFolder();
			try {
				$dir->getFile($fileId . '.txt')->putContent($body);
			} catch (\OCP\Files\NotFoundException $e) {
				$dir->newFile($fileId . '.txt', $body);
			}
			$new = json_decode($this->config->getAppValue('fundus', 'ocr_side_new', '{}'), true);
			$new = is_array($new) ? $new : [];
			$new[(string)$fileId] = $owner;
			$this->config->setAppValue('fundus', 'ocr_side_new', (string)json_encode($new));
		} catch (\Throwable $e) {
			$this->logger->info('Fundus OCR: text not kept: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/** Kept texts of files that are gone (1.1.8.2): removed, so the folder does not keep growing. */
	public function sideDrop(array $fileIds): void {
		if ($fileIds === []) {
			return;
		}
		try {
			$dir = $this->sideFolder();
		} catch (\Throwable $e) {
			return;
		}
		foreach ($fileIds as $id) {
			try {
				$dir->getFile((int)$id . '.txt')->delete();
			} catch (\Throwable $e) {
				// none kept for this file
			}
		}
	}

	/** The kept text of this PDF as it is now (date and size), or null. */
	public function sideText(int $fileId, int $mtime, int $size): ?string {
		try {
			$c = $this->sideFolder()->getFile($fileId . '.txt')->getContent();
		} catch (\Throwable $e) {
			return null;
		}
		$nl = strpos($c, "\n");
		if ($nl === false || substr($c, 0, $nl) !== $mtime . ' ' . $size) {
			return null;
		}
		return substr($c, $nl + 1);
	}

	/** Files whose text was kept since last asked: file id => owner (for the indexer). */
	public function takeSideNew(): array {
		$new = json_decode($this->config->getAppValue('fundus', 'ocr_side_new', '{}'), true);
		if (!is_array($new) || $new === []) {
			return [];
		}
		$this->config->deleteAppValue('fundus', 'ocr_side_new');
		return $new;
	}

	/** A stream of the version whose content is the original (by its hash), or false. */
	private function versionStream(object $vm, object $user, File $file, string $hash) {
		try {
			foreach ($vm->getVersionsForFile($user, $file) as $v) {
				if (!method_exists($vm, 'read')) {
					return false;
				}
				$fh = $vm->read($v);
				if (!is_resource($fh)) {
					continue;
				}
				$ctx = hash_init('sha256');
				hash_update_stream($ctx, $fh);
				if (hash_final($ctx) !== $hash) {
					fclose($fh);
					continue;
				}
				if (@rewind($fh)) {
					return $fh;
				}
				fclose($fh);
				return $vm->read($v);   // not rewindable: opened once more
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: versions could not be read: ' . $e->getMessage(), ['app' => 'fundus']);
		}
		return false;
	}

	/**
	 * A temporary file of Fundus' own (1.1.2.87). Nextcloud's temporary files can be cleared while the
	 * job still runs (a file system set up anew for another user clears them) – that took away the copy
	 * of the original between writing the OCR result and checking the versions.
	 *
	 * @return string|false
	 */
	private function ownTemp() {
		$p = @tempnam(sys_get_temp_dir(), 'fundus_ocr_');
		return is_string($p) && $p !== '' ? $p : false;
	}

	/** null = plausible, 'notext' = nothing recognised, else the reason it is not. */
	private function implausible(string $orig, string $new, bool $redo = false): ?string {
		$a = filesize($orig);
		$b = filesize($new);
		// smaller is normal: ocrmypdf stores the pictures more compactly – Jo checked results of 19 to
		// 43 % of the original, all the same to the eye and searchable (1.1.1.102). Only an almost empty
		// result is suspect.
		if ($a > 0 && ($b < 1024 || $b < $a * 0.05)) {
			return sprintf('the result is almost empty (%s instead of %s bytes)', $b, $a);
		}
		if ($b > $a * 5 + 5 * 1024 * 1024) {
			return sprintf('the result is much larger than the original (%s instead of %s bytes)', $b, $a);
		}
		$this->sideNeeded = false;
		try {
			$exB = $this->extractor->pdf($new);
		} catch (\Throwable $e) {
			// too big for Fundus' PDF reader (1.1.2.92, Jo: FAA handbook, BYTE): checked by the text the
			// service sent along instead – the pages are ocrmypdf's own, one per page of the original
			$side = $this->sideClean((string)$this->sideText);
			if ($this->sideText === null || $e->getCode() !== TextExtractor::PDF_TOO_HEAVY) {
				return 'the result cannot be read: ' . $e->getMessage();
			}
			$this->lastPages = substr_count((string)$this->sideText, "\f") + 1;
			if (mb_strlen((string)preg_replace('/\s+/u', '', $side)) < 10) {
				return 'notext';
			}
			if ($redo && (($q = OcrQuality::score($side)) === null || $q < OcrQuality::GARBLED)) {
				return 'nogain';
			}
			$this->sideNeeded = true;
			return null;
		}
		$pagesA = 0;
		$textA = '';
		try {
			$exA = $this->extractor->pdf($orig);
			$pagesA = (int)($exA['pages'] ?? 0);
			$textA = (string)($exA['text'] ?? '');
		} catch (\Throwable $e) {
			// the original was not readable for Fundus' PDF library: pages not compared
		}
		$pagesB = (int)($exB['pages'] ?? 0);
		$this->lastPages = $pagesB;
		if ($pagesA > 0 && $pagesB !== $pagesA) {
			return sprintf('the result has %d pages instead of %d', $pagesB, $pagesA);
		}
		$letters = fn (string $t) => mb_strlen((string)preg_replace('/\s+/u', '', $t));
		if ($redo) {
			// recognised once more (1.2.6.53): only real words, clearly more than before, replace the nonsense
			$qa = OcrQuality::score($textA);
			$qb = OcrQuality::score((string)($exB['text'] ?? ''));
			return $qb === null || $qb < OcrQuality::GARBLED || ($qa !== null && $qb < $qa + 0.15) ? 'nogain' : null;
		}
		if ($letters((string)($exB['text'] ?? '')) < $letters($textA) + 10) {
			return 'notext';   // (almost) nothing gained
		}
		return null;
	}

	/** A waiting PDF: looked at, then handed to the service. @return 'sent' | 'settled' | 'busy' | 'down' */
	private function hand(array $row): string {
		$fileId = (int)$row['file_id'];
		$owner = (string)$row['owner'];
		$tries = (int)$row['tries'];
		try {
			$node = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? null;
		} catch (\Throwable $e) {
			$node = null;
		}
		if (!$node instanceof File) {
			$this->delete($fileId);   // gone
			return 'settled';
		}
		$mtime = (int)$node->getMTime();
		if ((int)$node->getSize() > self::MAX_BYTES) {
			$this->setState($fileId, self::ST_SKIPPED, 'too large', $tries, $mtime);
			return 'settled';
		}
		try {
			$rel = (string)$this->root->getUserFolder($owner)->getRelativePath($node->getPath());
		} catch (\Throwable $e) {
			$rel = '';
		}
		if (!$this->inScope($owner, $rel)) {
			$this->delete($fileId);   // moved out of the user's folders meanwhile, or the user switched off
			return 'settled';
		}
		$read = ($row['note'] ?? '') === self::NOTE_READ;
		if ($read && $this->serviceNo() < 14) {
			$this->setState($fileId, self::ST_SKIPPED, self::NOTE_OLD, $tries, $mtime);   // tried when it is there (run())
			return 'settled';
		}
		if (!$read && !$node->isUpdateable()) {
			$this->setState($fileId, self::ST_SKIPPED, 'read only', $tries, $mtime);
			return 'settled';
		}
		$in = $this->ownTemp();
		if ($in === false) {
			return 'busy';
		}
		try {
			$this->copyTo($node, $in);
			$redo = ($row['note'] ?? '') === self::NOTE_REDO;   // its text is there, but nonsense (1.2.6.53)
			// looked at again: enough text after all (a PDF read before, or changed since)?
			if (!$redo && !$read) {
				try {
					$ex = $this->extractor->pdf($in);
					if (!self::sparse((string)($ex['text'] ?? ''), (int)($ex['pages'] ?? 0))) {
						$this->setState($fileId, self::ST_HASTEXT, null, $tries, $mtime);
						return 'settled';
					}
				} catch (\Throwable $e) {
					// not readable for Fundus' PDF library – ocrmypdf may still manage
				}
			}
			$body = fopen($in, 'rb');
			try {
				[$code, $text] = $this->ask('POST', '/jobs?lang=' . rawurlencode(implode('+', $this->langs()))
					. ($this->oversample($owner) ? '&oversample=' . self::OVERSAMPLE : '')
					. ($redo ? '&redo=1' : '') . ($read ? '&read=1' : '')
					. '&who=' . substr(hash('sha256', $owner), 0, 16), [   // the users take turns there (1.1.1.123)
					'body' => $body,
					'headers' => ['Content-Type' => 'application/pdf', 'Content-Length' => (string)filesize($in)],
					'timeout' => 300,
				]);
			} finally {
				if (is_resource($body)) {
					fclose($body);
				}
			}
			if ($code === 0 || $code === 403 || $code === 404 || $code >= 500) {
				if ($code !== 0) {
					$this->logger->warning('Fundus OCR: service answered ' . $code . ' (' . self::why($code, $text)
						. ($code === 404 ? ' – the OCR service is outdated: run the Fundus installer again' : '') . ')', ['app' => 'fundus']);
				}
				return 'down';
			}
			if ($code === 429) {
				return 'busy';   // the service has enough to do
			}
			$d = json_decode($text, true);
			$job = is_array($d) ? (string)($d['id'] ?? '') : '';
			if ($code !== 202 || $job === '') {
				$this->halt($fileId, $owner, 'the OCR service refused the PDF: ' . self::why($code, $text), $tries + 1, $mtime, $node);
				return 'settled';
			}
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_ocr')
				->set('state', $qb->createNamedParameter(self::ST_SENT, IQueryBuilder::PARAM_INT))
				->set('job', $qb->createNamedParameter($job))
				->set('mtime', $qb->createNamedParameter($mtime, IQueryBuilder::PARAM_INT))
				->set('updated', $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
			$qb->executeStatement();
			return 'sent';
		} catch (\Throwable $e) {
			if ($tries + 1 >= self::MAX_TRIES) {
				$this->halt($fileId, $owner, 'reading the file failed: ' . $e->getMessage(), $tries + 1, $mtime, $node);
			} else {
				$this->setState($fileId, self::ST_QUEUED, mb_substr($e->getMessage(), 0, 250), $tries + 1, $mtime);
			}
			$this->logger->warning('Fundus OCR: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
			return 'settled';
		} finally {
			@unlink($in);
		}
	}

	private function row(int $fileId): ?array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('*')->from('fundus_ocr')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		return $row === false ? null : $row;
	}

	/** @param bool $still not counted as settled now: "n per hour" is what the service did */
	private function setState(int $fileId, int $state, ?string $note, int $tries, int $mtime, bool $still = false): void {
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_ocr')
			->set('state', $qb->createNamedParameter($state, IQueryBuilder::PARAM_INT))
			->set('note', $qb->createNamedParameter($note, $note === null ? IQueryBuilder::PARAM_NULL : IQueryBuilder::PARAM_STR))
			->set('tries', $qb->createNamedParameter($tries, IQueryBuilder::PARAM_INT))
			->set('mtime', $qb->createNamedParameter($mtime, IQueryBuilder::PARAM_INT))
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		if (!$still) {
			$qb->set('updated', $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT));
		}
		$qb->executeStatement();
	}

	private function delete(int $fileId): void {
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_ocr')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$qb->executeStatement();
	}
}
