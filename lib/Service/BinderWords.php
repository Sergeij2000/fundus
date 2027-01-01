<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * ===== THE SEARCH WORDS OF THE TEMPLATES, BY LANGUAGE (1.3.5.25, Jo) – test: tests/server/template_words.php =====
 * "The search words in the rules must fit the language chosen": an account in English gets English words, one in German
 * German words – never both, a word of one language can mean something else in the other ("Police" is an insurance
 * policy, "Klausur" no clause).
 *  1. The German words stand with the templates (BinderTemplate, BinderSets), the English ones here, a list for each binder that has
 *     words: whole lists, not word by word – offices, taxes and schools differ too much for a dictionary. British and
 *     American words side by side. test: no binder with German words is without a list, no key here without a binder.
 *  2. A binder whose tabs' words are all among its own (BinderSets::u) gets those of its tabs in English, too.
 *  3. A changed template keeps one list, marked with its language (wl: 'en', none: German). For a reader of the other language the
 *     words Fundus brought along go out and its list for that language comes in. Words the admin or the AI added stay, in whatever
 *     language: they are known to fit his documents. No word of Fundus left in a binder: the admin took them out, none come in.
 *  4. Nothing stored is changed by reading; what the admin edits on an English page is kept as he sees it and marked.
 *  5. Binders an account has taken over are its own: their words stay when the language is changed.
 * Choosing words: as for the German ones no words of everyday or technical texts ("record", "claim", "order", "return" alone);
 * two or three words together are looked for as they stand (BinderService::headHits), a plural s is found by itself, "policies" is not.
 * No names with single letters ("T-Mobile"): the index knows only the rest of them.
 */
final class BinderWords {
	private const SUBJECTS = [
		'lessons.german' => ['German', 'German lesson', 'German grammar', 'German vocabulary'],
		'lessons.maths' => ['Mathematics', 'Maths', 'Math', 'Geometry', 'Algebra', 'Fractions', 'Calculus', 'Trigonometry', 'Probability'],
		'lessons.english' => ['English', 'English language', 'English literature', 'Grammar', 'Spelling', 'Reading comprehension', 'Language arts'],
		'lessons.languages' => ['French', 'Spanish', 'Latin', 'Italian', 'Russian', 'Mandarin', 'Foreign language'],
		'lessons.science' => ['Physics', 'Chemistry', 'Biology', 'Science', 'Astronomy'],
		'lessons.society' => ['History', 'Politics', 'Geography', 'Social studies', 'Citizenship', 'Civics', 'Economics'],
		'lessons.arts' => ['Art', 'Music', 'Drama', 'Theatre', 'Theater', 'Art and design'],
		'lessons.sport' => ['Physical education', 'PE lesson', 'Sports day', 'Swimming lesson', 'Athletics'],
		'lessons.ethics' => ['Religious education', 'Religious studies', 'Ethics', 'Philosophy'],
		'lessons.computing' => ['Computer science', 'Computing', 'Programming', 'Coding', 'Media literacy'],
	];

