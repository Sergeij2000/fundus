<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * The admin's internet switches (1.1.1.37). An installation that was in use before keeps working
 * as it did: everything allowed (place names, all cover services). A new installation starts with
 * the main switch off and MusicBrainz as the only cover service – the admin decides.
 */
class Version11137Date20261205180000 extends SimpleMigrationStep {

	public function __construct(private IDBConnection $db, private IConfig $config) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		if ($this->config->getAppValue('fundus', 'net', '') !== '') {
			return;   // set already
		}
		$used = false;
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_docs')->setMaxResults(1);
			$r = $qb->executeQuery();
			$used = $r->fetch() !== false;
			$r->closeCursor();
		} catch (\Throwable $e) {
			$used = false;
		}
		$this->config->setAppValue('fundus', 'net', $used ? '1' : '0');
		$this->config->setAppValue('fundus', 'net_geocode', '1');
		$this->config->setAppValue('fundus', 'covers_musicbrainz', '1');
		$this->config->setAppValue('fundus', 'covers_deezer', $used ? '1' : '0');
		$this->config->setAppValue('fundus', 'covers_itunes', $used ? '1' : '0');
		$output->info($used ? 'Fundus: internet services stay allowed (existing installation)'
			: 'Fundus: internet services are off until an admin allows them (Administration settings → Fundus)');
	}
}
