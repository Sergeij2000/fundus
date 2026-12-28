<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Unread files (1.0.2.6): why the contents of a file could not be read ("too large", "gave up",
 * an error message). Filled when a file is read; older entries stay empty ("reason unknown").
 */
class Version1205Date20261126200000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_docs')) {
			return null;
		}
		$t = $schema->getTable('fundus_docs');
		if ($t->hasColumn('note')) {
			return null;
		}
		$t->addColumn('note', Types::STRING, ['notnull' => false, 'length' => 255]);
		return $schema;
	}
}
