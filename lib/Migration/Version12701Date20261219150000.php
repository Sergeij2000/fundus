<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Filing binders (1.2.7.1, Jo: "like the old lever arch file with its index tabs"): every user's own binders and
 * tabs (fundus_binder, up to five levels by parent), and the documents put into or taken out of one by hand
 * (fundus_binder_doc, mode 1 / -1). Which documents a binder holds otherwise follows from its rules (BinderService).
 */
class Version12701Date20261219150000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		$changed = false;
		if (!$schema->hasTable('fundus_binder')) {
			$t = $schema->createTable('fundus_binder');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('uid', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('parent', Types::BIGINT, ['notnull' => true, 'unsigned' => true, 'default' => 0]);
			$t->addColumn('name', Types::STRING, ['notnull' => true, 'length' => 200, 'default' => '']);
			$t->addColumn('rules', Types::TEXT, ['notnull' => false]);
			$t->setPrimaryKey(['id']);
			$t->addIndex(['uid'], 'fundus_binder_uid');
			$changed = true;
		}
		if (!$schema->hasTable('fundus_binder_doc')) {
			$t = $schema->createTable('fundus_binder_doc');
			$t->addColumn('binder_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('uid', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('mode', Types::SMALLINT, ['notnull' => true, 'default' => 1]);
			$t->setPrimaryKey(['binder_id', 'file_id']);
			$t->addIndex(['uid', 'file_id'], 'fundus_binder_doc_uf');
			$changed = true;
		}
		return $changed ? $schema : null;
	}
}
