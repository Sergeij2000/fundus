<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * ===== THE WORDS DOCUMENTS ARE RECOGNISED BY (1.3.5.26, Jo: "no hole in either of the two languages: only one door") =====
 * Test: tests/server/doc_languages.php.
 *  1. Every word Fundus recognises a document by – its type, its number, its sender, its subject – stands here and nowhere else, German
 *     and English side by side. The test fails when one side of an entry is missing or a type is not found in a sample paper of
 *     either language: whoever adds a type or a word adds both and a sample for both.
 *  2. Both languages always count, whatever the language of the account: a German reader gets English papers, too, and a type is
 *     kept once for the whole Nextcloud. (The search words of the filing's templates go by the account: BinderWords.)
 *  3. What Fundus itself writes into a subject ("Rechnung · Bestellnr. 4711", "Invoice · Order no. 4711") is in the document's language.
 *  4. A type needs 4 points (DocTypes::typeFrom): a word with 4 or 5 in the head decides alone. So such words must say it by
 *     themselves – "late fee", "past due" and "net pay" stand in ordinary invoices and contracts and are not here.
 *  5. The patterns are plain words with | between, at most a letter with ?: they are shown to the admin (DocTypes::patternWords).
 *  6. Changed here: raise DocTypes::RULE, then every entry is recognised anew in the background.
 */
final class DocWords {
	/**
	 * type => label (English source, translated by the app); de, en: words that name it in a query and head a subject line;
	 * find: the patterns on lower-case text, any: those of no language; w: points in the name or title, in the head.
	 * The order decides a tie.
	 */
	public const TYPES = [
		'reminder' => ['label' => 'Payment reminder', 'w' => [5, 5],
			'de' => ['mahnung', 'mahnungen', 'zahlungserinnerung', 'zahlungserinnerungen'],
			'en' => ['payment reminder', 'payment reminders', 'reminder', 'reminders', 'final notice'],
			'find' => ['de' => 'mahnung|zahlungserinnerung|letzte mahnung|mahngebühr',
				'en' => 'payment reminder|reminder notice|first reminder|second reminder|final reminder|final notice|final demand|past due notice|overdue notice|overdue invoice|invoice is overdue|payment is overdue|account is overdue|account is past due|demand for payment']],
		'invoice' => ['label' => 'Invoice', 'w' => [4, 3],
			'de' => ['rechnung', 'rechnungen', 'faktura', 'quittung', 'quittungen'],
			'en' => ['invoice', 'invoices', 'receipt', 'receipts'],
			'find' => ['de' => 'rechnung|rechnungsnummer|rechnungsnr|rechnungs-nr|rechnungsdatum|rechnungsbetrag|faktura|quittung',
				'en' => 'invoice|invoice number|invoice date|receipt|tax invoice|electricity bill|gas bill|water bill|utility bill|phone bill|billing date|bill date']],
		'offer' => ['label' => 'Offer', 'w' => [4, 4],
			'de' => ['angebot', 'angebote', 'kostenvoranschlag'],
			'en' => ['offer', 'offers', 'quotation', 'quotations', 'quote', 'quotes', 'estimate', 'estimates'],
			'find' => ['de' => 'angebotsnummer|angebots-nr|kostenvoranschlag|unser angebot|ihr angebot|angebot nr',
				'en' => 'quotation|quote number|quote no|sales quote|price quote|our quote|your quote|our offer|cost estimate|written estimate|estimate number|estimate no']],
		'payslip' => ['label' => 'Payslip', 'w' => [5, 5],
			'de' => ['gehaltsabrechnung', 'gehaltsabrechnungen', 'lohnabrechnung', 'lohnabrechnungen'],
			'en' => ['payslip', 'payslips', 'pay slip', 'pay stub', 'pay stubs'],
			'find' => ['de' => 'gehaltsabrechnung|lohnabrechnung|entgeltabrechnung|verdienstabrechnung|bezügemitteilung',
				'en' => 'payslip|pay slip|pay stub|paystub|wage slip|salary slip|earnings statement|pay statement|payroll statement']],
		'statement' => ['label' => 'Bank statement', 'w' => [5, 4],
			'de' => ['kontoauszug', 'kontoauszüge', 'kontoauszuege'],
			'en' => ['bank statement', 'bank statements', 'account statement', 'account statements'],
			'find' => ['de' => 'kontoauszug|sparkonto-auszug|sparkontoauszug|depotauszug|alter kontostand|neuer kontostand|alter saldo|neuer saldo',
				'en' => 'account statement|bank statement|statement of account|credit card statement|statement period|opening balance|closing balance|beginning balance|ending balance']],
		'boarding' => ['label' => 'Boarding pass', 'w' => [5, 4],
			'de' => ['bordkarte', 'bordkarten'],
			'en' => ['boarding pass', 'boarding passes', 'boardingpass', 'boarding'],
			'find' => ['de' => 'bordkarte|boarding-zeit|einstiegszeit', 'en' => 'boarding pass|boardingpass|boarding time|boarding group']],
		'flight' => ['label' => 'Flight documents', 'w' => [4, 2],
			'de' => ['flugunterlagen', 'flugplan'],
			'en' => ['flight documents', 'flight plan', 'ofp', 'loadsheet', 'notam', 'notams'],
			'find' => ['de' => 'flugdurchführungsplan|flugplan|flugunterlagen|flugauftrag',
				'en' => 'operational flight plan|atc flight plan|flight plan|load sheet|crew briefing|weight and balance|mass and balance|flight documents',
				'any' => 'ofp|loadsheet|notams?|metar|taf']],
		'travel' => ['label' => 'Travel documents', 'w' => [4, 2],
			'de' => ['reiseunterlagen', 'reisebestätigung', 'buchungsbestätigung', 'reiseplan'],
			'en' => ['travel documents', 'itinerary', 'itineraries', 'booking confirmation', 'reservation confirmation'],
			'find' => ['de' => 'buchungsbestätigung|reisebestätigung|reiseplan|reiseunterlagen|reservierungsbestätigung|hotelreservierung|flugticket|mietwagen|anreise|abreise|übernachtungen?',
				'en' => 'booking confirmation|reservation confirmation|itinerary|travel documents|hotel reservation|hotel confirmation|flight ticket|rental car|car rental|car hire|arrival date|departure date|check-out|overnight stays?',
				'any' => 'e-ticket|eticket|check-in']],
		'lab' => ['label' => 'Lab report', 'w' => [4, 2],
			'de' => ['laborbericht', 'laborberichte', 'laborbefund', 'laborbefunde', 'laborwerte', 'labor'],
			'en' => ['lab report', 'lab reports', 'laboratory report', 'lab results', 'lab', 'laboratory'],
			'find' => ['de' => 'laborbefund|laborbericht|laborwerte|referenzbereich|normbereich|referenzwerte?|blutbild|hämoglobin|leukozyten|kreatinin|cholesterin',
				'en' => 'lab report|laboratory report|lab results|laboratory results|reference range|reference ranges|reference interval|normal range|blood test|blood count|hemoglobin|haemoglobin|leukocytes|white blood cells?|creatinine|cholesterol|specimen',
				'any' => 'mg\/dl|mmol\/l']],
		'medical' => ['label' => "Doctor's letter", 'w' => [4, 3],
			'de' => ['arztbrief', 'arztbriefe', 'befund', 'befunde', 'befundbericht', 'entlassungsbericht'],
			'en' => ["doctor's letter", "doctor's letters", 'medical report', 'medical reports', 'discharge summary', 'referral letter'],
			'find' => ['de' => 'arztbrief|befundbericht|entlassungsbericht|entlassbrief|epikrise|anamnese|diagnosen?|therapieempfehlung|überweisung an|liebe kollegin|lieber kollege|sehr geehrte frau kollegin|sehr geehrter herr kollege',
				'en' => 'medical report|discharge summary|discharge letter|referral letter|clinic letter|consultation report|medical history|clinical history|diagnosis|diagnoses|treatment plan|treatment recommendation|clinical findings|dear colleague|dear doctor']],
		'insurance' => ['label' => 'Insurance', 'w' => [4, 3],
			'de' => ['versicherung', 'versicherungen', 'police', 'policen', 'versicherungsschein'],
			'en' => ['insurance', 'insurances', 'insurance policy', 'insurance policies', 'certificate of insurance'],
			'find' => ['de' => 'versicherungsschein|versicherungsnummer|versicherungsnehmer|versicherungsbedingungen|policennummer|police|beitragsrechnung|versicherungsschutz',
				'en' => 'insurance policy|certificate of insurance|policyholder|policy holder|policy number|policy schedule|insurance terms|insurance cover|insurance coverage|insurance premium|premium notice|sum insured']],
		'contract' => ['label' => 'Contract', 'w' => [4, 2],
			'de' => ['vertrag', 'verträge', 'vertraege'],
			'en' => ['contract', 'contracts', 'agreement', 'agreements'],
			'find' => ['de' => 'vertrag|vertragsnummer|mietvertrag|arbeitsvertrag|kaufvertrag|dienstvertrag|vereinbarung',
				'en' => 'contract|contract number|agreement|lease|terms of employment']],
		'notice' => ['label' => 'Official notice', 'w' => [4, 3],
			'de' => ['bescheid', 'bescheide', 'steuerbescheid'],
			'en' => ['official notice', 'official notices', 'tax assessment', 'tax assessments', 'notice of assessment', 'penalty notice'],
			'find' => ['de' => 'bescheid|steuerbescheid|einkommensteuerbescheid|bußgeldbescheid|festsetzung|finanzamt|rechtsbehelfsbelehrung',
				'en' => 'notice of assessment|notice of tax assessment|tax assessment|tax calculation|notice of decision|official notice|penalty notice|penalty charge notice|parking ticket|hm revenue|hmrc|internal revenue service|right of appeal|right to appeal']],
		'delivery' => ['label' => 'Delivery note', 'w' => [5, 4],
			'de' => ['lieferschein', 'lieferscheine'],
			'en' => ['delivery note', 'delivery notes', 'packing slip', 'packing slips', 'packing list'],
			'find' => ['de' => 'lieferschein|packliste', 'en' => 'delivery note|packing slip|packing list|delivery docket|dispatch note|proof of delivery']],
		// property management (1.2.6.38, Jo)
		'budget' => ['label' => 'Budget plan', 'w' => [5, 3],
			'de' => ['wirtschaftsplan', 'wirtschaftspläne', 'wirtschaftsplaene'],
			'en' => ['budget plan', 'budget plans', 'annual budget', 'operating budget'],
			'find' => ['de' => 'wirtschaftsplan|gesamtwirtschaftsplan|einzelwirtschaftsplan|wirtschaftsplanentwurf',
				'en' => 'budget plan|annual budget|operating budget|proposed budget|draft budget|service charge budget']],
		'settlement' => ['label' => 'Statement of charges', 'w' => [4, 3],
			'de' => ['abrechnung', 'abrechnungen', 'nebenkostenabrechnung', 'betriebskostenabrechnung', 'hausgeldabrechnung', 'jahresabrechnung', 'heizkostenabrechnung'],
			'en' => ['statement of charges', 'service charge statement', 'service charge statements', 'annual statement', 'heating cost statement'],
			'find' => ['de' => 'nebenkostenabrechnung|betriebskostenabrechnung|hausgeldabrechnung|heizkostenabrechnung|jahresabrechnung|einzelabrechnung|gesamtabrechnung|abrechnung',
				'en' => 'statement of charges|service charge statement|statement of service charges|service charge reconciliation|heating cost statement|operating cost statement|utility cost statement|annual statement|year-end statement']],
		'minutes' => ['label' => 'Minutes', 'w' => [4, 3],
			'de' => ['protokoll', 'protokolle', 'niederschrift', 'beschlussprotokoll'],
			'en' => ['minutes', 'meeting minutes', 'minutes of meeting', 'minutes of the meeting'],
			'find' => ['de' => 'protokoll|niederschrift|beschlussprotokoll|versammlungsprotokoll|sitzungsprotokoll|beschluss-sammlung|beschlusssammlung',
				'en' => 'meeting minutes|board minutes|minutes of meeting|minutes of a meeting|minutes of the meeting|minutes of the annual|minutes of the general|minutes of the extraordinary|minutes of the ordinary|minutes of the board|minutes of the committee|minutes of the owners|minutes taken by|matters arising|apologies for absence']],
		'invitation' => ['label' => 'Invitation', 'w' => [4, 3],
			'de' => ['einladung', 'einladungen', 'tagesordnung'],
			'en' => ['invitation', 'invitations', 'agenda', 'notice of meeting'],
			'find' => ['de' => 'einladung|tagesordnung', 'en' => 'invitation|agenda|notice of meeting|notice of annual general meeting|notice of the annual general meeting|you are invited|cordially invited']],
		'manual' => ['label' => 'Manual', 'w' => [5, 3],
			'de' => ['handbuch', 'handbücher', 'handbuecher', 'bedienungsanleitung', 'bedienungsanleitungen', 'anleitung'],
			'en' => ['manual', 'manuals', 'user guide', 'user guides', 'operating instructions'],
			'find' => ['de' => 'bedienungsanleitung|benutzerhandbuch|handbuch|gebrauchsanweisung|betriebsanleitung|installationsanleitung|montageanleitung',
				'en' => 'user manual|user guide|owner.s manual|instruction manual|operating instructions|instructions for use|installation guide|installation manual|assembly instructions|quick start guide|manual']],
		// the last choice, by its greeting (GREETING), never by a pattern
		'letter' => ['label' => 'Letter', 'w' => [0, 0], 'de' => ['brief', 'briefe'], 'en' => ['letter', 'letters'], 'find' => []],
	];

	/** A letter: how it begins or ends. */
	public const GREETING = ['de' => 'sehr geehrte|sehr geehrter|mit freundlichen grüßen|mit freundlichem gruß',
		'en' => 'dear sir|dear sirs|dear madam|dear mr|dear mrs|dear ms|dear dr|to whom it may concern|yours sincerely|yours faithfully|yours truly|sincerely yours'];

	/** An invoice shows its money. */
	public const MONEY = ['de' => 'mwst|ust|umsatzsteuer|mehrwertsteuer|netto|brutto|gesamtbetrag|endbetrag|zu zahlen|summe',
		'en' => 'vat|sales tax|gst|net|gross|total|subtotal|amount due|balance due|amount payable'];

	/** A bank's statement by its heading (Slots::isStatement(), 1.3.6.29): the word heads it and goes on like one ("Kontoauszug vom", "5/2026") … */
	public const STATEMENT = ['de' => 'kontoausz[uü]ge?|sparkonto ?-? ?auszug|depotauszug', 'en' => 'account statement|bank statement|statement of account'];
	public const STATEMENT_OF = ['de' => 'vom|per|zum|für|nr', 'en' => 'from|for|no|number|date|period'];
	/** … not where a sentence speaks of one ("der Kontoauszug vom 3. Mai gilt als Beleg"); any other word in small letters before it says so, too. */
	public const STATEMENT_SAID = ['de' => 'der|den|dem|des|ein|einen|einem|kein|keinen|beim|mit|als|per|laut|siehe|bitte|und|oder', 'en' => 'the|a|an|any|this|that|by|see|please|and|or'];
	/** A statement without a readable heading: a balance and the head of its list of bookings. */
	public const BALANCE = ['de' => '(?:alte[rs]?|neue[rs]?) ?(?:konto)?(?:saldo|stand|guthaben)', 'en' => '(?:opening|closing|beginning|ending) balance'];
	public const BOOKED = ['de' => 'valuta|wertstellung|buchungstag|zu ihren (?:lasten|gunsten)', 'en' => 'value date|money (?:in|out)|paid (?:in|out)'];
	/** What a booking on a statement says: the numbers behind it are somebody else's. */
	public const BOOKING = ['de' => 'dauerauftrag|lastschrift|überweisung|gutschrift|verwendungszweck|kundenreferenz|gläubiger|mandat|mand-id',
		'en' => 'end-to-end|direct debit|standing order|bank transfer', 'any' => 'sepa'];

	/** A boarding pass names one of these. */
	public const SEAT = ['de' => 'sitzplatz|sitz|flug|flugsteig', 'en' => 'gate|seat|flight'];

	/** Kinds of numbers: the label Fundus writes, the words that name it in a document. */
	public const NUMBERS = [
		'order' => ['de' => ['Bestellnr.', 'bestellnummer|bestell-?nr\\.?|bestellung nr\\.?'], 'en' => ['Order no.', 'order (?:number|no\\.?|id)|order#|purchase order(?: (?:number|no\\.?))?']],
		'job' => ['de' => ['Auftragsnr.', 'auftragsnummer|auftrags-?nr\\.?'], 'en' => ['Job no.', '(?:job|work order) (?:number|no\\.?)']],
		'invoice' => ['de' => ['Rechnungsnr.', 'rechnungsnummer|rechnungs-?nr\\.?|rechnung nr\\.?'], 'en' => ['Invoice no.', 'invoice (?:number|no\\.?|id)|invoice#']],
		'receipt' => ['de' => ['Belegnr.', 'belegnummer|beleg-?nr\\.?|dokument-?nr\\.?|dokumentnummer|quittungsnummer'], 'en' => ['Receipt no.', '(?:receipt|document) (?:number|no\\.?)']],
		'offer' => ['de' => ['Angebotsnr.', 'angebotsnummer|angebots-?nr\\.?|angebot nr\\.?'], 'en' => ['Quote no.', '(?:quotation|quote|estimate|offer) (?:number|no\\.?)']],
		'contract' => ['de' => ['Vertragsnr.', 'vertragsnummer|vertrags-?nr\\.?'], 'en' => ['Contract no.', '(?:contract|agreement) (?:number|no\\.?)']],
		'policy' => ['de' => ['Policennr.', 'versicherungsscheinnummer|versicherungsschein-?nr\\.?|policennummer|policen-?nr\\.?|police nr\\.?|versicherungsnummer'], 'en' => ['Policy no.', '(?:policy|insurance) (?:number|no\\.?)']],
		'file' => ['de' => ['Az.', 'aktenzeichen|geschäftszeichen|az\\.'], 'en' => ['Ref.', '(?:case|file|reference) (?:number|no\\.?)|(?:our |your )?ref\\.?|(?:our|your) reference']],
		'tax' => ['de' => ['Steuernr.', 'steuernummer|steuer-?nr\\.?'], 'en' => ['Tax ref.', 'tax (?:reference|number|id)|taxpayer reference|taxpayer identification number|tax identification number|unique taxpayer reference|utr']],
	];

	/** The word before such a number in a subject, for the types that get one. */
	public const TYPE_NAMES = [
		'invoice' => ['de' => 'Rechnung', 'en' => 'Invoice'], 'reminder' => ['de' => 'Mahnung', 'en' => 'Payment reminder'],
		'delivery' => ['de' => 'Lieferschein', 'en' => 'Delivery note'], 'offer' => ['de' => 'Angebot', 'en' => 'Offer'],
		'contract' => ['de' => 'Vertrag', 'en' => 'Contract'], 'insurance' => ['de' => 'Versicherung', 'en' => 'Insurance'],
		'notice' => ['de' => 'Bescheid', 'en' => 'Official notice'],
	];

	/** Words that head a document before the sender's name ("Rechnung Apple Distribution …") – no part of the name. */
	public const BEFORE_SENDER = [
		'de' => ['rechnung', 'rechnungen', 'quittung', 'gutschrift', 'angebot', 'mahnung', 'zahlungserinnerung', 'lieferschein', 'kontoauszug', 'bescheid', 'rechnungsnummer',
			'kopie', 'duplikat', 'beleg', 'auftragsbestätigung', 'bestellbestätigung'],
		'en' => ['invoice', 'invoices', 'receipt', 'credit', 'note', 'quotation', 'quote', 'estimate', 'reminder', 'delivery', 'statement', 'notice', 'order', 'confirmation', 'payslip', 'copy', 'original', 'duplicate'],
	];

	/** Words that are no part of a company's short name ("Apple Distribution International Ltd." → "Apple"). */
	public const NOT_IN_NAME = ['de' => ['deutschland', 'vertriebs', 'vertrieb', 'handels', 'gruppe', 'und', 'die', 'der', 'firma', 'fa.'],
		'en' => ['distribution', 'international', 'germany', 'europe', 'european', 'holding', 'services', 'service', 'operations', 'sales', 'online', 'direct', 'group', 'and', '&',
			'co', 'co.', 'the', 'company']];

	/** A company's name does not begin with these. */
	public const NO_NAME = ['de' => 'sehr|ihre?|unser|bitte|die|der|das|von|für|mit|auf|an', 'en' => 'dear|your|our|please|this|from|for|with|to|by|at'];

	/** "Betreff: …" */
	public const SUBJECT = ['de' => 'betreff|betr\.|gegenstand|thema', 'en' => 'subject|re|regarding|concerning'];

	/** A line with one of these is a letterhead's: no subject. */
	public const NO_SUBJECT = ['de' => 'telefon|iban|bic|ust-?id|steuer-?nr', 'en' => 'tel|fax|phone|telephone|sort code|account no|vat no|vat reg|vat number|routing number'];

	/** After the type's word these go on with a sentence: no heading. */
	public const SENTENCE = ['de' => 'oder|und|zu|zur|zum|an|bei|mit|ist|wird|wurde|werden|sind|war|haben|hat|kann|können|bitte',
		'en' => 'or|and|to|is|are|was|were|will|has|have|can|may|must|please|for|of|at|by|with|you|we'];

	/** "Invoice date: …": a field, no heading. German writes it as one word ("Rechnungsdatum"), which the type's word does not match. */
	public const FIELD = ['de' => 'datum|betrag', 'en' => 'number|no\.?|id|date|amount|total|address|period|status|terms'];

	/** Words of 4 letters and more that say nothing in a heading. */
	public const FILLER = ['de' => ['zwischen', 'über', 'ueber', 'gegen', 'durch', 'nach', 'unter', 'ihre', 'ihren', 'ihrer', 'unsere', 'unser', 'diese', 'dieser', 'eine', 'einer', 'kopie', 'seite'],
		'en' => ['between', 'about', 'against', 'through', 'after', 'under', 'from', 'with', 'your', 'ours', 'this', 'these', 'copy', 'original', 'page']];

	/** What follows a heading on the same line: the next block of the letterhead. */
	public const NEXT_BLOCK = ['de' => 'Firma|Herrn|Seite\s+\d|Tel\.|Telefon|Kundennummer|Kunden-Nr\.?', 'en' => 'Page\s+\d|Phone|Telephone|Customer (?:number|no\.?)|Account (?:number|no\.?)|Bill to|Ship to'];

	/** A period that ends a heading ("vom … bis 31.12.2024", "from … to 31 December 2024"). */
	public const PERIOD = ['de' => '\bbis\s+\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}\b)',
		'en' => '\b(?:to|until|through)\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+\p{L}{3,9},?\s+\d{4}|\p{L}{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})'];

	/** Legal forms behind a company's name. */
	public const FORMS = ['de' => 'GmbH(?:\s*&\s*Co\.?\s*KG)?|AG|SE|KGaA|KG|OHG|GbR|e\.\s?V\.|mbH|UG',
		'en' => 'Ltd\.?|Limited|Inc\.?|Incorporated|LLC|LLP|Corp\.?|Corporation|plc|PLC|N\.A\.', 'any' => 'S\.A\.|S\.à\s?r\.l\.|SARL|B\.V\.|N\.V\.|S\.p\.A\.|AB|A\/S|AS'];

	/** Persons (Names, 1.3.6.32): forms of address, titles, … */
	public const ADDRESSED = ['de' => 'herrn?|frau|eheleute|familie', 'en' => 'mrs?|ms'];
	public const TITLES = ['de' => 'Prof|Dr|Dipl|Mag', 'en' => 'Sir|Dame'];
	/** … words no person's name has in it, … */
	public const NO_PERSON = ['de' => '\p{L}*bank|\p{L}*kasse|\p{L}*versicherung\p{L}*|straße|str|\p{L}*straße|\p{L}*strasse|postfach|filiale|team|abteilung|konto\p{L}*|depot\p{L}*|rechnung\p{L}*|seite|datum|telefon|damen|herren|firma|praxis|finanzamt|\p{L}*amt|stadt|\p{L}*verein|hausverwaltung|verlag|redaktion|vertrieb|kundendienst',
		'en' => 'gmbh|ag|kg|se|ltd|inc|llc|\p{L}*service|support|sales|office|shop|store|newsletter|news|info|company|limited'];
	/** … what a letter ends with, above its signature, … */
	public const CLOSING = ['de' => 'mit (?:freundliche[mn]|besten|herzlichen|vielen) gr(?:ü|ue)(?:ß|ss)(?:en)?|(?:freundliche|viele|beste|herzliche|liebe) gr(?:ü|ue)(?:ß|ss)e|hochachtungsvoll',
		'en' => 'yours (?:sincerely|faithfully|truly)|sincerely|(?:kind|best) regards|with kind regards'];
	/** … and streets, with the number behind them. */
	public const STREETS = ['de' => 'str|straße|strasse|weg|platz|allee|gasse|ring|damm|ufer|chaussee', 'en' => 'street|road|lane|avenue|drive'];

	/** Web addresses' endings a sender is known by. */
	public const DOMAINS = ['de' => 'de|at|ch|li', 'en' => 'co\.uk|org\.uk|gov\.uk|ac\.uk|uk|com\.au|gov\.au|co\.nz|ie|us|ca|gov|edu', 'any' => 'com|eu|net|org|fr|it|nl|io|lu|be'];

	/** All languages of an entry as one alternation. */
	public static function any(array $entry): string {
		return implode('|', array_filter([$entry['de'] ?? '', $entry['en'] ?? '', $entry['any'] ?? '']));
	}

	/** Where things stand on a letter or statement (PaperRoles, 1.3.6.36): "Company" above a name in the address field, … */
	public const TO_FIRM = ['de' => 'firma|fa\.|an', 'en' => 'messrs|to'];
	/** … what is not the recipient, … */
	public const CARE_OF = ['de' => 'c ?/ ?o|clo |c/0|z\. ?hd|zu händen|zuhd', 'en' => 'attn|attention|care of'];
	public const PO_BOX = ['de' => 'postfach|post[fi]iach', 'en' => 'p\.? ?o\.? box'];
	/** … labels on forms, … */
	public const HOLDER = ['de' => 'kontoinhaber|karteninhaber', 'en' => 'account holder|card ?holder'];
	/** … of a securities account: whose it is, but the paper is no statement for it (PaperRoles, rule 1) */
	public const DEPOT_HOLDER = ['de' => 'depotinhaber(?:in)?|depotkunde', 'en' => 'custody account holder|securities account holder'];
	public const PATIENT = ['de' => 'patient(?:in)?|versicherte[rn]?', 'en' => 'insured person|patient name'];
	public const CARD = ['de' => 'kreditkarte|kartennummer|karten-nr\.?', 'en' => 'credit card|card number|card no\.?'];
	public const ACCOUNT_NO = ['de' => 'konto[ -]?n(?:umme)?r\.?|kontonummer|gesch(?:ä|ae)ftskto\.?|kto\.?(?:[ -]?nr\.?)?', 'en' => 'account (?:number|no\.?)'];
	public const BANK_CODE = ['de' => 'bankleitzahl|blz', 'en' => 'bank code|bank cod'];
	/** … and the head of the list of bookings. */
	public const TABLE = ['de' => 'buchungs?(?:tag|datum)?|buchdatum|datum|valuta', 'en' => 'date|posted'];

	/** All languages of an entry as one list. @return list<string> */
	public static function all(array $entry): array {
		return array_merge($entry['de'], $entry['en']);
	}
}
