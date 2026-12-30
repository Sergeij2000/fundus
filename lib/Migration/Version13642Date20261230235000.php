<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * 1.3.6.42: every step in the filing asks how many entries there are and when the last one was read. Without an index of its own the database opened every
 * entry of the user for it, texts and all.
 */
class Version13642Date20261230235000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_docs')) {
			return null;
		}
		$t = $schema->getTable('fundus_docs');
		if ($t->hasIndex('fundus_docs_own_read')) {
			return null;
		}
		$t->addIndex(['owner', 'indexed_at'], 'fundus_docs_own_read');
		return $schema;
	}
}
