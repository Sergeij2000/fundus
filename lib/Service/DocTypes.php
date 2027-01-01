<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Document types and senders (1.2.6.37, Jo: "Rechnung Apple" found every document that held both words
 * somewhere – the AppleCare terms with 312 × "Apple" and one "Rechnung" among them). What a document is,
 * judged from its head (name, title, the first page) by fixed rules, no outside service; and who sent it,
 * from the letterhead (a company with its legal form, a web or mail domain) or a mail's sender.
 * The search prefers a type named in the query ("Rechnung", "Rechnungen", "Invoice") and a sender named
 * besides it (SearchService); art:/von: ask for them outright.
 */
class DocTypes {
	/** Raise to classify every entry anew (IndexStore::fillClasses). */
	public const RULE = '27';   // 23: a web page sent by mail is a clip, a word in a bank's sentence makes no securities (1.3.6.71); 22: companies with their whole name (Firms, 1.3.6.69); 21: names with all their parts (Names, rule 8; 1.3.6.66); 20: a name does not end behind a title (1.3.6.63); 19: senders with their whole name, a booking is a journey only with signs of one (1.3.6.61); 18: a paper is what it says of itself (PaperKind, 1.3.6.60); 16: a bank's paper is no invoice, securities are a kind (1.3.6.56); 15: by the place on the sheet (1.3.6.38); 14: persons by Names, no street as a sender (1.3.6.32); 13: what a statement is, told in one place (Slots::isStatement(), 1.3.6.29); 12: a statement's sender is its bank (1.3.6.28); 11: both languages from one table (DocWords, 1.3.5.26); 10: a sender from a web address as the text writes it ("n-tv", 1.3.5.3); 9: no areas (1.2.7.4) – everything recognised anew, the column emptied; 2: areas, the property-management types, the admin's list (1.2.6.38); 3: the subject (1.2.6.45); 4: mail attachments, addresses, mended subjects and senders (1.2.6.46); 5: no thin subjects, numbers, no type word in a sender (1.2.6.47); 6: no sentences as subject (1.2.6.49); 7: a mail's number in its heading (1.2.6.51); 8: the matter's number by type (1.2.6.52)

	// the words themselves, German and English: DocWords, nowhere else (1.3.5.26)

	/** A day as a heading's period ends with it: "31.12.2024", "31 December 2024", "December 31, 2024", "12/31/2024", "2024-12-31". */
	private const DAY = '\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}\b)|\d{1,2}(?:st|nd|rd|th)?\s+\p{L}{3,9},?\s+\d{4}|\p{L}{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2}';

	/** The words of a query that name a type: type => the words (the admin's list: its words and names). */
	public static function typeWords(array $words, ?array $rules = null): array {
		$rules ??= DocRules::current();
		$words = array_values(array_map(fn ($w) => mb_strtolower((string)$w, 'UTF-8'), $words));
		$out = [];
		$taken = [];
		// longest first: English names a type with two words where German has one ("delivery note", "bank statement")
		for ($n = min(4, count($words)); $n > 0; $n--) {
			for ($i = 0; $i + $n <= count($words); $i++) {
				$some = range($i, $i + $n - 1);
				$w = implode(' ', array_slice($words, $i, $n));
				if (array_intersect($some, $taken) !== []) {
					continue;
				}
				$hit = false;
				foreach ($rules['types'] as $e) {
					if (!$e['off'] && (in_array($w, $e['words'], true) || ($e['name'] !== '' && $w === mb_strtolower($e['name'], 'UTF-8')))) {
						$out[$e['id']] = array_merge($out[$e['id']] ?? [], array_slice($words, $i, $n));
						$hit = true;
					}
				}
				if ($hit) {
					array_push($taken, ...$some);
				}
			}
		}
		return $out;
	}

	/** The type named by a word of art:… (also the English key and the label). */
	public static function typeOf(string $w, ?array $rules = null): ?string {
		$w = mb_strtolower(trim($w), 'UTF-8');
		$rules ??= DocRules::current();
		foreach ($rules['types'] as $e) {
			$label = DocRules::builtinTypes()[$e['id']][0] ?? '';
			if (!$e['off'] && ($w === $e['id'] || $w === mb_strtolower($label, 'UTF-8') || in_array($w, $e['words'], true)
				|| ($e['name'] !== '' && $w === mb_strtolower($e['name'], 'UTF-8')))) {
				return $e['id'];
			}
		}
		return null;
	}

