<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * THE ORDER INSIDE A BINDER (1.3.6.14). The part of BinderService for it; the text side: Slots; in the browser: js/props 03-place.js (tapping) and
 * js/binders 00-editor.js ("Sorted by").
 *
 * Jo: "Health → name of the recipient → kind (letter, lab, prescription) → doctor → years. The words are placeholders for the real ones in the
 * documents; such an order belongs into the rules of a binder." And: "slim and intuitive, no hundreds of definitions, nothing to look up".
 *
 * RULES
 *  1. A binder's rules say what comes in, its order ('auto' in the rules, a list of levels) how it is sorted inside. Tabs made from it are the
 *     automatic tabs of before, with the same stable numbers; year, month, folder and sender work as they did.
 *  2. A placeholder comes into being by tapping a word in a document, or in the rules ("A level of your own …", addLevel()) with the words that get a tab. Fundus asks only when it cannot tell by itself ("What is …?"). There is
 *     no list of placeholders to look after: names are put right where they are seen, at the tab (renameTab()).
 *  3. Names tapped are kept per user in one setting (SLOTS): own – id => name, how, label; vals – id => names with the words they were tapped as;
 *     names – id => key => name given at the tab, two with the same name are one tab; docs – id => paper => name, for papers that do not say it
 *     themselves (a scan without text) or name somebody else first.
 *  4. A paper without a value lies in "without …", in sight. When no paper of a tab has a value there is no such level (settle()): an order can
 *     name the doctor before the first doctor is known.
 *  5. Names in the store are somebody's own: no template carries own placeholders or values (templateLevels()).
 *  6. What is not kept yet is tried with the same code: sorted() and fileAlike() both go through resolve().
 * Tests: server/slots.php, server/binder_order.php, ui/order.js, ui/order_rules.js, ui/nc_order.js
 */
trait BinderOrder {
	/** How deep tabs may lie that make themselves. The loops over a way (realOf(), rootOf(), the browsing view) go eight steps. */
	private const ORDER_DEPTH = 8;

	/** @var array<string,array> uid => the store (one request) */
	private array $slotsHeld = [];

	/** @return array{own:array,vals:array,names:array,docs:array} */
	private function slotStore(string $uid): array {
		if (!isset($this->slotsHeld[$uid])) {
			$c = $this->config();
			$s = $c ? json_decode((string)$c->getUserValue($uid, 'fundus', 'binder_slots', ''), true) : ($this->recentMem['slots:' . $uid] ?? null);
			$s = is_array($s) ? $s : [];
			$this->slotsHeld[$uid] = ['own' => (array)($s['own'] ?? []), 'vals' => (array)($s['vals'] ?? []), 'names' => (array)($s['names'] ?? []), 'docs' => (array)($s['docs'] ?? []), 'banks' => (array)($s['banks'] ?? [])];
			// known by its number also where an IBAN was kept (Slots::accountKey(), 1.3.6.17); names given have a blank in them
			foreach (['names', 'docs'] as $part) {
				$new = [];
				foreach ($this->slotsHeld[$uid][$part]['account'] ?? [] as $k => $x) {
					if ($part === 'names') {
						$new[str_contains((string)$k, ' ') ? $k : Slots::accountKey((string)$k)] = $x;
					} else {
						$new[$k] = is_array($x) && !str_contains((string)$x[0], ' ') ? [Slots::accountKey((string)$x[0]), $x[1]] : $x;
					}
				}
				if ($new !== []) {
					$this->slotsHeld[$uid][$part]['account'] = $new;
				}
			}
			// filed by hand into a tab "Accounting" that had made itself before 1.3.6.80: a department is nobody's name, the sender recognised counts (Firms, rule 9)
			foreach ($this->slotsHeld[$uid]['docs'] as $k => $said) {
				if ($this->kindOf($this->slotsHeld[$uid], (string)$k) === 'name') {
					$this->slotsHeld[$uid]['docs'][$k] = array_filter((array)$said, fn ($x) => !Firms::isDepartment((string)(is_array($x) ? $x[1] : $x)));
				}
			}
			$this->slotsHeld[$uid] = $this->wholeAccounts($this->slotsHeld[$uid]);
		}
		return $this->slotsHeld[$uid];
	}

	/** Names kept by 1.3.6.14 to 1.3.6.16 as "Account …4567" (put into such a tab, or put together with it): whole, as everywhere since 1.3.6.17. */
	private function wholeAccounts(array $s): array {
		$short = '/^\D*…([\p{L}\p{N}]{4})$/u';
		$full = [];   // "Account …4567" => its whole name, out of the key kept beside it
		$pairs = array_map(fn ($k, $n) => [(string)$k, (string)$n], array_keys($s['names']['account'] ?? []), $s['names']['account'] ?? []);
		foreach (array_merge(array_filter($s['docs']['account'] ?? [], 'is_array'), $pairs) as [$key, $name]) {
			if (preg_match($short, (string)$name, $m) && !str_contains((string)$key, ' ') && strlen((string)$key) > 4 && str_ends_with(mb_strtolower((string)$key, 'UTF-8'), mb_strtolower($m[1], 'UTF-8'))) {
				$full[(string)$name] = $this->accountTab((string)$key);
			}
		}
		foreach ($full === [] ? [] : ($s['names']['account'] ?? []) as $k => $n) {
			$s['names']['account'][$k] = $full[$n] ?? $n;
		}
		foreach ($full === [] ? [] : ($s['docs']['account'] ?? []) as $f => $d) {
			if (is_array($d) && isset($full[$d[1]])) {
				$s['docs']['account'][$f] = [str_contains((string)$d[0], ' ') ? trim(Alike::norm($full[$d[1]])) : $d[0], $full[$d[1]]];
			}
		}
		return $s;
	}

	private function accountTab(string $key): string {
		return $this->l->t((string)self::builtinName('account')) . ' ' . Slots::accountName($key);
	}

	/**
	 * A bank no list knows (1.3.6.19, Jo: "recognised or definable"): the name given to one paper – tapped, chosen, put into its tab – is kept for the
	 * bank's code in the IBAN, and all papers of that bank have it. Where a list knows the bank, nothing is learned: its name is the same for all.
	 */
	private function learnBank(array $s, int $id, string $name): array {
		$raw = $id > 0 && trim($name) !== '' ? (string)($this->raws([$id])[$id][1] ?? '') : '';
		$iban = $raw === '' ? '' : Slots::accountIban($raw);
		// no IBAN that could be read, and nothing else says which bank it is: known by the account from now on (1.3.6.20) – one account, one bank
		if ($raw !== '' && ($iban === '' || Banks::ofIban($iban) === '') && ($a = Slots::accountOf($raw)) !== '' && Slots::bank($raw, Slots::plainText(Alike::norm($raw)), '')[0] === '') {
			$s['banks']['#' . $a] = $name;
		}
		if ($iban !== '' && Banks::ofIban($iban) === '') {
			unset($s['banks'][Banks::codeOf($iban)]);   // the latest last
			$s['banks'][Banks::codeOf($iban)] = $name;
		}
		$s['banks'] = array_slice($s['banks'], -1000, null, true);
		return $s;
	}

	private function keepSlots(string $uid, array $s): void {
		foreach (['vals' => 500, 'names' => 1000, 'docs' => 3000] as $k => $max) {
			foreach ($s[$k] as $id => $list) {
				$s[$k][$id] = array_slice($list, -$max, null, $k !== 'vals');   // the numbers of papers are keys: they stay
				if ($list === []) {
					unset($s[$k][$id]);
				}
			}
		}
		$c = $this->config();
		if ($c) {
			$c->setUserValue($uid, 'fundus', 'binder_slots', (string)json_encode($s, JSON_UNESCAPED_UNICODE));
		} else {
			$this->recentMem['slots:' . $uid] = $s;
		}
		$this->slotsHeld[$uid] = $s;
		unset($this->setsOf[$uid]);
	}

	/** What the count of a binder depends on beside its rules: the placeholders in its order. '' for the plain ones. */
	private function slotKey(string $uid, array $levels): string {
		$s = null;
		$out = [];
		foreach ($levels as $k) {
			if (!in_array($k, Slots::PLAIN, true)) {
				$s ??= $this->slotStore($uid);
				$out[] = [$k, $s['own'][$k] ?? 0, $s['vals'][$k] ?? 0, $s['names'][$k] ?? 0, $s['docs'][$k] ?? 0, $k === 'bank' ? $s['banks'] : 0];
			}
		}
		return $out === [] ? '' : md5((string)json_encode([$out, Slots::RULE]) . DocWords::mark());
	}

	private static function builtinName(string $k): string {
		return ['person' => 'Recipient', 'account' => 'Account', 'bank' => 'Bank', 'doctor' => 'Doctor', 'kind' => 'Kind', 'plate' => 'Number plate', 'sender' => 'Sender',
			'year' => 'Year', 'month' => 'Month', 'folder' => 'Folder below'][$k] ?? '';
	}

	/** The levels a template may have (rule 5). @param callable(string):string $tr @return list<array{id:string,name:string}> */
	public static function builtinLevels(callable $tr): array {
		return array_map(fn ($k) => ['id' => $k, 'name' => $tr(self::builtinName($k)), 'kind' => Slots::kind($k)], Slots::BUILTIN);
	}

