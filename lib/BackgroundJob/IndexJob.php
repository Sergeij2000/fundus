<?php

declare(strict_types=1);

namespace OCA\Fundus\BackgroundJob;

use OCA\Fundus\Service\Indexer;
use OCA\Fundus\Service\StatusService;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\TimedJob;
use OCP\IConfig;
use Psr\Log\LoggerInterface;

/**
 * Runs with Nextcloud's cron every 5 minutes and works through the queue
 * for at most 4 minutes per run.
 *
 * At most ONE run per cron process, and none if this process still holds an older Fundus
 * version in memory: Nextcloud's cron.php keeps running as long as jobs are due, and a
 * Fundus run every 5 minutes kept one cron process alive for hours – with the program code
 * of the version that was installed when it started, untouched by updates.
 */
class IndexJob extends TimedJob {

	private const BUDGET_SECONDS = 240;

	/** Fundus runs in this PHP process so far. */
	private static int $runs = 0;

	/** Version of the code this process loaded (read once, at its first run). */
	private static ?string $loaded = null;

	public function __construct(
		ITimeFactory $time,
		private Indexer $indexer,
		private StatusService $status,
		private IConfig $config,
		private LoggerInterface $logger,
	) {
		parent::__construct($time);
		$this->setInterval(300);
	}

	protected function run($argument): void {
		if (self::$loaded === null) {
			$xml = @simplexml_load_file(__DIR__ . '/../../appinfo/info.xml');
			self::$loaded = $xml !== false ? (string)$xml->version : '';
		}
		$installed = $this->config->getAppValue('fundus', 'installed_version', '');
		if (self::$loaded !== '' && $installed !== '' && self::$loaded !== $installed) {
			$this->logger->info('Fundus: cron process still runs v' . self::$loaded . ' (installed: v' . $installed . ') – skipped, the next cron process takes over');
			return;
		}
		if (self::$runs > 0) {
			return;   // let this cron process finish; the next one does the next run
		}
		self::$runs++;
		$this->indexer->ensureFullScan();
		// WHAT IS NEW COMES FIRST (1.3.6.47, Jo: files just synchronised were not found): the files that wait, then the work on what was read before. That had
		// grown to a dozen steps of up to four minutes each and all stood before the files. Together they get four minutes a run now.
		$this->indexer->processQueue(microtime(true) + self::BUDGET_SECONDS);
		$end = microtime(true) + self::BUDGET_SECONDS;
		$until = fn (float $seconds): float => min($end, microtime(true) + $seconds);
		// word lists for "best match" (1.1.0.50): made once for what was read before, up to a
		// minute per run, from the stored texts
		try {
			$this->indexer->fillWordLists($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not make word lists', ['exception' => $e]);
		}
		// tags, senders and subjects set in the properties, missing in the index before 1.3.5.3: once, a few seconds
		try {
			$this->indexer->fillHandWords($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not add the words set by hand', ['exception' => $e]);
		}
		// folders of somebody else's account out of the binders taken over from a template (1.3.5.8), once
		try {
			$this->indexer->tidyTemplateFolders();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not look through the folders of the templates', ['exception' => $e]);
		}
		// every entry's place in the folder tree (1.3.5.7): once, from what is stored
		try {
			$this->indexer->fillPlaces($until($this->indexer->queueCount() === 0 ? self::BUDGET_SECONDS : 120));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not fill the folder tree', ['exception' => $e]);
		}
		// PDFs whose stored text is nonsense (1.3.6.20), once: read again
		try {
			$this->indexer->rereadBroken($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not look for PDFs with a text of nonsense', ['exception' => $e]);
		}
		// Word, Excel and PowerPoint files of the old formats (1.3.6.79), once: until now in the index by name only
		try {
			$this->indexer->rereadOffice($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not look for old Office files', ['exception' => $e]);
		}
		// the year of each document by the date on it (1.3.6.16), once
		try {
			$this->indexer->redatePlaces($until($this->indexer->queueCount() === 0 ? self::BUDGET_SECONDS : 120));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not look for the dates on the documents', ['exception' => $e]);
		}
		// pictures whose type Nextcloud does not know: photos in the filing (1.3.5.10), once
		try {
			$this->indexer->tidyPicturePlaces();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not look for pictures by their names', ['exception' => $e]);
		}
		// sequence terms ("v1_2_6_6", 1.2.6.9) for what was read before: from the stored texts – a minute per
		// run while files wait to be read, else the whole run (1.2.6.11, Jo: a minute a run meant 7 days)
		try {
			$this->indexer->fillCompounds($until($this->indexer->queueCount() === 0 ? self::BUDGET_SECONDS : 60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not add sequence terms', ['exception' => $e]);
		}
		// encoded data out of the index, once (1.2.6.18): entries read again, then unused terms deleted
		try {
			$this->indexer->tidyBlobs($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not clean encoded data out of the index', ['exception' => $e]);
		}
		// document types and senders (1.2.6.37) for what was read before: after the sequence terms, a minute a run
		try {
			if ($this->indexer->compoundsDone()) {
				$this->indexer->fillClasses($until($this->indexer->queueCount() === 0 ? self::BUDGET_SECONDS : 60));
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not recognise document types', ['exception' => $e]);
		}
		// whose a securities account is (1.3.6.45), once: a few seconds
		try {
			$this->indexer->fillHolders($until(60));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not read the holders of securities accounts', ['exception' => $e]);
		}
		// recipient and sender by their place on the sheet (1.3.6.36): each PDF read before once more, after the files that wait
		try {
			$this->indexer->fillLines($until($this->indexer->queueCount() === 0 ? self::BUDGET_SECONDS : 120));
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not read where the names stand on the PDFs', ['exception' => $e]);
		}
		// the names to choose from (1.3.6.40), when documents have changed
		try {
			\OCP\Server::get(\OCA\Fundus\Service\NameList::class)->refresh(\OCP\Server::get(\OCA\Fundus\Service\IndexStore::class)->owners());
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not make the lists of names', ['exception' => $e]);
		}
		// the filing worked out before anybody opens the app (1.3.6.42), when something changed
		try {
			\OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->freshen(\OCP\Server::get(\OCA\Fundus\Service\IndexStore::class)->owners());
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not work the filing out ahead', ['exception' => $e]);
		}
		// space left inside the tables by a clean-up: given back once, at night (1.2.6.33)
		try {
			$this->indexer->optimizeAtNight();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not optimize the tables', ['exception' => $e]);
		}
		// Counts for the progress display, ready before anyone opens Fundus.
		$this->status->refreshSnapshots();
	}
}
