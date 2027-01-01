<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * THE LINES KEPT (1.3.6.36): what PdfLines read of each PDF, so that better rules in PaperRoles need no PDF read again. Every PDF read into the index
 * leaves its lines here; those read before 1.3.6.36 are done once in the background (Indexer::fillLines()).
 *  - A row without pages: read, but nothing with a place in it (a scan without text, a damaged one whose text lies beside the file).
 *  - A row counts only for the file as it was read (mtime). RULE is raised when PdfLines reads better; then all are read once more.
 *  - Who may see a document's roles is decided by the caller: these are the user's texts like the index itself.
 * THE ROLES KEPT (1.3.6.38, fundus_paper): what PaperRoles made of each entry, one short row for the filing, its rules and the properties. Written in the one
 * place where an entry's kind and sender are, too (IndexStore::settle()), so the two never disagree. An entry without a row: nothing is known of it.
 */
class PaperLines {
	public const RULE = 1;

	public function __construct(private IDBConnection $db) {
	}

	/** @param ?list<list<array>> $pages */
	public function keep(int $fileId, int $mtime, ?array $pages): void {
		$json = $pages === null ? null : json_encode($pages, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
		$row = ['mtime' => $mtime, 'rule' => self::RULE, 'pages' => is_string($json) ? $json : null];
		if ($this->db->insertIgnoreConflict('fundus_lines', ['file_id' => $fileId] + $row) === 0) {
			$qb = $this->db->getQueryBuilder();
			$qb->update('fundus_lines')->set('mtime', $qb->createNamedParameter($mtime, IQueryBuilder::PARAM_INT))
				->set('rule', $qb->createNamedParameter(self::RULE, IQueryBuilder::PARAM_INT))
				->set('pages', $qb->createNamedParameter($row['pages'], $row['pages'] === null ? IQueryBuilder::PARAM_NULL : IQueryBuilder::PARAM_STR))
				->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
		}
	}

	/** The lines and roles of entries that are gone (deleted, or left out of the index) go, too – as OcrService::forgetGone(). Until then nobody sees them. */
	public function forgetGone(): int {
		return $this->forgetIn('fundus_lines') + $this->forgetIn('fundus_paper');
	}

	private function forgetIn(string $table): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select('l.file_id')->from($table, 'l')->leftJoin('l', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'l.file_id'))
			->where($qb->expr()->isNull('d.file_id'))->setMaxResults(1000);
		$r = $qb->executeQuery();
		$ids = array_map('intval', array_column($r->fetchAll(), 'file_id'));
		$r->closeCursor();
		if ($ids !== []) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete($table)->where($qb->expr()->in('file_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
		}
		return count($ids);
	}

	/**
	 * The next PDFs before this id – the newest first (1.3.6.45, Jo: this year's papers lay under "without recipient") –, and which of them have no lines yet for the file as it is.
	 * @return array{rows:list<array{file_id:int,owner:string,mtime:int}>,last:int,seen:int}
	 */
	public function next(int $before, int $limit): array {
		$docs = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'mtime')->from('fundus_docs')
			->where($qb->expr()->lt('file_id', $qb->createNamedParameter(min($before, MailService::BASE), IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
			->orderBy('file_id', 'DESC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			$docs[(int)$row['file_id']] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner'], 'mtime' => (int)$row['mtime']];
		}
		$r->closeCursor();
		if ($docs === []) {
			return ['rows' => [], 'last' => $before, 'seen' => 0];
		}
		$todo = $docs;
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'mtime')->from('fundus_lines')->where($qb->expr()->in('file_id', $qb->createNamedParameter(array_keys($docs), IQueryBuilder::PARAM_INT_ARRAY)))
			->andWhere($qb->expr()->gte('rule', $qb->createNamedParameter(self::RULE, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			if ((int)$row['mtime'] === $docs[(int)$row['file_id']]['mtime']) {
				unset($todo[(int)$row['file_id']]);
			}
		}
		$r->closeCursor();
		return ['rows' => array_values($todo), 'last' => min(array_keys($docs)), 'seen' => count($docs)];
	}

	/** Those without any lines, to be tried once more: up to 1.3.6.44 a PDF that could not be read at that moment was noted as one without a place. */
	public function forgetBare(): void {
		$qb = $this->db->getQueryBuilder();
		$qb->delete('fundus_lines')->where($qb->expr()->isNull('pages'))->executeStatement();
	}

	/** How many PDFs there are: counted once for a whole run (Indexer::fillLines()), for it opens every entry. */
	public function pdfs(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*'))->from('fundus_docs')->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$n = (int)$r->fetchOne();
		$r->closeCursor();
		return $n;
	}

	/**
	 * The pages kept of these PDFs, as they are now. @param int[] $ids
	 * @return array<int,?list<list<array>>> null: read, but nothing with a place; no entry: not read yet
	 */
	public function pagesOf(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, 500) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('l.file_id', 'l.pages')->from('fundus_lines', 'l')->innerJoin('l', 'fundus_docs', 'd', 'd.file_id = l.file_id AND d.mtime = l.mtime')
				->where($qb->expr()->in('l.file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$out[(int)$row['file_id']] = self::pages($row['pages']);
			}
			$r->closeCursor();
		}
		return $out;
	}

