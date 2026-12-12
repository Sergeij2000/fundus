<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCA\Fundus\Service\QueueService;
use OCP\IDBConnection;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Tags weigh 30 instead of 8 in the search (1.2.3.3, Jo: a clip tagged "Flugunfall" fell behind every
 * magazine with the word in its text). The weights are stored with each file, so the files that have
 * tags are read once more in the background – only those, all others stay as they are.
 */
class Version1233Date20261212230000 extends SimpleMigrationStep {
	public function __construct(private IDBConnection $db, private QueueService $queue) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner')->from('fundus_docs')
			->where($qb->expr()->neq('tags', $qb->createNamedParameter('')))
			->andWhere($qb->expr()->isNotNull('tags'));
		$r = $qb->executeQuery();
		$rows = [];
		while (($row = $r->fetch()) !== false) {
			$rows[] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner']];
		}
		$r->closeCursor();
		if ($rows === []) {
			return;
		}
		// "changed": otherwise the reader finds them unchanged and keeps the old weights
		foreach (array_chunk(array_column($rows, 'file_id'), 500) as $ids) {
			$u = $this->db->getQueryBuilder();
			$u->update('fundus_docs')->set('schema_ver', $u->createNamedParameter(0, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT))
				->where($u->expr()->in('file_id', $u->createNamedParameter($ids, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT_ARRAY)))
				->executeStatement();
		}
		$this->queue->origin = 'tag weight';
		$n = $this->queue->enqueueMany($rows);
		$output->info('Fundus: ' . $n . ' files with tags queued to be read again (tags count more in the search)');
	}
}
