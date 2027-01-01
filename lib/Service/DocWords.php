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
 *  4. A word of a kind counts as a heading or a field (PaperKind). So such words must say it by
 *     themselves – "late fee", "past due" and "net pay" stand in ordinary invoices and contracts and are not here.
 *  5. A word of the administrator's own decides alone: whoever adds one to a kind has seen a paper that was not recognised (1.3.6.50).
 *  6. Changed here: raise DocTypes::RULE, then every entry is recognised anew in the background.
 *  7. TO BE SEEN AND CHANGED (1.3.6.49, Jo: "internal definitions are always bad, for nobody can check which there are, and wrong or missing ones can never be
 *     put right without building the app anew"). What stands in LISTS is shown in the administration settings under "Document recognition"; words can be added and
 *     switched off there (WordLists). So: nobody reads LISTS itself but of(), words() and WordLists. A new built-in word goes into LISTS, and into SINCE with its version.
 *     What is no word but a form – an IBAN, a date – is told in GROUPS. Since 1.3.6.50 nothing else is left here: kinds of document, names of persons, subject, date
 *     and numbers stand in LISTS, too. TYPES holds names, NUMBER_NAMES and TYPE_NAMES what Fundus writes itself.
 */
final class DocWords {
	/**
	 * The kinds of document: label (English source, translated by the app). How one is told: PaperKind, by the words in 'kind_…' of LISTS. The order decides a tie.
	 * What names a kind in a search and heads a subject line stands in 'say_…'.
	 */
	public const TYPES = [
		'reminder' => ['label' => 'Payment reminder'],
		'invoice' => ['label' => 'Invoice'],
		'offer' => ['label' => 'Offer'],
		'payslip' => ['label' => 'Payslip'],
		'statement' => ['label' => 'Bank statement'],
		'payment' => ['label' => 'Payment order'],
		'securities' => ['label' => 'Securities'],
		'boarding' => ['label' => 'Boarding pass'],
		'flight' => ['label' => 'Flight documents'],
		'travel' => ['label' => 'Travel documents'],
		'lab' => ['label' => 'Lab report'],
		'medical' => ['label' => "Doctor's letter"],
		'insurance' => ['label' => 'Insurance'],
		'contract' => ['label' => 'Contract'],
		'notice' => ['label' => 'Official notice'],
		'delivery' => ['label' => 'Delivery note'],
		// property management (1.2.6.38, Jo)
		'budget' => ['label' => 'Budget plan'],
		'settlement' => ['label' => 'Statement of charges'],
		'minutes' => ['label' => 'Minutes'],
		'invitation' => ['label' => 'Invitation'],
		'manual' => ['label' => 'Manual'],
		// the last choice, by its greeting
		'letter' => ['label' => 'Letter'],
	];

	/** What Fundus writes itself before a number in a subject, by the paper's language, and … */
	public const NUMBER_NAMES = [
		'order' => ['de' => 'Bestellnr.', 'en' => 'Order no.'], 'job' => ['de' => 'Auftragsnr.', 'en' => 'Job no.'], 'invoice' => ['de' => 'Rechnungsnr.', 'en' => 'Invoice no.'],
		'receipt' => ['de' => 'Belegnr.', 'en' => 'Receipt no.'], 'offer' => ['de' => 'Angebotsnr.', 'en' => 'Quote no.'], 'contract' => ['de' => 'Vertragsnr.', 'en' => 'Contract no.'],
		'policy' => ['de' => 'Policennr.', 'en' => 'Policy no.'], 'file' => ['de' => 'Az.', 'en' => 'Ref.'], 'tax' => ['de' => 'Steuernr.', 'en' => 'Tax ref.'],
	];

	/** … the word before such a number in a subject, for the types that get one. */
	public const TYPE_NAMES = [
		'invoice' => ['de' => 'Rechnung', 'en' => 'Invoice'], 'reminder' => ['de' => 'Mahnung', 'en' => 'Payment reminder'],
		'delivery' => ['de' => 'Lieferschein', 'en' => 'Delivery note'], 'offer' => ['de' => 'Angebot', 'en' => 'Offer'],
		'contract' => ['de' => 'Vertrag', 'en' => 'Contract'], 'insurance' => ['de' => 'Versicherung', 'en' => 'Insurance'],
		'notice' => ['de' => 'Bescheid', 'en' => 'Official notice'],
	];

	/**
	 * The lists that are shown and can be changed (rule 7). List => group: where it stands; title, hint: what it is for, English source; de, en, any: the words.
	 * A word is written as it is shown and looked for just so, a "*" at its end or beginning standing for any letters; where a paper may write it in several
	 * ways, the pattern follows as its value ('/' as '\/'). Capitals count only in a list with 'case'; one with 'names' is shown with a capital at the beginning.
	 */
	public const LISTS = [
		// ---- for whom
		'holder' => ['group' => 'to', 'title' => 'Stands before the name', 'hint' => 'Counts only where no address field was found.',
			'de' => ['Kontoinhaber', 'Karteninhaber', 'Depotinhaber', 'Depotinhaberin', 'Depotkunde'],
			'en' => ['Account holder', 'Card holder' => 'card ?holder', 'Custody account holder', 'Securities account holder']],
		'patient' => ['group' => 'to', 'title' => 'Patient', 'hint' => 'On letters from doctors to other doctors this name goes first, if Fundus knows it already.',
			'de' => ['Patient', 'Patientin', 'Versicherte', 'Versicherter', 'Versicherten'], 'en' => ['Patient name', 'Insured person']],
		'mr' => ['group' => 'to', 'title' => 'Form of address', 'hint' => 'What follows is a person.', 'de' => ['Herr', 'Herrn', 'Hern', 'Frau', 'Fau', 'Eheleute', 'Familie'], 'en' => ['Mr', 'Mrs', 'Ms']],
		'firm' => ['group' => 'to', 'title' => 'Before a company in the address', 'hint' => 'No part of the name.', 'de' => ['Firma', 'Fa.', 'An'], 'en' => ['Messrs', 'To']],
		'tolabel' => ['group' => 'to', 'title' => 'Alone above the address', 'hint' => 'The address below it is the recipient’s, wherever it stands on the page.',
			'de' => ['Empfänger', 'Rechnungsempfänger', 'Rechnungsadresse', 'Rechnungsanschrift', 'Rechnung an'], 'en' => ['Recipient', 'Bill to', 'Billed to', 'Invoice to', 'Billing address']],
		'careof' => ['group' => 'to', 'title' => 'Addition in the address', 'hint' => 'This line is not the recipient.',
			'de' => ['c/o' => 'c ?\/ ?o|clo |c\/0', 'z. Hd.' => 'z\. ?hd|zuhd', 'zu Händen'], 'en' => ['attn', 'attention', 'care of']],
		'community' => ['group' => 'to', 'title' => 'Owners’ community', 'hint' => 'Called by its street: “WEG Sample Street 18” is a recipient, not an address. Invoices to it lie where statements of charges are filed, never among your purchase receipts. Capital and small letters count here.', 'case' => true,
			'de' => ['WEG', 'Wohnungseigentümergemeinschaft', 'Wohnungseigentumsgemeinschaft', 'Eigentümergemeinschaft'],
			'en' => ['Homeowners Association', 'Owners Association', 'Residents Association', 'HOA', 'Body Corporate']],
		'notto' => ['group' => 'to', 'title' => 'No name in the address', 'hint' => 'A line in the address field beginning like this is passed over.',
			'de' => ['Bei Umzug', 'Wenn unzustellbar', 'Versicherungsnehmer', 'Versicherungsnehmerin', 'vertreten durch', 'Sachbearbeiter', 'Sachbearbeiterin', 'Persönlich', 'Vertraulich', 'Einschreiben', 'Eigentümer'],
			'en' => ['If undelivered', 'Policyholder', 'represented by', 'Personal', 'Confidential', 'Registered mail']],
		'pobox' => ['group' => 'to', 'title' => 'PO box', 'hint' => 'This line belongs to the address and is no name.', 'de' => ['Postfach' => 'postfach|post[fi]iach'], 'en' => ['P.O. box' => 'p\.? ?o\.? box']],
		// ---- from whom
		'forms' => ['group' => 'from', 'title' => 'Legal forms', 'hint' => 'Tell a company by its name. Capital and small letters count here.', 'case' => true,
			'de' => ['GmbH & Co. KG' => '(?:GmbH|AG|SE|UG(?: \(haftungsbeschränkt\))?)\s*&\s*Co\.?\s*(?:KGaA|KG|OHG)', 'GmbH', 'gGmbH', 'AG', 'SE', 'KGaA', 'KG', 'OHG' => 'OHG|oHG', 'GbR' => 'e?GbR', 'e. V.' => 'e\.\s?V\.',
				'mbH', 'UG' => '(?<!\d\.)(?<!\d\. )g?UG', 'e. K.' => 'e\.\s?K\.|eK|e\.\s?Kfm\.|e\.\s?Kfr\.|eingetragener Kaufmann|eingetragene Kauffrau', 'eG' => 'eG|e\.\s?G\.', 'PartG mbB' => 'PartG\s?mbB|PartGmbB|Partnerschaft mbB|PartG',
				'VVaG' => 'VVaG|V\.V\.a\.G\.|a\.\s?G\.', 'AöR' => 'AöR|A\.ö\.R\.', 'KdöR' => 'KdöR|K\.d\.ö\.R\.', 'GesmbH' => 'Ges\.?\s?m\.?\s?b\.?\s?H\.?', 'OG' => '(?<!\d\.)(?<!\d\. )OG', 'e. U.' => 'e\.\s?U\.', 'FlexCo'],
			'en' => ['Ltd.' => 'Ltd\.?', 'Limited', 'Inc.' => 'Inc\.?', 'Incorporated', 'LLC', 'LLP', 'PBC', 'Corp.' => 'Corp\.?', 'Corporation', 'plc' => 'plc|PLC', 'N.A.',
				'Pty Ltd' => 'Pty\.? Ltd\.?', 'Pte Ltd' => 'Pte\.? Ltd\.?', 'Co., Ltd.' => 'Co\.?,? Ltd\.?'],
			'any' => ['S.A.' => 'S\.\s?A\.|SA', 'S.à r.l.' => 'S\.?\s?à\s?\.?r\.?\s?l\.?|Sàrl', 'SARL' => 'SARL|S\.A\.R\.L\.', 'S.A.S.' => 'S\.A\.S\.|SAS', 'B.V.' => 'B\.V\.|BV', 'N.V.' => 'N\.V\.|NV', 'S.p.A.' => 'S\.p\.A\.|SpA', 'S.r.l.' => 'S\.r\.l\.|S\.R\.L\.|Srl|SRL',
				'Sagl', 'S.L.' => 'S\.L\.(?:U\.)?', 'Lda.' => 'Lda\.?', 'Ltda.' => 'Ltda\.?', 'Sp. z o.o.' => '[Ss]p\. ?z ?o\. ?o\.?', 's.r.o.' => 's\. ?r\. ?o\.', 'a.s.' => 'a\. ?s\.', 'd.o.o.' => 'd\. ?o\. ?o\.', 'Kft.' => 'Kft\.?', 'Zrt.' => 'Zrt\.?', 'Nyrt.' => 'Nyrt\.?',
				'AB', 'A/S', 'AS', 'ASA', 'ApS', 'Oy', 'Oyj', 'OÜ', 'UAB', 'EOOD', 'OOD', 'A.Ş.' => 'A\.\s?Ş\.']],
		'joins' => ['group' => 'from', 'title' => 'Joins two names', 'hint' => '“Sample & Sons” stays whole; written with “and” it is the same company.', 'de' => ['und', 'u.'], 'en' => ['and'], 'any' => ['&', '+', 'et']],
		'firmsmall' => ['group' => 'from', 'title' => 'Small words in a company’s name', 'hint' => '“Hotel at the Lake”: the name goes on behind them.',
			'de' => ['der', 'die', 'das', 'des', 'den', 'dem', 'für', 'am', 'im', 'an', 'in', 'auf', 'bei', 'beim', 'zum', 'zur', 'zu', 'vom', 'von', 'aus', 'mit', 'unter', 'über', 'e.'],
			'en' => ['of', 'the', 'for', 'at', 'on', 'by'], 'any' => ['de', 'del', 'della', 'di', 'da', 'du', 'la', 'le', 'les', 'el', 'van', 'y']],
		'firmend' => ['group' => 'from', 'title' => 'Ends a company’s name', 'hint' => 'What follows is the owner or a branch: “Sample Cars, Owner Max Sample”.',
			'de' => ['Inh.' => 'inh\.', 'Inhaber', 'Inhaberin', 'vertreten durch', 'Geschäftsführer', 'Niederlassung', 'Zweigniederlassung', 'Filiale', 'im Auftrag'], 'en' => ['Owner', 'Proprietor', 'Branch', 'trading as', 'via']],
		'practice' => ['group' => 'from', 'title' => 'Practice and hospital', 'hint' => 'Tell a doctor, a practice or a hospital by its name.',
			'de' => ['Dr.' => 'dr\.?', 'Praxis', 'Zahnarzt*', 'Arzt*', '*ärzt*', '*klinik*', 'Krankenhaus', 'Labor', 'MVZ'], 'en' => ['Hospital', 'Clinic', 'Doctor', 'Dentist']],
		'nofirm' => ['group' => 'from', 'title' => 'Never the beginning of a company', 'hint' => 'A line beginning like this is a sentence.',
			'de' => ['sehr', 'Sie', 'wir', 'Ihr', 'Ihre', 'unser', 'bitte', 'die', 'der', 'das', 'von', 'für', 'mit', 'auf', 'an'], 'en' => ['dear', 'you', 'we', 'your', 'our', 'please', 'this', 'from', 'for', 'with', 'to', 'by', 'at']],
		'before' => ['group' => 'from', 'title' => 'Before the sender’s name', 'hint' => 'Heads the document and is no part of the name: “Invoice Sample Ltd”.',
			'de' => ['Rechnung', 'Rechnungen', 'Quittung', 'Gutschrift', 'Angebot', 'Mahnung', 'Zahlungserinnerung', 'Lieferschein', 'Kontoauszug', 'Bescheid', 'Rechnungsnummer',
				'Kopie', 'Duplikat', 'Beleg', 'Auftragsbestätigung', 'Bestellbestätigung'],
			'en' => ['Invoice', 'Invoices', 'Receipt', 'Credit', 'Note', 'Quotation', 'Quote', 'Estimate', 'Reminder', 'Delivery', 'Statement', 'Notice', 'Order', 'Confirmation', 'Payslip', 'Copy', 'Original', 'Duplicate']],
		'nosender' => ['group' => 'from', 'title' => 'Title or label, no sender', 'hint' => 'A line beginning like this names nobody: “Power of attorney”, “Signature”. A company with its legal form is found all the same.',
			'de' => ['Vollmacht', 'Vorsorgevollmacht', 'Geburtsurkunde', 'Urkunde', 'Bescheinigung', 'Umlaufbeschluss', 'Beschluss', 'Protokoll', 'Ergebnisprotokoll', 'Tagesordnung', 'Antrag', 'Genehmigung', 'SEPA', 'Lastschriftmandat',
				'Postanschrift', 'Hausanschrift', 'Adresse', 'Abteilung', 'Abt.', 'Dezernat', 'Dienststelle', 'ETV', 'Eigentümerversammlung', 'Objekt', 'Kontakt', 'Buchhaltung', 'E-Mail', 'Info', 'Koordinierungsstelle', 'Veranstaltung', 'Internet', 'Versammlungsort', 'Vereinbarung', 'Beschlussanfechtung', 'Rahmen', 'Gemeinnützige', 'Stempel', 'Unterschrift', 'Anschrift', 'Absender', 'Rücksendung', 'Beginn', 'Ende', 'Seite', 'Datum', 'Uhr', 'Inhalt', 'Merkblatt', 'Formular', 'Vertrag', 'Mietvertrag', 'Kaufvertrag', 'Allgemeine Geschäftsbedingungen', 'Sachverständige', 'Sachverständigen',
				'Startseite', 'Bei', 'Nach', 'Zwischen', 'Wegen', 'Kunde', 'Kundennummer', 'Thema', 'Betreff'],
			'en' => ['Power of attorney', 'Certificate', 'Minutes', 'Agenda', 'Application', 'Approval', 'Signature', 'Stamp', 'Address', 'Sender', 'Begin', 'End', 'Page', 'Date', 'Contents', 'Form', 'Contract', 'Terms and conditions', 'Copyright', 'All rights reserved',
				'After', 'Before', 'Between', 'Article', 'Abstract', 'Subject', 'Customer', 'Registration number']],
		'leadin' => ['group' => 'from', 'title' => 'Stands before the name in the same line', 'hint' => '“Copyright © 2020 by Sample Ltd”: only what follows is the name.',
			'de' => ['Umsatzsteuernummer der', 'Umsatzsteuernummer', 'USt-IdNr. der' => 'ust\.?-?id(?:-?nr)?\.? der', 'Herausgeber', 'Herausgegeben von', 'Impressum', 'Ein Unternehmen der', 'Produkt der' => '\\p{L}*produkt der'], 'en' => ['Copyright', 'Published by', 'VAT number of', 'A company of'], 'any' => ['©', '(c)']],
		'mailfrom' => ['group' => 'from', 'title' => 'Sender of a printed mail', 'hint' => 'Counts only on a page that has a line with the subject, too.', 'de' => ['Von', 'Absender'], 'en' => ['From', 'Sender']],
		'short' => ['group' => 'from', 'title' => 'Left out of a company’s name', 'hint' => 'So that “Sample Distribution International Ltd.” is called “Sample”.',
			'de' => ['Deutschland', 'Vertriebs', 'Vertrieb', 'Handels', 'Gruppe', 'Kundenservice', 'Kundendienst', 'Kundenbetreuung', 'die', 'der', 'Firma', 'Fa.'],
			'en' => ['Distribution', 'International', 'Germany', 'Europe', 'European', 'Holding', 'Services', 'Service', 'Operations', 'Sales', 'Online', 'Direct', 'Group', 'Newsletter', 'Support', 'Team', 'Co', 'Co.', 'the', 'Company']],
		'department' => ['group' => 'from', 'title' => 'Departments', 'hint' => '“Accounting - Sample Ltd” is from “Sample”. Alone it names no sender; then the web address counts.',
			'de' => ['Buchhaltung', 'Rechnungswesen', 'Rechnungsstelle', 'Rechnungsversand', 'Rechnungsabteilung', 'Rechnungsservice', 'Abrechnung', 'Mahnwesen', 'Forderungsmanagement', 'Kundenservice', 'Kundendienst', 'Kundenbetreuung', 'Kundencenter', 'Kundenkommunikation', 'Bestellservice', 'Bestellung', 'Bestellungen', 'Versand', 'Vertrieb', 'Verkauf', 'Rezeption', 'Empfang', 'Zentrale', 'Sekretariat', 'Personalabteilung', 'Abteilung', 'Nachricht'],
			'en' => ['Accounting', 'Accounts', 'Billing', 'Invoicing', 'Payment', 'Payments', 'Finance', 'Support', 'Service', 'Services', 'Customer', 'Care', 'Sales', 'Orders', 'Shipping', 'Newsletter', 'News', 'Team', 'Notification', 'Notifications', 'Mailer', 'Info', 'Shop', 'Onlineshop', 'Mail', 'Contact', 'Kontakt', 'Helpdesk', 'Reception', 'Department', 'no-reply', 'noreply', 'donotreply', 'do-not-reply']],
		'closing' => ['group' => 'from', 'title' => 'End of a letter', 'hint' => 'Below it stands who signed.',
			'de' => ['Mit freundlichen Grüßen' => 'mit (?:freundliche[mn]|besten|herzlichen|vielen) gr(?:ü|ue)(?:ß|ss)(?:en)?', 'Freundliche Grüße' => '(?:freundliche|viele|beste|herzliche|liebe) gr(?:ü|ue)(?:ß|ss)e', 'Hochachtungsvoll'],
			'en' => ['Yours sincerely' => 'yours sincerely|sincerely', 'Yours faithfully', 'Yours truly', 'Kind regards', 'Best regards', 'With kind regards']],
		'dear' => ['group' => 'from', 'title' => 'Salutation of a letter', 'hint' => 'With it and the closing words Fundus knows a letter: the person below signed it, the address above is the recipient’s.',
			'de' => ['Sehr geehrte', 'Sehr geehrter', 'Liebe', 'Lieber', 'Guten Tag', 'Hallo'], 'en' => ['Dear', 'To whom it may concern']],
		'domains' => ['group' => 'from', 'title' => 'Endings of web addresses', 'hint' => 'By “www.sample.com” Fundus knows a sender without a legal form.',
			'de' => ['de', 'at', 'ch', 'li'], 'en' => ['co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'uk', 'com.au', 'gov.au', 'co.nz', 'ie', 'us', 'ca', 'gov', 'edu'],
			'any' => ['com', 'eu', 'net', 'org', 'fr', 'it', 'nl', 'io', 'lu', 'be']],
		'firmkind' => ['group' => 'from', 'title' => 'Says what kind of company it is', 'hint' => 'No part of its name: “Sample Vertriebsgesellschaft” is filed as “Sample”.', 'de' => ['*gesellschaft*', '*handels*', '*vertriebs*'], 'en' => ['*holding*']],
		'phoneno' => ['group' => 'from', 'title' => 'Before a phone number', 'hint' => 'Two spellings of a sender are put together only when a number or web address on their documents is the same.',
			'de' => ['Telefon', 'Tel.' => 'Tel\.?', 'Mobil', 'Telefax'], 'en' => ['Phone', 'Telephone', 'Mobile', 'Fax']],
		'nomail' => ['group' => 'from', 'title' => 'Never a sender', 'hint' => 'Addresses at these providers name no company: “max.sample@gmail.com”. Written without the ending.',
			'any' => ['gmail', 'googlemail', 'gmx', 'web', 't-online', 'outlook', 'hotmail', 'icloud', 'me', 'mac', 'yahoo', 'aol', 'posteo', 'mailbox', 'freenet', 'arcor', 'ewe', 'snafu', 'berlin', 'brandenburg', 'bayern', 'hamburg', 'bremen', 'hessen', 'niedersachsen', 'nrw', 'sachsen', 'thueringen', 'saarland', 'bund', 'admin', 'live', 'protonmail', 'proton',
				'example', 'w3', 'schema', 'adobe', 'microsoft']],
		// ---- account and bank
		'accountno' => ['group' => 'account', 'title' => 'Before the account number', 'hint' => 'The number behind it is the account.',
			'de' => ['Kontonummer', 'Konto-Nr.' => 'konto[ -]?n(?:umme)?r\.?', 'Kto.' => 'kto\.?(?:[ -]?nr\.?)?', 'Geschäftskto.' => 'gesch(?:ä|ae)ftskto\.?'], 'en' => ['Account number', 'Account no.' => 'account no\.?']],
		'bankcode' => ['group' => 'account', 'title' => 'Before the bank code', 'hint' => 'The surest sign for the bank.', 'de' => ['Bankleitzahl', 'BLZ'], 'en' => ['Bank code' => 'bank cod(?:e)?']],
		'card' => ['group' => 'account', 'title' => 'Credit card', 'hint' => 'The number behind it is that of the card.',
			'de' => ['Kreditkarte', 'Kartennummer', 'Karten-Nr.' => 'karten-nr\.?'], 'en' => ['Credit card', 'Card number', 'Card no.' => 'card no\.?']],
		'accountlabel' => ['group' => 'account', 'title' => 'Before the account number, on other documents', 'hint' => 'Where a document is no bank statement, or its lines cannot be told by their place.',
			'de' => ['Kontonummer', 'Konto-Nr.', 'Kto-Nr.', 'Girokonto-Nr.', 'Sparkonto-Nr.', 'Konto/Depot', 'Konto', 'Kto', 'Depotnummer', 'Depot-Nr.'], 'en' => ['Account number', 'Account no']],
		'bankalias' => ['group' => 'account', 'title' => 'Banks with another name', 'hint' => 'A bank printed on the left is filed under the name on the right: “Old bank = New bank”. Without “=” the name stays as it is.', 'pairs' => '^[^=]+(?: = [^=]+)?$', 'any' => Banks::ALIAS],
		'bankcodes' => ['group' => 'account', 'title' => 'Bank by a code no directory has', 'hint' => 'The German bank code of an old document, or the first four letters of a German BIC.', 'pairs' => '^(?:[0-9]{8}|[A-Za-z]{4}) = [^=]+$', 'any' => Banks::CODES],
		'bankmany' => ['group' => 'account', 'title' => 'Banks with many names alike', 'hint' => 'Fundus corrects a bank’s name misread from a scan by one or two letters, but not with these: a letter more is another bank.',
			'any' => ['*Volksbank*', '*Raiffeisen*', '*Kasse*', 'VR Bank' => 'vr[ -]bank', '*Sparda*', '*PSD*', '*Genossenschaft*']],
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
		// ---- what it is
		'kind_reminder' => ['group' => 'kind', 'title' => 'Payment reminder', 'hint' => '',
			'de' => ['Mahnung', 'Zahlungserinnerung', 'Letzte Mahnung', 'Mahngebühr'],
			'en' => ['Payment reminder', 'Reminder notice', 'First reminder', 'Second reminder', 'Final reminder', 'Final notice', 'Final demand', 'Past due notice',
				'Overdue notice', 'Overdue invoice', 'Invoice is overdue', 'Payment is overdue', 'Account is overdue', 'Account is past due', 'Demand for payment']],
		'kind_invoice' => ['group' => 'kind', 'title' => 'Invoice', 'hint' => 'Also by its own invoice number, or by two sums. Papers from a bank are never invoices.',
			'de' => ['Rechnung', 'Kaufbeleg', 'Kassenbon', 'Kassenbeleg', 'Rechnungsnummer', 'Rechnungsnr', 'Rechnungs-Nr', 'Rechnungsdatum', 'Rechnungsbetrag', 'Faktura', 'Quittung'],
			'en' => ['Invoice', 'Invoice number', 'Invoice date', 'Receipt', 'Tax invoice', 'Electricity bill', 'Gas bill', 'Water bill', 'Utility bill', 'Phone bill',
				'Billing date', 'Bill date']],
		'kind_offer' => ['group' => 'kind', 'title' => 'Offer', 'hint' => '',
			'de' => ['Angebotsnummer', 'Angebots-Nr', 'Kostenvoranschlag', 'Unser Angebot', 'Ihr Angebot', 'Angebot Nr'],
			'en' => ['Quotation', 'Quote number', 'Quote no', 'Sales quote', 'Price quote', 'Our quote', 'Your quote', 'Our offer', 'Cost estimate', 'Written estimate',
				'Estimate number', 'Estimate no']],
		'kind_payslip' => ['group' => 'kind', 'title' => 'Payslip', 'hint' => '',
			'de' => ['Gehaltsabrechnung', 'Lohnabrechnung', 'Entgeltabrechnung', 'Verdienstabrechnung', 'Bezügemitteilung'],
			'en' => ['Payslip', 'Pay slip', 'Pay stub', 'Paystub', 'Wage slip', 'Salary slip', 'Earnings statement', 'Pay statement', 'Payroll statement']],
		'kind_securities' => ['group' => 'kind', 'title' => 'Securities', 'hint' => 'On a paper from a bank one of these words is enough, wherever it stands.',
			'de' => ['Wertpapierabrechnung', 'Wertpapiere', 'Wertpapier', 'Dividendengutschrift', 'Ertragsgutschrift', 'Vertriebsvergütung', 'Vertriebsvergütungen', 'Vermögensverwaltung', 'Depot',
				'Depotnummer', 'WKN'],
			'en' => ['Securities', 'Securities account', 'Custody account', 'Brokerage account', 'Contract note', 'Trade confirmation', 'Dividend'], 'any' => ['ISIN', 'Portfolio']],
		'kind_payment' => ['group' => 'kind', 'title' => 'Payment order', 'hint' => 'Invoice numbers on it are those paid with it.',
			'de' => ['Sammelüberweisung', 'Sammelüberweisungen', 'Sammellastschrift', 'Sammellastschriften', 'Einzelüberweisung', 'Einzelüberweisungen', 'SEPA-Überweisung' => 'sepa[ -]?überweisung(?:en)?',
				'Überweisungsauftrag', 'Überweisungsaufträge', 'Überweisungsbeleg', 'Zahlungsauftrag', 'Zahlungsaufträge'],
			'en' => ['Payment order', 'Transfer order', 'Credit transfer', 'Credit transfers', 'Batch transfer', 'Batch payment']],
		'kind_statement' => ['group' => 'kind', 'title' => 'Bank statement', 'hint' => '',
			'de' => ['Kontoauszug', 'Sparkonto-Auszug', 'Sparkontoauszug', 'Depotauszug', 'Alter Kontostand', 'Neuer Kontostand', 'Alter Saldo', 'Neuer Saldo'],
			'en' => ['Account statement', 'Bank statement', 'Statement of account', 'Credit card statement', 'Statement period', 'Opening balance', 'Closing balance',
				'Beginning balance', 'Ending balance']],
		'kind_boarding' => ['group' => 'kind', 'title' => 'Boarding pass', 'hint' => '',
			'de' => ['Bordkarte', 'Boarding-Zeit', 'Einstiegszeit'],
			'en' => ['Boarding pass', 'Boardingpass', 'Boarding time', 'Boarding group']],
		'kind_flight' => ['group' => 'kind', 'title' => 'Flight documents', 'hint' => '',
			'de' => ['Flugdurchführungsplan', 'Flugplan', 'Flugunterlagen', 'Flugauftrag'],
			'en' => ['Operational flight plan', 'ATC flight plan', 'Flight plan', 'Load sheet', 'Crew briefing', 'Weight and balance', 'Mass and balance',
				'Flight documents'],
			'any' => ['OFP', 'Loadsheet', 'NOTAM', 'NOTAMs', 'METAR', 'TAF']],
		'kind_travel' => ['group' => 'kind', 'title' => 'Travel documents', 'hint' => '',
			'de' => ['Reisebestätigung', 'Reiseplan', 'Reiseunterlagen', 'Hotelreservierung', 'Flugticket', 'Mietwagen',
				'Anreise', 'Abreise', 'Übernachtungen' => 'übernachtungen?'],
			'en' => ['Itinerary', 'Travel documents', 'Hotel reservation', 'Hotel confirmation', 'Flight ticket',
				'Rental car', 'Car rental', 'Car hire', 'Arrival date', 'Departure date', 'Overnight stay', 'Overnight stays'],
			'any' => ['E-ticket', 'Eticket']],
		'kind_lab' => ['group' => 'kind', 'title' => 'Lab report', 'hint' => '',
			'de' => ['Laborbefund', 'Laborbericht', 'Laborwerte', 'Referenzbereich', 'Normbereich', 'Referenzwert', 'Referenzwerte', 'Blutbild', 'Hämoglobin',
				'Leukozyten', 'Kreatinin', 'Cholesterin'],
			'en' => ['Lab report', 'Laboratory report', 'Lab results', 'Laboratory results', 'Reference range', 'Reference ranges', 'Reference interval', 'Normal range',
				'Blood test', 'Blood count', 'Hemoglobin', 'Haemoglobin', 'Leukocytes', 'White blood cell', 'White blood cells', 'Creatinine', 'Cholesterol',
				'Specimen'],
			'any' => ['mg/dl', 'mmol/l']],
		'kind_medical' => ['group' => 'kind', 'title' => "Doctor's letter", 'hint' => '',
			'de' => ['Arztbrief', 'Befundbericht', 'Entlassungsbericht', 'Entlassbrief', 'Epikrise', 'Anamnese', 'Diagnose', 'Diagnosen', 'Therapieempfehlung',
				'Überweisung an', 'Liebe Kollegin', 'Lieber Kollege', 'Sehr geehrte Frau Kollegin', 'Sehr geehrter Herr Kollege'],
			'en' => ['Medical report', 'Discharge summary', 'Discharge letter', 'Referral letter', 'Clinic letter', 'Consultation report', 'Medical history',
				'Clinical history', 'Diagnosis', 'Diagnoses', 'Treatment plan', 'Treatment recommendation', 'Clinical findings', 'Dear colleague', 'Dear doctor']],
		'kind_insurance' => ['group' => 'kind', 'title' => 'Insurance', 'hint' => '',
			'de' => ['Versicherungsschein', 'Versicherungsnummer', 'Versicherungsnehmer', 'Versicherungsbedingungen', 'Versicherungsinformationen', 'Policennummer', 'Police', 'Beitragsrechnung',
				'Versicherungsschutz'],
			'en' => ['Insurance policy', 'Certificate of insurance', 'Policyholder', 'Policy holder', 'Policy number', 'Policy schedule', 'Insurance terms',
				'Insurance cover', 'Insurance coverage', 'Insurance premium', 'Premium notice', 'Sum insured']],
		'kind_contract' => ['group' => 'kind', 'title' => 'Contract', 'hint' => '',
			'de' => ['Vertrag', 'Vertragsnummer', 'Mietvertrag', 'Arbeitsvertrag', 'Kaufvertrag', 'Dienstvertrag', 'Vereinbarung'],
			'en' => ['Contract', 'Contract number', 'Agreement', 'Lease', 'Terms of employment']],
		'kind_notice' => ['group' => 'kind', 'title' => 'Official notice', 'hint' => '',
			'de' => ['Bescheid', 'Steuerbescheid', 'Einkommensteuerbescheid', 'Bußgeldbescheid', 'Festsetzung', 'Finanzamt', 'Rechtsbehelfsbelehrung'],
			'en' => ['Notice of assessment', 'Notice of tax assessment', 'Tax assessment', 'Tax calculation', 'Notice of decision', 'Official notice', 'Penalty notice',
				'Penalty charge notice', 'Parking ticket', 'HM Revenue', 'HMRC', 'Internal Revenue Service', 'Right of appeal', 'Right to appeal']],
		'kind_delivery' => ['group' => 'kind', 'title' => 'Delivery note', 'hint' => '',
			'de' => ['Lieferschein', 'Packliste'],
			'en' => ['Delivery note', 'Packing slip', 'Packing list', 'Delivery docket', 'Dispatch note', 'Proof of delivery']],
		'kind_budget' => ['group' => 'kind', 'title' => 'Budget plan', 'hint' => '',
			'de' => ['Wirtschaftsplan', 'Gesamtwirtschaftsplan', 'Einzelwirtschaftsplan', 'Wirtschaftsplanentwurf'],
			'en' => ['Budget plan', 'Annual budget', 'Operating budget', 'Proposed budget', 'Draft budget', 'Service charge budget']],
		'kind_settlement' => ['group' => 'kind', 'title' => 'Statement of charges', 'hint' => '',
			'de' => ['Nebenkostenabrechnung', 'Betriebskostenabrechnung', 'Hausgeldabrechnung', 'Heizkostenabrechnung', 'Jahresabrechnung', 'Einzelabrechnung',
				'Gesamtabrechnung', 'Abrechnung'],
			'en' => ['Statement of charges', 'Service charge statement', 'Statement of service charges', 'Service charge reconciliation', 'Heating cost statement',
				'Operating cost statement', 'Utility cost statement', 'Annual statement', 'Year-end statement']],
		'kind_minutes' => ['group' => 'kind', 'title' => 'Minutes', 'hint' => '',
			'de' => ['Protokoll', 'Niederschrift', 'Beschlussprotokoll', 'Versammlungsprotokoll', 'Sitzungsprotokoll', 'Beschluss-Sammlung', 'Beschlusssammlung'],
			'en' => ['Meeting minutes', 'Board minutes', 'Minutes of meeting', 'Minutes of a meeting', 'Minutes of the meeting', 'Minutes of the annual',
				'Minutes of the general', 'Minutes of the extraordinary', 'Minutes of the ordinary', 'Minutes of the board', 'Minutes of the committee',
				'Minutes of the owners', 'Minutes taken by', 'Matters arising', 'Apologies for absence']],
		'kind_invitation' => ['group' => 'kind', 'title' => 'Invitation', 'hint' => '',
			'de' => ['Einladung', 'Tagesordnung'],
			'en' => ['Invitation', 'Agenda', 'Notice of meeting', 'Notice of annual general meeting', 'Notice of the annual general meeting', 'You are invited',
				'Cordially invited']],
		'kind_manual' => ['group' => 'kind', 'title' => 'Manual', 'hint' => '',
			'de' => ['Bedienungsanleitung', 'Benutzerhandbuch', 'Handbuch', 'Gebrauchsanweisung', 'Betriebsanleitung', 'Installationsanleitung', 'Montageanleitung'],
			'en' => ['User manual', 'User guide', 'Owner’s manual' => 'owner.s manual', 'Instruction manual', 'Operating instructions', 'Instructions for use',
				'Installation guide', 'Installation manual', 'Assembly instructions', 'Quick start guide', 'Manual']],
		'kind_letter' => ['group' => 'kind', 'title' => 'Letter', 'hint' => 'Only when it is nothing else. One of these words is enough.',
			'de' => ['Sehr geehrte', 'Sehr geehrter', 'Mit freundlichen Grüßen', 'Mit freundlichem Gruß'],
			'en' => ['Dear sir', 'Dear sirs', 'Dear madam', 'Dear Mr', 'Dear Mrs', 'Dear Ms', 'Dear Dr', 'To whom it may concern', 'Yours sincerely', 'Yours faithfully',
				'Yours truly', 'Sincerely yours']],
		'money' => ['group' => 'kind', 'part' => 'signs', 'title' => 'Amount on an invoice', 'hint' => 'Two of these words, each beside an amount, make an invoice of a document without a heading.',
			'de' => ['MwSt', 'USt', 'Umsatzsteuer', 'Mehrwertsteuer', 'Netto', 'Brutto', 'Gesamtbetrag', 'Endbetrag', 'zu zahlen', 'Summe'],
			'en' => ['VAT', 'Sales tax', 'GST', 'Net', 'Gross', 'Total', 'Subtotal', 'Amount due', 'Balance due', 'Amount payable']],
		'reserved' => ['group' => 'kind', 'part' => 'signs', 'title' => 'Booking', 'hint' => 'Lessons and appointments are booked, too: a booking is a travel document only with two words of a journey.',
			'de' => ['Buchungsbestätigung', 'Reservierungsbestätigung', 'Ihre Buchung', 'Ihre Reservierung'],
			'en' => ['Booking confirmation', 'Reservation confirmation', 'Your booking', 'Your reservation']],
		'journey' => ['group' => 'kind', 'part' => 'signs', 'title' => 'Words of a journey', 'hint' => 'Two different ones make a booking a travel document.',
			'de' => ['Anreise', 'Abreise', 'Übernachtung' => 'übernachtungen?', 'Hotel', 'Zimmer', 'Hinflug', 'Rückflug', 'Hinfahrt', 'Rückfahrt', 'Hinreise', 'Rückreise', 'Reisende' => 'reisenden?', 'Mietwagen'],
			'en' => ['Arrival date', 'Departure date', 'Overnight stay', 'Nights' => 'nights?', 'Room', 'Outbound', 'Return flight', 'Travellers' => 'travell?ers?', 'Rental car'],
			'any' => ['Check-in']],
		'units' => ['group' => 'kind', 'part' => 'signs', 'title' => 'Units on a lab report', 'hint' => 'Three numbers with such a unit, and words of a lab report: it is one.',
			'any' => ['mg/dl', 'mmol/l', 'g/dl', 'g/l', 'µmol/l', 'u/l', '/µl', '%']],
		'say_reminder' => ['group' => 'kind', 'part' => 'say', 'title' => 'Payment reminder', 'hint' => '',
			'de' => ['Mahnung', 'Mahnungen', 'Zahlungserinnerung', 'Zahlungserinnerungen'],
			'en' => ['Payment reminder', 'Payment reminders', 'Reminder', 'Reminders', 'Final notice']],
		'say_invoice' => ['group' => 'kind', 'part' => 'say', 'title' => 'Invoice', 'hint' => '',
			'de' => ['Rechnung', 'Rechnungen', 'Faktura', 'Quittung', 'Quittungen'],
			'en' => ['Invoice', 'Invoices', 'Receipt', 'Receipts']],
		'say_offer' => ['group' => 'kind', 'part' => 'say', 'title' => 'Offer', 'hint' => '',
			'de' => ['Angebot', 'Angebote', 'Kostenvoranschlag'],
			'en' => ['Offer', 'Offers', 'Quotation', 'Quotations', 'Quote', 'Quotes', 'Estimate', 'Estimates']],
		'say_payslip' => ['group' => 'kind', 'part' => 'say', 'title' => 'Payslip', 'hint' => '',
			'de' => ['Gehaltsabrechnung', 'Gehaltsabrechnungen', 'Lohnabrechnung', 'Lohnabrechnungen'],
			'en' => ['Payslip', 'Payslips', 'Pay slip', 'Pay stub', 'Pay stubs']],
		'say_payment' => ['group' => 'kind', 'part' => 'say', 'title' => 'Payment order', 'hint' => '',
			'de' => ['Überweisung', 'Überweisungen', 'Sammelüberweisung', 'Sammelüberweisungen'],
			'en' => ['Payment order', 'Payment orders', 'Bank transfer', 'Bank transfers']],
		'say_securities' => ['group' => 'kind', 'part' => 'say', 'title' => 'Securities', 'hint' => '',
			'de' => ['Wertpapiere', 'Wertpapierabrechnung', 'Wertpapierabrechnungen', 'Dividendengutschrift', 'Dividendengutschriften'],
			'en' => ['Securities', 'Contract note', 'Contract notes']],
		'say_statement' => ['group' => 'kind', 'part' => 'say', 'title' => 'Bank statement', 'hint' => '',
			'de' => ['Kontoauszug', 'Kontoauszüge', 'Kontoauszuege'],
			'en' => ['Bank statement', 'Bank statements', 'Account statement', 'Account statements']],
		'say_boarding' => ['group' => 'kind', 'part' => 'say', 'title' => 'Boarding pass', 'hint' => '',
			'de' => ['Bordkarte', 'Bordkarten'],
			'en' => ['Boarding pass', 'Boarding passes', 'Boardingpass', 'Boarding']],
		'say_flight' => ['group' => 'kind', 'part' => 'say', 'title' => 'Flight documents', 'hint' => '',
			'de' => ['Flugunterlagen', 'Flugplan'],
			'en' => ['Flight documents', 'Flight plan', 'OFP', 'Loadsheet', 'NOTAM', 'NOTAMs']],
		'say_travel' => ['group' => 'kind', 'part' => 'say', 'title' => 'Travel documents', 'hint' => '',
			'de' => ['Reiseunterlagen', 'Reisebestätigung', 'Buchungsbestätigung', 'Reiseplan'],
			'en' => ['Travel documents', 'Itinerary', 'Itineraries', 'Booking confirmation', 'Reservation confirmation']],
		'say_lab' => ['group' => 'kind', 'part' => 'say', 'title' => 'Lab report', 'hint' => '',
			'de' => ['Laborbericht', 'Laborberichte', 'Laborbefund', 'Laborbefunde', 'Laborwerte', 'Labor'],
			'en' => ['Lab report', 'Lab reports', 'Laboratory report', 'Lab results', 'Lab', 'Laboratory']],
		'say_medical' => ['group' => 'kind', 'part' => 'say', 'title' => "Doctor's letter", 'hint' => '',
			'de' => ['Arztbrief', 'Arztbriefe', 'Befund', 'Befunde', 'Befundbericht', 'Entlassungsbericht'],
			'en' => ['Doctor\'s letter', 'Doctor\'s letters', 'Medical report', 'Medical reports', 'Discharge summary', 'Referral letter']],
		'say_insurance' => ['group' => 'kind', 'part' => 'say', 'title' => 'Insurance', 'hint' => '',
			'de' => ['Versicherung', 'Versicherungen', 'Police', 'Policen', 'Versicherungsschein'],
			'en' => ['Insurance', 'Insurances', 'Insurance policy', 'Insurance policies', 'Certificate of insurance']],
		'say_contract' => ['group' => 'kind', 'part' => 'say', 'title' => 'Contract', 'hint' => '',
			'de' => ['Vertrag', 'Verträge', 'Vertraege'],
			'en' => ['Contract', 'Contracts', 'Agreement', 'Agreements']],
		'say_notice' => ['group' => 'kind', 'part' => 'say', 'title' => 'Official notice', 'hint' => '',
			'de' => ['Bescheid', 'Bescheide', 'Steuerbescheid'],
			'en' => ['Official notice', 'Official notices', 'Tax assessment', 'Tax assessments', 'Notice of assessment', 'Penalty notice']],
		'say_delivery' => ['group' => 'kind', 'part' => 'say', 'title' => 'Delivery note', 'hint' => '',
			'de' => ['Lieferschein', 'Lieferscheine'],
			'en' => ['Delivery note', 'Delivery notes', 'Packing slip', 'Packing slips', 'Packing list']],
		'say_budget' => ['group' => 'kind', 'part' => 'say', 'title' => 'Budget plan', 'hint' => '',
			'de' => ['Wirtschaftsplan', 'Wirtschaftspläne', 'Wirtschaftsplaene'],
			'en' => ['Budget plan', 'Budget plans', 'Annual budget', 'Operating budget']],
		'say_settlement' => ['group' => 'kind', 'part' => 'say', 'title' => 'Statement of charges', 'hint' => '',
			'de' => ['Abrechnung', 'Abrechnungen', 'Nebenkostenabrechnung', 'Betriebskostenabrechnung', 'Hausgeldabrechnung', 'Jahresabrechnung', 'Heizkostenabrechnung'],
			'en' => ['Statement of charges', 'Service charge statement', 'Service charge statements', 'Annual statement', 'Heating cost statement']],
		'say_minutes' => ['group' => 'kind', 'part' => 'say', 'title' => 'Minutes', 'hint' => '',
			'de' => ['Protokoll', 'Protokolle', 'Niederschrift', 'Beschlussprotokoll'],
			'en' => ['Minutes', 'Meeting minutes', 'Minutes of meeting', 'Minutes of the meeting']],
		'say_invitation' => ['group' => 'kind', 'part' => 'say', 'title' => 'Invitation', 'hint' => '',
			'de' => ['Einladung', 'Einladungen', 'Tagesordnung'],
			'en' => ['Invitation', 'Invitations', 'Agenda', 'Notice of meeting']],
		'say_manual' => ['group' => 'kind', 'part' => 'say', 'title' => 'Manual', 'hint' => '',
			'de' => ['Handbuch', 'Handbücher', 'Handbuecher', 'Bedienungsanleitung', 'Bedienungsanleitungen', 'Anleitung'],
			'en' => ['Manual', 'Manuals', 'User guide', 'User guides', 'Operating instructions']],
		'say_letter' => ['group' => 'kind', 'part' => 'say', 'title' => 'Letter', 'hint' => '',
			'de' => ['Brief', 'Briefe'],
			'en' => ['Letter', 'Letters']],
		// ---- names of persons
		'title' => ['group' => 'person', 'title' => 'Title', 'hint' => 'Before the name; no given name. Capital and small letters count here.', 'case' => true,
			'de' => ['Prof', 'Dr', 'Dipl', 'Mag', 'DI', 'PD', 'RA', 'RAin', 'Bakk'], 'en' => ['Sir', 'Dame', 'Rev'],
			'any' => ['dr', 'prof', 'mgr', 'drs', 'Mgr', 'MgA', 'Bc', 'BcA', 'MUDr', 'MDDr', 'MVDr', 'JUDr', 'RNDr', 'PhDr', 'ThDr', 'PharmDr', 'PaedDr', 'PhMr', 'Dott', 'Dra']],
		'titledot' => ['group' => 'person', 'title' => 'Title, only with its full stop', 'hint' => '“Ing. Sample”: without the stop these are words like any other. Written without it here.', 'case' => true,
			'de' => ['Ing', 'Univ', 'Priv', 'Akad'], 'en' => ['Hon'],
			'any' => ['ing', 'ir', 'mr', 'inż', 'hab', 'doc', 'Doc', 'Arch', 'arch', 'Avv', 'avv', 'Geom', 'Rag', 'dott', 'Lic', 'Arq', 'Eng', 'Abg', 'Abog', 'Mtro', 'Mtra']],
		'faculty' => ['group' => 'person', 'title' => 'Behind the title', 'hint' => '“Dr. med.”: written without the full stop here.', 'case' => true,
			'any' => ['med', 'dent', 'vet', 'jur', 'iur', 'phil', 'rer', 'nat', 'pol', 'oec', 'soc', 'sc', 'scient', 'techn', 'theol', 'paed', 'agr', 'forest', 'mont', 'pharm', 'psych', 'mus', 'art', 'hum', 'biol', 'troph', 'publ',
				'habil', 'univ', 'mult', 'h.c.' => 'h\. ?c', 'e.h.' => '[eE]\. ?h', 'Ing', 'ing', 'inż', 'hab', 'arch', 'Arch', 'Univ', 'Med', 'Kfm', 'Kffr', 'Inf', 'Inform', 'Phys', 'Math', 'Chem', 'Biol', 'Psych', 'Päd', 'Wirt', 'Oec', 'Geol', 'Stom', 'Volksw', 'Betriebsw']],
		'subject_of' => ['group' => 'person', 'title' => 'Subject behind “Ing.”', 'hint' => '“Dipl.-Ing. Elektrotechnik Sample”: the subject is part of the title, the name follows.', 'case' => true,
			'de' => ['E-Technik', 'Elektrotechnik', 'Nachrichtentechnik', 'Verfahrenstechnik', 'Versorgungstechnik', 'Maschinenbau', 'Bauwesen', 'Architektur', 'Informatik', 'Vermessung'], 'en' => ['Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering']],
		'aftername' => ['group' => 'person', 'title' => 'Degree behind the name', 'hint' => '“Erika Sample, MBA”: no part of the name. Capital and small letters count here.', 'case' => true,
			'any' => ['PhD' => 'Ph\.? ?D', 'MD' => 'M\.?D', 'MBA', 'MSc' => 'M\.? ?Sc', 'BSc' => 'B\.? ?Sc', 'MA' => 'M\.? ?A', 'BA' => 'B\.? ?A', 'MEng' => 'M\.? ?Eng', 'BEng' => 'B\.? ?Eng', 'MEd' => 'M\.? ?Ed', 'BEd' => 'B\.? ?Ed',
				'LLM' => 'LL\.? ?M', 'LLB' => 'LL\.? ?B', 'MPH', 'MPhil', 'DPhil', 'ThD' => 'Th\.? ?D', 'CSc', 'DrSc', 'DiS', 'Esq', 'CPA', 'MdB', 'MdL']],
		'generation' => ['group' => 'person', 'title' => 'Father or son', 'hint' => '“Max Sample jun.” is somebody else than “Max Sample”.', 'case' => true,
			'de' => ['jun', 'sen', 'junior', 'senior'], 'en' => ['Jr', 'Sr', 'jr', 'sr'], 'any' => ['II', 'III', 'IV']],
		'small' => ['group' => 'person', 'title' => 'Between given name and family name', 'hint' => '“Sample, Max von” is found under S. Capital and small letters count here.', 'case' => true,
			'de' => ['von und zu', 'Graf von', 'Gräfin von', 'Graf zu', 'Gräfin zu', 'Freiherr von', 'Freifrau von', 'Freiin von', 'Baron von', 'Baronin von', 'Ritter von', 'Edler von', 'Prinz von', 'Prinz zu', 'Prinzessin von', 'Prinzessin zu'],
			'any' => ['von', 'van', 'vom', 'zu', 'zum', 'zur', 'de', 'del', 'della', 'der', 'den', 'di', 'da', 'la', 'le', 'ten', 'ter',
				'af', 'av', 'do', 'dos', 'das', 'du', 'des', 'dal', 'dalla', 'dei', 'degli', 'het', 'op', 'y', 'e', 'bin', 'binti', 'ibn', 'al', 'el']],
		'noperson' => ['group' => 'person', 'title' => 'Never in a person’s name', 'hint' => 'A line with one of these words names nobody.',
			'de' => ['*bank', '*kasse', '*versicherung*', 'str', '*straße', '*strasse', 'Postfach', 'Filiale', 'Team', 'Abteilung', 'Konto*', 'Depot*', 'Rechnung*', 'Seite', 'Datum', 'Telefon', 'Damen', 'Herren',
				'Firma', 'Praxis', '*amt', 'Stadt', '*verein', 'Hausverwaltung', 'Verlag', 'Redaktion', 'Vertrieb', 'Kundendienst'],
			'en' => ['GmbH', 'AG', 'KG', 'SE', 'Ltd', 'Inc', 'LLC', '*service', 'Support', 'Sales', 'Office', 'Shop', 'Store', 'Newsletter', 'News', 'Info', 'Company', 'Limited']],
		'streets' => ['group' => 'person', 'title' => 'Streets', 'hint' => 'With a number behind it, it is an address and no name; also at the end of a word.',
			'de' => ['Str', 'Straße', 'Strasse', 'Weg', 'Platz', 'Allee', 'Gasse', 'Ring', 'Damm', 'Ufer', 'Chaussee'], 'en' => ['Street', 'Road', 'Lane', 'Avenue', 'Drive', 'Boulevard', 'Blvd', 'Highway']],
		'states' => ['group' => 'person', 'title' => 'States behind a town', 'hint' => '“Sample Town, NV 12345” is a place, not the company “Sample Town N.V.”. Capital and small letters count here.', 'case' => true,
			'any' => ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC', 'AB', 'BC', 'MB', 'NB', 'NS', 'ON', 'QC', 'SK']],
		'around' => ['group' => 'person', 'title' => 'Left out when names are compared', 'hint' => 'So that “Praxis Dr. med. Beispiel” and “Dr. Beispiel” are one.',
			'de' => ['Praxis', 'Gemeinschaftspraxis', 'Herr', 'Herrn', 'Frau'], 'en' => ['Mr', 'Mrs', 'Ms'], 'any' => ['med', 'dent', 'vet', 'Univ', 'Prof', 'Dipl', 'Ing']],
		'nofirst' => ['group' => 'person', 'title' => 'No given name in front of a family name', 'hint' => 'When Fundus proposes further persons of the same family name, “Familie Muster” is none.',
			'de' => ['Herr', 'Herrn', 'Frau', 'Familie', 'Firma', 'Praxis', 'und', 'Eheleute'], 'en' => []],
		'given' => ['group' => 'person', 'names' => true, 'title' => 'Given names', 'hint' => 'Fundus takes a line for a person when a given name leads it. The common ones are here; add rarer ones.',
			'any' => ['aaron', 'achim', 'ada', 'adam', 'adrian', 'agnes', 'albert', 'alexander', 'alexandra', 'alfred', 'alice', 'alina', 'alois', 'amelie', 'amy',
				'andrea', 'andreas', 'andrew', 'angela', 'angelika', 'anita', 'anja', 'anke', 'ann', 'anna', 'anne', 'annemarie', 'annette', 'anton', 'antje',
				'antonia', 'armin', 'arno', 'arthur', 'astrid', 'august', 'axel', 'barbara', 'bastian', 'beate', 'ben', 'benjamin', 'benno', 'bernd', 'bernhard',
				'berta', 'bettina', 'bianca', 'birgit', 'björn', 'bodo', 'boris', 'brian', 'brigitte', 'bruno', 'carina', 'carl', 'carla', 'carmen', 'carola',
				'caroline', 'carolin', 'carsten', 'catherine', 'charles', 'charlotte', 'chris', 'christa', 'christian', 'christiane', 'christina', 'christine',
				'christoph', 'christopher', 'clara', 'claudia', 'claus', 'clemens', 'conrad', 'cornelia', 'dagmar', 'daniel', 'daniela', 'david', 'deborah', 'denis',
				'dennis', 'detlef', 'diana', 'dieter', 'dietmar', 'dietrich', 'dirk', 'dominik', 'dora', 'doris', 'dorothea', 'eberhard', 'eckhard', 'edgar', 'edith',
				'eduard', 'egon', 'elena', 'elfriede', 'elias', 'elisabeth', 'elizabeth', 'elke', 'ella', 'ellen', 'elsa', 'else', 'emil', 'emilia', 'emily', 'emma',
				'erhard', 'eric', 'erich', 'erik', 'erika', 'erna', 'ernst', 'erwin', 'esther', 'eugen', 'eva', 'evelyn', 'ewald', 'fabian', 'felix', 'ferdinand',
				'finn', 'florian', 'frank', 'franz', 'franziska', 'frauke', 'fred', 'frederik', 'frida', 'friedhelm', 'friedrich', 'fritz', 'gabriel', 'gabriele',
				'georg', 'george', 'gerald', 'gerd', 'gerda', 'gerhard', 'gertrud', 'gisela', 'gottfried', 'grace', 'gregor', 'greta', 'gudrun', 'guido', 'gunther',
				'gustav', 'günter', 'günther', 'hanna', 'hannah', 'hannelore', 'hannes', 'hans', 'harald', 'harry', 'hartmut', 'heide', 'heidi', 'heike', 'heiko',
				'heiner', 'heinrich', 'heinz', 'helen', 'helena', 'helene', 'helga', 'helmut', 'henning', 'henrik', 'henry', 'herbert', 'hermann', 'herta', 'hilde',
				'hildegard', 'holger', 'horst', 'hubert', 'hugo', 'ida', 'ilona', 'ilse', 'ines', 'inge', 'ingeborg', 'ingo', 'ingrid', 'irene', 'iris', 'irmgard',
				'isabel', 'isabella', 'jack', 'jakob', 'james', 'jan', 'jana', 'jane', 'janina', 'jasmin', 'jennifer', 'jens', 'jessica', 'jim', 'joachim', 'jochen',
				'johann', 'johanna', 'johannes', 'john', 'jonas', 'jonathan', 'jörg', 'josef', 'joseph', 'josephine', 'joshua', 'julia', 'julian', 'juliane', 'jürgen',
				'jutta', 'kai', 'karen', 'karin', 'karl', 'karla', 'karsten', 'katharina', 'kathrin', 'katja', 'katrin', 'kerstin', 'kevin', 'kirsten', 'klara',
				'klaus', 'konrad', 'konstantin', 'kristin', 'kristina', 'kurt', 'lara', 'lars', 'laura', 'lea', 'lena', 'leni', 'leo', 'leon', 'leonard', 'leonie',
				'lieselotte', 'lilly', 'lina', 'linda', 'linus', 'lisa', 'lothar', 'louis', 'louise', 'luca', 'lucas', 'lucia', 'ludwig', 'luis', 'luisa', 'lukas',
				'lutz', 'lydia', 'magdalena', 'maja', 'manfred', 'manuel', 'manuela', 'marc', 'marcel', 'marco', 'marcus', 'margaret', 'margarete', 'margot',
				'margrit', 'maria', 'marianne', 'marie', 'marina', 'mario', 'marion', 'mark', 'markus', 'marlene', 'marlies', 'marta', 'martha', 'martin', 'martina',
				'mary', 'mathias', 'mathilde', 'matthew', 'matthias', 'max', 'maximilian', 'melanie', 'mia', 'michael', 'michaela', 'michelle', 'mike', 'milan',
				'miriam', 'monika', 'moritz', 'nadine', 'nadja', 'natalie', 'nele', 'nicholas', 'nick', 'nico', 'nicole', 'niklas', 'nils', 'nina', 'nora', 'norbert',
				'olaf', 'oliver', 'olivia', 'oscar', 'oskar', 'otto', 'pascal', 'patricia', 'patrick', 'paul', 'paula', 'pauline', 'peter', 'petra', 'philipp',
				'philip', 'pia', 'rachel', 'rainer', 'ralf', 'ralph', 'raphael', 'rebecca', 'regina', 'reiner', 'reinhard', 'reinhold', 'renate', 'rene', 'richard',
				'rita', 'robert', 'robin', 'roger', 'roland', 'rolf', 'roman', 'ronald', 'rosa', 'rosemarie', 'rosmarie', 'rudi', 'rudolf', 'ruth', 'sabine',
				'sabrina', 'samuel', 'sandra', 'sara', 'sarah', 'sebastian', 'siegfried', 'sigrid', 'silke', 'silvia', 'simon', 'simone', 'sofia', 'sonja', 'sophia',
				'sophie', 'stefan', 'stefanie', 'steffen', 'stephan', 'stephanie', 'stephen', 'steven', 'susan', 'susanne', 'sven', 'svenja', 'sybille', 'sylvia',
				'tanja', 'tatjana', 'theo', 'theodor', 'theresa', 'thomas', 'thorsten', 'tilman', 'tim', 'timo', 'tina', 'tobias', 'tom', 'toni', 'torsten', 'traute',
				'udo', 'ulf', 'ulla', 'ulrich', 'ulrike', 'ursula', 'ute', 'uta', 'uwe', 'valentin', 'vanessa', 'vera', 'verena', 'veronika', 'victor', 'viktor',
				'viktoria', 'vincent', 'volker', 'walter', 'waltraud', 'werner', 'wilfried', 'wilhelm', 'wilhelmine', 'william', 'willi', 'willy', 'winfried', 'wolf',
				'wolfgang', 'yvonne']],
		// ---- subject, date and numbers
		'subject' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Before the subject', 'hint' => 'Followed by a colon: what stands behind it is the subject.',
			'de' => ['Betreff', 'Betr.', 'Gegenstand', 'Thema'], 'en' => ['Subject', 'Re', 'Regarding', 'Concerning']],
		'nosubject' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Never a subject', 'hint' => 'A line with one of these words belongs to the letterhead.',
			'de' => ['Telefon', 'IBAN', 'BIC', 'USt-ID' => 'ust-?id', 'Steuer-Nr.' => 'steuer-?nr'], 'en' => ['Tel', 'Fax', 'Phone', 'Telephone', 'Sort code', 'Account no', 'VAT no', 'VAT reg', 'VAT number', 'Routing number']],
		'sentence' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Goes on as a sentence', 'hint' => '“Invoice to …”: with one of these words behind the kind of document it is no heading.',
			'de' => ['oder', 'und', 'zu', 'zur', 'zum', 'an', 'bei', 'mit', 'ist', 'wird', 'wurde', 'werden', 'sind', 'war', 'haben', 'hat', 'kann', 'können', 'bitte'],
			'en' => ['or', 'and', 'to', 'is', 'are', 'was', 'were', 'will', 'has', 'have', 'can', 'may', 'must', 'please', 'for', 'of', 'at', 'by', 'with', 'you', 'we']],
		'field' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Name of a field', 'hint' => '“Invoice date: …” is no heading either.', 'de' => ['Datum', 'Betrag'],
			'en' => ['Number', 'No.' => 'no\.?', 'ID', 'Date', 'Amount', 'Total', 'Address', 'Period', 'Status', 'Terms']],
		'filler' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Says nothing in a heading', 'hint' => 'A heading of the kind of document and only such words is not taken.',
			'de' => ['zwischen', 'über', 'ueber', 'gegen', 'durch', 'nach', 'unter', 'ihre', 'ihren', 'ihrer', 'unsere', 'unser', 'diese', 'dieser', 'eine', 'einer', 'Kopie', 'Seite'],
			'en' => ['between', 'about', 'against', 'through', 'after', 'under', 'from', 'with', 'your', 'ours', 'this', 'these', 'Copy', 'Original', 'Page']],
		'nextblock' => ['group' => 'rest', 'part' => 'subject', 'title' => 'Ends a heading', 'hint' => 'Here the next block of the letterhead begins on the same line. Capital and small letters count here.', 'case' => true,
			'de' => ['Firma', 'Herrn', 'Seite 1' => 'Seite\s+\d', 'Tel.', 'Telefon', 'Kundennummer', 'Kunden-Nr.' => 'Kunden-Nr\.?'],
			'en' => ['Page 1' => 'Page\s+\d', 'Phone', 'Telephone', 'Customer number', 'Customer no.' => 'Customer no\.?', 'Account number', 'Account no.' => 'Account no\.?', 'Bill to', 'Ship to']],
		'dated' => ['group' => 'rest', 'part' => 'date', 'title' => 'Before the date of a document', 'hint' => 'This date counts first, and gives the year in the filing. After it a town counts: “Sampletown, 02.05.2026”.', 'de' => ['*datum'], 'en' => ['date', 'dated']],
		'datedof' => ['group' => 'rest', 'part' => 'date', 'title' => 'Counts when there is no other', 'hint' => '“from 02.05.2026”', 'de' => ['vom'], 'en' => []],
		'datedlast' => ['group' => 'rest', 'part' => 'date', 'title' => 'Counts last of all', 'hint' => 'When the document was brought up to date or printed.',
			'de' => ['Stand', 'Aktualisierung', 'erstellt', 'aktualisiert', 'ausgestellt', 'gedruckt'], 'en' => ['updated', 'issued', 'printed']],
		'notdated' => ['group' => 'rest', 'part' => 'date', 'title' => 'Another date', 'hint' => 'Behind one of these words stands no date of the document, but a birthday, a due date or the date of another letter.',
			'de' => ['*geburt*', '*gebor*', 'geb.' => 'geb\.?', '*fällig*', '*gültig*', '*ablauf*', '*verfall*', '*haltbar*', '*vertrag*', '*eintritt*', '*beginn*', '*zulassung*', '*bestell*', '*auftrag*', '*antrag*', '*liefer*',
				'*schreiben*', '*brief*', '*mail*', '*police*', '*gesetz*', '*ordnung*', '*satzung*', '*fassung*', '*urteil*', '*zeitraum*', '*periode*', 'seit'],
			'en' => ['*birth*', '*born*', '*due*', '*expir*', '*contract*', '*order*', '*since*', '*period*']],
		'until' => ['group' => 'rest', 'part' => 'date', 'title' => 'Between two dates', 'hint' => 'Of a statement’s period the last day counts; a heading ends with its period.', 'de' => ['bis'], 'en' => ['to', 'until', 'through']],
		'periodof' => ['group' => 'rest', 'part' => 'date', 'title' => 'Before the period of a bank statement', 'hint' => '', 'de' => ['Auszug' => 'ausz[uü]ge?', 'Zeitraum'], 'en' => ['Period']],
		'townwords' => ['group' => 'rest', 'part' => 'date', 'title' => 'Beginning of a town’s name', 'hint' => '“Bad Sampletown, 02.05.2026” is a town with a date, two other words are a person.',
			'de' => ['Bad', 'Sankt', 'St.', 'Neu', 'Alt', 'Groß', 'Klein', 'Burg', 'Markt', 'Hann.', 'Castrop'], 'en' => ['New', 'Fort']],
		'no_order' => ['group' => 'rest', 'part' => 'number', 'title' => 'Order number', 'hint' => '',
			'de' => ['Bestellnummer', 'Bestell-Nr.' => 'bestell-?nr\.?', 'Bestellung Nr.' => 'bestellung nr\.?'],
			'en' => ['Order number', 'Order no.' => 'order no\.?', 'Order ID', 'Order#', 'Purchase order' => 'purchase order(?: (?:number|no\.?))?']],
		'no_job' => ['group' => 'rest', 'part' => 'number', 'title' => 'Job number', 'hint' => '',
			'de' => ['Auftragsnummer', 'Auftrags-Nr.' => 'auftrags-?nr\.?'],
			'en' => ['Job number', 'Job no.' => 'job no\.?', 'Work order number', 'Work order no.' => 'work order no\.?']],
		'no_invoice' => ['group' => 'rest', 'part' => 'number', 'title' => 'Invoice number', 'hint' => '',
			'de' => ['Rechnungsnummer', 'Rechnungs-Nr.' => 'rechnungs-?nr\.?', 'Rechnung Nr.' => 'rechnung nr\.?'],
			'en' => ['Invoice number', 'Invoice no.' => 'invoice no\.?', 'Invoice ID', 'Invoice#']],
		'no_receipt' => ['group' => 'rest', 'part' => 'number', 'title' => 'Receipt number', 'hint' => '',
			'de' => ['Belegnummer', 'Beleg-Nr.' => 'beleg-?nr\.?', 'Dokument-Nr.' => 'dokument-?nr\.?', 'Dokumentnummer', 'Quittungsnummer'],
			'en' => ['Receipt number', 'Receipt no.' => 'receipt no\.?', 'Document number', 'Document no.' => 'document no\.?']],
		'no_offer' => ['group' => 'rest', 'part' => 'number', 'title' => 'Quote number', 'hint' => '',
			'de' => ['Angebotsnummer', 'Angebots-Nr.' => 'angebots-?nr\.?', 'Angebot Nr.' => 'angebot nr\.?'],
			'en' => ['Quotation number', 'Quotation no.' => 'quotation no\.?', 'Quote number', 'Quote no.' => 'quote no\.?', 'Estimate number', 'Estimate no.' => 'estimate no\.?', 'Offer number', 'Offer no.' => 'offer no\.?']],
		'no_contract' => ['group' => 'rest', 'part' => 'number', 'title' => 'Contract number', 'hint' => '',
			'de' => ['Vertragsnummer', 'Vertrags-Nr.' => 'vertrags-?nr\.?'],
			'en' => ['Contract number', 'Contract no.' => 'contract no\.?', 'Agreement number', 'Agreement no.' => 'agreement no\.?']],
		'no_policy' => ['group' => 'rest', 'part' => 'number', 'title' => 'Policy number', 'hint' => '',
			'de' => ['Versicherungsscheinnummer', 'Versicherungsschein-Nr.' => 'versicherungsschein-?nr\.?', 'Policennummer', 'Policen-Nr.' => 'policen-?nr\.?', 'Police Nr.' => 'police nr\.?', 'Versicherungsnummer'],
			'en' => ['Policy number', 'Policy no.' => 'policy no\.?', 'Insurance number', 'Insurance no.' => 'insurance no\.?']],
		'no_file' => ['group' => 'rest', 'part' => 'number', 'title' => 'File reference', 'hint' => '',
			'de' => ['Aktenzeichen', 'Geschäftszeichen', 'Az.'],
			'en' => ['Case number', 'Case no.' => 'case no\.?', 'File number', 'File no.' => 'file no\.?', 'Reference number', 'Reference no.' => 'reference no\.?', 'Ref.' => '(?:our |your )?ref\.?', 'Our reference', 'Your reference']],
		'no_tax' => ['group' => 'rest', 'part' => 'number', 'title' => 'Tax number', 'hint' => '',
			'de' => ['Steuernummer', 'Steuer-Nr.' => 'steuer-?nr\.?'],
			'en' => ['Tax reference', 'Tax number', 'Tax ID', 'Taxpayer reference', 'Taxpayer identification number', 'Tax identification number', 'Unique taxpayer reference', 'UTR']],
		'months' => ['group' => 'rest', 'part' => 'date', 'title' => 'Names of the months', 'hint' => 'A name and the number of the month: “Jan = 1”.', 'pairs' => '^[^=]+ = (?:[1-9]|1[0-2])$',
			'any' => ['Januar = 1', 'January = 1', 'Jänner = 1', 'Jan = 1', 'Februar = 2', 'February = 2', 'Feb = 2', 'März = 3', 'Maerz = 3', 'March = 3', 'Mär = 3', 'Mrz = 3', 'Mar = 3',
				'April = 4', 'Apr = 4', 'Mai = 5', 'May = 5', 'Juni = 6', 'June = 6', 'Jun = 6',
				'Juli = 7', 'July = 7', 'Jul = 7', 'August = 8', 'Aug = 8', 'September = 9', 'Sept = 9', 'Sep = 9',
				'Oktober = 10', 'October = 10', 'Okt = 10', 'Oct = 10', 'November = 11', 'Nov = 11', 'Dezember = 12', 'December = 12', 'Dez = 12', 'Dec = 12']],
		'platelabel' => ['group' => 'rest', 'part' => 'number', 'title' => 'Before a number plate', 'hint' => 'For tabs that a template makes for each vehicle.',
			'de' => ['Kennzeichen', 'Kfz-Kennz.' => 'kfz-kennz\w*', 'Amtl. Kennz.' => 'amtl\.?\s*kennz\w*'], 'en' => []],
		'emptytitle' => ['group' => 'rest', 'part' => 'title', 'title' => 'Titles that say nothing', 'hint' => 'Scanners and office programs write such titles into a file, also with a number behind: “Scan 12”. Fundus then shows the file name, and files by it.',
			'de' => ['Foto', 'Bild', 'Gescanntes Dokument', 'Gescanntes Bild', 'Dokument', 'Ohne Titel', 'Unbenannt', 'Unbenanntes Dokument', 'Neues Dokument', 'Titel', 'Druck', 'Druckauftrag', 'Präsentation', 'PowerPoint-Präsentation',
				'Folie', 'Tabelle', 'Mappe', 'Arbeitsblatt', 'Seite', '… Bank Dokument' => '(?:\p{L}+ ){0,2}\p{L}*bank dokument'],
			'en' => ['Photo', 'Image', 'Img', 'Picture', 'Scan', 'Scans', 'Scanned document', 'Scanned image', 'Document', 'Doc', 'PDF', 'Untitled', 'Untitled document', 'Unnamed', 'New document', 'Title', 'Print', 'Presentation',
				'PowerPoint presentation', 'Slide', 'Sheet', 'Book', 'Worksheet', 'Page', 'OCR', 'None', 'Null', 'DSC', 'PXL', '… Bank Document' => '(?:\p{L}+ ){0,2}\p{L}*bank document']],
		'titleprogram' => ['group' => 'rest', 'part' => 'title', 'title' => 'Programs that write their name into the title', 'hint' => '“Microsoft Word - Letter.doc”: the name of the program is left out. A title that is nothing but the name says nothing.',
			'any' => ['FastReport' => 'fast\s?report(?:\s+pdf\s+export)?', 'Microsoft Word' => 'microsoft\s+(?:office\s+)?word', 'Microsoft Excel' => 'microsoft\s+(?:office\s+)?excel', 'Microsoft PowerPoint' => 'microsoft\s+(?:office\s+)?powerpoint',
				'Microsoft Outlook' => 'microsoft\s+(?:office\s+)?outlook', 'Microsoft Publisher' => 'microsoft\s+(?:office\s+)?publisher', 'LibreOffice', 'OpenOffice', 'Pages', 'Adobe InDesign' => 'adobe\s+indesign']],
		'reportprogram' => ['group' => 'rest', 'part' => 'title', 'title' => 'Programs that print reports', 'hint' => 'A title that begins with one of these names says nothing, whatever version stands behind it.',
			'any' => ['FastReport', 'Fast Report', 'Fast Reports', 'Crystal Report', 'Crystal Reports', 'JasperReport', 'JasperReports', 'List & Label' => 'list ?& ?label']],
		// ---- filing by example: which others are like the one filed (Alike)
		'likelabel' => ['group' => 'alike', 'title' => 'Before a number that stays the same', 'hint' => 'Customer number, contract number, meter number: with the same number a document belongs to the same matter. Also as the beginning of a word.',
			'de' => ['Kunden', 'Kd', 'Vertrags', 'Vertragskonto', 'Konto', 'Zähler', 'Zaehler', 'Versicherungsschein', 'Versicherungs', 'Policen', 'Police', 'Mitglieds', 'Objekt', 'Wohnungs', 'Mieter', 'Patienten', 'Depot', 'Kassenzeichen', 'Steuer'],
			'en' => ['Customer', 'Contract', 'Account', 'Meter', 'Policy', 'Member', 'Patient', 'Tenant']],
		'likeplace' => ['group' => 'alike', 'title' => 'Before a place', 'hint' => '“Supply address: …”: what stands behind it is the place the document is about.',
			'de' => ['Lieferstelle', 'Verbrauchsstelle', 'Abnahmestelle', 'Entnahmestelle', 'Objekt', 'Liegenschaft', 'Wohnung', 'Wohneinheit', 'Einheit', 'Lage der Wohnung', 'Leistungsort'],
			'en' => ['Property', 'Premises', 'Supply address', 'Site']],
		'likestreets' => ['group' => 'alike', 'title' => 'Further streets', 'hint' => 'Besides those under “Names of persons”.', 'de' => ['Steig', 'Pfad', 'Promenade'], 'en' => ['Court', 'Square', 'Close', 'Terrace']],
		'likeside' => ['group' => 'alike', 'title' => 'Which flat', 'hint' => 'Behind the street number: tells two flats in one house apart.',
			'de' => ['links', 'rechts', 'mitte', 'vorn', 'vorne', 'hinten', 'Vorderhaus', 'Hinterhaus', 'Seitenflügel', 'Erdgeschoss', 'Dachgeschoss', 'EG', 'DG', 'VH', 'HH', 'SF',
				'2. OG' => '\d{1,2}\.\s?og', '2. Stock' => '\d{1,2}\.\s?stock', '2. Etage' => '\d{1,2}\.\s?etage'], 'en' => ['left', 'right', 'front', 'rear']],
		'likepassing' => ['group' => 'alike', 'title' => 'Another value on every document', 'hint' => 'Lines with one of these words are left out when Fundus looks for what tells two documents apart.',
			'de' => ['Rechnungsnummer' => 'rechnungs?[- ]?(?:nr|nummer)\p{L}*', '*beleg*', '*datum*', '*betrag*', '*summe*', '*saldo*', '*seite*', '*verbrauch*', '*zählerstand*', '*stand', '*fällig*', '*zeitraum*', '*uhr', '*MwSt', '*USt'],
			'en' => ['*date*', '*amount*', '*total*', '*balance*', 'Invoice number' => 'invoice (?:no|number)', '*page*', '*kWh*', '*due*', '*period*', '*VAT']],
		'likeempty' => ['group' => 'alike', 'title' => 'Never the only thing in common', 'hint' => 'A title of one of these words, or of those under “Title”, makes no two documents alike.',
			'de' => ['Datei', 'Anhang'], 'en' => ['Scanned', 'File', 'Unspecified', 'Anonymous', 'Attachment']],
	];
	/** The groups, in their order: name, what is in it, and what Fundus knows without words (rule 7). */
	public const GROUPS = [
		'to' => ['Recipient', 'for whom a document is', 'First of all Fundus reads the recipient in the address field, by its place on the sheet.'],
		'from' => ['Sender', 'from whom it comes', 'First of all Fundus reads the sender in the line above the address, then in the letterhead and at the foot of the page, by its place on the sheet.'],
		'account' => ['Account and bank', 'account number, bank statement, bookings', 'IBAN and BIC Fundus knows by their form, the bank by its directory of bank codes. A bank it does not know is remembered when you name it on a document.'],
		'kind' => ['Kind of document', 'invoice, contract, manual …', 'A document is what it calls itself: first its heading counts, then its own number, the names of its fields, last its title and file name. What a sentence or a table only mentions does not count. One word of your own is enough anywhere. An electronic invoice inside a PDF Fundus knows by its data.'],
		'person' => ['Names of persons', 'given names, titles, what is never a name', 'Whether somebody is recipient or sender is told by the place on the sheet. These lists tell whether a line names a person at all, and where the family name begins.'],
		'rest' => ['Subject, date and numbers', 'invoice number, file reference, period', 'A date and a number Fundus knows by their form. The year in the filing comes from a date in the file name, else from the one on the document, else from the date of the file.'],
		'alike' => ['Similar documents', 'customer number, address, what changes each time', 'When you file a document, Fundus proposes others like it. They are like it when what you tapped, the sender or the kind is the same, and the numbers and addresses that stay the same from document to document. Changes here hold at once.'],
	];
	/** Parts of a group with a heading of their own: name, what they are for. */
	public const PARTS = [
		'signs' => ['Further signs', ''],
		'say' => ['How a kind is called in a search', 'With one of these words the search prefers documents of this kind, and a line beginning with it can be the heading. Your own words from above count here by themselves.'],
		'subject' => ['Subject', ''],
		'date' => ['Date', ''],
		'title' => ['Title', ''],
		'number' => ['Numbers', 'If a document has no heading, Fundus puts the number behind one of these words into its title.'],
	];
	/** Words that joined after 1.3.6.44, with the version: marked as new until the next update. */
	public const SINCE = ['department' => ['Shop' => '1.3.6.81', 'Onlineshop' => '1.3.6.81', 'Mail' => '1.3.6.81', 'Buchhaltung' => '1.3.6.80', 'Rechnungswesen' => '1.3.6.80', 'Rechnungsstelle' => '1.3.6.80', 'Rechnungsversand' => '1.3.6.80', 'Rechnungsabteilung' => '1.3.6.80', 'Rechnungsservice' => '1.3.6.80', 'Abrechnung' => '1.3.6.80', 'Mahnwesen' => '1.3.6.80', 'Forderungsmanagement' => '1.3.6.80', 'Kundenservice' => '1.3.6.80', 'Kundendienst' => '1.3.6.80', 'Kundenbetreuung' => '1.3.6.80', 'Kundencenter' => '1.3.6.80', 'Kundenkommunikation' => '1.3.6.80', 'Bestellservice' => '1.3.6.80', 'Bestellung' => '1.3.6.80', 'Bestellungen' => '1.3.6.80', 'Versand' => '1.3.6.80', 'Vertrieb' => '1.3.6.80', 'Verkauf' => '1.3.6.80', 'Rezeption' => '1.3.6.80', 'Empfang' => '1.3.6.80', 'Zentrale' => '1.3.6.80', 'Sekretariat' => '1.3.6.80', 'Personalabteilung' => '1.3.6.80', 'Abteilung' => '1.3.6.80', 'Nachricht' => '1.3.6.80', 'Accounting' => '1.3.6.80', 'Accounts' => '1.3.6.80', 'Billing' => '1.3.6.80', 'Invoicing' => '1.3.6.80', 'Payment' => '1.3.6.80', 'Payments' => '1.3.6.80', 'Finance' => '1.3.6.80', 'Support' => '1.3.6.80', 'Service' => '1.3.6.80', 'Services' => '1.3.6.80', 'Customer' => '1.3.6.80', 'Care' => '1.3.6.80', 'Sales' => '1.3.6.80', 'Orders' => '1.3.6.80', 'Shipping' => '1.3.6.80', 'Newsletter' => '1.3.6.80', 'News' => '1.3.6.80', 'Team' => '1.3.6.80', 'Notification' => '1.3.6.80', 'Notifications' => '1.3.6.80', 'Mailer' => '1.3.6.80', 'Info' => '1.3.6.80', 'Contact' => '1.3.6.80', 'Kontakt' => '1.3.6.80', 'Helpdesk' => '1.3.6.80', 'Reception' => '1.3.6.80', 'Department' => '1.3.6.80', 'no-reply' => '1.3.6.80', 'noreply' => '1.3.6.80', 'donotreply' => '1.3.6.80', 'do-not-reply' => '1.3.6.80'],
		'notto' => ['Bei Umzug' => '1.3.6.77', 'Wenn unzustellbar' => '1.3.6.77', 'Versicherungsnehmer' => '1.3.6.77', 'Versicherungsnehmerin' => '1.3.6.77', 'vertreten durch' => '1.3.6.77', 'Sachbearbeiter' => '1.3.6.77', 'Sachbearbeiterin' => '1.3.6.77', 'Persönlich' => '1.3.6.77', 'Vertraulich' => '1.3.6.77', 'Einschreiben' => '1.3.6.77', 'Eigentümer' => '1.3.6.77', 'If undelivered' => '1.3.6.77', 'Policyholder' => '1.3.6.77', 'represented by' => '1.3.6.77', 'Personal' => '1.3.6.77', 'Confidential' => '1.3.6.77', 'Registered mail' => '1.3.6.77'],
		'nosender' => ['Vereinbarung' => '1.3.6.78', 'Beschlussanfechtung' => '1.3.6.78', 'Rahmen' => '1.3.6.78', 'Gemeinnützige' => '1.3.6.78', 'Internet' => '1.3.6.77', 'Versammlungsort' => '1.3.6.77', 'Postanschrift' => '1.3.6.77', 'Hausanschrift' => '1.3.6.77', 'Adresse' => '1.3.6.77', 'Abteilung' => '1.3.6.77', 'Abt.' => '1.3.6.77', 'Dezernat' => '1.3.6.77', 'Dienststelle' => '1.3.6.77', 'ETV' => '1.3.6.77', 'Eigentümerversammlung' => '1.3.6.77', 'Objekt' => '1.3.6.77', 'Kontakt' => '1.3.6.77', 'Buchhaltung' => '1.3.6.77', 'E-Mail' => '1.3.6.77', 'Info' => '1.3.6.77', 'Koordinierungsstelle' => '1.3.6.77', 'Veranstaltung' => '1.3.6.77', 'Vollmacht' => '1.3.6.77', 'Vorsorgevollmacht' => '1.3.6.77', 'Geburtsurkunde' => '1.3.6.77', 'Urkunde' => '1.3.6.77', 'Bescheinigung' => '1.3.6.77', 'Umlaufbeschluss' => '1.3.6.77', 'Beschluss' => '1.3.6.77', 'Protokoll' => '1.3.6.77', 'Ergebnisprotokoll' => '1.3.6.77', 'Tagesordnung' => '1.3.6.77', 'Antrag' => '1.3.6.77', 'Genehmigung' => '1.3.6.77', 'SEPA' => '1.3.6.77', 'Lastschriftmandat' => '1.3.6.77', 'Stempel' => '1.3.6.77', 'Unterschrift' => '1.3.6.77', 'Anschrift' => '1.3.6.77', 'Absender' => '1.3.6.77', 'Rücksendung' => '1.3.6.77', 'Beginn' => '1.3.6.77', 'Ende' => '1.3.6.77', 'Seite' => '1.3.6.77', 'Datum' => '1.3.6.77', 'Uhr' => '1.3.6.77', 'Inhalt' => '1.3.6.77', 'Merkblatt' => '1.3.6.77', 'Formular' => '1.3.6.77', 'Vertrag' => '1.3.6.77', 'Mietvertrag' => '1.3.6.77', 'Kaufvertrag' => '1.3.6.77', 'Allgemeine Geschäftsbedingungen' => '1.3.6.77', 'Sachverständige' => '1.3.6.77', 'Sachverständigen' => '1.3.6.77', 'Startseite' => '1.3.6.77', 'Bei' => '1.3.6.77', 'Nach' => '1.3.6.77', 'Zwischen' => '1.3.6.77', 'Wegen' => '1.3.6.77', 'Kunde' => '1.3.6.77', 'Kundennummer' => '1.3.6.77', 'Thema' => '1.3.6.77', 'Betreff' => '1.3.6.77', 'Power of attorney' => '1.3.6.77', 'Certificate' => '1.3.6.77', 'Minutes' => '1.3.6.77', 'Agenda' => '1.3.6.77', 'Application' => '1.3.6.77', 'Approval' => '1.3.6.77', 'Signature' => '1.3.6.77', 'Stamp' => '1.3.6.77', 'Address' => '1.3.6.77', 'Sender' => '1.3.6.77', 'Begin' => '1.3.6.77', 'End' => '1.3.6.77', 'Page' => '1.3.6.77', 'Date' => '1.3.6.77', 'Contents' => '1.3.6.77', 'Form' => '1.3.6.77', 'Contract' => '1.3.6.77', 'Terms and conditions' => '1.3.6.77', 'Copyright' => '1.3.6.77', 'All rights reserved' => '1.3.6.77', 'After' => '1.3.6.77', 'Before' => '1.3.6.77', 'Between' => '1.3.6.77', 'Article' => '1.3.6.77', 'Abstract' => '1.3.6.77', 'Subject' => '1.3.6.77', 'Customer' => '1.3.6.77', 'Registration number' => '1.3.6.77'],
		'leadin' => ['Produkt der' => '1.3.6.77', 'Umsatzsteuernummer der' => '1.3.6.77', 'Umsatzsteuernummer' => '1.3.6.77', 'USt-IdNr. der' => '1.3.6.77', 'Herausgeber' => '1.3.6.77', 'Herausgegeben von' => '1.3.6.77', 'Impressum' => '1.3.6.77', 'Ein Unternehmen der' => '1.3.6.77', 'Copyright' => '1.3.6.77', 'Published by' => '1.3.6.77', 'VAT number of' => '1.3.6.77', 'A company of' => '1.3.6.77', '©' => '1.3.6.77', '(c)' => '1.3.6.77'],
		'mailfrom' => ['Von' => '1.3.6.77', 'Absender' => '1.3.6.77', 'From' => '1.3.6.77', 'Sender' => '1.3.6.77'],
		'dear' => ['Sehr geehrte' => '1.3.6.77', 'Sehr geehrter' => '1.3.6.77', 'Liebe' => '1.3.6.77', 'Lieber' => '1.3.6.77', 'Guten Tag' => '1.3.6.77', 'Hallo' => '1.3.6.77', 'Dear' => '1.3.6.77', 'To whom it may concern' => '1.3.6.77'],
		'nomail' => ['berlin' => '1.3.6.77', 'brandenburg' => '1.3.6.77', 'bayern' => '1.3.6.77', 'hamburg' => '1.3.6.77', 'bremen' => '1.3.6.77', 'hessen' => '1.3.6.77', 'niedersachsen' => '1.3.6.77', 'nrw' => '1.3.6.77', 'sachsen' => '1.3.6.77', 'thueringen' => '1.3.6.77', 'saarland' => '1.3.6.77', 'bund' => '1.3.6.77', 'admin' => '1.3.6.77', 'ewe' => '1.3.6.77', 'snafu' => '1.3.6.77'],
		'mr' => ['Hern' => '1.3.6.77', 'Fau' => '1.3.6.77'],
		'states' => ['AL' => '1.3.6.74', 'AK' => '1.3.6.74', 'AZ' => '1.3.6.74', 'AR' => '1.3.6.74', 'CA' => '1.3.6.74', 'CO' => '1.3.6.74', 'CT' => '1.3.6.74', 'DE' => '1.3.6.74', 'FL' => '1.3.6.74', 'GA' => '1.3.6.74', 'HI' => '1.3.6.74', 'ID' => '1.3.6.74', 'IL' => '1.3.6.74', 'IN' => '1.3.6.74', 'IA' => '1.3.6.74', 'KS' => '1.3.6.74', 'KY' => '1.3.6.74', 'LA' => '1.3.6.74', 'ME' => '1.3.6.74', 'MD' => '1.3.6.74', 'MA' => '1.3.6.74', 'MI' => '1.3.6.74', 'MN' => '1.3.6.74', 'MS' => '1.3.6.74', 'MO' => '1.3.6.74', 'MT' => '1.3.6.74', 'NE' => '1.3.6.74', 'NV' => '1.3.6.74', 'NH' => '1.3.6.74', 'NJ' => '1.3.6.74', 'NM' => '1.3.6.74', 'NY' => '1.3.6.74', 'NC' => '1.3.6.74', 'ND' => '1.3.6.74', 'OH' => '1.3.6.74', 'OK' => '1.3.6.74', 'OR' => '1.3.6.74', 'PA' => '1.3.6.74', 'RI' => '1.3.6.74', 'SC' => '1.3.6.74', 'SD' => '1.3.6.74', 'TN' => '1.3.6.74', 'TX' => '1.3.6.74', 'UT' => '1.3.6.74', 'VT' => '1.3.6.74', 'VA' => '1.3.6.74', 'WA' => '1.3.6.74', 'WV' => '1.3.6.74', 'WI' => '1.3.6.74', 'WY' => '1.3.6.74', 'DC' => '1.3.6.74', 'AB' => '1.3.6.74', 'BC' => '1.3.6.74', 'MB' => '1.3.6.74', 'NB' => '1.3.6.74', 'NS' => '1.3.6.74', 'ON' => '1.3.6.74', 'QC' => '1.3.6.74', 'SK' => '1.3.6.74'],
		'streets' => ['Boulevard' => '1.3.6.74', 'Blvd' => '1.3.6.74', 'Highway' => '1.3.6.74'],
		'community' => ['WEG' => '1.3.6.71', 'Wohnungseigentümergemeinschaft' => '1.3.6.71', 'Wohnungseigentumsgemeinschaft' => '1.3.6.71', 'Eigentümergemeinschaft' => '1.3.6.71',
		'Homeowners Association' => '1.3.6.71', 'Owners Association' => '1.3.6.71', 'Residents Association' => '1.3.6.71', 'HOA' => '1.3.6.71', 'Body Corporate' => '1.3.6.71'],
		'forms' => ['PBC' => '1.3.6.81', 'gGmbH' => '1.3.6.69', 'e. K.' => '1.3.6.69', 'eG' => '1.3.6.69', 'PartG mbB' => '1.3.6.69', 'VVaG' => '1.3.6.69', 'AöR' => '1.3.6.69', 'KdöR' => '1.3.6.69', 'GesmbH' => '1.3.6.69', 'OG' => '1.3.6.69', 'e. U.' => '1.3.6.69', 'FlexCo' => '1.3.6.69', 'Pty Ltd' => '1.3.6.69', 'Pte Ltd' => '1.3.6.69', 'Co., Ltd.' => '1.3.6.69', 'S.A.S.' => '1.3.6.69', 'S.r.l.' => '1.3.6.69', 'Sagl' => '1.3.6.69', 'S.L.' => '1.3.6.69', 'Lda.' => '1.3.6.69', 'Ltda.' => '1.3.6.69', 'Sp. z o.o.' => '1.3.6.69', 's.r.o.' => '1.3.6.69', 'a.s.' => '1.3.6.69', 'd.o.o.' => '1.3.6.69', 'Kft.' => '1.3.6.69', 'Zrt.' => '1.3.6.69', 'Nyrt.' => '1.3.6.69', 'ASA' => '1.3.6.69', 'ApS' => '1.3.6.69', 'Oy' => '1.3.6.69', 'Oyj' => '1.3.6.69', 'OÜ' => '1.3.6.69', 'UAB' => '1.3.6.69', 'EOOD' => '1.3.6.69', 'OOD' => '1.3.6.69', 'A.Ş.' => '1.3.6.69'],
		'short' => ['Kundenservice' => '1.3.6.69', 'Kundendienst' => '1.3.6.69', 'Kundenbetreuung' => '1.3.6.69', 'Newsletter' => '1.3.6.69', 'Support' => '1.3.6.69', 'Team' => '1.3.6.69'], 'nofirm' => ['Sie' => '1.3.6.69', 'wir' => '1.3.6.69', 'you' => '1.3.6.69', 'we' => '1.3.6.69'], 'faculty' => ['Ing' => '1.3.6.63', 'Univ' => '1.3.6.63', 'habil' => '1.3.6.63'],
		'kind_invoice' => ['Kaufbeleg' => '1.3.6.60', 'Kassenbon' => '1.3.6.60', 'Kassenbeleg' => '1.3.6.60'], 'kind_insurance' => ['Versicherungsinformationen' => '1.3.6.60'],
		'holder' => ['Depotinhaber' => '1.3.6.45', 'Depotinhaberin' => '1.3.6.45', 'Depotkunde' => '1.3.6.45', 'Custody account holder' => '1.3.6.45', 'Securities account holder' => '1.3.6.45']];
	/** Whoever is printed as this holds a bank account or a card: such a paper is a statement (PaperRoles, rule 1). A securities account's is not. */
	public const OF_ACCOUNT = ['Kontoinhaber', 'Karteninhaber', 'Account holder', 'Card holder'];

	/** @var ?array<string,array{add?:array<string,list<string>>,off?:list<string>}> what the administrator changed (WordLists); read once per process */
	private static ?array $own = null;
	/** @var array<string,string> patterns already put together */
	private static array $made = [];
	/** @var array<string,array<string,true>> lists as sets */
	private static array $sets = [];
	/** @var array<string,array<string,string>> lists of pairs */
	private static array $maps = [];

	/** What the administrator changed. $set: another one from now on (saved a moment ago, tests). */
	public static function own(?array $set = null): array {
		if ($set !== null) {
			self::$own = $set;
			self::$made = self::$sets = self::$maps = [];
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
		$own = array_filter(self::own(), fn ($id) => !self::atOnce((string)$id), ARRAY_FILTER_USE_KEY);
		return $own === [] ? '' : '-w' . substr(md5((string)json_encode($own)), 0, 8);
	}

	/** Does a change in this list hold at once? What it decides is worked out when it is asked for, nothing of it is kept with the entries. */
	public static function atOnce(string $list): bool {
		return in_array(self::LISTS[$list]['group'] ?? '', ['alike'], true) || in_array($list, ['nofirst', 'platelabel'], true);
	}

	/** Changes when the names of the months were changed: the years and months kept with the entries' places (DirTree::redate()). */
	public static function monthMark(): string {
		return isset(self::own()['months']) ? '-m' . substr(md5((string)json_encode(self::own()['months'])), 0, 8) : '';
	}

	/** The words of a list as they are shown, built-in and own, without those switched off: shown => pattern. @return array<string,string> */
	private static function active(string $list, string $lang = ''): array {
		$own = self::own()[$list] ?? [];
		$case = !empty(self::LISTS[$list]['case']);
		$out = [];
		foreach ($lang === '' ? ['de', 'en', 'any'] : [$lang] as $l) {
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

	/** A list as one alternation, the longest first; none left: nothing matches. $only: just these of its built-in words; $lang: only one language's. */
	public static function of(string $list, array $only = [], string $lang = ''): string {
		return self::$made[$list . '|' . $lang . '|' . implode('|', $only)] ??= (function () use ($list, $only, $lang): string {
			$words = $only === [] ? self::active($list, $lang) : array_intersect_key(self::active($list, $lang), array_flip($only));
			uksort($words, fn ($a, $b) => mb_strlen((string)$b, 'UTF-8') <=> mb_strlen((string)$a, 'UTF-8'));
			return $words === [] ? '(?!)' : implode('|', $words);
		})();
	}

	/** A list of pairs, "left = right": left as Alike::norm() writes it => right; without "=": itself. What was added comes last and holds. @return array<string,string> */
	public static function pairs(string $list): array {
		return self::$maps[$list] ??= (function () use ($list): array {
			$out = [];
			foreach (array_keys(self::active($list)) as $w) {
				$p = array_map('trim', explode('=', (string)$w, 2));
				$out[trim(Alike::norm($p[0]))] = $p[1] ?? $p[0];
			}
			return $out;
		})();
	}

	/** Only the words the administrator added, as one alternation; '' none. */
	public static function added(string $list): string {
		$case = !empty(self::LISTS[$list]['case']);
		return implode('|', array_map(fn ($w) => self::pattern($w, $case), self::addedWords($list)));
	}

	/** The words the administrator added, as typed. @return list<string> */
	public static function addedWords(string $list): array {
		return array_merge([], ...array_values(self::own()[$list]['add'] ?? []));
	}

	/** A list for a text made by Alike::norm(): its words written so, too. */
	public static function normed(string $list): string {
		return self::$made['~' . $list] ??= implode('|', array_map(fn ($w) => preg_quote($w, '/'), array_filter(array_unique(array_map(fn ($w) => trim(Alike::norm($w)), self::words($list))), fn ($w) => $w !== ''))) ?: '(?!)';
	}

	/** Is this word, in small letters, in the list? For long lists asked often. */
	public static function has(string $list, string $word): bool {
		self::$sets[$list] ??= array_fill_keys(self::words($list), true);
		return isset(self::$sets[$list][$word]);
	}

	/** The words that name a kind of document in a search, small letters: the list's, and those added to recognise it by. @return list<string> */
	public static function named(string $kind): array {
		return array_values(array_unique(array_merge(self::words('say_' . $kind), self::bare(self::addedWords('kind_' . $kind)))));
	}

	/** A list as delivered, small letters. @return list<string> */
	public static function delivered(string $list): array {
		$out = [];
		foreach (['de', 'en', 'any'] as $l) {
			foreach (self::LISTS[$list][$l] ?? [] as $k => $v) {
				$out[] = mb_strtolower(is_int($k) ? $v : $k, 'UTF-8');
			}
		}
		return $out;
	}

	/** Words without their stars, small letters. @param list<string> $words @return list<string> */
	public static function bare(array $words): array {
		return array_map(fn ($w) => mb_strtolower(trim($w, '* '), 'UTF-8'), $words);
	}

	/** A list as plain words in small letters. @return list<string> */
	public static function words(string $list): array {
		return array_map(fn ($w) => mb_strtolower((string)$w, 'UTF-8'), array_keys(self::active($list)));
	}
}