	/** Something typed or read out of a file, as a name: one line, not longer than $n. */
	private static function short(mixed $v, int $n): string {
		return is_scalar($v) ? mb_substr(trim(preg_replace('/\s+/u', ' ', (string)$v) ?? ''), 0, $n, 'UTF-8') : '';
	}

	/** A level's name in the user's language; '' for an own one that is no longer there. */
	private function levelName(string $uid, string $k): string {
		$n = self::builtinName($k);
		return $n !== '' ? $this->l->t($n) : (string)($this->slotStore($uid)['own'][$k]['name'] ?? '');
	}

	/** All levels there are, for the editor and the names in the browser; names: what was entered, also: with which aliases. @return list<array{id:string,name:string,kind:string,label?:string,own?:bool,names?:list<string>}> */
	public function levels(string $uid): array {
		$own = array_map(fn ($k) => ['id' => $k, 'name' => $this->levelName($uid, $k), 'own' => true], array_map('strval', array_keys($this->slotStore($uid)['own'])));
		usort($own, fn ($a, $b) => self::nameCmp($a['name'], $b['name']));
		$s = $this->slotStore($uid);
		return array_map(fn ($l) => $l + ['kind' => $this->kindOf($s, $l['id'])] + (($s['own'][$l['id']]['label'] ?? '') !== '' ? ['label' => $s['own'][$l['id']]['label']] : [])
			+ ($this->takesNames($s, $l['id']) ? ['names' => array_slice(array_map(fn ($v) => $this->shownAt($uid, $l['id'], $v['n']), $s['vals'][$l['id']] ?? []), 0, 200), 'also' => $this->alsoAt($uid, $l['id'])] : []),
			array_merge(array_map(fn ($k) => ['id' => $k, 'name' => $this->levelName($uid, $k)], Slots::BUILTIN), $own));
	}

	/** The other spellings of the names of a level. @return array<string,list<string>> name as levels() shows it => aliases */
	private function alsoAt(string $uid, string $k): array {
		$out = [];
		foreach ($this->slotStore($uid)['vals'][$k] ?? [] as $v) {
			$w = array_values(array_filter((array)$v['w'], fn ($w) => $w !== $v['n']));
			if ($w !== []) {
				$out[$this->shownAt($uid, $k, (string)$v['n'])] = array_map(fn ($x) => $this->shownAt($uid, $k, (string)$x), $w);
			}
		}
		return $out;
	}

	/** name, word, number or self (KINDS in Slots). */
	private function kindOf(array $s, string $k): string {
		return Slots::kind($k, (string)($s['own'][$k]['how'] ?? ''));
	}

	/** Is this a level something can be entered at – all but year, month and folder? */
	private function takesNames(array $s, string $k): bool {
		return (!Slots::own($k) || isset($s['own'][$k])) && $this->kindOf($s, $k) !== 'self';
	}

	/** How a level finds its value: for own ones words, name or label, else its id. */
	private static function howOf(array $s, string $k): string {
		return Slots::own($k) ? (string)($s['own'][$k]['how'] ?? 'words') : $k;
	}

	/** What an entry of a level is known by: a number however it is set apart, else a name in either order. */
	private function entryAt(array $s, string $k, string $n): string {
		$num = $this->kindOf($s, $k) === 'number' ? Slots::entryKey(self::howOf($s, $k), $n) : '';
		return $num !== '' ? '#' . $num : Slots::nameKey($n);
	}

	/** Which entry this one is already, by its own spelling or an alias; null: none. $typed: entered by the reader just now – with "Dr." is another entry than without, when he says so. */
	private function enteredAs(array $s, string $k, string $v, bool $typed = false): ?string {
		if ($this->kindOf($s, $k) !== 'number') {
			return self::toldAs($k, $s['vals'][$k] ?? [], $v, $typed);
		}
		foreach ($s['vals'][$k] ?? [] as $x) {
			if (in_array($this->entryAt($s, $k, $v), array_map(fn ($w) => $this->entryAt($s, $k, (string)$w), (array)$x['w']), true)) {
				return (string)$x['n'];
			}
		}
		return null;
	}

	/** A name of a level as it is shown: persons under their family name (Names, rule 1), words as they are. */
	private function shownAt(string $uid, string $k, string $n): string {
		if ($k === 'person' && !str_contains($n, ',') && ($firm = Firms::recipientKey($n)) !== '' && $this->firmTo($uid, $firm) !== null) {
			return trim($n);   // a company that gets papers, written without its "Ltd": no person to be turned round
		}
		return Slots::shown($this->kindOf($this->slotStore($uid), $k) === 'name' && Slots::own($k) ? 'sender' : $k, $n);
	}

	/**
	 * A level of one's own made in the rules (1.3.6.15, Jo: "one must be able to add own levels there, too", at insurance and pensions). $words: each gets
	 * a tab ("Liability", "Household"); none: they are tapped in documents later. Called like one there is: that one, with the words added – when it is of the
	 * same kind. $kind: name, word, number (KINDS in Slots); a number: $label is what stands before it.
	 */
	public function addLevel(string $uid, string $name, string $kind, array $words, string $label = ''): array {
		if (!in_array($kind, ['name', 'word', 'number'], true) || ($kind === 'number' && Slots::label($label) === '')) {
			throw new \InvalidArgumentException($this->l->t($kind === 'number' ? 'Please say what stands before the number.' : 'Please choose what it is.'));
		}
		[$levels, $s] = $this->resolve($uid, 0, [['name' => $name, 'how' => ['name' => 'name', 'word' => 'words', 'number' => 'label'][$kind], 'label' => $label]], $this->slotStore($uid));
		if ($levels === []) {
			throw new \InvalidArgumentException($this->l->t('Please give it a name.'));
		}
		if ($this->kindOf($s, $levels[0]) !== $kind) {
			throw new \InvalidArgumentException($this->l->t('There is one with this name already.'));
		}
		$this->keepSlots($uid, $s);
		return ['id' => $levels[0]] + ($this->takesNames($s, $levels[0]) ? $this->levelNames($uid, $levels[0], $words, []) : ['levels' => $this->levels($uid)]);
	}

	/** An own level is a name instead of a word, or the other way round; what is entered there stays. */
	public function levelKind(string $uid, string $k, string $kind): array {
		$s = $this->slotStore($uid);
		if (!in_array($s['own'][$k]['how'] ?? '', ['words', 'name'], true) || !in_array($kind, ['name', 'word'], true)) {
			throw new \InvalidArgumentException('level');
		}
		$s['own'][$k]['how'] = $kind === 'name' ? 'name' : 'words';
		$this->keepSlots($uid, $s);
		return ['levels' => $this->levels($uid)];
	}

	/** Names of a level added or taken away in the rules; what is known of single papers and at the tabs goes with a name taken away. */
	public function levelNames(string $uid, string $k, array $add, array $away): array {
		$s = $this->slotStore($uid);
		if (!$this->takesNames($s, $k)) {
			throw new \InvalidArgumentException('level');
		}
		$gone = array_map(fn ($x) => $this->entryAt($s, $k, is_scalar($x) ? (string)$x : ''), array_slice($away, 0, 200));   // (a number: with "#", so a name given at its tab stays)
		$s['vals'][$k] = array_values(array_filter($s['vals'][$k] ?? [], fn ($v) => !in_array($this->entryAt($s, $k, (string)$v['n']), $gone, true)));
		$s['docs'][$k] = array_filter($s['docs'][$k] ?? [], fn ($n) => !in_array(Slots::nameKey((string)(is_array($n) ? $n[1] : $n)), $gone, true));
		$s['names'][$k] = array_filter($s['names'][$k] ?? [], fn ($x) => !in_array((string)$x, $gone, true), ARRAY_FILTER_USE_KEY);
		foreach (array_slice($add, 0, 100) as $x) {
			$x = self::short($x, 120);
			if (Names::isWild($x) && $this->kindOf($s, $k) === 'name') {
				$this->starOk($x);
				$s['vals'][$k] = array_values(array_filter($s['vals'][$k], fn ($v) => !Names::fits($x, (string)$v['n']) && Slots::nameKey((string)$v['n']) !== Slots::nameKey($x)));   // what it takes in goes
				$s['vals'][$k][] = ['n' => $x, 'w' => [$x]];
			} elseif (trim(Alike::norm($x)) !== '' && $this->enteredAs($s, $k, $x, true) === null) {
				$s['vals'][$k][] = ['n' => $x, 'w' => [$x]];
			}
		}
		$this->keepSlots($uid, $s);
		return ['levels' => $this->levels($uid)];
	}

	/** Rule 5. */
	public static function templateLevels(array $auto): array {
		return array_values(array_filter($auto, fn ($k) => is_string($k) && !Slots::own($k)));
	}

	// ------------------------------------------------------------------ values

