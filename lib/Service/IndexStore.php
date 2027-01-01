<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * All database access for documents, terms and postings.
 */
class IndexStore {

	public const STATUS_OK = 0;
	public const STATUS_NAMEONLY = 1;
	public const STATUS_FAILED = 2;
	/** Name recorded, content not read yet. */
	public const STATUS_PENDING = 3;

	/** Max rows per IN() list (Oracle limit is 1000). */
	private const CHUNK = 500;

	private static float $markedAt = 0.0;

	public function __construct(private IDBConnection $db, private \OCP\IConfig $config) {
	}

	/**
	 * Notes that the set of files changed (an entry written or removed, a file event). The lists
	 * in the app and on the Fundus page ask for this time and build themselves anew when it moves.
	 * At most once a second per process – the indexer writes thousands of entries in a row.
	 */
	public function markChanged(): void {
		$now = microtime(true);
		if ($now - self::$markedAt < 1.0) {
			return;
		}
		self::$markedAt = $now;
		try {
			$this->config->setAppValue('fundus', 'changed', (string)(int)round($now * 1000));
		} catch (\Throwable $e) {
			// the lists refresh on the next change
		}
	}

	/** Time (ms) of the last change, see markChanged(). */
	public function changedAt(): int {
		return (int)$this->config->getAppValue('fundus', 'changed', '0');
	}

