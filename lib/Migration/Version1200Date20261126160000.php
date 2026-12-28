<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Clips (1.0.2.0): an entry can be a clip (Markdown file made by "Collect", marked "fundus: clip"
 * in its front matter). Two small columns: kind ('clip' or empty) and thumb (the clip's first
 * image, relative to the clip, for the little preview in the list). Existing rows stay as they are.
 */
class Version1200Date20261126160000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_docs')) {
			return null;
		}
		$t = $schema->getTable('fundus_docs');
		$changed = false;
		if (!$t->hasColumn('kind')) {
			$t->addColumn('kind', Types::STRING, ['notnull' => false, 'length' => 16, 'default' => '']);
			$changed = true;
		}
		if (!$t->hasColumn('thumb')) {
			$t->addColumn('thumb', Types::STRING, ['notnull' => false, 'length' => 1000]);
			$changed = true;
		}
		return $changed ? $schema : null;
	}
}
