<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCA\Fundus\Service\MailService;
use OCA\Fundus\Service\OcrService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IUserSession;
use OCP\Settings\ISettings;

/**
 * Personal settings → Fundus: place names for photos and album covers from the internet (moved
 * here from the app's account dialog, 1.1.1.127), each user's own text recognition (1.1.1.97,
 * shown when an admin has set up the OCR service) and mail accounts (1.1.1.120, shown when the
 * admin allows them).
 */
class Personal implements ISettings {
	public function __construct(private OcrService $ocr, private MailService $mail, private IUserSession $session) {
	}

	public function getForm(): TemplateResponse {
		$uid = (string)($this->session->getUser()?->getUID() ?? '');
		return new TemplateResponse('fundus', 'personal', [
			'template' => $uid === '' || \OCA\Fundus\Service\BinderTemplate::userBase($uid) !== '',   // one is offered to this account (1.3.1.9)
			'filing' => $uid !== '' && \OCA\Fundus\Service\FilingSwitch::on($uid),   // the switch of 1.3.6.86
			'ocr' => $uid !== '' && $this->ocr->configured() ? $this->ocr->userSettings($uid) : null,
			'mail' => $uid !== '' && $this->mail->allowed() ? $this->mail->accounts($uid) : null,
			'mailImages' => $uid !== '' && $this->mail->imagesAuto($uid),
			'mailDelete' => $uid !== '' && $this->mail->deleteAllowed($uid),
			'mailView' => $uid !== '' ? $this->mail->view($uid) : 'auto',
			'geocode' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\Geocoder::class)->enabled($uid),
			'covers' => $uid !== '' && \OCP\Server::get(\OCA\Fundus\Service\OnlineCovers::class)->enabled($uid),
			'netGeocode' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->geocoding(),
			'netCovers' => \OCP\Server::get(\OCA\Fundus\Service\NetPolicy::class)->covers(),
		], '');
	}

	public function getSection(): ?string {
		return 'fundus';   // place names and covers are there for everyone (1.1.1.127)
	}

	public function getPriority(): int {
		return 10;
	}
}