	/** The names of a level with all their forms; one written in two ways ("Max Muster", "Muster, Max") counts under the first (1.3.6.28). */
	private function oneEach(string $uid, string $k, array $vals): array {
		$names = $this->kindOf($this->slotStore($uid), $k) === 'name';
		$out = $seen = [];
		foreach ($vals as $v) {
			if ($this->kindOf($this->slotStore($uid), $k) === 'number') {   // compared, never looked for (ALIASES in Slots)
				$how = self::howOf($this->slotStore($uid), $k);
				$out[] = ['n' => (string)$v['n'], 'c' => [], 'keys' => array_values(array_filter(array_map(fn ($w) => Slots::entryKey($how, (string)$w), (array)$v['w']), fn ($x) => $x !== ''))];
				continue;
			}
			$c = array_values(array_unique(Slots::allForms($k, (array)$v['w'])));
			$n = $names ? Names::tame((string)$v['n']) : (string)$v['n'];
			foreach ($names ? $c : [] as $x) {
				$n = $seen[$x] ?? $n;
			}
			foreach ($c as $x) {
				$seen[$x] ??= $n;
			}
			$out[] = ['n' => $this->shownAt($uid, $k, $n), 'c' => $c] + ($names && ($w = array_values(array_filter((array)$v['w'], fn ($x) => Names::isWild((string)$x)))) !== [] ? ['wild' => $w] : []);
		}
		return $out;
	}

	/**
	 * Other spellings of a name entered at a level (aliases, 1.3.6.40, Jo: "the name gives the tab its name, what the aliases stand for is filed below it"):
	 * added or taken away. One that stood at the level by itself goes into this name. For words and numbers, too (1.3.6.43; ALIASES in Slots).
	 */
	public function levelAlso(string $uid, string $k, string $name, array $add, array $away): array {
		$s = $this->slotStore($uid);
		$at = null;
		foreach ($s['vals'][$k] ?? [] as $i => $v) {
			$at = $at === null && $v['n'] === $name || $at === null && $this->entryAt($s, $k, (string)$v['n']) === $this->entryAt($s, $k, $name) ? $i : $at;
		}
		$kind = $this->kindOf($s, $k);
		if ($at === null || !$this->takesNames($s, $k)) {
			throw new \InvalidArgumentException('name');
		}
		$gone = array_map('strval', array_filter($away, 'is_scalar'));
		$x = $s['vals'][$k][$at];
		$x['w'] = array_values(array_filter((array)$x['w'], fn ($w) => $w === $x['n'] || !in_array((string)$w, $gone, true)));
		foreach (array_slice($add, 0, 50) as $a) {
			$a = self::short($a, 120);
			if ($kind === 'name') {
				$this->starOk($a);
			} elseif ($kind === 'number' && trim($a) !== '' && !str_starts_with($this->entryAt($s, $k, $a), '#')) {
				throw new \InvalidArgumentException($this->l->t('An alias here has to be a number.'));
			}
			if (trim(Alike::norm($a)) === '' || in_array($a, $x['w'], true)) {
				continue;
			}
			foreach ($s['vals'][$k] as $i => $v) {
				$is = fn (string $w): bool => $this->enteredAs(['vals' => [$k => [['n' => $w, 'w' => [$w]]]]] + $s, $k, $a, true) !== null;
				if ($i !== $at && $is((string)$v['n'])) {   // entered by itself before: it goes in here, with its own other spellings
					$x['w'] = array_merge($x['w'], (array)$v['w']);
					unset($s['vals'][$k][$i]);
				} elseif ($i !== $at) {   // an alias of another entry: that one alone comes over
					$s['vals'][$k][$i]['w'] = array_values(array_filter((array)$v['w'], fn ($w) => !$is((string)$w)));
				}
			}
			$x['w'][] = $a;
		}
		$x['w'] = array_slice(array_values(array_unique($x['w'])), 0, 60);
		$s['vals'][$k][$at] = $x;
		$s['vals'][$k] = array_values($s['vals'][$k]);
		$this->keepSlots($uid, $s);
		return ['levels' => $this->levels($uid)];
	}

	/** A star needs something before it. */
	private function starOk(string $n): void {
		if (Names::isWild($n) && preg_match_all('/\p{L}|\p{N}/u', $n) < 3) {
			throw new \InvalidArgumentException($this->l->t('Please enter at least three letters before the “*”.'));
		}
	}

	/** The name among those entered at the level that this one is: the same in either order, or meant by one with a star; null: none. */
	private static function toldAs(string $k, array $vals, string $v, bool $exact = false): ?string {
		$forms = Slots::forms($k, $v);
		$title = null;   // the same person with or without "Dr.": only when no entry is the exact one (Names, rule 9)
		foreach ($vals as $x) {
			$is = Names::alike(Slots::allForms($k, (array)$x['w']), $forms);
			if ($is === 2 || array_filter((array)$x['w'], fn ($w) => Names::isWild((string)$w) && Names::fits((string)$w, $v)) !== []) {
				return Names::tame((string)$x['n']);
			}
			$title ??= $is === 1 ? Names::tame((string)$x['n']) : null;
		}
		return $exact ? null : $title;
	}

	/** Is this the key of a name entered at the level? */
	private function isTold(string $uid, string $k, string $key): bool {
		$s = $this->slotStore($uid);
		foreach ($s['vals'][$k] ?? [] as $v) {
			if ($key === self::renamed($s['names'][$k] ?? [], [Slots::nameKey((string)$v['n']), (string)$v['n']])[0]) {
				return true;
			}
		}
		return false;
	}

	/** A placeholder as Slots::valueOf() wants it. */
	private function slotDef(string $uid, string $k): ?array {
		$s = $this->slotStore($uid);
		if (Slots::own($k) && !isset($s['own'][$k])) {
			return null;
		}
		return ['id' => $k, 'how' => self::howOf($s, $k), 'label' => (string)($s['own'][$k]['label'] ?? ''),
			'vals' => $vals = $this->oneEach($uid, $k, $s['vals'][$k] ?? []), 'at' => Slots::index($vals)] + ($k === 'bank' ? ['banks' => $s['banks']] : []) + ($k === 'kind' ? ['types' => array_column($this->types(), 'name')] : []);
	}

	/**
	 * What the levels stand for on these papers. The texts are read 500 at a time and let go again: nothing here may grow with their number.
	 * @return array<string,array<int,array{0:string,1:string}|string>> level => paper => [key, name]; no entry: without
	 */
	private function slotValues(string $uid, array $levels, array $ids, array $u): array {
		$defs = [];
		foreach ($levels as $k) {
			if (!in_array($k, Slots::PLAIN, true) && ($d = $this->slotDef($uid, $k)) !== null) {
				$defs[$k] = $d;
			}
		}
		$out = array_fill_keys(array_keys($defs), []);
		if ($defs === []) {
			return $out;
		}
		$s = $this->slotStore($uid);
		$types = array_column($this->types(), 'name', 'id');
		// the bare sender is known without a look at the text
		$read = array_filter($defs, fn ($d) => $d['vals'] !== [] || in_array($d['how'], ['label', 'plate', 'account', 'bank', 'person'], true)) !== [];
		$paper = array_filter($defs, fn ($d) => in_array($d['how'], ['person', 'account', 'name'], true)) !== [];
		foreach (array_chunk($ids, 500) as $some) {
			$roles = $paper ? $this->store->paper()->rolesOf($some) : [];
			$docs = $read ? $this->store->docs($some) : [];
			$heads = $read ? $this->store->heads($some, Alike::HEAD, false) : [];
			$cls = $read ? $this->store->classesOf($some) : [];
			foreach ($some as $f) {
				$d = $u[$f];
				$raw = Alike::page(TextSound::usable((string)($heads[$f] ?? '')));
				$name = strtr((string)preg_replace('/\.[A-Za-z0-9]{1,5}$/', '', (string)($docs[$f]['name'] ?? '')), ['_' => ' ']);
				$from = strtr($d['line'], ["\n" => ' ']);   // written either way round (KINDS in Slots: a name is one, however it is written)
				$doc = !$read ? ['', '', '', $d['sender'], $types[$d['doctype']] ?? '', '', $roles[$f] ?? null] : [
					Slots::plainText(Alike::norm($name . ' ' . ($docs[$f]['title'] ?? '') . ' ' . ($cls[$f][3] ?? ''))), Slots::plainText(Alike::norm($raw)), $raw,
					$d['sender'], $types[$d['doctype']] ?? '', Slots::bothWays($d['sender']) . Slots::plainText(Alike::norm($from)), $roles[$f] ?? null];
				foreach ($defs as $k => $def) {
					$said = $s['docs'][$k][$f] ?? null;
					$v = is_array($said) ? [(string)$said[0], (string)$said[1]] : ($said !== null ? [Slots::nameKey($said), $said] : Slots::valueOf($def, $doc));
					$put = is_array($said) && Slots::kind($k, $def['how']) === 'number' ? Slots::sameNumber($def, $v) : $v;   // given by hand: by its entry, too
					$own = $put === $v ? $said : null;
					$v = $put;
					if (is_string($said) && Slots::kind($k, $def['how']) !== 'number') {   // tapped as "Muster, Max", or as an alias: the name it has in the list
						$as = self::toldAs($k, $s['vals'][$k] ?? [], $said);
						if ($as !== null) {
							$v = [Slots::nameKey($as), $as];
						}
					}
					if ($v !== null && $v[0] !== '') {
						if ($k === 'account' && $own === null && $v[1] === Slots::accountName($v[0])) {
							$v[1] = $this->accountTab($v[0]);
						}
						if ($said === null && in_array($def['how'], ['sender', 'doctor'], true) && !$this->isTold($uid, $k, $v[0])) {
							$v = $this->oneSpelling($uid, $v, $s['names'][$k] ?? []);
						}
						if ($k === 'person' && !is_string($said) && !$this->isTold($uid, $k, $v[0])) {
							$v = $this->onePerson($uid, $v, $s['names'][$k] ?? []);
						}
						if ($k !== 'person' || is_string($said)) {   // a recipient read on the paper is written as it should be already (Slots::person())
							$v[1] = $this->shownAt($uid, $k, $v[1]);
						}
						if (is_array($said) && in_array($def['how'], ['sender', 'doctor'], true)) {
							$v = $this->grown($uid, $k, $v);
						}
						$out[$k][$f] = self::renamed($s['names'][$k] ?? [], Slots::kind($k, $def['how']) === 'name' && $k !== 'person' ? self::asBefore($s['names'][$k] ?? [], $v) : $v);
					}
				}
			}
		}
		return isset($out['account']) ? ['account' => $this->withHolders($uid, $out['account'])] + $out : $out;
	}

