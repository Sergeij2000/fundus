<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\BinderService;
use OCA\Fundus\Service\DocWords;
use OCA\Fundus\Service\IndexStore;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:compare <user> (1.3.6.60) – what the new recognition (PaperKind) would change: kinds, senders, places in the filing. Reads only. Numbers and the
 * names of kinds and filing binders; file names only with --list. --apply lets the new recognition loose on what is there.
 */
class Compare extends Command {
	public function __construct(private IndexStore $store, private BinderService $binders) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:compare')->setDescription('What the new recognition of documents would change (reads only; --apply to agree)')
			->addArgument('user', InputArgument::REQUIRED, 'Whose documents')
			->addOption('list', null, InputOption::VALUE_NONE, 'Name the changed documents, sorted by what changes')
			->addOption('apply', null, InputOption::VALUE_NONE, 'Agree: the background recognises all documents anew');
	}

	/** One document, a line for each thing that changes, one below the other: a table of seven columns is too wide for any window (1.3.6.61, Jo). */
	private static function entry(string $path, string $was, string $now, array $a, array $b): string {
		$say = fn (string $s): string => $s === '' ? '(open)' : $s;
		$out = [basename($path), '    Folder:   ' . dirname($path)];
		if ($was !== $now) {
			$out[] = '    Sender:   ' . $say($was) . '  →  ' . $say($now);
		}
		if ($a !== $b) {
			$out[] = '    Before:   ' . implode("\n              ", $a ?: ['(inbox)']);
			$out[] = '    Now:      ' . implode("\n              ", $b ?: ['(inbox)']);
		} elseif ($a !== []) {
			$out[] = '    Stays in: ' . implode("\n              ", $a);
		}
		return implode("\n", $out);
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		if ($input->getOption('apply')) {
			$this->store->agree();
			$output->writeln('Agreed. The background recognises all documents anew, the newest papers first. Nothing set by hand is changed.');
			return 0;
		}
		$uid = (string)$input->getArgument('user');
		$list = (bool)$input->getOption('list');
		$say = fn (string $k): string => $k === '' ? '(open)' : (DocWords::TYPES[$k]['label'] ?? $k);
		$kinds = $from = $to = $left = $come = $lines = [];
		$all = $changed = $moved = 0;
		foreach ($this->store->compare($uid) as $part) {
			$all += count($part);
			if ($all >= 3000 && $all % 3000 < 300 && $output instanceof \Symfony\Component\Console\Output\ConsoleOutputInterface) {
				$output->getErrorOutput()->writeln(number_format($all) . ' looked at …');   // not among what is passed on or written to a file
			}
			$new = array_filter($part, fn ($x) => array_slice($x['was'], 0, 2) !== array_slice($x['now'], 0, 2));
			$changed += count($new);
			$places = $new === [] ? [] : $this->binders->trial($uid, array_map(fn ($x) => $x['now'], $new));
			foreach ($part as $id => $x) {
				if ($x['to'][0] !== $x['to'][1]) {
					$w = $x['to'][0] === '' ? 'found now' : ($x['to'][1] === '' ? 'open now' : 'another one');
					$to[$w] = ($to[$w] ?? 0) + 1;
				}
				if (!isset($new[$id])) {
					continue;
				}
				[$was, $now] = [$x['was'], $x['now']];
				if ($was[0] !== $now[0]) {
					$w = $say($was[0]) . ' → ' . $say($now[0]);
					$kinds[$w] = ($kinds[$w] ?? 0) + 1;
				}
				if ($was[1] !== $now[1]) {
					$w = $was[1] === '' ? 'found now' : ($now[1] === '' ? 'open now' : 'another one');
					$from[$w] = ($from[$w] ?? 0) + 1;
				}
				[$a, $b] = $places[$id] ?? [[], []];
				if ($a !== $b) {
					$moved++;
					foreach (array_diff($a ?: ['(inbox)'], $b ?: ['(inbox)']) as $p) {
						$left[$p] = ($left[$p] ?? 0) + 1;
					}
					foreach (array_diff($b ?: ['(inbox)'], $a ?: ['(inbox)']) as $p) {
						$come[$p] = ($come[$p] ?? 0) + 1;
					}
				}
				if ($list) {
					$lines[$was[0] !== $now[0] ? $say($was[0]) . ' → ' . $say($now[0]) : 'Only another sender'][] = self::entry($x['path'], $was[1], $now[1], $a, $b);
				}
			}
		}
		if ($list) {
			uasort($lines, fn ($a, $b) => count($b) <=> count($a));
			foreach ($lines as $head => $all) {
				$head .= '  (' . count($all) . ')';
				$output->writeln(['', $head, str_repeat('=', mb_strlen($head, 'UTF-8')), '', implode("\n\n", $all)], OutputInterface::OUTPUT_RAW);
			}
			$output->writeln($lines === [] ? 'No document would change.' : '');
			return 0;
		}
		$output->writeln(sprintf('Documents and mails looked at: %d · other kind or sender: %d · other place in the filing: %d', $all, $changed, $moved));
		foreach (['Kind' => $kinds, 'Sender' => $from, 'Recipient' => $to] as $head => $n) {
			arsort($n);
			$output->writeln($head);
			foreach ($n ?: ['no change' => 0] as $k => $v) {
				$output->writeln(sprintf('  %7d  %s', $v, $k), OutputInterface::OUTPUT_RAW);
			}
		}
		$output->writeln('Places in the filing: those that leave, those that come');
		$names = array_unique(array_merge(array_keys($left), array_keys($come)));
		usort($names, fn ($a, $b) => max($left[$b] ?? 0, $come[$b] ?? 0) <=> max($left[$a] ?? 0, $come[$a] ?? 0));
		foreach ($names as $p) {
			$output->writeln(sprintf('  −%-6d +%-6d %s', $left[$p] ?? 0, $come[$p] ?? 0, $p), OutputInterface::OUTPUT_RAW);
		}
		$output->writeln('Nothing was changed. ' . ($this->store->agreed() ? 'Agreed already: the background does it.' : 'Agree with: occ fundus:compare ' . $uid . ' --apply'));
		return 0;
	}
}
