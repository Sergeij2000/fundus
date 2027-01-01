<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCP\DB\QueryBuilder\IQueryBuilder;
use OCP\IConfig;
use OCP\IDBConnection;

/**
 * ONE SENDER, READ WRONGLY FROM A SCAN (1.3.6.62). "Musikschu1e Lerche" and "Musikschule Lerche" got a tab each; Jo had to put them together by aliases.
 *
 * RULES
 *  1. Two things have to come together: the spelling is almost the same (near()), AND something hard stands on the papers of both: an IBAN, a phone or tax number,
 *     a web address (marks()). Likeness alone never does: similar companies would end up in one tab.
 *  2. What also stands on papers of other senders says nothing: mostly it is the reader's own (the IBAN an amount is taken from, his address). So are the
 *     accounts of his statements.
 *  3. Numbers, Roman numerals and single letters in a name are no slips: "Sample Building II" is not "Sample Building I". Persons are left out: two real given
 *     names at one address are two persons; doctors only by letters a scan mixes up, for two of one practice share all numbers. Mails are never misread.
 *  4. The name the reader has entered stands, else the more frequent one; with as many on both sides the one without a digit inside a word, else nothing is done.
 *  5. What is stored with the entry stays as it was read. The filing asks of() in the one place where it learns the sender (BinderService::universe()), so rules,
 *     levels, names and aliases all see the right one. A misread name the reader has entered himself, or set at a document, stays what it is.
 *  6. In sight: the properties say it at the document (BinderWhy), `occ fundus:names --misread` lists all.
 *  7. Worked out in the background when there are new names (NameList::refresh()). A pair once looked at is looked at again only when it has other papers.
 * Kept per user: "misread" – name => [right name, by what]; "misread_seen" – the names as they were, pairs refused.
 * Test: tests/server/misread.php
 */
class Misread {
	private const PAPERS = 12;    // so many of each name are looked at, the newest
	private const OTHERS = 3000;  // among so many of the newest papers what other senders' have on them, too
	private const HEAD = 6000;

	/** @var array<string,array<string,array{0:string,1:string}>> */
	private array $held = [];

	public function __construct(private IDBConnection $db, private IConfig $config, private IndexStore $store) {
	}

	/** @return array<string,array{0:string,1:string}> name as read => [right name, iban|phone|tax|web] */
	public function of(string $uid): array {
		if (!isset($this->held[$uid])) {
			$x = json_decode((string)$this->config->getUserValue($uid, 'fundus', 'misread', ''), true);
			$this->held[$uid] = is_array($x) ? $x : [];
		}
		return $this->held[$uid];
	}

	// ------------------------------------------------------------------ on names and texts alone

	/** A name with all that a scan mixes up written one way; without its legal form and blanks. */
	public static function fold(string $n): string {
		$n = trim(preg_replace('/(?<=\S) (?:' . DocWords::normed('forms') . ')(?= |$)/u', '', Alike::norm($n)) ?? $n);
		$n = strtr($n, ['ä' => 'a', 'ö' => 'o', 'ü' => 'u', 'ß' => 'b', 'é' => 'e', 'è' => 'e', 'à' => 'a', 'á' => 'a', 'ó' => 'o', 'í' => 'l', ' ' => '']);
		return strtr(strtr($n, ['rn' => 'm', 'vv' => 'w', 'ii' => 'u', 'cl' => 'd']), ['0' => 'o', '1' => 'l', 'i' => 'l', '5' => 's', '8' => 'b', '6' => 'b']);
	}

	/** Words that tell one company from its sister (rule 3). */
	private static function counting(string $n): array {
		$w = preg_grep('/^(?:\d+|\p{L}|[ivx]{2,4})$/u', Alike::words(Alike::norm($n)));
		return array_map(fn ($x) => preg_match('/^[1li|]$/u', $x) ? '1' : $x, array_values($w ?: []));
	}

