<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Constants;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IURLGenerator;
use OCP\Share\IManager;
use OCP\Share\IShare;

/**
 * Public link for "share" in the app: anyone with the link can open and download the file
 * without signing in – read only, no password, valid for 2 days. A suitable link Fundus (or the
 * user) already made for the same file is used again instead of piling up new ones.
 */
class PublicLinkService {

	public const DAYS = 2;

	public function __construct(
		private IRootFolder $root,
		private IManager $shares,
		private IURLGenerator $urls,
	) {
	}

	/** @return array{url:string,expires:string} */
	public function link(string $uid, int $fileId): array {
		if (!$this->shares->shareApiAllowLinks()) {
			throw new \RuntimeException('Public links are switched off on this Nextcloud.');
		}
		$nodes = $this->root->getUserFolder($uid)->getById($fileId);
		if (!$nodes) {
			throw new NotFoundException('File not found');
		}
		$node = $nodes[0];
		$want = (new \DateTime('today'))->modify('+' . self::DAYS . ' days');

		// An existing read-only link without password that is still valid long enough: take it.
		foreach ($this->shares->getSharesBy($uid, IShare::TYPE_LINK, $node, false, 50) as $s) {
			$exp = $s->getExpirationDate();
			if ($s->getPermissions() === Constants::PERMISSION_READ && ($s->getPassword() === null || $s->getPassword() === '')
				&& $exp !== null && $exp >= $want && !$s->getHideDownload()) {
				return $this->answer($s);
			}
		}

		$s = $this->shares->newShare();
		$s->setNode($node)
			->setShareType(IShare::TYPE_LINK)
			->setSharedBy($uid)
			->setPermissions(Constants::PERMISSION_READ)
			->setExpirationDate($want);
		$s = $this->shares->createShare($s);
		return $this->answer($s);
	}

	private function answer(IShare $s): array {
		$exp = $s->getExpirationDate();
		return [
			'url' => $this->urls->linkToRouteAbsolute('files_sharing.sharecontroller.showShare', ['token' => $s->getToken()]),
			'expires' => $exp ? $exp->format('Y-m-d') : '',
		];
	}
}