	private const EN = [
		// the seven binders (1.3.6.11); tabs taken over from the old set have their words there
		'private' => [
			'money.accounts' => ['Account statement', 'Bank statement', 'Opening balance', 'Closing balance', 'Credit card statement', 'Current account', 'Checking account', 'Savings account', 'Fixed deposit', 'Certificate of deposit'],
			'money.securities' => ['Securities account', 'Brokerage account', 'Contract note', 'Trade confirmation', 'Dividend', 'Portfolio statement', 'Portfolio', 'Share certificate', 'Shares', 'ETF', 'Mutual fund', 'Investment fund'],
			'money.building' => ['Building society', 'Building savings', 'Home savings', 'Savings and loan contract'],
			'cover' => ['Insurance policy', 'Policy number', 'Policy schedule', 'Policyholder', 'Policy holder', 'Certificate of insurance', 'Insurance premium', 'Premium notice',
				'Claim number', 'Insurance cover', 'Insurance coverage', 'Sum insured', 'Health insurance', 'State pension', 'Pension forecast', 'Pension statement', 'Social Security statement', 'Retirement benefits',
				'Personal pension', 'Private pension', 'Individual retirement account', 'Roth IRA', 'Annuity', 'Workplace pension', 'Company pension', 'Occupational pension', 'Pension scheme', '401k',
				'Income protection', 'Disability insurance', 'Life insurance', 'Life assurance', 'Term life', 'Surrender value'],
			'cover.disability' => ['Income protection', 'Disability insurance', 'Disability benefits', 'Critical illness cover'],
			'cover.life' => ['Life insurance', 'Life assurance', 'Term life', 'Whole life', 'Surrender value'],
			'cover.state' => ['State pension', 'Pension forecast', 'National insurance record', 'Social Security statement', 'Retirement benefits'],
			'cover.riester' => ['Personal pension', 'Private pension', 'Individual retirement account', 'Roth IRA', 'Annuity', 'Retirement plan'],
			'cover.company' => ['Workplace pension', 'Company pension', 'Occupational pension', 'Pension scheme', '401k'],
			'living.deed' => ['Land register', 'Land registry', 'Title deed', 'Title register', 'Deed of sale', 'Mortgage deed', 'Conveyance', 'Property tax', 'Stamp duty'],
			'living.broadcast' => ['TV licence', 'TV Licensing', 'Television licence', 'Broadcasting fee', 'Licence fee'],
			'worktax.certificate' => ['P60', 'P45', 'Form W-2', 'Wage and tax statement', 'Income tax certificate'],
			'worktax.social' => ['Social security card', 'National insurance number', 'National insurance card', 'Social security registration'],
			'worktax.references' => ['Letter of reference', 'Reference letter', 'Employment reference', 'Certificate of employment', 'Employment verification'],
			'worktax.notices' => ['Tax office', 'HMRC', 'HM Revenue', 'Internal Revenue Service', 'IRS', 'Taxpayer', 'Tax return', 'Income tax', 'Tax assessment', 'Tax reference', 'Tax identification number', 'Notice of assessment'],
			'worktax.receipts' => ['Donation receipt', 'Gift aid', 'Charitable contribution', 'Tax certificate', 'Annual tax certificate', 'Form 1099', 'Childcare costs', 'Tax deductible'],
			'personal.school' => ['School report', 'Report card', 'High school diploma', 'Leaving certificate', 'Diploma', 'Degree certificate', 'Academic transcript', 'Apprenticeship certificate', 'Certificate of completion'],
			'personal.vaccination' => ['Vaccination', 'Vaccination record', 'Vaccination certificate', 'Immunisation', 'Immunization', 'Immunization record', 'Vaccine'],
			'personal.findings' => ['Doctor', 'Physician', 'Medical practice', 'Surgery', 'Medical centre', 'Medical center', 'Clinic', 'Hospital', 'Patient', 'Pharmacy', 'Dentist', 'Dental practice',
				'Physiotherapy', 'Physical therapy', 'Discharge summary', 'Referral letter', 'Medical report', 'Laboratory report', 'Lab report'],
			'personal.prescriptions' => ['Prescription', 'Repeat prescription', 'Prescription charge', 'Refills'],
			'personal.bills' => ['Doctor', 'Physician', 'Medical practice', 'Surgery', 'Medical centre', 'Medical center', 'Clinic', 'Hospital', 'Patient', 'Pharmacy', 'Dentist', 'Dental practice',
				'Physiotherapy', 'Physical therapy', 'Medical bill'],
			'personal.powers' => ['Living will', 'Advance directive', 'Advance decision', 'Power of attorney', 'Lasting power of attorney', 'Health care proxy'],
			'emergency.powers' => ['Living will', 'Advance directive', 'Advance decision', 'Power of attorney', 'Lasting power of attorney', 'Health care proxy'],
			'emergency.will' => ['Last will', 'Will and testament', 'Testament', 'Probate', 'Grant of probate', 'Executor', 'Funeral plan', 'Funeral insurance'],
			'emergency.card' => ['Emergency card', 'Emergency contact', 'Emergency contacts', 'Medical ID', 'Organ donor card', 'Blood type card', 'Implant card', 'Pacemaker card'],
			'emergency.medicines' => ['Medication plan', 'Medication list', 'Medication schedule', 'Allergy card', 'Allergies', 'Known allergies'],
		],
		'private_before' => [
			'health' => ['Doctor', 'Physician', 'Medical practice', 'Surgery', 'Medical centre', 'Medical center', 'Clinic', 'Hospital', 'Patient', 'Pharmacy', 'Dentist', 'Dental practice',
				'Physiotherapy', 'Physical therapy', 'Discharge summary', 'Referral letter', 'Medical report', 'Laboratory report', 'Lab report'],
			'health.rx' => ['Prescription', 'Repeat prescription', 'Dosage', 'Medication', 'Dispensed', 'Refills'],
			'insurance' => ['Insurance policy', 'Policy number', 'Policy schedule', 'Policyholder', 'Policy holder', 'Certificate of insurance', 'Insurance premium', 'Premium notice',
				'Claim number', 'Insurance cover', 'Insurance coverage', 'Sum insured', 'Health insurance'],
			'insurance.car' => ['Car insurance', 'Motor insurance', 'Auto insurance', 'Vehicle insurance', 'Third party insurance', 'Comprehensive cover', 'Collision coverage', 'No claims bonus', 'No claims discount'],
			'insurance.health' => ['Health insurance', 'Medical insurance', 'Dental insurance', 'Long-term care insurance', 'Medicare', 'Health plan'],
			'insurance.liability' => ['Liability insurance', 'Personal liability', 'Public liability', 'Umbrella policy'],
			'insurance.home' => ['Home insurance', 'Contents insurance', 'Household insurance', 'Buildings insurance', 'Homeowners insurance', 'Renters insurance'],
			'insurance.legal' => ['Legal expenses insurance', 'Legal protection insurance', 'Legal insurance'],
			'insurance.life' => ['Life insurance', 'Life assurance', 'Pension plan', 'Pension scheme', 'Annuity', 'Income protection', 'Disability insurance', 'Retirement plan'],
			'insurance.claims' => ['Claim number', 'Claim form', 'Claim reference', 'Notice of claim', 'Accident report', 'Loss adjuster', 'Claims adjuster'],
			'vehicles' => ['Vehicle registration', 'Registration number', 'License plate', 'Licence plate', 'Number plate', 'Vehicle identification number', 'VIN', 'MOT test', 'Car dealer', 'Car dealership', 'Mileage', 'Odometer'],
			'vehicles.workshop' => ['Garage', 'Car repair', 'Auto repair', 'Vehicle inspection', 'MOT', 'MOT test', 'Service history', 'Oil change', 'Tyres', 'Tires', 'Brake pads'],
			'vehicles.tax' => ['Vehicle tax', 'Road tax', 'Car tax', 'Vehicle excise duty', 'Registration fee'],
			'vehicles.buy' => ['Vehicle registration certificate', 'Registration certificate', 'Logbook', 'Certificate of title', 'Bill of sale', 'Purchase agreement'],
			'home.rent' => ['Tenancy agreement', 'Rental agreement', 'Lease agreement', 'Landlord', 'Tenant', 'Service charge', 'Rent increase', 'Security deposit'],
			'home.weg' => ['Property management', 'Management company', 'Managing agent', 'Homeowners association', 'Owners association', 'Residents association', 'HOA', 'Condominium', 'Body corporate', 'Special assessment', 'Annual general meeting'],
			'home.utilities' => ['Electricity bill', 'Electricity', 'Gas bill', 'Natural gas', 'District heating', 'Meter reading', 'Water bill', 'Utility bill', 'Energy supplier', 'Water supply', 'Kilowatt hours'],
			'craft' => ['Craftsman', 'Tradesman', 'Contractor', 'Plumber', 'Plumbing', 'Electrician', 'Heating engineer', 'Painter and decorator', 'Roofer', 'Roofing', 'Carpenter', 'Carpentry', 'Joinery', 'Tiler', 'Tiling', 'Call-out charge', 'Call-out fee'],
			'devices.warranty' => ['Warranty', 'AppleCare OR "Extended warranty"', 'Guarantee certificate', 'Serial number', 'Instruction manual', 'User manual', 'User guide', "Owner's manual", 'Operating instructions'],
			'tax' => ['Tax office', 'HMRC', 'HM Revenue', 'Internal Revenue Service', 'IRS', 'Taxpayer', 'Tax return', 'Income tax', 'Tax assessment', 'Tax reference', 'Tax identification number', 'Tax adviser', 'Tax advisor', 'Accountant', 'P60', 'Form W-2'],
			'tax.returns' => ['Tax return', 'Income tax return', 'Self assessment', 'Form 1040'],
			'tax.adviser' => ['Tax adviser', 'Tax advisor', 'Tax consultant', 'Accountant', 'Chartered accountant', 'Certified public accountant'],
			'bank.loans' => ['Loan', 'Loan agreement', 'Mortgage', 'Credit agreement', 'Repayment schedule', 'Personal loan'],
			'bank.securities' => ['Securities account', 'Brokerage account', 'Contract note', 'Trade confirmation', 'Dividend', 'Portfolio statement', 'Share certificate'],
			'contracts.phone' => ['Mobile phone', 'Mobile contract', 'Cell phone', 'Wireless plan', 'Landline', 'Broadband', 'Internet service', 'Fibre', 'Phone number', 'SIM card',
				'Vodafone', 'Verizon', 'Comcast', 'British Telecom'],
			'contracts.subs' => ['Subscription', 'Membership plan', 'Magazine', 'Streaming'],
			'work.contract' => ['Employment contract', 'Contract of employment', 'Employment agreement', 'Offer of employment', 'Employer'],
			'work.certificates' => ['Letter of reference', 'Reference letter', 'Employment reference', 'Certificate of employment', 'Employment verification', 'P45', 'P60', 'Form W-2'],
			'offices.ids' => ['Identity card', 'ID card', 'Passport', 'Driving licence', "Driver's license", 'Residence permit', 'Green card'],
			'offices.certs' => ['Birth certificate', 'Marriage certificate', 'Death certificate', 'Certificate of residence', 'Proof of residence', 'Deed poll', 'Notary public'],
			'hobby' => ['Sports club', 'Membership fee', 'Membership dues', 'Club membership', 'Membership number', 'Annual subscription', 'Annual dues'],
		],
		'company' => [
			'customers.orders' => ['Order confirmation', 'Purchase order', 'Sales order'],
			'suppliers.orders' => ['Purchase order', 'Order confirmation', 'Order acknowledgement'],
			'accounting.receipts' => ['Receipt', 'Till receipt', 'Sales receipt', 'Entertainment expenses', 'Petty cash'],
			'tax' => ['Tax office', 'HMRC', 'HM Revenue', 'Internal Revenue Service', 'IRS', 'Value added tax', 'VAT return', 'Sales tax', 'Tax assessment', 'Tax adviser', 'Tax advisor', 'Annual accounts',
				'Corporation tax', 'Corporate tax', 'Business rates', 'Business tax', 'Tax return', 'Employer Identification Number'],
			'tax.vat' => ['VAT return', 'Value added tax', 'VAT registration', 'EC sales list', 'Sales tax', 'Sales tax return'],
			'tax.annual' => ['Annual accounts', 'Financial statements', 'Balance sheet', 'Profit and loss', 'Income statement', 'Cash flow statement'],
			'tax.adviser' => ['Tax adviser', 'Tax advisor', 'Tax consultant', 'Accountant', 'Chartered accountant', 'Certified public accountant'],
			'staff' => ['Employee', 'Employee number', 'Payroll number', 'Employment contract', 'Contract of employment', 'Payslip', 'Pay stub', 'National insurance', 'Social security', 'Job application'],
			'staff.contracts' => ['Employment contract', 'Contract of employment', 'Employment agreement', 'Contract amendment'],
			'staff.social' => ['National insurance', 'Social security', 'Workplace pension', 'Health insurance', 'Workers compensation', "Employer's contribution", 'Payroll tax'],
			'staff.applications' => ['Job application', 'Curriculum vitae', 'CV', 'Résumé', 'Resume', 'Cover letter', 'Covering letter'],
			'contracts.rent' => ['Tenancy agreement', 'Commercial lease', 'Lease agreement', 'Leasing agreement', 'Lease payment'],
			'contracts.services' => ['Service agreement', 'Service contract', 'Maintenance agreement', 'Maintenance contract', 'Framework agreement', 'Service level agreement'],
			'contracts.software' => ['Licence agreement', 'License agreement', 'Software licence', 'Software license', 'Licence key', 'License key', 'Subscription'],
			'contracts.phone' => ['Mobile contract', 'Wireless plan', 'Landline', 'Broadband', 'Internet service', 'Leased line', 'Fibre', 'Phone number', 'SIM card'],
			'insurance' => ['Insurance policy', 'Policy number', 'Policy schedule', 'Policyholder', 'Policy holder', 'Certificate of insurance', 'Insurance premium', 'Premium notice',
				'Claim number', 'Insurance cover', 'Insurance coverage', 'Sum insured'],
			'insurance.liability' => ['Business liability', 'Public liability', 'General liability', 'Professional indemnity', 'Professional liability', "Employers' liability", 'Product liability'],
			'insurance.property' => ['Contents insurance', 'Buildings insurance', 'Property insurance', 'Commercial property', 'Equipment insurance', 'Business insurance'],
			'insurance.vehicles' => ['Motor insurance', 'Vehicle insurance', 'Auto insurance', 'Fleet insurance', 'Commercial auto'],
			'insurance.claims' => ['Claim number', 'Claim form', 'Claim reference', 'Notice of claim', 'Accident report', 'Loss adjuster', 'Claims adjuster'],
			'fleet' => ['Vehicle registration', 'Registration number', 'License plate', 'Licence plate', 'Number plate', 'Vehicle identification number', 'VIN', 'MOT test', 'Company car', 'Car dealer', 'Mileage', 'Odometer'],
			'fleet.workshop' => ['Garage', 'Car repair', 'Auto repair', 'Vehicle inspection', 'MOT', 'MOT test', 'Service history', 'Oil change', 'Tyres', 'Tires', 'Brake pads'],
			'fleet.tax' => ['Vehicle tax', 'Road tax', 'Vehicle excise duty', 'Registration fee'],
			'fleet.leasing' => ['Vehicle lease', 'Car lease', 'Leasing agreement', 'Lease agreement', 'Contract hire', 'Lease payment'],
			'it.warranty' => ['Warranty', 'Guarantee certificate', 'Serial number', 'Instruction manual', 'User manual', 'User guide', 'Operating instructions'],
			'legal.register' => ['Companies House', 'Certificate of incorporation', 'Articles of association', 'Articles of incorporation', 'Commercial register', 'Company registration', 'Business licence', 'Business license', 'Chamber of Commerce'],
			'legal.permits' => ['Permit', 'Planning permission', 'Building permit', 'Operating licence', 'Operating license', 'Certificate of approval'],
			'legal.lawyer' => ['Lawyer', 'Solicitor', 'Barrister', 'Attorney', 'Law firm', 'Lawsuit', 'Case number', 'Plaintiff', 'Defendant', 'Claimant'],
			'bank.credit' => ['Credit agreement', 'Line of credit', 'Credit facility', 'Overdraft'],
			'bank.loans' => ['Loan', 'Loan agreement', 'Business loan', 'Repayment schedule', 'Mortgage'],
			'bank.guarantees' => ['Bank guarantee', 'Letter of guarantee', 'Surety bond', 'Personal guarantee', 'Letter of credit'],
		],
		'teacher' => self::SUBJECTS + [
			'lessons' => ['Lesson', 'Lesson plan', 'Scheme of work', 'Teaching materials', 'Teaching unit', 'Worksheet', 'Curriculum', 'Syllabus', 'Homework', 'Learning objectives'],
			'classes' => ['Class register', 'Form tutor', 'Class teacher', 'Homeroom'],
			'classes.lists' => ['Class list', 'Class roster', 'Student list', 'Pupil list', 'Seating plan', 'Seating chart'],
			'classes.parents' => ['Letter to parents', 'Dear parents', "Parents' evening", 'Parent-teacher conference', 'Parent teacher meeting', 'Legal guardian'],
			'classes.trips' => ['School trip', 'Field trip', 'Class trip', 'Excursion', 'Permission slip'],
			'exams' => [],
			'exams.papers' => ['Class test', 'Exam paper', 'Test paper', 'Quiz', 'Mark scheme', 'Marking scheme', 'Answer key', 'Mock exam', 'Midterm'],
			'exams.grades' => ['Grade book', 'Gradebook', 'Mark sheet', 'Grade sheet', 'Grading scale', 'Assessment criteria'],
			'exams.reports' => ['School report', 'Report card', 'Progress report', 'End of year report'],
			'exams.final' => ['Final exam', 'Final examination', 'Advanced level', 'GCSE', 'High school diploma', 'Graduation'],
			'support' => ['Support plan', 'Special educational needs', 'Special education', 'Individualized Education Program', 'IEP', 'EHC plan', 'Learning support', 'School counsellor', 'School counselor', 'Educational psychologist', 'Inclusion'],
			'meetings' => ['Staff meeting', 'Faculty meeting', 'Department meeting', 'Teachers conference', 'School council', 'School board', 'Board of governors', 'Works council'],
			'organisation' => ['Timetable', 'Class schedule', 'Cover plan', 'Substitution plan', 'School rules', 'Playground duty', 'Break duty', 'Staff circular', 'School calendar'],
			'training' => ['In-service training', 'INSET', 'Professional development', 'Continuing education', 'Teacher training', 'Certificate of attendance', 'Training course'],
			'employment.contract' => ['Employment contract', 'Contract of employment', 'Letter of appointment', 'Civil servant', 'Pay scale', 'Secondment', 'Transfer request', 'Tenure'],
			'employment.trips' => ['Travel expenses', 'Expense report', 'Expense claim', 'Travel request', 'Business trip'],
		],
		'pupil' => self::SUBJECTS + [
			'lessons' => ['Worksheet', 'Lesson', 'Homework', 'Exercise sheet', 'Assignment', 'Class notes', 'Weekly plan'],
			'learning' => [],
			'learning.summaries' => ['Summary', 'Study notes', 'Study guide', 'Revision notes', 'Flashcards', 'Cheat sheet'],
			'learning.vocabulary' => ['Vocabulary', 'Vocabulary list', 'Vocabulary test', 'Word list'],
			'learning.tutoring' => ['Tutoring', 'Private tuition', 'Private lessons', 'Tutor', 'Study plan', 'Revision plan'],
			'exams' => [],
			'exams.papers' => ['Class test', 'Exam paper', 'Test paper', 'Quiz', 'Practice test', 'Mock exam', 'Midterm', 'Past paper'],
			'exams.reports' => ['School report', 'Report card', 'Progress report', 'End of year report'],
			'exams.final' => ['Final exam', 'Final examination', 'Advanced level', 'GCSE', 'High school diploma', 'Graduation'],
			'papers' => ['Presentation', 'Handout', 'Essay', 'Project work', 'Book report', 'Research paper', 'Coursework', 'Term paper'],
			'school' => [],
			'school.timetable' => ['Timetable', 'Class schedule', 'Exam timetable', 'Exam schedule', 'School holidays', 'School calendar'],
			'school.letters' => ['Letter to parents', 'Dear parents', "Parents' evening", 'Parent-teacher conference', 'Consent form', 'Permission slip', 'School rules'],
			'school.trips' => ['School trip', 'Field trip', 'Class trip', 'Excursion', 'Student exchange', 'School exchange'],
			'school.certificates' => ['Certificate of enrolment', 'Certificate of enrollment', 'Student ID', 'Student card', 'Absence note', 'Leave of absence', 'School registration', 'School enrollment'],
			'career' => ['Career guidance', 'Careers advice', 'Careers adviser', 'Apprenticeship', 'Vocational training'],
			'career.internships' => ['Internship', 'Work experience', 'Work placement', 'Internship report', 'Internship agreement'],
			'career.applications' => ['Job application', 'Curriculum vitae', 'CV', 'Résumé', 'Resume', 'Cover letter', 'Covering letter'],
			'activities' => ['After-school club', 'Extracurricular', 'Student council', 'School council', 'School newspaper', 'Music school', 'Sports club', 'Competition', 'Certificate of participation'],
		],
		'schooladmin' => [
			'pupils' => ['Pupil record', 'Student record', 'Pupil file', 'Student file'],
			'pupils.admission' => ['School registration', 'Registration form', 'School admission', 'Admission form', 'School enrolment', 'School enrollment', 'Change of school', 'School transfer', 'Withdrawal form'],
			'pupils.certificates' => ['Certificate of enrolment', 'Certificate of enrollment', 'School report', 'Report card', 'School leaving certificate', 'High school diploma', 'Transcript'],
			'pupils.absence' => ['Leave of absence', 'Absence request', 'Absence note', 'Attendance record', 'Truancy', 'Compulsory education', 'Compulsory attendance'],
			'pupils.support' => ['Support plan', 'Special educational needs', 'Special education', 'Individualized Education Program', 'IEP', 'EHC plan', 'Teaching assistant'],
			'pupils.accidents' => ['Accident report', 'Accident report form', 'Incident report', 'School accident', 'Accident insurance'],
			'staff' => ['Personnel file', 'Staff file', 'Teaching staff'],
			'staff.contracts' => ['Employment contract', 'Contract of employment', 'Contract amendment', 'Letter of appointment'],
			'staff.applications' => ['Job application', 'Curriculum vitae', 'CV', 'Résumé', 'Resume', 'Job advertisement', 'Job posting', 'Vacancy'],
			'staff.assignment' => ['Teaching load', 'Teaching assignment', 'Teaching hours', 'Secondment', 'Staff transfer'],
			'staff.absence' => ['Sick note', 'Sick leave', 'Fit note', 'Special leave', 'Parental leave', 'Maternity leave'],
			'budget.plan' => ['School budget', 'Budget plan', 'Annual budget', 'Budget allocation', 'Funding allocation', 'Learning materials'],
			'budget.orders' => ['Purchase order', 'Order confirmation', 'Order form'],
			'authority' => ['Local authority', 'Local education authority', 'Education authority', 'School district', 'School board', 'School inspection', 'Ofsted', 'Department for Education', 'Department of Education', 'Ministry of Education', 'Statutory guidance', 'School census'],
			'authority.rules' => ['Decree', 'Circular', 'Statutory guidance', 'Regulations', 'Directive'],
			'authority.statistics' => ['School census', 'School statistics', 'Statistics', 'Survey form', 'Data collection'],
			'building' => ['School building', 'Caretaker', 'Janitor', 'Facility management', 'Cleaning services', 'Refurbishment', 'Renovation'],
			'building.maintenance' => ['Maintenance record', 'Maintenance report', 'Inspection report', 'Test report', 'Repair order', 'Work order', 'Defect report', 'Damage report'],
			'building.safety' => ['Fire safety', 'Risk assessment', 'Health and safety', 'Occupational safety', 'Evacuation plan', 'Escape plan', 'Fire drill', 'First aid'],
			'building.inventory' => ['Inventory list', 'Inventory', 'Asset register', 'Key register', 'Serial number'],
			'contracts.services' => ['Service agreement', 'Service contract', 'Maintenance agreement', 'Maintenance contract', 'Framework agreement'],
			'contracts.software' => ['Licence agreement', 'License agreement', 'School licence', 'School license', 'Site licence', 'Site license', 'Software licence', 'Software license', 'Data processing agreement'],
			'contracts.rooms' => ['Room booking', 'Hire of premises', 'Facility rental', 'Hire agreement', 'User agreement', 'Sports hall', 'Gymnasium'],
			'meetings' => ['Staff meeting', 'Faculty meeting', 'Department meeting', 'Teachers conference', 'School council', 'School board', 'Board of governors', 'Parents association', 'Parent-teacher association', 'PTA', 'Booster club', 'Works council'],
			'organisation' => ['Timetable', 'Class schedule', 'Cover plan', 'Substitution plan', 'School rules', 'School calendar', 'School holidays', 'School development plan', 'Data protection'],
			'events' => ['School trip', 'Field trip', 'School fair', 'School fete', 'Project week', 'Open day', 'Open house', 'Graduation ceremony', 'Sports day'],
		],
		'research' => [
			'courses' => ['Course catalogue', 'Course catalog', 'Module handbook', 'Course outline', 'Syllabus', 'Semester plan'],
			'courses.lectures' => ['Lecture', 'Lecture notes', 'Lecture slides'],
			'courses.seminars' => ['Seminar', 'Colloquium', 'Seminar schedule', 'Graduate seminar'],
			'courses.exercises' => ['Exercise sheet', 'Problem set', 'Problem sheet', 'Tutorial', 'Lab manual', 'Lab instructions'],
			'courses.evaluation' => ['Course evaluation', 'Teaching evaluation', 'Module evaluation', 'Student feedback'],
			'exams' => ['Examination regulations', 'Exam regulations', 'Examinations office', 'Exam board'],
			'exams.papers' => ['Exam paper', 'Final exam', 'Midterm', 'Model answer', 'Sample solution', 'Answer key', 'Exam questions'],
			'exams.theses' => ["Bachelor's thesis", "Master's thesis", 'Bachelor thesis', 'Master thesis', 'Doctoral thesis', 'PhD thesis', 'Dissertation', 'Thesis defense', 'Viva voce'],
			'exams.reviews' => ['Thesis assessment', "Examiner's report", 'First examiner', 'Second examiner', 'Expert opinion'],
			'exams.grades' => ['Grade sheet', 'Mark sheet', 'Gradebook', 'Grade distribution', 'Transcript'],
			'projects' => ['Research project', 'Research funding', 'Third-party funding', 'National Science Foundation', 'NSF', 'NIH', 'UKRI', 'Horizon Europe', 'European Research Council', 'Principal investigator'],
			'projects.applications' => ['Grant application', 'Grant proposal', 'Funding application', 'Research proposal', 'Project proposal', 'Project outline'],
			'projects.grants' => ['Grant agreement', 'Grant award', 'Award letter', 'Notice of award', 'Grant number', 'Funding decision'],
			'projects.reports' => ['Interim report', 'Progress report', 'Final report', 'Statement of expenditure', 'Technical report'],
			'projects.partners' => ['Cooperation agreement', 'Collaboration agreement', 'Consortium agreement', 'Non-disclosure agreement', 'Memorandum of understanding'],
			'publications' => ['Publication', 'List of publications', 'Publication list', 'ISBN'],
			'publications.papers' => ['DOI', 'ISSN', 'Abstract', 'Keywords', 'arXiv', 'Journal article'],
			'publications.manuscripts' => ['Manuscript', 'Preprint', 'Submission', 'Galley proof', 'Page proofs'],
			'publications.reviews' => ['Peer review', 'Reviewer', 'Referee', 'Referee report'],
			'committees' => ['Faculty board', 'Faculty council', 'Departmental board', 'Appointment committee', 'Search committee', 'Board of studies', 'Examination committee', "Dean's office", 'Academic senate'],
			'trips.requests' => ['Travel request', 'Travel authorization', 'Travel authorisation', 'Business trip', 'Travel expenses', 'Expense report', 'Expense claim'],
			'trips.conferences' => ['Conference', 'Conference programme', 'Conference program', 'Workshop', 'Symposium', 'Call for Papers', 'Proceedings'],
			'staff' => ['Teaching assignment', 'Adjunct lecturer', 'Associate lecturer', 'Visiting lecturer'],
			'staff.contracts' => ['Employment contract', 'Contract of employment', 'Research assistant', 'Student assistant', 'Teaching assistant', 'Contract extension'],
			'staff.applications' => ['Job application', 'Curriculum vitae', 'CV', 'Résumé', 'Resume', 'Job advertisement', 'Job posting', 'Vacancy'],
			'employment.contract' => ['Letter of appointment', 'Civil servant', 'Pay scale', 'Tenure', 'Tenure track', 'Teaching load'],
		],
		'student' => [
			'modules' => ['Module handbook', 'Module description', 'Course description', 'Lecture', 'Seminar', 'Course outline', 'Degree plan', 'Syllabus'],
			'scripts' => [],
			'scripts.scripts' => ['Lecture notes', 'Lecture slides', 'Course reader', 'Slide deck', 'Course materials'],
			'scripts.exercises' => ['Exercise sheet', 'Problem set', 'Problem sheet', 'Tutorial', 'Sample solution', 'Model answer'],
			'scripts.summaries' => ['Summary', 'Study notes', 'Study guide', 'Revision notes', 'Flashcards', 'Class notes'],
			'exams' => ['Examination regulations', 'Exam regulations', 'Examinations office', 'Exam board'],
			'exams.papers' => ['Exam paper', 'Final exam', 'Midterm', 'Past paper', 'Past exam', 'Mock exam', 'Practice exam'],
			'exams.registration' => ['Exam registration', 'Exam withdrawal', 'Exam schedule', 'Exam timetable'],
			'exams.records' => ['Transcript of Records', 'Academic transcript', 'Transcript', 'Record of achievement', 'Grade report', 'Grade point average', 'Degree certificate'],
			'papers' => ['Term paper', 'Seminar paper', 'Research paper', 'Coursework', 'Presentation', 'Handout', 'Essay'],
			'thesis' => ["Bachelor's thesis", "Master's thesis", 'Bachelor thesis', 'Master thesis', 'Final thesis', 'Dissertation', 'Thesis proposal'],
			'enrolment' => ['Enrolment', 'Enrollment', 'Matriculation', 'Certificate of enrolment', 'Certificate of enrollment', 'Proof of enrollment', 'Re-registration', 'Tuition fees', 'Semester fee', 'Semester ticket', 'Letter of admission', 'Admission letter', 'Exmatriculation'],
			'money.bafoeg' => ['BAföG', 'Student finance', 'Student aid', 'Financial aid', 'FAFSA', 'Maintenance grant', 'Maintenance loan'],
			'money.grants' => ['Scholarship', 'Bursary', 'Fellowship', 'Scholarship holder'],
			'money.loans' => ['Student loan', 'Education loan', 'Student Loans Company'],
			'jobs.internships' => ['Internship', 'Work placement', 'Internship agreement', 'Internship report', 'Internship certificate', 'Placement year'],
			'jobs.jobs' => ['Working student', 'Student job', 'Part-time job', 'Employment contract', 'Student assistant', 'Research assistant'],
			'jobs.applications' => ['Job application', 'Curriculum vitae', 'CV', 'Résumé', 'Resume', 'Cover letter', 'Covering letter', 'Letter of motivation', 'Personal statement'],
			'abroad' => ['Semester abroad', 'Study abroad', 'Year abroad', 'Erasmus', 'Learning Agreement', 'Exchange student', 'Exchange semester', 'Internship abroad'],
			'home' => ['Tenancy agreement', 'Rental agreement', 'Lease agreement', 'Sublease', 'Sublet', 'Hall of residence', 'Dormitory', 'Student accommodation', 'Student housing', 'Utility bill', 'Security deposit'],
			'insurance' => ['Health insurance', 'Insurance policy', 'Policy number', 'Certificate of insurance', 'Proof of insurance', 'Liability insurance', 'Policyholder'],
		],
	];

