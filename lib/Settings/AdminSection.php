<?php

declare(strict_types=1);

namespace OCA\Fundus\Settings;

use OCP\IL10N;
use OCP\IURLGenerator;
use OCP\Settings\IIconSection;

/** Fundus' own section in the Administration settings (1.1.1.37). */
class AdminSection implements IIconSection {
	public function __construct(private IL10N $l, private IURLGenerator $url) {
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
