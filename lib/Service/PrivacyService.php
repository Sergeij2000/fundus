<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IDBConnection;
use OCP\ISession;

/**
 * The private area (1.2.7.86, Jo: certain results not shown while it is not unlocked). Private are the files in
 * the user's private folders (A) and single files marked private (C). With a PIN set, they are left out of
 * everything Fundus shows – list, search, filing and its numbers, favourites, pictures by their id – until the
 * user unlocks with the PIN; then on this device (this sign-in) for some minutes without use, or until locked.
 * Without a PIN the private area is off. Fundus only: Nextcloud's own apps still show the files.
 *
 * The server decides (the app does not merely hide): what is private is not sent while locked.
 */
class PrivacyService {
	public const MINUTES = [5, 10, 30, 60];
	public const DEFAULT_MINUTES = 10;
	private const FREE_TRIES = 5;          // wrong PINs before a wait
	private const TOUCH_EVERY = 60;        // the time open is pushed on at most once a minute

	/** @var array<string, array<int,true>> marked files per user, read once per request */
	private array $marks = [];
	/** @var array<string, list<string>> */
	private array $folderCache = [];

	public function __construct(
		private IConfig $config,
		private IDBConnection $db,
		private ISession $session,
	) {
	}

	// ------------------------------------------------------------------ settings

	public function hasPin(string $uid): bool {
		return $this->config->getUserValue($uid, 'fundus', 'private_pin', '') !== '';
	}

	/** The private area is on: a PIN is set. */
	public function on(string $uid): bool {
		return $this->hasPin($uid);
	}

	/** @return list<string> the private folders, "/A/B" */
	public function folders(string $uid): array {
		if (!isset($this->folderCache[$uid])) {
			$v = json_decode($this->config->getUserValue($uid, 'fundus', 'private_folders', '[]'), true);
			$this->folderCache[$uid] = is_array($v) ? array_values(array_filter(array_map(fn ($f) => self::norm((string)$f), $v), fn ($f) => $f !== '/')) : [];
		}
		return $this->folderCache[$uid];
	}

	public function minutes(string $uid): int {
		$m = (int)$this->config->getUserValue($uid, 'fundus', 'private_minutes', (string)self::DEFAULT_MINUTES);
		return in_array($m, self::MINUTES, true) ? $m : self::DEFAULT_MINUTES;
	}

	public static function norm(string $f): string {
		$f = '/' . trim(str_replace('\\', '/', $f), '/');
		return (string)preg_replace('#/+#', '/', $f);
	}

	/**
	 * For the personal settings. Locked (1.2.7.94, Jo: only the way to unlock is shown then): not sent either what is
	 * private – the folders' names and how many files are marked. until: open that long, for the page to follow.
	 */
	public function settings(string $uid): array {
		if ($this->hides($uid)) {
			return ['pin' => true, 'open' => false, 'folders' => [], 'minutes' => $this->minutes($uid), 'marked' => 0, 'until' => 0];
		}
		return ['until' => $this->state($uid)['until'], 'pin' => $this->hasPin($uid), 'open' => $this->open($uid), 'folders' => $this->folders($uid),
			'minutes' => $this->minutes($uid), 'marked' => count($this->marked($uid))];
	}

	/**
	 * Folders and minutes. Only while unlocked (or before a PIN is set): else someone at an unlocked device could
	 * take a folder out of the private area and see it.
	 */
	public function save(string $uid, ?array $folders, ?int $minutes): array {
		$this->mustBeOpen($uid);
		if ($folders !== null) {
			$clean = [];
			foreach ($folders as $f) {
				$f = self::norm((string)$f);
				if ($f !== '/' && !in_array($f, $clean, true)) {
					$clean[] = $f;
				}
			}
			$this->config->setUserValue($uid, 'fundus', 'private_folders', json_encode($clean));
			unset($this->folderCache[$uid]);
		}
		if ($minutes !== null && in_array($minutes, self::MINUTES, true)) {
			$this->config->setUserValue($uid, 'fundus', 'private_minutes', (string)$minutes);
		}
		return $this->settings($uid);
	}

	/**
	 * A new password for the private area (1.2.7.93, Jo: letters and other characters too; before, 4–8 digits – those
	 * keep working). At least 4 characters; at most 72 bytes, as bcrypt ignores what follows. An existing one needs the
	 * old one. In the code and the stored values it is still called "pin".
	 */
	public function setPin(string $uid, string $old, string $new): array {
		if (!mb_check_encoding($new, 'UTF-8') || mb_strlen($new) < 4 || strlen($new) > 72) {
			throw new \InvalidArgumentException('pin');
		}
		if ($this->hasPin($uid)) {
			$this->checkPin($uid, $old);
		}
		$this->config->setUserValue($uid, 'fundus', 'private_pin', password_hash($new, PASSWORD_DEFAULT));
		$this->openNow($uid);   // set up just now: open on this device
		return $this->settings($uid);
	}