	/** The names the reader has entered for senders: at the levels, as aliases, in the rules. @return list<string> */
	public function toldSenders(string $uid): array {
		$out = [];
		foreach ($this->slotStore($uid)['vals'] as $k => $vals) {
			foreach ($this->kindOf($this->slotStore($uid), (string)$k) === 'name' ? $vals : [] as $v) {
				array_push($out, (string)$v['n'], ...array_map('strval', (array)$v['w']));
			}
		}
		foreach ($this->nodes($uid) as $n) {
			array_push($out, ...array_map('strval', $n['rules']['senders'] ?? []));
			foreach (array_merge([], ...($n['rules']['lines'] ?? [])) as $p) {
				if (!in_array($p[0], ['to', 'word', 'folder'], true)) {
					$out[] = (string)$p[1];
				}
			}
		}
		return array_values(array_unique(array_filter($out, fn ($x) => $x !== '')));
	}

	/** @var array<string,array<string,array{0:string,1:string}>> */
	private array $misreadOf = [];

	/** Senders read wrongly => [the right one, by what] (Misread), without those the reader has entered as they are. */
	private function misread(string $uid): array {
		if (!isset($this->misreadOf[$uid])) {
			try {
				$all = \OCP\Server::get(Misread::class)->of($uid);
			} catch (\Throwable $e) {
				$all = [];   // as read
			}
			$told = $all === [] ? [] : array_fill_keys(array_map(Slots::nameKey(...), $this->toldSenders($uid)), true);
			$this->misreadOf[$uid] = array_filter($all, fn ($n) => !isset($told[Slots::nameKey((string)$n)]), ARRAY_FILTER_USE_KEY);
		}
		return $this->misreadOf[$uid];
	}

	/** @var array<string,array<string,array{0:string,1:list<string>}>> uid => what several spellings have in common => [the one that stands for all, the keys of all] */
	private array $spelled = [];
	/** @var array<string,array<string,array{0:string,1:string,2:list<string>}>> the same for recipients: [key, name, the keys of all] */
	private array $persons = [];

	/**
	 * A sender written in several ways that differ only in signs and capitals – "Musikschule Hans Lerche", "MUSIKSCHULE HANS-LERCHE" – has one tab (1.3.6.61, Jo:
	 * "they turn up several times"). One and the same spelling stands for all, not the most frequent one: a tab must not change its name with every scan.
	 * Words that differ, were it by a letter, are not put together here: that needs more than a likeness. @param array{0:string,1:string} $v
	 * @param array<string,string> $names tabs the reader has renamed: one renamed stands for all, else his name would be gone
	 */
	private function oneSpelling(string $uid, array $v, array $names): array {
		$this->spelled[$uid] ??= self::spellings($uid === '' ? [] : array_map('strval', array_keys(\OCP\Server::get(NameList::class)->of($uid)['from'])));
		[$n, $keys] = $this->spelled[$uid][Names::one($v[1])] ?? ['', []];
		foreach ($keys as $key) {
			if (isset($names[$key])) {
				return [$key, $n];
			}
		}
		return $n === '' || $n === $v[1] ? $v : [Slots::tabKey($n), $n];
	}

	/** @param list<string> $from all senders @return array<string,array{0:string,1:list<string>}> as $spelled */
	private static function spellings(array $from): array {
		$out = [];
		// of a doctor or a person the fullest name
		$rank = fn (string $n): array => [...Firms::rank($n), Slots::isDoctor($n) ? mb_strlen($n, 'UTF-8') : 0];
		foreach ($from as $n) {
			$k = Names::one($n);
			if (!isset($out[$k]) || ($rank($n) <=> $rank($out[$k][0]) ?: strcmp($out[$k][0], $n)) > 0) {
				$out[$k][0] = $n;
			}
			$out[$k][1][] = Slots::tabKey($n);
		}
		return $out;
	}

	/** A recipient with and without "Dr." has one tab, called by the whole name (1.3.6.68, Jo; Names, rule 9). @param array{0:string,1:string} $v @param array<string,string> $names as oneSpelling() */
	private function onePerson(string $uid, array $v, array $names): array {
		$this->persons[$uid] ??= self::titled($uid === '' ? [] : \OCP\Server::get(NameList::class)->of($uid)['to']);
		$all = $this->persons[$uid][Names::untitled((string)$v[0])] ?? null;
		foreach ($all[2] ?? [] as $key) {
			if (isset($names[$key])) {
				return [$key, $all[1]];
			}
		}
		if ($all !== null) {
			return [$all[0], $all[1]];
		}
		// a company: all its spellings, without the legal form (Firms, rule 8)
		$k = Firms::recipientKey((string)$v[1]);
		[$name, $keys] = $k === '' ? ['', []] : ($this->firmTo($uid, $k) ?? [Firms::recipient((string)$v[1]), []]);
		if ($name === '') {
			return $v;
		}
		foreach ([(string)$v[0], ...$keys] as $key) {
			if (isset($names[$key])) {
				return [$key, $name];
			}
		}
		return [Slots::nameKey($name), $name];
	}

	/** @var array<string,array<string,array{0:string,1:list<string>}>> uid => Firms::recipientKey() => [name, the keys of all its spellings] */
	private array $firmsTo = [];

	/** The company among the recipients with this Firms::recipientKey(). @return ?array{0:string,1:list<string>} */
	private function firmTo(string $uid, string $k): ?array {
		$this->firmsTo[$uid] ??= self::firmsTo($uid === '' ? [] : \OCP\Server::get(NameList::class)->of($uid)['to']);
		return $this->firmsTo[$uid][$k] ?? null;
	}

	/** @param array<string,array{0:string,1:int}> $to NameList's recipients @return array<string,array{0:string,1:list<string>}> */
	private static function firmsTo(array $to): array {
		$out = $firm = [];
		foreach ($to as $key => [$n]) {
			$k = Firms::recipientKey($n);
			if ($k === '') {
				continue;
			}
			$as = Firms::recipient($n) ?: Firms::tidy($n);
			if (!isset($out[$k]) || (Firms::rank($as) <=> Firms::rank($out[$k][0]) ?: strcmp($out[$k][0], $as)) > 0) {
				$out[$k][0] = $as;
			}
			$out[$k][1][] = (string)$key;
			$firm[$k] = ($firm[$k] ?? false) || Firms::recipient($n) !== '';
		}
		return array_filter($out, fn ($x, $k) => $firm[$k] || count($x[1]) > 1, ARRAY_FILTER_USE_BOTH);   // a single name without a legal form may be a person's
	}

	/** @param array<string,array{0:string,1:int}> $to NameList's recipients @return array<string,array{0:string,1:string,2:list<string>}> as $persons, only those with a title somewhere */
	private static function titled(array $to): array {
		$out = [];
		foreach ($to as $k => [$n]) {
			$k = (string)$k;
			if (($p = Names::untitled($k)) !== $k && isset($to[$p])) {
				$out[$p][2][] = $k;
				if (!isset($out[$p][0]) || [strlen($k), $k] > [strlen($out[$p][0]), $out[$p][0]]) {
					[$out[$p][0], $out[$p][1]] = [$k, $n];
				}
			}
		}
		foreach ($out as $p => $x) {
			$out[$p][2][] = (string)$p;
		}
		return $out;
	}

	/**
	 * A name new in the lists can give others another tab: "Erika Sample" lies in "Sample, Dr. Erika" as soon as the first paper with the title is there. Whose
	 * tab is another one by the new list than by the old (NameList::refresh())? @return array{0:list<string>,1:list<string>} senders; recipients' keys
	 */
	public static function movedBy(array $old, array $new): array {
		$from = [];
		[$a, $b] = [self::spellings(array_map('strval', array_keys($old['from']))), self::spellings(array_map('strval', array_keys($new['from'])))];
		foreach (array_map('strval', array_keys($old['from'])) as $n) {
			$k = Names::one($n);
			if (isset($b[$k]) && $b[$k][0] !== $a[$k][0]) {
				$from[] = $n;
			}
		}
		[$a, $b, $to] = [self::titled($old['to']), self::titled($new['to']), []];
		foreach ($b as $p => $x) {
			if (($a[$p] ?? null) !== $x) {
				array_push($to, ...$x[2]);
			}
		}
		[$a, $b] = [self::firmsTo($old['to']), self::firmsTo($new['to'])];
		foreach ($b as $k => $x) {
			if (isset($a[$k]) && $a[$k][0] !== $x[0]) {
				array_push($to, ...$x[1]);
			}
		}
		return [$from, $to];
	}

