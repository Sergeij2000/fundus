<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * The list of document types (1.2.6.38, Jo: the list should be extendable): what an entry is (invoice, minutes …).
 * What it belongs to is each user's filing (BinderService, 1.2.7.1) – the areas of 1.2.6.38 are gone (1.2.7.4, Jo:
 * "the old stuff can go without replacement"). Built-in entries can be renamed, given more words or switched off;
 * own ones added and removed. Kept for the whole Nextcloud (Administration settings → Fundus), as one
 * JSON value; without it the defaults below. A change makes every entry be recognised anew
 * (IndexStore::fillClasses, by the rules' fingerprint).
 *
 * Words: they name a type in a query ("rechnungen") – and, beyond the built-in ones, mark it in a document's head. Since 1.3.6.50 they are seen and changed in
 * "Document recognition" (WordLists), like all others: what a list saved before, or taken over from a file, holds beyond the delivered words is shown there as
 * one's own (inherited()), and moves into the word lists as soon as something is changed there (keep()). Kinds of one's own are made there, too (1.3.6.51).
 */
class DocRules {
	/** Raise when built-in words are added (DocWords): lists saved before get them. */
	public const WORDS = 2;

	/** Set for the tests and once read per process: the effective list */
	public static ?array $rules = null;

	public function __construct(private IConfig $config) {
	}

	/** The built-in types: id => [label, words] */
	public static function builtinTypes(): array {
		$out = [];
		foreach (DocWords::TYPES as $id => $t) {
			$out[$id] = [$t['label'], DocWords::named($id)];   // both languages, always
		}
		return $out;
	}

	/** The defaults: all built-in types, switched on, without own names. */
	public static function defaults(): array {
		$types = [];
		foreach (self::builtinTypes() as $id => [, $words]) {
			$types[] = ['id' => $id, 'name' => '', 'words' => $words, 'off' => false, 'builtin' => true];
		}
		return ['types' => $types];
	}

	/** The effective list, for the whole process (the admin's, completed by built-ins added later). */
	public static function current(): array {
		if (self::$rules === null) {
			try {
				self::$rules = \OCP\Server::get(self::class)->load();
			} catch (\Throwable $e) {
				self::$rules = self::defaults();
			}
		}
		return self::$rules;
	}

	public function load(): array {
		$saved = json_decode($this->config->getAppValue('fundus', 'doc_rules', ''), true);
		return is_array($saved) ? self::withLists(self::complete($saved)) : self::defaults();
	}

	/** A saved list with what was changed in the word lists since (DocWords::own()). */
	private static function withLists(array $rules): array {
		foreach ($rules['types'] as &$e) {
			if (isset(DocWords::TYPES[$e['id']])) {
				$off = array_diff(DocWords::delivered('say_' . $e['id']), DocWords::words('say_' . $e['id']));
				$own = DocWords::bare(array_merge(DocWords::addedWords('say_' . $e['id']), DocWords::addedWords('kind_' . $e['id'])));
				$e['words'] = array_values(array_unique(array_merge(array_diff($e['words'], $off), $own)));
			}
		}
		unset($e);
		return $rules;
	}

	/** The words of an entry that recognise it although no word list has them: an own type's, or left from a saved list or a file. @return list<string> */
	public static function extra(array $e): array {
		if (!isset(DocWords::TYPES[$e['id']])) {
			return DocWords::addedWords('kind_' . $e['id']) === [] ? array_values($e['words']) : [];   // since 1.3.6.51 they are in the word lists
		}
		return array_values(array_diff($e['words'], DocWords::delivered('say_' . $e['id']), DocWords::bare(array_merge(DocWords::addedWords('say_' . $e['id']), DocWords::addedWords('kind_' . $e['id'])))));
	}

	/** What a saved list holds beyond the delivered words, written as the word lists have it: list => add, off. A word of more than four letters also began a longer one: "*". */
	public function inherited(): array {
		$out = [];
		foreach ($this->config->getAppValue('fundus', 'doc_rules', '') === '' ? [] : $this->load()['types'] as $e) {
			$add = array_map(fn ($w) => mb_strlen($w, 'UTF-8') > 4 ? $w . '*' : $w, self::extra($e));
			if (!isset(DocWords::TYPES[$e['id']])) {
				if ($add !== []) {
					$out['kind_' . $e['id']] = ['add' => ['any' => $add]];
				}
				continue;
			}
			$off = array_values(array_diff(DocWords::words('say_' . $e['id']), $e['words'], DocWords::bare(DocWords::addedWords('say_' . $e['id']))));
			if ($add !== []) {
				$out['kind_' . $e['id']] = ['add' => ['de' => $add]];
			}
			if ($off !== []) {
				$out['say_' . $e['id']] = ['off' => $off];
			}
		}
		return $out;
	}

	/**
	 * The kinds as the administrator has them in "Document recognition" (1.3.6.51, Jo: kinds of one's own). $own: id => [name, off, words] of all his own ones;
	 * $off: the built-in ones switched off; null: as they are. The words of built-in kinds are in the word lists from now on: the saved list goes back to the
	 * delivered ones, names given to them before stay. Nothing but the delivered list: nothing is saved. @return bool other kinds than before?
	 */
	public function keep(?array $own, ?array $off): bool {
		self::$rules = null;
		$types = [];
		$said = false;
		$had = $this->load()['types'];
		foreach ($had as $e) {
			$id = (string)$e['id'];
			if (isset(DocWords::TYPES[$id])) {
				$is = $off === null ? !empty($e['off']) : in_array($id, $off, true);
				$types[] = ['id' => $id, 'name' => (string)$e['name'], 'words' => DocWords::delivered('say_' . $id), 'off' => $is];
				$said = $said || $is || (string)$e['name'] !== '';
			} elseif ($own === null) {
				$types[] = ['id' => $id, 'name' => (string)$e['name'], 'words' => $e['words'], 'off' => !empty($e['off'])];
				$said = true;
			}
		}
		foreach ($own ?? [] as $id => [$name, $is, $w]) {
			$types[] = ['id' => (string)$id, 'name' => $name, 'words' => self::words($w), 'off' => $is];
			$said = true;
		}
		$said ? $this->config->setAppValue('fundus', 'doc_rules', (string)json_encode(['words' => self::WORDS, 'types' => $types], JSON_UNESCAPED_UNICODE))
			: $this->config->deleteAppValue('fundus', 'doc_rules');
		self::$rules = null;
		$kind = fn ($e) => [$e['id'], $e['name'], !empty($e['off'])];
		return array_map($kind, $had) !== array_map($kind, $types);
	}

	/** Is there such a kind? '' (none, said by hand) counts. */
	public static function knows(string $id): bool {
		return $id === '' || in_array($id, array_column(self::current()['types'], 'id'), true);
	}

	/** A saved list with the built-ins it does not know yet (a later version adds some) – at their place. */
	private static function complete(array $saved): array {
		$def = self::defaults();
		foreach (['types'] as $k) {
			$have = array_column($saved[$k] ?? [], 'id');
			foreach ($def[$k] as $e) {
				if (!in_array($e['id'], $have, true)) {
					$saved[$k][] = $e;
				}
			}
			// the built-in flag comes from here, not from what was sent
			foreach ($saved[$k] as &$e) {
				$e['builtin'] = in_array($e['id'], array_column($def[$k], 'id'), true);
			}
			unset($e);
			// a list saved before 1.3.5.26 has only the words of that time, nearly all German: the built-in ones join once.
			// Saved since then (words: 2) it is complete, and a word the admin takes out stays out
			if ((int)($saved['words'] ?? 1) < self::WORDS) {
				$of = array_column($def[$k], 'words', 'id');
				foreach ($saved[$k] as &$e) {
					$e['words'] = array_values(array_unique(array_merge($e['words'] ?? [], $of[$e['id']] ?? [])));
				}
				unset($e);
			}
		}
		return ['types' => array_values($saved['types'])];   // a saved list's areas (before 1.2.7.4) are dropped
	}

	/**
	 * Saves the list the admin edited (Administration settings → Fundus); returns it as kept.
	 * Own entries get an id; names at most 40 characters, at most 80 words of at most 40 characters each.
	 */
	/** When the list was made and changed last, and how (1.2.7.29): {created, changed, how} – how: hand, ai, import. */
	public function meta(): array {
		$m = json_decode($this->config->getAppValue('fundus', 'doc_rules_meta', ''), true);
		return is_array($m) ? $m : [];
	}

	public function save(array $in, string $how = 'hand'): array {
		$m = $this->meta();
		$new = $this->config->getAppValue('fundus', 'doc_rules', '') === '';
		$this->config->setAppValue('fundus', 'doc_rules_meta', (string)json_encode(['created' => $new ? time() : ($m['created'] ?? null), 'changed' => time(),
			'how' => $how === 'import' ? $how : 'hand']));
		// a file exported before 1.3.5.26 does not say so: it gets the built-in words of both languages, too
		$clean = ['words' => $how === 'import' ? (int)($in['words'] ?? 1) : self::WORDS, 'types' => []];
		$builtin = ['types' => array_keys(self::builtinTypes())];
		foreach (['types'] as $k) {
			$seen = [];
			foreach ((array)($in[$k] ?? []) as $e) {
				if (!is_array($e)) {
					continue;
				}
				$id = preg_replace('/[^a-z0-9_]/', '', (string)($e['id'] ?? ''));
				$name = mb_substr(trim((string)($e['name'] ?? '')), 0, 40, 'UTF-8');
				if ($id === '' || !in_array($id, $builtin[$k], true) && !str_starts_with($id, 'c')) {
					if ($name === '') {
						continue;   // a new row left empty
					}
					$id = 'c' . substr(md5($k . $name . microtime()), 0, 8);
				}
				if (isset($seen[$id])) {
					continue;
				}
				$seen[$id] = true;
				$row = ['id' => $id, 'name' => $name, 'words' => self::words($e['words'] ?? []), 'off' => !empty($e['off'])];
				if (!in_array($id, $builtin[$k], true) && $name === '') {
					continue;   // an own entry needs a name
				}
				$clean[$k][] = $row;
			}
		}
		$this->config->setAppValue('fundus', 'doc_rules', (string)json_encode($clean, JSON_UNESCAPED_UNICODE));
		self::$rules = null;
		return $this->load();
	}

	/** "a, b; c" or a list → at most 80 trimmed words of at most 40 characters (lower case unless $lower false). */
	private static function words(mixed $v, bool $lower = true): array {
		$list = is_array($v) ? $v : preg_split('/[,;\n]+/u', (string)$v);
		$out = [];
		foreach ($list ?: [] as $w) {
			$w = trim(preg_replace('/\s+/u', ' ', (string)$w));
			if ($w === '') {
				continue;
			}
			$w = mb_substr($lower ? mb_strtolower($w, 'UTF-8') : $w, 0, 80, 'UTF-8');   // 80: a mail address fits (1.2.6.46)
			$out[$w] = true;
			if (count($out) >= 80) {
				break;
			}
		}
		return array_keys($out);
	}

	/** A fingerprint of the list: when it changes, every entry is recognised anew. */
	public static function fingerprint(array $rules): string {
		return substr(md5((string)json_encode([$rules['types']])), 0, 10);
	}

	/** Label of a type: the admin's name, else the built-in English one (translated by the app). */
	public static function label(array $rules, string $kind, string $id): array {
		foreach ($rules[$kind] ?? [] as $e) {
			if ($e['id'] === $id) {
				if ($e['name'] !== '') {
					return [$e['name'], true];
				}
				return [self::builtinTypes()[$id][0] ?? $id, false];
			}
		}
		return [$id, true];
	}
}
