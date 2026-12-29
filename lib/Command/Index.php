<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\Indexer;
use OCA\Fundus\Service\QueueService;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:index – works through the queue now, in one go, instead of 4 minutes every
 * 5 minutes by cron. If a cron run is busy, it waits for it and then takes over.
 *
 * Every 100 files one line: pace and the slowest file of those 100 (with its kind), so it is
 * measured where the time goes. With -v one line per file.
 */
class Index extends Command {

	public function __construct(private Indexer $indexer, private QueueService $queue) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:index')
			->setDescription('Process the indexing queue now instead of waiting for cron')
			->addOption('minutes', 'm', InputOption::VALUE_REQUIRED, 'Stop after this many minutes (0 = until the queue is empty)', '0')
			->addOption('wait', 'w', InputOption::VALUE_REQUIRED, 'Wait this many minutes for a running cron run to finish', '10');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$minutes = max(0, (int)$input->getOption('minutes'));
		$start0 = microtime(true);
		$waitUntil = microtime(true) + max(0, (int)$input->getOption('wait')) * 60;
		if ($this->indexer->ensureFullScan()) {
			$output->writeln('First run (or new index format): all files queued.');
		}
		// word lists for "best match" (1.1.0.50) for what was read before: made here at once
		$wl = 0;
		$wlStart = microtime(true);
		while (($n = $this->indexer->fillWordLists(microtime(true) + 30)) !== null && ($n > 0 || $this->indexer->workerBusy)) {   // commits: one per step, the steps are the indexer's
			if ($this->indexer->workerBusy) {   // the background job is at it: wait, do not collide (1.2.7.100)
				$output->writeln('    waiting – the background job is busy; going on when it pauses …');
				sleep(15);
				if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
					break;
				}
				continue;
			}
			$wl += $n;
			$output->writeln(sprintf('  word lists made: %d', $wl));
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($wl > 0) {
			$output->writeln(sprintf('Word lists: %d entries in %.0f s.', $wl, microtime(true) - $wlStart));
		}
		// sequence terms ("v1_2_6_6", 1.2.6.9) for what was read before
		$sq = 0;
		$sqStart = microtime(true);
		// each step of 500 with where its time went (1.2.6.15, measuring aid)
		$stepLine = function (array $t) use ($output): void {
			if (!empty($t['purge'])) {   // 1.2.6.16: the old sequence terms going
				// 1.2.6.17: where it stands (Jo: "0 of 5000 terms looked at" read as if nothing was looked at)
				$output->writeln(sprintf('    removing old sequence terms: up to term %s of %s (%d %%) – %d of these %d removed, %d postings, %.1f s',
					number_format($t['last']), number_format($t['top']), $t['top'] > 0 ? (int)floor(100 * $t['last'] / $t['top']) : 100,
					$t['terms'], $t['seen'], $t['posts'], $t['secs']));
				return;
			}
			$output->writeln(sprintf('    step: %d entries, %d KB text, %d terms (%d new), %d postings – select %.1f s, texts %.1f s, '
				. 'weigh %.1f s, lookup %.1f s, insert terms %.1f s, insert postings %.1f s, commit %.1f s',
				$t['rows'], $t['kb'], $t['terms'], $t['new'], $t['posts'], $t['select'], $t['texts'], $t['weigh'], $t['lookup'],
				$t['insert_terms'], $t['insert_posts'], $t['commit']));
			if ($t['new'] > 20000) {   // 1.2.6.20: name the entries that give the most terms
				foreach ($t['heavy'] as [$n, $path]) {
					$output->writeln(sprintf('      %6d terms  %s', $n, $path));
				}
			}
		};
		$waitLine = function () use ($output): void {   // 1.2.6.19: another worker is busy – wait, do not collide
			$output->writeln('    waiting – the background job is busy (reading files); going on when it pauses …');
			sleep(15);
		};
		while (($n = $this->indexer->fillCompounds(microtime(true) + 30, $stepLine)) !== null   // commits: one per step, the steps are the indexer's
			&& ($n !== 0 || $this->indexer->compoundsPurging() || $this->indexer->workerBusy)) {
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
				if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
					break;
				}
				continue;
			}
			$sq += $n;
			if ($n > 0) {   // nothing added while the old ones are being removed (1.2.6.17)
				$output->writeln(sprintf('  sequence terms added: %d entries', $sq));
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($sq > 0) {
			$output->writeln(sprintf('Sequence terms: %d entries in %.0f s.', $sq, microtime(true) - $sqStart));
		}
		// encoded data out of the index, once (1.2.6.18)
		$blobLine = function (array $t) use ($output): void {
			if ($t['step'] === 'scan') {
				$output->writeln(sprintf('    encoded data: %d entries looked at (up to id %d), %d to read again – %.1f s',
					$t['seen'], $t['last'], $t['found'], $t['secs']));
			} else {
				$output->writeln(sprintf('    unused terms: up to term %s of %s (%d %%), %d deleted – %.1f s', number_format($t['last']),
					number_format($t['top']), $t['top'] > 0 ? (int)floor(100 * $t['last'] / $t['top']) : 100, $t['deleted'], $t['secs']));
			}
		};
		while ($this->indexer->tidyBlobs(microtime(true) + 30, $blobLine)) {   // commits: one per step, the steps are the indexer's
			if ($this->indexer->workerBusy) {
				$waitLine();
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		// words set in the properties (1.3.5.3), once
		$hw = 0;
		while (($n = $this->indexer->fillHandWords(microtime(true) + 30)) !== null) {   // commits: one per step, the steps are the indexer's
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
			} else {
				$hw += $n;
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($hw > 0) {
			$output->writeln(sprintf('Words set by hand: %d entries mended.', $hw));
		}
		// folders of somebody else's account out of the binders taken over from a template (1.3.5.8), once
		if (($n = $this->indexer->tidyTemplateFolders()) > 0) {
			$output->writeln(sprintf('Templates: folders of other accounts taken out of %d binders.', $n));
		}
		// every entry's place in the folder tree (1.3.5.7), once
		$pl = 0;   // said from the start and every few seconds (1.3.5.8, Jo: "nothing happens, no output")
		while (($n = $this->indexer->fillPlaces(microtime(true) + 5)) !== null) {   // commits: one per step, the steps are the indexer's
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
			} else {
				$pl += $n;
				$output->writeln(sprintf('  folder tree: %d entries placed (%d %%)', $pl, (int)floor(100 * $this->indexer->placesShare())));
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($pl > 0) {
			$output->writeln(sprintf('Folder tree: %d entries placed.', $pl));
		}
		// PDFs whose stored text is nonsense (1.3.6.20; here since 1.3.6.21), once: on the list again, and read below in the same run
		$br = 0;
		while (($n = $this->indexer->rereadBroken(microtime(true) + 5)) !== null) {   // commits: one per step, the steps are the indexer's
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
			} else {
				$br += $n;
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($br > 0) {
			$output->writeln(sprintf('PDFs with a damaged text: %d are read again.', $br));
		}
		// the year of each document by the date on it (1.3.6.16), once
		$dl = 0;
		while (($n = $this->indexer->redatePlaces(microtime(true) + 5)) !== null) {   // commits: one per step, the steps are the indexer's
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
			} else {
				$dl += $n;
				$output->writeln(sprintf('  dates on the documents: %d entries looked at', $dl));
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		// pictures whose type Nextcloud does not know: photos in the filing (1.3.5.10), once
		if (($n = $this->indexer->tidyPicturePlaces()) > 0) {
			$output->writeln(sprintf('Filing: %d pictures recognised by their names.', $n));
		}
		// document types and senders (1.2.6.37)
		$cl = 0;
		$clStart = microtime(true);
		while (($n = $this->indexer->fillClasses(microtime(true) + 30)) !== null) {   // commits: one per step, the steps are the indexer's
			if ($n < 0 || $this->indexer->workerBusy) {
				$waitLine();
			} else {
				$cl += $n;
				$output->writeln(sprintf('  document types recognised: %d entries', $cl));
			}
			if ($minutes > 0 && microtime(true) - $start0 > $minutes * 60) {
				break;
			}
		}
		if ($cl > 0) {
			$output->writeln(sprintf('Document types: %d entries in %.0f s.', $cl, microtime(true) - $clStart));
		}
		$output->writeln(sprintf('Queue: %d files (names: %d, contents: %d).', $this->queue->count(),
			$this->queue->count(null, QueueService::STAGE_NAME), $this->queue->count(null, QueueService::STAGE_CONTENT)));

		$verbose = $output->isVerbose();
		$start = microtime(true);
		$block = ['n' => 0, 't' => microtime(true), 'slow' => 0.0, 'slowPath' => '', 'slowKind' => '', 'kinds' => [], 'results' => [], 'find' => 0.0, 'read' => 0.0, 'save' => 0.0, 'c0' => $this->indexer->commitSeconds, 's0' => $this->indexer->storeTiming()];
		$total = 0;
		$names = 0;
		$report = function (int $n, int $fileId, string $result) use ($output, $verbose, &$block, &$total, &$names) {
			if (str_starts_with($result, 'names: ')) {
				$names += (int)substr($result, 7);
				if ($verbose || $names % 5000 < (int)substr($result, 7)) {
					$output->writeln(sprintf('  names recorded: %d', $names));
				}
				return;
			}
			$total++;
			$ix = $this->indexer;
			$kind = $ix->lastKind !== '' ? $ix->lastKind : '-';
			if ($verbose) {
				$ph = $ix->phase;
				$output->writeln(sprintf('%7d  %6.2f s  (find %.2f · read %.2f · save %.2f)  %-7s %-10s %s', $total, $ix->lastSeconds,
					$ph['find'], $ph['read'], $ph['save'], $kind, $result, $ix->lastPath ?: '#' . $fileId));
			}
			$block['n']++;
			foreach (['find', 'read', 'save'] as $k) {
				$block[$k] += $ix->phase[$k];
			}
			$block['kinds'][$kind] = ($block['kinds'][$kind] ?? 0) + 1;
			$block['results'][$result] = ($block['results'][$result] ?? 0) + 1;
			if ($ix->lastSeconds > $block['slow']) {
				$block['slow'] = $ix->lastSeconds;
				$block['slowPath'] = $ix->lastPath ?: '#' . $fileId;
				$block['slowKind'] = $kind;
			}
			if ($block['n'] >= 100) {
				$secs = max(0.001, microtime(true) - $block['t']);
				arsort($block['kinds']);
				$output->writeln(sprintf('%7d done · %.0f files/min · time: find %.0f s, read %.0f s, save %.0f s [%s], commit %.0f s · slowest %.1f s (%s) %s · kinds: %s · results: %s',
					$total, $block['n'] * 60 / $secs, $block['find'], $block['read'], $block['save'], self::split($ix->storeTiming(), $block['s0']), $ix->commitSeconds - $block['c0'], $block['slow'], $block['slowKind'], $block['slowPath'],
					self::tally($block['kinds']), self::tally($block['results'])));
				$block = ['n' => 0, 't' => microtime(true), 'slow' => 0.0, 'slowPath' => '', 'slowKind' => '', 'kinds' => [], 'results' => [], 'find' => 0.0, 'read' => 0.0, 'save' => 0.0, 'c0' => $ix->commitSeconds, 's0' => $ix->storeTiming()];
			}
		};

		$waited = false;
		while (true) {   // commits: one per step, the steps are the indexer's
			// The minutes count from the moment this run gets to work, not while it waits.
			$deadline = $minutes > 0 ? microtime(true) + $minutes * 60 : PHP_FLOAT_MAX;
			$done = $this->indexer->processQueue($deadline, $report);
			if ($done >= 0) {
				break;
			}
			if (microtime(true) > $waitUntil) {
				$output->writeln('Another indexer is still running – try again later.');
				return 0;
			}
			if (!$waited) {
				$output->writeln('A cron run is indexing right now – waiting until it is done …');
				$waited = true;
			}
			sleep(10);
		}
		$output->writeln(sprintf('Processed %d files in %.0f s. Left in queue: %d.', $total + $names, microtime(true) - $start, $this->queue->count()));
		return 0;
	}

	/** Where saving spent its time since $before: "terms 3 s, delete 40 s, doc 2 s, postings 38 s". */
	private static function split(array $now, array $before): string {
		$parts = [];
		foreach ($now as $k => $v) {
			$parts[] = sprintf('%s %.0f s', $k, $v - ($before[$k] ?? 0));
		}
		return implode(', ', $parts);
	}

	private static function tally(array $counts): string {
		$parts = [];
		foreach ($counts as $k => $v) {
			$parts[] = $k . ' ' . $v;
		}
		return implode(', ', $parts);
	}
}
