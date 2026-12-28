<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\Files\SimpleFS\ISimpleFolder;
use OCP\IDBConnection;
use Psr\Log\LoggerInterface;

/**
 * Stills of videos for Fundus' lists (1.2.7.83, Jo: videos showed only a "VID" badge). Nextcloud makes video
 * previews with ffmpeg inside Nextcloud – a snap has none. Fundus' OCR service runs on the server itself, where
 * ffmpeg is: it gets the start and the end of a video (where an MP4/MOV keeps its index), the whole video only
 * when that is not enough, and answers with a JPEG of the first picture. Kept in Fundus' app data.
 *
 * Every kind of video, except the Insta360 files (.insv / .insp): those get their preview from the 360° viewer app
 * (insta360viewer) when it is there – without it nobody can play them anyway (Jo).
 * Worked through in the background (StillJob), newest first; a changed video gets a new still.
 */
class StillService {
	public const ST_RETRY = 0;      // failed for now, tried again later
	public const ST_OK = 1;         // the still is there
	public const ST_NONE = 2;       // no picture to be had from this file
	private const HEAD = 24 * 1024 * 1024;   // the start of a video sent
	private const TAIL = 16 * 1024 * 1024;   // and its end
	private const WHOLE_MAX = 3 * 1024 * 1024 * 1024;   // sent whole at most (the service's limit too)
	private const MAX_TRIES = 3;
	private const BATCH = 20;
	private const FOLDER = 'stills';

	private ?ISimpleFolder $folder = null;
	/** @var array{read:float, service:float, bytes:int, size:int, whole:bool} what the last make() took (occ fundus:stills) */
	public array $timing = ['read' => 0.0, 'service' => 0.0, 'bytes' => 0, 'size' => 0, 'whole' => false];

	public function __construct(
		private IDBConnection $db,
		private IRootFolder $root,
		private OcrService $ocr,
		private LoggerInterface $logger,
	) {
	}

	/** Whether a file is one of Fundus' videos: any video, not an Insta360 file. */
	public static function ours(string $name, string $mime): bool {
		$mime = strtolower($mime);
		return str_starts_with($mime, 'video/') && !str_contains($mime, 'insta360') && !preg_match('/\.(insv|insp)$/i', $name);
	}

	/** The OCR service is there and has ffmpeg (service 12 on). */
	public function available(): bool {
		$i = $this->ocr->info();
		return $i !== null && ($i['ffmpeg'] ?? '') !== '';
	}

