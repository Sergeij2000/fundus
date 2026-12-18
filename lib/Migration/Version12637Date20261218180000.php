<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Document type and sender of each entry (1.2.6.37, DocTypes): a small table of its own, so the large
 * fundus_docs stays as it is. Filled in the background from the stored texts (IndexStore::fillClasses).
 */
class Version12637Date20261218180000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_class')) {
			return null;
		}
		$t = $schema->createTable('fundus_class');
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		$t->addColumn('doctype', Types::STRING, ['notnull' => true, 'length' => 16, 'default' => '']);
		$t->addColumn('sender', Types::STRING, ['notnull' => true, 'length' => 80, 'default' => '']);
		$t->addColumn('manual', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->setPrimaryKey(['file_id']);
		$t->addIndex(['doctype'], 'fundus_class_type');
		$t->addIndex(['sender'], 'fundus_class_sender');
		return $schema;
	}
}
