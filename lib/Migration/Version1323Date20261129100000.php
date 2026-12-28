<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Faster lists without a search term (1.0.3.23): "newest first" of one user, also of one kind
 * ("Clip"). Only the owner was indexed, so the database read and sorted all of a user's entries
 * to find the newest 30 clips (0.8 s on Jo's server with 30 clips among many thousand files).
 */
class Version1323Date20261129100000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_docs')) {
			return null;
		}
		$t = $schema->getTable('fundus_docs');
		$changed = false;
		if (!$t->hasIndex('fundus_docs_own_mt')) {
			$t->addIndex(['owner', 'mtime'], 'fundus_docs_own_mt');
			$changed = true;
		}
		if ($t->hasColumn('kind') && !$t->hasIndex('fundus_docs_own_kind_mt')) {
			$t->addIndex(['owner', 'kind', 'mtime'], 'fundus_docs_own_kind_mt');
			$changed = true;
		}
		return $changed ? $schema : null;
	}
}
