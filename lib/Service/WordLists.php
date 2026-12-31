<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;
use OCP\IL10N;

/**
 * DOCUMENT RECOGNITION – THE WORDS SHOWN AND CHANGED (1.3.6.49, Jo: "internal definitions are always bad"). The lists themselves: LISTS in DocWords (rule 7);
 * here is what the administration page gets and sends (js/admin 09-words.js).
 *
 * RULES
 *  1. Kept is only what the administrator changed: words added, built-in ones switched off ('doc_words'). So a later version's words come by themselves, and
 *     his changes stay with every update.
 *  2. A built-in word is switched off, never removed: it stays in sight and can be had again. An own one is gone.
 *  3. A change makes every entry be recognised anew (DocWords::mark() in IndexStore::classRule()) – hours in the background with some 100,000 of them. That is why
 *     the page collects the changes and sends them together ("Apply").
 *  4. A word is taken as it is typed. "*" at its beginning or end stands for any letters; no other sign has a meaning.
 *  5. What an update brought is marked as new until the next one.
 *  6. Kinds of document had words of their own before (DocRules): they are shown here, too, and kept here from the first change on.
 *  7. Kinds of one's own (1.3.6.51, Jo): a name and its words, one of them on the first page is enough. The name, and which kinds are switched off, stand in
 *     DocRules; the words here, as 'kind_' and the kind's number. A new one comes with an id beginning with "new" and gets its number when it is saved.
 *  8. Lists of pairs ("left = right", DocWords::pairs()) take only what fits their form.
 * Test: tests/server/word_lists.php, tests/ui/word_lists.js
 */
class WordLists {
	private const MOST = 300;

	public function __construct(private IConfig $config, private DocRules $rules) {
	}

	/** All that is changed: rule 1, with rule 6. */
	private function own(): array {
		$own = DocWords::own();
		foreach ($this->rules->inherited() as $id => $x) {
			foreach ($x['add'] ?? [] as $lang => $words) {
				$own[$id]['add'][$lang] = array_values(array_unique(array_merge($own[$id]['add'][$lang] ?? [], $words)));
			}
			if (isset($x['off'])) {   // small letters there, as shown here
				$shown = array_filter($this->shown($id), fn ($w) => in_array(mb_strtolower($w, 'UTF-8'), $x['off'], true));
				$own[$id]['off'] = array_values(array_unique(array_merge($own[$id]['off'] ?? [], $shown)));
			}
		}
		return $own;
	}

	/** The built-in words of a list as they are shown. @return list<string> */
	private function shown(string $id): array {
		$out = [];
		foreach (['de', 'en', 'any'] as $lang) {
			foreach (DocWords::LISTS[$id][$lang] ?? [] as $k => $v) {
				$out[] = is_int($k) ? $v : $k;
			}
		}
		return $out;
	}

	/** What a word of this kind of document does, by its points (DocWords::TYPES; 4 are needed). */
	private static function weight(string $id): string {
		return match (max(2, min(4, DocWords::TYPES[substr($id, 5)]['w'][1] ?? 4))) {
			4 => 'One of these words is enough.',
			3 => 'Two of these words, or one in the file name.',
			default => 'Three of these words, or one in the file name.',
		};
	}

