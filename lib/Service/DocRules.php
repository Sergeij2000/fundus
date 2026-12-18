<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IConfig;

/**
 * The list of document types and areas (1.2.6.38, Jo: "Hausverwaltung" and "Handwerker" were missing – the
 * list should be extendable): what an entry is (type: invoice, minutes …) and what it belongs to (area:
 * property management, craftsmen …). Built-in entries can be renamed, given more words or switched off;
 * own ones added and removed. Kept for the whole Nextcloud (Administration settings → Fundus), as one
 * JSON value; without it the defaults below. A change makes every entry be recognised anew
 * (IndexStore::fillClasses, by the rules' fingerprint).
 *
 * Words: for a type they name it in a query ("rechnungen") – and, beyond the built-in ones, mark it in a
 * document's head; for an area they mark it in the name, title and head (longer words also as the start of
 * a word: "hausgeld" in "Hausgeldabrechnung"). An area also by its senders and folders.
 */
class DocRules {
	/** id => [English label, words] – the built-in types beyond DocTypes::TYPES (1.2.6.38, property management) */
	public const MORE_TYPES = [
		'budget' => ['Budget plan', ['wirtschaftsplan', 'wirtschaftspläne', 'wirtschaftsplaene']],
		'settlement' => ['Statement of charges', ['abrechnung', 'abrechnungen', 'nebenkostenabrechnung', 'betriebskostenabrechnung', 'hausgeldabrechnung', 'jahresabrechnung', 'heizkostenabrechnung']],
		'minutes' => ['Minutes', ['protokoll', 'protokolle', 'niederschrift', 'beschlussprotokoll']],
		'invitation' => ['Invitation', ['einladung', 'einladungen', 'tagesordnung']],
	];

	/** id => [English label, words] – the built-in areas */
	public const AREAS = [
		'property' => ['Property management', ['hausverwaltung', 'hausgeld', 'wirtschaftsplan', 'eigentümerversammlung', 'eigentuemerversammlung', 'jahresabrechnung',
			'sonderumlage', 'weg', 'wohnungseigentümergemeinschaft', 'wohnungseigentuemergemeinschaft', 'verwalter', 'verwaltungsbeirat',
			'instandhaltungsrücklage', 'erhaltungsrücklage', 'nebenkostenabrechnung', 'betriebskostenabrechnung', 'hausverwalter', 'mieter', 'vermieter']],
		'craft' => ['Craftsmen', ['handwerker', 'meisterbetrieb', 'handwerkskammer', 'arbeitsstunden', 'montage', 'monteur', 'sanitär', 'sanitaer', 'heizungsbau',
			'elektroinstallation', 'elektromeister', 'malermeister', 'malerbetrieb', 'dachdecker', 'tischlerei', 'schreinerei', 'fliesenleger', 'installateur', 'anfahrtspauschale']],
		'health' => ['Health', ['arzt', 'ärztin', 'praxis', 'klinik', 'krankenhaus', 'patient', 'patientin', 'diagnose', 'befund', 'laborbefund', 'apotheke', 'krankenkasse', 'rezept', 'therapie']],
		'aviation' => ['Aviation', ['flugschule', 'luftfahrt', 'luftfahrtbundesamt', 'fluglehrer', 'flugstunden', 'flugzeug', 'cockpit', 'notam', 'metar', 'flugplan', 'flugfunk', 'flugbuch', 'easa', 'flugplatz', 'flughafen', 'lizenz', 'pilot']],
		'car' => ['Car', ['kfz', 'fahrzeug', 'kennzeichen', 'hauptuntersuchung', 'tüv', 'werkstatt', 'inspektion', 'kilometerstand', 'autohaus', 'reifenwechsel', 'zulassungsbescheinigung']],
		// no words of every invoice's foot (tax number, bank, IBAN): they would put every invoice here
		'tax' => ['Taxes', ['finanzamt', 'steuererklärung', 'einkommensteuer', 'einkommensteuererklärung', 'steuerbescheid', 'steuerberater', 'steuerberatung', 'elster', 'lohnsteuerbescheinigung']],
		'bank' => ['Bank', ['kontoauszug', 'depotauszug', 'wertpapier', 'kreditkartenabrechnung', 'darlehensvertrag', 'tilgungsplan', 'kontoführung', 'kontoeröffnung']],
	];

	/** Set for the tests and once read per process: the effective list */
	public static ?array $rules = null;

	public function __construct(private IConfig $config) {
	}

	/** The built-in types: id => [label, words] */
	public static function builtinTypes(): array {
		$out = [];
		foreach (DocTypes::TYPES as $id => [$label, $words]) {
			if ($id === 'letter') {
				continue;   // last, after the property-management ones
			}
			$out[$id] = [$label, $words];
		}
		$out += self::MORE_TYPES;
		$out['letter'] = DocTypes::TYPES['letter'];
		return $out;
	}

	/** The defaults: all built-in types and areas, switched on, without own names. */
	public static function defaults(): array {
		$types = [];
		foreach (self::builtinTypes() as $id => [, $words]) {
			$types[] = ['id' => $id, 'name' => '', 'words' => $words, 'off' => false, 'builtin' => true];
		}
		$areas = [];
		foreach (self::AREAS as $id => [, $words]) {
			$areas[] = ['id' => $id, 'name' => '', 'words' => $words, 'senders' => [], 'folders' => [], 'off' => false, 'builtin' => true];
		}
		return ['types' => $types, 'areas' => $areas];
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
		return is_array($saved) ? self::complete($saved) : self::defaults();
	}

	/** A saved list with the built-ins it does not know yet (a later version adds some) – at their place. */
	private static function complete(array $saved): array {
		$def = self::defaults();
		foreach (['types', 'areas'] as $k) {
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
		}
		return ['types' => array_values($saved['types']), 'areas' => array_values($saved['areas'])];
	}

	/**
	 * Saves the list the admin edited (Administration settings → Fundus); returns it as kept.
	 * Own entries get an id; names at most 40 characters, at most 80 words of at most 40 characters each.
	 */
	public function save(array $in): array {
		$clean = ['types' => [], 'areas' => []];
		$builtin = ['types' => array_keys(self::builtinTypes()), 'areas' => array_keys(self::AREAS)];
		foreach (['types', 'areas'] as $k) {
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
				if ($k === 'areas') {
					$row['senders'] = self::words($e['senders'] ?? [], false);
					$row['folders'] = array_values(array_filter(array_map(fn ($f) => '/' . trim(str_replace('\\', '/', $f), '/'), self::words($e['folders'] ?? [], false)), fn ($f) => $f !== '/'));
				}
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
		return substr(md5((string)json_encode([$rules['types'], $rules['areas']])), 0, 10);
	}

	/** Label of a type or area: the admin's name, else the built-in English one (translated by the app). */
	public static function label(array $rules, string $kind, string $id): array {
		foreach ($rules[$kind] as $e) {
			if ($e['id'] === $id) {
				if ($e['name'] !== '') {
					return [$e['name'], true];
				}
				$all = $kind === 'types' ? self::builtinTypes() : self::AREAS;
				return [$all[$id][0] ?? $id, false];
			}
		}
		return [$id, true];
	}
}
