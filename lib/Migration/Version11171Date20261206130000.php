<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Text recognition (1.1.1.71): one row per PDF Fundus found without text – waiting, done, failed,
 * found to have text after all, or skipped – so a file is sent to OCR once, not again and again.
 * mtime: the file's time when the row was last settled; a file changed since is looked at anew.
 */
class Version11171Date20261206130000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_ocr')) {
			return null;
		}
		$t = $schema->createTable('fundus_ocr');
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		$t->addColumn('owner', Types::STRING, ['notnull' => true, 'length' => 64]);
		$t->addColumn('state', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('tries', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('mtime', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('updated', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('note', Types::STRING, ['notnull' => false, 'length' => 255]);
		$t->setPrimaryKey(['file_id']);
		$t->addIndex(['state'], 'fundus_ocr_state');
		return $schema;
	}
}