	/**
	 * "Account 1234567 · Sample Society" (1.3.6.38, Jo: he manages accounts of others): the holder printed on the statements, when it is not the one they are
	 * addressed to. The same for all papers of the account; a name the reader gave the tab stays as it is. @param array<int,array{0:string,1:string}> $vals
	 */
	private function withHolders(string $uid, array $vals): array {
		$bare = array_filter($vals, fn ($v) => $v[1] === $this->accountTab($v[0]));
		$keys = array_values(array_unique(array_map(fn ($v) => (string)$v[0], $bare)));
		$who = $keys === [] ? [] : $this->store->paper()->holders($uid, array_map(fn ($k) => preg_match('/^x(\d{4})$/', $k, $m) ? '…' . $m[1] : $k, $keys));
		foreach ($who === [] ? [] : $bare as $f => $v) {
			$h = $who[preg_match('/^x(\d{4})$/', $v[0], $m) ? '…' . $m[1] : $v[0]] ?? '';
			$vals[$f] = $h === '' ? $v : [$v[0], $v[1] . ' · ' . $h];
		}
		return $vals;
	}

	/** The names entered as recipients, as they are shown; those with a star as they were entered, too. @return list<string> */
	public function persons(string $uid): array {
		return Slots::told(['vals' => $this->oneEach($uid, 'person', $this->slotStore($uid)['vals']['person'] ?? [])]);
	}

	/**
	 * Papers put by hand into a tab that made itself ("Insurance › Sample Bank"): every name on the way is kept for them by their number, with the tab's
	 * own key – an account or a sender has no word of its own to keep. Those that lie there already are left alone. @return array the store, changed
	 */
	private function withTab(string $uid, array $ids, int $tab, array $s): array {
		$nodes = $this->nodes($uid);
		if ($tab >= 0 && (!isset($nodes[$tab]) || !self::stands($nodes, $nodes[$tab]))) {
			return $s;
		}
		$p = $this->placed($uid);
		$ids = array_values(array_filter($ids, fn ($f) => !isset($p['sets'][$tab][$f])));
		// a firm tab says the same as one that made itself (FIRM TABS in BinderTwins)
		$as = fn (int $id): ?array => $p['virt'][$id] ?? (isset($nodes[$id]) && self::stands($nodes, $nodes[$id])
			? ['auto' => $nodes[$id]['rules']['of'][0], 'key' => $nodes[$id]['rules']['of'][1], 'name' => $nodes[$id]['rules']['of'][2], 'parent' => $nodes[$id]['parent']] : null);
		for ($v = $as($tab), $g = 0; $v !== null && $g < 9; $v = $as((int)$v['parent']), $g++) {
			if (!in_array($v['auto'], Slots::PLAIN, true) && empty($v['none'])) {
				foreach ($ids as $f) {
					$s['docs'][$v['auto']][$f] = [(string)$v['key'], $v['name']];
					if ($v['auto'] === 'bank') {
						$s = $this->learnBank($s, (int)$f, $v['name']);
					}
				}
			}
		}
		return $s;
	}

	/** withTab(), kept. @return int the binder or tab of the reader's own that the tab hangs on */
	private function byTab(string $uid, array $ids, int $tab): int {
		$node = $this->homeOf($uid, $tab);
		$firm = $this->firmBelow($this->nodes($uid), $node);
		if ($firm !== [] && $ids !== []) {
			$this->clearMarks($uid, $firm, $ids, -1);   // taken out of one of them once: filed anew, the order decides again
		}
		$was = $this->slotStore($uid);
		$s = $this->withTab($uid, $ids, $tab, $was);
		if ($s !== $was) {
			$this->keepSlots($uid, $s);
		}
		return $node;
	}

	/** The name given at the tab, also over several steps ("A" called "B", "B" later "C"). */
	private static function renamed(array $names, array $v): array {
		for ($g = 0; $g < 6 && isset($names[$v[0]]); $g++) {
			$to = (string)$names[$v[0]];
			$key = Slots::nameKey($to) ?: mb_strtolower($to, 'UTF-8');
			$same = $key === $v[0];
			$v = [$key, $to];
			if ($same) {
				break;
			}
		}
		return $v;
	}

	/** A tab renamed when company names were cut ("Sample Estate") goes on for the whole name "Sample Estate Management" (Firms, rule 7). @param array{0:string,1:string} $v */
	private static function asBefore(array $names, array $v): array {
		foreach ($names === [] || isset($names[$v[0]]) ? [] : Firms::once((string)$v[1]) as $o) {
			foreach ([mb_strtolower($o, 'UTF-8'), Slots::nameKey($o)] as $key) {
				if (isset($names[$key])) {
					return [$key, $o];
				}
			}
		}
		return $v;
	}

	/** @var array<string,array<string,array<string,string>>> uid => name as it was cut => the senders it is now */
	private array $grownOf = [];

	/** A paper filed by hand into a tab that made itself knows the tab by the short name: when that is exactly one sender today, it lies with him. @param array{0:string,1:string} $v */
	private function grown(string $uid, string $k, array $v): array {
		if ($uid === '' || $this->isTold($uid, $k, (string)$v[0]) || isset($this->slotStore($uid)['names'][$k][$v[0]])) {
			return $v;
		}
		if (!isset($this->grownOf[$uid])) {
			$this->grownOf[$uid] = $is = [];
			foreach (array_keys(\OCP\Server::get(NameList::class)->of($uid)['from']) as $n) {
				$n = (string)$n;
				$is[Slots::nameKey($n)] = true;
				foreach (Firms::once($n) as $o) {
					$this->grownOf[$uid][Slots::nameKey($o)][Firms::key($n)] = $n;
				}
			}
			$this->grownOf[$uid] = array_diff_key($this->grownOf[$uid], $is);   // a sender still called so is that one
		}
		$now = $this->grownOf[$uid][Slots::nameKey((string)$v[1])] ?? [];
		return count($now) === 1 ? $this->oneSpelling($uid, [Slots::tabKey((string)end($now)), (string)end($now)], []) : $v;
	}

	/** The papers filed by hand into tabs of senders that made themselves: where they lie hangs on who the senders are (grown()). @return int[] */
	public function byHandAtSenders(string $uid): array {
		$docs = $this->slotStore($uid)['docs'];
		return array_map('intval', array_keys(array_filter($docs['sender'] ?? [], 'is_array') + array_filter($docs['doctor'] ?? [], 'is_array')));
	}

	// ------------------------------------------------------------------ rule 4

	/**
	 * Levels nobody has a value for go: "without …" standing alone hands its tabs to the tab above. Seen at the end, over all parts of a count –
	 * one part alone cannot know. @param array<int,array<int,true>> $sets the tabs' entries; those of a level that goes are taken out
	 */
	private static function settle(array $virt, array &$sets): array {
		$none = array_filter($virt, fn ($v) => !empty($v['none']));
		if ($none === []) {
			return $virt;
		}
		uasort($none, fn ($a, $b) => $a['depth'] <=> $b['depth']);
		$sibs = [];
		$kids = [];
		foreach ($virt as $id => $v) {
			$kids[$v['parent']][] = $id;
			if (empty($v['none']) && ($sets[$id] ?? []) !== []) {
				$sibs[$v['parent'] . '|' . $v['auto']] = true;
			}
		}
		$moved = [];
		foreach ($none as $id => $v) {
			if (isset($sibs[$v['parent'] . '|' . $v['auto']])) {
				continue;
			}
			$up = $v['parent'];
			while (isset($moved[$up])) {
				$up = $moved[$up];
			}
			$moved[$id] = $up;
			foreach ($kids[$id] ?? [] as $x) {
				$virt[$x]['parent'] = $up;
				if (isset($virt[$id]['base'])) {
					$virt[$x]['base'] = $virt[$id]['base'];
				}
			}
			unset($virt[$id], $sets[$id]);
		}
		if ($moved === []) {
			return $virt;
		}
		// ways and depths anew: what hangs on the binder itself knows the binder's way (base), the others the tab above
		$walk = function (int $id, int $g = 0) use (&$walk, &$virt): ?array {
			$v = $virt[$id];
			if (isset($v['base'])) {
				return array_merge($v['base'], [$v['name']]);
			}
			$up = $g < 12 && isset($virt[$v['parent']]) ? $walk($v['parent'], $g + 1) : null;
			return $up === null ? null : array_merge($up, [$v['name']]);
		};
		foreach (array_keys($virt) as $id) {
			if (($path = $walk($id)) !== null) {
				$virt[$id]['path'] = $path;
				$virt[$id]['depth'] = count($path);
			}
		}
		return $virt;
	}

	// ------------------------------------------------------------------ tapped