	/** @var array<string,array<string,array{de:list<string>,en:list<string>}>> template => key => both lists */
	private static array $both = [];

	/** Fundus' own lists of a built-in template, for every binder that has words. */
	public static function lists(string $base): array {
		if (isset(self::$both[$base])) {
			return self::$both[$base];
		}
		$out = [];
		$tabs = [];
		foreach (BinderTemplate::flat($base, fn (string $x): string => $x) as $n) {
			if ($n['rules']['words'] !== []) {
				$out[$n['key']] = ['de' => $n['rules']['words'], 'en' => self::EN[$base][$n['key']] ?? ($base === 'private' ? self::EN['private_before'][$n['key']] ?? [] : [])];
				$tabs[$n['parent']][] = $n['key'];
			}
		}
		foreach ($out as $k => $l) {   // rule 2 (two levels, as these templates have)
			$mine = $tabs[$k] ?? [];
			foreach ($mine as $t) {
				if (array_diff($out[$t]['de'], $l['de']) !== []) {
					continue 2;
				}
			}
			$out[$k]['en'] = array_values(array_unique(array_merge($l['en'], ...array_map(fn ($t) => $out[$t]['en'], $mine))));
		}
		return self::$both[$base] = $out;
	}

	/** @var ?array<string,true> */
	private static ?array $phrases = null;