	/** @return array{groups:list<array>,changed:int} */
	public function view(IL10N $l, string $version): array {
		$own = $this->own();
		$new = $this->news($version);
		$types = $this->rules->load()['types'];
		$out = [];
		$changed = 0;
		foreach (DocWords::GROUPS as $g => [$name, $hint, $fixed]) {
			$lists = $g === 'kind' ? $this->ownKinds($own, $changed) : [];   // one's own first, in sight
			$part = '';
			$here = array_filter(DocWords::LISTS, fn ($x) => $x['group'] === $g);
			$order = array_flip(array_keys(DocWords::PARTS));
			uasort($here, fn ($a, $b) => ($order[$a['part'] ?? ''] ?? -1) <=> ($order[$b['part'] ?? ''] ?? -1));   // each heading once, whatever the order there
			foreach ($here as $id => $x) {
				$rows = [];
				foreach (['de', 'en', 'any'] as $lang) {
					$words = [];
					foreach ($x[$lang] ?? [] as $k => $v) {
						$w = is_int($k) ? $v : $k;
						$off = in_array($w, $own[$id]['off'] ?? [], true);
						$changed += $off ? 1 : 0;
						$words[] = ['w' => $w] + ($off ? ['off' => true] : []) + (in_array($w, $new[$id] ?? [], true) ? ['new' => true] : []);
					}
					foreach ($own[$id]['add'][$lang] ?? [] as $w) {
						$changed++;
						$words[] = ['w' => $w, 'own' => true];
					}
					if (isset($x[$lang])) {   // also an empty one: it can get words
						$rows[] = ['lang' => $lang, 'words' => $words];
					}
				}
				$say = $x['hint'] ?: (str_starts_with($id, 'kind_') ? self::weight($id) : '');
				$head = DocWords::PARTS[$x['part'] ?? ''] ?? null;
				$kind = str_starts_with($id, 'kind_') ? substr($id, 5) : '';
				$is = $kind === '' ? [] : (array_column($types, null, 'id')[$kind] ?? []);
				$changed += empty($is['off']) ? 0 : 1;
				$lists[] = ($head !== null && $part !== $x['part'] ? ['part' => [$l->t($head[0]), $head[1] === '' ? '' : $l->t($head[1])]] : [])
					+ ['id' => $id, 'title' => ($is['name'] ?? '') ?: $l->t($x['title']), 'hint' => ($say === '' ? '' : $l->t($say)) . (in_array($kind, BinderService::SPEAKING_TYPES, true) ? ' ' . $l->t('A binder with a tab for this kind takes such documents more easily.') : ''), 'case' => !empty($x['case']), 'names' => !empty($x['names']), 'rows' => $rows]
					+ ($kind === '' ? [] : ['kind' => $kind, 'off' => !empty($is['off'])]) + (isset($x['pairs']) ? ['pairs' => $x['pairs']] : []) + (DocWords::atOnce($id) ? ['now' => true] : []);
				$part = $x['part'] ?? '';
			}
			$out[] = ['id' => $g, 'name' => $l->t($name), 'hint' => $l->t($hint), 'fixed' => $l->t($fixed), 'lists' => $lists];
		}
		return ['groups' => $out, 'changed' => $changed];
	}

	/** Rule 7: the administrator's own kinds as lists. */
	private function ownKinds(array $own, int &$changed): array {
		$out = [];
		foreach ($this->rules->load()['types'] as $e) {
			if (!isset(DocWords::TYPES[$e['id']])) {
				$changed++;
				$words = array_merge([], ...array_values($own['kind_' . $e['id']]['add'] ?? []));
				$out[] = ['id' => 'kind_' . $e['id'], 'title' => $e['name'], 'hint' => '', 'case' => false, 'names' => false, 'kind' => $e['id'], 'own' => true, 'off' => !empty($e['off']),
					'rows' => [['lang' => 'any', 'words' => array_map(fn ($w) => ['w' => $w, 'own' => true], $words)]]];
			}
		}
		return $out;
	}

