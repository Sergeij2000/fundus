<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IDBConnection;

/**
 * Two processes writing at the same moment (1.2.7.100, Jo: after occ fundus:stills had met the background job, make
 * sure the other commands cannot break off like that). The database then refuses one of them: a deadlock, a lock not
 * given in time, or "Duplicate entry" where both noted the same thing. Nothing is wrong – the step is done again.
 * One place for telling such a collision from a real error, and for repeating.
 */
class DbBusy {
	private const TRIES = 6;

	public static function is(\Throwable $e): bool {
		for ($x = $e; $x !== null; $x = $x->getPrevious()) {
			$m = $x->getMessage();
			if (preg_match('/deadlock|lock wait timeout|could not serialize|database (table )?is locked|duplicate entry|duplicate key value|unique constraint|SQLSTATE\[(40001|40P01|23505)\]/i', $m)) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Does $step, again after a moment when another process was in the way. Inside a transaction it is done once only:
	 * there the whole transaction has to be repeated, by whoever began it.
	 */
	public static function retry(IDBConnection $db, callable $step): mixed {
		for ($n = 1; ; $n++) {
			try {
				return $step();
			} catch (\Throwable $e) {
				if ($n >= self::TRIES || $db->inTransaction() || !self::is($e)) {
					throw $e;
				}
				self::pause($n);
			}
		}
	}

	/** A short wait, longer each time and never the same for both. */
	public static function pause(int $n): void {
		usleep(random_int(20000, 80000) * min($n, 6));
	}
}
