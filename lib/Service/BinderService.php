<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\Files\IRootFolder;
use OCP\IDBConnection;
use OCP\IL10N;

/**
 * Filing binders (1.2.7.1, Jo: "people file things in lever arch files with index tabs – a binder for the doctor,
 * one for the cars with a tab per car …"). Every user has his own: binders, their tabs and tabs below those, five
 * levels at most. Nothing is moved – a binder is an order on top of the files.
 *
 * What a binder or tab holds follows from its rules, read from the index when it is needed (no list to keep up):
 *  - recognised by (one is enough): words or numbers in the document ("B-XY123"), senders ("XYZ", "@xyz.de"),
 *    folders ("/Dokumente/Auto");
 *  - only these document types (optional): "Invoice", "Doctor's letter" …
 *  A tab holds a document when every level of its way down that has rules agrees – "Car › B-XY123 › Insurance":
 *  the number from the tab "B-XY123", the sender XYZ from "Insurance". A level without rules does not count, but
 *  a way without any rules holds nothing by itself.
 *  - by hand: put into a binder (mode 1) or taken out of it (mode -1, also out of the tabs below it).
 * A document may stand in several binders, as an invoice may in real life. Shown is its deepest place on each way.
 */
class BinderService {
	use BinderBranches;   // what the binders hold, from the branches of the folder tree (1.3.5.7)
	use BinderJoined;     // words joined with AND, OR and brackets (1.3.6.9)
	use BinderBack;       // emptied, deleted, taken out: back into the inbox (1.3.6.8)
	use BinderOrder;      // how a binder is sorted inside: levels, placeholders and their values (1.3.6.14)
	use BinderWhy;        // why an entry lies where it lies, in words (1.3.6.16)
	use BinderAlike;      // filing by example: one paper put somewhere, its fellows follow (1.3.6.7)

	/** Types that belong to one binder only – not invoices, offers or letters, which come in all of them (1.2.7.109). */
	private const SPEAKING_TYPES = ['medical', 'lab'];
	public const MAX_DEPTH = 5;
	private const KINDS = ['words', 'senders', 'folders', 'types', 'years'];

	/** @var array<int,int> file id => the year a photo was taken (EXIF), else of the file (1.2.7.30; one request) */
	private array $yearOf = [];
	/** @var array<int,string> file id => "YYYY-MM" a photo was taken (1.2.7.46) */
	private array $monthOf = [];
	/** @var array<int,string> file id => "YYYY-MM" from the photo itself (EXIF), not from the file (1.2.7.48) */
	private array $takenOf = [];
	/** @var array<string,array> uid => the user's nodes (one request) */
	private array $nodesOf = [];
	/** @var array<string,array> word => term ids per token */
	private array $wordTerms = [];
	/** @var array<string,array> uid => ['sets' => node id => entries, 'inbox' => entries] (one request) */
	private array $setsOf = [];
	/** @var array<int,array{0:string,1:string}> file id => [name and title, head of the text], lower case (one request) */
	private array $headOf = [];
	/**
	 * While the whole filing is worked out in parts (1.3.5.5, wholeInParts()): word => the numbers of all entries holding
	 * it, sorted and packed (8 bytes each instead of ~40 in an array) – looked up once, not again for every part.
	 * null: not in parts. @var ?array<string,string>
	 */
	private ?array $wordPack = null;
	/** The entries' numbers of the part being worked out: first and last. @var array{0:int,1:int} */
	private array $partOf = [0, 0];
	/** @var ?array{where:string,doubt:bool} how words are looked for (tests set it) */
	private ?array $howMem = null;

	/**
	 * How the binders' words are looked for (1.2.7.32, Jo: "Bank und Finanzen" full of engine manuals – a word anywhere
	 * in the whole text was enough): where – 'head' (file name, title, the beginning of the first page; whole words) or
	 * 'all' (the whole text, as before); doubt – a word only in the head's text needs a second sign, else it stays
	 * in the inbox. Administration settings → Fundus; both on by default.
	 * @return array{where:string,doubt:bool}
	 */
	public function filingHow(): array {
		if ($this->howMem !== null) {
			return $this->howMem;
		}
		$c = $this->config();
		$where = $c ? $c->getAppValue('fundus', 'filing_where', 'head') : 'head';
		$doubt = $c ? $c->getAppValue('fundus', 'filing_doubt', '1') !== '0' : true;
		return $this->howMem = ['where' => $where === 'all' ? 'all' : 'head', 'doubt' => $doubt];
	}

	public function setFilingHow(array $p): array {
		$c = $this->config();
		if ($c !== null) {
			if (isset($p['where'])) {
				$c->setAppValue('fundus', 'filing_where', $p['where'] === 'all' ? 'all' : 'head');
			}
			if (isset($p['doubt'])) {
				$c->setAppValue('fundus', 'filing_doubt', $p['doubt'] ? '1' : '0');
			}
		}
		$this->howMem = null;
		$this->setsOf = [];
		return $this->filingHow();
	}

	/** How many of $u one set of rules catches by itself (no binder above, nothing by hand) – 1.2.7.40. */
	public function catches(array $rules, array $u): int {
		return count($this->levelSet(self::cleanRules($rules), $u) ?? []);
	}

	/** The characters of a document's head: the letterhead, the subject, the first lines of the first page. */
	private const HEAD = 1500;