	/**
	 * What a document is and who sent it.
	 * $d: name, title, mimetype, kind, note (a mail's sender), roles (PaperRoles::ofDoc()), page (the lines of its first page, PdfLines); $text: its stored text.
	 * @return array{0:string,1:string,2:string,3:string} [type or '', sender or '', '' (the area, gone 1.2.7.4), subject or '']
	 */
	public static function classify(array $d, string $text, ?array $rules = null): array {
		$rules ??= DocRules::current();
		$kind = (string)($d['kind'] ?? '');
		$mime = (string)($d['mimetype'] ?? '');
		$isMail = $kind === MailService::KIND;
		// only what has a text to judge: documents and mails, no pictures, music, films, program files
		if (mb_strlen(trim($text), 'UTF-8') < 40 || preg_match('#^(audio|video)/#', $mime) || in_array($kind, ['code'], true)) {
			return ['', '', '', ''];
		}
		if ($isMail && MailText::isPage($text)) {
			return ['', mb_substr(self::mailSender((string)($d['note'] ?? ''), $text), 0, 80, 'UTF-8'), '', ''];   // a web page sent to oneself is no document of any kind
		}
		$name = (string)($d['name'] ?? '');
		$head = mb_substr($text, 0, 2500, 'UTF-8');
		// a mail's PDF attachments (1.2.6.46): the invoice is often there, the mail itself says "your invoice is ready"
		$mark = mb_strpos($text, MailService::ATT_MARK, 0, 'UTF-8');
		if ($isMail && $mark !== false) {
			$head = mb_substr($text, 0, min($mark, 1200), 'UTF-8') . "\n" . mb_substr($text, $mark, 3000, 'UTF-8');
		}
		$sender = mb_substr($isMail ? self::mailSender((string)($d['note'] ?? ''), $text) : self::docSender($head, $text, $d['roles'] ?? null), 0, 80, 'UTF-8');
		[$own, $off] = self::ownWords($rules);
		$lines = ($d['page'] ?? []) ?: PaperKind::lines($isMail && $mark !== false ? mb_substr($text, $mark, 3000, 'UTF-8') : $head);
		$type = PaperKind::of($lines, trim((string)($d['title'] ?? '')) ?: ($isMail ? $name : ''), $isMail ? '' : $name, $head, Slots::ofBank($sender), $isMail, $off, $own)[0];
		// a statement is from the bank whose account it is about, not from a firm named in one of its bookings (1.3.6.28, Jo)
		// (a credit card's bill is no statement of the account it is taken from: that bank did not send it, 1.3.6.29)
		// (read by its place, PaperRoles has said the bank already)
		if (!$isMail && empty($d['roles']['placed']) && $type === 'statement' && Slots::isStatement($head) && ($bank = Slots::bank(Alike::page($head), Slots::plainText(Alike::norm($head)), '')[0]) !== '') {
			$sender = $bank;
		}
		// the subject (1.2.6.45): only where the document has no title of its own that says something
		$subject = '';
		if (!$isMail && in_array($kind, ['pdf', 'office', 'text', ''], true)
			&& TitleFilter::useful(isset($d['title']) ? (string)$d['title'] : null) === null) {
			$subject = self::subjectOf($head, $type, $rules, Names::natural($sender));
		}
		// a mail: its subject with the order's or document's number (1.2.6.51, Jo: all of Apple's mails were "Deine Rechnung
		// von Apple" – told apart only by their date)
		if ($isMail && ($no = self::mailNumber($head, $type)) !== null) {
			$t = trim((string)($d['title'] ?? $d['name'] ?? ''));
			if ($t !== '' && mb_stripos($t, $no[1], 0, 'UTF-8') === false) {
				$subject = mb_substr($t . ' · ' . $no[0] . ' ' . $no[1], 0, 200, 'UTF-8');
			}
		}
		return [$type, $sender, '', $subject];   // [2]: the area – gone (1.2.7.4), kept empty for the callers
	}

