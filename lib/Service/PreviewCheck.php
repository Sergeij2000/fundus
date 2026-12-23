<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\IMimeTypeLoader;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\IPreview;
use Psr\Container\ContainerInterface;

/**
 * Previews Nextcloud has on record but whose picture file is gone (1.3.0.3, Jo's server: "Unable to open preview
 * stream" for photos and videos). Nextcloud trusts its record, finds no picture and answers with an error – every
 * time; it never makes the picture anew until the record is gone. This finds such records and removes them, and
 * nothing else: no picture file and no document is ever touched.
 *
 * Nextcloud has no public interface for its previews; its own classes are used (the same in 33, 34 and 35), and
 * where they are not there, or the previews are in an object store, this says so and does nothing.
 */
class PreviewCheck {
	public const CHUNK = 1000;
	public const BATCH = 500;   // records removed at once

	/** The answers of state(): the picture is there, it is gone for sure, or its folder cannot be looked into. */
	public const THERE = 'there';
	public const GONE = 'gone';
	public const UNSURE = 'unsure';

	private ?object $mapper = null;
	private string $root = '';

	public function __construct(
		private ContainerInterface $container,
		private IDBConnection $db,
		private IConfig $config,
		private IPreview $preview,
		private IMimeTypeLoader $mimes,
	) {
	}

	/** Why it cannot work here, or '' when it can. */
	public function problem(): string {
		if ($this->config->getSystemValue('objectstore', null) || $this->config->getSystemValue('objectstore_multibucket', null)) {
			return 'Nextcloud keeps its previews in an object store here – this command only checks previews in the data folder.';
		}
		$mapper = 'OC\\Preview\\Db\\PreviewMapper';
		$store = 'OC\\Preview\\Storage\\LocalPreviewStorage';
		if (!class_exists($mapper) || !class_exists($store) || !method_exists($store, 'getPreviewRootFolder')
			|| !method_exists($mapper, 'getPreviews') || !method_exists($mapper, 'getAvailablePreviews')) {
			return 'This version of Nextcloud keeps its previews in a way this command does not know.';
		}
		$this->mapper = $this->container->get($mapper);
		$this->root = rtrim($this->container->get($store)->getPreviewRootFolder(), '/') . '/';
		if (!is_dir($this->root) || @scandir($this->root) === false) {
			return 'The folder of the previews cannot be read: ' . $this->root;
		}
		return '';
	}

