<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Text recognition (1.1.1.88, Jo: how long did it take?): per PDF the time ocrmypdf worked on it
 * (milliseconds) and its pages, for the speed shown on the admin page.
 */
class Version11188Date20261206190000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_ocr')) {
			return null;
		}
		$t = $schema->getTable('fundus_ocr');
		$changed = false;
		if (!$t->hasColumn('ms')) {
			$t->addColumn('ms', Types::BIGINT, ['notnull' => false]);
			$changed = true;
		}
		if (!$t->hasColumn('pages')) {
			$t->addColumn('pages', Types::INTEGER, ['notnull' => false]);
			$changed = true;
		}
		return $changed ? $schema : null;
	}
}
