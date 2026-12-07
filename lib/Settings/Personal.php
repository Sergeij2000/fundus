<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCA\Fundus\Service\MailService;
use OCA\Fundus\Service\OcrService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IUserSession;
use OCP\Settings\ISettings;

/**
 * Personal settings → Fundus: each user's own text recognition (1.1.1.97, shown when an admin
 * has set up the OCR service) and mail accounts (1.1.1.120, shown when the admin allows them).
 */
class Personal implements ISettings {
	public function __construct(private OcrService $ocr, private MailService $mail, private IUserSession $session) {
	}

	public function getForm(): TemplateResponse {
		$uid = (string)($this->session->getUser()?->getUID() ?? '');
		return new TemplateResponse('fundus', 'personal', [
			'ocr' => $uid !== '' && $this->ocr->configured() ? $this->ocr->userSettings($uid) : null,
			'mail' => $uid !== '' && $this->mail->allowed() ? $this->mail->accounts($uid) : null,
			'mailImages' => $uid !== '' && $this->mail->imagesAuto($uid),
		], '');
	}

	public function getSection(): ?string {
		// nothing to choose: no section
		return $this->ocr->configured() || $this->mail->allowed() ? 'fundus' : null;
	}

	public function getPriority(): int {
		return 10;
	}
}
