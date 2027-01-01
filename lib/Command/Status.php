<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\Indexer;
use OCA\Fundus\Service\QueueService;
use OCA\Fundus\Service\StatusService;
use OCP\IConfig;
use OCP\IUserManager;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:status [user] — overview of index and optional components.
 * --failed: the files whose contents could not be read, with the reason; --retry: read them again.
 */
class Status extends Command {

	public function __construct(private StatusService $status, private IndexStore $store, private QueueService $queue,
		private IUserManager $users, private IConfig $config, private Indexer $indexer) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:status')
			->setDescription('Show index size, queue and available components')
			->addArgument('user', InputArgument::OPTIONAL, 'Limit counts to one user')
			->addOption('failed', 'f', InputOption::VALUE_NONE, 'List the files whose contents could not be read, with the reason')
			->addOption('retry', null, InputOption::VALUE_NONE, 'With --failed: queue these files to be read again')
			->addOption('space', null, InputOption::VALUE_NONE, 'Where the index space goes: sequence terms, postings per file, stored texts packed (takes minutes)')
			->addOption('types', null, InputOption::VALUE_NONE, 'Document types recognised (invoice, contract …) with their most frequent senders');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$uid = $input->getArgument('user');
		if ($uid !== null && !$this->users->userExists((string)$uid)) {
			$output->writeln('<error>No user "' . $uid . '" in this Nextcloud.</error>');
			return 1;
		}
		if ($input->getOption('failed')) {
			return $this->failed($uid !== null ? (string)$uid : null, (bool)$input->getOption('retry'), $output);
		}
		if ($input->getOption('space')) {
			return $this->space($output);
		}
		if ($input->getOption('types')) {
			return $this->types($output);
		}
		$s = $this->status->status($uid !== null ? (string)$uid : null);
		$yes = fn (bool $b) => $b ? 'yes' : 'NO';
		$output->writeln('Fundus ' . $s['version']);
		$output->writeln('  Files in index:     ' . $s['docs'] . ' (complete: ' . $s['docsComplete'] . ', name only: ' . ($s['docs'] - $s['docsComplete'] - $s['failed']) . ', failed: ' . $s['failed'] . ')');
		$output->writeln('  Word stems:         ' . $this->store->countTerms());
		// space in the database (1.2.6.16, Jo); "free" is space the database keeps for reuse
		$sizes = $this->store->tableSizes();
		if ($sizes !== []) {
			$mb = fn (int $b): string => number_format($b / 1048576, 1) . ' MB';
			$sum = 0;
			$lines = [];
			foreach ($sizes as $name => [$d, $i, $f]) {
				$sum += $d + $i;
				$lines[] = sprintf('    %-17s %10s  (data %s, indexes %s%s)', $name, $mb($d + $i), $mb($d), $mb($i), $f > 0 ? ', free ' . $mb($f) : '');
			}
			$output->writeln('  Database space:     ' . $mb($sum));
			foreach ($lines as $l) {
				$output->writeln($l);
			}
		}
		$output->writeln('  Waiting in queue:   ' . $s['queue']);
		foreach ($uid !== null ? [(string)$uid] : $this->store->owners() as $who) {
			$gone = \OCP\Server::get(\OCA\Fundus\Service\BinderService::class)->goneList($who);
			$output->writeln($gone === [] ? [] : ['  Binders and tabs removed (' . $who . '), newest first:']);
			foreach ($gone as $g) {
				$output->writeln(sprintf('    %s  %s%s  (%s)', date('Y-m-d H:i:s', (int)$g['t']), $g['p'], $g['n'] > 1 ? ' and ' . ($g['n'] - 1) . ' below it' : '', $g['by']));
			}
		}
		// the one-off clean-up of encoded data (1.2.6.18)
		$g = fn (string $k, string $d = '0') => $this->config->getAppValue('fundus', $k, $d);
		$tb = ['step' => $g('blobs_step', ''), 'found' => (int)$g('blobs_found'), 'pruned' => (int)$g('blobs_pruned'),
			'last' => (int)$g('blobs_prune_last'), 'top' => (int)$g('blobs_prune_top')];
		$output->writeln('  Encoded data clean-up: ' . match ($tb['step']) {
			'' => 'waits for the removal of old sequence terms',
			'scan' => 'looking through the texts (' . $tb['found'] . ' to read again so far)',
			'prune' => 'deleting unused terms (' . $tb['pruned'] . ' so far, at ' . ($tb['top'] > 0 ? (int)floor(100 * $tb['last'] / $tb['top']) : 0) . ' %; starts when the word lists are done and the queue is empty)',
			default => 'done (' . $tb['found'] . ' entries read again, ' . $tb['pruned'] . ' unused terms deleted)',
		});
		// document types and senders (1.2.6.37)
		$cl = $this->store->classesLeft(null);
		$output->writeln('  Document types:     ' . (!$this->store->agreed() ? 'kept as they are until you agree to the new recognition – see: occ fundus:compare <user>' : '') . (!$this->store->agreed() ? '' : ($cl > 0 ? 'recognising – ' . number_format($cl) . ' entries left (details: --types)' : 'done (details: --types)')));
		$ln = $this->indexer->linesProgress();
		$output->writeln('  Recipients on PDFs: ' . ($ln === null ? 'done' : 'reading where the names stand – ' . number_format($ln['total'] - $ln['done']) . ' of ' . number_format($ln['total']) . ' PDFs left, newest first'));
		// A few waiting: which ones, since when, and why (origin of the entry)
		if ($s['queue'] > 0 && $s['queue'] <= 20) {
			foreach ($this->queue->waiting($uid !== null ? (string)$uid : null, 20) as $w) {
				$output->writeln('    ' . ($w['stage'] === QueueService::STAGE_NAME ? 'name   ' : 'content') . '  since '
					. $this->localTime($w['created'], $uid !== null ? (string)$uid : $w['user_id'])
					. '  tries ' . $w['attempts'] . '  (' . ($w['origin'] !== '' ? $w['origin'] : '?') . ')  '
					. ($w['path'] !== '' ? ($uid === null ? $w['user_id'] . ': ' : '') . $w['path'] : '#' . $w['file_id'] . ' (gone)'));
			}
		}
		$output->writeln('  Last background run: ' . ($s['lastRun'] ? $this->localTime((int)$s['lastRun'], $uid !== null ? (string)$uid : null) : 'never'));
		// Nextcloud's own cron: how it runs and when it last ran (Fundus runs with it, every 5 min at most)
		$mode = (string)$this->config->getAppValue('core', 'backgroundjobs_mode', 'ajax');
		$lastCron = (int)$this->config->getAppValue('core', 'lastcron', '0');
		$output->writeln('  Nextcloud cron:     ' . $mode . ', last ' . ($lastCron > 0 ? $this->localTime($lastCron, $uid !== null ? (string)$uid : null) : 'never'));
		// Notes and clips read right after saving: the last ones, with what happened
		$log = json_decode((string)$this->config->getAppValue('fundus', 'now_log', '[]'), true);
		$log = array_values(array_filter(is_array($log) ? $log : [], fn ($e) => $uid === null || ($e['u'] ?? '') === $uid));
		if ($log !== []) {
			$output->writeln('  Read right after saving (last ' . min(8, count($log)) . '):');
			foreach (array_slice($log, 0, 8) as $e) {
				$output->writeln('    ' . $this->localTime((int)$e['t'], (string)($e['u'] ?? '')) . '  ' . ($uid === null ? $e['u'] . ': ' : '')
					. $e['p'] . '  —  ' . $e['r'] . (isset($e['s']) && $e['s'] !== null ? sprintf(' (%.1f s)', $e['s']) : ''));
			}
		}
		$output->writeln('  PDF text:           ' . $yes($s['pdf']));
		$output->writeln('  German word forms:  ' . ($s['stemmer'] === 'snowball' ? 'yes (Snowball)' : 'simple fallback'));
		$output->writeln('  English word forms: ' . $yes(!empty($s['stemmerEn'])));
		$output->writeln('  Photo data (EXIF):  ' . $yes($s['exif']));
		$output->writeln('  Office files (zip): ' . $yes($s['zip']));
		// what the server can convert when pictures are embedded in clips
		$gd = function_exists('gd_info') ? gd_info() : [];
		$output->writeln('  Pictures GD:        ' . ($gd === [] ? 'NO' : 'yes (WebP: ' . $yes(!empty($gd['WebP Support'])) . ', AVIF: ' . $yes(!empty($gd['AVIF Support'])) . ')'));
		$im = class_exists(\Imagick::class) ? \Imagick::queryFormats() : null;
		$output->writeln('  Pictures ImageMagick: ' . ($im === null ? 'NO' : 'yes (WebP: ' . $yes(in_array('WEBP', $im, true)) . ', AVIF: ' . $yes(in_array('AVIF', $im, true)) . ', HEIC: ' . $yes(in_array('HEIC', $im, true)) . ')'));
		// video stills (1.2.7.83): made by Fundus' OCR service with the server's ffmpeg
		try {
			$st = \OCP\Server::get(\OCA\Fundus\Service\StillService::class);
			$c = $st->counts();
			$output->writeln('  Video stills:       ' . ($st->available()
				? $c['made'] . ' of ' . $c['videos'] . ' made, ' . $c['none'] . ' without a picture, ' . $c['waiting'] . ' waiting'
				: 'off (needs the Fundus OCR service with ffmpeg – run the installer with ffmpeg on the server)'));
		} catch (\Throwable $e) {
			$output->writeln('  Video stills:       ? (' . $e->getMessage() . ')');
		}
		return 0;
	}

	private function failed(?string $uid, bool $retry, OutputInterface $output): int {
		$rows = $this->store->unreadDocs($uid);
		foreach ($rows as $r) {
			[$why, $msg] = IndexStore::reason($r['status'], $r['note']) ?? ['', ''];
			$output->writeln(($uid === null ? $r['owner'] . ': ' : '') . $r['path'] . '  —  ' . str_replace('{msg}', $msg, $why));
		}
		$output->writeln(count($rows) . ' file(s) not read.');
		if ($retry && $rows !== []) {
			$this->store->setStatusMany(array_column($rows, 'file_id'), IndexStore::STATUS_PENDING);
			$prev = $this->queue->origin;
			$this->queue->origin = 'repair';
			$this->queue->enqueueMany($rows);
			$this->queue->origin = $prev;
			$output->writeln('Queued to be read again (next background run, or now: occ fundus:index).');
		}
		return 0;
	}

	/** A time in the user's (or the server's configured) time zone, with its name – PHP here runs in UTC. */
	private function localTime(int $ts, ?string $uid): string {
		$tz = $uid !== null ? (string)$this->config->getUserValue($uid, 'core', 'timezone', '') : '';
		if ($tz === '') {
			$tz = (string)$this->config->getSystemValue('default_timezone', '');
		}
		try {
			$zone = new \DateTimeZone($tz !== '' ? $tz : 'UTC');
		} catch (\Throwable $e) {
			$zone = new \DateTimeZone('UTC');
		}
		return (new \DateTime('@' . $ts))->setTimezone($zone)->format('Y-m-d H:i:s T');
	}

	/**
	 * Unused space inside the tables (1.2.6.33): after a clean-up MySQL keeps the space of deleted rows. Compared
	 * with the bytes per posting right after the last fundus:optimize; before the first one only a hint.
	 */
	private function optimizeHint(OutputInterface $output, float $per, int $posts, int $postSize, callable $mb): void {
		$base = (float)$this->config->getAppValue('fundus', 'optimize_bpp', '0');
		$cmd = 'occ fundus:optimize gives it back';
		if ($this->config->getAppValue('fundus', 'optimize_due', '') === '1') {
			$output->writeln('  a clean-up left unused space inside the tables – ' . $cmd . ' (Fundus does it by itself at night, 2–5 h)');
		} elseif ($base > 0 && $per > $base * 1.15) {
			$output->writeln(sprintf('  ≈ %s unused inside fundus_post (%d bytes per posting, %d after the last optimize) – %s',
				$mb(max(0, $postSize - $base * $posts)), (int)round($per), (int)round($base), $cmd));
		} elseif ($base <= 0) {
			$output->writeln('  occ fundus:optimize has never run – after a large clean-up it gives back the unused space inside the tables');
		}
	}

	/** occ fundus:status --types (1.2.6.37): how many entries of each type, and from whom. */
	private function types(OutputInterface $output): int {
		$left = $this->store->classesLeft(null);
		if ($left > 0) {
			$output->writeln('Still recognising: ' . number_format($left) . ' entries left – the numbers grow until it is done.');
		}
		$rules = \OCA\Fundus\Service\DocRules::current();
		$sum = $this->store->classSummary(10);
		$output->writeln('Document types:');
		foreach ($sum as $key => $o) {
			$name = (string)$key === '' ? '(sender only)' : \OCA\Fundus\Service\DocRules::label($rules, 'types', (string)$key)[0];
			$this->typeLine($output, $name, $o);
		}
		return 0;
	}

	/** One type with its count and its most frequent senders. */
	private function typeLine(OutputInterface $output, string $name, array $o): void {
		$output->writeln(sprintf('  %-22s %9s', $name, number_format($o['n'])));
		$parts = [];
		foreach ($o['senders'] as $sender => $n) {
			$parts[] = $sender . ' ' . number_format($n);
		}
		if ($parts !== []) {
			$output->writeln('      ' . implode(', ', $parts));
		}
	}

	/** occ fundus:status --space (1.2.6.22): where the index space goes, part by part as it is measured. */
	private function space(OutputInterface $output): int {
		$mb = fn (float $b): string => number_format($b / 1048576, 0) . ' MB';
		$num = fn (int $n): string => number_format($n);
		$sizes = $this->store->tableSizes();
		$size = fn (string $t): int => isset($sizes[$t]) ? $sizes[$t][0] + $sizes[$t][1] : 0;
		$rows = $this->store->countTerms();
		$output->writeln('Fundus index space – measuring (several minutes) …');
		// memory first (1.2.6.26, Jo)
		$m = $this->store->memoryInfo();
		$gb = fn (?int $b): string => $b === null ? '?' : number_format($b / 1073741824, 1) . ' GB';
		$output->writeln(sprintf('Memory: server %s usable (installed a little more – the system keeps some), available %s, swap used %s', $gb($m['ram']), $gb($m['available']),
			$m['swap'] !== null && $m['swapFree'] !== null ? $gb($m['swap'] - $m['swapFree']) : '?'));
		if ($m['pool'] !== null) {
			$output->writeln(sprintf('  MySQL memory for tables (buffer pool): %s%s – holding data %s, free %s', $gb($m['pool']),
				$m['ram'] ? sprintf(' (%d %% of the server)', (int)round(100 * $m['pool'] / $m['ram'])) : '', $gb($m['poolData']), $gb($m['poolFree'])));
			if ($m['requests']) {
				$output->writeln(sprintf('  reads from memory: %.2f %% of %s since MySQL started %s ago (the rest from disk)',
					100 * (1 - ($m['reads'] ?? 0) / $m['requests']), $num($m['requests']),
					$m['uptime'] !== null ? ($m['uptime'] >= 86400 ? round($m['uptime'] / 86400, 1) . ' days' : round($m['uptime'] / 3600, 1) . ' hours') : '?'));
			}
			$fundus = $size('fundus_post') + $size('fundus_terms') + $size('fundus_docs');
			$output->writeln(sprintf('  Fundus tables %s – the buffer pool is shared with all of Nextcloud', $gb($fundus)));
		} else {
			$output->writeln('  MySQL memory for tables: not readable (no MySQL/MariaDB, or no right to read its status)');
		}
		foreach (['fundus_post', 'fundus_docs', 'fundus_terms'] as $t) {
			$output->writeln(sprintf('  %-13s %s', $t, $mb($size($t))));
		}
		$seqPosts = 0;
		$seqTerms = 0;
		$perPost = 0.0;
		$this->store->spaceReport(function (string $name, array $d, float $secs) use ($output, $mb, $num, $size, $rows, &$seqPosts, &$seqTerms, &$perPost): void {
			if ($name === 'sequences') {
				$output->writeln(sprintf('Sequence terms (1.2.6.9): %s of %s terms, %s postings  [%.0f s]', $num($d['terms']), $num($rows), $num($d['posts']), $secs));
				$output->writeln(sprintf('  ≈ %s of fundus_terms (by share of rows)', $mb($rows > 0 ? $size('fundus_terms') * $d['terms'] / $rows : 0)));
				$seqPosts = $d['posts'];
				$seqTerms = $d['terms'];
			} elseif ($name === 'postings') {
				$per = $d['total'] > 0 ? $size('fundus_post') / $d['total'] : 0;
				$perPost = $per;
				$output->writeln(sprintf('Postings: %s for %s files, ≈ %d bytes each  [%.0f s]', $num($d['total']), $num($d['entries']), $per, $secs));
				$output->writeln(sprintf('  of these sequence terms: ≈ %s', $mb($per * $seqPosts)));
				foreach ($d['buckets'] as $k => [$files, $posts]) {
					$output->writeln(sprintf('  %-12s postings per file: %8s files, %11s postings ≈ %s', $k, $num($files), $num($posts), $mb($per * $posts)));
				}
				foreach ($d['over'] as $cap => $cut) {
					$output->writeln(sprintf('  at most %s postings per file would save %s postings ≈ %s', $num($cap), $num($cut), $mb($per * $cut)));
				}
				$this->optimizeHint($output, $per, $d['total'], $size('fundus_post'), $mb);
			} else {
				$output->writeln(sprintf('Stored texts: %s files, %s of text  [%.0f s]', $num($d['entries']), $mb($d['bytes']), $secs));
				$output->writeln(sprintf('  packed (sample of %s files): %d %% of the size – would save ≈ %s', $num($d['sample']), (int)round(100 * $d['ratio']), $mb($d['bytes'] * (1 - $d['ratio']))));
			}
		});
		// 4. which kinds of sequences (1.2.6.24) – on a sample, shares projected onto the figures of part 1
		$t0 = microtime(true);
		$s = $this->indexer->sequenceSample();
		$termsPerRow = $rows > 0 ? $size('fundus_terms') / $rows : 0;
		$output->writeln(sprintf('Kinds of sequences (sample of %s files, %s sequence postings)  [%.0f s]', $num($s['entries']), $num($s['posts']), microtime(true) - $t0));
		if ($s['posts'] === 0) {
			return 0;
		}
		$distinct = array_sum(array_column($s['kinds'], 1));
		$output->writeln('  kind                          postings     ≈ MB   terms     ≈ MB   examples');
		foreach ($s['kinds'] as $k => [$p, $t]) {
			$sp = $p / $s['posts'];
			$st = $distinct > 0 ? $t / $distinct : 0;
			$output->writeln(sprintf('  %-28s %5.1f %%  %7s  %5.1f %%  %7s   %s', $k, 100 * $sp, $mb($sp * $seqPosts * $perPost), 100 * $st,
				$mb($st * $seqTerms * $termsPerRow), implode('  ', $s['examples'][$k] ?? [])));
		}
		$output->writeln(sprintf('  from name/path/title/tags: %.1f %%, from the text: %.1f %%', 100 * $s['origin']['name'] / $s['posts'], 100 * $s['origin']['text'] / $s['posts']));
		return 0;
	}
}
