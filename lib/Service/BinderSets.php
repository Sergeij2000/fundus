<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * The built-in templates for schools and universities (1.3.1.9, Jo), in the form of BinderTemplate::private(). Several
 * for each, because the papers differ: a teacher files lessons and class tests, the office pupils and purchases, a student
 * scripts and BAföG letters. Names are English sources, the words those of German documents; the English
 * ones stand in BinderWords, every binder with words here needs its list there.
 */
final class BinderSets {
	/** A node. */
	private static function n(string $key, string $name, array $rules = [], array $tabs = [], array $except = []): array {
		return ['key' => $key, 'name' => $name, 'rules' => $rules, 'tabs' => $tabs, 'star' => '', 'except' => $except];
	}

	/** A node with words that also takes what its tabs name: a tab only gets what fits the binder above it. */
	private static function u(string $key, string $name, array $words, array $tabs, array $except = []): array {
		foreach ($tabs as $t) {
			$words = array_merge($words, $t['rules']['words'] ?? []);
		}
		return self::n($key, $name, ['words' => array_values(array_unique($words))], $tabs, $except);
	}

	private static function w(string $key, string $name, string ...$words): array {
		return self::n($key, $name, ['words' => $words]);
	}

	private static function types(string $key, string $name, string ...$types): array {
		return self::n($key, $name, ['types' => $types]);
	}

	/** Pictures and Fundus clips, as in the private person's set. */
	private static function media(): array {
		$clips = self::n('clips', 'Clips', ['media' => 'clips']);
		$clips['star'] = 'clipfolders';
		return [self::n('photos', 'Photos', ['media' => 'images', 'auto' => ['year']]), $clips];
	}

	/** The subjects, for teachers and pupils. */
	private static function subjects(): array {
		return [
			self::w('lessons.german', 'German', 'Deutsch', 'Deutschunterricht', 'Grammatik', 'Rechtschreibung', 'Lektüre'),
			self::w('lessons.maths', 'Mathematics', 'Mathematik', 'Mathe', 'Geometrie', 'Algebra', 'Bruchrechnung', 'Stochastik'),
			self::w('lessons.english', 'English', 'Englisch', 'English', 'Englischunterricht'),
			self::w('lessons.languages', 'Other languages', 'Französisch', 'Spanisch', 'Latein', 'Italienisch', 'Russisch'),
			self::w('lessons.science', 'Science', 'Physik', 'Chemie', 'Biologie', 'Naturwissenschaften', 'Sachunterricht', 'Astronomie'),
			self::w('lessons.society', 'History, politics, geography', 'Geschichte', 'Politik', 'Sozialkunde', 'Geografie', 'Erdkunde', 'Gesellschaftslehre', 'Wirtschaft'),
			self::w('lessons.arts', 'Art and music', 'Kunst', 'Musik', 'Kunstunterricht', 'Musikunterricht', 'Theater'),
			self::w('lessons.sport', 'Sports', 'Sport', 'Sportunterricht', 'Schwimmunterricht', 'Bundesjugendspiele'),
			self::w('lessons.ethics', 'Religion and ethics', 'Religion', 'Religionsunterricht', 'Ethik', 'Philosophie'),
			self::w('lessons.computing', 'Computer science', 'Informatik', 'Programmieren', 'Medienbildung'),
		];
	}

