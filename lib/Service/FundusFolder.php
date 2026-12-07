<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\AppInfo\Application;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use Psr\Log\LoggerInterface;

/** Creates the per-user collection folder "/Fundus" if it does not exist. */
class FundusFolder {

	public function __construct(
		private IRootFolder $root,
		private LoggerInterface $logger,
	) {
	}

	public function ensure(string $uid): ?string {
		try {
			$userFolder = $this->root->getUserFolder($uid);
			if ($userFolder->nodeExists(Application::FOLDER_NAME)) {
				$node = $userFolder->get(Application::FOLDER_NAME);
				return $node instanceof Folder ? '/' . Application::FOLDER_NAME : null;
			}
			$userFolder->newFolder(Application::FOLDER_NAME);
			return '/' . Application::FOLDER_NAME;
		} catch (\Throwable $e) {
			$this->logger->warning('Fundus: could not create collection folder', ['exception' => $e]);
			return null;
		}
	}
}