	/** PIN forgotten: the Nextcloud password takes it away (folders and marks stay; the area is off until a new PIN). */
	public function forgetPin(string $uid, string $password): array {
		$this->waitCheck($uid);
		$ok = false;
		try {
			$ok = \OCP\Server::get(\OCP\IUserManager::class)->checkPassword($uid, $password) !== false;
		} catch (\Throwable $e) {
			$ok = false;
		}
		if (!$ok) {
			$this->failed($uid);
			throw new PrivacyDenied('password', $this->waitLeft($uid));
		}
		$this->config->deleteUserValue($uid, 'fundus', 'private_pin');
		$this->config->deleteUserValue($uid, 'fundus', 'private_fail');
		return $this->settings($uid);
	}

	// ------------------------------------------------------------------ open / locked

	/** This sign-in (device) – the session's id, hashed. */
	private function device(): string {
		try {
			$id = $this->session->getId();
		} catch (\Throwable $e) {
			$id = '';
		}
		return $id === '' ? '' : substr(hash('sha256', $id), 0, 24);
	}

	/** @return array<string,int> device => open until */
	private function opens(string $uid): array {
		$v = json_decode($this->config->getUserValue($uid, 'fundus', 'private_open', '{}'), true);
		return is_array($v) ? array_map('intval', $v) : [];
	}

	private function saveOpens(string $uid, array $o): void {
		$now = time();
		$o = array_filter($o, fn ($t) => $t > $now);
		if ($o === []) {
			$this->config->deleteUserValue($uid, 'fundus', 'private_open');
		} else {
			$this->config->setUserValue($uid, 'fundus', 'private_open', json_encode($o));
		}
	}

	/** Unlocked on this device right now. */
	public function open(string $uid): bool {
		$d = $this->device();
		return $d !== '' && ($this->opens($uid)[$d] ?? 0) > time();
	}

	/** Private files are to be left out now. */
	public function hides(string $uid): bool {
		return $this->on($uid) && !$this->open($uid);
	}

	public function unlock(string $uid, string $pin): array {
		$this->checkPin($uid, $pin);
		$this->openNow($uid);
		return $this->state($uid);
	}

	public function lock(string $uid): array {
		$o = $this->opens($uid);
		unset($o[$this->device()]);
		$this->saveOpens($uid, $o);
		return $this->state($uid);
	}

	/** Something was done: the time open starts again (at most once a minute written). */
	public function touch(string $uid): void {
		$d = $this->device();
		if ($d === '' || !$this->on($uid)) {
			return;
		}
		$o = $this->opens($uid);
		$until = $o[$d] ?? 0;
		$full = time() + 60 * $this->minutes($uid);
		if ($until > time() && $full - $until >= self::TOUCH_EVERY) {
			$o[$d] = $full;
			$this->saveOpens($uid, $o);
		}
	}

	private function openNow(string $uid): void {
		$d = $this->device();
		if ($d === '') {
			return;
		}
		$o = $this->opens($uid);
		$o[$d] = time() + 60 * $this->minutes($uid);
		$this->saveOpens($uid, $o);
	}

	/** For the status: {on, open, until} */
	public function state(string $uid): array {
		$d = $this->device();
		$until = $d === '' ? 0 : ($this->opens($uid)[$d] ?? 0);
		return ['on' => $this->on($uid), 'open' => $this->on($uid) && $until > time(), 'until' => $until > time() ? $until : 0];
	}

	private function mustBeOpen(string $uid): void {
		if ($this->on($uid) && !$this->open($uid)) {
			throw new PrivacyDenied('locked', 0);
		}
	}

	// ------------------------------------------------------------------ the PIN and the wait after wrong ones

	private function checkPin(string $uid, string $pin): void {
		$this->waitCheck($uid);
		$hash = $this->config->getUserValue($uid, 'fundus', 'private_pin', '');
		if ($hash === '' || !password_verify($pin, $hash)) {
			$this->failed($uid);
			throw new PrivacyDenied('pin', $this->waitLeft($uid));
		}
		$this->config->deleteUserValue($uid, 'fundus', 'private_fail');
	}

