<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * THE FOLDER TREE IN THE DATABASE (1.3.5.7, Jo: "normally one would walk into the branches of the directory tree and count there,
 * without loading the whole stock into memory").
 *
 * Before: an entry knew its path only as a text without an index. "All below /Photos/2024" was found by reading every entry of
 * the user; the date a photo was taken stood in the entry's text, so a tab per year read the text of every photo.
 *
 * fundus_dirs   one row per folder: id, the folder above (parent), its name. Both indexed: from a folder down, level by level.
 * fundus_place  one row per entry: its folder (dir), what it is, its month (ym), all indexed.
 *
 * RULES
 *  1. A folder's id is worked out from owner and path (idOf()), not given by the database: whoever writes an entry knows it
 *     without asking, two writers at once agree, and a folder row is only ever added. "low" is the same number of the path in
 *     lower case: the rules of the filing do not tell /Photos from /photos.
 *  2. Written wherever an entry's path, date or kind is written – IndexStore (saveDoc, saveNameDocs, movePaths, syncCodeKinds,
 *     removeDocs) and MailService (relabel, takeArrival) – and nowhere else. New code writing one of these to fundus_docs calls
 *     put() or refresh(). ready() compares the number of rows, so a forgotten place is noticed: the old way counts then.
 *  3. ym follows ONE rule for all entries (monthOf()): when a photo was taken, else a date in the file's name, else the date a document bears
 *     (Slots::dated(), 1.3.6.16 – the file's date is often only that of the upload), else the file's date, never one to come. "taken" holds what the
 *     entry says itself, a photo's moment or a document's date: kept through a move, where nothing is read again. Mails and clips: their own date.
 *  4. Rows of folders without entries stay; they cost nothing and are found again when the folder is.
 * Tests: tests/server/dir_tree.php, tests/server/binders_branch.php (the same filing as the old way, for every change).
 */
class DirTree {
	/** Raised when the date a paper bears is read better (Slots::dated()): all are looked at once more. 1: 1.3.6.16; 2: a statement's period, 1.3.6.28;
	 *  3: only of what is a statement, 1.3.6.29 */
	private const DATED = '3';

	/** What an entry is, as far as the filing asks: a document or mail, a photo or video, a clip, nothing a rule takes. */
	public const DOC = 0;
	public const PICTURE = 1;
	public const CLIP = 3;
	public const OTHER = 9;
	private const STEP = 2500;
	private const CHUNK = 500;
	private ?bool $there = null;
	/** @var array<int,array{0:int,1:string}> folder id => [the one above, name] (one request) */
	private array $dirs = [];

	public function __construct(private IDBConnection $db, private \OCP\IConfig $config) {
	}

	/** The tables are there (not between copying a new version and running its update). */
	public function there(): bool {
		if ($this->there === null) {
			try {
				$this->there = $this->db->tableExists('fundus_place') && $this->db->tableExists('fundus_dirs');
			} catch (\Throwable $e) {
				$this->there = false;
			}
		}
		return $this->there;
	}

	public function filled(): bool {
		return $this->there() && $this->config->getAppValue('fundus', 'places', '') === '1';
	}

	/**
	 * How far the filling is, 0 … 1 (1.3.5.8, Jo: "no output, no progress bar"). By the entries counted, not by the file id reached:
	 * Nextcloud's ids have wide gaps (Jo's files end below 6 million, the mails begin at 1,000,000,000,000,000).
	 */
	public function share(): float {
		if ($this->filled()) {
			return 1.0;
		}
		$count = function (string $table): int {
			$qb = $this->db->getQueryBuilder();
			$qb->select($qb->func()->count('*', 'n'))->from($table);
			$r = $qb->executeQuery();
			$n = (int)($r->fetch() ?: ['n' => 0])['n'];
			$r->closeCursor();
			return $n;
		};
		$all = $count('fundus_docs');
		return $all > 0 ? min(1.0, $count('fundus_place') / $all) : 0.0;
	}

	/** Whether a request may fill it by itself (1.3.5.8): not again and again when something is short of its place – that is
	 *  the background run's; once an hour at most. */
	public function mayFill(): bool {
		return !$this->filled() && time() - (int)$this->config->getAppValue('fundus', 'places_short', '0') > 3600;
	}

	/** Filled, and every one of the user's $n entries has its place. */
	public function ready(string $owner, int $n): bool {
		if (!$this->filled()) {
			return false;
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'n'))->from('fundus_place')->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		$r = $qb->executeQuery();
		$have = (int)(($r->fetch() ?: [])['n'] ?? 0);
		$r->closeCursor();
		if ($have < $n) {
			// some without a place: filled up by the next background run (rule 2)
			$this->config->deleteAppValue('fundus', 'places');
			$this->config->deleteAppValue('fundus', 'places_last');
			$this->config->setAppValue('fundus', 'places_short', (string)time());
			return false;
		}
		return true;
	}

	// ------------------------------------------------------------------ what a path says

	/** 60 bits of a hash: fits a BIGINT; two folders of the same number are out of the question. */
	private static function num(string $s): int {
		return (int)hexdec(substr(md5($s), 0, 7)) << 32 | (int)hexdec(substr(md5($s), 7, 8));
	}

	public static function idOf(string $owner, string $dir): int {
		return self::num($owner . "\n" . $dir);
	}

	private static function lowOf(string $owner, string $dir): int {
		return self::num($owner . "\n" . mb_strtolower($dir, 'UTF-8'));
	}

	/** The folder of a path: "/a/b/c.pdf" → "/a/b", "/c.pdf" → "". */
	public static function dirOf(string $path): string {
		$i = strrpos($path, '/');
		return $i === false ? '' : rtrim(substr($path, 0, $i), '/');
	}

	public static function whatOf(string $kind, string $mime, string $path): int {
		if ($kind === MailService::KIND) {
			return self::DOC;
		}
		if ($kind === 'code' || !preg_match('#^(application|text|image|video)/#', $mime)) {
			return self::OTHER;
		}
		return BinderService::isPicture($mime, $path) ? self::PICTURE : ($kind === 'clip' ? self::CLIP : self::DOC);
	}

	/** The month a photo was taken as its text says it, 0: it does not. */
	public static function takenOf(string $content): int {
		return preg_match('/Aufnahme ((?:19|20)\d\d)-(\d\d)/', mb_substr($content, 0, 4000, 'UTF-8'), $m) ? (int)($m[1] . $m[2]) : 0;
	}

	/** The month a document says it is of, 0: it does not. */
	public static function datedOf(string $content): int {
		return (int)str_replace('-', '', Slots::dated(mb_substr(TextSound::usable($content), 0, 4000, 'UTF-8')));
	}

	/** What an entry says of itself (rule 3): a photo's moment, a document's date; mails and clips have only their own. */
	private static function ownMonth(array $d, int $what): int {
		return $what === self::PICTURE ? (int)($d['taken'] ?? 0) : ($what === self::DOC && ($d['kind'] ?? '') !== MailService::KIND ? (int)($d['dated'] ?? 0) : 0);
	}

	/** Rule 3: YYYYMM, 0: unknown. */
	public static function monthOf(string $path, int $mtime, int $taken, bool $picture): int {
		return self::monthFrom($path, $mtime, $taken, $picture)[0];
	}

	/** Rule 3 with where it comes from, so that the reader can be told: taken, name, paper, file; '' unknown. @return array{0:int,1:string} */
	public static function monthFrom(string $path, int $mtime, int $taken, bool $picture): array {
		if ($picture && $taken > 0) {
			return [$taken, 'taken'];
		}
		$named = BinderService::nameDate($path);
		if ($named !== null) {
			return [(int)str_replace('-', '', $named), 'name'];
		}
		if ($taken > 0) {
			return [$taken, 'paper'];
		}
		if ($mtime > time() + 86400) {
			return [0, ''];   // a clock gone wrong
		}
		return $mtime > 0 || $picture ? [(int)date('Ym', max(0, $mtime)), 'file'] : [0, ''];
	}

	// ------------------------------------------------------------------ writing (rule 2)

	/**
	 * @param list<array> $docs file_id, owner, path, mimetype, kind, mtime, taken, dated (YYYYMM or 0: a photo's, a document's own)
	 * @param bool $fill only those without a row (the filling in the background never overwrites a newer one)
	 */
	public function put(array $docs, bool $fill = false): void {
		if ($docs === [] || !$this->there()) {
			return;
		}
		$rows = [];
		$dirs = [];
		foreach ($docs as $d) {
			$owner = (string)$d['owner'];
			$path = (string)$d['path'];
			$dir = self::dirOf($path);
			$what = !empty($d['page']) ? self::CLIP : self::whatOf((string)($d['kind'] ?? ''), (string)$d['mimetype'], $path);
			$taken = self::ownMonth($d, $what);
			$id = self::idOf($owner, $dir);
			$rows[(int)$d['file_id']] = [(int)$d['file_id'], $owner, $id, $what, self::monthOf($path, (int)$d['mtime'], $taken, $what === self::PICTURE), $taken];
			for ($p = $dir; !isset($dirs[$i = self::idOf($owner, $p)]); $p = self::dirOf($p)) {
				$dirs[$i] = [$i, $p === '' ? 0 : self::idOf($owner, self::dirOf($p)), self::lowOf($owner, $p), $p === '' ? '' : substr($p, (int)strrpos($p, '/') + 1)];
				if ($p === '') {
					break;
				}
			}
		}
		foreach (array_chunk(array_keys($dirs), self::CHUNK) as $chunk) {
			$have = $this->column('fundus_dirs', 'id', 'id', $chunk);
			$add = [];
			foreach ($chunk as $i) {
				if (!isset($have[$i])) {
					$add[] = [$dirs[$i][0], $dirs[$i][1], $dirs[$i][2], mb_substr($dirs[$i][3], 0, 1000)];
				}
			}
			OneCommit::rows($this->db, 'fundus_dirs', ['id', 'parent', 'low', 'name'], $add);   // two writers at once: both say the same (rule 1)
		}
		if (!$fill) {
			$this->remove(array_keys($rows));   // filling: what is there already stays
		}
		OneCommit::rows($this->db, 'fundus_place', ['file_id', 'owner', 'dir', 'what', 'ym', 'taken'], array_values($rows));
	}

	/** After a change of path, date or kind in fundus_docs: read from there; the date taken is kept. @param int[] $ids */
	public function refresh(array $ids): void {
		if (!$this->there()) {
			return;
		}
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			$taken = $this->column('fundus_place', 'taken', 'file_id', $chunk);
			$clips = $this->clips($chunk);
			$docs = [];
			foreach ($this->docRows($chunk) as $row) {
				$t = (int)($taken[(int)$row['file_id']] ?? 0);
				$docs[] = $row + ['taken' => $t, 'dated' => $t, 'page' => (string)$row['kind'] === MailService::KIND && isset($clips[(int)$row['file_id']])];
			}
			$this->put($docs);
		}
	}

	/** A mail that is a web page sent to oneself counts as a clip (MailText, rule 6), any other one as a document. Said by IndexStore::settle(). @return bool something else than before */
	public function asClip(int $id, bool $is): bool {
		if (!$this->there()) {
			return false;
		}
		$qb = $this->db->getQueryBuilder();
		return $qb->update('fundus_place')->set('what', $qb->createNamedParameter($is ? self::CLIP : self::DOC, IQueryBuilder::PARAM_INT))
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('what', $qb->createNamedParameter($is ? self::DOC : self::CLIP, IQueryBuilder::PARAM_INT)))->executeStatement() > 0;
	}

	/** Which of these count as clips. @param int[] $ids @return array<int,true> */
	public function clips(array $ids): array {
		return !$this->there() ? [] : array_map(fn () => true, array_filter($this->column('fundus_place', 'what', 'file_id', $ids), fn ($w) => (int)$w === self::CLIP));
	}

	/** @param int[] $ids */
	public function remove(array $ids): void {
		if (!$this->there()) {
			return;
		}
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_place')->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
		}
	}

	/** The date each says itself, out of the first lines of its stored text: photos (camera, date, place) and documents, no mails, no code. */
	private function withDates(array $docs): array {
		$read = array_filter($docs, fn ($d) => (string)$d['kind'] !== MailService::KIND
			&& in_array(self::whatOf((string)$d['kind'], (string)$d['mimetype'], (string)$d['path']), [self::PICTURE, self::DOC], true));
		$text = [];
		foreach (array_chunk(array_map(fn ($d) => (int)$d['file_id'], $read), self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->selectAlias($qb->createFunction('SUBSTR(' . $qb->getColumnName('content') . ', 1, 4000)'), 'head')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$text[(int)$row['file_id']] = is_resource($row['head']) ? (string)stream_get_contents($row['head']) : (string)$row['head'];
			}
			$r->closeCursor();
		}
		// mails: only whether one is a web page sent to oneself. The addresses stand at the end of its text, so the few that begin with a link are read whole
		$pages = [];
		foreach (array_chunk(array_map(fn ($d) => (int)$d['file_id'], array_filter($docs, fn ($d) => (string)$d['kind'] === MailService::KIND)), self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'content')->from('fundus_docs')->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->like($qb->createFunction('SUBSTR(' . $qb->getColumnName('content') . ', 1, 400)'), $qb->createNamedParameter('%http%')));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$pages[(int)$row['file_id']] = MailText::isPage(is_resource($row['content']) ? (string)stream_get_contents($row['content']) : (string)$row['content']);
			}
			$r->closeCursor();
		}
		return array_map(function ($d) use ($text, $pages) {
			$d['page'] = $pages[(int)$d['file_id']] ?? false;
			$c = $text[(int)$d['file_id']] ?? '';
			return $d + ['taken' => self::takenOf($c), 'dated' => self::datedOf($c)];
		}, $docs);
	}

	/** The version of the dates kept here: the rules, and the names of the months if they were changed (1.3.6.51). */
	public static function dated(): string {
		return self::DATED . DocWords::monthMark();
	}

	/**
	 * Once after the update to 1.3.6.16: the months of what has its place already, by rule 3 as it is now (the date a document bears, no year to
	 * come out of a name). Only rows that differ are written. By file id, so it can stop at any time. @return ?int looked at; null: done
	 */
	public function redate(float $deadline): ?int {
		if (!$this->filled() || $this->config->getAppValue('fundus', 'places_dated', '') === self::dated()) {
			return null;
		}
		// how far it is belongs to this DATED: a version that comes while the last one was still at it begins anew (1.3.6.29)
		$far = 'places_dated_last' . self::dated();
		$last = (int)$this->config->getAppValue('fundus', $far, '0');
		$n = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of 2500 entries, one for how far it is
			$docs = $this->docsAfter($last);
			if ($docs === []) {
				$this->config->setAppValue('fundus', 'places_dated', self::dated());
				$this->config->deleteAppValue('fundus', $far);
				$this->config->deleteAppValue('fundus', 'places_dated_last');   // of the versions before
				return $n > 0 ? $n : null;
			}
			$ids = array_map(fn ($d) => (int)$d['file_id'], $docs);
			$ym = $this->months($ids);
			$had = $this->column('fundus_place', 'taken', 'file_id', $ids);
			$new = [];
			foreach ($this->withDates($docs) as $d) {
				$f = (int)$d['file_id'];
				$what = self::whatOf((string)$d['kind'], (string)$d['mimetype'], (string)$d['path']);
				if (!isset($ym[$f]) || $what === self::OTHER) {
					continue;
				}
				if ($what === self::PICTURE) {
					$d['taken'] = (int)($had[$f] ?? 0);   // read when it got its place
				}
				$t = self::ownMonth($d, $what);
				if ($t !== (int)($had[$f] ?? 0) || self::monthOf((string)$d['path'], (int)$d['mtime'], $t, $what === self::PICTURE) !== $ym[$f]) {
					$new[] = $d;
				}
			}
			if ($new !== []) {
				OneCommit::run($this->db, fn () => $this->put($new));
			}
			$n += count($docs);
			$last = end($ids);
			$this->config->setAppValue('fundus', $far, (string)$last);
		}
		return $n;
	}

	/** Once after the update: a place for every entry, by file id, so it can stop at any time. @return ?int filled; null: all have one */
	public function fill(float $deadline): ?int {
		if (!$this->there() || $this->config->getAppValue('fundus', 'places', '') === '1') {
			return null;
		}
		$last = (int)$this->config->getAppValue('fundus', 'places_last', '0');
		$n = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of 2500 entries, one for how far it is
			$docs = $this->docsAfter($last);
			if ($docs === []) {
				$this->config->setAppValue('fundus', 'places', '1');
				$this->config->deleteAppValue('fundus', 'places_last');
				return $n > 0 ? $n : null;
			}
			$ids = array_map(fn ($d) => (int)$d['file_id'], $docs);
			$have = $this->column('fundus_place', 'file_id', 'file_id', $ids);
			$docs = array_filter($docs, fn ($d) => !isset($have[(int)$d['file_id']]));
			$docs = $this->withDates(array_values($docs));
			// a step is one commit, folders and entries together (1.3.5.8, Jo's server: a commit takes up to a second there, and each
			// folder had one of its own – 1000 entries a minute, six hours for all)
			if ($docs !== []) {
				OneCommit::run($this->db, fn () => $this->put($docs, true));
			}
			$n += count($docs);
			$last = end($ids);
			$this->config->setAppValue('fundus', 'places_last', (string)$last);
		}
		return $n;
	}

	// ------------------------------------------------------------------ asking

	/** The folder and all below it, level by level through the index. @return list<int> */
	public function branch(string $owner, string $dir, bool $below = true): array {
		$dir = rtrim($dir, '/');
		$qb = $this->db->getQueryBuilder();
		$qb->select('id')->from('fundus_dirs')->where($qb->expr()->eq('low', $qb->createNamedParameter(self::lowOf($owner, $dir), IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$level = array_map(fn ($x) => (int)$x['id'], $r->fetchAll());
		$r->closeCursor();
		$all = array_fill_keys($level, true);
		while ($below && $level !== []) {
			$next = [];
			foreach (array_chunk($level, self::CHUNK) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->select('id', 'parent', 'name')->from('fundus_dirs')->where($qb->expr()->in('parent', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				$r = $qb->executeQuery();
				while (($row = $r->fetch()) !== false) {
					$i = (int)$row['id'];
					$this->dirs[$i] = [(int)$row['parent'], (string)$row['name']];
					if (!isset($all[$i])) {
						$all[$i] = true;
						$next[] = $i;
					}
				}
				$r->closeCursor();
			}
			$level = $next;
		}
		return array_keys($all);
	}

	/** The entries in these folders. @param int[] $dirs @param int[] $what @return array<int,true> */
	public function inDirs(array $dirs, array $what): array {
		$out = [];
		foreach (array_chunk($dirs, self::CHUNK) as $chunk) {
			$out += $this->ids(fn ($qb) => $qb->expr()->andX($qb->expr()->in('dir', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)),
				$qb->expr()->in('what', $qb->createNamedParameter($what, IQueryBuilder::PARAM_INT_ARRAY))));
		}
		return $out;
	}

	/** The user's entries of these kinds, also only those of a year. @param int[] $what @return array<int,true> */
	public function ofKind(string $owner, array $what, ?int $year = null): array {
		return $this->ids(function ($qb) use ($owner, $what, $year) {
			$x = [$qb->expr()->eq('owner', $qb->createNamedParameter($owner)), $qb->expr()->in('what', $qb->createNamedParameter($what, IQueryBuilder::PARAM_INT_ARRAY))];
			if ($year !== null) {
				$x[] = $qb->expr()->gte('ym', $qb->createNamedParameter($year * 100, IQueryBuilder::PARAM_INT));
				$x[] = $qb->expr()->lt('ym', $qb->createNamedParameter($year * 100 + 100, IQueryBuilder::PARAM_INT));
			}
			return $qb->expr()->andX(...$x);
		});
	}

	/** The places of files whose type Nextcloud does not know, but whose name says picture, worked out anew. @return int how many */
	public function picturesByName(): int {
		if (!$this->there()) {
			return 0;
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'path')->from('fundus_docs')->where($qb->expr()->eq('mimetype', $qb->createNamedParameter(BinderService::NO_TYPE)));
		$r = $qb->executeQuery();
		$ids = [];
		while (($row = $r->fetch()) !== false) {
			if (BinderService::isPicture(BinderService::NO_TYPE, (string)$row['path'])) {
				$ids[] = (int)$row['file_id'];
			}
		}
		$r->closeCursor();
		OneCommit::run($this->db, fn () => $this->refresh($ids));
		return count($ids);
	}

	/** The user's photos and videos with their folders. @return array<int,int> file id => folder id */
	public function pictures(string $owner): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'dir')->from('fundus_place')->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)))
			->andWhere($qb->expr()->eq('what', $qb->createNamedParameter(self::PICTURE, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$out = [];
		while (($row = $r->fetch()) !== false) {
			$out[(int)$row['file_id']] = (int)$row['dir'];
		}
		$r->closeCursor();
		return $out;
	}

	private function ids(callable $where): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id')->from('fundus_place')->where($where($qb));
		$r = $qb->executeQuery();
		$out = [];
		while (($row = $r->fetch()) !== false) {
			$out[(int)$row['file_id']] = true;
		}
		$r->closeCursor();
		return $out;
	}

	/** The user's rows among these, or (a range) from the first to the last id. @return array<int,array{dir:int,what:int,ym:int}> */
	public function rows(string $owner, array $ids, ?array $range = null): array {
		$out = [];
		foreach ($range !== null ? [null] : array_chunk($ids, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'owner', 'dir', 'what', 'ym')->from('fundus_place');
			if ($chunk !== null) {
				$qb->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			} else {
				$qb->where($qb->expr()->gte('file_id', $qb->createNamedParameter($range[0], IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->lte('file_id', $qb->createNamedParameter($range[1], IQueryBuilder::PARAM_INT)));
			}
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				if ((string)$row['owner'] === $owner) {
					$out[(int)$row['file_id']] = ['dir' => (int)$row['dir'], 'what' => (int)$row['what'], 'ym' => (int)$row['ym']];
				}
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** @return array<int,int> file id => YYYYMM */
	public function months(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			$out += array_map('intval', $this->column('fundus_place', 'ym', 'file_id', $chunk));
		}
		return $out;
	}

	/** The month an entry says itself (rule 3: a photo's moment, a document's date), 0: none. */
	public function saidBy(int $id): int {
		return $this->there() ? (int)($this->column('fundus_place', 'taken', 'file_id', [$id])[$id] ?? 0) : 0;
	}

	/** The folders' paths. @param int[] $ids @return array<int,string> */
	public function pathsOf(array $ids): array {
		$miss = array_values(array_filter($ids, fn ($i) => !isset($this->dirs[$i])));
		while ($miss !== []) {
			$up = [];
			foreach (array_chunk($miss, self::CHUNK) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->select('id', 'parent', 'name')->from('fundus_dirs')->where($qb->expr()->in('id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				$r = $qb->executeQuery();
				while (($row = $r->fetch()) !== false) {
					$this->dirs[(int)$row['id']] = [(int)$row['parent'], (string)$row['name']];
				}
				$r->closeCursor();
				foreach ($chunk as $i) {
					$this->dirs[$i] ??= [0, ''];
					if ($this->dirs[$i][0] !== 0 && !isset($this->dirs[$this->dirs[$i][0]])) {
						$up[$this->dirs[$i][0]] = true;
					}
				}
			}
			$miss = array_keys($up);
		}
		$out = [];
		$path = function (int $i) use (&$path, &$out): string {
			[$up, $name] = $this->dirs[$i] ?? [0, ''];
			return $out[$i] ??= $up === 0 ? '' : $path($up) . '/' . $name;
		};
		foreach ($ids as $i) {
			// a folder found on the way down (branch()) may have ones above it not read yet
			for ($a = $i; ($a = $this->dirs[$a][0] ?? 0) !== 0;) {
				if (!isset($this->dirs[$a])) {
					$this->pathsOf([$a]);
				}
			}
			$path($i);
		}
		return array_intersect_key($out, array_fill_keys($ids, true));
	}

	/** What the place of an entry is made of: of these entries … */
	private function docRows(array $ids): array {
		return $this->docsBy(fn ($qb) => $qb->where($qb->expr()->in('file_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY))));
	}

	/** … or the next STEP ones, by file id. */
	private function docsAfter(int $last): array {
		return $this->docsBy(fn ($qb) => $qb->where($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))->orderBy('file_id')->setMaxResults(self::STEP));
	}

	private function docsBy(callable $which): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'path', 'mimetype', 'kind', 'mtime')->from('fundus_docs');
		$which($qb);
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		return $rows;
	}

	private function column(string $table, string $what, string $key, array $ids): array {
		$out = [];
		if ($ids === []) {
			return $out;
		}
		foreach (array_chunk($ids, self::CHUNK) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select(...($key === $what ? [$key] : [$key, $what]))->from($table)->where($qb->expr()->in($key, $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$out[(int)$row[$key]] = $row[$what];
			}
			$r->closeCursor();
		}
		return $out;
	}
}
