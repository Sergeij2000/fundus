<?php
declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\IDBConnection;

/**
 * "Private", the filing binder that Fundus brings along (1.3.5.11, Jo: "a fixed folder /Private that serves as the mount point for
 * the folders entered in the private area"). Before (1.3.5.10) each private folder had a choice of one's own binders beside it –
 * "on reflection too complicated".
 *
 * The rules:
 *  1. Every private folder is a tab of it, with a tab for each folder below, down to any depth, and all kinds of files (also music,
 *     archives, code). Nothing about it can be set: no rules, not renamed, moved or removed, nothing filed into it by hand.
 *  2. It is there only while the private area is on and unlocked on this device. Locked, it and its tabs do not exist – no name, no
 *     number, not by their ids either.
 *  3. What lies in a private folder stands in it and nowhere else: in no other binder, by no rule and not by hand, not in the inbox
 *     (BinderService::withoutClosed()), and not in the ordinary list and search either (PrivacyService::hider()). To search in it,
 *     one searches in the binder. Single files marked private are not meant: they stay where they are, shown while unlocked.
 *  4. No password: the private area is off, private folders are folders like all others.
 *  5. Private folders inside one another: the outer one is the tab. Two of the same name: the folder above in brackets. A folder
 *     that is itself called "Privat" or "Private" is no tab: what it holds stands in the binder itself ("Private › Private" said nothing).
 *  6. It is worked out when asked for, from the folder tree (DirTree), and kept in no cache of the server or the browser.
 * Tests: tests/server/private_binder.php, tests/ui/private_binder.js, tests/ui/nc_private_binder.js.
 */
class PrivateBinder {
	/** Its own id and those of its tabs lie below all others: automatic tabs end at -2^30 (BinderService::autoId). */
	private const ROOT = -2147483648;

	/** @var array<string,?array> per user, for this request */
	private array $mem = [];

	public function __construct(
		private PrivacyService $privacy,
		private IndexStore $store,
		private IDBConnection $db,
		private \OCP\IL10N $l,
	) {
	}

	public static function owns(int $id): bool {
		return $id <= self::ROOT;
	}

	public function name(): string {
		return $this->l->t('Private');
	}

	/** Rule 2 – and only with folders to show. */
	public function there(string $uid): bool {
		return $this->privacy->on($uid) && $this->privacy->open($uid) && $this->privacy->folders($uid) !== [];
	}

	/** Does the path lie in a private folder, the area being on (locked or not)? A mail's "path" is none (its id says so). */
	public function holds(string $uid, string $path, int $id = 0): bool {
		return $id < MailService::BASE && $this->privacy->on($uid) && $this->privacy->inFolders($uid, $path);
	}

	/** @return array{id:int,name:string}|null for the app, right after unlocking */
	public function root(string $uid): ?array {
		return $this->there($uid) ? ['id' => self::ROOT, 'name' => $this->name()] : null;
	}

	/** The private folders with the names of their tabs, '' for the binder itself (rule 5). @return array<string,string> folder => name */
	private function mounts(string $uid): array {
		$all = $this->privacy->folders($uid);
		$top = array_filter($all, fn ($f) => !array_filter($all, fn ($o) => $o !== $f && str_starts_with($f, $o . '/')));
		$same = array_count_values(array_map(fn ($f) => mb_strtolower(basename($f), 'UTF-8'), $top));
		$out = [];
		foreach ($top as $f) {
			if (in_array(mb_strtolower(basename($f), 'UTF-8'), ['privat', 'private'], true)) {
				$out[$f] = '';
				continue;
			}
			$up = trim(dirname($f), '/');
			$out[$f] = basename($f) . ($same[mb_strtolower(basename($f), 'UTF-8')] > 1 && $up !== '' ? ' (' . str_replace('/', ' – ', $up) . ')' : '');
		}
		return $out;
	}

	private static function idOf(string $folder): int {
		return self::ROOT - 1 - (int)hexdec(substr(md5($folder), 0, 12));
	}

	/** Where a file stands: the tab's id and its way. @return array{id:int,path:string}|null */
	public function placeOf(string $uid, string $path): ?array {
		if (!$this->there($uid)) {
			return null;
		}
		foreach ($this->mounts($uid) as $f => $name) {
			if (str_starts_with($path, $f . '/')) {
				$dir = dirname($path);
				return ['id' => $dir === $f && $name === '' ? self::ROOT : self::idOf($dir),
					'path' => implode(' › ', array_filter(array_merge([$this->name(), $name], explode('/', substr($dir, strlen($f)))), fn ($x) => $x !== ''))];
			}
		}
		return null;
	}