	/**
	 * Where each of these entries has the word (1.2.7.32): 'top' – in its name or title; 'head' – in the beginning of
	 * its text; whole words only (with the usual endings of both languages: Rechnung, Rechnungen; summary, summaries), not as the start of a longer
	 * one. @return array<int,string> file id => 'top' | 'head'
	 */
	private function headHits(string $w, array $cands): array {
		if (self::isJoined($w)) {
			return array_map(fn () => 'top', $cands);   // wordSet() has looked already; joined it is a sure sign
		}
		$miss = array_values(array_filter(array_keys($cands), fn ($f) => !isset($this->headOf[$f])));
		if ($miss !== []) {
			$rows = $this->store->docs($miss);
			$heads = $this->store->heads($miss, self::HEAD);
			$cls = $this->store->classesOf($miss);
			foreach ($miss as $f) {
				$name = (string)($rows[$f]['name'] ?? '');
				$name = preg_replace('/\.[A-Za-z0-9]{1,5}$/', '', $name) ?? $name;
				// the top: file name, title and the subject line Fundus recognised ("Betreff: …")
				$top = mb_strtolower(strtr($name, ['_' => ' ', '-' => ' ', '.' => ' ']) . "\n" . (string)($rows[$f]['title'] ?? '') . "\n" . (string)($cls[$f][3] ?? ''), 'UTF-8');
				$this->headOf[$f] = [$top, (string)($heads[$f] ?? '')];
			}
		}
		$toks = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower(trim($w), 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [];
		if ($toks === []) {
			return [];
		}
		$last = end($toks);
		// "Abschluß" and "Abschluss" are the same word (1.3.6.9)
		$parts = array_map(fn ($t) => preg_replace('/ß|ss/u', '(?:ß|ss)', preg_quote($t, '/')), $toks);
		if (preg_match('/[^aeiouyäöü]y$/u', $last)) {
			$parts[] = '(?:' . mb_substr((string)array_pop($parts), 0, -1, 'UTF-8') . '(?:y|ies))';
		}
		$re = '/(?<![\p{L}\p{N}])' . implode('[^\p{L}\p{N}\n]{0,3}', $parts)
			. (preg_match('/^\p{L}+$/u', $last) ? '(?:e|en|n|s|es|er|ern)?' : '') . '(?![\p{L}\p{N}])/u';
		$out = [];
		foreach (array_keys($cands) as $f) {
			[$top, $head] = $this->headOf[$f] ?? ['', ''];
			if (preg_match($re, $top)) {
				$out[$f] = 'top';
			} elseif (preg_match($re, $head)) {
				$out[$f] = 'head';
			}
		}
		return $out;
	}

	public function __construct(
		private IDBConnection $db,
		private IndexStore $store,
		private Tokenizer $tokenizer,
		private IRootFolder $root,
		private IL10N $l,
	) {
	}

	// ------------------------------------------------------------------ the tree

	/**
	 * The user's binders: id => [id, parent, name, rules, depth (1 = binder), path (names)], ordered by name.
	 * @return array<int,array>
	 */
	public function nodes(string $uid): array {
		if (isset($this->nodesOf[$uid])) {
			return $this->nodesOf[$uid];
		}
		$rows = [];
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('id', 'parent', 'name', 'rules')->from('fundus_binder')
				->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$rules = is_resource($row['rules']) ? (string)stream_get_contents($row['rules']) : (string)($row['rules'] ?? '');
				$rows[(int)$row['id']] = ['id' => (int)$row['id'], 'parent' => (int)$row['parent'], 'name' => (string)$row['name'],
					'rules' => self::cleanRules(json_decode($rules, true) ?: [])];
			}
			$r->closeCursor();
		} catch (\Throwable $e) {
			// the table not there yet (before the update ran)
		}
		uasort($rows, fn ($a, $b) => self::nameCmp($a['name'], $b['name']));
		// depth and way down; a node whose parent is gone hangs at the top
		$path = function (int $id, int $guard = 0) use (&$path, &$rows): array {
			$n = $rows[$id];
			if ($n['parent'] === 0 || !isset($rows[$n['parent']]) || $guard > self::MAX_DEPTH) {
				return [$n['name']];
			}
			return array_merge($path($n['parent'], $guard + 1), [$n['name']]);
		};
		foreach (array_keys($rows) as $id) {
			$p = $path($id);
			$rows[$id]['path'] = $p;
			$rows[$id]['depth'] = count($p);
			if ($rows[$id]['parent'] !== 0 && !isset($rows[$rows[$id]['parent']])) {
				$rows[$id]['parent'] = 0;
			}
		}
		return $this->nodesOf[$uid] = $rows;
	}

	/** The tree for the editor and the chooser: in order, each with its depth and the way down as text. */
	public function tree(string $uid): array {
		$nodes = $this->nodes($uid);
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n['id'];
		}
		$out = [];
		$walk = function (int $parent) use (&$walk, &$out, $kids, $nodes): void {
			foreach ($kids[$parent] ?? [] as $id) {
				$n = $nodes[$id];
				$out[] = ['id' => $id, 'parent' => $n['parent'], 'name' => $n['name'], 'depth' => $n['depth'],
					'path' => implode(' › ', $n['path']), 'rules' => $n['rules']];
				$walk($id);
			}
		};
		$walk(0);
		return $out;
	}

	/**
	 * The tree to choose a place from (1.3.6.15, Jo: the bank that had made itself a tab was not to be found in the properties): with the tabs that made
	 * themselves from a name. Filed into one, a paper gets that name by hand (BinderOrder::byTab()). Not offered: years, months, folders – the paper's
	 * own date and folder say them – and what holds only files of the locked private area. From what is counted already: a chooser does not wait ($wait: filing by a name does, else a second tab of that name would be made).
	 */
	public function pickTree(string $uid, bool $wait = false): array {
		$tree = $this->tree($uid);
		$p = $wait ? $this->placed($uid) : ($this->placed($uid, true) ?? ($this->keeps() ? null : $this->placed($uid)));
		$virt = $p['virt'] ?? [];
		if ($virt === []) {
			return $tree;
		}
		$hide = $this->privateIds($uid);
		$kids = [];
		foreach ($virt as $v) {
			if ((self::named($v) !== [] || !empty($v['none'])) && array_diff_key($p['sets'][$v['id']] ?? [], $hide) !== []) {
				$kids[$v['parent']][] = $v;
			}
		}
		$below = function (int $id) use (&$below, $kids): array {
			$out = [];
			$list = $kids[$id] ?? [];
			usort($list, fn ($a, $b) => [$a['sort'], self::nameKey($a['name'])] <=> [$b['sort'], self::nameKey($b['name'])]);
			foreach ($list as $v) {
				$more = $below($v['id']);
				if (empty($v['none']) || $more !== []) {   // "without …" only on the way to a name
					$out[] = ['id' => $v['id'], 'parent' => $v['parent'], 'name' => $v['name'], 'depth' => $v['depth'], 'path' => implode(' › ', $v['path']), 'rules' => $v['rules'], 'auto' => true];
					$out = array_merge($out, $more);
				}
			}
			return $out;
		};
		$out = [];
		foreach ($tree as $n) {
			$out[] = $n;
			$out = array_merge($out, $below($n['id']));
		}
		return $out;
	}

	/** What the editor needs: the tree, the document types to choose from, the deepest level. */
	public function info(string $uid, bool $quick = false): array {
		$types = $this->types();
		// quick (1.2.7.71, Jo: importing a filing hung – the whole filing worked out anew within the request): only
		// what is kept already; without it no numbers (pending) – the page asks for them afterwards
		// the full answer while another request works it out gets the last result – for the old tree: no numbers then
		// either (1.2.7.71, Jo: after reloading every binder showed 0 and nothing said the server was at work)
		$p = $this->placed($uid, $quick);
		$c = $p === null || !empty($p['stale']) ? null : ['counts' => array_map('count', $p['sets']), 'inbox' => count($p['inbox'])];
		$nodes = $this->tree($uid);
		// the automatic tabs (1.2.7.46): shown in the tree, made by Fundus – not renamed, moved or removed there
		$virt = [];
		foreach ($this->allNodes($uid, $quick) as $v) {
			if (!empty($v['auto'])) {
				$virt[] = ['id' => $v['id'], 'parent' => $v['parent'], 'name' => $v['name'], 'depth' => $v['depth'],
					'path' => implode(' › ', $v['path']), 'rules' => $v['rules'], 'auto' => $v['auto'], 'none' => !empty($v['none'])];
			}
		}
		$nodes = array_merge($virt, $nodes);
		foreach ($nodes as &$n) {
			$n['count'] = $c === null ? null : ($c['counts'][$n['id']] ?? 0);
		}
		unset($n);
		return ['nodes' => $nodes, 'types' => $types, 'levels' => $this->levels($uid), 'max' => self::MAX_DEPTH, 'inbox' => $c === null ? null : $c['inbox'],
			'never' => $this->neverHidden($uid) ? null : $this->neverOwn($uid), 'neverAll' => $this->neverAll(),
			// a folder of the rules that is private: said there, else the binder just stands at 0 (told only while unlocked)
			'privateFolders' => $this->neverHidden($uid) ? [] : $this->privateFolders($uid)] + ($c === null ? ['pending' => true, 'building' => $this->building($uid)] : []);
	}

	// ------------------------------------------------------------------ never filed (1.2.7.41)

	/** @var ?array{all:list<string>,own:array<string,list<string>>} without Nextcloud's settings (tests) */
	private ?array $neverMem = null;

	/** Folders "/a/b; /c" or a list → clean paths, at most 50. @return list<string> */
	private static function folderList(mixed $v): array {
		$list = is_array($v) ? $v : (preg_split('/[;\n]+/u', (string)$v) ?: []);
		$out = [];
		foreach ($list as $f) {
			$f = '/' . trim(str_replace('\\', '/', trim((string)$f)), '/');
			if ($f !== '/') {
				$out[mb_strtolower($f, 'UTF-8')] = mb_substr($f, 0, 300, 'UTF-8');
			}
		}
		return array_slice(array_values($out), 0, 50);
	}

	/**
	 * Folders never filed for anyone (1.2.7.41, Jo: "folders on the server left out of the filing"): what lies in them
	 * is in no binder and not in the inbox. The administrator's, each user's path below their own files.
	 * @return list<string>
	 */
	public function neverAll(): array {
		if ($this->neverMem !== null) {
			return $this->neverMem['all'];
		}
		$c = $this->config();
		return $c ? self::folderList(json_decode($c->getAppValue('fundus', 'filing_never', '[]'), true) ?: []) : [];
	}

	/** "Never file" belongs to the private area (1.2.7.94, Jo): neither told nor changed while that is locked. */
	public function neverHidden(string $uid): bool {
		try {
			return \OCP\Server::get(PrivacyService::class)->hides($uid);
		} catch (\Throwable $e) {
			return false;
		}
	}

	/** The user's own folders never filed. @return list<string> */
	public function neverOwn(string $uid): array {
		if ($this->neverMem !== null) {
			return $this->neverMem['own'][$uid] ?? [];
		}
		$c = $this->config();
		return $c ? self::folderList(json_decode($c->getUserValue($uid, 'fundus', 'binder_never', '[]'), true) ?: []) : [];
	}

	public function setNever(?string $uid, mixed $folders): array {
		$list = self::folderList($folders);
		$c = $this->config();
		if ($this->neverMem !== null) {
			$uid === null ? $this->neverMem['all'] = $list : $this->neverMem['own'][$uid] = $list;
		} elseif ($c !== null) {
			$uid === null ? $c->setAppValue('fundus', 'filing_never', (string)json_encode($list, JSON_UNESCAPED_UNICODE))
				: $c->setUserValue($uid, 'fundus', 'binder_never', (string)json_encode($list, JSON_UNESCAPED_UNICODE));
		}
		$this->setsOf = [];
		return $list;
	}

	/*
	 * CLOSED FOLDERS (1.3.5.10). Two kinds:
	 *  A. Private folders (1.3.5.11, Jo): what lies in them stands in the binder "Private" and nowhere else – no rule and nothing done
	 *     by hand brings it into another binder, and it is not in the inbox. All about that binder: PrivateBinder.
	 *  B. "Never file" (the administrator's list, and the user's own where one is left: its field is shown only while it holds
	 *     a folder, 1.3.5.12, Jo). These folders stay in the list and the search:
	 *     1. No rule of any binder brings in what lies there – no word, sender, year or photo tick, no folder above it – and it is not
	 *        in the inbox.
	 *     2. Except a binder whose rules NAME the folder (or one below it), and its tabs. Before, "Never file" won against a binder
	 *        made for the very folder: one of Jo's stayed at 0 for a whole day, with nothing said.
	 *     3. A binder that names it takes all of it, photos and clips too, unless its rules say "photos and videos" or "clips" only.
	 *     4. What is put somewhere by hand is there.
	 *     5. A closed folder inside another: the inner one counts.
	 * Tests: tests/server/binders_closed.php, tests/server/private_binder.php.
	 */
	/** The folders of B in lower case, the innermost first (rule 5). @return list<string> */
	private function closedOf(string $uid): array {
		$list = array_values(array_unique(array_filter(array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), array_merge($this->neverAll(), $this->neverOwn($uid))), fn ($f) => $f !== '')));
		usort($list, fn ($a, $b) => strlen($b) <=> strlen($a) ?: strcmp($a, $b));
		return $list;
	}

	/** The folders of A, while the private area is on (locked or not: the filing is the same). @return list<string> */
	private function privateFolders(string $uid): array {
		try {
			$p = \OCP\Server::get(PrivacyService::class);
			return $p->on($uid) ? $p->folders($uid) : [];
		} catch (\Throwable $e) {
			return [];   // not there (tests)
		}
	}

	private function privateBinder(): ?PrivateBinder {
		try {
			return \OCP\Server::get(PrivateBinder::class);
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** By hand into another binder, or out of "Private": not possible for what lies in a private folder. */
	private function notPrivate(string $uid, string $path, int $id): void {
		$p = $this->privateBinder();
		if ($p !== null && $p->holds($uid, $path, $id)) {
			throw new \InvalidArgumentException($this->l->t('This file lies in a private folder. It appears only in the filing binder “%s”.', [$p->name()]));
		}
	}

	private static function under(string $path, string $folder): bool {
		return $path === $folder || str_starts_with($path, $folder . '/');
	}

	/** Rule 2: does one of these folders (lower case) of a binder's rules name the closed folder the entry lies in? */
	private static function names(array $folders, array $d): bool {
		$p = mb_strtolower($d['path'], 'UTF-8');
		foreach ($folders as $f) {
			if (self::under($f, $d['closed']) && self::under($p, $f)) {
				return true;
			}
		}
		return false;
	}

	/** The folders in lower case that a node and those above it name. @return list<string> */
	private static function namedOnTheWay(array $nodes, int $id): array {
		$out = [];
		for ($m = $nodes[$id] ?? null, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
			foreach ($m['rules']['folders'] ?? [] as $f) {
				$out[] = mb_strtolower(rtrim($f, '/'), 'UTF-8');
			}
		}
		return $out;
	}

	/** The document types to choose from in the rules, by name. @return list<array{id:string,name:string}> */
	public function types(): array {
		$rules = DocRules::current();
		$types = [];
		foreach ($rules['types'] as $e) {
			if (!$e['off']) {
				$l = DocRules::label($rules, 'types', $e['id']);
				$types[] = ['id' => $e['id'], 'name' => $l[1] ? $l[0] : $this->l->t($l[0])];
			}
		}
		usort($types, fn ($a, $b) => strnatcasecmp($a['name'], $b['name']));
		return $types;
	}

	/** The admin's template made in the user's language: the names of a built-in set (1.2.7.4). */
	public function tr(string $s): string {
		return $this->l->t($s);
	}

	/** Names in alphabetical order as in a German index: Ä with A, Ö with O, Ü with U, ß as ss, digits by value (1.2.7.9). */
	public static function nameCmp(string $a, string $b): int {
		$k = fn (string $x) => strtr(mb_strtolower($x, 'UTF-8'), ['ä' => 'a', 'ö' => 'o', 'ü' => 'u', 'ß' => 'ss', 'é' => 'e', 'è' => 'e', 'à' => 'a']);
		return strnatcasecmp($k($a), $k($b)) ?: strcmp($a, $b);
	}

	/** Lists of short texts, as the editor sends them; types only known ones, folders as "/a/b". */
	public static function cleanRules(array $r): array {
		$out = [];
		foreach (self::KINDS as $k) {
			$list = $r[$k] ?? [];
			if (is_string($list)) {
				$list = preg_split('/[;\n]+/u', $list) ?: [];
			}
			$vals = [];
			foreach (is_array($list) ? $list : [] as $v) {
				$v = trim(preg_replace('/\s+/u', ' ', (string)$v) ?? '');
				if ($v === '') {
					continue;
				}
				if ($k === 'folders') {
					$v = '/' . trim(str_replace('\\', '/', $v), '/');
					if ($v === '/') {
						continue;
					}
				}
				if ($k === 'years' && !preg_match('/^(19|20)\d\d$/', $v)) {
					continue;   // the year a photo was taken (1.2.7.30)
				}
				$vals[mb_strtolower($v, 'UTF-8')] = mb_substr($v, 0, $k === 'words' && self::isJoined($v) ? 500 : 200, 'UTF-8');
			}
			$out[$k] = array_slice(array_values($vals), 0, 100);
		}
		// pictures (1.2.7.9, Jo: a binder "Photos" with the image files themselves): only a node marked so – or one
		// below it – takes images; everywhere else they stay out
		// clips (1.2.7.12, Jo: a binder "Clips" holding every Fundus clip, its tabs the clip folders): the same way
		$out['media'] = in_array($r['media'] ?? '', ['images', 'clips'], true) ? (string)$r['media'] : '';
		// not what lies in these binders (ids; 1.2.7.1: the vehicles hold no insurance papers – those are in "Insurance")
		$out['except'] = array_values(array_unique(array_filter(array_map('intval', is_array($r['except'] ?? null) ? $r['except'] : []))));
		// the order inside (1.2.7.46 years, months, folders below; since 1.3.6.14 also placeholders: THE ORDER INSIDE A BINDER in BinderOrder);
		// "folder" again means the next folder level (1.2.7.50)
		$auto = [];
		foreach (is_array($r['auto'] ?? null) ? $r['auto'] : [] as $a) {
			if (Slots::ok($a) && ($a === 'folder' || !in_array($a, $auto, true)) && count($auto) < Slots::MAX_LEVELS) {
				$auto[] = $a;
			}
		}
		$out['auto'] = $auto;
		// learned by example (1.3.6.7, FILING BY EXAMPLE in BinderAlike)
		$out['like'] = Alike::cleanPatterns($r['like'] ?? null);
		$out['unlike'] = Alike::cleanPatterns($r['unlike'] ?? null);
		return $out;
	}

	private function own(string $uid, int $id): array {
		$n = $this->nodes($uid)[$id] ?? null;
		if ($n === null) {
			throw new \InvalidArgumentException($this->l->t('This filing binder no longer exists.'));
		}
		return $n;
	}

	/** A new binder (parent 0) or tab below one. @return the new node's id */
	public function add(string $uid, int $parent, string $name): int {
		$depth = 1;
		if ($parent !== 0) {
			$depth = $this->own($uid, $parent)['depth'] + 1;
			if ($depth > self::MAX_DEPTH) {
				throw new \InvalidArgumentException($this->l->t('At most %s levels.', [self::MAX_DEPTH]));
			}
		}
		$name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
		if ($name === '') {
			$name = $parent === 0 ? $this->l->t('New filing binder') : $this->l->t('New tab');
		}
		$qb = $this->db->getQueryBuilder();
		$qb->insert('fundus_binder')->values([
			'uid' => $qb->createNamedParameter($uid),
			'parent' => $qb->createNamedParameter($parent, IQueryBuilder::PARAM_INT),
			'name' => $qb->createNamedParameter(mb_substr($name, 0, 200, 'UTF-8')),
			'rules' => $qb->createNamedParameter(json_encode(self::cleanRules([]))),
		])->executeStatement();
		$id = (int)$qb->getLastInsertId();
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
		return $id;
	}

	/** Name and/or rules of a node. */
	public function set(string $uid, int $id, ?string $name, ?array $rules): void {
		$had = $this->own($uid, $id)['rules'];
		if ($rules !== null) {
			$rules += ['like' => $had['like'], 'unlike' => $had['unlike']];   // who does not speak of the lessons leaves them (proposals, an older app)
		}
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_binder')->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)));
		if ($name !== null) {
			$name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
			if ($name === '') {
				throw new \InvalidArgumentException($this->l->t('Please give it a name.'));
			}
			$qb->set('name', $qb->createNamedParameter(mb_substr($name, 0, 200, 'UTF-8')));
		}
		if ($rules !== null) {
			$qb->set('rules', $qb->createNamedParameter(json_encode(self::cleanRules($rules))));
		}
		if ($name !== null || $rules !== null) {
			$qb->executeStatement();
		}
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
	}

	/** A node, the tabs below it and what was put into them by hand. @return how many nodes went */
	public function delete(string $uid, int $id): int {
		$this->own($uid, $id);
		$gone = $this->subtree($this->nodes($uid), $id);
		foreach (['fundus_binder_doc' => 'binder_id', 'fundus_binder' => 'id'] as $table => $col) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete($table)->where($qb->expr()->in($col, $qb->createNamedParameter($gone, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
		}
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
		return count($gone);
	}

	/** How many levels a node and its tabs take (1: no tabs). */
	private static function height(array $nodes, int $id, int $g = 0): int {
		$h = 1;
		foreach ($nodes as $n) {
			if ($n['parent'] === $id && $g <= self::MAX_DEPTH + 2) {
				$h = max($h, 1 + self::height($nodes, $n['id'], $g + 1));
			}
		}
		return $h;
	}

	/**
	 * A binder or tab moved with all below it (1.2.7.7, Jo: "Verschieben nach …"): into another node, or to the top
	 * ($parent 0). Rules, tabs and what was put in by hand go with it. Not into itself or below it, not deeper than
	 * five levels, not beside one of the same name (merge it with that one instead).
	 */
	public function move(string $uid, int $id, int $parent): void {
		$nodes = $this->nodes($uid);
		$n = $this->own($uid, $id);
		$depth = 0;
		if ($parent !== 0) {
			$p = $this->own($uid, $parent);
			if (in_array($parent, $this->subtree($nodes, $id), true)) {
				throw new \InvalidArgumentException($this->l->t('Not into itself or one of its own tabs.'));
			}
			$depth = $p['depth'];
		}
		if ($depth + self::height($nodes, $id) > self::MAX_DEPTH) {
			throw new \InvalidArgumentException($this->l->t('At most %s levels.', [self::MAX_DEPTH]));
		}
		foreach ($nodes as $o) {
			if ($o['parent'] === $parent && $o['id'] !== $id && mb_strtolower($o['name'], 'UTF-8') === mb_strtolower($n['name'], 'UTF-8')) {
				throw new \InvalidArgumentException($this->l->t('“%s” is there already – merge them instead.', [$n['name']]));
			}
		}
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_binder')->set('parent', $qb->createNamedParameter($parent, IQueryBuilder::PARAM_INT))
			->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
	}

	/**
	 * Two binders or tabs made one (1.2.7.7): $id goes up in $into – its words, senders and folders join those of
	 * $into (the document types too; a node without rules takes them all), its tabs go below $into (one of the same
	 * name there: merged as well), what was put into it or taken out by hand follows ($into's own marks win), "not
	 * what lies in" it means $into from now on. Then $id is gone.
	 */
	public function merge(string $uid, int $id, int $into): void {
		OneCommit::run($this->db, fn () => $this->mergeInOne($uid, $id, $into));
	}

	private function mergeInOne(string $uid, int $id, int $into): void {
		$nodes = $this->nodes($uid);
		$a = $this->own($uid, $id);
		$b = $this->own($uid, $into);
		if ($id === $into || in_array($into, $this->subtree($nodes, $id), true)) {
			throw new \InvalidArgumentException($this->l->t('Not into itself or one of its own tabs.'));
		}
		if ($b['depth'] + self::height($nodes, $id) - 1 > self::MAX_DEPTH) {
			throw new \InvalidArgumentException($this->l->t('At most %s levels.', [self::MAX_DEPTH]));
		}
		$ra = $a['rules'];
		$rb = $b['rules'];
		$empty = fn ($r) => $r['words'] === [] && $r['senders'] === [] && $r['folders'] === [] && $r['types'] === [] && ($r['media'] ?? '') === '';   // without its lessons: they are joined below in any case
		if ($empty($rb)) {
			$r = $ra;
		} elseif ($empty($ra)) {
			$r = $rb;
		} else {
			$r = $rb;
			foreach (['words', 'senders', 'folders'] as $k) {
				$r[$k] = array_merge($rb[$k], $ra[$k]);
			}
			// both only some types: both sets; one of them all types: all
			$r['types'] = $ra['types'] !== [] && $rb['types'] !== [] ? array_values(array_unique(array_merge($rb['types'], $ra['types']))) : [];
			$r['media'] = ($ra['media'] ?? '') !== '' ? $ra['media'] : ($rb['media'] ?? '');
		}
		$r['except'] = array_values(array_diff(array_unique(array_merge($rb['except'], $ra['except'])), [$id, $into]));
		$r['like'] = array_merge($rb['like'], $ra['like']);
		$r['unlike'] = $rb['unlike'];   // what was sent away from the one that goes may well lie in the other
		$this->set($uid, $into, null, $r);
		// its tabs below $into
		foreach ($this->nodes($uid) as $kid) {
			if ($kid['parent'] !== $id) {
				continue;
			}
			$same = null;
			foreach ($this->nodes($uid) as $o) {
				if ($o['parent'] === $into && mb_strtolower($o['name'], 'UTF-8') === mb_strtolower($kid['name'], 'UTF-8')) {
					$same = $o['id'];
				}
			}
			if ($same !== null) {
				$this->merge($uid, $kid['id'], $same);
			} else {
				$qb = $this->db->getQueryBuilder();
				$qb->update('fundus_binder')->set('parent', $qb->createNamedParameter($into, IQueryBuilder::PARAM_INT))
					->where($qb->expr()->eq('id', $qb->createNamedParameter($kid['id'], IQueryBuilder::PARAM_INT)))->executeStatement();
				unset($this->nodesOf[$uid], $this->setsOf[$uid]);
			}
		}
		// what was put in or taken out by hand
		$have = [];
		foreach ($this->handOf($uid) as $f => $marks) {
			if (isset($marks[$into])) {
				$have[$f] = true;
			}
			if (isset($marks[$id]) && !isset($marks[$into])) {
				$this->mark($uid, $f, $into, $marks[$id]);
			}
		}
		// "not what lies in" the one that went: the one it went up in
		foreach ($this->nodes($uid) as $o) {
			if (in_array($id, $o['rules']['except'], true)) {
				$ex = array_values(array_unique(array_map(fn ($x) => $x === $id ? $into : $x, $o['rules']['except'])));
				$ex = array_values(array_diff($ex, [$o['id']]));
				$rr = $o['rules'];
				$rr['except'] = $ex;
				$this->set($uid, $o['id'], null, $rr);
			}
		}
		$this->delete($uid, $id);
	}

	/**
	 * What each of a node's own rules catches among all the user's documents (1.2.7.7, in the tree as in the
	 * proposal): the one that brings too much shows. @return list<array{kind:string,value:string,n:int}>
	 */
	public function terms(string $uid, int $id): array {
		$r = $this->own($uid, $id)['rules'];
		$out = [];
		foreach (['words', 'senders', 'folders'] as $k) {
			foreach ($r[$k] as $v) {   // commits: caught() only reads; a note when the folder tree is short
				$one = self::cleanRules([$k => [$v], 'types' => $r['types']]);
				$out[] = ['kind' => $k, 'value' => $v, 'n' => count($this->caught($uid, $one))];
			}
		}
		usort($out, fn ($a, $b) => $b['n'] <=> $a['n']);
		return $out;
	}

	/** What "Reset filing" would take away (1.2.7.8): binders, tabs, documents filed or taken out by hand. */
	public function resetInfo(string $uid): array {
		$nodes = $this->nodes($uid);
		$hand = 0;
		foreach ($this->handOf($uid) as $marks) {
			$hand += count(array_intersect_key($marks, $nodes));
		}
		return ['binders' => count(array_filter($nodes, fn ($n) => $n['parent'] === 0)), 'tabs' => count(array_filter($nodes, fn ($n) => $n['parent'] !== 0)),
			'hand' => $hand];
	}

	/**
	 * The user's whole filing gone (1.2.7.8, Jo: "back to the start, again and again, to make the sorting better"):
	 * binders, tabs, what was filed or taken out by hand, the declined questions, the ones used lately. The files
	 * themselves are not touched. @return what went (as resetInfo)
	 */
	/**
	 * The user's filing structure as JSON (1.2.7.55, Jo): in the template's form – keys, parent keys, names, rules
	 * ("not what lies in" as keys) – so the file may also become the template, and a template's file a user's structure.
	 * What was filed by hand is not in it (it belongs to the documents).
	 */
	public function exportNodes(string $uid, string $version): array {
		$nodes = [];
		foreach ($this->nodes($uid) as $n) {
			$r = $n['rules'];
			$r['except'] = array_map(fn ($x) => 'n' . $x, $r['except'] ?? []);
			$nodes[] = ['key' => 'n' . $n['id'], 'parent' => $n['parent'] ? 'n' . $n['parent'] : '', 'name' => $n['name'], 'rules' => $r, 'star' => ''];
		}
		return ['kind' => 'fundus-binder-template', 'scope' => 'personal', 'user' => $uid, 'fundus' => $version, 'exported' => date('c'),
			'base' => 'own', 'types' => $this->types(), 'nodes' => $nodes]
			+ ['placeholders' => $this->slotsOut($uid)]
			+ ($this->neverHidden($uid) && $this->neverOwn($uid) !== [] ? ['neverLocked' => true]   // said only to who has a list (1.3.5.12)
				: ['never' => $this->neverOwn($uid)]);
	}

	/**
	 * Such a file – the user's own or the administrator's template – becomes the user's structure: the binders and tabs
	 * before and what was filed by hand go (as with "Reset filing"); ✱ of a template are left out (they are made from
	 * the documents by "Proposals …"). @return {nodes, stars}
	 */
	public function importNodes(string $uid, string $json): array {
		return OneCommit::run($this->db, fn () => $this->importNodesInOne($uid, $json));
	}

	private function importNodesInOne(string $uid, string $json): array {
		$j = json_decode($json, true);
		if (!is_array($j) || ($j['kind'] ?? '') !== 'fundus-binder-template' || !is_array($j['nodes'] ?? null) || $j['nodes'] === []) {
			throw new \InvalidArgumentException($this->l->t('This is no file of a Fundus filing structure.'));
		}
		$list = [];
		foreach (array_slice($j['nodes'], 0, 2000) as $n) {
			if (is_array($n) && trim((string)($n['name'] ?? '')) !== '' && (string)($n['key'] ?? '') !== '') {
				$list[(string)$n['key']] = $n;
			}
		}
		if ($list === []) {
			throw new \InvalidArgumentException($this->l->t('This is no file of a Fundus filing structure.'));
		}
		$this->resetAll($uid);
		$ids = [];
		$stars = 0;
		// parents first: as long as some node's parent is not made yet
		for ($round = 0, $left = $list; $left !== [] && $round < 7; $round++) {
			foreach ($left as $k => $n) {
				$p = (string)($n['parent'] ?? '');
				if ($p !== '' && isset($list[$p]) && !isset($ids[$p])) {
					continue;   // its parent comes first
				}
				try {
					$ids[$k] = $this->add($uid, $p !== '' && isset($ids[$p]) ? $ids[$p] : 0, mb_substr(trim((string)$n['name']), 0, 200, 'UTF-8'));
				} catch (\Throwable $e) {
					// deeper than five levels: left out
				}
				$stars += ($n['star'] ?? '') !== '' ? 1 : 0;
				unset($left[$k]);
			}
		}
		if (($j['scope'] ?? '') === 'personal' && is_array($j['placeholders'] ?? null)) {
			$this->slotsIn($uid, $j['placeholders']);
		}
		foreach ($ids as $k => $id) {
			$r = is_array($list[$k]['rules'] ?? null) ? $list[$k]['rules'] : [];
			$r['except'] = array_values(array_filter(array_map(fn ($x) => $ids[(string)$x] ?? 0, is_array($r['except'] ?? null) ? $r['except'] : [])));
			$this->set($uid, $id, null, $r);
		}
		if (($j['scope'] ?? '') === 'personal' && is_array($j['never'] ?? null)) {
			$locked = $this->neverHidden($uid) && self::folderList($j['never']) !== [];   // nothing in it: nothing to tell
			if (!$this->neverHidden($uid)) {
				$this->setNever($uid, $j['never']);   // the user's own "never file" with it
			}
		}
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
		return ['nodes' => count($ids), 'stars' => $stars, 'neverLocked' => $locked ?? false];
	}

	public function resetAll(string $uid): array {
		return OneCommit::run($this->db, fn () => $this->resetAllInOne($uid));
	}

	/*
	 * THE PRIVATE AREA AND A NEW FILING (1.3.6.13, Jo: "the private area should stay untouched by changes in the proposals and by a reset
	 * to a new template") – test: tests/ui/nc_private_reset.js.
	 *  1. Reset, "Replace filing" and a file read in take the binders and what was filed by hand, nothing else: the private folders, the
	 *     password, the files marked private and the binder "Private" (worked out from those folders, PrivateBinder) stay as they are.
	 *  2. What lies in a private folder is in no proposal, locked or not (withoutClosed()).
	 *  3. Locked, files marked private one by one are not in a proposal either: not counted, not listed, no tab made from them. Before,
	 *     their names could be read there – the numbers of the filing itself left them out already.
	 */
	private function resetAllInOne(string $uid): array {
		$info = $this->resetInfo($uid);
		if ($info['binders'] > 0 && $this->config()) {
			BinderTemplate::offerOff($uid);   // whoever resets knows the filing: no hint about it (1.3.1.6)
		}
		foreach (['fundus_binder_doc', 'fundus_binder'] as $table) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete($table)->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
		}
		$c = $this->config();
		if ($c) {
			$c->deleteUserValue($uid, 'fundus', 'binder_recent');
			$c->deleteUserValue($uid, 'fundus', 'binder_declined');
		}
		$this->keepUndo($uid, null);
		unset($this->recentMem[$uid], $this->recentMem['declined:' . $uid], $this->nodesOf[$uid], $this->setsOf[$uid]);
		return $info;
	}

	// ------------------------------------------------------------------ which documents

	/** Term ids per token of a binder's word ("B-XY123" → its one token; "Kfz Steuer" → two, both needed). */
	private function termsOfWord(string $w): array {
		$key = mb_strtolower($w, 'UTF-8');
		if (isset($this->wordTerms[$key])) {
			return $this->wordTerms[$key];
		}
		// kept a while across requests: every list page asks for all binder words (new words in the index join later)
		$cache = null;
		try {
			$cache = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-words2');   // 2: with ß and ss (1.3.6.9)
			$hit = $cache->get(md5($key));
			if (is_array($hit)) {
				return $this->wordTerms[$key] = $hit;
			}
		} catch (\Throwable $e) {
			$cache = null;
		}
		$tokens = [];
		foreach (array_values(array_unique($this->tokenizer->words($key))) as $tok) {
			$ids = [];
			// "Abschluß" and "Abschluss" are the same word (1.3.6.9): papers of before and after the spelling reform lie together
			$as = array_unique([$tok, str_replace('ß', 'ss', $tok), str_replace('ss', 'ß', $tok)]);
			foreach (array_merge(...array_map(fn ($x) => array_map(fn ($st) => [$st, $x], $this->tokenizer->searchStems($x)), $as)) as [$stem, $tok1]) {
				$m = $this->store->matchTerms($stem, $tok1);
				// short words exactly ("WEG" is no "wegen"), longer ones also as the start of a word
				array_push($ids, ...$m['exact'], ...(mb_strlen($tok, 'UTF-8') >= 5 ? $m['prefix'] : []));
			}
			$tokens[] = array_values(array_unique($ids));   // none: the word is in no document
		}
		try {
			// a word no document has yet is not kept (1.3.6.9): the first one with it, read in within these ten minutes, was not filed and stayed
			// in the inbox (ui/nc_place.js, the certificate in the wrong year, with a memory cache)
			if (!in_array([], $tokens, true)) {
				$cache?->set(md5($key), $tokens, 600);
			}
		} catch (\Throwable $e) {
			// without the cache
		}
		return $this->wordTerms[$key] = $tokens;
	}

	/**
	 * The entries looked at: file id => [path, sender, note (a mail's sender), doctype, kind, mime].
	 * For a list page: those entries; for counts, the inbox and "ablage:": all the user's documents and mails.
	 * $part: of all of them only the numbers from [0] to [1] (1.3.5.5, wholeInParts()).
	 */
	private function universe(string $uid, ?array $ids = null, array $paths = [], ?array $part = null): array {
		$out = [];
		if ($ids !== null) {
			$docs = $this->store->docs($ids);
		} else {
			$docs = [];
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'owner', 'path', 'mimetype', 'kind', 'note', 'mtime')->from('fundus_docs')
				->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->orX(
					$qb->expr()->eq('kind', $qb->createNamedParameter(MailService::KIND)),
					$qb->expr()->like('mimetype', $qb->createNamedParameter('application/%')),
					$qb->expr()->like('mimetype', $qb->createNamedParameter('text/%')),
					$qb->expr()->like('mimetype', $qb->createNamedParameter('image/%')),   // pictures since 1.2.7.9: only for "Photos"
					$qb->expr()->like('mimetype', $qb->createNamedParameter('video/%'))));   // videos beside them (1.3.2.6)
			if ($part !== null) {
				$qb->andWhere($qb->expr()->gte('file_id', $qb->createNamedParameter($part[0], IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->lte('file_id', $qb->createNamedParameter($part[1], IQueryBuilder::PARAM_INT)));
			}
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$docs[(int)$row['file_id']] = $row;
			}
			$r->closeCursor();
		}
		// put somewhere by hand: every kind of file, also those no rule takes (code, archives, music, videos;
		// 1.2.7.61, Jo: the properties of every file, to file it)
		$byHand = array_filter($this->handOf($uid, $ids), fn ($m) => max($m) > 0);
		if ($part !== null) {
			$byHand = array_filter($byHand, fn ($f) => $f >= $part[0] && $f <= $part[1], ARRAY_FILTER_USE_KEY);
		}
		$more = array_values(array_diff(array_keys($byHand), array_keys($docs)));
		if ($more !== []) {
			foreach ($this->store->docs($more) as $f => $d) {
				if ((string)($d['owner'] ?? $uid) === $uid) {
					$docs[(int)$f] = $d;
				}
			}
		}
		$cls = $this->store->classesOf(array_keys($docs));
		foreach ($docs as $f => $d) {
			if ((string)($d['kind'] ?? '') === 'code' && !isset($byHand[(int)$f])) {
				continue;
			}
			$c = $cls[$f] ?? ['', ''];
			$out[(int)$f] = ['path' => (string)($paths[$f] ?? $d['path'] ?? ''), 'sender' => (string)$c[1], 'note' => (string)($d['note'] ?? ''),
				'doctype' => (string)$c[0], 'kind' => (string)($d['kind'] ?? ''), 'mime' => (string)($d['mimetype'] ?? ''),
				'owner' => (string)($d['owner'] ?? $uid), 'image' => self::isPicture((string)($d['mimetype'] ?? ''), (string)($d['path'] ?? '')), 'clip' => (string)($d['kind'] ?? '') === 'clip',
				'mtime' => (int)($d['mtime'] ?? 0)];
			$out[(int)$f]['only'] = !self::filable($out[(int)$f]);
		}
		return $this->withoutClosed($uid, $out);
	}

	/**
	 * Marks what lies in a closed folder ('closed' => the folder) and leaves out what no binder names (rules 1 and 2) – most of it,
	 * so nothing further is worked out for it. $files: the keys are file ids (else folders, nothing by hand).
	 */
	private function withoutClosed(string $uid, array $out, bool $files = true): array {
		$closed = $this->closedOf($uid);
		$private = $this->privateFolders($uid);
		if ($private !== []) {
			foreach ($out as $f => $d) {
				foreach ($private as $c) {
					// (a mail's path begins with the name of its account, which may be that of a folder)
					if (self::under($d['path'], $c) && (!$files || $f < MailService::BASE)) {
						unset($out[$f]);
						break;
					}
				}
			}
		}
		if ($closed === []) {
			return $out;
		}
		$named = [];
		foreach ($this->nodes($uid) as $n) {
			foreach ($n['rules']['folders'] ?? [] as $f) {
				$named[mb_strtolower(rtrim($f, '/'), 'UTF-8')] = true;
			}
		}
		$named = array_map('strval', array_keys($named));
		$drop = [];
		foreach ($out as $f => $d) {
			$p = mb_strtolower($d['path'], 'UTF-8');
			foreach ($closed as $c) {
				if (self::under($p, $c)) {
					$out[$f]['closed'] = $c;
					if (!self::names($named, $out[$f])) {
						$drop[$f] = true;
					}
					break;
				}
			}
		}
		if ($drop !== [] && $files) {   // rule 4
			foreach ($this->handOf($uid, count($drop) > 2000 ? null : array_keys($drop)) as $f => $marks) {
				if (max($marks) > 0) {
					unset($drop[$f]);
				}
			}
		}
		return array_diff_key($out, $drop);
	}

	/**
	 * A photo or a video: both belong to the binder that takes photos and to no other (1.3.2.6, Jo: the rules took the
	 * photos of a trip, not its videos). Insta360 files also before Nextcloud knows their type; and pictures that stand in
	 * Nextcloud's file table as "application/octet-stream", from a time when it did not know their format (1.3.5.10, Jo: AVIF
	 * files of one folder). PICTURE_NAME is for the names; the ones read before are put right by Indexer::tidyPicturePlaces().
	 */
	public const PICTURE_ENDINGS = ['avif', 'heic', 'heif', 'webp', 'jpg', 'jpeg', 'png', 'gif', 'tif', 'tiff', 'mov', 'mp4', 'm4v'];
	public const NO_TYPE = 'application/octet-stream';

	public static function isPicture(string $mime, string $path): bool {
		return str_starts_with($mime, 'image/') || str_starts_with($mime, 'video/') || (bool)preg_match('/\.ins[pv]$/i', $path)
			|| ($mime === self::NO_TYPE && in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), self::PICTURE_ENDINGS, true));
	}

	/** The entries of $u holding the word (all its tokens). @return array<int,true> */
	private function wordSet(string $w, array $u): array {
		if (self::isJoined($w)) {
			return $this->joinedSet($w, $u);
		}
		if ($this->wordPack !== null) {
			$key = mb_strtolower($w, 'UTF-8');
			$this->wordPack[$key] ??= $this->packWord($w);
			return array_intersect_key(self::unpackPart($this->wordPack[$key], $this->partOf[0], $this->partOf[1]), $u);
		}
		$set = null;
		foreach ($this->termsOfWord($w) as $ids) {
			if ($ids === []) {
				return [];
			}
			$have = count($u) <= 400
				? array_map(fn () => true, $this->store->termsIn($ids, array_keys($u)))
				: array_map(fn () => true, array_intersect_key($this->store->postings($ids), $u));
			$set = $set === null ? $have : array_intersect_key($set, $have);
			if ($set === []) {
				return [];
			}
		}
		return $set ?? [];
	}

	/** All entries holding the word (all its tokens), sorted, 8 bytes each. */
	private function packWord(string $w): string {
		if (self::isJoined($w)) {
			return $this->joinedPack($w);
		}
		$set = null;
		foreach ($this->termsOfWord($w) as $ids) {
			$have = $ids === [] ? [] : $this->store->postings($ids);
			$set = $set === null ? $have : array_intersect_key($set, $have);
			if ($set === []) {
				return '';
			}
		}
		$all = array_keys($set ?? []);
		sort($all);
		$out = '';
		foreach (array_chunk($all, 5000) as $some) {
			$out .= pack('q*', ...$some);
		}
		return $out;
	}

	/** Those from $from to $to out of a packWord(). @return array<int,true> */
	private static function unpackPart(string $pack, int $from, int $to): array {
		$n = intdiv(strlen($pack), 8);
		$first = function (int $want) use ($pack, $n): int {   // the first place holding $want or more
			$a = 0;
			$b = $n;
			while ($a < $b) {
				$m = intdiv($a + $b, 2);
				if (unpack('q', $pack, $m * 8)[1] < $want) {
					$a = $m + 1;
				} else {
					$b = $m;
				}
			}
			return $a;
		};
		$i = $first($from);
		$len = $first($to + 1) - $i;
		return $len > 0 ? array_fill_keys(unpack('q*', substr($pack, $i * 8, $len * 8)), true) : [];
	}

	/**
	 * The entries of $u sent from this address or domain: a mail whose "From:" line has it, a document whose head
	 * names it (its letterhead). Found through the index first, then read in the stored text. @return array<int,true>
	 */
	private function addressSet(string $a, array $u): array {
		$a = ltrim($a, '@');
		$full = str_contains($a, '@');
		$cands = $this->wordSet(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $a) ?? $a, $u);
		$out = [];
		if ($cands === []) {
			return $out;
		}
		$re = $full ? '/(?<![\p{L}\p{N}._%+-])' . preg_quote($a, '/') . '(?![\p{L}\p{N}-])/u'
			: '/[@.]' . preg_quote($a, '/') . '(?![\p{L}\p{N}-])/u';
		foreach ($this->store->heads(array_keys($cands)) as $f => $head) {
			if (($u[$f]['kind'] ?? '') === MailService::KIND) {
				// a mail: only its sender's line
				if (preg_match('/(?:^|\n)from: ([^\n]*)/u', $head, $m) && preg_match($re, $m[1])) {
					$out[$f] = true;
				}
			} elseif (preg_match($re, $head)) {
				$out[$f] = true;
			}
		}
		return $out;
	}

	/**
	 * What one level's rules hold among $u: one of its words, senders or folders – and of its types, if it names
	 * any. null: the level has no rules. @return array<int,true>|null
	 */
	/** @var ?array{dirs: array<string,list<int>>, who: array<int,string>} while evaluate() runs over a large $u */
	private ?array $uIdx = null;

	/** The entries by folder (lower case) and their sender lines (lower case). */
	private static function indexOf(array $u, bool $senders = true): array {
		$dirs = [];
		$who = [];
		foreach ($u as $f => $d) {
			$p = mb_strtolower((string)$d['path'], 'UTF-8');
			$i = strrpos($p, '/');
			$dirs[$i === false || $i === 0 ? '/' : substr($p, 0, $i)][] = $f;
			if ($senders && $d['sender'] . $d['note'] !== '') {
				$who[$f] = DocTypes::sameName($d['sender'] . "\n" . $d['note']);
			}
		}
		return ['dirs' => $dirs, 'who' => $who];
	}

	/** @var array{0:string,1:array}|null the index of the last large $u (what each rule catches, the template's trial) */
	private ?array $idxMemo = null;

	private function idxFor(array $u): array {
		$sig = count($u) . ':' . array_key_first($u) . ':' . array_key_last($u);
		if ($this->idxMemo === null || $this->idxMemo[0] !== $sig) {
			$this->idxMemo = [$sig, self::indexOf($u)];
		}
		return $this->idxMemo[1];
	}

	private function levelSet(array $rules, array $u): ?array {
		$rules['years'] ??= [];
		$ident = $rules['words'] !== [] || $rules['senders'] !== [] || $rules['folders'] !== [] || $rules['years'] !== [];
		$images = ($rules['media'] ?? '') === 'images';
		$clips = ($rules['media'] ?? '') === 'clips';
		if (!$ident && $rules['types'] === [] && !$images && !$clips) {
			return null;
		}
		if ($images && !$ident && $rules['types'] === []) {
			return array_map(fn () => true, array_filter($u, fn ($d) => $d['image']));   // all pictures
		}
		if ($clips && !$ident && $rules['types'] === []) {
			return array_map(fn () => true, array_filter($u, fn ($d) => !empty($d['clip'])));   // all clips
		}
		$set = [];
		if (!$ident) {
			$set = array_map(fn () => true, $u);
		} else {
			$folders = array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), $rules['folders']);
			// mail addresses and domains ("info@verein-muster.de", "@verein-muster.de"; 1.2.7.1, Jo: invoices FROM the
			// flight school come from its address, those TO it from his own) apart from names
			$addresses = array_values(array_filter(array_map(fn ($x) => mb_strtolower(trim($x), 'UTF-8'), $rules['senders']), fn ($x) => DocTypes::isAddress($x)));
			$senders = array_filter(array_map(fn ($x) => DocTypes::sameName(ltrim($x, '@')),
				array_filter($rules['senders'], fn ($x) => !DocTypes::isAddress(mb_strtolower(trim($x), 'UTF-8')))));
			foreach ($addresses as $a) {
				$set += $this->addressSet($a, $u);
			}
			$idx = $this->uIdx ?? (count($u) > 2000 ? $this->idxFor($u) : null);
			if (($folders !== [] || $senders !== []) && $idx !== null) {
				foreach ($idx['dirs'] as $dir => $fs) {
					foreach ($folders as $fo) {
						if ($dir === $fo || str_starts_with($dir, $fo . '/') || $fo === '') {
							foreach ($fs as $f) {
								$set[$f] = true;
							}
							break;
						}
					}
				}
				if ($senders !== []) {
					foreach ($idx['who'] as $f => $who) {
						foreach ($senders as $x) {
							if (str_contains($who, $x)) {
								$set[$f] = true;
								break;
							}
						}
					}
				}
			} elseif ($folders !== [] || $senders !== []) {
				foreach ($u as $f => $d) {
					$p = mb_strtolower($d['path'], 'UTF-8');
					foreach ($folders as $fo) {
						if ($p === $fo || str_starts_with($p, $fo . '/')) {
							$set[$f] = true;
							continue 2;
						}
					}
					$who = DocTypes::sameName($d['sender'] . "\n" . $d['note']);
					foreach ($senders as $x) {
						if (str_contains($who, $x)) {
							$set[$f] = true;
							continue 2;
						}
					}
				}
			}
			$how = $this->filingHow();
			if ($how['where'] === 'all') {
				foreach ($rules['words'] as $w) {
					$set += $this->wordSet($w, $u);
				}
			} else {
				// only in the head, whole words (1.2.7.32); in doubt a word only in the head's text needs a second sign:
				// another of the node's words, or a document type the rule asks for – else the paper stays in the inbox
				$strong = [];
				$weak = [];
				foreach ($rules['words'] as $w) {
					// a number (a number plate, a policy or customer number) is a sure sign wherever it stands in the head
					$isNumber = (bool)preg_match('/\d/', $w);
					foreach ($this->headHits($w, $this->wordSet($w, $u)) as $f => $where) {
						if ($where === 'top' || $isNumber) {
							$strong[$f] = true;
						} else {
							$weak[$f][mb_strtolower($w, 'UTF-8')] = true;
						}
					}
				}
				$set += $strong;
				foreach ($weak as $f => $ws) {
					if (!$how['doubt'] || count($ws) >= 2 || $rules['types'] !== [] || in_array($u[$f]['doctype'] ?? '', $rules['speaking'] ?? [], true)) {
						$set[$f] = true;
					}
				}
			}
			// photos of these years (1.2.7.30): when taken, else the file's date
			if ($rules['years'] !== []) {
				$want = array_flip(array_map('intval', $rules['years']));
				foreach ($this->photoYears($u, array_keys(array_filter($u, fn ($d) => $d['image']))) as $f => $y) {
					if (isset($want[$y])) {
						$set[$f] = true;
					}
				}
			}
		}
		if ($rules['types'] !== []) {
			$set = array_filter($set, fn ($f) => in_array($u[$f]['doctype'] ?? '', $rules['types'], true), ARRAY_FILTER_USE_KEY);
		}
		if ($images) {
			$set = array_filter($set, fn ($f) => $u[$f]['image'], ARRAY_FILTER_USE_KEY);
		}
		if ($clips) {
			$set = array_filter($set, fn ($f) => !empty($u[$f]['clip']), ARRAY_FILTER_USE_KEY);
		}
		return $set;
	}

	/**
	 * Every node's entries among $u: by its rules (every level with rules on its way agrees, at least one has
	 * rules; not what lies in the binders named under "except"), without those taken out of it or a node above,
	 * with those put into it by hand. A binder also holds what its tabs hold.
	 * @param array<int,array> $nodes as nodes()
	 * @param array<int,array<int,int>> $hand file id => node id => 1 / -1
	 * @return array<int,array<int,true>> node id => its entries
	 */
	private function evaluate(array $nodes, array $u, array $hand, ?callable $tick = null): array {
		$level = [];
		// document types that say where a paper belongs (1.2.7.109, Jo: a recognised doctor's letter stayed in the inbox):
		// asked for by a tab, they count as the second sign for the binders above it
		$speaking = [];
		foreach ($nodes as $n) {
			$ty = array_values(array_intersect($n['rules']['types'] ?? [], self::SPEAKING_TYPES));
			for ($m = $nodes[$n['parent']] ?? null, $g = 0; $ty !== [] && $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				$speaking[$m['id']] = array_values(array_unique(array_merge($speaking[$m['id']] ?? [], $ty)));
			}
		}
		// folders and senders looked up once for all nodes (1.2.7.43): before, every node went through every document
		// again – with many tabs (a photo tab per folder) over ~200,000 documents the filing was never worked out
		$this->uIdx = count($u) > 2000 ? self::indexOf($u, array_filter($nodes, fn ($n) => ($n['rules']['senders'] ?? []) !== []) !== []) : null;
		try {
			$i = 0;
			foreach ($nodes as $id => $n) {
				$level[$id] = $this->levelSet($n['rules'] + ['speaking' => $speaking[$id] ?? []], $u);
				if ($tick !== null) {
					$tick(++$i);
				}
			}
		} finally {
			$this->uIdx = null;
		}
		$auto = [];
		foreach ($nodes as $id => $n) {
			if ($level[$id] === null) {
				$auto[$id] = [];   // a node without rules of its own: only what is put there by hand (and its tabs)
				continue;
			}
			$set = null;
			for ($m = $n, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				$l = $level[$m['id']];
				if ($l !== null) {
					$set = $set === null ? $l : array_intersect_key($set, $l);
				}
			}
			$set ??= [];
			// pictures only where a node on the way down takes them (1.2.7.9), clips the same (1.2.7.12)
			$pics = false;
			$clips = false;
			for ($m = $n, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				$pics = $pics || ($m['rules']['media'] ?? '') === 'images';
				$clips = $clips || ($m['rules']['media'] ?? '') === 'clips';
			}
			// what no rule takes (music, code …) is there only because it was put somewhere by hand: it stands there and nowhere else –
			// before 1.3.5.7 the rules of other binders could catch it then, depending on when they were worked out
			$ways = self::namedOnTheWay($nodes, $id);
			$auto[$id] = array_filter($set, function ($f) use ($u, $pics, $clips, $ways) {
				$d = $u[$f];
				if (!empty($d['only'])) {
					return false;
				}
				if (isset($d['closed'])) {   // CLOSED FOLDERS, rules 2 and 3
					if (!self::names($ways, $d)) {
						return false;
					}
					if (!$pics && !$clips) {
						return true;
					}
				}
				return ($pics || !$d['image']) && ($clips || empty($d['clip']));
			}, ARRAY_FILTER_USE_KEY);
		}
		// "not what lies in …": the other binder's own entries by its rules, without its exceptions (no chains)
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n['id'];
		}
		$all = function (int $id) use (&$all, $kids, &$auto): array {
			$s = $auto[$id] ?? [];
			foreach ($kids[$id] ?? [] as $c) {
				$s += $all($c);
			}
			return $s;
		};
		$base = [];
		foreach ($nodes as $id => $n) {
			$base[$id] = $all($id);
		}
		foreach ($nodes as $id => $n) {
			for ($m = $n, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				foreach ($m['rules']['except'] ?? [] as $x) {
					if (isset($base[$x]) && $x !== $id) {
						$auto[$id] = array_diff_key($auto[$id], $base[$x]);
					}
				}
			}
		}
		$auto = $this->lessons($nodes, $u, $auto);
		// by hand: out of a node takes it out of those below; in counts for the node
		foreach ($hand as $f => $marks) {
			if (!isset($u[$f])) {
				continue;
			}
			foreach ($marks as $id => $mode) {
				if (!isset($nodes[$id])) {
					continue;
				}
				if ($mode < 0) {
					foreach ($this->subtree($nodes, $id) as $s) {
						unset($auto[$s][$f]);
					}
				}
			}
			foreach ($marks as $id => $mode) {
				if ($mode > 0 && isset($nodes[$id])) {
					$auto[$id][$f] = true;
				}
			}
		}
		// a binder holds what its tabs hold
		$out = [];
		$fill = function (int $id) use (&$fill, &$out, $kids, $auto): array {
			$s = $auto[$id] ?? [];
			foreach ($kids[$id] ?? [] as $c) {
				$s += $fill($c);
			}
			return $out[$id] = $s;
		};
		foreach ($kids[0] ?? [] as $top) {
			$fill($top);
		}
		return $out;
	}

	/** What was done by hand: file id => binder id => 1 / -1 (all the user's, or for these entries); $raw: -2 told from -1 (BinderBack, rule 4). */
	private function handOf(string $uid, ?array $ids = null, bool $raw = false): array {
		$out = [];
		try {
			foreach ($ids === null ? [null] : array_chunk($ids, 500) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->select('binder_id', 'file_id', 'mode')->from('fundus_binder_doc')
					->where($qb->expr()->eq('uid', $qb->createNamedParameter($uid)));
				if ($chunk !== null) {
					$qb->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				}
				$r = $qb->executeQuery();
				while ($row = $r->fetch()) {
					$out[(int)$row['file_id']][(int)$row['binder_id']] = $raw ? (int)$row['mode'] : ((int)$row['mode'] < 0 ? -1 : 1);
				}
				$r->closeCursor();
			}
		} catch (\Throwable $e) {
			// the table not there yet
		}
		return $out;
	}

	/**
	 * Where these entries stand: file id => list of [id, path (text), hand (put there by hand)] – the deepest
	 * place on each way. $paths: file id => its path as the user sees it (shares); else the stored one.
	 * Empty when the user has no binders.
	 * @return array<int,list<array{id:int,path:string,hand:bool}>>
	 */
	public function placesOf(string $uid, array $ids, array $paths = [], bool $quick = false): array {
		$out = [];
		$p = $this->privateFolders($uid) === [] ? null : $this->privateBinder();
		if ($p !== null) {   // CLOSED FOLDERS, A
			$miss = array_values(array_diff($ids, array_keys($paths)));
			foreach ($paths + array_map(fn ($d) => (string)$d['path'], $miss === [] ? [] : $this->store->docs($miss)) as $f => $path) {
				if ($p->holds($uid, $path, (int)$f)) {
					$ids = array_values(array_diff($ids, [$f]));
					if (($at = $p->placeOf($uid, $path)) !== null) {
						$out[$f] = [$at + ['hand' => false, 'priv' => true]];
					}
				}
			}
		}
		return $out + $this->placesOfOwn($uid, $ids, $paths, $quick);
	}

	private function placesOfOwn(string $uid, array $ids, array $paths, bool $quick): array {
		$nodes = $this->nodes($uid);
		$ids = array_values(array_unique(array_map('intval', $ids)));
		if ($nodes === [] || $ids === []) {
			return [];
		}
		if ($quick && ($cards = $this->cards($uid, $ids)) !== null) {
			return $cards;   // the usual way of the list since 1.3.3.24
		}
		$hand = $this->handOf($uid, $ids);
		if ($quick) {
			// for the list (1.2.7.42): only from what is worked out already – never the rules over the page, the list
			// must not wait; not worked out yet: the cards come without their places this time
			$kept = $this->placed($uid, true);
			if ($kept === null) {
				$this->cardsWait = true;
				return [];
			}
			$u = array_fill_keys($ids, true);
			$sets = array_map(fn ($set) => array_intersect_key($set, $u), $kept['sets']);
			$this->cardsKeep($uid, $kept);   // not kept for the cards yet (just updated): from the next part on they are
			$nodes = $this->allNodes($uid, true);   // the automatic tabs too (1.2.7.46): the card names the deepest
		} else {
			$u = $this->universe($uid, $ids, $paths);
			$sets = $this->evaluate($nodes, $u, $hand);
		}
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n['id'];
		}
		$out = [];
		foreach (array_keys($u) as $f) {
			$list = [];
			foreach ($nodes as $id => $n) {
				if (!isset($sets[$id][$f])) {
					continue;
				}
				foreach ($kids[$id] ?? [] as $c) {
					if (isset($sets[$c][$f])) {
						continue 2;   // a tab below holds it: shown there
					}
				}
				$list[] = ['id' => $id, 'path' => implode(' › ', $n['path']), 'hand' => ($hand[$f][$id] ?? 0) === 1];
			}
			if ($list !== []) {
				usort($list, fn ($a, $b) => strnatcasecmp($a['path'], $b['path']));
				$out[$f] = $list;
			}
		}
		return $out;
	}

	/*
	 * THE PLACES ON THE CARDS (1.3.3.24, Jo's times: 0.90–0.94 of 1.0 s of every answer went into them, for 68 and 110 entries).
	 * Until then each part of a list counted all of the user's documents (is what is kept still right?) and unpacked the whole
	 * filing, every binder with every number in it, to look up a few. Now the filing is kept a second time the other way
	 * round: entry → its deepest places, in small packs of neighbouring numbers (CARD_PACK), and only the packs of the entries
	 * shown are read.
	 *
	 * Rules that must stay:
	 *  - Written together with the filing itself (keepSets), with the same key: other binders, other rules, another recognised
	 *    type → the key differs → no places this time, exactly as before (the list never waits for the filing, 1.2.7.42).
	 *  - Nothing is counted here. What was read again since the filing was worked out is asked for the shown entries alone
	 *    (indexed_at) and worked out for them alone; removed ones are in no list anyway.
	 *  - Every pack names the writing it belongs to (gen) and the head lists all packs: one dropped by the cache or half
	 *    written is noticed, and the old way answers – never a card with a wrong or a silently missing place.
	 * Test: tests/server/binders_cards.php (the same answers as the old way, 200,000 documents).
	 */
	private const CARD_PACK = 512;

	/** What the filing kept is worth: other binders, rules, marks by hand or types give another key. */
	private function setsKey(string $uid, array $nodes): string {
		$hand = $nodes === [] ? [] : $this->handOf($uid);
		return md5(json_encode([$nodes, array_map(fn ($n) => $this->slotKey($uid, $n['rules']['auto'] ?? []), $nodes), $hand, $this->store->classStamp(), $this->filingHow(), $this->closedOf($uid), $this->privateFolders($uid), 'auto17']) ?: '');
	}

	/** The filing the other way round, for the cards. $p: as placed() gives it, with key, at and made. */
	private function cardsKeep(string $uid, array $p): void {
		if (!isset($p['key']) || !empty($p['stale'])) {
			return;
		}
		try {
			$cache = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets');
			$nodes = $this->nodes($uid) + $p['virt'];
			$kids = [];
			foreach ($nodes as $id => $n) {
				if (($p['sets'][$id] ?? []) !== []) {
					$kids[$n['parent']][] = $p['sets'][$id];
				}
			}
			$packs = [];
			foreach ($nodes as $id => $n) {
				$below = $kids[$id] ?? [];
				foreach ($p['sets'][$id] ?? [] as $f => $_) {
					foreach ($below as $set) {
						if (isset($set[$f])) {
							continue 2;   // a tab below holds it: shown there
						}
					}
					// one place: the number itself, several: a text – an array for each would take many times the memory
					$pack = intdiv($f, self::CARD_PACK);
					$packs[$pack][$f] = isset($packs[$pack][$f]) ? $packs[$pack][$f] . ',' . $id : $id;
				}
			}
			$ck = 'cards-' . md5($uid);
			$gen = uniqid('', true);
			$ttl = max(60, 6 * 3600 - (time() - $p['made']));
			foreach ($packs as $k => $list) {
				$cache->set($ck . '-' . $k, ['gen' => $gen, 'f' => $list], $ttl);
			}
			$cache->set($ck . '-virt', ['gen' => $gen, 'virt' => $p['virt']], $ttl);
			$cache->set($ck, ['key' => $p['key'], 'gen' => $gen, 'at' => $p['at'], 'packs' => array_fill_keys(array_keys($packs), true),
				'paths' => array_map(fn ($v) => implode(' › ', $v['path']), $p['virt'])], $ttl);
		} catch (\Throwable $e) {
			// without the cache: the old way
		}
	}

	/** A server without a memory cache (1.3.6.9): nothing is ever kept, so the cards never had their places. Worked out for the entries shown. */
	private function cardsAlone(string $uid, array $ids): array {
		$nodes = $this->nodes($uid);
		$virt = [];
		[$sets] = $this->alone($uid, $nodes, $ids, $virt);
		$virt = self::settle($virt, $sets);
		$all = $nodes + $virt;
		$hand = $this->handOf($uid, $ids);
		$out = [];
		foreach ($sets as $id => $set) {
			foreach ($set as $f => $_) {
				foreach ($sets as $c => $below) {
					if (isset($below[$f]) && ($all[$c]['parent'] ?? 0) === $id) {
						continue 2;
					}
				}
				$out[$f][] = ['id' => $id, 'path' => implode(' › ', $all[$id]['path']), 'hand' => ($hand[$f][$id] ?? 0) === 1];
			}
		}
		foreach ($out as &$list) {
			usort($list, fn ($a, $b) => strnatcasecmp($a['path'], $b['path']));
		}
		return $out;
	}

	/** The places of these entries from the packs. null: not kept, or not whole – the old way answers. */
	private function cards(string $uid, array $ids): ?array {
		if (isset($this->setsOf[$uid])) {
			return null;   // worked out in this very request
		}
		try {
			if (!\OCP\Server::get(\OCP\ICacheFactory::class)->isLocalCacheAvailable()) {
				return $this->cardsAlone($uid, $ids);
			}
			$cache = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets');
			$ck = 'cards-' . md5($uid);
			$head = $cache->get($ck);
			if (!is_array($head) || !isset($head['gen'], $head['packs'], $head['paths'])) {
				return null;
			}
			$nodes = $this->nodes($uid);
			$touched = [];
			if ($head['key'] !== ($key = $this->setsKey($uid, $nodes))) {
				$touched = $this->touchedSince($uid, $head['key'], $key);
				if ($touched === null) {
					$this->cardsWait = true;
					return [];   // to be worked out anew: the cards come without their places this time, the app asks again
				}
				$touched = array_values(array_intersect($ids, $touched));   // JUST FILED
			}
			$packs = [];
			$found = [];
			foreach ($ids as $f) {
				$k = intdiv($f, self::CARD_PACK);
				if (!isset($head['packs'][$k])) {
					continue;
				}
				$packs[$k] ??= $cache->get($ck . '-' . $k);
				if (!is_array($packs[$k]) || ($packs[$k]['gen'] ?? '') !== $head['gen']) {
					return null;
				}
				if (isset($packs[$k]['f'][$f])) {
					$found[$f] = array_map('intval', explode(',', (string)$packs[$k]['f'][$f]));
				}
			}
			$paths = $head['paths'];
			$new = array_values(array_unique(array_merge($touched, $this->readSince($ids, (int)$head['at']))));
			if ($new !== []) {
				$virt = $cache->get($ck . '-virt');
				if (!is_array($virt) || ($virt['gen'] ?? '') !== $head['gen']) {
					return null;
				}
				$virt = $virt['virt'];
				$found = array_diff_key($found, array_fill_keys($new, true));
				[$sets] = $this->alone($uid, $nodes, $new, $virt);
				if ($sets !== []) {
					$all = $nodes + $virt;
					foreach ($sets as $id => $set) {
						foreach ($set as $f => $_) {
							foreach ($sets as $c => $below) {
								if (isset($below[$f]) && ($all[$c]['parent'] ?? 0) === $id) {
									continue 2;
								}
							}
							$found[$f][] = $id;
							$paths[$id] ??= implode(' › ', $all[$id]['path']);
						}
					}
				}
			}
			$hand = $this->handOf($uid, $ids);
			$out = [];
			foreach ($found as $f => $at) {
				$list = [];
				foreach ($at as $id) {
					$list[] = ['id' => $id, 'path' => isset($nodes[$id]) ? implode(' › ', $nodes[$id]['path']) : ($paths[$id] ?? ''), 'hand' => ($hand[$f][$id] ?? 0) === 1];
				}
				usort($list, fn ($a, $b) => strnatcasecmp($a['path'], $b['path']));
				$out[$f] = $list;
			}
			return $out;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/*
	 * JUST FILED (1.3.6.9, Jo: "filing a wrongly filed document again … it is shown unchanged in the search result; changes should show at once, or
	 * the document should leave the list"). A step by hand makes everything kept outdated: the key is another one, the cards came without places or the
	 * list with the old ones until the whole filing was counted again – and in an ordinary search nobody asked for that at all.
	 * Now a step tells which papers it touched and from which key to which it led. While the kept filing is still the one from before, those papers
	 * alone are worked out (as those read in since), everything else is as kept. Steps in quick succession are chained.
	 *  - Only for steps whose papers are known (filing by example, undo, emptying, the old dialog). Rules typed by hand: as before, counted anew.
	 *  - The result is marked stale: it is never kept, and the app asks again until the count is through.
	 * Tests: server/binder_back.php ("Just filed"), ui/nc_refile.js
	 */
	private const TOUCHED_MAX = 5000;

	/** One step of filing by hand; $files: the papers it is about, those of filing_undo come by themselves. */
	public function step(string $uid, callable $f, array $files = []): mixed {
		$from = $this->setsKey($uid, $this->nodes($uid));
		$files = array_merge($files, $this->undoKept($uid)['files'] ?? []);
		$r = $f();
		try {
			unset($this->nodesOf[$uid], $this->setsOf[$uid]);
			$files = array_fill_keys(array_map('intval', array_merge($files, $this->undoKept($uid)['files'] ?? [])), true);
			$cache = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets');
			$was = $cache->get('touched-' . md5($uid));
			$kept = $cache->get('cards-' . md5($uid));
			if (is_array($was) && $was['to'] === $from && ($kept['key'] ?? '') !== $from) {   // the last step is not counted yet: from where that one began
				$from = $was['from'];
				$files += array_fill_keys($was['files'], true);
			}
			if (count($files) > self::TOUCHED_MAX) {
				$cache->remove('touched-' . md5($uid));
			} else {
				$cache->set('touched-' . md5($uid), ['from' => $from, 'to' => $this->setsKey($uid, $this->nodes($uid)), 'files' => array_keys($files), 't' => time()], 600);
			}
		} catch (\Throwable $e) {
			// without the cache: as before, with the next count
		}
		return $r;
	}

	/** The papers touched since the filing with the key $kept was counted; null: something else changed, too. @return list<int>|null */
	private function touchedSince(string $uid, string $kept, string $key): ?array {
		$t = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets')->get('touched-' . md5($uid));
		return is_array($t) && $t['from'] === $kept && $t['to'] === $key ? $t['files'] : null;
	}

	/** The kept filing with the papers just touched put right, or null. */
	private function corrected(string $uid): ?array {
		try {
			$nodes = $this->nodes($uid);
			$key = $this->setsKey($uid, $nodes);
			$hit = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets')->get('sets-' . md5($uid));
			if (!is_array($hit) || !isset($hit['sets'], $hit['inbox']) || ($hit['key'] ?? '') === $key || $nodes === [] || ($files = $this->touchedSince($uid, (string)($hit['key'] ?? ''), $key)) === null) {
				return null;
			}
			$gone = array_fill_keys($files, true);
			$keys = fn (string $l): array => $l === '' ? [] : array_diff_key(array_fill_keys(array_map('intval', explode(',', $l)), true), $gone);
			$virt = array_filter(is_array($hit['virt'] ?? null) ? $hit['virt'] : [], fn ($v) => $this->rootOf($v, $hit['virt'], $nodes));
			$sets = array_map($keys, array_intersect_key($hit['sets'], $nodes + $virt));
			$inbox = $keys($hit['inbox']);
			[$fresh, $in] = $this->alone($uid, $nodes, $files, $virt);
			foreach ($fresh as $id => $set) {
				$sets[$id] = ($sets[$id] ?? []) + $set;
			}
			$virt = self::settle($virt, $sets);
			return ['sets' => $sets, 'inbox' => $inbox + $in, 'virt' => $virt, 'stale' => true];
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** Does an automatic tab still hang on a binder that is there? */
	private function rootOf(array $v, array $virt, array $nodes): bool {
		for ($g = 0; $g < 8 && isset($virt[$v['parent']]); $g++) {
			$v = $virt[$v['parent']];
		}
		return isset($nodes[$v['parent']]);
	}

	/** These papers worked out for themselves: what holds them (automatic tabs too, new ones into $virt), and which lie in the inbox. */
	private function alone(string $uid, array $nodes, array $files, array &$virt): array {
		$hand = $this->handOf($uid, $files);
		$sets = [];
		$inbox = [];
		foreach (array_chunk($files, 2000) as $some) {
			$u = array_filter($this->universe($uid, $some), fn ($d, $f) => self::filable($d) || max($hand[$f] ?? [0]) > 0, ARRAY_FILTER_USE_BOTH);
			if ($u === []) {
				continue;
			}
			$mine = $this->evaluate($nodes, $u, $hand);
			foreach ($this->autoTabs($nodes, $mine, $u, $virt, $uid) as $id => $set) {
				$mine[$id] = ($mine[$id] ?? []) + $set;
			}
			$held = [];
			foreach ($mine as $id => $set) {
				$held += $set;
				$sets[$id] = ($sets[$id] ?? []) + $set;
			}
			foreach (array_diff_key($u, $held) as $f => $d) {
				if (self::toInboxish($uid, $d, $hand[$f] ?? [])) {
					$inbox[$f] = true;
				}
			}
		}
		return [$sets, $inbox];
	}

	/** The cards just asked for came without places, because the filing has to be counted first. */
	private bool $cardsWait = false;

	public function cardsWait(): bool {
		return $this->cardsWait;
	}

	/** Which of these entries were read at or after $at. @return list<int> */
	private function readSince(array $ids, int $at): array {
		$out = [];
		foreach (array_chunk($ids, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->gte('indexed_at', $qb->createNamedParameter($at, IQueryBuilder::PARAM_INT)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$out[] = (int)$row['file_id'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** Entries that count for the inbox: PDFs and office files, and mails Fundus knows the type of; no clips. */
	private static function inboxish(array $d): bool {
		if (isset($d['closed'])) {
			return false;   // CLOSED FOLDERS, rule 1
		}
		if ($d['kind'] === MailService::KIND) {
			return $d['doctype'] !== '';
		}
		return !in_array($d['kind'], ['clip', 'code'], true) && ($d['mime'] === 'application/pdf' || str_starts_with($d['mime'], 'application/vnd.')
			|| $d['mime'] === 'application/msword');
	}

	/** How many entries each node holds, and the inbox. @return array{counts: array<int,int>, inbox: int} */
	public function counts(string $uid): array {
		$p = $this->placed($uid);
		// the private area locked (1.2.7.86): its files are not counted either
		$hide = [];
		try {
			$hide = \OCP\Server::get(PrivacyService::class)->hiddenIds($uid);
		} catch (\Throwable $e) {
		}
		if ($hide !== []) {
			return ['counts' => array_map(fn ($set) => count(array_diff_key($set, $hide)), $p['sets']),
				'inbox' => count(array_diff_key($p['inbox'], $hide))];
		}
		return ['counts' => array_map('count', $p['sets']), 'inbox' => count($p['inbox'])];
	}

	/**
	 * Every node's entries and the inbox, worked out once and kept across requests (1.2.7.13, Jo: opening the filing
	 * took seconds – every step evaluated all rules over all documents again). 1.2.7.14 (Jo: the list still slow,
	 * also the second time): new documents arrive all day (mail, scans) – only those are worked out and added, the
	 * rest is kept; all anew when the tree, something filed by hand or a type set by hand changed, or after 6 hours.
	 * @return array{sets: array<int,array<int,true>>, inbox: array<int,true>}
	 */
	/** A build marker still alive: {done, total}; a run that died (no sign of life for 3 minutes) counts no more. */
	private static function markOf(mixed $m): ?array {
		if (is_int($m)) {
			$m = ['t' => $m, 'done' => 0, 'total' => 0];   // as written up to 1.2.7.44
		}
		if (!is_array($m) || (int)($m['t'] ?? 0) <= time() - 180) {
			return null;
		}
		return ['done' => (int)($m['done'] ?? 0), 'total' => (int)($m['total'] ?? 0)];
	}

	/** For the progress display: {done, total} while the user's filing is being worked out, else null (1.2.7.45). */
	public function building(string $uid): ?array {
		try {
			$m = self::markOf(\OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets')->get('build-' . md5($uid)));
		} catch (\Throwable $e) {
			return null;
		}
		return $m !== null && $m['total'] > 0 && $m['done'] < $m['total'] ? $m : null;
	}

	/**
	 * @param bool $kept only what is kept already (1.2.7.42, Jo: the list must never wait for the filing): null when it
	 *                   would have to be worked out over all documents anew
	 */
	private function placed(string $uid, bool $kept = false): ?array {
		if (isset($this->setsOf[$uid])) {
			return $this->setsOf[$uid];
		}
		$nodes = $this->nodes($uid);
		$key = $this->setsKey($uid, $nodes);
		$cache = null;
		$ck = 'sets-' . md5($uid);
		$keys = fn (string $l): array => $l === '' ? [] : array_fill_keys(array_map('intval', explode(',', $l)), true);
		$stale = null;
		try {
			$cache = \OCP\Server::get(\OCP\ICacheFactory::class)->createLocal('fundus-binder-sets');
			$hit = $cache->get($ck);
			if (is_array($hit) && isset($hit['sets'])) {
				$stale = $hit;
			}
			if ($kept && (!is_array($hit) || ($hit['key'] ?? '') !== $key)) {
				return null;   // nothing to go by: not even counted (1.3.3.24)
			}
		} catch (\Throwable $e) {
			$hit = null;
			$cache = null;
		}
		[$n, $at] = $this->docCount($uid);
		$bk = 'build-' . md5($uid);
		$over = true;        // no work under way that others are told of
		$anew = false;       // some binders were worked out anew
		$ready = false;      // the folder tree can be asked
		$parts = $kept ? [] : $this->treeKeys($uid, $nodes);
		$common = $kept ? '' : $this->commonKey($uid);
		try {
			$young = is_array($hit) && (int)($hit['made'] ?? 0) > time() - 6 * 3600;
			$same = $young && ($hit['key'] ?? '') === $key;
			$ready = !$kept && !$same && $nodes !== [] && $this->store->tree()->ready($uid, $n);
			// only some binders changed (1.3.5.7): the others keep what they hold
			$some = $ready && $young && ($hit['common'] ?? '') === $common && ($hit['parts'] ?? []) !== [];
			if ($same || $some) {
				$sets = array_map($keys, $hit['sets']);
				$inbox = $keys($hit['inbox']);
				$virt = is_array($hit['virt'] ?? null) ? $hit['virt'] : [];
				if ($some) {
					if (self::markOf($cache->get($bk)) !== null) {
						return ['sets' => $sets, 'inbox' => $inbox, 'virt' => $virt, 'stale' => true];
					}
					$tick = $this->startBuilding($cache, $bk, $nodes, $over);
					$changed = array_values(array_filter(array_keys($parts), fn ($top) => ($hit['parts'][$top] ?? '') !== $parts[$top]));
					$gone = array_keys(array_diff_key($hit['parts'], $parts));
					[$sets, $inbox, $virt] = $this->branches($uid, $nodes, $changed, array_merge($changed, $gone), $sets, $inbox, $virt, $tick);
					$anew = true;
				}
				/*
				 * STILL BEING READ (1.3.6.9): a paper's row stands a moment before its words do. The app open meanwhile counted it without them – it lay in
				 * no binder, and nothing looked at it again, as neither number nor time changed (ui/nc_place.js, one run in three). So what was read in
				 * within SETTLE seconds before a count is looked at once more afterwards, at most every five seconds.
				 */
				$seen = (int)($hit['seen'] ?? 0);
				$settled = $anew || $kept || $seen >= (int)$hit['at'] + self::SETTLE || time() - $seen < 5;
				if ((int)$hit['at'] === $at && (int)$hit['n'] === $n && $settled) {
					$this->setsOf[$uid] = ['sets' => $sets, 'inbox' => $inbox, 'virt' => $virt, 'key' => $key, 'at' => $at, 'made' => (int)$hit['made']];
					if ($anew) {
						$this->keepSets($cache, $ck, $key, $n, $at, (int)$hit['made'], $sets, $inbox, $virt, $parts, $common);
						$over = true;
						self::unmarkBuilding($cache, $bk);
						$this->cardsKeep($uid, $this->setsOf[$uid]);
					}
					return $this->setsOf[$uid];
				}
				$new = ($seen < (int)$hit['at'] + self::SETTLE ? $this->idsSince($uid, max(0, (int)$hit['at'] - self::SETTLE), $kept ? 300 : 3000) : null)
					?? $this->idsSince($uid, (int)$hit['at'], $kept ? 300 : 3000);
				if ($new !== null) {
					// what was read since: taken out everywhere, worked out alone, put back
					$gone = array_fill_keys($new, true);
					foreach ($sets as $id => $set) {
						$sets[$id] = array_diff_key($set, $gone);
					}
					$inbox = array_diff_key($inbox, $gone);
					// also music and the like put there by hand: read again, it was gone until the next whole count (1.3.5.7)
					$put = $new === [] ? [] : $this->handOf($uid, $new);
					$u = array_filter($new === [] ? [] : $this->universe($uid, $new), fn ($d, $f) => self::filable($d) || max($put[$f] ?? [0]) > 0, ARRAY_FILTER_USE_BOTH);
					if ($u !== [] && $nodes !== []) {
						$fresh = $this->evaluate($nodes, $u, $this->handOf($uid, array_keys($u)));
						foreach ($fresh as $id => $set) {
							$sets[$id] = ($sets[$id] ?? []) + $set;
						}
						// the new ones into their automatic tabs, new tabs where needed (a new year, folder …)
						foreach ($this->autoTabs($nodes, $fresh, $u, $virt, $uid) as $id => $set) {
							$sets[$id] = ($sets[$id] ?? []) + $set;
						}
						$virt = self::settle($virt, $sets);
					}
					foreach ($u as $f => $d) {
						$in = false;
						foreach ($sets as $set) {
							if (isset($set[$f])) {
								$in = true;
								break;
							}
						}
						if (!$in && self::toInboxish($uid, $d, $put[$f] ?? [])) {
							$inbox[$f] = true;
						}
					}
					if ($n !== (int)$hit['n'] + count($new)) {
						// some were removed (or read again): only those still there
						$there = $this->idsSince($uid, -1, PHP_INT_MAX) ?? [];
						$there = array_fill_keys($there, true);
						foreach ($sets as $id => $set) {
							$sets[$id] = array_intersect_key($set, $there);
						}
						$inbox = array_intersect_key($inbox, $there);
					}
					$this->keepSets($cache, $ck, $key, $n, $at, (int)$hit['made'], $sets, $inbox, $virt, $parts ?: ($hit['parts'] ?? []), $common ?: (string)($hit['common'] ?? ''));
					if ($anew) {
						$over = true;
						self::unmarkBuilding($cache, $bk);
					}
					$this->setsOf[$uid] = ['sets' => $sets, 'inbox' => $inbox, 'virt' => $virt, 'key' => $key, 'at' => $at, 'made' => (int)$hit['made']];
					$this->cardsKeep($uid, $this->setsOf[$uid]);
					return $this->setsOf[$uid];
				}
			}
		} catch (\Throwable $e) {
			if (!$over) {
				$this->branchesFailed($e);   // entry by entry then, below
				$ready = false;
			} else {
				$cache = null;
			}
		}
		if ($kept) {
			return null;
		}
		// one request works it out, the others meanwhile get the last result (1.2.7.42): several at once (the app's
		// quiet fetching, the settings page) kept the server busy for minutes and the list waited behind them
		try {
			if ($over && $stale !== null && $cache !== null && self::markOf($cache->get($bk)) !== null) {
				// marked as the last result (1.2.7.71): the settings page says it is being counted instead of showing 0
				return ['sets' => array_map($keys, $stale['sets']), 'inbox' => $keys((string)$stale['inbox']), 'virt' => is_array($stale['virt'] ?? null) ? $stale['virt'] : [], 'stale' => true];
			}
		} catch (\Throwable $e) {
			// without the guard
		}
		$tick = $this->startBuilding($cache, $bk, $nodes, $over);
		try {
			// the tree not filled yet: at once, not with the next background runs (1.3.5.8, Jo waited for a new one while they had a
			// third of it) – it takes less time than counting once without it; at most a minute, the rest is theirs
			$tree = $this->store->tree();
			if (!$ready && $nodes !== [] && $tree->there() && $tree->mayFill()) {
				try {
					@set_time_limit(900);
					for ($end = microtime(true) + 60; microtime(true) < $end && !$tree->filled();) {   // commits: one per step of 2500 entries
						$tree->fill(min($end, microtime(true) + 2));
						$tick($tree->share());
					}
					$ready = $tree->ready($uid, $n);
				} catch (\Throwable $e) {
					$this->branchesFailed($e);   // e.g. the background run filling the same moment: counted entry by entry
				}
			}
			// from the folder tree (1.3.5.7); until that is filled – or something is wrong with it – entry by entry as before
			$all = null;
			if ($ready) {
				try {
					$all = $this->branches($uid, $nodes, array_keys($parts), null, [], [], [], $tick);
				} catch (\Throwable $e) {
					$this->branchesFailed($e);
				}
			}
			[$sets, $inbox, $virt] = $all ?? $this->wholeInParts($uid, $nodes, $tick);
		} catch (\Throwable $e) {
			$over = true;
			try {
				$cache?->set($bk, 0, 1);
			} catch (\Throwable $x) {
				// it runs out by itself
			}
			throw $e;
		}
		$made = time();
		$this->keepSets($cache, $ck, $key, $n, $at, $made, $sets, $inbox, $virt, $parts, $common);
		$over = true;
		try {
			$cache?->set($bk, 0, 1);
		} catch (\Throwable $e) {
			// it runs out by itself
		}
		$this->setsOf[$uid] = ['sets' => $sets, 'inbox' => $inbox, 'virt' => $virt, 'key' => $key, 'at' => $at, 'made' => $made];
		$this->cardsKeep($uid, $this->setsOf[$uid]);
		return $this->setsOf[$uid];
	}

	/** How many of the user's entries are worked out at a time. */
	private const PART = 20000;

	/**
	 * THE WHOLE FILING IN PARTS (1.3.5.5, Jo: a new filing folder on his photos kept 0 entries and got no tabs, though
	 * its rules were right).
	 * Cause: every change of a rule works the whole filing out anew, and until then all entries were taken into memory at
	 * once: 544 MB for 400,000 of them, 818 MB at the peak – above the 512 MB Nextcloud asks for. Such a request ends in the
	 * middle, nothing new is kept, and the app was given the last result – from before the new folder – without a word.
	 * Solution: PART entries at a time, in the order of their numbers. That is right because a rule looks at one entry alone;
	 * the two things that do not are treated apart: the words (looked up once for all, packWord()) and the smallest number
	 * of papers for a sender's own tab (seen at the end, over all parts). What a part has read is let go before the next.
	 * Must stay: nothing here may grow with the number of entries but the result itself.
	 * Tests: tests/server/binders_parts.php (the same answer as in one go; 400,000 entries within 512 MB).
	 * @param callable(float):void $tick how far it got, 0 … 1
	 * @return array{0:array<int,array<int,true>>,1:array<int,true>,2:array<int,array>} the nodes' entries, the inbox, the automatic tabs
	 */
	private function wholeInParts(string $uid, array $nodes, callable $tick): array {
		@set_time_limit(900);
		$ids = $this->idsSince($uid, -1, PHP_INT_MAX) ?? [];
		$hand = $nodes === [] ? [] : $this->handOf($uid);
		foreach ($hand as $f => $marks) {
			if (max($marks) > 0) {
				$ids[] = $f;   // put there by hand: also what is no entry of the user's own list
			}
		}
		$ids = array_values(array_unique($ids));
		sort($ids);
		$bounds = [];
		for ($i = 0, $n = count($ids); $i < $n; $i += self::PART) {
			$bounds[] = [$ids[$i], $ids[min($n, $i + self::PART) - 1]];
		}
		unset($ids);
		$sets = array_fill_keys(array_keys($nodes), []);
		$inbox = [];
		$virt = [];
		$tabs = [];
		$this->wordPack = [];
		try {
			foreach ($bounds as $i => $part) {
				$this->partOf = $part;
				$u = $this->universe($uid, null, [], $part);
				$some = $nodes === [] ? [] : $this->evaluate($nodes, $u, array_intersect_key($hand, $u),
					fn (int $done) => $tick(($i + $done / max(1, count($nodes))) / count($bounds)));
				$in = [];
				foreach ($some as $id => $set) {
					$sets[$id] = ($sets[$id] ?? []) + $set;
					$in += $set;
				}
				foreach ($this->autoTabs($nodes, $some, $u, $virt, $uid) as $id => $set) {
					$tabs[$id] = ($tabs[$id] ?? []) + $set;
				}
				foreach ($u as $f => $d) {
					if (!isset($in[$f]) && self::toInboxish($uid, $d, $hand[$f] ?? [])) {
						$inbox[$f] = true;
					}
				}
				// read for this part only
				$this->headOf = $this->yearOf = $this->monthOf = $this->takenOf = $this->ymOf = $this->normOf = [];
				$this->idxMemo = null;
				unset($u, $some, $in);
			}
		} finally {
			$this->wordPack = null;
		}
		$virt = self::settle(self::withoutFew($virt, $tabs), $tabs);
		return [$sets + array_intersect_key($tabs, $virt), $inbox, $virt];
	}

	// ------------------------------------------------------------------ automatic tabs (1.2.7.46)

	/**
	 * The automatic tabs of every node asking for them, among $u: their entries by new id, the tabs themselves added to
	 * $virt (id => node: parent, name, depth, path, sort, auto). Ids are negative and stable – the same parent and value
	 * give the same id, so the app keeps its place and new documents find their tab.
	 * @param array<int,array<int,true>> $sets the real nodes' entries
	 * @return array<int,array<int,true>>
	 */
	private function autoTabs(array $nodes, array $sets, array $u, array &$virt, string $uid): array {
		$out = [];
		foreach ($nodes as $id => $n) {
			$levels = $n['rules']['auto'] ?? [];
			// years marked on the papers (1.3.6.7, rule 11 in BinderAlike): tabs by them, also where no tabs were asked for
			$said = array_filter($n['rules']['like'] ?? [], fn ($p) => Alike::yearMark($p['m']) !== null) !== [];
			if (($levels === [] && !$said) || $n['depth'] >= self::ORDER_DEPTH) {
				continue;
			}
			$mine = array_intersect_key($sets[$id] ?? [], $u);
			$years = $said ? $this->saidYears($n, array_intersect_key($u, $mine)) : [];
			if ($levels === []) {
				$levels = ['year'];
				$mine = array_intersect_key($mine, array_filter($years));   // only papers of that lesson, and only with a year on them
			}
			foreach ($years === [] ? [] : $this->ownYears($nodes, $id) as $y => $_) {
				$mine = array_diff_key($mine, array_filter($years, fn ($x) => $x === $y));   // they lie in the reader's own tab
			}
			// a tab below names a closed folder: what it holds is counted here, but gets no year or folder tab beside it
			$ways = null;
			foreach ($mine as $f => $_) {
				if (isset($u[$f]['closed']) && !self::names($ways ??= self::namedOnTheWay($nodes, $id), $u[$f])) {
					unset($mine[$f]);
				}
			}
			if ($mine === []) {
				continue;
			}
			// "folder below": below the folder in its rules or the nearest one above it; none: the folder a document lies in
			$folders = [];
			for ($m = $n, $g = 0; $m !== null && $folders === [] && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
				$folders = array_map(fn ($f) => mb_strtolower(rtrim($f, '/'), 'UTF-8'), $m['rules']['folders'] ?? []);
			}
			$vals = $this->slotValues($uid, $levels, array_keys($mine), $u);
			$levels = array_values(array_filter($levels, fn ($k) => in_array($k, Slots::PLAIN, true) || isset($vals[$k])));   // an own placeholder that is gone
			$this->autoSplit($id, $n['path'], $n['depth'], $levels, 0, $mine, $u, $folders, $out, $virt, $years, $vals, $uid);
		}
		return $out;
	}

	private function autoSplit(int $parent, array $path, int $depth, array $levels, int $li, array $set, array $u, array $folders, array &$out, array &$virt, array $years, array $vals, string $uid): void {
		if ($li >= count($levels) || $depth >= self::ORDER_DEPTH) {
			return;
		}
		$kind = $levels[$li];
		$dates = $kind === 'year' || $kind === 'month' ? $this->docDates($u, array_keys($set)) : [];
		foreach ($dates === [] && $years === [] ? [] : array_intersect_key($years, $set) as $f => $y) {
			if (in_array($kind, ['year', 'month'], true)) {
				$dates[$f] = self::inYear($dates[$f] ?? '', $y, $kind);
			}
		}
		$groups = [];
		foreach ($set as $f => $_) {
			$d = $u[$f];
			$k = null;
			if ($kind === 'year' || $kind === 'month') {
				$ym = $dates[$f] ?? '';
				if ($ym === '') {
					continue;
				}
				if ($kind === 'year') {
					[$k, $name, $sort] = [substr($ym, 0, 4), substr($ym, 0, 4), -(int)substr($ym, 0, 4)];
				} elseif ($li > 0 && $levels[$li - 1] === 'year') {
					$mm = (int)substr($ym, 5, 2);
					// the month's name alone (1.2.7.47, Jo: "06 Juni" looked bad) – sorted by its number all the same
					[$k, $name, $sort] = [sprintf('%02d', $mm), $this->monthName($mm), -$mm];
				} else {
					[$k, $name, $sort] = [$ym, $this->monthName((int)substr($ym, 5, 2)) . ' ' . substr($ym, 0, 4), -(int)str_replace('-', '', $ym)];
				}
			} elseif ($kind === 'folder') {
				$p = (string)$d['path'];
				$low = mb_strtolower($p, 'UTF-8');
				$seg = null;
				// the how-manieth folder level (1.2.7.50: "per folder below" again below it goes one level deeper)
				$nth = count(array_filter(array_slice($levels, 0, $li), fn ($x) => $x === 'folder'));
				foreach ($folders as $fo) {
					if (str_starts_with($low, $fo . '/')) {
						$parts = explode('/', mb_substr($p, mb_strlen($fo, 'UTF-8') + 1, null, 'UTF-8'));
						array_pop($parts);   // the file's own name
						$seg = $parts[$nth] ?? null;   // none: it lies higher up – it stays in the tab above
						break;
					}
				}
				if ($folders === []) {
					// without a folder in the rules: the folder a document lies in – nothing deeper below it
					$dir = dirname($p);
					$seg = $nth > 0 || $dir === '/' || $dir === '.' ? null : basename($dir);
				}
				if ($seg === null || trim($seg) === '') {
					continue;
				}
				[$k, $name, $sort] = [mb_strtolower($seg, 'UTF-8'), $seg, 0];
			} else {
				$v = $vals[$kind][$f] ?? null;
				if ($v === null && $kind === 'sender') {
					continue;   // as with senders of one or two papers: in the tab above
				}
				// last of all, in sight (BinderOrder, rule 4); the key is no word a paper could have
				[$k, $name, $sort] = $v === null ? ['-', str_replace('{name}', $this->levelName($uid, $kind), $this->l->t('without {name}')), 1] : [$v[0], $v[1], 0];
			}
			$groups[$k] ??= ['name' => $name, 'sort' => $sort, 'set' => []];
			$groups[$k]['set'][$f] = true;
		}
		foreach ($groups as $k => $g) {
			if ($kind === 'sender' && $this->wordPack === null && count($g['set']) < 3 && !isset($virt[self::autoId($parent, $kind, (string)$k)])) {
				continue;   // a sender with one or two papers gets no tab of its own (in parts: seen at the end, wholeInParts())
			}
			$vid = self::autoId($parent, $kind, (string)$k);
			$virt[$vid] ??= ['id' => $vid, 'parent' => $parent, 'name' => $g['name'], 'depth' => $depth + 1, 'path' => array_merge($path, [$g['name']]),
				'sort' => $g['sort'], 'auto' => $kind, 'rules' => self::cleanRules([]), 'key' => (string)$k, 'none' => $k === '-' && $g['sort'] === 1]
				+ ($li === 0 ? ['base' => $path] : []);   // base: the way of the binder's own part, for settle()
			$out[$vid] = ($out[$vid] ?? []) + $g['set'];
			$this->autoSplit($vid, $virt[$vid]['path'], $depth + 1, $levels, $li + 1, $g['set'], $u, $folders, $out, $virt, $years, $vals, $uid);
		}
	}

	/** The year at the spot marked before any other date (0: none there); the month only where both speak of the same year. */
	private static function inYear(string $ym, int $y, string $kind): string {
		return $y === 0 ? '' : (substr($ym, 0, 4) === (string)$y ? $ym : ($kind === 'year' ? $y . '-00' : ''));
	}

	private function realOf(string $uid, int $id): int {
		if ($id >= 0) {
			return $id;
		}
		$virt = $this->placed($uid, true)['virt'] ?? [];
		for ($g = 0; $id < 0 && isset($virt[$id]) && $g < 8; $g++) {
			$id = (int)$virt[$id]['parent'];
		}
		return $id;
	}

	private static function autoId(int $parent, string $kind, string $key): int {
		return -(1 + (crc32($parent . '|' . $kind . '|' . $key) & 0x3fffffff));
	}

	private function monthName(int $m): string {
		$names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		return $this->l->t($names[max(1, min(12, $m)) - 1]);
	}

	/**
	 * "YYYY-MM" of each entry: when a photo was taken; else a date in the file's name (1.2.7.48, Jo: the files' dates on
	 * the server were all changed by the first text recognition – "20220109 AB06_set.pdf" is of January 2022); else the
	 * file's date. @return array<int,string>
	 */
	private function docDates(array $u, array $ids): array {
		$out = [];
		$photos = [];
		$known = $this->monthsOf($ids);   // kept in the folder tree since 1.3.5.7; what follows only for what is not there yet
		foreach ($ids as $f) {
			if (isset($known[$f])) {
				if ($known[$f] > 0) {
					$out[$f] = substr_replace((string)$known[$f], '-', 4, 0);
				}
				continue;
			}
			$named = self::nameDate((string)($u[$f]['path'] ?? ''));
			if (!empty($u[$f]['image'])) {
				$photos[] = $f;
				if ($named !== null) {
					$out[$f] = $named;   // when no date is in the photo itself
				}
			} elseif ($named !== null) {
				$out[$f] = $named;
			} elseif (($u[$f]['mtime'] ?? 0) > 0) {
				$out[$f] = date('Y-m', (int)$u[$f]['mtime']);
			}
		}
		if ($photos !== []) {
			$this->photoYears($u, $photos);
			foreach ($photos as $f) {
				if (isset($this->takenOf[$f])) {
					$out[$f] = $this->takenOf[$f];
				} elseif (!isset($out[$f]) && isset($this->monthOf[$f])) {
					$out[$f] = $this->monthOf[$f];
				}
			}
		}
		return $out;
	}

	/** Month names, German and English, full and short ("Januar", "Jan", "January", "März", "Mrz", "Mar" …). */
	private const MONTHS = ['jan' => 1, 'januar' => 1, 'january' => 1, 'jänner' => 1, 'feb' => 2, 'februar' => 2, 'february' => 2, 'mär' => 3, 'mrz' => 3, 'mar' => 3,
		'märz' => 3, 'maerz' => 3, 'march' => 3, 'apr' => 4, 'april' => 4, 'mai' => 5, 'may' => 5, 'jun' => 6, 'juni' => 6, 'june' => 6, 'jul' => 7, 'juli' => 7,
		'july' => 7, 'aug' => 8, 'august' => 8, 'sep' => 9, 'sept' => 9, 'september' => 9, 'okt' => 10, 'oct' => 10, 'oktober' => 10, 'october' => 10,
		'nov' => 11, 'november' => 11, 'dez' => 12, 'dec' => 12, 'dezember' => 12, 'december' => 12];

	public static function monthOfName(string $m): ?int {
		return self::MONTHS[mb_strtolower($m, 'UTF-8')] ?? null;
	}

	/**
	 * A date in a file's name (1.2.7.48, 1.2.7.49): year first "20220109", "2022-01-09", "2022_01_09", "202201060300"
	 * (with the time), "2022-01"; day first "9.1.2022", "09.01.2022", "09-01-2022", "09_01_2022", "09 01 2022",
	 * "09.01.22" (also "22-01-09", see $year2); with the month's name "9. Januar 2022", "09 Jan 2022", "Januar 2022", "Jan-2022". Only real days, not
	 * in the future; the first one in the name counts. @return ?string "YYYY-MM"
	 */
	public static function nameDate(string $path): ?string {
		$name = basename($path);
		$max = (int)date('Y') + 1;
		$found = [];   // offset => "YYYY-MM"
		$ok = function (int $y, int $mo, int $d = 1) use ($max): bool {
			return $y >= 1900 && $y <= $max && checkdate($mo, $d, $y);
		};
		// A year of two digits (1.3.6.16): never one to come – "26-12-27" is 27 December 2026, not 2027 –, and with "-" or "_" the year may
		// stand first or last. Both possible: the reading closer to today. Neither: no date in the name.
		$year2 = function (int $a, int $mo, int $b, string $sep): ?string {
			$best = null;
			foreach ($sep === '-' ? [[$b, $a], [$a, $b]] : [[$b, $a]] as [$y, $d]) {
				$y += $y + 2000 <= (int)date('Y') ? 2000 : ($y >= 50 ? 1900 : 2000);
				if ($d > 0 && checkdate($mo, $d, $y) && ($t = mktime(0, 0, 0, $mo, $d, $y)) <= time() + 86400 && ($best === null || $t > $best)) {
					$best = $t;
				}
			}
			return $best === null ? null : date('Y-m', $best);
		};
		// year first, with the day: separated or not; a run of digits may go on (the time)
		if (preg_match_all('/(?<!\d)((?:19|20)\d\d)([-_.]?)(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])/', $name, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
			foreach ($m as $x) {
				if ($ok((int)$x[1][0], (int)$x[3][0], (int)$x[4][0])) {
					$found[$x[0][1]] = $x[1][0] . '-' . $x[3][0];
				}
			}
		}
		// day first: one or two digits each, the same mark between them, the year with four or two digits
		if (preg_match_all('/(?<!\d)(?<!\d[._ -])(0?[1-9]|[12]\d|3[01])([._ -])(0?[1-9]|1[0-2])\2((?:19|20)\d\d|\d\d)(?!\d)(?![._-]\d)/u', strtr($name, ['_' => '-']), $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
			foreach ($m as $x) {
				if (strlen($x[4][0]) === 2) {
					$ym = $year2((int)$x[1][0], (int)$x[3][0], (int)$x[4][0], $x[2][0]);
					if ($ym !== null) {
						$found[$x[0][1]] ??= $ym;
					}
					continue;
				}
				$y = (int)$x[4][0];
				if ($ok($y, (int)$x[3][0], (int)$x[1][0])) {
					$found[$x[0][1]] ??= sprintf('%04d-%02d', $y, (int)$x[3][0]);
				}
			}
		}
		// the month's name, a day before it or not, the year after it
		if (preg_match_all('/(?<![\p{L}\d])(?:(0?[1-9]|[12]\d|3[01])\.?[\s._-]*)?(\p{L}{3,9})\.?[\s._-]*((?:19|20)\d\d)(?!\d)/u', $name, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
			foreach ($m as $x) {
				$mo = self::MONTHS[mb_strtolower($x[2][0], 'UTF-8')] ?? 0;
				if ($mo > 0 && $ok((int)$x[3][0], $mo, $x[1][0] !== '' ? (int)$x[1][0] : 1)) {
					$found[$x[0][1]] ??= sprintf('%04d-%02d', (int)$x[3][0], $mo);
				}
			}
		}
		// year and month only, separated ("2022-01"), not followed by more digits
		if (preg_match_all('/(?<!\d)((?:19|20)\d\d)[-_.](0[1-9]|1[0-2])(?!\d)/', $name, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
			foreach ($m as $x) {
				if ($ok((int)$x[1][0], (int)$x[2][0])) {
					$found[$x[0][1]] ??= $x[1][0] . '-' . $x[2][0];
				}
			}
		}
		if ($found === []) {
			return null;
		}
		ksort($found);
		return reset($found);
	}

	/**
	 * The real nodes and the automatic tabs that hold something (from what is worked out; $kept: only when it is there
	 * already), the automatic ones first, newest years and months first.
	 * @return array<int,array>
	 */
	private function allNodes(string $uid, bool $kept = false): array {
		$nodes = $this->nodes($uid);
		$p = $nodes === [] ? null : $this->placed($uid, $kept);
		$virt = $p['virt'] ?? [];
		if ($virt === []) {
			return $nodes;
		}
		$virt = array_filter($virt, fn ($v) => ($p['sets'][$v['id']] ?? []) !== []);
		uasort($virt, fn ($a, $b) => [$a['sort'], self::nameKey($a['name'])] <=> [$b['sort'], self::nameKey($b['name'])]);
		return $virt + $nodes;
	}

	private static function nameKey(string $s): string {
		return mb_strtolower($s, 'UTF-8');
	}

	private const SETTLE = 30;

	private function keepSets($cache, string $ck, string $key, int $n, int $at, int $made, array $sets, array $inbox, array $virt = [], array $parts = [], string $common = ''): void {
		try {
			$cache?->set($ck, ['key' => $key, 'parts' => $parts, 'common' => $common, 'n' => $n, 'at' => $at, 'made' => $made, 'sets' => array_map(fn ($x) => implode(',', array_keys($x)), $sets),
				'inbox' => implode(',', array_keys($inbox)), 'known' => $n, 'virt' => $virt, 'seen' => time()], 6 * 3600);
		} catch (\Throwable $e) {
			// without the cache
		}
	}

	/** The entries the filing looks at (as universe() without ids): mails, documents, texts, pictures, videos; no code. */
	private static function filable(array $d): bool {
		if (($d['kind'] ?? '') === 'code') {
			return false;
		}
		$m = (string)($d['mime'] ?? '');
		return ($d['kind'] ?? '') === MailService::KIND || str_starts_with($m, 'application/') || str_starts_with($m, 'text/') || str_starts_with($m, 'image/')
			|| str_starts_with($m, 'video/');
	}

	/** How many entries the user has and when the newest was read. @return array{0:int,1:int} */
	private function docCount(string $uid): array {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select($qb->func()->count('*', 'n'))->selectAlias($qb->func()->max('indexed_at'), 'm')
				->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			$row = $r->fetch() ?: [];
			$r->closeCursor();
			return [(int)($row['n'] ?? 0), (int)($row['m'] ?? 0)];
		} catch (\Throwable $e) {
			return [-1, (int)(microtime(true) * 1000)];   // unknown: worked out anew
		}
	}

	/** The user's entries read at or after $at (-1: all); null when more than $max. @return list<int>|null */
	private function idsSince(string $uid, int $at, int $max): ?array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
		if ($at >= 0) {
			$qb->andWhere($qb->expr()->gte('indexed_at', $qb->createNamedParameter($at, IQueryBuilder::PARAM_INT)));   // the same second again: none missed
		}
		if ($max !== PHP_INT_MAX) {
			$qb->setMaxResults($max + 1);
		}
		$r = $qb->executeQuery();
		$out = [];
		while (($row = $r->fetch()) !== false) {
			$out[] = (int)$row['file_id'];
		}
		$r->closeCursor();
		return count($out) > $max ? null : $out;
	}

	/** The last docsIn() came from before the last change: another request is still working the filing out (1.3.5.5). */
	private bool $old = false;

	public function wasOld(): bool {
		return $this->old;
	}

	/**
	 * "ablage:…" in the search: the entries of a binder ("Fahrzeuge", "Fahrzeuge/B-XY123", "Fahrzeuge › B-XY123";
	 * a tab's name alone when it is the only one of that name) or of the inbox ("eingang", "inbox"); "#12" the node
	 * with that number (the browsing view, 1.2.7.12). $loose: only what lies in the node itself, in none of its tabs.
	 * null: no such binder. @return array<int,true>|null
	 */
	public function docsIn(string $uid, string $ref, bool $loose = false): ?array {
		$p = $this->privateBinder();
		if (($pid = $p?->find($uid, $ref)) !== null) {
			$this->old = false;
			return $p->docsIn($uid, $pid, $loose);
		}
		if (!isset($this->setsOf[$uid]) && ($now = $this->corrected($uid)) !== null) {
			$this->setsOf[$uid] = $now;   // JUST FILED: this answer does not wait for the count, the cards' numbers bring it
		}
		$this->old = !empty($this->placed($uid)['stale']);   // told with the list: it is asked for again (1.3.5.5)
		$ref = trim($ref);
		$key = mb_strtolower($ref, 'UTF-8');
		if (in_array($key, ['eingang', 'inbox'], true)) {
			return $this->placed($uid)['inbox'];
		}
		$nodes = $this->allNodes($uid);   // with the automatic tabs (1.2.7.46: negative ids)
		if ($ref === self::REF_ALL) {
			return $this->allIn($uid, $nodes);
		}
		$id = preg_match('/^#(-?\d+)$/', $ref, $m) ? (isset($nodes[(int)$m[1]]) ? (int)$m[1] : null) : $this->findNode($nodes, $ref);
		if ($id === null) {
			return null;
		}
		$sets = $this->placed($uid)['sets'];
		$set = $sets[$id] ?? [];
		if ($loose) {
			foreach ($nodes as $n) {
				if ($n['parent'] === $id) {
					$set = array_diff_key($set, $sets[$n['id']] ?? []);
				}
			}
		}
		return $set;
	}

	/**
	 * The browsing view (1.2.7.12, Jo: "like a Leitz binder"): a node's way and its tabs with their numbers –
	 * at the top ($id 0) the binders and the inbox. loose: what lies in the node itself, in none of its tabs.
	 * @return array{path:list<array{id:int,name:string}>,kids:list<array{id:int,name:string,count:int,tabs:bool}>,count:int,loose:int,inbox:int|null}
	 */
	public function browse(string $uid, int $id, bool $quick = false): array {
		$p = $this->privateBinder();
		if (PrivateBinder::owns($id)) {
			if ($p === null) {
				throw new \InvalidArgumentException('id');
			}
			return $p->browse($uid, $id);
		}
		$out = $this->browseOwn($uid, $id, $quick);
		$card = $id === 0 && $p !== null ? $p->card($uid) : null;
		if ($card !== null) {   // among the others, by its name
			$out['kids'][] = $card;
			usort($out['kids'], fn ($a, $b) => self::nameCmp($a['name'], $b['name']));
		}
		return $out;
	}

	/** A tab that made itself from a name: it can be renamed and put together with another (BinderOrder::renameTab()). */
	private static function named(array $n): array {
		return !empty($n['auto']) && empty($n['none']) && !in_array($n['auto'], Slots::PLAIN, true) ? ['named' => true] : [];
	}

	/** The top of the filing searched: all that lies in it. Not "everywhere" – a text file or a song without a place was counted there and stood in no binder (1.3.6.24, Jo). */
	public const REF_ALL = '#all';

	/**
	 * All documents of the filing, each once: those in the binders and in the inbox, and in "Private" while that is open (1.3.6.22).
	 * @return array<int,true>
	 */
	private function allIn(string $uid, array $nodes): array {
		$p = $this->placed($uid);
		$all = $p['inbox'];
		foreach ($nodes as $n) {
			if ($n['parent'] === 0) {
				$all += $p['sets'][$n['id']] ?? [];
			}
		}
		$all = array_diff_key($all, $this->privateIds($uid));
		$priv = $this->privateBinder();
		$card = $priv?->card($uid);
		return $card === null ? $all : $all + $priv->docsIn($uid, (int)$card['id'], false);
	}

	/**
	 * Of these documents (the matches of a search), how many lie in each binder or tab right below $ref ("" the top, "#12") – and at the top in the
	 * inbox. None in it: not named. @param list<int> $ids @return array<int|string,int>
	 */
	public function hitsIn(string $uid, string $ref, array $ids): array {
		$ids = array_fill_keys($ids, true);
		$at = preg_match('/^#(-?\d+)$/', trim($ref), $m) ? (int)$m[1] : 0;
		if ($ids === [] || ($at === 0 && !in_array(trim($ref), ['', '#0', self::REF_ALL], true))) {
			return [];
		}
		$of = [];
		$p = $this->privateBinder();
		if (PrivateBinder::owns($at)) {
			foreach ($p?->browse($uid, $at)['kids'] ?? [] as $k) {
				$of[$k['id']] = $p->docsIn($uid, (int)$k['id'], false);
			}
		} else {
			$placed = $this->placed($uid);
			foreach ($this->allNodes($uid) as $n) {
				if ($n['parent'] === $at) {
					$of[$n['id']] = $placed['sets'][$n['id']] ?? [];
				}
			}
			if ($at === 0) {
				$of['inbox'] = $placed['inbox'];
				if (($card = $p?->card($uid)) !== null) {
					$of[$card['id']] = $p->docsIn($uid, (int)$card['id'], false);
				}
			}
		}
		return array_filter(array_map(fn ($set) => count(array_intersect_key($ids, $set)), $of));
	}

	private function browseOwn(string $uid, int $id, bool $quick): array {
		if ($quick) {
			// the names alone, without counting (1.2.7.13): shown at once, the numbers follow; the automatic tabs when
			// they are worked out already (1.2.7.46)
			$nodes = $this->allNodes($uid, true);
			if ($id !== 0 && !isset($nodes[$id])) {
				throw new \InvalidArgumentException('id');
			}
			return $this->browseQuick($nodes, $id);
		}
		// another request is working it out (1.3.5.5, Jo: a new one stood there with 0 entries and without tabs): what there is
		// is from before the last change – no numbers then, and the app asks again (info() does so since 1.2.7.71)
		if (!empty($this->placed($uid)['stale'])) {
			$nodes = $this->nodes($uid);
			if ($id > 0 && !isset($nodes[$id])) {
				throw new \InvalidArgumentException('id');
			}
			return $this->browseQuick($nodes, $id) + ['pending' => true];
		}
		$nodes = $this->allNodes($uid);
		if ($id !== 0 && !isset($nodes[$id])) {
			throw new \InvalidArgumentException('id');
		}
		$c = $this->counts($uid);
		$path = [];
		for ($m = $nodes[$id] ?? null, $g = 0; $m !== null && $g <= self::MAX_DEPTH + 2; $m = $nodes[$m['parent']] ?? null, $g++) {
			array_unshift($path, ['id' => $m['id'], 'name' => $m['name']] + self::named($m));
		}
		$kids = [];
		foreach ($nodes as $n) {   // in alphabetical order (nodes())
			if ($n['parent'] === $id) {
				$kids[] = ['id' => $n['id'], 'name' => $n['name'], 'count' => (int)($c['counts'][$n['id']] ?? 0),
					'tabs' => (bool)array_filter($nodes, fn ($x) => $x['parent'] === $n['id'])] + self::named($n);
			}
		}
		return ['path' => $path, 'kids' => $kids, 'count' => $id === 0 ? count($this->allIn($uid, $nodes)) : (int)($c['counts'][$id] ?? 0),
			'loose' => $id === 0 ? 0 : count(array_diff_key($this->docsIn($uid, '#' . $id, true) ?? [], $this->privateIds($uid))), 'inbox' => $id === 0 ? $c['inbox'] : null];
	}

	/** The private area's files while it is locked (1.2.7.86), else none. */
	private function privateIds(string $uid): array {
		try {
			return \OCP\Server::get(PrivacyService::class)->hiddenIds($uid);
		} catch (\Throwable $e) {
			return [];
		}
	}

	/** A node by its way ("A/B", "A › B") or, when unique, by its own name. */
	private function browseQuick(array $nodes, int $id): array {
		$path = [];
		for ($m = $nodes[$id] ?? null, $g = 0; $m !== null && $g <= self::MAX_DEPTH + 2; $m = $nodes[$m['parent']] ?? null, $g++) {
			array_unshift($path, ['id' => $m['id'], 'name' => $m['name']] + self::named($m));
		}
		$kids = [];
		foreach ($nodes as $n) {
			if ($n['parent'] === $id) {
				$kids[] = ['id' => $n['id'], 'name' => $n['name'], 'count' => null, 'tabs' => (bool)array_filter($nodes, fn ($x) => $x['parent'] === $n['id'])] + self::named($n);
			}
		}
		return ['path' => $path, 'kids' => $kids, 'count' => null, 'loose' => null, 'inbox' => $id === 0 ? -1 : null, 'quick' => true   /* -1: the inbox is there, not yet counted */];
	}

	private function findNode(array $nodes, string $ref): ?int {
		$want = array_values(array_filter(array_map(fn ($p) => mb_strtolower(trim($p), 'UTF-8'), preg_split('/\s*(?:\/|›|>)\s*/u', $ref) ?: [])));
		if ($want === []) {
			return null;
		}
		$byName = [];
		foreach ($nodes as $id => $n) {
			$p = array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $n['path']);
			if ($p === $want) {
				return $id;
			}
			if (count($want) === 1 && end($p) === $want[0]) {
				$byName[] = $id;
			}
		}
		return count($byName) === 1 ? $byName[0] : null;
	}

	/** Path, sender, type … of these entries, for one document's checks. */
	private function facts(string $uid, array $ids, array $paths): array {
		return $this->universe($uid, $ids, $paths);
	}

	// ------------------------------------------------------------------ the proposal from the admin's template

	/**
	 * The admin's template (BinderTemplate, admin page) measured on the user's documents: every binder and tab with
	 * how many entries it would hold; a node with a star gets its tabs from the documents (a tab per number plate,
	 * sender, shop or supplier – three documents at least), the node's other tabs below each of them. In tree order:
	 * key, parent (key), name, depth, count, star, exists (there already: same way of names), rules, except (keys).
	 * From the template the account chose (1.3.1.8).
	 * @return list<array>
	 */
	public function proposal(string $uid): array {
		$base = BinderTemplate::userBase($uid);   // the account's choice (1.3.1.8)
		if ($base === '') {
			return [];   // no template offered to it (1.3.1.9)
		}
		$t = BinderTemplate::stored(null, $base, fn (string $x): string => $this->tr($x));
		if ($t['nodes'] === []) {
			return [];
		}
		// folders of somebody else's account stay out (1.3.5.8, see TemplateFolders)
		$t['nodes'] = TemplateFolders::forUser($t['nodes'], TemplateFolders::asker($uid, isset($this->root) ? $this->root : null));
		$t['nodes'] = $this->namesHad($uid, $t['nodes']);
		$own = BinderTemplate::ownFor($uid);
		// the template as nodes (negative ids); "{own}" among the senders: the company's addresses
		$nodes = [];
		$meta = [];
		$idOf = [];
		$next = -1;
		foreach ($t['nodes'] as $n) {
			$idOf[$n['key']] = $next--;
		}
		foreach ($t['nodes'] as $n) {
			$r = $n['rules'];
			$r['senders'] = array_values(array_merge(...array_map(fn ($x) => $x === BinderTemplate::OWN ? $own : [$x], $r['senders'] ?? [])));
			$rules = self::cleanRules($r);
			$rules['except'] = array_values(array_filter(array_map(fn ($k) => $idOf[$k] ?? 0, $n['rules']['except'] ?? [])));
			$id = $idOf[$n['key']];
			$nodes[$id] = ['id' => $id, 'parent' => $idOf[$n['parent']] ?? 0, 'name' => $n['name'], 'rules' => $rules];
			$meta[$id] = ['key' => $n['key'], 'star' => (string)($n['star'] ?? ''), 'made' => false, 'except' => $n['rules']['except'] ?? []];
		}
		$fix = function () use (&$nodes): void {
			foreach (array_keys($nodes) as $id) {
				$path = [];
				for ($m = $nodes[$id], $g = 0; $m !== null && $g <= self::MAX_DEPTH + 2; $m = $nodes[$m['parent']] ?? null, $g++) {
					array_unshift($path, $m['name']);
				}
				$nodes[$id]['path'] = $path;
				$nodes[$id]['depth'] = count($path);
			}
		};
		$fix();
		$u = array_diff_key($this->lean($uid), $this->privateIds($uid));   // THE PRIVATE AREA AND A NEW FILING
		$sets = $this->evaluate($nodes, $u, []);
		// tabs from the user's documents
		$add = function (int $pid, string $key, string $name, array $rules, array $exceptKeys = [], bool $made = false) use (&$nodes, &$meta, &$next) {
			$id = $next--;
			$nodes[$id] = ['id' => $id, 'parent' => $pid, 'name' => $name, 'rules' => self::cleanRules($rules)];
			$meta[$id] = ['key' => $key, 'star' => '', 'made' => $made, 'except' => $exceptKeys];
			return $id;
		};
		$ownSet = $own === [] ? [] : ($this->levelSet(self::cleanRules(['senders' => $own]), $u) ?? []);
		foreach (array_keys($nodes) as $id) {
			$star = $meta[$id]['star'] ?? '';
			if ($star === '' || ($nodes[$id]['depth'] ?? 9) >= self::MAX_DEPTH) {
				continue;
			}
			$found = [];   // [name, rules]
			if ($star === 'plates') {
				foreach ($this->plates($uid, $sets[$id] ?? []) as $plate) {
					$found[] = [$plate, ['words' => [$plate]]];
				}
			} elseif ($star === 'senders') {
				foreach ($this->bySender($u, $sets[$id] ?? [], $uid) as $who) {
					$found[] = [$who, ['senders' => [$who]]];
				}
			} elseif ($star === 'clipfolders') {
				// a tab per folder the clips lie in – the names made from the web pages' addresses (1.2.7.12)
				foreach ($this->clipFolders($u, $sets[$id] ?? []) as [$name, $dir]) {
					$found[] = [$name, ['folders' => [$dir]]];
				}
			} elseif ($star === 'photofolders' || $star === 'photoyears' || $star === 'photoyearfolders') {
				// photos (1.2.7.30, Jo): a tab per folder they lie in, per year they were taken, or per year with its folders
				// below – the binder's own folders (the photo folder itself) have none
				$pics = array_filter($sets[$id] ?? [], fn ($x, $f) => !empty($u[$f]['image']), ARRAY_FILTER_USE_BOTH);
				$top = $nodes[$id]['rules']['folders'] ?? [];
				if ($star === 'photofolders') {
					foreach ($this->photoFolders($u, $pics, $top) as [$name, $dir]) {
						$found[] = [$name, ['folders' => [$dir]]];
					}
				} else {
					$byYear = [];
					foreach ($this->photoYears($u, array_keys($pics)) as $f => $y) {
						$byYear[$y][$f] = true;
					}
					ksort($byYear);
					foreach ($byYear as $y => $ids) {
						$sub = [];
						if ($star === 'photoyearfolders' && ($nodes[$id]['depth'] ?? 9) + 1 < self::MAX_DEPTH) {
							foreach ($this->photoFolders($u, $ids, $top) as [$name, $dir]) {
								$sub[] = [$name, ['folders' => [$dir]]];
							}
						}
						$found[] = [(string)$y, ['years' => [(string)$y]], $sub];
					}
				}
			} elseif ($star === 'shops' || $star === 'suppliers') {
				$types = $star === 'shops' ? ['invoice'] : ['invoice', 'reminder', 'delivery'];
				$pick = array_filter($u, fn ($d) => in_array($d['doctype'], $types, true));
				$pick = array_diff_key($pick, $ownSet);
				if ($star === 'shops') {
					// not what another binder holds by its words, senders or folders. Tabs of the same binder do not count (1.3.6.11): an invoice
					// with a serial number is in "Warranty and manuals", too, and stays a purchase
					for ($top = $id; isset($nodes[$nodes[$top]['parent']]); $top = $nodes[$top]['parent']);
					$mine = $this->subtree($nodes, $top);
					foreach ($nodes as $oid => $o) {
						$own2 = $o['rules'];
						if (!in_array($oid, $mine, true) && ($own2['words'] !== [] || $own2['senders'] !== [] || $own2['folders'] !== [])) {
							$pick = array_diff_key($pick, $sets[$oid] ?? []);
						}
					}
				}
				foreach ($this->bySender($u, array_map(fn () => true, $pick), $uid) as $who) {
					$found[] = [$who, $star === 'shops' ? ['senders' => [$who], 'types' => ['invoice']] : ['senders' => [$who]]];
				}
			}
			if ($found === []) {
				continue;
			}
			// the node's own tabs go below each tab found (vehicle: workshop, tax … below each plate)
			$kids = array_values(array_filter(array_keys($nodes), fn ($k) => $nodes[$k]['parent'] === $id && !$meta[$k]['made']));
			rsort($kids);   // template order (ids count down)
			foreach ($found as $fd) {
				[$name, $rules] = $fd;
				$slug = preg_replace('/[^A-Za-z0-9-]+/', '_', $name);
				$sid = $add($id, $meta[$id]['key'] . '.star.' . $slug, $name, $rules, [], true);
				// a year's folders below it (1.2.7.30)
				foreach ($fd[2] ?? [] as [$subName, $subRules]) {
					$add($sid, $meta[$sid]['key'] . '.f.' . preg_replace('/[^A-Za-z0-9-]+/', '_', $subName), $subName, $subRules, [], true);
				}
				foreach ($kids as $k) {
					$this->copyBelow($nodes, $meta, $add, $k, $sid, $meta[$sid]['key']);
				}
			}
			foreach ($kids as $k) {
				foreach ($this->subtree($nodes, $k) as $gone) {
					unset($nodes[$gone], $meta[$gone]);
				}
			}
		}
		$fix();
		$sets = $this->evaluate($nodes, $u, []);
		$have = [];
		foreach ($this->nodes($uid) as $n) {
			$have[mb_strtolower(implode('/', $n['path']), 'UTF-8')] = true;
		}
		$kidsOf = [];
		foreach ($nodes as $n) {
			$kidsOf[$n['parent']][] = $n['id'];
		}
		$keyOf = [];
		foreach ($meta as $id => $m) {
			$keyOf[$id] = $m['key'];
		}
		$out = [];
		$walk = function (int $parent) use (&$walk, &$out, $kidsOf, $nodes, $meta, $sets, $have, $keyOf): void {
			$list = $kidsOf[$parent] ?? [];
			// alphabetical (1.2.7.10, Jo: the proposal as the template and the tree), the tabs made from the documents too
			usort($list, fn ($a, $b) => self::nameCmp($nodes[$a]['name'], $nodes[$b]['name']));
			foreach ($list as $id) {
				$n = $nodes[$id];
				$r = $n['rules'];
				unset($r['except']);
				$out[] = ['key' => $meta[$id]['key'], 'parent' => $parent === 0 ? null : $keyOf[$parent], 'name' => $n['name'], 'depth' => $n['depth'],
					'count' => count($sets[$id] ?? []), 'star' => $meta[$id]['made'],
					'exists' => isset($have[mb_strtolower(implode('/', $n['path']), 'UTF-8')]), 'rules' => $r, 'except' => $meta[$id]['except']];
				$walk($id);
			}
		};
		$walk(0);
		return $out;
	}

	/**
	 * The template's binders the account has already under their name in the other language get that name: they are the
	 * same ones ("exists"), and tabs still missing go below them (rule 5 of THE NAMES OF A CHANGED TEMPLATE).
	 */
	private function namesHad(string $uid, array $tnodes): array {
		$kids = [];
		foreach ($this->nodes($uid) as $n) {
			$kids[$n['parent']][] = $n;
		}
		if ($kids === []) {
			return $tnodes;
		}
		$walk = function (string $parent, int $mine, int $g) use (&$walk, &$tnodes, $kids): void {
			foreach ($tnodes as $i => $n) {
				if ((string)$n['parent'] !== $parent || $g > self::MAX_DEPTH) {
					continue;
				}
				$hit = null;
				foreach ($kids[$mine] ?? [] as $k) {
					if (mb_strtolower($k['name'], 'UTF-8') === mb_strtolower($n['name'], 'UTF-8')) {
						$hit = $k;   // the very name first
						break;
					}
					if ($hit === null && BinderTemplate::sameName($k['name'], $n['name'])) {
						$hit = $k;
					}
				}
				if ($hit !== null) {
					$tnodes[$i]['name'] = $hit['name'];
					$walk((string)$n['key'], $hit['id'], $g + 1);
				}
			}
		};
		$walk('', 0, 1);
		return $tnodes;
	}

	/** A template tab and those below it copied below a tab made from the documents. */
	private function copyBelow(array &$nodes, array &$meta, callable $add, int $from, int $to, string $toKey): void {
		$tail = $meta[$from]['key'];
		$tail = str_contains($tail, '.') ? substr($tail, (int)strrpos($tail, '.') + 1) : $tail;
		$id = $add($to, $toKey . '.' . $tail, $nodes[$from]['name'], $nodes[$from]['rules'], $meta[$from]['except']);
		$below = array_values(array_filter(array_keys($nodes), fn ($k) => $nodes[$k]['parent'] === $from && !$meta[$k]['made']));
		rsort($below);
		foreach ($below as $k) {
			$this->copyBelow($nodes, $meta, $add, $k, $id, $meta[$id]['key']);
		}
	}

	/**
	 * The years the photos among $ids were taken (the EXIF date Fundus keeps as "Aufnahme YYYY-MM-DD" in their text),
	 * else the year of the file (1.2.7.30). @return array<int,int> file id => year
	 */
	private function photoYears(array $u, array $ids): array {
		foreach ($this->monthsOf($ids) as $f => $ym) {
			if ($ym > 0) {
				$this->yearOf[$f] = intdiv($ym, 100);
				$this->monthOf[$f] = substr_replace((string)$ym, '-', 4, 0);
			}
		}
		$miss = array_values(array_filter($ids, fn ($f) => !isset($this->yearOf[$f])));
		foreach (array_chunk($miss, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'mtime', 'content', 'path')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, \OCP\DB\QueryBuilder\IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$c = $row['content'];
				if (is_resource($c)) {
					$c = stream_get_contents($c, 4000);
				}
				$taken = preg_match('/Aufnahme ((?:19|20)\d\d)-(\d\d)/', mb_substr((string)$c, 0, 4000, 'UTF-8'), $m);
				// none in the file itself (a video, a picture sent on): a date in its name, then the file's (as in docDates())
				$ym = $taken ? $m[1] . '-' . $m[2] : (self::nameDate((string)$row['path']) ?? date('Y-m', max(0, (int)$row['mtime'])));
				$y = (int)substr($ym, 0, 4);
				$this->yearOf[(int)$row['file_id']] = $y;
				$this->monthOf[(int)$row['file_id']] = $ym;
				if ($taken) {
					$this->takenOf[(int)$row['file_id']] = $m[1] . '-' . $m[2];
				}
			}
			$r->closeCursor();
		}
		$out = [];
		foreach ($ids as $f) {
			if (isset($this->yearOf[$f])) {
				$out[$f] = $this->yearOf[$f];
			}
		}
		return $out;
	}

	/**
	 * The folders the photos among $ids lie in (three photos at least), each with a name: its own, or – the same name
	 * twice – its path below the binder's folder. Photos right in the binder's own folders have none (1.2.7.30).
	 * @return list<array{0:string,1:string}>
	 */
	private function photoFolders(array $u, array $ids, array $top): array {
		$tops = array_map(fn ($x) => mb_strtolower(rtrim($x, '/'), 'UTF-8'), $top);
		$count = [];
		$dirs = [];
		foreach (array_keys($ids) as $f) {
			$dir = rtrim(str_replace('\\', '/', dirname('/' . ltrim($u[$f]['path'] ?? '', '/'))), '/');
			$lc = mb_strtolower($dir, 'UTF-8');
			if ($dir === '' || in_array($lc, $tops, true)) {
				continue;
			}
			$count[$lc] = ($count[$lc] ?? 0) + 1;
			$dirs[$lc] = $dir;
		}
		$names = [];
		foreach ($dirs as $lc => $dir) {
			if ($count[$lc] >= 3) {
				$names[mb_strtolower(basename($dir), 'UTF-8')][] = $dir;
			}
		}
		$out = [];
		foreach ($names as $same) {
			foreach ($same as $dir) {
				$name = basename($dir);
				if (count($same) > 1) {
					$name = ltrim($dir, '/');
					foreach ($top as $tp) {
						$tp = rtrim($tp, '/') . '/';
						if (str_starts_with(mb_strtolower($dir, 'UTF-8'), mb_strtolower($tp, 'UTF-8'))) {
							$name = substr($dir, strlen($tp));
						}
					}
				}
				$out[] = [mb_substr($name, 0, 200, 'UTF-8'), $dir];
			}
		}
		return $out;
	}

	/**
	 * The folders the clips among $ids lie in, each with a name: its own, or – the same name twice – its path below
	 * the clip folder. Clips right in the clip folder itself have no tab. @return list<array{0:string,1:string}>
	 */
	private function clipFolders(array $u, array $ids): array {
		$dirs = [];
		foreach (array_keys($ids) as $f) {
			if (empty($u[$f]['clip'])) {
				continue;
			}
			$dir = rtrim(str_replace('\\', '/', dirname('/' . ltrim($u[$f]['path'], '/'))), '/');
			if ($dir === '' || mb_strtolower($dir, 'UTF-8') === mb_strtolower(CollectService::BASE, 'UTF-8')) {
				continue;
			}
			$dirs[mb_strtolower($dir, 'UTF-8')] = $dir;
		}
		$names = [];
		foreach ($dirs as $dir) {
			$names[mb_strtolower(basename($dir), 'UTF-8')][] = $dir;
		}
		$out = [];
		foreach ($names as $same) {
			foreach ($same as $dir) {
				$base = rtrim(CollectService::BASE, '/') . '/';
				$name = count($same) > 1 ? (str_starts_with($dir, $base) ? substr($dir, strlen($base)) : ltrim($dir, '/')) : basename($dir);
				$out[] = [mb_substr($name, 0, 200, 'UTF-8'), $dir];
			}
		}
		return $out;
	}

	/** Number plates named in these entries ("Kennzeichen: B-XY123"), each in three at least. @return list<string> */
	private function plates(string $uid, array $ids): array {
		$count = [];
		foreach (array_chunk(array_keys($ids), 200) as $chunk) {
			foreach ($this->store->contents($chunk) as $f => $text) {
				$head = mb_substr((string)$text, 0, 6000, 'UTF-8');
				if (!preg_match_all('/(?:kennzeichen|kfz-kennz\w*|amtl\.?\s*kennz\w*)\s*:?\s*([A-ZÄÖÜ]{1,3})[\s-]+([A-Z]{1,2})[\s-]?(\d{1,4}[EH]?)\b/u', $head, $m, PREG_SET_ORDER)) {
					if (!preg_match_all('/(?:kennzeichen|kfz-kennz\w*|amtl\.?\s*kennz\w*)\s*:?\s*([A-ZÄÖÜ]{1,3})[\s-]+([A-Z]{1,2})[\s-]?(\d{1,4}[EH]?)\b/iu', $head, $m, PREG_SET_ORDER)) {
						continue;
					}
				}
				$seen = [];
				foreach ($m as $x) {
					$plate = mb_strtoupper($x[1] . '-' . $x[2] . $x[3], 'UTF-8');
					if (!isset($seen[$plate])) {
						$seen[$plate] = true;
						$count[$plate] = ($count[$plate] ?? 0) + 1;
					}
				}
			}
		}
		$out = array_keys(array_filter($count, fn ($n) => $n >= BinderTemplate::MIN_STAR));
		sort($out);
		return array_slice($out, 0, 20);
	}

	/** Senders with three entries at least among these. @return list<string> */
	private function bySender(array $u, array $ids, string $uid = ''): array {
		// 1.2.7.32 (Jo: tabs "Db", "Muster", "00EXAMPLECOMPANYNAME" under a binder): only papers of a known kind that is
		// written by someone (no manuals, no flight papers), only names that look like names, never the user's own
		$mine = [];
		try {
			$user = $uid === '' ? null : \OCP\Server::get(\OCP\IUserManager::class)->get($uid);
			foreach (preg_split('/[^\p{L}]+/u', mb_strtolower($user ? $user->getDisplayName() . ' ' . $uid : $uid, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $part) {
				if (mb_strlen($part, 'UTF-8') >= 3) {
					$mine[$part] = true;
				}
			}
		} catch (\Throwable $e) {
			// without the user's name
		}
		$count = [];
		$name = [];
		foreach (array_keys($ids) as $f) {
			$s = trim((string)($u[$f]['sender'] ?? ''));
			if (!self::senderLike($s, $mine) || in_array((string)($u[$f]['doctype'] ?? ''), ['', 'manual', 'flight'], true)) {
				continue;
			}
			$k = mb_strtolower($s, 'UTF-8');
			$count[$k] = ($count[$k] ?? 0) + 1;
			$name[$k] ??= $s;
		}
		arsort($count);
		$out = [];
		foreach ($count as $k => $n) {
			if ($n >= BinderTemplate::MIN_STAR) {
				$out[] = $name[$k];
			}
		}
		return array_slice($out, 0, 30);
	}

	/**
	 * Whether a recognised sender looks like a name to make a tab of (1.2.7.32): three letters at least, mostly letters,
	 * no runs of digits (securities numbers), no long word run together ("00EXAMPLECOMPANYNAME"), not the user's own.
	 */
	public static function senderLike(string $s, array $mine = []): bool {
		$letters = preg_match_all('/\p{L}/u', $s);
		$len = mb_strlen($s, 'UTF-8');
		if ($letters < 3 || $letters < 0.6 * $len || preg_match('/\d{3,}/', $s) || preg_match('/[\p{L}\p{N}]{19,}/u', $s)) {
			return false;
		}
		foreach (preg_split('/[^\p{L}]+/u', mb_strtolower($s, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $part) {
			if (isset($mine[$part])) {
				return false;
			}
		}
		return true;
	}

	/**
	 * The chosen part of the proposal made into the user's binders (a tab chosen brings its binder). Those already
	 * there (same way of names) are kept and filled below. @return how many were made
	 */
	public function adopt(string $uid, array $keys): int {
		return OneCommit::run($this->db, fn () => $this->adoptInOne($uid, $keys));
	}

	private function adoptInOne(string $uid, array $keys): int {
		$want = array_flip(array_map('strval', $keys));
		$list = $this->proposal($uid);
		$byKey = array_column($list, null, 'key');
		foreach (array_keys($want) as $k) {
			for ($p = $byKey[$k] ?? null; $p !== null && $p['parent'] !== null; $p = $byKey[$p['parent']] ?? null) {
				$want[$p['parent']] = true;
			}
		}
		$existing = [];
		foreach ($this->nodes($uid) as $n) {
			$existing[mb_strtolower(implode('/', $n['path']), 'UTF-8')] = $n['id'];
		}
		$pathOf = [];
		$idOf = [];
		$made = 0;
		$todo = [];
		foreach ($list as $p) {
			$pathOf[$p['key']] = ($p['parent'] !== null ? ($pathOf[$p['parent']] ?? '') . '/' : '') . $p['name'];
			if (!isset($want[$p['key']])) {
				continue;
			}
			$parentId = $p['parent'] === null ? 0 : ($idOf[$p['parent']] ?? null);
			if ($parentId === null) {
				continue;
			}
			$have = $existing[mb_strtolower($pathOf[$p['key']], 'UTF-8')] ?? null;
			if ($have !== null) {
				$idOf[$p['key']] = $have;
				continue;
			}
			$id = $this->add($uid, $parentId, $p['name']);
			$idOf[$p['key']] = $id;
			$made++;
			$this->set($uid, $id, null, $p['rules']);
			if ($p['except'] !== []) {
				$todo[$id] = $p['except'];
			}
		}
		// "not what lies in …": the template's keys → the binders made (or there already)
		foreach ($todo as $id => $keysEx) {
			$ids = array_values(array_filter(array_map(fn ($k) => $idOf[$k] ?? 0, $keysEx)));
			if ($ids !== []) {
				$r = $this->nodes($uid)[$id]['rules'];
				$r['except'] = $ids;
				$this->set($uid, $id, null, $r);
			}
		}
		return $made;
	}

	// ------------------------------------------------------------------ one document, by hand


	// ------------------------------------------------------------------ the proposal as a draft (1.2.7.6)

	/**
	 * The draft the user edits before taking it over (Jo: "make binders and tabs, put what is filed wrongly at the
	 * right place right away"): binders and tabs with their rules, keyed by text (the proposal's keys, "n1" … for new
	 * ones); documents moved or taken out by hand.
	 *   draft: list of {key, parent (key|null), name, rules {words, senders, folders, types, except (keys)}}
	 *   moves: list of {id (file), from (key), to (key | '' = taken out)} – in this order
	 * @return array{0:array<int,array>,1:array<string,int>,2:array<int,array<int,int>>} nodes as nodes() (negative ids),
	 *         key => id, the marks as handOf()
	 */
	private function draftNodes(array $draft, array $moves): array {
		$idOf = [];
		$next = -1;
		foreach (array_slice($draft, 0, 2000) as $d) {
			$k = (string)($d['key'] ?? '');
			if ($k !== '' && !isset($idOf[$k])) {
				$idOf[$k] = $next--;
			}
		}
		$nodes = [];
		foreach ($draft as $d) {
			$k = (string)($d['key'] ?? '');
			if (!isset($idOf[$k]) || isset($nodes[$idOf[$k]])) {
				continue;
			}
			$r = is_array($d['rules'] ?? null) ? $d['rules'] : [];
			$ex = array_values(array_filter(array_map(fn ($x) => $idOf[(string)$x] ?? 0, is_array($r['except'] ?? null) ? $r['except'] : [])));
			unset($r['except']);
			$rules = self::cleanRules($r);
			$rules['except'] = $ex;
			$id = $idOf[$k];
			$nodes[$id] = ['id' => $id, 'parent' => $idOf[(string)($d['parent'] ?? '')] ?? 0, 'name' => trim((string)($d['name'] ?? '')) ?: '…', 'rules' => $rules];
		}
		foreach (array_keys($nodes) as $id) {
			$path = [];
			for ($m = $nodes[$id], $g = 0; $m !== null && $g <= self::MAX_DEPTH + 2; $m = $nodes[$m['parent']] ?? null, $g++) {
				array_unshift($path, $m['name']);
			}
			$nodes[$id]['path'] = $path;
			$nodes[$id]['depth'] = count($path);
		}
		$top = function (int $id) use ($nodes): int {
			for ($g = 0; ($nodes[$id]['parent'] ?? 0) !== 0 && $g <= self::MAX_DEPTH + 2; $g++) {
				$id = $nodes[$id]['parent'];
			}
			return $id;
		};
		$hand = [];
		foreach (array_slice($moves, 0, 5000) as $mv) {
			$f = (int)($mv['id'] ?? 0);
			$from = $idOf[(string)($mv['from'] ?? '')] ?? 0;
			$to = $idOf[(string)($mv['to'] ?? '')] ?? 0;
			if ($f <= 0 || ($from === 0 && $to === 0)) {
				continue;
			}
			if ($from !== 0) {
				// moved into another binder: out of the whole old one; within the same binder: out of the old tab
				$out = $to !== 0 && isset($nodes[$from]) && isset($nodes[$to]) && $top($from) !== $top($to) ? $top($from) : $from;
				$hand[$f][$out] = -1;
			}
			if ($to !== 0) {
				$hand[$f][$to] = 1;
			}
		}
		return [$nodes, $idOf, $hand];
	}

	/**
	 * The draft measured on the user's documents, nothing kept: per key how many it holds and, for a node with tabs,
	 * how many of them lie in none of its tabs (loose). $want: a key whose documents are wanted (loose: only those in
	 * no tab; q: in name, folder or sender; at most 100, newest first) with what each of its own rules catches.
	 * $learn: a key – what the documents moved there by hand have in common (the question "From now on …?").
	 */
	public function draftEval(string $uid, array $draft, array $moves, string $want = '', bool $loose = false, string $q = '', int $offset = 0,
		string $learn = ''): array {
		[$nodes, $idOf, $hand] = $this->draftNodes($draft, $moves);
		$u = array_diff_key($this->lean($uid), $this->privateIds($uid));
		$hand = array_intersect_key($hand, $u);
		$sets = $this->evaluate($nodes, $u, $hand);
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n['id'];
		}
		$looseOf = function (int $id) use ($sets, $kids): array {
			$s = $sets[$id] ?? [];
			foreach ($kids[$id] ?? [] as $c) {
				$s = array_diff_key($s, $sets[$c] ?? []);
			}
			return $s;
		};
		$counts = [];
		$looseN = [];
		foreach ($idOf as $k => $id) {
			$counts[$k] = count($sets[$id] ?? []);
			if (isset($kids[$id])) {
				$looseN[$k] = count($looseOf($id));
			}
		}
		$out = ['counts' => $counts, 'loose' => $looseN];
		if ($want !== '' && isset($idOf[$want])) {
			$id = $idOf[$want];
			$set = $loose ? $looseOf($id) : ($sets[$id] ?? []);
			$out['docs'] = $this->docRows($u, array_keys($set), $q, $offset);
			// what each of its own rules catches among all documents (the rule that brings too much shows)
			$terms = [];
			$r = $nodes[$id]['rules'];
			foreach (['words', 'senders', 'folders'] as $k) {
				foreach ($r[$k] as $v) {
					$one = self::cleanRules([$k => [$v], 'types' => $r['types']]);
					$terms[] = ['kind' => $k, 'value' => $v, 'n' => count($this->open($one, $u))];
				}
			}
			usort($terms, fn ($a, $b) => $b['n'] <=> $a['n']);
			$out['terms'] = $terms;
		}
		if ($learn !== '' && isset($idOf[$learn])) {
			$id = $idOf[$learn];
			$put = array_keys(array_filter($hand, fn ($m) => ($m[$id] ?? 0) === 1));
			$best = $this->learnFrom($uid, $put, $nodes[$id]['rules'], null);
			$out['learn'] = $best === null ? null : ['key' => $learn, 'path' => implode(' › ', $nodes[$id]['path'])] + $best;
		}
		return $out;
	}

	/** The documents of a list as rows for the draft: newest first, filtered by q. @return array{total:int,items:list<array>} */
	private function docRows(array $u, array $ids, string $q, int $offset): array {
		$q = mb_strtolower(trim($q), 'UTF-8');
		$mt = [];
		$hits = [];
		foreach (array_chunk($ids, 500) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'mtime', 'title', 'path', 'mimetype')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$f = (int)$row['file_id'];
				if ($q !== '' && !str_contains(mb_strtolower($row['path'] . "\n" . $u[$f]['sender'] . "\n" . $u[$f]['note'], 'UTF-8'), $q)) {
					continue;
				}
				// a photo's own path and type: $u knows only its folder (lean())
				$mt[$f] = [(int)$row['mtime'], (string)($row['title'] ?? '')] + ($u[$f]['image'] ? [2 => (string)$row['path'], 3 => (string)$row['mimetype']] : []);
				$hits[] = $f;
			}
			$r->closeCursor();
		}
		$ids = $hits;
		usort($ids, fn ($a, $b) => ($mt[$b][0] ?? 0) <=> ($mt[$a][0] ?? 0) ?: $b <=> $a);
		$rules = DocRules::current();
		$items = [];
		foreach (array_slice($ids, max(0, $offset), 100) as $f) {
			$d = $u[$f];
			$d['path'] = $mt[$f][2] ?? $d['path'];
			$d['mime'] = $mt[$f][3] ?? $d['mime'];
			$type = '';
			if ($d['doctype'] !== '') {
				$l = DocRules::label($rules, 'types', $d['doctype']);
				$type = $l[1] ? $l[0] : $this->l->t($l[0]);
			}
			$name = basename($d['path']);
			$items[] = ['id' => $f, 'name' => $d['kind'] === MailService::KIND ? (($mt[$f][1] ?? '') ?: $name) : $name, 'path' => $d['path'],
				'type' => $type, 'sender' => $d['sender'] !== '' ? $d['sender'] : $d['note'], 'mtime' => $mt[$f][0] ?? 0, 'image' => $d['image'],
				'video' => str_starts_with($d['mime'], 'video/')];
		}
		return ['total' => count($ids), 'items' => $items];
	}

	/**
	 * The draft taken over: the chosen binders and tabs (a tab brings the binders above it; those there already –
	 * same way of names – are kept and filled below), their rules and "not what lies in …", then the documents moved
	 * or taken out by hand as marks. @return how many binders and tabs were made
	 */
	public function adoptDraft(string $uid, array $draft, array $moves, array $keys, bool $replace = false): int {
		return OneCommit::run($this->db, function () use ($uid, $draft, $moves, $keys, $replace) {
			// the whole filing made anew from the proposal (1.3.6.11, Jo): the old one goes in the same step in which the new one comes – with
			// "Reset filing" it was gone before the new one was to be seen. Nothing chosen: nothing is thrown away. test: server/binders.php, ui/binders_replace.js
			if ($replace) {
				if (array_intersect(array_map('strval', $keys), array_map(fn ($d) => (string)($d['key'] ?? ''), $draft)) === []) {
					throw new \InvalidArgumentException($this->l->t('Tick at least one binder or tab'));
				}
				$this->resetAllInOne($uid);
			}
			return $this->adoptDraftInOne($uid, $draft, $moves, $keys);
		});
	}

	private function adoptDraftInOne(string $uid, array $draft, array $moves, array $keys): int {
		$byKey = [];
		foreach ($draft as $d) {
			$byKey[(string)($d['key'] ?? '')] = $d;
		}
		$want = [];
		foreach (array_map('strval', $keys) as $k) {
			for ($p = $byKey[$k] ?? null, $g = 0; $p !== null && $g <= self::MAX_DEPTH + 2; $p = $byKey[(string)($p['parent'] ?? '')] ?? null, $g++) {
				$want[(string)$p['key']] = true;
			}
		}
		$existing = [];
		foreach ($this->nodes($uid) as $n) {
			$existing[mb_strtolower(implode('/', $n['path']), 'UTF-8')] = $n['id'];
		}
		$pathOf = [];
		$realOf = [];
		$made = 0;
		$todo = [];
		// parents before their tabs: in the draft's order, a node waits until its parent is there
		$left = array_values(array_filter($draft, fn ($d) => isset($want[(string)($d['key'] ?? '')])));
		for ($round = 0; $left !== [] && $round <= self::MAX_DEPTH + 2; $round++) {
			$later = [];
			foreach ($left as $d) {
				$k = (string)$d['key'];
				$pk = (string)($d['parent'] ?? '');
				if ($pk !== '' && !isset($realOf[$pk])) {
					$later[] = $d;
					continue;
				}
				$name = trim(preg_replace('/\s+/u', ' ', (string)($d['name'] ?? '')) ?? '');
				if ($name === '') {
					continue;
				}
				$pathOf[$k] = ($pk !== '' ? $pathOf[$pk] . '/' : '') . $name;
				$have = $existing[mb_strtolower($pathOf[$k], 'UTF-8')] ?? null;
				if ($have !== null) {
					$realOf[$k] = $have;
					continue;
				}
				$id = $this->add($uid, $pk === '' ? 0 : $realOf[$pk], $name);
				$realOf[$k] = $id;
				$made++;
				$r = is_array($d['rules'] ?? null) ? $d['rules'] : [];
				$ex = is_array($r['except'] ?? null) ? $r['except'] : [];
				unset($r['except']);
				$this->set($uid, $id, null, $r);
				if ($ex !== []) {
					$todo[$id] = $ex;
				}
			}
			$left = $later;
		}
		// "not what lies in" a binder not taken over now but there already (same way of names)
		$fullPath = function (string $k) use ($byKey): string {
			$parts = [];
			for ($p = $byKey[$k] ?? null, $g = 0; $p !== null && $g <= self::MAX_DEPTH + 2; $p = $byKey[(string)($p['parent'] ?? '')] ?? null, $g++) {
				array_unshift($parts, trim(preg_replace('/\s+/u', ' ', (string)($p['name'] ?? '')) ?? ''));
			}
			return mb_strtolower(implode('/', $parts), 'UTF-8');
		};
		foreach ($todo as $id => $exKeys) {
			$ids = array_values(array_filter(array_map(fn ($k) => $realOf[(string)$k] ?? $existing[$fullPath((string)$k)] ?? 0, $exKeys)));
			if ($ids !== []) {
				$r = $this->nodes($uid)[$id]['rules'];
				$r['except'] = $ids;
				$this->set($uid, $id, null, $r);
			}
		}
		// the documents moved by hand: the draft's marks on the binders made (or there already)
		[, $idOf, $hand] = $this->draftNodes($draft, $moves);
		$keyOf = array_flip($idOf);
		$mine = $hand === [] ? [] : array_filter($this->universe($uid, array_keys($hand)), fn ($d) => $d['owner'] === $uid);   // the user's own documents only
		foreach ($hand as $f => $marks) {
			if (!isset($mine[$f])) {
				continue;   // not the user's own
			}
			foreach ($marks as $nid => $mode) {
				$real = $realOf[$keyOf[$nid] ?? ''] ?? 0;
				if ($real > 0) {
					$this->unmark($uid, $f, $real);
					$this->mark($uid, $f, $real, $mode);
				}
			}
		}
		unset($this->nodesOf[$uid], $this->setsOf[$uid]);
		return $made;
	}

	/** The entry's path as the user sees it, or an error when the user may not see it. */
	private function seen(string $uid, int $id): string {
		$d = $this->store->docs([$id])[$id] ?? null;
		if ($d !== null && (string)$d['owner'] === $uid) {
			return (string)$d['path'];
		}
		// shared with the user, or not in the index yet (just collected): Nextcloud decides
		try {
			$nodes = $this->root->getUserFolder($uid)->getById($id);
		} catch (\Throwable $e) {
			$nodes = [];
		}
		if ($nodes === []) {
			throw new \InvalidArgumentException($this->l->t('The file was not found.'));
		}
		$p = $nodes[0]->getPath();
		$pre = '/' . $uid . '/files';
		return str_starts_with($p, $pre) ? substr($p, strlen($pre)) : $p;
	}

	/** For the properties dialog: where the entry stands and the tree to choose from. */
	public function forDoc(string $uid, int $id): array {
		$path = $this->seen($uid, $id);
		return ['places' => $this->reasons($uid, $id, $path, $this->placesOf($uid, [$id], [$id => $path])[$id] ?? []), 'nodes' => $this->pickTree($uid), 'recent' => $this->recent($uid)];
	}

	// ------------------------------------------------------------------ filing several at once (1.2.7.3)

	/** @var array<string,list<int>> without Nextcloud's settings (tests): the recently used nodes */
	private array $recentMem = [];

	private function config(): ?\OCP\IConfig {
		try {
			return \OCP\Server::get(\OCP\IConfig::class);
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** The nodes filed into lately, newest first (binders and tabs; the pickers show them first). @return list<int> */
	public function recent(string $uid): array {
		$c = $this->config();
		$list = $c ? json_decode((string)$c->getUserValue($uid, 'fundus', 'binder_recent', '[]'), true) : ($this->recentMem[$uid] ?? []);
		$nodes = $this->nodes($uid);
		return array_values(array_filter(array_map('intval', is_array($list) ? $list : []), fn ($id) => isset($nodes[$id])));
	}

	private function touchRecent(string $uid, int $id): void {
		$nodes = $this->nodes($uid);
		$ids = [];
		for ($n = $nodes[$id] ?? null, $g = 0; $n !== null && $g <= self::MAX_DEPTH; $n = $nodes[$n['parent']] ?? null, $g++) {
			$ids[] = $n['id'];   // the tab and the binders above it
		}
		$list = array_slice(array_values(array_unique(array_merge($ids, $this->recent($uid)))), 0, 40);
		$c = $this->config();
		if ($c) {
			$c->setUserValue($uid, 'fundus', 'binder_recent', json_encode($list));
		} else {
			$this->recentMem[$uid] = $list;
		}
	}

	/**
	 * The node to file into: a binder (by id, or by name – made when new) and below it a tab by its way of names
	 * ("B-XY123 › Werkstatt" – the missing ones are made). @return int its id
	 */
	public function target(string $uid, int $binder, string $binderName, string $tabPath): int {
		$nodes = $this->nodes($uid);
		$low = fn (string $x) => mb_strtolower(trim($x), 'UTF-8');
		if ($binder === 0) {
			$name = trim(preg_replace('/\s+/u', ' ', $binderName) ?? '');
			if ($name === '') {
				throw new \InvalidArgumentException($this->l->t('Please choose a filing binder.'));
			}
			foreach ($nodes as $n) {
				if ($n['parent'] === 0 && $low($n['name']) === $low($name)) {
					$binder = $n['id'];
					break;
				}
			}
			if ($binder === 0) {
				$binder = $this->add($uid, 0, $name);
			}
		} else {
			$this->own($uid, $binder);
		}
		// a tab that made itself, by its way: that one – no second one of the same name beside it (1.3.6.15)
		$want = array_values(array_filter(array_map($low, preg_split('/\s*(?:›|>|\/)\s*/u', $tabPath) ?: []), fn ($x) => $x !== ''));
		$real = $this->nodes($uid);
		if ($want !== [] && !array_filter($real, fn ($n) => array_map($low, $n['path']) === array_merge([$low($real[$binder]['name'])], $want))) {
			foreach ($this->pickTree($uid, true) as $n) {
				if ($n['id'] < 0 && array_map($low, explode(' › ', $n['path'])) === array_merge([$low($real[$binder]['name'])], $want)) {
					return $n['id'];
				}
			}
		}
		$at = $binder;
		foreach (array_filter(array_map('trim', preg_split('/\s*(?:›|>|\/)\s*/u', $tabPath) ?: []), fn ($x) => $x !== '') as $part) {   // commits: a new tab, one or two
			$found = 0;
			foreach ($this->nodes($uid) as $n) {
				if ($n['parent'] === $at && $low($n['name']) === $low($part)) {
					$found = $n['id'];
					break;
				}
			}
			$at = $found !== 0 ? $found : $this->add($uid, $at, $part);
		}
		return $at;
	}

	/**
	 * The documents in a folder of the user's (with its subfolders or not) – what "File …" takes – and where they
	 * stand already: [ids, count, placed (how many have a place), by (binder name => how many)].
	 */
	public function folderDocs(string $uid, string $folder, bool $sub): array {
		$folder = '/' . trim(str_replace('\\', '/', $folder), '/');
		$low = mb_strtolower(rtrim($folder, '/'), 'UTF-8');
		$ids = [];
		$tree = $this->store->tree();
		// its branch of the folder tree alone (1.3.5.7), until that is there all entries
		$parts = $tree->ready($uid, $this->docCount($uid)[0]) ? array_chunk(array_keys($tree->inDirs($tree->branch($uid, $low, $sub), [DirTree::DOC, DirTree::PICTURE])), self::PART) : [null];
		foreach ($parts as $part) {
			foreach ($part === null ? $this->universe($uid) : $this->entries($uid, $part, false) as $f => $d) {
				if (isset($d['closed']) || (!self::inboxish($d) && $d['kind'] !== '')) {
					continue;   // documents: no clips of the web, no code
				}
				$p = mb_strtolower($d['path'], 'UTF-8');
				$dir = mb_substr($p, 0, max(0, (int)mb_strrpos($p, '/')), 'UTF-8');
				if ($low === '' ? ($sub || $dir === '') : ($dir === $low || ($sub && str_starts_with($dir, $low . '/')))) {
					$ids[] = $f;
				}
			}
		}
		$by = [];
		$placed = 0;
		foreach (array_chunk($ids, 500) as $chunk) {
			foreach ($this->placesOf($uid, $chunk) as $list) {
				$placed++;
				$tops = [];
				foreach ($list as $pl) {
					$tops[explode(' › ', $pl['path'])[0]] = true;
				}
				foreach (array_keys($tops) as $t) {
					$by[$t] = ($by[$t] ?? 0) + 1;
				}
			}
		}
		arsort($by);
		return ['ids' => $ids, 'count' => count($ids), 'placed' => $placed, 'by' => $by, 'folder' => $folder];
	}

	/**
	 * Several documents into one node, by hand. move: out of the places they had (not those on the way to the new
	 * one). folderRule: the folder becomes a rule of the node (documents to come follow) – then no marks by hand.
	 * @return array{n:int, node:int, path:string, learn:?array}
	 */
	public function placeMany(string $uid, array $ids, int $node, bool $move, string $folderRule = ''): array {
		return OneCommit::run($this->db, fn () => $this->placeManyInOne($uid, $ids, $node, $move, $folderRule));
	}

	private function placeManyInOne(string $uid, array $ids, int $node, bool $move, string $folderRule = '', bool $ask = true): array {
		$ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
		foreach ($node < 0 ? $ids : [] as $id) {
			$this->notPrivate($uid, $this->seen($uid, $id), $id);
		}
		$node = $this->byTab($uid, $ids, $node);
		$this->own($uid, $node);
		$paths = [];
		foreach ($ids as $id) {
			$paths[$id] = $this->seen($uid, $id);
			$this->notPrivate($uid, $paths[$id], $id);
		}
		$nodes = $this->nodes($uid);
		$way = [];
		for ($n = $nodes[$node] ?? null, $g = 0; $n !== null && $g <= self::MAX_DEPTH; $n = $nodes[$n['parent']] ?? null, $g++) {
			$way[$n['id']] = true;
		}
		if ($move && $ids !== []) {
			$u = $this->universe($uid, $ids, $paths);
			$sets = $this->evaluate($nodes, $u, []);   // by the rules alone
			foreach ($this->placesOf($uid, $ids, $paths) as $f => $list) {
				foreach ($list as $pl) {
					if (isset($way[$pl['id']]) || in_array($node, $this->subtree($nodes, $pl['id']), true)) {
						continue;
					}
					// out of the place and the binders above it that are not on the way to the new one
					for ($m = $nodes[$pl['id']] ?? null, $g = 0; $m !== null && !isset($way[$m['id']]) && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
						foreach ($this->subtree($nodes, $m['id']) as $sub) {
							if ($sub !== $m['id']) {
								$this->unmarkIf($uid, $f, $sub, 1);
							}
						}
						$this->unmark($uid, $f, $m['id']);
						if (isset($sets[$m['id']][$f])) {
							$this->mark($uid, $f, $m['id'], -1);
						}
					}
				}
			}
		}
		if ($folderRule !== '') {
			$r = $nodes[$node]['rules'];
			$r['folders'][] = $folderRule;
			$this->set($uid, $node, null, $r);
			foreach ($ids as $f) {
				$this->unmarkIf($uid, $f, $node, -1);   // taken out before: in again
			}
		} else {
			foreach ($ids as $f) {
				$this->unmark($uid, $f, $node);
				$this->mark($uid, $f, $node, 1);
			}
		}
		$this->touchRecent($uid, $node);
		return ['n' => count($ids), 'node' => $node, 'path' => implode(' › ', $this->nodes($uid)[$node]['path']),
			'learn' => $folderRule === '' && $ask ? $this->learn($uid, $node) : null];
	}

	// ------------------------------------------------------------------ learning from filing by hand (1.2.7.3, A)

	/**
	 * What the documents put into a node by hand have in common, as a rule to propose: the same sender (mail
	 * address or domain, or name), the same number ("B-XY123", a customer number), the same folder – found in three
	 * of them at least and in most of them, not yet a rule of the node, not declined. The one that would bring the
	 * fewest others wins (the most telling); all of the same document type: that type too.
	 * @return array{node:int, path:string, kind:string, value:string, types:list<string>, key:string, more:int}|null
	 */
	public function learn(string $uid, int $node): ?array {
		$nodes = $this->nodes($uid);
		if (!isset($nodes[$node]) || $this->declined($uid, $node, '*')) {
			return null;
		}
		$hand = [];
		foreach ($this->handOf($uid) as $f => $marks) {
			if (($marks[$node] ?? 0) === 1) {
				$hand[] = $f;
			}
		}
		$best = $this->learnFrom($uid, $hand, $nodes[$node]['rules'], $node);
		return $best === null ? null : ['node' => $node, 'path' => implode(' › ', $nodes[$node]['path'])] + $best;
	}

	/**
	 * What these documents put somewhere by hand have in common that would make a rule (1.2.7.3; for the draft too,
	 * 1.2.7.6): a sender's address or domain, a sender, a number, a folder – shared by 80 % of them and catching the
	 * fewest others. $node: the binder whose "no" answers count (null: none). @return [kind, value, types, key, more]|null
	 */
	private function learnFrom(string $uid, array $hand, array $rules, ?int $node): ?array {
		if (count($hand) < BinderTemplate::MIN_STAR) {
			return null;
		}
		$need = max(BinderTemplate::MIN_STAR, (int)ceil(count($hand) * 0.8));
		$u = $this->universe($uid, $hand);
		$heads = $this->store->heads($hand, 3000, false);
		$cand = [];   // key => [kind, value, docs]
		$add = function (string $kind, string $value, int $f) use (&$cand): void {
			$k = $kind . ':' . mb_strtolower($value, 'UTF-8');
			$cand[$k] ??= [$kind, $value, []];
			$cand[$k][2][$f] = true;
		};
		foreach ($hand as $f) {
			$d = $u[$f] ?? null;
			if ($d === null) {
				continue;
			}
			$head = (string)($heads[$f] ?? '');
			// the sender's mail address (a mail's "From:", the letterhead's first address) and its domain
			$from = '';
			if ($d['kind'] === MailService::KIND && preg_match('/(?:^|\n)From: [^\n]*?([\w.%+-]+@[\w.-]+\.[a-z]{2,})/iu', $head, $m)) {
				$from = $m[1];
			} elseif (preg_match('/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/iu', mb_substr($head, 0, 1500, 'UTF-8'), $m)) {
				$from = $m[0];
			}
			if ($from !== '') {
				$add('senders', mb_strtolower($from, 'UTF-8'), $f);
				$add('senders', '@' . mb_strtolower(substr($from, strpos($from, '@') + 1), 'UTF-8'), $f);
			}
			if (trim($d['sender']) !== '') {
				$add('senders', trim($d['sender']), $f);
			}
			// numbers with letters and digits ("B-XY123", "KD-4711-22"), once per document
			if (preg_match_all('/(?<![\p{L}\p{N}])(?=[\p{L}\p{N}-]*\d)(?=[\p{L}\p{N}-]*\p{L})[\p{L}\p{N}][\p{L}\p{N}-]{3,18}[\p{N}\p{L}](?![\p{L}\p{N}])/u', $head, $mm)) {
				foreach (array_unique($mm[0]) as $num) {
					if (preg_match('/^\d{1,2}[a-z]{1,2}$|^\d{4}-\d{2}(-\d{2})?$/i', $num)) {
						continue;   // "12ab", a date
					}
					$add('words', $num, $f);
				}
			}
			$dir = mb_substr($d['path'], 0, max(0, (int)mb_strrpos($d['path'], '/')), 'UTF-8');
			if ($dir !== '') {
				$add('folders', $dir, $f);
			}
		}
		$have = [];
		foreach (['senders', 'words', 'folders'] as $k) {
			foreach ($rules[$k] as $v) {
				$have[$k . ':' . mb_strtolower($v, 'UTF-8')] = true;
			}
		}
		$best = null;
		foreach ($cand as $key => [$kind, $value, $docs]) {   // commits: caught() only reads
			if (count($docs) < $need || isset($have[$key]) || ($node !== null && $this->declined($uid, $node, $key))) {
				continue;
			}
			$test = self::cleanRules([$kind => [$value]]);
			$hits = $this->caught($uid, $test);
			$more = count(array_diff_key($hits, array_flip($hand)));
			$score = [$more, $kind === 'folders' ? 1 : 0, -count($docs)];
			if ($best === null || $score < $best['score']) {
				$best = ['score' => $score, 'kind' => $kind, 'value' => $value, 'key' => $key, 'more' => $more];
			}
		}
		if ($best === null) {
			return null;
		}
		$types = array_values(array_unique(array_filter(array_map(fn ($f) => $u[$f]['doctype'] ?? '', $hand))));
		return ['kind' => $best['kind'], 'value' => $best['value'],
			'types' => count($types) === 1 && count(array_filter($hand, fn ($f) => ($u[$f]['doctype'] ?? '') === $types[0])) === count($hand) ? $types : [],
			'key' => $best['key'], 'more' => $best['more']];
	}

	private function declinedList(string $uid): array {
		$c = $this->config();
		$v = $c ? json_decode((string)$c->getUserValue($uid, 'fundus', 'binder_declined', '{}'), true) : ($this->recentMem['declined:' . $uid] ?? []);
		return is_array($v) ? $v : [];
	}

	private function declined(string $uid, int $node, string $key): bool {
		$d = $this->declinedList($uid)[(string)$node] ?? [];
		return in_array('*', $d, true) || in_array($key, $d, true);
	}

	/** The answer to a proposal: yes – the rule joins the node's; no – not asked again; never – nothing for this node. */
	public function answerLearn(string $uid, int $node, string $answer, string $kind, string $value, array $types, string $key): array {
		$this->own($uid, $node);
		if ($answer === 'yes') {
			if (!in_array($kind, ['senders', 'words', 'folders'], true) || trim($value) === '') {
				throw new \InvalidArgumentException('kind');
			}
			$r = $this->nodes($uid)[$node]['rules'];
			$r[$kind][] = $value;
			if ($types !== [] && $r['types'] === []) {
				$r['types'] = $types;
			}
			$this->set($uid, $node, null, $r);
		} else {
			$list = $this->declinedList($uid);
			$list[(string)$node] = array_values(array_unique(array_merge($list[(string)$node] ?? [], [$answer === 'never' ? '*' : $key])));
			$c = $this->config();
			if ($c) {
				$c->setUserValue($uid, 'fundus', 'binder_declined', json_encode($list));
			} else {
				$this->recentMem['declined:' . $uid] = $list;
			}
		}
		return ['ok' => true, 'nodes' => $this->tree($uid)];
	}

	/**
	 * Put into a binder (on true) or taken out of it (false): by hand, so it stays when the rules change. Taken out
	 * of a place it stood in by its rules: marked as out; put there by hand only: the mark goes.
	 */
	public function place(string $uid, int $id, int $binder, bool $on, int $from = 0): array {
		// an automatic tab (1.2.7.46) is filled by Fundus: by hand it stands for the binder it belongs to
		$path = $this->seen($uid, $id);
		$this->notPrivate($uid, $path, $id);
		$from = $this->realOf($uid, $from);
		$binder = $on ? $this->byTab($uid, [$id], $binder) : $this->realOf($uid, $binder);
		$this->own($uid, $binder);
		if ($from !== 0 && $from !== $binder) {
			$this->own($uid, $from);
			$this->takeOut($uid, $id, $from, $path);   // moved: out of the one, into the other
		}
		$learn = null;
		if ($on) {
			$this->unmark($uid, $id, $binder);
			$this->mark($uid, $id, $binder, 1);
			$this->touchRecent($uid, $binder);
			$learn = $this->learn($uid, $binder);
		} else {
			$this->takeOut($uid, $id, $binder, $path);
		}
		return $this->forDoc($uid, $id) + ['learn' => $learn];
	}

	/**
	 * Out of a binder and its tabs: what was put there by hand goes; if its rules would still hold it there or in a
	 * tab below, it is marked as taken out.
	 */
	private function takeOut(string $uid, int $id, int $binder, string $path): void {
		$nodes = $this->nodes($uid);
		$sub = $this->subtree($nodes, $binder);
		$sets = $this->evaluate($nodes, $this->facts($uid, [$id], [$id => $path]), []);
		$auto = isset($sets[$binder][$id]);
		OneCommit::run($this->db, function () use ($uid, $id, $binder, $sub, $auto): void {
			foreach ($sub as $n) {
				if ($n !== $binder) {
					$this->unmarkIf($uid, $id, $n, 1);
				}
			}
			$this->unmark($uid, $id, $binder);
			if ($auto) {
				$this->mark($uid, $id, $binder, -1);
			}
		});
	}

	/** A node and all below it. @return list<int> */
	private function subtree(array $nodes, int $id): array {
		$out = [$id];
		for ($i = 0; $i < count($out); $i++) {
			foreach ($nodes as $n) {
				if ($n['parent'] === $out[$i]) {
					$out[] = $n['id'];
				}
			}
		}
		return $out;
	}

	private function unmarkIf(string $uid, int $id, int $binder, int $mode): void {
		unset($this->setsOf[$uid]);   // by hand: worked out anew
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_binder_doc')
			->where($qb->expr()->eq('binder_id', $qb->createNamedParameter($binder, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->eq('mode', $qb->createNamedParameter($mode, IQueryBuilder::PARAM_INT)))->executeStatement();
	}

	private function unmark(string $uid, int $id, int $binder): void {
		unset($this->setsOf[$uid]);   // by hand: worked out anew
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_binder_doc')
			->where($qb->expr()->eq('binder_id', $qb->createNamedParameter($binder, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
	}

	private function mark(string $uid, int $id, int $binder, int $mode): void {
		unset($this->setsOf[$uid]);   // by hand: worked out anew
		// there already: filed in two windows in the same moment (1.2.7.100)
		$this->db->insertIgnoreConflict('fundus_binder_doc', ['binder_id' => $binder, 'file_id' => $id, 'uid' => $uid, 'mode' => $mode]);
	}
}
