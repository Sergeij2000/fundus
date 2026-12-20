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
		return ['started' => $r['started'], 'model' => $r['model'], 'host' => $r['host'], 'at' => $r['at'], 'steps' => count($steps),
			'next' => $steps[$r['at']]['name'] ?? '', 'done' => $r['at'] >= count($steps), 'docs' => $r['docs'], 'usage' => $r['usage'],
			'errors' => $r['errors'], 'rows' => $r['rows'] ?? null, 'adopted' => $r['adopted'] ?? [],
			'inboxBefore' => $r['inboxBefore'] ?? null, 'inboxAfter' => $r['inboxAfter'] ?? null];
	}

	private function template(): array {
		$t = BinderTemplate::stored();
		if ($t === null || $t['nodes'] === []) {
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
	public function start(string $uid): array {
		$s = $this->ai->settings();
		if (!$s['on']) {
			throw new \InvalidArgumentException('off');
		}
		$t = $this->template();
		$ev = $this->binders->templateEval($uid, $t['nodes']);
		[$skipKeys, $skipDocs] = $this->kept($s, $ev);
		$n = $s['sample'];
		mt_srand(crc32($uid . date('Y-m-d')));
		$pick = function (array $ids, int $k) use ($skipDocs): array {
			$ids = array_values(array_diff(array_keys($ids), array_keys($skipDocs)));
			shuffle($ids);
			return array_slice($ids, 0, max(0, $k));
		};
		$steps = [];
		$inbox = $pick($ev['inbox'], max(10, (int)round($n * 1.2)));
		if ($inbox !== []) {
			$steps[] = ['kind' => 'inbox', 'key' => '', 'name' => 'Inbox', 'docs' => $inbox];
		}
		$tops = array_values(array_filter($ev['nodes'], fn ($x) => $x['parent'] === '' && !isset($skipKeys[$x['key']])));
		usort($tops, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		$docs = count($inbox);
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
		$r = ['started' => time(), 'uid' => $uid, 'model' => ($s['model'] !== '' ? $s['model'] : $s['modelDefault']), 'host' => $this->ai->host(),
			'steps' => $steps, 'at' => 0, 'docs' => $docs, 'chars' => $docs * $s['chars'], 'labels' => [], 'proposals' => [],
			'errors' => [], 'usage' => ['in' => 0, 'out' => 0], 'rows' => null, 'how' => []];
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
		[$system, $user] = $this->prompt($t['nodes'], $st, $ids, (array)($r['how'] ?? []));
		try {
			$a = $this->ai->ask($system, $user, 12000);
			$r['usage']['in'] += $a['in'];
			$r['usage']['out'] += $a['out'];
			$j = AiService::json($a['text']);
			if ($j === null) {
				throw new \RuntimeException('no JSON in the answer');
			}
			foreach ((array)($j['labels'] ?? []) as $l) {
				$f = (int)($l['id'] ?? 0);
				if ($f > 0 && in_array($f, $ids, true)) {
					$r['labels'][(string)$f] = array_values(array_filter(array_map('strval', (array)($l['keys'] ?? [])), fn ($k) => isset($byKey[$k])));
					// how it was filed, as a person would say it (1.2.7.18): kept for the binder's own question
					$cue = is_array($l['cue'] ?? null) ? $l['cue'] : [];
					$r['how'][(string)$f] = ['kind' => mb_substr((string)($l['kind'] ?? ''), 0, 80, 'UTF-8'), 'about' => mb_substr((string)($l['about'] ?? ''), 0, 120, 'UTF-8'),
						'cue' => mb_substr(trim((string)($cue['by'] ?? '') . ': ' . (string)($cue['value'] ?? ''), ': '), 0, 120, 'UTF-8')];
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
			. "4. Ask: where would I look for this paper later? Put it into that binder and the most fitting tab – the deepest one that fits. A paper may belong in two places only if a person would really keep a copy in both.\n"
			. "5. If no binder fits, it stays in the inbox ([]). Do not force it somewhere.\n"
			. "6. Name the cue that decided it – what a person's eye caught: the sender (\"HUK-COBURG\"), a word of the subject line or the head (\"Beitragsrechnung\"), a number (\"B-VF533\"), or the folder the file lies in.\n\n"
			. "From these decisions the binder's rules are made. How the rules work – keep to it exactly:\n"
			. "- A binder or tab catches a document when ONE of its own conditions matches: a word, a sender, or a folder. 'types' (document types) only narrows what the others catch; types alone catch all documents of those types.\n"
			. "- A word matches ANYWHERE in the document's whole text, case-insensitive; words of 5 letters or more also match as the start of a longer word ('Versicherung' also catches 'Versicherungsschein'). Several words in one entry must all occur. So only words a person files by belong in a rule – those of the head and subject line that only this kind of paper has (a number plate, a policy or contract number, 'Beitragsrechnung', 'Lohnsteuerbescheinigung') – never words that may stand anywhere ('Versicherung', 'Konto', 'Vertrag').\n"
			. "- A sender is a company or person name (found in the recognised sender or the head of the text) or a mail address or domain ('@huk.de'). Senders are usually the best cue.\n"
			. "- A folder is a Nextcloud path ('/Finanzen/Bank'); everything below it is caught. Only for a folder that holds nothing but this binder's papers – never a person's general work or project folder.\n"
			. "- A tab only gets what the binder above it catches as well. A document may stand in several binders.\n"
			. "Answer with JSON only, no other text.";
		$tlist = implode(', ', array_map(fn ($x) => $x['id'] . ' (' . $x['name'] . ')', $types));
		$labelForm = '{"id":123,"kind":"Rechnung","about":"Kfz-Versicherung B-VF533","keys":["key"],"cue":{"by":"sender|word|number|folder","value":"…"}}';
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
		$t = $this->template();
		$old = $this->binders->templateEval($r['uid'], $t['nodes']);
		$new = $this->binders->templateEval($r['uid'], $this->applied($t['nodes'], $r['proposals'], array_keys($r['proposals'])), $old['u']);
		$labels = $r['labels'];
		$seen = array_fill_keys(array_map('intval', array_keys($labels)), true);
		$truth = [];
		foreach ($labels as $f => $keys) {
			foreach ($keys as $k) {
				$truth[$k][(int)$f] = true;
				// what belongs into a tab belongs into the binders above it as well
				for ($p = $old['nodes'][$k]['parent'] ?? '', $g = 0; $p !== '' && $g < 8; $p = $old['nodes'][$p]['parent'] ?? '', $g++) {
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
			if ($nw !== null) {
				// a few papers that come in or go out with the proposal, the newest first – to see at a glance
				$ex['in'] = $this->examples(array_diff_key($new['sets'][$k] ?? [], $old['sets'][$k] ?? []));
				$ex['out'] = $this->examples(array_diff_key($old['sets'][$k] ?? [], $new['sets'][$k] ?? []));
			}
			$rows[] = ['key' => $k, 'path' => $n['path'], 'depth' => count($n['path']), 'parent' => $n['parent'],
				'old' => $o + ['rules' => array_intersect_key($n['rules'], array_flip(['words', 'senders', 'folders', 'types']))],
				'new' => $nw === null ? null : $nw + ['rules' => array_intersect_key($p, array_flip(['words', 'senders', 'folders', 'types']))],
				'reason' => $p['reason'] ?? '', 'verdict' => $verdict, 'better' => $verdict === 'green', 'examples' => $ex];
		}
		usort($rows, fn ($a, $b) => strcmp(implode("\x01", array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $a['path'])), implode("\x01", array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $b['path']))));
		$r['rows'] = $rows;
		$r['inboxBefore'] = count($old['inbox']);
		$r['inboxAfter'] = count($new['inbox']);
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
		$blown = $n['count'] > 3 * $o['count'] + 20;
		if ($blown || ($n['bad'] > $o['bad'] && $n['ok'] <= $o['ok']) || ($ro !== null && $rn !== null && $rn < $ro - 0.1)) {
			return 'red';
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

	/** Up to three papers of a set, the newest first: name and folder. @return list<array{id:int,name:string,folder:string}> */
	private function examples(array $set): array {
		if ($set === []) {
			return [];
		}
		$ids = array_keys($set);
		$rows = $this->store->docs(count($ids) > 300 ? array_slice($ids, -300) : $ids);
		uasort($rows, fn ($a, $b) => (int)$b['mtime'] <=> (int)$a['mtime']);
		$out = [];
		foreach (array_slice($rows, 0, 3, true) as $f => $d) {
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
	public function adopt(array $keys): array {
		$r = $this->run();
		if ($r === null) {
			throw new \InvalidArgumentException('no run');
		}
		$t = $this->template();
		$keys = array_values(array_filter(array_map('strval', $keys), fn ($k) => isset($r['proposals'][$k])));
		BinderTemplate::save($this->config, $t['base'], $this->applied($t['nodes'], $r['proposals'], $keys));
		$r['adopted'] = array_values(array_unique(array_merge($r['adopted'] ?? [], $keys)));
		$this->keep($r);
		return ($this->summary($r) ?? []) + ['count' => count($keys)];
	}

	public function discard(): void {
		$this->keep(null);
	}

	/** The template as JSON, with what the last AI run found (for another cloud, or for the Fundus project). */
	public function export(string $version): array {
		$t = BinderTemplate::stored() ?? ['base' => '', 'nodes' => []];
		$r = $this->run();
		$out = ['kind' => 'fundus-binder-template', 'fundus' => $version, 'exported' => date('c'), 'base' => $t['base'], 'own' => BinderTemplate::own(),
			'types' => $this->binders->types(), 'nodes' => $t['nodes']];
		if ($r !== null && ($r['rows'] ?? null) !== null) {
			$out['ai'] = ['started' => date('c', (int)$r['started']), 'model' => $r['model'], 'documents' => $r['docs'], 'usage' => $r['usage'],
				'adopted' => $r['adopted'] ?? [], 'inboxBefore' => $r['inboxBefore'] ?? null, 'inboxAfter' => $r['inboxAfter'] ?? null,
				'rows' => array_map(fn ($x) => ['key' => $x['key'], 'path' => implode(' › ', $x['path']), 'old' => $x['old'], 'new' => $x['new'], 'reason' => $x['reason']], $r['rows'])];
		}
		return $out;
	}

	/** A template from such a JSON replaces the present one. */
	public function import(string $json): array {
		$j = json_decode($json, true);
		if (!is_array($j) || ($j['kind'] ?? '') !== 'fundus-binder-template' || !is_array($j['nodes'] ?? null) || $j['nodes'] === []) {
			throw new \InvalidArgumentException('not a Fundus template');
		}
		$base = in_array($j['base'] ?? '', ['private', 'company', 'own'], true) ? (string)$j['base'] : 'own';
		$kept = BinderTemplate::save($this->config, $base, $j['nodes'], is_array($j['own'] ?? null) ? $j['own'] : null);
		return ['nodes' => count($kept['nodes'] ?? $kept)];
	}
}
