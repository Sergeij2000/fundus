<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\IDBConnection;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Word list per file stored together (MySQL/MariaDB).
 *
 * The table fundus_post (which words occur in which file) was ordered by word. Saving a file
 * with 500 different words then touched 500 places spread over the whole table (2.3 million
 * rows on Jo's server), and removing a file's words before re-reading it did the same –
 * random disk work for every single file; on the RAID that was most of the indexing time.
 *
 * Now the table is ordered by file: a file's words lie side by side and are written or removed
 * in one place. The search looks words up through an extra index (word, weight), which also
 * holds the file number, so searching stays just as fast.
 *
 * One-time rebuild of the table during the update – it can take a few minutes.
 */
class Version1074Date20261125180000 extends SimpleMigrationStep {

	public function __construct(private IDBConnection $db) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		$provider = method_exists($this->db, 'getDatabaseProvider') ? $this->db->getDatabaseProvider() : '';
		if ($provider !== 'mysql') {
			return;   // other databases keep the previous order
		}
		$table = '*PREFIX*fundus_post';
		$exists = $this->db->executeQuery("SHOW INDEX FROM `$table` WHERE `Key_name` = 'fundus_post_term'")->fetch();
		if ($exists) {
			return;
		}
		$output->info('Fundus: re-ordering the word index by file (one-time, can take a few minutes) …');
		$hasFileIndex = (bool)$this->db->executeQuery("SHOW INDEX FROM `$table` WHERE `Key_name` = 'fundus_post_file'")->fetch();
		$this->db->executeStatement("ALTER TABLE `$table` DROP PRIMARY KEY, ADD PRIMARY KEY (`file_id`, `term_id`)"
			. ($hasFileIndex ? ', DROP INDEX `fundus_post_file`' : '')
			. ', ADD INDEX `fundus_post_term` (`term_id`, `weight`)');
		$output->info('Fundus: word index re-ordered.');
	}
}
