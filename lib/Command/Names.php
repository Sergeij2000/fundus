<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\Misread;
use OCA\Fundus\Service\PaperLines;
use OCA\Fundus\Service\SenderMarks;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:names (1.3.6.36) – how often Fundus finds for whom and from whom a PDF is, and where on the sheet. Numbers only, no names and no
 * paths, so the output can be passed on. Only --misread names names: the senders put together because a scan was read wrongly (1.3.6.62).
 * --marks: how many senders the marks on the papers would tell (SenderMarks, 1.3.6.73).
 */
class Names extends Command {
	public function __construct(private PaperLines $lines, private Misread $misread, private IndexStore $store, private SenderMarks $marks) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:names')->setDescription('How often recipient and sender of PDFs are found, in numbers only (no names)')
			->addOption('misread', null, InputOption::VALUE_NONE, 'List the senders read wrongly from scans and the name each counts as')
			->addOption('marks', null, InputOption::VALUE_NONE, 'Measure how many senders could be told by web address, tax number, IBAN or phone number. Only reads, only numbers; takes some minutes');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		if ($input->getOption('misread')) {
			foreach ($this->store->owners() as $uid) {
				$all = $this->misread->of($uid);
				$output->writeln($uid . ': ' . ($all === [] ? 'none' : count($all)), OutputInterface::OUTPUT_RAW);
				$by = [];
				foreach ($all as $read => [$right, $what]) {
					$by[$right][] = '    ' . $read . '  (same ' . (['iban' => 'IBAN', 'phone' => 'phone number', 'tax' => 'tax number'][$what] ?? 'web address') . ')';
				}
				foreach ($by as $right => $lines) {
					$output->writeln(['', '  ' . $right, ...$lines], OutputInterface::OUTPUT_RAW);
				}
			}
			return 0;
		}
		if ($input->getOption('marks')) {
			foreach ($this->store->owners() as $i => $uid) {
				foreach (['Documents' => false, 'Mails' => true] as $what => $mails) {
					$n = SenderMarks::measure($this->marks->papers($uid, $mails));
					if ($n['all'] === 0) {
						continue;
					}
					$say = fn (string $t, int $v, int $all) => $output->writeln(sprintf('  %-58s %8d  %3d %%', $t, $v, (int)round(100 * $v / max(1, $all))));
					$output->writeln(['', sprintf('User %d · %s: %d · different senders today: %d', $i + 1, $what, $n['all'], $n['senders'])]);
					$say('with a sender today', $n['named'], $n['all']);
					$say('bearing a mark (web, tax number, IBAN, phone)', $n['marked'], $n['all']);
					$say('SENDER TOLD BY THE MARKS, without anybody\'s help', $n['told'], $n['all']);
					$say('  the same as today', $n['same'], $n['told']);
					$say('  another one than today', $n['other'], $n['told']);
					$say('  none today, told now', $n['new'], $n['told']);
					$say('with marks that stand on no other document', $n['alone'], $n['all']);
					$say('told by web address', $n['by_web'], $n['told']);
					$say('told by tax number', $n['by_tax'], $n['told']);
					$say('told by IBAN', $n['by_iban'], $n['told']);
					$say('told by phone number', $n['by_phone'], $n['told']);
				}
			}
			return 0;
		}
		$n = $this->lines->stats();
		$of = max(1, $n['read'] - $n['bare']);
		$say = fn (string $what, int $v, int $all) => $output->writeln(sprintf('  %-46s %8d  %3d %%', $what, $v, (int)round(100 * $v / max(1, $all))));
		$output->writeln(sprintf('PDFs: %d · read for this: %d · nothing with a place on the sheet: %d', $n['pdf'], $n['read'], $n['bare']));
		$output->writeln('Recipient');
		foreach (['address' => 'address field', 'holder' => 'printed as account holder', '' => 'open'] as $k => $t) {
			$say($t, $n['to_' . $k] ?? 0, $of);
		}
		$output->writeln('Sender');
		foreach (['line' => 'small line above the address', 'head' => 'letterhead', 'foot' => 'foot of the page', 'bank' => 'bank of the statement', '' => 'open'] as $k => $t) {
			$say($t, $n['from_' . $k] ?? 0, $of);
		}
		$output->writeln(sprintf('  %-46s %8d', 'spellings misread, counted as another name', array_sum(array_map(fn ($u) => count($this->misread->of($u)), $this->store->owners()))));
		$output->writeln('Bank and card statements');
		$say('found', $n['statements'], $of);
		$say('with their account or card', $n['accounts'], $n['statements']);
		$say('holder is not the recipient', $n['holder'], $n['statements']);
		return 0;
	}
}