	// ------------------------------------------------------------------ the roles

	/** A name as it is compared and looked for: one key for "Muster, Max" and "Max Muster". */
	public static function key(string $name): string {
		return mb_substr(Names::forms($name)[0], 0, 190, 'UTF-8');
	}

	/** @param ?array $x as PaperRoles::ofDoc() @return bool did it change? */
	public function saveRoles(int $fileId, ?array $x): bool {
		$cut = fn (string $v, int $n): string => mb_substr($v, 0, $n, 'UTF-8');
		$row = $x === null || ($x['to'] . $x['from'] . $x['account'] . $x['holder'] === '' && !$x['placed']) ? null : [
			'to_key' => self::key($x['to']), 'to_name' => $cut($x['to'], 190), 'to_from' => $x['toFrom'], 'near' => $cut($x['near'], 250), 'from_name' => $cut($x['from'], 190),
			'from_from' => $x['fromFrom'], 'account' => $cut($x['account'], 40), 'holder' => $cut($x['holder'], 190),
			'flags' => ($x['said'] ? 1 : 0) | ($x['statement'] ? 2 : 0) | ($x['placed'] ? 4 : 0)];
		$was = $this->rows([$fileId])[$fileId] ?? null;
		if ($was === $row) {
			return false;
		}
		$qb = $this->db->getQueryBuilder();
		if ($row === null) {
			$qb->delete('fundus_paper')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)))->executeStatement();
		} elseif ($was !== null || $this->db->insertIgnoreConflict('fundus_paper', ['file_id' => $fileId] + $row) === 0) {
			$qb->update('fundus_paper')->where($qb->expr()->eq('file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
			foreach ($row as $k => $v) {
				$qb->set($k, $qb->createNamedParameter($v, is_int($v) ? IQueryBuilder::PARAM_INT : IQueryBuilder::PARAM_STR));
			}
			$qb->executeStatement();
		}
		return true;
	}

	/** @param int[] $ids @return array<int,array<string,string|int>> */
	private function rows(array $ids): array {
		$out = [];
		foreach (array_chunk($ids, 500) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'to_key', 'to_name', 'to_from', 'near', 'from_name', 'from_from', 'account', 'holder', 'flags')->from('fundus_paper')
				->where($qb->expr()->in('file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$id = (int)$row['file_id'];
				unset($row['file_id']);
				$out[$id] = array_map('strval', $row);
				$out[$id]['flags'] = (int)$row['flags'];
			}
			$r->closeCursor();
		}
		return $out;
	}

	/** What is known of these entries, as PaperRoles::of() gives it. @param int[] $ids @return array<int,array> */
	public function rolesOf(array $ids): array {
		try {
			return array_map(fn ($r) => ['to' => $r['to_name'], 'toFrom' => $r['to_from'], 'from' => $r['from_name'], 'fromFrom' => $r['from_from'], 'account' => $r['account'],
				'holder' => $r['holder'], 'near' => $r['near'], 'said' => ($r['flags'] & 1) > 0, 'statement' => ($r['flags'] & 2) > 0, 'placed' => ($r['flags'] & 4) > 0], $this->rows($ids));
		} catch (\Throwable $e) {
			return [];   // the table not there yet (before the update ran)
		}
	}

	/** The reader's own accounts: those his statements are about. @return array<string,true> by Slots::accountKey() */
	public function accounts(string $uid): array {
		$qb = $this->db->getQueryBuilder();
		$qb->selectDistinct('p.account')->from('fundus_paper', 'p')->innerJoin('p', 'fundus_docs', 'd', 'd.file_id = p.file_id')
			->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->neq('p.account', $qb->createNamedParameter('')));
		$r = $qb->executeQuery();
		$out = array_fill_keys(array_map('strval', array_column($r->fetchAll(), 'account')), true);
		$r->closeCursor();
		return $out;
	}

	/** Persons at least so many of this user's papers are addressed to: he and his family. @return array<string,true> by key(), without a title (Names, rule 9) */
	public function household(string $uid, int $least = 8): array {
		try {
			$qb = $this->db->getQueryBuilder();
			$qb->select('p.to_key', 'p.to_name')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_paper', 'p')->innerJoin('p', 'fundus_docs', 'd', 'd.file_id = p.file_id')
				->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->eq('p.to_from', $qb->createNamedParameter('address')))
				->groupBy('p.to_key', 'p.to_name')->orderBy('n', 'DESC')->setMaxResults(200);
			$r = $qb->executeQuery();
			$n = [];
			while (($row = $r->fetch()) !== false) {
				if (Names::person((string)$row['to_name']) !== '') {
					$k = Names::untitled((string)$row['to_key']);
					$n[$k] = ($n[$k] ?? 0) + (int)$row['n'];
				}
			}
			$r->closeCursor();
			return array_fill_keys(array_keys(array_filter($n, fn ($x) => $x >= $least)), true);
		} catch (\Throwable $e) {
			return [];   // the table not there yet
		}
	}

	/**
	 * The entries of these recipients, by key(), and the letters to a practice that name one of them as the patient. @param list<string> $keys
	 * @param list<string> $wild names with a star (Names, rule 7), for the patients: the recipients among them the caller has put into $keys
	 * @return array<int,true> of all users: the caller cuts them with his own
	 */
	public function sentTo(array $keys, array $wild = []): array {
		$keys = array_values(array_filter(array_unique($keys), fn ($k) => $k !== ''));
		if ($keys === [] && $wild === []) {
			return [];
		}
		$out = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'near', 'to_key')->from('fundus_paper')
			->where($qb->expr()->orX($qb->expr()->in('to_key', $qb->createNamedParameter($keys, IQueryBuilder::PARAM_STR_ARRAY)), $qb->expr()->neq('near', $qb->createNamedParameter(''))));
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			$named = (string)$row['near'] !== '' && array_filter($keys, fn ($k) => str_contains(' ' . $row['near'] . ' ', ' ' . $k . ' ')) + array_filter($wild, fn ($w) => Names::hits($w, (string)$row['near']) !== null) !== [];
			if ($named || in_array((string)$row['to_key'], $keys, true)) {
				$out[(int)$row['file_id']] = true;
			}
		}
		$r->closeCursor();
		return $out;
	}

	/** Whose accounts these are when it is not the recipient: the holder printed most often. @param list<string> $accounts @return array<string,string> */
	public function holders(string $uid, array $accounts): array {
		$n = [];
		foreach (array_chunk(array_values(array_unique($accounts)), 500) as $some) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('p.account', 'p.holder', 'p.to_key')->from('fundus_paper', 'p')->innerJoin('p', 'fundus_docs', 'd', 'd.file_id = p.file_id')
				->where($qb->expr()->in('p.account', $qb->createNamedParameter($some, IQueryBuilder::PARAM_STR_ARRAY)))
				->andWhere($qb->expr()->neq('p.holder', $qb->createNamedParameter('')))->andWhere($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)));
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				if (Names::alike([self::key((string)$row['holder'])], [(string)$row['to_key']]) === 0) {
					$n[(string)$row['account']][(string)$row['holder']] = ($n[(string)$row['account']][(string)$row['holder']] ?? 0) + 1;
				}
			}
			$r->closeCursor();
		}
		return array_map(function (array $h): string {
			ksort($h);   // as many of the one as of the other: always the same
			arsort($h);
			return (string)array_key_first($h);
		}, $n);
	}

	/**
	 * The recipients on this user's papers, the most frequent first. @param ?int[] $ids only these @param string $like a part of the name, '' all
	 * @return list<array{n:string,c:int,k:string}>
	 */
	public function names(string $uid, string $like = '', ?array $ids = null): array {
		$of = $c = [];
		foreach ($ids === null ? [null] : array_chunk($ids, 500) as $some) {   // counted by the database: a user may have a hundred thousand papers
			$qb = $this->db->getQueryBuilder();
			$qb->select('p.to_key', 'p.to_name', 'p.flags')->selectAlias($qb->func()->count('*'), 'n')->from('fundus_paper', 'p')->innerJoin('p', 'fundus_docs', 'd', 'd.file_id = p.file_id')
				->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->neq('p.to_key', $qb->createNamedParameter('')))
				->groupBy('p.to_key', 'p.to_name', 'p.flags');
			foreach (Alike::words(Alike::norm($like)) as $w) {
				$qb->andWhere($qb->expr()->like('p.to_key', $qb->createNamedParameter('%' . $this->db->escapeLikeParameter($w) . '%')));
			}
			if ($some !== null) {
				$qb->andWhere($qb->expr()->in('p.file_id', $qb->createNamedParameter($some, IQueryBuilder::PARAM_INT_ARRAY)));
			}
			$r = $qb->executeQuery();
			while (($row = $r->fetch()) !== false) {
				$k = (string)$row['to_key'];
				$n = Names::listed((string)$row['to_name'], ((int)$row['flags'] & 1) > 0);
				$c[$k] = ($c[$k] ?? 0) + (int)$row['n'];
				$of[$k][$n] = ($of[$k][$n] ?? 0) + (int)$row['n'];
			}
			$r->closeCursor();
		}
		arsort($c);
		$out = [];
		foreach ($c as $k => $n) {
			arsort($of[$k]);
			$out[] = ['n' => (string)array_key_first($of[$k]), 'c' => $n, 'k' => (string)$k];
		}
		return $out;
	}

	private static function pages(mixed $v): ?array {
		$v = is_resource($v) ? (string)stream_get_contents($v) : (string)$v;
		$p = $v === '' ? null : json_decode($v, true);
		return is_array($p) && $p !== [] ? $p : null;
	}

	/**
	 * How it goes, in numbers alone – no name, no path (occ fundus:names). @return array<string,int> pdf: all PDFs, read, bare: nothing with a place;
	 * to_…, from_…: where recipient and sender were found ('to_', 'from_': open); statements, accounts, holder: another one than the recipient
	 */
	public function stats(): array {
		$n = ['pdf' => 0, 'read' => 0, 'bare' => 0, 'statements' => 0, 'accounts' => 0, 'holder' => 0];
		$n['pdf'] = $this->pdfs();
		for ($last = 0, $go = true; $go;) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id', 'pages')->from('fundus_lines')->where($qb->expr()->gt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->orderBy('file_id')->setMaxResults(500);
			$r = $qb->executeQuery();
			$go = false;
			while (($row = $r->fetch()) !== false) {
				$go = true;
				$last = (int)$row['file_id'];
				$n['read']++;
				$p = self::pages($row['pages']);
				if ($p === null) {
					$n['bare']++;
					continue;
				}
				$x = PaperRoles::of($p);
				foreach (['to_' . $x['toFrom'], 'from_' . $x['fromFrom']] as $k) {
					$n[$k] = ($n[$k] ?? 0) + 1;
				}
				if ($x['fromFrom'] === 'bank' || $x['account'] !== '') {
					$n['statements']++;
					$n['accounts'] += $x['account'] !== '' ? 1 : 0;
					$n['holder'] += $x['holder'] !== '' && Names::alike(Names::forms($x['holder']), Names::forms($x['to'])) === 0 ? 1 : 0;
				}
			}
			$r->closeCursor();
		}
		return $n;
	}
}