	public static function teacher(): array {
		return [
			// the subjects only among what is a lesson's paper: "Deutsch" alone says nothing
			self::n('lessons', 'Lessons', ['words' => ['Unterricht', 'Unterrichtsentwurf', 'Unterrichtsplanung', 'Unterrichtsmaterial', 'Unterrichtsreihe',
				'Arbeitsblatt', 'Arbeitsblätter', 'Stoffverteilungsplan', 'Lehrplan', 'Kerncurriculum', 'Hausaufgabe', 'Hausaufgaben', 'Tafelbild']], [
				...self::subjects(),
			], ['exams']),
			self::u('classes', 'Classes', ['Klassenbuch', 'Klassenleitung'], [
				self::w('classes.lists', 'Class lists', 'Klassenliste', 'Schülerliste', 'Kursliste', 'Sitzplan'),
				self::w('classes.parents', 'Parents', 'Elternbrief', 'Elternabend', 'Elternsprechtag', 'Elterngespräch', 'Erziehungsberechtigte'),
				self::w('classes.trips', 'Trips', 'Klassenfahrt', 'Wandertag', 'Schulausflug', 'Schullandheim', 'Exkursion'),
			]),
			self::u('exams', 'Exams and grades', [], [
				self::w('exams.papers', 'Class tests', 'Klassenarbeit', 'Klausur', 'Leistungskontrolle', 'Lernerfolgskontrolle', 'Erwartungshorizont', 'Prüfungsaufgaben'),
				self::w('exams.grades', 'Grades', 'Notenliste', 'Notenspiegel', 'Notenübersicht', 'Leistungsbewertung', 'Zensuren'),
				self::w('exams.reports', 'School reports', 'Zeugnis', 'Zeugnisse', 'Halbjahreszeugnis', 'Zeugniskonferenz'),
				self::w('exams.final', 'Final exams', 'Abitur', 'Abiturprüfung', 'Abschlussprüfung', 'Mittlerer Schulabschluss'),
			]),
			self::w('support', 'Support and counselling', 'Förderplan', 'Förderbedarf', 'Nachteilsausgleich', 'Schullaufbahn', 'Schullaufbahnberatung', 'Beratungsgespräch', 'Schulpsychologe', 'Inklusion'),
			self::n('meetings', 'Conferences', ['words' => ['Lehrerkonferenz', 'Gesamtkonferenz', 'Fachkonferenz', 'Schulkonferenz', 'Klassenkonferenz', 'Dienstbesprechung', 'Personalrat']], [
				self::types('meetings.minutes', 'Meeting minutes', 'minutes'),
				self::types('meetings.invitations', 'Invitations', 'invitation'),
			]),
			self::w('organisation', 'School organisation', 'Stundenplan', 'Vertretungsplan', 'Schulordnung', 'Pausenaufsicht', 'Dienstanweisung', 'Rundschreiben', 'Schuljahresplan'),
			self::w('training', 'Further training', 'Fortbildung', 'Lehrerfortbildung', 'Weiterbildung', 'Studientag', 'Teilnahmebescheinigung', 'Fortbildungsveranstaltung'),
			self::n('employment', 'Employment', [], [
				self::types('employment.pay', 'Payslips', 'payslip'),
				self::w('employment.contract', 'Contract and civil service', 'Arbeitsvertrag', 'Verbeamtung', 'Ernennungsurkunde', 'Besoldung', 'Abordnung', 'Versetzungsantrag', 'Dienstherr'),
				self::w('employment.trips', 'Travel expenses', 'Reisekostenabrechnung', 'Reisekosten', 'Dienstreiseantrag', 'Dienstreise'),
			]),
			...self::media(),
		];
	}

