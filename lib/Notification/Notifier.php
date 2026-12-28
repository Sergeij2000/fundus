<?php

declare(strict_types=1);

namespace OCA\Fundus\Notification;

use OCA\Fundus\Service\SpaceGuard;
use OCP\IURLGenerator;
use OCP\L10N\IFactory;
use OCP\Notification\INotification;
use OCP\Notification\INotifier;
use OCP\Notification\UnknownNotificationException;

/** Fundus' notifications for the admins (1.2.0.2): the server runs short of storage. */
class Notifier implements INotifier {
	public function __construct(private IFactory $l10n, private IURLGenerator $url) {
	}

	public function getID(): string {
		return 'fundus';
	}

	public function getName(): string {
		return 'Fundus';
	}

	public function prepare(INotification $notification, string $languageCode): INotification {
		if ($notification->getApp() !== 'fundus' || $notification->getSubject() !== 'space') {
			throw new UnknownNotificationException();
		}
		$l = $this->l10n->get('fundus', $languageCode);
		$p = $notification->getSubjectParameters();
		$notification->setParsedSubject(SpaceGuard::text(['level' => (string)($p['level'] ?? 'low'), 'where' => (string)($p['where'] ?? 'tmp'), 'free' => (int)($p['free'] ?? 0)], $l))
			->setIcon($this->url->getAbsoluteURL($this->url->imagePath('fundus', 'app-dark.svg')))
			->setLink($this->url->linkToRouteAbsolute('settings.AdminSettings.index', ['section' => 'fundus']));
		return $notification;
	}
}
