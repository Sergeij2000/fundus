<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHICH BANK (1.3.6.18, Jo: "many accounts are given no bank although a bank's name clearly stands on the documents"). Until then only the sender
 * Fundus had recognised was asked; a bank printed as a logo, in a table ("Bank: …") or only as a bank code was not seen.
 * The names and codes: lib/Data/banks.php, made by tools/banks.py. One name for each bank, however it is written, so that its papers lie together.
 * Tests: tests/server/slots.php
 */
class Banks {
	/** Said otherwise on papers than in the list. */
	private const ALIAS = ['ing diba' => 'ING', 'deutsche kreditbank' => 'DKB', 'unicredit bank' => 'HypoVereinsbank', 'dresdner bank' => 'Dresdner Bank', 'landesbank berlin' => 'Berliner Sparkasse', 'berliner bank' => 'Berliner Bank',
		'comdirect' => 'comdirect', '1822direkt' => '1822direkt', 'citibank' => 'Citibank', 'seb bank' => 'SEB Bank'];
	/** There are hundreds of these with names alike: a slip of the pen in one is another one. */
	private const MANY = '/volksbank|raiffeisen|kasse|vr[ -]bank|sparda|psd|genossenschaft/iu';
	/** @var ?array{names:list<string>,code:array<int,int>,bic:array<string,int>} */
	private static ?array $list = null;
	/** @var ?array<string,string> name as Alike::norm() writes it => name */
	private static ?array $said = null;

	private static function list(): array {
		return self::$list ??= require __DIR__ . '/../Data/banks.php';
	}

	/** Of a German bank code, '' unknown. */
	public static function ofCode(string $code): string {
		$c = preg_replace('/\D/', '', $code) ?? '';
		if (strlen($c) !== 8) {
			return '';
		}
		$l = self::list();
		// a code given up long ago: its fourth digit is the group of banks
		return isset($l['code'][(int)$c]) ? $l['names'][$l['code'][(int)$c]] : (['4' => 'Commerzbank', '7' => 'Deutsche Bank', '8' => 'Commerzbank'][$c[3]] ?? '');
	}

	public static function ofIban(string $iban): string {
		$i = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $iban) ?? '');
		return preg_match('/^DE\d{20}$/', $i) ? self::ofCode(substr($i, 4, 8)) : '';
	}

	/** The first BIC of a German bank in a text. */
	public static function ofBic(string $raw): string {
		preg_match_all('/(?<![\p{L}\d])[A-Z]{4}DE[A-Z\d]{2}(?:[A-Z\d]{3})?(?![\p{L}\d])/u', $raw, $m);
		foreach ($m[0] as $b) {
			$l = self::list();
			$n = $l['bic'][substr($b, 0, 8)] ?? null;
			if ($n !== null || preg_match('/^(?:DEUT|COBA|DRES|PBNK|INGD|HYVE|AARB)/', $b, $g)) {
				return $n !== null ? $l['names'][$n] : ['DEUT' => 'Deutsche Bank', 'COBA' => 'Commerzbank', 'DRES' => 'Commerzbank', 'PBNK' => 'Postbank', 'INGD' => 'ING', 'HYVE' => 'HypoVereinsbank', 'AARB' => 'Aareal Bank'][$g[0]];
			}
		}
		return '';
	}

	/** The bank named first in a text. $norm: as Slots::plainText(Alike::norm()) gives it */
	public static function named(string $norm): string {
		if (self::$said === null) {
			self::$said = [];
			foreach (self::list()['names'] as $n) {
				// "Bank", "Volksbank" alone say nothing
				if (preg_match('/bank|kasse/iu', $n) && mb_strlen($n, 'UTF-8') >= 8 && !preg_match('/^(?:\p{L}*(?:volks|raiffeisen|sparda|genossenschafts|privat|spar|stadtspar|kreisspar)-?(?:bank|kasse)|deutsche bundesbank)$/iu', $n)) {
					self::$said[trim(Slots::plainText(Alike::norm($n)))] = $n;
				}
			}
			self::$said = self::ALIAS + self::$said;
		}
		$t = ' ' . trim($norm) . ' ';
		$best = null;
		foreach (self::$said as $k => $n) {
			$p = strpos($t, ' ' . $k . ' ');
			if ($p !== false && ($best === null || $p < $best[0] || ($p === $best[0] && strlen((string)$k) > $best[1]))) {
				$best = [$p, strlen((string)$k), $n];
			}
		}
		return $best[2] ?? '';
	}

	/** A sender's name read wrongly from a scan by one or two letters ("Beispeil Bank"): the one bank it can only be. */
	public static function misread(string $sender): string {
		$s = trim(Slots::plainText(Alike::norm($sender)));
		$best = [99, ''];
		$max = min(2, intdiv(strlen($s), 5));
		self::named('');   // the names are at hand
		foreach (strlen($s) < 9 ? [] : self::$said as $k => $n) {
			$k = (string)$k;
			if (abs(strlen($k) - strlen($s)) > $max || preg_match(self::MANY, $n)) {
				continue;
			}
			$d = levenshtein($s, $k);
			if ($d <= $max && $d <= $best[0]) {
				$best = [$d, $d === $best[0] && $best[1] !== $n ? '' : $n];
			}
		}
		return $best[1];
	}
}
