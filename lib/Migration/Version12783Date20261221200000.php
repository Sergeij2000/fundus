<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Stills of videos for the lists (1.2.7.83, Jo: videos showed only a "VID" badge – Nextcloud's own video previews
 * need ffmpeg inside Nextcloud, which a snap has not). One row per video: made (the picture in the app data),
 * none possible, or failed for now; tied to the video's change time.
 */
class Version12783Date20261221200000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_still')) {
			return null;
		}
		$t = $schema->createTable('fundus_still');
		$t->addColumn('file_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
		$t->addColumn('mtime', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('state', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('tries', Types::SMALLINT, ['notnull' => true, 'default' => 0]);
		$t->addColumn('updated', Types::BIGINT, ['notnull' => true, 'default' => 0]);
		$t->setPrimaryKey(['file_id']);
		return $schema;
	}
}
