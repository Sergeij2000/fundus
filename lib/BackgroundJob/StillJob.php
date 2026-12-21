<?php

declare(strict_types=1);

namespace OCA\Fundus\BackgroundJob;

use OCA\Fundus\Service\StillService;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\TimedJob;
use Psr\Log\LoggerInterface;

/**
 * Stills of videos for the lists (1.2.7.83): every 5 minutes for at most 2 minutes, newest videos first.
 * Does nothing unless Fundus' OCR service runs on the server with ffmpeg.
 */
class StillJob extends TimedJob {
	private const BUDGET_SECONDS = 120;

	public function __construct(
		ITimeFactory $time,
		private StillService $stills,
		private LoggerInterface $logger,
	) {
		parent::__construct($time);
		$this->setInterval(300);
	}

	protected function run($argument): void {
		try {
			$n = $this->stills->run(microtime(true) + self::BUDGET_SECONDS);
			if ($n > 0) {
				$this->logger->info('Fundus: ' . $n . ' video stills made', ['app' => 'fundus']);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: video stills: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		}
	}
}
