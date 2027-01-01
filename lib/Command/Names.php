<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\IndexStore;
use OCA\Fundus\Service\Misread;
use OCA\Fundus\Service\PaperLines;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:names (1.3.6.36) – how often Fundus finds for whom and from whom a PDF is, and where on the sheet. Numbers only, no names and no
 * paths, so the output can be passed on. Only --misread names names: the senders put together because a scan was read wrongly (1.3.6.62).
 */
class Names extends Command {
	public function __construct(private PaperLines $lines, private Misread $misread, private IndexStore $store) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:names')->setDescription('How often recipient and sender of PDFs are found, in numbers only (no names)')
			->addOption('misread', null, InputOption::VALUE_NONE, 'List the senders read wrongly from scans and the name each counts as');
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
