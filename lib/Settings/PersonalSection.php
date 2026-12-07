<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCP\IURLGenerator;
use OCP\Settings\IIconSection;

/** Fundus' own section in the personal settings (1.1.1.97). */
class PersonalSection implements IIconSection {
	public function __construct(private IURLGenerator $url) {
	}

	public function getID(): string {
		return 'fundus';
	}

	public function getName(): string {
		return 'Fundus';
	}

	public function getPriority(): int {
		return 80;
	}

	public function getIcon(): string {
		return $this->url->imagePath('fundus', 'app-dark.svg');
	}
}