	/** Two words or more that stand in no built-in template: typed by the reader, or the administrator. Found side by side they are no accident. */
	public static function isOwnPhrase(string $w): bool {
		$key = fn (string $x): string => trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', mb_strtolower($x, 'UTF-8')) ?? '');
		if (!str_contains($key($w), ' ')) {
			return false;
		}
		if (self::$phrases === null) {
			self::$phrases = [];
			foreach (array_keys(TemplateList::BUILTIN) as $b) {
				foreach (self::lists($b) as $l) {
					self::$phrases += array_fill_keys(array_map($key, array_merge($l['de'], $l['en'])), true);
				}
			}
			foreach (self::EN['private_before'] ?? [] as $l) {
				self::$phrases += array_fill_keys(array_map($key, $l), true);
			}
		}
		return !isset(self::$phrases[$key($w)]);
	}

	/** Keys with English words, for the test. */
	public static function keys(string $base): array {
		return array_keys(self::EN[$base] ?? []);
	}

	/**
	 * A template's nodes with the words for a reader (rule 3).
	 * @param string $base the template; one the admin made: '' – its binders may be copies of any
	 */
	public static function forReader(array $nodes, string $base, string $lang): array {
		$from = $lang === 'en' ? 'de' : 'en';
		$known = isset(TemplateList::BUILTIN[$base]);
		$sets = $known ? [$base] : array_keys(TemplateList::BUILTIN);
		if (in_array('private', $sets, true)) {
			$sets[] = 'private_before';   // changed before the seven binders (1.3.6.11): its words stay known
		}
		$low = fn (array $l): array => array_map(fn ($w) => mb_strtolower((string)$w, 'UTF-8'), $l);
		foreach ($nodes as $i => $n) {
			$words = array_values((array)($n['rules']['words'] ?? []));
			if ($words === [] || ($n['wl'] ?? 'de') !== $from) {
				continue;   // none, or in the reader's language already: exactly as kept
			}
			$have = $low($words);
			$out = [];
			$in = [];
			foreach ($sets as $b) {
				foreach (self::lists($b) as $k => $l) {
					$mine = $low($l[$from]);
					$hit = array_intersect($mine, $have);
					// its own list, also when the admin took some words out; another's (two binders made one) only as a whole
					if ($hit !== [] && (($k === $n['key'] && ($known || count($hit) * 2 > count($mine))) || count($hit) === count($mine))) {
						$out += array_flip($mine);
						array_push($in, ...$l[$lang]);
					}
				}
			}
			if ($in === []) {
				continue;
			}
			$stay = array_filter($words, fn ($w) => !isset($out[mb_strtolower((string)$w, 'UTF-8')]));
			$nodes[$i]['rules']['words'] = array_values(array_unique(array_merge($in, $stay)));
			$nodes[$i]['wl'] = $lang;
		}
		return $nodes;
	}
}
