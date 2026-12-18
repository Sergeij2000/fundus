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
	public const RULE = '1';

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
		'manual' => ['/\b(bedienungsanleitung|benutzerhandbuch|handbuch|gebrauchsanweisung|betriebsanleitung|installationsanleitung|montageanleitung|user manual|user guide|owner.s manual|operating instructions|quick start guide|manual)\b/u', 5, 3, 0],
	];

	/** Words that are no part of a company's short name ("Apple Distribution International Ltd." → "Apple"). */
	private const FILLER = ['distribution', 'international', 'deutschland', 'germany', 'europe', 'european', 'holding', 'services', 'service',
		'vertriebs', 'vertrieb', 'handels', 'operations', 'sales', 'online', 'direct', 'group', 'gruppe', 'und', 'and', '&', 'co', 'co.', 'the', 'die', 'der'];
	/** Mail and web domains that name no company */
	private const NO_SENDER = ['gmail', 'googlemail', 'gmx', 'web', 't-online', 'outlook', 'hotmail', 'icloud', 'me', 'mac', 'yahoo', 'aol', 'posteo',
		'mailbox', 'freenet', 'arcor', 'live', 'protonmail', 'proton', 'example', 'w3', 'schema', 'adobe', 'microsoft'];

	/** The words of a query that name a type: type => the words. */
	public static function typeWords(array $words): array {
		$out = [];
		foreach ($words as $w) {
			$w = mb_strtolower((string)$w, 'UTF-8');
			foreach (self::TYPES as $type => [, $syn]) {
				if (in_array($w, $syn, true)) {
					$out[$type][] = $w;
				}
			}
		}
		return $out;
	}

	/** The type named by a word of art:… (also the English key and the label). */
	public static function typeOf(string $w): ?string {
		$w = mb_strtolower(trim($w), 'UTF-8');
		foreach (self::TYPES as $type => [$label, $syn]) {
			if ($w === $type || $w === mb_strtolower($label, 'UTF-8') || in_array($w, $syn, true)) {
				return $type;
			}
		}
		return null;
	}

	/**
	 * What a document is and who sent it.
	 * $d: name, title, mimetype, kind, note (a mail's sender); $text: its stored text.
	 * @return array{0:string,1:string} [type or '', sender or '']
	 */
	public static function classify(array $d, string $text): array {
		$kind = (string)($d['kind'] ?? '');
		$mime = (string)($d['mimetype'] ?? '');
		$isMail = $kind === MailService::KIND;
		// only what has a text to judge: documents and mails, no pictures, music, films, program files
		if (mb_strlen(trim($text), 'UTF-8') < 40 || preg_match('#^(audio|video)/#', $mime) || in_array($kind, ['code'], true)) {
			return ['', ''];
		}
		$name = (string)($d['name'] ?? '');
		$top = mb_strtolower(preg_replace('/[_\-.]+/u', ' ', pathinfo($name, PATHINFO_FILENAME)) . ' ' . (string)($d['title'] ?? ''), 'UTF-8');
		$head = mb_substr($text, 0, 2500, 'UTF-8');
		$headL = mb_strtolower($head, 'UTF-8');
		$type = self::typeFrom($top, $headL, $text, $isMail);
		$sender = $isMail ? self::mailSender((string)($d['note'] ?? ''), $text) : self::docSender($head);
		return [$type, mb_substr($sender, 0, 80, 'UTF-8')];
	}

	private static function typeFrom(string $top, string $headL, string $text, bool $isMail): string {
		$score = [];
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
			if ($s > $top) {
				$best = $type;
				$top = $s;
			}
		}
		if ($best === '' && !$isMail && preg_match('/\b(sehr geehrte|sehr geehrter|mit freundlichen grüßen|mit freundlichem gruß|dear (sir|madam|mr|mrs|ms))\b/u', $headL)) {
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
			// "Electro-Handelsgesellschaft", "Vertriebsgesellschaft": the kind of company, not its name
			if ($w === '' || in_array($lw, self::FILLER, true) || preg_match('/gesellschaft|handels|vertriebs|holding/u', $lw)) {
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
