<?php
declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IDBConnection;

/**
 * The one door through which Fundus writes many things to the database (1.3.5.8, Jo: "NUR EINE TÜR").
 *
 * Why: a write outside a transaction is a commit of its own, and a commit waits until the disk has really written it. On a
 * developer's disk nobody notices; on Jo's server (RAID, many other writers) one takes up to a second. The same mistake was made
 * and mended at one place after another – word lists, sequence terms, indexing in batches, and with 1.3.5.7 the folder tree, where
 * every single folder had its own commit: 1000 entries a minute, six hours for all.
 *
 * So:  run()   does everything the given function writes with ONE commit, or nothing of it when it fails
 *      rows()  writes many rows with a few statements, those there already are skipped
 * beginTransaction(), commit() and rollBack() stand nowhere else, and no loop writes to the database outside of run(): both are
 * looked for by tools/commit_check.php, which runs before every release. tests/server/one_commit.php tests this class and counts
 * the commits of the long jobs: their number is what costs on a server like that, not the time on the disk here.
 */
class OneCommit {
	/** Values in one statement: SQLite and PostgreSQL limit them (32766, 65535). */
	private const VALUES = 3000;

	/**
	 * @template T
	 * @param callable():T $work
	 * @param float $secs how long the commit itself took is added here (measuring aid of the indexer)
	 * @return T
	 */
	public static function run(IDBConnection $db, callable $work, float &$secs = 0.0): mixed {
		if ($db->inTransaction()) {
			return $work();   // part of a larger one: its commit is the one
		}
		$db->beginTransaction();
		try {
			$out = $work();
			$t = microtime(true);
			$db->commit();
			$secs += microtime(true) - $t;
			return $out;
		} catch (\Throwable $e) {
			try {
				$db->rollBack();
			} catch (\Throwable $e2) {
				// after a deadlock the database has done so itself – the first error is the one to tell
			}
			throw $e;
		}
	}

	/**
	 * New rows; one that is there already (same key) is left as it is, also when another process writes it at the same moment.
	 * @param list<string> $cols
	 * @param list<list<mixed>> $rows the values in the order of $cols
	 */
	public static function rows(IDBConnection $db, string $table, array $cols, array $rows): void {
		if ($rows === []) {
			return;
		}
		$names = ' INTO `*PREFIX*' . $table . '` (`' . implode('`, `', $cols) . '`) VALUES ';
		[$head, $tail] = match (method_exists($db, 'getDatabaseProvider') ? $db->getDatabaseProvider() : '') {
			'mysql', 'mariadb' => ['INSERT IGNORE' . $names, ''],
			'postgres' => ['INSERT' . $names, ' ON CONFLICT DO NOTHING'],
			'sqlite' => ['INSERT OR IGNORE' . $names, ''],
			default => ['', ''],
		};
		self::run($db, function () use ($db, $table, $cols, $rows, $head, $tail): void {
			if ($head === '') {   // a database without such a statement
				foreach ($rows as $r) {
					$db->insertIgnoreConflict($table, array_combine($cols, $r));
				}
				return;
			}
			$one = '(' . implode(',', array_fill(0, count($cols), '?')) . ')';
			foreach (array_chunk($rows, min(300, intdiv(self::VALUES, count($cols)))) as $some) {
				$db->executeStatement($head . implode(',', array_fill(0, count($some), $one)) . $tail, array_merge(...array_map('array_values', $some)));
			}
		});
	}
}
