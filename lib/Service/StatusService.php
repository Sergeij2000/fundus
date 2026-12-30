<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\App\IAppManager;
use OCP\IConfig;

/** What the index looks like and which optional parts are available. */
class StatusService {

	public function __construct(
		private IndexStore $store,
		private QueueService $queue,
		private TextExtractor $extractor,
		private Tokenizer $tokenizer,
		private IConfig $config,
		private IAppManager $appManager,
		private WorkerLock $lock,
	) {
	}

	/**
	 * Progress against fixed yardsticks:
	 * files: known to Fundus vs. known + waiting to be recorded;
	 * contents: files with readable content (texts, PDFs, Office, mail, photo data) done vs. known.
	 */
	public function progress(?string $uid): array {
		$files = 0;
		$known = 0;
		$cTotal = 0;
		$cDone = 0;
		foreach ($this->store->statusByMime($uid) as $row) {
			$known += $row['cnt'];
			if ($row['mimetype'] === 'httpd/unix-directory' || $this->extractor->kindFor($row['mimetype'], '') === 'none') {
				continue;
			}
			$cTotal += $row['cnt'];
			if ($row['status'] !== IndexStore::STATUS_PENDING) {
				$cDone += $row['cnt'];
			}
		}
		// All files = known + still waiting to be recorded. (Until 1.0.2.19 Nextcloud's own file
		// count: it includes files Fundus leaves out on purpose – the exclusion list –, so the bar
		// never reached 100 % and, whenever a few files waited, it showed "about 9 days left".)
		$files = $known + $this->queue->count($uid, QueueService::STAGE_NAME);
		return [
			'filesTotal' => max($files, $known),
			'filesKnown' => $known,
			'contentTotal' => $cTotal,
			'contentDone' => $cDone,
		];
	}

	/**
	 * All users together, for the admin page only (1.1.1.104, Jo): the same rows as the progress
	 * display of each user – files recorded, contents indexed, text recognition.
	 */
	public function allProgress(): array {
		$p = $this->progress(null);
		$o = \OCP\Server::get(OcrService::class);
		$ocr = null;
		if ($o->settings() !== null) {
			$c = $o->counts();
			$total = $c['queued'] + $c['done'] + $c['failed'] + $c['hastext'] + $c['skipped'];
			$ocr = $total > 0 ? ['done' => $total - $c['queued'], 'total' => $total] : null;
		}
		return [
			'files' => ['done' => $p['filesKnown'], 'total' => $p['filesTotal']],
			'content' => ['done' => $p['contentDone'], 'total' => $p['contentTotal']],
			'ocr' => $ocr,
			'users' => count($this->store->owners()),
			'space' => $this->space(),
		];
	}

	/** Contents still to be read by the index (the admin page's measure); 0 when unknown. */
	private function openContent(array $heavy): int {
		$p = $heavy['progress'] ?? null;
		if (!is_array($p)) {
			$p = $this->progress(null);
		}
		return max(0, (int)($p['contentTotal'] ?? 0) - (int)($p['contentDone'] ?? 0));
	}

	/** Counts younger than this are reused (they cost a pass over the index and the file list). */
	private const SNAP_TTL = 30;

	/** Up to this many waiting files count as "done" for the progress display. */
	public const SETTLED = 20;

	/** The slow counts: index entries, with content, failed, and the two progress yardsticks. */
	private function heavy(?string $uid): array {
		$docs = $this->store->countDocs($uid);
		// word lists still being made from the stored texts (1.1.0.50/51): a progress of its own
		// … and the sequence terms added from the stored texts (1.2.6.9)
		$left = max($this->store->wordsLeft($uid), $this->store->compoundsLeft($uid));
		// a clean-up of the word lists (1.2.6.29): its own progress and label in the same row, so the bar
		// moves while it runs instead of standing at 0 %
		$tidy = $this->store->tidyProgress();
		$opt = $this->store->optimizeProgress();   // the tables being rewritten (1.2.6.34): before everything else
		$words = $opt !== null ? $opt + ['tidy' => true, 'opt' => true]
			: ($tidy !== null ? $tidy + ['tidy' => true]
			: ($left > 0 ? self::wordsProgress($this->store->countEntries($uid), $left) : null));
		// then the document types (1.2.6.37), in the same row
		if ($words === null && ($cl = $this->store->classesLeft($uid)) > 0) {
			$words = self::wordsProgress($this->store->countEntries($uid), $cl) + ['cls' => true];
		}
		// then where the names stand on the PDFs (1.3.6.45): until it is through, papers may lie under "without recipient"
		if ($words === null && ($ln = \OCP\Server::get(Indexer::class)->linesProgress()) !== null) {
			$words = $ln + ['lines' => true];
		}
		// reorganized after an update (1.2.6.32): the users are told, once and below the bar
		$reorg = $this->store->reorganizing();
		if ($words !== null && $reorg !== null) {
			$words['reorg'] = $reorg;
		}
		return [
			'words' => $words,
			'docs' => $docs,
			'docsComplete' => $this->store->countDocs($uid, IndexStore::STATUS_OK),
			'failed' => $this->store->countDocs($uid, IndexStore::STATUS_FAILED),
			'progress' => $uid !== null ? $this->progress($uid) : null,
		];
	}

	/**
	 * Progress of the word lists (1.2.6.31): over all entries, files and mails – the entries still to do
	 * include the mails, so measured against the files alone the bar stood at 0 % (Jo).
	 * @return array{done:int,total:int}
	 */
	private static function wordsProgress(int $entries, int $left): array {
		$total = max($entries, $left);
		return ['done' => $total - $left, 'total' => $total];
	}