	/**
	 * Which numbers name the matter, by type, best first (1.2.6.52, Jo): the order ties an order's mails, invoice and
	 * delivery note together. Mails of no type: order, job, invoice, receipt.
	 */
	private const NUMBER_ORDER = [
		'invoice' => ['order', 'job', 'invoice', 'receipt'],
		'reminder' => ['order', 'job', 'invoice', 'receipt'],
		'delivery' => ['order', 'job', 'invoice', 'receipt'],
		'offer' => ['offer', 'job'],
		'contract' => ['contract'],
		'insurance' => ['policy'],
		'notice' => ['file', 'tax'],
	];

	/** The type's name in the language of the number behind it (the admin's own name wins). */
	private static function typeName(string $type, array $rules, string $lang): string {
		$l = DocRules::label($rules, 'types', $type);
		return $l[1] ? $l[0] : (DocWords::TYPE_NAMES[$type][$lang] ?? $l[0]);
	}

	/**
	 * The number that names a document's matter (1.2.6.52): by its type's list, the first kind found. Of one kind, a
	 * plain label goes before one with a word right before it ("Bestellnummer: W1234567890" before "Apple Bestellnummer:
	 * ABC1234567" – such a word marks an inner number). @return array{0:string,1:string,2:string}|null [label, number, its language: de, en]
	 */
	public static function numberFor(string $text, string $type, bool $mail = false): ?array {
		$kinds = self::NUMBER_ORDER[$type] ?? ($mail ? ['order', 'job', 'invoice', 'receipt'] : []);
		foreach ($kinds as $k) {
			$re = DocWords::of('no_' . $k);
			if (!preg_match_all('/(?<pre>(?:^|[^\n])(?:\p{L}+[ \-])?)\b(?<label>' . $re . ')\s*[:#.]?\s*(?<no>[A-Z0-9][A-Z0-9\-\/.]{2,30}[A-Z0-9])(?![\p{L}\p{N}])/imu', $text, $mm, PREG_SET_ORDER)) {
				continue;
			}
			$plain = null;
			$extra = null;
			foreach ($mm as $m) {
				if (!preg_match('/\d/u', $m['no'])) {
					continue;
				}
				// a word right before the label (one space or a hyphen): an addition ("Apple Bestellnummer")
				if (preg_match('/\p{L}+[ \-]$/u', $m['pre'])) {
					$extra ??= $m;
				} else {
					$plain ??= $m;
				}
			}
			if (($m = $plain ?? $extra) !== null) {
				$lang = preg_match('/^(?:' . DocWords::of('no_' . $k, [], 'de') . ')$/iu', trim($m['label'])) ? 'de' : 'en';
				return [DocWords::NUMBER_NAMES[$k][$lang], $m['no'], $lang];
			}
		}
		return null;
	}

	/** The number that tells a mail apart (1.2.6.51; by its type's list since 1.2.6.52). */
	public static function mailNumber(string $text, string $type = ''): ?array {
		return self::numberFor($text, $type, true);
	}