	public static function pupil(): array {
		return [
			self::n('lessons', 'Subjects', ['words' => ['Arbeitsblatt', 'Arbeitsblätter', 'Unterricht', 'Hausaufgabe', 'Hausaufgaben', 'Aufgabenblatt', 'Übungsblatt',
				'Hefteintrag', 'Merkblatt', 'Wochenplan']], self::subjects(), ['exams']),
			self::u('learning', 'Learning', [], [
				self::w('learning.summaries', 'Summaries', 'Zusammenfassung', 'Lernzettel', 'Karteikarten', 'Spickzettel'),
				self::w('learning.vocabulary', 'Vocabulary', 'Vokabeln', 'Vokabelliste', 'Vokabeltest', 'Vocabulary'),
				self::w('learning.tutoring', 'Extra lessons', 'Nachhilfe', 'Förderunterricht', 'Lernplan'),
			]),
			self::u('exams', 'Tests and grades', [], [
				self::w('exams.papers', 'Class tests', 'Klassenarbeit', 'Klausur', 'Leistungskontrolle', 'Lernerfolgskontrolle', 'Probearbeit', 'Schulaufgabe'),
				self::w('exams.reports', 'School reports', 'Zeugnis', 'Zeugnisse', 'Halbjahreszeugnis', 'Abschlusszeugnis', 'Lernentwicklungsbericht'),
				self::w('exams.final', 'Final exams', 'Abitur', 'Abiturprüfung', 'Abschlussprüfung', 'Mittlerer Schulabschluss'),
			]),
			self::w('papers', 'Presentations and projects', 'Referat', 'Präsentation', 'Handout', 'Facharbeit', 'Projektarbeit', 'Buchvorstellung', 'Seminararbeit'),
			self::u('school', 'School', [], [
				self::w('school.timetable', 'Timetables', 'Stundenplan', 'Vertretungsplan', 'Klausurplan', 'Ferienplan'),
				self::w('school.letters', 'Letters from the school', 'Elternbrief', 'Elternabend', 'Elternsprechtag', 'Einverständniserklärung', 'Schulordnung'),
				self::w('school.trips', 'Trips', 'Klassenfahrt', 'Wandertag', 'Schulausflug', 'Exkursion', 'Schüleraustausch'),
				self::w('school.certificates', 'Certificates', 'Schulbescheinigung', 'Schülerausweis', 'Entschuldigung', 'Beurlaubung', 'Schulanmeldung'),
			]),
			self::u('career', 'Internships and career', ['Berufsorientierung', 'Berufsberatung', 'Ausbildungsplatz'], [
				self::w('career.internships', 'Internships', 'Praktikum', 'Schülerpraktikum', 'Betriebspraktikum', 'Praktikumsbericht', 'Praktikumsvertrag'),
				self::w('career.applications', 'Applications', 'Bewerbung', 'Lebenslauf', 'Anschreiben'),
			]),
			self::w('activities', 'Clubs and activities', 'Arbeitsgemeinschaft', 'Schülervertretung', 'Schülerzeitung', 'Musikschule', 'Verein', 'Wettbewerb', 'Teilnahmeurkunde'),
			...self::media(),
		];
	}

