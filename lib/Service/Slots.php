<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * PLACEHOLDERS, the text side (1.3.6.14, Jo: "Health → recipient → kind → doctor → year … placeholders for the real words in the documents; the
 * list must be extendable, best by marking words in a document" and "no technocratic approach with hundreds of definitions").
 * How they are used: THE ORDER INSIDE A BINDER in BinderOrder. Pure functions on text, no database. Test: tests/server/slots.php
 *
 * A placeholder is a level of the order ("Doctor"); what it stands for on one paper is its value ("Dr. Beispiel"). Kinds of finding the value:
 *   words   – one of the names the reader tapped in a document; the only kind with a list, and nobody has to look after it
 *   label   – what stands behind the same words as on the paper tapped ("Customer no. 4711-08")
 *   account, plate – recognised by their shape
 *   sender, doctor, bank, kind – what Fundus knows of the paper already (sender, document type), until a name is tapped
 */
final class Slots {
	/** Levels everybody has. year, month and folder are worked out in BinderService::autoSplit() as they always were. */
	public const BUILTIN = ['person', 'account', 'bank', 'doctor', 'kind', 'plate', 'sender', 'year', 'month', 'folder'];
	/** Levels whose value is read from the paper's text or class – all but year, month, folder and the bare sender. */
	public const PLAIN = ['year', 'month', 'folder'];
	public const MAX_LEVELS = 6;
	/** Raise when a value is read otherwise from the same text: what is kept of the filing is counted anew (BinderOrder::slotKey()). 1: 1.3.6.31 */
	public const RULE = 1;

	private const PLATE = '(?:[A-ZÄÖÜ]{1,3}-[A-Z]{1,2}[ ]?\d{1,4}[HE]?|D-[A-Z]{4}|D-\d{4}|(?:OE|HB|PH|OK|SP|OY|SE|LN|OO|LX)-[A-Z]{3}|[GFI]-[A-Z]{4})';
	private const IBAN = '[A-Z]{2}\d{2}(?:[ ]?[A-Z\d]{4}){3,7}(?:[ ]?[A-Z\d]{1,3})?';
	/** Words around a name that are written or left out as it comes: "Praxis Dr. med. Beispiel" and "Dr. Beispiel" are one. */
	private const ROUND = 'praxis|gemeinschaftspraxis|herr|herrn|frau|mr|mrs|ms|med|dent|vet|univ|prof|dipl|ing';
	private const DOCTOR = '/(?<!\p{L})(?:dr\.?|praxis|zahnarzt\p{L}*|arzt\p{L}*|\p{L}*ärzt\p{L}*|klinik\p{L}*|\p{L}*klinik\p{L}*|krankenhaus|labor|mvz|hospital|clinic|doctor|dentist)(?!\p{L})/iu';
	private const BANK = '/bank(?!\p{L}{4})|sparkasse|kreditinstitut|credit union|building society|(?<!\p{L})(?:banc[ao]|banque|banka|caixa|caja|cr[ée]dit (?:agricole|mutuel|lyonnais|suisse))(?!\p{L})/iu';

	/** Is this a level? Own ones are "p:" and six signs. */
	public static function ok(mixed $k): bool {
		return is_string($k) && (in_array($k, self::BUILTIN, true) || preg_match('/^p:[a-f0-9]{6}$/', $k) === 1);
	}

	public static function own(string $k): bool {
		return str_starts_with($k, 'p:');
	}

	/** A name without what stands around it now and then, as norm() writes it, without the outer spaces. */
	public static function core(string $words): string {
		$n = trim(Alike::norm($words));
		$c = trim(preg_replace('/ +/', ' ', preg_replace('/(?<!\S)(?:' . self::ROUND . ')(?!\S)/u', '', $n) ?? $n) ?? $n);
		return str_contains($c, ' ') || $c === $n ? $c : $n;   // one word left of several says too little: "Praxis Beispiel" stays whole
	}

	/**
	 * The ways a name of a level may stand on a paper, as core() writes them, the usual one first. A person (1.3.6.28, Jo): "Max Muster" and
	 * "Muster, Max" are one – the family name first, whether there are one, two or three given names. @return list<string>
	 */
	public static function forms(string $k, string $w): array {
		if ($k !== 'person') {
			return [self::core($w)];
		}
		$out = [];
		if (preg_match('/^\s*([\p{L}\'’\- ]+?)\s*,\s*([\p{L}\'’\-. ]+?)\s*$/u', $w, $m)) {
			$out[] = self::core($m[2] . ' ' . $m[1]);
		}
		$out[] = $c = self::core($w);
		$t = explode(' ', $out[0]);
		if (count($t) > 1) {
			$last = array_pop($t);
			$out[] = $last . ' ' . implode(' ', $t);
		}
		return array_values(array_unique($out));
	}

	/** All forms of several names. @param array $words @return list<string> */
	public static function allForms(string $k, array $words): array {
		return array_merge([], ...array_map(fn ($w) => self::forms($k, (string)$w), array_values($words)));
	}

	/** A text (made by Alike::norm()) as core() writes names. */
	public static function plainText(string $norm): string {
		return preg_replace('/ (?:' . self::ROUND . ')(?= )/u', '', $norm) ?? $norm;
	}

	/** Where these words stand in the text: the offset, or null. */
	private static function pos(string $norm, string $w): ?int {
		if ($w === '' || ($p = strpos($norm, ' ' . $w)) === false) {
			return null;
		}
		return preg_match('/ ' . preg_quote($w, '/') . (preg_match('/\p{L}{4}$/u', $w) ? '(?:e|en|n|s|es|er|ern)?' : '') . ' /u', $norm, $m, PREG_OFFSET_CAPTURE, $p) === 1 ? $m[0][1] : null;
	}

	/**
	 * "Haftpflicht" in "Haftpflichtversicherung" and "Privathaftpflicht" (1.3.6.15): German joins words. One word of five letters or more; at the end of
	 * a longer one only behind four letters – "Rechnung" is not meant by "Abrechnung".
	 */
	private static function partOf(string $norm, string $w): ?int {
		if (mb_strlen($w, 'UTF-8') < 5 || preg_match('/^\p{L}+$/u', $w) !== 1 || !str_contains($norm, $w)) {
			return null;
		}
		return preg_match('/ (?:\p{L}{4,})?' . preg_quote($w, '/') . '/u', $norm, $m, PREG_OFFSET_CAPTURE) === 1 ? $m[0][1] : null;
	}

	/** The name of the level's list that stands first here. @return ?array{0:string,1:string} */
	private static function known(array $slot, string $where, bool $part): ?array {
		$best = null;
		foreach ($slot['vals'] as $v) {
			foreach ($v['c'] as $c) {
				$p = $part ? self::partOf($where, $c) : self::pos($where, $c);
				if ($p !== null && ($best === null || $p < $best[0] || ($p === $best[0] && strlen($c) > $best[1]))) {
					$best = [$p, strlen($c), $v['n']];
				}
			}
		}
		return $best === null ? null : [trim(Alike::norm($best[2])), $best[2]];
	}

	/**
	 * The value of one placeholder on one paper: [key, name], or null when nothing on it says so.
	 * A tapped name counts first in the sender, then in the title (the reader's own words), then the one that stands first in the text: a letter
	 * names its recipient before anybody else. A person: person().
	 * @param array $slot id, how, label, vals: list of [name, words…] with 'c' => their core()
	 * @param array{0:string,1:string,2:string,3:string,4:string,5:string} $doc title and name (plain), text (plain), raw text, sender, document type's name, sender (plain)
	 */
	public static function valueOf(array $slot, array $doc): ?array {
		[$top, $text, $raw, $sender, $type, $from] = $doc;
		if ($slot['id'] === 'person') {
			$v = self::person($slot, $doc);
			return $v === null ? null : [$v[0], $v[1]];
		}
		$look = array_map(fn ($w) => [$w, false], [$from, $top, $text]);
		if (self::own($slot['id']) || $slot['id'] === 'kind') {
			$look = array_merge($look, [[$top, true], [$text, true]]);   // as a part of a longer word, when it stands nowhere by itself
		}
		foreach ($look as [$where, $part]) {
			if (($v = self::known($slot, $where, $part)) !== null) {
				return $v;
			}
		}
		$v = match ($slot['how']) {
			'label' => self::behind($raw, (string)$slot['label']),
			'plate' => preg_match('/(?<![\p{L}\d\-])' . self::PLATE . '(?![\p{L}\d\-])/u', $raw, $m) ? $m[0] : '',
			'account' => self::account($raw),
			'sender' => trim($sender),
			'doctor' => preg_match(self::DOCTOR, $sender) ? trim($sender) : '',
			'bank' => self::bank($raw, $text, $sender, $slot['banks'] ?? [])[0],
			'kind' => $type,
			default => '',
		};
		if ($v === '') {
			return null;
		}
		$key = in_array($slot['how'], ['label', 'plate', 'account'], true) ? self::numberKey($v) : mb_strtolower($v, 'UTF-8');
		if ($slot['how'] === 'account') {
			$key = self::accountKey($v);
			return [$key, self::accountName($key)];
		}
		return [$key, $v];
	}

	/**
	 * Whom a paper is for, and where that is from: address, title, text (1.3.6.28, 1.3.6.31, Jo). Names entered go first: one in the address, also as
	 * "c/o", then one in the title or the text – a finding about Erika is hers, though it is addressed to a doctor nobody has entered. On a bank
	 * statement the text is what it says of itself: the names in its bookings are other people's. Only then the name in the address, which needs no
	 * entry. @return ?array{0:string,1:string,2:string} key, name, where from
	 */
	public static function person(array $slot, array $doc): ?array {
		[$top, $text, $raw, $sender] = $doc;
		[$to, $block] = self::recipient($raw, $sender);
		$own = self::ownPart($raw);
		foreach (['address' => self::plainText(Alike::norm($block)), 'title' => $top, 'text' => $own === $raw ? $text : self::plainText(Alike::norm($own))] as $from => $where) {
			if (($v = self::known($slot, $where, false)) !== null) {
				return [$v[0], $v[1], $from];
			}
		}
		return $to === '' ? null : [self::forms('person', $to)[0], $to, 'address'];
	}

	/**
	 * An account as it is shown: whole (1.3.6.17, Jo: "shortened without need so that they cannot be told"), an IBAN in groups of four. Made from the
	 * key, not from what stands on one paper: "123 45 67" and "1234567" are one tab, and its name must not depend on which paper comes first.
	 */
	public static function accountName(string $key): string {
		$k = mb_strtoupper($key, 'UTF-8');
		return preg_match('/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/', $k) ? implode(' ', str_split($k, 4)) : $k;
	}

	/** What stands behind these words ("kunden nr" → "4711-08"): it has a digit in it, and is no date and no amount. */
	public static function behind(string $raw, string $label): string {
		$w = array_map(fn ($x) => $x === 'nr' ? '(?:nr|nummer)' : preg_quote($x, '/'), Alike::words(Alike::norm($label)));
		if ($w === []) {
			return '';
		}
		$re = '/(?<!\p{L})' . implode('[^\p{L}\p{N}]{0,3}', $w) . '[\s.:#\-]{0,6}((?=[^\s]*\d)[\p{L}\d][\p{L}\d\/.\-]{1,30}(?:[ ]\d{2,8}(?![\d.,]))*)/iu';
		foreach (preg_match_all($re, $raw, $m) ? $m[1] : [] as $v) {
			$v = rtrim($v, ' .-/');
			if (!Alike::passes($v) || preg_match('/^(?!19|20)\d{4}-\d{2}$/', $v)) {   // "4711-08" is no month
				return $v;
			}
		}
		return '';
	}

	/**
	 * The date a paper bears, "YYYY-MM", '' without: one that is named so ("Datum:", "Rechnungsdatum", "vom") or stands behind a town
	 * ("Musterstadt, 02.05.2026"), near the top; last of all when it was brought up to date or printed ("Stand:", "letzte Aktualisierung:", 1.3.6.16). Any other date on a paper may be a due date or a birthday: not taken.
	 */
	public static function dated(string $raw): string {
		$top = mb_substr($raw, 0, 2500, 'UTF-8');
		$day = '(0?[1-9]|[12]\d|3[01])[. \/\-]{1,2}(0?[1-9]|1[0-2]|\p{L}{3,9})[. \/\-]{1,2}((?:19|20)\d\d)(?!\d)';
		// a statement's period is its date, by the last day (1.3.6.28): "Kontoauszug vom 01.11.2025 bis 28.11.2025"
		if (self::isStatement($top) && preg_match('/(?:ausz[uü]ge?|zeitraum|period)\D{0,20}(?:vom|von|from)?\s*(?:0?[1-9]|[12]\d|3[01])\.(?:0?[1-9]|1[0-2])\.(?:(?:19|20)\d\d)?\s*(?:bis|-|–|to)\s*(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.((?:19|20)\d\d)(?!\d)/iu', $top, $m)
			&& checkdate((int)$m[2], (int)$m[1], (int)$m[3]) && mktime(0, 0, 0, (int)$m[2], (int)$m[1], (int)$m[3]) <= time() + 31 * 86400) {
			return sprintf('%04d-%02d', $m[3], $m[2]);
		}
		// Since 1.3.6.16 this decides the year in every binder, so it has to be sure rather than find something: not when somebody was born, a
		// contract began or a law was made, not another letter's date, not the first day of a period.
		$not = '/geburt|gebor|(?<!\p{L})geb\.?\s|fällig|gültig|ablauf|verfall|haltbar|vertrag|eintritt|beginn|zulassung|bestell|auftrag|antrag|liefer|schreiben|brief|mail|police'
			. '|gesetz|ordnung|satzung|fassung|urteil|zeitraum|periode|seit\s|birth|born|due|expir|contract|order|since|period/iu';
		// "Musterstadt, 02.05.2026", not "Max Muster, 01.02.1980": two words with a capital are a person unless they begin or go on like a town
		$town = '(?:\p{Lu}[\p{L}\-]{2,30}|(?:Bad|Sankt|St\.|Neu|Alt|Groß|Klein|Burg|Markt|Hann\.|Castrop|New|Fort)[ ]\p{Lu}[\p{L}\-]+|\p{Lu}[\p{L}\-]+(?:[ ]\/?[ ]?(?:am|an|der|im|in|bei|ob|vor|a\.|d\.)){1,2}[ ]\p{Lu}?[\p{L}.\-]+)';
		$named = 'den\s+|dem\s+';
		foreach (['(?<!\p{L})(?:\p{L}{0,14}datum|date|dated)\s*[:.]?\s*(?:\p{L}+,?\s+)?(?:den\s+)?', '(?m:^)\s*(?:' . $town . ',\s*(?:' . $named . ')?|\p{Lu}[\p{L}\-\/ ]{2,30},\s*(?:' . $named . '))',
			'(?<!\p{L})vom\s+',
			'(?<!\p{L})(?:stand|aktualisierung|(?:erstellt|aktualisiert|ausgestellt|gedruckt)(?:\s+am)?|updated|issued|printed)\s*[:.]?\s*'] as $before) {
			$best = 0;
			if (preg_match_all('/' . $before . $day . '/u' . 'i', $top, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) {
				foreach ($m as $x) {
					// "i" lets a small letter pass as a capital: the town's own is looked at here
					if (preg_match('/^\s*\p{Ll}/u', $x[0][0]) && str_contains($before, $named)) {
						continue;
					}
					$mo = ctype_digit($x[2][0]) ? (int)$x[2][0] : (BinderService::monthOfName($x[2][0]) ?? 0);
					$line = (string)strrchr("\n" . substr($top, 0, (int)$x[0][1]), "\n");
					if (preg_match($not, mb_substr($line, -45, null, 'UTF-8') . $x[0][0]) || preg_match('/^\s*(?:bis|-|–|to)\s*\d/iu', substr($top, $x[0][1] + strlen($x[0][0]), 24))) {
						continue;
					}
					$t = $mo > 0 && checkdate($mo, (int)$x[1][0], (int)$x[3][0]) ? (int)mktime(0, 0, 0, $mo, (int)$x[1][0], (int)$x[3][0]) : 0;
					if ($t > $best && $t <= time() + 31 * 86400) {   // dated ahead a little, never next year's; several of a kind: the latest
						$best = $t;
					}
				}
			}
			if ($best > 0) {
				return date('Y-m', $best);
			}
		}
		return '';
	}

	private const ACCOUNT_WORDS = ['kontonummer', 'konto nr', 'kto nr', 'girokonto nr', 'sparkonto nr', 'konto depot', 'konto', 'kto', 'depotnummer', 'depot nr', 'account number', 'account no'];

	/**
	 * The account a paper is about: the first one on it, named so or an IBAN – several statements in one file go by the first (1.3.6.18). An IBAN
	 * IS an account number (1.3.6.17, Jo): where the number named is that of an IBAN on the same paper, only written with the branch before it or
	 * without the sub-account behind it, the IBAN counts.
	 */
	private static function account(string $raw): string {
		// The account a statement is about is never one it paid to (1.3.6.28, Jo: his bank's statements stood under the bank of a standing order);
		// when no other number can be read, the statement has none – rather none than a wrong one.
		$raw = self::ownPart($raw);
		$ibans = self::ibans($raw);
		$first = [];   // where => what
		foreach (self::ACCOUNT_WORDS as $l) {
			$v = self::behind($raw, $l);
			$n = self::accountKey($v);
			// neither a statement's number nor a reference of 20 digits
			if (preg_match('/^' . self::IBAN . '$/', $v) || strlen(preg_replace('/\D/', '', $v) ?? '') < 5) {
				continue;
			}
			$at = (int)strpos($raw, $v);
			if (preg_match('/^[\dOoIl .\/\-]+$/', $v)) {
				$v = strtr($v, ['O' => '0', 'o' => '0', 'I' => '1', 'l' => '1']);   // a scan's letters among digits (1.3.6.21, Jo)
				$n = self::accountKey($v);
			}
			$long = strlen(preg_replace('/\D/', '', $n) ?? '') > 13;
			foreach ($ibans as $i => $p) {
				$k = self::accountKey($i);
				// also with the branch before it or the bank's code behind it ("2000145399/0800")
				if ($k === $n || (strlen($k) >= 6 && str_contains($n, $k)) || $k === $n . '00') {
					$v = (string)$i;
					$long = false;
					break;
				}
			}
			if (!$long && (Banks::codeOf($v) !== '' || strlen(preg_replace('/\D/', '', $n) ?? '') >= 5)) {   // "00001024" is a number of something else
				$first[$at] ??= $v;
			}
		}
		foreach ($ibans as $i => $p) {
			$first[$p] ??= (string)$i;
			break;
		}
		ksort($first);
		return (string)(reset($first) ?: '');
	}

	/**
	 * Is this a bank's statement of an account? THE ONE PLACE THAT SAYS SO (1.3.6.29): the kind (DocTypes), the account, the bank and the date all
	 * ask here. Told by its heading, or by a balance together with the head of the list of bookings. Not by the word alone: invoices, reminders and
	 * donation receipts speak of a bank statement, too – taken for one they lost their account and got another kind and date (1.3.6.28).
	 */
	public static function isStatement(string $raw): bool {
		$top = mb_substr($raw, 0, 4000, 'UTF-8');
		$word = '(?:' . DocWords::any(DocWords::STATEMENT) . ')';
		$said = '/^(?:' . DocWords::any(DocWords::STATEMENT_SAID) . ')$/iu';
		// "Kontoauszug vom 01.11.2025", "Bank statement 5/2026": the word goes on like a heading, and no sentence leads to it
		preg_match_all('/(?:(?<![^\s])(\S+)[ \t]+)?(?<!\p{L})' . $word . '[ \t]*[:\-]?[ \t]*(?:(?:' . DocWords::any(DocWords::STATEMENT_OF) . ')(?!\p{Ll})|\d)/iu', $top, $m);
		foreach ($m[1] as $before) {
			if (preg_match($said, $before) !== 1 && preg_match('/^\p{Ll}+$/u', $before) !== 1) {
				return true;
			}
		}
		// the word alone on its line, at most the bank's name before it
		preg_match_all('/^[ \t]*((?:\p{Lu}\S*[ \t]+){0,4})(?i:' . $word . ')[ \t:]*$/mu', $top, $m);
		foreach ($m[1] as $before) {
			if (array_filter(preg_split('/\s+/u', trim($before)) ?: [], fn ($w) => preg_match($said, $w) === 1) === []) {
				return true;
			}
		}
		return preg_match('/(?:' . DocWords::any(DocWords::BALANCE) . ')/iu', $top) === 1 && preg_match('/(?<!\p{L})(?:' . DocWords::any(DocWords::BOOKED) . ')(?!\p{L})/iu', $top) === 1;
	}

	private const BOOKING_LONG = 220;   // bytes behind the words of a booking that belong to it

	/**
	 * What a statement says of itself: without its bookings, for the accounts, bank codes and BICs in them are those of others. Any other paper whole.
	 * Used for every number looked for (1.3.6.29: "Konto-Nr." of a booking still counted, only IBANs were passed over).
	 */
	private static function ownPart(string $raw): string {
		if (!self::isStatement($raw) || !preg_match_all('/' . DocWords::any(DocWords::BOOKING) . '/iu', $raw, $m, PREG_OFFSET_CAPTURE)) {
			return $raw;
		}
		$out = '';
		$at = 0;
		foreach ($m[0] as [$w, $p]) {
			if ($p > $at) {
				$out .= substr($raw, $at, $p - $at) . "\n";
			}
			$at = max($at, $p + strlen(mb_strcut($raw, $p, strlen($w) + self::BOOKING_LONG, 'UTF-8')));
		}
		return $out . substr($raw, $at);
	}

	/**
	 * The bank a paper is of: the sender when it is one, else the bank of the account, a bank code or BIC, a name anywhere at the beginning, last
	 * the sender with a letter misread. @return array{0:string,1:string} name and where from: sender, code, learned, text, near, ''
	 * @param array<string,string> $learned Banks::codeOf(), or "#" and the account => name
	 */
	public static function bank(string $raw, string $text, string $sender, array $learned = []): array {
		$from = trim($sender);
		if ($from !== '' && ($n = Banks::named(self::plainText(Alike::norm($from)))) !== '') {
			return [$n, 'sender'];
		}
		$iban = self::accountIban($raw);
		$n = Banks::ofIban($iban);
		if ($n === '' && $iban !== '' && isset($learned[Banks::codeOf($iban)])) {
			return [(string)$learned[Banks::codeOf($iban)], 'learned'];   // no list knows it: the name tapped on another of its papers
		}
		$n = $n ?: (preg_match('/(?<!\p{L})(?:BLZ|Bankleitzahl)[^\d\n]{0,6}(\d{3}[ ]?\d{3}[ ]?\d{2})(?!\d)/iu', $say = self::ownPart($raw), $m) ? Banks::ofCode($m[1]) : '') ?: Banks::ofBic($say);
		if ($n !== '') {
			return [$n, 'code'];
		}
		$a = $learned === [] ? '' : self::accountOf($raw);
		if ($a !== '' && isset($learned['#' . $a])) {
			return [(string)$learned['#' . $a], 'learned'];   // the account's bank, said on another of its papers (1.3.6.20)
		}
		if (($n = Banks::named($text)) !== '') {
			return [$n, 'text'];
		}
		if (preg_match(self::BANK, $from)) {
			$n = Banks::misread($from);
			return $n !== '' ? [$n, 'near'] : [$from, 'sender'];
		}
		foreach (self::ibans($say) as $i => $p) {
			if (($n = Banks::ofIban((string)$i)) !== '') {
				return [$n, 'code'];
			}
		}
		return ['', ''];
	}

	/**
	 * The IBANs on a paper, those whose check digits are right first – of every country that has them, by its own make-up (lib/Data/iban.php,
	 * 1.3.6.19). A scan's O for 0 and l for 1 are read as digits where the country has digits, and the groups may be set apart in any way.
	 * @return array<string,int> IBAN => where it stands
	 */
	private static function ibans(string $raw): array {
		$good = $rest = [];
		preg_match_all('/(?<![\p{L}\d])([A-Z]{2})[ ]?([\dOIl]{2})(?=[ ]{0,2}[A-Za-z\d])/u', $raw, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
		foreach ($m as $x) {
			$signs = Banks::iban($x[1][0])[0] ?? null;
			if ($signs === null) {
				continue;
			}
			$tail = '';
			$p = $x[0][1] + strlen($x[0][0]);
			for ($n = strlen($signs), $i = 0; $i < $n; $i++, $p++) {
				for ($gap = 0; $gap < 2 && ($raw[$p] ?? '') === ' '; $gap++) {
					$p++;
				}
				$c = $raw[$p] ?? '';
				$c = $signs[$i] === 'n' ? strtr($c, 'OIl', '011') : $c;
				if (!preg_match(['n' => '/^\d$/', 'a' => '/^[A-Z]$/', 'c' => '/^[A-Za-z\d]$/'][$signs[$i]], $c)) {
					continue 2;
				}
				$tail .= strtoupper($c);
			}
			$on = preg_match('/^[\p{L}\d]/u', mb_strcut($raw, $p, 8, 'UTF-8')) === 1;   // it goes on: something else …
			$iban = $x[1][0] . strtr($x[2][0], 'OIl', '011') . $tail;
			$rem = 0;
			foreach (str_split(substr($iban, 4) . substr($iban, 0, 4)) as $c) {
				$rem = (int)(($rem . (ctype_digit($c) ? $c : (string)(ord($c) - 55))) % 97);
			}
			if ($on && $rem !== 1) {
				continue;   // … unless its check digits are right: then the number of the next cell sticks to it (1.3.6.28)
			}
			$rem === 1 ? $good[$iban] ??= $x[0][1] : $rest[$iban] ??= $x[0][1];
		}
		return $good + $rest;
	}

	/** The IBAN of the account a paper is about, '' when it bears none. */
	public static function accountIban(string $raw): string {
		$a = self::account($raw);
		return Banks::codeOf($a) !== '' ? $a : '';
	}

	/** The account a paper is about, by its key; '' none. */
	public static function accountOf(string $raw): string {
		$a = self::account($raw);
		return $a === '' ? '' : self::accountKey($a);
	}

	/** Is one account the other one with a sign or two misread ("12O4567" for "1204567")? */
	public static function misreadAccount(string $a, string $b): bool {
		return $a !== $b && strlen($a) >= 6 && strlen($a) === strlen($b) && strlen($a) < 40 && !ctype_digit($a) && levenshtein($a, $b) <= 2;
	}

	/** A number however it is set apart: "4711-08" and "4711 08" are one. */
	public static function numberKey(string $v): string {
		return mb_strtolower(preg_replace('/[^\p{L}\p{N}]+/u', '', $v) ?? $v, 'UTF-8');
	}

	/** What an account is known by, however it is written: the account number, for an IBAN the one in it (Banks::iban()), without leading zeros. */
	public static function accountKey(string $v): string {
		$k = self::numberKey($v);
		$m = preg_match('/^[a-z]{2}\d{2}/', $k) ? Banks::iban(strtoupper(substr($k, 0, 2))) : null;
		$n = $m !== null && $m[4] > 0 && strlen($k) === 4 + strlen($m[0]) ? ltrim(substr($k, 4 + $m[3], $m[4]), '0') : $k;
		if ($n !== $k && strlen($n) < 4) {
			return $k;   // hardly a number: the IBAN itself
		}
		return ctype_digit($n) ? (ltrim($n, '0') ?: $k) : $n;
	}

	/**
	 * One word tapped, the whole of it meant: "Beispiel" in "Praxis Dr. Beispiel, Musterweg 1" → "Praxis Dr. Beispiel". Names are runs of words
	 * with a capital letter; numbers go with the groups of digits beside them. Stroked over words are never widened.
	 */
	public static function widen(string $line, string $v): string {
		if (preg_match('/\d/', $v)) {
			// a date is whole as it stands: the time or a number behind it is something else (1.3.6.16: "12.07.2026 04:50 UTC" became "12.07.2026 04")
			if (preg_match('/^\D{0,2}(\d{1,2}[.\/\-]\d{1,2}[.\/\-](?:\d{4}|\d\d)|(?:19|20)\d\d-\d\d(?:-\d\d)?)\D{0,2}$/u', $v, $m)) {
				return $m[1];
			}
			foreach ([self::IBAN, self::PLATE, '\d[\d\/.\-]*(?:[ ]\d{2,8})+'] as $re) {
				foreach (preg_match_all('/(?<![\p{L}\d\-])' . $re . '(?![\p{L}\d\-])/u', $line, $m) ? $m[0] : [] as $x) {
					if (str_contains($x, trim($v, " ,;:.()"))) {
						return $x;
					}
				}
			}
			return trim($v, " ,;:.()");
		}
		$t = preg_split('/\s+/u', trim($line)) ?: [];
		$bare = fn (string $x): string => trim($x, " ,;:()„“\"");
		$i = array_search($bare($v), array_map($bare, $t), true);
		if ($i === false) {
			return trim($v, " ,;:()");
		}
		$name = fn (string $x): bool => preg_match('/^[(„"]?(?:\p{Lu}[\p{L}\p{M}.&\'’\-]*|&|e\.V\.|med\.|dent\.|von|van|der|de|und)[,;:)“"]?$/u', $x) === 1;
		$a = $b = (int)$i;
		while ($a > 0 && $name($t[$a - 1]) && !preg_match('/[,;:)]$/u', $t[$a - 1]) && $b - $a < 6) {
			$a--;
		}
		while ($b < count($t) - 1 && $name($t[$b + 1]) && !preg_match('/[,;:)]$/u', $t[$b]) && $b - $a < 6) {
			$b++;
		}
		$low = '/^(?:von|van|der|de|und|&|herrn?|frau|an|mr\.?|mrs\.?|ms\.?)$/iu';
		while ($a < $i && preg_match($low, $t[$a])) {
			$a++;
		}
		while ($b > $i && preg_match($low, $t[$b])) {
			$b--;
		}
		return trim(implode(' ', array_slice($t, $a, $b - $a + 1)), " ,;:()„“\"");
	}

	/**
	 * What a tapped value is by itself, without asking: ['k' => level] or ['how' => 'label', 'label' =>, 'name' =>], else null.
	 */
	public static function shape(string $line, string $v): ?array {
		// a date with more behind it (a time, stroked over) is still a date and never a number with a name
		if (preg_match('/^(?:\D{0,3}\d{1,2}[.\/\- ]{1,2}\d{1,2}[.\/\- ]{1,2})?((?:19|20)\d\d)$/', $v, $m) || preg_match('/^\d{1,2}[.\/\-]\d{1,2}[.\/\-]((?:19|20)\d\d)(?!\d)/', $v, $m) || preg_match('/^((?:19|20)\d\d)-\d\d(?:-\d\d)?$/', $v, $m)) {
			return ['k' => 'year', 'v' => $m[1]];
		}
		if (preg_match('/^' . self::PLATE . '$/u', $v)) {
			return ['k' => 'plate'];
		}
		if (preg_match('/^' . self::IBAN . '$/u', $v)) {
			return ['k' => 'account'];
		}
		$at = preg_match('/\d/', $v) ? mb_strpos($line, $v, 0, 'UTF-8') : false;
		if ($at === false) {
			return null;
		}
		$before = rtrim(mb_substr($line, 0, $at, 'UTF-8'), ' :.#');
		if (preg_match('/(?<!\p{L})(\p{L}[\p{L}]*(?:[ \-.]{1,2}(?:Nr|Nummer|No|Number|ID|Kennzeichen))?)$/iu', $before, $m) !== 1 || mb_strlen($m[1], 'UTF-8') < 4) {
			return null;
		}
		$label = preg_replace('/ ?(?:nummer|nr)$/u', ' nr', trim(Alike::norm($m[1])));   // "Kundennummer" and "Kunden-Nr." are one
		if (preg_match('/^(?:konto|kontonummer|konto nr|kto|kto nr|girokonto nr|depot|depotnummer|depot nr|account.*|iban)$/', $label)) {
			return ['k' => 'account'];
		}
		return ['how' => 'label', 'label' => $label, 'name' => trim($m[1]) . (preg_match('/(?:Nr|No)$/i', $m[1]) ? '.' : '')];
	}

	private const FORM = 'herrn?|frau|mrs?|ms|eheleute|familie';   // of address

	/** Does this name, just tapped, stand like a recipient: in an address (addressees()), or alone behind a form of address? */
	public static function addressed(string $raw, string $v): bool {
		if (preg_match(self::DOCTOR, $v)) {
			return false;
		}
		return array_intersect(self::allForms('person', self::addressees($raw)), self::forms('person', $v)) !== []
			|| preg_match('/^[ \t]*(?:an[ \t]+)?(?:(?:' . self::FORM . ')\.?|an)[:.]?\s+' . preg_quote($v, '/') . '[ \t]*$/imu', $raw) === 1;
	}

	/**
	 * Whom a letter goes to, read from its address: the names standing there – behind "Mr"/"Mrs", or above a street and a town. Offered in the rules
	 * (1.3.6.25); taken by itself only as recipient() says: the sender's own address looks the same. @return list<string>
	 */
	public static function addressees(string $raw): array {
		[$left, $all] = self::columns($raw);
		return array_values(array_unique(array_merge(array_column(self::inAddress($left), 0), array_column(self::inAddress($all), 0))));
	}

	/** Beside the address often stands the sender's block: once the left column alone, once each piece as a line of its own. @return array{0:list<string>,1:list<string>} */
	private static function columns(string $raw): array {
		return [array_map(fn ($x) => (preg_split('/\t| {3,}/u', trim($x)) ?: [''])[0], preg_split('/\R/u', $raw) ?: []), preg_split('/\R|\t| {3,}/u', $raw) ?: []];
	}

	/**
	 * The recipient in the address: [the name, '' when there is none or it is not sure, the lines it stands in]. Sure is a whole address – name, street,
	 * town – behind a form of address, or the only one on the paper that is not the sender's. Rather none than a wrong one.
	 * @return array{0:string,1:string}
	 */
	private static function recipient(string $raw, string $sender): array {
		$found = [];
		foreach (self::columns(mb_substr($raw, 0, 6000, 'UTF-8')) as $lines) {
			foreach (self::inAddress($lines) as [$n, $said, $town, $block]) {
				if ($town && !preg_match(self::DOCTOR, $n) && ($sender === '' || !str_contains(DocTypes::sameName($sender), DocTypes::sameName($n)))) {
					$found[self::forms('person', $n)[0]] ??= [$n, $said, $block];
				}
			}
			if ($found !== []) {
				break;
			}
		}
		$said = array_values(array_filter($found, fn ($x) => $x[1]));
		$one = $said[0] ?? (count($found) === 1 ? reset($found) : null);
		if ($one === null) {
			return ['', implode("\n", array_column($found, 2))];
		}
		$bare = trim(preg_replace('/^(?:(?:Prof|Dr|Dipl)\.?(?:-?Ing\.?)? )+/u', '', $one[0]) ?? '');
		return [str_contains($bare, ' ') ? $bare : $one[0], $one[2]];
	}

	/** @param array<string> $lines @return list<array{0:string,1:bool,2:bool,3:string}> name, a form of address with it, street and town below it, these lines */
	private static function inAddress(array $lines): array {
		$l = array_values(array_filter(array_map('trim', $lines), fn ($x) => $x !== ''));
		$one = '\p{Lu}[\p{L}\'’\-]+';
		$name = "(?:(?:Prof|Dr|Dipl)\.?(?:-?Ing\.?)? )*$one(?: (?:\p{Lu}\.|von|van|de|der|und|u\.|&|$one)){0,4} $one";
		$out = [];
		foreach ($l as $i => $x) {
			$said = preg_match('/^(?:an )?(?:' . self::FORM . '|an|to)\.?(?: und (?:herrn?|frau))?[:.]?$/iu', $l[$i - 1] ?? '') === 1;
			$x = preg_replace('/^(?:an )?(?:' . self::FORM . ')\.?(?: und (?:herrn?|frau))? /iu', '', $x, 1, $with) ?? $x;
			$x = preg_replace('/^(\p{Lu}[\p{L}\'’\-]+), (\p{Lu}[\p{L}\'’\-. ]+)$/u', '$2 $1', $x) ?? $x;   // "Muster, Max"
			if (preg_match('/^' . $name . '$/u', $x) !== 1 || mb_strlen($x, 'UTF-8') > 60
				|| preg_match('/(?<!\p{L})(?:GmbH|AG|KG|SE|Ltd|Inc|Bank|\p{L}*bank|\p{L}*kasse|\p{L}*versicherung\p{L}*|Straße|Str|\p{L}*straße|\p{L}*strasse|Postfach|Filiale|Service|\p{L}*service|Team|Abteilung|Konto\p{L}*|Depot\p{L}*|Rechnung\p{L}*|Seite|Datum|Telefon|Damen|Herren|Firma|Praxis|Finanzamt|\p{L}*amt|Stadt|Verein|Hausverwaltung)(?!\p{L})/iu', $x)) {
				continue;
			}
			// the street in the next line, or after one more (a second name, "c/o"), and the town below it
			$town = false;
			foreach ([1, 2] as $k) {
				if (!$town && preg_match('/^\p{L}.*\d.* (?:D-? ?)?\d{4,5} \p{Lu}/u', $l[$i + $k] ?? '') === 1) {   // street and town in one line
					$town = true;
				}
				$town = $town || (preg_match('/^\p{L}.*\d/u', $l[$i + $k] ?? '') === 1 && preg_match('/^(?:D-? ?)?\d{4,5} \p{Lu}/u', $l[$i + $k + 1] ?? '') === 1);
			}
			// ("Mr Example, phone 030 …" is who works on it)
			if ($town || (($said || $with > 0) && preg_match('/^(?!.*(?:tel|fon|phone|fax|durchwahl|mobil|raum|zimmer|@)).*\d/iu', $l[$i + 1] ?? '') === 1)) {
				$out[] = [mb_strtoupper($x, 'UTF-8') === $x ? mb_convert_case($x, MB_CASE_TITLE, 'UTF-8') : $x, $said || $with > 0, $town, implode("\n", array_slice($l, $i, 3))];
			}
		}
		return $out;
	}

	/** What a name may be, the likeliest first; only what its words speak for. @return list<string> */
	public static function likely(string $v): array {
		return array_keys(array_filter(['doctor' => preg_match(self::DOCTOR, $v) === 1, 'bank' => preg_match(self::BANK, $v) === 1]));
	}
}
