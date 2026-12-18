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
		$t->addColumn('area', Types::STRING, ['notnull' => true, 'length' => 16, 'default' => '']);
		$t->addIndex(['area'], 'fundus_class_area');
		return $schema;
	}
}
