<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * Better rules for the filing template, proposed by an AI (1.2.7.15, Jo: most documents landed in the wrong binders –
 * the words of a rule are found anywhere in the whole text). The AI does not file documents: it reads samples and
 * proposes rules; Fundus' own engine stays what files them, quick and to be followed.
 *
 * A run (on the admin page, one AI question per step, driven by the page):
 *   start   – the template evaluated over the admin's own documents; per binder a sample (stratified over its tabs,
 *             with documents also caught by other binders), and one from the inbox; binders and folders the admin
 *             keeps from the AI left out.
 *   step    – first the inbox: where would these belong? Then one binder after the other: the AI says where each of
 *             its sampled documents belongs and proposes the binder's and its tabs' rules (words, senders, types,
 *             folders) with a reason.
 *   finish  – the proposed rules tried out on all documents: how many each catches before and after, and how many
 *             of the sampled documents (as the AI placed them) it catches rightly and wrongly.
 *   adopt   – the chosen rows into the template; discard – the run forgotten.
 * The template with what the AI found goes out as JSON (export) – for another cloud or for the Fundus project, whose
 * built-in templates take it over – and comes back in (import).
 */
class AiRules {
	private const RUN = 'ai_run';
	/** The outcome before a run was started – back if the admin cancels at the question (1.2.7.27) */
	private const BEFORE = 'ai_run_before';

	public function __construct(
		private IConfig $config,
		private AiService $ai,
		private BinderService $binders,
		private IndexStore $store,
	) {
	}

	public function run(): ?array {
		$r = json_decode($this->config->getAppValue('fundus', self::RUN, ''), true);
		return is_array($r) ? $r : null;
	}

	private function keep(?array $r): void {
		if ($r === null) {
			$this->config->deleteAppValue('fundus', self::RUN);
			return;
		}
		$this->config->setAppValue('fundus', self::RUN, (string)json_encode($r, JSON_UNESCAPED_UNICODE));
	}

	/** What the page shows of a run: progress, and the rows when finished. */
	public function summary(?array $r = null): ?array {
		$r ??= $this->run();
		if ($r === null) {
			return null;
		}
		$steps = $r['steps'];
		// a run from before 1.2.7.19: its rows get their traffic light now
		foreach ($r['rows'] ?? [] as $i => $row) {
			if (!isset($row['verdict'])) {
				$r['rows'][$i]['verdict'] = $row['new'] === null ? '' : self::verdict($row['old'], $row['new']);
				$r['rows'][$i]['parent'] ??= '';
			}
		}
		// the criteria that decide, to be shown folded under each row (1.2.7.24): a built-in kind's fixed patterns and
		// the words that only name it in a query (not part of its recognition), and the names of all kinds
		$builtin = DocRules::builtinTypes();
		foreach ($r['typeRows'] ?? [] as $i => $row) {
			$r['typeRows'][$i]['pattern'] = $row['isNew'] ? [] : DocTypes::patternWords($row['key']);
			$r['typeRows'][$i]['named'] = $row['isNew'] ? [] : array_values($builtin[$row['key']][1] ?? []);
		}
		$typeNames = [];
		if (($r['rows'] ?? null) !== null) {
			try {
				$rules = DocRules::current();
				foreach ($rules['types'] as $e) {
					$label = DocRules::label($rules, 'types', $e['id']);
					$typeNames[$e['id']] = $label[1] ? $label[0] : $this->binders->tr($label[0]);
				}
			} catch (\Throwable $e) {
				// names stay ids
			}
		}
		return ['base' => $r['base'] ?? BinderTemplate::defaultBase($this->config), 'how' => $this->binders->filingHow(), 'typeNames' => $typeNames, 'started' => $r['started'], 'model' => $r['model'], 'host' => $r['host'], 'at' => $r['at'], 'steps' => count($steps),
			'next' => $steps[$r['at']]['name'] ?? '', 'done' => $r['at'] >= count($steps), 'docs' => $r['docs'], 'usage' => $r['usage'],
			'errors' => $r['errors'], 'rows' => $r['rows'] ?? null, 'adopted' => $r['adopted'] ?? [],
			'inboxBefore' => $r['inboxBefore'] ?? null, 'inboxAfter' => $r['inboxAfter'] ?? null,
			'typesAt' => ($r['typeRows'] ?? null) !== null ? (int)($r['typesAt'] ?? $r['started']) : null,
			'bindersAt' => ($r['rows'] ?? null) !== null ? (int)($r['bindersAt'] ?? $r['started']) : null,
			'scope' => $r['scope'] ?? 'binders', 'typeRows' => $r['typeRows'] ?? null, 'typeAdopted' => $r['typeAdopted'] ?? []];
	}

	/** The template the run is about (1.3.1.8: there are two); before a run the one named. */
	private function template(?string $base = null): array {
		$t = BinderTemplate::stored($this->config, $base ?? ($this->run()['base'] ?? null));
		if ($t['nodes'] === []) {
			throw new \InvalidArgumentException('no template');
		}
		return $t;
	}

