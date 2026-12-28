<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Tags set in Fundus for files that keep none of their own – PDFs, Office files, mails (1.2.6.55, Jo): kept with
 * the entry's type, area, sender and subject; "manual" (there since 1.2.6.37) now tells which of those the user set
 * by hand (bits: 1 type, 2 sender, 4 area, 8 subject).
 */
class Version12655Date20261219120000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_class')) {
			return null;
		}
		$t = $schema->getTable('fundus_class');
		if ($t->hasColumn('tags')) {
			return null;
		}
		// added to an existing table: may be empty, no default (Nextcloud's rule, see 1.2.6.39)
		$t->addColumn('tags', Types::STRING, ['notnull' => false, 'length' => 2000, 'default' => null]);
		return $schema;
	}
}
