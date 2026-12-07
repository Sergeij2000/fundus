<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\IConfig;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Text recognition (1.1.1.98, Jo): "Enlarge small scans" is each user's own choice now, off by
 * default – the admin's value for all goes.
 */
class Version11198Date20261206230000 extends SimpleMigrationStep {
	public function __construct(private IConfig $config) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		$this->config->deleteAppValue('fundus', 'ocr_oversample');
	}
}