	/**
	 * What a document is about, from its first page (1.2.6.45, Jo: a Wirtschaftsplan showed as
	 * "Microsoft Word - 00012345.docx"; its first page says "Wirtschaftsplan vom 01.01.2024 bis 31.12.2024").
	 * A line "Betreff:" / "Betr.:" / "Subject:"; else a short line that starts with a word of a document type
	 * ("Wirtschaftsplan vom …", "Rechnung Nr. 4711") – the type found first. No letterhead, address, phone or
	 * bank line, nothing shorter than two words.
	 */
	public static function subjectOf(string $head, string $type, ?array $rules = null, string $sender = ''): string {
		$rules ??= DocRules::current();
		$head = mb_substr($head, 0, 3000, 'UTF-8');
		$lines = preg_split('/\R/u', $head) ?: [];
		foreach ($lines as $l) {
			if (preg_match('/^\s*(' . DocWords::of('subject') . ')\s*:\s*(\S.{3,})$/iu', $l, $m)) {
				$s = self::tidySubject($m[2]);
				if ($s !== '' && (preg_match('/\s/u', $s) || preg_match('/\d/u', $s) || mb_strlen($s, 'UTF-8') >= 6)) {
					return $s;
				}
			}
		}
		// the words of the types: the one found first, then all others (longer ones first: "nebenkostenabrechnung" before "abrechnung")
		$first = [];
		$all = [];
		foreach ($rules['types'] as $e) {
			if ($e['off']) {
				continue;
			}
			foreach ($e['words'] as $w) {
				if (mb_strlen($w, 'UTF-8') >= 5) {
					$e['id'] === $type ? $first[] = $w : $all[] = $w;
				}
			}
		}
		foreach ([$first, $all] as $words) {
			if ($words === []) {
				continue;
			}
			usort($words, fn ($a, $b) => mb_strlen($b, 'UTF-8') <=> mb_strlen($a, 'UTF-8'));
			// the type's word at the start of a line – or close to it, after a few signs or words ("1SeiteSammler
			// Wirtschaftsplan vom …", 1.2.6.46): from the word on, clean words before it kept ("Ihre Rechnung …")
			$re = '/(?:^|\s)(' . implode('|', array_map(fn ($w) => preg_quote($w, '/'), $words)) . ')(?=[\s:,.\-–]|$)/iu';
			foreach ($lines as $l) {
				$l = trim(preg_replace('/\s+/u', ' ', $l) ?? '');
				if (!preg_match($re, $l, $wm, PREG_OFFSET_CAPTURE) || preg_match('/@|www\.|https?:|\b(' . DocWords::of('nosubject') . ')\b/iu', $l)) {
					continue;
				}
				$at = (int)$wm[1][1];
				if ($at > 30) {
					continue;
				}
				if (preg_match('/^\s*(' . DocWords::of('field') . ')\s*[:#]/iu', substr($l, $at + strlen($wm[1][0])))) {
					continue;
				}
				$before = trim(substr($l, 0, $at));
				// before the word: nothing, one or two capitalised words (kept: "Ihre Rechnung"), or one glued token of signs
				// and digits ("1SeiteSammler"). A sentence before it is no heading (1.2.6.49, Jo: "Bei Fragen zu dieser Rechnung
				// oder zur Auslieferung der Ware" became "Rechnung oder zur Auslieferung der Ware")
				if ($before !== '' && !preg_match('/^(\p{Lu}\p{Ll}+\s?){1,2}$/u', $before) && !preg_match('/^\S*\d\S*$/u', $before)) {
					continue;
				}
				$l = $before !== '' && preg_match('/^(\p{Lu}\p{Ll}+\s?){1,2}$/u', $before) ? $before . ' ' . substr($l, $at) : substr($l, $at);
				$s = self::tidySubject($l);
				// the letterhead ("Rechnung Apple Distribution International Ltd. …", 1.2.6.47): the sender or a legal form in it
				if ($s !== '' && (($sender !== '' && mb_stripos($s, $sender, 0, 'UTF-8') !== false)
					|| preg_match('/\s(' . DocWords::of('forms') . ')(?![\p{L}])/u', $s))) {
					continue;
				}
				if ($s !== '' && preg_match('/\s/u', $s) && self::saysSomething($s)) {
					return $s;
				}
			}
		}
		// no such line: the number by which the matter is found again, after the type (1.2.6.52, Jo): "Rechnung · Bestellnr. W1234567890"
		if (($no = self::numberFor($head, $type)) !== null) {
			return self::typeName($type, $rules, $no[2]) . ' · ' . $no[0] . ' ' . $no[1];
		}
		return '';
	}

	/**
	 * A heading tells something beyond the type's word: a number or a word of 4 letters that is no filler
	 * ("Rechnung an", "Rechnung für", "Vertrag zwischen" do not; "Rechnung Nr. 4711", "Wirtschaftsplan vom 1.1.2024" do).
	 */
	private static function saysSomething(string $s): bool {
		$rest = preg_replace('/^\S+\s*/u', '', $s) ?? '';
		if (preg_match('/\d/u', $rest)) {
			return true;
		}
		// a sentence goes on after the type's word ("Rechnung oder zur Auslieferung der Ware", "Rechnung an Sie"): no heading
		if (preg_match('/^(' . DocWords::of('sentence') . ')\b/iu', $rest)) {
			return false;
		}
		foreach (preg_split('/[^\p{L}]+/u', mb_strtolower($rest, 'UTF-8')) ?: [] as $w) {
			if (mb_strlen($w, 'UTF-8') >= 4 && !DocWords::has('filler', $w)) {
				return true;
			}
		}
		return false;
	}

