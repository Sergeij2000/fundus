<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/** The private area said no (1.2.7.86): wrong PIN or password, waiting after wrong ones, or locked. */
class PrivacyDenied extends \RuntimeException {
	public function __construct(public readonly string $why, public readonly int $wait) {
		parent::__construct($why);
	}
}
