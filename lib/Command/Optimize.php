<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\Indexer;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:optimize (1.2.6.33, Jo) — rewrites Fundus' tables without the space deleted rows left behind:
 * after a clean-up MySQL keeps it inside the tables (and their pages in memory). Shows the sizes before and
 * after. MySQL/MariaDB rebuild online (Fundus keeps working); PostgreSQL locks each table meanwhile.
 */
class Optimize extends Command {

	public function __construct(private Indexer $indexer, private IndexStore $store) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:optimize')
			->setDescription('Give back the space deleted entries left inside Fundus\' database tables (takes minutes)');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$mb = fn (int $b): string => number_format($b / 1048576, 0) . ' MB';
		$total = fn (array $s, string $t): int => isset($s[$t]) ? $s[$t][0] + $s[$t][1] : 0;
		$before = $this->store->tableSizes();
		$output->writeln('Rewriting Fundus\' tables without unused space – this takes a while (minutes for large tables) …');
		while (true) {   // commits: one per table
			$ok = $this->indexer->optimize(function (string $t, float $secs, string $err) use ($output, $mb, $total, $before): void {
				$output->writeln($err !== ''
					? sprintf('  %-13s <error>failed: %s</error>', $t, $err)
					: sprintf('  %-13s done in %s%s', $t, $secs >= 60 ? round($secs / 60, 1) . ' min' : round($secs) . ' s',
						isset($before[$t]) ? ' (was ' . $mb($total($before, $t)) . ')' : ''));
			});
			if ($ok) {
				break;
			}
			$output->writeln('  waiting – the background job is busy; going on when it pauses …');
			sleep(15);
		}
		$after = $this->store->tableSizes();
		if ($after === []) {
			$output->writeln('Sizes: not readable for this database.');
			return 0;
		}
		$sumB = 0;
		$sumA = 0;
		foreach (IndexStore::OPTIMIZE_TABLES as $t) {
			$sumB += $total($before, $t);
			$sumA += $total($after, $t);
			$output->writeln(sprintf('%-13s %9s → %9s', $t, $mb($total($before, $t)), $mb($total($after, $t))));
		}
		$output->writeln(sprintf('Together     %9s → %9s  (%s given back)', $mb($sumB), $mb($sumA), $mb(max(0, $sumB - $sumA))));
		return 0;
	}
}