	/** A word tapped ($whole: stroked over, taken as it is): what it is, or what it may be. Nothing is changed. */
	public function guessLevel(string $uid, int $id, string $v, string $line, bool $whole): array {
		$this->notPrivate($uid, $this->seen($uid, $id), $id);
		$v = self::short($v, 120);
		$line = mb_substr($line, 0, 400, 'UTF-8');
		$v = $whole ? trim($v, " ,;:()") : Slots::widen($line, $v);
		if (trim(Alike::norm($v)) === '') {
			throw new \InvalidArgumentException('v');
		}
		$s = $this->slotStore($uid);
		$is = Slots::shape($line, $v);
		if ($is !== null && !isset($is['k'])) {
			foreach ($s['own'] as $k => $o) {
				if (($o['how'] ?? '') === 'label' && $o['label'] === $is['label']) {
					$is = ['k' => (string)$k];
				}
			}
		}
		if ($is !== null) {
			return $is + ['v' => $v, 'name' => isset($is['k']) ? $this->levelName($uid, $is['k']) : '', 'ask' => false];
		}
		foreach ($s['vals'] as $k => $list) {
			$as = $this->levelName($uid, (string)$k) === '' ? null : self::toldAs((string)$k, $list, $v);
			if ($as !== null) {
				return ['k' => (string)$k, 'v' => $as, 'name' => $this->levelName($uid, (string)$k), 'ask' => false];
			}
		}
		$u = $this->universe($uid, [$id], [$id => $this->seen($uid, $id)])[$id] ?? null;
		$first = Slots::likely($v);
		foreach ($this->types() as $t) {
			if (Alike::has(Alike::norm($v), $t['name'])) {
				$first[] = 'kind';
				break;
			}
		}
		if (!in_array('bank', $first, true) && ($iban = Slots::accountIban($this->raws([$id])[$id][1] ?? '')) !== '' && Banks::ofIban($iban) === '' && !isset($s['banks'][Banks::codeOf($iban)])) {
			$first[] = 'bank';   // an account of a bank nobody knows yet: that may be its name
		}
		$home = $first === [] && Names::addressed($this->raws([$id])[$id][1] ?? '', $v);
		if ($home) {
			array_unshift($first, 'person');
		}
		if ($u !== null && DocTypes::sameName($u['sender']) !== '' && str_contains(Names::same($v), Names::same($u['sender']))) {
			$first[] = 'sender';
		}
		$own = array_map('strval', array_keys(array_filter($s['own'], fn ($o) => ($o['how'] ?? 'words') !== 'label')));
		$all = array_values(array_unique(array_merge($first, ['doctor', 'kind', 'person', 'sender', 'bank'], $own)));
		return ['v' => $v, 'ask' => true, 'home' => $home, 'sug' => array_map(fn ($k) => ['k' => $k, 'name' => $this->levelName($uid, $k)], array_slice($all, 0, 14))];
	}

	/**
	 * Others of the same family name in the papers, once the first recipient is told: "Erika Muster" → "Max Muster". They are offered, never taken.
	 * @return list<string>
	 */
	public function household(string $uid, string $v): array {
		$w = explode(' ', Names::natural(preg_replace('/^(?:' . DocWords::of('mr') . ')\.?\s+/iu', '', trim($v)) ?? '', true));
		$last = (string)end($w);
		if (count($w) < 2 || mb_strlen($last, 'UTF-8') < 3 || $this->termsOfWord($last) === [] || in_array([], $this->termsOfWord($last), true)) {
			return [];
		}
		$known = array_merge([[Slots::core($v)]], array_map(fn ($x) => Slots::allForms('person', $x['w']), $this->slotStore($uid)['vals']['person'] ?? []));
		$known = array_merge(...$known);
		$ids = array_keys(self::unpackPart($this->packWord($last), 0, PHP_INT_MAX - 1));
		rsort($ids);
		$ids = array_keys(array_diff_key($this->universe($uid, array_slice($ids, 0, 400)), $this->privateIds($uid)));
		$n = [];
		foreach ($this->store->heads($ids, 2500, false) as $text) {
			$here = [];
			if (preg_match_all('/(?<![\p{L}\-])(\p{Lu}\p{Ll}{2,}(?:-\p{Lu}\p{Ll}+)?) ' . preg_quote($last, '/') . '(?!\p{L})/u', $text, $m)) {
				foreach ($m[0] as $x) {
					if (!preg_match('/^(?:' . DocWords::of('nofirst') . ')$/iu', explode(' ', $x)[0]) && !in_array(Slots::core($x), $known, true)) {
						$here[$x] = true;
					}
				}
			}
			foreach ($here as $x => $_) {
				$n[$x] = ($n[$x] ?? 0) + 1;
			}
		}
		arsort($n);
		return array_map(fn ($x) => Names::listed((string)$x, true), array_slice(array_keys(array_filter($n, fn ($c) => $c >= 2)), 0, 6));
	}

	/**
	 * Levels as they come from the browser – [k, v, name, how, label, more, pick] – into the store. @return array{0:list<string>,1:array} the levels
	 * for the rules, the store with what is new (kept by the caller, or only tried)
	 */
	private function resolve(string $uid, int $id, array $in, array $s): array {
		$out = [];
		foreach (array_slice($in, 0, Slots::MAX_LEVELS) as $l) {
			$l = is_array($l) ? $l : ['k' => $l];
			$k = (string)($l['k'] ?? '');
			$name = self::short($l['name'] ?? '', 40);
			if ($k === '' && $name !== '') {
				$label = ($l['how'] ?? '') === 'label' ? Slots::label((string)($l['label'] ?? '')) : '';
				foreach (array_merge(Slots::BUILTIN, array_map('strval', array_keys($s['own']))) as $x) {   // called like one there is: that one
					if (Alike::norm($s['own'][$x]['name'] ?? $this->levelName($uid, $x)) === Alike::norm($name) && $label === (string)($s['own'][$x]['label'] ?? '')) {
						$k = $x;
						break;
					}
				}
				if ($k === '') {
					// the same name gives the same number: tried first, kept afterwards
					$k = 'p:' . substr(md5($uid . '|' . Alike::norm($name) . '|' . $label), 0, 6);
					$s['own'][$k] = ['name' => $name, 'how' => $label !== '' ? 'label' : (($l['how'] ?? '') === 'name' ? 'name' : 'words')] + ($label !== '' ? ['label' => $label] : []);
				}
			}
			if (!Slots::ok($k) || (Slots::own($k) && !isset($s['own'][$k])) || (in_array($k, $out, true) && $k !== 'folder')) {
				continue;
			}
			$out[] = $k;
			$how = Slots::own($k) ? $s['own'][$k]['how'] : $k;
			$v = mb_substr(trim((string)($l['v'] ?? '')), 0, 120, 'UTF-8');
			if ($v === '' || in_array($how, ['year', 'month', 'folder', 'label', 'plate', 'account'], true) && empty($l['pick'])) {
				continue;
			}
			if ($k === 'bank') {
				$s = $this->learnBank($s, $id, $v);
			}
			if (!empty($l['pick'])) {
				if ($id > 0) {
					$s['docs'][$k][$id] = $v;   // chosen from the names there are
				}
				continue;
			}
			foreach (array_merge([$v], is_array($l['more'] ?? null) ? array_slice(array_map('strval', $l['more']), 0, 10) : []) as $x) {
				if (self::toldAs((string)$k, $s['vals'][$k] ?? [], $x) === null && trim(Alike::norm($x)) !== '') {
					$s['vals'][$k][] = ['n' => $x, 'w' => [$x]];
				}
			}
			unset($s['docs'][$k][$id]);
		}
		return [$out, $s];
	}

	/** After resolve(): a paper tapped on that names somebody else first is told by its number (rule 3). */
	private function pinned(string $uid, int $id, array $in, array $levels, array $s): array {
		$u = $id > 0 ? $this->universe($uid, [$id], [$id => $this->seen($uid, $id)]) : [];
		if (!isset($u[$id])) {
			return $s;
		}
		$was = $this->slotStore($uid);
		$this->slotsHeld[$uid] = $s;
		try {
			$have = $this->slotValues($uid, $levels, [$id], $u);
			foreach ($in as $l) {
				$v = is_array($l) ? trim((string)($l['v'] ?? '')) : '';
				if ($v === '' || !empty($l['pick'])) {
					continue;
				}
				if (in_array($l['k'] ?? '', $levels, true) && in_array($s['own'][$l['k']]['how'] ?? $l['k'], ['account', 'plate', 'label'], true)) {
					$s = $this->pinNumber($s, (string)$l['k'], $id, $v, $have[$l['k']][$id] ?? null);
					continue;
				}
				foreach ($levels as $k) {
					$as = self::toldAs((string)$k, $s['vals'][$k] ?? [], $v);
					$told = $as !== null;
					if ($told && ($l['k'] ?? '') !== '' ? $l['k'] === $k : $told) {
						$want = self::renamed($s['names'][$k] ?? [], [Slots::nameKey((string)$as), (string)$as]);
						$is = $have[$k][$id] ?? null;
						if ($is === null || (Slots::core($is[1]) !== Slots::core($want[1]) && $is[0] !== $want[0])) {
							$s['docs'][$k][$id] = $v;
						}
					}
				}
			}
		} finally {
			$this->slotsHeld[$uid] = $was;
		}
		return $s;
	}

