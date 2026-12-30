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

	/** The lines of entries that are gone (deleted, or left out of the index) go, too – as OcrService::forgetGone(). Until then nobody sees them (roles()). */
	public function forgetGone(): int {
		$qb = $this->db->getQueryBuilder();
		$qb->select('l.file_id')->from('fundus_lines', 'l')->leftJoin('l', 'fundus_docs', 'd', $qb->expr()->eq('d.file_id', 'l.file_id'))
			->where($qb->expr()->isNull('d.file_id'))->setMaxResults(1000);
		$r = $qb->executeQuery();
		$ids = array_map('intval', array_column($r->fetchAll(), 'file_id'));
		$r->closeCursor();
		if ($ids !== []) {
			$qb = $this->db->getQueryBuilder();
			$qb->delete('fundus_lines')->where($qb->expr()->in('file_id', $qb->createNamedParameter($ids, IQueryBuilder::PARAM_INT_ARRAY)))->executeStatement();
		}
		return count($ids);
	}

	/**
	 * The next PDFs after this id, and which of them have no lines yet for the file as it is.
	 * @return array{rows:list<array{file_id:int,owner:string,mtime:int}>,last:int,seen:int}
	 */
	public function next(int $after, int $limit): array {
		$docs = [];
		$qb = $this->db->getQueryBuilder();
		$qb->select('file_id', 'owner', 'mtime')->from('fundus_docs')
			->where($qb->expr()->gt('file_id', $qb->createNamedParameter($after, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->andWhere($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')))
			->orderBy('file_id', 'ASC')->setMaxResults($limit);
		$r = $qb->executeQuery();
		while (($row = $r->fetch()) !== false) {
			$docs[(int)$row['file_id']] = ['file_id' => (int)$row['file_id'], 'owner' => (string)$row['owner'], 'mtime' => (int)$row['mtime']];
		}
		$r->closeCursor();
		if ($docs === []) {
			return ['rows' => [], 'last' => $after, 'seen' => 0];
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
		return ['rows' => array_values($todo), 'last' => max(array_keys($docs)), 'seen' => count($docs)];
	}

	/**
	 * For whom and from whom a PDF is (PaperRoles). @param list<string> $known
	 * @return ?array null: not read yet; without 'to': read, but nothing with a place
	 */
	public function roles(int $fileId, array $known = []): ?array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('l.pages')->from('fundus_lines', 'l')->innerJoin('l', 'fundus_docs', 'd', 'd.file_id = l.file_id AND d.mtime = l.mtime')
			->where($qb->expr()->eq('l.file_id', $qb->createNamedParameter($fileId, IQueryBuilder::PARAM_INT)));
		$r = $qb->executeQuery();
		$row = $r->fetch();
		$r->closeCursor();
		if ($row === false) {
			return null;
		}
		$pages = self::pages($row['pages']);
		return $pages === null ? [] : PaperRoles::of($pages, $known);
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
		$qb = $this->db->getQueryBuilder();
		$qb->select($qb->func()->count('*'))->from('fundus_docs')->where($qb->expr()->eq('mimetype', $qb->createNamedParameter('application/pdf')));
		$r = $qb->executeQuery();
		$n['pdf'] = (int)$r->fetchOne();
		$r->closeCursor();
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
					$n['holder'] += $x['holder'] !== '' && Names::same($x['holder']) !== Names::same($x['to']) ? 1 : 0;
				}
			}
			$r->closeCursor();
		}
		return $n;
	}
}
