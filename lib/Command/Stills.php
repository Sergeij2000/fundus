<?php

declare(strict_types=1);

namespace OCA\Fundus\Command;

use OCA\Fundus\Service\StillService;
use OCP\IConfig;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * occ fundus:stills (1.2.7.89, Jo: 218 stills an hour was slow) — makes the stills of videos without a pause, as
 * long as it runs (the background job works only 2 minutes in every 5), and shows for each video how long reading
 * it and making the picture took: where the time goes. Ctrl+C stops it; what is made stays. Meanwhile the
 * background job leaves the stills alone; one already running stops after its video first (1.2.7.99).
 */
class Stills extends Command {
	private const WAIT = 180;   // seconds for a background run to finish its video

	public function __construct(private StillService $stills, private IConfig $config) {
		parent::__construct();
	}

	protected function configure(): void {
		$this->setName('fundus:stills')
			->setDescription('Make the stills of videos for Fundus\' lists now, without a pause, showing the time each one takes')
			->addOption('minutes', 'm', InputOption::VALUE_REQUIRED, 'Stop after this many minutes (default: when all are done)', '0')
			->addOption('limit', 'l', InputOption::VALUE_REQUIRED, 'Stop after this many videos (default: all)', '0')
			->addOption('quiet-lines', null, InputOption::VALUE_NONE, 'No line per video, only the summary every 50');
	}

	protected function execute(InputInterface $input, OutputInterface $output): int {
		if (!$this->stills->available()) {
			$output->writeln('<error>Fundus\' OCR service with ffmpeg is not reachable – run the Fundus installer (it sets up the service and ffmpeg).</error>');
			return 1;
		}
		$minutes = max(0, (int)$input->getOption('minutes'));
		$limit = max(0, (int)$input->getOption('limit'));
		$lines = !$input->getOption('quiet-lines');
		$end = $minutes > 0 ? microtime(true) + 60 * $minutes : INF;
		$c = $this->stills->counts();
		$output->writeln(sprintf('Videos: %d · made %d · without a picture %d · waiting %d', $c['videos'], $c['made'], $c['none'], $c['waiting']));
		if ($c['waiting'] === 0) {
			$output->writeln('Nothing to do.');
			return 0;
		}
		// tells a background run to stop after its current video, and waits for that (1.2.7.99): never two at once
		$this->config->setAppValue('fundus', 'still_cmd', (string)time());
		$until = time() + self::WAIT;
		for ($said = false; !$this->stills->claim(); sleep(1)) {
			if (time() >= $until) {
				$output->writeln('<error>Another run is making stills already (occ fundus:stills in another window?) – let it finish, or stop it first.</error>');
				return 1;
			}
			if (!$said) {
				$output->writeln('A run in the background is finishing its video – one moment …');
				$said = true;
			}
		}
		try {
			return $this->work($output, $end, $limit, $lines);
		} finally {
			// also when something broke: the background job may go on
			$this->config->deleteAppValue('fundus', 'still_cmd');
			$this->stills->release();
		}
	}

	private function work(OutputInterface $output, float $end, int $limit, bool $lines): int {
		$output->writeln('Making stills – Ctrl+C stops (what is made stays). Per video: size, read, service (ffmpeg), result.');
		$t0 = microtime(true);
		$n = $made = 0;
		$sum = ['read' => 0.0, 'service' => 0.0, 'bytes' => 0];
		$down = 0;
		while (microtime(true) < $end && ($limit === 0 || $n < $limit)) {   // commits: one per video, which takes a second itself
			$this->config->setAppValue('fundus', 'still_cmd', (string)time());
			$rows = $this->stills->todo(20);
			if ($rows === []) {
				break;
			}
			foreach ($rows as $row) {
				if (microtime(true) >= $end || ($limit > 0 && $n >= $limit)) {
					break 2;
				}
				$t = microtime(true);
				$r = $this->stills->make($row);
				$all = microtime(true) - $t;
				$tm = $this->stills->timing;
				if ($r === 'down') {
					if (++$down >= 3) {
						$output->writeln('<error>The OCR service does not answer – stopped. Is it running? (systemctl status fundus-ocr)</error>');
						break 2;
					}
					sleep(5);
					continue;
				}
				$down = 0;
				$n++;
				$made += $r === 'ok' ? 1 : 0;
				$sum['read'] += $tm['read'];
				$sum['service'] += $tm['service'];
				$sum['bytes'] += $tm['bytes'];
				if ($lines) {
					$output->writeln(sprintf('  %8s  read %5.1f s  service %5.1f s  all %5.1f s  %-5s %s%s',
						self::mb((int)$tm['size']), $tm['read'], $tm['service'], $all, $r, (string)$row['name'], $tm['whole'] ? '  (sent whole)' : ''));
				}
				if ($n % 50 === 0) {
					$this->summary($output, $n, $made, $sum, microtime(true) - $t0);
				}
			}
		}
		$this->summary($output, $n, $made, $sum, microtime(true) - $t0);
		$c = $this->stills->counts();
		$output->writeln(sprintf('Now: made %d · without a picture %d · waiting %d', $c['made'], $c['none'], $c['waiting']));
		return 0;
	}

	private function summary(OutputInterface $output, int $n, int $made, array $sum, float $secs): void {
		if ($n === 0) {
			return;
		}
		$output->writeln(sprintf('<info>%d videos in %s (%d made) – %.0f an hour · on average: read %.1f s, service %.1f s, %s sent each</info>',
			$n, $secs >= 120 ? round($secs / 60) . ' min' : round($secs) . ' s', $made, $n / max(1, $secs) * 3600,
			$sum['read'] / $n, $sum['service'] / $n, self::mb((int)($sum['bytes'] / $n))));
	}

	private static function mb(int $b): string {
		return number_format($b / 1048576, 1) . ' MB';
	}
}
