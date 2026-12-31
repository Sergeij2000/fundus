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
 * Test: tests/server/word_lists.php, tests/ui/word_lists.js
 */
class WordLists {
	private const MOST = 300;

	public function __construct(private IConfig $config) {
	}

	/** @return array{groups:list<array>,changed:int} */
	public function view(IL10N $l, string $version): array {
		$own = DocWords::own();
		$new = $this->news($version);
		$out = [];
		$changed = 0;
		foreach (DocWords::GROUPS as $g => [$name, $hint, $fixed]) {
			$lists = [];
			foreach (DocWords::LISTS as $id => $x) {
				if ($x['group'] !== $g) {
					continue;
				}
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
					if ($words !== []) {
						$rows[] = ['lang' => $lang, 'words' => $words];
					}
				}
				$lists[] = ['id' => $id, 'title' => $l->t($x['title']), 'hint' => $l->t($x['hint']), 'case' => !empty($x['case']), 'rows' => $rows];
			}
			$out[] = ['id' => $g, 'name' => $l->t($name), 'hint' => $l->t($hint), 'fixed' => $l->t($fixed), 'lists' => $lists];
		}
		return ['groups' => $out, 'changed' => $changed];
	}

	/** Takes the changes as a whole: list => add (language => words), off. @return bool are they others than before? */
	public function save(array $in): bool {
		$out = [];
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
					$w = is_string($w) ? self::clean($w) : '';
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
		if ($out === DocWords::own()) {
			return false;
		}
		$out === [] ? $this->config->deleteAppValue('fundus', 'doc_words') : $this->config->setAppValue('fundus', 'doc_words', (string)json_encode($out, JSON_UNESCAPED_UNICODE));
		DocWords::own($out);
		return true;
	}

	private static function same(string $list, string $w): string {
		return empty(DocWords::LISTS[$list]['case']) ? mb_strtolower($w, 'UTF-8') : $w;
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
		foreach (DocWords::LISTS as $id => $x) {
			foreach (['de', 'en', 'any'] as $lang) {
				foreach ($x[$lang] ?? [] as $k => $v) {
					$all[$id][] = is_int($k) ? $v : $k;
				}
			}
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
