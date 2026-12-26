<?php

declare(strict_types=1);

namespace OCA\FundusRemover\Command;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IAppConfig;
use OCP\IConfig;
use OCP\IDBConnection;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus_remover:run – takes everything Fundus keeps out of Nextcloud's database (1.3.4.0, Jo: the installer's
 * --remove-all). Nextcloud itself leaves an app's tables and settings behind when the app is removed.
 *
 * WHY AN APP OF ITS OWN and not a command of Fundus: it also works when Fundus is broken, older than this command or
 * already removed (its tables stay then), and Fundus' own code cannot write anything new while it is being removed.
 * WHY THROUGH occ and not with SQL from the shell script: one way for MySQL/MariaDB, PostgreSQL and SQLite, for the
 * snap, Docker and a normal installation, and Nextcloud's caches are kept right.
 *
 * What Fundus leaves, found in a real Nextcloud 35 by looking through every table (tests/remove_all.sh does it again):
 *   tables *PREFIX*fundus_*            index, filing, pins, mail accounts …
 *   appconfig / preferences "fundus"   settings of the administrator and of every user
 *   jobs, job_classes_registry         the background jobs
 *   migrations "fundus"                else a new installation would not create the tables again
 *   notifications "fundus"             "the server runs short of storage"
 *   appdata_…/fundus                   stills of videos, recognised texts, covers – files and their filecache rows
 *   core: integrity check, app order   the word "fundus" in two lists of Nextcloud's own
 * NOT touched: the users' files, the folder /Fundus with their notes and clips included, and share links they made.
 */
class RemoveAll extends Command {
	private const APP = 'fundus';
	private const SELF = 'fundus_remover';
	private const JOB_WAIT = 330;   // seconds: a background run of Fundus takes 4 minutes at most