	/**
	 * Videos without a still for their current state, newest first.
	 * @return list<array{file_id:int, owner:string, mtime:int, name:string, tries:int}>
	 */
	public function todo(int $max, ?int $now = null): array {
		$now ??= time();
		$sql = 'SELECT d.file_id, d.owner, d.mtime, d.name, d.mimetype, s.mtime AS s_mtime, s.state, s.tries, s.updated'
			. ' FROM *PREFIX*fundus_docs d LEFT JOIN *PREFIX*fundus_still s ON s.file_id = d.file_id'
			. ' WHERE d.mimetype LIKE ? AND d.mimetype NOT LIKE ? AND LOWER(d.name) NOT LIKE ? AND LOWER(d.name) NOT LIKE ?'
			. ' AND d.file_id < ?'
			. ' AND (s.file_id IS NULL OR s.mtime <> d.mtime OR (s.state = ? AND s.tries < ? AND s.updated < ?))'
			. ' ORDER BY d.mtime DESC';
		$r = $this->db->executeQuery($sql, ['video/%', '%insta360%', '%.insv', '%.insp', MailService::BASE,
			self::ST_RETRY, self::MAX_TRIES, $now - 3600]);
		$out = [];
		while (count($out) < $max && ($row = $r->fetch()) !== false) {
			if (!self::ours((string)$row['name'], (string)$row['mimetype'])) {
				continue;
			}
			$same = $row['s_mtime'] !== null && (int)$row['s_mtime'] === (int)$row['mtime'];
			$out[] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner'], 'mtime' => (int)$row['mtime'],
				'name' => (string)$row['name'], 'tries' => $same ? (int)$row['tries'] : 0];
		}
		$r->closeCursor();
		return $out;
	}

	/*
	 * One at a time (1.2.7.99, Jo: occ fundus:stills broke off with "Duplicate entry"): a background run that had begun
	 * before the command worked through the same list and noted the same video in the same moment.
	 */
	private ?WorkerLock $lock = null;

	/** True when this process is the one that makes stills now. */
	public function claim(): bool {
		$this->lock ??= (new WorkerLock($this->db, \OCP\Server::get(\OCP\IConfig::class)))->named('stills');
		return $this->lock->claim();
	}

	public function release(): void {
		$this->lock?->release();
	}

	/** occ fundus:stills is at it or waits to begin – straight from the table: a long-running cron has old values cached. */
	private function commandWants(): bool {
		try {
			$r = $this->db->executeQuery('SELECT configvalue FROM *PREFIX*appconfig WHERE appid = ? AND configkey = ?', ['fundus', 'still_cmd']);
			$v = $r->fetchOne();
			$r->closeCursor();
		} catch (\Throwable $e) {
			$v = \OCP\Server::get(\OCP\IConfig::class)->getAppValue('fundus', 'still_cmd', '0');
		}
		return time() - (int)$v < 300;
	}

	/** Works through videos until the deadline. @return how many stills were made */
	public function run(float $deadline): int {
		if ($this->commandWants()) {
			return 0;   // occ fundus:stills is at it (1.2.7.89): not the same videos twice
		}
		if (!$this->available() || !$this->claim()) {
			return 0;   // no service, or another run is at it
		}
		try {
			return $this->runNow($deadline);
		} finally {
			$this->release();
		}
	}

	private function runNow(float $deadline): int {
		// the progress row shows only while the service answers (asked here, not on every status call)
		\OCP\Server::get(\OCP\IConfig::class)->setAppValue('fundus', 'still_service', (string)time());
		$this->plainAgain();
		$made = 0;
		while (microtime(true) < $deadline) {
			$rows = $this->todo(self::BATCH);
			if ($rows === []) {
				break;
			}
			foreach ($rows as $row) {   // commits: one per video made
				if (microtime(true) >= $deadline || $this->commandWants()) {
					break 2;   // the command was started meanwhile: it goes on alone
				}
				$r = $this->make($row);
				if ($r === 'down') {
					break 2;   // the service does not answer: next time
				}
				$made += $r === 'ok' ? 1 : 0;
			}
		}
		return $made;
	}

	/**
	 * A still with nothing on it: black, white, one colour. Up to service 12 the very first picture of a video was taken,
	 * and many begin with a black one (1.3.4.0, Jo: the preview Nextcloud had shown "vanished" once Fundus' own was made).
	 * The same measure as contrast() in tools/ocr/fundus_ocr.py. Such a JPEG is small: most stills are not even opened.
	 */
	public static function oneColour(string $jpg): bool {
		if (strlen($jpg) > 20000 || !function_exists('imagecreatefromstring')) {
			return false;
		}
		$im = @imagecreatefromstring($jpg);
		if ($im === false) {
			return false;
		}
		$s = imagecreatetruecolor(16, 16);
		imagecopyresampled($s, $im, 0, 0, 0, 0, 16, 16, imagesx($im), imagesy($im));
		$min = 255;
		$max = 0;
		for ($i = 0; $i < 256; $i++) {
			$c = imagecolorat($s, $i % 16, $i >> 4);
			$y = (int)round((($c >> 16) & 255) * 0.299 + (($c >> 8) & 255) * 0.587 + ($c & 255) * 0.114);
			$min = min($min, $y);
			$max = max($max, $y);
		}
		return $max - $min < 20;
	}

	/**
	 * Once, as soon as service 13 answers: the plain stills made before it are forgotten, todo() then makes them anew –
	 * the others stay. Not before: the old service would only make the same black picture again.
	 */
	private function plainAgain(): void {
		$conf = \OCP\Server::get(\OCP\IConfig::class);
		if ($conf->getAppValue('fundus', 'still_plain', '') !== '' || (int)($this->ocr->info()['service'] ?? 0) < 13) {
			return;
		}
		$r = $this->db->executeQuery('SELECT file_id FROM *PREFIX*fundus_still WHERE state = ?', [self::ST_OK]);
		$again = [];
		while (($row = $r->fetch()) !== false) {
			try {
				$f = $this->folder()->getFile((int)$row['file_id'] . '.jpg');
				if ($f->getSize() <= 20000 && self::oneColour($f->getContent())) {
					$again[] = (int)$row['file_id'];
				}
			} catch (\Throwable $e) {
				// its picture is gone: nothing to look at
			}
		}
		$r->closeCursor();
		// noted as made for another state of the video: picture() no longer gives them out, so Nextcloud's own preview
		// (where it has one) or the badge stands in until the new still is there
		OneCommit::run($this->db, function () use ($again): void {
			foreach ($again as $id) {
				$this->db->executeStatement('UPDATE *PREFIX*fundus_still SET mtime = 0 WHERE file_id = ?', [$id]);
			}
		});
		$conf->setAppValue('fundus', 'still_plain', (string)count($again));
	}

	/** One video. @return 'ok' | 'none' | 'retry' | 'gone' | 'down' */
	public function make(array $row): string {
		$this->timing = ['read' => 0.0, 'service' => 0.0, 'bytes' => 0, 'size' => 0, 'whole' => false];
		$this->lock?->renew();
		$fileId = (int)$row['file_id'];
		try {
			$node = $this->root->getUserFolder((string)$row['owner'])->getById($fileId)[0] ?? null;
		} catch (\Throwable $e) {
			$node = null;
		}
		if (!$node instanceof File) {
			// gone (the index follows by itself) – noted for its indexed state, so it is not asked again meanwhile
			$this->note($fileId, (int)$row['mtime'], self::ST_NONE, 0);
			return 'gone';
		}
		// noted with the change time of the index, which todo() and progress() compare with – not the file's own
		// (1.2.7.90, Jo): where the two differ, a video was never done and made over and over
		$mtime = (int)$row['mtime'];
		$size = (int)$node->getSize();
		if ($size <= 0) {
			$this->note($fileId, $mtime, self::ST_NONE, 0);
			return 'none';
		}
		try {
			[$code, $body] = $this->send($node, $size, true);
			if ($code === 422 && $size > self::HEAD + self::TAIL && $size <= self::WHOLE_MAX) {
				[$code, $body] = $this->send($node, $size, false);   // the parts were not enough: the whole video
			}
		} catch (\Throwable $e) {
			$this->logger->info('Fundus stills: ' . $node->getName() . ': ' . $e->getMessage(), ['app' => 'fundus']);
			return $this->failed($row, $mtime);
		}
		if ($code === 200 && str_starts_with($body, "\xFF\xD8")) {
			try {
				try {
					$this->folder()->getFile($fileId . '.jpg')->putContent($body);
				} catch (NotFoundException $e) {
					$this->folder()->newFile($fileId . '.jpg', $body);
				}
			} catch (\Throwable $e) {
				// not to be stored right now: this one later, the others go on
				$this->logger->warning('Fundus stills: ' . $node->getName() . ' not stored: ' . $e->getMessage(), ['app' => 'fundus']);
				return $this->failed($row, $mtime);
			}
			$this->note($fileId, $mtime, self::ST_OK, 0);
			return 'ok';
		}
		if ($code === 422 || $code === 413) {
			$this->note($fileId, $mtime, self::ST_NONE, 0);   // no picture in it, or too big to send whole
			return 'none';
		}
		if ($code === 0 || $code === 403 || $code === 404 || $code >= 500) {
			if ($code === 404) {
				$this->logger->warning('Fundus stills: the OCR service is outdated – run the Fundus installer again', ['app' => 'fundus']);
			}
			return 'down';
		}
		return $this->failed($row, $mtime);
	}

	/** Sends the start and end of a video ($parts) or all of it. @return [code, body] */
	private function send(File $node, int $size, bool $parts): array {
		$this->timing['size'] = $size;
		if ($parts && $size > self::HEAD + self::TAIL) {
			$t0 = microtime(true);
			$h = $node->fopen('r');
			if ($h === false) {
				throw new \RuntimeException('cannot read the file');
			}
			try {
				$head = self::readUpTo($h, self::HEAD);
				// the end: a seek where the storage allows it, else read on to there
				if (@fseek($h, $size - self::TAIL) !== 0) {
					$skip = $size - self::TAIL - self::HEAD;
					while ($skip > 0 && !feof($h)) {
						$skip -= strlen((string)fread($h, (int)min($skip, 1 << 20)));
					}
				}
				$tail = self::readUpTo($h, self::TAIL);
			} finally {
				fclose($h);
			}
			if (strlen($head) !== self::HEAD || strlen($tail) !== self::TAIL) {
				throw new \RuntimeException('the file is shorter than it says');
			}
			$this->timing['read'] += microtime(true) - $t0;
			$this->timing['bytes'] += self::HEAD + self::TAIL;
			$t0 = microtime(true);
			try {
				return $this->ocr->still($size, self::HEAD, $head . $tail, self::HEAD + self::TAIL);
			} finally {
				$this->timing['service'] += microtime(true) - $t0;
			}
		}
		$h = $node->fopen('r');
		if ($h === false) {
			throw new \RuntimeException('cannot read the file');
		}
		$t0 = microtime(true);
		$this->timing['bytes'] += $size;
		$this->timing['whole'] = true;
		try {
			return $this->ocr->still($size, $size, $h, $size);   // reading and sending go together here
		} finally {
			$this->timing['service'] += microtime(true) - $t0;
			if (is_resource($h)) {
				fclose($h);
			}
		}
	}

	private static function readUpTo($h, int $n): string {
		$out = '';
		while (strlen($out) < $n && !feof($h)) {
			$c = fread($h, $n - strlen($out));
			if ($c === false || $c === '') {
				break;
			}
			$out .= $c;
		}
		return $out;
	}

	private function failed(array $row, int $mtime): string {
		$tries = (int)($row['tries'] ?? 0) + 1;
		$this->note((int)$row['file_id'], $mtime, $tries >= self::MAX_TRIES ? self::ST_NONE : self::ST_RETRY, $tries);
		return 'retry';
	}

	private function note(int $fileId, int $mtime, int $state, int $tries): void {
		// changed where it is there, else added; added by someone else in between: changed after all (1.2.7.99)
		$now = time();
		$set = fn () => $this->db->executeStatement('UPDATE *PREFIX*fundus_still SET mtime = ?, state = ?, tries = ?, updated = ? WHERE file_id = ?',
			[$mtime, $state, $tries, $now, $fileId]);
		if ($set() === 0) {
			try {
				$this->db->executeStatement('INSERT INTO *PREFIX*fundus_still (file_id, mtime, state, tries, updated) VALUES (?, ?, ?, ?, ?)',
					[$fileId, $mtime, $state, $tries, $now]);
			} catch (\Throwable $e) {
				$r = $this->db->executeQuery('SELECT 1 FROM *PREFIX*fundus_still WHERE file_id = ?', [$fileId]);
				$there = $r->fetchOne() !== false;
				$r->closeCursor();
				if (!$there) {
					throw $e;   // another trouble than an entry that is there already
				}
				$set();
			}
		}
		if ($state !== self::ST_OK) {
			$this->dropPicture($fileId);
		}
	}

	/** @param list<int> $fileIds */
	public function forget(array $fileIds): void {
		OneCommit::run($this->db, function () use ($fileIds): void {
			foreach ($fileIds as $id) {
				$this->db->executeStatement('DELETE FROM *PREFIX*fundus_still WHERE file_id = ?', [(int)$id]);
			}
		});
		foreach ($fileIds as $id) {
			$this->dropPicture((int)$id);
		}
	}

	private function dropPicture(int $fileId): void {
		try {
			$this->folder()->getFile($fileId . '.jpg')->delete();
		} catch (\Throwable $e) {
			// none there
		}
	}

	/** The still of a video the user can see, for its current state; null if there is none. */
	public function picture(string $uid, int $fileId): ?string {
		try {
			$node = $this->root->getUserFolder($uid)->getById($fileId)[0] ?? null;
		} catch (\Throwable $e) {
			$node = null;
		}
		if (!$node instanceof File) {
			return null;
		}
		// for the video's state in the index, as everywhere here (1.2.7.90)
		$r = $this->db->executeQuery('SELECT s.state FROM *PREFIX*fundus_still s INNER JOIN *PREFIX*fundus_docs d'
			. ' ON d.file_id = s.file_id AND d.mtime = s.mtime WHERE s.file_id = ?', [$fileId]);
		$row = $r->fetch();
		$r->closeCursor();
		if (!is_array($row) || (int)$row['state'] !== self::ST_OK) {
			return null;
		}
		try {
			return $this->folder()->getFile($fileId . '.jpg')->getContent();
		} catch (\Throwable $e) {
			return null;
		}
	}

	/**
	 * A progress row for a user (Jo: to see how far the stills are): his videos with a still (or none possible) for
	 * their current state of all his videos, and how many were done in the last hour. Only while some are waiting
	 * and the service was reached by the last runs – the status is asked every few seconds, the service is not.
	 * @return array{done:int,total:int,hour:int}|null
	 */
	public function progress(string $uid): ?array {
		$seen = (int)\OCP\Server::get(\OCP\IConfig::class)->getAppValue('fundus', 'still_service', '0');
		if (time() - $seen > 3 * 3600) {
			return null;
		}
		try {
			$r = $this->db->executeQuery('SELECT COUNT(*) AS n,'
				. ' SUM(CASE WHEN s.file_id IS NOT NULL AND s.mtime = d.mtime AND s.state <> ? THEN 1 ELSE 0 END) AS done,'
				. ' SUM(CASE WHEN s.file_id IS NOT NULL AND s.mtime = d.mtime AND s.state <> ? AND s.updated >= ? THEN 1 ELSE 0 END) AS hour'
				. ' FROM *PREFIX*fundus_docs d LEFT JOIN *PREFIX*fundus_still s ON s.file_id = d.file_id'
				. ' WHERE d.owner = ? AND d.mimetype LIKE ? AND d.mimetype NOT LIKE ? AND LOWER(d.name) NOT LIKE ? AND LOWER(d.name) NOT LIKE ?'
				. ' AND d.file_id < ?',
				[self::ST_RETRY, self::ST_RETRY, time() - 3600, $uid, 'video/%', '%insta360%', '%.insv', '%.insp', MailService::BASE]);
			$row = $r->fetch();
			$r->closeCursor();
		} catch (\Throwable $e) {
			return null;
		}
		$total = (int)($row['n'] ?? 0);
		$done = (int)($row['done'] ?? 0);
		return $total > $done ? ['done' => $done, 'total' => $total, 'hour' => (int)($row['hour'] ?? 0)] : null;
	}

	/** For the status: {videos, made, none, waiting} */
	public function counts(): array {
		$r = $this->db->executeQuery('SELECT COUNT(*) FROM *PREFIX*fundus_docs WHERE mimetype LIKE ? AND mimetype NOT LIKE ?'
			. ' AND LOWER(name) NOT LIKE ? AND LOWER(name) NOT LIKE ? AND file_id < ?', ['video/%', '%insta360%', '%.insv', '%.insp', MailService::BASE]);
		$videos = (int)$r->fetchOne();
		$r->closeCursor();
		$c = [self::ST_OK => 0, self::ST_NONE => 0];
		// only stills for the video's current state, as todo() sees it (1.2.7.90)
		$r = $this->db->executeQuery('SELECT s.state, COUNT(*) AS n FROM *PREFIX*fundus_still s INNER JOIN *PREFIX*fundus_docs d'
			. ' ON d.file_id = s.file_id AND d.mtime = s.mtime GROUP BY s.state');
		while (($row = $r->fetch()) !== false) {
			$c[(int)$row['state']] = (int)$row['n'];
		}
		$r->closeCursor();
		return ['videos' => $videos, 'made' => $c[self::ST_OK], 'none' => $c[self::ST_NONE],
			'waiting' => max(0, $videos - $c[self::ST_OK] - $c[self::ST_NONE])];
	}

	private function folder(): ISimpleFolder {
		if ($this->folder === null) {
			$app = \OCP\Server::get(\OCP\Files\AppData\IAppDataFactory::class)->get('fundus');
			try {
				$this->folder = $app->getFolder(self::FOLDER);
			} catch (NotFoundException $e) {
				$this->folder = $app->newFolder(self::FOLDER);
			}
		}
		return $this->folder;
	}
}