	/**
	 * Takes the changes as a whole: list => add (language => words), off. $kinds: ['own' => list of [id, name, off], 'off' => built-in ones switched off];
	 * null: the kinds stay as they are. @return bool are they others than before?
	 */
	public function save(array $in, ?array $kinds = null): bool {
		$out = [];
		$before = $this->own();
		$had = array_column(array_filter($this->rules->load()['types'], fn ($e) => !isset(DocWords::TYPES[$e['id']])), null, 'id');
		$mine = $kinds === null ? null : [];
		foreach (array_slice((array)($kinds['own'] ?? []), 0, self::MOST) as $k) {
			$name = is_array($k) ? mb_substr(trim(preg_replace('/\s+/u', ' ', (string)($k['name'] ?? '')) ?? ''), 0, 40, 'UTF-8') : '';
			if ($name === '') {
				continue;
			}
			$from = (string)($k['id'] ?? '');
			$id = isset($had[$from]) ? $from : 'c' . substr(md5($name . $from . microtime()), 0, 8);
			$add = [];
			foreach (array_merge([], ...array_values(array_map(fn ($w) => (array)$w, (array)($in['kind_' . $from]['add'] ?? [])))) as $w) {
				$w = is_string($w) ? self::clean($w) : '';
				if ($w !== '' && count($add) < 80) {
					$add[mb_strtolower($w, 'UTF-8')] ??= $w;
				}
			}
			if ($add !== []) {
				$out['kind_' . $id] = ['add' => ['any' => array_values($add)]];
			}
			$mine[$id] = [$name, !empty($k['off']), DocWords::bare(array_values($add))];
		}
		if ($kinds === null) {
			$out = array_intersect_key($before, array_flip(array_map(fn ($id) => 'kind_' . $id, array_keys($had))));
		}
		foreach (DocWords::LISTS as $id => $x) {
			$x += ['de' => [], 'en' => [], 'any' => []];
			$has = [];   // small letters => as shown
			foreach (['de', 'en', 'any'] as $lang) {
				foreach ($x[$lang] as $k => $v) {
					$has[self::same($id, is_int($k) ? $v : $k)] = is_int($k) ? $v : $k;
				}
			}
			$off = array_values(array_intersect(array_values($has), array_filter((array)($in[$id]['off'] ?? []), 'is_string')));
			$add = [];
			$n = 0;
			foreach (['de', 'en', 'any'] as $lang) {
				foreach ((array)($in[$id]['add'][$lang] ?? []) as $w) {
					$w = is_string($w) ? (isset($x['pairs']) ? self::pair($w, $x['pairs']) : self::clean($w)) : '';
					$key = self::same($id, $w);
					if ($w === '' || isset($has[$key]) || ++$n > self::MOST) {
						continue;   // nothing, or there already
					}
					$has[$key] = $w;
					$add[$lang][] = $w;
				}
			}
			$is = ($add === [] ? [] : ['add' => $add]) + ($off === [] ? [] : ['off' => $off]);
			if ($is !== []) {
				$out[$id] = $is;
			}
		}
		$off = $kinds === null ? null : array_values(array_intersect(array_keys(DocWords::TYPES), (array)($kinds['off'] ?? [])));
		$now = fn (array $l) => array_map(fn ($e) => [$e['name'], !empty($e['off'])], $l);
		$wasOff = array_column(array_filter($this->rules->load()['types'], fn ($e) => $e['off'] && isset(DocWords::TYPES[$e['id']])), 'id');
		if ($out == $before && ($kinds === null || ($now($had) == array_map(fn ($k) => [$k[0], $k[1]], $mine) && array_diff($off, $wasOff) === [] && array_diff($wasOff, $off) === []))) {
			return false;
		}
		$out === [] ? $this->config->deleteAppValue('fundus', 'doc_words') : $this->config->setAppValue('fundus', 'doc_words', (string)json_encode($out, JSON_UNESCAPED_UNICODE));
		DocWords::own($out);
		$this->rules->keep($mine, $off);
		return true;
	}

	private static function same(string $list, string $w): string {
		return empty(DocWords::LISTS[$list]['case']) ? mb_strtolower($w, 'UTF-8') : $w;
	}

	/** Rule 8. */
	private static function pair(string $w, string $form): string {
		$w = mb_substr(trim(preg_replace(['/\s+/u', '/\s*=\s*/u'], [' ', ' = '], $w) ?? ''), 0, 120, 'UTF-8');
		return preg_match('/' . $form . '/u', $w) && preg_match('/[\p{L}\p{N}]{2}/u', explode('=', $w)[0]) ? $w : '';
	}

	/** Rule 4; '' what would hold everything: a star with fewer than three letters, a single sign. */
	private static function clean(string $w): string {
		$w = mb_substr(trim(preg_replace('/\s+/u', ' ', $w) ?? ''), 0, 80, 'UTF-8');
		$bare = trim($w, '* ');
		$least = $bare === $w ? 2 : 3;
		return mb_strlen($bare, 'UTF-8') < $least || str_contains($bare, '*') || !preg_match('/[\p{L}\p{N}]/u', $bare) ? '' : $w;
	}

	/** Rule 5: the words this version brought. @return array<string,list<string>> */
	private function news(string $version): array {
		$all = [];
		foreach (array_keys(DocWords::LISTS) as $id) {
			$all[$id] = $this->shown($id);
		}
		$had = json_decode($this->config->getAppValue('fundus', 'doc_words_known', ''), true);
		if (is_array($had) && ($had['v'] ?? '') === $version) {
			return $had['new'] ?? [];
		}
		$new = [];
		foreach ($all as $id => $words) {
			// seen for the first time: what SINCE names; a list that was not shown before is not new word by word
			$new[$id] = is_array($had) ? (isset($had['all'][$id]) ? array_values(array_diff($words, $had['all'][$id])) : []) : array_keys(DocWords::SINCE[$id] ?? []);
		}
		$new = array_filter($new);
		$this->config->setAppValue('fundus', 'doc_words_known', (string)json_encode(['v' => $version, 'all' => $all, 'new' => $new], JSON_UNESCAPED_UNICODE));
		return $new;
	}
}
