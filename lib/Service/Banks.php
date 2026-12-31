<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * WHICH BANK (1.3.6.18, Jo: "many accounts are given no bank although a bank's name clearly stands on the documents"). Until then only the sender
 * Fundus had recognised was asked; a bank printed as a logo, in a table ("Bank: …") or only as a bank code was not seen.
 * The names and codes: lib/Data/banks.php, other countries in lib/Data/banks/ and the make-up of their IBANs in lib/Data/iban.php (1.3.6.19, Jo: "it is
 * not said that Fundus runs in German-speaking countries only"), all made by tools/banks.py. What no list knows is learned from a name tapped once. One name for each bank, however it is written, so that its papers lie together.
 * Tests: tests/server/slots.php
 */
class Banks {
	// Said otherwise on papers than in the directory. Shown and changed in "Document recognition" (DocWords::LISTS, bankalias and bankcodes), read by DocWords::pairs()
	public const CODES = ['10020000 = Berliner Bank', 'DEUT = Deutsche Bank', 'COBA = Commerzbank', 'DRES = Commerzbank', 'PBNK = Postbank', 'INGD = ING', 'HYVE = HypoVereinsbank'];
	public const ALIAS = ['ING-DiBa = ING', 'Deutsche Kreditbank = DKB', 'UniCredit Bank = HypoVereinsbank', 'Dresdner Bank', 'Landesbank Berlin = Berliner Sparkasse', 'Berliner Bank',
		'comdirect', '1822direkt', 'Citibank', 'SEB Bank'];
	/** @var ?array{names:list<string>,code:array<int,int>,bic:array<string,int>} */
	private static ?array $list = null;
	/** @var array<string,array> country => as $list */
	private static array $abroad = [];
	/** @var ?array<string,array> */
	private static ?array $ibans = null;
	/** @var ?array<string,string> name as Alike::norm() writes it => name */
	private static ?array $said = null;

	private static function list(): array {
		return self::$list ??= require __DIR__ . '/../Data/banks.php';
	}

	/** The banks of another country (1.3.6.19), read when one of its IBANs or BICs is there; empty: no list. */
	private static function abroad(string $country): array {
		if ($country === 'DE') {
			return self::list();
		}
		$f = __DIR__ . '/../Data/banks/' . strtolower($country) . '.php';
		return self::$abroad[$country] ??= preg_match('/^[A-Z]{2}$/', $country) && is_file($f) ? require $f : ['names' => [], 'code' => [], 'bic' => []];
	}

	/** How a country's IBAN is made up: [signs, bank's code from, length, account from, length], null: it has none. */
	public static function iban(string $country): ?array {
		self::$ibans ??= require __DIR__ . '/../Data/iban.php';
		return self::$ibans[$country] ?? null;
	}

	/** The bank's code in an IBAN, "GB:ABCD" – by it a bank no list knows is remembered (BinderOrder::learnBank()). '' none. */
	public static function codeOf(string $iban): string {
		$i = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $iban) ?? '');
		$m = self::iban(substr($i, 0, 2));
		return $m !== null && $m[2] > 0 && strlen($i) === 4 + strlen($m[0]) ? substr($i, 0, 2) . ':' . substr($i, 4 + $m[1], $m[2]) : '';
	}

	/** Of a German bank code, '' unknown. */
	public static function ofCode(string $code): string {   // GONE: codes on old papers that the list of today leaves out
		$c = preg_replace('/\D/', '', $code) ?? '';
		if (strlen($c) !== 8) {
			return '';
		}
		if (($n = DocWords::pairs('bankcodes')[$c] ?? '') !== '') {
			return $n;
		}
		$l = self::list();
		// a code given up long ago: its fourth digit is the group of banks
		return isset($l['code'][(int)$c]) ? $l['names'][$l['code'][(int)$c]] : (['4' => 'Commerzbank', '7' => 'Deutsche Bank', '8' => 'Commerzbank'][$c[3]] ?? '');
	}

	public static function ofIban(string $iban): string {
		[$country, $code] = explode(':', self::codeOf($iban)) + ['', ''];
		if ($country === 'DE') {
			return self::ofCode($code);
		}
		$l = $country === '' ? null : self::abroad($country);
		return $l !== null && isset($l['code'][$code]) ? $l['names'][$l['code'][$code]] : '';
	}

	/** The first BIC in a text that a list knows. */
	public static function ofBic(string $raw): string {
		preg_match_all('/(?<![\p{L}\d])[A-Z]{6}[A-Z\d]{2}(?:[A-Z\d]{3})?(?![\p{L}\d])/u', $raw, $m);
		foreach ($m[0] as $b) {
			$l = self::abroad(substr($b, 4, 2));
			$n = $l['bic'][substr($b, 0, 8)] ?? null;
			if ($n !== null) {
				return $l['names'][$n];
			}
			if (substr($b, 4, 2) === 'DE' && ($n = DocWords::pairs('bankcodes')[strtolower(substr($b, 0, 4))] ?? '') !== '') {
				return $n;
			}
		}
		return '';
	}

	/** All names a bank goes by, those of the administrator's list first. */
	private static function said(): array {
		return DocWords::pairs('bankalias') + self::directory();
	}

	/** The directory's names as Alike::norm() writes them => name. */
	private static function directory(): array {
		if (self::$said === null) {
			self::$said = [];
			foreach (self::list()['names'] as $n) {
				// "Bank", "Volksbank" alone say nothing
				if (preg_match('/bank|kasse/iu', $n) && mb_strlen($n, 'UTF-8') >= 8 && !preg_match('/^(?:\p{L}*(?:volks|raiffeisen|sparda|genossenschafts|privat|spar|stadtspar|kreisspar)-?(?:bank|kasse)|deutsche bundesbank)$/iu', $n)) {
					self::$said[trim(Slots::plainText(Alike::norm($n)))] = $n;
				}
			}
		}
		return self::$said;
	}

	/** The bank named first in a text. $norm: as Slots::plainText(Alike::norm()) gives it */
	public static function named(string $norm): string {
		$t = ' ' . trim($norm) . ' ';
		$best = null;
		foreach (self::said() as $k => $n) {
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
		foreach (strlen($s) < 9 ? [] : self::said() as $k => $n) {
			$k = (string)$k;
			if (abs(strlen($k) - strlen($s)) > $max || preg_match('/(?<!\p{L})(?:' . DocWords::of('bankmany') . ')(?!\p{L})/iu', $n)) {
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
