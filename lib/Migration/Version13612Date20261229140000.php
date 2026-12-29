<?php

declare(strict_types=1);

namespace OCA\Fundus\Migration;

use Closure;
use OCP\IConfig;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * The AI's proposals for the filing are gone (1.3.6.12): so is the last run that was kept – it named documents of the administrator –,
 * and its two settings. The connection (provider, address, model, key) stays, and so does what was adopted: it is part of the template
 * and of the document types.
 */
class Version13612Date20261229140000 extends SimpleMigrationStep {
	public const GONE = ['ai_run', 'ai_run_before', 'ai_chars', 'ai_sample'];

	public function __construct(private IConfig $config) {
	}

	public function postSchemaChange(IOutput $output, Closure $schemaClosure, array $options): void {
		foreach (self::GONE as $k) {
			$this->config->deleteAppValue('fundus', $k);
		}
	}
}
