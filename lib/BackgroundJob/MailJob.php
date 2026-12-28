<?php

declare(strict_types=1);

namespace OCA\Fundus\BackgroundJob;

use OCA\Fundus\Service\MailService;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\TimedJob;
use Psr\Log\LoggerInterface;

/**
 * Mail accounts (1.1.1.120): every 5 minutes new mails into the index, for at most 3 minutes –
 * the first run of a large mailbox goes on over many runs (newest mails first). Nothing happens
 * unless the admin allows mail accounts and a user added one.
 */
class MailJob extends TimedJob {
	private const BUDGET_SECONDS = 180;

	public function __construct(ITimeFactory $time, private MailService $mail, private LoggerInterface $logger) {
		parent::__construct($time);
		$this->setInterval(300);
	}

	protected function run($argument): void {
		try {
			$n = $this->mail->run(microtime(true) + self::BUDGET_SECONDS);
			if ($n > 0) {
				$this->logger->info('Fundus: indexed ' . $n . ' mails', ['app' => 'fundus']);
			}
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: mail index: ' . $e->getMessage(), ['app' => 'fundus', 'exception' => $e]);
		}
	}
}
