<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\Constants;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IConfig;
use OCP\IURLGenerator;
use OCP\Share\IManager;
use OCP\Share\IShare;

/**
 * Public link for "share" in the app: anyone with the link can open and download the file
 * without signing in – read only, no password. Valid for the days chosen when sharing (1.1.8.19,
 * Jo; 1.1.8.20: also for ever); the last choice is kept on the server and offered first next time
 * (1.1.8.22), a limit the admin set in Nextcloud is kept to.
 * The date is fixed on the link when it is made: a later change applies to new links only.
 * A link Fundus (or the user) already made for the same file that ends on the same day is used
 * again instead of piling up new ones.
 */
class PublicLinkService {

	public const DAYS = 2;
	public const FOREVER = -1;   // no end date (1.1.8.20, Jo) – only where the admin set no limit
	public const CHOICES = [1, 2, 7, 30];
	private const KEY = 'link_days';

	public function __construct(
		private IRootFolder $root,
		private IManager $shares,
		private IURLGenerator $urls,
		private IConfig $config,
	) {
	}

	/** The admin's limit in days for public links, 0 when there is none. */
	public function maxDays(): int {
		return $this->shares->shareApiLinkDefaultExpireDateEnforced() ? max(1, $this->shares->shareApiLinkDefaultExpireDays()) : 0;
	}

	/** @return list<int> the choices offered, within the admin's limit (the limit itself as the last one) */
	public function choices(): array {
		$max = $this->maxDays();
		if ($max === 0) {
			return [...self::CHOICES, self::FOREVER];
		}
		$c = array_values(array_filter(self::CHOICES, static fn (int $d): bool => $d < $max));
		$c[] = $max;
		return $c;
	}

	/** Days within the choices: the nearest one not above $days (else the smallest); "for ever" the longest allowed. */
	private function fit(int $days): int {
		$c = $this->choices();
		if ($days === self::FOREVER) {
			return in_array(self::FOREVER, $c, true) ? self::FOREVER : max($c);
		}
		$best = $c[0];
		foreach ($c as $d) {
			if ($d > 0 && $d <= $days) {
				$best = $d;
			}
		}
		return $best;
	}

	/** The user's default days. */
	public function defaultDays(string $uid): int {
		return $this->fit((int)$this->config->getUserValue($uid, 'fundus', self::KEY, (string)self::DAYS));
	}


	/** @return array{days:int,choices:list<int>,max:int} */
	public function settings(string $uid): array {
		return ['days' => $this->defaultDays($uid), 'choices' => $this->choices(), 'max' => $this->maxDays()];
	}

	/** @return array{url:string,expires:string} */
	public function link(string $uid, int $fileId, int $days = 0): array {
		if (!$this->shares->shareApiAllowLinks()) {
			throw new \RuntimeException('Public links are switched off on this Nextcloud.');
		}
		$nodes = $this->root->getUserFolder($uid)->getById($fileId);
		if (!$nodes) {
			throw new NotFoundException('File not found');
		}
		$node = $nodes[0];
		$days = $days !== 0 ? $this->fit($days) : $this->defaultDays($uid);
		// the choice made is the one shown first next time (1.1.8.22, Jo: no setting of its own)
		$this->config->setUserValue($uid, 'fundus', self::KEY, (string)$days);
		$want = $days === self::FOREVER ? null : (new \DateTime('today'))->modify('+' . $days . ' days');

		// An existing read-only link without password that ends on that very day: take it (one that
		// ends later would hand out more time than chosen, one that ends sooner less).
		foreach ($this->shares->getSharesBy($uid, IShare::TYPE_LINK, $node, false, 50) as $s) {
			$exp = $s->getExpirationDate();
			if ($s->getPermissions() === Constants::PERMISSION_READ && ($s->getPassword() === null || $s->getPassword() === '')
				&& ($want === null ? $exp === null : $exp !== null && $exp->format('Y-m-d') === $want->format('Y-m-d')) && !$s->getHideDownload()) {
				return $this->answer($s);
			}
		}

		$s = $this->shares->newShare();
		$s->setNode($node)
			->setShareType(IShare::TYPE_LINK)
			->setSharedBy($uid)
			->setPermissions(Constants::PERMISSION_READ)
			->setExpirationDate($want);
		if ($want === null && method_exists($s, 'setNoExpirationDate')) {
			$s->setNoExpirationDate(true);   // Nextcloud 30+: no default end date put on it
		}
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