	/** Could one be the other one misread? 0: no; 1: yes; 2: only with a number that is the same – two towns differ by as little, and share a web address. */
	public static function near(string $a, string $b): int {
		if (Names::person($a) !== '' || Names::person($b) !== '' || self::counting($a) !== self::counting($b)) {
			return 0;
		}
		[$x, $y] = [self::fold($a), self::fold($b)];
		if ($x === $y) {
			return strlen($x) >= 5 ? 1 : 0;
		}
		$d = levenshtein($x, $y);
		if (Slots::isDoctor($a) || Slots::isDoctor($b) || $d > self::slips(min(strlen($x), strlen($y)))) {
			return 0;
		}
		[$v, $w] = [Alike::words(Alike::norm($a)), Alike::words(Alike::norm($b))];
		[$v, $w] = [array_values(array_diff($v, $w)), array_values(array_diff($w, $v))];
		foreach ($v as $i => $p) {
			if (isset($w[$i]) && DocWords::has('given', $p) && DocWords::has('given', $w[$i])) {
				return 0;
			}
		}
		return $d === 1 && $v !== [] && $w !== [] && min(array_map('mb_strlen', array_merge($v, $w))) >= 8 ? 1 : 2;
	}

	private static function slips(int $len): int {
		return $len < 8 ? 0 : ($len < 16 ? 1 : 2);
	}

	/**
	 * Pairs that near() could hold for, without comparing each with each: two names with n slips between them have one of n + 1 pieces in common.
	 * @param list<string> $names @return list<array{0:string,1:string,2:int}>
	 */
	public static function pairs(array $names): array {
		$at = $out = $folds = [];
		foreach ($names as $n) {
			$f = self::fold($n);
			$len = strlen($f);
			if ($len < 5 || $len > 200) {
				continue;
			}
			$folds[$n] = $f;
			$keys = $own = ['=' . $f => true];
			foreach ($len < 8 ? [] : [1, 2] as $d) {
				if ($d === 2 && $len < 15) {
					continue;
				}
				for ($l = $len - $d; $l <= $len + $d; $l++) {   // the pieces of a name of that length, where they may stand in this one
					for ($i = 0, $size = intdiv($l, $d + 1); $i <= $d; $i++) {
						for ($s = -$d; $s <= $d; $s++) {
							$p = $i * $size + $s;
							if ($p >= 0 && $p + $size <= $len) {
								$key = $d . ':' . $l . ':' . $i . ':' . substr($f, $p, $size);
								$keys[$key] = true;
								if ($s === 0 && $l === $len) {
									$own[$key] = true;   // kept of each name are its own pieces only; the one that comes later looks for them in all places
								}
							}
						}
					}
				}
			}
			$see = [];
			foreach ($keys as $k => $_) {
				foreach ($at[$k] ?? [] as $m) {
					$see[$m] = true;
				}
				if (isset($own[$k]) && count($at[$k] ?? []) < 400) {   // "gesellschaft" in the middle of a thousand names: another piece has to do
					$at[$k][] = $n;
				}
			}
			foreach ($see as $m => $_) {
				if (($f === $folds[$m] || levenshtein($f, $folds[$m]) <= self::slips(min($len, strlen($folds[$m])))) && ($r = self::near((string)$m, $n)) > 0) {
					$out[] = [(string)$m, $n, $r];
				}
			}
		}
		return $out;
	}

	/** What stands on a paper that only one sender has. @return array<string,true> "iban:…", "phone:…", "tax:…", "web:…" */
	public static function marks(string $text): array {
		$out = [];
		foreach (Slots::ibans($text, true) as $i => $_) {
			$out['iban:' . $i] = true;
		}
		preg_match_all('/(?<!\p{L})(?:' . DocWords::of('phoneno') . ')[^\d\n+]{0,12}((?:\+|00)?\d[\d \/().\-]{5,20}\d)/iu', $text, $m);
		foreach ($m[1] as $x) {
			$n = preg_replace('/\(0\)|\D/', '', $x) ?? '';
			$n = $x[0] === '+' ? substr($n, 2) : (str_starts_with($n, '00') ? substr($n, 4) : $n);
			$n = ltrim($n, '0');
			if (strlen($n) >= 7) {
				$out['phone:' . $n] = true;
			}
		}
		preg_match_all('/(?<![\p{L}\d])(DE ?\d{3} ?\d{3} ?\d{3}|ATU ?\d{8}|CHE-?\d{3}\.?\d{3}\.?\d{3})(?! ?\d)/u', $text, $m);
		foreach ($m[1] as $x) {
			$out['tax:' . preg_replace('/[^A-Z\d]/', '', $x)] = true;
		}
		preg_match_all('/(?:www\.|@|https?:\/\/)(?:[a-z0-9-]+\.)*?([a-z0-9-]{2,}\.(?:' . DocWords::of('domains') . '))(?![a-z0-9-])/i', $text, $m);
		foreach ($m[1] as $x) {
			if (!DocWords::has('nomail', strtolower(explode('.', $x)[0]))) {
				$out['web:' . strtolower($x)] = true;
			}
		}
		return $out;
	}

