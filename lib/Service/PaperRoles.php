<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * FOR WHOM AND FROM WHOM – THE ONE DOOR (1.3.6.36). Jo: "The recipient stands on top in the address field … Drop the strategy so far and begin
 * anew." Before, a name was looked for and the role guessed; a company in the address field was thrown away and the next person further down
 * taken. Now the place on the sheet decides, and the name is read there. Pure functions on PdfLines' lines, no database.
 *
 * RULES
 *  1. Recipient: the address field, whoever stands there – person, company, society, practice, office. Whole, never shortened. "c/o" and "attn"
 *     are not the recipient. No address field: what is printed as account holder or card holder, or as holder of a securities account ("Depotinhaber: …",
 *     1.3.6.45 – a deal's bill is no bank statement, so nothing else follows from it). Else open.
 *  2. A letter to a practice or hospital with "Patient: …" on it: the patient, when that name is known already (Jo, 30.12.).
 *  3. Sender: the small line above the address, then the letterhead, then the foot of the page. On a bank statement its bank.
 *  4. Any other name on the sheet is only mentioned. It never becomes recipient or sender, however sure it looks.
 *  5. Account: only from what stands above the bookings, on all pages: most of them win, so a digit misread on one page does no harm. A credit card's
 *     bill has its card number. The holder goes with it: the letter may be addressed to somebody who only manages the account.
 *  6. In doubt open. Sizes of letters say nothing on a scan and are not used.
 *  7. A paper without places (Word, text, a PDF read from the picture of its page) has a recipient only when it cannot be mistaken: an address right at
 *     the beginning behind "Mr/Mrs/Company" or the sender's small line, or a printed holder (ofText()). A mail has them in its header.
 *  9. An invoice prints an account holder, too – in its payment details, and that is who gets the money. A page that calls itself something else (PaperKind::says())
 *     is therefore no bank's paper, and the holder on it neither recipient nor account (1.3.6.56: invoices a person had written counted as statements of his bank).
 * 11. An order to pay is the bank's paper: its first IBAN is the account, the payees and the numbers of their invoices are mentioned only.
 * 12. A receipt has no address field and a head in the middle of the strip: without a field all above the first amount is the letterhead.
 * 13. The letterhead's own web address and the name above its street and town go before single words and legal forms: byAddress().
 * 10. "Recipient", "Bill to" … alone above an address says it in so many words: that block goes before any other, wherever it stands on the sheet.
 *  8. A letter from one person to another has two addresses on top: that of the one who signed it is the sender's (Names::sender()).
 * Kept for every entry in fundus_paper (PaperLines); the filing (Slots), the sender (DocTypes) and the rules' recipients (BinderLines) all go by it since
 * 1.3.6.38. RULE is raised when something is read otherwise: then all are worked out anew from the kept lines, no PDF is read again.
 * Test: tests/server/paper_roles.php
 */
final class PaperRoles {
	public const RULE = 10;   // 10: whose web address stands in the letterhead, whose name above its street and town (1.3.6.74); 9: owners' communities, what stands above "c/o", blanks from the text, a company over two lines (1.3.6.71); 8: a company's name over two lines of the address (Firms, 1.3.6.70); 7: a company in quotes or beginning with a number, more legal forms (Firms, 1.3.6.69); 6: a title on a line of its own goes with the name below it (1.3.6.66); 5: a practice whose name goes on below its title (1.3.6.63); 4: a double name with blanks around its hyphen is not parted there (1.3.6.61); 3: what the paper calls itself is asked first, a shop's receipt has its head above the first amount (1.3.6.60); 2: an invoice's payment details, "Recipient" printed above an address, a person's letterhead (1.3.6.56)
	private const TOWN = Names::TOWN;
	private const IN_LINE = '/\p{L}.{2,}\d{4,6} \p{Lu}\p{L}{2}/u';   // "Sample Bank AG · PO Box 1 · 12345 Town": an address in one line

	/**
	 * @param list<list<array{0:float,1:float,2:float,3:string}>> $pages
	 * @param list<string> $known names of persons the reader has told (rule 2)
	 * @return array{to:string,toFrom:string,from:string,fromFrom:string,account:string,holder:string,near:string,said:bool,statement:bool,placed:bool}
	 *   toFrom: address, holder, patient, mail, ''; fromFrom: line, head, foot, bank, ''; near: a practice's letter – what stands beside "Patient" (rule 2);
	 *   said: addressed as a person; statement: of a bank or a card; placed: read by the place on the sheet
	 */
	public static function of(array $pages, array $known = []): array {
		$one = $pages[0] ?? [];
		$text = self::text($one);
		$self = Names::sender($text, false);   // rule 8
		$says = PaperKind::says($one);
		$order = $says === 'payment';   // rule 11
		$field = $order ? null : self::field($one, $self);
		$above = $order ? [$one] : array_map(fn ($p) => self::above($p), $pages);
		$card = self::card($above[0] ?? []);
		$bill = !in_array($says, ['', 'statement', 'payment', 'securities'], true);   // rule 9
		$holder = $bill ? '' : self::holder($above[0] ?? [], DocWords::OF_ACCOUNT);
		$money = $order || $card !== '' || $holder !== '' || $says === 'statement';
		$to = $field['name'] ?? '';
		$toFrom = $to !== '' ? 'address' : '';
		if ($to === '' && $holder !== '') {
			[$to, $toFrom] = [$holder, 'holder'];
		}
		if ($to === '' && !$bill && ($depot = self::holder($above[0] ?? [])) !== '') {
			[$to, $toFrom] = [$depot, 'holder'];
		}
		$near = $toFrom === 'address' && Slots::isDoctor($to . ' ' . implode(' ', $field['more'])) ? self::near($one) : '';
		if (($p = self::patient($near, $known)) !== '') {
			[$to, $toFrom] = [$p, 'patient'];
		}
		[$from, $fromFrom] = self::sender($one, $field, $money && $card === '', $order);
		if ($from === '' && $self !== '') {
			[$from, $fromFrom] = [$self, 'head'];
		}
		return ['to' => $to, 'toFrom' => $toFrom, 'from' => $from, 'fromFrom' => $fromFrom,
			'account' => $card !== '' ? $card : ($order ? Slots::accountKey(Slots::accountIban($text)) : ($money ? self::account($above, $one) : '')), 'holder' => $holder,
			'near' => $near, 'said' => $toFrom === 'address' && $field['person'], 'statement' => $money, 'placed' => true];
	}

	/** What an entry says of itself, whatever it is. @param array $d as DocTypes::classify() @param ?array $pages PdfLines, null: none @return ?array as of(); null: nothing known */
	public static function ofDoc(array $d, string $text, ?array $pages): ?array {
		$none = ['to' => '', 'toFrom' => '', 'from' => '', 'fromFrom' => '', 'account' => '', 'holder' => '', 'near' => '', 'said' => false, 'statement' => false, 'placed' => false];
		if ((string)($d['kind'] ?? '') === MailService::KIND) {
			// "To: Max Muster <max@…>, …" – the first one with a name; an address alone names nobody
			$to = preg_match('/(?:^|\n)To: ([^\n]+)/', mb_substr($text, -4000, null, 'UTF-8'), $m) ? trim(explode('<', $m[1])[0], " \"',") : '';
			return $to === '' || str_contains($to, '@') || !preg_match('/\p{L}{3}/u', $to) ? null : ['to' => mb_substr($to, 0, 190, 'UTF-8'), 'toFrom' => 'mail'] + $none;
		}
		if ($pages !== null) {
			return self::of($pages);
		}
		$m = (string)($d['mimetype'] ?? '');
		if (trim($text) === '' || preg_match('#^(?:image|audio|video)/#', $m) || in_array((string)($d['kind'] ?? ''), ['clip', 'code'], true) || TextSound::marked($text)) {
			return null;
		}
		return self::ofText($text) + $none;
	}

	/** Rule 7: the first lines of a text as if they stood on a sheet, one below the other. */
	private static function ofText(string $text): array {
		$lines = [];
		foreach (preg_split('/\R/u', mb_substr($text, 0, 3000, 'UTF-8')) ?: [] as $t) {
			$t = trim((string)preg_replace('/\s+/u', ' ', $t));
			if ($t !== '' && count($lines) < 26) {
				$lines[] = [20.0, 36 + 2.5 * count($lines), 20 + 1.9 * mb_strlen($t, 'UTF-8'), mb_substr($t, 0, 200, 'UTF-8')];
			}
		}
		$f = self::field($lines, Names::sender($text, false), true);
		$sure = $f !== null;
		$holder = self::holder(self::above($lines), DocWords::OF_ACCOUNT);
		$whose = $holder !== '' ? $holder : self::holder(self::above($lines));
		return ['to' => $sure ? $f['name'] : $whose, 'toFrom' => $sure ? 'address' : ($whose !== '' ? 'holder' : ''), 'holder' => $holder, 'said' => $sure && $f['person'],
			'near' => $sure && Slots::isDoctor($f['name'] . ' ' . implode(' ', $f['more'])) ? self::near($lines) : ''];
	}

	private static function text(array $lines): string {
		return implode("\n", array_column($lines, 3));
	}

	/** The lines above the list of bookings; of a page without one all of them. */
	private static function above(array $lines): array {
		$out = [];
		foreach ($lines as $l) {
			if ($l[1] > 35 && preg_match('/^(?:' . DocWords::of('table') . ')\b|^\d\d\.\d\d\.(?:\d{2,4})?\b.*(?:' . DocWords::of('booking') . ')/iu', $l[3])) {
				break;
			}
			$out[] = $l;
		}
		return $out;
	}

	/**
	 * Rule 1. The block that ends with a town at the left, where the window of an envelope is; at the right only behind a form of address, for there
	 * stands the sender's own block mostly.
	 * @param string $not whose own address it is not (rule 8) @param bool $sure only one that says itself whom it addresses (rule 7)
	 * @return ?array{name:string,more:list<string>,line:string,top:float,x:float,said:bool,person:bool,label:bool} label: rule 10; line: the sender's small line above it
	 */
	private static function field(array $lines, string $not = '', bool $sure = false): ?array {
		$not = $not === '' ? [] : Names::forms($not);
		$say = '/^(?:' . DocWords::of('tolabel') . ') ?:?$/iu';   // rule 10
		foreach ($sure ? [] : self::above($lines) as $i => $l) {
			if ($l[1] < 150 && preg_match(self::TOWN, $l[3]) && array_filter($lines, fn ($o) => $o[1] < $l[1] && $l[1] - $o[1] < 32 && abs($o[0] - $l[0]) <= 5 && preg_match($say, $o[3])) !== []) {
				$block = self::block($lines, $i);
				if ($block !== null && $block['label']) {
					return $block;
				}
			}
		}
		foreach ([[10, 48, false], [48, 150, true]] as [$left, $right, $said]) {
			foreach ($lines as $i => $l) {
				if ($l[0] < $left || $l[0] > $right || $l[1] < 35 || $l[1] > 102 || !preg_match(self::TOWN, $l[3])) {
					continue;
				}
				$block = self::block($lines, $i, $sure);
				if ($block !== null && (!$said || $block['said']) && (!$sure || $block['said'] || $block['line'] !== '') && ($not === [] || Names::alike(Names::forms($block['name']), $not) === 0)) {
					return $block;
				}
			}
		}
		return null;
	}

	/** A line with a street or a PO box. */
	private static function streets(): string {
		return '/\d|(?:' . DocWords::of('streets') . ')\b|(?:' . DocWords::of('pobox') . ')/iu';
	}

	/** @param bool $text the lines are those of a text, nothing sets the address apart from what stands above it: "Mr Max Sample" begins it */
	private static function block(array $lines, int $i, bool $text = false): ?array {
		$form = '(?:an |to )?(?:' . DocWords::of('mr') . '|' . DocWords::of('firm') . ')';
		$block = [];
		$small = '';
		$said = $person = $label = false;
		$top = $lines[$i][1];
		$mr = '/^(?:an |to )?(?:' . DocWords::of('mr') . ')(?!\p{L})/iu';
		$care = '#^(?:' . DocWords::of('careof') . ')#iu';
		$first = $i;
		for ($k = $i - 1; $k >= 0; $k--) {
			[$x, $y, , $t] = $lines[$k];
			if (abs($x - $lines[$i][0]) > 5) {
				continue;
			}
			if ($top - $y > 13) {
				break;
			}
			if (!preg_match('/\p{L}{2}/u', $t)) {
				continue;   // a spot on the paper, a number of the post
			}
			if (preg_match(self::IN_LINE, $t) || (mb_strlen($t, 'UTF-8') > 25 && preg_match('/(?:' . DocWords::of('pobox') . ')/iu', $t))) {
				$small = $t;
				break;
			}
			if (preg_match_all('/\d/', $t) > preg_match_all('/\p{L}/u', $t)) {
				break;   // the post's own marks
			}
			if (preg_match('/^\p{L}[\p{L}.\- ]*(?:' . DocWords::of('streets') . ')\.? \d{1,4} ?\p{L}?$|^\d{1,5} \p{L}[\p{L}.\- ]*(?:' . DocWords::of('streets') . ')\.?$/iu', $t) && !Names::isCommunity($t) && !preg_match($care, $block[0] ?? '') && count($block) > 1 && array_filter($block, fn ($b) => preg_match(self::streets(), $b) === 1) !== [] && !preg_match(self::streets(), $block[0])) {
				break;   // a second street above a name: the letterhead's own address, printed right above
			}
			$top = $y;
			$first = $k;
			if (preg_match('/^(?:' . DocWords::of('tolabel') . ') ?:?$/iu', $t)) {
				$said = $label = true;
				$small = self::smallLine($lines, $k);
				break;
			}
			if (preg_match('/^' . $form . '(?: (?:und|and) ' . $form . ')?[.:]?$/iu', $t)) {
				$person = preg_match($mr, $t) === 1;
				$said = true;   // above it only what the post needs – and the small line
				$small = self::smallLine($lines, $k);
				break;
			}
			array_unshift($block, $t);
			if ($text && preg_match($mr, $t)) {
				break;
			}
		}
		if ($small === '' && !$label && $first < $i) {
			$small = self::smallLine($lines, $first);   // the post's own marks stand between it and the address
		}
		$street = '';
		if ($block !== [] && preg_match(self::streets(), (string)end($block)) && !Names::isCommunity((string)end($block))) {
			$street = (string)array_pop($block);
		}
		foreach ($block as $j => $t) {
			if (preg_match($care, $t)) {   // what stands above it is the recipient; a company's name may take the line below as well, "(limited)" always
				$go = isset($block[$j + 1]) && (str_starts_with($block[$j + 1], '(') || Firms::goesOn($t, $block[$j + 1])) ? 2 : 1;
				array_splice($block, $j, $j > 0 ? count($block) : $go);
				break;
			}
		}
		if ($block === [] || count($block) > 5) {
			return null;
		}
		$name = preg_replace('/^' . $form . '\.? (?=\p{Lu})/iu', '', $block[0], 1, $n) ?? $block[0];
		if (isset($block[1]) && Names::unfinished($name) && preg_match('/^\p{Lu}[^\d:@]{1,50}$/u', $block[1])) {   // "Frau Dr." / "Erika Muster"
			$name .= ' ' . $block[1];
			array_splice($block, 1, 1);
		}
		if (preg_match('/^(?:' . DocWords::of('community') . ')$/u', $name)) {   // "Owners Association" / "Sample Street 18"
			$name .= ($block[1] ?? $street) === '' ? '' : ' ' . ($block[1] ?? $street);
			array_splice($block, 1, 1);
		} elseif (isset($block[1]) && !$person && Firms::goesOn($name, $block[1])) {
			$name .= ' ' . $block[1];
			array_splice($block, 1, 1);
		}
		if (!preg_match('/\p{L}{3}/u', $name) || preg_match('/[@]|:$/u', $name)) {
			return null;
		}
		return ['name' => $name, 'more' => array_slice($block, 1), 'line' => self::nameOf($small), 'top' => $top, 'x' => $lines[$i][0], 'said' => $said || $n > 0, 'label' => $label,
			'person' => $person || preg_match($mr, $block[0]) === 1];
	}

	/** The sender's small line not far above line $k, in the same column. */
	private static function smallLine(array $lines, int $k): string {
		for ($j = $k - 1; $j >= 0 && $lines[$k][1] - $lines[$j][1] < 25; $j--) {
			if (abs($lines[$j][0] - $lines[$k][0]) <= 5 && preg_match(self::IN_LINE, $lines[$j][3])) {
				return $lines[$j][3];
			}
		}
		return '';
	}

	/** "Sample Bank AG · PO Box 1 · 12345 Town" → "Sample Bank AG" */
	private static function nameOf(string $line): string {
		$n = trim((string)(preg_split('/\s*[·•|:,‚]\s*(?=\S)|\s+[-–*]\s*(?=\S)|\s+(?=(?:' . DocWords::of('pobox') . ')|\d)/iu', Names::joined($line))[0] ?? ''), " .,-–");
		return preg_match('/^(?:' . DocWords::of('pobox') . ')|^\d(?!\d*[&+]\d)/iu', $n) || !preg_match('/\p{L}{3}/u', $n) ? '' : $n;
	}

	/** The word on the paper behind which the recipient stands ("Depotinhaber"), as printed there: said in the properties, so that a wrong or missing word can be put right (DocWords, rule 7). */
	public static function wordOf(string $from, string $text): string {
		$re = ['holder' => '/(?<!\p{L})(?:' . DocWords::of('holder') . ')(?= ?:)/iu', 'patient' => '/(?<!\p{L})(?:' . DocWords::of('patient') . ')(?!\p{L})/iu'][$from] ?? '';
		return $re !== '' && preg_match($re, $text, $m) ? trim($m[0]) : '';
	}

	/** Rule 2: what stands behind "Patient", beside it, or in the line below, as Slots::core() writes it. */
	private static function near(array $lines): string {
		$said = '/(?<!\p{L})(?:' . DocWords::of('patient') . ')(?!\p{L})(.{0,90})/iu';
		$near = '';
		foreach ($lines as $i => $l) {
			if (!preg_match($said, $l[3], $m)) {
				continue;
			}
			$near .= ' ' . $m[1];
			foreach ($lines as $j => $o) {
				if ($j !== $i && (abs($o[1] - $l[1]) < 1.5 && $o[0] > $l[0] || ($o[1] > $l[1] && $o[1] - $l[1] < 8 && abs($o[0] - $l[0]) < 40))) {
					$near .= ' ' . $o[3];
				}
			}
		}
		return mb_substr(trim(Slots::core($near)), 0, 250, 'UTF-8');
	}

	/** Which of the names known already stands there (near()). @param list<string> $known */
	public static function patient(string $near, array $known): string {
		foreach ($near === '' ? [] : $known as $n) {
			if (Names::isWild((string)$n)) {
				if (Names::hits((string)$n, $near) !== null) {
					return Names::tame((string)$n);
				}
				continue;
			}
			$forms = Names::forms((string)$n);
			foreach (array_unique(array_merge($forms, array_map(Names::untitled(...), $forms))) as $f) {   // with or without "Dr."
				if ($f !== '' && str_contains(' ' . $near . ' ', ' ' . $f . ' ')) {
					return (string)$n;
				}
			}
		}
		return '';
	}

	/** Rule 3. @return array{0:string,1:string} */
	private static function sender(array $lines, ?array $field, bool $statement, bool $order = false): array {
		$until = 45.0;
		if ($field === null && !$statement) {   // rule 12
			$sums = array_column(array_filter($lines, fn ($l) => preg_match('/(?<![\d.,])\d{1,3}(?:[. ]?\d{3})*[.,]\d{2}(?!\d)/u', $l[3]) === 1), 1);
			$until = $sums === [] ? 45.0 : max(45.0, min(100.0, min($sums)));
		}
		$head = array_values(array_filter($lines, fn ($l) => $l[1] < $until || ($l[0] > 95 && $l[1] < 95 && ($field === null || $l[0] > $field['x'] + 50))));
		$foot = array_values(array_filter($lines, fn ($l) => $l[1] > 250));
		$line = $field['line'] ?? '';
		if ($statement) {
			$code = Banks::ofCode(self::value($lines, DocWords::of('bankcode'), '/(?<!\d)(\d{3} ?\d{3} ?\d{2})(?!\d)/'));   // printed as such: surer than any name
			if ($code !== '') {
				return [$code, 'bank'];
			}
			$t = $line . "\n" . self::text($order ? $lines : array_merge(self::above($lines), $foot));
			$b = Slots::bank($t, Slots::plainText(Alike::norm($t)), $line)[0];
			if ($b !== '') {
				return [$b, 'bank'];
			}
		}
		if ($line !== '') {
			return [$line, 'line'];
		}
		if (($n = self::byAddress($head, $lines, $field)) !== '') {
			return [$n, 'head'];
		}
		foreach (['head' => $head, 'foot' => $foot] as $from => $part) {
			if ($from === 'foot' && ($own = self::ownHead($lines, $field)) !== '') {
				return [$own, 'head'];
			}
			foreach ($part as $l) {   // a company with its legal form
				if (($n = Firms::atStart($l[3])) !== '' || ($n = Firms::atStart(self::onward($part, $l))) !== '') {
					return [$n, $from];
				}
			}
			foreach ($part as $l) {   // a practice
				if ($from === 'head' && Slots::isDoctor($l[3]) && preg_match('/^\p{Lu}[^\d:@]{5,60}$/u', $l[3]) && str_contains($l[3], ' ')) {
					if (!Names::unfinished($l[3])) {
						return [$l[3], $from];
					}
					// "Praxis Dr. med." with the name in the line below (1.3.6.63)
					$below = array_values(array_filter($part, fn ($x) => $x[1] > $l[1] + 1 && $x[1] < $l[1] + 14 && abs($x[0] - $l[0]) < 40));
					usort($below, fn ($a, $b) => $a[1] <=> $b[1]);
					if (isset($below[0]) && preg_match('/^\p{Lu}[^\d:@]{2,40}$/u', $below[0][3]) && !Names::isPlace($below[0][3])) {
						return [trim($l[3]) . ' ' . $below[0][3], $from];
					}
				}
			}
		}
		// neither: a line of the letterhead that the foot, or the page's web or mail address, says once more
		$again = Slots::core(self::text($foot));
		preg_match_all('/(?:www\.|@)([a-z0-9-]{4,})\.[a-z]{2,}/i', self::text($lines), $m);
		foreach ($lines as $l) {
			$n = $l[1] < $until && preg_match('/^\p{Lu}[^\d:@]{3,50}$/u', $l[3]) ? Slots::core($l[3]) : '';
			if ($n === '' || Names::isPlace($l[3])) {
				continue;
			}
			$bare = str_replace(' ', '', $n);
			$logo = !str_contains($n, ' ') && array_filter($lines, fn ($o) => $o !== $l && abs($o[0] - $l[0]) < 3 && abs($o[1] - $l[1]) < 5) !== [];   // one word of a name over several lines
			if (!$logo && str_contains(' ' . $again . ' ', ' ' . $n . ' ') || array_filter($m[1], fn ($d) => str_replace('-', '', strtolower($d)) === $bare) !== []) {
				return [$l[3], 'head'];
			}
		}
		// last: a company in the letterhead or at the foot by its web address (a name drawn as a picture is no text) – never one out of the letter itself
		foreach (['head' => $head, 'foot' => $foot] as $from => $part) {
			if (($n = DocTypes::company(self::text($part))) !== '') {
				return [$n, $from];
			}
		}
		return ['', ''];
	}

	/**
	 * Rule 13 (1.3.6.74, Jo: a receipt with "Sample Fashion Show" in bold on top was from "Sample Town"). What a letterhead is made of tells whose it is, before anything is
	 * made of single words: (a) its own web address – a line on top beginning with the very name in "www.sample.com" or "shop@sample.com"; (b) the name that stands
	 * above its street and town. '' none of it. What is bold is not known on a scan; the place is the same everywhere.
	 */
	private static function byAddress(array $head, array $lines, ?array $field): string {
		$web = [];
		preg_match_all('/(?:www\.|@|https?:\/\/)(?:[a-z0-9-]+\.)*?([a-z0-9-]{3,})\.(?:co\.|com\.)?[a-z]{2,20}(?![a-z0-9-])/i', self::text($head) . "\n" . self::text(array_filter($lines, fn ($l) => $l[1] > 250)), $m);
		foreach ($m[1] as $d) {
			if (!DocWords::has('nomail', strtolower($d))) {
				$web[strtr(strtolower($d), ['-' => '', 'ae' => 'a', 'oe' => 'o', 'ue' => 'u', 'ss' => 's'])] = true;
			}
		}
		$bare = fn (string $s): string => strtr(mb_strtolower($s, 'UTF-8'), ['ä' => 'a', 'ö' => 'o', 'ü' => 'u', 'ß' => 's', 'ae' => 'a', 'oe' => 'o', 'ue' => 'u', 'ss' => 's', '-' => '', '&' => '', '.' => '']);
		foreach ($web === [] ? [] : $head as $l) {
			if (!preg_match('/^\p{Lu}[^:@]{2,80}$/u', $l[3]) || Names::isPlace($l[3]) || Names::person($l[3]) !== '') {
				continue;
			}
			$words = explode(' ', $l[3]);
			for ($i = 1, $s = ''; $i <= min(5, count($words)); $i++) {
				$s .= $bare($words[$i - 1]);
				if (isset($web[$s])) {
					$whole = Firms::atStart($l[3]);
					return $whole !== '' ? $whole : trim(implode(' ', array_slice($words, 0, $i)), ' .,-–');
				}
			}
		}
		foreach ($field !== null ? [] : $head as $l) {   // with a recipient on the sheet: ownHead()
			$i = array_search($l, $lines, true);
			$b = $i !== false && preg_match(self::TOWN, $l[3]) ? self::block($lines, $i) : null;
			if ($b !== null && !$b['said'] && !Names::isPlace($b['name']) && Names::person($b['name']) === '' && preg_match('/^\p{Lu}[^\d:@]{2,60}$/u', $b['name'])) {
				return $b['name'];
			}
		}
		return '';
	}

	/** A line of a company's name with the one below it, when that goes on with it: "Sample Energy" / "and Water Ltd"; '' when it does not. */
	private static function onward(array $part, array $l): string {
		foreach ($part as $o) {
			if (abs($o[0] - $l[0]) < 2 && $o[1] > $l[1] + 1 && $o[1] < $l[1] + 6.5) {
				return Firms::hasForm($o[3]) && Firms::atStart($o[3]) === '' && preg_match('/^\p{Lu}[^\d:@]{2,50}$/u', $l[3]) && (Firms::begunBefore($o[3]) || Firms::goesOn($l[3], $o[3]))
					? $l[3] . ' ' . $o[3] : '';
			}
		}
		return '';
	}

	/** The letterhead of somebody without a company: a person's name (or one the sheet repeats) with street and town on top, while the recipient's address stands below it. */
	private static function ownHead(array $lines, ?array $field): string {
		foreach ($field === null ? [] : $lines as $i => $l) {
			if ($l[1] >= 48 || $l[1] >= $field['top'] || !preg_match(self::TOWN, $l[3])) {
				continue;
			}
			$b = self::block($lines, $i);
			$twice = $b === null ? 0 : count(array_filter($lines, fn ($o) => $o[3] === $b['name']));   // once more beside the bank details or the phone number
			if ($b !== null && !$b['said'] && ($twice > 1 || Names::person($b['name']) !== '') && Names::alike(Names::forms($b['name']), Names::forms($field['name'])) === 0) {
				return $b['name'];
			}
		}
		return '';
	}

	/** What is printed behind a label, beside it, or right below it. */
	private static function value(array $lines, string $label, string $value): string {
		foreach ($lines as $l) {
			if (!preg_match('/(?<!\p{L})(?:' . $label . ') ?:? ?/iu', $l[3], $m, PREG_OFFSET_CAPTURE)) {
				continue;
			}
			$rest = substr($l[3], $m[0][1] + strlen($m[0][0]));
			if (preg_match($value, $rest, $v)) {
				return trim($v[1]);
			}
			$x = $l[0] + ($l[2] - $l[0]) * mb_strlen(substr($l[3], 0, $m[0][1]), 'UTF-8') / max(1, mb_strlen($l[3], 'UTF-8'));
			$best = null;
			foreach ($lines as $o) {
				$beside = abs($o[1] - $l[1]) < 1.5 && $o[0] > $l[0] + 5;
				$below = $o[1] > $l[1] + 1 && $o[1] < $l[1] + 7 && $o[2] > $x - 6 && $o[0] < $x + 30;
				if (($beside || $below) && preg_match($value, $o[3], $v) && ($best === null || $beside && !$best[0])) {
					$best = [$beside, trim($v[1])];
				}
			}
			if ($best !== null) {
				return $best[1];
			}
		}
		return '';
	}

	/** Who the account belongs to: printed with a colon, never out of a sentence ("the account holder is told …"). */
	private static function holder(array $lines, array $only = []): string {
		$label = DocWords::of('holder', $only);
		$with = array_values(array_filter($lines, fn ($l) => !preg_match('/(?:' . $label . ')(?! ?:)/iu', $l[3])));
		$v = self::value($with, $label, '/^(\p{Lu}.{2,70})$/u');
		return trim(preg_replace('/,? ?\d{5} \p{Lu}.*$/u', '', $v) ?? $v, ' ,');
	}

	/** A credit card's number as it is printed, masked: "1234 56XX XXXX 7890" → "…7890". */
	private static function card(array $lines): string {
		$n = self::value($lines, DocWords::of('card'), '/^[^\d]{0,12}(\d{4} ?[\dX*•]{4} ?[\dX*•]{4} ?\d{4})(?!\d)/iu');
		return $n === '' ? '' : '…' . substr($n, -4);
	}

	/** Rule 5. @param list<array> $above */
	private static function account(array $above, array $one): string {
		$n = [];
		$vote = function (string $k, int $by) use (&$n): void {
			$k = Slots::accountKey($k);
			if (strlen($k) >= 5) {
				$n[$k] = ($n[$k] ?? 0) + $by;
			}
		};
		foreach ($above as $lines) {
			$t = self::text($lines);
			if (($i = Slots::accountIban($t)) !== '') {
				$vote($i, 3);   // its check digits are right
			}
			// a German IBAN with a sign misread: its last ten are the account all the same
			preg_match_all('/IBAN ?:? ?\S{4} ?\S{4} ?\S{4} ?(\S{4}) ?(\S{4}) ?(\S{2})(?!\S)/u', $t, $m, PREG_SET_ORDER);
			foreach ($m as $x) {
				$k = strtr($x[1] . $x[2] . $x[3], ['O' => '0', 'l' => '1', 'I' => '1']);
				if (preg_match('/^\d{10}$/', $k)) {
					$vote(ltrim($k, '0'), 2);
				}
			}
			preg_match_all('/(?:' . DocWords::of('accountno') . ')[^\d\n]{0,8}(\d[\d ]{4,14}\d)(?!\d)/iu', $t, $m);
			foreach ($m[1] as $x) {
				$vote(ltrim(str_replace(' ', '', $x), '0'), 1);
			}
		}
		if ($n === []) {
			if (($i = Slots::accountIban(self::text(array_filter($one, fn ($l) => $l[1] < 200)))) !== '') {
				return Slots::accountKey($i);
			}
			return ltrim(self::value($one, DocWords::of('accountno'), '/(?<!\d)(\d{6,12})(?!\d)/'), '0');   // a printed form: the number below its label
		}
		arsort($n);
		return (string)array_key_first($n);
	}
}
