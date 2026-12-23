<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\IDateTimeZone;
use OCP\IL10N;

/**
 * The copy made before a template or a user's filing is replaced (1.3.1.2, Jo: ticked, replaced – and no file). Up
 * to then the browser got it as a download; whether it ever arrived nobody could know, and some drop it without a
 * word. Now the server puts it into the person's own files, reads it back, and only then may anything be replaced.
 */
class BackupService {
	public function __construct(
		private IRootFolder $root,
		private IDateTimeZone $zone,
		private IL10N $l,
	) {
	}

	/**
	 * Writes the copy: Fundus/Backups/<name>-2026-12-23_06-41.json. → its path as the person sees it
	 * @throws \RuntimeException when it is not there, complete, afterwards
	 */
	public function save(string $uid, string $name, array $data): string {
		$json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
		$folder = $this->root->getUserFolder($uid);
		foreach (['Fundus', $this->l->t('Backups')] as $part) {
			$next = $folder->nodeExists($part) ? $folder->get($part) : $folder->newFolder($part);
			if (!$next instanceof Folder) {
				throw new \RuntimeException('not a folder: ' . $part);
			}
			$folder = $next;
		}
		$when = (new \DateTime('now', $this->zone->getTimeZone()))->format('Y-m-d_H-i');
		$file = $folder->newFile($folder->getNonExistingName($name . '-' . $when . '.json'), $json);
		$there = $this->root->getUserFolder($uid)->get($this->root->getUserFolder($uid)->getRelativePath($file->getPath()));
		if (!$there instanceof File || $there->getContent() !== $json) {
			throw new \RuntimeException('the copy is not complete');
		}
		return (string)$this->root->getUserFolder($uid)->getRelativePath($file->getPath());
	}
}
