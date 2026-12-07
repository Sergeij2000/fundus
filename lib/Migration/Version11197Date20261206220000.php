<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Text recognition (1.1.1.97, Jo): the folders are each user's own choice now. The folders set on
 * the admin page before become every Fundus user's starting value (unless the user chose already);
 * then the admin values go.
 */
class Version11197Date20261206220000 extends SimpleMigrationStep {
	public function __construct(private IConfig $config, private IDBConnection $db) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		$folder = trim($this->config->getAppValue('fundus', 'ocr_folder', ''));
		$skip = trim($this->config->getAppValue('fundus', 'ocr_exclude', ''));
		if (($folder !== '' && $folder !== '/') || $skip !== '') {
			try {
				$qb = $this->db->getQueryBuilder();
				$qb->selectDistinct('owner')->from('fundus_docs');
				$r = $qb->executeQuery();
				$users = [];
				while ($row = $r->fetch()) {
					$users[] = (string)$row['owner'];
				}
				$r->closeCursor();
			} catch (\Throwable $e) {
				$users = [];
			}
			foreach ($users as $uid) {
				$uid = (string)$uid;
				if ($uid === '') {
					continue;
				}
				if ($folder !== '' && $folder !== '/' && $this->config->getUserValue($uid, 'fundus', 'ocr_folders', "\0") === "\0") {
					$this->config->setUserValue($uid, 'fundus', 'ocr_folders', $folder);
				}
				if ($skip !== '' && $this->config->getUserValue($uid, 'fundus', 'ocr_skip', "\0") === "\0") {
					$this->config->setUserValue($uid, 'fundus', 'ocr_skip', $skip);
				}
			}
		}
		$this->config->deleteAppValue('fundus', 'ocr_folder');
		$this->config->deleteAppValue('fundus', 'ocr_exclude');
	}
}
