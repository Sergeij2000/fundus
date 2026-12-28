<?php

declare(strict_types=1);

namespace OCA\Fundus\BackgroundJob;

use OCA\Fundus\Service\OnlineCovers;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\TimedJob;
use Psr\Log\LoggerInterface;

/**
 * Covers from the internet for albums without one (1.1.1.8): every 10 minutes for at most
 * 5 minutes – MusicBrainz takes one request per second, so a few dozen albums per run. Nothing
 * happens unless a user switched it on.
 */
class CoverJob extends TimedJob {
	private const BUDGET_SECONDS = 300;   // 5 of every 10 minutes (1.1.1.16; was 2)

	public function __construct(
		ITimeFactory $time,
		private OnlineCovers $covers,
		private LoggerInterface $logger,
	) {
		parent::__construct($time);
		$this->setInterval(600);
	}

	protected function run($argument): void {
		try {
			$n = $this->covers->run(microtime(true) + self::BUDGET_SECONDS);
			if ($n > 0) {
				$this->logger->info('Fundus: asked for ' . $n . ' album covers', ['app' => 'fundus']);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: online covers: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		}
	}
}
