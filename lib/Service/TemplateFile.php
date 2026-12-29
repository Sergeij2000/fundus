<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * A filing template as a JSON file, out and in (1.2.7.15; a class of its own since 1.3.6.12, when the AI's proposals it came with were
 * taken out): for another cloud, or for the Fundus project, whose built-in templates take it over. The document types go with it.
 * Files made before 1.3.6.12 may hold what an AI had found ("ai", "aiTypes"): read over. Test: tests/server/template_file.php.
 */
final class TemplateFile {
	public function __construct(private IConfig $config, private BinderService $binders) {
	}

	public function export(string $version, ?string $base = null): array {
		$t = BinderTemplate::stored($this->config, $base);
		return ['kind' => 'fundus-binder-template', 'fundus' => $version, 'exported' => date('c'), 'base' => $t['base'],
			'name' => TemplateList::name($this->config, $t['base'], fn ($x) => $this->binders->tr($x)), 'own' => BinderTemplate::own(),
			'types' => $this->binders->types(), 'nodes' => $t['nodes'], 'docTypes' => DocRules::current()['types'], 'docWords' => DocRules::WORDS];
	}

	/** A template from such a file replaces the present one. */
	public function import(string $json, ?string $on = null): array {
		$j = json_decode($json, true);
		if (!is_array($j) || ($j['kind'] ?? '') !== 'fundus-binder-template' || !is_array($j['nodes'] ?? null) || $j['nodes'] === []) {
			throw new \InvalidArgumentException('not a Fundus template');
		}
		// into the template it was made from; a file that names none (a user's filing): the one on the page
		// (into one the admin made: always the one on the page – that is how it is filled, 1.3.1.9)
		$base = $on !== null && $on !== '' && TemplateList::isOwn($on) && TemplateList::exists($this->config, $on) ? $on
			: (is_string($j['base'] ?? null) && TemplateList::exists($this->config, $j['base']) ? $j['base'] : (string)$on);
		$kept = BinderTemplate::save($this->config, $base, $j['nodes'], is_array($j['own'] ?? null) ? $j['own'] : null, 'import');
		// the document types with it (1.2.7.22): when the file holds them
		if (is_array($j['docTypes'] ?? null) && $j['docTypes'] !== []) {
			\OCP\Server::get(DocRules::class)->save(['types' => $j['docTypes'], 'words' => (int)($j['docWords'] ?? 1)], 'import');
		}
		return ['base' => $kept['base'], 'nodes' => count($kept['nodes']), 'types' => is_array($j['docTypes'] ?? null) ? count($j['docTypes']) : 0];
	}
}
