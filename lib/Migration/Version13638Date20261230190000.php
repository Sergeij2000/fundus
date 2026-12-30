<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/** For whom and from whom each entry is, and which account it is about (1.3.6.38) – see THE ROLES KEPT in lib/Service/PaperLines.php. Filled in the background. */
class Version13638Date20261230190000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_paper')) {
			return null;
		}
		$t = $schema->createTable('fundus_paper');
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		foreach (['to_key' => 190, 'to_name' => 190, 'to_from' => 10, 'near' => 250, 'from_name' => 190, 'from_from' => 10, 'account' => 40, 'holder' => 190] as $k => $n) {
			$t->addColumn($k, Types::STRING, ['notnull' => false, 'length' => $n, 'default' => '']);
		}
		$t->addColumn('flags', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->setPrimaryKey(['file_id']);
		$t->addIndex(['to_key'], 'fundus_paper_to');
		$t->addIndex(['account'], 'fundus_paper_acc');
		return $schema;
	}
}