	/** A subject cut to a heading: up to 90 characters, at a comma after a long start, no ending signs. */
	private static function tidySubject(string $s): string {
		$s = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
		// a year torn apart by the text layer: "31.12.20 24" (1.2.6.46)
		$s = (string)preg_replace('/(\b\d{1,2}\.\d{1,2}\.)(19|20) (\d{2})\b/u', '$1$2$3', $s);
		// a period "vom … bis …": the heading ends with it
		if (preg_match('/^(.{3,}?\b(?:' . DocWords::of('until') . ')\s+(?:' . self::DAY . '))/u', $s, $pm)) {
			$s = $pm[1];
		}
		// what follows on the same line in a letterhead: the next block
		if (preg_match('/^(.{15,}?)\s+(?:' . DocWords::of('nextblock') . ')\b/u', $s, $cm)) {
			$s = $cm[1];
		}
		if (mb_strlen($s, 'UTF-8') > 60 && ($c = mb_strpos($s, ', ', 25, 'UTF-8')) !== false) {
			$s = mb_substr($s, 0, $c, 'UTF-8');
		}
		if (mb_strlen($s, 'UTF-8') > 90) {
			$s = mb_substr($s, 0, 90, 'UTF-8');
			$s = (string)preg_replace('/\s+\S*$/u', '', $s) . ' …';
		}
		$s = rtrim($s, " ,;:-–");
		return preg_match('/\p{L}{3}/u', $s) ? $s : '';
	}

	/** "info@muster.de", "@muster.de", "muster.de": a mail address or domain, no company name. */
	public static function isAddress(string $x): bool {
		return (bool)preg_match('/^(?:[^\s@]+@|@)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i', trim($x));
	}

	/** The patterns of the administrator's own words, kind => pattern, his own kinds first; and the kinds switched off. @return array{0:array<string,string>,1:list<string>} */
	private static function ownWords(array $rules): array {
		$own = $off = [];
		foreach ($rules['types'] as $e) {
			if ($e['off']) {
				$off[] = $e['id'];
				continue;
			}
			// a list saved before, or from a file (DocRules::extra()): a word of more than four letters also began a longer one
			$left = array_map(fn ($w) => preg_quote($w, '/') . (mb_strlen($w, 'UTF-8') > 4 ? '\\p{L}*' : ''), array_filter(array_map('trim', DocRules::extra($e))));
			$re = implode('|', array_filter([$e['id'] === 'letter' ? '' : DocWords::added('kind_' . $e['id']), ...$left]));
			if ($re !== '') {
				$own[$e['id']] = $re;
			}
		}
		return [array_diff_key($own, DocWords::TYPES) + $own, $off];
	}

	/** Whom a mail is from: the name, else the address's. */
	public static function mailSender(string $from, string $text): string {
		$from = trim($from);
		// its own address stands below its text, before what its attachments say (MailService) – not any address out of a signature or an invoice
		$where = str_contains($from, '@') ? $from : (MailText::ends($text)[0] ?: mb_substr($text, -2000, null, 'UTF-8'));
		$d = Firms::webs($where, true)[0][0] ?? '';
		if ($from !== '' && !str_contains($from, '@') && ($s = Firms::ofMail($from, $d)) !== '') {
			return $s;
		}
		return $d === '' ? '' : self::domainName($d, $text);   // no name in it: by the address
	}

	/**
	 * The sender of a document. Read by the place on the sheet it is what PaperRoles says, open when that is open (1.3.6.38, Jo: guessing in spite of a
	 * letterhead is useless). Without places: a person who signed it (Names::sender()), else a company with its legal form in the head, matched with a
	 * domain if there is one. @param ?array $roles PaperRoles::ofDoc()
	 */
	private static function docSender(string $head, string $text, ?array $roles = null): string {
		if (!empty($roles['placed'])) {
			return self::paperSender($roles);
		}
		if (($roles['from'] ?? '') !== '') {
			return self::paperSender($roles);   // a letter with a signature (PaperRoles, rule 16)
		}
		$company = self::company($head);
		$person = Names::sender($text, $company !== '');
		return $person !== '' ? Names::listed($person, true) : $company;
	}

