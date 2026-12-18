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
	public const RULE = '8';   // 2: areas, the property-management types, the admin's list (1.2.6.38); 3: the subject (1.2.6.45); 4: mail attachments, addresses, mended subjects and senders (1.2.6.46); 5: no thin subjects, numbers, no type word in a sender (1.2.6.47); 6: no sentences as subject (1.2.6.49); 7: a mail's number in its heading (1.2.6.51); 8: the matter's number by type (1.2.6.52)

	/** type => [English label (translated in the app), words that mean it in a query] – also their order on a tie */
	public const TYPES = [
		'reminder' => ['Payment reminder', ['mahnung', 'mahnungen', 'zahlungserinnerung', 'zahlungserinnerungen']],
		'invoice' => ['Invoice', ['rechnung', 'rechnungen', 'invoice', 'invoices', 'faktura', 'quittung', 'quittungen']],
		'offer' => ['Offer', ['angebot', 'angebote', 'kostenvoranschlag', 'quotation']],
		'payslip' => ['Payslip', ['gehaltsabrechnung', 'gehaltsabrechnungen', 'lohnabrechnung', 'lohnabrechnungen', 'payslip', 'payslips']],
		'statement' => ['Bank statement', ['kontoauszug', 'kontoauszüge', 'kontoauszuege']],
		'boarding' => ['Boarding pass', ['bordkarte', 'bordkarten', 'boardingpass', 'boarding']],
		'flight' => ['Flight documents', ['flugunterlagen', 'flugplan', 'ofp', 'loadsheet', 'notam', 'notams']],
		'travel' => ['Travel documents', ['reiseunterlagen', 'reisebestätigung', 'buchungsbestätigung', 'reiseplan', 'itinerary']],
		'lab' => ['Lab report', ['laborbericht', 'laborberichte', 'laborbefund', 'laborbefunde', 'laborwerte', 'labor']],
		'medical' => ["Doctor's letter", ['arztbrief', 'arztbriefe', 'befund', 'befunde', 'befundbericht', 'entlassungsbericht']],
		'insurance' => ['Insurance', ['versicherung', 'versicherungen', 'police', 'policen', 'versicherungsschein']],
		'contract' => ['Contract', ['vertrag', 'verträge', 'vertraege', 'contract', 'contracts']],
		'notice' => ['Official notice', ['bescheid', 'bescheide', 'steuerbescheid']],
		'delivery' => ['Delivery note', ['lieferschein', 'lieferscheine']],
		'manual' => ['Manual', ['handbuch', 'handbücher', 'handbuecher', 'bedienungsanleitung', 'bedienungsanleitungen', 'anleitung', 'manual', 'manuals']],
		'letter' => ['Letter', ['brief', 'briefe']],
	];

	/** type => [regex on lower-case text, weight in name/title, in the head, in the rest] */
	private const RULES = [
		'reminder' => ['/\b(mahnung|zahlungserinnerung|letzte mahnung|payment reminder|mahngebühr)\b/u', 5, 5, 0],
		'invoice' => ['/\b(rechnung|rechnungsnummer|rechnungsnr|rechnungs-nr|rechnungsdatum|rechnungsbetrag|invoice|invoice number|invoice date|faktura|quittung|receipt|tax invoice)\b/u', 4, 3, 0],
		'offer' => ['/\b(angebotsnummer|angebots-nr|kostenvoranschlag|quotation|unser angebot|ihr angebot|angebot nr)\b/u', 4, 4, 0],
		'payslip' => ['/\b(gehaltsabrechnung|lohnabrechnung|entgeltabrechnung|verdienstabrechnung|bezügemitteilung|payslip|pay slip)\b/u', 5, 5, 0],
		'statement' => ['/\b(kontoauszug|account statement|alter kontostand|neuer kontostand|alter saldo|neuer saldo)\b/u', 5, 4, 0],
		'boarding' => ['/\b(bordkarte|boarding pass|boardingpass|boarding time|boarding-zeit|einstiegszeit)\b/u', 5, 4, 0],
		'flight' => ['/\b(ofp|operational flight plan|flugdurchführungsplan|atc flight plan|flight plan|flugplan|loadsheet|load sheet|notams?|metar|taf|crew briefing|flugunterlagen|flugauftrag|weight and balance|mass and balance)\b/u', 4, 2, 0],
		'travel' => ['/\b(buchungsbestätigung|reisebestätigung|reiseplan|reiseunterlagen|reservierungsbestätigung|hotelreservierung|booking confirmation|itinerary|e-ticket|eticket|flugticket|mietwagen|anreise|abreise|check-in|übernachtungen?)\b/u', 4, 2, 0],
		'lab' => ['/\b(laborbefund|laborbericht|laborwerte|referenzbereich|normbereich|referenzwerte?|blutbild|hämoglobin|leukozyten|kreatinin|cholesterin|mg\/dl|mmol\/l)\b/u', 4, 2, 0],
		'medical' => ['/\b(arztbrief|befundbericht|entlassungsbericht|entlassbrief|epikrise|anamnese|diagnosen?|therapieempfehlung|überweisung an|liebe kollegin|lieber kollege|sehr geehrte frau kollegin|sehr geehrter herr kollege)\b/u', 4, 3, 0],
		'insurance' => ['/\b(versicherungsschein|versicherungsnummer|versicherungsnehmer|versicherungsbedingungen|policennummer|police|beitragsrechnung|versicherungsschutz|insurance policy)\b/u', 4, 3, 0],
		'contract' => ['/\b(vertrag|vertragsnummer|mietvertrag|arbeitsvertrag|kaufvertrag|dienstvertrag|vereinbarung|contract|agreement)\b/u', 4, 2, 0],
		'notice' => ['/\b(bescheid|steuerbescheid|einkommensteuerbescheid|bußgeldbescheid|festsetzung|finanzamt|rechtsbehelfsbelehrung)\b/u', 4, 3, 0],
		'delivery' => ['/\b(lieferschein|delivery note|packing slip|packliste)\b/u', 5, 4, 0],
		// property management (1.2.6.38, Jo)
		'budget' => ['/\b(wirtschaftsplan|gesamtwirtschaftsplan|einzelwirtschaftsplan|wirtschaftsplanentwurf)\b/u', 5, 3, 0],
		'settlement' => ['/\b(nebenkostenabrechnung|betriebskostenabrechnung|hausgeldabrechnung|heizkostenabrechnung|jahresabrechnung|einzelabrechnung|gesamtabrechnung|abrechnung)\b/u', 4, 3, 0],
		'minutes' => ['/\b(protokoll|niederschrift|beschlussprotokoll|versammlungsprotokoll|sitzungsprotokoll|beschluss-sammlung|beschlusssammlung)\b/u', 4, 3, 0],
		'invitation' => ['/\b(einladung|tagesordnung|invitation)\b/u', 4, 3, 0],
		'manual' => ['/\b(bedienungsanleitung|benutzerhandbuch|handbuch|gebrauchsanweisung|betriebsanleitung|installationsanleitung|montageanleitung|user manual|user guide|owner.s manual|operating instructions|quick start guide|manual)\b/u', 5, 3, 0],
	];

	/** Words that are no part of a company's short name ("Apple Distribution International Ltd." → "Apple"). */
	private const FILLER = ['distribution', 'international', 'deutschland', 'germany', 'europe', 'european', 'holding', 'services', 'service',
		'vertriebs', 'vertrieb', 'handels', 'operations', 'sales', 'online', 'direct', 'group', 'gruppe', 'und', 'and', '&', 'co', 'co.', 'the', 'die', 'der',
		'firma', 'fa.', 'company'];
	/** Mail and web domains that name no company */
	private const NO_SENDER = ['gmail', 'googlemail', 'gmx', 'web', 't-online', 'outlook', 'hotmail', 'icloud', 'me', 'mac', 'yahoo', 'aol', 'posteo',
		'mailbox', 'freenet', 'arcor', 'live', 'protonmail', 'proton', 'example', 'w3', 'schema', 'adobe', 'microsoft'];

	/** German names of the built-in areas – words that name them in a query (1.2.6.38) */
	private const AREA_NAMES_DE = ['property' => 'hausverwaltung', 'craft' => 'handwerker', 'health' => 'gesundheit', 'aviation' => 'fliegerei',
		'car' => 'auto', 'tax' => 'steuer', 'bank' => 'bank'];

	/** The words of a query that name a type: type => the words (the admin's list: its words and names). */
	public static function typeWords(array $words, ?array $rules = null): array {
		$rules ??= DocRules::current();
		$out = [];
		foreach ($words as $w) {
			$w = mb_strtolower((string)$w, 'UTF-8');
			foreach ($rules['types'] as $e) {
				if (!$e['off'] && (in_array($w, $e['words'], true) || ($e['name'] !== '' && $w === mb_strtolower($e['name'], 'UTF-8')))) {
					$out[$e['id']][] = $w;
				}
			}
		}
		return $out;
	}

	/** The words of a query that name an area: area => the words (its name, German or English, or the admin's). */
	public static function areaWords(array $words, ?array $rules = null): array {
		$rules ??= DocRules::current();
		$out = [];
		foreach ($words as $w) {
			$w = mb_strtolower((string)$w, 'UTF-8');
			foreach ($rules['areas'] as $e) {
				if (!$e['off'] && in_array($w, self::areaNames($e), true)) {
					$out[$e['id']][] = $w;
				}
			}
		}
		return $out;
	}

	private static function areaNames(array $e): array {
		$n = [];
		if ($e['name'] !== '') {
			$n[] = mb_strtolower($e['name'], 'UTF-8');
		}
		if (isset(DocRules::AREAS[$e['id']])) {
			$n[] = mb_strtolower(DocRules::AREAS[$e['id']][0], 'UTF-8');
			$n[] = self::AREA_NAMES_DE[$e['id']] ?? '';
		}
		return array_filter($n);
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

	/** The area named after bereich:… */
	public static function areaOf(string $w, ?array $rules = null): ?string {
		$w = mb_strtolower(trim($w), 'UTF-8');
		$rules ??= DocRules::current();
		foreach ($rules['areas'] as $e) {
			if (!$e['off'] && ($w === $e['id'] || in_array($w, self::areaNames($e), true))) {
				return $e['id'];
			}
		}
		return null;
	}

	/**
	 * What a document is and who sent it.
	 * $d: name, title, mimetype, kind, note (a mail's sender); $text: its stored text.
	 * @return array{0:string,1:string,2:string,3:string} [type or '', sender or '', area or '', subject or '']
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
		$name = (string)($d['name'] ?? '');
		$top = mb_strtolower(preg_replace('/[_\-.]+/u', ' ', pathinfo($name, PATHINFO_FILENAME)) . ' ' . (string)($d['title'] ?? ''), 'UTF-8');
		$head = mb_substr($text, 0, 2500, 'UTF-8');
		// a mail's PDF attachments (1.2.6.46): the invoice is often there, the mail itself says "your invoice is ready"
		$mark = mb_strpos($text, MailService::ATT_MARK, 0, 'UTF-8');
		if ($isMail && $mark !== false) {
			$head = mb_substr($text, 0, min($mark, 1200), 'UTF-8') . "\n" . mb_substr($text, $mark, 3000, 'UTF-8');
		}
		$headL = mb_strtolower($head, 'UTF-8');
		$type = self::typeFrom($top, $headL, $text, $isMail, $rules);
		$sender = mb_substr($isMail ? self::mailSender((string)($d['note'] ?? ''), $text) : self::docSender($head), 0, 80, 'UTF-8');
		// the address a mail came from (1.2.6.46): an area's sender may be "@galant-verwaltung.de"
		$from = $isMail && preg_match('/(?:^|\n)From: [^\n]*?([^\s<>"]+@[^\s<>"]+)/u', $text, $fm) ? mb_strtolower($fm[1], 'UTF-8') : '';
		$area = self::areaFrom((string)($d['path'] ?? ''), $sender, $top, $headL, $rules, $from);
		// the subject (1.2.6.45): only where the document has no title of its own that says something
		$subject = '';
		if (!$isMail && in_array($kind, ['pdf', 'office', 'text', ''], true)
			&& TitleFilter::useful(isset($d['title']) ? (string)$d['title'] : null) === null) {
			$subject = self::subjectOf($head, $type, $rules, $sender);
		}
		// a mail: its subject with the order's or document's number (1.2.6.51, Jo: all of Apple's mails were "Deine Rechnung
		// von Apple" – told apart only by their date)
		if ($isMail && ($no = self::mailNumber($head, $type)) !== null) {
			$t = trim((string)($d['title'] ?? $d['name'] ?? ''));
			if ($t !== '' && mb_stripos($t, $no[1], 0, 'UTF-8') === false) {
				$subject = mb_substr($t . ' · ' . $no[0] . ' ' . $no[1], 0, 200, 'UTF-8');
			}
		}
		return [$type, $sender, $area, $subject];
	}

	/** Kinds of numbers: label shown, the words that name it in a document. */
	private const NUMBERS = [
		'order' => ['Bestellnr.', 'bestellnummer|bestell-?nr\\.?|bestellung nr\\.?|order (?:number|no\\.?|id)|order#'],
		'job' => ['Auftragsnr.', 'auftragsnummer|auftrags-?nr\\.?'],
		'invoice' => ['Rechnungsnr.', 'rechnungsnummer|rechnungs-?nr\\.?|rechnung nr\\.?|invoice (?:number|no\\.?)'],
		'receipt' => ['Belegnr.', 'belegnummer|beleg-?nr\\.?|dokument-?nr\\.?|dokumentnummer|quittungsnummer|receipt (?:number|no\\.?)'],
		'offer' => ['Angebotsnr.', 'angebotsnummer|angebots-?nr\\.?|angebot nr\\.?|quotation (?:number|no\\.?)'],
		'contract' => ['Vertragsnr.', 'vertragsnummer|vertrags-?nr\\.?|contract (?:number|no\\.?)'],
		'policy' => ['Policennr.', 'versicherungsscheinnummer|versicherungsschein-?nr\\.?|policennummer|policen-?nr\\.?|police nr\\.?|versicherungsnummer|policy (?:number|no\\.?)'],
		'file' => ['Az.', 'aktenzeichen|geschäftszeichen|az\\.'],
		'tax' => ['Steuernr.', 'steuernummer|steuer-?nr\\.?'],
	];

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

	/** German names of the types that get a number (the admin's own name wins). */
	private const TYPE_DE = ['invoice' => 'Rechnung', 'reminder' => 'Mahnung', 'delivery' => 'Lieferschein', 'offer' => 'Angebot',
		'contract' => 'Vertrag', 'insurance' => 'Versicherung', 'notice' => 'Bescheid'];

	private static function typeName(string $type, array $rules): string {
		$l = DocRules::label($rules, 'types', $type);
		return $l[1] ? $l[0] : (self::TYPE_DE[$type] ?? $l[0]);
	}

	/**
	 * The number that names a document's matter (1.2.6.52): by its type's list, the first kind found. Of one kind, a
	 * plain label goes before one with a word right before it ("Bestellnummer: W1801871147" before "Apple Bestellnummer:
	 * AFB2410595" – such a word marks an inner number). @return array{0:string,1:string}|null [label, number]
	 */
	public static function numberFor(string $text, string $type, bool $mail = false): ?array {
		$kinds = self::NUMBER_ORDER[$type] ?? ($mail ? ['order', 'job', 'invoice', 'receipt'] : []);
		foreach ($kinds as $k) {
			[$label, $re] = self::NUMBERS[$k];
			if (!preg_match_all('/(?<pre>(?:^|[^\n])(?:\p{L}+[ \-])?)\b(?:' . $re . ')\s*[:#.]?\s*(?<no>[A-Z0-9][A-Z0-9\-\/.]{2,30}[A-Z0-9])(?![\p{L}\p{N}])/imu', $text, $mm, PREG_SET_ORDER)) {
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
					$extra ??= $m['no'];
				} else {
					$plain ??= $m['no'];
				}
			}
			if (($no = $plain ?? $extra) !== null) {
				return [$label, $no];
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
	 * "Microsoft Word - 00029972.docx"; its first page says "Wirtschaftsplan vom 01.01.2024 bis 31.12.2024").
	 * A line "Betreff:" / "Betr.:" / "Subject:"; else a short line that starts with a word of a document type
	 * ("Wirtschaftsplan vom …", "Rechnung Nr. 4711") – the type found first. No letterhead, address, phone or
	 * bank line, nothing shorter than two words.
	 */
	public static function subjectOf(string $head, string $type, ?array $rules = null, string $sender = ''): string {
		$rules ??= DocRules::current();
		$head = mb_substr($head, 0, 3000, 'UTF-8');
		$lines = preg_split('/\R/u', $head) ?: [];
		foreach ($lines as $l) {
			if (preg_match('/^\s*(betreff|betr\.|subject|gegenstand|thema|re)\s*:\s*(\S.{3,})$/iu', $l, $m)) {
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
				if (!preg_match($re, $l, $wm, PREG_OFFSET_CAPTURE) || preg_match('/@|www\.|https?:|\b(tel|fax|telefon|iban|bic|ust-?id|steuer-?nr)\b/iu', $l)) {
					continue;
				}
				$at = (int)$wm[1][1];
				if ($at > 30) {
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
					|| preg_match('/\s(GmbH|AG|SE|KG|OHG|GbR|UG|Ltd\.?|Limited|Inc\.?|LLC|S\.A\.|B\.V\.|plc|mbH)(?![\p{L}])/u', $s))) {
					continue;
				}
				if ($s !== '' && preg_match('/\s/u', $s) && self::saysSomething($s)) {
					return $s;
				}
			}
		}
		// no such line: the number by which the matter is found again, after the type (1.2.6.52, Jo): "Rechnung · Bestellnr. W1801871147"
		if (($no = self::numberFor($head, $type)) !== null) {
			return self::typeName($type, $rules) . ' · ' . $no[0] . ' ' . $no[1];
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
		if (preg_match('/^(oder|und|zu|zur|zum|an|bei|mit|ist|wird|wurde|werden|sind|war|haben|hat|kann|können|bitte|or|and|to|is|was|will|for|of|at)\b/iu', $rest)) {
			return false;
		}
		foreach (preg_split('/[^\p{L}]+/u', mb_strtolower($rest, 'UTF-8')) ?: [] as $w) {
			if (mb_strlen($w, 'UTF-8') >= 4 && !in_array($w, ['zwischen', 'über', 'ueber', 'gegen', 'durch', 'nach', 'unter', 'ihre', 'ihren', 'ihrer', 'unsere',
				'unser', 'diese', 'dieser', 'eine', 'einer', 'from', 'with', 'your', 'kopie', 'copy', 'original', 'seite', 'page'], true)) {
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
		if (preg_match('/^(.{3,}?\bbis\s+\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}\b))/u', $s, $pm)) {
			$s = $pm[1];
		}
		// what follows on the same line in a letterhead: the next block
		if (preg_match('/^(.{15,}?)\s+(?:Firma|Herrn|Seite\s+\d|Tel\.|Telefon|Kundennummer|Kunden-Nr\.?)\b/u', $s, $cm)) {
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

	/** A regex for words: short ones whole, longer ones also as the start of a word ("hausgeld" in "hausgeldabrechnung"). */
	private static function wordsRegex(array $words): ?string {
		$parts = [];
		foreach ($words as $w) {
			$w = trim((string)$w);
			if ($w !== '') {
				$parts[] = preg_quote($w, '/') . (mb_strlen($w, 'UTF-8') <= 4 ? '\b' : '');
			}
		}
		return $parts === [] ? null : '/\b(' . implode('|', $parts) . ')/u';
	}

	/**
	 * The area (1.2.6.38): a folder of it (sure), one of its senders, else its words – in the name or title 3,
	 * each different one in the head 1; at least 2 (two different words of it in the head).
	 */
	private static function areaFrom(string $path, string $sender, string $top, string $headL, array $rules, string $from = ''): string {
		$best = '';
		$bestScore = 1;
		$pathL = mb_strtolower($path, 'UTF-8');
		$senderL = mb_strtolower($sender, 'UTF-8');
		foreach ($rules['areas'] as $e) {
			if ($e['off']) {
				continue;
			}
			$s = 0;
			foreach ($e['folders'] ?? [] as $f) {
				$f = mb_strtolower(rtrim($f, '/'), 'UTF-8');
				if ($f !== '' && ($pathL === $f || str_starts_with($pathL, $f . '/'))) {
					$s += 20;
				}
			}
			foreach ($e['senders'] ?? [] as $x) {
				$xl = mb_strtolower(trim($x), 'UTF-8');
				if ($xl === '') {
					continue;
				}
				if (self::isAddress($xl)) {
					// a mail address or domain (1.2.6.46): a mail from it; a document that names it in its letterhead
					$dom = ltrim($xl, '@');
					$hit = $from !== '' ? (str_contains($xl, '@') && !str_starts_with($xl, '@') ? $from === $xl : str_ends_with($from, '@' . $dom) || str_ends_with($from, '.' . $dom))
						: (bool)preg_match('/(?<![\p{L}\p{N}-])' . preg_quote($dom, '/') . '(?![\p{L}\p{N}-])/u', $headL);
					if ($hit) {
						$s += 10;
					}
				} elseif ($senderL !== '' && str_contains($senderL, $xl)) {
					$s += 10;
				}
			}
			$re = self::wordsRegex($e['words']);
			if ($re !== null) {
				if (preg_match($re, $top)) {
					$s += 3;
				}
				if (preg_match_all($re, $headL, $m)) {
					$s += min(4, count(array_unique($m[1])));
				}
			}
			if ($s > $bestScore) {
				$best = $e['id'];
				$bestScore = $s;
			}
		}
		return $best;
	}

	/** Words that head a document before the sender's name ("Rechnung Apple Distribution …") – no part of the name. */
	private static function docWords(): array {
		return array_fill_keys(['rechnung', 'rechnungen', 'invoice', 'quittung', 'receipt', 'gutschrift', 'angebot', 'mahnung', 'zahlungserinnerung',
			'lieferschein', 'kontoauszug', 'bescheid', 'rechnungsnummer', 'kopie', 'copy', 'original', 'duplikat', 'beleg', 'auftragsbestätigung', 'bestellbestätigung'], 1);
	}

	/** "info@galant.de", "@galant.de", "galant.de": a mail address or domain, no company name. */
	public static function isAddress(string $x): bool {
		return (bool)preg_match('/^(?:[^\s@]+@|@)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i', trim($x));
	}

	private static function typeFrom(string $top, string $headL, string $text, bool $isMail, array $rules): string {
		$score = [];
		$on = [];
		foreach ($rules['types'] as $e) {
			if (!$e['off']) {
				$on[$e['id']] = $e;
			}
		}
		foreach (self::RULES as $type => [$re, $wTop, $wHead]) {
			$s = 0;
			if (preg_match($re, $top)) {
				$s += $wTop;
			}
			$n = preg_match_all($re, $headL);
			if ($n > 0) {
				$s += $wHead + min(2, $n - 1);
			}
			$score[$type] = $s;
		}
		// the admin's words: own types, and words added to a built-in one (its own words only name it in a query)
		$builtin = DocRules::builtinTypes();
		foreach ($on as $id => $e) {
			$extra = array_diff($e['words'], $builtin[$id][1] ?? []);
			$re = self::wordsRegex($extra);
			if ($re === null) {
				continue;
			}
			$s = $score[$id] ?? 0;
			if (preg_match($re, $top)) {
				$s += 4;
			}
			$n = preg_match_all($re, $headL);
			if ($n > 0) {
				$s += 3 + min(2, $n - 1);
			}
			$score[$id] = $s;
		}
		// switched off: not chosen
		foreach (array_keys($score) as $id) {
			if (!isset($on[$id])) {
				unset($score[$id]);
			}
		}
		$score += array_fill_keys(['invoice', 'boarding', 'lab', 'manual', 'offer', 'contract', 'insurance', 'notice'], 0);
		// an invoice shows its money: a total, tax, an amount
		if ($score['invoice'] > 0 && preg_match('/\b(mwst|ust|umsatzsteuer|mehrwertsteuer|vat|netto|brutto|gesamtbetrag|endbetrag|zu zahlen|total|summe)\b/u', $headL)
			&& preg_match('/\d[\d.]*,\d{2}\b|\d[\d,]*\.\d{2}\b/u', $headL)) {
			$score['invoice'] += 2;
		}
		// an electronic invoice inside the PDF (ZUGFeRD, Factur-X, XRechnung): sure
		if (preg_match('/\b(zugferd|factur-x|xrechnung)\b/iu', mb_substr($text, 0, 20000, 'UTF-8'))) {
			$score['invoice'] += 6;
		}
		// a boarding pass names a gate or a seat
		if ($score['boarding'] > 0 && preg_match('/\b(gate|seat|sitzplatz|sitz|flug|flight)\b/u', $headL)) {
			$score['boarding'] += 2;
		}
		// a lab report has values with units
		if ($score['lab'] > 0 && preg_match_all('/\b\d+[.,]?\d*\s*(mg\/dl|mmol\/l|g\/dl|g\/l|µmol\/l|u\/l|\/µl|%)/u', $headL) >= 3) {
			$score['lab'] += 3;
		}
		// a manual is long
		if ($score['manual'] > 0 && mb_strlen($text, 'UTF-8') > 20000) {
			$score['manual'] += 1;
		}
		// mails: newsletters and offers everywhere – only the clear kinds
		if ($isMail) {
			foreach (['offer', 'contract', 'manual', 'insurance', 'notice'] as $t) {
				$score[$t] = max(0, $score[$t] - 2);
			}
		}
		$best = '';
		$top = 3;
		foreach ($score as $type => $s) {
			if ($s > $top && isset($on[$type])) {
				$best = $type;
				$top = $s;
			}
		}
		if ($best === '' && !$isMail && isset($on['letter']) && preg_match('/\b(sehr geehrte|sehr geehrter|mit freundlichen grüßen|mit freundlichem gruß|dear (sir|madam|mr|mrs|ms))\b/u', $headL)) {
			$best = 'letter';
		}
		return $best;
	}

	private static function mailSender(string $from, string $text): string {
		$from = trim($from);
		if ($from !== '' && !str_contains($from, '@')) {
			return self::shortName($from);
		}
		if (preg_match('/@([a-z0-9-]+\.)*([a-z0-9-]+)\.[a-z]{2,}/i', $from !== '' ? $from : mb_substr($text, -2000, null, 'UTF-8'), $m)) {
			$d = strtolower($m[2]);
			return in_array($d, self::NO_SENDER, true) ? '' : self::domainName($d);
		}
		return '';
	}

	/** The sender of a document: a company with its legal form in the head, matched with a domain if there is one. */
	private static function docSender(string $head): string {
		$forms = 'GmbH(?:\s*&\s*Co\.?\s*KG)?|AG|SE|KGaA|KG|OHG|GbR|e\.\s?V\.|Ltd\.?|Limited|Inc\.?|LLC|S\.A\.|S\.à\s?r\.l\.|SARL|B\.V\.|N\.V\.|plc|mbH|UG|S\.p\.A\.|AB|A\/S|AS';
		$names = [];
		if (preg_match_all('/((?:[A-ZÄÖÜ0-9][\p{L}0-9&.\'\-]*\s+){0,4}[A-ZÄÖÜ0-9][\p{L}0-9&.\'\-]*)\s+(?:' . $forms . ')(?![\p{L}])/u', $head, $mm)) {
			foreach ($mm[1] as $n) {
				$s = self::shortName($n);
				if ($s !== '') {
					$names[$s] = ($names[$s] ?? 0) + 1;
				}
			}
		}
		$domains = [];
		if (preg_match_all('/(?:www\.|@|https?:\/\/)([a-z0-9-]+\.)*?([a-z0-9-]{2,})\.(?:de|com|at|ch|eu|net|org|co\.uk|fr|it|nl|io|lu|ie|be)\b/i', $head, $md)) {
			foreach ($md[2] as $d) {
				$d = strtolower($d);
				if (!in_array($d, self::NO_SENDER, true)) {
					$domains[$d] = ($domains[$d] ?? 0) + 1;
				}
			}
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
			return self::domainName((string)array_key_first($domains));
		}
		return '';
	}

	/** "Apple Distribution International" → "Apple", "Deutsche Telekom" → "Deutsche Telekom" (at most two words). */
	public static function shortName(string $n): string {
		$n = trim(preg_replace('/\s+/u', ' ', preg_replace('/["“”„<>]|\(.*?\)/u', ' ', $n)));
		$keep = [];
		foreach (explode(' ', $n) as $w) {
			$lw = mb_strtolower(rtrim($w, ',.'), 'UTF-8');
			// numbers before the name ("24 Firma 1 GALANT …" – a date's end and a list number, 1.2.6.46): left out; so is a
			// document's word before it ("Rechnung Apple Distribution …" → "Apple", 1.2.6.47)
			if ($keep === [] && (!preg_match('/\p{L}/u', $w) || isset(self::docWords()[$lw]))) {
				continue;
			}
			// "Electro-Handelsgesellschaft", "Vertriebsgesellschaft": the kind of company, not its name
			if ($w === '' || in_array($lw, self::FILLER, true) || preg_match('/gesellschaft|handels|vertriebs|holding/u', $lw)) {
				// "Immobilienverwaltungsgesellschaft": the trade before it is part of the name (1.2.6.45)
				if (preg_match('/^(\p{L}{6,}?)s?-?gesellschaft/iu', rtrim($w, ',.'), $m) && !preg_match('/handels|vertriebs|holding|beteiligungs|^verwaltungs$/u', mb_strtolower($m[1], 'UTF-8') . 's')) {
					$keep[] = $m[1];
					if (count($keep) === 2) {
						break;
					}
				}
				if ($keep !== []) {
					break;   // a filler after the name ends it
				}
				continue;
			}
			$keep[] = rtrim($w, ',');
			if (count($keep) === 2) {
				break;
			}
		}
		// "Immobilienverwaltungs GmbH", "…verwaltungs-gesellschaft": no joining s left over (1.2.6.45, Jo: "GALANT Immobilienverwaltungs")
		if ($keep !== []) {
			$i = count($keep) - 1;
			$keep[$i] = (string)preg_replace('/(\p{L}{3}(ung|heit|keit|schaft|ion|ität))s-?$/u', '$1', rtrim($keep[$i], ',.'));
		}
		$s = trim(implode(' ', $keep), " ,.-");
		// a name needs letters, and no sentence start ("Sehr", "Ihre")
		if (!preg_match('/\p{L}{2}/u', $s) || preg_match('/^(sehr|ihre?|unser|bitte|die|der|das|von|für|mit|auf|an)\b/iu', $s)) {
			return '';
		}
		return $s;
	}

	private static function domainName(string $d): string {
		return ucfirst(str_replace('-', ' ', $d));
	}
}
