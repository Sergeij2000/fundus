<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Mail accounts (1.1.1.120): Fundus indexes mails over IMAP – only the index, the mail itself is
 * fetched from the mail server when it is opened.
 *
 * fundus_mail_acct  one row per account of a user (password encrypted with Nextcloud's ICrypto)
 * fundus_mail_box   one row per indexed folder of an account: where indexing stands
 * fundus_mail       one row per indexed message (box + UID); its index entry in fundus_docs has the
 *                   file id MailService::BASE + id
 */
class Version111120Date20261207200000 extends SimpleMigrationStep {
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		/** @var ISchemaWrapper $schema */
		$schema = $schemaClosure();
		if (!$schema->hasTable('fundus_mail_acct')) {
			$t = $schema->createTable('fundus_mail_acct');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('user_id', Types::STRING, ['notnull' => true, 'length' => 64]);
			$t->addColumn('label', Types::STRING, ['notnull' => true, 'length' => 100, 'default' => '']);
			$t->addColumn('host', Types::STRING, ['notnull' => true, 'length' => 255]);
			$t->addColumn('port', Types::INTEGER, ['notnull' => true, 'default' => 993]);
			$t->addColumn('security', Types::STRING, ['notnull' => true, 'length' => 10, 'default' => 'ssl']);
			$t->addColumn('username', Types::STRING, ['notnull' => true, 'length' => 255]);
			$t->addColumn('secret', Types::TEXT, ['notnull' => false]);
			$t->addColumn('folders', Types::TEXT, ['notnull' => false]);
			$t->addColumn('enabled', Types::SMALLINT, ['notnull' => true, 'default' => 1]);
			$t->addColumn('state', Types::TEXT, ['notnull' => false]);
			$t->addColumn('created', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->setPrimaryKey(['id']);
			$t->addIndex(['user_id'], 'fundus_macct_user');
		}
		if (!$schema->hasTable('fundus_mail_box')) {
			$t = $schema->createTable('fundus_mail_box');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('acct_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('folder', Types::STRING, ['notnull' => true, 'length' => 255]);
			$t->addColumn('validity', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('top', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('low', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->addColumn('total', Types::INTEGER, ['notnull' => true, 'default' => 0]);
			$t->addColumn('updated', Types::BIGINT, ['notnull' => true, 'default' => 0]);
			$t->setPrimaryKey(['id']);
			$t->addUniqueIndex(['acct_id', 'folder'], 'fundus_mbox_acct');
		}
		if (!$schema->hasTable('fundus_mail')) {
			$t = $schema->createTable('fundus_mail');
			$t->addColumn('id', Types::BIGINT, ['autoincrement' => true, 'notnull' => true, 'unsigned' => true]);
			$t->addColumn('box_id', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->addColumn('uid', Types::BIGINT, ['notnull' => true, 'unsigned' => true]);
			$t->setPrimaryKey(['id']);
			$t->addUniqueIndex(['box_id', 'uid'], 'fundus_mail_boxuid');
		}
		return $schema;
	}
}
