<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/** The lines of a PDF with their place on the sheet (1.3.6.36) – see lib/Service/PaperLines.php. Filled in the background; a table of its own, as the texts are long. */
class Version13636Date20261230150000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_lines')) {
			return null;
		}
		$t = $schema->createTable('fundus_lines');
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		$t->addColumn('mtime', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('rule', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('pages', Types::TEXT, ['notnull' => false]);
		$t->setPrimaryKey(['file_id']);
		return $schema;
	}
}
