<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\QueueService;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/** occ fundus:scan --all | <user>... — queue files for (re)indexing. */
class Scan extends Command {

	public function __construct(private QueueService $queue) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:scan')
			->setDescription('Queue all files of the given users (or --all) for indexing')
			->addArgument('user', InputArgument::OPTIONAL | InputArgument::IS_ARRAY, 'User IDs')
			->addOption('all', null, InputOption::VALUE_NONE, 'Queue the files of all users')
			->addOption('since', null, InputOption::VALUE_REQUIRED, 'Only files written since this unix time (e.g. during an update)')
			->addOption('missing', null, InputOption::VALUE_NONE, 'Only files that have no index entry yet')
			->addOption('check', null, InputOption::VALUE_NONE, 'Also queue index entries whose file was deleted, moved or renamed');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$users = (array)$input->getArgument('user');
		$sinceOpt = $input->getOption('since');
		$since = null;
		if ($sinceOpt !== null) {
			if (!preg_match('/^\d+$/', (string)$sinceOpt)) {
				$output->writeln('<error>--since needs a unix time (seconds).</error>');
				return 1;
			}
			$since = (int)$sinceOpt;
		}
		$this->queue->origin = $since !== null ? 'occ-since' : 'occ';
		$what = $since !== null ? 'changed since ' . date('Y-m-d H:i:s', $since) : '';
		if ($input->getOption('all')) {
			$n = $this->queue->enqueueAllUsers($since);
			$output->writeln(trim("Queued $n files $what") . ' (all users).');
		} elseif ($users !== []) {
			foreach ($users as $uid) {   // commits: one per user and part
				$n = $this->queue->enqueueUser((string)$uid, $since, (bool)$input->getOption('missing'));
				$output->writeln(trim("Queued $n files $what") . " ($uid).");
			}
		} elseif (!$input->getOption('check')) {
			$output->writeln('<error>Give user IDs, --all or --check.</error>');
			return 1;
		}
		if ($input->getOption('check')) {
			$n = $this->queue->checkIndex();
			$output->writeln("Index check: $n entries deleted, moved or renamed – queued.");
		}
		$output->writeln('Run "occ fundus:index" to process them now, or wait for cron.');
		return 0;
	}
}
