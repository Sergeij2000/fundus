<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\Node;
use OCP\IConfig;
use OCP\IDBConnection;
use OCP\ITempManager;
use Psr\Log\LoggerInterface;

/**
 * Works through the queue: reads each file, tokenizes it and stores the
 * result. Runs in the background job and in "occ fundus:index".
 */
class Indexer {

	/** Bump when extraction or weighting changes; old documents are then re-read. */
	public const INDEX_SCHEMA = 2;   // 2: English word forms too
	/** Weight of a word in a file's tags (1.2.3.3; before 8) – more than any word of its text alone. */
	public const TAG_WEIGHT = 30;
	/** Weight of a word in a sender or subject set by hand (1.3.5.3): above headings and title, below a tag. */
	public const HAND_WEIGHT = 10;

	/** Bump when the set of files to scan grows (2: external storages, group folders, shares). */
	private const SCAN_VERSION = 3;   // 3: folders too

	/** Give up on a file after this many attempts (crash, out of memory). */
	private const MAX_ATTEMPTS = 3;

	/** Stems kept per document. */
	private const MAX_STEMS = 5000;

	public function __construct(
		private QueueService $queue,
		private IndexStore $store,
		private TextExtractor $extractor,
		private Tokenizer $tokenizer,
		private IRootFolder $root,
		private ITempManager $tempManager,
		private IConfig $config,
		private LoggerInterface $logger,
		private WorkerLock $lock,
		private IDBConnection $db,
		private ExcludeService $excludes,
		private OcrService $ocr,
	) {
	}

	/** Changes when the stemmer changes, so the index is rebuilt consistently. */
	public function schemaVersion(): int {
		return self::INDEX_SCHEMA * 10 + ($this->tokenizer->getKind() === 'snowball' ? 1 : 0)
			+ ($this->tokenizer->hasEnglish() ? 2 : 0);
	}

	/**
	 * Queues all files once after installation, and again when the index
	 * format changes (new version, stemmer added).
	 */
	public function ensureFullScan(): bool {
		// the mark "code" for the list "Code" (1.1.0.49): set for all entries after the update in the
		// background, before anyone filters by it (only does work when the endings changed)
		try {
			$this->store->syncCodeKinds();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not mark program files', ['exception' => $e]);
		}
		$want = $this->schemaVersion() . '-' . self::SCAN_VERSION;
		if ($this->config->getAppValue('fundus', 'scanned_schema', '') === $want) {
			return false;
		}
		// a first install (1.2.7.107): nothing was read before, so there is nothing to clean up or to fill in. What was
		// collected or uploaded before this first run (1.2.7.111) was written by this version and needs neither
		if ($this->config->getAppValue('fundus', 'scanned_schema', '') === '' && !$this->store->hasDocsBefore(time() - 7 * 86400)) {
			$this->store->markFresh();
		}
		$this->config->setAppValue('fundus', 'scanned_schema', $want);
		$this->queue->origin = 'full';
		$n = $this->queue->enqueueAllUsers();
		$this->logger->info('Fundus: queued ' . $n . ' files for indexing');
		return true;
	}