	public static function schoolAdmin(): array {
		return [
			self::u('pupils', 'Pupils', ['Schülerakte'], [
				self::w('pupils.admission', 'Admission and leaving', 'Schulanmeldung', 'Anmeldebogen', 'Schüleranmeldung', 'Einschulung', 'Schulwechsel', 'Abmeldung'),
				self::w('pupils.certificates', 'Certificates', 'Schulbescheinigung', 'Zeugnis', 'Zeugnisse', 'Abgangszeugnis', 'Abschlusszeugnis'),
				self::w('pupils.absence', 'Absences', 'Beurlaubung', 'Beurlaubungsantrag', 'Fehlzeiten', 'Schulversäumnis', 'Schulpflicht'),
				self::w('pupils.support', 'Support', 'Förderplan', 'Förderbedarf', 'Nachteilsausgleich', 'Schulbegleitung'),
				self::w('pupils.accidents', 'Accidents', 'Schülerunfall', 'Unfallanzeige', 'Unfallkasse', 'Schulunfall'),
			]),
			self::u('staff', 'Staff', ['Personalakte', 'Lehrkraft', 'Lehrkräfte'], [
				self::w('staff.contracts', 'Employment contracts', 'Arbeitsvertrag', 'Änderungsvertrag', 'Ernennungsurkunde'),
				self::w('staff.applications', 'Applications', 'Bewerbung', 'Lebenslauf', 'Stellenausschreibung'),
				self::w('staff.assignment', 'Teaching assignment', 'Deputat', 'Unterrichtsverteilung', 'Lehrerstunden', 'Abordnung', 'Versetzung'),
				self::w('staff.absence', 'Absences', 'Krankmeldung', 'Arbeitsunfähigkeitsbescheinigung', 'Sonderurlaub', 'Elternzeit'),
			]),
			self::n('budget', 'Budget and purchasing', [], [
				self::w('budget.plan', 'Budget', 'Haushaltsplan', 'Schulbudget', 'Haushaltsmittel', 'Mittelabruf', 'Verwendungsnachweis', 'Lernmittel'),
				self::types('budget.offers', 'Offers', 'offer'),
				self::w('budget.orders', 'Orders', 'Bestellung', 'Bestellbestätigung', 'Auftragsbestätigung'),
				self::types('budget.delivery', 'Delivery notes', 'delivery'),
				self::types('budget.invoices', 'Invoices', 'invoice', 'reminder'),
				self::types('budget.statements', 'Bank statements', 'statement'),
			]),
			self::n('authority', 'School board and authorities', ['words' => ['Schulträger', 'Schulamt', 'Schulaufsicht', 'Schulbehörde', 'Bezirksregierung', 'Kultusministerium',
				'Bildungsministerium', 'Senatsverwaltung', 'Erlass', 'Runderlass', 'Verwaltungsvorschrift', 'Schulstatistik']], [
				self::types('authority.notices', 'Notices', 'notice'),
				self::w('authority.rules', 'Decrees and circulars', 'Erlass', 'Runderlass', 'Verwaltungsvorschrift', 'Rundschreiben'),
				self::w('authority.statistics', 'Statistics', 'Schulstatistik', 'Statistik', 'Erhebungsbogen'),
			]),
			self::u('building', 'Building and equipment', ['Schulgebäude', 'Hausmeister', 'Gebäudereinigung', 'Sanierung'], [
				self::w('building.maintenance', 'Maintenance and repairs', 'Wartungsprotokoll', 'Prüfprotokoll', 'Reparaturauftrag', 'Mängelmeldung', 'Schadensmeldung'),
				self::w('building.safety', 'Safety', 'Brandschutz', 'Gefährdungsbeurteilung', 'Arbeitsschutz', 'Fluchtplan', 'Räumungsübung', 'Erste Hilfe'),
				self::w('building.inventory', 'Inventory', 'Inventarliste', 'Inventar', 'Schlüsselverzeichnis', 'Seriennummer'),
			]),
			self::n('contracts', 'Contracts', [], [
				self::w('contracts.services', 'Service providers', 'Dienstleistungsvertrag', 'Wartungsvertrag', 'Servicevertrag', 'Rahmenvertrag'),
				self::w('contracts.software', 'Licences and software', 'Lizenzvertrag', 'Schullizenz', 'Lizenz', 'Softwarelizenz', 'Auftragsverarbeitung'),
				self::w('contracts.rooms', 'Use of rooms', 'Raumvergabe', 'Nutzungsvertrag', 'Nutzungsvereinbarung', 'Turnhalle'),
			]),
			self::n('meetings', 'Conferences', ['words' => ['Lehrerkonferenz', 'Gesamtkonferenz', 'Fachkonferenz', 'Schulkonferenz', 'Elternvertretung', 'Elternbeirat', 'Förderverein', 'Dienstbesprechung', 'Personalrat']], [
				self::types('meetings.minutes', 'Meeting minutes', 'minutes'),
				self::types('meetings.invitations', 'Invitations', 'invitation'),
			]),
			self::w('organisation', 'School organisation', 'Stundenplan', 'Vertretungsplan', 'Schulordnung', 'Schuljahresplan', 'Ferienordnung', 'Schulprogramm', 'Datenschutz'),
			self::w('events', 'Events and trips', 'Klassenfahrt', 'Schulfest', 'Projektwoche', 'Tag der offenen Tür', 'Abschlussfeier', 'Wandertag'),
			// what the school itself writes: its own addresses as sender
			self::n('letters', 'Outgoing letters', ['senders' => [BinderTemplate::OWN], 'types' => ['letter']]),
		];
	}

