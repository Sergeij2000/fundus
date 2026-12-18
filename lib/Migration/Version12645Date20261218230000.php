<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * The subject of each entry (1.2.6.45, Jo: a Wirtschaftsplan showed as "Microsoft Word - 00029972.docx"):
 * from its first page where its own title says nothing – the heading of its card. Filled in the background
 * (IndexStore::fillClasses, DocTypes::RULE 3).
 */
class Version12645Date20261218230000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_class')) {
			return null;
		}
		$t = $schema->getTable('fundus_class');
		if ($t->hasColumn('subject')) {
			return null;
		}
		// added to an existing table: may be empty, no default (Nextcloud's rule, see 1.2.6.39)
		$t->addColumn('subject', Types::STRING, ['notnull' => false, 'length' => 200, 'default' => null]);
		return $schema;
	}
}