	/** Left out by the admin: these binders (keys) and documents in these folders. */
	private function kept(array $s, array $ev): array {
		$skipKeys = [];
		foreach ($s['skip'] as $k) {
			foreach ($ev['nodes'] as $key => $n) {
				if ($key === $k || $this->below($ev['nodes'], $key, $k)) {
					$skipKeys[$key] = true;
				}
			}
		}
		$skipDocs = [];
		foreach (array_keys($skipKeys) as $k) {
			$skipDocs += $ev['sets'][$k] ?? [];
		}
		$folders = array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), $s['folders']);
		if ($folders !== []) {
			foreach ($ev['u'] as $f => $d) {
				$p = mb_strtolower($d['path'], 'UTF-8');
				foreach ($folders as $fo) {
					if ($p === $fo || str_starts_with($p, $fo . '/')) {
						$skipDocs[$f] = true;
						break;
					}
				}
			}
		}
		return [$skipKeys, $skipDocs];
	}

	private function below(array $nodes, string $key, string $top): bool {
		for ($p = $nodes[$key]['parent'] ?? '', $g = 0; $p !== '' && $g < 8; $p = $nodes[$p]['parent'] ?? '', $g++) {
			if ($p === $top) {
				return true;
			}
		}
		return false;
	}

	/** A new run: the samples chosen, nothing asked yet. */
	/**
	 * A new run. $scope (1.2.7.22, Jo): 'both' – document types and filing rules; 'types' or 'binders' – that part
	 * evaluated anew, the other part's outcome of the run before kept.
	 */
	public function start(string $uid, string $scope = 'both', ?string $base = null): array {
		$scope = in_array($scope, ['both', 'types', 'binders'], true) ? $scope : 'both';
		$s = $this->ai->settings();
		if (!$s['on']) {
			throw new \InvalidArgumentException('off');
		}
		$t = $this->template(TemplateList::exists($this->config, $base) ? $base : BinderTemplate::defaultBase($this->config));
		// only the types, no binder kept from the AI: the documents alone, without trying the whole template (1.2.7.27 – quick)
		$ev = $this->binders->templateEval($uid, $scope === 'types' && $s['skip'] === [] ? [] : $t['nodes']);
		[$skipKeys, $skipDocs] = $this->kept($s, $ev);
		$n = $s['sample'];
		mt_srand(crc32($uid . date('Y-m-d')));
		$pick = function (array $ids, int $k) use ($skipDocs): array {
			$ids = array_values(array_diff(array_keys($ids), array_keys($skipDocs)));
			shuffle($ids);
			return array_slice($ids, 0, max(0, $k));
		};
		$steps = [];
		$docs = 0;
		if ($scope !== 'binders') {
			// the document types first (1.2.7.22): the filing's rules ask for them
			foreach ($this->typeSteps($ev['u'], $skipDocs, $n) as $tst) {
				$steps[] = $tst;
				$docs += count($tst['docs'] ?? []);
			}
		}
		$inbox = $scope === 'types' ? [] : $pick($ev['inbox'], max(10, (int)round($n * 1.2)));
		if ($inbox !== []) {
			$steps[] = ['kind' => 'inbox', 'key' => '', 'name' => 'Inbox', 'docs' => $inbox];
		}
		$tops = $scope === 'types' ? [] : array_values(array_filter($ev['nodes'], fn ($x) => $x['parent'] === '' && !isset($skipKeys[$x['key']])));
		usort($tops, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		$docs += count($inbox);
		foreach ($tops as $top) {
			$k = $top['key'];
			$tabs = array_values(array_filter(array_keys($ev['nodes']), fn ($x) => $this->below($ev['nodes'], $x, $k)));
			$chosen = [];
			// over its tabs first, so that each tab is seen …
			$per = $tabs === [] ? 0 : max(2, intdiv($n, count($tabs) + 2));
			foreach ($tabs as $tab) {
				foreach ($pick(array_diff_key($ev['sets'][$tab] ?? [], array_flip($chosen)), $per) as $f) {
					$chosen[] = $f;
				}
			}
			// … then what other binders catch as well (the doubtful ones), then the rest
			$other = [];
			foreach ($ev['nodes'] as $ok => $on) {
				if ($on['parent'] === '' && $ok !== $k) {
					$other += $ev['sets'][$ok] ?? [];
				}
			}
			$mine = $ev['sets'][$k] ?? [];
			foreach ($pick(array_diff_key(array_intersect_key($mine, $other), array_flip($chosen)), max(0, intdiv($n, 3))) as $f) {
				$chosen[] = $f;
			}
			foreach ($pick(array_diff_key($mine, array_flip($chosen)), $n - count($chosen)) as $f) {
				$chosen[] = $f;
			}
			$chosen = array_slice($chosen, 0, $n + 10);
			$docs += count($chosen);
			$steps[] = ['kind' => 'binder', 'key' => $k, 'name' => $top['name'], 'docs' => $chosen];
		}
		if ($scope !== 'types' && ($inbox !== [] || $tops !== [])) {
			// last (1.2.7.26): new binders and tabs, from the papers that fitted no place well – asked only if there are such
			$steps[] = ['kind' => 'places', 'key' => '', 'name' => 'Places', 'docs' => []];
		}
		$r = ['started' => time(), 'uid' => $uid, 'model' => ($s['model'] !== '' ? $s['model'] : $s['modelDefault']), 'host' => $this->ai->host(),
			'steps' => $steps, 'at' => 0, 'docs' => $docs, 'chars' => $docs * $s['chars'], 'labels' => [], 'proposals' => [],
			'errors' => [], 'usage' => ['in' => 0, 'out' => 0], 'rows' => null, 'how' => [], 'scope' => $scope, 'base' => $t['base'],
			'typeLabels' => [], 'typeCues' => [], 'typeProposals' => [], 'newTypes' => [], 'typeRows' => null, 'placeWish' => [], 'newPlaces' => []];
		// the other part's outcome of the run before stays (one part evaluated anew)
		$prev = $this->run();
		if ($prev !== null) {
			$this->config->setAppValue('fundus', self::BEFORE, (string)json_encode($prev, JSON_UNESCAPED_UNICODE));
		} else {
			$this->config->deleteAppValue('fundus', self::BEFORE);
		}
		if ($prev !== null && $scope !== 'both') {
			$keepKeys = $scope === 'types' ? ['rows', 'proposals', 'adopted', 'inboxBefore', 'inboxAfter', 'labels', 'how', 'placeWish', 'newPlaces', 'bindersAt', 'base']
				: ['typeRows', 'typeProposals', 'newTypes', 'typeAdopted', 'typeLabels', 'typeCues', 'typesAt'];
			foreach ($keepKeys as $k) {
				if (array_key_exists($k, $prev)) {
					$r[$k] = $prev[$k];
				}
			}
		}
		$this->keep($r);
		return $this->summary($r);
	}

	/** The next step: one question to the AI. */
	public function step(): array {
		$r = $this->run();
		if ($r === null) {
			throw new \InvalidArgumentException('no run');
		}
		if ($r['at'] >= count($r['steps'])) {
			return $this->summary($r);
		}
		@set_time_limit(900);
		$st = $r['steps'][$r['at']];
		$t = $this->template();
		$byKey = array_column($t['nodes'], null, 'key');
		$ids = $st['docs'];
		if ($st['kind'] === 'binder') {
			// documents from the inbox the AI put here: what its rules miss
			foreach ($r['labels'] as $f => $keys) {
				foreach ($keys as $k) {
					if (($k === $st['key'] || $this->below($this->paths($t['nodes']), $k, $st['key'])) && !in_array((int)$f, $ids, true) && count($ids) < 60) {
						$ids[] = (int)$f;
					}
				}
			}
		}
		if ($st['kind'] === 'types' || $st['kind'] === 'typesynth') {
			return $this->typeStep($r, $st);
		}
		if ($st['kind'] === 'places') {
			return $this->placeStep($r, $t['nodes']);
		}
		[$system, $user] = $this->prompt($t['nodes'], $st, $ids, (array)($r['how'] ?? []));
		try {
			$a = $this->ai->ask($system, $user, 32000, 900);
			$r['usage']['in'] += $a['in'];
			$r['usage']['out'] += $a['out'];
			$j = AiService::json($a['text']);
			if ($j === null) {
				throw new \RuntimeException($this->noJson($a));
			}
			foreach ((array)($j['labels'] ?? []) as $l) {
				$f = (int)($l['id'] ?? 0);
				if ($f > 0 && in_array($f, $ids, true)) {
					$r['labels'][(string)$f] = array_values(array_filter(array_map('strval', (array)($l['keys'] ?? [])), fn ($k) => isset($byKey[$k])));
					// how it was filed, as a person would say it (1.2.7.18): kept for the binder's own question
					$cue = is_array($l['cue'] ?? null) ? $l['cue'] : [];
					$r['how'][(string)$f] = ['kind' => mb_substr((string)($l['kind'] ?? ''), 0, 80, 'UTF-8'), 'about' => mb_substr((string)($l['about'] ?? ''), 0, 120, 'UTF-8'),
						'cue' => mb_substr(trim((string)($cue['by'] ?? '') . ': ' . (string)($cue['value'] ?? ''), ': '), 0, 120, 'UTF-8')];
					// a place a person would make for it (1.2.7.26): gathered, decided on in the last question
					$np = is_array($l['newPlace'] ?? null) ? $l['newPlace'] : null;
					$npName = $np === null ? '' : trim(mb_substr((string)($np['name'] ?? ''), 0, 80, 'UTF-8'));
					if ($npName !== '') {
						$npParent = (string)($np['parent'] ?? '');
						$r['placeWish'][(string)$f] = ['parent' => isset($byKey[$npParent]) ? $npParent : '', 'name' => $npName];
					} else {
						unset($r['placeWish'][(string)$f]);
					}
				}
			}
			if ($st['kind'] === 'binder') {
				foreach ((array)($j['rules'] ?? []) as $k => $rule) {
					if (!isset($byKey[$k]) || !($k === $st['key'] || $this->below($this->paths($t['nodes']), (string)$k, $st['key'])) || !is_array($rule)) {
						continue;
					}
					$clean = BinderService::cleanRules(['words' => $rule['words'] ?? [], 'senders' => $rule['senders'] ?? [], 'folders' => $rule['folders'] ?? [], 'types' => $rule['types'] ?? []]);
					$valid = array_column($this->binders->types(), 'id');
					$clean['types'] = array_values(array_filter($clean['types'], fn ($x) => in_array($x, $valid, true)));
					$r['proposals'][$k] = ['words' => $clean['words'], 'senders' => $clean['senders'], 'folders' => $clean['folders'], 'types' => $clean['types'],
						'reason' => mb_substr(trim((string)($rule['reason'] ?? '')), 0, 600, 'UTF-8')];
				}
			}
		} catch (\Throwable $e) {
			$r['errors'][] = ['step' => $st['name'], 'error' => mb_substr($e->getMessage(), 0, 400, 'UTF-8')];
			if (count(array_filter($r['errors'], fn ($x) => $x['step'] === $st['name'])) >= 2) {
				$r['at']++;   // the same step failed twice: on to the next, it stays as it is
			}
			$this->keep($r);
			throw new \RuntimeException($e->getMessage());
		}
		$r['at']++;
		$this->keep($r);
		return $this->summary($r);
	}

	/**
	 * New binders and tabs (1.2.7.26, Jo: "the AI cannot file into a binder the template does not have"): the papers
	 * the AI wished a place for, with what it said of them, in one question; it keeps places at least two papers ask
	 * for (at most five), merges the same ones and writes their rules. Without wishes nothing is asked.
	 */
	private function placeStep(array $r, array $tnodes): array {
		$wish = (array)($r['placeWish'] ?? []);
		$r['newPlaces'] = [];
		if (count($wish) < 2) {
			$r['at']++;
			$this->keep($r);
			return $this->summary($r);
		}
		$byKey = array_column($tnodes, null, 'key');
		$paths = $this->paths($tnodes);
		$pathOf = function (string $k) use ($byKey): string {
			$p = [];
			for ($m = $byKey[$k] ?? null, $g = 0; $m !== null && $g < 8; $m = $byKey[$m['parent'] ?? ''] ?? null, $g++) {
				array_unshift($p, $m['name']);
			}
			return implode(' › ', $p);
		};
		$tree = [];
		foreach ($tnodes as $n) {
			$rl = $n['rules'];
			$tree[] = $n['key'] . ' | ' . $pathOf($n['key']) . ' | ' . json_encode(['words' => $rl['words'] ?? [], 'senders' => $rl['senders'] ?? [], 'folders' => $rl['folders'] ?? []], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
		}
		sort($tree);
		$ids = array_map('intval', array_keys($wish));
		$rows = $this->store->docs($ids);
		$papers = [];
		foreach ($ids as $f) {
			if (!isset($rows[$f])) {
				continue;
			}
			$w = $wish[(string)$f];
			$papers[] = ['id' => $f, 'name' => (string)$rows[$f]['name'], 'folder' => dirname((string)$rows[$f]['path']), 'wished' => ($w['parent'] !== '' ? $pathOf($w['parent']) . ' › ' : '') . $w['name'],
				'below' => $w['parent'], 'said' => $r['how'][(string)$f] ?? null];
		}
		$system = "You act as a careful person who keeps the binders of a home or small office (\"Fundus\", a Nextcloud app; the papers are mostly German). While filing, some papers had no fitting place, and a new binder or tab was wished for them. Decide which new places a person would really make.
"
			. "- Make a place only for a subject several papers share (at least two of the papers below), and at most five places. The same subject wished under different names is one place – take the plainest German name.
"
			. "- Never a place that duplicates an existing binder or tab (see the tree) – then none.
"
			. "- A place goes below an existing binder or tab (its key) where a person would look for it, or '' for a binder of its own.
"
			. "- Write its rules so that they catch these papers and as little else as possible. A rule catches a paper when ONE of its conditions matches: a word, a sender or a folder; 'types' only narrows. A folder (a Nextcloud path, everything below it caught) whose name tells the subject ('/Projekte/Quelltext') is the surest cue – take the deepest folder holding only this subject; never a general collecting folder ('/', '/Documents', '/Scans', '/Downloads', a mail inbox). Senders next; words only those of the head that only such papers have.
"
			. "- A short reason in German, in plain words.
"
			. "Answer with JSON only, no other text.";
		$user = "The binders and tabs (key | path | rules today):
" . implode("
", $tree)
			. "

Papers that wished a new place (what was wished, below which key, what was said of the paper):
" . json_encode($papers, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
			. "

Answer: {\"places\":[{\"below\":\"key or empty\",\"name\":\"…\",\"words\":[],\"senders\":[],\"folders\":[],\"types\":[],\"reason\":\"…\",\"papers\":[123]}]}";
		try {
			$a = $this->ai->ask($system, $user, 16000, 900);
			$r['usage']['in'] += $a['in'];
			$r['usage']['out'] += $a['out'];
			$j = AiService::json($a['text']);
			if ($j === null) {
				throw new \RuntimeException($this->noJson($a));
			}
			$valid = array_column($this->binders->types(), 'id');
			$taken = [];
			foreach ($tnodes as $n) {
				$taken[(string)($n['parent'] ?? '') . "\x01" . mb_strtolower(trim((string)$n['name']), 'UTF-8')] = true;
			}
			$i = 0;
			foreach ((array)($j['places'] ?? []) as $pl) {
				if (!is_array($pl) || $i >= 5) {
					continue;
				}
				$name = trim(preg_replace('/\s+/u', ' ', mb_substr((string)($pl['name'] ?? ''), 0, 80, 'UTF-8')) ?? '');
				$below = (string)($pl['below'] ?? '');
				$below = isset($byKey[$below]) ? $below : '';
				$depth = 1;
				for ($m = $below, $g = 0; $m !== '' && $g < 8; $m = $paths[$m]['parent'] ?? '', $g++) {
					$depth++;
				}
				$docs = array_values(array_intersect(array_map('intval', (array)($pl['papers'] ?? [])), $ids));
				$tk = $below . "\x01" . mb_strtolower($name, 'UTF-8');
				if ($name === '' || isset($taken[$tk]) || $depth > BinderService::MAX_DEPTH || count($docs) < 2) {
					continue;
				}
				$clean = BinderService::cleanRules(['words' => $pl['words'] ?? [], 'senders' => $pl['senders'] ?? [], 'folders' => $pl['folders'] ?? [], 'types' => $pl['types'] ?? []]);
				$clean['types'] = array_values(array_filter($clean['types'], fn ($x) => in_array($x, $valid, true)));
				if ($clean['words'] === [] && $clean['senders'] === [] && $clean['folders'] === []) {
					continue;   // a place without a condition of its own would only take papers by hand
				}
				$taken[$tk] = true;
				$r['newPlaces']['pnew' . $i] = ['parent' => $below, 'name' => $name, 'tkey' => 'ai' . substr(md5($below . $name . $r['started']), 0, 8),
					'rules' => ['words' => $clean['words'], 'senders' => $clean['senders'], 'folders' => $clean['folders'], 'types' => $clean['types']],
					'reason' => mb_substr(trim((string)($pl['reason'] ?? '')), 0, 600, 'UTF-8'), 'papers' => $docs];
				$i++;
			}
		} catch (\Throwable $e) {
			$r['errors'][] = ['step' => 'Places', 'error' => mb_substr($e->getMessage(), 0, 400, 'UTF-8')];
			if (count(array_filter($r['errors'], fn ($x) => $x['step'] === 'Places')) >= 2) {
				$r['at']++;
			}
			$this->keep($r);
			throw new \RuntimeException($e->getMessage());
		}
		$r['at']++;
		$this->keep($r);
		return $this->summary($r);
	}

	/**
	 * The template with the new places added (1.2.7.26): each as a node below its binder; a binder above it with
	 * conditions of its own (which would hold the new tab's papers back) gets the place's conditions as well – what lies
	 * in a tab lies in its binder. @return array{0:array,1:array<string,list<array>>} nodes, what each place adds above
	 */
	private function withPlaces(array $tnodes, array $places, array $keys): array {
		$add = [];
		foreach ($keys as $pk) {
			$pl = $places[$pk] ?? null;
			if ($pl === null) {
				continue;
			}
			$byKey = array_column($tnodes, null, 'key');
			$add[$pk] = [];
			for ($a = $pl['parent'], $g = 0; $a !== '' && isset($byKey[$a]) && $g < 8; $a = (string)($byKey[$a]['parent'] ?? ''), $g++) {
				$ar = $byKey[$a]['rules'];
				if (($ar['words'] ?? []) === [] && ($ar['senders'] ?? []) === [] && ($ar['folders'] ?? []) === []) {
					continue;   // no conditions of its own: holds nothing back
				}
				$more = [];
				foreach (['words', 'senders', 'folders'] as $f) {
					$have = array_map(fn ($x) => mb_strtolower((string)$x, 'UTF-8'), $ar[$f] ?? []);
					$more[$f] = array_values(array_filter($pl['rules'][$f], fn ($x) => !in_array(mb_strtolower((string)$x, 'UTF-8'), $have, true)));
				}
				if ($more['words'] === [] && $more['senders'] === [] && $more['folders'] === []) {
					continue;
				}
				foreach ($tnodes as &$n) {
					if ($n['key'] === $a) {
						foreach ($more as $f => $l) {
							$n['rules'][$f] = array_values(array_merge($n['rules'][$f] ?? [], $l));
						}
					}
				}
				unset($n);
				$add[$pk][] = ['key' => $a, 'words' => $more['words'], 'senders' => $more['senders'], 'folders' => $more['folders']];
			}
			$tnodes[] = ['key' => $pl['tkey'], 'parent' => $pl['parent'], 'name' => $pl['name'],
				'rules' => $pl['rules'] + ['except' => [], 'media' => ''], 'star' => ''];
		}
		return [$tnodes, $add];
	}

	/** How a rule's words are found – as Fundus is set now (1.2.7.32: in the head by default). */
	private function wordRule(): string {
		$how = $this->binders->filingHow();
		if ($how['where'] === 'all') {
			return "- A word matches ANYWHERE in the document's whole text, case-insensitive; words of 5 letters or more also match as the start of a longer word ('Versicherung' also catches 'Versicherungsschein'). Several words in one entry must all occur. So only words a person files by belong in a rule – those of the head and subject line that only this kind of paper has (a number plate, a policy or contract number, 'Beitragsrechnung', 'Lohnsteuerbescheinigung') – never words that may stand anywhere ('Versicherung', 'Konto', 'Vertrag').\n";
		}
		return "- A word matches only in the document's head – its file name, title, subject line and the first lines of its first page – as a whole word, case-insensitive (with the usual endings: 'Rechnung' also 'Rechnungen', but never as the start of a longer word: 'Depot' does not catch 'Depotauszug'). Several words in one entry must all occur. "
			. ($how['doubt'] ? "A word in the file name, title or subject line is enough; a word only further down in the head needs a second sign – another word of the same rule, or a document type the rule asks for; a word with digits (a number plate, a policy number) is always enough. " : '')
			. "So the words of a rule are those a person files by – of the subject line and the letterhead, which only this kind of paper has ('Beitragsrechnung', 'Lohnsteuerbescheinigung', a contract number) – never words that may stand in other papers' heads too ('Versicherung', 'Konto', 'Vertrag').\n";
	}

	/**
	 * Why an answer was of no use, said so that the admin can do something (1.2.7.33, Jo: "no JSON in the answer"
	 * after switching to a thinking model): cut off – the model thought too long; empty; or the beginning of it.
	 */
	private function noJson(array $a): string {
		if (!empty($a['cut'])) {
			return $this->binders->tr('The answer was cut off – the model wrote (or thought) more than it may. Try again, or choose a model that thinks less (e.g. a “flash” or “instruct” one).');
		}
		$t = trim((string)($a['text'] ?? ''));
		if ($t === '') {
			return $this->binders->tr('The model answered nothing but its thoughts. Try again, or choose another model.');
		}
		return str_replace('{start}', mb_substr(preg_replace('/\s+/u', ' ', $t) ?? $t, 0, 120, 'UTF-8'), $this->binders->tr('The answer held no usable result: “{start} …”'));
	}

	/** key => [parent] (for below()) */
	private function paths(array $tnodes): array {
		$out = [];
		foreach ($tnodes as $n) {
			$out[$n['key']] = ['parent' => (string)($n['parent'] ?? '')];
		}
		return $out;
	}

	/** The question for one step: the whole tree, this binder's rules, the documents. @return array{0:string,1:string} */
	private function prompt(array $tnodes, array $st, array $ids, array $how = []): array {
		$s = $this->ai->settings();
		$types = $this->binders->types();
		$byKey = array_column($tnodes, null, 'key');
		$path = function (string $k) use ($byKey): string {
			$p = [];
			for ($m = $byKey[$k] ?? null, $g = 0; $m !== null && $g < 8; $m = $byKey[$m['parent'] ?? ''] ?? null, $g++) {
				array_unshift($p, $m['name']);
			}
			return implode(' › ', $p);
		};
		$tree = [];
		foreach ($tnodes as $n) {
			$tree[] = $n['key'] . ' | ' . $path($n['key']);
		}
		sort($tree);
		$rules = [];
		if ($st['kind'] === 'binder') {
			foreach ($tnodes as $n) {
				if ($n['key'] === $st['key'] || $this->below($this->paths($tnodes), $n['key'], $st['key'])) {
					$r = $n['rules'];
					$rules[$n['key']] = ['path' => $path($n['key']), 'words' => $r['words'] ?? [], 'senders' => $r['senders'] ?? [], 'folders' => $r['folders'] ?? [],
						'types' => $r['types'] ?? [], 'tabsFromDocuments' => (string)($n['star'] ?? '')];
				}
			}
		}
		$rows = $this->store->docs($ids);
		$heads = $this->store->heads($ids, $s['chars'] * 2, false);
		$cls = $this->store->classesOf($ids);
		$tname = array_column($types, 'name', 'id');
		$docs = [];
		foreach ($ids as $f) {
			if (!isset($rows[$f])) {
				continue;
			}
			$d = $rows[$f];
			$text = trim(preg_replace('/\s+/u', ' ', (string)($heads[$f] ?? '')) ?? '');
			$text = mb_substr($text, 0, $s['chars'], 'UTF-8');
			$title = (string)($d['title'] ?? '');
			if ($s['mask']) {
				$text = AiService::mask($text);
				$title = AiService::mask($title);
			}
			$c = $cls[$f] ?? ['', ''];
			$entry = ['id' => $f, 'name' => (string)$d['name'], 'folder' => dirname((string)$d['path']), 'type' => $tname[$c[0]] ?? $c[0], 'sender' => $s['mask'] ? AiService::mask((string)$c[1]) : (string)$c[1],
				'date' => date('Y-m-d', (int)$d['mtime']), 'title' => $title, 'headOfFirstPage' => $text];
			if (isset($how[(string)$f]) && $st['kind'] === 'binder') {
				$entry['filedEarlier'] = $how[(string)$f];   // what was said of it in the inbox
			}
			$docs[] = $entry;
		}
		// 1.2.7.18 (Jo): the AI files the way a person does at the desk – reads the head of the first page, sees who
		// writes and what kind of paper it is, asks what it is about and where it will be looked for later, puts it there
		// – and names what made it decide. Those cues become the rules: what a person files by, not words found anywhere.
		$system = "You act as a careful person who files paper documents into lever-arch binders with index tabs at home or in a small office (\"Fundus\", a Nextcloud app; the documents are mostly German). You file each document exactly as such a person would:\n"
			. "1. Glance at the head of the first page: the letterhead or sender, the recipient block, the date, the subject line (\"Betreff\"), a reference or customer number. Do not read the small print or later pages.\n"
			. "2. Say what kind of paper it is (invoice, contract, policy, statement, notice, payslip, letter …).\n"
			. "3. Say what it is about – the thing or matter it belongs to: which car (number plate), which flat or house, which insurance, which employer, which bank account, which trip.\n"
			. "4. Ask: where would I look for this paper later? The folder the file lies in often tells it at once ('/Projekte/Quelltext/…' is software development). Put it into that binder and the most fitting tab – the deepest one that fits. A paper may belong in two places only if a person would really keep a copy in both.\n"
			. "5. If no binder fits, it stays in the inbox ([]). Do not force it somewhere. If no binder or tab fits well but a person would clearly make one for this paper and its like (papers of a subject that has no place yet – e.g. a tab 'Softwareentwicklung' in 'Arbeit' for the papers of '/Projekte/Quelltext'), add newPlace: the binder it would go below (its key, or '' for a binder of its own) and the name; keys then hold the binder above, if it fits, or [].\n"
			. "6. Name the cue that decided it – what a person's eye caught: the sender (\"XYZ-VERSICHERUNG\"), a word of the subject line or the head (\"Beitragsrechnung\"), a number (\"B-XY123\"), or the folder the file lies in.\n\n"
			. "From these decisions the binder's rules are made. How the rules work – keep to it exactly:\n"
			. "- A binder or tab catches a document when ONE of its own conditions matches: a word, a sender, or a folder. 'types' (document types) only narrows what the others catch; types alone catch all documents of those types.\n"
			. $this->wordRule()
			. "- A sender is a company or person name (found in the recognised sender or the head of the text) or a mail address or domain ('@xyz.de'). Senders are usually the best cue.\n"
			. "- A folder is a Nextcloud path ('/Projekte/Quelltext'); everything below it is caught. Each paper shows the folder it lies in. A folder whose name tells its subject ('/Projekte/Quelltext', '/Finanzen/Bank', '/Auto/B-XY123') and whose papers you filed here is a sure cue – prefer it to words, and take the deepest folder that holds only this subject. Never a general collecting folder that holds all sorts of papers ('/', '/Documents', '/Dokumente', '/Scans', '/Downloads', '/Arbeit' as a whole, a mail inbox).\n"
			. "- A tab only gets what the binder above it catches as well. A document may stand in several binders.\n"
			. "Answer with JSON only, no other text.";
		$tlist = implode(', ', array_map(fn ($x) => $x['id'] . ' (' . $x['name'] . ')', $types));
		$labelForm = '{"id":123,"kind":"Rechnung","about":"Kfz-Versicherung B-XY123","keys":["key"],"cue":{"by":"sender|word|number|folder","value":"…"},"newPlace":null}';
		if ($st['kind'] === 'inbox') {
			$user = "The binders and tabs (key | path):\n" . implode("\n", $tree)
				. "\n\nThese papers lie in the inbox – no binder took them. File each one as described: what kind of paper, what it is about, where you would look for it later (the keys, or [] for the inbox), and the cue that decided it.\n"
				. "Answer: {\"labels\":[" . $labelForm . "]}\n\nPapers:\n" . json_encode($docs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
		} else {
			$user = "The binders and tabs (key | path):\n" . implode("\n", $tree) . "\n\nDocument types (id (name)): " . $tlist
				. "\n\nThe binder on the desk and its tabs, with the rules that fill them today:\n" . json_encode($rules, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
				. "\n\nPapers that today's rules put into this binder (some wrongly), and papers from the inbox that may belong here:\n" . json_encode($docs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
				. "\n\n1. File each paper as described: what kind, what about, where you would look for it later (keys of any binder or tab, the deepest fitting ones, or [] for the inbox), and the cue that decided it."
				. "\n2. Then write the rules of this binder and each of its tabs (only the keys above) so that they catch what you filed there and as little else as possible: build them from your cues – the senders and head words you filed by. Keep today's conditions that caught the right papers, drop those that caught wrong ones. Words in the language of the papers. Use only the type ids listed. A binder whose tabs are made from the documents (tabsFromDocuments) stays broad enough for them."
				. "\n3. A short reason per key, in German, in plain words – what a person would file there and by what."
				. "\nAnswer: {\"labels\":[" . $labelForm . "],\"rules\":{\"key\":{\"words\":[],\"senders\":[],\"folders\":[],\"types\":[],\"reason\":\"…\"}}}";
		}
		return [$system, $user];
	}

	/** All steps done: the proposed rules tried out against the present ones. */
	public function finish(): array {
		$r = $this->run();
		if ($r === null) {
			throw new \InvalidArgumentException('no run');
		}
		@set_time_limit(900);
		$scope = $r['scope'] ?? 'binders';
		if ($scope !== 'binders') {
			$r = $this->finishTypes($r);
			$r['typesAt'] = time();   // when each part was evaluated, shown beside its button (1.2.7.28)
		}
		if ($scope === 'types') {
			$this->keep($r);
			return $this->summary($r);
		}
		$t = $this->template();
		$old = $this->binders->templateEval($r['uid'], $t['nodes']);
		$places = (array)($r['newPlaces'] ?? []);
		[$withNew, $placeAdd] = $this->withPlaces($this->applied($t['nodes'], $r['proposals'], array_keys($r['proposals'])), $places, array_keys($places));
		$new = $this->binders->templateEval($r['uid'], $withNew, $old['u']);
		$labels = $r['labels'];
		// the papers a new place was made for belong there (and in the binders above it)
		foreach ($places as $pk => $pl) {
			foreach ($pl['papers'] as $f) {
				$labels[(string)$f] = array_values(array_unique(array_merge($labels[(string)$f] ?? [], [$pl['tkey']])));
			}
		}
		$seen = array_fill_keys(array_map('intval', array_keys($labels)), true);
		$truth = [];
		foreach ($labels as $f => $keys) {
			foreach ($keys as $k) {
				$truth[$k][(int)$f] = true;
				// what belongs into a tab belongs into the binders above it as well
				for ($p = $new['nodes'][$k]['parent'] ?? '', $g = 0; $p !== '' && $g < 8; $p = $new['nodes'][$p]['parent'] ?? '', $g++) {
					$truth[$p][(int)$f] = true;
				}
			}
		}
		$rows = [];
		foreach ($old['nodes'] as $k => $n) {
			$score = function (array $set) use ($k, $truth, $seen): array {
				$inSample = array_intersect_key($set, $seen);
				$ok = count(array_intersect_key($inSample, $truth[$k] ?? []));
				return ['count' => count($set), 'ok' => $ok, 'bad' => count($inSample) - $ok, 'missed' => count($truth[$k] ?? []) - $ok];
			};
			$o = $score($old['sets'][$k] ?? []);
			$p = $r['proposals'][$k] ?? null;
			$nw = $p !== null ? $score($new['sets'][$k] ?? []) : null;
			$verdict = $nw === null ? '' : self::verdict($o, $nw);
			$ex = ['in' => [], 'out' => []];
			$growth = null;
			if ($nw !== null) {
				// a few papers that come in or go out with the proposal, the newest first – to see at a glance; ten for a
				// big jump, and which new condition brings the most (1.2.7.40)
				$big = self::blown($o, $nw);
				$ex['in'] = $this->examples(array_diff_key($new['sets'][$k] ?? [], $old['sets'][$k] ?? []), $big ? 10 : 3);
				$ex['out'] = $this->examples(array_diff_key($old['sets'][$k] ?? [], $new['sets'][$k] ?? []));
				if ($big) {
					$growth = ['top' => $this->growth($n['rules'], $p, $old['u'], ($n['rules']['media'] ?? '') === 'images')];
				}
			}
			$rows[] = ['key' => $k, 'path' => $n['path'], 'depth' => count($n['path']), 'parent' => $n['parent'],
				'old' => $o + ['rules' => array_intersect_key($n['rules'], array_flip(['words', 'senders', 'folders', 'types', 'except', 'media']))],
				'new' => $nw === null ? null : $nw + ['rules' => array_intersect_key($p, array_flip(['words', 'senders', 'folders', 'types']))
					+ array_intersect_key($n['rules'], array_flip(['except', 'media']))],
				'reason' => $p['reason'] ?? '', 'verdict' => $verdict, 'better' => $verdict === 'green', 'examples' => $ex, 'growth' => $growth];
		}
		$byName = [];
		foreach ($new['nodes'] as $k => $n) {
			$byName[$k] = implode(' › ', $n['path']);
		}
		foreach ($places as $pk => $pl) {
			$k = $pl['tkey'];
			$set = $new['sets'][$k] ?? [];
			$inSample = array_intersect_key($set, $seen);
			$ok = count(array_intersect_key($inSample, $truth[$k] ?? []));
			$nw = ['count' => count($set), 'ok' => $ok, 'bad' => count($inSample) - $ok, 'missed' => count($truth[$k] ?? []) - $ok];
			$o = ['count' => 0, 'ok' => 0, 'bad' => 0, 'missed' => 0];
			$path = $new['nodes'][$k]['path'] ?? [$pl['name']];
			$rows[] = ['key' => $pk, 'isNew' => true, 'path' => $path, 'depth' => count($path), 'parent' => $pl['parent'],
				'old' => $o + ['rules' => ['words' => [], 'senders' => [], 'folders' => [], 'types' => []]],
				'new' => $nw + ['rules' => $pl['rules']],
				'above' => array_map(fn ($x) => $x + ['path' => $byName[$x['key']] ?? $x['key']], $placeAdd[$pk] ?? []),
				'reason' => $pl['reason'], 'verdict' => self::verdict($o, $nw), 'better' => false, 'examples' => ['in' => $this->examples($set), 'out' => []]];
		}
		usort($rows, fn ($a, $b) => strcmp(implode("\x01", array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $a['path'])), implode("\x01", array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $b['path']))));
		$r['rows'] = $rows;
		$r['inboxBefore'] = count($old['inbox']);
		$r['inboxAfter'] = count($new['inbox']);
		$r['bindersAt'] = time();
		$this->keep($r);
		return $this->summary($r);
	}

	/**
	 * The traffic light of a proposal (1.2.7.19, Jo: a simple aid to decide): green – clearly better and not blown up
	 * (chosen beforehand); red – worse: more wrong ones without more right ones, a lower hit rate, or many times as
	 * many documents; yellow – everything else: too little seen to judge, or right ones lost on the way.
	 * The hit rate: of the sampled papers a rule catches, the share the AI filed there.
	 */
	public static function verdict(array $o, array $n): string {
		$rate = fn (array $x): ?float => $x['ok'] + $x['bad'] > 0 ? $x['ok'] / ($x['ok'] + $x['bad']) : null;
		$ro = $rate($o);
		$rn = $rate($n);
		$blown = self::blown($o, $n);
		if (($n['bad'] > $o['bad'] && $n['ok'] <= $o['ok']) || ($ro !== null && $rn !== null && $rn < $ro - 0.1)) {
			return 'red';
		}
		if ($blown) {
			// many times as many (1.2.7.40, Jo: "the number grows, still red?"): only to be checked when the hits got
			// clearly better and are good now – the sample is small against the thousands it adds; else red
			return $rn !== null && $rn >= 0.8 && ($ro === null || $rn >= $ro + 0.1) ? 'yellow' : 'red';
		}
		$seen = $o['ok'] + $n['ok'] + $o['missed'] + $n['missed'];
		if ($seen === 0 || $n['ok'] < $o['ok'] || ($n['count'] === 0 && $o['ok'] > 0)) {
			return 'yellow';
		}
		if ($n['bad'] < $o['bad'] || $n['ok'] > $o['ok']) {
			return 'green';
		}
		return 'yellow';
	}

	/** Many times as many documents as before. */
	public static function blown(array $o, array $n): bool {
		return $n['count'] > 3 * $o['count'] + 20;
	}

	/**
	 * Why a proposal catches so many more (1.2.7.40): each condition it adds, and how many documents it catches by
	 * itself (with the types it asks for), the most first. @return list<array{kind:string,value:string,n:int}>
	 */
	private function growth(array $oldRules, array $newRules, array $u, bool $images): array {
		$u = $images ? $u : array_filter($u, fn ($d) => empty($d['image']));
		$out = [];
		foreach (['folders', 'senders', 'words'] as $kind) {
			$had = array_map(fn ($x) => mb_strtolower((string)$x, 'UTF-8'), $oldRules[$kind] ?? []);
			foreach ($newRules[$kind] ?? [] as $v) {
				if (in_array(mb_strtolower((string)$v, 'UTF-8'), $had, true)) {
					continue;
				}
				$out[] = ['kind' => $kind, 'value' => (string)$v, 'n' => $this->binders->catches([$kind => [$v], 'types' => $newRules['types'] ?? []], $u)];
			}
		}
		usort($out, fn ($a, $b) => $b['n'] <=> $a['n']);
		return array_slice($out, 0, 5);
	}

	/** Up to three papers of a set (ten for a big jump), the newest first: name and folder. @return list<array{id:int,name:string,folder:string}> */
	private function examples(array $set, int $max = 3): array {
		if ($set === []) {
			return [];
		}
		$ids = array_keys($set);
		$rows = $this->store->docs(count($ids) > 300 ? array_slice($ids, -300) : $ids);
		uasort($rows, fn ($a, $b) => (int)$b['mtime'] <=> (int)$a['mtime']);
		$out = [];
		foreach (array_slice($rows, 0, $max, true) as $f => $d) {
			$out[] = ['id' => (int)$f, 'name' => (string)$d['name'], 'folder' => dirname((string)$d['path'])];
		}
		return $out;
	}

	/** The template's nodes with the proposed rules for these keys (media, except and star kept). */
	private function applied(array $tnodes, array $proposals, array $keys): array {
		foreach ($tnodes as &$n) {
			if (in_array($n['key'], $keys, true) && isset($proposals[$n['key']])) {
				$p = $proposals[$n['key']];
				foreach (['words', 'senders', 'folders', 'types'] as $f) {
					$n['rules'][$f] = $p[$f];
				}
			}
		}
		unset($n);
		return $tnodes;
	}

	/** The chosen rows into the template. */
	public function adopt(array $keys, array $typeKeys = []): array {
		$r = $this->run();
		if ($r === null) {
			throw new \InvalidArgumentException('no run');
		}
		$places = (array)($r['newPlaces'] ?? []);
		$keys = array_values(array_filter(array_map('strval', $keys), fn ($k) => isset($r['proposals'][$k]) || isset($places[$k])));
		if ($keys !== []) {
			$t = $this->template();
			$have = array_column($t['nodes'], 'key');
			// a new place once: not again when it is in the template already (adopted before)
			$pks = array_values(array_filter($keys, fn ($k) => isset($places[$k]) && !in_array($places[$k]['tkey'], $have, true)));
			[$nodes] = $this->withPlaces($this->applied($t['nodes'], $r['proposals'], $keys), $places, $pks);
			BinderTemplate::save($this->config, $t['base'], $nodes, null, 'ai');
			$r['adopted'] = array_values(array_unique(array_merge($r['adopted'] ?? [], $keys)));
		}
		// the document types (1.2.7.22): into the list of types – every document is then recognised anew in the background
		$typeKeys = array_values(array_filter(array_map('strval', $typeKeys), fn ($k) => isset($r['typeProposals'][$k]) || isset($r['newTypes'][$k])));
		if ($typeKeys !== []) {
			$list = $this->typesApplied(DocRules::current()['types'], $r, $typeKeys, true);
			\OCP\Server::get(DocRules::class)->save(['types' => $list], 'ai');
			$r['typeAdopted'] = array_values(array_unique(array_merge($r['typeAdopted'] ?? [], $typeKeys)));
		}
		$this->keep($r);
		return ($this->summary($r) ?? []) + ['count' => count($keys) + count($typeKeys), 'typesChanged' => $typeKeys !== []];
	}

	// ------------------------------------------------------------------ document types (1.2.7.22)

	/**
	 * The questions about the document types: samples of what each type holds today and of what has none, in parts of
	 * 30 papers, then one question that writes the types' words from what the AI saw.
	 * @return list<array>
	 */
	private function typeSteps(array $u, array $skipDocs, int $n): array {
		$ids = array_keys(array_filter($u, fn ($d) => empty($d['image']) && empty($d['clip']) && ($d['kind'] ?? '') !== 'code'));
		$ids = array_values(array_diff($ids, array_keys($skipDocs)));
		$byType = [];
		foreach ($u as $f => $d) {
			if (in_array($f, $ids, true)) {
				$byType[(string)$d['doctype']][] = $f;
			}
		}
		$chosen = [];
		$per = max(3, intdiv($n, 3));
		foreach (DocRules::current()['types'] as $e) {
			if (!empty($e['off'])) {
				continue;
			}
			$list = $byType[$e['id']] ?? [];
			shuffle($list);
			array_push($chosen, ...array_slice($list, 0, $per));
		}
		$none = $byType[''] ?? [];
		shuffle($none);
		array_push($chosen, ...array_slice($none, 0, max(10, $n)));
		$chosen = array_values(array_unique($chosen));
		$steps = [];
		foreach (array_chunk($chosen, 30) as $i => $part) {
			$steps[] = ['kind' => 'types', 'key' => '', 'name' => 'Types', 'part' => $i + 1, 'docs' => $part];
		}
		if ($steps !== []) {
			$steps[] = ['kind' => 'typesynth', 'key' => '', 'name' => 'Types', 'docs' => []];
		}
		return $steps;
	}

	/** The types as the AI is told them: id, name, the words added to it, built in or own. */
	private function typeList(): array {
		$out = [];
		$builtin = DocRules::builtinTypes();
		$rules = DocRules::current();
		foreach ($rules['types'] as $e) {
			if (!empty($e['off'])) {
				continue;
			}
			$label = DocRules::label($rules, 'types', $e['id']);
			$out[] = ['id' => $e['id'], 'name' => $label[1] ? $label[0] : $this->binders->tr($label[0]), 'builtIn' => isset($builtin[$e['id']]),
				'words' => array_values(array_diff($e['words'], $builtin[$e['id']][1] ?? []))];
		}
		return $out;
	}

	private function typeStep(array $r, array $st): array {
		$types = $this->typeList();
		$ids = array_column($types, 'id');
		$system = "You act as a careful person who sorts incoming paper documents by what kind of paper they are – invoice, contract, insurance policy, bank statement, payslip, notice from an authority, letter … (\"Fundus\", a Nextcloud app; the documents are mostly German). You glance at the head of the first page – the letterhead, the subject line (\"Betreff\"), the title – and say what kind of paper it is, as a person would at once. Then you name the cue that told you: the word or words of the head that made it clear (\"Beitragsrechnung\", \"Kontoauszug\", \"Bescheid über\").\n"
			. "How the recognition works: each kind has words; they are looked for in the file name, the title and the beginning of the first page, case-insensitive; words of 5 letters or more also as the start of a longer word. Built-in kinds also have fixed patterns of their own that cannot be removed – only words can be added to them. A kind is chosen when its words stand in the file name or title, or at least twice in the head (one word twice or two of its words) – so give a kind several words that such papers share. A word that also stands in other kinds of papers' heads makes wrong decisions.\n"
			. "Answer with JSON only, no other text.";
		if ($st['kind'] === 'types') {
			$user = "The kinds of paper (id, name, added words):\n" . json_encode($types, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
				. "\n\nFor each paper: which kind it is (one id of the list, or \"none\" when no kind fits), what you would call it in two or three words when it is \"none\", and the cue from its head.\n"
				. "Answer: {\"labels\":[{\"id\":123,\"type\":\"invoice\",\"name\":\"Rechnung\",\"cue\":\"Beitragsrechnung\"}]}\n\nPapers:\n"
				. json_encode($this->docPayload($st['docs']), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
		} else {
			// what the AI said, against what Fundus recognises today: per kind the papers it agreed and disagreed on
			$cls = $this->store->classesOf(array_map('intval', array_keys($r['typeLabels'])));
			$names = array_column($this->store->docs(array_map('intval', array_keys($r['typeLabels']))), 'name', 'file_id');
			$seen = [];
			foreach ($r['typeLabels'] as $f => $ai) {
				$fundus = (string)(($cls[(int)$f] ?? [''])[0]);
				$row = ['paper' => (string)($names[(int)$f] ?? $f), 'fundusSays' => $fundus === '' ? 'none' : $fundus, 'youSaid' => $ai === '' ? 'none' : $ai,
					'cue' => (string)($r['typeCues'][$f] ?? '')];
				$key = $ai !== '' ? $ai : ($fundus !== '' ? $fundus : 'none');
				if (count($seen[$key] ?? []) < 40) {
					$seen[$key][] = $row;
				}
				if ($fundus !== '' && $fundus !== $ai && count($seen[$fundus] ?? []) < 40) {
					$seen[$fundus][] = $row;
				}
			}
			$user = "The kinds of paper (id, name, added words):\n" . json_encode($types, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
				. "\n\nWhat you said of sampled papers against what the recognition says today, by kind:\n" . json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
				. "\n\n1. For each kind whose recognition should change: words to add (from the cues – words only this kind of paper has in its head) and added words to remove (only from its added words; they catch wrong papers). Leave out kinds that need no change."
				. "\n2. New kinds only where several papers you called \"none\" share a kind no listed one fits (at most 5), each with a German name and its words."
				. "\n3. A short reason each, in German, in plain words."
				. "\nAnswer: {\"types\":{\"invoice\":{\"add\":[],\"remove\":[],\"reason\":\"…\"}},\"newTypes\":[{\"name\":\"Depotauszug\",\"words\":[],\"reason\":\"…\"}]}";
		}
		try {
			$a = $this->ai->ask($system, $user, 32000, 900);
			$r['usage']['in'] += $a['in'];
			$r['usage']['out'] += $a['out'];
			$j = AiService::json($a['text']);
			if ($j === null) {
				throw new \RuntimeException($this->noJson($a));
			}
			if ($st['kind'] === 'types') {
				foreach ((array)($j['labels'] ?? []) as $l) {
					$f = (int)($l['id'] ?? 0);
					if ($f > 0 && in_array($f, $st['docs'], true)) {
						$ty = (string)($l['type'] ?? '');
						$r['typeLabels'][(string)$f] = in_array($ty, $ids, true) ? $ty : '';
						$r['typeCues'][(string)$f] = mb_substr(trim((string)($l['cue'] ?? '') . (($l['type'] ?? '') === 'none' && ($l['name'] ?? '') !== '' ? ' (' . $l['name'] . ')' : '')), 0, 120, 'UTF-8');
					}
				}
			} else {
				$clean = fn ($list) => array_values(array_unique(array_filter(array_map(fn ($w) => mb_substr(mb_strtolower(trim((string)$w), 'UTF-8'), 0, 80, 'UTF-8'), (array)$list))));
				foreach ((array)($j['types'] ?? []) as $id => $p) {
					if (in_array((string)$id, $ids, true) && is_array($p)) {
						$r['typeProposals'][(string)$id] = ['add' => $clean($p['add'] ?? []), 'remove' => $clean($p['remove'] ?? []),
							'reason' => mb_substr(trim((string)($p['reason'] ?? '')), 0, 600, 'UTF-8')];
					}
				}
				$i = 0;
				foreach (array_slice((array)($j['newTypes'] ?? []), 0, 5) as $nt) {
					$name = mb_substr(trim((string)($nt['name'] ?? '')), 0, 40, 'UTF-8');
					if ($name !== '' && $clean($nt['words'] ?? []) !== []) {
						$r['newTypes']['cnew' . $i++] = ['name' => $name, 'words' => $clean($nt['words']), 'reason' => mb_substr(trim((string)($nt['reason'] ?? '')), 0, 600, 'UTF-8')];
					}
				}
			}
		} catch (\Throwable $e) {
			$r['errors'][] = ['step' => $st['name'], 'error' => mb_substr($e->getMessage(), 0, 400, 'UTF-8')];
			if (count(array_filter($r['errors'], fn ($x) => $x['step'] === $st['name'])) >= 2) {
				$r['at']++;
			}
			$this->keep($r);
			throw new \RuntimeException($e->getMessage());
		}
		$r['at']++;
		$this->keep($r);
		return $this->summary($r);
	}

	/** The list of types with the proposals for these keys: words added and removed (built-in words stay), new kinds. */
	private function typesApplied(array $list, array $r, array $keys, bool $forSaving = false): array {
		$builtin = DocRules::builtinTypes();
		foreach ($list as &$e) {
			$p = $r['typeProposals'][$e['id']] ?? null;
			if ($p === null || !in_array($e['id'], $keys, true)) {
				continue;
			}
			$base = $builtin[$e['id']][1] ?? [];
			$words = array_values(array_unique(array_merge($e['words'], $p['add'])));
			$e['words'] = array_values(array_filter($words, fn ($w) => in_array($w, $base, true) || !in_array($w, $p['remove'], true)));
		}
		unset($e);
		foreach ($r['newTypes'] ?? [] as $key => $nt) {
			if (in_array($key, $keys, true)) {
				// saved: a new own kind gets its id from DocRules::save(); tried out: this key
				$list[] = ['id' => $forSaving ? '' : $key, 'name' => $nt['name'], 'words' => $nt['words'], 'off' => false, 'builtin' => false];
			}
		}
		return $list;
	}

	/** The papers this run's types were asked about, as the AI is given them. */
	private function docPayload(array $ids): array {
		$s = $this->ai->settings();
		$rows = $this->store->docs($ids);
		$heads = $this->store->heads($ids, $s['chars'] * 2, false);
		$out = [];
		foreach ($ids as $f) {
			if (!isset($rows[$f])) {
				continue;
			}
			$d = $rows[$f];
			$text = mb_substr(trim(preg_replace('/\s+/u', ' ', (string)($heads[$f] ?? '')) ?? ''), 0, $s['chars'], 'UTF-8');
			$title = (string)($d['title'] ?? '');
			if ($s['mask']) {
				$text = AiService::mask($text);
				$title = AiService::mask($title);
			}
			$out[] = ['id' => $f, 'name' => (string)$d['name'], 'title' => $title, 'headOfFirstPage' => $text];
		}
		return $out;
	}

	/**
	 * The proposed words tried out: every document recognised with today's list and with the proposals (types set by
	 * hand stay), counted per kind; of the sampled papers, how many each kind catches rightly and wrongly.
	 */
	private function finishTypes(array $r): array {
		$keys = array_merge(array_keys($r['typeProposals'] ?? []), array_keys($r['newTypes'] ?? []));
		if ($keys === []) {
			$r['typeRows'] = [];
			return $r;
		}
		$oldRules = DocRules::current();
		$newRules = ['types' => $this->typesApplied($oldRules['types'], $r, $keys)];
		$u = $this->binders->templateEval($r['uid'], BinderTemplate::stored($this->config, $r['base'] ?? null)['nodes'])['u'];
		$ids = array_keys(array_filter($u, fn ($d) => empty($d['image'])));
		$old = [];
		$new = [];
		foreach (array_chunk($ids, 400) as $chunk) {
			$rows = $this->store->docs($chunk);
			$heads = $this->store->heads($chunk, 3000, false);
			$cls = $this->store->classesOf($chunk);
			foreach ($chunk as $f) {
				if (!isset($rows[$f])) {
					continue;
				}
				$c = $cls[$f] ?? ['', '', '', '', 0];
				if (((int)($c[4] ?? 0)) & IndexStore::HAND_TYPE) {
					$old[$f] = $new[$f] = (string)$c[0];   // set by hand: stays
					continue;
				}
				$text = (string)($heads[$f] ?? '');
				$old[$f] = DocTypes::classify($rows[$f], $text, $oldRules)[0];
				$new[$f] = DocTypes::classify($rows[$f], $text, $newRules)[0];
			}
		}
		$labels = $r['typeLabels'] ?? [];
		$score = function (array $pred, string $k) use ($labels): array {
			$ok = 0;
			$bad = 0;
			$missed = 0;
			foreach ($labels as $f => $ai) {
				$p = $pred[(int)$f] ?? '';
				if ($p === $k) {
					$ai === $k ? $ok++ : $bad++;
				} elseif ($ai === $k) {
					$missed++;
				}
			}
			return ['count' => count(array_filter($pred, fn ($x) => $x === $k)), 'ok' => $ok, 'bad' => $bad, 'missed' => $missed];
		};
		$names = [];
		foreach ($this->typeList() as $tl) {
			$names[$tl['id']] = $tl['name'];
		}
		$wordsOf = array_column($newRules['types'], 'words', 'id');
		$oldWords = array_column($oldRules['types'], 'words', 'id');
		$rows = [];
		foreach ($keys as $k) {
			$isNew = isset($r['newTypes'][$k]);
			$o = $isNew ? ['count' => 0, 'ok' => 0, 'bad' => 0, 'missed' => 0] : $score($old, $k);
			$n = $score($new, $k);
			// the AI's "none" papers it named like this new kind: counted as right for it
			$in = array_keys(array_filter($new, fn ($x, $f) => $x === $k && ($old[$f] ?? '') !== $k, ARRAY_FILTER_USE_BOTH));
			$out = array_keys(array_filter($old, fn ($x, $f) => $x === $k && ($new[$f] ?? '') !== $k, ARRAY_FILTER_USE_BOTH));
			$verdict = self::verdict($o, $n);
			$p = $isNew ? $r['newTypes'][$k] : $r['typeProposals'][$k];
			$rows[] = ['key' => $k, 'name' => $isNew ? $p['name'] : ($names[$k] ?? $k), 'isNew' => $isNew,
				'old' => $o + ['words' => $isNew ? [] : array_values($oldWords[$k] ?? [])], 'new' => $n + ['words' => array_values($wordsOf[$k] ?? [])],
				'reason' => $p['reason'] ?? '', 'verdict' => $verdict,
				'examples' => ['in' => $this->examples(array_fill_keys($in, true)), 'out' => $this->examples(array_fill_keys($out, true))]];
		}
		usort($rows, fn ($a, $b) => [$a['isNew'] ? 1 : 0, mb_strtolower($a['name'], 'UTF-8')] <=> [$b['isNew'] ? 1 : 0, mb_strtolower($b['name'], 'UTF-8')]);
		$r['typeRows'] = $rows;
		return $r;
	}

	/**
	 * The template was reset to a built-in one (1.2.7.36, Jo): the AI's outcome for the filing belongs to the template
	 * that is gone – rows, proposals, new places and when it was evaluated are dropped; the document types' part stays
	 * (their list is not touched by the reset).
	 */
	public function templateReset(string $base = ''): void {
		$r = $this->run();
		if ($r === null || ($base !== '' && ($r['base'] ?? BinderTemplate::defaultBase($this->config)) !== $base)) {
			return;
		}
		foreach (['rows', 'proposals', 'adopted', 'inboxBefore', 'inboxAfter', 'labels', 'how', 'placeWish', 'newPlaces', 'bindersAt'] as $k) {
			unset($r[$k]);
		}
		$r['rows'] = null;
		$r['labels'] = [];
		$r['proposals'] = [];
		$r['steps'] = array_values(array_filter($r['steps'], fn ($s) => in_array($s['kind'] ?? '', ['types', 'typesynth'], true)));
		$r['at'] = min((int)$r['at'], count($r['steps']));
		$this->keep(($r['typeRows'] ?? null) === null ? null : $r);
	}

	/** A template of the admin's own is gone (1.3.1.9): a run about it would land in another one. */
	public function templateGone(string $base): void {
		if (($this->run()['base'] ?? '') === $base) {
			$this->discard();
		}
		$b = json_decode((string)$this->config->getAppValue('fundus', self::BEFORE, ''), true);
		if (is_array($b) && ($b['base'] ?? '') === $base) {
			$this->config->deleteAppValue('fundus', self::BEFORE);
		}
	}

	public function discard(): void {
		$this->keep(null);
		$this->config->deleteAppValue('fundus', self::BEFORE);
	}

	/** Cancelled at the question before anything was sent (1.2.7.27, Jo): the outcome of before is there again. */
	public function cancelStart(): ?array {
		$before = json_decode($this->config->getAppValue('fundus', self::BEFORE, ''), true);
		$this->config->deleteAppValue('fundus', self::BEFORE);
		$r = $this->run();
		if ($r !== null && (int)$r['at'] > 0) {
			return $this->summary($r);   // already asked: nothing to undo
		}
		$this->keep(is_array($before) ? $before : null);
		return is_array($before) ? $this->summary($before) : null;
	}

	/** The template as JSON, with what the last AI run found (for another cloud, or for the Fundus project). */
	public function export(string $version, ?string $base = null): array {
		$t = BinderTemplate::stored($this->config, $base);
		$r = $this->run();
		$mine = $r !== null && ($r['base'] ?? BinderTemplate::defaultBase($this->config)) === $t['base'];   // the AI's outcome of this template only
		$out = ['kind' => 'fundus-binder-template', 'fundus' => $version, 'exported' => date('c'), 'base' => $t['base'],
			'name' => TemplateList::name($this->config, $t['base'], fn ($x) => $this->binders->tr($x)), 'own' => BinderTemplate::own(),
			'types' => $this->binders->types(), 'nodes' => $t['nodes'], 'docTypes' => DocRules::current()['types'], 'docWords' => DocRules::WORDS];
		if ($r !== null && ($r['typeRows'] ?? null) !== null) {
			$out['aiTypes'] = ['adopted' => $r['typeAdopted'] ?? [], 'rows' => array_map(fn ($x) => ['key' => $x['key'], 'name' => $x['name'], 'new' => $x['isNew'],
				'old' => $x['old'], 'proposed' => $x['new'], 'reason' => $x['reason']], $r['typeRows'])];
		}
		if ($mine && ($r['rows'] ?? null) !== null) {
			$out['ai'] = ['started' => date('c', (int)$r['started']), 'model' => $r['model'], 'documents' => $r['docs'], 'usage' => $r['usage'],
				'adopted' => $r['adopted'] ?? [], 'inboxBefore' => $r['inboxBefore'] ?? null, 'inboxAfter' => $r['inboxAfter'] ?? null,
				'rows' => array_map(fn ($x) => ['key' => $x['key'], 'path' => implode(' › ', $x['path']), 'old' => $x['old'], 'new' => $x['new'], 'reason' => $x['reason']], $r['rows'])];
		}
		return $out;
	}

	/** A template from such a JSON replaces the present one. */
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