	public static function research(): array {
		return [
			self::u('courses', 'Courses', ['Lehrveranstaltung', 'Modulhandbuch', 'Semesterplan', 'Vorlesungsverzeichnis'], [
				self::w('courses.lectures', 'Lectures', 'Vorlesung', 'Vorlesungsskript', 'Vorlesungsfolien'),
				self::w('courses.seminars', 'Seminars', 'Seminar', 'Hauptseminar', 'Proseminar', 'Kolloquium', 'Seminarplan'),
				self::w('courses.exercises', 'Exercises', 'Übungsblatt', 'Übungsaufgaben', 'Tutorium', 'Praktikumsanleitung'),
				self::w('courses.evaluation', 'Evaluation', 'Lehrevaluation', 'Lehrveranstaltungsevaluation'),
			], ['exams']),
			self::u('exams', 'Exams and theses', ['Prüfungsordnung', 'Prüfungsamt'], [
				self::w('exams.papers', 'Exam papers', 'Klausur', 'Musterlösung', 'Prüfungsaufgaben', 'Prüfungsprotokoll'),
				self::w('exams.theses', 'Theses', 'Bachelorarbeit', 'Masterarbeit', 'Abschlussarbeit', 'Dissertation', 'Promotion'),
				self::w('exams.reviews', 'Assessments', 'Erstgutachten', 'Zweitgutachten', 'Gutachten'),
				self::w('exams.grades', 'Grades', 'Notenliste', 'Notenspiegel', 'Leistungsnachweis'),
			]),
			self::u('projects', 'Projects and funding', ['Drittmittel', 'Forschungsprojekt', 'Forschungsvorhaben', 'DFG', 'BMBF', 'Horizon Europe'], [
				self::w('projects.applications', 'Proposals for funding', 'Förderantrag', 'Projektantrag', 'Projektskizze', 'Vorhabenbeschreibung'),
				self::w('projects.grants', 'Grants', 'Zuwendungsbescheid', 'Bewilligungsbescheid', 'Bewilligung', 'Förderkennzeichen'),
				self::w('projects.reports', 'Reports', 'Zwischenbericht', 'Abschlussbericht', 'Verwendungsnachweis', 'Sachbericht'),
				self::w('projects.partners', 'Partners and agreements', 'Kooperationsvertrag', 'Konsortialvertrag', 'Geheimhaltungsvereinbarung', 'Kooperationsvereinbarung'),
			]),
			self::u('publications', 'Publications', ['Publikation', 'Publikationsliste', 'ISBN'], [
				self::w('publications.papers', 'Articles', 'DOI', 'ISSN', 'Abstract', 'Keywords', 'arXiv'),
				self::w('publications.manuscripts', 'Manuscripts', 'Manuskript', 'Manuscript', 'Preprint', 'Submission', 'Druckfahne'),
				self::w('publications.reviews', 'Reviews', 'Peer Review', 'Reviewer', 'Referee'),
			]),
			self::n('committees', 'Committees', ['words' => ['Fakultätsrat', 'Fachbereichsrat', 'Institutsrat', 'Berufungskommission', 'Studienkommission', 'Prüfungsausschuss', 'Dekanat', 'Akademischer Senat']], [
				self::types('committees.minutes', 'Meeting minutes', 'minutes'),
				self::types('committees.invitations', 'Invitations', 'invitation'),
			]),
			self::n('trips', 'Business trips and conferences', [], [
				self::w('trips.requests', 'Requests and expenses', 'Dienstreiseantrag', 'Dienstreise', 'Reisekostenabrechnung', 'Reisekosten'),
				self::types('trips.bookings', 'Bookings', 'travel', 'boarding'),
				self::w('trips.conferences', 'Conferences', 'Tagung', 'Tagungsprogramm', 'Konferenz', 'Workshop', 'Symposium', 'Call for Papers'),
			]),
			self::n('purchasing', 'Purchasing', [], [
				self::types('purchasing.offers', 'Offers', 'offer'),
				self::types('purchasing.delivery', 'Delivery notes', 'delivery'),
				self::types('purchasing.invoices', 'Invoices', 'invoice', 'reminder'),
			]),
			self::u('staff', 'Staff', ['Lehrauftrag', 'Lehrbeauftragte'], [
				self::w('staff.contracts', 'Employment contracts', 'Arbeitsvertrag', 'Hilfskraft', 'Hilfskraftvertrag', 'Weiterbeschäftigung'),
				self::w('staff.applications', 'Applications', 'Bewerbung', 'Lebenslauf', 'Stellenausschreibung'),
			]),
			self::n('employment', 'Employment', [], [
				self::types('employment.pay', 'Payslips', 'payslip'),
				self::w('employment.contract', 'Contract and civil service', 'Verbeamtung', 'Ernennungsurkunde', 'Besoldung', 'Berufungsvereinbarung', 'Lehrdeputat'),
			]),
			...self::media(),
		];
	}

