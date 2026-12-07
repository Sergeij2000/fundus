<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Pinned entries (1.0.4.4): each user pins files, clips and folders for himself, only in Fundus
 * (independent of the Nextcloud favourites). One row per user and file.
 */
class Version1044Date20261130100000 extends SimpleMigrationStep {

	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_pins')) {
			return null;
		}
		$t = $schema->createTable('fundus_pins');
		$t->addColumn('uid', Types::STRING, ['notnull' => true, 'length' => 64]);
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true]);
		$t->addColumn('pinned_at', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->setPrimaryKey(['uid', 'file_id']);
		return $schema;
	}
}
