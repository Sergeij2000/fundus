<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * The folder tree and where each entry stands in it (1.3.5.7, Jo: count in the branches, do not read everything) – see
 * lib/Service/DirTree.php. Two small tables of their own: an index added to the entries' table itself would make the database
 * read all stored texts once. They are filled in the background, from what is stored; no file is read again.
 */
class Version1357Date20261227170000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		$changed = false;
		if (!$schema->hasTable('fundus_dirs')) {
			$t = $schema->createTable('fundus_dirs');
			$t->addColumn('id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('parent', Types::BIGINT, ['notnull' => true, 'unsigned' => true, 'default' => 0]);
			$t->addColumn('low', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('name', Types::STRING, ['notnull' => false, 'length' => 1000]);
			$t->setPrimaryKey(['id']);
			$t->addIndex(['parent'], 'fundus_dirs_parent');
			$t->addIndex(['low'], 'fundus_dirs_low');
			$changed = true;
		}
		if (!$schema->hasTable('fundus_place')) {
			$t = $schema->createTable('fundus_place');
			$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('owner', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('dir', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('what', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('ym', Types::INTEGER, ['notnull' => true, 'default' => 0]);
			$t->addColumn('taken', Types::INTEGER, ['notnull' => true, 'default' => 0]);
			$t->setPrimaryKey(['file_id']);
			$t->addIndex(['dir', 'what'], 'fundus_place_dir');
			$t->addIndex(['owner', 'what', 'ym'], 'fundus_place_own');
			$changed = true;
		}
		return $changed ? $schema : null;
	}
}
