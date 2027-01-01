<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IDBConnection;

/**
 * WOULD THE MARKS ON A PAPER TELL ITS SENDER? (1.3.6.73, Jo: an index of senders "would only work if it catches most cases by itself; a special solution because
 * of 24 PDFs is none"). Measured over everything a user has, before anything is built on it: nothing is written, and only numbers come out.
 *
 *  1. Marks: web address, tax number, IBAN, phone number (Misread::marks()); of web addresses any ending, not only the known ones.
 *  2. A mark counts when at least SURE of the papers bearing it have one and the same sender today. What stands on everybody's papers – the reader's own
 *     address, an IBAN paid to – falls out by itself this way.
 *  3. Honest: every paper is asked as if it had just come in. What it says itself does not count for its own answer, only what the others say.
 * Asked by occ fundus:names --marks. Test: tests/server/sender_marks.php
 */
final class SenderMarks {
	private const SURE = 0.8;
	private const HEAD = 6000;
	private const STEP = 300;

	public function __construct(private IDBConnection $db, private IndexStore $store) {
	}

	/** @return list<string> */
	public static function of(string $text): array {
		$m = Misread::marks($text);
		preg_match_all('/(?:www\.|@)(?:[a-z0-9-]+\.)*?([a-z0-9-]{2,}\.[a-z]{2,20})(?![a-z0-9.-])/i', $text, $w);
		foreach ($w[1] as $x) {
			if (!DocWords::has('nomail', strtolower(explode('.', $x)[0]))) {
				$m['web:' . strtolower($x)] = true;
			}
		}
		return array_map('strval', array_keys($m));
	}

	/**
	 * @param iterable<array{0:string,1:list<string>}> $papers [today's sender, its marks] – gone through once
	 * @return array<string,int> all, named (has a sender today), marked (bears a mark), told (the marks name a sender), same, other (… another than today), new (none today), alone (its marks stand on no other paper), senders, and by_web, by_tax, by_iban, by_phone: what told it
	 */
	public static function measure(iterable $papers): array {
		$n = array_fill_keys(['all', 'named', 'marked', 'told', 'same', 'other', 'new', 'alone', 'senders', 'by_web', 'by_tax', 'by_iban', 'by_phone'], 0);
		$list = $by = $who = $bears = [];
		foreach ($papers as [$sender, $marks]) {
			$n['all']++;
			$k = $sender === '' ? 0 : $who[Names::one($sender)] ??= count($who) + 1;
			$n['named'] += $k > 0 ? 1 : 0;
			$n['marked'] += $marks !== [] ? 1 : 0;
			foreach ($marks as $m) {
				$bears[$m] = ($bears[$m] ?? 0) + 1;
				if ($k > 0) {
					$by[$m][$k] = ($by[$m][$k] ?? 0) + 1;
				}
			}
			$list[] = [$k, $marks];
		}
		$n['senders'] = count($who);
		$sum = array_map('array_sum', $by);
		foreach ($list as [$k, $marks]) {
			$best = null;
			$others = false;
			foreach ($marks as $m) {
				$others = $others || $bears[$m] > 1;
				$of = $by[$m] ?? [];
				$all = ($sum[$m] ?? 0) - ($k > 0 ? 1 : 0);
				if ($k > 0) {
					$of[$k]--;   // rule 3
				}
				if ($all < 1) {
					continue;
				}
				arsort($of);
				$top = (int)array_key_first($of);
				if ($of[$top] >= self::SURE * $all && ($best === null || $of[$top] > $best[1])) {
					$best = [$top, $of[$top], explode(':', $m)[0]];
				}
			}
			if ($best === null) {
				$n['alone'] += $marks !== [] && !$others ? 1 : 0;
				continue;
			}
			$n['told']++;
			$n['by_' . $best[2]]++;
			$n[$k === 0 ? 'new' : ($best[0] === $k ? 'same' : 'other')]++;
		}
		return $n;
	}

	/** @param bool $mails the mails, else the papers @return \Generator<array{0:string,1:list<string>}> */
	public function papers(string $uid, bool $mails): \Generator {
		for ($last = PHP_INT_MAX;;) {
			$qb = $this->db->getQueryBuilder();
			$qb->select('file_id')->from('fundus_docs')->where($qb->expr()->eq('owner', $qb->createNamedParameter($uid)))
				->andWhere($qb->expr()->lt('file_id', $qb->createNamedParameter($last, IQueryBuilder::PARAM_INT)))
				->andWhere($mails ? $qb->expr()->eq('kind', $qb->createNamedParameter(MailService::KIND)) : Papers::where($qb))
				->orderBy('file_id', 'DESC')->setMaxResults(self::STEP);
			$r = $qb->executeQuery();
			$ids = array_map('intval', array_column($r->fetchAll(), 'file_id'));
			$r->closeCursor();
			if ($ids === []) {
				return;
			}
			$last = end($ids);
			$text = $this->store->heads($ids, self::HEAD, false);
			$cls = $this->store->classesOf($ids);
			foreach ($ids as $id) {
				yield [(string)($cls[$id][1] ?? ''), self::of($text[$id] ?? '')];
			}
		}
	}
}