	/** Word lists for "best match" (1.1.0.50) for entries read before: see IndexStore::fillWordLists(). */
	public function fillWordLists(float $deadline): ?int {
		// one worker writes to the index at a time, as with the steps below (1.2.7.100): -1 while another one works
		$this->workerBusy = false;
		if ($this->config->getAppValue('fundus', 'words_filled', '') === '1') {
			return null;
		}
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			return $this->store->fillWordLists($deadline);
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** Lock key: only one worker (cron, occ or browser) reads files at a time. */

	/**
	 * Processes queue entries until the deadline (unix time, float) is reached.
	 *
	 * @param callable|null $progress fn(int $done, int $fileId, string $result)
	 * @return int number of processed entries; -1 if another worker is already running
	 */
	public function processQueue(float $deadline, ?callable $progress = null): int {
		$this->queue->origin = 'worker';
		if (!$this->lock->claim()) {
			return -1;
		}
		try {
			return $this->work($deadline, $progress);
		} finally {
			$this->lock->release();
		}
	}

	/** Path of the file processed last (for the progress display). */
	public string $lastPath = '';
	/** Kind (pdf, image, office …) and seconds of the file processed last – for measuring. */
	public string $lastKind = '';
	public float $lastSeconds = 0.0;
	/** Seconds of the file processed last per step: find it, read it, save it to the index. */
	public array $phase = ['find' => 0.0, 'read' => 0.0, 'save' => 0.0];
	private const SLOW_SECONDS = 30;
	/** Contents: files per database commit, and at most this long per batch. */
	private const CONTENT_BATCH = 25;
	private const BATCH_SECONDS = 10;
	/** Seconds per step of saving, summed up (shown by occ fundus:index). */
	public function storeTiming(): array {
		return $this->store->timing;
	}

	/** Seconds spent waiting for commits (shown by occ fundus:index). */
	public float $commitSeconds = 0.0;
	/** Collisions with other processes in a row, see DbBusy; more than this many are taken for a real error. */
	private const MAX_COLLISIONS = 8;
	private int $collisions = 0;
	public int $doneNames = 0;
	public int $doneContent = 0;

	/** Share of each run kept for contents while names are still waiting. */
	private const CONTENT_SHARE = 0.5;

	/**
	 * Two phases: names and folders (fast – everything becomes findable by name), then the
	 * contents, newest files first. While names keep coming in (folders being walked), the second
	 * half of each run still reads contents, so step 2 does not wait for the end of step 1.
	 */
	private function work(float $deadline, ?callable $progress): int {
		$done = 0;
		try {
			$removed = $this->excludes->cleanupAllOnce();
			if ($removed > 0) {
				$this->logger->info('Fundus: removed ' . $removed . ' excluded entries from the index');
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: tidying up excluded entries failed', ['exception' => $e]);
		}
		$this->requeueMissingOnce();
		$this->requeueStuck();
		$this->retryPdfsOnce();
		$this->retryStoppedPdfsOnce();
		$this->formTextPdfsOnce();
		$this->emptyTitlesOnce();
		$this->markdownHeadingsOnce();
		$this->markdownHeadingsOnce('clip_thumbs_124', true);
		$this->markdownHeadingsOnce('clip_text_1213', true);   // picture markup no longer in the text
		$this->markdownHeadingsOnce('clip_thumbs_1226', true);   // preview: own picture first, else one on the web
		$this->markdownHeadingsOnce('clip_alt_1231', true);   // file names as picture descriptions out of the text
		$this->markdownHeadingsOnce('md_yaml_1265');   // \" in front matter titles undone
		$this->markdownHeadingsOnce('clip_html_10420', true);   // <img>/<div> out of the text, preview also from <img>
		$this->tooLargeMarkdownOnce();
		$this->ocrSideQueue();
		$this->photoDropGoneOnce();
		$this->fixEncodingOnce();
		$this->codeFilesOnce();
		$this->audioFilesOnce();
		$start = microtime(true);
		$namesUntil = $start + ($deadline - $start) * (1 - self::CONTENT_SHARE);
		while (microtime(true) < $deadline) {   // commits: one per batch, two for the attempts
			$this->lock->renew();
			$nameTurn = microtime(true) < $namesUntil;
			if ($nameTurn) {
				$batch = $this->queue->next(500, QueueService::STAGE_NAME);
				if ($batch !== []) {
					$n = $this->processNameBatch($batch);
					$done += $n;
					if ($progress !== null) {
						$progress($done, $batch[count($batch) - 1]['file_id'], 'names: ' . $n);
					}
					continue;
				}
			}
			$batch = $this->queue->next(self::CONTENT_BATCH, QueueService::STAGE_CONTENT);
			if ($batch === []) {
				if (!$nameTurn) {
					$namesUntil = $deadline;   // no contents waiting: the rest of the run is for names
					continue;
				}
				break;
			}
			if ($deadline - microtime(true) < 5) {
				break;   // not enough time left for a batch
			}
			/*
			 * One database commit for the whole batch instead of 3–4 per file. Every commit waits
			 * until the disk has really written it (MySQL default); on Jo's RAID that wait was most
			 * of the time per file (vmstat: ~35 % I/O wait, small files 0.1–9 s). The attempts are
			 * counted (and committed) before, so a crash in the middle still counts; files the
			 * batch did not get to have their attempt taken back.
			 */
			$ids = array_column($batch, 'id');
			$this->queue->markAttempts($ids);
			$batchUntil = min($deadline, microtime(true) + self::BATCH_SECONDS);
			$handled = [];
			try {
				OneCommit::run($this->db, function () use ($batch, $batchUntil, $ids, $progress, &$handled, &$done): void {
					foreach ($batch as $item) {
						if ($handled !== [] && microtime(true) >= $batchUntil) {
							break;
						}
						$this->lock->renew();
						$this->lastPath = '';
						$this->lastKind = '';
						$this->phase = ['find' => 0.0, 'read' => 0.0, 'save' => 0.0];
						$t0 = microtime(true);
						$result = $this->processItem($item, true);
						$handled[] = $item['id'];
						$this->lastSeconds = microtime(true) - $t0;
						if ($this->lastSeconds > self::SLOW_SECONDS) {
							// Measured, not guessed: which files make indexing slow.
							$this->logger->warning(sprintf('Fundus: slow file (%.1f s, %s, %s): %s',
								$this->lastSeconds, $this->lastKind ?: '?', $result, $this->lastPath ?: '#' . $item['file_id']));
						}
						$done++;
						if ($progress !== null) {
							$progress($done, $item['file_id'], $result);
						}
					}
					$this->queue->markAttempts(array_values(array_diff($ids, $handled)), -1);
				}, $this->commitSeconds);
				$this->collisions = 0;
			} catch (\Throwable $e) {
				if (!DbBusy::is($e) || ++$this->collisions > self::MAX_COLLISIONS) {
					throw $e;
				}
				// another process was in the way (a mail run, a note being saved): the same files once more, their
				// attempt not counted (1.2.7.100) – before, the whole run ended there
				$this->queue->markAttempts($ids, -1);
				$done -= count($handled);
				DbBusy::pause($this->collisions);
			}
		}
		$this->config->setAppValue('fundus', 'last_run', (string)time());
		return $done;
	}

	/**
	 * Phase 1 for a whole batch, straight from Nextcloud's file table: files in a user's own
	 * storage are recorded in one transaction. Folders and files on other storages (external,
	 * group folders, shares) take the slower way through the file system (processName).
	 *
	 * @return int number of queue entries handled
	 */
	public function processNameBatch(array $batch): int {
		$ids = array_map(fn ($i) => $i['file_id'], $batch);
		try {
			$infos = $this->store->fileInfos($ids);
			$existing = $this->store->existingDocs($ids);
		} catch (\Throwable $e) {
			// Database refuses the fast way: keep going one by one.
			$this->logger->warning('Fundus: reading file facts failed, recording names one by one', ['exception' => $e]);
			foreach ($batch as $item) {   // commits: only when the batch failed: one by one, so that a bad file does not stop the others
				$this->processName($item);
			}
			return count($batch);
		}
		$schema = $this->schemaVersion();
		$docs = [];
		$weights = [];
		$toContent = [];
		$toRemove = [];
		$gone = [];
		$deleted = [];   // no longer on the server at all (not in the trash bin, not only left out)
		$slow = [];
		foreach ($batch as $item) {
			$id = $item['file_id'];
			$info = $infos[$id] ?? null;
			if ($info === null) {
				$gone[] = $id;
				$deleted[] = $id;
				$toRemove[] = $item['id'];
				continue;
			}
			if ($info['owner'] === null) {
				$slow[] = $item;
				continue;
			}
			if (!str_starts_with($info['path'], 'files/')) {   // trash, versions, previews …
				$gone[] = $id;
				$toRemove[] = $item['id'];
				continue;
			}
			$path = substr($info['path'], strlen('files'));
			if ($this->excludes->isExcluded($info['owner'], $path)) {   // user's exclude list
				$gone[] = $id;
				$toRemove[] = $item['id'];
				continue;
			}
			$e = $existing[$id] ?? null;
			if ($info['mimetype'] === self::DIR_MIME) {
				if ($e !== null && ((string)$e['path'] !== $path || (int)$e['status'] === IndexStore::STATUS_PENDING)) {
					// moved or renamed folder: its files need new paths too (pending: its place was taken over
					// at once on moving – its own name is written anew, the files below are queued already)
					$slow[] = $item;
					continue;
				}
				if ($e === null) {   // new folder: findable by name (its files are queued on their own)
					$docs[$id] = $this->folderDoc($info['owner'], $path, $info['name'], $info['size'], $info['mtime'], $schema);
					$weights[$id] = $this->buildWeights($info['name'], $path, ['title' => null, 'tags' => [], 'text' => '', 'meta' => ''], true);
					$this->lastPath = $path;
				}
				$toRemove[] = $item['id'];
				continue;
			}
			$kind = $this->extractor->kindFor($info['mimetype'], $info['name']);
			if ($e !== null) {
				$same = (int)$e['mtime'] === $info['mtime'] && (int)$e['size'] === $info['size']
					&& (string)$e['path'] === $path && (int)$e['schema_ver'] === $schema;
				$complete = in_array((int)$e['status'], [IndexStore::STATUS_OK, IndexStore::STATUS_NAMEONLY], true);
				if ($same && $complete) {
					$toRemove[] = $item['id'];   // nothing changed – no need to read it again
					continue;
				}
				if ($kind !== 'none') {
					// Changed or moved: the content step updates it, old content stays until then.
					$toContent[] = $item['id'];
					continue;
				}
				// Nothing to read: just record the new name/folder below.
			}
			$docs[$id] = [
				'owner' => $info['owner'],
				'path' => $path,
				'name' => $info['name'],
				'mimetype' => $info['mimetype'],
				'size' => $info['size'],
				'mtime' => $info['mtime'],
				'status' => $kind === 'none' ? IndexStore::STATUS_OK : IndexStore::STATUS_PENDING,
				'schema_ver' => $schema,
			];
			$weights[$id] = $this->buildWeights($info['name'], $path, ['title' => null, 'tags' => [], 'text' => '', 'meta' => '']);
			if ($kind === 'none') {
				$toRemove[] = $item['id'];
			} else {
				$toContent[] = $item['id'];
			}
			$this->lastPath = $path;
		}
		try {
			$this->store->saveNameDocs($docs, $weights);
		} catch (\Throwable $e) {
			// Fall back to one by one, so a single bad row cannot block the whole batch.
			$this->logger->warning('Fundus: recording a batch of names failed, doing it one by one', ['exception' => $e]);
			foreach ($batch as $item) {   // commits: only when the batch failed: one by one, so that a bad file does not stop the others
				$this->processName($item);
			}
			return count($batch);
		}
		$this->store->removeDocs($gone);
		// a deleted PDF's kept OCR text goes too (1.1.8.2) – not one in the trash bin or left out by the
		// user: brought back, it would have to be recognised again
		$this->ocr->sideDrop($deleted);
		$this->queue->removeMany($toRemove);
		$this->queue->toContentStageMany($toContent);
		$this->doneNames += count($batch) - count($slow);
		OneCommit::run($this->db, function () use ($slow): void {
			foreach ($slow as $item) {
				$this->processName($item);
			}
		});
		return count($batch);
	}

	public const DIR_MIME = 'httpd/unix-directory';

	private function folderDoc(string $owner, string $path, string $name, int $size, int $mtime, int $schema): array {
		return [
			'owner' => $owner,
			'path' => $path,
			'name' => $name,
			'mimetype' => self::DIR_MIME,
			'size' => $size,
			'mtime' => $mtime,
			'status' => IndexStore::STATUS_OK,
			'schema_ver' => $schema,
		];
	}

	/**
	 * Records a folder and queues what below it still needs work:
	 * moved or renamed folder → everything below (new paths); new folder → what is not in the
	 * index yet; folder already known at the same place → nothing (its files have their own
	 * queue entries and events). Before, known folders queued again whatever below them never
	 * becomes an index entry (excluded files …), over and over.
	 */
	private function indexFolderTree(Folder $node, string $uid): void {
		$id = (int)$node->getId();
		$old = $this->store->existingDocs([$id])[$id]['path'] ?? null;
		if (!$this->indexFolder($node, $uid)) {
			return;
		}
		$moved = $old !== null && (string)$old !== $this->lastPath;
		if ($old !== null && !$moved) {
			return;
		}
		$prev = $this->queue->origin;
		$this->queue->origin = ($moved ? 'moved:' : 'newdir:') . $id;
		$this->queue->enqueueFolder($uid, $node, !$moved);
		$this->queue->origin = $prev;
	}

	/** Records a folder by name (through the file system: shares, external storages, moved folders). */
	private function indexFolder(Folder $node, string $uid): bool {
		$id = (int)$node->getId();
		$owner = $uid;
		try {
			$owner = $node->getOwner()?->getUID() ?? $uid;
		} catch (\Throwable $e) {
		}
		$path = $this->relativePath($node, $owner);
		if ($path === null) {
			$owner = $uid;
			$path = $this->relativePath($node, $uid);
		}
		if ($path === null) {
			return false;   // the user's root or outside "Files"
		}
		if ($this->excludes->isExcluded($owner, $path)) {
			$this->store->removeDoc($id);
			return false;
		}
		$doc = $this->folderDoc($owner, $path, $node->getName(), (int)$node->getSize(), (int)$node->getMTime(), $this->schemaVersion());
		$w = $this->buildWeights($node->getName(), $path, ['title' => null, 'tags' => [], 'text' => '', 'meta' => ''], true);
		$this->store->saveNameDocs([$id => $doc], [$id => $w]);
		$this->lastPath = $path;
		return true;
	}

	/** Phase 1 for one entry through the file system (folders, other storages). */
	public function processName(array $item): string {
		$this->doneNames++;
		try {
			$node = $this->resolve($item['user_id'], $item['file_id']);
			if ($node === null) {
				$this->store->removeDoc($item['file_id']);
				$this->queue->remove($item['id']);
				return 'removed';
			}
			if ($node instanceof Folder) {
				$this->queue->remove($item['id']);
				$this->indexFolderTree($node, $item['user_id']);
				return 'folder';
			}
			if (!$node instanceof File) {
				$this->queue->remove($item['id']);
				return 'skipped';
			}
			if ($this->isExcludedNode($node, $item['user_id'])) {
				$this->store->removeDoc($item['file_id']);
				$this->queue->remove($item['id']);
				return 'excluded';
			}
			$kind = $this->extractor->kindFor((string)$node->getMimetype(), $node->getName());
			if ($kind === 'none') {
				$this->indexFile($node, $item['user_id'], true);   // nothing to read: complete at once
			} elseif ($this->store->getDoc($item['file_id']) === null) {
				// New file: findable by name now. Changed files keep their old content until it is read again.
				$this->indexFile($node, $item['user_id'], false);
			}
			if ($kind === 'none') {
				$this->queue->remove($item['id']);   // nothing to read: name is all there is
				return 'name';
			}
			$this->queue->toContentStage($item['id']);
			return 'name';
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: recording file ' . $item['file_id'] . ' failed', ['exception' => $e]);
			$this->queue->toContentStage($item['id']);
			return 'error';
		}
	}

	/** @return string short result for logs: indexed, unchanged, removed, failed, ... */
	public function processItem(array $item, bool $attemptCounted = false): string {
		$this->doneContent++;
		$fileId = $item['file_id'];
		$uid = $item['user_id'];

		if ($item['attempts'] >= self::MAX_ATTEMPTS) {
			// Earlier attempts died (e.g. out of memory): keep the file findable by name.
			$this->queue->remove($item['id']);
			try {
				$node = $this->resolve($uid, $fileId);
				if ($node instanceof File) {
					$this->indexFile($node, $uid, false, true);
				}
			} catch (\Throwable $e) {
				// cannot be opened: the entry keeps its name, but no longer counts as waiting (1.1.2.20 –
				// before it stayed "waiting" for ever with nothing in the queue to read it)
				try {
					$d = $this->store->getDoc($fileId);
					if ($d !== null && (int)$d['status'] === IndexStore::STATUS_PENDING) {
						$this->store->setStatusNote([$fileId], IndexStore::STATUS_FAILED, 'could not be opened');
					}
				} catch (\Throwable $e2) {
					// the next check finds it again
				}
			}
			return 'gave-up';
		}
		if (!$attemptCounted) {
			$this->queue->markAttempt($item['id']);
		}

		try {
			$tf = microtime(true);
			$node = $this->resolve($uid, $fileId);
			$this->phase['find'] += microtime(true) - $tf;
			if ($node === null) {
				$this->store->removeDoc($fileId);
				$this->queue->remove($item['id']);
				return 'removed';
			}
			if ($node instanceof Folder) {
				$this->queue->remove($item['id']);
				$this->indexFolderTree($node, $uid);
				return 'folder';
			}
			if (!$node instanceof File) {
				$this->queue->remove($item['id']);
				return 'skipped';
			}
			if ($this->isExcludedNode($node, $uid)) {
				$this->store->removeDoc($fileId);
				$this->queue->remove($item['id']);
				return 'excluded';
			}
			$result = $this->indexFile($node, $uid, true);
			$this->queue->remove($item['id']);
			return $result;
		} catch (\Throwable $e) {
			if ($attemptCounted && $this->collisions < self::MAX_COLLISIONS && $this->db->inTransaction() && DbBusy::is($e)) {
				throw $e;   // the database gave up the batch's transaction: work() does the batch again
			}
			$this->logger->warning('Fundus: indexing file ' . $fileId . ' failed', ['exception' => $e]);
			return 'error';
		}
	}

	/**
	 * Finds a file by its id. Returns null ONLY if Nextcloud's file table confirms it is gone
	 * (or not in "Files"). Before 1.0.0.55 an empty answer from Nextcloud's id lookup alone
	 * counted as "deleted" – that lookup can come back empty for files that exist, and the
	 * worker then dropped ~160 000 entries. Now the file is looked up by its path instead,
	 * and if that is not possible either, an exception keeps the entry for a later attempt.
	 */
	private function resolve(string $uid, int $fileId): ?Node {
		$nodes = [];
		try {
			$nodes = $this->root->getUserFolder($uid)->getById($fileId);
		} catch (\Throwable $e) {
			$nodes = [];
		}
		if (isset($nodes[0])) {
			return $nodes[0];
		}
		$info = $this->store->fileInfos([$fileId])[$fileId] ?? null;
		if ($info === null) {
			return null;                                   // really gone
		}
		if ($info['owner'] !== null) {
			if (!str_starts_with($info['path'], 'files/')) {
				return null;                               // trash, versions, previews …
			}
			$node = $this->root->getUserFolder($info['owner'])->get(substr($info['path'], strlen('files/')));
			if ((int)$node->getId() === $fileId) {
				if ($this->idMisses++ < 3) {
					$this->logger->info('Fundus: file ' . $fileId . ' not found by id, found by path ' . $info['path']);
				}
				return $node;
			}
		}
		throw new \RuntimeException('Fundus: file ' . $fileId . ' exists but cannot be opened right now');
	}

	private int $idMisses = 0;

	/** These entries are read once more: they wait again and go on the list. The one door (1.3.6.36; it stood in eleven places). @param array<array{file_id:int|string,owner:string}> $rows */
	private function readAgain(array $rows, string $origin): void {
		$this->store->setStatusMany(array_map('intval', array_column($rows, 'file_id')), IndexStore::STATUS_PENDING);
		$prev = $this->queue->origin;
		$this->queue->origin = $origin;
		$this->queue->enqueueMany($rows);
		$this->queue->origin = $prev;
	}

	/**
	 * One-time (1.0.0.71): entries with garbled special characters are read again – the
	 * encoding repair used to turn whole texts into "Ã–sterreich" because of one stray byte.
	 */
	private function fixEncodingOnce(): void {
		$key = 'encoding_fix';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		try {
			$rows = $this->store->garbledDocs();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: looking for garbled texts failed', ['exception' => $e]);
			return;
		}
		if ($rows === []) {
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->logger->warning('Fundus: ' . count($rows) . ' entries with garbled special characters queued again');
	}

	/**
	 * One-time per PDF improvement: PDFs whose text could not be read are read again.
	 * 1.0.0.69: character tables that made the library run out of memory;
	 * 1.0.0.73: PDFs encrypted with an empty password (bought magazines).
	 */
	/**
	 * One-time (1.0.1.5): Markdown files again, so their headings get the higher weight. Only
	 * Markdown – a full re-read (index schema) would take days. Also (1.0.2.4, clips only): their
	 * list preview now follows the first picture in the clip.
	 */
	private function markdownHeadingsOnce(string $key = 'md_headings_105', bool $clipsOnly = false): void {
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		$rows = $this->store->markdownDocs($clipsOnly);
		if ($rows === []) {
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->logger->info('Fundus: ' . count($rows) . ' Markdown files queued again (' . $key . ')');
	}

	/**
	 * One-time (1.0.4.58): the iPhone shortcut's photo path is gone (1.0.4.48–57) – its photo keys
	 * (the way from a key to a user) and any photos still waiting on the server go with it.
	 */
	private function photoDropGoneOnce(): void {
		$key = 'photodrop_gone_10475';   // again: up to 1.0.4.74 the folders stayed (see below)
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		try {
			foreach ($this->config->getAppKeys('fundus') as $k) {   // commits: once, one per user
				if (str_starts_with((string)$k, 'pk_')) {
					$uid = (string)$this->config->getAppValue('fundus', $k, '');
					if ($uid !== '') {
						$this->config->deleteUserValue($uid, 'fundus', 'photo_key');
						$this->config->deleteUserValue($uid, 'fundus', 'photo_last');
					}
					$this->config->deleteAppValue('fundus', $k);
				}
			}
			// The app data folder through the root folder: IAppDataFactory does not exist any more
			// in Nextcloud 35 ("Could not resolve OCP\Files\IAppDataFactory").
			$iid = (string)$this->config->getSystemValue('instanceid', '');
			$data = $iid !== '' ? $this->root->get('/appdata_' . $iid . '/fundus') : null;
			if ($data instanceof Folder) {
				foreach ($data->getDirectoryListing() as $dir) {
					if (str_starts_with($dir->getName(), 'photodrop-')) {
						$dir->delete();
					}
				}
			}
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: removing the old photo drop: ' . $e->getMessage());
		}
	}

	/**
	 * One-time (1.1.0.2): program files are read now (the "Code" kind) – also those Nextcloud gave no
	 * text type (.swift, .go …), which had their name only. All of them once more, in the background.
	 */
	private function codeFilesOnce(): void {
		$key = 'code_read_11002b';   // b: again with MiniMark 1.4.0.1's long list (an earlier 1.1.0.2 had the short one)
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		try {
			$rows = $this->store->codeDocs();
			if ($rows === []) {
				return;
			}
			$this->readAgain($rows, 'code');
			$this->logger->info('Fundus: ' . count($rows) . ' program files queued to be read (Code)');
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not queue the program files: ' . $e->getMessage());
		}
	}

	/**
	 * One-time (1.1.0.66): music files are read now – their title, artist, album and year go into the
	 * search, their cover into the list. Before they had their name only. Again with 1.1.0.72: their
	 * place on the album (disc, track) for the order in the list.
	 */
	private function audioFilesOnce(): void {
		$key = 'audio_read_11072';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		try {
			$rows = $this->store->audioDocs();
			if ($rows === []) {
				return;
			}
			$this->readAgain($rows, 'audio');
			$this->logger->info('Fundus: ' . count($rows) . ' music files queued to be read (tags, cover)');
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not queue the music files: ' . $e->getMessage());
		}
	}

	/** One-time (1.0.4.37): Markdown files over 20 MB are read now (embedded pictures dropped while reading). */
	/** PDFs whose recognised text the OCR kept (too big to read here, 1.1.2.92): read again now. */
	private function ocrSideQueue(): void {
		$new = $this->ocr->takeSideNew();
		if ($new === []) {
			return;
		}
		$this->readAgain(array_map(fn ($id, $owner) => ['file_id' => (int)$id, 'owner' => (string)$owner], array_keys($new), $new), 'repair');
	}

	private function tooLargeMarkdownOnce(): void {
		$key = 'md_large_10437';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		$rows = $this->store->tooLargeMarkdown();
		if ($rows === []) {
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->logger->info('Fundus: ' . count($rows) . ' large Markdown files queued again');
	}

	/**
	 * One-time repair (1.1.1.80): PDFs read with (almost) no text are read again – their text may sit
	 * in an OCR layer the reading did not see before (ocrmypdf, scanner apps; PdfFormText).
	 */
	/**
	 * One-time repair (1.1.1.88): titles that say nothing ("Foto", "Scan", "Untitled" …) stored before
	 * are taken out – the file name shows instead (TitleFilter).
	 */
	private function emptyTitlesOnce(): void {
		$key = 'empty_titles_188';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')->set('title', $qb->createNamedParameter(null, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_NULL))
				->where($qb->expr()->in($qb->func()->lower('title'), $qb->createNamedParameter(TitleFilter::emptyWords(), \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_STR_ARRAY)))
				->andWhere($qb->expr()->in('kind', $qb->createNamedParameter(['pdf', 'office'], \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_STR_ARRAY)));
			$n = $qb->executeStatement();
			$this->config->setAppValue('fundus', $key, '1');
			if ($n > 0) {
				$this->logger->info('Fundus: ' . $n . ' titles that said nothing taken out');
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: empty titles could not be taken out: ' . $e->getMessage());
		}
	}

	private function formTextPdfsOnce(): void {
		$key = 'pdf_formtext_180';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		// marked done only at the end (1.1.1.82): a run broken off on the way does it again next time
		$rows = [];
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'owner')->from('fundus_docs')
				->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
				->andWhere($qb->expr()->eq('status', $qb->createNamedParameter(IndexStore::STATUS_OK, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->orX(
					$qb->expr()->isNull('content'),
					$qb->expr()->lt($qb->func()->octetLength('content'), $qb->createNamedParameter(4000, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT))
				));
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: PDFs to read again could not be listed: ' . $e->getMessage());
			return;
		}
		if ($rows === []) {
			$this->config->setAppValue('fundus', $key, '1');
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->config->setAppValue('fundus', $key, '1');
		$this->logger->info('Fundus: ' . count($rows) . ' PDFs with little text queued to be read again (OCR layer)');
	}

	/**
	 * Once after 1.2.4.18 (again after 1.2.4.22): PDFs that could not be read are read again – damaged
	 * ones are now read from a repaired copy, and a reason is shown with the file (#12, Jo).
	 */
	private function retryStoppedPdfsOnce(): void {
		// 1.2.4.22: also PDFs that failed with another reason of the PDF library ("Missing catalog.", read
		// in the web request before 1.2.4.18) – not those too big or too heavy, they would only fail again
		$key = 'pdf_retry_failed_124_22';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		$rows = array_values(array_filter($this->store->unreadDocs(), static fn (array $r): bool => $r['status'] === IndexStore::STATUS_FAILED
			&& str_ends_with(strtolower($r['path']), '.pdf')
			&& !preg_match('/memory|too (large|big|complex|heavy)|time ?out|timed out/i', (string)$r['note'])));
		if ($rows === []) {
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->logger->info('Fundus: ' . count($rows) . ' unreadable PDFs queued again');
	}

	private function retryPdfsOnce(): void {
		$key = 'pdf_retry_73';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		$rows = $this->store->unreadPdfs();
		if ($rows === []) {
			return;
		}
		$this->readAgain($rows, 'repair');
		$this->logger->info('Fundus: ' . count($rows) . ' unread PDFs queued again');
	}

	/**
	 * One-time repair (1.0.0.55): queues every home file without an index entry again – the
	 * entries the old resolve() dropped by mistake. Later versions can bump the key to repeat it.
	 */
	/**
	 * Files marked "content still to be read" with nothing in the queue to read them (1.1.2.20, Jo):
	 * queued again – at most once an hour (one look at the index). A file that cannot be opened ends,
	 * after its tries, as "could not be opened" instead of waiting for ever.
	 */
	private function requeueStuck(): void {
		$key = 'stuck_check';
		$last = (int)$this->config->getAppValue('fundus', $key, '0');
		if (time() - $last < 3600) {
			return;
		}
		$this->config->setAppValue('fundus', $key, (string)time());
		try {
			$rows = $this->store->stuckPending();
			if ($rows === []) {
				return;
			}
			$prev = $this->queue->origin;
			$this->queue->origin = 'stuck';
			$n = $this->queue->enqueueMany($rows);
			$this->queue->origin = $prev;
			$this->logger->info('Fundus: ' . $n . ' files waiting for their content without a queue entry – queued again');
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: looking for files left waiting failed: ' . $e->getMessage());
		}
	}

	private function requeueMissingOnce(): void {
		$key = 'missing_requeued';
		if ($this->config->getAppValue('fundus', $key, '') === '1') {
			return;
		}
		$this->config->setAppValue('fundus', $key, '1');
		$prev = $this->queue->origin;
		$this->queue->origin = 'repair';
		$n = 0;
		foreach ($this->store->owners() as $uid) {   // commits: once, one per user and part
			try {
				$n += $this->queue->enqueueUser($uid, null, true);
			} catch (\Throwable $e) {
				$this->logger->warning('Fundus: re-queueing missing files failed for ' . $uid, ['exception' => $e]);
			}
		}
		$this->queue->origin = $prev;
		$this->logger->info('Fundus: re-queued ' . $n . ' files missing from the index');
	}

	/** Files to index once the answer has gone out (file id => [node, user]). */
	private static array $afterResponse = [];

	/**
	 * Indexes the file after the answer to the person's request has been sent: saving a clip or a
	 * note never waits for the index (that took up to 94 s while the background run was busy). The
	 * list shows the file a few seconds later (it asks for changes every 10 s). Each file once per
	 * request, however often it was written.
	 */
	public function indexAfterResponse(File $node, string $uid): void {
		$id = (int)$node->getId();
		if ($id <= 0) {
			return;
		}
		$first = self::$afterResponse === [];
		self::$afterResponse[$id] = [$node, $uid];
		if (!$first) {
			return;
		}
		register_shutdown_function(function (): void {
			// the browser has its answer from here on (PHP-FPM); otherwise the save waits for this
			$waits = !function_exists('fastcgi_finish_request');
			if (!$waits) {
				fastcgi_finish_request();
			}
			ignore_user_abort(true);
			@set_time_limit(300);
			$todo = self::$afterResponse;
			self::$afterResponse = [];
			foreach ($todo as $id => [$n, $u]) {   // commits: after the answer, one per file saved
				$t0 = microtime(true);
				try {
					// Short limit on waiting for the background run's rows (as during a request): with
					// MySQL's default of 50 s this waited 20–30 s for a running batch ("delete 31 s").
					$ok = $this->indexAtOnce($n, $u, true, true);
					// THE ONE DOOR INTO THE INDEX FOR WHAT IS COLLECTED (1.3.5.4, Jo: an entry is in the list at once – every
					// kind of collecting, also a page collected again after its clip was deleted; waiting for the background
					// run is no way). Every kind ends in indexAfterResponse(). The background run holding the database is
					// no reason to give up: nobody waits here any more, so again for up to a minute – the app asks as long
					// (afterCollect in 03-search.js). Only then the background run. Test: ui/delete_again.js, all kinds.
					for ($try = 1; !$ok && $try <= 10 && microtime(true) - $t0 < 60; $try++) {   // commits: after the answer, one per file saved
						usleep(min($try, 4) * 500000);
						$ok = $this->indexAtOnce($n, $u, true, true);
					}
					$this->noteNow($u, $n, ($ok ? ($this->lastResult ?? 'indexed') : 'left for the background run: ' . $this->lastError)
						. ($waits ? ' – the save waited for it (no PHP-FPM)' : ''), $t0);
				} catch (\Throwable $e) {
					$this->noteNow($u, $n, 'error: ' . $e->getMessage(), $t0);
				}
			}
		});
	}

	/** New files and folders whose names go into the index once the answer has gone out (id => [node, user, ways when moved]). */
	private static array $namesAfter = [];

	/**
	 * A new file is found by its name at once (1.3.6.47, Jo: PDFs synchronised from his Mac were not found – "that is very bad"). Until then the name, too, waited
	 * for the background run, and that did everything else first. The contents still wait for it: reading a thousand PDFs of a first synchronisation is nothing
	 * for the requests that bring them. The entry stays in the queue; what is in the index already keeps its old contents until it is read.
	 * $moved: renamed or moved, its old and new way – then the words of these are set anew, the contents stay as they are (IndexStore::rewords()).
	 */
	public function nameAfterResponse(Node $node, string $uid, string $moved = ''): void {
		$id = (int)$node->getId();
		if ($id <= 0) {
			return;
		}
		$first = self::$namesAfter === [];
		self::$namesAfter[$id] = [$node, $uid, trim((self::$namesAfter[$id][2] ?? '') . ' ' . $moved)];
		if (!$first) {
			return;
		}
		register_shutdown_function(function (): void {
			if (function_exists('fastcgi_finish_request')) {
				fastcgi_finish_request();
			}
			ignore_user_abort(true);
			$todo = self::$namesAfter;
			self::$namesAfter = [];
			foreach ($todo as $id => [$n, $u, $ways]) {   // commits: after the answer, one per new file
				try {
					if ($ways !== '') {
						$this->store->rewords($id, $ways);
						$this->store->markChanged();
						continue;
					}
					if ($this->store->getDoc($id) !== null) {
						continue;
					}
					if ($n instanceof File) {
						$this->indexAtOnce($n, $u, true, false, false);
					} elseif ($n instanceof Folder) {
						$this->indexFolder($n, $u);
					}
				} catch (\Throwable $e) {
					$this->logger->info('Fundus: name of a new file left for the background run: ' . $e->getMessage());
				}
			}
		});
	}

	/** Outcome of the last indexAtOnce(): what indexFile() returned, or why it gave up. */
	private ?string $lastResult = null;
	private string $lastError = '';

	/**
	 * Notes what reading a file right after a save did (occ fundus:status shows the last ones,
	 * the log has them at debug level). Also for files that were not read at once, with the reason.
	 */
	public function noteNow(string $uid, Node|string $file, string $result, ?float $t0 = null): void {
		$path = $file instanceof Node ? (string)$this->relativePath($file, $uid) : $file;
		$secs = $t0 !== null ? round(microtime(true) - $t0, 1) : null;
		$this->logger->debug(sprintf('Fundus: at once %s: %s%s', $path, $result, $secs !== null ? sprintf(' (%.1f s)', $secs) : ''));
		try {
			$log = json_decode($this->config->getAppValue('fundus', 'now_log', '[]'), true);
			$log = is_array($log) ? $log : [];
			array_unshift($log, ['t' => time(), 'u' => $uid, 'p' => $path, 'r' => mb_substr($result, 0, 200), 's' => $secs]);
			$this->config->setAppValue('fundus', 'now_log', json_encode(array_slice($log, 0, 12)));
		} catch (\Throwable $e) {
			// only for the overview
		}
	}

	/**
	 * Indexes one file during a person's request (a new or changed clip or note), but never makes
	 * that request wait for the background run: its batch holds its rows for up to some seconds,
	 * and MySQL would let this request wait up to 50 s for them (the collect dialog then hung at
	 * "Saving the clip …"). Here it waits at most a few seconds; then the file stays in the queue
	 * and the background run reads it. Returns false in that case. $content false: only name and folders.
	 */
	public function indexAtOnce(File $node, string $uid, bool $quick = true, bool $dequeue = false, bool $content = true): bool {
		$old = null;
		try {
			if ($quick && method_exists($this->db, 'getDatabaseProvider') && (string)$this->db->getDatabaseProvider() === 'mysql') {
				$old = (int)$this->db->executeQuery('SELECT @@SESSION.innodb_lock_wait_timeout')->fetchOne();
				$this->db->executeStatement('SET SESSION innodb_lock_wait_timeout = 3');
			}
		} catch (\Throwable $e) {
			$old = null;
		}
		$t0 = microtime(true);
		$this->phase = ['find' => 0.0, 'read' => 0.0, 'save' => 0.0];
		$before = $this->store->timing;
		$this->lastResult = null;
		$this->lastError = '';
		try {
			$this->lastResult = $this->indexFile($node, $uid, $content);
			if ($dequeue) {
				// done: out of the queue (still with the short wait), so occ fundus:status shows
				// only what really waits
				try {
					$this->queue->dequeue((int)$node->getId());
				} catch (\Throwable $e) {
					// the background run sees it unchanged and drops it
				}
			}
			$took = microtime(true) - $t0;
			if ($took > 10) {
				// measured, not guessed: where the time of a slow indexing went
				$parts = [];
				foreach ($this->store->timing as $k => $v) {
					$parts[] = sprintf('%s %.1f s', $k, $v - ($before[$k] ?? 0.0));
				}
				foreach ($this->phase as $k => $v) {
					$parts[] = sprintf('%s %.1f s', $k, $v);
				}
				$this->logger->warning(sprintf('Fundus: indexing %s at once took %.1f s (%s)', $node->getName(), $took, implode(', ', $parts)));
			}
			return true;
		} catch (\Throwable $e) {
			$this->lastError = $e->getMessage();
			$this->logger->info(sprintf('Fundus: indexing %s at once gave up after %.1f s, the background run reads it: %s',
				$node->getName(), microtime(true) - $t0, $e->getMessage()));
			return false;
		} finally {
			if ($old !== null && $old > 0) {
				try {
					$this->db->executeStatement('SET SESSION innodb_lock_wait_timeout = ' . $old);
				} catch (\Throwable $e) {
					// the connection ends with the request anyway
				}
			}
		}
	}

	/**
	 * Reads and stores one file.
	 *
	 * @param bool $withContent false = name and folders only
	 */
	public function indexFile(File $node, string $uid, bool $withContent, bool $gaveUp = false): string {
		$fileId = (int)$node->getId();
		$owner = $node->getOwner()?->getUID() ?? $uid;

		// Paths are stored relative to the owner's "Files" root.
		$ownerNode = $node;
		if ($owner !== $uid) {
			try {
				$ownerNode = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? $node;
			} catch (\Throwable $e) {
				$ownerNode = $node;
			}
		}
		$path = $this->relativePath($ownerNode, $owner) ?? $this->relativePath($node, $uid) ?? ('/' . $node->getName());

		// Only files inside a user's "Files" area are indexed.
		if (!str_starts_with($ownerNode->getPath(), '/' . $owner . '/files/')
			&& !str_starts_with($node->getPath(), '/' . $uid . '/files/')) {
			return 'skipped';
		}

		$mtime = (int)$node->getMTime();
		$size = (int)$node->getSize();
		$schema = $this->schemaVersion();
		$existing = $this->store->getDoc($fileId);
		if ($withContent && $existing !== null
			&& (int)$existing['mtime'] === $mtime
			&& (int)$existing['size'] === $size
			&& (int)$existing['schema_ver'] === $schema
			&& (string)$existing['path'] === $path
			&& (int)$existing['status'] !== IndexStore::STATUS_FAILED
			&& (int)$existing['status'] !== IndexStore::STATUS_PENDING) {
			return 'unchanged';
		}

		$name = $node->getName();
		$mime = (string)$node->getMimetype();
		$this->lastPath = $path;
		$kind = $this->extractor->kindFor($mime, $name);
		$this->lastKind = $kind;
		// Nothing to read (video, archive …): name and folders are the complete entry.
		$ex = ['kind' => 'none', 'status' => $kind === 'none' ? 'ok' : ($withContent || $gaveUp ? 'nameonly' : 'pending'),
			'title' => null, 'tags' => [], 'text' => '', 'meta' => '', 'note' => $gaveUp ? 'gave up' : null];
		if ($withContent) {
			if ($kind !== 'none' && $size <= $this->extractor->sizeLimit($kind)) {
				$tr = microtime(true);
				$ex = $this->extractWithTempCopy($node, $mime, $name);
				$this->phase['read'] += microtime(true) - $tr;
			} elseif ($kind !== 'none') {
				$ex['note'] = 'too large';
			}
			// a PDF too big for the reader whose text the OCR kept (1.1.2.92): that text is its content
			// – and one whose own text is nonsense: the text recognised from its pages (1.3.6.20, TextSound, rule 3)
			if ($kind === 'pdf' && (($ex['status'] ?? '') !== 'ok' || TextSound::marked(ltrim((string)$ex['text'])))) {
				$side = $this->ocr->sideText($fileId, $mtime, $size);
				if ($side !== null && trim($side) !== '') {
					$ex = ['kind' => 'pdf', 'status' => 'ok', 'title' => null, 'tags' => [], 'text' => $side, 'meta' => '', 'note' => null];
				}
			}
		}

		// a PDF with little text per page: a scan – it waits for text recognition, if the admin
		// switched it on (1.1.1.71)
		if ($withContent && $kind === 'pdf' && in_array($ex['status'], ['ok', 'nameonly'], true) && isset($ex['pages'])) {
			$this->ocr->noteIndexed($fileId, $owner, $path, (string)$ex['text'], (int)$ex['pages'], $mtime, TextSound::marked((string)$ex['text']));
		}

		$weights = $this->buildWeights($name, $path, $ex);
		$status = match ($ex['status']) {
			'ok' => IndexStore::STATUS_OK,
			'failed' => IndexStore::STATUS_FAILED,
			'pending' => IndexStore::STATUS_PENDING,
			default => IndexStore::STATUS_NAMEONLY,
		};
		$tags = implode(',', array_map(fn ($t) => str_replace(',', ' ', $t), $ex['tags']));
		$content = trim($ex['text'] . ($ex['meta'] !== '' ? "\n\n" . $ex['meta'] : ''));

		$ts = microtime(true);
		$this->store->saveDoc([
			'file_id' => $fileId,
			'owner' => $owner,
			'path' => $path,
			'name' => $name,
			'mimetype' => $mime,
			'size' => $size,
			'mtime' => $mtime,
			'title' => $ex['title'],
			'tags' => $tags,
			'content' => $content,
			'status' => $status,
			'schema_ver' => $schema,
			// clip: '@' = it shows a picture; the list asks /api/thumb for a preview of the first one.
			// 'code': a program file (1.1.0.49) – the list "Code" asks the database for this mark
			// instead of comparing 268 name endings on every entry (7 s on Jo's server)
			'kind' => !empty($ex['clip']) ? 'clip' : (CodeTypes::isCodeDoc((string)$mime, (string)$name) ? 'code' : ''),
			'thumb' => !empty($ex['clip']) && ($ex['image'] ?? '') !== '' ? mb_substr((string)$ex['image'], 0, 1000)
				: (!empty($ex['cover']) ? '@' : null),   // music with a cover: the list asks /api/thumb (1.1.0.66)
			// why the contents could not be read (list "Not read", occ fundus:status --unread)
			'note' => in_array($status, [IndexStore::STATUS_NAMEONLY, IndexStore::STATUS_FAILED], true) ? ($ex['note'] ?? null) : null,
			'lines' => $kind === 'pdf' ? ($ex['lines'] ?? null) : null,
		], $weights);
		if ($withContent && $kind === 'pdf') {
			$this->keepLines($fileId, $mtime, $ex['lines'] ?? null);
		}
		$this->phase['save'] += microtime(true) - $ts;

		return $status === IndexStore::STATUS_OK ? 'indexed' : ($status === IndexStore::STATUS_FAILED ? 'failed' : 'name-only');
	}

	/** Exclude list of the file's owner (falls back to the user the entry came from). */
	private function isExcludedNode(Node $node, string $uid): bool {
		$owner = $uid;
		try {
			$owner = $node->getOwner()?->getUID() ?? $uid;
		} catch (\Throwable $e) {
		}
		$rel = $this->relativePath($node, $owner);
		if ($rel !== null) {
			return $this->excludes->isExcluded($owner, $rel);
		}
		$rel = $this->relativePath($node, $uid);   // reached through a share: the recipient's view
		return $rel !== null && $this->excludes->isExcluded($uid, $rel);
	}

	/**
	 * A file or folder was moved or renamed (file event, or found elsewhere when opened): the index takes
	 * the new place at once – before, until the next run (up to ~10 min, longer for a big folder) the
	 * list showed the old place and opening said "not found". Reading again follows in the background.
	 * Only for entries of the user who moved it (shares keep the owner's paths: the run updates those).
	 *
	 * @return bool true when something was moved
	 */
	public function recordMove(Node $node, string $uid): bool {
		$id = (int)$node->getId();
		$doc = $id > 0 ? $this->store->getDoc($id) : null;
		if ($doc === null || (string)$doc['owner'] !== $uid) {
			return false;
		}
		$path = $this->relativePath($node, $uid);
		if ($path === null || $path === (string)$doc['path'] || $this->excludes->isExcluded($uid, $path)) {
			return false;
		}
		$folder = $node instanceof Folder;
		// a renamed file may become a program file or stop being one (the mark for the list "Code")
		$kind = ($doc['kind'] ?? '') === 'clip' || $folder ? null
			: (CodeTypes::isCodeDoc((string)$doc['mimetype'], $node->getName()) ? 'code' : '');
		$this->store->movePaths($uid, $id, (string)$doc['path'], $path, $node->getName(), $folder, $kind);
		$this->nameAfterResponse($node, $uid, (string)$doc['path'] . ' ' . $path);
		$prev = $this->queue->origin;
		$this->queue->origin = 'moved:' . $id;
		if ($folder) {
			$this->queue->enqueueFolder($uid, $node);   // everything below: read again with its new place
		}
		$this->queue->enqueue($uid, $id);
		$this->queue->origin = $prev;
		return true;
	}

	private function relativePath(Node $node, string $uid): ?string {
		$prefix = '/' . $uid . '/files';
		$p = $node->getPath();
		if (str_starts_with($p, $prefix . '/')) {
			return substr($p, strlen($prefix));
		}
		return null;
	}

	private function extractWithTempCopy(File $node, string $mime, string $name): array {
		// Files on a plain local disk (Jo's RAID): read them where they are – no copy. Copying
		// every PDF and Office file (and the start of every photo) to a temp file first was a
		// large part of the time per file. Encrypted or remote storages still use the copy.
		try {
			$storage = $node->getStorage();
			if ($storage->isLocal() && !$storage->instanceOfStorage('\OC\Files\Storage\Wrapper\Encryption')) {
				$local = $storage->getLocalFile($node->getInternalPath());
				if (is_string($local) && $local !== '' && is_readable($local)) {
					return $this->extractor->extract($local, $mime, $name);
				}
			}
		} catch (\Throwable $e) {
			// fall back to the copy below
		}
		$ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		$tmp = $this->tempManager->getTemporaryFile($ext !== '' ? '.' . $ext : '');
		if ($tmp === false) {
			return ['kind' => 'none', 'status' => 'failed', 'title' => null, 'tags' => [], 'text' => '', 'meta' => '', 'note' => 'no temp file'];
		}
		try {
			$in = $node->fopen('r');
			$out = fopen($tmp, 'wb');
			if ($in === false || $out === false) {
				throw new \RuntimeException('cannot read file');
			}
			// Photos: the EXIF block sits at the start – no need to copy 20 MB per picture.
			$kind = $this->extractor->kindFor($mime, $name);
			if ($kind === 'image') {
				stream_copy_to_stream($in, $out, 512 * 1024);
			} else {
				stream_copy_to_stream($in, $out);
			}
			fclose($in);
			fclose($out);
			return $this->extractor->extract($tmp, $mime, $name);
		} catch (\Throwable $e) {
			return ['kind' => 'none', 'status' => 'failed', 'title' => null, 'tags' => [], 'text' => '', 'meta' => '', 'note' => $e->getMessage()];
		} finally {
			@unlink($tmp);
		}
	}

	/**
	 * Weight per stem. Title, tags and file name count more than body text,
	 * so the best matches come first.
	 *
	 * @return array<string,int>
	 */
	/**
	 * Only the sequence terms (Tokenizer::compounds) of an entry, with buildWeights' factors – for entries
	 * read before 1.2.6.9, from what the index holds (IndexStore::fillCompounds), no file read again.
	 *
	 * @return array<string,int>
	 */
	public function compoundWeights(string $name, string $path, string $title, string $tags, string $text, bool $isFolder): array {
		$w = [];
		$add = function (string $t, int $factor, int $cap, bool $body = false) use (&$w): void {
			foreach (($body ? $this->tokenizer->textCompounds($t) : $this->tokenizer->nameCompounds($t)) as $k => $n) {
				$w[$k] = min(1000, ($w[$k] ?? 0) + min($n, $cap) * $factor);
			}
		};
		$base = $isFolder ? $name : pathinfo($name, PATHINFO_FILENAME);
		$add((preg_replace('/(\p{Ll})(\p{Lu})/u', '$1 $2', $base) ?? $base), 6, 2);
		$add(str_replace('/', ' ', trim(dirname($path), '/.')), 2, 1);
		$add($title, 5, 3);
		$add(str_replace(',', ' ', $tags), self::TAG_WEIGHT, 1);
		$add($text, 1, 10, true);   // running text: the narrower rule (1.2.6.16)
		return $w;
	}

	/** Files waiting to be read (all stages). */
	public function queueCount(): int {
		return $this->queue->count();
	}

	/**
	 * One-off clean-up of encoded data in the index (1.2.6.18, Jo): (1) entries whose stored text holds base64
	 * data are read again – TextExtractor leaves it out now; (2) then the terms no entry uses any more go.
	 * Starts when the old sequence terms are removed (1.2.6.16); step 2 waits until every entry has its
	 * sequence terms and no file waits to be read, so nothing being saved loses a word.
	 *
	 * @param callable|null $report fn(array) – one line per step for occ fundus:index
	 * @return bool true while there is work it could do now
	 */
	public function tidyBlobs(float $deadline, ?callable $report = null): bool {
		$this->workerBusy = false;
		$step = $this->config->getAppValue('fundus', 'blobs_step', '');
		if ($step === 'done' || $this->store->compoundsPurging()) {
			return false;
		}
		// only one worker writes to the index at a time (1.2.6.19): true (work left) while another one works
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return true;
		}
		try {
			return $this->tidyBlobsLocked($deadline, $report, $step);
		} catch (\Throwable $e) {
			$this->deadlockStep($e);
			return true;
		} finally {
			$this->lock->release();
		}
	}

	/**
	 * Rewrites Fundus' tables without the space deleted rows left behind (1.2.6.33): occ fundus:optimize, and
	 * the background job once after a reorganization, at night. Afterwards the bytes per posting are kept as
	 * the yardstick for occ fundus:status --space. $line(table, seconds, error) after each table.
	 * @return bool false when another worker writes to the index (nothing done)
	 */
	public function optimize(?callable $line = null): bool {
		if (!$this->lock->claim()) {
			return false;
		}
		// the progress display follows it (1.2.6.34, Jo): sizes in MB, the pace from the tables done so far
		$sizes = $this->store->tableSizes();
		$mbOf = fn (string $t): float => isset($sizes[$t]) ? ($sizes[$t][0] + $sizes[$t][1]) / 1048576 : 0.0;
		$total = 0.0;
		foreach (IndexStore::OPTIMIZE_TABLES as $t) {
			$total += $mbOf($t);
		}
		$run = ['start' => time(), 'done' => 0.0, 'total' => $total, 'cur' => 0.0, 't' => time(), 'rate' => 0.0, 'i' => 0, 'n' => count(IndexStore::OPTIMIZE_TABLES)];
		$spent = 0.0;
		try {
			foreach (IndexStore::OPTIMIZE_TABLES as $i => $t) {   // commits: one per table
				$run['cur'] = $mbOf($t);
				$run['t'] = time();
				$run['i'] = $i;
				$this->config->setAppValue('fundus', 'optimize_run', (string)json_encode($run));
				$t0 = microtime(true);
				$err = '';
				try {
					$this->store->optimizeTable($t);
				} catch (\Throwable $e) {
					$err = $e->getMessage();
					$this->logger->warning('Fundus: could not optimize ' . $t, ['exception' => $e]);
				}
				$this->lock->renew();
				$spent += microtime(true) - $t0;
				$run['done'] += $run['cur'];
				$run['rate'] = $spent > 1 && $run['done'] > 0 ? $run['done'] / $spent : 0.0;
				if ($line !== null) {
					$line($t, microtime(true) - $t0, $err);
				}
			}
			$sizes = $this->store->tableSizes();
			$posts = $this->store->countPostings();
			if (isset($sizes['fundus_post']) && $posts > 0) {
				$this->config->setAppValue('fundus', 'optimize_bpp', (string)round(($sizes['fundus_post'][0] + $sizes['fundus_post'][1]) / $posts, 1));
			}
			$this->config->setAppValue('fundus', 'optimize_done', (string)time());
			$this->config->deleteAppValue('fundus', 'optimize_due');
			$this->logger->info('Fundus: tables optimized');
			return true;
		} finally {
			$this->config->deleteAppValue('fundus', 'optimize_run');
			$this->lock->release();
		}
	}

	/**
	 * The background job's part (1.2.6.33): when a clean-up left space inside the tables, rewrite them once,
	 * between 2 and 5 at night (the server's time zone in config.php "default_timezone", else UTC).
	 */
	public function optimizeAtNight(): void {
		if ($this->config->getAppValue('fundus', 'optimize_due', '') !== '1' || $this->store->compoundsPurging()
			|| !$this->store->compoundsDone()) {
			return;
		}
		try {
			$zone = new \DateTimeZone((string)$this->config->getSystemValue('default_timezone', 'UTC'));
		} catch (\Throwable $e) {
			$zone = new \DateTimeZone('UTC');
		}
		$hour = (int)(new \DateTime('now', $zone))->format('G');
		if ($hour >= 2 && $hour < 5) {
			$this->optimize();
		}
	}

	private function tidyBlobsLocked(float $deadline, ?callable $report, string $step): bool {
		if ($step === '') {
			$step = 'scan';
			$this->config->setAppValue('fundus', 'blobs_step', $step);
		}
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			$this->lock->renew();
			if ($step === 'scan') {
				$t0 = microtime(true);
				$after = (int)$this->config->getAppValue('fundus', 'blobs_last', '0');
				$r = $this->store->docsWithBlobs($after, 500);
				if ($r['rows'] !== []) {
					$this->readAgain($r['rows'], 'repair');
					$this->config->setAppValue('fundus', 'blobs_found',
						(string)((int)$this->config->getAppValue('fundus', 'blobs_found', '0') + count($r['rows'])));
				}
				$this->config->setAppValue('fundus', 'blobs_last', (string)$r['last']);
				if ($report !== null) {
					$report(['step' => 'scan', 'seen' => $r['seen'], 'found' => count($r['rows']), 'last' => $r['last'], 'secs' => microtime(true) - $t0]);
				}
				if ($r['seen'] < 500) {
					$step = 'prune';
					$this->config->setAppValue('fundus', 'blobs_prune_top', (string)$this->store->maxTermId());
					$this->config->setAppValue('fundus', 'blobs_prune_last', '0');
					$this->config->setAppValue('fundus', 'blobs_step', $step);
					$this->logger->info('Fundus: ' . $this->config->getAppValue('fundus', 'blobs_found', '0') . ' entries with encoded data queued to be read again');
				}
				continue;
			}
			// step 2: unused terms – only when nothing is being filled or read
			if (!$this->store->compoundsDone() || $this->queue->count() > 0) {
				return false;
			}
			$t0 = microtime(true);
			$top = (int)$this->config->getAppValue('fundus', 'blobs_prune_top', '0');
			$after = (int)$this->config->getAppValue('fundus', 'blobs_prune_last', '0');
			$n = $this->store->deleteUnusedTerms($after, 20000, $top);
			$last = min($after + 20000, $top);
			$this->config->setAppValue('fundus', 'blobs_prune_last', (string)$last);
			$this->config->setAppValue('fundus', 'blobs_pruned',
				(string)((int)$this->config->getAppValue('fundus', 'blobs_pruned', '0') + $n));
			if ($n > 0) {
				$this->store->markChanged();
			}
			if ($report !== null) {
				$report(['step' => 'prune', 'deleted' => $n, 'last' => $last, 'top' => $top, 'secs' => microtime(true) - $t0]);
			}
			if ($last >= $top) {
				$this->config->setAppValue('fundus', 'blobs_step', 'done');
				$this->config->setAppValue('fundus', 'optimize_due', '1');   // the space of the deleted terms (1.2.6.33)
				$this->logger->info('Fundus: ' . $this->config->getAppValue('fundus', 'blobs_pruned', '0') . ' unused terms deleted');
				return false;
			}
		}
		return true;
	}

	/** Whether the old sequence terms are still being removed (1.2.6.16). */
	public function compoundsPurging(): bool {
		return $this->store->compoundsPurging();
	}

	/** Every entry has its sequence terms (1.2.6.37: the document types come after them). */
	public function compoundsDone(): bool {
		return $this->store->compoundsDone() && !$this->store->compoundsPurging();
	}

	/**
	 * Which kinds of number sequences the sequence terms come from (1.2.6.24, Jo: "the more we know before
	 * building, the better"), on a sample of entries spread over the index – the terms themselves no longer
	 * show the punctuation ("12,50", "12:50" and "12.50" are all "12_50"), so the entries' names and stored
	 * texts are read again here, through the same rules as indexing (sequenceTerms, textCompounds).
	 * Counts each entry's terms (= its postings) by kind, by origin (name/path/title/tags or text), under the
	 * rule in use (1.2.6.28). Changes nothing.
	 *
	 * @return array{entries:int, posts:int, kinds:array<string,array{0:int,1:int}>, origin:array<string,int>, examples:array<string,string[]>}
	 */
	public function sequenceSample(int $runs = 50, int $per = 100): array {
		$kinds = [];
		$examples = [];
		$seen = [];
		$origin = ['name' => 0, 'text' => 0];
		$posts = 0;
		$entries = 0;
		// spread by position in the index, not by file id (1.2.6.25: mails sit far above the files' ids, so
		// most runs found nothing – 200 files instead of 5 000)
		$this->store->forgetSample();
		$n = $this->store->countDocs();
		$done = [];
		for ($i = 0; $i < $runs && $n > 0; $i++) {
			foreach ($this->store->docsAt((int)floor($n * $i / $runs), $per) as $d) {
				$id = (int)$d['file_id'];
				if (isset($done[$id])) {
					continue;
				}
				$done[$id] = true;
				$entries++;
				$raw = [];   // term => the sequence as written that gave it first
				// the rule in use (1.2.6.28): name, folders, title, tags through nameCompounds(), the text
				// through the allow-list (textCompounds)
				$nameText = implode(' ', [(string)$d['name'], str_replace('/', ' ', (string)$d['path']), (string)($d['title'] ?? ''), (string)($d['tags'] ?? '')]);
				$names = array_fill_keys(array_map('strval', array_keys($this->tokenizer->nameCompounds($nameText))), true);
				$text = TextExtractor::stripBlobs((string)($d['content'] ?? ''));
				$textTerms = $this->tokenizer->textCompounds($text);
				foreach ([$nameText, $textTerms !== [] ? $text : ''] as $src) {
					foreach ($this->tokenizer->rawSequences($src) as $c) {
						foreach (Tokenizer::sequenceTerms($c) as $t) {
							$raw[$t] ??= $c;
						}
					}
				}
				foreach (array_keys($names + $textTerms) as $t) {
					$t = (string)$t;
					$c = $raw[$t] ?? $t;
					$k = self::sequenceKind($c);
					$kinds[$k] ??= [0, 0];
					$kinds[$k][0]++;
					if (!isset($seen[$t])) {
						$seen[$t] = true;
						$kinds[$k][1]++;
						if (count($examples[$k] ?? []) < 4 && !in_array($c, $examples[$k] ?? [], true)) {
							$examples[$k][] = mb_strlen($c, 'UTF-8') > 40 ? mb_substr($c, 0, 39, 'UTF-8') . '…' : $c;
						}
					}
					$origin[isset($names[$t]) ? 'name' : 'text']++;
					$posts++;
				}
			}
		}
		arsort($kinds);
		return ['entries' => $entries, 'posts' => $posts, 'kinds' => $kinds, 'origin' => $origin, 'examples' => $examples];
	}

	/** The kind of a number sequence as written (1.2.6.24, measurement only). */
	public static function sequenceKind(string $c): string {
		return match (true) {
			str_contains($c, '@') => 'e-mail address',
			(bool)preg_match('/[^\p{L}\p{N}._\-\/:,@%+()#?&=]/u', $c) => 'garble (odd characters)',
			(bool)preg_match('~://|^www\.|\.(html?|php|aspx?|jsp)\b|[?&#=]~', $c) => 'web address (URL)',
			(bool)preg_match('/^0x[0-9a-f_]+$/', $c),
			(bool)preg_match('/^(?=.*[a-f])(?=.*\d)[0-9a-f]{2,}(?:[-:_][0-9a-f]{2,}){2,}$/', $c) => 'hex, UUID, MAC',
			(bool)preg_match('/^-?\d{1,3}\.\d{3,}[,;]-?\d{1,3}\.\d{3,}$/', $c) => 'coordinates',
			(bool)preg_match('/\d:\d\d/', $c) => 'time, timestamp',
			(bool)preg_match('/^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})$|^\d{4}-\d{1,2}-\d{1,2}$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/', $c) => 'date',
			(bool)preg_match('/^[-+]?\d{1,3}(\.\d{3})*,\d{1,2}$|^\d{1,3}(,\d{3})+(\.\d+)?$/', $c) => 'amount',
			(bool)preg_match('/^v?\d+(\.\d+){2,}$/', $c) => 'version, IP (1.2.3)',
			str_contains($c, '_') => 'with "_" (names)',
			(bool)preg_match('/\p{L}/u', $c) => 'letters and digits (codes)',
			(bool)preg_match('/^\d+([.,]\d+)$/', $c) => 'two numbers (12,50 / 3.4)',
			default => 'other figures (240315-12 …)',
		};
	}

	/** Sequence terms for entries read before (1.2.6.9): see IndexStore::fillCompounds(). */
	public function fillCompounds(float $deadline, ?callable $report = null): ?int {
		// only one worker writes to the index at a time (1.2.6.19, Jo: occ fundus:index stopped with "Deadlock
		// found" while cron was reading the 354 000 files a fundus:scan had queued): -1 while another one works
		$this->workerBusy = false;
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			return $this->store->fillCompounds($deadline, fn (array $d, string $text): array => $this->compoundWeights(
				(string)$d['name'], (string)$d['path'], (string)($d['title'] ?? ''), (string)($d['tags'] ?? ''), $text,
				(string)$d['mimetype'] === 'httpd/unix-directory'), function (array $t) use ($report): void {
					$this->lock->renew();
					if ($report !== null) {
						$report($t);
					}
				});
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** Type and sender for entries read before (1.2.6.37): see IndexStore::fillClasses(); -1 while another worker writes. */
	public function fillClasses(float $deadline): ?int {
		$this->workerBusy = false;
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			return $this->store->fillClasses($deadline);
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** Once after the update to 1.3.5.3: words set by hand that are missing in the index, see IndexStore::fillHandWords(). */
	public function fillHandWords(float $deadline): ?int {
		$this->workerBusy = false;
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			return $this->store->fillHandWords($deadline);
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** Once after the update to 1.3.5.8: other people's folders out of the binders taken over from a template. */
	public function tidyTemplateFolders(): int {
		$groups = \OCP\Server::get(\OCP\IGroupManager::class);
		return TemplateFolders::tidy($this->db, $this->config, $this->root, fn (string $uid) => $groups->isAdmin($uid));
	}

	/** Once after the update to 1.3.5.10: pictures without a type of their own (BinderService::isPicture) stand as documents. */
	public function tidyPicturePlaces(): int {
		if ($this->config->getAppValue('fundus', 'picture_places', '') === '1') {
			return 0;
		}
		$n = $this->store->tree()->picturesByName();
		if ($n > 0) {
			$this->store->filingChanged();
		}
		$this->config->setAppValue('fundus', 'picture_places', '1');
		return $n;
	}

	/** Once after the update to 1.3.5.7: every entry's place in the folder tree, see DirTree::fill(). */
	public function fillPlaces(float $deadline): ?int {
		$this->workerBusy = false;
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			return $this->store->tree()->fill($deadline);
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** Once after the update to 1.3.6.16: the months of the filing by the date on the documents, see DirTree::redate(). */
	public function redatePlaces(float $deadline): ?int {
		$this->workerBusy = false;
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			$n = $this->store->tree()->redate($deadline);
			if ($n !== null && $this->config->getAppValue('fundus', 'places_dated', '') === DirTree::dated()) {
				$this->store->filingChanged();
			}
			return $n;
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	private function keepLines(int $fileId, int $mtime, ?array $pages): void {
		try {
			$this->store->paper()->keep($fileId, $mtime, $pages);
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: the lines of a PDF were not kept: ' . $e->getMessage(), ['app' => 'fundus']);   // the entry itself stands
		}
	}

	/**
	 * Once for the PDFs read before 1.3.6.36, and again when PaperLines::RULE is raised: their lines with the place on the sheet. The files are read
	 * again, the index entries stay as they are. @return ?int PDFs read; null: all are done
	 *  - The newest first (1.3.6.45, Jo: this year's papers lay under "without recipient" while the oldest were read), by file id in steps: it can stop at any
	 *    time, and starts over from the top with the next RULE. What has its lines already is passed over quickly.
	 *  - One that cannot be read at that moment is not noted as done: it comes once more at the end, LINES_TRIES rounds at the most.
	 *  - Shown as a progress of its own (linesProgress()): one has to see why a paper has no recipient yet.
	 */
	public function fillLines(float $deadline): ?int {
		$this->workerBusy = false;
		$this->store->paper()->forgetGone();
		if (!$this->linesOpen()) {
			return null;
		}
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			$paper = $this->store->paper();
			if ($this->config->getAppValue('fundus', 'lines_run', '') !== self::linesRun()) {
				$paper->forgetBare();
				$this->config->setAppValue('fundus', 'lines_run', self::linesRun());
				$this->config->deleteAppValue('fundus', 'lines_failed');
				$this->config->deleteAppValue('fundus', 'lines_round');
				$this->config->setAppValue('fundus', 'lines_total', (string)$paper->pdfs());
				$this->config->deleteAppValue('fundus', 'lines_seen');
				$this->config->setAppValue('fundus', 'lines_before', (string)MailService::BASE);
			}
			$n = 0;
			while (microtime(true) < $deadline) {   // commits: one per PDF, which takes far longer to read
				$r = $paper->next((int)$this->config->getAppValue('fundus', 'lines_before', (string)MailService::BASE), 200);
				$seen = (int)$this->config->getAppValue('fundus', 'lines_seen', '0') + $r['seen'] - count($r['rows']);
				$this->config->setAppValue('fundus', 'lines_seen', (string)$seen);
				foreach ($r['rows'] as $row) {   // commits: one per PDF, which takes far longer to read
					if (microtime(true) >= $deadline) {
						return $n;
					}
					$this->lock->renew();
					$pages = $this->linesOf($row['owner'], $row['file_id'], $row['mtime']);
					if ($pages === false) {
						$this->config->setAppValue('fundus', 'lines_failed', (string)(1 + (int)$this->config->getAppValue('fundus', 'lines_failed', '0')));
					} else {
						OneCommit::run($this->db, function () use ($row, $pages): void {
							$this->keepLines($row['file_id'], $row['mtime'], $pages);
							if ($pages !== null) {
								$this->store->settleAgain($row['file_id'], $pages);   // sender and recipient by the place on the sheet (1.3.6.38)
							}
						});
					}
					$this->config->setAppValue('fundus', 'lines_before', (string)$row['file_id']);
					$this->config->setAppValue('fundus', 'lines_seen', (string)++$seen);
					$n++;
				}
				if ($r['seen'] < 200) {
					$round = 1 + (int)$this->config->getAppValue('fundus', 'lines_round', '0');
					if ((int)$this->config->getAppValue('fundus', 'lines_failed', '0') > 0 && $round < self::LINES_TRIES) {
						$this->config->setAppValue('fundus', 'lines_round', (string)$round);
						$this->config->deleteAppValue('fundus', 'lines_failed');
						$this->config->setAppValue('fundus', 'lines_before', (string)MailService::BASE);
						return $n;
					}
					$this->config->setAppValue('fundus', 'lines_done', self::linesRun());
					$this->config->deleteAppValue('fundus', 'lines_before');
					return $n;
				}
				$this->config->setAppValue('fundus', 'lines_before', (string)$r['last']);
			}
			return $n;
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	private const LINES_TRIES = 3;

	/** Raised together with PaperLines::RULE, or alone (behind the dot) when all are to be looked at once more. */
	private static function linesRun(): string {
		return PaperLines::RULE . '.2';
	}

	private function linesOpen(): bool {
		return $this->config->getAppValue('fundus', 'lines_done', '') !== self::linesRun();
	}

	/** How far fillLines() is, over all users' PDFs; null: done. @return ?array{done:int,total:int} */
	public function linesProgress(): ?array {
		if (!$this->linesOpen()) {
			return null;
		}
		if ($this->config->getAppValue('fundus', 'lines_run', '') !== self::linesRun()) {
			return ['done' => 0, 'total' => 1];   // it begins with the next run
		}
		$all = max(1, (int)$this->config->getAppValue('fundus', 'lines_total', '1'));
		return ['done' => min($all - 1, (int)$this->config->getAppValue('fundus', 'lines_seen', '0')), 'total' => $all];
	}

	/**
	 * Once after the update to 1.3.6.45: papers on securities accounts say whose they are ("Depotinhaber"), which was not read before. Only the papers with the
	 * word on them, from the stored texts – seconds, while working all out anew would take hours. @return ?int settled anew; null: done
	 */
	public function fillHolders(float $deadline): ?int {
		$this->workerBusy = false;
		if ($this->config->getAppValue('fundus', 'depot_holders', '') === '1') {
			return null;
		}
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			$last = (int)$this->config->getAppValue('fundus', 'depot_holders_last', '0');
			$ids = array_values(array_filter($this->store->idsWithWords(['Depotinhaber', 'Depotinhaberin', 'Depotkunde']), fn ($id) => $id > $last));
			sort($ids);
			$n = 0;
			foreach (array_chunk($ids, 50) as $some) {   // commits: one per 50 entries, one for how far it is
				$this->lock->renew();
				$pages = $this->store->paper()->pagesOf($some);
				OneCommit::run($this->db, function () use ($some, $pages): void {
					foreach ($some as $id) {
						$this->store->settleAgain($id, $pages[$id] ?? null);
					}
				});
				$n += count($some);
				$this->config->setAppValue('fundus', 'depot_holders_last', (string)end($some));
				if (microtime(true) >= $deadline) {
					return $n;
				}
			}
			$this->config->setAppValue('fundus', 'depot_holders', '1');
			$this->config->deleteAppValue('fundus', 'depot_holders_last');
			return $n;
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** @return list<list<array>>|null|false null: read, but nothing with a place on it; false: it could not be read just now */
	private function linesOf(string $owner, int $fileId, int $mtime): array|null|false {
		try {
			$node = $this->root->getUserFolder($owner)->getById($fileId)[0] ?? null;
			if (!$node instanceof File || (int)$node->getMTime() !== $mtime || (int)$node->getSize() > $this->extractor->sizeLimit('pdf')) {
				return null;   // gone, or changed meanwhile: read into the index anew, which brings its lines
			}
			$r = $this->extractWithTempCopy($node, (string)$node->getMimetype(), $node->getName());
			return $r['lines'] ?? (($r['status'] ?? '') === 'ok' ? null : false);
		} catch (\Throwable $e) {
			return false;
		}
	}

	private const PDF_SOUND = '3';   // 1.3.6.21: 1; 1.3.6.22: 2; 1.3.6.28: 3 (TextSound::joined())

	/**
	 * Once after an update that reads PDFs better: those whose text is nonsense or has its words sticking together are read again (TextSound).
	 * PDF_SOUND: raised when the reader gets better, then it runs once more. @return ?int queued; null: done
	 */
	public function rereadBroken(float $deadline): ?int {
		$this->workerBusy = false;
		if ($this->config->getAppValue('fundus', 'pdf_sound', '') === self::PDF_SOUND) {
			return null;
		}
		if (!$this->lock->claim()) {
			$this->workerBusy = true;
			return -1;
		}
		try {
			$n = 0;
			while (microtime(true) < $deadline) {   // commits: one per step of 500 entries, one for how far it is
				$r = $this->store->docsBroken((int)$this->config->getAppValue('fundus', 'pdf_sound_last' . self::PDF_SOUND, '0'), 500);
				if ($r['rows'] !== []) {
					$this->readAgain($r['rows'], 'repair');
					$n += count($r['rows']);
				}
				if ($r['seen'] < 500) {
					$this->config->setAppValue('fundus', 'pdf_sound', self::PDF_SOUND);
					$this->config->deleteAppValue('fundus', 'pdf_sound_last' . self::PDF_SOUND);
					return $n;
				}
				$this->config->setAppValue('fundus', 'pdf_sound_last' . self::PDF_SOUND, (string)$r['last']);
			}
			return $n;
		} catch (\Throwable $e) {
			return $this->deadlockStep($e);
		} finally {
			$this->lock->release();
		}
	}

	/** How far that is, 0 … 1. */
	public function placesShare(): float {
		return $this->store->tree()->share();
	}

	/** True when the last fillCompounds()/tidyBlobs() found another worker busy (1.2.6.19). */
	public bool $workerBusy = false;

	/**
	 * A step the database stopped because of a deadlock (another process writing, e.g. a file saved in the
	 * browser) is undone by the database; it is done again next time – no error for the caller (1.2.6.19).
	 */
	private function deadlockStep(\Throwable $e): int {
		if (!DbBusy::is($e)) {
			throw $e;
		}
		$this->logger->info('Fundus: index step stopped by a deadlock, done again next time');
		$this->workerBusy = true;
		return 0;
	}

	public function buildWeights(string $name, string $path, array $ex, bool $isFolder = false): array {
		return self::weigh($this->tokenizer, $name, $path, $ex, $isFolder);
	}

	/** buildWeights() without an Indexer – IndexStore::rewords() needs it, and the Indexer is made of the store. */
	public static function weigh(Tokenizer $tok, string $name, string $path, array $ex, bool $isFolder = false): array {
		$w = [];
		// $body: running text and metadata take the narrower sequence rule (Tokenizer::textCompounds, 1.2.6.16)
		$add = function (string $text, int $factor, int $cap, bool $body = false) use (&$w, $tok): void {
			$seq = $body ? $tok->textCompounds($text) : $tok->nameCompounds($text);
			foreach ($tok->stemCounts($text) + $seq as $stem => $n) {
				$w[$stem] = ($w[$stem] ?? 0) + min($n, $cap) * $factor;
			}
		};
		// Folder names are taken whole ("Projekt v1.2"), file names without their extension.
		$base = $isFolder ? $name : pathinfo($name, PATHINFO_FILENAME);
		// Split camelCase and separators in file names: "FahrtenbuchMax_2026-03" → words.
		$base = preg_replace('/(\p{Ll})(\p{Lu})/u', '$1 $2', $base) ?? $base;
		$add($base . ($isFolder ? '' : ' ' . pathinfo($name, PATHINFO_EXTENSION)), 6, 2);
		$folders = trim(dirname($path), '/.');
		if ($folders !== '') {
			$add(str_replace('/', ' ', $folders), 2, 1);
		}
		if (!empty($ex['title'])) {
			$add((string)$ex['title'], 5, 3);
		}
		// A tag is the user's own filing and counts most (1.2.3.3, Jo: with 8 a clip tagged "Bergtour"
		// fell behind every magazine that has the word a few times in its text – text gives up to 10,
		// a title up to 15)
		if (!empty($ex['tags'])) {
			$add(implode(' ', $ex['tags']), self::TAG_WEIGHT, 1);
		}
		// Headings (Markdown ## …) weigh more than running text, a little less than the title
		if (!empty($ex['headings'])) {
			$add((string)$ex['headings'], 4, 3);
		}
		if ($ex['text'] !== '') {
			$add($ex['text'], 1, 10, true);
		}
		if ($ex['meta'] !== '') {
			$add($ex['meta'], 1, 3, true);
		}
		foreach ($w as $k => $v) {
			$w[$k] = min($v, 1000);
		}
		if (count($w) > self::MAX_STEMS) {
			arsort($w);
			$w = array_slice($w, 0, self::MAX_STEMS, true);
		}
		return $w;
	}
}
