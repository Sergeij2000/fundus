<?php

declare(strict_types=1);

namespace OCA\Fundus\BackgroundJob;

use OCA\Fundus\Service\OcrService;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\TimedJob;
use Psr\Log\LoggerInterface;

/**
 * Text recognition for scanned PDFs (1.1.1.71): every 5 minutes. Since 1.1.1.78 it only fetches what
 * the OCR service has finished and hands it the next PDFs – a few seconds; the recognition itself
 * runs in the service (before, a long PDF held up all of Nextcloud's background jobs).
 * Does nothing unless the admin switched OCR on.
 */
class OcrJob extends TimedJob {
	private const BUDGET_SECONDS = 60;

	public function __construct(
		ITimeFactory $time,
		private OcrService $ocr,
		private LoggerInterface $logger,
	) {
		parent::__construct($time);
		$this->setInterval(300);
	}

	protected function run($argument): void {
		try {
			$n = $this->ocr->run(microtime(true) + self::BUDGET_SECONDS);
			if ($n > 0) {
				$this->logger->info('Fundus OCR: ' . $n . ' PDFs sent', ['app' => 'fundus']);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus OCR: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		}
	}
}