	/** How many previews Nextcloud has on record (after this one). */
	public function total(string $after = '0'): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'n'))->from('previews');
		if ($after !== '0') {
			$qb->where($qb->expr()->gt('id', $qb->createNamedParameter((int)$after, IQueryBuilder::PARAM_INT)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** How far the command is (1.3.1.5), noted every few seconds; null: at its end. */
	public function note(?int $done, int $total = 0, bool $repair = false): void {
		if ($done === null) {
			$this->config->deleteAppValue('fundus', 'previews_run');
		} else {
			$this->config->setAppValue('fundus', 'previews_run', (string)json_encode(['t' => time(), 'done' => min($done, $total), 'total' => $total, 'repair' => $repair]));
		}
	}

	/** For the progress card: {done, total, repair}; null when it does not run – also when it was broken off (silent for 3 minutes). */
	public function progress(): ?array {
		$r = json_decode($this->config->getAppValue('fundus', 'previews_run', ''), true);
		if (!is_array($r) || time() - (int)($r['t'] ?? 0) > 180 || (int)($r['total'] ?? 0) <= 0) {
			return null;
		}
		return ['done' => (int)$r['done'], 'total' => (int)$r['total'], 'repair' => !empty($r['repair'])];
	}

	/** Where a repair that was broken off goes on; '0' = from the start. */
	public function mark(): string {
		$m = $this->config->getAppValue('fundus', 'previews_at', '0');
		return ctype_digit($m) ? $m : '0';
	}

	public function setMark(string $id): void {
		if ($id === '0') {
			$this->config->deleteAppValue('fundus', 'previews_at');
		} else {
			$this->config->setAppValue('fundus', 'previews_at', $id);
		}
	}

	/**
	 * The next records after this one. → ['n' => records looked at, 'last' => id to go on from, 'there' => with a
	 * picture, 'unsure' => folder not readable, 'files' => ids of the files with a picture gone]
	 */
	public function next(string $last): array {
		$out = ['n' => 0, 'last' => $last, 'there' => 0, 'unsure' => 0, 'files' => []];
		foreach ($this->mapper->getPreviews($last, self::CHUNK) as $p) {
			$out['n']++;
			$out['last'] = (string)$p->getId();
			$s = $this->state($p);
			if ($s === self::GONE) {
				$out['files'][(int)$p->getFileId()] = true;
			} else {
				$out[$s]++;
			}
		}
		$out['files'] = array_keys($out['files']);
		return $out;
	}

	/**
	 * These files' records without a picture. → by file id: ['path', 'mime', 'gone' => records to remove, 'kept' =>
	 * records to leave]. Kept is only the big picture all others are made from, when smaller ones are still there and
	 * it is not certain to be made anew: without its record those would not show any more. Certain is it only for a
	 * photo; for a video Nextcloud may say it can and then fail with this one (no ffmpeg, too big, a broken file).
	 */
	public function files(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, 500) as $some) {
			$names = $this->names($some);
			foreach ($this->mapper->getAvailablePreviews($some) as $id => $list) {
				$gone = [];
				$there = 0;
				$mime = $names[$id]['mime'] ?? '';
				foreach ($list as $p) {
					$s = $this->state($p);
					if ($s === self::GONE) {
						$gone[] = $p;
					} else {
						$there++;   // unsure: as if there
					}
				}
				if ($gone === []) {
					continue;
				}
				$kept = [];
				if ($there > 0 && isset($names[$id]) && !(str_starts_with($mime, 'image/') && $this->preview->isMimeSupported($mime))) {
					$kept = array_values(array_filter($gone, static fn ($p) => $p->isMax()));
					$gone = array_values(array_filter($gone, static fn ($p) => !$p->isMax()));
				}
				$out[(int)$id] = ['path' => $names[$id]['path'] ?? '', 'mime' => $mime, 'gone' => $gone, 'kept' => $kept];
			}
		}
		return $out;
	}

	/**
	 * Removes these records – each looked at once more right before: the picture may be there again meanwhile. All in
	 * one statement (1.3.1.1): one by one the database waited for the disk every time, seconds for each on Jo's server.
	 * The ids go as numbers: as text a database may compare them as floating point, which cannot tell such long
	 * numbers apart. → how many went
	 */
	public function remove(array $list): int {
		$ids = $versions = [];
		foreach ($list as $p) {
			if ($this->state($p) !== self::GONE) {
				continue;
			}
			$ids[] = (int)$p->getId();
			$v = (string)$p->getVersionId();
			if ($v !== '' && $v !== '-1' && $v !== '0') {
				$versions[] = (int)$v;
			}
		}
		if ($ids === []) {
			return 0;
		}
		$n = 0;
		$this->db->beginTransaction();
		try {
			foreach ([['preview_versions', $versions], ['previews', $ids]] as [$table, $some]) {
				foreach (array_chunk($some, self::BATCH) as $c) {
					$qb = $this->db->getQueryBuilder();
					$gone = $qb->delete($table)->where($qb->expr()->in('id', $qb->createNamedParameter($c, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
					$n += $table === 'previews' ? $gone : 0;
				}
			}
			$this->db->commit();
		} catch (\Throwable $e) {
			$this->db->rollBack();
			throw $e;
		}
		return $n;
	}

	/** Is this record's picture there? Gone only when the folder it belongs in can be read and it is not in it. */
	private function state(object $p): string {
		$id = (string)$p->getFileId();
		$name = $p->getName();
		$dir = $this->root . implode('/', str_split(substr(md5($id), 0, 7))) . '/' . $id;
		if (is_file($dir . '/' . $name) || is_file($this->root . $id . '/' . $name)) {   // the second: not moved yet (old layout)
			return self::THERE;
		}
		// its folder, or the nearest one above it that is there
		for ($d = $dir; !file_exists($d) && strlen($d) > strlen($this->root); $d = dirname($d)) {
		}
		$in = is_executable($d) ? @scandir($d) : false;
		if ($in === false) {
			return self::UNSURE;
		}
		return in_array($d === $dir ? $name : explode('/', substr($dir, strlen(rtrim($d, '/')) + 1))[0], $in, true) ? self::UNSURE : self::GONE;
	}

	/** Path and kind of these files, by id; a file that is no longer there is missing. */
	private function names(array $ids): array {
		$qb = $this->db->getQueryBuilder();
		$r = $qb->select('f.fileid', 'f.path', 'f.mimetype', 's.id')->from('filecache', 'f')
			->leftJoin('f', 'storages', 's', $qb->expr()->eq('f.storage', 's.numeric_id'))
			->where($qb->expr()->in('f.fileid', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)))
			->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$user = str_starts_with((string)$row['id'], 'home::') ? substr((string)$row['id'], 6) . ': ' : '';
			$out[(int)$row['fileid']] = ['path' => $user . preg_replace('#^files/#', '/', (string)$row['path']), 'mime' => (string)$this->mimes->getMimetypeById((int)$row['mimetype'])];
		}
		$r->closeCursor();
		return $out;
	}
}
