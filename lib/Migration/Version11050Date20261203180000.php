<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Word lists (1.1.0.50): for texts over 32 KB the distinct words, lower case, once each. "Best
 * match" checks whether a typed word stands in a text as typed; it read the whole texts of the
 * best 300 hits for that (68 MB, 3 s from disk on Jo's server) and now reads these lists (about a
 * tenth). NULL = not made yet (the background job makes them from the stored text), '' = short
 * text: the text itself is read.
 */
class Version11050Date20261203180000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_docs')) {
			return null;
		}
		$t = $schema->getTable('fundus_docs');
		if ($t->hasColumn('words')) {
			return null;
		}
		$t->addColumn('words', Types::TEXT, ['notnull' => false]);
		return $schema;
	}
}
