<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Tags taken away in Fundus (1.2.7.1, Jo: the tags of all documents in the database, Markdown files included): a
 * file's own tag (front matter, PDF keywords) removed in Fundus stays away when the file is read again; the file
 * itself is no longer written.
 */
class Version12702Date20261219200000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_class')) {
			return null;
		}
		$t = $schema->getTable('fundus_class');
		if ($t->hasColumn('untags')) {
			return null;
		}
		// added to an existing table: may be empty, no default (Nextcloud's rule, see 1.2.6.39)
		$t->addColumn('untags', Types::STRING, ['notnull' => false, 'length' => 2000, 'default' => null]);
		return $schema;
	}
}