	/** Its tabs and their files. null: rule 2. @return array{nodes:array<int,array>,kids:array<int,list<int>>,own:array<int,array<int,true>>}|null */
	private function tree(string $uid): ?array {
		if (!$this->there($uid)) {
			return null;
		}
		if (isset($this->mem[$uid])) {
			return $this->mem[$uid];
		}
		$nodes = [self::ROOT => ['id' => self::ROOT, 'parent' => 0, 'name' => $this->name(), 'path' => [$this->name()]]];
		$own = [];
		foreach ($this->mounts($uid) as $f => $name) {
			$idOf = fn (string $dir): int => $dir === $f && $name === '' ? self::ROOT : self::idOf($dir);
			if ($name !== '') {
				$nodes[$idOf($f)] = ['id' => $idOf($f), 'parent' => self::ROOT, 'name' => $name, 'path' => [$this->name(), $name]];
			}
			foreach ($this->files($uid, $f) as $id => $dir) {
				$own[$idOf($dir)][$id] = true;
				$miss = [];
				for ($d = $dir; $d !== $f && !isset($nodes[$idOf($d)]); $d = dirname($d)) {
					$miss[] = $d;
				}
				foreach (array_reverse($miss) as $d) {
					$up = $idOf(dirname($d));
					$nodes[$idOf($d)] = ['id' => $idOf($d), 'parent' => $up, 'name' => basename($d), 'path' => array_merge($nodes[$up]['path'], [basename($d)])];
				}
			}
		}
		uasort($nodes, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n['id'];
		}
		return $this->mem[$uid] = ['nodes' => $nodes, 'kids' => $kids, 'own' => $own];
	}

	/** All files below a private folder with the folder they lie in; the folders' own entries are not files. @return array<int,string> */
	private function files(string $uid, string $folder): array {
		$out = [];
		$tree = $this->store->tree();
		if ($tree->filled()) {
			$rows = $tree->rows($uid, array_keys($tree->inDirs($tree->branch($uid, $folder), [DirTree::DOC, DirTree::PICTURE, DirTree::CLIP, DirTree::OTHER])));
			$paths = $tree->pathsOf(array_values(array_unique(array_column($rows, 'dir'))));
			$other = array_keys(array_filter($rows, fn ($r) => $r['what'] === DirTree::OTHER));
			$dirs = $this->store->foldersAmong($other);
			foreach ($rows as $id => $r) {
				$dir = $paths[$r['dir']] ?? '';
				// the tree does not tell case apart, a private folder does (as Nextcloud); a mail account may be called like a folder
				if ($id < MailService::BASE && !isset($dirs[$id]) && ($dir === $folder || str_starts_with($dir, $folder . '/'))) {
					$out[$id] = $dir;
				}
			}
			return $out;
		}
		// the tree still being filled: from the entries themselves
		$r = $this->db->executeQuery('SELECT file_id, path FROM *PREFIX*fundus_docs WHERE owner = ? AND path LIKE ? AND file_id < ? AND mimetype <> ?',
			[$uid, $this->db->escapeLikeParameter($folder) . '/%', MailService::BASE, Indexer::DIR_MIME]);
		while (($row = $r->fetch()) !== false) {
			if (str_starts_with((string)$row['path'], $folder . '/')) {
				$out[(int)$row['file_id']] = dirname((string)$row['path']);
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** What a tab holds, with all below it or ($loose) what lies in it itself. @return array<int,true> */
	private function filesOf(array $t, int $id, bool $loose): array {
		$out = $t['own'][$id] ?? [];
		foreach ($loose ? [] : ($t['kids'][$id] ?? []) as $c) {
			$out += $this->filesOf($t, $c, false);
		}
		return $out;
	}

	/** Its card at the top of the filing. */
	public function card(string $uid): ?array {
		$t = $this->tree($uid);
		return $t === null ? null : ['id' => self::ROOT, 'name' => $this->name(), 'count' => count($this->filesOf($t, self::ROOT, false)), 'tabs' => true, 'priv' => true];
	}

	/** As BinderService::browse(). @throws \InvalidArgumentException not there (or locked) */
	public function browse(string $uid, int $id): array {
		$t = $this->tree($uid);
		if ($t === null || !isset($t['nodes'][$id])) {
			throw new \InvalidArgumentException('id');
		}
		$path = [];
		for ($n = $t['nodes'][$id]; $n !== null; $n = $t['nodes'][$n['parent']] ?? null) {
			array_unshift($path, ['id' => $n['id'], 'name' => $n['name']]);
		}
		$kids = array_map(fn ($c) => ['id' => $c, 'name' => $t['nodes'][$c]['name'], 'count' => count($this->filesOf($t, $c, false)), 'tabs' => isset($t['kids'][$c]), 'priv' => true], $t['kids'][$id] ?? []);
		return ['path' => $path, 'kids' => $kids, 'count' => count($this->filesOf($t, $id, false)), 'loose' => count($t['own'][$id] ?? []), 'inbox' => null, 'priv' => true];
	}

	/** Is this the binder, or a tab of it, by id ("#-2147483648") or by its way ("Private/Trips")? null: no. */
	public function find(string $uid, string $ref): ?int {
		$ref = trim($ref);
		if (preg_match('/^#(-\d+)$/', $ref, $m)) {
			return self::owns((int)$m[1]) ? (int)$m[1] : null;
		}
		$want = array_values(array_filter(array_map(fn ($p) => mb_strtolower(trim($p), 'UTF-8'), preg_split('/\s*(?:\/|›|>)\s*/u', $ref) ?: []), fn ($x) => $x !== ''));
		if ($want === [] || $want[0] !== mb_strtolower($this->name(), 'UTF-8') || !$this->there($uid)) {
			return null;
		}
		foreach ($this->tree($uid)['nodes'] as $id => $n) {
			if (array_map(fn ($x) => mb_strtolower($x, 'UTF-8'), $n['path']) === $want) {
				return $id;
			}
		}
		return null;
	}

	/** @return array<int,true> its files; none when it is not there */
	public function docsIn(string $uid, int $id, bool $loose): array {
		$t = $this->tree($uid);
		return $t === null ? [] : $this->filesOf($t, $id, $loose);
	}
}
