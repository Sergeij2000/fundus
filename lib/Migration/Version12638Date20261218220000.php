<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/** The area of each entry (1.2.6.38: property management, craftsmen … – DocRules). */
class Version12638Date20261218220000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_class')) {
			return null;
		}
		$t = $schema->getTable('fundus_class');
		if ($t->hasColumn('area')) {
			return null;
		}
		// may be empty (1.2.6.39): Nextcloud refuses a column added to a table that is NOT NULL with '' as default
		// (Oracle keeps '' as NULL) – the 1.2.6.38 update stopped here
		$t->addColumn('area', Types::STRING, ['notnull' => false, 'length' => 16, 'default' => null]);
		$t->addIndex(['area'], 'fundus_class_area');
		return $schema;
	}
}
