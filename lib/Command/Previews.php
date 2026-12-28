<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\PreviewCheck;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:previews (1.3.0.3) — counts the previews Nextcloud has on record but whose picture is gone; with
 * --repair it removes those records, so Nextcloud makes the pictures anew when they are shown next. Without
 * --repair nothing is changed. It can be stopped at any time (Ctrl+C, a closed terminal): what is repaired stays
 * repaired, and the next --repair goes on there (1.3.1.1; --from-start: from the beginning).
 */
class Previews extends Command {
	private const SHOWN = 20;   // files named without --list
	private const EVERY = 10;   // seconds between two lines of progress

	public function __construct(private PreviewCheck $check) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:previews')
			->setDescription('Find previews Nextcloud has on record but whose picture is gone (changes nothing without --repair)')
			->addOption('repair', null, InputOption::VALUE_NONE, 'Remove the records of missing pictures, so Nextcloud makes them anew')
			->addOption('from-start', null, InputOption::VALUE_NONE, 'With --repair: begin again, not where the last run was broken off')
			->addOption('list', null, InputOption::VALUE_NONE, 'Name every file concerned, not only the first ' . self::SHOWN);
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		$why = $this->check->problem();
		if ($why !== '') {
			$output->writeln('<error>' . $why . '</error>');
			return 1;
		}
		$repair = (bool)$input->getOption('repair');
		$all = (bool)$input->getOption('list');
		$start = $repair && !$input->getOption('from-start') ? $this->check->mark() : '0';
		$total = $this->check->total($start);
		// gone on with: the numbers of the whole, as before the break (1.3.1.6, Jo: "a great discrepancy" – it was only the rest)
		$whole = $start === '0' ? $total : $this->check->total();
		$before = $whole - $total;
		$output->writeln(sprintf('%s previews on record. %s%s', number_format($whole), $repair
			? 'Removing the records whose picture is gone – pictures and documents stay as they are.'
			: 'Only counting – nothing is changed.', $start === '0' ? ''
			: sprintf(' Going on where the last run was broken off: %s done, %s left (--from-start: begin again).', number_format($before), number_format($total))));
		$sum = ['n' => 0, 'there' => 0, 'unsure' => 0, 'gone' => 0, 'kept' => 0, 'removed' => 0];
		$kinds = [];
		$files = $paths = $named = 0;
		$seen = [];
		$wait = [];
		$this->check->note($before, $whole, $repair);   // for the progress card in Fundus
		$t0 = $said = microtime(true);
		for ($last = $start; ; $last = $r['last']) {
			$r = $this->check->next($last);
			$sum['n'] += $r['n'];
			$sum['there'] += $r['there'];
			$sum['unsure'] += $r['unsure'];
			foreach ($r['files'] as $id) {
				if (!isset($seen[$id])) {
					$seen[$id] = true;
					$wait[] = $id;
				}
			}
			// not one picture found yet: the folder may be the wrong one or not mounted – then nothing is removed
			if ($wait !== [] && ($sum['there'] > 0 || !$repair)) {
				$go = [];
				foreach ($this->check->files($wait) as $f) {
					$files++;
					$sum['gone'] += count($f['gone']);
					$sum['kept'] += count($f['kept']);
					$kind = $f['path'] === '' ? '(file no longer there)' : $f['mime'];
					$kinds[$kind] = ($kinds[$kind] ?? 0) + 1;
					if ($f['path'] !== '') {   // a deleted file has no name any more: only counted, below
						$paths++;
						if ($all || $named < self::SHOWN) {
							$named++;
							$output->writeln('  ' . $f['path']);
						}
					}
					if ($repair) {
						array_push($go, ...$f['gone']);
					}
				}
				$sum['removed'] += $this->check->remove($go);
				$wait = [];
			}
			if (microtime(true) - $said >= self::EVERY) {
				$said = microtime(true);
				$this->check->note($before + $sum['n'], $whole, $repair);
				if ($repair && $wait === []) {
					$this->check->setMark($r['last']);
				}
				$left = $sum['n'] > 0 ? ($said - $t0) / $sum['n'] * max(0, $total - $sum['n']) : 0;
				$output->writeln(sprintf('  … %s of %s (%d %%), files with a missing picture so far: %s, about %s left', number_format($before + $sum['n']), number_format($whole),
					min(100, (int)(($before + $sum['n']) / max(1, $whole) * 100)), number_format($files), $left >= 90 ? round($left / 60) . ' min' : round($left) . ' s'));
			}
			if ($r['n'] < PreviewCheck::CHUNK) {
				break;
			}
		}
		$this->check->note(null);
		if ($repair && $wait !== []) {
			$output->writeln('<error>Not one picture of all previews was found – the data folder may not be mounted. Nothing was changed.</error>');
			return 1;
		}
		if ($repair) {
			$this->check->setMark('0');
		}
		$this->summary($output, $sum, $kinds, $files, $paths - $named, $repair);
		return 0;
	}

	private function summary(OutputInterface $output, array $sum, array $kinds, int $files, int $more, bool $repair): void {
		if ($more > 0) {
			$output->writeln(sprintf('  … and %s more (--list names them all)', number_format($more)));
		}
		$output->writeln('');
		$output->writeln(sprintf('Checked:                 %s previews', number_format($sum['n'])));
		$output->writeln(sprintf('With their picture:      %s', number_format($sum['there'])));
		$output->writeln(sprintf('Picture missing:         %s, of %s files', number_format($sum['gone'] + $sum['kept']), number_format($files)));
		arsort($kinds);
		foreach ($kinds as $kind => $n) {
			$output->writeln(sprintf('    %-24s %s', $kind, number_format($n)));
		}
		if ($sum['unsure'] > 0) {
			$output->writeln(sprintf('Folder not readable:     %s (left as they are)', number_format($sum['unsure'])));
		}
		if ($sum['kept'] > 0) {
			$output->writeln(sprintf('Left as they are:        %s (smaller pictures of the same files still show, and Nextcloud might not manage to make these anew)', number_format($sum['kept'])));
		}
		if ($repair) {
			$output->writeln(sprintf('<info>Records removed:         %s – Nextcloud makes these pictures anew when they are shown next.</info>', number_format($sum['removed'])));
		} elseif ($sum['gone'] > 0) {
			$output->writeln('Nothing was changed. To repair: the same command with --repair');
		} else {
			$output->writeln('Nothing to repair.');
		}
	}
}
