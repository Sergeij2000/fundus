<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/** The names of recipients and senders, ready to choose from (1.3.6.40) – see lib/Service/NameList.php. Filled by the background job, or when first asked for. */
class Version13640Date20261230230000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_names')) {
			return null;
		}
		$t = $schema->createTable('fundus_names');
		$t->addColumn('uid', Types::STRING, ['notnull' => true, 'length' => 64]);
		$t->addColumn('made', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('data', Types::TEXT, ['notnull' => false]);
		$t->setPrimaryKey(['uid']);
		return $schema;
	}
}
