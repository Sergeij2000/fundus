<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Single files marked private (1.2.7.86, Jo: a private area): per user, which files are left out while it is
 * locked. The private folders are a user setting.
 */
class Version12786Date20261222100000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_private')) {
			return null;
		}
		$t = $schema->createTable('fundus_private');
		$t->addColumn('owner', Types::STRING, ['notnull' => true, 'length' => 64]);
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		$t->setPrimaryKey(['owner', 'file_id']);
		return $schema;
	}
}
