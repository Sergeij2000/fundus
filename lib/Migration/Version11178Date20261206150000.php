<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Text recognition (1.1.1.78): the service works on its own; a PDF handed over keeps the service's
 * job number until its result is fetched in a later background run.
 */
class Version11178Date20261206150000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_ocr')) {
			return null;
		}
		$t = $schema->getTable('fundus_ocr');
		if ($t->hasColumn('job')) {
			return null;
		}
		$t->addColumn('job', Types::STRING, ['notnull' => false, 'length' => 64]);
		return $schema;
	}
}
