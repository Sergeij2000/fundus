<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE WORKED-OUT FILING ON THE DISK, BEHIND THE MEMORY (1.3.6.72, Jo: "at every start the filing is worked out anew; the last one should be kept"). Nextcloud
 * empties its memory cache with every update of any app (the versions of all apps are part of every key), and a restart of the server empties Redis: each
 * time the filing was gone and nobody could see it until all was counted. Made and handed out by FilingCache::open() only, used like any cache.
 *
 *  1. Read: from memory; not there – from the disk, and into memory again. Written: to both.
 *  2. Nothing is believed because it is on the disk: whether it is still right is asked as ever (BinderKept: key, number, time of the entries, and the
 *     rules it was worked out by). A file half written, unreadable or run out counts as not there.
 *  3. What only says that somebody is at work right now ("build-…") is for the memory alone: after a restart nobody is.
 *  4. In Nextcloud's own folder for the app's data, as plain files: through its file list every piece would cost several requests to the database. No such
 *     folder, or not to be written to: the memory alone, as before. Files that have run out go now and then (tidy()).
 * Test: tests/server/filing_kept.php
 */
final class FilingKept {
	private const TIDY = 200;   // one head written out of so many looks for files that have run out

	/** @param \OCP\ICache $memory @param string $dir '': the memory alone */
	public function __construct(private object $memory, private string $dir) {
	}

	/** Where the files lie; '': nowhere. */
	public static function dir(): string {
		try {
			$c = \OCP\Server::get(\OCP\IConfig::class);
			$data = rtrim((string)$c->getSystemValue('datadirectory', ''), '/');
			$id = (string)$c->getSystemValue('instanceid', '');
			$app = $data . '/appdata_' . $id;
			return $data === '' || $id === '' || !is_dir($app) ? '' : $app . '/fundus/filing';
		} catch (\Throwable $e) {
			return '';
		}
	}

	private function file(string $key): string {
		return $this->dir === '' || str_starts_with($key, 'build-') ? '' : $this->dir . '/' . preg_replace('/[^A-Za-z0-9_\-]/', '_', $key);
	}

	public function get(string $key): mixed {
		$v = $this->memory->get($key);
		if ($v !== null || ($file = $this->file($key)) === '' || !is_file($file)) {
			return $v;
		}
		$raw = @file_get_contents($file);
		$x = is_string($raw) ? @unserialize($raw, ['allowed_classes' => false]) : false;
		if (!is_array($x) || !isset($x['until']) || $x['until'] < time()) {
			return null;
		}
		$this->memory->set($key, $x['v'], $x['until'] - time());
		return $x['v'];
	}

	public function set(string $key, mixed $value, int $ttl = 0): bool {
		if (($file = $this->file($key)) !== '') {
			// first another name, then the right one: nobody reads half a file
			$new = $file . '.' . bin2hex(random_bytes(4)) . '.new';
			if ((is_dir($this->dir) || @mkdir($this->dir, 0770, true) || is_dir($this->dir))
				&& (@file_put_contents($new, serialize(['until' => time() + ($ttl > 0 ? $ttl : 8 * 86400), 'v' => $value])) === false || !@rename($new, $file))) {
				@unlink($new);
				@unlink($file);   // better none than one from before
			}
			if (str_starts_with($key, 'sets-') && random_int(1, self::TIDY) === 1) {
				$this->tidy();
			}
		}
		return (bool)$this->memory->set($key, $value, $ttl);
	}

	public function remove(string $key): bool {
		if (($file = $this->file($key)) !== '') {
			@unlink($file);
		}
		return (bool)$this->memory->remove($key);
	}

	/** Files nobody has written to for longer than anything is kept. @return int how many went */
	public function tidy(int $age = 9 * 86400): int {
		$n = 0;
		foreach ($this->dir !== '' && is_dir($this->dir) ? scandir($this->dir) ?: [] : [] as $f) {
			if (is_file($this->dir . '/' . $f) && (int)@filemtime($this->dir . '/' . $f) < time() - $age) {
				$n += @unlink($this->dir . '/' . $f) ? 1 : 0;
			}
		}
		return $n;
	}
}
