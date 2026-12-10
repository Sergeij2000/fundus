<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Unread mails (1.1.2.80, Jo): the list shows a dot on a mail not read yet. fundus_mail.seen is the
 * mail server's \Seen flag – taken over with every mail run (also for mails read in another program),
 * set at once when a mail is opened in Fundus. Mails already indexed get it on the next run.
 */
class Version111277Date20261210130000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if ($schema->hasTable('fundus_mail')) {
			$t = $schema->getTable('fundus_mail');
			if (!$t->hasColumn('seen')) {
				$t->addColumn('seen', Types::SMALLINT, ['notnull' => true, 'default' => 1]);
				return $schema;
			}
		}
		return null;
	}
}