	/**
	 * A number tapped that Fundus reads otherwise on this paper (1.3.6.20, Jo: the IBAN he had marked was passed over): it holds for the paper. An
	 * account misread by a sign or two is misread alike on its fellows: both are one tab from now on.
	 */
	private function pinNumber(array $s, string $k, int $id, string $v, ?array $is): array {
		$key = $k === 'account' ? Slots::accountKey($v) : Slots::numberKey($v);
		if ($key === '' || ($k === 'account' && strlen(preg_replace('/\D/', '', $key) ?? '') < 4)) {
			return $s;
		}
		$own = [$key, $k === 'account' ? $this->accountTab($key) : $v];
		$want = self::renamed($s['names'][$k] ?? [], $own);
		if ($is !== null && $is[0] === $want[0]) {
			return $s;
		}
		$s['docs'][$k][$id] = $own;
		if ($k === 'account' && $is !== null && Slots::misreadAccount($is[0], $key) && !isset($s['names'][$k][$is[0]])) {
			$s['names'][$k][$is[0]] = $s['names'][$k][$key] = $want[1];
		}
		return $s;
	}

	/**
	 * What stayed behind (1.3.6.20): the papers that lay in the same automatic tab as this one and still do after it was filed elsewhere – said, and
	 * offered to take along. @return array the answer of $do, with 'left' => {n, ids, path} when there are any
	 */
	public function withLeft(string $uid, int $id, callable $do): array {
		$tab = function (array $p) use ($id): ?array {
			$best = null;
			foreach ($p['virt'] ?? [] as $v) {
				if (isset($p['sets'][$v['id']][$id]) && ($best === null || $v['depth'] > $best['depth'])) {
					$best = $v;
				}
			}
			return $best;
		};
		$p = $this->placed($uid, true);
		$old = $p === null ? null : $tab($p);
		$ids = $old === null ? [] : array_slice(array_keys(array_diff_key($p['sets'][$old['id']], [$id => 1])), 0, 300);
		$r = $do();
		try {
			unset($this->setsOf[$uid], $this->nodesOf[$uid]);
			$virt = [];
			[$sets] = $this->alone($uid, $this->nodes($uid), array_merge([$id], $ids), $virt);
			$virt = self::settle($virt, $sets);
			$new = $tab(['sets' => $sets, 'virt' => $virt]);
			$r['way'] = $new === null ? '' : implode(' › ', $new['path']);
			$stay = $old === null || $new === null || $new['id'] === $old['id'] ? [] : array_keys(array_intersect_key($sets[$old['id']] ?? [], array_flip($ids)));
			// only where something but the date differs: another year is no other place for its fellows
			if ($stay !== [] && $this->namesOnWay($old, $p['virt']) !== $this->namesOnWay($new, $virt)) {
				$r['left'] = ['n' => count($stay), 'ids' => $stay, 'path' => implode(' › ', $old['path'])];
			}
		} catch (\Throwable $e) {
			// said or not, the paper is filed
		}
		return $r;
	}

	/** Those that stayed behind go where this paper lies: into the same binder or tab, with the same names on the way; the year is each one's own. */
	public function takeAlong(string $uid, int $id, array $ids): array {
		$ids = array_values(array_unique(array_filter(array_map('intval', array_slice($ids, 0, 300)), fn ($f) => $f > 0 && $f !== $id)));
		foreach (array_merge([$id], $ids) as $f) {
			$this->notPrivate($uid, $this->seen($uid, $f), $f);   // the user's own, and nothing private
		}
		$nodes = $this->nodes($uid);
		$at = array_filter(array_column($this->placesOf($uid, [$id])[$id] ?? [], 'id'), fn ($n) => isset($nodes[$n]));
		$node = $at === [] ? 0 : $this->homeOf($uid, (int)reset($at));
		if ($node === 0 || $ids === []) {
			throw new \InvalidArgumentException($this->l->t('This filing binder no longer exists.'));
		}
		return OneCommit::run($this->db, function () use ($uid, $id, $ids, $node, $nodes): array {
			$there = $this->placesOf($uid, $ids);
			$far = array_values(array_filter($ids, fn ($f) => !in_array($node, array_column($there[$f] ?? [], 'id'), true)));
			if ($far !== []) {
				$this->placeMany($uid, $far, $node, true, '');
			}
			$levels = array_values(array_diff($nodes[$node]['rules']['auto'] ?? [], Slots::PLAIN));
			$have = $this->slotValues($uid, $levels, [$id], $this->universe($uid, [$id]));
			$s = $this->slotStore($uid);
			foreach ($levels as $k) {
				foreach (isset($have[$k][$id]) ? $ids : [] as $f) {
					$s['docs'][$k][$f] = $have[$k][$id];
				}
			}
			$this->keepSlots($uid, $s);
			return ['ok' => true, 'n' => count($ids)];
		});
	}

	/** The names of the automatic tabs on the way, without years, months and folders. @return list<string> */
	private function namesOnWay(array $v, array $all): array {
		$out = [];
		for ($g = 0; $v !== null && $g < 9; $v = $all[$v['parent']] ?? null, $g++) {
			if (!in_array($v['auto'], Slots::PLAIN, true)) {
				$out[] = $v['auto'] . ':' . $v['key'];
			}
		}
		return $out;
	}

	/** The order at a place, with what it says for this paper, and the names to choose from – for the chips of the panel. */
	public function orderFor(string $uid, int $id, int $node): array {
		$tab = $node;
		$node = $this->homeOf($uid, $node);
		$path = $this->seen($uid, $id);
		$this->notPrivate($uid, $path, $id);
		$was = $this->slotStore($uid);
		$this->slotsHeld[$uid] = $this->withTab($uid, [$id], $tab, $was);   // gone into such a tab: as if it lay there
		$levels = $this->own($uid, $node)['rules']['auto'];
		$u = $this->universe($uid, [$id], [$id => $path]);
		$have = isset($u[$id]) ? $this->slotValues($uid, $levels, [$id], $u) : [];
		$this->slotsHeld[$uid] = $was;
		[$ym, $from] = isset($u[$id]) ? $this->monthWhy($uid, $node, $id, $u) : ['', ''];
		$s = $this->slotStore($uid);
		$out = [];
		foreach ($levels as $k) {
			$names = [];
			foreach ($this->kindOf($s, $k) === 'number' ? [] : ($s['vals'][$k] ?? []) as $x) {
				$names[] = self::renamed($s['names'][$k] ?? [], [Slots::nameKey($x['n']), $this->shownAt($uid, $k, $this->kindOf($s, $k) === 'name' ? Names::tame((string)$x['n']) : (string)$x['n'])])[1];
			}
			$names = array_values(array_unique($names));
			usort($names, fn ($a, $b) => self::nameCmp($a, $b));
			$out[] = ['k' => $k, 'name' => $this->levelName($uid, $k), 'is' => match ($k) {
				'year' => substr($ym, 0, 4), 'month' => (int)substr($ym, 5, 2) === 0 ? '' : $this->monthName((int)substr($ym, 5, 2)), 'folder' => '', default => $have[$k][$id][1] ?? '' },
				'why' => in_array($k, ['year', 'month'], true) ? $from : $this->levelWhy($uid, $k, $id, $have[$k][$id] ?? null), 'all' => array_slice($names, 0, 60)];
		}
		return ['levels' => $out];
	}

	// ------------------------------------------------------------------ tried, kept

	/**
	 * How the papers of a place would be sorted by these levels – nothing is changed. The first 3000 papers are enough to see it.
	 * @return array{rows:list<array{name:string,n:int,depth:int,none:bool}>,more:int,total:int,way:list<string>,part:bool}
	 */
	public function sorted(string $uid, int $node, array $in, int $id = 0): array {
		$tab = $node;
		$node = $this->homeOf($uid, $node);
		$n = $this->own($uid, $node);
		if ($id > 0) {
			$this->notPrivate($uid, $this->seen($uid, $id), $id);
		}
		[$levels, $s] = $this->resolve($uid, $id, $in, $this->withTab($uid, $id > 0 ? [$id] : [], $tab, $this->slotStore($uid)));
		$s = $this->pinned($uid, $id, $in, $levels, $s);
		$p = $this->countedNow($uid);   // a preview does not wait
		$have = array_diff_key(($p['sets'] ?? [])[$node] ?? [], $this->privateIds($uid));
		$total = count($have) + ($id > 0 && !isset($have[$id]) ? 1 : 0);
		$ids = array_slice(array_keys($have), 0, 3000);
		if ($id > 0 && !in_array($id, $ids, true)) {
			$ids[] = $id;
		}
		$was = $this->slotStore($uid);
		$this->slotsHeld[$uid] = $s;
		try {
			$u = array_intersect_key($this->universe($uid, $ids), array_flip($ids));
			$virt = [];
			$n['rules']['auto'] = $levels;
			foreach ($in as $l) {   // a year tapped is read at that spot on its fellows, too: as filing will do it (BinderAlike, rule 11)
				if (is_array($l) && ($l['k'] ?? '') === 'year' && preg_match('/^(?:19|20)\d\d$/', (string)($l['v'] ?? '')) && isset($u[$id])) {
					$y = Alike::setPlaces([['year', (string)$l['v']] + (is_numeric($l['at'] ?? null) ? [2 => (int)$l['at']] : [])], self::textOf($this->norms([$id])[$id] ?? '  '));
					$n['rules']['like'][] = ['m' => $this->complete($uid, $id, $u[$id], $y, $n['path']), 'clip' => !empty($u[$id]['clip'])];
				}
			}
			$tabs = $this->autoTabs([$node => $n], [$node => array_fill_keys(array_keys($u), true)], $u, $virt, $uid);
			$virt = self::settle($virt, $tabs);
		} finally {
			$this->slotsHeld[$uid] = $was;
			$this->normOf = $this->rawOf = [];
		}
		$kids = [];
		foreach ($virt as $v) {
			$kids[$v['parent']][] = $v;
		}
		$rows = [];
		$way = [];
		$all = 0;
		$walk = function (int $at, int $g) use (&$walk, &$rows, &$way, &$all, $kids, $tabs, $id): void {
			$list = $kids[$at] ?? [];
			usort($list, fn ($a, $b) => [$a['sort'], self::nameKey($a['name'])] <=> [$b['sort'], self::nameKey($b['name'])]);
			foreach ($list as $v) {
				$here = $id > 0 && isset($tabs[$v['id']][$id]);
				if ($here) {
					$way[] = $v['name'];
				}
				$all++;
				if (count($rows) < 60) {
					$rows[] = ['name' => $v['name'], 'n' => count($tabs[$v['id']] ?? []), 'depth' => $g, 'none' => !empty($v['none']), 'here' => $here];
				}
				$walk($v['id'], $g + 1);
			}
		};
		$walk($node, 1);
		return ['rows' => $rows, 'more' => $all - count($rows), 'total' => $total, 'way' => $way, 'part' => count($have) > 3000, 'pending' => $p === null];
	}

