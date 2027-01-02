<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;

/**
 * WHAT A CHANGE DOES TO THE OTHERS: NOTHING (1.3.6.85, Jo: he put the tab of one company into a binder, and the tab of another company that lay there was empty,
 * all its papers back in the inbox – "a no-go"). The part of BinderService for it.
 *
 * The rule of a binder narrows the tabs below it: "Health" goes by words, its tab "Bills" takes the invoices among those. That is right as long as the binder had
 * its rule first. A binder WITHOUT a rule, whose tabs each decide for themselves, got one – by merging a tab into it, or by entering one –, and from then on each
 * tab held only what was of the other company as well: nothing. A tab moved into a binder with a rule lost its papers the same way.
 *
 * RULES
 *  1. A tab that decided for itself goes on doing so, whatever becomes of the binders above it or wherever it is put: its rules get 'alone' => true.
 *  2. 'alone' => false: narrowed by those above, as said. Put there when a binder loses its last rule, so that its tabs are narrowed again by the next one (a word
 *     taken out to enter another). Not there: narrowed as well.
 *  3. Above a tab that stands alone nobody is asked: for it and for all below it.
 *  4. To be seen and changed at the tab's rules: "Only what … takes in, too" (js/binders 00-editor.js, rulesOf()).
 *  5. One door: every change that moves tabs or gives a binder its first rule runs in guarded(); templates and proposals ask kept().
 * Test: tests/server/binder_alone.php
 */
trait BinderAlone {
	/** Does a node say by itself what comes in (as levelSet() sees it)? */
	private static function decides(array $rules): bool {
		return self::linesOf($rules) !== [] || ($rules['types'] ?? []) !== [] || ($rules['years'] ?? []) !== [] || ($rules['media'] ?? '') !== '';
	}

	/** Those whose rules count for a node: itself and the ones above it, up to one that stands alone (rule 3). @return list<array> */
	private static function narrowing(array $nodes, array $n): array {
		$out = [];
		for ($m = $n, $g = 0; $m !== null && $g <= self::MAX_DEPTH; $m = $nodes[$m['parent']] ?? null, $g++) {
			$out[] = $m;
			if (!empty($m['rules']['alone'])) {
				break;
			}
		}
		return $out;
	}

	/** The nodes that decide for themselves and are narrowed by nobody. @param array<int|string,array> $nodes @return array<int|string,true> */
	private static function unbound(array $nodes): array {
		$out = [];
		foreach ($nodes as $id => $n) {
			if (self::decides($n['rules']) && count(array_filter(self::narrowing($nodes, $n), fn ($m) => self::decides($m['rules']))) === 1) {
				$out[$id] = true;
			}
		}
		return $out;
	}

	/**
	 * Rule 1, for nodes before and after a change: which have to stand alone from now on. @param array<int|string,array> $was @param array<int|string,array> $now by the same numbers
	 * @return list<int|string>
	 */
	public static function kept(array $was, array $now): array {
		return array_keys(array_filter(array_intersect_key(array_diff_key(self::unbound($was), self::unbound($now)), $now), fn ($id) => self::decides($now[$id]['rules']), ARRAY_FILTER_USE_KEY));
	}

	/** The same for a template's list: 'key' and 'parent' are names there. @param list<array> $was @param list<array> $now @return list<array> */
	public static function keptInList(array $was, array $now): array {
		$keep = array_flip(self::kept(array_column($was, null, 'key'), array_column($now, null, 'key')));
		return array_map(fn ($n) => isset($keep[$n['key']]) && ($n['rules']['alone'] ?? null) !== false ? ['rules' => ['alone' => true] + $n['rules']] + $n : $n, $now);
	}

	/** Rules 1 and 2 around a change to the filing. */
	private function guarded(string $uid, callable $do, bool $bind = false): void {
		OneCommit::run($this->db, function () use ($uid, $do, $bind): void {
			$was = $this->nodes($uid);
			$do();
			$now = $this->nodes($uid);
			$say = array_fill_keys(self::kept($was, $now), true);
			if ($bind) {   // the binder's own rule is gone: its tabs wait for the next one
				$say = array_filter($say, fn ($id) => ($now[$id]['rules']['alone'] ?? null) !== false, ARRAY_FILTER_USE_KEY)
					+ array_fill_keys(array_keys(array_filter(array_diff_key(self::unbound($now), self::unbound($was)), fn ($id) => self::decides($was[$id]['rules'] ?? self::cleanRules([])) && !isset($now[$id]['rules']['alone']), ARRAY_FILTER_USE_KEY)), false);
			}
			foreach ($say as $id => $alone) {   // commits: the few tabs of one binder, inside the one commit
				$qb = $this->db->getQueryBuilder();
				$qb->update('fundus_binder')->set('rules', $qb->createNamedParameter((string)json_encode(['alone' => $alone] + $now[$id]['rules'])))
					->where($qb->expr()->eq('id', $qb->createNamedParameter($id, IQueryBuilder::PARAM_INT)))->andWhere($qb->expr()->eq('uid', $qb->createNamedParameter($uid)))->executeStatement();
			}
			if ($say !== []) {
				unset($this->nodesOf[$uid], $this->setsOf[$uid]);
			}
		});
	}
}
