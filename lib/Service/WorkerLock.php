<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IDBConnection;

/**
 * "Only one indexer at a time" (cron or occ fundus:index).
 *
 * MySQL/MariaDB and PostgreSQL: a lock of the database itself, bound to the worker's database
 * connection. If the worker dies – out of memory, killed, crashed – the database frees the lock
 * at that moment. Nextcloud's own lock stayed taken for up to an hour after such a death, and
 * everything else waited.
 *
 * Other databases (SQLite): a lease with an expiry time in the app config, renewed while
 * working; a dead worker's lease runs out after two minutes.
 */
class WorkerLock {

	private const LEASE = 120;

	private string $held = '';          // '', 'mysql', 'postgres', 'lease'
	private string $leaseToken = '';
	private int $leaseRenewed = 0;

	public function __construct(
		private IDBConnection $db,
		private IConfig $config,
	) {
	}

	/** What the lock is for: 'worker' (the index), or a kind of work of its own, see named(). */
	private string $what = 'worker';

	/** A lock of its own beside the indexer's, e.g. for the videos' stills (1.2.7.99). */
	public function named(string $what): self {
		$l = new self($this->db, $this->config);
		$l->what = $what;
		return $l;
	}

	/** True if this process got the lock. */
	public function claim(): bool {
		if ($this->held !== '') {
			return true;
		}
		$name = $this->name();
		switch ($this->provider()) {
			case 'mysql':
				if ((int)$this->db->executeQuery('SELECT GET_LOCK(?, 0)', [$name])->fetchOne() === 1) {
					$this->held = 'mysql';
					return true;
				}
				return false;
			case 'postgres':
				if ($this->truthy($this->db->executeQuery('SELECT pg_try_advisory_lock(hashtext(?))', [$name])->fetchOne())) {
					$this->held = 'postgres';
					return true;
				}
				return false;
			default:
				if ($this->leaseTaken()) {
					return false;
				}
				$this->leaseToken = bin2hex(random_bytes(6));
				$this->held = 'lease';
				$this->renew(true);
				return true;
		}
	}

	/** Keeps a lease alive (no-op for database locks). Call it often while working. */
	public function renew(bool $now = false): void {
		if ($this->held !== 'lease' || (!$now && time() - $this->leaseRenewed < 30)) {
			return;
		}
		$this->leaseRenewed = time();
		$this->config->setAppValue('fundus', $this->what . '_lease', $this->leaseToken . '|' . (time() + self::LEASE));
	}

	public function release(): void {
		$name = $this->name();
		try {
			switch ($this->held) {
				case 'mysql':
					$this->db->executeQuery('SELECT RELEASE_LOCK(?)', [$name]);
					break;
				case 'postgres':
					$this->db->executeQuery('SELECT pg_advisory_unlock(hashtext(?))', [$name]);
					break;
				case 'lease':
					$this->config->deleteAppValue('fundus', $this->what . '_lease');
					break;
			}
		} catch (\Throwable $e) {
			// the database frees it with the connection anyway
		}
		$this->held = '';
	}

	/** True while some indexer (in any process) is working. */
	public function active(): bool {
		if ($this->held !== '') {
			return true;
		}
		$name = $this->name();
		try {
			switch ($this->provider()) {
				case 'mysql':
					return $this->db->executeQuery('SELECT IS_USED_LOCK(?)', [$name])->fetchOne() !== null;
				case 'postgres':
					if ($this->truthy($this->db->executeQuery('SELECT pg_try_advisory_lock(hashtext(?))', [$name])->fetchOne())) {
						$this->db->executeQuery('SELECT pg_advisory_unlock(hashtext(?))', [$name]);
						return false;
					}
					return true;
				default:
					return $this->leaseTaken();
			}
		} catch (\Throwable $e) {
			return false;
		}
	}

	private function leaseTaken(): bool {
		// Straight from the table: the app config cache of a long-running process would be stale.
		$qb = $this->db->getQueryBuilder();
		$qb->select('configvalue')->from('appconfig')
			->where($qb->expr()->eq('appid', $qb->createNamedParameter('fundus')))
			->andWhere($qb->expr()->eq('configkey', $qb->createNamedParameter($this->what . '_lease')));
		$v = (string)($qb->executeQuery()->fetchOne() ?: '');
		$cur = explode('|', $v);
		return count($cur) === 2 && (int)$cur[1] > time();
	}

	/** One name per Nextcloud instance (several instances may share a database server). */
	private function name(): string {
		return 'fundus_' . $this->what . '_' . substr(md5($this->config->getSystemValueString('instanceid', '')), 0, 16);
	}

	private function provider(): string {
		return method_exists($this->db, 'getDatabaseProvider') ? (string)$this->db->getDatabaseProvider() : '';
	}

	private function truthy($v): bool {
		return $v === true || $v === 't' || $v === 1 || $v === '1';
	}
}
