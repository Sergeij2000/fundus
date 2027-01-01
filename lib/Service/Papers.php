<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\ICompositeExpression;
use OCP\DB\QueryBuilder\IQueryBuilder;

/**
 * Which entries are papers: PDFs and office files (1.3.6.60). Told by the MIME type. The column "kind" says only what the MIME type does not: clip, code, mail –
 * it is empty for every ordinary file. The papers-first pass of 1.3.6.58 asked it for "pdf" and "office" and never found one. Nobody else decides this.
 */
final class Papers {
	private const NOT = ['clip', 'code', MailService::KIND];

	public static function is(string $mime, string $kind): bool {
		return !in_array($kind, self::NOT, true) && ($mime === 'application/pdf' || str_starts_with($mime, 'application/vnd.') || $mime === 'application/msword');
	}

	/** The same as a condition on fundus_docs; $no: all that is no paper. An empty column is neither equal nor unequal to anything, so it is asked for by itself. */
	public static function where(IQueryBuilder $qb, bool $no = false): ICompositeExpression {
		$x = $qb->expr();
		$not = $qb->createNamedParameter(self::NOT, IQueryBuilder::PARAM_STR_ARRAY);
		[$pdf, $vnd, $doc] = array_map(fn ($m) => $qb->createNamedParameter($m), ['application/pdf', 'application/vnd.%', 'application/msword']);
		if ($no) {
			return $x->orX($x->in('kind', $not), $x->isNull('mimetype'), $x->andX($x->neq('mimetype', $pdf), $x->notLike('mimetype', $vnd), $x->neq('mimetype', $doc)));
		}
		return $x->andX($x->orX($x->isNull('kind'), $x->notIn('kind', $not)), $x->orX($x->eq('mimetype', $pdf), $x->like('mimetype', $vnd), $x->eq('mimetype', $doc)));
	}
}