	/**
	 * The slow counts of a user, kept ready in his settings: recomputed when older than
	 * $maxAge seconds (and $compute), otherwise returned as stored – so a page shows its
	 * progress at once instead of counting first. The background job keeps them fresh.
	 */
	public function heavyCached(string $uid, int $maxAge = self::SNAP_TTL, bool $compute = true): ?array {
		$snap = json_decode($this->config->getUserValue($uid, 'fundus', 'status_snap', ''), true);
		if (is_array($snap) && isset($snap['t'], $snap['d']) && time() - (int)$snap['t'] <= $maxAge) {
			return $snap['d'];
		}
		if (!$compute) {
			return is_array($snap) && isset($snap['d']) ? $snap['d'] : null;
		}
		$d = $this->heavy($uid);
		$this->config->setUserValue($uid, 'fundus', 'status_snap', json_encode(['t' => time(), 'd' => $d]));
		return $d;
	}

	/** Background job: fresh counts for everyone with an index, ready for the next page visit. */
	public function refreshSnapshots(): void {
		foreach ($this->store->owners() as $uid) {   // commits: one per user
			try {
				$this->heavyCached($uid, 0);
			} catch (\Throwable $e) {
				// counts are a convenience; never let them stop the job
			}
		}
	}

	/**
	 * $cachedOnly: only stored counts, never counting now (used while a page is being built;
	 * null where nothing is stored yet – the page then asks again).
	 */
	public function status(?string $uid, bool $cachedOnly = false): ?array {
		$heavy = $uid === null ? $this->heavy(null) : $this->heavyCached($uid, self::SNAP_TTL, !$cachedOnly);
		if ($heavy === null) {
			return null;
		}
		$lastRun = (int)$this->config->getAppValue('fundus', 'last_run', '0');
		$queue = $uid !== null ? $this->queue->count($uid) : $this->queue->count();
		// no template for the filing binders yet (1.2.7.4), or proposals on offer (1.3.1.6): asked on every call, never from
		// the kept counts – chosen, made or "Do not show again", and an old answer would bring the hint back
		return ['filing' => $uid !== null ? BinderTemplate::filing($uid) : null] + $heavy + [
			'version' => $this->appManager->getAppVersion('fundus'),
			'queue' => $queue,
			// A few files waiting is everyday business (just saved or changed, read in the next
			// background run): no progress display for that – it looked like a hang at 99 %.
			// … but only when the index agrees (1.1.2.20, Jo): files marked as still to be read count too –
			// the app showed "done" while the admin page (which counts those) showed 94 %
			'settled' => $queue <= self::SETTLED && $this->openContent($heavy) <= self::SETTLED,
			// (no count of all users' queue for a user: unused, and it told about other users' activity)
			'queueNames' => $this->queue->count($uid, QueueService::STAGE_NAME),
			'queueContent' => $this->queue->count($uid, QueueService::STAGE_CONTENT),
			'lastRun' => $lastRun > 0 ? $lastRun : null,
			// just installed, before the first background run (1.2.7.107): the pages say so instead of "done: 0 files"
			'fresh' => $this->config->getAppValue('fundus', 'scanned_schema', '') === '',
			'busy' => $this->lock->active(),   // an indexer (cron or occ) is working right now
			'pdf' => $this->extractor->pdfAvailable(),
			'stemmer' => $this->tokenizer->getKind(),
			'stemmerEn' => $this->tokenizer->hasEnglish(),
			'exif' => $this->extractor->exifAvailable(),
			'zip' => $this->extractor->zipAvailable(),
			// album covers from the internet still being looked up (1.1.1.14): a progress row of its own
			'covers' => $uid !== null ? \OCP\Server::get(OnlineCovers::class)->progress($uid) : null,
			// and for the status line of the Nextcloud page, also when all are done (1.1.1.17)
			'coversAll' => $uid !== null ? \OCP\Server::get(OnlineCovers::class)->counts($uid) : null,
			// scanned PDFs waiting for text recognition (1.1.1.73): a progress row of its own
			'ocr' => $uid !== null ? \OCP\Server::get(OcrService::class)->progress($uid) : null,
			// the private area (1.2.7.86): {on, open, until} – the lock in the search bar, and the list follows a lock by time
			'privacy' => $uid !== null ? \OCP\Server::get(PrivacyService::class)->state($uid) : null,
			// stills of videos being made (1.2.7.83, Jo): a progress row of its own
			'stills' => $uid !== null ? \OCP\Server::get(StillService::class)->progress($uid) : null,
			// occ fundus:previews at work (1.3.1.5, Jo): a progress row of its own, for administrators
			'previews' => $uid !== null && \OCP\Server::get(\OCP\IGroupManager::class)->isAdmin($uid) ? \OCP\Server::get(PreviewCheck::class)->progress() : null,
			// mails being indexed (1.1.1.120): a progress row of its own
			'mail' => $uid !== null ? \OCP\Server::get(MailService::class)->progress($uid) : null,
			// the filing being worked out (1.2.7.45, Jo): a progress row of its own – binders and tabs done of all
			'filingCalc' => $uid !== null ? \OCP\Server::get(BinderService::class)->building($uid) : null,
			// the server running short of storage (1.2.0.2): a line of its own, also when nothing is in progress
			'space' => $this->space(),
		];
	}

	/** @return array{level:string,text:string}|null */
	private function space(): ?array {
		try {
			$r = \OCP\Server::get(SpaceGuard::class)->report();
			return $r === null ? null : ['level' => $r['level'], 'text' => SpaceGuard::text($r, \OCP\Server::get(\OCP\IL10N::class))];
		} catch (\Throwable $e) {
			return null;
		}
	}
}