	// ------------------------------------------------------------------ in the background

	/**
	 * @param array<string,int> $from sender => papers @param list<string> $told names the reader has entered
	 * @return int[] entries whose sender is another one now for the filing
	 */
	public function refresh(string $uid, array $from, array $told): array {
		$names = array_map('strval', array_keys($from));
		$told = array_fill_keys(array_map(Slots::nameKey(...), $told), true);
		$sign = md5(implode("\n", $names) . "\n\n" . implode("\n", array_keys($told)));
		$seen = json_decode((string)$this->config->getUserValue($uid, 'fundus', 'misread_seen', ''), true);
		$seen = is_array($seen) ? $seen : [];
		if (($seen['sign'] ?? '') === $sign) {
			return [];
		}
		$was = $this->of($uid);
		$isTold = fn (string $n): bool => isset($told[Slots::nameKey($n)]);
		$odd = fn (string $n): int => preg_match_all('/\p{L}\d|\d\p{L}/u', $n);
		$todo = [];   // the misread one => [the right one, near()]
		foreach (self::pairs($names) as [$a, $b, $near]) {
			if (Slots::nameKey($a) === Slots::nameKey($b) || ($isTold($a) && $isTold($b))) {
				continue;   // the same but for signs (BinderOrder::oneSpelling()); two the reader keeps apart
			}
			$by = (int)$isTold($a) <=> (int)$isTold($b) ?: $from[$a] <=> $from[$b] ?: $odd($b) <=> $odd($a);
			if ($by !== 0) {
				[$bad, $good] = $by > 0 ? [$b, $a] : [$a, $b];
				$todo[$bad][] = [$good, $near];
			}
		}
		$no = $new = $ask = [];
		foreach ($todo as $bad => $list) {
			usort($list, fn ($x, $y) => (int)$isTold($y[0]) <=> (int)$isTold($x[0]) ?: $from[$y[0]] <=> $from[$x[0]]);
			$k = $from[$bad] . ':' . implode('|', array_column($list, 0));
			if (($seen['no'][$bad] ?? '') === $k) {
				$no[$bad] = $k;
			} elseif (isset($was[$bad]) && $was[$bad][0] === $list[0][0]) {
				$new[$bad] = $was[$bad];
			} else {
				$ask[$bad] = [$list, $k];
			}
		}
		if ($ask !== []) {
			$papers = $this->papers($uid, array_values(array_unique(array_merge(array_map('strval', array_keys($ask)), ...array_map(fn ($x) => array_column($x[0], 0), array_values($ask))))));
			$others = $this->others($uid);
			foreach ($ask as $bad => [$list, $k]) {
				$bad = (string)$bad;
				foreach ($list as [$good, $near]) {
					$by = self::same($papers[$bad] ?? [], $papers[$good] ?? [], $near, fn (string $m): bool => $this->elsewhere($others, $m, $bad, $good));
					if ($by !== '') {
						$new[$bad] = [$good, $by];
						break;
					}
				}
				if (!isset($new[$bad])) {
					$no[$bad] = $k;
				}
			}
		}
		foreach ($new as $bad => [$good, $by]) {   // a misread one of a misread one
			for ($g = 0; $g < 5 && isset($new[$good]); $g++) {
				$good = $new[$good][0];
			}
			$new[$bad] = [$good, $by];
		}
		ksort($new);
		$this->config->setUserValue($uid, 'fundus', 'misread_seen', (string)json_encode(['sign' => $sign, 'no' => $no], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
		$other = array_filter(array_keys($was + $new), fn ($n) => ($was[$n][0] ?? '') !== ($new[$n][0] ?? ''));
		if ($other === []) {
			return [];
		}
		$this->config->setUserValue($uid, 'fundus', 'misread', $new === [] ? '' : (string)json_encode($new, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
		unset($this->held[$uid]);
		return $this->store->withSender($uid, array_map('strval', $other));
	}

	/** By what are these the papers of one sender? At least half of the misread ones have to say so. @param list<array<string,true>> $bad @param list<array<string,true>> $good */
	private static function same(array $bad, array $good, int $near, callable $elsewhere): string {
		$all = $good === [] ? [] : array_merge(...$good);
		$n = [];
		$hit = 0;
		foreach ($bad as $marks) {
			$on = array_filter(array_keys(array_intersect_key($marks, $all)), fn ($m) => ($near === 1 || !str_starts_with($m, 'web:')) && !$elsewhere($m));
			$hit += $on === [] ? 0 : 1;
			foreach ($on as $m) {
				$k = explode(':', $m)[0];
				$n[$k] = ($n[$k] ?? 0) + 1;
			}
		}
		arsort($n);
		return $hit > 0 && 2 * $hit >= count($bad) ? (string)array_key_first($n) : '';
	}

	/** @param array<string,array<string,true>> $others mark => senders */
	private function elsewhere(array $others, string $m, string $bad, string $good): bool {
		if (isset($others[$m]['*'])) {
			return true;
		}
		foreach ($others[$m] ?? [] as $n => $_) {
			if ((string)$n !== $bad && (string)$n !== $good && self::near((string)$n, $good) === 0 && Slots::nameKey((string)$n) !== Slots::nameKey($good)) {
				return true;
			}
		}
		return false;
	}

	/** What stands on the newest papers of these senders, mails left out. @return array<string,list<array<string,true>>> */
	private function papers(string $uid, array $names): array {
		$of = [];
		foreach ($names as $n) {
			foreach ($this->newest($uid, self::PAPERS, $n) as $f => $_) {
				$of[$f] = $n;
			}
		}
		$out = [];
		foreach (array_chunk(array_keys($of), 300) as $some) {
			foreach ($this->store->heads($some, self::HEAD, false) as $f => $t) {
				$out[$of[$f]][] = self::marks($t);
			}
		}
		return $out;
	}

	/** Rule 2. @return array<string,array<string,true>> mark => the senders it was seen with; '*': the reader's own */
	private function others(string $uid): array {
		$of = $n = [];
		foreach ($this->newest($uid, self::OTHERS) as $f => $who) {
			if (($n[$who] = ($n[$who] ?? 0) + 1) <= 2) {
				$of[$f] = $who;
			}
		}
		$out = [];
		foreach (array_chunk(array_keys($of), 300) as $some) {
			foreach ($this->store->heads($some, self::HEAD, false) as $f => $t) {
				foreach (self::marks($t) as $m => $_) {
					$out[$m][$of[$f]] = true;
				}
			}
		}
		$own = $this->store->paper()->accounts($uid);
		foreach ($out as $m => $_) {
			if (str_starts_with($m, 'iban:') && isset($own[Slots::accountKey(substr($m, 5))])) {
				$out[$m]['*'] = true;
			}
		}
		return $out;
	}

	/** @return array<int,string> the newest papers with a sender: entry => sender */
	private function newest(string $uid, int $max, ?string $name = null): array {
		$qb = $this->db->getQueryBuilder();
		$qb->select('c.file_id', 'c.sender')->from('fundus_class', 'c')->innerJoin('c', 'fundus_docs', 'd', 'd.file_id = c.file_id')
			->where($qb->expr()->eq('d.owner', $qb->createNamedParameter($uid)))->andWhere($qb->expr()->lt('c.file_id', $qb->createNamedParameter(MailService::BASE, IQueryBuilder::PARAM_INT)))
			->andWhere($name === null ? $qb->expr()->neq('c.sender', $qb->createNamedParameter('')) : $qb->expr()->eq('c.sender', $qb->createNamedParameter($name)))
			->orderBy('c.file_id', 'DESC')->setMaxResults($max);
		$r = $qb->executeQuery();
		$out = [];
		while (($row = $r->fetch()) !== false) {
			$out[(int)$row['file_id']] = (string)$row['sender'];
		}
		$r->closeCursor();
		return $out;
	}
}
