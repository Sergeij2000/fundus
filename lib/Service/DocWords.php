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
 *  7. TO BE SEEN AND CHANGED (1.3.6.49, Jo: "internal definitions are always bad, for nobody can check which there are, and wrong or missing ones can never be
 *     put right without building the app anew"). What stands in LISTS is shown in the administration settings under "Document recognition"; words can be added and
 *     switched off there (WordLists). So: nobody reads LISTS itself but of(), words() and WordLists. A new built-in word goes into LISTS, and into SINCE with its version.
 *     The other constants here follow with the next versions; what is no word but a form – an IBAN, a date – is told in GROUPS.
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

	public const TITLES = ['de' => 'Prof|Dr|Dipl|Mag', 'en' => 'Sir|Dame'];
	/** … words no person's name has in it, … */
	public const NO_PERSON = ['de' => '\p{L}*bank|\p{L}*kasse|\p{L}*versicherung\p{L}*|straße|str|\p{L}*straße|\p{L}*strasse|postfach|filiale|team|abteilung|konto\p{L}*|depot\p{L}*|rechnung\p{L}*|seite|datum|telefon|damen|herren|firma|praxis|finanzamt|\p{L}*amt|stadt|\p{L}*verein|hausverwaltung|verlag|redaktion|vertrieb|kundendienst',
		'en' => 'gmbh|ag|kg|se|ltd|inc|llc|\p{L}*service|support|sales|office|shop|store|newsletter|news|info|company|limited'];
	/** … and streets, with the number behind them. */
	public const STREETS = ['de' => 'str|straße|strasse|weg|platz|allee|gasse|ring|damm|ufer|chaussee', 'en' => 'street|road|lane|avenue|drive'];

	/**
	 * The lists that are shown and can be changed (rule 7). List => group: where it stands; title, hint: what it is for, English source; de, en, any: the words.
	 * A word is written as it is shown and looked for just so, a "*" at its end or beginning standing for any letters; where a paper may write it in several
	 * ways, the pattern follows as its value ('/' as '\/'). Capitals count only in a list with 'case'.
	 */
	public const LISTS = [
		// ---- for whom
		'holder' => ['group' => 'to', 'title' => 'Stands before the name', 'hint' => 'Counts only where no address field was found.',
			'de' => ['Kontoinhaber', 'Karteninhaber', 'Depotinhaber', 'Depotinhaberin', 'Depotkunde'],
			'en' => ['Account holder', 'Card holder' => 'card ?holder', 'Custody account holder', 'Securities account holder']],
		'patient' => ['group' => 'to', 'title' => 'Patient', 'hint' => 'On letters from doctors to other doctors this name goes first, if Fundus knows it already.',
			'de' => ['Patient', 'Patientin', 'Versicherte', 'Versicherter', 'Versicherten'], 'en' => ['Patient name', 'Insured person']],
		'mr' => ['group' => 'to', 'title' => 'Form of address', 'hint' => 'What follows is a person.', 'de' => ['Herr', 'Herrn', 'Frau', 'Eheleute', 'Familie'], 'en' => ['Mr', 'Mrs', 'Ms']],
		'firm' => ['group' => 'to', 'title' => 'Before a company in the address', 'hint' => 'No part of the name.', 'de' => ['Firma', 'Fa.', 'An'], 'en' => ['Messrs', 'To']],
		'careof' => ['group' => 'to', 'title' => 'Addition in the address', 'hint' => 'This line is not the recipient.',
			'de' => ['c/o' => 'c ?\/ ?o|clo |c\/0', 'z. Hd.' => 'z\. ?hd|zuhd', 'zu Händen'], 'en' => ['attn', 'attention', 'care of']],
		'pobox' => ['group' => 'to', 'title' => 'PO box', 'hint' => 'This line belongs to the address and is no name.', 'de' => ['Postfach' => 'postfach|post[fi]iach'], 'en' => ['P.O. box' => 'p\.? ?o\.? box']],
		// ---- from whom
		'forms' => ['group' => 'from', 'title' => 'Legal forms', 'hint' => 'Tell a company by its name. Capital and small letters count here.', 'case' => true,
			'de' => ['GmbH & Co. KG' => 'GmbH\s*&\s*Co\.?\s*KG', 'GmbH', 'AG', 'SE', 'KGaA', 'KG', 'OHG', 'GbR', 'e. V.' => 'e\.\s?V\.', 'mbH', 'UG'],
			'en' => ['Ltd.' => 'Ltd\.?', 'Limited', 'Inc.' => 'Inc\.?', 'Incorporated', 'LLC', 'LLP', 'Corp.' => 'Corp\.?', 'Corporation', 'plc' => 'plc|PLC', 'N.A.'],
			'any' => ['S.A.', 'S.à r.l.' => 'S\.à\s?r\.l\.', 'SARL', 'B.V.', 'N.V.', 'S.p.A.', 'AB', 'A/S', 'AS']],
		'practice' => ['group' => 'from', 'title' => 'Practice and hospital', 'hint' => 'Tell a doctor, a practice or a hospital by its name.',
			'de' => ['Dr.' => 'dr\.?', 'Praxis', 'Zahnarzt*', 'Arzt*', '*ärzt*', '*klinik*', 'Krankenhaus', 'Labor', 'MVZ'], 'en' => ['Hospital', 'Clinic', 'Doctor', 'Dentist']],
		'nofirm' => ['group' => 'from', 'title' => 'Never the beginning of a company', 'hint' => 'A line beginning like this is a sentence.',
			'de' => ['sehr', 'Ihr', 'Ihre', 'unser', 'bitte', 'die', 'der', 'das', 'von', 'für', 'mit', 'auf', 'an'], 'en' => ['dear', 'your', 'our', 'please', 'this', 'from', 'for', 'with', 'to', 'by', 'at']],
		'before' => ['group' => 'from', 'title' => 'Before the sender’s name', 'hint' => 'Heads the document and is no part of the name: “Invoice Sample Ltd”.',
			'de' => ['Rechnung', 'Rechnungen', 'Quittung', 'Gutschrift', 'Angebot', 'Mahnung', 'Zahlungserinnerung', 'Lieferschein', 'Kontoauszug', 'Bescheid', 'Rechnungsnummer',
				'Kopie', 'Duplikat', 'Beleg', 'Auftragsbestätigung', 'Bestellbestätigung'],
			'en' => ['Invoice', 'Invoices', 'Receipt', 'Credit', 'Note', 'Quotation', 'Quote', 'Estimate', 'Reminder', 'Delivery', 'Statement', 'Notice', 'Order', 'Confirmation', 'Payslip', 'Copy', 'Original', 'Duplicate']],
		'short' => ['group' => 'from', 'title' => 'Left out of a company’s name', 'hint' => 'So that “Sample Distribution International Ltd.” is called “Sample”.',
			'de' => ['Deutschland', 'Vertriebs', 'Vertrieb', 'Handels', 'Gruppe', 'und', 'die', 'der', 'Firma', 'Fa.'],
			'en' => ['Distribution', 'International', 'Germany', 'Europe', 'European', 'Holding', 'Services', 'Service', 'Operations', 'Sales', 'Online', 'Direct', 'Group', 'and', '&', 'Co', 'Co.', 'the', 'Company']],
		'closing' => ['group' => 'from', 'title' => 'End of a letter', 'hint' => 'Below it stands who signed.',
			'de' => ['Mit freundlichen Grüßen' => 'mit (?:freundliche[mn]|besten|herzlichen|vielen) gr(?:ü|ue)(?:ß|ss)(?:en)?', 'Freundliche Grüße' => '(?:freundliche|viele|beste|herzliche|liebe) gr(?:ü|ue)(?:ß|ss)e', 'Hochachtungsvoll'],
			'en' => ['Yours sincerely' => 'yours sincerely|sincerely', 'Yours faithfully', 'Yours truly', 'Kind regards', 'Best regards', 'With kind regards']],
		'domains' => ['group' => 'from', 'title' => 'Endings of web addresses', 'hint' => 'By “www.sample.com” Fundus knows a sender without a legal form.',
			'de' => ['de', 'at', 'ch', 'li'], 'en' => ['co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'uk', 'com.au', 'gov.au', 'co.nz', 'ie', 'us', 'ca', 'gov', 'edu'],
			'any' => ['com', 'eu', 'net', 'org', 'fr', 'it', 'nl', 'io', 'lu', 'be']],
		// ---- account and bank
		'accountno' => ['group' => 'account', 'title' => 'Before the account number', 'hint' => 'The number behind it is the account.',
			'de' => ['Kontonummer', 'Konto-Nr.' => 'konto[ -]?n(?:umme)?r\.?', 'Kto.' => 'kto\.?(?:[ -]?nr\.?)?', 'Geschäftskto.' => 'gesch(?:ä|ae)ftskto\.?'], 'en' => ['Account number', 'Account no.' => 'account no\.?']],
		'bankcode' => ['group' => 'account', 'title' => 'Before the bank code', 'hint' => 'The surest sign for the bank.', 'de' => ['Bankleitzahl', 'BLZ'], 'en' => ['Bank code' => 'bank cod(?:e)?']],
		'card' => ['group' => 'account', 'title' => 'Credit card', 'hint' => 'The number behind it is that of the card.',
			'de' => ['Kreditkarte', 'Kartennummer', 'Karten-Nr.' => 'karten-nr\.?'], 'en' => ['Credit card', 'Card number', 'Card no.' => 'card no\.?']],
		'banks' => ['group' => 'account', 'title' => 'Names of banks', 'hint' => 'Whoever is called so is a bank. By the bank code Fundus knows it anyway.',
			'de' => ['Bank' => 'bank(?!\p{L}{4})', 'Sparkasse', 'Kreditinstitut'], 'en' => ['Credit union', 'Building society'],
			'any' => ['Banca, Banco' => '(?<!\p{L})banc[ao](?!\p{L})', 'Banque' => '(?<!\p{L})banque(?!\p{L})', 'Banka' => '(?<!\p{L})banka(?!\p{L})', 'Caixa, Caja' => '(?<!\p{L})(?:caixa|caja)(?!\p{L})',
				'Crédit Agricole, Mutuel, Lyonnais, Suisse' => '(?<!\p{L})cr[ée]dit (?:agricole|mutuel|lyonnais|suisse)(?!\p{L})']],
		'statement' => ['group' => 'account', 'title' => 'Heading of a bank statement', 'hint' => 'Makes a document a statement if one of the next words or a number follows.',
			'de' => ['Kontoauszug' => 'kontoausz[uü]ge?', 'Sparkonto-Auszug' => 'sparkonto ?-? ?auszug', 'Depotauszug'], 'en' => ['Account statement', 'Bank statement', 'Statement of account']],
		'statementof' => ['group' => 'account', 'title' => 'Follows the heading', 'hint' => '“Statement from …”', 'de' => ['vom', 'per', 'zum', 'für', 'Nr'], 'en' => ['from', 'for', 'no', 'number', 'date', 'period']],
		'statementsaid' => ['group' => 'account', 'title' => 'Only mentioned', 'hint' => 'With one of these words before it, a statement is only mentioned: “see the statement from …”.',
			'de' => ['der', 'den', 'dem', 'des', 'ein', 'einen', 'einem', 'kein', 'keinen', 'beim', 'mit', 'als', 'per', 'laut', 'siehe', 'bitte', 'und', 'oder'], 'en' => ['the', 'a', 'an', 'any', 'this', 'that', 'by', 'see', 'please', 'and', 'or']],
		'balance' => ['group' => 'account', 'title' => 'Balance', 'hint' => 'A statement without a readable heading has a balance and a list of bookings.',
			'de' => ['Alter Saldo, neuer Kontostand' => '(?:alte[rs]?|neue[rs]?) ?(?:konto)?(?:saldo|stand|guthaben)'], 'en' => ['Opening balance', 'Closing balance', 'Beginning balance', 'Ending balance']],
		'booked' => ['group' => 'account', 'title' => 'List of bookings', 'hint' => 'Needed beside the balance.',
			'de' => ['Valuta', 'Wertstellung', 'Buchungstag', 'zu Ihren Lasten', 'zu Ihren Gunsten'], 'en' => ['Value date', 'Money in', 'Money out', 'Paid in', 'Paid out']],
		'booking' => ['group' => 'account', 'title' => 'In a booking', 'hint' => 'Account numbers behind these belong to somebody else.',
			'de' => ['Dauerauftrag', 'Lastschrift', 'Überweisung', 'Gutschrift', 'Verwendungszweck', 'Kundenreferenz', 'Gläubiger', 'Mandat', 'Mand-ID'],
			'en' => ['End-to-end', 'Direct debit', 'Standing order', 'Bank transfer'], 'any' => ['SEPA']],
		'table' => ['group' => 'account', 'title' => 'Head of the list of bookings', 'hint' => 'From here on nothing says whose statement it is.',
			'de' => ['Buchungstag' => 'buchungs?tag', 'Buchungsdatum' => 'buchungs?datum', 'Buchung' => 'buchungs?', 'Buchdatum', 'Datum', 'Valuta'], 'en' => ['Date', 'Posted']],
	];
	/** The groups, in their order: name, what is in it, and what Fundus knows without words (rule 7). */
	public const GROUPS = [
		'to' => ['Recipient', 'for whom a document is', 'First of all Fundus reads the recipient in the address field, by its place on the sheet.'],
		'from' => ['Sender', 'from whom it comes', 'First of all Fundus reads the sender in the line above the address, then in the letterhead and at the foot of the page, by its place on the sheet.'],
		'account' => ['Account and bank', 'account number, bank statement, bookings', 'IBAN and BIC Fundus knows by their form, the bank by its directory of bank codes.'],
	];
	/** Words that joined after 1.3.6.44, with the version: marked as new until the next update. */
	public const SINCE = ['holder' => ['Depotinhaber' => '1.3.6.45', 'Depotinhaberin' => '1.3.6.45', 'Depotkunde' => '1.3.6.45', 'Custody account holder' => '1.3.6.45', 'Securities account holder' => '1.3.6.45']];
	/** Whoever is printed as this holds a bank account or a card: such a paper is a statement (PaperRoles, rule 1). A securities account's is not. */
	public const OF_ACCOUNT = ['Kontoinhaber', 'Karteninhaber', 'Account holder', 'Card holder'];

	/** @var ?array<string,array{add?:array<string,list<string>>,off?:list<string>}> what the administrator changed (WordLists); read once per process */
	private static ?array $own = null;
	/** @var array<string,string> patterns already put together */
	private static array $made = [];

	/** What the administrator changed. $set: another one from now on (saved a moment ago, tests). */
	public static function own(?array $set = null): array {
		if ($set !== null) {
			self::$own = $set;
			self::$made = [];
		}
		if (self::$own === null) {
			try {
				self::$own = json_decode(\OCP\Server::get(\OCP\IConfig::class)->getAppValue('fundus', 'doc_words', ''), true) ?: [];
			} catch (\Throwable $e) {
				self::$own = [];   // without Nextcloud (tests)
			}
		}
		return self::$own;
	}

	/** Changes when a word was added or switched off: part of what an entry was recognised by (IndexStore::classRule()). '' as delivered. */
	public static function mark(): string {
		return self::own() === [] ? '' : '-w' . substr(md5((string)json_encode(self::own())), 0, 8);
	}

	/** The words of a list as they are shown, built-in and own, without those switched off: shown => pattern. @return array<string,string> */
	private static function active(string $list): array {
		$own = self::own()[$list] ?? [];
		$case = !empty(self::LISTS[$list]['case']);
		$out = [];
		foreach (['de', 'en', 'any'] as $l) {
			foreach (self::LISTS[$list][$l] ?? [] as $k => $v) {
				$w = is_int($k) ? $v : $k;
				if (!in_array($w, $own['off'] ?? [], true)) {
					$out[$w] = is_int($k) ? self::pattern($v, $case) : $v;
				}
			}
			foreach ($own['add'][$l] ?? [] as $w) {
				$out[$w] = self::pattern($w, $case);
			}
		}
		return $out;
	}

	private static function pattern(string $w, bool $case): string {
		return str_replace('\*', '\p{L}*', preg_quote($case ? $w : mb_strtolower($w, 'UTF-8'), '/'));
	}

	/** A list as one alternation, the longest first; none left: nothing matches. $only: just these of its built-in words. */
	public static function of(string $list, array $only = []): string {
		return self::$made[$list . '|' . implode('|', $only)] ??= (function () use ($list, $only): string {
			$words = $only === [] ? self::active($list) : array_intersect_key(self::active($list), array_flip($only));
			uksort($words, fn ($a, $b) => mb_strlen((string)$b, 'UTF-8') <=> mb_strlen((string)$a, 'UTF-8'));
			return $words === [] ? '(?!)' : implode('|', $words);
		})();
	}

	/** A list as plain words in small letters. @return list<string> */
	public static function words(string $list): array {
		return array_map(fn ($w) => mb_strtolower((string)$w, 'UTF-8'), array_keys(self::active($list)));
	}

	/** All languages of an entry as one alternation. */
	public static function any(array $entry): string {
		return implode('|', array_filter([$entry['de'] ?? '', $entry['en'] ?? '', $entry['any'] ?? '']));
	}

	/** All languages of an entry as one list. @return list<string> */
	public static function all(array $entry): array {
		return array_merge($entry['de'], $entry['en']);
	}
}
