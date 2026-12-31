<?php

declare(strict_types=1);

namespace OCA\Fundus\Listener;

use OCA\Fundus\Service\ExcludeService;
use OCA\Fundus\Service\Indexer;
use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\QueueService;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Files\Events\Node\AbstractNodesEvent;
use OCP\Files\Events\Node\BeforeNodeDeletedEvent;
use OCP\Files\Events\Node\NodeCopiedEvent;
use OCP\Files\Events\Node\NodeCreatedEvent;
use OCP\Files\Events\Node\NodeRenamedEvent;
use OCP\Files\Events\Node\NodeWrittenEvent;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\Node;
use Psr\Log\LoggerInterface;

/**
 * Keeps the queue up to date. Only notes what changed — the actual reading
 * happens later in the background, so uploads stay fast. The NAME of a new file or folder goes into the index right after the answer
 * (1.3.6.47, Jo: files synchronised from the computer were not found): whoever looks for what he has just saved finds it.
 *
 * @template-implements IEventListener<Event>
 */
class FileEventListener implements IEventListener {

	/** Set while "Collect" writes a clip: it indexes the clip itself right after (and times it). */
	public static bool $indexLater = false;

	public function __construct(
		private QueueService $queue,
		private IndexStore $store,
		private LoggerInterface $logger,
		private ExcludeService $excludes,
		private Indexer $indexer,
	) {
	}

	public function handle(Event $event): void {
		try {
			// Any change (also not yet indexed, e.g. a folder's contents): open lists refresh
			$this->store->markChanged();
			if ($event instanceof NodeCreatedEvent || $event instanceof NodeWrittenEvent) {
				$this->queueNode($event->getNode());
			} elseif ($event instanceof NodeCopiedEvent
				|| ($event instanceof AbstractNodesEvent && str_ends_with(get_class($event), '\\NodeRestoredEvent'))) {
				// A copy, or back from the trash bin: the file – or the folder with everything in it – anew
				$node = $event->getTarget();
				$uid = $this->userOf($node);
				if ($node instanceof Folder && $uid !== null) {
					$this->queue->origin = 'event-restore';
					$this->queue->enqueueFolder($uid, $node);
				}
				$this->queueNode($node);
			} elseif ($event instanceof NodeRenamedEvent) {
				// moved or renamed: the new place at once (the list shows it there and it opens), then read again
				$target = $event->getTarget();
				$uid = $this->userOf($target);
				if ($uid !== null) {
					try {
						$this->indexer->recordMove($target, $uid);
					} catch (\Throwable $e) {
						$this->logger->warning('Fundus: could not take over the new place', ['exception' => $e]);
					}
				}
				$this->queueNode($target);
			} elseif ($event instanceof BeforeNodeDeletedEvent) {
				$node = $event->getNode();
				if ($node instanceof Folder) {
					$this->store->removeDoc((int)$node->getId());
					// Children are cleaned up by the worker when their ids no longer resolve.
					$uid = $this->userOf($node);
					if ($uid !== null) {
						$this->queue->origin = 'event-delete';
						$this->queue->enqueueFolder($uid, $node);
					}
					return;
				}
				$id = (int)$node->getId();
				if ($id > 0) {
					$this->queue->dequeue($id);
					$this->store->removeDoc($id);
				}
			}
		} catch (\Throwable $e) {
			// Never break a file operation because of the index.
			$this->logger->warning('Fundus: could not queue file change', ['exception' => $e]);
		}
	}

	private function queueNode(Node $node): void {
		$uid = $this->userOf($node);
		if ($uid === null) {
			return;
		}
		$id = (int)$node->getId();
		if ($id <= 0) {
			return;
		}
		$rel = substr($node->getPath(), strlen('/' . $uid . '/files'));
		if ($this->excludes->isExcluded($uid, $rel)) {
			if ($node instanceof File && preg_match('/\.(md|markdown|txt)$/i', $node->getName())) {
				$this->indexer->noteNow($uid, $node, 'skipped: excluded (exclude list)');
			}
			// Renamed into an excluded name (e.g. "~$Brief.docx"): drop an old entry too.
			$this->store->removeDoc($id);
			$this->queue->dequeue($id);
			return;
		}
		$this->queue->origin = 'event';
		$this->queue->enqueue($uid, $id);
		$this->indexNow($node, $uid);
	}

	/**
	 * Markdown and plain text (clips, notes) are read right after the response, so they show in
	 * Fundus within seconds instead of after the next background run. Everything else – PDF, Office,
	 * scripts and installers (.sh …), big files – stays with the background run.
	 */
	private const NOW_MAX_BYTES = 5 * 1024 * 1024;

	// Markdown has no limit here: pictures pasted into a note sit in the file (base64) and are
	// dropped while reading, and reading stops after TextExtractor::MAX_CHARS of text – a 40 MB
	// note takes 0.2 s. It happens after the response; the save does not wait for it. Beyond the
	// extractor's own limit (500 MB) the file gets its name and folders only.

	private function indexNow(Node $node, string $uid): void {
		if (self::$indexLater) {
			return;   // "Collect" reads its clip itself
		}
		if (!$node instanceof File || !preg_match('/\.(md|markdown|txt)$/i', $node->getName())) {
			$this->indexer->nameAfterResponse($node, $uid);
			return;
		}
		try {
			$name = $node->getName();
			$size = (int)$node->getSize();
			if (!preg_match('/\.(md|markdown)$/i', $name) && $size > self::NOW_MAX_BYTES) {
				$this->indexer->noteNow($uid, $node, sprintf('skipped: %.1f MB, the background run reads it', $size / 1048576));
				$this->indexer->nameAfterResponse($node, $uid);
				return;
			}
			$this->indexer->indexAfterResponse($node, $uid);
		} catch (\Throwable $e) {
			// stays in the queue for the background run
			try {
				$this->indexer->noteNow($uid, $node, 'skipped: ' . $e->getMessage());
			} catch (\Throwable $e2) {
				// only for the overview
			}
		}
	}

	/** User from a path like "/alice/files/…"; null for app data, trash, versions. */
	private function userOf(Node $node): ?string {
		$parts = explode('/', ltrim($node->getPath(), '/'), 3);
		if (count($parts) < 2 || $parts[1] !== 'files' || $parts[0] === '') {
			return null;
		}
		return $parts[0];
	}
}
