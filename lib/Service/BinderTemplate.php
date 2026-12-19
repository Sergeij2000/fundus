<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The filing Fundus proposes to a private person at the start (1.2.7.1, agreed with Jo): binders by area of life,
 * every insurance in "Insurance" (moved to "Vehicles" later by whoever wants it there), "Hobby and clubs" for all.
 * Names are English sources (translated); the words are those of German documents. A tab marked star is made from
 * the user's own documents: a tab per number plate, per craftsman, per shop (three documents at least).
 *   key => [name, rules, tabs (same form), star, except (keys)]
 */
final class BinderTemplate {
	public const MIN_STAR = 3;

	public static function tree(): array {
		$t = fn (string $key, string $name, array $rules = [], array $tabs = [], string $star = '', array $except = []) =>
			['key' => $key, 'name' => $name, 'rules' => $rules, 'tabs' => $tabs, 'star' => $star, 'except' => $except];
		return [
			$t('health', 'Health', ['words' => ['Arzt', 'Ärztin', 'Praxis', 'Klinik', 'Krankenhaus', 'Patient', 'Patientin', 'Diagnose', 'Befund',
				'Apotheke', 'Therapie', 'Rezept', 'Zahnarzt']], [
				$t('health.letters', "Doctor's letters", ['types' => ['medical']]),
				$t('health.lab', 'Lab reports', ['types' => ['lab']]),
				$t('health.rx', 'Prescriptions', ['words' => ['Rezept', 'Verordnung', 'Arzneimittel']]),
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
			$t('craft', 'Craftsmen', ['words' => ['Handwerker', 'Meisterbetrieb', 'Handwerkskammer', 'Arbeitsstunden', 'Montage', 'Monteur', 'Sanitär',
				'Heizungsbau', 'Elektroinstallation', 'Malerbetrieb', 'Dachdecker', 'Tischlerei', 'Schreinerei', 'Fliesenleger', 'Installateur', 'Anfahrtspauschale']], [], 'firms'),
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
		];
	}
}
