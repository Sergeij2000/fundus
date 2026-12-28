<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\MailService;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:mail [user] [--minutes=N] (1.1.1.120): the mail accounts and how far indexing is;
 * with --minutes new mails are indexed now (otherwise the background job does it every 5 minutes).
 */
class Mail extends Command {
	public function __construct(private MailService $mail) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:mail')
			->setDescription('Show the mail accounts and index their new mails now (with --minutes)')
			->addArgument('user', InputArgument::OPTIONAL, 'User ID (default: all users)')
			->addOption('minutes', 'm', InputOption::VALUE_REQUIRED, 'Index for at most this many minutes', '0');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		if (!$this->mail->allowed()) {
			$output->writeln('<error>Mail accounts are switched off (Administration settings → Fundus).</error>');
			return 1;
		}
		$uid = $input->getArgument('user');
		$min = (float)$input->getOption('minutes');
		if ($min > 0) {
			$t = microtime(true);
			// the background job may be reading mails right now: wait for it, then go on (1.2.7.100)
			for ($until = time() + 600, $said = false; ($n = $this->mail->run(microtime(true) + $min * 60, $uid !== null ? (string)$uid : null)) < 0; sleep(5)) {
				if (time() >= $until) {
					$output->writeln('<error>Another run is reading mails already (occ fundus:mail in another window?) – let it finish, or stop it first.</error>');
					return 1;
				}
				if (!$said) {
					$output->writeln('The background job is reading mails right now – waiting until it is done …');
					$said = true;
				}
			}
			if ($this->mail->lostFound > 0) {
				$output->writeln(sprintf('%d mails counted as indexed but were not in the index – they are read again.', $this->mail->lostFound));
			}
			$output->writeln(sprintf('Indexed %d mails in %d s.', $n, (int)(microtime(true) - $t)));
		}
		foreach ($this->mail->allAccounts($uid !== null ? (string)$uid : null) as $a) {
			$output->writeln(sprintf('%s · %s (%s@%s:%d) · %d of %d mails%s%s', $a['user'], $a['label'], $a['username'], $a['host'], $a['port'],
				$a['done'], $a['total'], $a['enabled'] ? '' : ' · off', $a['error'] ? ' · ERROR ' . $a['error'] : ''));
		}
		// the PDF attachments of mails indexed before 1.2.6.46 (1.2.6.47, Jo: nothing to be seen happening)
		$s = $this->mail->attachmentState($uid !== null ? (string)$uid : null);
		$output->writeln($s['finished'] ? 'Mail attachments: all read.'
			: sprintf('Mail attachments: %d of %d mails with attachments read%s – the mail job goes on every 5 minutes after the new mails, or now with --minutes.',
				$s['done'], $s['total'], $s['last'] === 0 ? ' (not started yet)' : ''));
		if ($s['error'] !== '') {
			$output->writeln('<comment>Mail attachments, last error: ' . $s['error'] . '</comment>');
		}
		return 0;
	}
}
