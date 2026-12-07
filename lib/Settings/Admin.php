<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCA\Fundus\Service\NetPolicy;
use OCA\Fundus\Service\OcrService;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Settings\ISettings;

/**
 * Administration settings → Fundus (1.1.1.37): what Fundus may ask on the internet – the main
 * switch, place names (and the server for them), each cover service; text recognition (1.1.1.71).
 */
class Admin implements ISettings {
	public function __construct(private NetPolicy $net, private OcrService $ocr, private \OCA\Fundus\Service\StatusService $status) {
	}

	/** All users' progress (1.1.1.104); never in the way of the page */
	private function allProgress(): ?array {
		try {
			return $this->status->allProgress();
		} catch (\Throwable $e) {
			return null;
		}
	}

	public function getForm(): TemplateResponse {
		return new TemplateResponse('fundus', 'admin', ['net' => $this->net->all(), 'geocoderDefault' => NetPolicy::GEOCODER_DEFAULT,
			// text recognition: null without a service set up – then the page does not offer it (1.1.1.71)
			'ocr' => $this->ocr->settings(), 'all' => $this->allProgress()], '');
	}

	public function getSection(): string {
		return 'fundus';
	}

	public function getPriority(): int {
		return 10;
	}
}