	/** @return array{n:int,t:int} wrong tries and the time of the last */
	private function fails(string $uid): array {
		$v = json_decode($this->config->getUserValue($uid, 'fundus', 'private_fail', '{}'), true);
		return ['n' => (int)($v['n'] ?? 0), 't' => (int)($v['t'] ?? 0)];
	}

	private function failed(string $uid): void {
		$f = $this->fails($uid);
		$this->config->setUserValue($uid, 'fundus', 'private_fail', json_encode(['n' => $f['n'] + 1, 't' => time()]));
	}

	/** Seconds still to wait: after 5 wrong tries 1 minute, doubling with each further one, at most an hour. */
	public function waitLeft(string $uid): int {
		$f = $this->fails($uid);
		if ($f['n'] < self::FREE_TRIES) {
			return 0;
		}
		$wait = min(3600, 60 * (2 ** ($f['n'] - self::FREE_TRIES)));
		return max(0, $f['t'] + $wait - time());
	}

	private function waitCheck(string $uid): void {
		$w = $this->waitLeft($uid);
		if ($w > 0) {
			throw new PrivacyDenied('wait', $w);
		}
	}

	// ------------------------------------------------------------------ what is private

	/** @return array<int,true> files marked private by this user (C) */
	public function marked(string $uid): array {
		if (!isset($this->marks[$uid])) {
			$this->marks[$uid] = [];
			try {
				$r = $this->db->executeQuery('SELECT file_id FROM *PREFIX*fundus_private WHERE owner = ?', [$uid]);
				while (($row = $r->fetch()) !== false) {
					$this->marks[$uid][(int)$row['file_id']] = true;
				}
				$r->closeCursor();
			} catch (\Throwable $e) {
				// no table yet (before the migration ran)
			}
		}
		return $this->marks[$uid];
	}

	/** Marks a file private or not. Taking a mark away only while unlocked. */
	public function mark(string $uid, int $fileId, bool $on): bool {
		if (!$on) {
			$this->mustBeOpen($uid);
		}
		$this->db->executeStatement('DELETE FROM *PREFIX*fundus_private WHERE owner = ? AND file_id = ?', [$uid, $fileId]);
		if ($on) {
			$this->db->insertIgnoreConflict('fundus_private', ['owner' => $uid, 'file_id' => $fileId]);   // twice in the same moment: once is enough
		}
		unset($this->marks[$uid]);
		return $on;
	}

	/** Whether a file the user sees at $path (in his own view of his files) is private for him. */
	public function isPrivate(string $uid, string $path, int $fileId): bool {
		if ($fileId > 0 && isset($this->marked($uid)[$fileId])) {
			return true;
		}
		return $this->inFolders($uid, $path);
	}

	/** The path itself is a private folder or lies in one. Case as in Nextcloud. */
	public function inFolders(string $uid, string $path): bool {
		$p = self::norm($path);
		foreach ($this->folders($uid) as $f) {
			if ($p === $f || str_starts_with($p, $f . '/')) {
				return true;
			}
		}
		return false;
	}

	/**
	 * The check for a list: null when nothing is to be left out (no PIN, or unlocked and $inside); else fn(path, fileId): bool.
	 * Unlocked, what lies in a private folder is left out all the same: it stands in the binder "Private" and nowhere else (1.3.5.11,
	 * Jo; PrivateBinder, rule 3). $inside: the list asked for is that binder's, or the private folder's own.
	 */
	public function hider(string $uid, bool $inside = false): ?\Closure {
		if (!$this->hides($uid)) {
			return $inside || !$this->on($uid) || $this->folders($uid) === [] ? null : fn (string $path, int $fileId): bool => $this->inFolders($uid, $path);
		}
		return fn (string $path, int $fileId): bool => $this->isPrivate($uid, $path, $fileId);
	}

	/** The check for marking hits while unlocked (a lock on the card); null when the area is off. */
	public function marker(string $uid): ?\Closure {
		if (!$this->on($uid) || !$this->open($uid)) {
			return null;
		}
		return fn (string $path, int $fileId): bool => $this->isPrivate($uid, $path, $fileId);
	}

	/**
	 * The files marked private, for the numbers of the filing: what lies in a private folder is in none of its binders anyway
	 * (1.3.5.11; before, all entries were looked through for the folders at every look). Empty when nothing is to be left out.
	 * @return array<int,true>
	 */
	public function hiddenIds(string $uid): array {
		if (!$this->hides($uid)) {
			return [];
		}
		return $this->marked($uid);
	}
}