	/** The sender PaperRoles found, as senders are written: a company without its legal form (Firms). */
	public static function paperSender(array $roles): string {
		$n = Names::joined((string)$roles['from']);
		if ($n === '' || $roles['fromFrom'] === 'bank') {
			return $n;
		}
		if (Names::person($n) !== '') {
			return Names::listed($n);
		}
		return !Slots::isDoctor($n) && Firms::hasForm($n) ? Firms::bare($n) : Firms::tidy($n);   // "Praxis Dr. med. Beispiel", "Stadtwerke Musterstadt": whole
	}

	/** A company by its legal form or a web address in this text. Its text is chosen by the caller: the head of a document, or letterhead and foot (PaperRoles). */
	public static function company(string $head): string {
		$names = array_filter(Firms::inText($head), fn ($n) => SenderName::ok((string)$n), ARRAY_FILTER_USE_KEY);
		$domains = [];
		foreach (Firms::webs($head, false, true) as [$d]) {
			$domains[$d] = ($domains[$d] ?? 0) + 1;
		}
		// a company whose name the domain carries ("Apple Distribution International Ltd." and apple.com)
		foreach (array_keys($domains) as $d) {
			foreach (array_keys($names) as $n) {
				if (str_starts_with(str_replace([' ', '-'], '', mb_strtolower($n, 'UTF-8')), str_replace('-', '', $d))) {
					return $n;
				}
			}
		}
		if ($names !== []) {
			arsort($names);
			return (string)array_key_first($names);
		}
		if ($domains !== []) {
			arsort($domains);
			return self::domainName((string)array_key_first($domains), $head);
		}
		return '';
	}

	/**
	 * The name behind a web address with a hyphen (1.3.5.3, Jo: n-tv.de became "N tv"): as the text itself writes it –
	 * "n-tv", "Deutsche Bank" – where it does, most often first. Else with a very short part the hyphen belongs to the
	 * name and stays ("t-online"); long parts are words ("Verein muster").
	 */
	private static function domainName(string $d, string $text = ''): string {
		if (!str_contains($d, '-')) {
			return ucfirst($d);
		}
		$re = '/(?<![\p{L}\p{N}.@\/_-])' . str_replace('\\-', '[ \-\x{2011}]', preg_quote($d, '/')) . '(?![\p{L}\p{N}@\/_-]|\.\p{L})/iu';
		if (preg_match_all($re, $text, $m)) {
			$n = array_count_values($m[0]);
			arsort($n);
			return str_replace("\u{2011}", '-', (string)array_key_first($n));
		}
		foreach (explode('-', $d) as $p) {
			if (strlen($p) <= 2) {
				return $d;
			}
		}
		return ucfirst(str_replace('-', ' ', $d));
	}

	/** Names as compared: Names::same(); the sender lines of an entry, one below the other: Names::said(). */
	public static function sameName(string $s, bool $asked = false): string {
		if (str_contains($s, "\n")) {
			return Names::said(...explode("\n", $s));
		}
		// a name looked for: senders are kept without their legal form (Firms). One word alone keeps it, else "Sample Ltd" would mean everybody called Sample – unless $asked in the search
		$firm = Firms::recipient($s);
		return Names::same($firm !== '' && ($asked || str_contains($firm, ' ')) ? $firm : $s);
	}

	/**
	 * Is the sender asked for in this line – THE ONE DOOR for it (1.3.6.82): "von:" alone and with further words, marks of a pattern. Four places asked, one of them
	 * otherwise. Returns the question, to be put to many lines. @param bool $asked typed in the search @return ?callable(string):bool null: nothing asked for
	 */
	public static function fits(string $name, bool $asked = false): ?callable {
		$want = self::sameName($name, $asked);
		return $want === '' ? null : fn (string $line): bool => str_contains(Names::said(...explode("\n", $line)), $want);
	}
}
