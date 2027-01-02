<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\BinderService;
use OCA\Fundus\Service\Filing;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:newfiling <user> (1.3.6.87) – what the new filing (Filing) would do with the binders there are. Reads only. Numbers and names of binders; with
 * --list the documents that would lie elsewhere, each with where it lies and where it would.
 */
class NewFiling extends Command {
	public function __construct(private BinderService $binders) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:newfiling')->setDescription('What the new filing would change (reads only)')
			->addArgument('user', InputArgument::REQUIRED, 'Whose filing')
			->addOption('list', null, InputOption::VALUE_NONE, 'Name the documents that would lie elsewhere, sorted by the reason');
	}

	/** Why a paper lies elsewhere, '' when it does not. Every one has to fall under one of these. */
	private static function why(array $x): string {
		if (in_array($x['now'], $x['was'], true)) {
			return count($x['was']) > 1 ? 'In several places today, in one of them then' : '';
		}
		if ($x['was'] === []) {
			return $x['now'] === 0 ? '' : 'In the inbox today, a rule takes it then';
		}
		if ($x['now'] !== 0) {
			return $x['by'] === Filing::HAND ? 'Filed by hand, that counts alone then' : 'A more exact rule takes it then';
		}
		return $x['learned'] ? 'Lies there without a rule to be read (learned from examples)' : ($x['by'] === Filing::TIE ? 'Two places fit equally well: inbox' : 'No rule takes it: inbox');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$uid = (string)$input->getArgument('user');
		$list = (bool)$input->getOption('list');
		$err = $output instanceof \Symfony\Component\Console\Output\ConsoleOutputInterface ? $output->getErrorOutput() : null;
		$n = ['all' => 0, 'same' => 0, 'hand' => 0, 'in' => 0, 'then' => 0];
		$whys = $at = $rows = [];
		$nodes = $this->binders->besideNew($uid, function (int $f, array $x) use (&$n, &$whys, &$at, &$rows, $list, $err): void {
			if (++$n['all'] % 5000 === 0) {
				$err?->writeln(number_format($n['all']) . ' looked at …');
			}
			$n['hand'] += $x['by'] === Filing::HAND ? 1 : 0;
			$n['in'] += $x['inbox'] && $x['was'] === [] ? 1 : 0;
			$n['then'] += $x['inbox'] && $x['now'] === 0 ? 1 : 0;
			$why = self::why($x);
			foreach ($x['was'] as $id) {
				$at[$id]['was'] = ($at[$id]['was'] ?? 0) + 1;
				$at[$id]['out'] = ($at[$id]['out'] ?? 0) + ($id === $x['now'] ? 0 : 1);
			}
			if ($x['now'] !== 0) {
				$at[$x['now']]['now'] = ($at[$x['now']]['now'] ?? 0) + 1;
				$at[$x['now']]['in'] = ($at[$x['now']]['in'] ?? 0) + (in_array($x['now'], $x['was'], true) ? 0 : 1);
			}
			if ($why === '') {
				$n['same']++;
				return;
			}
			$whys[$why] = ($whys[$why] ?? 0) + 1;
			if ($list) {
				$rows[$why][] = $x;
			}
		});
		$name = fn (int $id): string => $id === 0 ? '(inbox)' : implode(' › ', $nodes[$id]['path'] ?? ['?']);
		$raw = fn (string $s) => $output->writeln($s, OutputInterface::OUTPUT_RAW);
		if ($list) {
			foreach ($rows as $why => $some) {
				$raw("\n" . $why . '  (' . count($some) . ")\n" . str_repeat('=', mb_strlen($why, 'UTF-8')));
				foreach ($some as $x) {
					$raw("\n" . basename($x['path']) . "\n    Folder:  " . dirname($x['path']) . "\n    Today:   " . implode("\n             ", array_map($name, $x['was'] ?: [0]))
						. "\n    Then:    " . $name($x['now']) . ($x['fit'] === [] ? '' : "\n    Fits:    " . implode("\n             ", array_map($name, $x['fit']))));
				}
			}
			$raw($rows === [] ? 'No document would lie elsewhere.' : '');
			return 0;
		}
		$raw(sprintf('Papers and mails looked at: %d · as today: %d · filed by hand, they stay: %d', $n['all'], $n['same'], $n['hand']));
		$raw(sprintf('Inbox: %d today, %d then', $n['in'], $n['then']));
		arsort($whys);
		$raw('What changes, and why');
		foreach ($whys ?: ['nothing' => 0] as $k => $v) {
			$raw(sprintf('  %7d  %s', $v, $k));
		}
		$raw('Binders and tabs: today, then, those that leave, those that come (tabs Fundus makes by itself count with the one above)');
		foreach ($nodes as $id => $x) {
			$a = $at[$id] ?? [];
			if (($a['out'] ?? 0) + ($a['in'] ?? 0) > 0) {
				$raw(sprintf('  %6d  %6d   −%-6d +%-6d %s', $a['was'] ?? 0, $a['now'] ?? 0, $a['out'] ?? 0, $a['in'] ?? 0, $name($id)));
			}
		}
		$raw('Nothing was changed. The documents behind the numbers: occ fundus:newfiling ' . $uid . ' --list');
		return 0;
	}
}
