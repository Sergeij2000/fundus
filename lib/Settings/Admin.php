<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCA\Fundus\Service\NetPolicy;
use OCA\Fundus\Service\OcrService;
use OCA\Fundus\Service\ServerSetup;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Settings\ISettings;

/**
 * Administration settings → Fundus (1.1.1.37): what Fundus may ask on the internet – the main
 * switch, place names (and the server for them), each cover service; text recognition (1.1.1.71).
 */
class Admin implements ISettings {
	public function __construct(private NetPolicy $net, private OcrService $ocr, private \OCA\Fundus\Service\StatusService $status,
		private \OCP\IConfig $config, private \OCP\IDateTimeFormatter $fmt) {
	}

	/** Installed version and when the installer ran (1.1.2.1) – so nobody has to look on the server */
	private function installed(): array {
		$v = (string)$this->config->getAppValue('fundus', 'installed_version', '');
		$t = (int)$this->config->getAppValue('fundus', 'installed_at', '0');
		return ['version' => $v, 'at' => $t > 0 ? $this->fmt->formatDateTime($t, 'short', 'short') : ''];
	}

	/** Text recognition and video stills: what is missing and the command for it (1.2.7.108). */
	private function setup(): array {
		try {
			$app = \OCP\Server::get(\OCP\App\IAppManager::class)->getAppPath('fundus');
			$state = ServerSetup::state($this->ocr->configured(), $this->ocr->info());
			return ['state' => $state, 'command' => $state === '' ? '' : ServerSetup::command(ServerSetup::here($app))];
		} catch (\Throwable $e) {
			return ['state' => '', 'command' => ''];
		}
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
			'ocr' => $this->ocr->settings(), 'setup' => $this->setup(), 'all' => $this->allProgress(), 'installed' => $this->installed(),
			// document types (1.2.6.38; the areas gone 1.2.7.4)
			'docRules' => \OCP\Server::get(\OCA\Fundus\Service\DocRules::class)->load(),
			'docRulesMeta' => \OCP\Server::get(\OCA\Fundus\Service\DocRules::class)->meta() ?: (object)[],
			'docLabels' => ['types' => array_map(fn ($t) => $t[0], \OCA\Fundus\Service\DocRules::builtinTypes())]], '');
	}

	public function getSection(): string {
		return 'fundus';
	}

	public function getPriority(): int {
		return 10;
	}
}
