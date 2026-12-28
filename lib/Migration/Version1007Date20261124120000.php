<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Two-phase indexing: stage 0 = name and folder still to record (fast),
 * stage 1 = content still to read (slow).
 */
class Version1007Date20261124120000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		$t = $schema->getTable('fundus_queue');
		if (!$t->hasColumn('stage')) {
			$t->addColumn('stage', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
			$t->addIndex(['stage', 'id'], 'fundus_queue_stage');
			return $schema;
		}
		return null;
	}
}
