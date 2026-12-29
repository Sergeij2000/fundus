<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The filing Fundus proposes to its users (1.2.7.1; on the admin page since 1.2.7.4, Jo: "the admin chooses the set
 * – a private person's or a company's – and may change it"). Two built-in sets:
 *  - private(): seven numbered binders by area of life (1.3.6.11), see there; every insurance in the second;
 *  - company(): a small business – customers, suppliers, accounting, taxes, staff …; "{own}" among the senders stands
 *    for the company's own mail addresses and domains (set on the admin page): what comes from them is outgoing.
 * Names are English sources (translated); the words are those of German documents, the English ones stand in BinderWords. A node with a star gets its tabs
 * from the user's own documents (three documents at least), its other tabs below each of them:
 *    plates    a tab per number plate                      senders   a tab per sender of the binder's documents
 *    shops     a tab per sender of invoices found in no other binder by words, senders or folders
 *    suppliers a tab per sender of invoices, reminders and delivery notes not from the company itself
 *    clipfolders a tab per folder the binder's clips lie in (any number of clips; 1.2.7.12)
 *    photofolders a tab per folder the binder's photos lie in (three at least); photoyears a tab per year they were
 *    taken; photoyearfolders a tab per year, its folders below it (1.2.7.30)
 * Those for schools and universities are in BinderSets; which there are and who may take them: TemplateList. What the
 * admin changed is stored as one JSON value per template (fundus/binder_template_<id>): base, nodes (key, parent, name,
 * rules, star).
 *   [key, name, rules, tabs (same form), star, except (keys)]
 */
final class BinderTemplate {
	public const MIN_STAR = 3;
	public const STARS = ['plates', 'senders', 'shops', 'suppliers', 'clipfolders', 'photofolders', 'photoyears', 'photoyearfolders'];
	public const OWN = '{own}';
	/**
	 * Built-in sets that were made anew (1.3.6.11): a template changed by the admin before stays as it is, whatever Fundus brings – his page
	 * then says that there is a new one (view(): newer) and offers "Back to the original". Kept with the template: 'set', none: 1.
	 */
	private const SETS = ['private' => 2];
	/** Top binders of the old private set => where their papers are now (carrySkip()). */
	private const MOVED = ['health' => ['personal', 'emergency'], 'insurance' => ['cover'], 'vehicles' => ['living'], 'home' => ['living'], 'craft' => ['living'], 'devices' => ['things'],
		'tax' => ['worktax'], 'bank' => ['money'], 'contracts' => ['living'], 'work' => ['worktax'], 'travel' => ['living'], 'offices' => ['personal', 'emergency'], 'hobby' => ['personal']];

	/**
	 * ===== THE SEVEN BINDERS OF A PRIVATE PERSON (1.3.6.11, Jo) – test: tests/server/template_private.php =====
	 * His order: papers by area of life in seven thick binders, as on a shelf, in place of the twelve subjects before (privateBefore()).
	 *  1. The number belongs to the name: every list of Fundus is alphabetical, without it "Anschaffungen" came first.
	 *  2. The binders themselves have no rules, only their tabs – else a tab would hold only what its binder's words name, too
	 *     (evaluate()). Therefore each tab says all by itself: tabs that lived on their binder's words before ("Doctor's letters" on
	 *     those of "Health") carry them now. The one exception is "2": "Claims" or "Legal protection" need an insurance around them.
	 *  3. A paper may stand in two binders: the living will in 5 and in 7, where it is looked for in an emergency.
	 *  4. A key kept from the old set has the very same words as there; other words, another key. By key and words Fundus knows
	 *     which of a changed template's words are its own (BinderWords rule 3).
	 *  5. Photos and clips stay beside the seven: they are no papers.
	 */
	public static function private(): array {
		$t = fn (string $key, string $name, array $rules = [], array $tabs = [], string $star = '', array $except = []) =>
			['key' => $key, 'name' => $name, 'rules' => $rules, 'tabs' => $tabs, 'star' => $star, 'except' => $except];
		// taken over from the old set as they are (rule 4)
		$old = [];
		$walk = function (array $list) use (&$walk, &$old): void {
			foreach ($list as $n) {
				$old[$n['key']] = $n;
				$walk($n['tabs']);
			}
		};
		$walk(self::privateBefore());
		$health = $old['health']['rules']['words'];
		$powers = ['Patientenverfügung', 'Vorsorgevollmacht', 'Betreuungsverfügung', 'Generalvollmacht', 'Vollmacht für den Todesfall', 'Bankvollmacht'];
		$state = ['Deutsche Rentenversicherung', 'Renteninformation', 'Rentenauskunft', 'Rentenbescheid', 'Versicherungsverlauf', 'Altersrente'];
		$riester = ['Riester', 'Riester-Rente', 'Riester-Vertrag', 'Rürup', 'Rürup-Rente', 'Basisrente', 'Altersvorsorgevertrag', 'Altersvorsorgezulage'];
		$company = ['Betriebsrente', 'Betriebliche Altersversorgung', 'Betriebliche Altersvorsorge', 'Pensionskasse', 'Unterstützungskasse', 'Direktversicherung', 'Versorgungsanstalt'];
		$disability = ['Berufsunfähigkeitsversicherung', 'Berufsunfähigkeit', 'Berufsunfähigkeitsrente', 'Erwerbsunfähigkeitsversicherung'];
		$life = ['Lebensversicherung', 'Risikolebensversicherung', 'Kapitallebensversicherung', 'Private Rentenversicherung', 'Rückkaufswert'];
		$cars = $old['vehicles'];
		$cars['except'] = ['cover'];
		// how the papers lie inside (1.3.6.14, BinderOrder): only levels Fundus fills by itself or with the first name tapped – one nobody has a
		// value for does not show
		$sorted = function (array $tab, string ...$levels): array {
			$tab['rules']['auto'] = $levels;
			return $tab;
		};
		return [
			$t('money', '1 Finance & banking', [], [
				$sorted($t('money.accounts', 'Accounts and cards', ['words' => ['Kontoauszug', 'Kontoauszüge', 'Alter Kontostand', 'Neuer Kontostand', 'Alter Saldo', 'Neuer Saldo', 'Rechnungsabschluss',
					'Kreditkartenabrechnung', 'Kreditkartenumsätze', 'Umsatzübersicht', 'Girokonto', 'Tagesgeldkonto', 'Tagesgeld', 'Festgeldkonto', 'Festgeld', 'Sparkonto', 'Sparbuch']]), 'person', 'bank', 'account', 'year'),
				$old['bank.loans'],
				$sorted($t('money.securities', 'Securities', ['words' => ['Depotauszug', 'Jahresdepotauszug', 'Wertpapierabrechnung', 'Wertpapier', 'Wertpapierdepot', 'Dividende', 'Dividendengutschrift',
					'Depot', 'Aktien', 'ETF', 'Investmentfonds', 'Fondsanteile', 'Sparplan']]), 'person', 'bank', 'account', 'year'),
				$t('money.building', 'Building savings', ['words' => ['Bausparvertrag', 'Bausparkasse', 'Bausparen', 'Bausparsumme', 'Bausparkonto', 'Bauspardarlehen', 'Bausparguthaben']]),
			]),
			$t('cover', '2 Insurance & pensions', ['words' => array_merge($old['insurance']['rules']['words'], $state, $riester, $company, $disability, $life)], [
				$old['insurance.health'], $old['insurance.liability'], $old['insurance.home'], $old['insurance.car'],
				$t('cover.disability', 'Occupational disability', ['words' => $disability]),
				$old['insurance.legal'],
				$t('cover.life', 'Life insurance', ['words' => $life]),
				$old['insurance.claims'],
				$t('cover.state', 'State pension', ['words' => $state]),
				$t('cover.riester', 'Private pension plans', ['words' => $riester]),
				$t('cover.company', 'Company pension', ['words' => $company]),
			]),
			$t('living', '3 Home & everyday life', [], [
				$old['home.rent'],
				$t('living.own', 'Home ownership', [], [
					$t('living.deed', 'Purchase and land register', ['words' => ['Grundbuch', 'Grundbuchauszug', 'Grundbuchamt', 'Auflassung', 'Auflassungsvormerkung', 'Grundschuld',
						'Grundstückskaufvertrag', 'Wohnungskaufvertrag', 'Teilungserklärung', 'Grundsteuerbescheid', 'Grunderwerbsteuer']]),
					$old['home.weg'],
				]),
				$sorted($old['home.utilities'], 'sender', 'year'),
				$sorted($old['contracts.phone'], 'sender', 'year'),
				$t('living.broadcast', 'Broadcasting fee', ['words' => ['Rundfunkbeitrag', 'Rundfunkbeiträge', 'Rundfunkgebühren', 'Beitragsservice', 'GEZ']]),
				$sorted($old['craft'], 'sender', 'year'),
				$cars,
				$old['travel'],
				$old['contracts.subs'],
			]),
			$t('worktax', '4 Work & taxes', [], [
				$old['work.contract'],
				$sorted($old['work.pay'], 'person', 'year'),
				$sorted($t('worktax.certificate', 'Income tax certificates', ['words' => ['Lohnsteuerbescheinigung', 'Elektronische Lohnsteuerbescheinigung', 'Ausdruck der elektronischen Lohnsteuerbescheinigung']]), 'person', 'year'),
				// not the number itself: it stands on every payslip
				$t('worktax.social', 'Social security', ['words' => ['Sozialversicherungsausweis', 'Versicherungsnummernachweis', 'Meldung zur Sozialversicherung', 'Meldebescheinigung zur Sozialversicherung', 'DEÜV-Meldung']]),
				$t('worktax.references', 'Job references', ['words' => ['Arbeitszeugnis', 'Zwischenzeugnis', 'Arbeitgeberzeugnis', 'Arbeitgeberbescheinigung', 'Arbeitsbescheinigung', 'Tätigkeitsnachweis']]),
				$sorted($t('worktax.notices', 'Tax assessment notices', ['words' => $old['tax']['rules']['words'], 'types' => ['notice']]), 'person', 'year'),
				$sorted($t('worktax.receipts', 'Receipts for the tax return', ['words' => ['Zuwendungsbestätigung', 'Spendenbescheinigung', 'Spendenquittung', 'Steuerbescheinigung', 'Jahressteuerbescheinigung',
					'Haushaltsnahe Dienstleistungen', 'Haushaltsnahe Dienstleistung', 'Handwerkerleistungen', 'Kinderbetreuungskosten', 'Bescheinigung für das Finanzamt', 'Vorlage beim Finanzamt']]), 'person', 'year'),
				$old['tax.returns'],
				$old['tax.adviser'],
			]),
			$t('personal', '5 Personal, health & family', [], [
				$old['offices.certs'],
				$old['offices.ids'],
				$t('personal.school', 'School and training certificates', ['words' => ['Zeugnis', 'Schulzeugnis', 'Abiturzeugnis', 'Abschlusszeugnis', 'Jahreszeugnis', 'Halbjahreszeugnis', 'Prüfungszeugnis',
					'Gesellenbrief', 'Meisterbrief', 'Diplomurkunde', 'Bachelorurkunde', 'Masterurkunde', 'Promotionsurkunde']], [], '', ['worktax.references']),
				$sorted($t('personal.vaccination', 'Vaccinations', ['words' => ['Impfpass', 'Impfausweis', 'Impfbescheinigung', 'Impfnachweis', 'Impfzertifikat', 'Schutzimpfung', 'Schutzimpfungen', 'Impfung', 'Impfstoff']]), 'person'),
				$sorted($t('personal.findings', "Doctor's letters and findings", ['words' => $health, 'types' => ['medical', 'lab']]), 'person', 'kind', 'doctor', 'year'),
				// "Verordnung" and "Arzneimittel" were enough below "Health" only: alone the first one names any regulation
				$sorted($t('personal.prescriptions', 'Prescriptions', ['words' => ['Kassenrezept', 'Privatrezept', 'E-Rezept', 'Pharmazentralnummer', 'Arzneimittelverordnung', 'Heilmittelverordnung', 'Hilfsmittelverordnung', 'Rezeptgebühr']]), 'person', 'doctor', 'year'),
				$sorted($t('personal.bills', "Doctor's invoices", ['words' => array_merge($health, ['Privatliquidation', 'Liquidation', 'GOÄ', 'GOZ']), 'types' => ['invoice']]), 'person', 'doctor', 'year'),
				$t('personal.powers', 'Living will and power of attorney', ['words' => $powers]),
				$old['hobby'],
				$t('personal.notices', 'Notices from authorities', ['types' => ['notice']], [], '', ['worktax.notices']),
			]),
			$t('things', '6 Purchases & warranties', [], [
				$old['devices.warranty'],
				$t('things.receipts', 'Purchase receipts', [], [], 'shops'),
			]),
			$t('emergency', '7 Emergencies', [], [
				$t('emergency.powers', 'Powers of attorney and directives', ['words' => $powers]),
				$t('emergency.will', 'Will and funeral provision', ['words' => ['Testament', 'Erbvertrag', 'Erbschein', 'Nachlassgericht', 'Testamentsregister', 'Letzter Wille', 'Bestattungsvorsorge', 'Bestattungsverfügung', 'Sterbegeldversicherung']]),
				$t('emergency.card', 'Emergency card', ['words' => ['Notfallausweis', 'Notfallkarte', 'Notfallkontakte', 'Notfalldaten', 'Notfallmappe', 'Organspendeausweis', 'Blutgruppenausweis', 'Implantatpass', 'Schrittmacherausweis']]),
				$t('emergency.medicines', 'Medication plan and allergies', ['words' => ['Medikationsplan', 'Bundeseinheitlicher Medikationsplan', 'Medikamentenplan', 'Allergiepass', 'Allergieausweis', 'Unverträglichkeiten']]),
			]),
			$old['photos'],
			$old['clips'],
		];
	}

	/**
	 * The private person's set until 1.3.6.9, by subject. Offered to nobody any more: private() takes tabs from it, and its names and words
	 * must stay known – templates changed before and binders taken over still have them (THE NAMES OF A CHANGED TEMPLATE, BinderWords).
	 */
	public static function privateBefore(): array {
		$t = fn (string $key, string $name, array $rules = [], array $tabs = [], string $star = '', array $except = []) =>
			['key' => $key, 'name' => $name, 'rules' => $rules, 'tabs' => $tabs, 'star' => $star, 'except' => $except];
		return [
			// 1.2.7.6: no words of everyday or technical texts ("Praxis", "Diagnose", "Therapie", "Rezept" – Jo: 7,680
			// documents in "Health", cooking recipes in "Prescriptions")
			$t('health', 'Health', ['words' => ['Arzt', 'Ärztin', 'Arztpraxis', 'Zahnarztpraxis', 'Klinik', 'Krankenhaus', 'Patient', 'Patientin',
				'Befund', 'Apotheke', 'Zahnarzt', 'Physiotherapie', 'Heilpraktiker',
				'Arztbrief', 'Befundbericht', 'Entlassungsbericht', 'Entlassbrief', 'Laborbefund', 'Laborbericht']], [
				$t('health.letters', "Doctor's letters", ['types' => ['medical']]),
				$t('health.lab', 'Lab reports', ['types' => ['lab']]),
				$t('health.rx', 'Prescriptions', ['words' => ['Kassenrezept', 'Privatrezept', 'E-Rezept', 'Verordnung', 'Arzneimittel', 'Pharmazentralnummer']]),
				$t('health.invoices', "Doctor's invoices", ['types' => ['invoice']]),
			]),
			$t('insurance', 'Insurances', ['words' => ['Versicherungsschein', 'Versicherungsnummer', 'Versicherungsnehmer', 'Police', 'Policennummer',
				'Beitragsrechnung', 'Versicherungsbeitrag', 'Schadennummer', 'Krankenkasse', 'Versicherungsschutz']], [
				$t('insurance.car', 'Vehicle insurance', ['words' => ['Kfz-Versicherung', 'Kfz-Haftpflicht', 'Kasko', 'Teilkasko', 'Vollkasko', 'Kennzeichen']]),
				$t('insurance.health', 'Health and care insurance', ['words' => ['Krankenversicherung', 'Krankenkasse', 'Pflegeversicherung', 'Zusatzversicherung']]),
				$t('insurance.liability', 'Liability', ['words' => ['Privathaftpflicht', 'Privathaftpflichtversicherung', 'Tierhalterhaftpflicht']]),
				$t('insurance.home', 'Household and building', ['words' => ['Hausrat', 'Hausratversicherung', 'Wohngebäudeversicherung', 'Gebäudeversicherung']]),
				$t('insurance.legal', 'Legal protection', ['words' => ['Rechtsschutz', 'Rechtsschutzversicherung']]),
				$t('insurance.life', 'Life and pension', ['words' => ['Lebensversicherung', 'Rentenversicherung', 'Berufsunfähigkeit', 'Riester']]),
				$t('insurance.claims', 'Claims', ['words' => ['Schadennummer', 'Schadenmeldung', 'Schadensfall', 'Schadenfall']]),
			]),
			$t('vehicles', 'Vehicles', ['words' => ['Kennzeichen', 'Fahrzeug', 'Kfz', 'Fahrzeugschein', 'Zulassungsbescheinigung', 'Hauptuntersuchung', 'Autohaus']], [
				$t('vehicles.workshop', 'Workshop and inspection', ['words' => ['Werkstatt', 'Inspektion', 'Hauptuntersuchung', 'TÜV', 'Reparatur', 'Reifen']]),
				$t('vehicles.tax', 'Vehicle tax', ['words' => ['Kraftfahrzeugsteuer', 'Kfz-Steuer']]),
				$t('vehicles.buy', 'Purchase and registration', ['words' => ['Zulassungsbescheinigung', 'Kaufvertrag', 'Zulassung', 'Fahrzeugbrief']]),
			], 'plates', ['insurance']),
			$t('home', 'Home', [], [
				$t('home.rent', 'Rent and service charges', ['words' => ['Mietvertrag', 'Vermieter', 'Nebenkostenabrechnung', 'Betriebskostenabrechnung', 'Mieterhöhung']]),
				$t('home.weg', 'Property management', ['words' => ['Hausverwaltung', 'Hausgeld', 'Eigentümerversammlung', 'Wohnungseigentümergemeinschaft',
					'WEG', 'Verwalter', 'Verwaltungsbeirat', 'Sonderumlage']], [
					$t('home.weg.minutes', 'Meeting minutes', ['types' => ['minutes']]),
					$t('home.weg.budget', 'Budget plans', ['types' => ['budget']]),
					$t('home.weg.settle', 'Statements of charges', ['types' => ['settlement']]),
					$t('home.weg.invite', 'Invitations', ['types' => ['invitation']]),
				]),
				$t('home.utilities', 'Electricity, gas, water', ['words' => ['Stromrechnung', 'Strom', 'Erdgas', 'Fernwärme', 'Zählerstand', 'Abschlag', 'Stadtwerke', 'Wasserversorgung']]),
			]),
			// 1.2.7.7 (Jo: 2,910 documents, a tab for a COVID working group): only invoices, offers and reminders, no
			// words of other texts ("Arbeitsstunden", "Montage")
			$t('craft', 'Craftsmen', ['words' => ['Handwerker', 'Handwerksbetrieb', 'Meisterbetrieb', 'Handwerkskammer', 'Sanitär', 'Heizungsbau',
				'Elektroinstallation', 'Malerbetrieb', 'Dachdecker', 'Tischlerei', 'Schreinerei', 'Fliesenleger', 'Installateur', 'Anfahrtspauschale'],
				'types' => ['invoice', 'offer', 'reminder']], [], 'senders'),
			$t('devices', 'Devices and purchases', [], [
				$t('devices.warranty', 'Warranty and manuals', ['words' => ['Garantie', 'Seriennummer', 'Bedienungsanleitung', 'Gebrauchsanweisung', 'Benutzerhandbuch']]),
			], 'shops'),
			$t('tax', 'Taxes', ['words' => ['Finanzamt', 'Steuernummer', 'Steuerbescheid', 'Einkommensteuer', 'Steuererklärung', 'Elster', 'Steuerberater',
				'Lohnsteuerbescheinigung', 'Steuer-ID']], [
				$t('tax.notices', 'Tax assessments', ['types' => ['notice']]),
				$t('tax.returns', 'Tax returns', ['words' => ['Steuererklärung', 'Einkommensteuererklärung', 'Elster']]),
				$t('tax.adviser', 'Tax adviser', ['words' => ['Steuerberater', 'Steuerberatung', 'Steuerkanzlei']]),
			]),
			$t('bank', 'Bank and finance', [], [
				$t('bank.statements', 'Bank statements', ['types' => ['statement']]),
				$t('bank.loans', 'Loans', ['words' => ['Darlehen', 'Darlehensvertrag', 'Kreditvertrag', 'Tilgungsplan', 'Ratenkredit']]),
				$t('bank.securities', 'Securities', ['words' => ['Depotauszug', 'Wertpapierabrechnung', 'Wertpapier', 'Dividende', 'Depot']]),
			]),
			$t('contracts', 'Contracts and subscriptions', [], [
				$t('contracts.phone', 'Phone and internet', ['words' => ['Mobilfunk', 'Festnetz', 'Internetanschluss', 'DSL', 'Glasfaser', 'Rufnummer',
					'Telekom', 'Vodafone', 'Telefónica', '1&1']]),
				$t('contracts.subs', 'Subscriptions', ['words' => ['Abonnement', 'Zeitschrift', 'Streaming']]),
			]),
			$t('work', 'Work', [], [
				$t('work.pay', 'Payslips', ['types' => ['payslip']]),
				$t('work.contract', 'Employment contract', ['words' => ['Arbeitsvertrag', 'Arbeitgeber', 'Anstellungsvertrag']]),
				$t('work.certificates', 'Certificates', ['words' => ['Arbeitszeugnis', 'Arbeitgeberbescheinigung', 'Lohnsteuerbescheinigung']]),
			]),
			$t('travel', 'Travel', [], [
				$t('travel.bookings', 'Bookings', ['types' => ['travel']]),
				$t('travel.tickets', 'Boarding passes and tickets', ['types' => ['boarding']]),
			]),
			$t('offices', 'Authorities and certificates', [], [
				$t('offices.ids', 'Identity papers', ['words' => ['Personalausweis', 'Reisepass', 'Führerschein', 'Aufenthaltstitel']]),
				$t('offices.certs', 'Certificates', ['words' => ['Geburtsurkunde', 'Heiratsurkunde', 'Sterbeurkunde', 'Urkunde', 'Meldebescheinigung']]),
				$t('offices.notices', 'Notices', ['types' => ['notice']], [], '', ['tax']),
			]),
			$t('hobby', 'Hobby and clubs', ['words' => ['Verein', 'Mitgliedsbeitrag', 'Mitgliedschaft', 'Vereinsbeitrag', 'Mitgliedsnummer', 'Jahresbeitrag']]),
			// the image files themselves (1.2.7.9, Jo): no other binder takes pictures; automatic tabs per year taken
			// (1.2.7.46; without the photo folders below since 1.3.1.7, Jo)
			$t('photos', 'Photos', ['media' => 'images', 'auto' => ['year']]),
			// every Fundus clip (1.2.7.12, Jo): no other binder takes them; a tab per clip folder (named from the address)
			$t('clips', 'Clips', ['media' => 'clips'], [], 'clipfolders'),
		];
	}

	public static function company(): array {
		$t = fn (string $key, string $name, array $rules = [], array $tabs = [], string $star = '', array $except = []) =>
			['key' => $key, 'name' => $name, 'rules' => $rules, 'tabs' => $tabs, 'star' => $star, 'except' => $except];
		return [
			// what the company sends out: its own addresses as sender (customers by name: their tabs are made by hand)
			$t('customers', 'Customers', ['senders' => [self::OWN]], [
				$t('customers.offers', 'Offers', ['types' => ['offer']]),
				$t('customers.orders', 'Orders', ['words' => ['Auftragsbestätigung', 'Auftrag', 'Bestellung']]),
				$t('customers.invoices', 'Invoices', ['types' => ['invoice', 'reminder']]),
				$t('customers.letters', 'Correspondence', ['types' => ['letter']]),
			]),
			$t('suppliers', 'Suppliers', [], [
				$t('suppliers.orders', 'Orders', ['words' => ['Bestellung', 'Bestellbestätigung', 'Auftragsbestätigung']]),
				$t('suppliers.delivery', 'Delivery notes', ['types' => ['delivery']]),
				$t('suppliers.invoices', 'Invoices', ['types' => ['invoice', 'reminder']]),
			], 'suppliers'),
			$t('accounting', 'Accounting', [], [
				$t('accounting.out', 'Outgoing invoices', ['senders' => [self::OWN], 'types' => ['invoice']]),
				$t('accounting.in', 'Incoming invoices', ['types' => ['invoice']], [], '', ['accounting.out']),
				$t('accounting.statements', 'Bank statements', ['types' => ['statement']]),
				$t('accounting.reminders', 'Payment reminders', ['types' => ['reminder']]),
				$t('accounting.receipts', 'Receipts', ['words' => ['Quittung', 'Kassenbon', 'Kassenbeleg', 'Bewirtungsbeleg']]),
			]),
			$t('tax', 'Taxes', ['words' => ['Finanzamt', 'Steuernummer', 'Umsatzsteuer', 'Steuerbescheid', 'Elster', 'Steuerberater', 'Jahresabschluss',
				'Voranmeldung', 'Gewerbesteuer', 'Körperschaftsteuer']], [
				$t('tax.vat', 'VAT', ['words' => ['Umsatzsteuer-Voranmeldung', 'Voranmeldung', 'Umsatzsteuererklärung', 'Zusammenfassende Meldung']]),
				$t('tax.notices', 'Tax assessments', ['types' => ['notice']]),
				$t('tax.annual', 'Annual accounts', ['words' => ['Jahresabschluss', 'Bilanz', 'Gewinnermittlung', 'Einnahmenüberschussrechnung', 'EÜR']]),
				$t('tax.adviser', 'Tax adviser', ['words' => ['Steuerberater', 'Steuerberatung', 'Steuerkanzlei']]),
			]),
			$t('staff', 'Staff', ['words' => ['Arbeitnehmer', 'Mitarbeiter', 'Personalnummer', 'Arbeitsvertrag', 'Lohnabrechnung', 'Sozialversicherung', 'Bewerbung']], [
				$t('staff.contracts', 'Employment contracts', ['words' => ['Arbeitsvertrag', 'Anstellungsvertrag', 'Änderungsvertrag']]),
				$t('staff.pay', 'Payroll', ['types' => ['payslip']]),
				$t('staff.social', 'Social security', ['words' => ['Sozialversicherung', 'Krankenkasse', 'Beitragsnachweis', 'Meldebescheinigung', 'Berufsgenossenschaft']]),
				$t('staff.applications', 'Applications', ['words' => ['Bewerbung', 'Lebenslauf', 'Anschreiben']]),
			]),
			$t('contracts', 'Contracts', [], [
				$t('contracts.rent', 'Rent and leasing', ['words' => ['Mietvertrag', 'Leasingvertrag', 'Gewerbemietvertrag', 'Leasingrate']]),
				$t('contracts.services', 'Service providers', ['words' => ['Dienstleistungsvertrag', 'Wartungsvertrag', 'Servicevertrag', 'Rahmenvertrag']]),
				$t('contracts.software', 'Licences and software', ['words' => ['Lizenzvertrag', 'Lizenz', 'Softwarelizenz', 'Subscription', 'Abonnement']]),
				$t('contracts.phone', 'Phone and internet', ['words' => ['Mobilfunk', 'Festnetz', 'Internetanschluss', 'DSL', 'Glasfaser', 'Rufnummer']]),
			]),
			$t('insurance', 'Insurances', ['words' => ['Versicherungsschein', 'Versicherungsnummer', 'Versicherungsnehmer', 'Police', 'Policennummer',
				'Beitragsrechnung', 'Schadennummer', 'Versicherungsschutz']], [
				$t('insurance.liability', 'Business liability', ['words' => ['Betriebshaftpflicht', 'Betriebshaftpflichtversicherung', 'Berufshaftpflicht']]),
				$t('insurance.property', 'Contents and building', ['words' => ['Inhaltsversicherung', 'Gebäudeversicherung', 'Elektronikversicherung', 'Geschäftsversicherung']]),
				$t('insurance.vehicles', 'Vehicles', ['words' => ['Kfz-Versicherung', 'Kasko', 'Flottenversicherung', 'Kfz-Haftpflicht']]),
				$t('insurance.claims', 'Claims', ['words' => ['Schadennummer', 'Schadenmeldung', 'Schadensfall', 'Schadenfall']]),
			]),
			$t('fleet', 'Fleet', ['words' => ['Kennzeichen', 'Fahrzeug', 'Kfz', 'Fahrzeugschein', 'Zulassungsbescheinigung', 'Hauptuntersuchung', 'Autohaus']], [
				$t('fleet.workshop', 'Workshop and inspection', ['words' => ['Werkstatt', 'Inspektion', 'Hauptuntersuchung', 'TÜV', 'Reparatur', 'Reifen']]),
				$t('fleet.tax', 'Vehicle tax', ['words' => ['Kraftfahrzeugsteuer', 'Kfz-Steuer']]),
				$t('fleet.leasing', 'Leasing', ['words' => ['Leasingvertrag', 'Leasingrate', 'Leasing']]),
			], 'plates', ['insurance']),
			// the suppliers have their tabs already: here the warranty papers and manuals
			$t('it', 'IT and equipment', [], [
				$t('it.warranty', 'Warranty and manuals', ['words' => ['Garantie', 'Seriennummer', 'Bedienungsanleitung', 'Gebrauchsanweisung', 'Benutzerhandbuch']]),
			]),
			$t('legal', 'Authorities and legal', [], [
				$t('legal.register', 'Commercial register and trade', ['words' => ['Handelsregister', 'Gewerbeanmeldung', 'Gewerbeamt', 'IHK', 'Handwerkskammer']]),
				$t('legal.permits', 'Permits', ['words' => ['Genehmigung', 'Erlaubnis', 'Zulassung', 'Konzession']]),
				$t('legal.lawyer', 'Lawyer', ['words' => ['Rechtsanwalt', 'Rechtsanwältin', 'Kanzlei', 'Mandant', 'Klage', 'Aktenzeichen']]),
				$t('legal.notices', 'Notices', ['types' => ['notice']], [], '', ['tax']),
			]),
			$t('bank', 'Bank and financing', [], [
				$t('bank.credit', 'Credits', ['words' => ['Kreditvertrag', 'Kreditlinie', 'Kontokorrent']]),
				$t('bank.loans', 'Loans', ['words' => ['Darlehen', 'Darlehensvertrag', 'Tilgungsplan']]),
				$t('bank.guarantees', 'Guarantees', ['words' => ['Bürgschaft', 'Avalkredit', 'Aval']]),
			]),
			$t('projects', 'Projects'),
		];
	}

	/**
	 * A built-in set as the admin page edits it: flat, in tree order – key, parent ('' at the top), name (translated
	 * with $tr), rules (with except as keys), star.
	 * @param callable(string):string $tr
	 */
	public static function flat(string $base, callable $tr): array {
		$out = [];
		$walk = function (array $list, string $parent) use (&$walk, &$out, $tr): void {
			foreach ($list as $t) {
				$r = $t['rules'] + ['words' => [], 'senders' => [], 'folders' => [], 'types' => []];
				$r['except'] = $t['except'];
				$out[] = ['key' => $t['key'], 'parent' => $parent, 'name' => $tr($t['name']), 'rules' => $r, 'star' => $t['star']];
				$walk($t['tabs'], $t['key']);
			}
		};
		$walk(match ($base) {
			'private' => self::private(),
			'private_before' => self::privateBefore(),   // for the names and words only
			'company' => self::company(),
			'teacher' => BinderSets::teacher(),
			'schooladmin' => BinderSets::schoolAdmin(),
			'pupil' => BinderSets::pupil(),
			'research' => BinderSets::research(),
			'student' => BinderSets::student(),
			default => [],   // one the admin makes starts empty
		}, '');
		return $out;
	}

	/*
	 * The templates are there for everyone from the start (1.3.1.8, Jo: a user without admin rights was told that a
	 * template is missing and could do nothing about it). Each account chooses its own – somebody with a private and a
	 * company account takes another one in each. The admin may change either for all; what he did not touch is the
	 * built-in set, named in the language of whoever looks.
	 */
	/** The one template kept before 1.3.1.8 becomes the changed one of its kind, and what users find chosen. */
	private static function migrate(\OCP\IConfig $config): void {
		$raw = (string)$config->getAppValue('fundus', 'binder_template', '');
		if ($raw === '') {
			return;
		}
		$v = json_decode($raw, true);
		$base = is_array($v) && ($v['base'] ?? '') === 'company' ? 'company' : 'private';
		// not over a newer one: another process may have done this a moment ago
		if (is_array($v) && is_array($v['nodes'] ?? null) && $v['nodes'] !== [] && (string)$config->getAppValue('fundus', 'binder_template_' . $base, '') === '') {
			$config->setAppValue('fundus', 'binder_template_' . $base, $raw);
			$config->setAppValue('fundus', 'binder_template_meta_' . $base, (string)$config->getAppValue('fundus', 'binder_template_meta', ''));
			$config->setAppValue('fundus', 'binder_base', $base);
		}
		$config->deleteAppValue('fundus', 'binder_template');
		$config->deleteAppValue('fundus', 'binder_template_meta');
	}

	/** Names of the built-in templates in the language of the request. */
	private static function tr(string $x): string {
		try {
			return \OCP\Server::get(BinderService::class)->tr($x);
		} catch (\Throwable $e) {
			return $x;
		}
	}

	/*
	 * ===== THE NAMES OF A CHANGED TEMPLATE (1.3.5.24, Jo) – test: tests/server/template_names.php =====
	 * An account set to English was proposed German binders. As soon as the admin changes one thing in a template, all of
	 * it is kept as text (binder_template_<id>) – in his language, also the names he never touched. The rule since then:
	 *  1. A name Fundus brings along is shown in the reader's language, whichever language the template was kept in. It is
	 *     known by its text, in English or German; a node's own key decides where one German name stands for two English
	 *     ones ("Bescheide"). Nothing stored is changed, so it also works for templates kept long ago.
	 *  2. What the admin named himself stays as he wrote it, for everybody: Fundus cannot translate it.
	 *  3. In the language the template was last edited in (lang) every name is shown exactly as kept: whoever names a binder "Home"
	 *     on a German page does not get another name back.
	 *  4. Only for readers, that is when a translator ($tr) is given. Export and import work with the text as kept.
	 *  5. Binders the account has already, taken over in the other language, are the same ones: BinderService::proposal()
	 *     takes the account's own name for them (sameName), else "Health" would be proposed beside its "Gesundheit".
	 */
	/** Older German names, still in templates kept then. */
	private const OLD_DE = ['Steuer' => 'Taxes'];

	/** Names of the built-in sets: by language, name => English source; and key => sources. */
	private static function names(): array {
		static $n = null;
		if ($n !== null) {
			return $n;
		}
		$j = json_decode((string)@file_get_contents(__DIR__ . '/../../l10n/de.json'), true);
		$de = is_array($j['translations'] ?? null) ? $j['translations'] : [];
		$n = ['en' => [], 'de' => self::OLD_DE, 'key' => []];
		foreach ([...array_keys(TemplateList::BUILTIN), 'private_before'] as $base) {
			foreach (self::flat($base, fn (string $x): string => $x) as $x) {
				$n['en'][$x['name']] = $x['name'];
				$n['de'][(string)($de[$x['name']] ?? $x['name'])] = $x['name'];
				$n['key'][$x['key']][(string)($de[$x['name']] ?? $x['name'])] = $x['name'];
			}
		}
		return $n;
	}

	/** Two names of the same built-in binder, in whatever language each is? */
	public static function sameName(string $a, string $b): bool {
		if (mb_strtolower($a, 'UTF-8') === mb_strtolower($b, 'UTF-8')) {
			return true;
		}
		$n = self::names();
		return ($n['en'][$a] ?? null) !== null && ($n['de'][$b] ?? '') === $a || ($n['en'][$b] ?? null) !== null && ($n['de'][$a] ?? '') === $b;
	}

	/** "de" or "en": what this translator speaks. */
	private static function langOf(callable $tr): string {
		return $tr('Insurances') === 'Insurances' ? 'en' : 'de';
	}

	/** A kept name for a reader (rules 1 and 2). */
	private static function nameFor(array $node, string $lang, callable $tr): string {
		$name = (string)$node['name'];
		$n = self::names();
		if (isset($n[$lang][$name])) {
			return $name;   // in the reader's language already
		}
		$src = $n['key'][$node['key'] ?? ''][$name] ?? $n[$lang === 'de' ? 'en' : 'de'][$name] ?? null;
		return $src === null ? $name : $tr($src);
	}

	/** The template chosen beforehand for accounts that have not chosen themselves. */
	public static function defaultBase(?\OCP\IConfig $config = null): string {
		try {
			$config ??= \OCP\Server::get(\OCP\IConfig::class);
			self::migrate($config);
			$b = (string)$config->getAppValue('fundus', 'binder_base', 'private');
			return TemplateList::exists($config, $b) ? $b : 'private';
		} catch (\Throwable $e) {
			return 'private';
		}
	}

	/**
	 * The account's own choice, else the one chosen beforehand – if it may take them (1.3.1.9); else the first it may.
	 * '': none is offered to it.
	 */
	public static function userBase(string $uid): string {
		try {
			$c = \OCP\Server::get(\OCP\IConfig::class);
			$b = (string)$c->getUserValue($uid, 'fundus', 'filing_base', '');
			$may = TemplateList::allowed($c, $uid);
		} catch (\Throwable $e) {
			return self::defaultBase();
		}
		foreach ([$b, self::defaultBase($c)] as $x) {
			if (in_array($x, $may, true)) {
				return $x;
			}
		}
		return $may[0] ?? '';
	}

	/**
	 * The template of this kind (none named: the one chosen beforehand): base, nodes, custom – changed by the admin.
	 * @param ?callable(string):string $tr the reader's language; none: the built-in set in that of the request, a changed one as kept
	 * @param bool $words also the search words in the reader's language (BinderWords); false: as kept, to change and save them
	 * @return array{base:string,nodes:array,custom:bool}
	 */
	public static function stored(?\OCP\IConfig $config = null, ?string $base = null, ?callable $tr = null, bool $words = true): array {
		$v = null;
		try {
			$config ??= \OCP\Server::get(\OCP\IConfig::class);
			$base = TemplateList::exists($config, $base) ? $base : self::defaultBase($config);
			self::migrate($config);
			$v = json_decode((string)$config->getAppValue('fundus', 'binder_template_' . $base, ''), true);
		} catch (\Throwable $e) {
			$base = isset(TemplateList::BUILTIN[(string)$base]) ? $base : 'private';
		}
		if (!is_array($v) || !is_array($v['nodes'] ?? null)) {
			$nodes = self::flat($base, $tr ?? self::tr(...));
			if ($tr !== null && $words) {
				$nodes = BinderWords::forReader($nodes, $base, self::langOf($tr));
			}
			return ['base' => $base, 'nodes' => $nodes, 'custom' => false];
		}
		// a template kept before 1.2.7.46: its photo ✱ read as automatic tabs
		foreach ($v['nodes'] as &$n) {
			$photoAuto = ['photofolders' => ['folder'], 'photoyears' => ['year'], 'photoyearfolders' => ['year', 'folder']][$n['star'] ?? ''] ?? null;
			if ($photoAuto !== null) {
				$n['star'] = '';
				$n['rules'] = (is_array($n['rules'] ?? null) ? $n['rules'] : []) + ['auto' => $photoAuto];
			}
		}
		unset($n);
		$lang = $tr !== null ? self::langOf($tr) : '';
		if ($tr !== null && ($v['lang'] ?? '') !== $lang) {   // rules 3 and 4 of the names
			foreach ($v['nodes'] as &$n) {
				$n['name'] = self::nameFor($n, $lang, $tr);
			}
			unset($n);
		}
		if ($tr !== null && $words) {
			$v['nodes'] = BinderWords::forReader($v['nodes'], $base, $lang);
		}
		return ['base' => $base, 'nodes' => $v['nodes'], 'custom' => true, 'lang' => (string)($v['lang'] ?? ''), 'set' => (int)($v['set'] ?? 1)];
	}

	/** The company's own mail addresses and domains, set by the admin for all (admin page): what comes from them is the company's. */
	public static function own(?\OCP\IConfig $config = null): array {
		try {
			$config ??= \OCP\Server::get(\OCP\IConfig::class);
			return self::cleanOwn(json_decode($config->getAppValue('fundus', 'binder_own', '[]'), true));
		} catch (\Throwable $e) {
			return [];
		}
	}

	/** Those the account named itself with the template "Company" (1.3.1.8). */
	public static function userOwn(string $uid): array {
		try {
			return self::cleanOwn(json_decode((string)\OCP\Server::get(\OCP\IConfig::class)->getUserValue($uid, 'fundus', 'filing_own', '[]'), true));
		} catch (\Throwable $e) {
			return [];
		}
	}

	/** All that count for this account. */
	public static function ownFor(string $uid): array {
		return array_values(array_unique(array_merge(self::own(), self::userOwn($uid))));
	}

	/** Addresses and domains from a list or a text: lower case, each once, 50 at most. */
	private static function cleanOwn(mixed $own): array {
		$own = is_string($own) ? (preg_split('/[;,\s]+/u', $own) ?: []) : (is_array($own) ? $own : []);
		$list = [];
		foreach ($own as $a) {
			$a = is_scalar($a) ? mb_strtolower(trim((string)$a), 'UTF-8') : '';
			if ($a !== '' && DocTypes::isAddress($a)) {
				$list[$a] = true;
			}
		}
		return array_slice(array_map('strval', array_keys($list)), 0, 50);
	}

	/** What the account chose on its personal page: the template and, for a company, its own addresses. null: as it was. */
	public static function choose(string $uid, ?string $base, mixed $own = null): array {
		$c = \OCP\Server::get(\OCP\IConfig::class);
		if ($base !== null && in_array($base, TemplateList::allowed($c, $uid), true)) {
			$c->setUserValue($uid, 'fundus', 'filing_base', $base);
		}
		if ($own !== null) {
			$c->setUserValue($uid, 'fundus', 'filing_own', (string)json_encode(self::cleanOwn($own)));
		}
		return self::chosen($uid);
	}

	/** For the choice above the proposals: the templates the account may take, and whether the chosen one asks for own addresses. */
	public static function chosen(string $uid, ?callable $tr = null): array {
		$c = \OCP\Server::get(\OCP\IConfig::class);
		$tr ??= self::tr(...);
		$base = self::userBase($uid);
		return ['base' => $base, 'own' => self::userOwn($uid), 'ownAll' => self::own(),
			'templates' => array_map(fn ($id) => ['id' => $id, 'name' => TemplateList::name($c, $id, $tr)], TemplateList::allowed($c, $uid)),
			'ownUsed' => $base !== '' && self::usesOwn(self::stored($c, $base, $tr)['nodes'])];
	}

	/** Whether a rule of the template asks for the own addresses ("{own}" among its senders). */
	private static function usesOwn(array $nodes): bool {
		foreach ($nodes as $n) {
			if (in_array(self::OWN, (array)($n['rules']['senders'] ?? []), true)) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Cleans and keeps what the admin sent: at most 500 nodes, five levels, names 200 characters, keys made where
	 * missing; except only keys of the template; stars only the known ones. @return the template as kept
	 */
	/**
	 * When the template was made and changed last, and how (1.2.7.29, Jo): {created, changed, how} – how: hand, reset,
	 * import; ai: rules adopted from an AI before 1.3.6.12. Templates from before have none until their next change.
	 */
	public static function meta(?\OCP\IConfig $config = null, ?string $base = null): array {
		$config ??= \OCP\Server::get(\OCP\IConfig::class);
		$base = TemplateList::exists($config, $base) ? $base : self::defaultBase($config);
		$m = json_decode((string)$config->getAppValue('fundus', 'binder_template_meta_' . $base, ''), true);
		return is_array($m) ? $m : [];
	}

	public static function save(\OCP\IConfig $config, string $base, array $nodes, ?array $own = null, string $how = 'hand'): array {
		$base = TemplateList::exists($config, $base) ? $base : self::defaultBase($config);
		$m = self::meta($config, $base);
		$was = self::stored($config, $base);
		$new = $how === 'import' || !$was['custom'];
		// by hand all names come from the page, in its language; a file's are unknown
		$lang = $how === 'hand' ? self::langOf(self::tr(...)) : '';
		$config->setAppValue('fundus', 'binder_template_meta_' . $base, (string)json_encode(['created' => $new ? time() : ($m['created'] ?? null), 'changed' => time(),
			'how' => $how === 'import' ? $how : 'hand']));
		$clean = [];
		$keys = [];
		foreach (array_slice($nodes, 0, 500) as $n) {
			if (!is_array($n)) {
				continue;
			}
			$key = preg_replace('/[^A-Za-z0-9._-]/', '', (string)($n['key'] ?? ''));
			if ($key === '' || isset($keys[$key])) {
				$key = 'u' . substr(md5(json_encode($n) . microtime() . count($clean)), 0, 10);
			}
			$name = trim(preg_replace('/\s+/u', ' ', (string)($n['name'] ?? '')) ?? '');
			if ($name === '') {
				continue;
			}
			$keys[$key] = true;
			$star = in_array($n['star'] ?? '', self::STARS, true) ? (string)$n['star'] : '';
			$raw = is_array($n['rules'] ?? null) ? $n['rules'] : [];
			// the photo ✱ of 1.2.7.30 are automatic tabs now (1.2.7.46): they grow with the photos
			$photoAuto = ['photofolders' => ['folder'], 'photoyears' => ['year'], 'photoyearfolders' => ['year', 'folder']][$star] ?? null;
			if ($photoAuto !== null) {
				$star = '';
				$raw['auto'] = ($raw['auto'] ?? []) ?: $photoAuto;
			}
			unset($raw['like'], $raw['unlike']);   // lessons hold what stands on somebody's papers: never in a template (1.3.6.7)
			$r = BinderService::cleanRules($raw);
			$r['auto'] = BinderService::templateLevels($r['auto']);   // no placeholders of one's own (1.3.6.14)
			unset($r['like'], $r['unlike']);
			$r['except'] = array_values(array_filter(array_map('strval', is_array($n['rules']['except'] ?? null) ? $n['rules']['except'] : [])));
			$clean[] = ['key' => $key, 'parent' => preg_replace('/[^A-Za-z0-9._-]/', '', (string)($n['parent'] ?? '')), 'name' => mb_substr($name, 0, 200, 'UTF-8'),
				'rules' => $r, 'star' => $star] + (($n['wl'] ?? '') === 'en' ? ['wl' => 'en'] : []);
		}
		// parents that exist, at most five levels; except only to known keys
		$byKey = array_column($clean, null, 'key');
		$depth = function (string $k, int $g = 0) use (&$depth, $byKey): int {
			$p = $byKey[$k]['parent'] ?? '';
			return $p === '' || !isset($byKey[$p]) || $g > 6 ? 1 : 1 + $depth($p, $g + 1);
		};
		$out = [];
		foreach ($clean as $n) {
			if ($n['parent'] !== '' && !isset($byKey[$n['parent']])) {
				$n['parent'] = '';
			}
			if ($depth($n['key']) > BinderService::MAX_DEPTH) {
				continue;
			}
			$n['rules']['except'] = array_values(array_filter($n['rules']['except'], fn ($k) => isset($byKey[$k]) && $k !== $n['key']));
			$out[] = $n;
		}
		// kept in alphabetical order, a node after its parent (1.2.7.10, Jo: the template shown and arranged A–Z)
		$kids = [];
		foreach ($out as $n) {
			$kids[$n['parent']][] = $n;
		}
		$sorted = [];
		$walk = function (string $p, int $g) use (&$walk, &$sorted, &$kids): void {
			$list = $kids[$p] ?? [];
			usort($list, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
			foreach ($list as $n) {
				$sorted[] = $n;
				if ($g < BinderService::MAX_DEPTH + 1) {
					$walk($n['key'], $g + 1);
				}
			}
		};
		$walk('', 0);
		$out = $sorted;
		$config->setAppValue('fundus', 'binder_template_' . $base, (string)json_encode(['base' => $base, 'lang' => $lang,
			'set' => $new ? self::SETS[$base] ?? 1 : $was['set'], 'nodes' => $out], JSON_UNESCAPED_UNICODE));
		if ($own !== null) {
			$config->setAppValue('fundus', 'binder_own', (string)json_encode(self::cleanOwn($own)));
		}
		return self::stored($config, $base);
	}

	/**
	 * What the admin keeps from the AI is named by top binders (ai_skip). With the new private set "Health" is no binder any more: its
	 * papers would have gone to the AI, unasked. So the binders they are in now are left out, too – once for everybody (AiService) and
	 * whenever an old template gives way to the new set. The old keys stay: another template may have a binder of that key.
	 */
	public static function carrySkip(\OCP\IConfig $config, bool $again = false): void {
		if (!$again && $config->getAppValue('fundus', 'ai_skip_set', '') === '2') {
			return;
		}
		$skip = array_filter((array)(json_decode($config->getAppValue('fundus', 'ai_skip', '[]'), true) ?: []), 'is_string');
		$all = array_values(array_unique(array_merge($skip, ...array_map(fn ($k) => self::MOVED[$k] ?? [], array_values($skip)))));
		if (count($all) > count($skip)) {
			$config->setAppValue('fundus', 'ai_skip', (string)json_encode($all));
		}
		$config->setAppValue('fundus', 'ai_skip_set', '2');
	}

	/** Back to the built-in set. */
	private static function original(\OCP\IConfig $config, string $base): void {
		self::migrate($config);
		$v = self::stored($config, $base);
		if ($base === 'private' && $v['custom'] && $v['set'] < self::SETS['private']) {
			self::carrySkip($config, true);
		}
		$config->deleteAppValue('fundus', 'binder_template_' . $base);
		$config->deleteAppValue('fundus', 'binder_template_meta_' . $base);
	}

	/**
	 * For the pages and the app: offer – the hint at the proposals. template is always true since 1.3.1.8 (both are built
	 * in); it stays in the answer for a page still open from before, whose red hint asks for it.
	 * @return array{template:bool,admin:bool,url:string,offer:bool}
	 */
	public static function filing(string $uid): array {
		return ['template' => true, 'admin' => false, 'url' => '', 'offer' => self::offer($uid)];
	}

	/**
	 * Whether to tell a person that Fundus can propose filing binders (1.3.1.6, Jo): as long as there never were any
	 * and the person did not say "Do not show again" – kept on the server, so it holds on every device. Whoever has
	 * had binders knows them: after a reset it does not come back.
	 */
	private static function offer(string $uid): bool {
		try {
			$c = \OCP\Server::get(\OCP\IConfig::class);
			if ($c->getUserValue($uid, 'fundus', 'filing_offer', '') === 'off' || self::userBase($uid) === '') {
				return false;   // (no template offered to this account: nothing to propose)
			}
			if (\OCP\Server::get(BinderService::class)->nodes($uid) !== []) {
				self::offerOff($uid);
				return false;
			}
			return true;
		} catch (\Throwable $e) {
			return false;
		}
	}

	public static function offerOff(string $uid): void {
		\OCP\Server::get(\OCP\IConfig::class)->setUserValue($uid, 'fundus', 'filing_offer', 'off');
	}

	/**
	 * A node's number for the page: made from its key, so it stays the same whatever is renamed or moved (1.3.2.2 –
	 * before, its place in the alphabetical list: a second change made before the first was answered hit another binder).
	 */
	public static function idOf(string $key): int {
		return 1 + (int)hexdec(substr(md5($key), 0, 12));   // 48 bits: exact in JavaScript too
	}

	/**
	 * The admin page's editor (the same as the personal one, 1.2.7.4): the stored nodes in tree order with numbers
	 * for this answer (id; parent; except as ids), path, depth, star – and base, own, types, max.
	 */
	public static function view(\OCP\IConfig $config, array $types, ?string $base = null, ?callable $tr = null): array {
		$t = self::stored($config, $base, $tr);
		$nodes = $t['nodes'] ?? [];
		$kids = [];
		foreach ($nodes as $n) {
			$kids[$n['parent']][] = $n;
		}
		// alphabetical on the admin page (1.2.7.9, Jo), binders and tabs, as in the users' trees
		foreach ($kids as &$list) {
			usort($list, fn ($a, $b) => BinderService::nameCmp($a['name'], $b['name']));
		}
		unset($list);
		$order = [];
		$walk = function (string $parent, array $path) use (&$walk, &$order, $kids): void {
			foreach ($kids[$parent] ?? [] as $n) {
				$p = array_merge($path, [$n['name']]);
				$order[] = $n + ['path' => $p];
				if (count($p) < BinderService::MAX_DEPTH + 1) {
					$walk($n['key'], $p);
				}
			}
		};
		$walk('', []);
		$num = [];
		foreach ($order as $n) {
			$num[$n['key']] = self::idOf($n['key']);
		}
		$out = [];
		foreach ($order as $n) {
			$r = $n['rules'];
			$r['except'] = array_values(array_filter(array_map(fn ($k) => $num[$k] ?? 0, $r['except'] ?? [])));
			$out[] = ['id' => $num[$n['key']], 'key' => $n['key'], 'parent' => $num[$n['parent']] ?? 0, 'name' => $n['name'], 'depth' => count($n['path']),
				'path' => implode(' › ', $n['path']), 'rules' => $r, 'star' => $n['star']];
		}
		return ['meta' => $t['custom'] ? self::meta($config, $t['base']) : [], 'nodes' => $out, 'base' => $t['base'], 'custom' => $t['custom'],
			'newer' => $t['custom'] && $t['set'] < (self::SETS[$t['base']] ?? 1),   // Fundus brings a newer set than the one this was made from
			'preset' => self::defaultBase($config), 'templates' => TemplateList::view($config, $tr ?? self::tr(...)), 'own' => self::own($config), 'types' => $types, 'levels' => BinderService::builtinLevels($tr ?? self::tr(...)), 'max' => BinderService::MAX_DEPTH];
	}

	/**
	 * A change from the admin page: add (parent, name), set (id, name | rules | star), del (id), reset (back to
	 * the built-in set), preset (what accounts find chosen), own (list), offer (id, on, groups), new (name, from),
	 * rename (name), remove – all for the template named by base. Ids are those of the last view.
	 * @param callable(string):string $tr
	 * @return array{0:array,1:array} the view anew and extras (id of a new node)
	 */
	public static function op(\OCP\IConfig $config, callable $tr, array $types, string $op, array $p): array {
		$extra = [];
		// which is on the page (1.3.1.8); none named: the one chosen beforehand
		$base = (string)($p['base'] ?? '');
		if ($base === '') {
			$base = self::defaultBase($config);
		} elseif (!TemplateList::exists($config, $base)) {
			throw new \InvalidArgumentException('unknown template');
		}
		// the list of the templates (1.3.1.9): offered to whom; own ones made, renamed, removed
		if ($op === 'offer') {
			if (!TemplateList::exists($config, (string)($p['id'] ?? ''))) {
				throw new \InvalidArgumentException('unknown template');
			}
			TemplateList::offer($config, (string)($p['id'] ?? ''), isset($p['on']) ? (bool)$p['on'] : null, is_array($p['groups'] ?? null) ? $p['groups'] : null);
			// the one chosen beforehand no longer offered: the first that is takes its place (1.3.1.11)
			$on = TemplateList::offered($config);
			if ($on !== [] && !in_array(self::defaultBase($config), $on, true)) {
				$config->setAppValue('fundus', 'binder_base', $on[0]);
			}
			return [self::view($config, $types, $base, $tr), $extra];
		}
		if ($op === 'new') {
			$from = (string)($p['from'] ?? '');
			$nodes = $from !== '' && TemplateList::exists($config, $from) ? self::stored($config, $from, $tr, false)['nodes'] : [];
			$id = TemplateList::create($config, (string)($p['name'] ?? ''), $tr);
			self::save($config, $id, $nodes);
			return [self::view($config, $types, $id, $tr), $extra];
		}
		if ($op === 'rename') {
			TemplateList::rename($config, $base, (string)($p['name'] ?? ''), $tr);
			return [self::view($config, $types, $base, $tr), $extra];
		}
		if ($op === 'remove') {
			TemplateList::remove($config, $base);
			self::original($config, $base);
			if ($config->getAppValue('fundus', 'binder_base', '') === $base) {
				$config->deleteAppValue('fundus', 'binder_base');
			}
			return [self::view($config, $types, self::defaultBase($config), $tr), $extra + ['removed' => $base]];
		}
		if ($op === 'reset') {
			if (TemplateList::isOwn($base)) {
				throw new \InvalidArgumentException('no original');
			}
			self::original($config, $base);
			return [self::view($config, $types, $base, $tr), $extra];
		}
		if ($op === 'preset') {
			self::migrate($config);
			$config->setAppValue('fundus', 'binder_base', $base);
			return [self::view($config, $types, $base, $tr), $extra];
		}
		if ($op === 'own') {
			$config->setAppValue('fundus', 'binder_own', (string)json_encode(self::cleanOwn($p['own'] ?? [])));
			return [self::view($config, $types, $base, $tr), $extra];
		}
		$v = self::view($config, $types, $base, $tr);
		$t = self::stored($config, $base, $tr, false);
		$keyOf = array_column($v['nodes'], 'key', 'id');
		$nodes = $t['nodes'];
		$at = function (int $id) use ($keyOf, $nodes): int {
			$k = $keyOf[$id] ?? null;
			foreach ($nodes as $i => $n) {
				if ($n['key'] === $k) {
					return $i;
				}
			}
			throw new \InvalidArgumentException('id');
		};
		$id = (int)($p['id'] ?? 0);
		if ($op === 'add') {
			$parent = (int)($p['parent'] ?? 0);
			$pk = $parent === 0 ? '' : ($keyOf[$parent] ?? null);
			if ($pk === null) {
				throw new \InvalidArgumentException('parent');
			}
			$depth = $parent === 0 ? 1 : 1 + (int)(array_column($v['nodes'], 'depth', 'id')[$parent] ?? 0);
			if ($depth > BinderService::MAX_DEPTH) {
				throw new \InvalidArgumentException('depth');
			}
			$name = trim((string)($p['name'] ?? ''));
			$key = 'u' . substr(md5(uniqid('', true)), 0, 10);
			$nodes[] = ['key' => $key, 'parent' => $pk, 'name' => $name !== '' ? $name : $tr($parent === 0 ? 'New filing binder' : 'New tab'),
				'rules' => BinderService::cleanRules([]), 'star' => ''];
			$saved = self::save($config, $t['base'], $nodes);
			$v = self::view($config, $types, $base, $tr);
			foreach ($v['nodes'] as $n) {
				if ($n['key'] === $key) {
					$extra['id'] = $n['id'];
				}
			}
			unset($saved);
			return [$v, $extra];
		}
		$i = $at($id);
		if ($op === 'set') {
			if (is_string($p['name'] ?? null) && trim($p['name']) !== '') {
				$nodes[$i]['name'] = trim($p['name']);
			}
			if (is_array($p['rules'] ?? null)) {
				$r = $p['rules'];
				$r['except'] = array_values(array_filter(array_map(fn ($x) => $keyOf[(int)$x] ?? '', is_array($r['except'] ?? null) ? $r['except'] : [])));
				$nodes[$i]['rules'] = $r;
				$nodes[$i]['wl'] = self::langOf($tr);   // the words are those of this page (BinderWords, rule 4)
			}
			if (array_key_exists('star', $p)) {
				$nodes[$i]['star'] = (string)$p['star'];
			}
		} elseif ($op === 'move' || $op === 'merge') {
			// 1.2.7.7: moved with all below it, or made one with another (the same as for the users' binders)
			$nodes = self::moveOrMerge($nodes, $nodes[$i]['key'], $keyOf[(int)($p[$op === 'move' ? 'parent' : 'into'] ?? 0)] ?? '', $op === 'merge', $tr);
		} elseif ($op === 'del') {
			$gone = [$nodes[$i]['key'] => true];
			do {
				$more = false;
				foreach ($nodes as $n) {
					if (isset($gone[$n['parent']]) && !isset($gone[$n['key']])) {
						$gone[$n['key']] = true;
						$more = true;
					}
				}
			} while ($more);
			$nodes = array_values(array_filter($nodes, fn ($n) => !isset($gone[$n['key']])));
		} else {
			throw new \InvalidArgumentException('op');
		}
		// keep rules' except as keys for save()
		self::save($config, $t['base'], array_map(function ($n) {
			$n['rules']['except'] = array_values(array_map('strval', $n['rules']['except'] ?? []));
			return $n;
		}, $nodes));
		return [self::view($config, $types, $base, $tr), $extra];
	}

	/** A template node moved below another ('' = to the top) or merged into it, with the same checks as BinderService. */
	private static function moveOrMerge(array $nodes, string $key, string $to, bool $merge, callable $tr): array {
		$byKey = [];
		foreach ($nodes as $i => $n) {
			$byKey[$n['key']] = $i;
		}
		$below = function (string $k) use ($nodes): array {
			$out = [$k];
			for ($j = 0; $j < count($out); $j++) {
				foreach ($nodes as $n) {
					if ($n['parent'] === $out[$j]) {
						$out[] = $n['key'];
					}
				}
			}
			return $out;
		};
		$depth = function (string $k) use ($nodes, $byKey): int {
			$d = 0;
			for ($g = 0; $k !== '' && isset($byKey[$k]) && $g < 8; $g++, $d++) {
				$k = $nodes[$byKey[$k]]['parent'];
			}
			return $d;
		};
		$height = function (string $k) use (&$height, $nodes): int {
			$h = 1;
			foreach ($nodes as $n) {
				if ($n['parent'] === $k) {
					$h = max($h, 1 + $height($n['key']));
				}
			}
			return $h;
		};
		if (!isset($byKey[$key]) || ($to !== '' && !isset($byKey[$to])) || ($merge && $to === '')) {
			throw new \InvalidArgumentException('id');
		}
		if ($to !== '' && in_array($to, $below($key), true)) {
			throw new \InvalidArgumentException($tr('Not into itself or one of its own tabs.'));
		}
		if ($depth($to) + $height($key) - ($merge ? 1 : 0) > BinderService::MAX_DEPTH) {
			throw new \InvalidArgumentException(str_replace('{n}', (string)BinderService::MAX_DEPTH, $tr('At most {n} levels.')));
		}
		$a = $nodes[$byKey[$key]];
		if (!$merge) {
			foreach ($nodes as $n) {
				if ($n['parent'] === $to && $n['key'] !== $key && mb_strtolower($n['name'], 'UTF-8') === mb_strtolower($a['name'], 'UTF-8')) {
					throw new \InvalidArgumentException(str_replace('{name}', $a['name'], $tr('“{name}” is there already – merge them instead.')));
				}
			}
			$nodes[$byKey[$key]]['parent'] = $to;
			return $nodes;
		}
		$b = $nodes[$byKey[$to]];
		$a = BinderWords::forReader([$a], '', $b['wl'] ?? 'de')[0];   // one list has one language
		$ra = $a['rules'] + ['words' => [], 'senders' => [], 'folders' => [], 'types' => [], 'except' => []];
		$rb = $b['rules'] + ['words' => [], 'senders' => [], 'folders' => [], 'types' => [], 'except' => []];
		$empty = fn ($r) => $r['words'] === [] && $r['senders'] === [] && $r['folders'] === [] && $r['types'] === [] && ($r['media'] ?? '') === '';
		$r = $empty($rb) ? $ra : ($empty($ra) ? $rb : $rb);
		if (!$empty($ra) && !$empty($rb)) {
			foreach (['words', 'senders', 'folders'] as $k) {
				$r[$k] = array_values(array_unique(array_merge($rb[$k], $ra[$k])));
			}
			$r['types'] = $ra['types'] !== [] && $rb['types'] !== [] ? array_values(array_unique(array_merge($rb['types'], $ra['types']))) : [];
			$r['media'] = ($ra['media'] ?? '') !== '' ? $ra['media'] : ($rb['media'] ?? '');
		}
		$r['except'] = array_values(array_diff(array_unique(array_merge($rb['except'], $ra['except'])), [$key, $to]));
		$nodes[$byKey[$to]]['rules'] = $r;
		if ($b['star'] === '' && $a['star'] !== '') {
			$nodes[$byKey[$to]]['star'] = $a['star'];
		}
		foreach ($nodes as $n) {
			if ($n['parent'] !== $key) {
				continue;
			}
			$same = null;
			foreach ($nodes as $o) {
				if ($o['parent'] === $to && mb_strtolower($o['name'], 'UTF-8') === mb_strtolower($n['name'], 'UTF-8')) {
					$same = $o['key'];
				}
			}
			if ($same !== null) {
				$nodes = self::moveOrMerge($nodes, $n['key'], $same, true, $tr);
			} else {
				foreach ($nodes as $j => $o) {
					if ($o['key'] === $n['key']) {
						$nodes[$j]['parent'] = $to;
					}
				}
			}
		}
		$nodes = array_values(array_filter($nodes, fn ($n) => $n['key'] !== $key));
		foreach ($nodes as $j => $n) {
			$ex = $n['rules']['except'] ?? [];
			if (in_array($key, $ex, true)) {
				$nodes[$j]['rules']['except'] = array_values(array_diff(array_unique(array_map(fn ($x) => $x === $key ? $to : $x, $ex)), [$n['key']]));
			}
		}
		return $nodes;
	}
}
