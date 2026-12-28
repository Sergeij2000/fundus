<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Initial schema.
 *
 * fundus_docs   one row per indexed file (content stored once per file)
 * fundus_terms  dictionary of word stems
 * fundus_post   postings: which stem occurs in which file, with weight
 * fundus_queue  files waiting to be (re)indexed or removed
 */
class Version1000Date20261124000000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();

		if (!$schema->hasTable('fundus_docs')) {
			$t = $schema->createTable('fundus_docs');
			$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('owner', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('path', Types::STRING, ['notnull' => false, 'length' => 4000]);
			$t->addColumn('name', Types::STRING, ['notnull' => false, 'length' => 255]);
			$t->addColumn('mimetype', Types::STRING, ['notnull' => false, 'length' => 255]);
			$t->addColumn('size', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('mtime', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('title', Types::STRING, ['notnull' => false, 'length' => 500]);
			$t->addColumn('tags', Types::STRING, ['notnull' => false, 'length' => 2000]);
			$t->addColumn('content', Types::TEXT, ['notnull' => false]);
			$t->addColumn('status', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('schema_ver', Types::INTEGER, ['notnull' => true, 'default' => 0]);
			$t->addColumn('indexed_at', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->setPrimaryKey(['file_id']);
			$t->addIndex(['owner'], 'fundus_docs_owner');
		}

		if (!$schema->hasTable('fundus_terms')) {
			$t = $schema->createTable('fundus_terms');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('term', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->setPrimaryKey(['id']);
			$t->addUniqueIndex(['term'], 'fundus_terms_term');
		}

		if (!$schema->hasTable('fundus_post')) {
			$t = $schema->createTable('fundus_post');
			$t->addColumn('term_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('weight', Types::INTEGER, ['notnull' => true, 'default' => 1]);
			$t->setPrimaryKey(['term_id', 'file_id']);
			$t->addIndex(['file_id'], 'fundus_post_file');
		}

		if (!$schema->hasTable('fundus_queue')) {
			$t = $schema->createTable('fundus_queue');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('user_id', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('attempts', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('created', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->setPrimaryKey(['id']);
			$t->addUniqueIndex(['file_id'], 'fundus_queue_file');
		}

		return $schema;
	}
}
