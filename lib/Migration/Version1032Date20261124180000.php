<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Queue entries remember who added them (button, cron, event, folder walk, check …),
 * so unexpected refills can be traced with one database query.
 */
class Version1032Date20261124180000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		$t = $schema->getTable('fundus_queue');
		if (!$t->hasColumn('origin')) {
			$t->addColumn('origin', Types::STRING, ['notnull' => false, 'length' => 32, 'default' => '']);
			return $schema;
		}
		return null;
	}
}