	public function __construct(
		private IDBConnection $db,
		private IConfig $config,
		private IAppConfig $appConfig,
		private IRootFolder $root,
	) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus_remover:run')->setDescription('Removes all database entries and stored data of Fundus');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		if ($this->appConfig->getValueString(self::APP, 'enabled', 'no') !== 'no') {
			$output->writeln('Fundus is still enabled – disable it first (occ app:disable fundus). Nothing removed.');
			return 1;
		}
		$this->waitForJobs($output);

		// the stored files first: as long as the rest is there, a second try finds its way here again
		$folder = 'appdata_' . $this->config->getSystemValueString('instanceid') . '/' . self::APP;
		try {
			$this->root->get($folder)->delete();
			$output->writeln('  stored data (' . $folder . ')');
		} catch (NotFoundException) {
			// none there
		}
		// rows left without their files (a data folder restored or moved by hand)
		$this->deletePath($folder);

		foreach ($this->tables() as $t) {
			$this->db->dropTable($t);
			$output->writeln('  table ' . $t);
		}
		$n = $this->deleteRows('jobs', 'class', 'OCA\\Fundus\\', true) + $this->deleteRows('job_classes_registry', 'class_name', 'OCA\\Fundus\\', true);
		$output->writeln('  background jobs: ' . $n);
		$output->writeln('  migrations: ' . $this->deleteRows('migrations', 'app', self::APP));
		$output->writeln('  notifications: ' . $this->deleteRows('notifications', 'app', self::APP));
		$this->config->deleteAppFromAllUsers(self::APP);
		$this->appConfig->deleteApp(self::APP);
		$output->writeln('  settings of the administrator and of all users');
		$this->coreLists();

		$left = $this->left($folder);
		if ($left !== []) {
			$output->writeln('STILL THERE: ' . implode(', ', $left));
			return 1;
		}
		$output->writeln('Checked: nothing of Fundus is left in the database.');
		// this helper's own traces; the installer deletes its folder right after
		$this->deleteRows('migrations', 'app', self::SELF);
		$this->config->deleteAppFromAllUsers(self::SELF);
		$this->appConfig->deleteApp(self::SELF);
		return 0;
	}

	/** A background run that began before Fundus was disabled goes on with its code – and would write anew. */
	private function waitForJobs(OutputInterface $output): void {
		$end = time() + self::JOB_WAIT;
		$told = false;
		while (time() < $end) {
			$q = $this->db->getQueryBuilder();
			$q->select($q->func()->count('*'))->from('jobs')
				->where($q->expr()->like('class', $q->createNamedParameter($this->db->escapeLikeParameter('OCA\\Fundus\\') . '%')))
				->andWhere($q->expr()->gt('reserved_at', $q->createNamedParameter(time() - 600, IQueryBuilder::PARAM_INT)));
			$r = $q->executeQuery();
			$n = (int)$r->fetchOne();
			$r->closeCursor();
			if ($n === 0) {
				return;
			}
			if (!$told) {
				$output->writeln('  a background run of Fundus is still at work – waiting for it (at most 5 minutes) …');
				$told = true;
			}
			sleep(3);
		}
	}

	/** @return list<string> Fundus' tables, without the prefix */
	private function tables(): array {
		$prefix = $this->config->getSystemValueString('dbtableprefix', 'oc_');
		$out = [];
		foreach ($this->db->createSchema()->getTables() as $t) {
			$name = $t->getName();
			$name = str_contains($name, '.') ? substr($name, strrpos($name, '.') + 1) : $name;   // PostgreSQL: schema.table
			if (str_starts_with($name, $prefix . self::APP . '_')) {
				$out[] = substr($name, strlen($prefix));
			}
		}
		sort($out);
		return $out;
	}

	private function deleteRows(string $table, string $col, string $value, bool $begins = false): int {
		if (!$this->db->tableExists($table)) {
			return 0;   // e.g. no notifications app, a Nextcloud without the registry
		}
		$q = $this->db->getQueryBuilder();
		$q->delete($table)->where($begins
			? $q->expr()->like($col, $q->createNamedParameter($this->db->escapeLikeParameter($value) . '%'))
			: $q->expr()->eq($col, $q->createNamedParameter($value)));
		return $q->executeStatement();
	}

	private function countRows(string $table, string $col, string $value, bool $begins = false): int {
		if (!$this->db->tableExists($table)) {
			return 0;
		}
		$q = $this->db->getQueryBuilder();
		$q->select($q->func()->count('*'))->from($table)->where($begins
			? $q->expr()->like($col, $q->createNamedParameter($this->db->escapeLikeParameter($value) . '%'))
			: $q->expr()->eq($col, $q->createNamedParameter($value)));
		$r = $q->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** appdata_… is this Nextcloud's own name: no user's folder can be meant. */
	private function deletePath(string $folder): void {
		$this->deleteRows('filecache', 'path', $folder);
		$this->deleteRows('filecache', 'path', $folder . '/', true);
	}

	/** Two lists of Nextcloud's own that name every app: only Fundus' entry goes. */
	private function coreLists(): void {
		$key = 'oc.integritycheck.checker';
		$v = json_decode((string)$this->config->getAppValue('core', $key, ''), true);
		if (is_array($v) && array_key_exists(self::APP, $v)) {
			unset($v[self::APP]);
			$this->config->setAppValue('core', $key, json_encode($v, JSON_FORCE_OBJECT));
		}
		$q = $this->db->getQueryBuilder();
		$q->select('userid', 'configvalue')->from('preferences')->where($q->expr()->eq('appid', $q->createNamedParameter('core')))
			->andWhere($q->expr()->eq('configkey', $q->createNamedParameter('apporder')));
		$r = $q->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		foreach ($rows as $row) {
			$o = json_decode((string)$row['configvalue'], true);
			if (!is_array($o)) {
				continue;
			}
			$new = array_filter($o, fn ($x, $k) => $k !== self::APP && (!is_array($x) || ($x['app'] ?? '') !== self::APP), ARRAY_FILTER_USE_BOTH);
			if (count($new) !== count($o)) {
				$this->config->setUserValue((string)$row['userid'], 'core', 'apporder', json_encode($new));
			}
		}
	}

	/** @return list<string> what a look into the database still finds */
	private function left(string $folder): array {
		$left = $this->tables();
		foreach ([['jobs', 'class', 'OCA\\Fundus\\', true], ['job_classes_registry', 'class_name', 'OCA\\Fundus\\', true], ['migrations', 'app', self::APP, false],
			['notifications', 'app', self::APP, false], ['appconfig', 'appid', self::APP, false], ['preferences', 'appid', self::APP, false],
			['filecache', 'path', $folder, false], ['filecache', 'path', $folder . '/', true]] as [$t, $c, $v, $b]) {
			$n = $this->countRows($t, $c, $v, $b);
			if ($n > 0) {
				$left[] = $t . ' (' . $n . ')';
			}
		}
		return $left;
	}
}