	public static function student(): array {
		return [
			// a tab per folder they lie in: students keep a folder per module
			self::n('modules', 'Modules', ['words' => ['Lehrveranstaltung', 'Modulhandbuch', 'Modulbeschreibung', 'Vorlesung', 'Seminar', 'Studienverlaufsplan'], 'auto' => ['folder']], [], ['scripts', 'exams']),
			self::u('scripts', 'Scripts and exercises', [], [
				self::w('scripts.scripts', 'Scripts and slides', 'Skript', 'Vorlesungsskript', 'Vorlesungsfolien', 'Foliensatz'),
				self::w('scripts.exercises', 'Exercises', 'Übungsblatt', 'Übungsaufgaben', 'Tutorium', 'Musterlösung'),
				self::w('scripts.summaries', 'Summaries', 'Zusammenfassung', 'Lernzettel', 'Karteikarten', 'Mitschrift'),
			]),
			self::u('exams', 'Exams', ['Prüfungsordnung', 'Prüfungsamt'], [
				self::w('exams.papers', 'Exam papers', 'Klausur', 'Altklausur', 'Probeklausur'),
				self::w('exams.registration', 'Registrations', 'Prüfungsanmeldung', 'Prüfungsrücktritt', 'Prüfungsplan'),
				self::w('exams.records', 'Grades and certificates', 'Leistungsnachweis', 'Leistungsübersicht', 'Notenspiegel', 'Notenauszug', 'Transcript of Records'),
			]),
			self::w('papers', 'Term papers and presentations', 'Hausarbeit', 'Seminararbeit', 'Referat', 'Handout', 'Essay'),
			self::w('thesis', 'Thesis', 'Bachelorarbeit', 'Masterarbeit', 'Abschlussarbeit', 'Diplomarbeit', 'Exposé', 'Bachelorthesis', 'Masterthesis'),
			self::w('enrolment', 'Enrolment', 'Immatrikulation', 'Immatrikulationsbescheinigung', 'Studienbescheinigung', 'Rückmeldung', 'Semesterbeitrag', 'Semesterticket', 'Zulassungsbescheid', 'Exmatrikulation'),
			self::n('money', 'BAföG and finances', [], [
				self::w('money.bafoeg', 'BAföG', 'BAföG', 'Ausbildungsförderung', 'Studierendenwerk', 'Studentenwerk'),
				self::w('money.grants', 'Scholarships', 'Stipendium', 'Stipendiat', 'Deutschlandstipendium'),
				self::w('money.loans', 'Loans', 'Studienkredit', 'KfW-Studienkredit', 'Bildungskredit'),
				self::types('money.statements', 'Bank statements', 'statement'),
				self::types('money.invoices', 'Invoices', 'invoice', 'reminder'),
			]),
			self::n('jobs', 'Internships and jobs', [], [
				self::w('jobs.internships', 'Internships', 'Praktikum', 'Praktikumsvertrag', 'Praktikumsbericht', 'Praktikumszeugnis', 'Praxissemester'),
				self::w('jobs.jobs', 'Jobs', 'Werkstudent', 'Werkstudentenvertrag', 'Minijob', 'Arbeitsvertrag', 'Hilfskraft'),
				self::w('jobs.applications', 'Applications', 'Bewerbung', 'Lebenslauf', 'Anschreiben', 'Motivationsschreiben'),
				self::types('jobs.pay', 'Payslips', 'payslip'),
			]),
			self::w('abroad', 'Semester abroad', 'Auslandssemester', 'Erasmus', 'Learning Agreement', 'DAAD', 'Auslandspraktikum'),
			self::w('home', 'Home', 'Mietvertrag', 'Untermietvertrag', 'Studentenwohnheim', 'Wohnheim', 'Nebenkostenabrechnung', 'Mietkaution'),
			self::w('insurance', 'Insurances', 'Krankenkasse', 'Krankenversicherung', 'Versicherungsschein', 'Versicherungsnummer', 'Haftpflichtversicherung', 'Mitgliedsbescheinigung'),
			...self::media(),
		];
	}
}
