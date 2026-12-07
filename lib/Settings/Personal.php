<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCA\Fundus\Service\OcrService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IUserSession;
use OCP\Settings\ISettings;

/**
 * Personal settings → Fundus (1.1.1.97, Jo): each user chooses which of their PDFs get text
 * recognition. Shown only when an admin has set up the OCR service.
 */
class Personal implements ISettings {
	public function __construct(private OcrService $ocr, private IUserSession $session) {
	}

	public function getForm(): TemplateResponse {
		$uid = (string)($this->session->getUser()?->getUID() ?? '');
		return new TemplateResponse('fundus', 'personal', ['ocr' => $uid !== '' ? $this->ocr->userSettings($uid) : null], '');
	}

	public function getSection(): ?string {
		// no OCR service set up: nothing to choose
		return $this->ocr->configured() ? 'fundus' : null;
	}

	public function getPriority(): int {
		return 10;
	}
}