	/** The filing as far as it is counted already; null: still being counted. Without a memory cache nothing is ever kept, and every view counts anyway. */
	private function countedNow(string $uid): ?array {
		return $this->placed($uid, true) ?? ($this->keeps() ? null : $this->placed($uid));
	}

	private function keeps(): bool {
		try {
			return \OCP\Server::get(\OCP\ICacheFactory::class)->isLocalCacheAvailable();
		} catch (\Throwable $e) {
			return true;
		}
	}

	/** Only the order of a place (and names tapped), nothing filed: for a paper that lies there already. Taken back like a filing. */
	public function arrange(string $uid, int $id, int $node, array $in, string $token = ''): array {
		if ($token !== '') {
			$this->undoAlike($uid, $token, false);
		}
		$tab = $node;
		$node = $this->homeOf($uid, $node);
		$n = $this->own($uid, $node);
		if ($id > 0) {
			$this->notPrivate($uid, $this->seen($uid, $id), $id);
		}
		return OneCommit::run($this->db, function () use ($uid, $id, $node, $n, $in, $tab): array {
			$was = $this->slotStore($uid);
			[$levels, $s] = $this->resolve($uid, $id, $in, $this->withTab($uid, $id > 0 ? [$id] : [], $tab, $was));
			$s = $this->pinned($uid, $id, $in, $levels, $s);
			if ($s !== $was) {
				$this->keepSlots($uid, $s);
			}
			$undo = ['token' => bin2hex(random_bytes(8)), 'rules' => [$node => $n['rules']], 'marks' => [], 'files' => [], 'made' => [], 'slots' => $was];
			$this->set($uid, $node, null, ['auto' => $levels] + $n['rules'], $n['rules']);
			$this->keepUndo($uid, $undo);
			return ['token' => $undo['token'], 'id' => $id, 'node' => $node, 'path' => implode(' › ', $n['path']), 'marks' => [], 'vague' => false, 'n' => 0, 'docs' => [], 'near' => [],
				'years' => null, 'year' => null, 'else' => 0, 'only' => true];
		});
	}

	/** An own placeholder called otherwise; the name must not be taken. */
	public function renameLevel(string $uid, string $k, string $name): array {
		$s = $this->slotStore($uid);
		$name = self::short($name, 40);
		if (!isset($s['own'][$k]) || trim(Alike::norm($name)) === '') {
			throw new \InvalidArgumentException($this->l->t('Please give it a name.'));
		}
		foreach ($this->levels($uid) as $l) {
			if ($l['id'] !== $k && Alike::norm($l['name']) === Alike::norm($name)) {
				throw new \InvalidArgumentException($this->l->t('There is one with this name already.'));
			}
		}
		$s['own'][$k]['name'] = $name;
		$this->keepSlots($uid, $s);
		return ['levels' => $this->levels($uid)];
	}

	/** The other tabs beside one that made itself – to be put together with. @return array{name:string,others:list<string>} */
	public function besideTab(string $uid, int $id): array {
		$v = $this->tabFor($uid, $id);
		$out = [];
		foreach ($this->placed($uid)['virt'] as $x) {
			if ($x['id'] !== $id && $x['auto'] === $v['auto'] && empty($x['none'])) {
				$out[$x['name']] = true;
			}
		}
		$out = array_map('strval', array_keys($out));
		usort($out, fn ($a, $b) => self::nameCmp($a, $b));
		return ['name' => $v['name'], 'others' => array_values(array_diff($out, [$v['name']]))];
	}

	private function tabFor(string $uid, int $id): array {
		$v = ($this->placed($uid)['virt'] ?? [])[$id] ?? null;
		if ($v === null || in_array($v['auto'], Slots::PLAIN, true) || !empty($v['none'])) {
			throw new \InvalidArgumentException($this->l->t('This tab cannot be renamed.'));
		}
		return $v;
	}

	/** A tab that made itself gets another name – wherever this value stands. Called like another one: both are one tab from now on. */
	public function renameTab(string $uid, int $id, string $name): array {
		$v = $this->tabFor($uid, $id);
		$name = self::short($name, 120);
		$to = Slots::nameKey($name);
		if ($to === '') {
			throw new \InvalidArgumentException($this->l->t('Please give it a name.'));
		}
		$s = $this->slotStore($uid);
		$names = $s['names'][$v['auto']] ?? [];
		unset($names[$to]);   // it is called so itself now: no way on from there, no circle
		foreach ($this->placed($uid)['virt'] as $x) {
			if ($x['auto'] === $v['auto'] && empty($x['none']) && $x['name'] === $name && ($x['key'] ?? '') !== $to) {
				$names[$x['key']] = $name;   // known by a number ("Account …4567"): both by their name from now on
			}
		}
		if (($v['key'] ?? '') !== $to || $v['name'] !== $name) {
			$names[$v['key']] = $name;
		}
		$s['names'][$v['auto']] = $names;
		$this->keepSlots($uid, $s);
		return ['ok' => true, 'name' => $name];
	}

	/** For the file of one's own filing (exportNodes()): without what belongs to single papers. */
	private function slotsOut(string $uid): array {
		$s = $this->slotStore($uid);
		return ['own' => (object)$s['own'], 'vals' => (object)$s['vals'], 'names' => (object)$s['names'], 'banks' => (object)$s['banks']];
	}

	/** Out of such a file, beside what is there; nothing in it is trusted. */
	private function slotsIn(string $uid, array $in): void {
		$s = $this->slotStore($uid);
		$cut = self::short(...);
		foreach (is_array($in['own'] ?? null) ? array_slice($in['own'], 0, 200, true) : [] as $k => $o) {
			if (Slots::own((string)$k) && Slots::ok((string)$k) && is_array($o) && $cut($o['name'] ?? '', 40) !== '' && !isset($s['own'][$k])) {
				$label = trim(Alike::norm($cut($o['label'] ?? '', 60)));
				$s['own'][$k] = ['name' => $cut($o['name'], 40), 'how' => $label !== '' ? 'label' : (($o['how'] ?? '') === 'name' ? 'name' : 'words')] + ($label !== '' ? ['label' => $label] : []);
			}
		}
		$known = fn (string $k): bool => Slots::ok($k) && (!Slots::own($k) || isset($s['own'][$k]));
		foreach (is_array($in['vals'] ?? null) ? $in['vals'] : [] as $k => $list) {
			foreach ($known((string)$k) && is_array($list) ? array_slice($list, 0, 500) : [] as $x) {
				$n = is_array($x) ? $cut($x['n'] ?? '', 120) : '';
				$w = is_array($x) && is_array($x['w'] ?? null) ? array_values(array_filter(array_map(fn ($y) => $cut($y, 120), array_slice($x['w'], 0, 20)), fn ($y) => trim(Alike::norm($y)) !== '')) : [];
				if ($n !== '' && $w !== [] && !in_array($n, array_column($s['vals'][$k] ?? [], 'n'), true)) {
					$s['vals'][$k][] = ['n' => $n, 'w' => $w];
				}
			}
		}
		foreach (is_array($in['banks'] ?? null) ? array_slice($in['banks'], 0, 500, true) : [] as $code => $n) {
			if (preg_match('/^(?:[A-Z]{2}:[A-Z\d]{2,11}|#[a-z\d]{4,34})$/', (string)$code) && $cut($n, 120) !== '') {
				$s['banks'][(string)$code] ??= $cut($n, 120);
			}
		}
		foreach (is_array($in['names'] ?? null) ? $in['names'] : [] as $k => $list) {
			foreach ($known((string)$k) && is_array($list) ? array_slice($list, 0, 1000, true) : [] as $key => $n) {
				if ($cut($n, 120) !== '') {
					$s['names'][$k][mb_substr((string)$key, 0, 160, 'UTF-8')] ??= $cut($n, 120);
				}
			}
		}
		$this->keepSlots($uid, $s);
	}
}