	public function getDoc(int $fileId): ?array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'path', 'name', 'mimetype', 'size', 'mtime', 'title', 'tags', 'status', 'schema_ver', 'indexed_at', 'kind')
			->from('fundus_docs')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		return $row ?: null;
	}

	/**
	 * Replaces a document and its postings in one transaction.
	 *
	 * @param array $doc keys: file_id, owner, path, name, mimetype, size, mtime, title, tags, content, status, schema_ver
	 * @param array<string,int> $weights stem => weight
	 */
	/** Seconds per step of saving (looked up by occ fundus:index to show where the time goes). */
	/** Tags taken away in Fundus, read by saveClass() for saveDoc() (1.2.7.1). */
	private string $lastUntags = '';

	public array $timing = ['terms' => 0.0, 'delete' => 0.0, 'doc' => 0.0, 'postings' => 0.0, 'commit' => 0.0];

	public function saveDoc(array $doc, array $weights): void {
		// a note is also read right after it was saved, beside the worker: both may write the same entry (1.2.7.100)
		DbBusy::retry($this->db, fn () => $this->saveDocOnce($doc, $weights));
	}

	private ?DirTree $tree = null;

	/** Where the entries stand in the folder tree (1.3.5.7): written with every entry, see its rule 2. */
	public function tree(): DirTree {
		return $this->tree ??= new DirTree($this->db, $this->config);
	}

	private ?PaperLines $paper = null;

	/** The lines of PDFs with their place, and for whom and from whom an entry is (1.3.6.38). */
	public function paper(): PaperLines {
		return $this->paper ??= new PaperLines($this->db);
	}

	/**
	 * What an entry is, read from it alone: for whom and from whom, kind, sender, subject. The one place that puts it together (1.3.6.60) – for storing, for
	 * "back to automatic" in the properties, and for occ fundus:compare. @param ?array $pages the lines with their places, null: a paper without
	 * @return array{0:array,1:array} as PaperRoles::ofDoc() and DocTypes::classify()
	 */
	public static function recognise(array $row, string $content, ?array $pages): array {
		$pages = $pages === null ? null : PdfLines::spelled($pages, $content);
		$roles = PaperRoles::ofDoc($row, $content, $pages);
		return [$roles, DocTypes::classify($row + ['roles' => $roles, 'page' => $pages[0] ?? []], $content)];
	}

	/**
	 * WHAT AN ENTRY IS, FROM WHOM AND FOR WHOM – THE ONE PLACE THAT WRITES IT (1.3.6.38): its roles (PaperRoles) first, for the sender comes out of them, then
	 * kind, sender and subject (DocTypes). Nothing is said to the filing here: an entry just read is looked at by its time of reading, whoever settles one
	 * read before says so (touched(); $changed: somebody else's paper now). Until 1.3.6.41 every new mail had the whole filing counted anew. $row: as DocTypes::classify(), with file_id; $pages: PdfLines, null: none. @return string tags set by hand, as saveClass()
	 */
	private function settle(array $row, string $content, ?array $pages, ?bool &$changed = null): string {
		$changed = false;
		[$roles, $class] = self::recognise($row, $content, $pages);
		try {
			$changed = $this->paper()->saveRoles((int)$row['file_id'], $roles);
		} catch (\Throwable $e) {
			if (DbBusy::is($e)) {
				throw $e;   // a collision: the entry is saved again as a whole
			}
			// the table not there yet (before the update ran)
		}
		if ((string)($row['kind'] ?? '') === MailService::KIND) {   // a web page sent to oneself lies with the clips (MailText, rule 6)
			$changed = $this->tree()->asClip((int)$row['file_id'], MailText::isPage($content)) || $changed;
		}
		return $this->saveClass((int)$row['file_id'], $class);
	}

	/** One PDF whose lines have just been read: settled anew. */
	public function settleAgain(int $fileId, ?array $pages): void {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'path', 'name', 'title', 'mimetype', 'kind', 'note', 'content')->from('fundus_docs')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		if ($row !== false) {
			$this->settle($row, self::textOf($row['content']), $pages, $changed);
			if ($changed) {
				$this->touched([$fileId]);
			}
		}
	}

	private static function textOf(mixed $v): string {
		return is_resource($v) ? (string)stream_get_contents($v) : (string)$v;
	}

	private function saveDocOnce(array $doc, array $weights): void {
		$fileId = (int)$doc['file_id'];
		$t = microtime(true);
		$weights = $this->withHand($weights, (string)$doc['tags'], $this->classRow($fileId));   // what the user set in the properties (1.3.5.3)
		$termIds = $this->termIds(array_keys($weights));
		$this->timing['terms'] += microtime(true) - $t;
		// inside the worker's batch: one commit for many files
		OneCommit::run($this->db, function () use ($doc, $weights, $fileId, $termIds): void {
			$t = microtime(true);
			$this->deleteRows('fundus_post', $fileId);
			$this->deleteRows('fundus_docs', $fileId);
			$this->timing['delete'] += microtime(true) - $t;

			$t = microtime(true);
			$qb = $this->db->getQueryBuilder();
			$qb->insert('fundus_docs')->values([
				'file_id' => $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT),
				'owner' => $qb->createNamedParameter((string)$doc['owner']),
				'path' => $qb->createNamedParameter(mb_substr((string)$doc['path'], 0, 4000)),
				'name' => $qb->createNamedParameter(mb_substr((string)$doc['name'], 0, 255)),
				'mimetype' => $qb->createNamedParameter(mb_substr((string)$doc['mimetype'], 0, 255)),
				'size' => $qb->createNamedParameter((int)$doc['size'], IQueryBuilder::PARAM_INT),
				'mtime' => $qb->createNamedParameter((int)$doc['mtime'], IQueryBuilder::PARAM_INT),
				'title' => $qb->createNamedParameter($doc['title'] !== null ? mb_substr((string)$doc['title'], 0, 500) : null),
				'tags' => $qb->createNamedParameter(mb_substr((string)$doc['tags'], 0, 2000)),
				'content' => $qb->createNamedParameter((string)$doc['content'], IQueryBuilder::PARAM_LOB),
				'words' => $qb->createNamedParameter(self::wordList((string)$doc['content']), IQueryBuilder::PARAM_LOB),
				'status' => $qb->createNamedParameter((int)$doc['status'], IQueryBuilder::PARAM_INT),
				'schema_ver' => $qb->createNamedParameter((int)$doc['schema_ver'], IQueryBuilder::PARAM_INT),
				'indexed_at' => $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT),
				'kind' => $qb->createNamedParameter((string)($doc['kind'] ?? '')),
				'thumb' => $qb->createNamedParameter($doc['thumb'] ?? null),
				'note' => $qb->createNamedParameter(isset($doc['note']) && $doc['note'] !== null ? mb_substr((string)$doc['note'], 0, 255) : null),
			])->executeStatement();
			$this->tree()->put([$doc + ['taken' => DirTree::takenOf((string)$doc['content']), 'dated' => DirTree::datedOf((string)$doc['content'])]]);
			$this->timing['doc'] += microtime(true) - $t;
			// what it is and who sent it (1.2.6.37) – what was set by hand stays; tags set in Fundus join the file's own (1.2.6.55)
			$this->lastUntags = '';
			$handTags = $this->settle($doc, (string)$doc['content'], $doc['lines'] ?? null);
			// the file's own tags without those taken away in Fundus, with those set there (1.2.7.1: Fundus leads for all
			// documents – a Markdown file's front matter is no longer written)
			if ($handTags !== '' || $this->lastUntags !== '') {
				$this->setDocTags($fileId, self::mergeTags(self::withoutTags((string)$doc['tags'], $this->lastUntags), $handTags));
			}

			$t = microtime(true);
			$rows = [];
			foreach ($weights as $stem => $w) {
				if (isset($termIds[$stem])) {
					$rows[] = [$termIds[$stem], $fileId, (int)$w];
				}
			}
			OneCommit::rows($this->db, 'fundus_post', ['term_id', 'file_id', 'weight'], $rows);
			$this->timing['postings'] += microtime(true) - $t;
		}, $this->timing['commit']);
		$this->markChanged();
	}

	/**
	 * Removes many entries with a few statements (postings and docs, 500 ids per statement).
	 *
	 * @param int[] $fileIds
	 */
	public function removeDocs(array $fileIds): void {
		if ($fileIds !== []) {
			$this->markChanged();
		}
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			foreach (['fundus_post', 'fundus_docs'] as $table) {
				DbBusy::retry($this->db, function () use ($table, $chunk) {
					$qb = $this->db->getQueryBuilder();
					$qb->delete($table)
						->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
						->executeStatement();
				});
			}
			$this->tree()->remove($chunk);
			try {   // type and sender (1.2.6.37) – a leftover row would do no harm
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_class')
					->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
			} catch (\Throwable $e) {
				// the table not there yet (before the update ran)
			}
			try {   // put into or taken out of a filing binder by hand (1.2.7.1)
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_binder_doc')
					->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
			} catch (\Throwable $e) {
				// the table not there yet
			}
		}
	}

	/**
	 * The index terms of these words that occur in these entries (filing binders, 1.2.7.1): file id => the matching
	 * term ids. $termIds: term id => any key; only entries among $fileIds.
	 * @param int[] $termIds
	 * @param int[] $fileIds
	 * @return array<int,array<int,true>>
	 */
	public function termsIn(array $termIds, array $fileIds): array {
		$out = [];
		if ($termIds === [] || $fileIds === []) {
			return $out;
		}
		foreach (array_chunk(array_values(array_unique($fileIds)), self::CHUNK) as $files) {
			foreach (array_chunk(array_values(array_unique($termIds)), self::CHUNK) as $terms) {
				$qb = $this->db->getQueryBuilder();
				$qb->select('file_id', 'term_id')->from('fundus_post')
					->where($qb->expr()->in('file_id', $qb->createNamedParameter($files, IQueryBuilder::PARAM_INT_ARRAY)))
					->andWhere($qb->expr()->in('term_id', $qb->createNamedParameter($terms, IQueryBuilder::PARAM_INT_ARRAY)));
				$r = $qb->executeQuery();
				while ($row = $r->fetch()) {
					$out[(int)$row['file_id']][(int)$row['term_id']] = true;
				}
				$r->closeCursor();
			}
		}
		return $out;
	}

	/**
	 * The start of these entries' stored texts, lower case (filing binders, 1.2.7.1: a sender's mail address in a
	 * letter's head or a mail's "From:" line). @return array<int,string>
	 */
	public function heads(array $fileIds, int $len = 3000, bool $lower = true): array {
		$out = [];
		foreach (array_chunk(array_values(array_unique(array_map('intval', $fileIds))), self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->selectAlias($qb->createFunction('SUBSTR(' . $qb->getColumnName('content') . ', 1, ' . max(1, $len) . ')'), 'head')
				->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$h = self::textOf($row['head']);
				$out[(int)$row['file_id']] = $lower ? mb_strtolower($h, 'UTF-8') : $h;
			}
			$r->closeCursor();
		}
		return $out;
	}

	public function removeDoc(int $fileId): void {
		$this->deleteRows('fundus_post', $fileId);
		$this->deleteRows('fundus_docs', $fileId);
		$this->tree()->remove([$fileId]);
		$this->markChanged();
	}

	private function deleteRows(string $table, int $fileId): void {
		DbBusy::retry($this->db, function () use ($table, $fileId) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete($table)
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
				->executeStatement();
		});
	}

	/**
	 * Ids for stems, creating missing ones.
	 *
	 * @param string[] $stems
	 * @return array<string,int>
	 */
	public function termIds(array $stems): array {
		$stems = array_map('strval', $stems);
		$ids = $this->lookupTerms($stems);
		$missing = array_values(array_diff($stems, array_map('strval', array_keys($ids))));
		if ($missing !== []) {
			$this->insertTerms($missing);
			$ids += $this->lookupTerms($missing);
		}
		return $ids;
	}

	/** New stems in few statements; existing ones are skipped by the database. */
	private function insertTerms(array $terms): void {
		OneCommit::rows($this->db, 'fundus_terms', ['term'], array_map(fn ($s) => [$s], array_values($terms)));
	}

	/**
	 * File facts straight from Nextcloud's file table – no file system calls, so thousands
	 * of names can be recorded per second.
	 *
	 * @param int[] $fileIds
	 * @return array<int,array{storage:int,path:string,name:string,mimetype:string,size:int,mtime:int,owner:?string}>
	 */
	public function fileInfos(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('f.fileid', 'f.storage', 'f.path', 'f.name', 'f.size', 'f.mtime')
				->selectAlias('m.mimetype', 'mime')
				->selectAlias('s.id', 'sid')
				->from('filecache', 'f')
				->leftJoin('f', 'mimetypes', 'm', $qb->expr()->eq('m.id', 'f.mimetype'))
				->leftJoin('f', 'storages', 's', $qb->expr()->eq('s.numeric_id', 'f.storage'))
				->where($qb->expr()->in('f.fileid', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$sid = (string)($row['sid'] ?? '');
				$owner = null;
				// Home storages: "home::alice" or, with object storage, "object::user:alice"
				if (preg_match('/^(?:home::|object::user:)(.+)$/', $sid, $m)) {
					$owner = $m[1];
				}
				$out[(int)$row['fileid']] = [
					'storage' => (int)$row['storage'],
					'path' => (string)$row['path'],
					'name' => (string)$row['name'],
					'mimetype' => (string)($row['mime'] ?? ''),
					'size' => (int)$row['size'],
					'mtime' => (int)$row['mtime'],
					'owner' => $owner,
				];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** @return array<int,array> file id => mtime, size, path, status, schema_ver of existing entries */
	public function existingDocs(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'mtime', 'size', 'path', 'status', 'schema_ver')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = $row;
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * Stores many new name-only entries in one transaction (docs + postings).
	 *
	 * @param array<int,array> $docs file_id => doc fields as in saveDoc()
	 * @param array<int,array<string,int>> $weights file_id => stem => weight
	 */
	public function saveNameDocs(array $docs, array $weights): void {
		if ($docs !== []) {
			DbBusy::retry($this->db, fn () => $this->saveNameDocsOnce($docs, $weights));
		}
	}

	private function saveNameDocsOnce(array $docs, array $weights): void {
		// also a video or an archive may have tags, a sender or a subject set by hand (1.3.5.3): before, a renamed or
		// changed one lost its tags here
		$hand = $this->handRows(array_keys($docs));
		foreach ($hand as $id => $row) {
			$weights[$id] = $this->withHand($weights[$id] ?? [], '', $row);
		}
		$allStems = [];
		foreach ($weights as $w) {
			foreach ($w as $stem => $x) {
				$allStems[(string)$stem] = true;
			}
		}
		$termIds = $this->termIds(array_keys($allStems));
		$now = time();
		OneCommit::run($this->db, function () use ($docs, $hand, $weights, $termIds, $now): void {
			foreach (array_chunk(array_keys($docs), self::CHUNK) as $chunk) {
				foreach (['fundus_post', 'fundus_docs'] as $table) {
					$qb = $this->db->getQueryBuilder();
					$qb->delete($table)->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
						->executeStatement();
				}
			}
			$rows = [];
			foreach ($docs as $id => $d) {
				$rows[] = [(int)$id, (string)$d['owner'], mb_substr((string)$d['path'], 0, 4000), mb_substr((string)$d['name'], 0, 255),
					mb_substr((string)$d['mimetype'], 0, 255), (int)$d['size'], (int)$d['mtime'], null, (string)($hand[$id]['tags'] ?? ''), '',
					(int)$d['status'], (int)$d['schema_ver'], $now];
			}
			OneCommit::rows($this->db, 'fundus_docs', ['file_id', 'owner', 'path', 'name', 'mimetype', 'size', 'mtime', 'title', 'tags', 'content', 'status', 'schema_ver', 'indexed_at'], $rows);
			$this->tree()->put(array_map(fn ($id, $d) => ['file_id' => (int)$id, 'kind' => ''] + $d, array_keys($docs), $docs));
			$rows = [];
			foreach ($weights as $id => $w) {
				foreach ($w as $stem => $x) {
					if (isset($termIds[(string)$stem])) {
						$rows[] = [$termIds[(string)$stem], (int)$id, (int)$x];
					}
				}
			}
			OneCommit::rows($this->db, 'fundus_post', ['term_id', 'file_id', 'weight'], $rows);
		});
	}

	/** Which of these stems are index words (one query; the search's word variants, 1.2.6.3). @return array<string,true> */
	public function knownTerms(array $stems): array {
		return $stems === [] ? [] : array_fill_keys(array_keys($this->lookupTerms(array_values(array_unique($stems)))), true);
	}

	/** @return array<string,int> */
	private function lookupTerms(array $stems): array {
		$out = [];
		$stems = array_values($stems);
		foreach (array_chunk($stems, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('id', 'term')->from('fundus_terms')
				->where($qb->expr()->in('term', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_STR_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(string)$row['term']] = (int)$row['id'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** The entries that hold one of these words, looked up as they are stored. @param list<string> $words @return list<int> */
	public function idsWithWords(array $words): array {
		$terms = array_values($this->lookupTerms(array_keys($this->wordsOf(implode(' ', $words)))));
		if ($terms === []) {
			return [];
		}
		$qb = $this->db->getQueryBuilder();
		$qb->selectDistinct('file_id')->from('fundus_post')->where($qb->expr()->in('term_id', $qb->createNamedParameter($terms, IQueryBuilder::PARAM_INT_ARRAY)));
		$r = $qb->executeQuery();
		$ids = array_map('intval', array_column($r->fetchAll(), 'file_id'));
		$r->closeCursor();
		return $ids;
	}

	/**
	 * Term ids matching a stem exactly and by prefix (for words still being typed).
	 *
	 * @return array{exact:int[],prefix:int[]}
	 */
	public function matchTerms(string $stem, string $word): array {
		$exact = [];
		$prefix = [];
		$qb = $this->db->getQueryBuilder();
		$likes = [$qb->expr()->like('term', $qb->createNamedParameter($this->db->escapeLikeParameter($word) . '%'))];
		// Words that start with the stem only when stemming did not cut the word short: "Häu" (still
		// being typed) finds "Haus", but the complete word "heise" (stem "heis") must not find
		// "heißt" (stem "heiss") – it found clips without the word in them. The stem itself counts always.
		if (mb_strlen($stem, 'UTF-8') >= mb_strlen($word, 'UTF-8')) {
			$likes[] = $qb->expr()->like('term', $qb->createNamedParameter($this->db->escapeLikeParameter($stem) . '%'));
		} else {
			$likes[] = $qb->expr()->eq('term', $qb->createNamedParameter($stem));
		}
		$qb->select('id', 'term')->from('fundus_terms')
			->where($qb->expr()->orX(...$likes))
			->setMaxResults(200);
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			if ($row['term'] === $stem) {
				$exact[] = (int)$row['id'];
			} else {
				$prefix[] = (int)$row['id'];
			}
		}
		$r->closeCursor();
		return ['exact' => $exact, 'prefix' => $prefix];
	}

	/**
	 * Index words that are whole numbers from $lo to $hi (search "100..500", 1.1.1.99).
	 * @return int[] term ids
	 */
	public function numberTerms(float $lo, float $hi): array {
		$a = (int)ceil($lo);
		$b = (int)floor($hi);
		if ($b < $a || $a < 0) {
			return [];
		}
		$ids = [];
		for ($len = strlen((string)$a); $len <= strlen((string)$b) && count($ids) < 2000; $len++) {
			$from = $len === strlen((string)$a) ? (string)$a : '1' . str_repeat('0', $len - 1);
			$to = $len === strlen((string)$b) ? (string)$b : str_repeat('9', $len);
			$qb = $this->db->getQueryBuilder();
			$qb->select('id', 'term')->from('fundus_terms')
				->where($qb->expr()->gte('term', $qb->createNamedParameter($from)))
				->andWhere($qb->expr()->lte('term', $qb->createNamedParameter($to)))
				->setMaxResults(5000);
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$t = (string)$row['term'];
				if (strlen($t) === $len && ctype_digit($t) && (int)$t >= $a && (int)$t <= $b) {
					$ids[] = (int)$row['id'];
				}
			}
			$r->closeCursor();
		}
		return $ids;
	}

	public function escapeLike(string $s): string {
		return $this->db->escapeLikeParameter($s);
	}

	/**
	 * Term ids whose stem matches any of the LIKE patterns (wildcard search).
	 *
	 * @param string[] $likes
	 * @return int[]
	 */
	public function termIdsLike(array $likes): array {
		$qb = $this->db->getQueryBuilder();
		$or = [];
		foreach ($likes as $l) {
			$or[] = $qb->expr()->like('term', $qb->createNamedParameter($l));
		}
		$qb->select('id')->from('fundus_terms')->where($qb->expr()->orX(...$or))->setMaxResults(2000);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = (int)$row['id'];
		}
		$r->closeCursor();
		return $out;
	}

	/** @return array<int,string> id => stem for stems matching a LIKE pattern */
	public function termsLike(string $like, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('id', 'term')->from('fundus_terms')
			->where($qb->expr()->like('term', $qb->createNamedParameter($like)))
			->setMaxResults($limit);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[(int)$row['id']] = (string)$row['term'];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Entries whose name or text contains a piece of text, case ignored (phrases without
	 * searchable words; slow on big indexes, therefore limited).
	 *
	 * @return int[]
	 */
	public function docsByText(string $text): array {
		return $this->docsByLike('%' . $this->db->escapeLikeParameter(mb_strtolower($text, 'UTF-8')) . '%');
	}

	/** @return int[] */
	private function docsByLike(string $like): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id')->from('fundus_docs')
			->where($qb->expr()->orX(
				$qb->expr()->like($qb->func()->lower('name'), $qb->createNamedParameter($like)),
				$qb->expr()->like($qb->func()->lower('content'), $qb->createNamedParameter($like)),
			))
			->setMaxResults(5000);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = (int)$row['file_id'];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Entries whose file or folder name matches a LIKE pattern, case ignored.
	 *
	 * @return int[]
	 */
	public function docsByNamePattern(string $like): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id')->from('fundus_docs')
			->where($qb->expr()->like($qb->func()->lower('name'), $qb->createNamedParameter(mb_strtolower($like, 'UTF-8'))))
			->setMaxResults(20000);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = (int)$row['file_id'];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Sum of weights per file for the given terms.
	 *
	 * @param int[] $termIds
	 * @return array<int,int> file_id => weight
	 */
	public function postings(array $termIds): array {
		$out = [];
		foreach (array_chunk($termIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'weight')->from('fundus_post')
				->where($qb->expr()->in('term_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$f = (int)$row['file_id'];
				$out[$f] = ($out[$f] ?? 0) + (int)$row['weight'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * The tags of those of $fileIds that have tags (#11, 1.2.4.19: "Best match" puts them first).
	 *
	 * @param int[] $fileIds
	 * @return array<int,string> file id => tags
	 */
	public function taggedOf(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'tags')
				->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->isNotNull('tags'))
				->andWhere($qb->expr()->neq('tags', $qb->createNamedParameter('')));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = (string)$row['tags'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * Document rows (without content) for file ids.
	 *
	 * @param int[] $fileIds
	 * @return array<int,array>
	 */
	public function docs(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'owner', 'path', 'name', 'mimetype', 'size', 'mtime', 'title', 'tags', 'status', 'kind', 'thumb', 'note')
				->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = $row;
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * When these entries were changed – nothing else is read, so also many of them are quick (1.3.3.16).
	 * @return array<int,int>
	 */
	public function mtimesOf(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'mtime')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = (int)$row['mtime'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * All entries that are program files (CodeTypes): file id and owner – for reading them anew once.
	 *
	 * @return array<int,array{file_id:int,owner:string}>
	 */
	public function codeDocs(): array {
		// One pass over the names, sorted out here: 250 endings as LIKE conditions made the
		// database compare every name 250 times (1.1.0.2: the installer seemed to hang).
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'name')->from('fundus_docs')
			->where($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')));
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			if (CodeTypes::isCode((string)$row['name'])) {
				$out[] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner']];
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** All music entries (by MIME type or ending, AudioTags): file id and owner – for reading them once (1.1.0.66). */
	public function audioDocs(): array {
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'name', 'mimetype')->from('fundus_docs')
			->where($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')));
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			if (AudioTags::isAudio((string)$row['mimetype'], (string)$row['name'])) {
				$out[] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner']];
			}
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Songs with a cover in their file in one folder (not below it): an album's cover for its songs
	 * without one (1.1.1.9). @return list<array{file_id:int,path:string,mtime:int}>
	 */
	public function coveredInFolder(string $owner, string $dir): array {
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'path', 'mtime')->from('fundus_docs')
			->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)))
			->andWhere($qb->expr()->eq('thumb', $qb->createNamedParameter('@')))
			->andWhere($qb->expr()->like('path', $qb->createNamedParameter($this->escapeLike(rtrim($dir, '/')) . '/%')))
			->setMaxResults(500);
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			if (dirname((string)$row['path']) === $dir) {
				$out[] = ['file_id' => (int)$row['file_id'], 'path' => (string)$row['path'], 'mtime' => (int)$row['mtime']];
			}
		}
		$r->closeCursor();
		return $out;
	}

		/**
	 * One owner's music with path, cover mark and stored tags (online covers, 1.1.1.8).
	 * @return list<array{file_id:int,path:string,thumb:string,content:string}>
	 */
	public function audioRows(string $owner): array {
		$rows = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'path', 'name', 'mimetype', 'thumb')->from('fundus_docs')
			->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)))
			->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')));
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			if (AudioTags::isAudio((string)$row['mimetype'], (string)$row['name'])) {
				$rows[(int)$row['file_id']] = ['file_id' => (int)$row['file_id'], 'path' => (string)$row['path'], 'thumb' => (string)($row['thumb'] ?? '')];
			}
		}
		$r->closeCursor();
		foreach ($this->contents(array_keys($rows)) as $id => $c) {
			$rows[$id]['content'] = $c;
		}
		return array_values(array_map(fn ($x) => $x + ['content' => ''], $rows));
	}

	/**
	 * Most recent documents of one owner (used when searching without words).
	 *
	 * @return array<int,array>
	 */
	public function recentDocs(string $owner, int $limit, string $type = '', string $sort = 'date',
		string $folder = '', ?int $from = null, ?int $to = null, bool $childrenOnly = false, array $pinnedIds = [], array $exts = [],
		array $areas = [], ?array $side = null): array {
		$own = $this->recentQuery(function (IQueryBuilder $qb) use ($owner, $folder, $childrenOnly, $side): void {
			$me = $qb->createNamedParameter($owner);
			if ($side === null) {
				$qb->where($qb->expr()->eq('owner', $me));
			} else {
				// the same, said as a range and in the order of the index (owner, mtime): with "=" MariaDB reads the index
				// from its end, past all newer entries, instead of starting at the cursor (0.6 s against 0.002 s of 400 000)
				$qb->where($qb->expr()->gte('owner', $me))->andWhere($qb->expr()->lte('owner', $me))
					->orderBy('owner', $side['up'] ? 'ASC' : 'DESC');
			}
			// Folder and period already in the database: otherwise only the newest 2 000 entries of
			// everything were looked at, and an older folder showed "no matches".
			$folder = trim($folder, '/');
			if ($folder !== '') {
				$qb->andWhere($qb->expr()->like('path', $qb->createNamedParameter('/' . $this->db->escapeLikeParameter($folder) . '/%')));
				if ($childrenOnly) {
					// Only what lies directly in the folder (like a file browser), not everything below.
					$qb->andWhere($qb->expr()->notLike('path', $qb->createNamedParameter('/' . $this->db->escapeLikeParameter($folder) . '/%/%')));
				}
			}
		}, $limit, $type, $sort, $from, $to, $pinnedIds, $exts, $side);
		if ($areas === [] || $childrenOnly) {
			return $own;
		}
		// Other people's files the user sees (shares, group folders, external storages – 1.1.1.123):
		// found by their place in the storage; their path in the user's files comes later
		// (SharedAccess::map). Areas: storage + folder inside it (SharedAccess::areas).
		$shared = $this->recentQuery(function (IQueryBuilder $qb) use ($owner, $areas): void {
			$or = [];
			foreach (array_slice($areas, 0, 300) as $a) {
				$st = $qb->createNamedParameter((int)$a['storage'], IQueryBuilder::PARAM_INT);
				if ($a['root'] === '') {
					$or[] = '`storage` = ' . $st;
				} else {
					$or[] = '(`storage` = ' . $st . ' AND (`path` = ' . $qb->createNamedParameter((string)$a['root'])
						. ' OR `path` LIKE ' . $qb->createNamedParameter($this->db->escapeLikeParameter((string)$a['root']) . '/%') . '))';
				}
			}
			$qb->where($qb->expr()->neq('owner', $qb->createNamedParameter($owner)))
				->andWhere($qb->expr()->in('file_id', $qb->createFunction('(SELECT `fileid` FROM `*PREFIX*filecache` WHERE ' . implode(' OR ', $or) . ')')));
		}, $limit, $type, $sort, $from, $to, $pinnedIds, $exts, $side);
		if ($shared === []) {
			return $own;
		}
		$all = $own + $shared;
		$byName = str_starts_with($sort, 'name');
		$asc = in_array($sort, ['date_asc', 'name'], true);
		uasort($all, function ($a, $b) use ($byName, $asc) {
			$c = $byName ? strnatcasecmp((string)$a['name'], (string)$b['name']) : ((int)$a['mtime'] <=> (int)$b['mtime']);
			return $asc ? $c : -$c;
		});
		return array_slice($all, 0, $limit, true);
	}

	/**
	 * The entries around one of them, in the order and with the filter of recentDocs (1.3.3.11, Jo: the open document
	 * is known – the database gives what stands before and after it, nothing is searched for): it and up to $half - 1
	 * after it, up to $half before it. Read from its own place, however far down the list that is.
	 *
	 * @return array<int,array> in list order; [] = the entry is not in this list
	 */
	public function docsAround(int $id, int $half, string $owner, string $type, string $sort, string $folder, ?int $from, ?int $to,
		array $pinnedIds, array $exts, array $areas): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('mtime', 'name')->from('fundus_docs')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		if (!$row) {
			return [];
		}
		$byName = str_starts_with($sort, 'name');
		$asc = in_array($sort, ['date_asc', 'name'], true);
		$val = $byName ? (string)$row['name'] : (int)$row['mtime'];
		$way = fn (bool $up) => $byName ? ($up ? 'name' : 'name_desc') : ($up ? 'date_asc' : 'date');
		$get = fn (bool $up, bool $self) => $this->recentDocs($owner, $half, $type, $way($up), $folder, $from, $to, false, $pinnedIds, $exts, $areas,
			['val' => $val, 'id' => $id, 'up' => $up, 'self' => $self]);
		$after = $get($asc, true);
		if (!isset($after[$id])) {
			return [];
		}
		return array_reverse($get(!$asc, false), true) + $after;
	}

	/**
	 * Owner of each of these entries (1.1.1.123).
	 * @param int[] $ids
	 * @return array<int,string>
	 */
	public function ownersOf(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'owner')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = (string)$row['owner'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** recentDocs: one query – $scope sets whose files, the rest is the same for all. @return array<int,array> */
	private function recentQuery(\Closure $scope, int $limit, string $type, string $sort, ?int $from, ?int $to, array $pinnedIds, array $exts,
		?array $side = null): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'path', 'name', 'mimetype', 'size', 'mtime', 'title', 'tags', 'status', 'kind', 'thumb', 'note')
			->from('fundus_docs');
		$scope($qb);
		// file endings typed as ext:docx (1.1.1.99)
		if ($exts !== []) {
			$or = [];
			foreach ($exts as $x) {
				$or[] = $qb->expr()->like($qb->func()->lower('name'), $qb->createNamedParameter('%.' . $this->db->escapeLikeParameter(mb_strtolower((string)$x, 'UTF-8'))));
			}
			$qb->andWhere($qb->expr()->orX(...$or));
		}
		if ($from !== null) {
			$qb->andWhere($qb->expr()->gte('mtime', $qb->createNamedParameter($from, IQueryBuilder::PARAM_INT)));
		}
		if ($to !== null) {
			$qb->andWhere($qb->expr()->lte('mtime', $qb->createNamedParameter($to, IQueryBuilder::PARAM_INT)));
		}
		// Narrow down in the database where the kind follows from the MIME type alone.
		// Several kinds ("image,video"): only if every one of them follows from the MIME type.
		$likes = ['folder' => 'httpd/unix-directory', 'video' => 'video/%', 'audio' => 'audio/%', 'image' => 'image/%', 'pdf' => 'application/pdf', 'mail' => 'message/%'];
		$kinds = SearchService::typeList($type);
		// indexed mails (1.1.1.120): in "All" too (1.1.2.16, Jo – they were missing there); left out only
		// when other kinds are chosen (PDF, pictures …) or a condition no mail can meet
		$real = array_values(array_diff($kinds, ['names', 'unread', 'pinned', 'ocr']));
		$noMail = in_array('ocr', $kinds, true) || in_array('names', $kinds, true);
		// hidden with the mail button's third state (1.1.2.28): "-mail"
		$hideMail = in_array('mail', SearchService::hiddenList($type), true);
		if (($real !== [] && !in_array('mail', $real, true)) || ($real === [] && $noMail) || $hideMail) {
			$qb->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)));
		}
		$byName = in_array('names', $kinds, true);
		if (in_array('unread', $kinds, true)) {
			// mails not yet read in the mailbox (1.1.8.23; 1.1.8.25: only for mails) – other kinds chosen
			// beside it stay, alone it means the unread mails only
			$unseen = $qb->expr()->in('file_id', $qb->createFunction('(SELECT ' . MailService::BASE . ' + m.id FROM *PREFIX*fundus_mail m WHERE m.seen = 0)'));
			$qb->andWhere($real === [] ? $unseen : $qb->expr()->orX($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)), $unseen));
		}
		if (in_array('pinned', $kinds, true)) {
			// only the user's pinned entries ([-1]: none pinned – nothing found)
			$qb->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($pinnedIds ?: [-1], IQueryBuilder::PARAM_INT_ARRAY)));
		}
		if (in_array('ocr', $kinds, true)) {
			// PDFs that went through text recognition, recognised or failed (1.1.1.106, Jo)
			$qb->andWhere($qb->expr()->in('file_id', $qb->createFunction('(SELECT file_id FROM *PREFIX*fundus_ocr WHERE state IN (' . OcrService::ST_DONE . ', ' . OcrService::ST_FAILED . '))')));
		}
		// kinds left out (1.1.2.29): what the database can tell already here – the rest (Office,
		// text, other: by name) leaves the list in SearchService::isHidden
		foreach (SearchService::hiddenList($type) as $h) {   // commits: once per update
			$notKind = fn (string $k) => $qb->expr()->orX($qb->expr()->isNull('kind'), $qb->expr()->neq('kind', $qb->createNamedParameter($k)));
			if ($h === 'folder') {
				$qb->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')));
			} elseif ($h === 'pdf') {
				$qb->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('application/pdf')));
			} elseif ($h === 'audio') {
				$qb->andWhere($qb->expr()->notLike('mimetype', $qb->createNamedParameter('audio/%')));
			} elseif ($h === 'media') {
				$qb->andWhere($qb->expr()->notLike('mimetype', $qb->createNamedParameter('image/%')))
					->andWhere($qb->expr()->notLike('mimetype', $qb->createNamedParameter('video/%')));
			} elseif ($h === 'clip') {
				$qb->andWhere($notKind('clip'));
			} elseif ($h === 'code') {
				$this->syncCodeKinds();
				$qb->andWhere($notKind('code'));
			} elseif ($h === 'pinned' && $pinnedIds !== []) {
				$qb->andWhere($qb->expr()->notIn('file_id', $qb->createNamedParameter($pinnedIds, IQueryBuilder::PARAM_INT_ARRAY)));
			} elseif ($h === 'ocr') {
				$qb->andWhere($qb->expr()->notIn('file_id', $qb->createFunction('(SELECT file_id FROM *PREFIX*fundus_ocr WHERE state IN (' . OcrService::ST_DONE . ', ' . OcrService::ST_FAILED . '))')));
			}
		}
		$kinds = array_values(array_diff($kinds, ['names', 'unread', 'pinned', 'ocr']));
		$mimeLikes = array_map(fn ($k) => $likes[$k] ?? null, $kinds);
		if ($kinds === ['clip']) {
			$qb->andWhere($qb->expr()->eq('kind', $qb->createNamedParameter('clip')));
		} elseif ($kinds === ['code']) {
			// program files: by the mark kept with each entry (1.1.0.49) – the database finds them
			// through its index (owner, kind, mtime) instead of comparing every name with 268 endings
			$this->syncCodeKinds();
			$qb->andWhere($qb->expr()->eq('kind', $qb->createNamedParameter('code')));
		} elseif ($kinds !== [] && !in_array(null, $mimeLikes, true)) {
			$or = [];
			foreach ($mimeLikes as $like) {
				$or[] = $qb->expr()->like('mimetype', $qb->createNamedParameter($like));
			}
			$qb->andWhere($qb->expr()->orX(...$or));
		} elseif ($kinds === [] && $byName) {
			$qb->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')));
		}
		$qb
			->addOrderBy(str_starts_with($sort, 'name') ? 'name' : 'mtime',
				in_array($sort, ['date_asc', 'name'], true) ? 'ASC' : 'DESC')
			// entries of the same moment or name: always in the same order, so parts of the list fit together
			->addOrderBy('file_id', in_array($sort, ['date_asc', 'name'], true) ? 'ASC' : 'DESC')
			->setMaxResults($limit);
		if ($side !== null) {
			// only one side of an entry (docsAround); entries of the same moment or name: by their number
			$col = str_starts_with($sort, 'name') ? 'name' : 'mtime';
			$v = $qb->createNamedParameter($side['val'], $col === 'name' ? IQueryBuilder::PARAM_STR : IQueryBuilder::PARAM_INT);
			$n = $qb->createNamedParameter($side['id'], IQueryBuilder::PARAM_INT);
			$x = $qb->expr();
			$qb->andWhere($side['up'] ? $x->gte($col, $v) : $x->lte($col, $v))
				->andWhere($x->orX(
					$x->neq($col, $v),
					$side['up'] ? ($side['self'] ? $x->gte('file_id', $n) : $x->gt('file_id', $n)) : ($side['self'] ? $x->lte('file_id', $n) : $x->lt('file_id', $n))
				));
		}
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[(int)$row['file_id']] = $row;
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Brings the mark "code" up to date for all entries – once after the update that brings it
	 * (1.1.0.49), and again whenever the list of program endings changes (a MiniMark that knows
	 * more languages). Then nothing until the next change: the indexer sets the mark itself.
	 * Uses the same rule as the list (CodeTypes::isCodeDoc); clips keep their own mark.
	 */
	public function syncCodeKinds(): void {
		$want = CodeTypes::fingerprint();
		if ($this->config->getAppValue('fundus', 'code_kinds', '') === $want) {
			return;
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'name', 'mimetype', 'kind')->from('fundus_docs')
			->where($qb->expr()->orX(
				$qb->expr()->eq('kind', $qb->createNamedParameter('')),
				$qb->expr()->eq('kind', $qb->createNamedParameter('code')),
				$qb->expr()->isNull('kind')
			));
		$r = $qb->executeQuery();
		$set = [];
		$clear = [];
		while ($row = $r->fetch()) {
			$code = CodeTypes::isCodeDoc((string)$row['mimetype'], (string)$row['name']);
			$is = (string)($row['kind'] ?? '') === 'code';
			if ($code && !$is) {
				$set[] = (int)$row['file_id'];
			} elseif (!$code && $is) {
				$clear[] = (int)$row['file_id'];
			}
		}
		$r->closeCursor();
		foreach (['code' => $set, '' => $clear] as $kind => $ids) {
			foreach (array_chunk($ids, self::CHUNK) as $chunk) {
				$up = $this->db->getQueryBuilder();
				$up->update('fundus_docs')
					->set('kind', $up->createNamedParameter((string)$kind))
					->where($up->expr()->in('file_id', $up->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
					->executeStatement();
				$this->tree()->refresh($chunk);
			}
		}
		$this->config->setAppValue('fundus', 'code_kinds', $want);
	}

	/** Texts up to this size get no word list: reading them whole is quick anyway. */
	public const WORDS_FROM = 32768;

	/**
	 * The distinct words of a text, lower case, once each, separated by spaces (1.1.0.50) – what
	 * "best match" needs to know whether a typed word stands in the text: the same answer as the
	 * whole text gives for a word of letters and digits (see SearchService::literalFirst), at about
	 * a tenth of the size. '' for short texts (they are read whole).
	 */
	public static function wordList(string $content): string {
		if (strlen($content) <= self::WORDS_FROM || !preg_match_all('/[\p{L}\p{N}]+/u', $content, $m)) {
			return '';
		}
		$seen = [];
		foreach ($m[0] as $w) {
			$seen[mb_strtolower($w)] = true;
		}
		return implode(' ', array_keys($seen));
	}

	/**
	 * What "best match" reads to check the typed words: the word list where there is one, else the
	 * text (short texts, lists not made yet, or $whole for words with other characters).
	 *
	 * @return array<int,string> file_id => word list or text
	 */
	public function literalTexts(array $fileIds, bool $whole): array {
		if ($whole) {
			return $this->contents($fileIds);
		}
		$out = [];
		$need = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'words')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$w = self::textOf($row['words']);
				if ($w !== '') {
					$out[(int)$row['file_id']] = $w;
				} else {
					$need[] = (int)$row['file_id'];
				}
			}
			$r->closeCursor();
		}
		return $need === [] ? $out : $out + $this->contents($need);
	}

	/**
	 * Makes the word lists for entries that have none yet (after the update that brought them),
	 * from the text already stored – no file is read again. Some at a time until $deadline.
	 *
	 * @return int|null entries done; null = all are done (nothing is looked for any more)
	 */
	public function fillWordLists(float $deadline): ?int {
		if ($this->config->getAppValue('fundus', 'words_filled', '') === '1') {
			return null;
		}
		$done = 0;
		$batch = 500;
		// onwards by file id: each batch starts where the last one ended (no new look over the done ones)
		$last = (int)$this->config->getAppValue('fundus', 'words_last', '0');
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			// first only the length of each text: short ones need no list and their text is not read
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->selectAlias($qb->func()->octetLength('content'), 'len')->from('fundus_docs')
				->where($qb->expr()->isNull('words'))
				->andWhere($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->orderBy('file_id', 'ASC')
				->setMaxResults($batch);
			$r = $qb->executeQuery();
			$short = [];
			$long = [];
			$n = 0;
			while ($row = $r->fetch()) {
				$id = (int)$row['file_id'];
				$n++;
				$last = max($last, $id);
				if ((int)($row['len'] ?? 0) > self::WORDS_FROM) {
					$long[] = $id;
				} else {
					$short[] = $id;
				}
			}
			$r->closeCursor();
			if ($n === 0) {
				$this->config->setAppValue('fundus', 'words_filled', '1');
				return $done === 0 ? null : $done;
			}
			// saved together (1.1.0.51): the short ones (no list) in one statement, the lists in one
			// transaction – one by one, every change waited for the disk (about 7 entries a second)
			$lists = [];
			foreach (array_chunk($long, 20) as $chunk) {
				foreach ($this->contents($chunk) as $id => $c) {
					$lists[$id] = self::wordList($c);
				}
			}
			OneCommit::run($this->db, function () use ($short, $lists): void {
				if ($short !== []) {
					foreach (array_chunk($short, self::CHUNK) as $chunk) {
						$up = $this->db->getQueryBuilder();
						$up->update('fundus_docs')
							->set('words', $up->createNamedParameter(''))
							->where($up->expr()->in('file_id', $up->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
							->executeStatement();
					}
				}
				foreach ($lists as $id => $w) {
					$up = $this->db->getQueryBuilder();
					$up->update('fundus_docs')
						->set('words', $up->createNamedParameter($w, IQueryBuilder::PARAM_LOB))
						->where($up->expr()->eq('file_id', $up->createNamedParameter($id, IQueryBuilder::PARAM_INT)))
						->executeStatement();
				}
			});
			$done += $n;
			$this->config->setAppValue('fundus', 'words_last', (string)$last);
		}
		return $done;
	}

	/**
	 * Adds the sequence terms (1.2.6.9, Tokenizer::compounds) to entries read before, from what the index
	 * holds – no file is read again. Entries saved since the first run have them already. Some at a
	 * time until $deadline, onwards by file id.
	 *
	 * @param callable(array,string):array<string,int> $weigh entry row and its text → term weights
	 * @return int|null entries done; null = all are done
	 */
	public function fillCompounds(float $deadline, callable $weigh, ?callable $report = null): ?int {
		// 1.2.6.16: the narrower rule for running text – the sequence terms made so far are removed and
		// every entry gets them anew (from the text the index holds, no file read again)
		$rule = $this->config->getAppValue('fundus', 'compounds_rule', '');
		if ($rule !== self::COMPOUND_RULE) {
			// an update with a new rule on an index made before (not a fresh install): the users are told the
			// database is reorganized in the background (1.2.6.32, Jo)
			if ($rule !== '') {
				$this->config->setAppValue('fundus', 'reorg', self::COMPOUND_RULE);
			}
			foreach (['compounds_filled', 'compounds_since', 'compounds_last', 'compounds_purge_last'] as $k) {
				$this->config->deleteAppValue('fundus', $k);
			}
			$this->config->setAppValue('fundus', 'compounds_purge', '1');
			$this->config->setAppValue('fundus', 'compounds_rule', self::COMPOUND_RULE);
		}
		if ($this->config->getAppValue('fundus', 'compounds_filled', '') === '1') {
			return null;
		}
		if ($this->config->getAppValue('fundus', 'compounds_purge', '') === '1' && !$this->purgeCompounds($deadline, $report)) {
			return 0;   // the removal goes on in the next run
		}
		$since = (int)$this->config->getAppValue('fundus', 'compounds_since', '0');
		if ($since === 0) {
			$since = time();
			$this->config->setAppValue('fundus', 'compounds_since', (string)$since);
		}
		$last = (int)$this->config->getAppValue('fundus', 'compounds_last', '0');
		$done = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			// where the time goes, step by step (1.2.6.15 – measuring aid: a step of 500 took minutes on Jo's server)
			$tm = ['rows' => 0, 'kb' => 0, 'terms' => 0, 'new' => 0, 'posts' => 0, 'select' => 0.0, 'texts' => 0.0, 'weigh' => 0.0,
				'lookup' => 0.0, 'insert_terms' => 0.0, 'insert_posts' => 0.0, 'commit' => 0.0, 'heavy' => []];
			$lap = microtime(true);
			$took = function (string $k) use (&$tm, &$lap): void {
				$now = microtime(true);
				$tm[$k] += $now - $lap;
				$lap = $now;
			};
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'name', 'path', 'title', 'tags', 'mimetype')->from('fundus_docs')
				->where($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->lt('indexed_at', $qb->createNamedParameter($since, IQueryBuilder::PARAM_INT)))
				->orderBy('file_id', 'ASC')
				->setMaxResults(500);
			$r = $qb->executeQuery();
			$rows = [];
			while ($row = $r->fetch()) {
				$rows[(int)$row['file_id']] = $row;
			}
			$r->closeCursor();
			$took('select');
			if ($rows === []) {
				$this->config->setAppValue('fundus', 'compounds_filled', '1');
				// after a reorganization the tables hold the space of what was removed: given back at night (1.2.6.33)
				if ($this->config->getAppValue('fundus', 'reorg', '') !== '') {
					$this->config->setAppValue('fundus', 'optimize_due', '1');
				}
				return $done === 0 ? null : $done;
			}
			// the texts 20 at a time (1.2.6.13): 500 long PDF texts at once could exceed the memory a cron
			// process may use – it then died without a word, and the work stood still
			$weights = [];
			$all = [];
			foreach (array_chunk(array_keys($rows), 20) as $chunk) {
				$texts = $this->contents($chunk);
				$took('texts');
				foreach ($texts as $t) {
					$tm['kb'] += strlen($t) / 1024;
				}
				foreach ($chunk as $id) {
					$weights[$id] = $weigh($rows[$id], $texts[$id] ?? '');
					foreach ($weights[$id] as $k => $x) {
						$all[(string)$k] = true;
					}
					// the entries with the most terms, for the report (1.2.6.20 – which files make a step slow)
					$tm['heavy'][] = [count($weights[$id]), (string)$rows[$id]['path']];
				}
				usort($tm['heavy'], fn ($a, $b) => $b[0] <=> $a[0]);
				$tm['heavy'] = array_slice($tm['heavy'], 0, 3);
				unset($texts);
				$took('weigh');
			}
			// as termIds(), in its two parts, timed apart
			$stems = array_map('strval', array_keys($all));
			$termIds = $stems === [] ? [] : $this->lookupTerms($stems);
			$took('lookup');
			$missing = array_values(array_diff($stems, array_map('strval', array_keys($termIds))));
			if ($missing !== []) {
				$this->insertTerms($missing);
				$took('insert_terms');
				$termIds += $this->lookupTerms($missing);
				$took('lookup');
			}
			$tm['rows'] = count($rows);
			$tm['terms'] = count($stems);
			$tm['new'] = count($missing);
			$post = [];
			foreach ($weights as $id => $w) {
				foreach ($w as $k => $x) {
					if (isset($termIds[(string)$k])) {
						$post[] = [$termIds[(string)$k], $id, (int)$x];
					}
				}
			}
			// an entry saved anew meanwhile has its terms already: those rows are skipped by the database
			// (1.2.6.12 – a DELETE of 300 term/file pairs before each insert made the database look
			// through all postings: hours for the "word lists")
			OneCommit::rows($this->db, 'fundus_post', ['term_id', 'file_id', 'weight'], $post);
			$took('insert_posts');
			$took('commit');
			$last = max(array_keys($rows));
			$done += count($rows);
			$this->config->setAppValue('fundus', 'compounds_last', (string)$last);
			if ($post !== []) {
				$this->markChanged();
			}
			$tm['posts'] = count($post);
			if ($report !== null) {
				$report($tm);
			}
		}
		return $done;
	}

	/**
	 * Entries whose stored text holds encoded data (1.2.6.18, TextExtractor::hasBlobs), onwards by file id from
	 * $after, files only (not mails), $limit entries looked at.
	 * @return array{rows: array<int,array{file_id:int,owner:string}>, last: int, seen: int}
	 */
	public function docsWithBlobs(int $after, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner')->from('fundus_docs')
			->where($qb->expr()->gt('file_id', $qb->createNamedParameter($after, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->orderBy('file_id', 'ASC')
			->setMaxResults($limit);
		$r = $qb->executeQuery();
		$owners = [];
		while ($row = $r->fetch()) {
			$owners[(int)$row['file_id']] = (string)$row['owner'];
		}
		$r->closeCursor();
		$out = [];
		foreach (array_chunk(array_keys($owners), 20) as $chunk) {   // texts 20 at a time (1.2.6.13)
			foreach ($this->contents($chunk) as $id => $text) {
				if (TextExtractor::hasBlobs($text)) {
					$out[] = ['file_id' => $id, 'owner' => $owners[$id]];
				}
			}
		}
		return ['rows' => $out, 'last' => $owners === [] ? $after : max(array_keys($owners)), 'seen' => count($owners)];
	}

	/** PDFs whose stored text is nonsense or has its words sticking together, by file id (1.3.6.20, 1.3.6.22, TextSound). As docsWithBlobs(). */
	public function docsBroken(int $after, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner')->from('fundus_docs')
			->where($qb->expr()->gt('file_id', $qb->createNamedParameter($after, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
			->orderBy('file_id', 'ASC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		$owners = [];
		while ($row = $r->fetch()) {
			$owners[(int)$row['file_id']] = (string)$row['owner'];
		}
		$r->closeCursor();
		$out = [];
		foreach ($this->heads(array_keys($owners), 4000, false) as $id => $text) {
			if (TextSound::marked($text) || TextSound::tight($text) || TextSound::joined($text) || TextSound::broken($text)) {
				$out[] = ['file_id' => $id, 'owner' => $owners[$id]];
			}
		}
		return ['rows' => $out, 'last' => $owners === [] ? $after : max(array_keys($owners)), 'seen' => count($owners)];
	}

	/** Office files that are in the index by their name only, by file id (1.3.6.79: the old formats, and templates and files with macros). As docsBroken(). */
	public function docsUnread(int $after, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$ends = array_map(fn ($e) => $qb->expr()->iLike('name', $qb->createNamedParameter('%.' . $e)), TextExtractor::OFFICE_ENDINGS);
		$qb->select('file_id', 'owner')->from('fundus_docs')
			->where($qb->expr()->gt('file_id', $qb->createNamedParameter($after, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('status', $qb->createNamedParameter(self::STATUS_OK, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->neq('mimetype', $qb->createNamedParameter('httpd/unix-directory')))
			->andWhere($qb->expr()->orX($qb->expr()->in('mimetype', $qb->createNamedParameter(TextExtractor::OFFICE_OLD, IQueryBuilder::PARAM_STR_ARRAY)), ...$ends))
			->orderBy('file_id', 'ASC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		$owners = [];
		while ($row = $r->fetch()) {
			$owners[(int)$row['file_id']] = (string)$row['owner'];
		}
		$r->closeCursor();
		$text = $this->heads(array_keys($owners), 40, false);
		$out = [];
		foreach ($owners as $id => $owner) {
			if (trim((string)($text[$id] ?? '')) === '') {
				$out[] = ['file_id' => $id, 'owner' => $owner];
			}
		}
		return ['rows' => $out, 'last' => $owners === [] ? $after : max(array_keys($owners)), 'seen' => count($owners)];
	}

	/**
	 * Deletes terms that no entry uses any more (1.2.6.18), ids $after+1 … $after+$span, none above $top (a term
	 * made after the clean-up started may be waiting for its postings). @return int terms deleted
	 */
	public function deleteUnusedTerms(int $after, int $span, int $top): int {
		$to = min($after + $span, $top);
		if ($to <= $after) {
			return 0;
		}
		// the terms of the range, and those of them any entry uses – the latter one per term through the
		// postings' primary key (term_id first; MySQL reads one index entry per term, "index for group-by").
		// 1.2.6.21: the join before read every posting of a frequent word – 62 s for 20 000 ids on Jo's server.
		$r = $this->db->executeQuery('SELECT id FROM `*PREFIX*fundus_terms` WHERE id > ? AND id <= ?', [$after, $to]);
		$all = [];
		while (($id = $r->fetchOne()) !== false) {
			$all[(int)$id] = true;
		}
		$r->closeCursor();
		if ($all === []) {
			return 0;
		}
		$r = $this->db->executeQuery('SELECT term_id FROM `*PREFIX*fundus_post` WHERE term_id > ? AND term_id <= ? GROUP BY term_id', [$after, $to]);
		while (($id = $r->fetchOne()) !== false) {
			unset($all[(int)$id]);
		}
		$r->closeCursor();
		$ids = array_keys($all);
		foreach (array_chunk($ids, 1000) as $chunk) {
			$d = $this->db->getQueryBuilder();
			$d->delete('fundus_terms')->where($d->expr()->in('id', $d->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$d->executeStatement();
		}
		return count($ids);
	}

	/** @var int[]|null all file ids in order, for docsAt() – read anew for each measurement */
	private ?array $sampleIds = null;

	public function forgetSample(): void {
		$this->sampleIds = null;
	}

	/**
	 * $limit entries from position $offset (by file id) with names and stored text – spread by position, not
	 * by file id (1.2.6.25: mails' ids lie far above the files'). For the measurement.
	 */
	public function docsAt(int $offset, int $limit): array {
		// the file id at that position once from all ids (a large OFFSET would walk the table for each run)
		if ($this->sampleIds === null) {
			$this->sampleIds = [];
			$r = $this->db->executeQuery('SELECT file_id FROM `*PREFIX*fundus_docs` ORDER BY file_id');
			while (($id = $r->fetchOne()) !== false) {
				$this->sampleIds[] = (int)$id;
			}
			$r->closeCursor();
		}
		if (!isset($this->sampleIds[$offset])) {
			return [];
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'name', 'path', 'title', 'tags', 'content')->from('fundus_docs')
			->where($qb->expr()->gte('file_id', $qb->createNamedParameter($this->sampleIds[$offset], IQueryBuilder::PARAM_INT)))
			->orderBy('file_id', 'ASC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		$rows = $r->fetchAll();
		$r->closeCursor();
		return $rows;
	}

	/** The highest term id (0: none). */
	public function maxTermId(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->max('id'))->from('fundus_terms');
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** Raised when the rule for sequence terms changes: they are removed and made anew. */
	private const COMPOUND_RULE = '3';   // 1.2.6.28: allow-list for running text

	/**
	 * Removes every sequence term (a term with "_" – word stems never hold one) and its postings, through
	 * the term table by id, 5 000 at a time, until $deadline (1.2.6.16). Entries read meanwhile lose theirs
	 * too: the filling afterwards starts from the end of the removal, so it takes them again.
	 *
	 * @return bool true when all are removed
	 */
	private function purgeCompounds(float $deadline, ?callable $report): bool {
		$last = (int)$this->config->getAppValue('fundus', 'compounds_purge_last', '0');
		$top = 0;   // the highest term id: how far the removal has come (1.2.6.17, for occ fundus:index)
		if ($report !== null) {
			$top = $this->maxTermId();
		}
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			$t0 = microtime(true);
			$qb = $this->db->getQueryBuilder();
			$qb->select('id', 'term')->from('fundus_terms')
				->where($qb->expr()->gt('id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->orderBy('id', 'ASC')
				->setMaxResults(5000);
			$r = $qb->executeQuery();
			$ids = [];
			$seen = 0;
			while ($row = $r->fetch()) {
				$seen++;
				$last = (int)$row['id'];
				if (str_contains((string)$row['term'], '_')) {
					$ids[] = (int)$row['id'];
				}
			}
			$r->closeCursor();
			$posts = 0;
			foreach (array_chunk($ids, 500) as $chunk) {
				$posts += OneCommit::run($this->db, function () use ($chunk): int {
					$d = $this->db->getQueryBuilder();
					$d->delete('fundus_post')->where($d->expr()->in('term_id', $d->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
					$gone = $d->executeStatement();
					$d = $this->db->getQueryBuilder();
					$d->delete('fundus_terms')->where($d->expr()->in('id', $d->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
					$d->executeStatement();
					return $gone;
				});
			}
			$this->config->setAppValue('fundus', 'compounds_purge_last', (string)$last);
			if ($ids !== []) {
				$this->markChanged();
			}
			if ($report !== null) {
				$report(['purge' => true, 'seen' => $seen, 'terms' => count($ids), 'posts' => $posts, 'secs' => microtime(true) - $t0,
					'last' => $last, 'top' => max($top, $last)]);
			}
			if ($seen < 5000) {
				$this->config->deleteAppValue('fundus', 'compounds_purge');
				$this->config->setAppValue('fundus', 'compounds_since', (string)time());
				return true;
			}
		}
		return false;
	}

	/**
	 * Memory (1.2.6.26, Jo: "show the memory built in and how much of it is set aside for the database"):
	 * the server's from /proc/meminfo, MySQL's buffer pool – its size, how much holds data, and how often a
	 * read had to go to the disk since MySQL started. Values that cannot be read are left out (null).
	 * @return array{ram:?int, available:?int, swap:?int, swapFree:?int, pool:?int, poolData:?int, poolFree:?int, reads:?int, requests:?int, uptime:?int}
	 */
	public function memoryInfo(): array {
		$out = ['ram' => null, 'available' => null, 'swap' => null, 'swapFree' => null, 'pool' => null, 'poolData' => null,
			'poolFree' => null, 'reads' => null, 'requests' => null, 'uptime' => null];
		$mem = @file_get_contents('/proc/meminfo');
		if (is_string($mem)) {
			foreach (['MemTotal' => 'ram', 'MemAvailable' => 'available', 'SwapTotal' => 'swap', 'SwapFree' => 'swapFree'] as $k => $o) {
				if (preg_match('/^' . $k . ':\s+(\d+)\s*kB/m', $mem, $m)) {
					$out[$o] = (int)$m[1] * 1024;
				}
			}
		}
		$provider = method_exists($this->db, 'getDatabaseProvider') ? $this->db->getDatabaseProvider() : '';
		if ($provider !== 'mysql') {
			return $out;
		}
		try {
			$out['pool'] = (int)$this->db->executeQuery('SELECT @@innodb_buffer_pool_size')->fetchOne();
			$st = [];
			$r = $this->db->executeQuery("SHOW GLOBAL STATUS WHERE Variable_name IN ('Innodb_buffer_pool_pages_data', "
				. "'Innodb_buffer_pool_pages_free', 'Innodb_page_size', 'Innodb_buffer_pool_reads', 'Innodb_buffer_pool_read_requests', 'Uptime')");
			while ($row = $r->fetch()) {
				$row = array_values($row);
				$st[strtolower((string)$row[0])] = (int)$row[1];
			}
			$r->closeCursor();
			$page = $st['innodb_page_size'] ?? 16384;
			$out['poolData'] = isset($st['innodb_buffer_pool_pages_data']) ? $st['innodb_buffer_pool_pages_data'] * $page : null;
			$out['poolFree'] = isset($st['innodb_buffer_pool_pages_free']) ? $st['innodb_buffer_pool_pages_free'] * $page : null;
			$out['reads'] = $st['innodb_buffer_pool_reads'] ?? null;
			$out['requests'] = $st['innodb_buffer_pool_read_requests'] ?? null;
			$out['uptime'] = $st['uptime'] ?? null;
		} catch (\Throwable $e) {
			// not allowed to read the status: the figures stay empty
		}
		return $out;
	}

	/**
	 * Where the index space goes (1.2.6.22, Jo: "mainly to make the database smaller"), for occ fundus:status
	 * --space. Reads every term and posting once – takes minutes on a large index. Each part is reported
	 * through $part(name, array, seconds) as soon as it is known.
	 */
	public function spaceReport(callable $part): void {
		// 1. sequence terms ("_" – word stems never hold one) and their postings
		$t0 = microtime(true);
		$seq = [];
		$r = $this->db->executeQuery("SELECT id FROM `*PREFIX*fundus_terms` WHERE term LIKE ? ESCAPE '!'", ['%!_%']);
		while (($id = $r->fetchOne()) !== false) {
			$seq[] = (int)$id;
		}
		$r->closeCursor();
		$posts = 0;
		foreach (array_chunk($seq, 1000) as $chunk) {
			$q = $this->db->getQueryBuilder();
			$q->select($q->func()->count('*'))->from('fundus_post')
				->where($q->expr()->in('term_id', $q->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$posts += (int)$q->executeQuery()->fetchOne();
		}
		$part('sequences', ['terms' => count($seq), 'posts' => $posts], microtime(true) - $t0);
		unset($seq);

		// 2. postings per entry: how many entries have how many, and what a lower limit per entry would save
		$t0 = microtime(true);
		$r = $this->db->executeQuery('SELECT COUNT(*) FROM `*PREFIX*fundus_post` GROUP BY file_id');
		$counts = [];
		while (($c = $r->fetchOne()) !== false) {
			$counts[] = (int)$c;
		}
		$r->closeCursor();
		$buckets = ['1–500' => [0, 0], '501–1 000' => [0, 0], '1 001–2 000' => [0, 0], '2 001–5 000' => [0, 0], 'over 5 000' => [0, 0]];
		$over = [1000 => 0, 2000 => 0, 3000 => 0];
		foreach ($counts as $c) {
			$k = $c <= 500 ? '1–500' : ($c <= 1000 ? '501–1 000' : ($c <= 2000 ? '1 001–2 000' : ($c <= 5000 ? '2 001–5 000' : 'over 5 000')));
			$buckets[$k][0]++;
			$buckets[$k][1] += $c;
			foreach ($over as $cap => $x) {
				if ($c > $cap) {
					$over[$cap] += $c - $cap;
				}
			}
		}
		$part('postings', ['entries' => count($counts), 'total' => array_sum($counts), 'buckets' => $buckets, 'over' => $over], microtime(true) - $t0);
		unset($counts);

		// 3. stored texts: their size, and packed (gzip level 6) on a sample of about 2 000 entries
		$t0 = microtime(true);
		$q = $this->db->getQueryBuilder();
		$q->select($q->func()->count('*'))->from('fundus_docs');
		$n = (int)$q->executeQuery()->fetchOne();
		$r = $this->db->executeQuery('SELECT SUM(LENGTH(content)) FROM `*PREFIX*fundus_docs`');
		$bytes = (int)$r->fetchOne();
		$r->closeCursor();
		$raw = 0;
		$packed = 0;
		$seen = 0;
		$done = [];
		$this->forgetSample();
		for ($i = 0; $i < 20 && $n > 0; $i++) {   // 20 runs of 100 entries, spread by position (1.2.6.25)
			foreach ($this->docsAt((int)floor($n * $i / 20), 100) as $row) {
				$c = (string)$row['content'];
				if ($c === '' || isset($done[(int)$row['file_id']])) {
					continue;   // a small index: the runs overlap
				}
				$done[(int)$row['file_id']] = true;
				$raw += strlen($c);
				$packed += strlen((string)gzcompress($c, 6));
				$seen++;
			}
		}
		$part('texts', ['entries' => $n, 'bytes' => $bytes, 'sample' => $seen, 'ratio' => $raw > 0 ? $packed / $raw : 1.0], microtime(true) - $t0);
	}

	/**
	 * Space of Fundus' tables in the database, in bytes (1.2.6.16, for occ fundus:status): name => [data,
	 * indexes, free]. MySQL/MariaDB and PostgreSQL; empty where the database does not tell.
	 */
	public function tableSizes(): array {
		$prefix = (string)$this->config->getSystemValue('dbtableprefix', 'oc_');
		$provider = method_exists($this->db, 'getDatabaseProvider') ? $this->db->getDatabaseProvider() : '';
		$out = [];
		try {
			if ($provider === 'mysql') {
				// MySQL 8 keeps these figures up to a day (1.2.6.20, Jo: unchanged after millions of rows deleted)
				try {
					$this->db->executeStatement('SET SESSION information_schema_stats_expiry = 0');
				} catch (\Throwable $e) {
					// MariaDB has no such setting – its figures are current anyway
				}
				$rows = $this->db->executeQuery('SELECT table_name AS n, data_length AS d, index_length AS i, data_free AS f '
					. 'FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE ?',
					[$prefix . 'fundus\_%'])->fetchAll();
			} elseif ($provider === 'postgres') {
				$rows = $this->db->executeQuery('SELECT relname AS n, pg_relation_size(c.oid) AS d, pg_indexes_size(c.oid) AS i, 0 AS f '
					. "FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE c.relkind = 'r' "
					. 'AND s.nspname = current_schema() AND relname LIKE ?', [$prefix . 'fundus\_%'])->fetchAll();
			} else {
				return [];
			}
		} catch (\Throwable $e) {
			return [];
		}
		foreach ($rows as $row) {
			$row = array_change_key_case($row, CASE_LOWER);
			$out[substr((string)$row['n'], strlen($prefix))] = [(int)$row['d'], (int)$row['i'], (int)$row['f']];
		}
		ksort($out);
		return $out;
	}

	/**
	 * Document type and sender of one entry (1.2.6.37). A row set by hand (manual) is kept; a row with
	 * nothing found is not written (no row = nothing known).
	 * @param array{0:string,1:string,2?:string} $cls type, sender, area (1.2.6.38)
	 */
	/** Which fields of an entry's class the user set by hand (fundus_class.manual, 1.2.6.55). */
	public const HAND_TYPE = 1;
	public const HAND_SENDER = 2;
	public const HAND_AREA = 4;
	public const HAND_SUBJECT = 8;

	/**
	 * What Fundus recognised for an entry (1.2.6.37; area 1.2.6.38, subject 1.2.6.45): [type, sender, area, subject].
	 * What the user set by hand stays (1.2.6.55: per field), and so do the tags set in Fundus; the rest follows the
	 * document. @return string the tags set in Fundus ('' none) – they go into the entry's tags
	 */
	/**
	 * Changes when types or senders of MANY entries may be others (1.2.7.13): the whole filing is worked out anew (BinderService::placed()), for all users.
	 * ONLY FOR THAT (1.3.6.42, Jo: the filing was counted again and again, for minutes): one entry, or a few – touched(). Kept with the settings, for a
	 * mark in the cache runs out after a while, and then everything was counted for nothing.
	 */
	public function classStamp(): string {
		try {
			return $this->config->getAppValue('fundus', 'filing_gen', '0');
		} catch (\Throwable $e) {
			return (string)microtime(true);
		}
	}

	/** Which of these entries are folders. @param int[] $ids @return array<int,true> */
	public function foldersAmong(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_docs')->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->andWhere($qb->expr()->eq('mimetype', $qb->createNamedParameter(Indexer::DIR_MIME)));
			$r = $qb->executeQuery();
			while (($id = $r->fetchOne()) !== false) {
				$out[(int)$id] = true;
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** The filing is counted anew. */
	public function filingChanged(): void {
		$this->classChanged();
	}

	public function classChanged(): void {
		try {
			$this->config->setAppValue('fundus', 'filing_gen', uniqid('', true));
		} catch (\Throwable $e) {
			// it is counted anew once a day anyway
		}
	}

	/**
	 * THESE ENTRIES ARE SOMETHING ELSE NOW (1.3.6.42): type, sender or recipient, folder or name (movePaths()). The filing looks at them alone, like at entries just read – by the very same
	 * way, their time of reading (BinderService::placed(), cards()). The mark is for a second change within the same second. @param int[] $ids
	 */
	public function touched(array $ids): void {
		if ($this->config->getAppValue('fundus', 'compounds_filled', '1') !== '1') {
			$this->classChanged();   // fillCompounds() goes by the time of reading as well: not to be changed under it
			return;
		}
		foreach (array_chunk($ids, self::CHUNK) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')->set('indexed_at', $qb->createNamedParameter(time(), IQueryBuilder::PARAM_INT))
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
		}
		try {
			FilingCache::open()->set('touch', uniqid('', true), 86400);
		} catch (\Throwable $e) {
			// nothing kept
		}
	}

	public function saveClass(int $fileId, array $cls, bool $again = false): string {
		$cls = [(string)($cls[0] ?? ''), (string)($cls[1] ?? ''), (string)($cls[2] ?? ''), (string)($cls[3] ?? '')];
		try {
			$row = $this->classRow($fileId);
			if ($row === null) {
				if ($cls[0] === '' && $cls[1] === '' && $cls[2] === '' && $cls[3] === '') {
					return '';
				}
				// area: areas gone (1.2.7.4)
				if ($this->db->insertIgnoreConflict('fundus_class', ['file_id' => $fileId, 'doctype' => $cls[0], 'sender' => $cls[1], 'area' => '']) === 0 && !$again) {
					return $this->saveClass($fileId, $cls, true);   // set by the user in this very moment: that stays (1.2.7.100)
				}
				if ($cls[3] !== '') {
					$this->saveSubject($fileId, $cls[3]);   // apart: before the update ran there is no column for it
				}
				return '';
			}
			$hand = (int)$row['manual'];
			if ($hand & self::HAND_TYPE && !DocRules::knows((string)$row['doctype'])) {
				$hand &= ~self::HAND_TYPE;   // set by hand to a kind the administrator has deleted: recognised again (1.3.6.51)
			}
			$new = [
				'doctype' => $hand & self::HAND_TYPE ? (string)$row['doctype'] : $cls[0],
				'sender' => $hand & self::HAND_SENDER ? (string)$row['sender'] : $cls[1],
				'area' => '',   // areas gone (1.2.7.4): emptied also where one was set by hand
			];
			$subject = $hand & self::HAND_SUBJECT ? (string)$row['subject'] : $cls[3];
			$this->lastUntags = (string)($row['untags'] ?? '');
			if ($hand === 0 && (string)$row['tags'] === '' && $this->lastUntags === '' && $new['doctype'] === '' && $new['sender'] === '' && $new['area'] === '' && $subject === '') {
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_class')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
				return '';
			}
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_class')
				->set('doctype', $qb->createNamedParameter($new['doctype']))
				->set('sender', $qb->createNamedParameter($new['sender']))
				->set('area', $qb->createNamedParameter($new['area']))
				->set('manual', $qb->createNamedParameter($hand, IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
			if (!($hand & self::HAND_SUBJECT)) {
				$this->saveSubject($fileId, $subject);
			}
			return (string)$row['tags'];
		} catch (\Throwable $e) {
			if (DbBusy::is($e)) {
				throw $e;   // a collision: the entry is saved again as a whole
			}
			return '';   // the table not there yet (before the update ran)
		}
	}

	/**
	 * An entry's class row: doctype, sender, area, subject, manual, tags (strings; manual as given) – null: none.
	 * Before the updates ran there may be no subject or tags column: those come back ''.
	 */
	public function classRow(int $fileId): ?array {
		foreach ([['doctype', 'sender', 'area', 'manual', 'subject', 'tags', 'untags'], ['doctype', 'sender', 'area', 'manual', 'subject', 'tags'],
			['doctype', 'sender', 'area', 'manual']] as $cols) {
			try {
				$qb = $this->db->getQueryBuilder();
				$qb->select(...$cols)->from('fundus_class')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
				$r = $qb->executeQuery();
				$row = $r->fetch();
				$r->closeCursor();
				if ($row === false) {
					return null;
				}
				return ['doctype' => (string)$row['doctype'], 'sender' => (string)$row['sender'], 'area' => (string)($row['area'] ?? ''),
					'manual' => (int)$row['manual'], 'subject' => (string)($row['subject'] ?? ''), 'tags' => (string)($row['tags'] ?? ''),
					'untags' => (string)($row['untags'] ?? '')];
			} catch (\Throwable $e) {
				continue;
			}
		}
		return null;
	}

	/** The same for many entries, with one commit (1.3.5.8). @param int[] $fileIds */
	public function setClassMany(array $fileIds, array $set): void {
		OneCommit::run($this->db, function () use ($fileIds, $set): void {
			foreach ($fileIds as $id) {
				$this->setClass($id, $set);
			}
		});
	}

	/**
	 * The user's own setting of an entry's class (1.2.6.55): $set field => value ('doctype', 'sender', 'area', 'subject'
	 * – marked as set by hand – and 'tags'); $reset: fields handed back to recognition ($auto: what it gives now).
	 */
	public function setClass(int $fileId, array $set, array $reset = [], array $auto = []): void {
		$bit = ['doctype' => self::HAND_TYPE, 'sender' => self::HAND_SENDER, 'area' => self::HAND_AREA, 'subject' => self::HAND_SUBJECT];
		$row = $this->classRow($fileId);
		if ($row === null) {
			// there already when the worker recognised it in this very moment: the update below sets the user's value
			$this->db->insertIgnoreConflict('fundus_class', ['file_id' => $fileId, 'doctype' => (string)($auto['doctype'] ?? ''),
				'sender' => (string)($auto['sender'] ?? ''), 'area' => (string)($auto['area'] ?? '')]);
			$row = ['manual' => 0];
		}
		$hand = (int)$row['manual'];
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_class');
		foreach ($set as $k => $v) {
			if ($k === 'tags' || $k === 'untags') {
				$qb->set($k, $qb->createNamedParameter(mb_substr((string)$v, 0, 2000)));
				continue;
			}
			$qb->set($k, $qb->createNamedParameter(mb_substr((string)$v, 0, $k === 'subject' ? 200 : 255)));
			$hand |= $bit[$k];
		}
		foreach ($reset as $k) {
			$qb->set($k, $qb->createNamedParameter((string)($auto[$k] ?? '')));
			$hand &= ~$bit[$k];
		}
		$qb->set('manual', $qb->createNamedParameter($hand, IQueryBuilder::PARAM_INT))
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
		$this->touched([$fileId]);   // after it is written: whoever counts meanwhile looks again
	}

	/** The tags of an entry in the index (its file's own and those set in Fundus), as stored. */
	public function setDocTags(int $fileId, string $tags): void {
		$qb = $this->db->getQueryBuilder();
		$qb->update('fundus_docs')->set('tags', $qb->createNamedParameter(mb_substr($tags, 0, 2000)))
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
	}

	/**
	 * A web address as compared for "the same page" (1.2.6.56): no fragment, no tracking parameters, no "www.", no
	 * slash at the end, host and scheme in small letters, http = https.
	 */
	public static function sameUrl(string $u): string {
		$u = trim($u);
		$p = parse_url($u);
		if (!is_array($p) || empty($p['host'])) {
			return mb_strtolower(rtrim(preg_replace('/#.*$/', '', $u) ?? $u, '/'), 'UTF-8');
		}
		$q = [];
		if (!empty($p['query'])) {
			foreach (explode('&', $p['query']) as $kv) {
				$k = strtolower(explode('=', $kv, 2)[0]);
				if ($kv !== '' && !preg_match('/^(utm_|fbclid$|gclid$|mc_|wt_|wt\.|at_|ref$|ref_src$|igshid$|cmp$|from$|share$)/', $k)) {
					$q[] = $kv;
				}
			}
		}
		$host = preg_replace('/^www\./', '', strtolower($p['host'])) ?? '';
		return $host . (isset($p['port']) ? ':' . $p['port'] : '') . rtrim($p['path'] ?? '', '/') . ($q ? '?' . implode('&', $q) : '');
	}

	/**
	 * A clip in the folder $dir that came from the same web page (1.2.6.56, Jo: a clip of the same page under a new
	 * title was not noticed): its file name, or null. From the index – the clip's header line "source: …".
	 */
	public function clipWithSource(string $uid, string $dir, string $url): ?string {
		$want = self::sameUrl($url);
		if ($want === '') {
			return null;
		}
		$dir = rtrim($dir, '/');
		$host = (string)(parse_url($url, PHP_URL_HOST) ?? '');
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('path', 'name', 'content')->from('fundus_docs')
				->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->like('path', $qb->createNamedParameter($this->db->escapeLikeParameter($dir . '/') . '%')))
				->andWhere($qb->expr()->like('name', $qb->createNamedParameter('%.md')))
				->andWhere($qb->expr()->like('content', $qb->createNamedParameter('%source: %' . $this->db->escapeLikeParameter(preg_replace('/^www\./', '', $host) ?? $host) . '%')))
				->setMaxResults(200);
			$r = $qb->executeQuery();
			$found = null;
			while ($row = $r->fetch()) {
				if (dirname((string)$row['path']) !== ($dir === '' ? '/' : $dir)) {
					continue;   // in a folder below
				}
				$c = self::textOf($row['content']);
				if (preg_match_all('/(?:^|\n)source: *"?([^\s"]+)"?/', $c, $m)) {
					foreach ($m[1] as $src) {
						if (self::sameUrl($src) === $want) {
							$found = (string)$row['name'];
							break 2;
						}
					}
				}
			}
			$r->closeCursor();
			return $found;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** The beginning of these entries' text, only the user's own (1.3.6.2). @param int[] $ids @return array<int,string> */
	public function textStart(string $uid, array $ids, int $bytes = 8000): array {
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'content')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
			->andWhere($qb->expr()->in('file_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)));
		$r = $qb->executeQuery();
		while ($row = $r->fetch()) {
			$c = is_resource($row['content']) ? (string)stream_get_contents($row['content'], $bytes) : substr((string)$row['content'], 0, $bytes);
			$out[(int)$row['file_id']] = mb_scrub($c, 'UTF-8');
		}
		$r->closeCursor();
		return $out;
	}

	/** The clip of a mail in the folder $dir (1.3.5.17), by its Message-ID (header line "mail: …"): its file name, or null. */
	public function clipOfMail(string $uid, string $dir, string $messageId): ?string {
		$dir = rtrim($dir, '/');
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('path', 'name', 'content')->from('fundus_docs')
				->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->like('path', $qb->createNamedParameter($this->db->escapeLikeParameter($dir . '/') . '%')))
				->andWhere($qb->expr()->like('name', $qb->createNamedParameter('%.md')))
				->andWhere($qb->expr()->like('content', $qb->createNamedParameter('%mail: %' . $this->db->escapeLikeParameter($messageId) . '%')))
				->setMaxResults(50);
			$r = $qb->executeQuery();
			$found = null;
			while ($found === null && ($row = $r->fetch())) {
				$c = self::textOf($row['content']);
				if (dirname((string)$row['path']) === ($dir === '' ? '/' : $dir) && preg_match('/(?:^|\n)mail: *"?' . preg_quote($messageId, '/') . '"?\s*(\n|$)/', $c)) {
					$found = (string)$row['name'];
				}
			}
			$r->closeCursor();
			return $found;
		} catch (\Throwable $e) {
			return null;
		}
	}

	/** Two comma lists as one, no word twice (any case), the first one's first. */
	/** Tags of $a without those in $b (case not minded). */
	public static function withoutTags(string $a, string $b): string {
		$drop = [];
		foreach (explode(',', $b) as $t) {
			if (trim($t) !== '') {
				$drop[mb_strtolower(trim($t), 'UTF-8')] = true;
			}
		}
		return implode(',', array_filter(array_map('trim', explode(',', $a)), fn ($t) => $t !== '' && !isset($drop[mb_strtolower($t, 'UTF-8')])));
	}

	public static function mergeTags(string $a, string $b): string {
		$out = [];
		foreach (array_merge(explode(',', $a), explode(',', $b)) as $t) {
			$t = trim($t);
			if ($t !== '' && !isset($out[mb_strtolower($t, 'UTF-8')])) {
				$out[mb_strtolower($t, 'UTF-8')] = $t;
			}
		}
		return implode(',', $out);
	}

	private function saveSubject(int $fileId, string $subject): void {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_class')->set('subject', $qb->createNamedParameter($subject !== '' ? mb_substr($subject, 0, 200, 'UTF-8') : null,
				$subject !== '' ? IQueryBuilder::PARAM_STR : IQueryBuilder::PARAM_NULL))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
		} catch (\Throwable $e) {
			// no column yet
		}
	}

	/**
	 * Type, sender, area and subject of entries (1.2.6.37, area 1.2.6.38, subject 1.2.6.45).
	 * @return array<int,array{0:string,1:string,2:string,3:string}>
	 */
	public function classesOf(array $ids): array {
		$out = [];
		$withSubject = true;
		foreach (array_chunk(array_values(array_unique(array_map('intval', $ids))), self::CHUNK) as $chunk) {
			$r = null;
			foreach ($withSubject ? [true, false] : [false] as $sub) {
				$qb = $this->db->getQueryBuilder();
				$qb->select(...($sub ? ['file_id', 'doctype', 'sender', 'area', 'manual', 'subject'] : ['file_id', 'doctype', 'sender', 'area', 'manual']))->from('fundus_class')
					->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				try {
					$r = $qb->executeQuery();
					break;
				} catch (\Throwable $e) {
					$withSubject = false;   // before the update ran: no subject column yet
					$r = null;
				}
			}
			if ($r === null) {
				return $out;
			}
			while (($row = $r->fetch()) !== false) {
				// [4]: what was set by hand (1.2.6.55)
				$out[(int)$row['file_id']] = [(string)$row['doctype'], (string)$row['sender'], (string)($row['area'] ?? ''), (string)($row['subject'] ?? ''), (int)($row['manual'] ?? 0)];
			}
			$r->closeCursor();
		}
		return array_intersect_key($this->instead, array_flip($ids)) + $out;
	}

	/**
	 * Entries of these types and/or this sender (art:, von:; 1.2.6.37), newest first.
	 * @return array<int,int> file id → mtime
	 */
	public function classIds(array $types, string $sender, int $limit): array {
		if ($sender !== '') {
			$fits = DocTypes::fits($sender, true);
			$names = $fits === null ? [] : $this->sendersLike($fits);
			$out = [];
			foreach (array_chunk($names, 500) as $some) {
				$out += $this->classIdsOf($types, $some, $limit);
			}
			arsort($out);
			return array_slice($out, 0, $limit, true);
		}
		return $this->classIdsOf($types, null, $limit);
	}

	/** The entries, of all users, whose sender $fits. @param callable(string):bool $fits @return array<int,true> */
	public function ofSenders(callable $fits): array {
		return $this->classWhere('sender', $this->sendersLike($fits));
	}

	/** The different senders there are that $fits. @param callable(string):bool $fits @return list<string> */
	public function sendersLike(callable $fits): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('sender')->from('fundus_class')->where($qb->expr()->neq('sender', $qb->createNamedParameter('')))->groupBy('sender');
		$r = $qb->executeQuery();
		$out = [];
		while (($row = $r->fetch()) !== false) {
			if ($fits((string)$row['sender'])) {
				$out[] = (string)$row['sender'];
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** @param ?list<string> $senders as they are kept; null: any @return array<int,int> file id → mtime */
	private function classIdsOf(array $types, ?array $senders, int $limit): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('c.file_id', 'd.mtime')->from('fundus_class', 'c')->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id');
		if ($types !== []) {
			$qb->andWhere($qb->expr()->in('c.doctype', $qb->createNamedParameter(array_values($types), IQueryBuilder::PARAM_STR_ARRAY)));
		}
		if ($senders !== null) {
			$qb->andWhere($qb->expr()->in('c.sender', $qb->createNamedParameter($senders, IQueryBuilder::PARAM_STR_ARRAY)));
		}
		$qb->orderBy('d.mtime', 'DESC')->setMaxResults($limit);
		$out = [];
		try {
			$r = $qb->executeQuery();
		} catch (\Throwable $e) {
			return [];
		}
		while (($row = $r->fetch()) !== false) {
			$out[(int)$row['file_id']] = (int)$row['mtime'];
		}
		$r->closeCursor();
		return $out;
	}

	/*
	 * WORDS SET BY HAND (1.3.5.3, Jo: clips tagged "Reisebilder" in the properties; the tag stood there, the search for it
	 * found three of many). Until then the properties wrote tags, sender and subject to fundus_docs/fundus_class only; the
	 * search looks for words in fundus_post. The rules:
	 *  1. A tag, sender or subject set in the properties is found at once; one taken away is not found any more, unless its
	 *     words stand elsewhere in the entry.
	 *  2. One door for the words: withHand(). saveDoc() and saveNameDocs() go through it (an entry read anew keeps them),
	 *     rewords() for a change in the properties. A new way to write postings must go through it too.
	 *  3. rewords() touches only the words that changed and never reads the file: a clip can have 100 MB.
	 *  4. Only what was set by hand is added. A recognised sender or subject comes from the text, which is indexed already.
	 *  5. A phrase in quotes is checked in tags and class too (SearchService::keepPhraseHits).
	 * Tests: server/hand_words.php, ui/nc_hand_words.js (both fail on 1.3.5.2).
	 */
	private ?Tokenizer $tokenizer = null;

	private function tokenizer(): Tokenizer {
		if ($this->tokenizer === null) {
			try {
				$this->tokenizer = \OCP\Server::get(Tokenizer::class);
			} catch (\Throwable $e) {
				$this->tokenizer = new Tokenizer();
			}
		}
		return $this->tokenizer;
	}

	/** The index words of a name or tag. @return array<string,true> */
	private function wordsOf(string $text): array {
		$text = trim(str_replace(',', ' ', $text));
		if ($text === '') {
			return [];
		}
		$t = $this->tokenizer();
		return array_map(fn () => true, $t->stemCounts($text) + $t->nameCompounds($text));
	}

	/**
	 * The weights of an entry with what the user set: $weights as made from the file with its own tags ($fileTags),
	 * $row its class row (null: nothing set).
	 */
	private function withHand(array $weights, string $fileTags, ?array $row): array {
		if ($row === null) {
			return $weights;
		}
		$kept = self::withoutTags($fileTags, (string)($row['untags'] ?? ''));
		$keptWords = $this->wordsOf($kept);
		foreach ($this->wordsOf($fileTags) as $s => $x) {
			if (!isset($keptWords[$s]) && isset($weights[$s])) {   // a tag of the file taken away
				$weights[$s] -= Indexer::TAG_WEIGHT;
				if ($weights[$s] <= 0) {
					unset($weights[$s]);
				}
			}
		}
		$add = function (array $words, int $n) use (&$weights): void {
			foreach ($words as $s => $x) {
				$weights[$s] = min(1000, ($weights[$s] ?? 0) + $n);
			}
		};
		$add(array_diff_key($this->wordsOf((string)($row['tags'] ?? '')), $keptWords), Indexer::TAG_WEIGHT);
		foreach (['sender' => self::HAND_SENDER, 'subject' => self::HAND_SUBJECT] as $k => $bit) {
			if ((int)($row['manual'] ?? 0) & $bit) {
				$add($this->wordsOf((string)($row[$k] ?? '')), Indexer::HAND_WEIGHT);
			}
		}
		return $weights;
	}

	/** Class rows of these entries, only those with something set by hand. @return array<int,array> */
	private function handRows(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, self::CHUNK) as $chunk) {
			try {
				$qb = $this->db->getQueryBuilder();
				$qb->select('file_id', 'manual', 'sender', 'subject', 'tags', 'untags')->from('fundus_class')
					->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
				$r = $qb->executeQuery();
				while (($row = $r->fetch()) !== false) {
					if ((string)$row['tags'] !== '' || (string)$row['untags'] !== '' || (int)$row['manual'] & (self::HAND_SENDER | self::HAND_SUBJECT)) {
						$out[(int)$row['file_id']] = $row;
					}
				}
				$r->closeCursor();
			} catch (\Throwable $e) {
				if (DbBusy::is($e)) {
					throw $e;
				}
				return $out;   // the table or a column not there yet (before the update ran)
			}
		}
		return $out;
	}

	/**
	 * The words of $touched (tags, sender, subject as they were and as they are) of an entry anew, from what the index
	 * holds. $touched '' : those set now.
	 */
	public function rewords(int $fileId, string $touched = ''): void {
		$qb = $this->db->getQueryBuilder();
		$qb->select('name', 'path', 'title', 'tags', 'mimetype', 'kind', 'content')->from('fundus_docs')
			->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$d = $r->fetch();
		$r->closeCursor();
		if ($d === false) {
			return;
		}
		$row = $this->classRow($fileId) ?? ['tags' => '', 'untags' => '', 'sender' => '', 'subject' => '', 'manual' => 0];
		// the file's own tags: those of the index without the ones set in Fundus, with the ones taken away there
		$own = self::mergeTags(self::withoutTags((string)$d['tags'], $row['tags']), $row['untags']);
		$all = array_keys($this->wordsOf(implode(' ', [$touched, (string)$d['tags'], $row['tags'], $row['untags'], $row['sender'], $row['subject']])));
		if ($all === []) {
			return;
		}
		$content = self::textOf($d['content']);
		$mail = (string)$d['kind'] === MailService::KIND;   // a mail's name is its subject: no file ending to cut off
		$w = $this->withHand(Indexer::weigh($this->tokenizer(), (string)$d['name'] . ($mail ? '.' : ''), (string)$d['path'],
			['title' => $d['title'], 'tags' => array_filter(explode(',', $own), fn ($t) => $t !== ''), 'text' => $content, 'meta' => ''],
			(string)$d['mimetype'] === Indexer::DIR_MIME), $own, $row);
		$ids = $this->termIds($all);
		DbBusy::retry($this->db, fn () => OneCommit::run($this->db, function () use ($fileId, $ids, $w): void {
			foreach (array_chunk(array_values($ids), self::CHUNK) as $chunk) {
				$qb = $this->db->getQueryBuilder();
				$qb->delete('fundus_post')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
					->andWhere($qb->expr()->in('term_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
			}
			$rows = [];
			foreach ($ids as $s => $t) {
				if (isset($w[$s])) {
					$rows[] = [$t, $fileId, (int)$w[$s]];
				}
			}
			OneCommit::rows($this->db, 'fundus_post', ['term_id', 'file_id', 'weight'], $rows);
		}));
	}

	/**
	 * Once for what was set before 1.3.5.3: every entry with something set by hand, and every one with tags whose words are
	 * missing in the index (whatever the reason), gets its words. Goes by file id in steps, so it can stop at any time.
	 * @return int|null entries mended; null = all are done
	 */
	public function fillHandWords(float $deadline): ?int {
		if ($this->config->getAppValue('fundus', 'hand_words', '') === '1') {
			return null;
		}
		$last = (int)$this->config->getAppValue('fundus', 'hand_words_last', '0');
		$done = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			$ids = [];
			$tags = [];
			// the next ids of both kinds, in order; the smaller end of the two is as far as this step goes
			$end = PHP_INT_MAX;
			foreach (['fundus_docs', 'fundus_class'] as $table) {
				$qb = $this->db->getQueryBuilder();
				$set = $qb->expr()->andX($qb->expr()->isNotNull('tags'), $qb->expr()->neq('tags', $qb->createNamedParameter('')));
				if ($table === 'fundus_class') {
					$set = $qb->expr()->orX($set, $qb->expr()->andX($qb->expr()->isNotNull('untags'), $qb->expr()->neq('untags', $qb->createNamedParameter(''))),
						$qb->expr()->gt('manual', $qb->createNamedParameter(0, IQueryBuilder::PARAM_INT)));
				}
				$qb->select('file_id', 'tags')->from($table)->where($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
					->andWhere($set)->orderBy('file_id')->setMaxResults(self::CHUNK);
				$r = $qb->executeQuery();
				$rows = $r->fetchAll();
				$r->closeCursor();
				foreach ($rows as $row) {
					$ids[(int)$row['file_id']] = true;
					if ($table === 'fundus_docs') {
						$tags[(int)$row['file_id']] = array_keys($this->wordsOf((string)$row['tags']));
					}
				}
				if (count($rows) === self::CHUNK) {
					$end = min($end, (int)end($rows)['file_id']);
				}
			}
			$ids = array_filter(array_keys($ids), fn ($id) => $id <= $end);
			sort($ids);
			if ($ids === []) {
				$this->config->setAppValue('fundus', 'hand_words', '1');
				$this->config->deleteAppValue('fundus', 'hand_words_last');
				if ($done > 0) {
					$this->classChanged();
					$this->markChanged();
				}
				return $done > 0 ? $done : null;
			}
			$hand = $this->handRows($ids);
			// tags of the file itself: only where a word of them is missing
			$terms = $this->lookupTerms(array_values(array_unique(array_map('strval', array_merge([], ...array_values($tags))))));
			$have = $this->termsIn(array_values($terms), $ids);
			// the whole step with one commit (1.3.5.8): each entry had its own
			OneCommit::run($this->db, function () use ($ids, $hand, $tags, $terms, $have, $deadline, &$done, &$last): void {
				foreach ($ids as $id) {
					$miss = isset($hand[$id]);
					foreach ($miss ? [] : ($tags[$id] ?? []) as $s) {
						if (!isset($terms[$s], $have[$id][$terms[$s] ?? 0])) {
							$miss = true;
							break;
						}
					}
					if ($miss) {
						$this->rewords($id);
						$done++;
					}
					$last = $id;
					if (microtime(true) >= $deadline) {
						break;
					}
				}
			});
			$this->config->setAppValue('fundus', 'hand_words_last', (string)$last);
		}
		if ($done > 0) {
			$this->classChanged();
			$this->markChanged();
		}
		return $done;
	}

	/**
	 * Type and sender for the entries read before 1.2.6.37 (and anew when DocTypes::RULE changes), from
	 * the stored texts, in steps of 300 – no file read again. Manual rows stay. Papers first, the newest before the others (1.3.6.58, Jo: after an update his papers
	 * stood where they were for hours, behind hundreds of thousands of pictures): 'class_on' is "pass:the last file id" (PASSES).
	 * PASSES: 0 mails that lie in the filing, for they are of a kind (invoices, orders; 1.3.6.82 – they waited behind all papers, and after every update again),
	 * 1 papers, 2 all else. Until 1.3.6.81 it was 'class_at', counted otherwise: not to be read any more.
	 * @return int|null entries done; null = all are done
	 */
	public function fillClasses(float $deadline): ?int {
		if (!$this->agreed()) {
			return null;
		}
		// the rules and the admin's list (1.2.6.38): a change – all anew
		if ($this->config->getAppValue('fundus', 'class_rule', '') !== self::classRule()) {
			$this->config->deleteAppValue('fundus', 'class_last');
			$this->config->deleteAppValue('fundus', 'class_at');
			$this->config->deleteAppValue('fundus', 'class_on');
			$this->config->deleteAppValue('fundus', 'class_done');
			$this->config->setAppValue('fundus', 'class_rule', self::classRule());
		}
		if ($this->config->getAppValue('fundus', 'class_done', '') === '1') {
			return null;
		}
		[$pass, $last] = $this->classAt();
		$done = 0;
		while (microtime(true) < $deadline) {   // commits: one per step of some hundred entries, one for how far it is
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'path', 'name', 'title', 'mimetype', 'kind', 'note', 'content')->from('fundus_docs')
				->where($this->inClassPass($qb, $pass, $last))->orderBy('file_id', 'DESC')->setMaxResults(300);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			if ($rows === [] && $pass < 2) {
				[$pass, $last] = [$pass + 1, PHP_INT_MAX];
				$this->config->setAppValue('fundus', 'class_on', $pass . ':' . $last);
				continue;
			}
			if ($rows === []) {
				$this->config->setAppValue('fundus', 'class_done', '1');
				return $done > 0 ? $done : null;
			}
			$ids = array_map('intval', array_column($rows, 'file_id'));
			$pages = $this->paper()->pagesOf($ids);
			$was = $this->classesOf($ids);
			$moved = [];
			OneCommit::run($this->db, function () use ($rows, $pages, &$last, &$moved): void {
				foreach ($rows as $row) {
					// a stored title that says nothing ("Microsoft Word - 00012345.docx") goes, a cleaned one stays (1.2.6.45)
					if ($row['title'] !== null && $row['title'] !== '' && Papers::is((string)$row['mimetype'], (string)$row['kind'])
						&& ($useful = TitleFilter::useful((string)$row['title'])) !== $row['title']) {
						$row['title'] = $useful;
						$qb = $this->db->getQueryBuilder();
						$qb->update('fundus_docs')->set('title', $qb->createNamedParameter($useful, $useful === null ? IQueryBuilder::PARAM_NULL : IQueryBuilder::PARAM_STR))
							->where($qb->expr()->eq('file_id', $qb->createNamedParameter((int)$row['file_id'], IQueryBuilder::PARAM_INT)))->executeStatement();
					}
					$this->settle($row, self::textOf($row['content']), $pages[(int)$row['file_id']] ?? null, $changed);
					$last = (int)$row['file_id'];
					if ($changed) {
						$moved[$last] = $last;
					}
				}
			});
			// Only those that are something else now, and they alone are looked at again (1.3.6.58). Until then every step of 300 threw the whole filing away: with
			// 366,000 entries 1,200 times, one count after the other, and until the end the app showed the filing from before the update, or nothing.
			$now = $this->classesOf($ids);
			foreach ($ids as $id) {
				if (($was[$id] ?? ['', '']) !== ($now[$id] ?? ['', ''])) {
					$moved[$id] = $id;
				}
			}
			$this->touched(array_values($moved));
			$done += count($rows);
			$this->config->setAppValue('fundus', 'class_on', $pass . ':' . $last);
		}
		return $done;
	}

	/** @return array{0:int,1:int} the pass and the last entry done in it */
	private function classAt(): array {
		$at = explode(':', $this->config->getAppValue('fundus', 'class_on', ''));
		return count($at) === 2 ? [(int)$at[0], (int)$at[1]] : [0, PHP_INT_MAX];
	}

	/** What a pass still has before it (PASSES in fillClasses()). */
	private function inClassPass(IQueryBuilder $qb, int $pass, int $last): \OCP\DB\QueryBuilder\ICompositeExpression {
		$x = $qb->expr();
		return $x->andX($x->lt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)),
			$x->gt('file_id', $qb->createNamedParameter((int)$this->config->getAppValue('fundus', 'class_last', '-1'), IQueryBuilder::PARAM_INT)),   // done by a version before, which went upwards
			$pass === 0 ? $x->andX($x->eq('kind', $qb->createNamedParameter(MailService::KIND)),
				$x->in('file_id', $qb->createFunction("(SELECT file_id FROM *PREFIX*fundus_class WHERE doctype <> '')"))) : Papers::where($qb, $pass === 2));
	}

	/** The word printed before the recipient of this entry, as it stands there (PaperRoles::wordOf()); '' when none told him. */
	public function wordBefore(int $id, string $from): string {
		if (!in_array($from, ['holder', 'patient'], true)) {
			return '';
		}
		$pages = $this->paper()->pagesOf([$id])[$id] ?? null;
		$text = $pages !== null ? implode("\n", array_map(fn ($p) => implode("\n", array_column($p, 3)), $pages)) : (string)($this->heads([$id], 4000, false)[$id] ?? '');
		return PaperRoles::wordOf($from, $text);
	}

	/** The version of the recognition: the rules and the admin's list of types and areas (1.2.6.38). */
	public static function classRule(): string {
		return DocTypes::RULE . '.' . PaperRoles::RULE . '-' . DocRules::fingerprint(DocRules::current()) . DocWords::mark();
	}

	/** The senders of this user's entries, the most frequent first. Counted anew: for a list to choose from NameList. @param ?int[] $ids only these @return array<string,int> */
	public function senders(string $uid, ?array $ids = null): array {
		$out = [];
		foreach ($ids === null ? [null] : array_chunk($ids, self::CHUNK) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('c.sender')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_class', 'c')->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id')
				->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->neq('c.sender', $qb->createNamedParameter('')))
				->groupBy('c.sender');
			if ($some !== null) {
				$qb->andWhere($qb->expr()->in('c.file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			}
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$out[(string)$row['sender']] = ($out[(string)$row['sender']] ?? 0) + (int)$row['n'];
			}
			$r->closeCursor();
		}
		arsort($out);
		return $out;
	}

	/** May what is there be recognised the way of now (PaperKind::EDITION)? A Nextcloud where nothing was recognised before has nothing to lose. */
	public function agreed(): bool {
		if ($this->config->getAppValue('fundus', 'recognition', '') === PaperKind::EDITION) {
			return true;
		}
		if ($this->config->getAppValue('fundus', 'class_rule', '') === '') {
			$this->agree();
			return true;
		}
		return false;
	}

	public function agree(): void {
		$this->config->setAppValue('fundus', 'recognition', PaperKind::EDITION);
	}

	/** @var array<int,array> classes taken for these entries instead of those kept, for a trial (classesOf()) */
	private array $instead = [];

	/** What the filing would say with these classes: for the time of $f. @param array<int,array> $classes as classesOf() */
	public function withClasses(array $classes, callable $f): mixed {
		$this->instead = $classes;
		try {
			return $f();
		} finally {
			$this->instead = [];
		}
	}

	/**
	 * What is kept of the papers and mails of this user beside what would be recognised now (occ fundus:compare). Only reads. Newest first, in steps.
	 * @return \Generator<array<int,array{path:string,was:array,now:array,to:array{0:string,1:string}}>> was, now: as classesOf()
	 */
	public function compare(string $uid): \Generator {
		for ($last = PHP_INT_MAX;;) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'path', 'name', 'title', 'mimetype', 'kind', 'note', 'content')->from('fundus_docs')
				->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->andWhere($qb->expr()->orX(Papers::where($qb), $qb->expr()->eq('kind', $qb->createNamedParameter(MailService::KIND))))
				->orderBy('file_id', 'DESC')->setMaxResults(300);
			$r = $qb->executeQuery();
			$rows = $r->fetchAll();
			$r->closeCursor();
			if ($rows === []) {
				return;
			}
			$ids = array_map('intval', array_column($rows, 'file_id'));
			$pages = $this->paper()->pagesOf($ids);
			$kept = $this->classesOf($ids);
			$roles = $this->paper()->rolesOf($ids);
			$out = [];
			foreach ($rows as $row) {
				$last = $id = (int)$row['file_id'];
				$text = self::textOf($row['content']);
				$row['title'] = $row['title'] === null ? null : TitleFilter::useful((string)$row['title']);
				[$x, $now] = self::recognise($row, $text, $pages[$id] ?? null);
				$was = $kept[$id] ?? ['', '', '', '', 0];
				$hand = (int)($was[4] ?? 0);
				$now = [$hand & self::HAND_TYPE ? $was[0] : $now[0], $hand & self::HAND_SENDER ? $was[1] : $now[1], '', $hand & self::HAND_SUBJECT ? $was[3] : $now[3], $hand];
				$out[$id] = ['path' => (string)$row['path'], 'was' => $was, 'now' => $now, 'to' => [(string)($roles[$id]['to'] ?? ''), (string)($x['to'] ?? '')]];
			}
			yield $out;
		}
	}

	/** Entries still without type and sender (1.2.6.37; 0 once all are done – for the progress display). */
	public function classesLeft(?string $owner): int {
		if (!$this->agreed()) {
			return 0;
		}
		$rule = $this->config->getAppValue('fundus', 'class_rule', '');
		if ($rule !== self::classRule()) {
			return $this->countEntries($owner);   // a new list: all anew (fillClasses starts over at its next run)
		}
		if ($this->config->getAppValue('fundus', 'class_done', '') === '1') {
			return 0;
		}
		[$pass, $last] = $this->classAt();
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
			->where($pass === 2 ? $this->inClassPass($qb, 2, $last) : $qb->expr()->orX($this->inClassPass($qb, 1, $pass === 1 ? $last : PHP_INT_MAX), $this->inClassPass($qb, 2, PHP_INT_MAX)));
		if ($owner !== null) {
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * How many entries of each type, and the most frequent senders of each (occ fundus:status --types).
	 * @return array<string,array{n:int,senders:array<string,int>}>
	 */
	public function classSummary(int $senders = 8): array {
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('doctype', 'sender')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_class')->groupBy('doctype', 'sender');
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			$t = (string)$row['doctype'];
			$out[$t]['n'] = ($out[$t]['n'] ?? 0) + (int)$row['n'];
			if ((string)$row['sender'] !== '') {
				$out[$t]['senders'][(string)$row['sender']] = ($out[$t]['senders'][(string)$row['sender']] ?? 0) + (int)$row['n'];
			}
		}
		$r->closeCursor();
		foreach ($out as &$o) {
			$o['senders'] ??= [];
			arsort($o['senders']);
			$o['senders'] = array_slice($o['senders'] ?? [], 0, $senders, true);
		}
		uasort($out, fn ($a, $b) => $b['n'] <=> $a['n']);
		return $out;
	}

	/** The tables fundus:optimize rewrites (1.2.6.33), smallest first. */
	public const OPTIMIZE_TABLES = ['fundus_terms', 'fundus_docs', 'fundus_post'];

	/**
	 * Rewrites one table without the space deleted rows left behind (1.2.6.33, Jo: 5.3 million postings fewer,
	 * yet fundus_post grew – MySQL keeps freed space inside the table, and in memory the half-empty pages too).
	 * MySQL/MariaDB: OPTIMIZE TABLE (rebuilt online, Fundus keeps working); PostgreSQL: VACUUM FULL (the table is
	 * locked meanwhile); SQLite: VACUUM (the whole database file, once). Throws on an error.
	 */
	public function optimizeTable(string $table): void {
		$prefix = (string)$this->config->getSystemValue('dbtableprefix', 'oc_');
		$provider = method_exists($this->db, 'getDatabaseProvider') ? $this->db->getDatabaseProvider() : '';
		$name = $prefix . $table;
		if ($provider === 'mysql') {
			foreach ($this->db->executeQuery('OPTIMIZE TABLE `' . $name . '`')->fetchAll() as $row) {
				$row = array_change_key_case($row, CASE_LOWER);
				if (strtolower((string)($row['msg_type'] ?? '')) === 'error') {
					throw new \RuntimeException((string)($row['msg_text'] ?? 'OPTIMIZE TABLE failed'));
				}
			}
		} elseif ($provider === 'postgres') {
			$this->db->executeStatement('VACUUM FULL ANALYZE "' . $name . '"');
		} elseif ($table === self::OPTIMIZE_TABLES[0]) {
			$this->db->executeStatement('VACUUM');   // SQLite: the whole file at once
		}
	}

	/**
	 * How far fundus:optimize has come (1.2.6.34, Jo: the users are to see it in the progress bar), in MB: the
	 * tables done, and of the one being rewritten what its pace so far suggests (MySQL tells no progress of
	 * its own; at most 95 % until it is done). Without sizes (SQLite): tables. null when none runs – or when
	 * a run was broken off long ago (the mark of a process that died).
	 * @return array{done:int,total:int}|null
	 */
	public function optimizeProgress(): ?array {
		$run = json_decode($this->config->getAppValue('fundus', 'optimize_run', ''), true);
		if (!is_array($run) || time() - (int)($run['start'] ?? 0) > 6 * 3600) {
			return null;
		}
		if ((float)$run['total'] <= 0) {
			return ['done' => (int)$run['i'], 'total' => max(1, (int)$run['n'])];
		}
		// pace: from the tables done; before that, a cautious 10 MB/s
		$rate = (float)$run['rate'] > 0 ? (float)$run['rate'] : 10.0;
		$cur = min((float)$run['cur'] * 0.95, max(0, time() - (int)$run['t']) * $rate);
		return ['done' => (int)round((float)$run['done'] + $cur), 'total' => (int)round((float)$run['total'])];
	}

	/** Postings in the index (1.2.6.33: the yardstick for unused space inside fundus_post). */
	public function countPostings(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_post');
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** Entries still without their sequence terms (1.2.6.9; 0 once all are done – for the progress display). */
	public function compoundsLeft(?string $owner): int {
		if ($this->config->getAppValue('fundus', 'compounds_filled', '') === '1') {
			return 0;
		}
		$since = (int)$this->config->getAppValue('fundus', 'compounds_since', '0');
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
			->where($qb->expr()->gt('file_id', $qb->createNamedParameter((int)$this->config->getAppValue('fundus', 'compounds_last', '0'), IQueryBuilder::PARAM_INT)));
		if ($since > 0) {
			$qb->andWhere($qb->expr()->lt('indexed_at', $qb->createNamedParameter($since, IQueryBuilder::PARAM_INT)));
		}
		if ($owner !== null) {
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * How far a clean-up of the index has come (1.2.6.29, Jo: the bar "Making word lists" stood at 0 % for
	 * hours while the old sequence terms were removed – it looked frozen): the removal of old sequence terms
	 * (term ids gone through), the look for encoded data (entries gone through) and the deletion of unused
	 * terms (term ids gone through). null when none runs. The whole index, not one owner's: the clean-up is.
	 *
	 * @return array{done:int,total:int}|null
	 */
	public function tidyProgress(): ?array {
		if ($this->config->getAppValue('fundus', 'scanned_schema', '') === '') {
			return null;   // a first install before its first background run (1.2.7.107): nothing to clean up
		}
		$g = fn (string $k) => (int)$this->config->getAppValue('fundus', $k, '0');
		if ($this->compoundsPurging()) {
			$done = $this->config->getAppValue('fundus', 'compounds_purge', '') === '1' ? $g('compounds_purge_last') : 0;
			return ['done' => $done, 'total' => max($done, $this->maxTermId(), 1)];
		}
		$step = $this->config->getAppValue('fundus', 'blobs_step', '');
		if ($step === 'scan') {
			$total = $this->countDocs();
			$qb = $this->db->getQueryBuilder();
			$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
				->where($qb->expr()->lte('file_id', $qb->createNamedParameter(min($g('blobs_last'), MailService::BASE - 1), IQueryBuilder::PARAM_INT)));
			$r = $qb->executeQuery();
			$done = (int)$r->fetchOne();
			$r->closeCursor();
			return ['done' => min($done, $total), 'total' => max($total, 1)];
		}
		// unused terms: only deleted once every entry has its sequence terms (Indexer::tidyBlobs)
		if ($step === 'prune' && $this->compoundsDone()) {
			$top = $g('blobs_prune_top');
			return ['done' => min($g('blobs_prune_last'), $top), 'total' => max($top, 1)];
		}
		return null;
	}

	/** Is anything in the index that was read before this time? */
	public function hasDocsBefore(int $time): bool {
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id')->from('fundus_docs')->where($qb->expr()->lt('indexed_at', $qb->createNamedParameter($time, IQueryBuilder::PARAM_INT)))->setMaxResults(1);
		$res = $qb->executeQuery();
		$one = $res->fetchOne();
		$res->closeCursor();
		return $one !== false;
	}

	/** Marks the one-off steps for older indexes as done: the index is new and empty (1.2.7.107). */
	public function markFresh(): void {
		foreach (['hand_words' => '1', 'words_filled' => '1', 'compounds_rule' => self::COMPOUND_RULE, 'compounds_filled' => '1', 'blobs_step' => 'done'] as $k => $v) {
			$this->config->setAppValue('fundus', $k, $v);
		}
	}

	/**
	 * The reorganization after an update (1.2.6.32): its mark (the rule number, so each one is told once)
	 * while the old sequence terms are removed and made anew; null once done or after a fresh install.
	 */
	public function reorganizing(): ?string {
		$mark = $this->config->getAppValue('fundus', 'reorg', '');
		if ($mark === '') {
			return null;
		}
		if ($this->compoundsDone() && !$this->compoundsPurging()) {
			$this->config->deleteAppValue('fundus', 'reorg');
			return null;
		}
		return $mark;
	}

	/** Whether the old sequence terms are still being removed (1.2.6.16). */
	public function compoundsPurging(): bool {
		return $this->config->getAppValue('fundus', 'compounds_purge', '') === '1'
			|| $this->config->getAppValue('fundus', 'compounds_rule', '') !== self::COMPOUND_RULE;
	}

	/** Whether every entry has its sequence terms (1.2.6.9) – until then the search also looks at names. */
	public function compoundsDone(): bool {
		return $this->config->getAppValue('fundus', 'compounds_filled', '') === '1';
	}

	/** Entries of a user still without a word list (0 once all are made; for the progress display). */
	public function wordsLeft(?string $owner): int {
		if ($this->config->getAppValue('fundus', 'words_filled', '') === '1') {
			return 0;
		}
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
			->where($qb->expr()->isNull('words'));
		if ($owner !== null) {
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** @return array<int,string> file_id => content */
	public function contents(array $fileIds): array {
		$out = [];
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'content')->from('fundus_docs')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while ($row = $r->fetch()) {
				$out[(int)$row['file_id']] = self::textOf($row['content']);
			}
			$r->closeCursor();
		}
		return $out;
	}

	/**
	 * All entries, files and indexed mails (1.2.6.31): the measure for the word lists, which are made for
	 * both – with files only, the mails still to do kept the bar at 0 % for a long while.
	 */
	public function countEntries(?string $owner = null): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs');
		if ($owner !== null) {
			$qb->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	public function countDocs(?string $owner = null, ?int $status = null): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_docs')
			// files only: indexed mails (1.1.1.120) have their own progress
			->where($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)));
		if ($owner !== null) {
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		if ($status !== null) {
			$qb->andWhere($qb->expr()->eq('status', $qb->createNamedParameter($status, IQueryBuilder::PARAM_INT)));
		}
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * Index entries of one owner grouped by mime type and status (for the progress display).
	 *
	 * @return array<int,array{mimetype:string,status:int,cnt:int}>
	 */
	public function statusByMime(?string $owner): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('mimetype', 'status')
			->selectAlias($qb->func()->count('*'), 'cnt')
			->from('fundus_docs')
			->where($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))   // files only (1.1.1.120)
			->groupBy('mimetype', 'status');
		if ($owner !== null) {   // null: all users (admin page, 1.1.1.104)
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($owner)));
		}
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['mimetype' => (string)$row['mimetype'], 'status' => (int)$row['status'], 'cnt' => (int)$row['cnt']];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Files and folders below "Files" in a home storage, without Nextcloud's own areas and
	 * without what the default exclusions skip (hidden files and folders, temp files …).
	 * The yardstick for "how many files are there at all".
	 */
	public function countUserFiles(int $storageId): int {
		$sql = 'SELECT COUNT(*) FROM `*PREFIX*filecache` '
			. 'WHERE `storage` = ? AND `path` LIKE \'files/%\' '
			. 'AND `name` NOT LIKE \'.%\' AND `path` NOT LIKE \'%/.%\' '
			. 'AND `name` NOT LIKE \'~$%\' AND `name` NOT LIKE \'%.tmp\' AND `name` NOT LIKE \'%.part\' '
			. 'AND `name` NOT LIKE \'%.crdownload\' AND `name` NOT IN (\'Thumbs.db\', \'desktop.ini\')';
		$r = $this->db->executeQuery($sql, [$storageId]);
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/** @return string[] all users who own index entries */
	/**
	 * Why the contents of an entry could not be read, as an English sentence (translated in the
	 * app) plus the error text for {msg}. null when the entry is not "unread".
	 *
	 * @return array{0:string,1:string}|null
	 */
	public static function reason(int $status, ?string $note): ?array {
		if ($status !== self::STATUS_NAMEONLY && $status !== self::STATUS_FAILED) {
			return null;
		}
		$note = trim((string)$note);
		$map = [
			'could not be opened' => 'Could not be opened (several tries)',
			'too large' => 'Too large to read',
			'gave up' => 'Reading broke off several times',
			'pdf library not installed' => 'PDF reader missing on the server',
			'zip extension missing' => 'PHP extension zip missing on the server',
			'exif extension missing' => 'PHP extension exif missing on the server',
			'no temp file' => 'No room for a temporary copy on the server',
		];
		if (isset($map[$note])) {
			return [$map[$note], ''];
		}
		if ($note === '') {
			return ['Reason unknown (read before 1.0.2.6)', ''];
		}
		if (preg_match('/secured|encrypt|password/i', $note)) {
			return ['Encrypted', ''];
		}
		return ['Error: {msg}', $note];
	}

	/**
	 * Entries whose contents could not be read (name only or failed), newest first.
	 *
	 * @return list<array{owner:string,file_id:int,path:string,status:int,note:?string,mtime:int}>
	 */
	public function unreadDocs(?string $uid = null): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('owner', 'file_id', 'path', 'status', 'note', 'mtime')->from('fundus_docs')
			->where($qb->expr()->in('status', $qb->createNamedParameter([self::STATUS_NAMEONLY, self::STATUS_FAILED], IQueryBuilder::PARAM_INT_ARRAY)))
			->orderBy('owner')->addOrderBy('path');
		if ($uid !== null) {
			$qb->andWhere($qb->expr()->eq('owner', $qb->createNamedParameter($uid)));
		}
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['owner' => (string)$row['owner'], 'file_id' => (int)$row['file_id'], 'path' => (string)$row['path'],
				'status' => (int)$row['status'], 'note' => $row['note'] !== null ? (string)$row['note'] : null, 'mtime' => (int)$row['mtime']];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * PDFs whose contents could not be read (failed, or given up after crashes).
	 *
	 * @return list<array{owner:string,file_id:int}>
	 */
	public function unreadPdfs(): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('owner', 'file_id')->from('fundus_docs')
			->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
			->andWhere($qb->expr()->in('status', $qb->createNamedParameter([self::STATUS_NAMEONLY, self::STATUS_FAILED], IQueryBuilder::PARAM_INT_ARRAY)));
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['owner' => (string)$row['owner'], 'file_id' => (int)$row['file_id']];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Markdown files read so far (1.0.1.5: headings weigh more – they are read once again).
	 *
	 * @return list<array{owner:string,file_id:int}>
	 */
	public function markdownDocs(bool $clipsOnly = false): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('owner', 'file_id')->from('fundus_docs')
			->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('text/markdown')))
			->andWhere($qb->expr()->eq('status', $qb->createNamedParameter(self::STATUS_OK, IQueryBuilder::PARAM_INT)));
		if ($clipsOnly) {
			$qb->andWhere($qb->expr()->eq('kind', $qb->createNamedParameter('clip')));
		}
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['owner' => (string)$row['owner'], 'file_id' => (int)$row['file_id']];
		}
		$r->closeCursor();
		return $out;
	}

	/** Markdown files left unread as "too large" (over 20 MB before 1.0.4.37: clips with embedded pictures). */
	public function tooLargeMarkdown(): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('owner', 'file_id')->from('fundus_docs')
			->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('text/markdown')))
			->andWhere($qb->expr()->eq('note', $qb->createNamedParameter('too large')));
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['owner' => (string)$row['owner'], 'file_id' => (int)$row['file_id']];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * Entries whose stored text shows double-encoded characters ("Ã¶" for "ö", "â€" for "–"/"€",
	 * "Â»" for "»") – read before 1.0.0.71 with the faulty encoding fix.
	 *
	 * @return list<array{owner:string,file_id:int}>
	 */
	public function garbledDocs(): array {
		$marks = ['Ã¤', 'Ã¶', 'Ã¼', 'Ã„', 'Ã–', 'Ãœ', 'ÃŸ', 'Ã©', 'Ã¨', 'â€', 'Â»', 'Â«', 'Â°', 'Â§'];
		$provider = method_exists($this->db, 'getDatabaseProvider') ? $this->db->getDatabaseProvider() : '';
		// MySQL compares accent-insensitively by default ("Ã" = "A"): compare bytes there.
		$like = $provider === 'mysql' ? '`content` LIKE BINARY ?' : '`content` LIKE ?';
		$sql = 'SELECT `owner`, `file_id` FROM `*PREFIX*fundus_docs` WHERE `status` = ? AND ('
			. implode(' OR ', array_fill(0, count($marks), $like)) . ')';
		$params = [self::STATUS_OK];
		foreach ($marks as $m) {
			$params[] = '%' . $m . '%';
		}
		$r = $this->db->executeQuery($sql, $params);
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['owner' => (string)$row['owner'], 'file_id' => (int)$row['file_id']];
		}
		$r->closeCursor();
		return $out;
	}

	/**
	 * A file or folder was moved or renamed: its entry – and for a folder every entry below it – gets the
	 * new place at once, so the list shows it there and it opens (1.0.4.21). They are marked to be read
	 * again (the words of the new name and folders); their old words stay findable until then.
	 * The filing shows them at the new place at once as well: touched().
	 *
	 * @return int number of entries moved
	 */
	public function movePaths(string $owner, int $fileId, string $old, string $new, string $newName, bool $folder, ?string $kind = null): int {
		$ids = [$fileId];
		$n = OneCommit::run($this->db, function () use ($owner, $fileId, $old, $new, $newName, $folder, $kind, &$ids): int {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')
				->set('path', $qb->createNamedParameter($new))
				->set('name', $qb->createNamedParameter($newName));
			if ($kind !== null) {
				$qb->set('kind', $qb->createNamedParameter($kind));
			}
			$n = $qb
				->set('status', $qb->createNamedParameter(self::STATUS_PENDING, IQueryBuilder::PARAM_INT))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))
				->executeStatement();
			if ($folder) {
				$sel = $this->db->getQueryBuilder();
				$sel->select('file_id', 'path')->from('fundus_docs')
					->where($sel->expr()->eq('owner', $sel->createNamedParameter($owner)))
					->andWhere($sel->expr()->like('path', $sel->createNamedParameter($this->escapeLike(rtrim($old, '/')) . '/%')));
				$r = $sel->executeQuery();
				$rows = [];
				while ($row = $r->fetch()) {
					$rows[] = $row;
				}
				$r->closeCursor();
				$up = $this->db->getQueryBuilder();
				$up->update('fundus_docs')
					->set('path', $up->createParameter('p'))
					->set('status', $up->createNamedParameter(self::STATUS_PENDING, IQueryBuilder::PARAM_INT))
					->where($up->expr()->eq('file_id', $up->createParameter('id')));
				foreach ($rows as $row) {
					$up->setParameter('p', rtrim($new, '/') . substr((string)$row['path'], strlen(rtrim($old, '/'))));
					$up->setParameter('id', (int)$row['file_id'], IQueryBuilder::PARAM_INT);
					$n += $up->executeStatement();
				}
			}
			$ids = array_merge([$fileId], array_map(fn ($row) => (int)$row['file_id'], $rows ?? []));
			$this->tree()->refresh($ids);
			return (int)$n;
		});
		$this->touched($ids);   // the filing goes by folders and names, too (1.3.6.52, Jo: a PDF moved in Nextcloud lay at its old place there until the background run had read it)
		$this->markChanged();
		return (int)$n;
	}

	/** The entries of these document types, through their index (1.3.5.7). @return array<int,true> */
	public function ofTypes(array $types): array {
		return $this->classWhere('doctype', $types);
	}

	/**
	 * The entries whose sender $fits: the different senders are looked through, not the entries; and the user's mails, whose
	 * sender's line stands with the entry (1.3.5.7). @param callable(string):bool $fits @return array<int,true>
	 */
	public function sentBy(callable $fits, string $owner): array {
		$out = $this->classWhere('sender', $this->sendersLike($fits));
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'note')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($owner)))
			->andWhere($qb->expr()->eq('kind', $qb->createNamedParameter(MailService::KIND)));
		$r = $qb->executeQuery();
		$known = [];   // the same senders again and again
		while (($row = $r->fetch()) !== false) {
			$note = Firms::ofLine((string)($row['note'] ?? ''));   // as BinderService::senderLine() has it
			if ($note !== '' && ($known[$note] ??= $fits($note))) {
				$out[(int)$row['file_id']] = true;
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** The entries of this user with one of these senders, as read. @param list<string> $names @return int[] */
	public function withSender(string $uid, array $names): array {
		return array_keys(array_filter($this->ownersOf(array_keys($this->classWhere('sender', $names))), fn ($o) => $o === $uid));
	}

	private function classWhere(string $col, array $values): array {
		$out = [];
		foreach (array_chunk($values, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_class')->where($qb->expr()->in($col, $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_STR_ARRAY)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$out[(int)$row['file_id']] = true;
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** @param int[] $fileIds */
	/**
	 * Entries waiting for their content to be read that no queue entry will ever read (1.1.2.20, Jo:
	 * 18 000 such files; the list counted them as done, the admin page as open): file id and owner.
	 * @return list<array{file_id:int,owner:string}>
	 */
	public function stuckPending(int $limit = 50000): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('d.file_id', 'd.owner')->from('fundus_docs', 'd')
			->leftJoin('d', 'fundus_queue', 'q', $qb->expr()->eq('q.file_id', 'd.file_id'))
			->where($qb->expr()->eq('d.status', $qb->createNamedParameter(self::STATUS_PENDING, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->isNull('q.file_id'))
			->andWhere($qb->expr()->lt('d.file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->setMaxResults($limit);
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner']];
		}
		$r->closeCursor();
		return $out;
	}

	/** Status and reason at once – e.g. "could not be opened" (1.1.2.20). @param int[] $fileIds */
	public function setStatusNote(array $fileIds, int $status, string $note): void {
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')
				->set('status', $qb->createNamedParameter($status, IQueryBuilder::PARAM_INT))
				->set('note', $qb->createNamedParameter($note))
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->executeStatement();
		}
	}

	public function setStatusMany(array $fileIds, int $status): void {
		foreach (array_chunk($fileIds, self::CHUNK) as $chunk) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_docs')
				->set('status', $qb->createNamedParameter($status, IQueryBuilder::PARAM_INT))
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($chunk, IQueryBuilder::PARAM_INT_ARRAY)))
				->executeStatement();
		}
	}

	public function owners(): array {
		$qb = $this->db->getQueryBuilder();
		$qb->selectDistinct('owner')->from('fundus_docs');
		$r = $qb->executeQuery();
		$out = [];
		while ($row = $r->fetch()) {
			$out[] = (string)$row['owner'];
		}
		$r->closeCursor();
		return $out;
	}

	public function countTerms(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*', 'cnt'))->from('fundus_terms');
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}
}
