<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IL10N;
use OCP\Notification\IManager as INotificationManager;
use Psr\Log\LoggerInterface;

/**
 * Free space on the server (1.2.0.2). On Jo's server the temporary storage (/tmp, a 7.5 GB RAM disk)
 * filled up with leftovers of another app: the database could not write its temporary files any more,
 * mails and text recognition stood still – and Fundus showed nothing, only a progress bar that did not
 * move. Now:
 *  - every progress display shows a line when the temporary storage or the data storage runs short,
 *  - when it is critical, the mail run and the text recognition pause (they would only produce errors)
 *    and go on by themselves once there is room again,
 *  - the admins get a Nextcloud notification when the state gets worse.
 *
 * Measured at most once a minute (one statfs per place, cheap).
 */
class SpaceGuard {
	public const OK = 'ok';
	public const LOW = 'low';
	public const CRITICAL = 'critical';

	// low: less than 15 % free AND less than 2 GiB (a large disk with 15 % free is no problem)
	private const LOW_BYTES = 2 * 1024 * 1024 * 1024;
	private const LOW_SHARE = 0.15;
	// critical: less than 256 MiB, or less than 5 % and less than 1 GiB
	private const CRIT_BYTES = 256 * 1024 * 1024;
	private const CRIT_SHARE = 0.05;
	private const CRIT_SHARE_BYTES = 1024 * 1024 * 1024;
	private const TTL = 60;

	/** @var array{t:int,r:?array}|null */
	private static ?array $cache = null;

	/** For tests: measure these instead of the real places (where => [free, total]). */
	public static ?array $fake = null;

	public function __construct(private IConfig $config, private LoggerInterface $logger) {
	}

	/**
	 * The worst place, or null when there is enough room everywhere (or nothing could be measured).
	 *
	 * @return array{level:string,where:string,free:int,total:int}|null
	 */
	public function report(): ?array {
		$now = time();
		if (self::$fake === null && self::$cache !== null && $now - self::$cache['t'] < self::TTL) {
			return self::$cache['r'];
		}
		$worst = null;
		foreach ($this->places() as $where => [$free, $total]) {
			$level = self::level($free, $total);
			if ($level === self::OK) {
				continue;
			}
			if ($worst === null || ($level === self::CRITICAL && $worst['level'] !== self::CRITICAL)) {
				$worst = ['level' => $level, 'where' => $where, 'free' => $free, 'total' => $total];
			}
		}
		self::$cache = ['t' => $now, 'r' => $worst];
		return $worst;
	}

	public function critical(): bool {
		return ($this->report()['level'] ?? self::OK) === self::CRITICAL;
	}

	public static function level(int $free, int $total): string {
		if ($total <= 0) {
			return self::OK;   // not measurable: never stop anything because of it
		}
		$share = $free / $total;
		if ($free < self::CRIT_BYTES || ($share < self::CRIT_SHARE && $free < self::CRIT_SHARE_BYTES)) {
			return self::CRITICAL;
		}
		if ($share < self::LOW_SHARE && $free < self::LOW_BYTES) {
			return self::LOW;
		}
		return self::OK;
	}

	/** The line for the progress displays and the notification, in the reader's language. */
	public static function text(array $r, IL10N $l): string {
		$free = \OCP\Util::humanFileSize((int)$r['free']);
		if ($r['level'] === self::CRITICAL) {
			return $r['where'] === 'tmp'
				? $l->t('The server\'s temporary storage is full ({free} free) – e-mail and text recognition are paused until there is room again.', ['free' => $free])
				: $l->t('The server\'s data storage is full ({free} free) – e-mail and text recognition are paused until there is room again.', ['free' => $free]);
		}
		return $r['where'] === 'tmp'
			? $l->t('The server\'s temporary storage is almost full ({free} free).', ['free' => $free])
			: $l->t('The server\'s data storage is almost full ({free} free).', ['free' => $free]);
	}

	/**
	 * Called by the background jobs: tells the admins once when the state gets worse (ok → low →
	 * critical) and clears the notice when there is room again. Never throws.
	 */
	public function watch(): void {
		try {
			$r = $this->report();
			$level = $r['level'] ?? self::OK;
			$was = $this->config->getAppValue('fundus', 'space_level', self::OK);
			if ($level === $was) {
				return;
			}
			$this->config->setAppValue('fundus', 'space_level', $level);
			$rank = [self::OK => 0, self::LOW => 1, self::CRITICAL => 2];
			$n = \OCP\Server::get(INotificationManager::class);
			$gone = $n->createNotification();
			$gone->setApp('fundus')->setObject('space', 'server');
			$n->markProcessed($gone);   // the old notice (if any) is out of date either way
			if ($r === null || $rank[$level] < $rank[$was]) {
				return;   // better again: no new notice
			}
			$this->logger->warning('Fundus: server storage ' . $level . ': ' . $r['where'] . ' ' . $r['free'] . ' bytes free', ['app' => 'fundus']);
			$admins = \OCP\Server::get(IGroupManager::class)->get('admin');
			foreach ($admins !== null ? $admins->getUsers() : [] as $u) {
				$note = $n->createNotification();
				$note->setApp('fundus')->setUser($u->getUID())->setDateTime(new \DateTime())
					->setObject('space', 'server')
					->setSubject('space', ['level' => $level, 'where' => $r['where'], 'free' => (int)$r['free']]);
				$n->notify($note);
			}
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: storage check: ' . $e->getMessage(), ['app' => 'fundus']);
		}
	}

	/** @return array<string,array{int,int}> where => [free bytes, total bytes] */
	private function places(): array {
		if (self::$fake !== null) {
			return self::$fake;
		}
		$out = [];
		$data = $this->config->getSystemValueString('datadirectory', '');
		foreach (['tmp' => sys_get_temp_dir(), 'data' => $data] as $where => $dir) {
			if ($dir === '' || !@is_dir($dir)) {
				continue;
			}
			$free = @disk_free_space($dir);
			$total = @disk_total_space($dir);
			if (is_float($free) && is_float($total) && $total > 0) {
				$out[$where] = [(int)$free, (int)$total];
			}
		}
		return $out;
	}
}
