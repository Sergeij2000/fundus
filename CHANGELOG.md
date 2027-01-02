# Changelog

All notable changes to Fundus (entries before 1.1.1.112 in German). Version scheme:
Major.Minor.Patch.Build – the last number goes up with every delivery.

## 1.3.6.87 — 2027-01-02
**The new filing, first step: a comparison that only reads**
- New command `occ fundus:newfiling <user>`: works out where each document would lie by the rules of the new filing, and where it lies today – how many stay, how many would lie elsewhere, and why. `--list` names the documents.
- Nothing in the present filing is changed by it.

## 1.3.6.86 — 2027-01-02
**Filing (experimental), to be switched on**
- The filing is switched on and off in the personal settings of Fundus: "Filing (experimental)". For new users it is off at first. Whoever has filing binders keeps them, and the filing stays on.
- Switched off, nothing of it is shown any more: no "Filing" above the list, no "File away", no "File a folder", no places on the cards and in the properties. Binders, rules and what was filed by hand stay stored.
- An app standing open follows the switch by itself.
- The private area works without the filing, too: unlocked, "Private" stands above the list.

## 1.3.6.85 — 2027-01-02
**No change to one tab takes documents from another**
- A binder without a rule of its own whose tabs each have one: when a tab of another company was merged into it, or a rule entered there, all its tabs held only what fitted both, mostly nothing, and their documents were back in the inbox. Tabs that decided for themselves go on doing so now.
- A tab moved into a binder with a rule of its own keeps its documents.
- Merging with a binder that had no rule keeps that binder's order, and with it the tabs that made themselves.
- New at the rules of such a tab: "Narrowed – Only what … takes in, too".

## 1.3.6.84 — 2027-01-01
**The filing as a file, in the app, too**
- "Properties …" of a binder in the app has "Export filing" and "Import filing …" now, as the personal settings have them. Before the present filing is replaced Fundus asks and offers a copy.

## 1.3.6.83 — 2027-01-01
**Empty tabs**
- A tab that made itself and became firm because a tab was made below it goes again by itself when it is empty. It used to stand there until it was removed by hand. Tabs you made or renamed yourself stay.

## 1.3.6.82 — 2027-01-01
**Mails of a department are filed under the company**
- A mail from "Accounting - Sample Ltd" lay under "Accounting" although its sender was recognised as "Sample": the filing looked at the raw name of the mail as well, and a name entered before, or a mail once put there by hand, won. It goes by the recognised sender now, everywhere.
- After an update mails in the filing are recognised first, before all papers.
- Addresses like "sample.co.uk" are read as "sample" everywhere, not only in mails.
- Under the hood: names, addresses and senders are each worked out at one place only; a test finds a second one.

## 1.3.6.81 — 2027-01-01
**Senders of mails**
- The web address a mail comes from says which company it is, the name only how it is written. "Sample Booking", "Sample Travel ID" and "Anna from Sample" are one sender now, as is "Sample.com".
- Mails through a booking or market place are filed under that place, unless a company with its legal form is named.
- New legal forms: a.G., PBC.

## 1.3.6.80 — 2027-01-01
**Senders**
- A department is no sender: mails from "Accounting - Sample Ltd" are from "Sample". Where only the department is named, the web address of the sender counts.
- The sender of a mail is looked up in its own address, no longer in addresses out of its attachments.
- New word list "Departments" in "Document recognition".

**New**
- `occ fundus:sample --mails` lists the senders of all mails, as written and as recognised.

## 1.3.6.79 — 2027-01-01
**New**
- The text of Word, Excel and PowerPoint files of the old formats (`.doc`, `.dot`, `.xls`, `.ppt`, from Word 6 on) is searched and used for the filing. No additional program is needed.
- Templates and files with macros of the new formats are read, too.
- Files already in the index are read once in the background.

## 1.3.6.78 — 2027-01-01
**Senders**
- Names and addresses printed over two lines, glued together or torn apart by a scan are read as one sender.
- "M. Sample" is the person written in full in the letterhead.
- A small company whose lettering a scan cannot read is found by its free mail address at the foot of the page.
- A US state with its zip code is no legal form, also when other words stand before the town.

## 1.3.6.77 — 2027-01-01
**Senders and recipients**
- A title, a month, a street, a form label or the maker of the printing program is no longer taken for a sender. Without a real name the sender stays open.
- The small line above an address is read without its street, and a name cut short there is completed from the letterhead.
- Printed mails are from whom the line "From" names, Word letters from whoever signed them.
- Owners communities written in one line, and addresses below "Mr/Mrs/Company" or "Policyholder", are recognised as recipients.
- Five new word lists for this in "Document recognition".

**New**
- `occ fundus:sample --part 2` writes another mixture of documents.

## 1.3.6.76 — 2027-01-01
**New**
- `occ fundus:sample <user>` writes a mixture of documents (first page as text, no files, nothing private) to check the recognition with. It only reads.

## 1.3.6.75 — 2027-01-01
**Changed**
- The list of states behind a town belongs to no language. Nothing else is different from 1.3.6.74.

## 1.3.6.74 — 2027-01-01
**Changed**
- The sender is told by what a letterhead is made of, before single words or legal forms are looked at: whose web address stands in it ("Sample" of www.sample.com), else the name above its street and town.

**Fixed**
- "Sample Town, NV 12345" was taken for a company with the Dutch legal form N.V. Towns with their state are places; the states are a word list in the document recognition.

## 1.3.6.73 — 2027-01-01
**Fixed**
- A tab made by a proposal asks for a sender and for invoices. With the sender taken away it took every invoice there was, unseen. Now the kind of document goes with the last line.

**Changed**
- At "Comes in" the kind of document stands in sight, no longer behind "More": "only if it is: Invoice", or "Takes every document of this kind, whoever it is from". The properties of a document say the same.

**New**
- `occ fundus:names --marks` measures how many senders could be told by web address, tax number, IBAN or phone number. It only reads and gives only numbers.

## 1.3.6.72 — 2027-01-01
**Changed**
- The worked-out filing is kept on the disk as well. After an update or a restart of the server it is there at once; until now Nextcloud emptied its memory with every update and everything was counted anew.
- An update that changes how things are filed shows the last filing with its numbers and counts behind it.
- "Filing ›" is there right after the start, also while the filing is being counted.
- The app keeps the last eight lists for the next start instead of one. The list is there at once, also after looking into the filing or with a private file in it (private files are never kept).

**Fixed**
- Many documents recognised anew no longer have the whole filing counted again and again: up to 20,000 changed ones are worked out alone (3,000 before).

## 1.3.6.71 — 2027-01-01
**Changed**
- The recipient is who stands above "c/o". An owners' community called by its street ("WEG Sample Street 18") is a name, no address; the long and the short word are one. New word list "Owners' community" in the document recognition.
- Invoices to an owners' community lie with its statements of charges, no longer among the purchase receipts. Why a document lies there says so.
- A mail sent to oneself that begins with a web address counts as a clip in the filing. Words of other binders do not take it.
- A bank's letter that only mentions securities in a sentence is a letter.
- Couples stand under their family name: "Sample, Max and Erika".

**Fixed**
- Names torn apart or run together by the PDF ("M uster", "ErikaMuster") are read as printed, also in documents read before.
- The sender's small line is found above the marks of the post, and a company's name over two lines of the letterhead is read whole; one word of a logo is no sender.

## 1.3.6.70 — 2027-01-01
**Changed**
- Company names as recipients follow the rules for senders: one tab for all spellings, without the legal form. A name broken over two lines of the address field is read whole. The properties show it as printed.
- All places that use names now go by the same rules for titles, legal forms, quotes, hyphens, capitals, "&" and "and": rules for sender and recipient, levels of your own, aliases, the list of names, the search with "von:" / "from:", "other documents of this sender", patients, account holders, proposals.
- The list of names has one line for all spellings of a name.

**Fixed**
- Looking for a name among many entries is faster.

## 1.3.6.69 — 2027-01-01
**Changed**
- Companies are recognised with their whole name instead of its first two words: "Sample & Sons", "Hotel at the Lake", "City Works Sampletown Grid", "1&1", names in quotes of any kind. The legal form is left out. Quotes, hyphens, capitals and "and" instead of "&" make no other company.
- Many more legal forms, German ones and those of other countries; also in lines written in capitals. An owner or a branch behind the name does not belong to it.
- Fillers such as "International" still end the name; "Newsletter", "Support" and "Team" are new among them.
- Entries, aliases and renamed or fixed tabs with the former short names go on. All documents are recognised once more in the background.

**Added**
- Document recognition: lists for words that join two names, small words in a company name, and what ends it.

## 1.3.6.68 — 2027-01-01
**Changed**
- "Dr. Erika Sample" and "Erika Sample" are one person and have one tab, named after the fullest spelling, for senders and recipients alike. Rules for one of the two take both. This needs a known given name: "Practice Dr. Sample" stays by itself, and so does "Max Sample jun.".
- Whoever enters both spellings at a level keeps them apart. Tabs renamed by hand keep their name.

## 1.3.6.67 — 2027-01-01
**Fixed**
- Safari on a Mac: a double tap on the Magic Mouse or trackpad no longer enlarges the whole app. The app now stands in a frame that fills the window. In the viewer a double click, spreading two fingers and ⌘ with the mouse wheel enlarge the document as before. Chrome, iPhone and iPad are unchanged.

## 1.3.6.66 — 2027-01-01
**Changed**
- Names are read with everything that belongs to them: chains of titles with subject, brackets and female forms ("Prof. Dr. med. dent.", "Dipl.-Ing. (FH)", "Ing. E-Technik", "Mag.a"), titles of other countries ("MUDr.", "mgr inż.", "Dott.ssa", "drs."), "Graf von", "von und zu", "Van Der", "dos", and "jun.", "III" behind the name. A name never ends behind a title.
- "Dr. med. Erika Sample" and "Dr. Erika Sample" are one person; "Max Sample jun." is somebody else than "Max Sample". Degrees behind the name ("MBA", "Ph.D.") are left out.
- A title on a line of its own above the name belongs to the name.

**Added**
- Document recognition: lists for titles that need their full stop, subjects behind "Ing.", degrees behind the name, and father or son.

## 1.3.6.65 — 2027-01-01
**Added**
- Chrome on a Mac: a double tap on the Magic Mouse or trackpad enlarges the PDF or photo in the viewer, the next one brings it back. Over the rest of the app it does nothing.

## 1.3.6.64 — 2027-01-01
**Fixed**
- The one tab of a doctor written in several ways has the fullest name: "Praxis Dr. med. Meise", not "Praxis Dr. Meise".

## 1.3.6.63 — 2027-01-01
**Fixed**
- Senders no longer end behind a title: "Praxis Dr. med. Meise" was kept as "Praxis Dr. med". The same for law firms, notaries and engineers. Two doctors of one practice are both named.
- On letters with the name in the line below "Praxis Dr. med." the two lines are read together. A title without any name is no sender.
- "Praxis Dr. med. Meise", "Praxis Dr. Meise" and "Dr. med. Meise" have one tab.

## 1.3.6.62 — 2027-01-01
**Added**
- Senders misread from a scan ("Musikschu1e Lerche") are filed with the right one by themselves. Two things have to come together: the spelling is almost the same, and an IBAN, phone number, tax number or web address on the documents of both is the same. Numbers that other senders have on their papers, too, such as your own IBAN, do not count. Persons are never put together.
- The properties of such a document say what was read, what it counts as and why. `occ fundus:names --misread` lists all of them.
- Names you have entered yourself stay as they are; to keep two apart, enter both.

## 1.3.6.61 — 2027-01-01
**Fixed**
- Senders no longer lose half of their name: a company called after a person ("Musikschule Hans-Lerche") was cut behind the given name when the hyphen had blanks around it, or was missing. Names and aliases entered in the cut form go on working.
- A sender written in several ways that differ only in hyphens, capitals or the legal form has one tab.
- A booking confirmation is a travel document only when it also has two words of a journey. Booked lessons and appointments no longer end up under travel.

**Changed**
- `occ fundus:compare <user> --list` names each document in a block of its own, grouped by what changes.

## 1.3.6.60 — 2027-01-01
**Changed**
- The kind of a document is recognised anew: a document is what it says of itself. First its heading counts, then its own number, the names of its fields, last its title and file name. An invoice that is only mentioned in a letter, or stands in the table of a payment order, no longer makes an invoice of it. Papers from a bank are never invoices.
- On an existing installation the documents already recognised stay as they are until the administrator agrees. `occ fundus:compare <user>` shows what would change and changes nothing, `--list` names the documents, `--apply` agrees.
- Proposed purchase receipts are only invoices somebody else has sent to you, not your own ones and not those to a company.

**Added**
- “Payment order” as a kind of document.
- Receipts without an address show the shop as the sender.
- The proposed tab for warranty papers also takes AppleCare documents.

**Fixed**
- After an update papers were not recognised before all other files, as 1.3.6.58 had promised.
- Mac: the change to pinching in 1.3.6.59 is taken back.

## 1.3.6.59 — 2027-01-01
**Fixed**
- Mac: when Safari’s smart zoom (a double tap on the Magic Mouse or trackpad) had enlarged the app, pinching did not bring it back, only ⌘0 did. While the app is enlarged the pinch is the browser’s again.

## 1.3.6.58 — 2027-01-01
**Fixed**
- After an update that recognises all entries anew, every step of 300 entries threw the whole filing away. With hundreds of thousands of entries the app showed the filing from before the update, or “(0)”, until the very end. Now only entries that changed are looked at again, and papers come first, the newest before the others.
- Clips: tables from Datawrapper were missing when the page gave their address without a version, or had them in a box called “widget”. They are taken over with their own title; curves of many points come as a picture.

**Changed**
- The button “Filing ›” is hidden as long as the filing is being worked out after the start, and comes by itself.

## 1.3.6.57 — 2027-01-01
**New**
- Filing, “Comes in”: “+ Alias …” stands right behind every name in the lines now – recipient, sender, doctor, bank and levels of your own. One tap, choose the other spelling, and one line holds both. A separate “or” line for the same spelling goes away by itself.
- The aliases are shown in the line, each with an × to take it away. They are the same as at “Sorted by” and hold in all filing binders.

## 1.3.6.56 — 2027-01-01
**Fixed**
- Papers from a bank are never an invoice any more, though its fees have a number and VAT on them. So they no longer end up under “Purchase receipts”.
- An invoice with the writer’s own bank details no longer counts as a statement of that bank. The sender is who stands in the letterhead, the recipient who stands below “Recipient” or “Bill to”. A country behind the town does no harm.
- An expression of several words entered as a rule is enough by itself. Before, a document with it at the beginning of its text stayed out without a word when nothing else pointed the same way.
- Expressions copied out of a PDF: line ends and special blanks become one blank, and on the document the expression may go on in the next line.

**New**
- Kind of document “Securities”: bills of securities, dividends, payments to the custody account. Its words stand in the settings under document recognition.

## 1.3.6.55 — 2027-01-01
**New**
- Filing, aliases at sender, doctor, bank, account and kind of document: every name or number Fundus knows at a level has its own “+ Alias …” now. One tap, choose the other spelling, and both lie in one tab. Before, the button only showed after a name had been entered, so at levels Fundus reads by itself nobody saw it.

**Fixed**
- An alias for a bank also works when Fundus tells the bank by the IBAN only. Such banks are in the list now, too.
- Practices whose name consists of “practice” and one more word are found as an entry and as an alias.
- A kind of document entered to get an alias no longer draws in every paper that merely mentions the word.

## 1.3.6.54 — 2027-01-01
**Fixed**
- Filing, in the properties in the app and in the settings: what was entered a moment ago no longer vanishes when an answer of the server comes in late. It had been saved all along, only the page showed an older state.
- The view no longer jumps when numbers or tabs come in: what you look at stays where it is.

## 1.3.6.53 — 2026-12-31
**New**
- The properties of a binder in the app: hold a binder or tab in the filing (on a computer right-click it) and choose “Properties …”. Your filing with all its rules opens beside the list, at this binder – to enter rules, make, rename, move and delete binders and tabs, as in the personal settings. A deleted binder comes back with “Undo”.
- What is changed there shows in the list by itself, and the other way round. The number at a binder shows its documents.

**Changed**
- “Empty …” and “Delete …” are gone from the menu of a binder; deleting is in its properties.
- On a phone the buttons of a binder stay in one line below its name.

## 1.3.6.52 — 2026-12-31
**Fixed**
- A PDF or folder moved or renamed in Nextcloud lay at its old place in the filing until the background run had read it again, for minutes. Search and folders had the new place at once; now the filing does, too, with its numbers.
- The same for mails after a mail account was given another name.

## 1.3.6.51 — 2026-12-31
**New**
- **Kinds of document of your own:** in the administration settings under "Document recognition", "Kind of document", "+ Kind of document …". A name and some words are enough; one of them on the first page or in the file name makes a document this kind. They can be renamed and deleted, built-in ones switched off.
- What else decides where something is filed is to be seen and changed there, too: similar documents (customer numbers, addresses, what changes each time), titles that say nothing, names of months, banks with another name or an old bank code, words before a number plate. Changes to similar documents hold at once.
- "How Fundus files" is now called "Document filing".

**Fixed**
- In document recognition an open group could not be shut while "Only changed ones" or a search was on.
- Words taken over from an older list of kinds count as words of your own, too: one is enough.

## 1.3.6.50 — 2026-12-31
**New**
- **Document recognition** in the administration settings now shows all groups: also kind of document, names of persons, and subject, date and numbers. Each kind says how many of its words are needed; one word of your own is always enough, and the search knows it, too. Long lists such as the given names show their beginning, "Show all" the rest.

**Fixed**
- A period written with "until" or "through" no longer gives its first day as the date of a document.
- After a change in document recognition the numbers of documents in the filing are counted anew at levels such as doctor or bank, too.

As delivered, documents are recognised as before; the update does not look through them again.

## 1.3.6.49 — 2026-12-31
**New**
- **Document recognition** in the administration settings: the words by which Fundus recognises recipient, sender, account and bank are to be seen there, each list with what it is for. Search for a word, add your own ("*" stands for any letters), switch built-in ones off, or go back to the original. Changes are applied together, then Fundus looks through all documents once in the background. They stay with every update, and words an update brings are marked as new.
- The properties and "Why does it lie here?" name the word that told the recipient, such as: stands behind "Account holder".

As delivered, documents are recognised as before. The lists for kinds of documents, names of persons, subjects and dates follow.

## 1.3.6.48 — 2026-12-31
**Fixed**
- **A folder entered in the settings vanished when a paper was filed.** With "File away" still open, filing the paper once more set the rules of the tab back to what they had been before, and the folder just entered was gone. Settings and "File away" now each store only what was changed there.

**Changed**
- **A folder named in a rule goes first.** All documents in it lie in that tab, also those the binder above would not take, and no other binder or tab takes them for a word, a sender or a recipient. Only what you file elsewhere by hand goes before that. Photos and clips are not affected, nor is a folder joined with something else. The filing is counted anew once.
- "Saved" now appears in the section "Filing" of the settings, no longer at the bottom of the window.
- `occ fundus:status` lists the binders and tabs removed last, with time and cause.

## 1.3.6.47 — 2026-12-31
**Fixed**
- **New files are found by their name at once,** also those synchronised from a computer. Until now the name, too, waited for the background run, and that did everything else first. The same goes for renamed files. The contents follow with the next background run, which now begins with the files that wait.
- **"Undo" only takes the filing back.** Rules, names and aliases entered in the meantime stay. A tab made for the filing used to vanish with its rule; now it stays once you have given it a rule or another name.
- **A tab with a rule of its own takes its papers out of the tabs beside it.** Brought into "Manuals" by its folder, a paper also stayed in the tab of its maker.

**New**
- **"Saved" in green** appears at the bottom of the window when a change to a binder, a tab or a rule has been saved.

## 1.3.6.46 — 2026-12-31
**New**
- **A new tab below a tab that made itself.** In "File away" and in the settings ("+ Tab"), for example "Estate" right below the name of a recipient. In the properties, type the way: "Sample, Erika › Estate". The tab above becomes a fixed one for it; it goes on collecting its papers and is sorted inside as before, also when its name becomes an alias later.

**Fixed**
- **One place for a paper filed by hand.** Put into a tab of your own in a binder that is sorted by itself, a paper also lay in the tabs by bank, account or year beside it. Now it lies only where you put it. The same goes for those that went along with it.

## 1.3.6.45 — 2026-12-30
**Fixed**
- **Papers with a clear address lay under "without recipient".** PDFs read before 1.3.6.36 are read once more for where the names stand on the sheet. That began with the oldest, so the papers of this year came last, and nothing showed it. Now **the newest come first**, and the progress line says "Reading recipients on PDFs". A PDF that could not be read at that moment is tried again instead of being taken as done.
- **Securities accounts:** "Depotinhaber: …" is read as the recipient when no address was found. For papers already there this takes a few seconds after the update.
- The star takes couples, too: "Sample, Erika*" also holds "Sample, Erika und Max".

**Changed**
- **The list of names only offers those no entry holds yet,** neither as an alias nor by a star. Typed all the same, Fundus says to whom the name belongs.
- `occ fundus:status` says how many PDFs are still to be read for their recipients; `occ fundus:index` does them in one go.

## 1.3.6.44 — 2026-12-30
**Fixed**
- **The filing in the app follows changes made in the settings by itself.** Aliases, names, words and levels were not told to the list at all; it showed the old state until the app was closed and opened again. Now it follows about two seconds after the last entry, not with every letter.
- **In another browser and on another device, too:** as soon as one returns to the app there, or within a minute.
- Who stands in a tab that is gone, because it lies with another one as an alias, is led one step up. Before, the old tab stayed in sight.

## 1.3.6.43 — 2026-12-30
**New**
- **Aliases at every level something can be entered at, your own ones as well.** So far only names had them. Now words, too: "Liability" with the alias "Haftpflicht" is one tab. And numbers: accounts, number plates and the numbers of your own levels.
- **Several accounts under one name:** enter a name such as "Household" at the level Account and give it the account numbers as aliases. The numbers there are stand in a list to choose from. Only the number of the paper itself counts, never one that is merely mentioned, such as in a booking.

**Changed**
- An alias that belongs to another entry moves over alone. Before, the whole other entry was taken along.
- When a document lies in a tab because of an alias, Fundus names the alias on the paper as the reason.

## 1.3.6.42 — 2026-12-30
**Faster**
- **Working out the filing no longer holds up browsing.** Until the new result is there, the filing shows the last one and brings it up to date by itself. Only a binder whose own rules were just changed shows no number meanwhile.
- **Every new mail and every new PDF with a recipient had the whole filing counted anew** (since 1.3.6.38). Now only the new document is looked at. The same when the type or sender of one document is changed.
- The background job has the filing ready before anybody opens the app, where the server keeps its cache in Redis. Before, everything kept was gone after six hours, so the first look each morning had to wait.
- Opening a binder or tab reads only what lies in it, not the whole filing.
- **Going to and fro between binders:** lists seen before are there at once, those one step ahead are fetched in advance. What changed follows quietly.

**New**
- Before a name, an alias or a word is taken away from a level, Fundus asks and says that this holds in all filing binders. At the level it says so, too.
- A name with aliases is shown as "… and aliases" in the list of names and in the rules; pointing at it shows which. Typing an alias finds the name.

## 1.3.6.41 — 2026-12-30
**Changed**
- **Changes to the rules, levels, binders and tabs no longer wait for the server.** Each shows at once and the next one can be made right away; nothing is greyed. Fundus saves in the background, one after the other, and counts the documents only once, when nobody has changed anything for a moment. Until then the old numbers are shown pale. The same in the proposals.
- When a change is refused or the connection is gone, that is said, and the page shows again what is kept. What still waits is sent off when the page is left.

**Fixed**
- **Enter takes exactly the name that was typed.** Before, a longer name that begins alike was put in its place. Another name is only taken by a tap or with the arrow keys.
- A name typed that is entered already, in either order, is said to be.
- A name chosen with the arrow keys was forgotten by Enter.

## 1.3.6.40 — 2026-12-30
**New**
- **Aliases: one person under two names gets one tab.** At a level with names each name has a button "+ Alias …". The name is what the tab is called; documents with one of its aliases lie there, too. This holds in all filing binders, in the rules and when filing. Names that only have more given names are offered first.
- A name may also be entered with a **star**: "Sample, Erika*" means all further given names, and the tab is called "Sample, Erika".

**Faster**
- **The names to choose from are there at once.** Fundus keeps the list ready and renews it in the background when documents have changed. Typing searches it in the browser and no longer asks the server for every letter.

**Good to know**
- The number beside a recipient now counts the documents addressed to that name. Letters to a practice that name the person as the patient are not in this number, but they are filed with the person as before.

## 1.3.6.39 — 2026-12-30
**New**
- **Every level says what it is: a name, a word or a number.** A new level asks for it first and then only offers what belongs to it. Levels made earlier are words; one tap makes them names. The same question comes when a level is made while filing.
- **Known names are there to choose from**, the most frequent first with the number of documents, before anything is typed. Typing shortens the list; "Max Sample" and "Sample, Max" find the same person. New names can still be entered.
- **"Comes in" asks first what you go by** – recipient, sender, doctor, bank, a level of your own with names, a word in the text or a folder –, then for its value. Nothing is guessed from what is typed any more.

**Changed**
- **A name counts at every level only where it sent the document or got it**, as the patient, or in the file name or title. Before, a doctor, a sender or a name of your own level was also taken from the text, so that a bank statement lay with a practice named in a booking.
- A sender entered at the level keeps its tab, even with one or two documents.

**Fixed**
- "Given name family name" typed at "Comes in" became a word although the recipient was known.
- "Family name, given name" typed at a level was divided at the comma into two entries.
- A company entered with its legal form was not found as a sender, which is kept without it.

## 1.3.6.38 — 2026-12-30
**New**
- **Rules with "and" and "or".** At "Comes in" every line stands by itself: "+ and …" adds a condition to a line, "+ or …" begins another one. So a tab can take the letters to one person that name a certain street, and besides all letters to a company. Entries are recipient, sender, word or folder; a minus means "without". Each line shows how many documents it brings.
- The **recipient** can now be used in rules. A line with a recipient holds whatever the binders above ask for, and a word beside it may stand anywhere in the text ("Garden Str." counts like "Garden Straße").
- **The filing goes by the recipients and senders** found by their place on the sheet (shown in the properties since 1.3.6.36). Names that only stand in the text no longer count.
- Tabs with account numbers name the **holder** when the statements are addressed to somebody else.

**Removed**, because nobody used them
- the question whether everything of this kind should be filed here from now on
- the field for the years photos were taken; years entered earlier go on working and can be taken away
- tapping an entry to turn a word into a sender; the choice while typing says it now
- the text line with what each rule catches; the number stands at the line
- the two switches for words in the administration: a word is looked for in the name, the title and at the beginning, and one that stands in the text only needs a second sign

**Fixed**
- A practice whose address is printed right above the address field was taken for the recipient.
- "Saved" was hard to read in the dark look of the settings.

**Good to know**
- After the update kinds, senders and recipients are worked out once more in the background, without reading the files again. Until then tabs can still change.

## 1.3.6.36 — 2026-12-30
**New**
- The properties of a PDF show its **recipient** and, on bank and credit card statements, the **account**. Fundus now looks where a name stands on the sheet: address field, letterhead, foot of the page. Names further down, such as those in bookings, no longer count. Below each one it says where it comes from; without an address field it says "open". In a letter to a practice the patient counts, when the name is known already.
- The filing does not go by this yet. That follows with the next version, so that you can check first what is found.
- `occ fundus:names` tells in numbers how often recipient and sender are found, without any name.

**Good to know**
- PDFs read earlier are read once more in the background for this, without text recognition. The properties say so until then.
- Word files, texts and clips are not covered yet, nor are PDFs whose damaged text was read from the picture of the page.

## 1.3.6.35 — 2026-12-30
**Fixed**
- Text recognition left very large pages (plans, maps) without text and said nothing about it. Such PDFs now read "OCR incomplete" in the list; which pages it concerns is told when you tap **OCR** in the open document. The same for pages whose recognition took too long. Needs the OCR service 18 of this version (the installer brings it); PDFs recognised earlier are not marked afterwards.
- A PDF to be recognised once more keeps that when the OCR service is started anew.

## 1.3.6.34 — 2026-12-30
**Fixed**
- A clip could show the same place twice: a tab of your own and one that Fundus makes by itself ("Sorted by") had the same name and both held it. They are one tab now, for all filing binders. Taken out by hand, a document does not come back into it.
- Esc closes the choice of places on a card and the small questions at a card.

**Changed**
- Esc also ends the selection of several cards – last of all, when nothing else lies on top.

## 1.3.6.33 — 2026-12-30
**Fixed**
- Long PDFs whose pages are read from their pictures: when the time was over, only the first pages were kept and nobody was told. They are now read in several turns until all pages are done, also after a restart of the service.
- One page that cannot be read no longer takes its neighbours along.
- Long PDFs read by an earlier version are read once more. Their present text stays until then.

**New**
- Pages that could not be read are named: "OCR incomplete" in the list, the pages when "OCR" is tapped in the document.

## 1.3.6.32 — 2026-12-30
**Changed**
- Persons are shown and sorted as "Example, Max", as recipients and as senders. "Max Example" and "Example, Max" are the same person everywhere. Rules made before keep working.
- A letter written by a person gets that person as its sender when it is sure: the address on top with the name below the closing words.

**Fixed**
- A street or a town is no longer taken as a sender.
- iPhone and iPad: a tap in the panel "File away" could reach a button behind it and open the properties.

## 1.3.6.31 — 2026-12-30
**Fixed**
- The level "Recipient": names entered in the rules go before a name in the address that nobody entered. A finding about somebody entered no longer gets a tab of the doctor it was sent to.
- On bank statements, names in the bookings no longer count as the recipient.
- "From the address" is only said as the reason where the filing really took the name from there.

## 1.3.6.30 — 2026-12-30
**Changed**
- Every file is saved on the device in the same way: from the share list, a mail, an attachment that cannot be shown, and the settings. Nothing changes in use. A check before each release reports any new place that saves a file by itself.

## 1.3.6.29 — 2026-12-30
**Fixed**
- Invoices, reminders, credit card bills and donation receipts that merely mention a bank statement or a balance were taken for one since 1.3.6.28. They keep their kind, account, bank and date again.
- The account number of a booking no longer counts as the account of the bank statement it stands on, just like an IBAN.
- Statements of savings accounts and securities accounts are recognised as bank statements.

## 1.3.6.28 — 2026-12-30
**New**
- The level "Recipient" fills by itself: Fundus reads the name from the address. "Max Example" and "Example, Max" are the same person. Names entered in the rules also count where they stand elsewhere in the document.

**Fixed**
- Bank statements could stand under the bank and account of somebody they paid to. An IBAN from a booking is never the account of the statement now. If its own cannot be read, it has no account rather than a wrong one.
- PDFs in whose stored text the cells of a table stick together are read again once.
- The sender of a bank statement is the bank, not a firm named in a booking.
- A statement without a date in its file name goes by the end of its period.
- "Download the failed ones (zip)" inside the app left a white page. The page stays now and the file is saved.

## 1.3.6.27 — 2026-12-30
**Fixed**
- Reading damaged PDFs from their pages took the slow way with one core on servers where Ghostscript may only work in the temporary folder. It takes the quick way there now.
- If the quick way fails, the log of the OCR service says why.

## 1.3.6.26 — 2026-12-30
**Fixed**
- The OCR service could run out of memory at a single PDF, end, start again and begin with the same PDF, over and over ("The OCR service does not answer"). Damaged PDFs read from their pages are now drawn at a fixed size, 20 pages at a time.
- The OCR service takes at most half of the server's memory. When it runs short, only the PDF at work is stopped, not the service. That PDF is tried once more with less effort, then reported as failed with the reason.
- PDFs waiting at the service when it lost them came back as ordinary scans and were not read from their pages.

## 1.3.6.25 — 2026-12-30
**New**
- Rules of a binder: a level without names, such as "Recipient", says that it does nothing yet. "Add names …" shows the most frequent names from the addresses of the documents in this binder. Only those you tap are taken.

**Changed**
- "File away …" is no longer in the share menu. Filing starts at the cards of the list: choose a card, then tap "File away" in the bar below.
- "Next document" after filing is there without the document open, too.

## 1.3.6.24 — 2026-12-29
**Changed**
- Searching at the top of the filing only finds what lies in it: in a binder, in the inbox, or in "Private" while that is open. Until now all files were searched there, so the number did not match the binders below. Outside the filing everything is searched, as before.

## 1.3.6.23 — 2026-12-29
**Changed**
- The status card and hints stand at the top, right below the search bar. The line of the filing always stands right above the list.
- With a search term, the filing shows only the binders and tabs with matches. Those without any are no longer named.

**Fixed**
- The paging arrows no longer cover the numbers on the binders and tabs.

## 1.3.6.22 — 2026-12-29
**New**
- The line above the list always shows how many documents are in the binder or tab, in brackets.
- With a search term, the filing shows its binders and tabs with the number of matches in each. Those without any are listed under "No matches (0)". Until now they were hidden, as if the filing did not open.

**Fixed**
- Scans whose text layer sets every word by itself came out with their words stuck together: scanner programs, older text recognition. They are read rightly now. The gaps between words are better in many other PDFs, too.
- Such scans no longer go to the text recognition once more. Those already waiting are read again and taken off the list by themselves.
- A PDF recognised before is recognised once more only when its text is really unreadable.

## 1.3.6.21 — 2026-12-29
**Fixed**
- "occ fundus:index" also finds PDFs with a damaged text and reads them again in the same run; until now only the background job did.
- A PDF with a damaged text makes no tabs any more while it waits to be read again.
- Cells of a table with a single sign each no longer stick to the next one, such as the page number behind an account number.
- Account numbers from scans with a letter O instead of a zero are put right. Numbers too short for an account are none.

## 1.3.6.20 — 2026-12-29
**New**
- PDFs with a damaged text inside: Fundus checks every PDF when it reads it. If the text is nonsense, it is read another way, else recognised from the pages by the text recognition. The file itself is not changed. Until then Fundus does not file by such a text, and says so.
- After a document has been filed elsewhere, a message says where it went, and the list is built anew at once, whichever way it was moved.
- If documents beside it stay behind in the old tab, the "File away" panel says so and takes them along with one tap.

**Changed**
- One account belongs to one bank: named on one statement, all others of the same account follow, also when the number was read wrongly in the same way.

**Fixed**
- PDFs whose table of letters does not match the font, and PDFs that place each word by itself, are read with the right letters and spaces. Those already read are found and read again once after the update.
- An IBAN or account number tapped when filing was passed over if Fundus had read it differently.

## 1.3.6.19 — 2026-12-29
**New**
- Banks outside Germany: the bank of a statement is recognised by its IBAN or BIC for 46 countries, from the lists of the national banks.
- An IBAN and the account number in it are one account in every country with IBANs, no longer only in Germany and Austria.
- A bank no list knows: tap its name in the document once when you file and choose "Bank". It then holds for all statements of that bank, also where the name is missing or was read wrongly.

**Changed**
- IBANs are read by the make-up of their country, whatever gaps they are printed with.

## 1.3.6.18 — 2026-12-29
**Changed**
- The bank of a statement is recognised by more than its sender: by the IBAN, the BIC or the bank code (German banks) and by its name anywhere at the beginning, a logo included. Each bank has one name, however its statements write it. The name of a large bank that a scan read wrongly by a letter or two goes to the right one.

**Fixed**
- A file with several statements goes by the first account on it, not by one further back. Long references are no longer taken for accounts.
- The way above the list cut its last step although steps in front could give way.
- "FastReport PDF export" and the like are no titles.

## 1.3.6.17 — 2026-12-29
**Changed**
- Accounts in the filing are shown with their whole number. Only where a line is too narrow is it shortened, and then its last digits stay in view.

**Fixed**
- An IBAN and the account number in it are the same account (German and Austrian accounts): their statements lie in one tab, also when only one of the two stands on a statement, or the number with the branch before it.
- More ways of writing are recognised: "Kto.-Nr.", "Girokonto Nr.", "Konto/Depot", an IBAN with other gaps, and one in which a scan read O for 0 or l for 1.

## 1.3.6.16 — 2026-12-29
**New**
- Fundus says why a document lies where it lies: in the properties below "Filing" and in "File away …" below "Lies in". The word, sender or folder of the rule that fits, what it learned when you filed another one, or that you put it there yourself. Below the levels it says where the year and the names are from.

**Changed**
- The year of a document is taken from the date on it, in all binders sorted by year or month: first a date in the file name, then the date on the document, only then the date of the file. After the update this is done once for all documents, in the background or with "occ fundus:index".
- The date on a document is recognised more strictly: no dates of birth, contracts, laws, periods or other letters. "Updated" and "as of" are understood, too.

**Fixed**
- Tapping a date took the time behind it along and made a level of its own out of it.
- A year with two digits in a file name could lie in the future ("26-12-27" became 2027).

## 1.3.6.15 — 2026-12-29
**New**
- "A level of your own …" in the rules of a binder, at "Sorted by": a name such as "Kind of insurance" and the words that each get a tab, for example liability, household, pension. A tap on a level shows its words, to add some or take them away. A word is found inside longer ones, too ("Haftpflicht" in "Haftpflichtversicherung").
- Tabs that made themselves from a name – a bank, a doctor, a sender – can be chosen wherever a document is filed: in the properties, for several documents, when collecting and in the "File away" panel. The document is then put there by hand, no second tab of the same name is made.

**Fixed**
- The proposals for the filing did not show how a binder is sorted.

## 1.3.6.14 — 2026-12-29
**New**
- A filing binder sorts itself inside, for example Health › Recipient › Doctor › Year. When filing, tap the words in the document in the order you want: dates, number plates, account and customer numbers are recognised, a name is asked for once ("What is …?") – choose doctor, recipient, kind … or type a name of your own such as "Flight school". Below the path you see how the binder will be sorted.
- "Sorted by" in the rules of a binder replaces "Tabs by itself": up to six levels, moved and removed by a tap. Existing tabs by year, month, folder or sender stay as they are.
- Tabs of a name can be renamed or put together ("Dr. Sample" and "Sample practice"). What bears no known name lies in "without Doctor", in sight.
- "Inbox – without a place" is the first folder in the "File away" panel: a document filed wrongly is put back there.

**Changed**
- The rules of a binder are two rows: "Comes in" – one field for words, senders and folders, Fundus tells them apart – and "Sorted by". What is seldom needed is behind "More".
- The document types are gone from the administration settings and can no longer be chosen in rules. Rules that use them go on working; search and cards know the types as before.
- The template "Private person" sorts health, bank, tax and home papers by recipient, doctor, account, sender and year where these are known.

## 1.3.6.13 — 2026-12-29
**Fixed**
- While the private area is locked, files marked private no longer appear in the proposals for the filing: not counted, not listed.

**Changed**
- Resetting, replacing or importing the filing says that the private area stays untouched. It always did; a test now makes sure of it.

## 1.3.6.12 — 2026-12-29
**Removed**
- The proposals of an AI for the filing and the document types. Rules already adopted stay in your template. The last outcome that was kept is deleted with the update.

**Changed**
- The connection to an AI (provider, address, model, key, check) stays for later functions. Fundus sends no documents to it.
- Exporting and importing a template no longer has to do with the AI; files exported before can still be imported.

## 1.3.6.11 — 2026-12-29
**New**
- The template “Private person” is made anew: seven numbered binders by area of life, with photos and clips beside them. Binders you have already stay as they are.
- “Replace my present filing with this proposal”: see the new filing first, then replace the old one in one step.
- A template changed in the administration says when Fundus brings a new version of it, with a button to take it.
- The empty title field when collecting shows in grey what the clip will be called.

**Changed**
- Binders left out of the AI stay left out when the template is replaced by the new one.
- Long binder names fit in the settings, also on a phone.
- A purchase with a serial number is filed by shop and under warranties.

## 1.3.6.9 — 2026-12-29
**New**
- Join words into a rule: `"Sample Bank" AND "Anna Example" AND ("statement" OR "securities statement")`. In the rules of a binder under Words, or simply by filing a result of such a search.
- When you file out of a search, the words searched for are marked already.
- “File away …” is the last entry in the share menu.

**Fixed**
- After filing, undo or emptying, the list shows the new place at once; a document filed out of the inbox or a binder leaves that list at once.
- A document put into the binder above its tab lies there, even if the tab has a rule for it.
- “ß” and “ss” in rule words mean the same.
- The first document with a rule word that no document had before is filed at once. A document read in while the app is open is no longer missed.
- On servers without a memory cache the cards show their place in the filing.

## 1.3.6.8 — 2026-12-28
**New**
- Undo what was filed: hold a binder or tab in the filing (on a computer: right-click) to empty, delete or rename it. Its documents go back into the inbox. Undo brings everything back, deleted binders too.
- Documents chosen in the list go back into the inbox with one tap.
- File away: mark words or the year before filing, with the mouse right in the document. A document that has its place already begins there.
- A document in the wrong year: mark the right year, nothing else. Documents of the same kind follow by themselves.

**Fixed**
- A binder renamed or deleted shows at once in the filing.

## 1.3.6.7 — 2026-12-28
**New**
- File away by example: put one document in its place, and Fundus takes along the others like it. Say of a document that it does not belong, or that another one does; undo takes everything back. Future documents go there by themselves. In the share menu of an open document, by right-click in it, and for documents chosen in the list.
- Mark it yourself: tap the words all of them have in common. They have to stand at about the same place on the others, too.
- File by year: tap a year on the document. Fundus reads the year at that spot on every document and files it in the tab of that year.
- Two documents that look alike but belong to different places are shown side by side; tap what tells them apart.
- Lay out in stacks: in the inbox, documents that look alike lie on stacks. File a whole stack at once.
- A new tab can take over the tabs of another one.
- What was learned is shown at the rules of a binder and can be taken away there.

## 1.3.6.5 — 2026-12-28
**Fixed**
- Collecting mails and web pages: lines no longer run together, wherever they stand. In a table cell each line keeps its place, lists in cells too; the same goes for points of lists, links, headings and lists of terms.
- The search finds words of a mail that stand in neighbouring table cells or lines one by one. This applies to mails read in from now on.

## 1.3.6.4 — 2026-12-28
**Fixed**
- Collecting a mail written in Apple Mail: two lines could run together into one, for example “=====” and the first line of a signature. Every line now stays a line.

## 1.3.6.3 — 2026-12-28
**Fixed**
- Collecting a mail: a signature without a greeting before it is left out, too, whether it stands below a drawn line (“=====”) or just as contact details at the end.

## 1.3.6.2 — 2026-12-28
**Changed**
- A mail collected as a document is now built like the clip of a web page: title and text with its pictures. The mail’s head (sender, recipients, date) and the signature are left out, attachments are linked at the end.
- A mail that begins with a web address: the address stands as a link under the title, and the folder is suggested by the website, as when collecting a page.

**Fixed**
- The time a clip was collected could be saved an hour or two early, when Nextcloud knew no time zone for the account. The time of the device you collect on counts now.

## 1.3.6.1 — 2026-12-28
**Changed**
- MiniMark 1.4.5.6. Its comments and its list of changes hold made-up examples only; nothing changes in how it works.

## 1.3.6.0 — 2026-12-28
<!-- sums up -->
**New**
- Select several cards at once, with a long press or, on a computer, with the box in the bar of a card. Then file them away, change their properties, make them favorites or delete them, all together. Deleting can be undone for a few seconds.
- Mails can be collected as documents: a clip with sender, date, text and pictures, and the attachments as files beside it.
- A fixed filing binder “Private” holds what lies in your private folders. It is there only while the private area is unlocked.
- English and German on an equal footing: document types are recognized in both languages, and the filing proposals and their search words follow the language of each account.
- Pictures smaller than the viewer are enlarged to fill it. A double tap shows the original size.

**Better**
- Filing with very many documents: after a change only the binder concerned is counted anew, in about a second instead of minutes, and with far less memory.
- Collected web pages keep up to 200 pictures, and picture series keep their captions and dates. “Complete page” leaves out menus and share buttons.
- What you have just collected stands in the list at once, and the message names file and folder.
- Tags, senders and subjects entered in the properties are found by the search.
- Locking the private area takes everything private from the screen at once.

**Fixed**
- The list no longer jumps back while you scroll or select.
- iPad and iPhone: the on-screen keyboard no longer pushes dialogs out of the picture.
- A user could see names of folders from another account in the filing proposals. Now everyone sees only folders they have themselves.

> **After the update** Fundus works out the document types of all entries once more in the background. No file is read again, and you can go on working meanwhile.

## 1.3.5.26 — 2026-12-28
**Changed**
- All document types are recognized in English documents as well as in German ones: payment reminders, bank statements, lab reports, minutes, invitations and the others, with their numbers, senders and subjects. A type can be searched for in both languages, also with two words such as “delivery note”. After the update, Fundus works out the type of all entries once more in the background; no file is read again.

## 1.3.5.25 — 2026-12-28
**Changed**
- The search words in the rules of the filing templates follow the language of the account. An account in English gets English words and so finds English documents, one in German the German words as before. This holds for all seven templates, also for those the administrator has changed; words the administrator added stay. Binders already taken over stay as they are.

## 1.3.5.24 — 2026-12-28
**Fixed**
- Proposals for the filing binders came in the administrator’s language for everyone as soon as the administrator had changed the template. An account set to English saw German binders. The names Fundus brings along are now shown in each user’s own language, also for templates changed earlier. Names the administrator gave stay as written.

## 1.3.5.23 — 2026-12-28
**Changed**
- Selecting several cards ends only with “Done”. Until then the circles stay on the cards, even when none is selected any more. So a tap on the circle above the list can clear them all, and you can start over with single cards. Before, the selection was over with the last card cleared, filed or deleted, and also with the Esc key.

## 1.3.5.22 — 2026-12-28
**Changed**
- Selecting several cards: a circle like those on the cards takes the place of the word “All” above the list, with the number of entries. A dash in it means that some are selected, a tap selects all. Filled with a tick, all are selected, and a tap clears the selection.

## 1.3.5.21 — 2026-12-28
**Changed**
- Selecting several cards: “Done” is now a filled button with a tick at the left end of the bar at the bottom, no longer a word at the top. It also works while the other buttons wait for the server. In a very narrow list the bar shows the icons only.

## 1.3.5.20 — 2026-12-28
**Fixed**
- The list no longer jumps back while you scroll or select cards. When something had changed on the server, the refreshed list came in at the place where it had been asked for, not where you were by then. It now waits until the list rests and keeps the cards in sight where they are.
- Drawing over many circles to select: the list stops as soon as you let go, however far you have drawn.

## 1.3.5.19 — 2026-12-28
**Changed**
- Collecting an open mail: “Collect mail” is now in the share menu. The button at the top is gone, so the subject has its room back.

## 1.3.5.18 — 2026-12-28
**New**
- Deploy service: a version that was reported but not installed is reported again after 5 minutes and then once a day, with the same “Update & Install” button. This applies from the installation of this version on.

## 1.3.5.17 — 2026-12-28
**New**
- Mails can be collected as documents: select one or several in the list and tap “Collect” in the bar at the bottom, or use the new button at the top of an open mail. Each mail becomes a clip with sender, recipients, date, text and pictures. Its attachments become files of their own in the same folder, linked in the clip, and are filed into the same binder. The mail stays in the mailbox. Pictures from the internet are only loaded when the box for them is ticked.
- A mail that was collected in the folder before is recognized: Fundus asks whether to replace it.

## 1.3.5.16 — 2026-12-28
**Fixed**
- Selected cards: only what is in the current list stays selected. Entries that leave it, because they were filed, deleted, or another search or filter is shown, are no longer selected, so “Delete” cannot take along something that is not in sight.

**Changed**
- On a computer, a card is selected with the new box in the small bar at its upper right corner, next to spam and bin. Every card has that bar now. The circle that appeared at the left under the mouse is gone. A long press with the mouse selects, too.
- The search field no longer widens while typing when there is room enough: filter and settings stay within reach.

## 1.3.5.15 — 2026-12-28
**Fixed**
- iPad and iPhone: the on-screen keyboard no longer pushes a dialog out of the picture. Properties, “Collect”, filter, settings and the questions all stand in the part that can be seen, the field being typed in and its list are in sight, and the buttons at the bottom are within reach.

## 1.3.5.14 — 2026-12-27
**Changed**
- Examples in texts, comments and this list are made up throughout. Nothing changes in how the app works.

## 1.3.5.13 — 2026-12-27
**Added**
- Cards in the list can be selected, one or many, files, folders and mails: with a long press on a phone or tablet, with the circle that appears under the mouse on a computer. A bar then offers “File away”, “Properties”, “Favorite” and “Delete” for all of them together. “All” takes the whole list, the selection stays while you search for something else.
- “Properties” for several entries: what differs is left as it is, only what you touch is changed. A folder stands for all the files in it.
- Deleting asks once for all, and can be undone for a few seconds. Folders that are not empty can be deleted too, the question tells how many files are in them.

**Changed**
- The properties of a card are reached the same way everywhere: select it, then “Properties” in the bar. A long press or a right click selects, and the “…” under the mouse is gone. The button in the viewer stays.
- Making a whole album a favorite, and the changes above, are written together instead of one by one.

## 1.3.5.12 — 2026-12-27
**Changed**
- Locking the private area takes everything private from the screen at once, before the server has answered: from the list, the filing, the viewer and the music bar. Before, it stood there dimmed until the ordinary list had come. When the time runs out, this happens within a second instead of up to a minute later.
- “Private folders” says that several folders are separated by “;”.
- The personal field “Never file” is shown only while it still holds a folder. Folders entered there keep working until you take them out. The administrator’s list stays and is told under “Filing” in the personal settings.

**Fixed**
- Titles of files marked private could stay in the browser and show for a moment at the next start, although the private area was locked.
- Locking by hand with unsaved changes in a private text asks first, as closing it does.

## 1.3.5.11 — 2026-12-27
**Added**
- The fixed filing binder “Private”: every private folder is a tab in it, with a tab for each subfolder, to any depth and for all kinds of files. It is there only while the private area is unlocked. Unlocking in the filter opens it.

**Changed**
- What lies in a private folder appears only in “Private”: in no other binder, not in the inbox, and not in the ordinary list and search. To search it, search in the binder.
- The choice of a binder beside each private folder (1.3.5.10) is gone again.
- The rules of a binder say so when one of their folders is private.

## 1.3.5.10 — 2026-12-27
**Added**
- Private folders and folders under “Never file” each have a choice “Appears only in this filing binder”. What lies in the folder then stands in that binder and nowhere else. The choice and the folder in the rules of the binder are the same thing.

**Changed**
- What lies in a private folder is no longer sorted into the filing by itself and does not stand in the inbox. Without a binder chosen it is in the list and the search as usual while the private area is open. What was filed by hand stays.
- Pictures and videos whose type Nextcloud does not know (AVIF, for example) count as photos in the filing.

**Fixed**
- A filing binder made for a folder that also stands under “Never file” stayed empty without a word. It now takes the folder.
- The browser showed “Nextcloud” or a document name as a tooltip over whole pages in the viewer.

## 1.3.5.8 — 2026-12-27
**Changed**
- Writing many things to the database at once now takes one single way with few commits: the folder tree, indexing, mails, the queue, text recognition lists and filing templates. On servers with slow disks this is many times faster.
- The folder tree is filled further by the first count itself, up to a minute; the background job does the rest. `occ fundus:index` shows how far it is.
- Suggestions for filing binders need far less memory with a very large stock.

**Fixed**
- "Counting …" in the rules of a binder could stay for ever with a very large stock. It is asked once only, and says so when it could not be counted.
- Folders of one account named in a filing template were shown to other users. Now a user sees only folders they have themselves; those already taken over are removed once.

## 1.3.5.7 — 2026-12-27
**Changed**
- The filing is counted in the branches of the folder tree. After a change only the changed binder is counted anew, no longer all documents; with a very large stock this takes about a second instead of minutes.
- Photos are sorted into years and months without reading their stored texts.
- After the update the folder tree is filled once in the background, from what is stored. No file is read again; until then the filing is counted as before.

**Fixed**
- Files no rule takes (music, for example) that were filed by hand no longer turn up in other binders, and stay where they are when they are read again.

## 1.3.5.6 — 2026-12-27
**Changed**
- After collecting, the message names the file as it was saved, with its folder; for several files at once their names.

## 1.3.5.5 — 2026-12-27
**Changed**
- The filing is counted in parts and needs far less memory. While it is being counted, the app says so, and tabs and entries appear by themselves.
- A saved page without a title of its own is named after the browser tab, its main heading or the words of its address, no longer after the site.
- MiniMark 1.4.5.5.

**Fixed**
- Picture series copied from the browser were all called after the site (“n-tv.de.md”).
- Picture series with a slide show: pictures and introduction no longer come twice.
- With very many documents a new or changed filing binder could stay empty and without tabs.
- A link copied from a clip no longer stands in angle brackets.

## 1.3.5.4 — 2026-12-27
**Changed**
- “Complete page” leaves out menus, the page footer, share buttons and small icons.
- After collecting, the new entry is brought into sight in the list.

**Fixed**
- “Simplified page” keeps the photos of a picture series with their captions.
- Dates at the start of a line (“7. January …”) no longer become a numbered list that MiniMark counted through when saving.
- A page collected again right after its clip was deleted was missing in the list for up to two minutes.
- An entry collected while the background run was busy is read at once, not with the next run.
- Captions of pictures no longer run together; file names no longer serve as picture descriptions.

## 1.3.5.3 — 2026-12-27
**Fixed**
- Tags, senders and subjects entered in the properties are found by the search at once; a tag taken away is not found any more. What was entered before the update is added in the background, once.
- Tags set in Fundus also stay when a video, archive or other file without readable text is renamed or changed.
- A phrase in quotes is also looked for in tags, sender and subject.
- A sender recognised from a web address with a hyphen keeps its name: “n-tv” instead of “N tv”. All recognised senders are worked out anew in the background; those entered by hand stay. Filing rules and “von:” treat a hyphen and a space alike.

## 1.3.5.2 — 2026-12-27
**New**
- A collected web page takes up to 200 pictures (before: 60), as long as the size of the clip allows it.
- While photos are being added, the collect dialog shows how many there are and how large they are together, and warns before they become too large for the server.

**Changed**
- The pictures of a web page are written into the clip in one go instead of one by one: pages with many pictures are saved faster.
- Pictures in formats the server cannot read go straight to the browser, which converts them.
- The closing message counts every picture: kept, still being loaded, or left as a web address because the clip is full.

**Fixed**
- Slow pictures of a web page often never arrived after “still being loaded”.
- Pictures beyond the limit were left out without a word.

## 1.3.5.1 — 2026-12-27
**New**
- Pictures smaller than the viewer are enlarged to fill it; their proportions stay. Videos already did so.
- A double tap or double click shows an enlarged picture in its original size, the next one makes it fill the viewer again. All other pictures, and those enlarged only a little, zoom in and out as before.

**Fixed**
- A zoomed upright picture or video can no longer be moved into the empty space beside it.

## 1.3.5.0 — 2026-12-26
<!-- sums up -->
**Fixed**
- Fundus as an app on the Mac (Safari): ⌘Q quits it again while a Markdown document is open. The key did nothing then – also right after the start, when the last document comes back by itself. The same goes for ⌘H, ⌘M, ⌘W and ⌘, (comma).

**Changed**
- MiniMark 1.4.5.4.

## 1.3.4.3 — 2026-12-26
**Fixed**
- Mac app (Safari): cmd+Q quits Fundus again while a Markdown document is open – also right after the start, when the last document comes back, and after returning from the settings in Nextcloud. MiniMark kept the key while reading; the same goes for cmd+H, cmd+M, cmd+W and cmd+comma.

**Changed**
- MiniMark 1.4.5.4.

## 1.3.4.2 — 2026-12-26
**Fixed**
- Mac app (Safari): the change to the keyboard made in 1.3.4.1 is taken back. With it cmd+Q did not work at all.
- Known: after going from the settings back to Fundus through the menu of Nextcloud, cmd+Q still needs a click into the search field first. The measuring log now notes what happens to cmd+Q.

## 1.3.4.1 — 2026-12-26
**Fixed**
- Mac app (Safari): cmd+Q works again after going from the settings back to Fundus through the menu of Nextcloud. Before, it did nothing until you clicked into the search field.
- The same could happen after closing a sheet, a question or an open document. All these places now follow one rule.

## 1.3.4.0 — 2026-12-26
<!-- sums up -->
**New**
- The Fundus page in Nextcloud now shows the Fundus app itself: two columns, paging, the music player and long lists without end are there too.
- Themes: Fundus, Nextcloud, Apple, Android and Windows, each light and dark. “Automatic” takes the one of your device.
- Long lists no longer end after 2,000 entries, and they load ahead while you scroll.
- A click or tap in the open document scrolls the list to its card, even after a new search.
- Arrows to the previous and next entry in every viewer, also with the list hidden. They fade away when not needed.
- MiniMark has a new help with pictures and wears the theme you chose.
- A quick start for beginners, step by step with pictures, and a shorter documentation.

> **Text recognition set up?** After an update from the app store, look once under Administration → Fundus → Collecting: the command there brings the video fix to your server.

**Better**
- Lists answer much faster, above all with many documents and a slow server.
- Music goes on in the list it was started from; shuffle and repeat use the whole list.
- One column and two behave alike, with keys, clicks and swipes.
- “Reset” in the filter shows everything again. Until now it hid e-mails and recognised scans; a default you saved yourself stays.
- Cards no longer move at a slight slip on a Magic Mouse or trackpad.
- Insta360 files show their preview at once instead of a black screen.
- The Fundus+ window takes over the appearance and theme set in the app.
- The installer can remove Fundus completely, with all its database entries: `--remove-all`. Your files stay.

**Fixed**
- iPhone and iPad: buttons answer the first tap, the search field stays in place when the keyboard opens, and a swipe from the edge no longer leads to a white page or back into the settings.
- After deleting entries, or when files changed on the server, no entries are missing in the list any more.
- The × in the search field clears it at the first click.
- MiniMark: printing from the page view in Safari no longer leaves blank sheets.
- Videos that begin with a black or white picture showed just that in the list, some minutes after they were uploaded. The still now shows the scene; the wrong ones are made anew by themselves.
- Help: two pictures of the setup showed the wrong thing.

## 1.3.3.24 — 2026-12-26
### Changed
- The list answers much faster: the filing places on the cards are looked up for the entries shown only, no longer worked out from the whole filing each time.
- From the music bar the big player opens at once; its list loads behind it.
- The Fundus+ window takes over the appearance and theme set in the app, in another browser too.
### Fixed
- iPhone and iPad: buttons of the music player, the cover and buttons used after them answer the first tap.

## 1.3.3.23 — 2026-12-25
### Changed
- The two rows in the settings have the usual names now: "Appearance" is light, dark or automatic, "Theme" is Fundus, Nextcloud, Apple, Android or Windows. What you have chosen stays.
### Fixed
- iPhone and iPad: after using a Nextcloud page inside Fundus (its settings, Files …), a swipe in the list could lead back into that page.
- Choosing "Fundus" in the Nextcloud menu of such a page opened a second Fundus inside the first. It now leads back to where you were.
### Removed
- The code of the old Fundus page in Nextcloud, replaced by the app itself in 1.3.3.18.

## 1.3.3.22 — 2026-12-25
- Fixed: scrolling on in a long list could stop at "Loading …" until the list rested. What the reader scrolls to now always comes first.
- A dead zone for sideways strokes: cards no longer move at a slight slip on a Magic Mouse or trackpad.
- Design "Automatic" takes the design of the device and is what the app starts with. New design "Windows".
- The Fundus page in Nextcloud always wears the design "Nextcloud".
- MiniMark 1.4.5 (3): inside Fundus, MiniMark takes over the chosen design; the document itself stays as it is.

## 1.3.3.21 — 2026-12-25
- Lists load on without a jerk: new entries go in a few at a time, and the cards' pictures no longer stand in the way of the list's next part. Pictures in sight come first.
- The times behind the number of entries now show the filing apart from the texts.

## 1.3.3.20 — 2026-12-25
- New: designs. In the settings of the app, "Design" offers Fundus (as before), Nextcloud, Apple and Android – colours and shapes, light and dark; everything stays in its place.
- The Fundus page in Nextcloud starts with the design "Nextcloud" in the colours of your Nextcloud and follows its light or dark appearance. It remembers its choice apart from the app.

## 1.3.3.19 — 2026-12-25
- Internal: all colours and shapes of the app now have one place, as the ground for the designs of the next version. Nothing looks different.

## 1.3.3.18 — 2026-12-25
- The Fundus page in Nextcloud now shows the Fundus app itself, below Nextcloud's bar: two columns, paging in the viewer, the music player and long lists without end are there too.
- "Re-read files" and the exclusions moved to the personal settings, "Files Fundus reads" – reachable from the app as well.
- The app itself is unchanged.

## 1.3.3.17 — 2026-12-25
- One way each for gliding scrolling, tag suggestions and Nextcloud's folder picker, where there were several alike before; nothing looks or works differently
- Fundus page: Esc with the tag suggestions open closes only these, no longer the whole collect dialog

## 1.3.3.16 — 2026-12-25
- Scrolling on in a long list asks far less of the server: the order of the list is remembered for a few minutes, and every following part reads only its own entries
- A very common word sorted by date now lists the newest matches without gaps and goes on past 5,000 matches

## 1.3.3.15 — 2026-12-25
- Two columns: music goes on in the list it was started from, also when the list beside it shows something else; the arrow keys and the page arrows in the player turn through the music's list
- Music started in the middle of a long list goes on to the end of the list, and repeat starts again with its real first title
- Shuffle draws from the whole list instead of the part loaded so far; favourites only finds the next favourite however far away it is
- The place in the list ("4 of 12") no longer vanishes for songs without a cover
- Program files: the arrow keys turn to the next entry while a file is only read, as with notes

## 1.3.3.14 — 2026-12-25
- Scrolling a long list no longer stops to load: the next entries are fetched ahead of time, at least 30, and more of them when the server is slow or the list is scrolled quickly
- While the list moves, its place is no longer set; tidying up waits until it rests
- MiniMark 1.4.5.2: the copy button of code blocks works while reading too, with mouse and finger

## 1.3.3.13 — 2026-12-25
- The list goes on from the last known entry instead of from a counted place, in the list and in the viewer: after deleting entries, or when files changed on the server, no entries are missing any more
- Two columns: after the search has changed, the page arrows and ← → stay with the open document and turn on in the new list
- Deleting the last entry loaded shows the next one instead of the one before
- Back returns to the entry it was left at, also when entries were added or removed meanwhile

## 1.3.3.12 — 2026-12-25
### Fixed
- An entry the list scrolls to no longer stands behind the line with the filters and the filing: after a click in the document, with the arrow keys, turning pages in the viewer and going back, in the app and on the Fundus page.

## 1.3.3.11 — 2026-12-25
### Changed
- Long lists no longer end after the first 2,000 entries: the list, and turning pages in the viewer, go on from the last entry shown.
### Fixed
- Two columns: a click or tap inside the document did not scroll the list to its card when the document lay beyond the first 2,000 entries, or in an opened folder.
- The × in the search field clears it at the first click, also while earlier searches are listed.

## 1.3.3.10 — 2026-12-25
### Added
- Two columns: after a new search the document on the right stays open. A click or tap inside it now scrolls the list to its card, if the new list of matches contains it, even far down.

## 1.3.3.9 — 2026-12-24
### Fixed
- iPad and iPhone: a tap into the search field over the list or in the viewer now asks the system not to move the page. In 1.3.3.8 the page still jumped away and back before the search field stood still.

## 1.3.3.8 — 2026-12-24
### Changed
- Insta360 files: the preview from the list is shown at once and stays until the 360° viewer has its own picture, instead of a black screen.
### Fixed
- iPad: a tap into the search field could push the search field out at the top while the keyboard opened.

## 1.3.3.6 — 2026-12-24
### Changed
- The line below the viewer's title ("Classify …", or where the document is filed) is gone: the document begins right under the title bar. The tag button in the title bar and the card in the list open the properties.
- A click or tap on a free spot of the document hides the page arrows, the next one shows them again. They still fade away by themselves.
### Fixed
- iPhone and iPad, opened from the home screen: after signing in inside the app, a swipe from the left edge pushed the whole app out and left a white page for some seconds.

## 1.3.3.5 — 2026-12-24
### Changed
- One column and two now behave alike: arrows, ← →, swipes and ↑ ↓ lead to the previous and next entry of the list, whatever it is, and load the list on. The arrows ‹ › are in every viewer.
- Esc brings a hidden list back. In a file, ↑ ↓, Space and the page keys scroll in every view.
- A tap on a free spot of the music player shows the track in the list; the list is refreshed behind an open file; a file's title can be dragged out in one column too.
### Fixed
- After hiding the list, Space and Enter brought it back and Page Down did nothing.
- iPhone: the left arrow over a note could not be tapped at its edge.

## 1.3.3.4 — 2026-12-24
### Fixed
- A photo or video the browser cannot show no longer takes the page arrows away: arrows and swipe lead on from there.
- Holding a page arrow could crash the page in WebKit (Safari's engine).
- The page arrows give way again when pressed, as every button.

## 1.3.3.3 — 2026-12-24
### Added
- With the list hidden, every viewer (PDF, text, MiniMark, mail, Office, music, pictures) has arrows to the previous and next entry of the list; ← → do the same.
- The page arrows in the viewer fade away after a few seconds; moving the mouse, a click or a tap brings them back.
### Fixed
- Turning pages in the photo and video viewer stopped at the end of the loaded part of the list. The list now loads on by itself, in both directions, and follows the viewer.

## 1.3.3.2 — 2026-12-24
### Fixed
- MiniMark 1.4.5.1: printing from the page view in Safari no longer leaves a blank sheet after every page.

## 1.3.3.1 — 2026-12-24
- MiniMark 1.4.5.0 taken into minimark/ (its new illustrated help comes with it; nothing else in Fundus is changed).

## 1.3.3.0 — 2026-12-24
<!-- sums up -->
**Fixed**
- MiniMark: some notes could not be saved (since 1.3.0). They can be saved again.
- With a slow server, a change made right after switching the template could be saved in the other template, and quick changes to tags or rules could be lost. Changes are now saved one after the other.
- Proposals for the filing: the ticks in front of the binders were not visible in Nextcloud.
- The list stays where you are reading: when going back in the filing, when scrolling right after opening it, and when hints or the progress card appear above it.
- Collecting with Fundus+: now and then the dialog flashed in place for an instant before it glided in.

**Better**
- Personal settings: a switch “My filing | Proposals” shows one of the two at a time. New binders are marked, those you already have are gathered in one line, and the button tells how many binders it takes over.
- Filing: binders that take photos now take videos too, in the same tabs.
- Rules of a filing binder: every word you add or remove shows at once.
- Settings on a phone: narrower margins, more room for names and buttons.
- Buttons that have opened something below them are marked. Messages are grey while saving, green when saved, and stay in view in the properties.

## 1.3.2.10 — 2026-12-24
- Properties: the message (“Saving …”, “Saved”) and “Done” stay in view at the lower edge, also with the list of tags unfolded and above the on-screen keyboard.

## 1.3.2.9 — 2026-12-24
- Rules of a filing binder: a word typed or taken away shows at once; the page is no longer greyed until the server has answered, only the numbers are pale until they are counted anew.
- The filing opened and scrolled at once: the list no longer jumps back to the top a moment later, and the documents of the list before no longer stand below the binders.
- Settings on a phone: narrow margins, so the names and buttons have room.
- Properties: “Saving …” is grey, only the result is green or red.
- Proposals: “69 without a tab” instead of “69 in no tab”, explained when pointed at.

## 1.3.2.8 — 2026-12-23
- Personal settings, filing: a switch "My filing | Proposals" at the top shows one of the two at a time; the proposals have a blue ground of their own. What is new is marked, binders you already have are gathered in one line, the button tells how many binders it takes over. A proposal you have begun stays while you look at your own filing. After taking over, the new binders light up for a moment.
- Fixed: in Nextcloud the ticks in front of the proposed binders were not to be seen.
- Help: section on the filing binders and its pictures renewed.

## 1.3.2.7 — 2026-12-23
- Settings: a button that has opened something below it is marked in gold – "Rules", "⇄", the number with its documents, "in no tab", the ⓘ signs; an open choice gets a gold frame. The same everywhere on both settings pages, light and dark.

## 1.3.2.6 — 2026-12-23
- Filing: the tick "Photos" in the rules is now "Photos and videos" – binders that take photos take videos too (MOV, MP4 …, also Insta360), in the same tabs. No other binder takes them, and they do not count for the inbox. Filing a folder by hand takes its videos along.
- Tabs per year or month, and "Years taken": without a date taken in the file, a date in its name goes before the date of the file.

## 1.3.2.5 — 2026-12-23
- MiniMark 1.4.4.16 taken into minimark/: a note in which the words of MiniMark’s own mark for shortened data stand as text could not be saved. It can be saved again; if data is really lost, a dialog says so in plain words and offers a copy.

## 1.3.2.4 — 2026-12-23
- Every message that something was saved is green: both settings pages, the properties, collecting, and the short messages at the bottom of the app and the page.

## 1.3.2.3 — 2026-12-23
- What is being read stays at its place, also in browsers that do not hold it by themselves (Safari): when the progress card, a hint or the storage warning appears above the list, and when the filing or a template arrives while a lower part of the settings is being read.
- Filing: the tabs and the documents of a binder not opened before appear together instead of one pushing the other down.
- Proposals for the filing: choosing another template no longer folds the proposal up and makes the page jump; ticked documents, the chosen target and the list's position stay when something else in the proposal is changed.
- Administration: the list of groups and the list of failed PDFs stay where they were scrolled. Personal settings: the list of mail accounts is only drawn anew when something changed.

## 1.3.2.2 — 2026-12-23
- Changes made one right after the other are saved one after the other: with a slow server a change could go into another template (administration, after switching the template), into another binder (template tree) or be lost (tags in the properties, words of a rule).
- A word being typed is no longer cut off, and the cursor stays, when the answer to the change before arrives (filing, templates, properties, AI settings); a button pressed at that moment works.
- Of several templates chosen quickly the last one is shown; while a template loads, its tree is greyed.

## 1.3.2.1 — 2026-12-23
- Going back in the filing (“←”) shows the binder or the ordinary list at once where you left it. Before, it stood at the top for a moment and then jumped.
- Fundus page: the count above the list is also brought up to date when only the number of entries changed.

## 1.3.2.0 — 2026-12-23
<!-- sums up -->
**New: templates for the filing binders**
- Every user can start at once: the administrator no longer has to choose a template first. Each account picks its own above the proposals.
- Besides “Private person” and “Company” there are five new templates: teachers, administration and pupils of a school, teaching and research, and students of a university.
- Administrators can make templates of their own and offer each one to all users or only to certain Nextcloud groups. The page “Filing” is in a new order for this.
- A template adapted before is kept, and so are all filing binders users have already created.
- A hint above the list tells you when Fundus can propose filing binders for your documents. You can switch it off.
- Private person: photos get one tab per year, no longer one per folder below it.

**Better**
- `occ fundus:previews --repair` is much faster, goes on where it was stopped, and administrators see its progress in Fundus.
- “Filing ›” above the list appears as soon as you create your first filing binders.

**Fixed**
- “Export template” and “Export filing” now also work inside the installed app. Before a template or your filing is replaced, Fundus asks whether the copy has arrived on your computer.
- Fields on the settings pages no longer stick out of their frame in narrow windows.

## 1.3.1.11 — 2026-12-23
- Administration, “Filing” put in order: offer templates (ticks, groups, the one chosen beforehand), change a template (chosen from a list, with “New template …” beside it), how Fundus files (for all users and templates, now with the own mail addresses), document types.
- When the template chosen beforehand is no longer offered, the next offered one takes its place.

## 1.3.1.10 — 2026-12-23
- One more template for the filing binders: “School – pupils”. Off until the administrator ticks it, like the others for schools and universities.

## 1.3.1.9 — 2026-12-23
- Four more templates for the filing binders: “School – teachers”, “School – administration”, “University – teaching and research” and “University – students”. They are off until the administrator ticks them.
- The administrator can make templates of their own, empty or as a copy, and rename or delete them.
- A list on the administration page: each template is offered or not, to all users or only to certain Nextcloud groups. Users choose among those offered to them; binders already created stay as they are.

## 1.3.1.8 — 2026-12-23
- Both templates for the filing binders, “Private person” and “Company”, are there for everyone without an administrator setting anything up. Each account chooses its own above the proposals; with “Company” it also enters the company’s own mail addresses. Binders already created stay as they are.
- The red note about a missing template is gone.
- Administration: both templates can be adapted for all accounts, one can be chosen beforehand, and each can go back to the original. A template adapted before is kept.
- Settings of the template no longer show their old state after folding the list.

## 1.3.1.7 — 2026-12-23
Standard template for private persons: photos get a tab per year, no longer one per photo folder below it. A template chosen before stays as it is. The rules of a filing binder: the choice “✱ Tabs” no longer sticks out of its frame in narrow windows, every ⓘ stands beside its field instead of on a line of its own, and “below” stays with the choice it belongs to.

## 1.3.1.6 — 2026-12-23
New hint above the list: “Fundus can sort your documents into filing binders.” It comes once all files are read, there is a template and you have no filing binders yet. “Look at the proposals …” opens your personal settings right with the proposals; “Do not show again” holds on every device. It goes by itself with the first binder and does not come back after a reset. The help describes it, with a picture. Also: the arrows at the list no longer cover the hints above it; the hint about a missing template goes at once when one is chosen; a repair of previews gone on with (occ fundus:previews --repair) shows the numbers of the whole, not only of the rest.

## 1.3.1.5 — 2026-12-23
While occ fundus:previews runs, the progress card in Fundus shows it: “Checking previews” or “Repairing previews” with a bar and the numbers, in the app and on the Nextcloud page, for administrators.

## 1.3.1.4 — 2026-12-23
“Export template” and “Export filing” work inside the Fundus app, too: the settings opened there stand in a frame, and the app window dropped the download without a word; now the window itself saves the file. The copy before a template or filing is replaced comes to your computer in the same way, and Fundus asks whether it has arrived before anything is replaced. Fundus no longer puts such a copy into your Nextcloud files (1.3.1.2).

## 1.3.1.3 — 2026-12-23
“Filing ›” above the list appears as soon as the first filing binders are made in the personal settings, and goes when the last one is removed. Until now the app asked for this only once per start. Every change to the filing now reaches open lists at once, also from another tab; changes made on another device when you come back to the app.

## 1.3.1.2 — 2026-12-23
The copy made before a template or your own filing is replaced: Fundus now puts it into your Nextcloud files itself (Fundus/Backups), reads it back and only then replaces anything; the message says where it is. Until now it was handed to the browser as a download, and some browsers dropped it without a word – the template was replaced all the same. Importing a template offers this copy, too.

## 1.3.1.1 — 2026-12-23
occ fundus:previews --repair: much faster where many pictures are missing – the records go up to 500 at once instead of one by one, for each of which the database waited for the disk. A run that was broken off goes on where it stopped; --from-start begins again.

## 1.3.1.0 — 2026-12-22
<!-- sums up -->
**Fixed**
- Previews of photos and videos no longer stay away after a start of the app. Until now the list could show only “IMG” or “VID” until the next start.
- 360° photos and videos: the button with the photo details is back.

**New**
- `occ fundus:previews` finds previews Nextcloud has on record but whose picture file is missing, so that it can never show them. It only counts; with `--repair` it removes these records, and Nextcloud makes the pictures anew. Your documents and existing pictures are not touched.

## 1.3.0.3 — 2026-12-22
New command occ fundus:previews: finds previews Nextcloud has on record but whose picture file is gone – Nextcloud then answers with an error every time and never makes the picture anew. Without an option it only counts and changes nothing; with --repair it removes exactly these records, so Nextcloud makes the pictures anew when they are shown next. Documents and existing pictures are never touched.

## 1.3.0.2 — 2026-12-22
Photos and videos in the list of the app: after a start their previews could stay away and only the badge (IMG, VID) stood there, until the next start. The app shows the list of last time at once, before Nextcloud has taken its sign-in again; the pictures asked for in that moment were refused and never asked for again. Now they are fetched as soon as the sign-in stands; the same on the page in Nextcloud and for a preview of an Insta360 file that is made a little later.

## 1.3.0.1 — 2026-12-22
- 360° photos and videos (.insp, .insv): the ⓘ button with the photo details is back. It was missing since they open in the 360° viewer (1.2.7.76).

## 1.3.0.0 — 2026-12-22
<!-- sums up -->
**New**
- **Filing:** Fundus sorts your documents into binders and tabs, like on a shelf. You decide which there are, by rules or by hand, and browse them above the list. Nothing is moved. Administrators provide a template for private persons or companies.
- **Document types:** invoices, contracts, insurance policies and many more are recognised, with sender and reference number. Everything can be corrected in the properties.
- **Properties** for every file: tags, document type, sender and place in the filing.
- **Private area:** files in folders you choose show only after a password of its own.
- **AI, if you want it:** helps the administrator set up document types and filing. Off by default; local AIs work too.
- **Videos** show a picture in the list, photos too.
- **PDF attachments of mails** are searched as well.
- **New help**, step by step and with pictures; you can search in it, print it and send it.

**Better**
- Setting up text recognition: the administration page shows the ready-made command for your server (snap, Docker, All-in-One, regular installation).
- Scanned pages that lie on their side are turned before they are read.
- Collecting: when a clip or file is there already, Fundus asks whether to replace it or keep both.
- The search index needs much less space and is built faster.
- Clearer settings pages; Fundus asks in its own windows instead of the browser's.

**Fixed**
- Collecting documents no longer ends with “HTTP 401” after a pause.
- “Replace” and “Keep both” save the clip instead of “Unknown kind”.
- Many smaller faults on iPhone, iPad and in Safari.

## 1.2.7.117 — 2026-12-22
- Collecting a page or note again: “Replace” and “Keep both” save the clip. They ended with “Unknown kind”: the server looked for the kind of the clip, which the answer to that question does not name, before it took up the waiting clip. The same for PDFs collected by their web address.
- GitHub pages and the text in the app store rewritten in plain words; start page and installation also in German; screenshots with example data.

## 1.2.7.116 — 2026-12-22
- Help: every picture stands right below the sentence that speaks of it. Text runs beside a picture only where the whole section is about this one picture (adding a mailbox, properties, sharing). In print a heading, its text and its picture stay together on one page.

## 1.2.7.115 — 2026-12-22
- Help: smaller pictures; narrow ones stand at the right with the text beside them – on the screen, on paper and on GitHub (below the text on a phone). Printed it takes about 28 pages instead of 50.

## 1.2.7.114 — 2026-12-22
- The help opens in the viewer (app) and in a large window (Nextcloud page) like a document: search in it, print, save and send it. It cannot be edited.
- The find field in the viewer says “Find in the text” for texts, mails and the help (it said PDF).

## 1.2.7.113 — 2026-12-22
- Help, setting up: step 2 explains the red note about the missing template; step 4 shows the command for text recognition and video stills for a regular installation, the snap and Docker (All-in-One included).

## 1.2.7.112 — 2026-12-22
- New help, German and English: in plain words, step by step, with new pictures in the light and the dark look. “Setting up Fundus” is its first chapter – from the app store to the first search, text recognition and video stills included.
- The help shows the real icons of the buttons, and says where something has to be set up first (filing, scanned PDFs, e-mails).
- On GitHub the help now has its pictures too (docs/HELP.md, docs/HILFE.md).

## 1.2.7.111 — 2026-12-22
- First installation: something collected before the first background run no longer brings back the display “Tidying word lists 0 %”.
- Settings pages, dark look: a button under the mouse keeps its dark ground (it turned light, with light text on it).

## 1.2.7.110 — 2026-12-22
- Settings pages: every info sign now stands beside the caption it belongs to – none alone on a line or in front of a field any more, also on phones.

## 1.2.7.109 — 2026-12-22
- Filing: a recognised doctor's letter or lab report goes to the health binder instead of the inbox, also in binders that exist already, when one word of the binder stands at the top of the page. The private template also knows "Arztbrief", "Entlassungsbericht", "Laborbefund" and the like.

## 1.2.7.108 — 2026-12-22
- Administration page: where text recognition and video pictures are not set up on the server, it now says so and shows the command for this server ready to copy (snap, regular installation, Docker). The setup script is now part of the App Store package.

## 1.2.7.107 — 2026-12-22
- First installation: an empty Fundus no longer shows "Tidying word lists 0 %" but says that the files are read with the next background run; the clean-up steps for older indexes are left out on a new one. The hint for an empty filing is readable again.

## 1.2.7.106 — 2026-12-21
- MiniMark 1.4.4.15: when a note was changed elsewhere meanwhile, MiniMark asks in a dialog of its own instead of the browser's (Jo), with both times and "Overwrite" / "Cancel". A save that comes while another is still being written is done right after it with the text as it is then, never two at once; a note counts as saved only if its text is still the one written (before, what was typed during a slow save could count as saved without a second save).

## 1.2.7.105 — 2026-12-21
- The line under the title of an open document names its tags behind a tag sign instead of counting them (Jo: "1 Tag" read as "one day"): up to two, then "+1". App and Fundus page.

## 1.2.7.104 — 2026-12-21
- Video previews: the progress moves while one looks at it (Jo: only after leaving the window and coming back) – while something is under way the app asks every 10 seconds instead of once a minute.
- A video whose picture was not made yet gets it in the list as soon as it is there: those in sight at once, the others when scrolled to. Before, the badge stayed until the list was built anew. App and Fundus page.

## 1.2.7.103 — 2026-12-21
- App: a tap on the count line above the list tells the times of the last search only while the diagnosis is on (Jo), like its tooltip since 1.2.7.102 – also on the iPhone.

## 1.2.7.102 — 2026-12-21
- App: the count line above the list ("1,966 entries · newest first") shows where the time of the last search went as a tooltip only while the diagnosis is on (Jo; five taps on the version in the account sheet). A tap on the line still tells it, as before.

## 1.2.7.101 — 2026-12-21
- No browser dialogs left in Fundus (Jo). Closing or leaving Fundus while something just deleted was still waiting made the browser ask "Leave site?": now it asks nothing, and what was deleted is still sent to the server. (Only a browser that cannot do that keeps asking, so no deletion is lost.)
- Mail account form: a missing server or user name and an impossible port are told by Fundus in red, the field marked, instead of in the browser's bubble.

## 1.2.7.100 — 2026-12-21
- Two things at the same moment never end a run any more (Jo, after occ fundus:stills had met the background job). Checked with real processes against MariaDB: file indexer, a second indexer, mail run, notes being saved, scan and the user filing, all at once. Where the database refuses a step because of a collision (deadlock, "Duplicate entry"), exactly that step is done again; before, occ fundus:index, occ fundus:mail and saving a filing could break off.
- occ fundus:mail and the background job never read mails at the same time any more (the mark for that ran out after 15 minutes); the command waits for the background job and says so.
- Mails that such a collision had left marked as read by Fundus but not findable are fetched again once.
- occ fundus:index waits with the word lists too while the background job is at work.

## 1.2.7.99 — 2026-12-21
- occ fundus:stills broke off with "Duplicate entry … fundus_still.PRIMARY" (Jo): a background run that had begun before the command worked through the same videos. Now only one at a time makes stills: the command tells a background run to stop after its video, waits for that and goes on alone; a second command in another window is refused with a reason.
- A video noted twice in the same moment, or a picture that cannot be stored just now, no longer ends the run.

## 1.2.7.98 — 2026-12-21
- Properties: the tags stand at the very top of the dialog, right below the file's name (Jo) – in the app and on the Fundus page.

## 1.2.7.97 — 2026-12-21
- Administration, AI: while "Check the connection" runs it says "Checking …" instead of "Asking …" (Jo).

## 1.2.7.96 — 2026-12-21
- Administration, AI: what "Check the connection" found is green when the AI answered and red when it did not (Jo); plain while asking, and gone once provider, address or key change. The same for "Fetch folder list" of a mail account.
- Mail account form: the ⓘ of the period no longer stands alone on a line.

## 1.2.7.95 — 2026-12-21
- No field of Fundus is offered the website's password any more (Jo: Safari offered Nextcloud's password in the private area and in several other fields). Fundus' own secrets – the private area's password, the mail account's password, the AI key – are hidden as before but are no password fields to the browser; it no longer offers to save them over Nextcloud's either. All other fields are closed to such offers too, on every page and in dialogs. Only "Password forgotten …", which does ask for Nextcloud's password, still lets the browser fill it in.

## 1.2.7.94 — 2026-12-21
- Personal settings: "Never file" moved into the private area (Jo). While the private area is locked, only the way to unlock is shown there (Unlock, Password forgotten); private folders, "Never file", the time and the password button come with unlocking and go again when it locks – also by itself while the page stands open.
- The server neither sends the private folders and the "Never file" folders nor lets them be changed while it is locked. Exporting or importing the filing then leaves "Never file" out and says so.
- "Never file" shows the administrator's folders as text, without an ⓘ of its own.

## 1.2.7.93 — 2026-12-21
- Private area: a normal password instead of a PIN (Jo) – at least 4 characters, letters, digits and anything else; a PIN set before keeps working. Asked for in a small dialog in the middle of the screen with an eye button that shows what was typed, the same in the app, on the Fundus page and in the settings. A wrong one is told below the field ("Wrong password.", red border) and what was typed stays to be corrected.
- Changing the password: the old one is checked right in the first step.
- All of Fundus' question dialogs fade in and out softly; their error text is readable on dark.
- Help: the private area.

## 1.2.7.92 — 2026-12-21
- List: the cards' button pill is back in the card's right corner (Jo: since 1.2.7.88 it stood far towards the middle on every card). It moves left only on a card where a floating button really is in its way (paging arrows, "+"), and is placed anew while the list scrolls below the pointer. App and Fundus page alike.

## 1.2.7.91 — 2026-12-21
- Settings pages: no explanation button (ⓘ) stands alone on a line any more (Jo): it goes beside the section's heading (private area, document types, AI) or the label of the field it explains (the company's own addresses). Beside a folded section it unfolds it and shows the text.
- Private area in the personal settings: "Lock now" beside the other buttons while it is unlocked, e.g. after changing the PIN (Jo). While locked, the folder chooser is off as well; before, the ⓘ was switched off in its place.

## 1.2.7.90 — 2026-12-21
- Video stills: videos whose change time in Fundus' index differs from Nextcloud's were made over and over (seen in Jo's output of occ fundus:stills: the same names again after 11 videos), the command never came to an end and the progress row stayed. The still was noted with Nextcloud's time but compared with the index's; now both use the index's. The counts of occ fundus:stills and fundus:status count the same way.

## 1.2.7.89 — 2026-12-21
- occ fundus:stills (Jo: 218 video stills an hour was slow): makes the stills without a pause as long as it runs – the background job works only 2 minutes in every 5 – and shows for each video its size and how long reading it and the service (ffmpeg) took, every 50 videos the pace an hour and the averages. --minutes N / --limit N to stop earlier, --quiet-lines for the summary only. Meanwhile the background job leaves the stills alone.

## 1.2.7.88 — 2026-12-21
- Collecting: when signing in again fails as well, the message says in words what to do instead of "HTTP 401": "Not signed in any more – please sign in again and tap ‘Collect’ once more. The files not saved yet stay chosen." (Jo)
- App list: with the paging arrows shown, the cards' button pill stands left of them (Jo: the arrows covered the first card's pill) – as on the page.

## 1.2.7.87 — 2026-12-21
- Private area, "Locks again after": the choices showed "{n} minutes without use" four times (Jo). Nextcloud fills server-side texts by %s, not by {name} – that form is the app's own (JavaScript). Fixed there and in the other server-side texts of this kind, which showed the same placeholders: "Page {n}" (clips of several pages), "This page could not be loaded: {url}", "The page could not be loaded: {err}", "The folder could not be created: {err}", "… is a file, not a folder.", "At most {n} levels." (filing), "… is there already – merge them instead.", "An error occurred on the server ({hint}) …". A check keeps it so; the test pages fill texts as Nextcloud does.

## 1.2.7.86 — 2026-12-21
- Private area (Jo): files in private folders (personal settings) and files marked private (switch "Private" in the properties) are left out of Fundus while it is locked – list, search, filing and its numbers, favourites, pictures and properties asked for by their id; the server does not send them. Unlocked with a PIN (4–8 digits) by the filter pill "Private" with a lock (app: filter sheet; page: filter "Private"): then gold with the lock open, a chip "Private ×" above the list (app) – its × locks again; private files carry a small lock on their cards. Locks by itself after 5/10/30/60 minutes without use (setting), per device (sign-in). After 5 wrong PINs a wait (1 minute, doubling, at most an hour). Folders and time can be changed only while unlocked; PIN forgotten: removed with the Nextcloud password. Only in Fundus – Nextcloud's own apps still show the files. New table fundus_private.

## 1.2.7.85 — 2026-12-21
- Collecting: the line with the progress ("1/2 · Rechnung.pdf", "Loading … 40 %") comes into sight when collecting starts (Jo: since the dialog grew with binder and tab fields it stayed below the visible part). App and page.

## 1.2.7.84 — 2026-12-21
- Collecting documents in the app: "HTTP 401" no more (Jo; clips went through). Nextcloud's file storage answers 401 to a security token kept from an earlier sign-in – Nextcloud signs in anew by itself when its session ran out – where Fundus' own requests answer 412, and the app asks for a fresh token there; the upload did not. Now it tries once more with a fresh token, then after signing in again (as every other request of the app), and only then shows the error. Photos too (same upload).

## 1.2.7.83 — 2026-12-21
- Videos show a still in the lists (Jo: only a "VID" badge – Nextcloud makes video previews with ffmpeg inside Nextcloud, which a snap does not have). Fundus' OCR service, which runs on the server itself, now makes them with the server's ffmpeg (CPU only, the GPU stays with the 360° viewer's transcoder): in the background every 5 minutes, newest first; only the start and end of a video are sent (where an MP4/MOV keeps its index), the whole video only when that is not enough. Every kind of video except the Insta360 files (.insv/.insp), which get their preview from the 360° viewer app. In the list: Fundus' still, else Nextcloud's preview, else the badge. A progress row "Video previews" (done of all videos, per hour) in the app and on the page; occ fundus:status shows the counts. The OCR setup (installer) installs ffmpeg with apt when /usr/bin/ffmpeg is missing (never the snap). OCR service 12.

## 1.2.7.82 — 2026-12-21
- Videos (mp4, mov, .insv …) show a still from Nextcloud's preview in the list, like photos and .insp files (Jo); when Nextcloud has none, the type badge as before.

## 1.2.7.81 — 2026-12-21
- Pictures and videos in the app's viewer zoom with the Mac trackpad in Safari (Jo: neither pinch nor two-finger zoom worked): Safari gives the pinch as gesture events, which Fundus only stopped without zooming; now they zoom around the point between the fingers. Videos zoom too (they did not before); while zoomed their controls step aside and come back at normal size. Two fingers move a zoomed picture or video.

## 1.2.7.80 — 2026-12-21
- 360° viewer in the app: Fundus no longer puts its page-zoom stop over it – its own trackpad zoom (pinch, two fingers) works in Fundus as in a tab of its own (Jo).

## 1.2.7.79 — 2026-12-21
- Insta360 video the 360° viewer cannot open: no more player that only turns – the reason, "Open in Nextcloud" and "Try again" (Jo). A photo is still shown as it is.

## 1.2.7.78 — 2026-12-21
- Insta360: when the 360° viewer cannot open a file (Jo: a .insv showed Nextcloud's "Internal server error" page in the window), Fundus asks first and says so in its own words – the app shows the file as an ordinary picture or video, the page offers it in Nextcloud.

## 1.2.7.77 — 2026-12-21
- Pictures show themselves in the lists (app and page): Nextcloud's preview – for an Insta360 photo the 360° viewer's own; the badge when there is none (e.g. HEIC without Imagick). Videos, also .insv, keep their badge.
- The page opens Insta360 files in the 360° viewer's own page in a window of Fundus (as the app does since 1.2.7.76) – × or Esc closes it; a middle click opens it in a tab of its own.

## 1.2.7.76 — 2026-12-21
- Insta360 files in the app open in the 360° viewer's own lean page (insta360viewer 3.1.7, /apps/insta360viewer/embed/<id>) right in Fundus' viewer – black with "Opening the 360° viewer …" until it is there, Fundus' head, paging among the pictures; Esc in it closes the viewer. No more Files page on the way (Jo). With an older viewer app: through Files as before.

## 1.2.7.75 — 2026-12-21
- Insta360 files in the app: the app page now learns whether the 360° viewer is on the server (Jo: an .insp in the app still opened in Fundus' picture viewer – only the browser page had been told since 1.2.7.70).

## 1.2.7.74 — 2026-12-21
- Insta360 files known first by the types the 360° viewer app registers (image/x-insta360, video/x-insta360) – also when renamed – and by the ending as before for files read earlier; only while the app is on, else they are ordinary pictures and videos.

## 1.2.7.73 — 2026-12-21
- Insta360 files: the 360° viewer is found by its app id naming 360 or insta (Jo: the .insp still opened in Fundus' viewer); stepping through pictures in the viewer hands an Insta360 file to it too.

## 1.2.7.72 — 2026-12-21
- Filing tree: folding a binder or tab shuts its open rules box and those below it; "Fold all" shuts every rules box (Jo).

## 1.2.7.71 — 2026-12-21
- Filing: importing a filing (and taking over the proposal) is answered at once – the tree right away, "…" for the numbers and "Counting the documents …" below it; the numbers come with a second question (Jo: the import hung). While another request is still working the filing out, the page no longer shows 0 everywhere: it says it is counting, how far the server got (n of m binders and tabs), and asks again until the numbers are there.

## 1.2.7.70 — 2026-12-21
- Insta360 files (.insp photos, .insv videos) open in the 360° viewer (app insta360viewer) when it is on the server for the user: Fundus hands them to Nextcloud, which opens them with it – in the app inside the viewer, on the page in Nextcloud. Without the 360° viewer they open as before.

## 1.2.7.69 — 2026-12-21
- Settings pages (admin and personal): every explanation folded behind an ⓘ beside its heading or label – a click shows it in place (Jo: the pages shorter). Warnings and state lines ("Off: …", installed version, created/changed, this month's usage) stay shown.

## 1.2.7.68 — 2026-12-21
- Admin page: "Export the template" and "Import a template …" moved from the AI part to the filing, beside "New filing binder" – as on the personal page (Jo). Their explanation is the buttons' title; the answers show in the filing's message line.

## 1.2.7.67 — 2026-12-21
- Rules: the three lists of the automatic tabs in the gold look of "Only types"; every row keeps the room of an ⓘ, so all fields end in one line.

## 1.2.7.66 — 2026-12-21
- Filing binders (personal, proposal, admin template): while the server works on a change – a rule, automatic tabs, a new tab, moving, deleting – the tree is greyed with a spinner and "Saving …" until the answer is there (Jo: the effect came a while later with nothing to tell; no input meanwhile).

## 1.2.7.65 — 2026-12-21
- Filing rules in plain rows (Jo: "over-complex, not understandable"): words, senders and folders as chips (Enter or ; adds, × removes); "Only types" and "Not from" a list to open, the chosen ones shown as chips; automatic tabs, ✱ and "Takes also: photos / clips" one row each; the long explanations behind ⓘ; what each rule catches below. Personal filing, proposal and admin template alike.
- Examples in empty fields faint and italic everywhere (app, page, settings) – no longer mistaken for typed text.

## 1.2.7.64 — 2026-12-21
- Dark look: the pill behind a card's buttons is light with dark icons (bin dark red, spam dark orange under the mouse); the light look keeps the dark pill. On the page it follows Nextcloud's theme, else the system.

## 1.2.7.63 — 2026-12-21
- Properties: the whole dialog shows at once, its fields empty and greyed with "Loading …" beside the title, until the answers are there – nothing moves when they come (Jo: first only the head and "Done", then the rest). The three questions to the server go side by side, so it is ready sooner.

## 1.2.7.62 — 2026-12-21
- The buttons shown over a card (spam, delete, properties) stand on a dark pill – the one under the PDF zoom – with white icons; under the mouse the bin turns red and spam orange (Jo: without a background they were unseen over text and pictures).

## 1.2.7.61 — 2026-12-21
- Properties for every file (JSON, archives, pictures, music, videos …), not only documents and mails: "…" on such a card did nothing. A file of any kind put into a binder by hand now stands there (code files and music/videos were left out of the filing before).

## 1.2.7.60 — 2026-12-21
- One button style in the cards and the viewer, the viewer title bar's: the icon alone, no frame and no surface; under the mouse the icon grows, pressed it lightens. Card buttons (spam, delete, properties, share) in app and page, and the title bars of the page's MiniMark and mail windows. Paging arrows, filter, settings, +, dialogs, labels, OCR, find bar, mail fold/attachments, reload and player unchanged.

## 1.2.7.59 — 2026-12-21
- Filing: inside the filing, a tap on a card's gold place label of the place one stands at opens the document like any tap on the card (it used to swallow the tap). A label of another place still leads there.
- Filing: a long press on the way above the list ("Ablage › Clips › Heise") leads to the top of the filing, as a long press on "←" does.

## 1.2.7.58 — 2026-12-21

- "Dokumente einordnen" moved behind the "+" (Jo: everything that brings something into Fundus behind one door): a kind of the collect dialog, "Ordner einordnen", beside Note, Link, Document, Photos. Its fields: the folder in Nextcloud (with the folder picker), subfolders too, filing binder and tab (new names typed in, also "A › B"), "documents to come too", in addition or moved; the preview of how many documents; the main button "Einordnen"; the result, "Show them" and the learned rule in the dialog. Standing in the filing in a binder or tab, "+" opens this kind with that place preset (an automatic tab stands for its binder); elsewhere "+" opens the kind used last, as before. The entry in the app's settings sheet and in the page's menu ☰ is gone.

## 1.2.7.57 — 2026-12-21

- "Vorlage exportieren" is a button like every other (Jo: one door – it was a link looking like one): it saves the template the same way as the copy before a reset. A test makes sure no link styled as a button comes back on the settings pages.
- Filing tree on both settings pages: the row under the pointer lightly tinted, as the rows in the AI tables (Jo: a help to keep one's place).

## 1.2.7.56 — 2026-12-21

- Mail viewer: the upper paging arrow covered the fold arrow of the mail head (Jo) – while the arrows show, the head keeps clear of them. App and page.
- Settings pages: every button framed as a button – also links styled as buttons ("Vorlage exportieren" had been left out, Jo: one door) and input buttons; one rule for all of them, the agreed exceptions only (the main action, the small arrows before the names, the folder picker inside a field, the fold headings). A test checks every button of both pages.

## 1.2.7.55 — 2026-12-21

- The personal filing as a JSON file (Jo): "Ablage exportieren" saves the binders and tabs with their rules (and the own "never file" folders) as "fundus-ablage-<user>-2026-12-20_16-44.json"; "Ablage importieren …" takes such a file in place of the present filing – asked first with what the file holds and what goes (binders, tabs, filed by hand), a copy of the present filing saved first (ticked). The file has the template's form: the administrator can import it as the template, and the template's file can be imported as a personal filing (its ✱ entries are left to "Vorschläge …"). "Ablage zurücksetzen …" offers the copy first too, as the template's reset does.

## 1.2.7.54 — 2026-12-21

- Cards with a mouse: the buttons at the right edge (bin, spam, "…") are seen only while the pointer is over them (Jo: over the card they hid part of it); a click in the moment they appear does nothing. App and page.
- Settings pages (Jo): the lines between the binders and tabs to be seen on the toned ground (Nextcloud's border colour was lost on it); the buttons framed as buttons also without the mouse over them – on both pages, light and dark.

## 1.2.7.53 — 2026-12-21

- Filing tree (Jo): on the administration page no longer in a box of its own to scroll in – in the page like on the personal page; the names shorter and of one width, the buttons right after them in one column at every depth (each level's name shorter by its indent, the count of one width, "✱ …" and "only by hand" after the buttons); a thin line between the entries, binders and tabs. A drop when dragging (Mac) is taken anywhere on the row. Both pages.

## 1.2.7.52 — 2026-12-20

- Filing: the binder or tab opened last framed in gold, as the document opened last in the list (Jo – one door): the one gone into, or back up the one come from; kept for the next visit. App and page.

## 1.2.7.51 — 2026-12-20

- Filing: back up from a binder or tab, the list stands where it stood (Jo: like back from a document) – one step back with "←", a step of the way, the top of the filing and the ordinary list; into a place it starts at the top. App (one and two columns) and page; the page now also starts a new place at the top, as the app does.

## 1.2.7.50 — 2026-12-20

- "Lade …" on the personal page with a small spinner until the filing is there (Jo) – it may be worked out first, which takes a while; "Zähle …" in the rules the same.
- "Per folder below" may come again in the lower levels of automatic tabs (Jo): each time the next folder level, e.g. Strom › 2022 › Q1; a document stays in the deepest folder tab it lies in. Without a folder in the rules (the folder a document lies in) there is nothing deeper.

## 1.2.7.49 — 2026-12-20

- Dates in file names also day first and with the month's name (Jo: "9.1.2022, 09.01.2022, 09-01-2022, 09_01_2022 and all variations"): one or two digits for day and month, the same mark between them (. - _ or a space), the year with four or two digits; "9. Januar 2022", "09 Jan 2022", "Januar 2022", "Jan-2022" (German and English names, full and short). The first date in the name counts; only real days, not in the future; version numbers like "1.2.7.49" are no date.
- Automatic tabs with three levels (Jo: as deep as five levels allow), e.g. per year › per month › per folder below; the third is greyed while the second is empty or there is no room below.

## 1.2.7.48 — 2026-12-20

- Automatic year and month tabs by the date in the file's name (Jo: the files' dates on the server were changed by the first text recognition – "20220109 AB06_set.pdf" landed in December 2026): "20220109", "2022-01-09", "2022_01_09", "202201060300" (with the time), "2022-01" – only real days, not in the future. Photos still by the date they were taken, then by the name; the file's date only when neither is there.

## 1.2.7.47 — 2026-12-20

- Automatic month tabs named by the month alone (Jo: "06 Juni" looked bad): "Juni" below a year tab, "Juni 2026" when months are the first level – still in order of the months, newest first.

## 1.2.7.46 — 2026-12-20

- Automatic tabs for every binder and tab (Jo: by years, months or folders below, or combined – on the personal page and in the template, not only for photos): in the rules "Automatische Register" with two levels – per year, per month, per folder below, per sender. Fundus makes the tabs from the documents and keeps them up to date: a new year, month or folder gets its tab by itself. In the tree they are marked ✱ and italic, first, newest years and months first; they are not renamed, moved or removed there – the rule is changed instead. Own tabs beside them as before. Date: when a photo was taken, else the file's date. Folders below: those below the folder in the rules (or the nearest above), else the folder a document lies in; documents right in the folder stay in the binder itself. A sender needs three documents. The app's filing, the cards' labels, "ablage:" and the counts show them like other tabs; filing by hand into one files into its binder.
- Template: "Fotos" now with automatic tabs per year, the photo folders below; the photo ✱ choices of 1.2.7.30 are automatic tabs now (kept templates are read so). Fixed: binders of the template that may not be changed showed "Regeln" (1.2.7.44).

## 1.2.7.45 — 2026-12-20

- A bar while the filing is worked out (Jo): in the progress card, where the other jobs of the server are shown, a row "Ablage wird berechnet" with binders and tabs done of all (reading the documents counts as the first step), in the app and on the page, folded and unfolded, with the line below saying what happens. The page also looks now and then whether a run has started (the filing is worked out when it is first needed, e.g. after a change in the settings). A run that stops without finishing (no sign of life for three minutes) no longer holds back a new one.

## 1.2.7.44 — 2026-12-20

- The filing tree folds (Jo: "Fotos" with hundreds of tabs – endless scrolling, on the iPhone no names): binders and tabs with tabs below get an arrow before the name that folds and shows them; folded, a line says how many tabs lie below ("14 Register zugeklappt"). At first only the binders are shown; what is folded or shown is kept per page. "Alle zuklappen" / "Alle aufklappen" above the tree (greyed when there is nothing to do). The rules open with a button of their own, "Regeln" (before, the arrow before the name). On the iPhone the name has the first line, the buttons go to a second. A new tab unfolds its binder. Everywhere the same: personal filing, the proposal, the administrator's template.

## 1.2.7.43 — 2026-12-20

- New tabs linked to server folders stayed empty (Jo): with many tabs (a photo tab per folder) every binder and tab went through all of the ~200,000 documents again to compare folders and senders – working the filing out took so long it never finished, and the last result was shown. Now the documents are sorted by folder once and each rule looks up only the folders: the same result, about 25 times faster (400 tabs over 100,000 documents: 11 s → 0.6 s here). "What each rule catches" uses the same lookup.

## 1.2.7.42 — 2026-12-20

- The list never waits for the filing (Jo: with the filing closed only the spinner turned, "0 entries"): the places on the cards come only from what is worked out already – the rules are no longer run over each page of results. Not worked out yet: the cards come without their places this time. While one request works the filing out over all documents (after changing a binder, "Never file", a hand filing), the others get the last result at once instead of starting the same long run again – several at once kept the server busy and the list waited behind them.

## 1.2.7.41 — 2026-12-20

- "Never file" (Jo: "folders on the server left out of the filing"): on the administration page under "How Fundus files" folders for every user (e.g. /Downloads; /Temp), on the personal page under the filing binders each user's own (e.g. /Projekte/Quelltext/node_modules), both with the folder picker. What lies in them or below is in no binder, not in the inbox, not in the proposals, the template's evaluation or the AI's samples; a folder of the same beginning (/Tmpx beside /Tmp) is not affected. The personal page shows the administrator's folders too. Changing either list works the filing out anew.

## 1.2.7.40 — 2026-12-20

- AI traffic light easier to read (Jo: "many more documents, still red?"): many times as many documents is yellow ("check first") when the hits got clearly better and are good (80 % and more), red only when they stay poor or get worse. Below each row's name one line says why: "146 times as many documents – most of them by the folder “/Projekte” (9.050)", "fewer hits (95 % → 89 %)", "more wrong ones, no more right ones". The details name what each new condition brings by itself; for a big jump ten example papers instead of three. The legend says "check first" for yellow.

## 1.2.7.39 — 2026-12-20

- The Fundus settings pages in groups on a toned ground, as in Chrome (Jo, variant C: one tone, the Fundus gold; dark: a dark warm tone): administration – "Filing" (template, how Fundus files, document types), "AI", "Collecting" (e-mail accounts, text recognition), "Service and storage" (all users, internet services); personal – "Filing", "Collecting", "Photos and music". Each group with an icon and its heading; nothing else moved.

## 1.2.7.38 — 2026-12-20

- Without filing binders the "Filing ›" button is not shown (Jo: it only led to "Inbox – no place"); the count line stands alone. It comes once binders exist (known from the last visit, checked again right after the list is there). App in one and two columns and the Nextcloud page.

## 1.2.7.37 — 2026-12-20

- "Adopt the chosen ones" in the AI section waits greyed while nothing is ticked (Jo: buttons that can do nothing look so); the same for "Take over" in the proposal on the personal page.
- Messages in trouble readable everywhere: Nextcloud's --color-error is a pale pink – replaced by the readable red of the other warnings (dark #ff9a9a) in the AI section, mail accounts, the properties dialog, the text recognition list, the search history and the storage notice; the storage notice's red background likewise.

## 1.2.7.36 — 2026-12-20

- "Start from …" (Private person / Company) on a changed template (Jo): the question says that the rules and binders adopted from the AI and the AI's outcome for the filing go too, while the document types stay; "Save the present template as a file first" is offered, ticked – the copy is fetched in full before anything is reset. After the reset the AI section shows no outcome and no "last on" for the filing any more; the document types' part stays.
- The template's file (export and the copy) has the time in its name: fundus-ablage-vorlage-2026-12-20_15-48.json (Jo).

## 1.2.7.35 — 2026-12-20

- The line with "Filing ›" (or "←" and the way) stays below the search bar while the list scrolls – now in the ordinary list too, not only inside the filing; app in one and two columns and the Nextcloud page (Jo: it scrolled away in two columns – 1.2.7.14 had made it stick only inside the filing).
- The list's paging arrows stood far below the top when a progress card was at the top of the list (they were put below it and stayed there when it scrolled away): they now go up with the card and then stay right below the search bar.

## 1.2.7.34 — 2026-12-20

- The AI's model choice leaves out embedding models (Jo: "BAAI/bge-m3" was offered): they turn text into numbers for similarity search and cannot answer. Besides "embed" in the name, the known families (BGE, E5, GTE, Nomic, Jina, MiniLM, mpnet …) and rerankers; a list kept from before is cleaned at once.

## 1.2.7.33 — 2026-12-20

- AI with thinking models (Jo: "no JSON in the answer" after switching to GLM-5.3): their thoughts (<think>…</think>, sent in the answer by GLM, Qwen, DeepSeek …) are left out before the answer is read; the answer is found more robustly (the last valid JSON object; braces inside strings and an example before it no longer confuse it). More room for the answer (32,000 tokens, 15 minutes per question; a provider with a lower ceiling is asked again with 8,192).
- An unusable answer says why, in plain words: cut off (the model thought too long – try again or choose one that thinks less), only thoughts, or the beginning of what came.

## 1.2.7.32 — 2026-12-20

- Filing looks for a binder's words only in the head of a paper (Jo: "Bank und Finanzen" full of engine manuals – one word anywhere in the whole text was enough): file name, title, the recognised subject line and the beginning of the first page; whole words with the usual endings ("Rechnung", "Rechnungen"), never as the start of a longer word ("Depot" no longer catches "Depotwartung").
- In doubt in the inbox: a word in the file name, title or subject line is enough; a word only further down in the head needs a second sign – another word of the binder, or a document type it asks for. Numbers (number plates, policy numbers), senders and folders are always enough.
- Administration settings → Fundus → "How Fundus files": the head (default) or the whole text as before; "In doubt leave it in the inbox" (default on). Every user's filing is worked out anew after a change. The AI is told the rule that is set.
- Tabs per sender (✱) only from papers of a known kind (no manuals, no flight papers), three at least, and only from names: three letters at least, no runs of digits, nothing run together, never the user's own name ("Db", "00EXAMPLECOMPANYNAME", "Muster" no more).

## 1.2.7.31 — 2026-12-20

- Unfolding or folding a binder in the template (and in the personal tree and the proposal) keeps the list and the page where they are (Jo: it jumped to the top – Safari resets an emptied box). The AI section the same.
- "Reset filing …" and "Proposals …" on the personal page: at once a line with a spinner ("Your filing is being reset …", then "Fundus looks through your documents …") where the proposal appears, brought into view; the buttons wait meanwhile.
- Buttons that cannot be used now look so (Jo): greyed on both settings pages (Nextcloud's own look barely showed it) and, as a default, in the app; while saving, the AI section's and the proposal's buttons wait greyed.

## 1.2.7.30 — 2026-12-20

- Photos: tabs from each user's photos (Jo), chosen for a binder under "Tabs from the user's documents (✱)": "one per photo folder" (three photos at least; photos right in the binder's own folder have none), "one per year the photos were taken" (the date in the photo, else the file's), or "one per year, their folders below each" (2023 › Kroatien). Made per user from their own photos – who has none gets none.
- A new rule "Years taken (photos)" for binders and tabs (shown where photos belong or years are set): the year tabs use it.

## 1.2.7.29 — 2026-12-20

- The template of the filing binders and the document types say when they were changed last and how (Jo): "made on 07.12.2026 · changed last on 20.12.2026 at 13:45 (AI proposals adopted)" beside the template's set, "changed last on … (by hand)" below "Document types". How: by hand, reset, AI proposals adopted, imported. Kept from now on – a set from before shows it after its next change; "made on" after the next reset or import.

## 1.2.7.28 — 2026-12-20

- AI run: a spinner beside the progress line while the AI is asked and while the rules are tried out; during "Trying the rules out …" the full bar moves (Jo: no sign of being busy).
- Beside "Evaluate the types anew …" and "Evaluate the filing anew …": "last on 20.12.2026 at 13:31" – when that part was evaluated (Jo).

## 1.2.7.27 — 2026-12-20

- "Evaluate the types anew …" / "… the filing anew …" / "New run" (Jo: a minute without a sign, then a question out of context): at once a line "Choosing the documents for the AI …" with a spinner, brought into view; the question then says what is evaluated and that the other part's outcome stays ("Evaluate the document types anew?"). Cancelling it throws nothing away any more – the outcome from before is there again (before: the whole outcome was discarded).
- Only the types evaluated anew: the samples are chosen without trying the whole template on all documents first – much quicker.

## 1.2.7.26 — 2026-12-20

- AI for the filing proposes new binders and tabs (Jo: it could only file into places the template already had). While filing, the AI may wish a place for a paper that fits none well (name and the binder above). A last question gathers these wishes: places at least two papers ask for, at most five, the same subject once, none duplicating an existing name; with rules – a telling folder first. They are tried out on all documents and shown in the filing table at their place in the tree, marked "new", never chosen beforehand; details name what the binder above gets as well (a binder with conditions of its own would hold the new tab's papers back). Adopting adds them to the template; users see them in their proposal, ticked only where they catch documents of theirs.

## 1.2.7.25 — 2026-12-20

- AI for the filing: the folder a file lies in as a sure cue (Jo: "what comes from /Projekte/Quelltext surely belongs to software development"). Each sampled paper already went with its folder; the AI was told to avoid work and project folders, though. Now it is told to prefer a folder whose name tells its subject – the deepest one that holds only this subject – to words; only general collecting folders ('/', '/Documents', '/Scans', '/Downloads', '/Arbeit' as a whole, a mail inbox) stay out. Folders the admin keeps from the AI are never sent, as before. Folder proposals are tried out on all documents like any other rule.

## 1.2.7.24 — 2026-12-20

- AI results: "Criteria that decide", folded, in each row's details (Jo) – for a document type its fixed built-in patterns and its words, for a binder or tab its words and numbers, senders, folders, "only these document types" and "not what already lies in" – each as it will be with the proposal: new ones green, gone ones struck out red. A short line says how they decide (where Fundus looks, when a type is chosen; one of words/senders/folders is enough; a tab also has to fit its binder).
- Document types in a binder's proposal shown by name, not by their internal id.

## 1.2.7.23 — 2026-12-20

- The AI section is called "AI for the document types and the filing" (Jo), its switch and hint likewise.
- Progress reads "Working out “Document types” (3 of 8) …" (Jo). After the last question the line said "Asking about “” (9 of 8) …" while Fundus tried the proposals out on all documents – it now says "Trying the rules out …" in the same line, bar full, no Stop.

## 1.2.7.22 — 2026-12-20

- AI for the filing: the document types too (Jo). In the same run the AI first sorts sampled papers by kind as a person would (head of the first page, what kind of paper, the cue that told it), then – from what it said against what Fundus recognises today – proposes words to add to a kind (and added words to remove; built-in patterns stay) and new kinds where several papers fit none (never chosen beforehand). Fundus tries the proposals out on all documents (types set by hand stay) and shows a second traffic-light table "Document types" above "Filing": hits today → with the proposal, documents today → with the proposal, details on a tap. Adopting writes into the list of document types; every document is then recognised anew in the background.
- One button per part to evaluate it anew (Jo): "Evaluate the types anew …" and "Evaluate the filing anew …" – the other part's outcome stays. After adopting types Fundus says to evaluate the filing anew once the recognition is through.
- Export and import of the template include the document types.

## 1.2.7.21 — 2026-12-20

- One column: "Settings in Nextcloud" (and anything else opened from the settings, filter or folder sheet) closes the sheet, as in two columns (Jo). Since 1.1.7.2 this was done in two columns only – not a new fault, but one never noticed before.

## 1.2.7.20 — 2026-12-20

- AI outcome as in the design shown to Jo: strong colours for the traffic light (fixed – Nextcloud's own role colours are pale tints in newer versions), larger dots, wider columns (no number running into the dot) and a wider table; chevrons as arrows; the details of a row in two lines – "New: + … · Goes: − …" in green and red text, "Comes in e.g.: … · Goes out e.g.: …" – and the reason.
- A page of this Nextcloud inside the app (settings, Files …) is left by "‹" only (Jo: a swipe to the right still went back to the document before and the settings were gone): no swipe back inside it – Fundus' own, the edge strip or the browser's. Documents, MiniMark and pictures keep their swipe back.
- The viewer's swipe back was set up twice (since an earlier version) – once now.

## 1.2.7.19 — 2026-12-20

- AI for the filing, simpler (Jo: the administration should be as simple as the app – he left Paperless-ngx for being too complicated): the outcome as a compact table, one row per filing binder with its tabs folded beneath it – the hit rate today → with the proposal, the documents today → with the proposal, and a traffic light: green (better, chosen beforehand), yellow (not sure: too little seen, or right ones lost), red (worse: more wrong ones, a lower hit rate, or many times as many documents). A tap on a row shows what changes, a few papers coming in and going out (to open) and why. One line says what adopting does. On a phone the two numbers stand below the name.
- The section "AI for the filing" is folded like the document types (open by itself while a run is there to look at); the rarer settings – characters per document, documents per binder, replacing personal data, what is never sent – are under "Advanced".

## 1.2.7.18 — 2026-12-20

- AI for the filing: the AI files the way a person does at the desk (Jo). For each paper it looks at the head of the first page (letterhead, sender, subject line, reference numbers – not the small print), says what kind of paper it is and what it is about, asks where it would be looked for later and puts it into that binder and tab – or leaves it in the inbox – and names the cue that decided it (a sender, a head word, a number, a folder). The binder's rules are then made from those cues: the senders and head words a person files by, not words that may stand anywhere; folders only when they hold nothing but that binder's papers. What was said of a paper in the inbox goes along when its binder is asked.

## 1.2.7.17 — 2026-12-20

- AI for the filing, its outcome (Jo: in the app it ran out of the window to the right, and scrolling sideways lost the page): one card per binder or tab instead of a wide table – documents before → after, the sample ✓/✗ before → after, the changes as + and −, the reason – nothing wider than the page on any screen. The outcome is kept on the server and shown again (with the inbox before and after and when the run was) whenever the page is opened.
- Pages of this Nextcloud inside the app (settings …): Fundus' own swipe back as in MiniMark; the browser's back swipe through its history is switched off there – scrolling sideways in such a page no longer closes it.

## 1.2.7.16 — 2026-12-20

- AI for the filing: the model chosen from a list (Jo). "Check the connection" asks the provider for its models (Anthropic, OpenAI-compatible – LM Studio, Ollama as well; no embedding models) and keeps them: "Model" then offers them to choose from, the provider's default chosen when it is among them; then the check asks the chosen model. A wrong key is said at once. Another provider or address forgets the list until the next check.

## 1.2.7.15 — 2026-12-20

- AI for the filing (Jo: most documents landed in the wrong binders). Administration settings → Fundus → "AI for the filing": Anthropic's API or any OpenAI-compatible one – which takes local models as well (Ollama, LM Studio …); address, model, key (kept encrypted, never shown), characters per document, documents per binder, mail addresses / IBANs / phone numbers replaced before sending, binders and folders never sent, a check of the connection, what was used this month. An address on the internet obeys "Allow internet services"; one in the own network does not.
- "Propose rules …": the AI reads samples of the admin's own documents – the inbox first, then binder by binder (over its tabs, with the doubtful ones caught by other binders too) – says where each belongs and proposes the rules of each binder and tab (words, senders, types, folders) with a reason. Fundus tries the proposals out on all documents: how many each catches before and after, how many of the sampled ones rightly and wrongly, the inbox before and after; the better ones are ticked, "Adopt the chosen ones" puts them into the template. Asked first (how many documents go where); one question per step with progress; stopped or failed runs continue. The AI files nothing itself: Fundus' own rules stay what files the documents.
- Template as a file: export the template with what the last AI run found as JSON (for another cloud, or for the Fundus project, whose built-in templates take it over), import one.

## 1.2.7.14 — 2026-12-20

- In the filing the line with "←" and the way stays right below the search bar while the list scrolls (app and Fundus page); the ordinary list as before (Jo).
- Moving to another place in the filing: the list shown so far is dimmed with a spinner over it until the new one is there – no more old documents under a new name (Jo: "extremely confusing").
- The list of a place faster, also the second time (Jo): new documents arrive all day (mail, scans) and made the kept numbers of 1.2.7.13 be worked out anew for everything. Now only what was read since is worked out and added; all anew only when the tree, something filed by hand or a type set by hand changed, or after 6 hours.

## 1.2.7.13 — 2026-12-20

- The filing at once (Jo: it took seconds, "←" did not react): every step worked out all rules over all documents anew – up to three times (the cards' numbers, "only in", the list). Now the numbers are worked out once and kept on the server until the tree, something filed by hand, a document's type or sender or the documents themselves change. In the app and on the page: "←" and the way change at once; a place seen before shows at once from memory (the top even after a restart); the top and the binders below are fetched quietly beforehand; a place not seen yet shows its names first and its numbers right after ("…" until then). The count of the place before is not shown while the list loads.

## 1.2.7.12 — 2026-12-20

- Browsing the filing (Jo): "Filing ›" in front of the count above the list (one line, never two). A tap shows the inbox and the binders as cards above the list; a binder shows its tabs, then the documents only in it itself. The line becomes "←" and the way ("Filing › Vehicles › B-XY123"), shortened at its front when long ("… › B-XY123"); a tap on a step goes there, "←" one step up, held: to the top of the filing; "←" at the top: back to the ordinary list. The search field searches inside the binder ("Search in “B-XY123” …"); the filter chips stay filters. The same in the app and on the Fundus page.
- Cards: type and sender as plain text; the place stays the small gold label – a tap opens the filing there (several places: a small choice first).
- Properties of a document: a long press on the card (iPhone, iPad, also the Fundus page on iPad), with a mouse a right click or "…"; with a mouse also buttons for spam (mails) and bin in place of swiping. On the Fundus page they sit left of the page arrows.
- Private template: a binder "Clips" with every clip saved with Fundus (Jo) – no other binder takes clips. Its tabs are the clip folders (named from the web page's address), one per folder; a name found twice gets its path. Rule mark "Clips saved with Fundus belong here", tabs "one per clip folder" in the template editor. The marks for pictures and clips now as a box with its text beside it.
- Server: /api/binders/browse; the search takes a binder by number ("#12") and "only in it itself".

## 1.2.7.11 — 2026-12-19

- The documents of a row in the proposal (Jo: "not much to see" with the photos): the names were squeezed into a narrow column (Nextcloud hides boxes of the class "checkbox") – now the name in full width with its folder below and type · sender · date on the right; pictures as tiles with Nextcloud's preview, name and date; a tap on a picture or on the box ticks it; a tap on the name opens the file in Files (new tab). The total with thousands separators.

## 1.2.7.10 — 2026-12-19

- Fundus' own question dialog in place of the browser's, everywhere (Jo): reset filing, discard the proposal, remove a binder or tab, replace the template, switch e-mail off, save a filter (name and "with the search" in one dialog), delete a filter. A question as the title, what follows from it, "Cancel" and the action named as what it does; red where something is lost (the focus then on "Cancel"); Esc or a tap beside it cancels. The same on the Fundus page and in the settings (js/ask.js).
- Alphabetical: the template is kept in alphabetical order, and the proposal on the personal page shows binders and tabs A–Z as well (umlauts with their base letter), the tabs made from the documents (✱) too.

## 1.2.7.9 — 2026-12-19

- Private template: a binder "Photos" with the image files themselves (Jo). A rule mark "Image files (photos) belong here" (in a binder's rules): only such a binder and its tabs take pictures – no other binder does, whatever words are in a picture; the inbox does not count them. Tabs below "Photos" by folder (e.g. /Photos/2024).
- Admin page: the template's binders and tabs in alphabetical order, as in a German index (Ä with A, Ö with O, Ü with U); the users' trees sort the same way.

## 1.2.7.8 — 2026-12-19

- "Reset filing …" on the personal page (Jo: to make the sorting better he starts again and again): asks with the numbers (binders, tabs, documents filed or taken out by hand), then removes the whole filing – binders, tabs, marks by hand, declined questions, the ones used lately – and opens the proposal. The files are not touched; other users' filing neither.

## 1.2.7.7 — 2026-12-19

- Moving binders and tabs (Jo: "Protokolle-AG" from "Craftsmen" into "Projekte"): "⇄ Move to …" in every row lists the other binders and tabs (with a search) – "Into it" makes it a tab there, "Merge" lets it go up in the other one (rules, tabs, documents filed by hand), or "To the top". With all below it; at most five levels, not into itself. On a Mac also by dragging the grip ⠿ onto another row (then: into it or merge) or below the tree (a binder of its own). The same in the tree, in the proposal's draft and in the admin's template.
- The rules of a binder in the tree show what each of them catches among all documents.
- Private template: "Craftsmen" only invoices, offers and reminders, without "Arbeitsstunden", "Montage", "Monteur" (Jo: 2,910 documents). A template stored before keeps its words until "Reset to".

## 1.2.7.6 — 2026-12-19

- The proposal is a draft (Jo: "make binders and tabs and put what is filed wrongly at the right place right away"): the same tree as below – rename, "+ Tab", "New filing binder", rules, "×" – with a tick for what is taken over; the numbers are counted anew after each change. Nothing is kept before "Take over".
- A tap on a number shows its documents (newest first, with a search); "n in no tab" shows those only in the binder itself. Ticked ones are moved to another binder or tab – a new one too ("A › B" makes the tabs) – or taken out into the inbox; on taking over they become filed by hand. Moved to a binder from another one, they leave the old binder entirely.
- Three documents or more moved to the same place: "From now on file everything from … there?" – yes adds the rule to the draft.
- The open row shows what each of its rules catches among all documents, so a word that brings too much shows (Jo: 7,680 documents in "Health").
- Private template: "Health" without "Praxis", "Diagnose", "Therapie", "Rezept"; "Prescriptions" by "Kassenrezept", "E-Rezept", "Verordnung" … instead of "Rezept" (cooking recipes). A template stored before keeps its words until "Reset to" chooses the set anew.

## 1.2.7.5 — 2026-12-19

- Admin page: the document types sit right below the template of the filing binders, in one section "Filing: template and document types", folded away ("▸ Document types (20)") as they are rarely changed. "Edit document types …" in a binder's rules opens the list and goes there; a change to the types shows at once in the rules above.

## 1.2.7.4 — 2026-12-19

- The areas are gone entirely (Jo: "out without replacement"): no area in the admin's list, in the properties dialog, on the cards or in the search (`bereich:`/`area:`). The admin page keeps the document types.
- Template for the filing binders on the admin page: start from "Private person" or "Company", then change it in the same editor as the personal page (binders, tabs, tabs below, their rules); ✱ makes tabs from each user's documents (per number plate, sender, shop or supplier); "The company's own mail addresses and domains" – {own} among the senders of a rule stands for them (e.g. "Customers", "Outgoing invoices").
- Company set: Customers, Suppliers ✱ (orders, delivery notes, invoices), Accounting, Taxes, Staff, Contracts, Insurances, Fleet ✱ (number plates), IT and equipment, Authorities and legal, Bank and financing, Projects.
- Personal page: binders at the top; proposals only on "Proposals …" (nothing opens by itself), taken from the admin's template.
- No template yet (a new install, an update from a version without binders): a hint in the app, on the Fundus page and on the personal page – the admin gets a link to the template. The server says so with every status, until a template is chosen.
- Properties dialog: "Filing binder" and "Tab" are always there, also without any binder – a new name makes one. Cards show type · place · sender.

## 1.2.7.3 — 2026-12-19

- Filing by hand, the same everywhere (Jo: "as with Collect"): a field "Filing binder" (used lately first, then all; a new name makes a new binder) and below it "Tab" (the tabs of that binder, used lately first; "B-XY123 › Werkstatt" makes the missing ones); a button at the right shows the whole tree. In the properties dialog (to the new place – out of the old ones, the default as Jo wished – or in addition; ⇄ moves one place), in "Collect" for documents from the computer (filed right after the upload), and in the new "File documents …" (app: settings sheet; page: menu).
- "File documents …": the documents of a Nextcloud folder (with its subfolders or not) into a binder and tab; shows how many and where they stand already; to the new place (default) or in addition; "documents to come in this folder too" makes the folder a rule of the tab.
- Learning from filing by hand (A): once three documents were filed into a tab by hand, Fundus looks for what they have in common (a sender's mail address or domain, a sender, a number such as "B-XY123", a folder) and asks "From now on file everything … here?" – yes makes it a rule (visible in the settings), no is not asked again, "never for this tab".
- The word is "Register" (tab) throughout.

## 1.2.7.2 — 2026-12-19

- Filing binders: senders may be mail addresses or domains, several of them (Jo: invoices FROM the flight school come from info@verein-muster.de, those TO it from his own addresses) – a mail by its "From:" line, a document by its head (letterhead); names as before.
- Tags of every document are kept in Fundus (Jo: "all tags into the database", variant B): Markdown files and clips too. The file is no longer written – its own tags (front matter, a PDF's keywords) still count unless taken away in Fundus, and that stays when the file is read again; tags added in MiniMark join. The properties dialog shows and changes the tags the same way for every document (a PDF's own keywords included).

## 1.2.7.1 — 2026-12-19

- Filing binders (Jo: "like the old lever arch file with its index tabs" – every user defines his own, instead of the administrator's areas): in the personal settings a tree of binders, tabs and tabs below (five levels). Each node: name, number of documents (a tap shows them in Fundus), rules folded away – words or numbers, senders, folders (one is enough), only these document types, not what already lies in another binder. Nothing is moved; a document may stand in several binders.
- Fundus' proposal at the start, measured on the user's documents: Health, Insurances (all insurances – moved elsewhere by whoever wants), Vehicles (a tab per number plate found in three papers, not what lies in Insurances), Home, Craftsmen (a tab per firm), Devices and purchases (a tab per shop), Taxes, Bank and finance, Contracts and subscriptions, Work, Travel, Authorities and certificates, Hobby and clubs. Ticked where documents are; taken over with one tap; everything can be renamed, changed and removed afterwards.
- Cards and the viewer's line show the place ("Fahrzeuge › B-XY123 +1") in place of the area once the user has binders. The properties dialog: the places as chips – ⇄ move to another binder, × take out, "Put into …"; by hand stays when the rules change. "Edit filing binders …" opens the settings (inside the app in the app).
- Search: ablage:Fahrzeuge, ablage:"Fahrzeuge/B-XY123", ablage:eingang (the inbox: PDFs and office files, and mails of a known type, without a place) – also binder:.
- Typing in Nextcloud pages inside the app on the iPad (1.2.6.57) stays as it is.

## 1.2.6.57 — 2026-12-19

- Typing in a Nextcloud page shown inside the app (Jo, iPad: in the admin settings a new document type could not be entered – with every letter the whole app slid up until the screen was empty): the viewer no longer follows the visible part of the screen while a field inside the page has the focus. It stays at the top and reaches down to the keyboard; the field is brought into view inside the page once, and the app itself is kept from scrolling away.

## 1.2.6.56 — 2026-12-19

- Collecting a web page that is in the target folder already under another name (Jo: via the iOS shortcut a second clip of the same page was not noticed – the page's title had changed, so the file name was new): Fundus looks for a clip in that folder with the same web address (no "www.", fragment or tracking parameters, http = https) and asks "Diese Seite ist hier schon erfasst – „Alter Titel.md“ …": Cancel, Replace (that clip, asked once more), Keep both (the new one under its own name). Same name as before: the question of 1.2.6.44.

## 1.2.6.55 — 2026-12-19

- Properties of every document (Jo: change type, area, sender and subject; chosen: line + dialog, the card's label as a way in, tags in Fundus, the question about the sender's other documents):
  - In the viewer, under the head, a line with what the document is ("Rechnung · Hausverwaltung · MUSTER · 2 Tags", or "Einordnen …"); it and the tag button (now for PDFs, Office files, texts, Markdown files and mails) open the dialog.
  - The dialog (the look of "Collect": a sheet on the phone, a panel on wider screens): type and area to choose (the admin's list), sender (with suggestions) and subject to write, tags as chips. Each field shows "automatisch" or "✎ von dir"; set by hand it stays when Fundus recognises the document again, "↺" hands it back. A subject set by hand becomes the card's heading.
  - After a type or an area: "Auch die 12 anderen Dokumente von Telekom auf „Rechnung“ setzen?" – yes sets them (as by hand) and redraws their cards.
  - The label on a card opens the same dialog without opening the document; changes redraw the card at once.
  - Tags of PDFs, Office files and mails are kept in Fundus (the files stay untouched) and join the tags of the index – searchable, in the filter, kept when the file is indexed anew. Markdown files keep theirs in the file as before.
- Server: ClassService, routes /api/class (GET/POST), /api/class/same; fundus_class.manual per field, new column tags (migration 12655). Server check class_edit.php; browser checks class_dialog.js (app and page), class_viewer.js, class_markdown.js.

## 1.2.6.54 — 2026-12-18

- German wording (Jo): "Dokumentenart(en)" instead of "Dokumentart(en)" – admin page, progress row, search help.

## 1.2.6.53 — 2026-12-18

- Text recognition of scans lying sideways or upside down (Jo: a page scanned at 90° became "ELL esuahny] 12345 ‘Tnemu …"):
  - A. The OCR service (service 11) turns such pages upright first (ocrmypdf --rotate-pages, certainty from 5 instead of 14 – that page's was 10). The page then also shows upright. Pages with text of their own are not touched. The installer adds the orientation model (tesseract-ocr-osd) where it is missing; the admin page warns without it.
  - B. A check against nonsense: the share of real words (MiniMark's German and English dictionaries, copied next to the service). Below 30 % the PDF (all pages recognised, up to 10 pages) is recognised again turned by 90°, 180°, 270°; the result with the most real words is kept.
  - C. Once in the background: PDFs recognised before whose text is nonsense are recognised once more (ocrmypdf --redo-ocr – the earlier text layer is replaced); the result replaces the file only with clearly more real words. The former file stays in Nextcloud's versions.
- Server check ocr_redo.php (new); service check tests/ocr_turn.py (with ocrmypdf and tesseract: the page turned upright, its nonsense replaced, rescued by the turned tries).

## 1.2.6.52 — 2026-12-18

- Card heading without a subject: the number by which the matter is found again, by type (Jo) – invoice, reminder, delivery note: order no. → job no. → invoice no. → receipt no.; offer: offer no. → job no.; contract: contract no.; insurance: policy no.; official notice: file reference → tax no. Form "Rechnung · Bestellnr. W1234567890", one number only. Of two numbers of one kind, a plain label goes before one with a word before it ("Bestellnummer:" before "Apple Bestellnummer:"). Mails use the same list. All entries recognised once more in the background.

## 1.2.6.51 — 2026-12-18

- Mails: the heading carries the order number, else the document's number (Jo: all of Apple's mails were "Deine Rechnung von Apple", told apart only by their date) – "Deine Rechnung von Apple · Bestellnr. MLV12345AB". From the mail's text and its PDF attachments; not when the subject holds the number already. All entries recognised once more in the background.
- Text below the bar while recognising document types (Jo's wording): "Fundus ermittelt die Art jedes Dokumentes und von wem es kommt, aus den gespeicherten Texten, keine Datei wird neu eingelesen."

## 1.2.6.50 — 2026-12-18

- Reading the attachments of older mails (Jo: "160 of 3408" after several runs, "Indexed 15 mails in 44 s" with --minutes 5): one run took only one batch of 40 mails – some 7 hours for 3,408 mails, and occ --minutes ended early. Now batch after batch as long as the run's time lasts (the mail job 3 minutes every 5 minutes, occ the minutes given).

## 1.2.6.49 — 2026-12-18

- Card heading (Jo: one-page Apple invoices showed "Rechnung oder zur Auslieferung der Ware"): the cause was not the second VAT number but the length – on a one-page invoice the closing line "Bei Fragen zu dieser Rechnung oder zur Auslieferung der Ware" lies within the first 3,000 characters Fundus looks at, on the two-page one it does not. A type's word inside a sentence is no heading any more (a sentence before it, or "oder/und/zu/an …" after it); such invoices get their number: "Rechnung UA87654321". All documents recognised once more in the background.

## 1.2.6.48 — 2026-12-18

- MiniMark 1.4.4.13 taken into minimark/ (Fundus' own .htaccess kept, deepl.php/dlcount.php left out as before): Mermaid diagrams – code blocks with the language mermaid are drawn as diagrams (light/dark), a click on the diagram opens its text for editing; the file keeps the plain code block. New: minimark/vendor/mermaid/mermaid.min.js and minimark/vendor/LICENSE-mermaid.txt (MIT), checked by the installer build; Mermaid named in the app's credits.
- Browser check minimark_mermaid.js: the four diagrams of Fundus_Dokumentarten_und_Bereiche.md under Fundus' security rule for MiniMark, light and dark, no refusals.

## 1.2.6.47 — 2026-12-18

- Card heading (Jo: Apple's invoices became "Rechnung an"): a line that says nothing beyond the type's word ("Rechnung an", "Vertrag zwischen") or is the letterhead (the sender or a legal form in it) is no subject; without one, the document's number under its type: "Rechnungsnummer: UA12345678" → "Rechnung UA12345678". Sender without a document word before it ("Rechnung Apple" → "Apple"). All documents recognised once more in the background.
- The line below the progress bar names what the running job does (Jo: "Reading mail attachments" was explained as recording file names): word lists, tidying, document types, covers, OCR, mails, mail attachments.
- occ fundus:mail shows how far the attachments of older mails are read and their last error; an error there no longer ends the mail run unseen.

## 1.2.6.46 — 2026-12-18

- Mails with PDF attachments (Jo: invoices come as attachments): the start of up to two attached PDFs (10 MB each) is read with the mail – type, sender and area take it into account, its words can be searched for (an invoice number). Mails indexed before: once in the background, the e-mail progress row reads "Reading mail attachments".
- Areas: a sender may be a mail address ("info@muster-verwaltung.de") or a domain ("@muster-verwaltung.de", "muster-verwaltung.de") – mails from there, and documents naming it in their letterhead, belong to the area.
- Card heading (Jo: "Crystal Reports ActiveX Designer - 00012346.RPT" above a Wirtschaftsplan): any program's name before a file name is left out; the subject is also found a little into a line ("1SeiteSammler Wirtschaftsplan vom …"), a year torn apart by the text layer ("31.12.20 24") mended, the heading ends after a period "vom … bis …" or before "Firma", "Herrn", "Tel." of the next block; the sender skips numbers and "Firma" before the name ("24 Firma 1 MUSTER …" → "MUSTER Immobilienverwaltung"). All documents are recognised once more in the background.
- Server checks mail_attachments.php (new), doc_types.php; browser check mail_attachments_progress.js.

## 1.2.6.45 — 2026-12-18

- Cards of documents show what the document is (Jo: a Wirtschaftsplan showed as "Microsoft Word - 00012345.docx", its subject only small in the text):
  - A. Titles the writing program put in are left out: "Microsoft Word - …", file names with .docx/.pdf …, paths, "Untitled-3", "Mappe1", numbers only. "Microsoft Word - Wirtschaftsplan 2024.docx" keeps "Wirtschaftsplan 2024". Stored titles are cleaned once in the background.
  - B. Without a title of its own, the subject from the first page: a line "Betreff:"/"Betr.:"/"Subject:", else a short line starting with a document type ("Wirtschaftsplan vom 01.01.2024 bis 31.12.2024", "Rechnung Nr. 4711 …"). Worked out in the background from the stored texts ("Recognising document types" runs once more) – no file is read again.
  - C. A file name that says nothing ("Scan_0012.pdf") gives way to type · sender · month ("Rechnung · Telekom · März 2025"); else the name without its extension.
  - D. Below the heading: the file name only where it tells more, the path in one line (the last folders; the whole path as tip on the computer).
  - E. Sender without a leftover joining s: "MUSTER Immobilienverwaltung", not "…verwaltungs".
  - F. All words searched for in the subject: the entry ranks higher ("wirtschaftsplan 2024").
- OCR: signed PDFs (ocrmypdf refuses them so as not to break the signature) are no longer failures – set aside for good, also the ones that failed before; "Try the failed ones again" leaves them alone. Each failed PDF on the admin page has "Hide" (set aside for good, unless the file changes); "Show again" brings those back. The admin page counts both.
- Admin page, areas: the folder button sits inside the field's border, with the line before it as in the Collect dialog (Jo: it stuck out).
- Server checks ocr_aside.php (new), doc_types.php (subject, titles, sender); browser checks doc_cards.js, ocr_aside.js, folder_pick_align.js.

## 1.2.6.44 — 2026-12-18

- The question "already exists" also for notes, clips, links, web pages and PDFs from the web (Jo: a clip or note made twice was told apart only by the small "(1)" in its name on the card): Cancel, Replace (asked once more), Keep both ("Name (1).md"). The finished clip waits on the server meanwhile (an hour at most) – the page is not loaded and converted a second time. Cancel keeps everything in the dialog. A replaced file keeps its former state in Nextcloud's versions.
- Server check collect_exists.php (new); browser check collect_exists.js with a link clip.

## 1.2.6.43 — 2026-12-18

- Collect → Document into a folder where a file of the same name is (Jo): a question instead of a silent new name – "Cancel", "Replace", "Keep both". "Replace" is asked once more ("Really replace …? Its former state stays in the version history of Nextcloud." – "Back" returns to the choice). "Keep both" names the new file "Name (1).pdf", "Name (2).pdf" … as macOS does. With several files, "Apply to all" (as in Finder) answers the next conflicts too. "Cancel" stops: that file and those after it stay chosen in the dialog. A tap beside the question or Esc is "Cancel". App, Nextcloud page and bookmarklet (one collect dialog).
- Numbering of names that are taken starts at (1) everywhere (also clips and PDFs from the web, before (2)).
- Server: /api/collect/target answers "exists" and takes the mode overwrite / keep. Browser check collect_exists.js (keep both with apply to all, replace with the second question and back, cancel by a tap beside).

## 1.2.6.42 — 2026-12-18

- Lists that scroll inside the settings (Jo: clearly set off from the page, all alike): "Failed PDFs", "Document types", "Areas" (administration settings) and the albums without a cover (personal settings) – one look: a frame in Fundus' gold (the app's gold, light and dark), a slightly tinted ground, a soft shadow at the edge where more follows (top, bottom or both, set while scrolling). At most 60 % of the window high. Dark as the stop notice: the system's setting and the design chosen in Nextcloud.
- Browser check scrollbox_frame.js (light and dark: frame colour, shadows at top, middle, end).

## 1.2.6.41 — 2026-12-18

- Administration settings → Fundus → "Document types and areas" (Jo: the list was bulky and grew with every entry): each list now sits in a view of its own that scrolls (at most 60 % of the window), alphabetically by name. A new type or area appears at the top of its list; once named, the list is sorted again and scrolled to it, with the cursor in its words.
- Browser check admin_docrules.js: sorted, scrolling view, new area sorted in and shown, a type at the end of the alphabet scrolled to.

## 1.2.6.40 — 2026-12-18

- Administration settings → Fundus → "Document types and areas" (Jo): after each input the page jumped elsewhere – everything was drawn anew when saved. Now the page stays as it is (new entries only take their ids), the cursor stays where the user went on.
- The folder fields of the areas get the folder-picker button at their right, as in the "Collect" dialog: Nextcloud's folder picker, the folder is added to those in the field, it starts at the last one.
- Browser check admin_docrules.js: no jump, cursor kept, picker adds folders.

## 1.2.6.39 — 2026-12-18

- The 1.2.6.38 update stopped at "app:enable" (Jo): Nextcloud refuses a column added to an existing table that is NOT NULL with an empty default ("Column oc_fundus_class.area is NotNull, but has empty string or null as default"). The column area may now be empty (NULL); the code treats it as "no area". Server check migrations_nc_rules.php (new): every migration that changes a table is checked for this rule.

## 1.2.6.38 — 2026-12-18

- Areas besides document types (Jo: "Hausverwaltung" and "Handwerker" were missing – they say what a document belongs to, not what it is): each entry gets type, area and sender, the label reads "Invoice · Craftsmen · Elektro Schulz". Built-in areas: property management, craftsmen, health, aviation, car, taxes, bank – recognised by a folder of the area (surest), one of its senders, or two of its words in the head (one in the name or title). No words of every invoice's foot (tax number, bank, IBAN).
- New types for the property management: statement of charges (Abrechnung: Hausgeld, Nebenkosten, Jahresabrechnung), budget plan (Wirtschaftsplan), minutes (Protokoll), invitation (Einladung).
- Administration settings → Fundus → "Document types and areas": the list, saved at once – built-in entries renamed, given words or switched off; own types and areas added and removed; areas with senders and folders. A change makes Fundus recognise all documents anew in the background (rule number + fingerprint of the list). DocRules, API /api/admin/docrules (admins only).
- Search: an area among the words ("rechnung handwerker", "hausverwaltung") puts its entries first (× 4), a type or area alone lists all its entries; bereich:/area: asks for an area outright. occ fundus:status --types lists areas too.
- fundus_class gets the column area (migration). Help (de/en). Server check doc_types.php (41); browser checks admin_docrules.js (new), doctype_badge.js, touch_search_close.js run.

## 1.2.6.37 — 2026-12-18

- Document types and senders (Jo: "Rechnung Apple" found every document holding both words, such as the AppleCare terms with 312 × "Apple" and one "Rechnung"): while reading, Fundus judges what a document is by its head (name, title, first page) – invoice, payment reminder, offer, contract, insurance, bank statement, payslip, official notice, delivery note, flight documents, boarding pass, travel documents, doctor's letter, lab report, manual, letter – and who sent it (a company with its legal form in the letterhead, a web or mail domain, a mail's sender). Fixed rules (DocTypes), no outside service; an embedded ZUGFeRD/XRechnung makes an invoice sure; mails only get the clear kinds (no "offer" from newsletters). New table fundus_class; a type set by hand will stay (for the next step: correcting in the properties).
- Search: a type among the words ("rechnung apple", "rechnungen", "invoice") puts that type's entries first (× 5) and those from a sender named besides it at the very top (× 3 more), also entries of the type without the type's word in them; everything else with the words follows. art:rechnung / typ:invoice and von:apple / from: / absender: ask for them outright (art:pdf stays the file kind); alone they list all such entries, newest first. Search-input table: two new rows.
- List (app and Nextcloud page): a framed label "Invoice · Apple" at the start of a hit's line (mails: the type only).
- Entries read before get theirs in the background from the stored texts, after the word lists, shown as "Recognizing document types" in the progress display; occ fundus:index does it too. occ fundus:status shows the state; occ fundus:status --types the count per type with the most frequent senders.
- Help (de/en). Server check doc_types.php (24); browser checks doctype_badge.js, touch_search_close.js, page_search_close.js run.

## 1.2.6.36 — 2026-12-18

- Search field on iPhone/iPad (Jo's second video – 1.2.6.35 was not enough): typing "?" left the search history list open under the table, and it stayed when the table closed; the list's round ↑ ↓ buttons covered the history list's × buttons; and on the Nextcloud page a history list that was "open" without entries swallowed the click on the table's ×. Now "?" closes the history list (the table takes over), a field emptied without the cursor opens no list, the ↑ ↓ buttons hide while any history list shows, and only a list that is visible takes the tap beside it.
- Checked as a user would, in the browser (iPhone portrait and landscape, iPad, Mac; app and Nextcloud page): tap into the empty field → history; "?" → table only; × / tap beside / the field's clear button / deleting "?" / Esc → everything closed, field empty, no keyboard, nothing opened; picking a search from the history still works. Kept as tests/ui/touch_search_close.js and page_search_close.js.

## 1.2.6.35 — 2026-12-18

- The search-input table ("?" in the search field) on touch screens (Jo's iPhone video): its × lay under the list's round ↑ button and could not be hit; the field's clear button emptied the field but left the table open; and the empty field then opened the search history. Now the table lies above the list's buttons (hidden meanwhile), its × is the dialogs' close button (app 44 × 44, Nextcloud page as the dialogs), and it closes by ×, a tap beside it (that tap is not passed on), Esc, the field's clear button or deleting the "?" – the field ends empty, without the cursor: no keyboard, no history list. The foot line says how it closes, by device ("Esc closes it" / "× or a tap beside it closes it"). App and Nextcloud page.
- Search history lists (search field, folder field, find in a document): a tap beside the list closes it and leaves the field, without picking a search; that tap is not passed on.

## 1.2.6.34 — 2026-12-18

- Progress: while fundus:optimize runs (by hand or at night), the progress display shows "Reorganizing the database" with its bar, and below it "The database is being reorganized in the background. No data is lost, and search keeps working." (Jo: the users are to be told). App and Nextcloud page, folded and opened; before the word lists. MySQL tells no progress of its own: the bar counts the tables done by size and estimates the one being rewritten from the pace so far (at most 95 % of it until done). A run broken off (process died) is no longer shown after 6 hours. IndexStore::optimizeProgress, app value optimize_run.
- Server check optimize.php (8).

## 1.2.6.33 — 2026-12-18

- occ fundus:optimize (Jo: after the reorganization 5.3 million postings fewer, yet fundus_post grew from 4,525 to 4,680 MB – MySQL keeps the space of deleted rows inside the table, and its half-empty pages in memory): rewrites fundus_terms, fundus_docs and fundus_post without it and shows the sizes before and after. MySQL/MariaDB: OPTIMIZE TABLE (online, Fundus keeps working); PostgreSQL: VACUUM FULL (each table locked meanwhile); SQLite: VACUUM. Waits while the background job writes.
- After a reorganization by an update (and after the one-off clean-up of encoded data) the background job does it by itself once, between 2 and 5 at night (time zone from config.php "default_timezone", else UTC).
- occ fundus:status --space: below the postings, a line on unused space inside the tables – due after a clean-up, ≈ MB compared with the bytes per posting right after the last optimize, or that it has never run.
- INSTALL.md: fundus:status --space and fundus:optimize in the command table. Server check optimize.php (5, new).

## 1.2.6.32 — 2026-12-18

- Progress (Jo: one bar is enough, activity always visible): folded, one line as before for the job that is on, now naming the further jobs running at the same time ("Making word lists · 1 more"); opened, only the jobs that are running – finished rows with ✓ ("Recording files ✓ 347,750") are left out. App and Nextcloud page. The folded value also moves while the word lists are tidied (it stayed still in 1.2.6.29–31).
- Reorganization after an update (Jo: the users do not know what Fundus does): while an update rebuilds the word lists of an existing index, the line below the bar reads "After the update, the database is reorganized in the background. No data is lost, and search keeps working." instead of the usual one, and the same is shown once as a message (app: toast, Nextcloud page: notification) – once per reorganization and device. Not on a fresh install. IndexStore::reorganizing (mark = the rule number, set on a rule change over an existing index, gone once done).
- Server check compound_rule.php (19); browser check progrows (new).

## 1.2.6.31 — 2026-12-18

- Progress "Making word lists" stood at "0 of 347,750 · 0 %" while the word lists were being made (Jo: activity must always be visible): the entries still to do counted files and indexed mails, the total files only – the mails filled the difference, so the bar stayed at 0 % until they were done. Now measured over all entries (IndexStore::countEntries), files and mails.

## 1.2.6.30 — 2026-12-18

- German texts: "freiwillig" → "optional" in the title fields (Jo): "Titel (optional)", "Titel (optional – sonst von der Seite / von den Fotos / aus der Notiz / vom Dokument)" – de and de_DE.

## 1.2.6.29 — 2026-12-18

- Progress bar: while the word lists are cleaned up – old sequence terms removed after a rule change, the look for encoded data, unused terms deleted – the row says "Tidying word lists" and its bar moves with the clean-up (Jo: it stood at 0 % for hours and looked frozen). App and Nextcloud page, folded and opened view; the time left starts afresh when the making of the word lists follows. IndexStore::tidyProgress (whole index).
- Server check compound_rule.php (17).

## 1.2.6.28 — 2026-12-18

- Sequence terms of running text by an allow-list (Jo: "the database's memory matters, not the disk"; measured: 3.7 million sequence terms, ~1.2 GB). Only these give terms: e-mail addresses, versions and IP addresses ("v1.2.6.6", "server.example.com"), dates ("17.12.2026", "2026-12-17", "12/17/2026"), times with seconds and timestamps, amounts with two decimals ("19,90", "1.234,56", "19.90", "1,234.56"), hex numbers, sequences joined by "_" and digits joined by "-", "/" or brackets (invoice, tax, phone numbers); of two numbers alone only the whole ("12_50", not "234_56" from "1.234,56"); at most 200 per document as before. Left out: web-address pieces, garble from binary files, coordinates, word-number joins ("co2-bilanz"), codes with other separators ("a320-214"), other pairs ("12,5", "10:30").
- Names, folders, titles, tags: all sequences as before, without web-address pieces and garble.
- Search: a sequence not on the allow-list (or not among a document's terms) is found through its words – the files holding all of them, checked for the exact spelling (before: not found in the text at all). Too short ones ("3.4" – single digits are no index words) only in names, paths, titles, tags.
- The rule number for sequence terms goes up: after the update the old sequence terms are removed in the background and made anew (occ fundus:index shows the progress). occ fundus:status --space: the kinds table shows the rule in use; the lines for the proposed rules are gone. Help (de/en) updated.
- Server checks compound_rule.php (15), space_report.php (9), sequence_fallback.php (6, new).

## 1.2.6.27 — 2026-12-18

- occ fundus:status --space measures a proposed rule for sequence terms before it is used (Jo: "the more we know before building, the better"; amounts and IP addresses are worth finding, GPS coordinates are not, nor garble from binary files). The rule (Tokenizer::keepSequence, not yet used for the index): paths apart at every "/" (a path without spaces is no longer one long sequence); left out: a word joined to a number by "-" or "%" ("2-fußabdruck", "100%ige", "co2-bilanz"), web-address pieces ("…html#faq_…"), garble (odd characters, or a long piece switching between letters and digits again and again), coordinates (decimals with 4+ places), and two numbers with ".", "," or ":" unless an amount with two decimals – "12,50" comes back, "3.4" and "10:30" stay out, "240315-12" and "030/123456" stay. Kept: dates, versions, IP addresses, times with seconds, amounts, e-mail addresses, codes ("a320-214", "lh_6lv464"), tax and invoice numbers. The kinds table has a line "garble (odd characters)"; the last line shows what the rule keeps and saves.
- Server check space_report.php (9).

## 1.2.6.26 — 2026-12-18

- occ fundus:status --space starts with the memory (Jo): the server's usable memory, how much is available and how much swap is used (from /proc/meminfo); MySQL's memory for tables (buffer pool) – its size and share of the server, how much of it holds data and how much is free, and how many reads it served from memory since MySQL started (the rest went to the disk); the size of Fundus' tables next to it (the buffer pool is shared with all of Nextcloud). Figures that cannot be read show "?".
- Server check space_report.php (7).

## 1.2.6.25 — 2026-12-18

- occ fundus:status --space: the samples (stored texts, kinds of sequences) were far too small – 122 and 200 files instead of ~2 000 and ~5 000 (Jo's run): the starting points were spread over the range of file ids, and the mails' ids lie far above the files'. Now spread by position in the index (all ids read once, the runs start at every n-th). Kinds of sequences: e-mail addresses and web addresses (URL) are kinds of their own (they had counted as "codes" and "with _"); examples without repeats, long ones shortened.
- Server check space_report.php (6).

## 1.2.6.24 — 2026-12-18

- occ fundus:status --space, part 4 "Kinds of sequences" (Jo: "the more we know before building, the better"): on a sample of ~5 000 files spread over the index, through the same rules as indexing, the sequence terms are sorted by the kind of number they come from – version/IP (1.2.3), date, time/timestamp, amount, coordinates, hex/UUID/MAC, with "_" (names), letters and digits (codes), two numbers, other figures – with their share of the postings and terms, ≈ MB projected onto the figures of part 1, and examples. Also: how many come from names/paths/titles/tags and how many from the text, and what would stay and be saved under Jo's proposed rule ("1.1.1" with at least two dots, or number_number/letter) and under the same plus "img_1234" and "2026-12-17". The terms themselves no longer show the punctuation ("12,50" and "12:50" are both "12_50"), hence the sample. Changes nothing.
- Tokenizer: the terms of one sequence come from one place (sequenceTerms), used by indexing and the measurement.
- Server check space_report.php (5).

## 1.2.6.23 — 2026-12-18

- MySQL memory for tables: install_fundus.sh now raises innodb_buffer_pool_size to 4 GB on servers with 16 GB (MemTotal ≥ 12 000 000 kB – a 16 GB server reports about 14.5 GB), 2 GB from 8 GB, 1 GB from 4 GB as before; never lowered (Jo: "the server is there for Nextcloud alone – 4 GB of 16 GB is fine"). Measured on Jo's server: Fundus' word index alone is now over 600 MB, its postings 4.5 GB; 9.8 GB of 14 GB free. README "MySQL memory" updated.

## 1.2.6.22 — 2026-12-18

- occ fundus:status --space: where the index space goes (Jo: "mainly to make the database smaller"). Measures, part by part: the sequence terms and their postings with their share of the space; postings per file in groups (1–500 … over 5 000) and what a limit of 1 000 / 2 000 / 3 000 postings per file would save; the stored texts and how small they would be packed (gzip, sample of ~2 000 files). Reads every term and posting once – takes minutes. Nothing is changed.
- New server check space_report.php (3).

## 1.2.6.21 — 2026-12-18

- Deleting unused terms (1.2.6.18) was far too slow (Jo: 62 s for 20 000 term ids, 8.4 million to go – hours). The check joined every posting of a term; for a frequent word that is hundreds of thousands. Now it reads the terms of the range and, through the postings' primary key, one entry per used term (GROUP BY term_id – MySQL's "index for group-by"), and deletes the rest. Same result.

## 1.2.6.20 — 2026-12-18

- Word lists slow again in one stretch (Jo: 150 s per step of 500, 150 000–165 000 new terms each – about 100 entries per step gave the full 2 000 sequence terms: tables of amounts, addresses, figures). A document's running text now gives at most its 200 most frequent sequence terms (Tokenizer::MAX_TEXT_COMPOUNDS, 2 000 before); an ordinary text has a handful. Entries already filled keep theirs. Encoded data is also left out when the word lists are filled from texts stored before 1.2.6.18 (textCompounds strips it, as TextExtractor does when reading).
- occ fundus:index names the three entries with the most terms when a step brings more than 20 000 new ones.
- occ fundus:status: "Database space" counted afresh (MySQL 8 kept its figures up to a day – unchanged after millions of rows were deleted).
- Help de/en: 200.

## 1.2.6.19 — 2026-12-17

- occ fundus:index stopped with "Deadlock found when trying to get lock" (Jo: a fundus:scan had queued 354 000 files, cron was reading them while occ filled the word lists). Filling the word lists (sequence terms) and the clean-up of encoded data now take the same worker lock as reading files: only one process writes to the index at a time. occ fundus:index waits while the background job is busy ("waiting – the background job is busy …", every 15 s) and goes on when it pauses; cron skips them while occ works. A step the database still stops because of a deadlock (e.g. a file saved in the browser at that moment) is undone by the database and done again next time, without an error.
- Server checks: blob_cleanup.php (13) – both wait while another worker holds the lock; compound_rule.php, fill_compounds.php with the lock.

## 1.2.6.18 — 2026-12-17

- MiniMark 1.4.4.12: long base64 data in text and code files (runs of 200+ characters, data:…;base64,…, blocks of lines as in PEM or mail) shows as one line ⟦Base64 data …⟧ and is written back byte for byte on save – an invoice JSON with its logo and PDF inside opens quickly now (Jo).
- MiniMark's vendor/ folder (code colours, formulas, spelling, PDF) is back: it was missing from the packages and installers of 1.2.6.14–1.2.6.17 (the package they were built from came without it). Building an installer now stops when MiniMark is incomplete.
- Encoded data stays out of the index (Jo: the invoice JSON gave 68 000 random "words"): the one place every text passes before it is indexed (TextExtractor::clean, and mails) leaves out data:…;base64,… addresses, runs of 200+ base64 characters with digits, capitals and small letters, and blocks of 3+ lines of 60+ base64 characters. The invoice keeps its number, dates, amounts and names.
- One-off clean-up in the background, after the old sequence terms are removed (1.2.6.16): entries whose stored text holds such data are read again; then, when every entry has its sequence terms and no file waits to be read, the terms no entry uses any more are deleted (20 000 term ids per step, none made after the clean-up started). occ fundus:index prints each step, occ fundus:status shows where it stands.
- New server check blob_cleanup.php (11).

## 1.2.6.17 — 2026-12-17

- Text piece in the list (Jo: with "fundus to do" it showed the start of the file, not where the words stand together). It now starts where the typed words stand close together – the same patterns as the ranking (nearRegexes, one door with nearSet): first as typed right next to each other, then a variant right next to each other ("todo" for "to do"), then with up to 3 words between; the first that matches decides. A phrase in quotes still comes first; no closeness: the first place of a word as before. Looked for in the first 100 000 characters.
- occ fundus:index while removing the old sequence terms (1.2.6.16): "up to term X of Y (N %) – n of these 5 000 removed" (Jo: "0 of 5000 terms looked at" read as if nothing was looked at); no "sequence terms added: 0 entries" lines.
- Server check word_variants.php extended (22).

## 1.2.6.16 — 2026-12-17

- "Making word lists" took days (measured with 1.2.6.15 on Jo's server: adding new terms took 45–105 s per 500 entries – up to 98 000 new terms, nearly all figures from tables and amounts). Running text and metadata now give fewer sequence terms (Tokenizer::textCompounds): two numbers alone ("12,50", "10:30", "3.4", also the end "6_6" of "v1_2_6_6") are left out – file names, paths, titles and tags still give them – and one document gives at most 2 000, its most frequent ones. "1.2.6.6", "17.12.2026", "v1.2.6.6", "IMG_1234" are found as before. The same rule for files read from now on and for entries read before.
- The sequence terms made so far are removed once (all terms with "_", word stems never hold one; 5 000 terms per step, in the background or with occ fundus:index, which prints each step) and made anew with the new rule from the stored texts – no file is read again. "Making word lists" starts again from 0.
- occ fundus:status shows the space of Fundus' tables in the database (MySQL/MariaDB, PostgreSQL): data, indexes and space kept free for reuse.
- Help de/en. New server check compound_rule.php (13); fill_compounds.php adjusted.

## 1.2.6.15 — 2026-12-17

- Measuring aid for "Making word lists" (Jo: still very slow; occ fundus:index did one step of 500 entries in over 30 s, the next not within 3.5 min – so not the cron's time limit, the work itself). Each step now records where its time goes: reading the entries, reading their texts (and how much text), working out the sequence terms, looking up the terms, adding new terms, adding the postings, committing – with the counts (entries, KB, terms, new terms, postings). occ fundus:index prints one line per step. No change to what is done.
- Server check fill_compounds.php: every step reported (7).

## 1.2.6.14 — 2026-12-17

- cmd+Q did not quit the Fundus web app (Safari, Mac) after a term had been picked with the mouse from the list of earlier searches (Jo; clicking into the search field made it work again, a term typed and Enter was fine). The list kept the click from being an ordinary click (so that the field keeps the cursor) – after that the app let go of the field and nothing on the page held the keyboard. In the app's search field a picked term is now an ordinary click; the list stays open while the mouse is held on a term. The viewer's find field and the Nextcloud page keep the cursor in the field as before (keepFocus); × and "Clear history" unchanged.
- Not reproduced on a Mac here; checked in Chrome: picking (also held 0.6 s), × keeps the list and the field's cursor, both kinds of field.

## 1.2.6.13 — 2026-12-17

- "Making word lists" stood still (Jo: 17 881 → 18 964 in about half an hour, "22 hours"). Likely cause: each step read the texts of 500 entries at once (200 before 1.2.6.11) – with long PDF texts more than a cron process may hold; PHP then ends it without a message, before the step is saved, and the next run tries the same entries again. Now the texts are read 20 at a time, as for the word lists of 1.1.0.51.
- Not measured on the server; the Nextcloud log shows whether a run ends with "Allowed memory size … exhausted".

## 1.2.6.12 — 2026-12-17

- "Making word lists" still slow (Jo). Likely cause: before each insert of the sequence terms, a DELETE of up to 300 term/file pairs (in case an entry had been saved anew meanwhile) – with that many alternatives the database may look through all postings each time. Now the rows go in with INSERT IGNORE (MySQL), ON CONFLICT DO NOTHING (PostgreSQL), INSERT OR IGNORE (SQLite): rows already there are skipped, nothing is deleted.
- New server check fill_compounds.php on a real SQLite database (6): postings made, an entry saved anew meanwhile keeps its row without an error, several steps, marked done. The speed on MySQL is not measured here.

## 1.2.6.11 — 2026-12-17

- Close in the name or heading first (Jo: "fundus todo" should be at the top when a file's name or heading has these words – newer test plans quoting "fundus to do" in their text had moved "Fundus todo.md" down). nearSet tells apart: close in the file name (without ending, camelCase and "_" apart) or title (2), close in the text only (1). The list: name/title first, then text, then the rest – each part in the chosen order. "Best match": the name/title part split off on top (names only, no texts loaded), the closeness bonus orders the rest as before.
- Sequence terms for older entries (1.2.6.9) faster (Jo: "7 days"): while no file waits to be read, the whole cron run (4 min) instead of one minute, 500 entries per step instead of 200.
- Help de/en. word_variants.php: 17 checks (name before text, names only).

## 1.2.6.10 — 2026-12-17

- German spellings when searching (Jo): a searched word is also looked up in its other spelling – ä/ö/ü ↔ ae/oe/ue ("Mueller" finds "Müller", "Müller" finds "Mueller"). "Muller" ↔ "Müller" and "ß" ↔ "ss" the German stemmer joined already. Search side only (Tokenizer::spellings/searchStems in matchWord, names filter, closeness, marks, snippet, tags first) – the index stays as it is, nothing is read again.
- Help de/en. New server check spellings.php (6; with the old lookup 3 fail).

## 1.2.6.9 — 2026-12-17

- Sequences in the index (Jo: "1_2_6_6" worked with 1.2.6.8 but took very long – it looked through every text with LIKE). Letters and digits joined by punctuation, with a digit in it, now become index terms (Tokenizer::compounds): the parts joined by "_", from every part on and from where letters and digits meet ("fundus_installer_v1_2_6_6" → "fundus_installer_v1_2_6_6", "installer_v1_2_6_6", "v1_2_6_6", "1_2_6_6", "2_6_6", "6_6"). The search finds a sequence by the start of a term (indexed LIKE 'key%'), then checks it exactly as before. buildWeights adds them for everything read from now on.
- Entries read before get them in the background from the text the index holds – no file is read again (IndexStore::fillCompounds, a minute per cron run, and in occ fundus:index); progress in "Making word lists". Until done, the search also looks at file names (no longer through all texts).
- Help de/en. compound_terms.php: 12 checks (sequence terms, no look through the texts, names meanwhile).

## 1.2.6.8 — 2026-12-17

- Fix (Jo: with 1.2.6.7 "v1_2_6_6" found nothing at all): a search of only phrases or patterns, without words beside them, ended with an empty list – the empty word list was intersected with the candidates (since 1.2.6.3, when the word step became its own function; a phrase in quotes alone was hit as well). The candidate step is now one function (candidates()), and compound_terms.php runs it as the search does (7 checks; with the old line 5 fail).

## 1.2.6.7 — 2026-12-17

- Search: a term of letters and digits joined by punctuation, with a digit in it ("1_2_6_6", "v1.2.6.6", "IMG_1234", "17.12.2026"), is searched as exactly this sequence, whatever character separates the parts (Jo: "1_2_6_6" found nothing – single digits are no index words, the input was dropped as "only single characters"; "v1_2_6_6" listed 5 000+ files – everything with "v1"). Candidates straight from name and text (any one character between the parts), then checked like a phrase. Starting with a digit it may follow a letter ("1_2_6_6" in "v1_2_6_6"), never another digit.
- Marks in the list and viewer: "_" and "." count as separators like spaces and dashes ("1_2_6_6" also marks "1.2.6.6").
- Help de/en. New server check compound_terms.php (6).

## 1.2.6.6 — 2026-12-17

- Release workflow: actions/checkout@v4 → @v6 (Node 24). GitHub warned that the v4 step targets the deprecated Node 20. No change to the app itself.

## 1.2.6.5 — 2026-12-17

- Close words first in every order (Jo: with "newest first", "Fundus to do" put newer installers with "Fundus" alone before "Fundus todo"; "Fundus todo" already came first). With two or more words, the hits are split: files where the words stand close together first, the rest after them – each part in the chosen order (newest first, name …). "Close" (nearSet): the words as typed, small ones included – a stopword goes with the word after it ("to do" is one unit), short words match only whole – with at most 3 words between, two units also the other way round; or two typed words written as one ("todo"), or one typed word as its two parts next to each other ("to do"). Why the words as typed: without "to", "Fundus to do" searched "fundus" and "do…", and a shell script's "for f in fundus/*.php; do" counted as close.
- "Best match": the closeness bonus (1.2.6.4) only for those close files – ×3 right next to each other, else ×2.
- Help de/en. Server check word_variants.php extended (14, with the shell loop).

## 1.2.6.4 — 2026-12-17

- "Best match": words close to each other rank higher (Jo: "Fundus todo" came after files where "Fundus" stood alone). For the best 300 hits the shortest stretch of name, title and text holding every searched word is found, counted in the text as written – small words included ("Flug zum Platz": one word between); the words as typed and each variant count ("to do" next to "Fundus" as "todo"). Right next to each other ×3, within 3 words ×2, within 12 ×1.4. "Newest first" and the other orders stay as they are.
- Variants: two typed words written together in the text count as much as the words as typed (before 4/5; "Flug platz" → "Flugplatz" first); a word split in two stays at 4/5.
- Help de/en. Server check word_variants.php extended (10).

## 1.2.6.3 — 2026-12-17

- Search: written together or apart (Jo's todo: "Fundus to do" should also find "Fundus todo"). Besides the words as typed, the search tries up to six variants: two words next to each other written together ("to do" → "todo", also with a stopword like "to" that the plain search drops), and a typed word as two words next to each other ("todo" → "to do", "Flugplatz" → "Flug platz") when both parts are index words or stopwords – checked in one query; the two parts must stand next to each other. Hits of a variant join a little behind the words as typed (4/5 of their score). The filter "File names" takes the variants too; the found spelling is marked in the list and the text piece. Not for quotes, wildcards or the advanced search. Help de/en. Server check word_variants.php (new).

## 1.2.6.2 — 2026-12-17

- "Download the bookmark file with icon" removed (OFFEN #25, Jo: the imported "Fundus+" showed no icon in Chrome any more, also imported anew). Jo's test with four bookmarks: Chrome kept the icon from the file only for an ordinary web address – none for a bookmark that runs a script, short or long, in any form. A web address cannot do Fundus+' work (it leaves the page before anything runs, and the browser does not even say which page it was). Gone: the button and its Chrome how-to (app and Nextcloud page), the route /bookmarklet, PageController::bookmarkletFile/bookmarkFile, their texts and the server check bookmark_file.php. Help de/en says Chrome shows no icon for it. Check 'plusnochrome' turned round.

## 1.2.6.1 — 2026-12-17

- Update while Fundus runs (OFFEN #26, Jo: parts of the old version stayed active – the list dark and hanging – until Fundus was quit). Two causes made safe: (1) the app's service worker threw away the old version's files at once when it took over, so a page of the old version still running got the new scripts from the server for whatever it loaded later – old and new mixed. It now keeps the store of the version just before until the next update, and such a page gets its own files from it. (2) "Loading the new version …" covered the app and waited for a new page that iOS may never deliver: still there after 8 s, it is loaded once more; after 20 s the cover goes and the app can be used.
- OFFEN: #10, #15, #21, #24, #27, #28 closed (Jo: fixed or no longer seen; #27 dropped); #25 described as Jo found it.
- Checks 'updwatch' (browser) and tests/sw_cache.js (the worker across an update, also in the store checks) – both fail on 1.2.6.0.

## 1.2.6.0 — 2026-12-17

Store version 1.2.6:
- Notes and clips in MiniMark: on iPhone and iPad the spot you type at moves up above the keyboard (in the viewer and in the collect dialog).
- Editing a note starts with the find bar closed, and the toolbar as you left it last (folded in at first).
- Checks (no change to the app): the check of kept PDFs failed now and then. Three causes in the test set-up, none in Fundus: the test page carried an old version number, so the app saw an update and loaded itself anew at random moments; the made-up PDF was unknown to the stub, so Fundus' "is the file still there?" closed the viewer soon after opening; and the check counted a page drawn at the opening before. All three fixed (10 of 10 runs passed). The video check 'vidretry' had relied on that chance reload to show its made-up list; it now searches for it itself.

## 1.2.5.2 — 2026-12-17

- The typing spot moves up above MiniMark's status line (zoom, version), not only above the keyboard (Jo, iPhone screenshot: the line sat half behind it).
- Editing a note starts with MiniMark's find bar closed, also when it was open for reading (Jo, Mac Safari).
- MiniMark's toolbar while editing: folded in at first, then as left last – Fundus keeps the state itself, since the embedded MiniMark does not (Jo: folded in, it was out again after another document).
- Help de/en. Checks 'kbcaret' (status line) and 'mmeditbars' (new) – both fail on 1.2.5.1.

## 1.2.5.1 — 2026-12-17

- The typing spot in a MiniMark note stays in sight when the on-screen keyboard opens (Jo, iPhone: it stayed behind the keyboard). Since the app window (1.2.4.34) the page itself no longer scrolls, so iOS could no longer push it up; Fundus now moves MiniMark's own scroller – and, in the collect dialog, the dialog around it – so the spot sits just above the keyboard. Brought up at once and again after MiniMark's own 600 ms hold of its text after a change of size. Viewer and collect dialog, app and Nextcloud page; MiniMark itself unchanged.
- Check 'kbcaret' (new, Chrome and WebKit; fails on 1.2.5.0).

## 1.2.5.0 — 2026-12-17

Store version 1.2.5:
- Paging arrows in every list and every long document (PDF, text, mail, notes): a tap pages one screen, holding goes to the very start or end. Not in dialogs to fill in; over notes they sit in the corner of the document, below the toolbar and the find bar.
- Back is one path: the swipe, the back arrow and the browser's Back go the same way, step by step – also on iPhone and iPad, in one column and two.
- The list scrolls in its own box; the page itself stays put (no white strips, no shifted heads on iPhone and iPad).
- PDFs: opened PDFs are kept on the device (up to 300 MB); loading can be paused, resumed or cancelled; PDFs with a broken table of objects are read; one not readable says why.
- Search: "Best match" puts hits with the words in title or tags first; brackets around nothing meaningful no longer search endlessly.
- Clipped web pages show the link to the page under their heading; saved links keep their address unchanged.
- Collecting stopped by an ad blocker says so.
- Mails: no pinch zoom of the whole app over a mail; in "Not read" a mail being read cannot be swiped away until it has left the list.
- No sign-in dialog of the browser at the start.
- "Manage Fundus+": a bookmark file with the Fundus icon to download.
- MiniMark 1.4.4.11.

## 1.2.4.47 — 2026-12-17

- "Not read", completed (Jo: a grey mail could still be swiped and deleted): 1.2.4.46 locked only the swipe by finger and mouse; two fingers on a trackpad come as wheel events and were missed. Now every way in is locked – finger, mouse, trackpad – and so are a delete or spam button and a question already open when the mail was opened. The lock also stays when the list is drawn anew. Check 'readhold' extended (trackpad, button already open – both fail on 1.2.4.46).

## 1.2.4.46 — 2026-12-17

- "Not read" (Jo): a mail being read can no longer be swiped – neither deleted nor moved to spam – from the moment it opens until it has left the list. Deleting it right after opening (which marks it read on the mail server) reported success while the mail stayed in its folder. Swipe module: class fx-swipe-held. Help de/en.
- Server: a delete that finds the mail no longer in its folder (and so only takes it out of the index) now writes a warning to the Nextcloud log, so such a case can be traced.
- Check 'readhold' (new: fails on 1.2.4.45).

## 1.2.4.45 — 2026-12-17

- No paging arrows in dialogs (Jo: they lay over the saved filters). Dialogs to fill in – filter, settings, collect, Fundus+, questions – have none of their own any more (1.2.4.16 gave every long sheet arrows); help and licence keep theirs, on the Nextcloud page also the mail. While any dialog is open, the arrows of the list and the viewer are hidden (one CSS rule for app and Nextcloud page, also for Nextcloud's own dialogs).
- Music list with the A–Z bar: the list's arrows end 8 pixels left of the bar instead of touching it (Jo: they covered part of the letters).
- Help de/en. Checks 'dlgpager' and 'azgap' (new, both fail on 1.2.4.44).

## 1.2.4.44 — 2026-12-16

- The paging arrows over a MiniMark note or clip sit in the top right corner of its white document area, with the same gap of 8 pixels to its top and its right edge (Jo: closer to the edges, the same gap both ways). With the toolbar folded out they sit 8 below it; MiniMark's find bar pushes the area down, so the arrows no longer cover its buttons (in 1.2.4.43 they sat at the top of MiniMark's window, over the find bar's close button). App and Nextcloud page alike.
- List: the paging arrows end flush with the filter button (before: with the cards).
- Checks 'mmbar' (rewritten: corner, toolbar folded in and out, find bar reading and editing – fails on 1.2.4.43) and 'pagerflush' (filter button).

## 1.2.4.43 — 2026-12-16

- The paging arrows over a MiniMark note or clip sit below MiniMark's toolbar (Jo: when the toolbar folded out, the arrows covered its buttons on the right). They start just below its lower edge, folded in or out, and slide along while it moves; app and Nextcloud page alike. PDF, text and mail unchanged. Check 'mmbar' (new: fails on 1.2.4.42).

## 1.2.4.42 — 2026-12-16

- Messages only through notify (Jo: ntfy.sh dropped, so the ntfy app can go). Deploy service 12: the messages, the "Update & Install" button and the wait for the tap all use NOTIFY_URL; an NTFY_URL line left in an older config is ignored, the old ntfy queue is removed at start. notify answers polls only, so the service asks every 5 s for a day after an offer, otherwise every 15 s. update_fundus.sh sends its message at the end only to notify (FD_NOTIFY_TOPIC; the old FD_NTFY_TOPIC still works). Setup: option --ntfy removed, --notify=URL is the server. Checks tests/deploy_notify.py (13) and tests/deploy_now.py (7).

## 1.2.4.41 — 2026-12-16

- No sign-in dialog of the browser at the start (Jo: at every start Safari asked for user name and password for the server; Cancel or empty fields – Fundus signed in anyway). The page comes up from the app's store; when its sign-in is gone, Fundus signs in again by itself with the device password. But in two columns the file opened last (here a song) was opened at once, loaded straight from the files – the server refused it with its own sign-in request, and the browser showed its dialog. Now the file opened last opens only after the server has answered the page once (signed in, possibly after the silent sign-in). The sign-in log notes "first answer: signed in". Check 'nodialog' (new: fails on 1.2.4.40 – the file was loaded 0.4 s after the start, before any answer).

## 1.2.4.40 — 2026-12-16

- No change – a new number only, for a second test of the messages through notify (Jo).

## 1.2.4.39 — 2026-12-16

- No change – a new number only, so that the deploy service (now 11) announces a version through ntfy and notify at once (Jo: testing notify).

## 1.2.4.38 — 2026-12-16

- Messages also through notify (Jo: his own push service at notify.example.com, which takes ntfy's messages unchanged). Every message of the deploy service ("ready" with the "Update & Install" button, "installing", "installed", "failed") goes to ntfy and, in parallel, to notify – the same content, each with its own queue: if one of them is away, its copies wait and follow later, the other is not held up. The button posts the confirmation as before, so it works from either app. Same for the message at the end of update_fundus.sh on the Mac. Default address https://notify.example.com, same topic as ntfy; switch off with NOTIFY_URL= in /etc/fundus-deploy/config (or --notify= for the setup script), FD_NOTIFY_URL= for update_fundus.sh. Deploy service 11 (it updates itself; nothing to set up). Checks tests/deploy_notify.py (new), tests/deploy_now.py extended.

## 1.2.4.37 — 2026-12-16

- Back to 1.2.4.34 (Jo: 1.2.4.34 worked best; 1.2.4.35/1.2.4.36 brought regressions with the swipe forward: on Desktop Safari it mostly started the card's delete, the A–Z bar went now and then, an album did not open its titles, a sign-in dialog at every start). The swipe forward into the file opened last is gone again, all its code with it.
- Kept from 1.2.4.35, alone: the swipe back out of a note or clip on iPhone and iPad – a thin strip over MiniMark's left edge (24 points, below the head, touch devices only, only while an embedded frame shows) takes the finger for Fundus. Help de/en (swiping). Check 'mmedge'.
- The code is 1.2.4.34's line for line plus that strip (checked against the 1.2.4.34 package: lines only added in app.js and app.css; collect.js, swipe.js and fundus.js unchanged).

## 1.2.4.36 — 2026-12-16

- Forward into the file opened last, as Jo described it (iPad screenshots: in two columns a swipe from the screen's right edge landed in the player – it turned to the next title – or on the line between the columns): the swipe starts at the right edge of a card that is not the one framed in gold, and goes to the left – in one column and two, always inside the list, left of the A–Z bar. The gold card keeps its own swipe (trash, spam); the other cards keep theirs everywhere but at their right edge. On a Mac two fingers to the left there (or beside the cards). In two columns, where the file shows beside the list already, the same start changes nothing. Help de/en. Check 'swipeforward' changed (one column: edge of another card opens, middle of a card and edge of the gold card do not; two columns: nothing moves).

## 1.2.4.35 — 2026-12-16

- Swipe back out of a note or clip on iPhone and iPad (Jo: a finger from the left edge closed every document but Markdown and clips). Those show in MiniMark's own frame, and the finger's touch stayed in it. A thin strip over the frame's left edge, below the head, now takes the finger for Fundus – on touch devices only, while a frame shows. Check 'mmedge' (new: a note and a PDF closed by a finger from the edge).
- Forward into the file opened last (Jo): back in the list in one column, a finger from the right edge to the left – beside the cards, so a card keeps its own swipe (trash, spam) – opens the entry framed in gold again; on a Mac two fingers to the left beside the cards. Not over the A–Z bar or a button, not in two columns (the file shows beside the list there). Help de/en. Check 'swipeforward' (new).

## 1.2.4.34 — 2026-12-16

- App window (Jo: "Geh den Umbau so an"): the page itself never scrolls any more – the list scrolls in its own box, in one column and two. Before, the whole page scrolled and the head, the viewer, the music bar, the + button, the A–Z bar and the paging arrows lay on it as pinned layers: iPadOS moved the visible part against them (#21: the music bar in the middle of the screen, the head gone), a turn rebuilt a page 12 000 points tall, and in two columns the whole page could be pushed sideways (a white page beside it). One door for the list's scrolling (listY/listTo/listBy/listView/listMax); every place that scrolled or measured the page goes through it: a new search to the top, Back to the same place, the list's window loading on above and below, pull to refresh, the paging arrows, the A–Z bar, the title playing brought into sight. The paging arrows glide the list step by step also on iPhone and iPad (the browser's own smooth scrolling ran past rows loaded meanwhile). Plan: MEMORY/UMBAU_APPFENSTER.md.
- Not any more: a tap on the iPhone's status bar does not take the list to its top (iOS does that only for the page itself) – holding the upper paging arrow does.
- Collecting held back by an ad blocker: the message reads "Collecting failed – is an ad blocker on? Turn it off for this page and try again." (Jo).
- Check 'appwindow' (new): the list scrolls, the page stays at 0 up, down and sideways, the head at the top – iPhone, iPad two columns, Mac. Full run Chromium 266 checks; the two failing ones (paging through the long list on a phone) fixed and green. Full run WebKit 211 checks: 'sheetpager' (the test browser crashes, known) and 'pdfkeep' (fails now and then also with 1.2.4.33) – none from this change; 'appwindow' made fit for WebKit and green. 'appwindow' fails on 1.2.4.33 (the page scrolled 2 500 points).

## 1.2.4.33 — 2026-12-16

- The list's paging arrows stand flush with the right edge of the list's cards (Jo), no longer 14 points inside it – in one column and two, also left of the A–Z bar; on the Nextcloud page flush with the rows. Check 'pagerflush' (new).

## 1.2.4.32 — 2026-12-16

- Collecting held back by an ad blocker (Jo: on iPhone and iPad every clip ended at once with "Load failed" – uBlock Origin Lite, newly installed, stopped the saving before it left Safari; the server never saw it). When the browser refuses within a second of sending ("Load failed", "Failed to fetch", "NetworkError …" – Jo: "within a second the ad blocker, otherwise the other error"), the collect dialog now says: "Collecting failed – perhaps an ad blocker is holding it back. Turn it off for this page and try again." A connection lost later keeps the browser's own words. Help de/en (Fundus+: how to turn the blocker off). Check 'collectblock' (new).

## 1.2.4.31 — 2026-12-16

- A clipped web page (the whole page, the article, or marked text from a page) shows the link to the page right under its heading (Jo) – also in MiniMark, Obsidian or a shared copy, where the header with the address is not shown. The list's text piece does not start with it (the address is in the header already). Help de/en.
- Saved links ("Link" in collecting) and the new link keep a web address as it is: "?", "#" and "%" were encoded like a file name before ("?x=1" became "%3Fx=1") – a link with such an address led to a page not found. Check tests/server/clip_source.php (new).
- Clips saved before keep their form.
- Searching for "(2)" (Jo: Fundus searched endlessly): brackets around nothing that means something (one digit or letter, "der") went the way of the advanced search without any condition – the newest 2 000 entries, each checked. Now such input finds nothing at once, as "2" without brackets. Check tests/server/adv_empty.php (new).

## 1.2.4.30 — 2026-12-16

- iPhone and iPad as an app (Jo, iPad videos: in two columns the list could be pushed on to the left, a white page behind it; on the iPhone a white strip at the left edge on every swipe back). The white page is iOS' own swipe back showing the entry before in the browser's history – an empty picture. On iPhone and iPad as an app Fundus now writes nothing into the history: its own swipe and the back arrow do every step as before, iOS' swipe has nothing to go back to and stays still. A browser tab and the computer keep one entry per step (back button, two fingers on a Mac), as in 1.2.4.29.
- Loaded anew deep inside (an update, another language, a new sign-in): Fundus first goes back to its lowest entry and is loaded anew there. Before, the entries above stayed behind as pages of their own – the next start kept an entry below the top list for them ("history before Fundus: yes" in the size log), the cause of the white page at the top list.
- Measuring aid (Jo, iPad video: turned upright, the picture from across stayed for some seconds before the list filled the screen): the size log keeps 400 lines instead of 80 (the turn in Jo's log had been cut off) and notes when the page could draw again after a size event ("drawn only after … ms") and how long switching the columns took ("columns took … ms"). Not reproducible here: in the test browser the page draws again within 0.3–0.7 s.
- Check 'onedoor' extended: an app on a phone adds nothing to the history, Fundus' own swipe and the arrow still go one step; loaded anew two steps deep, nothing is kept below the top list (both fail on 1.2.4.29).

## 1.2.4.29 — 2026-12-16

- Back (#23, Jo, iPad video of 1.2.4.27: out of the player Fundus started anew, a swipe back in the top list showed a white page for a moment, once the player opened again by itself). Cause: 1.2.4.25–1.2.4.27 kept a spare entry in the browser's history above the top list. That entry let Safari's own Back (the swipe from the screen's edge) act there (white page), and together with a swipe of Fundus' at the same moment the history went one step too far – out of Fundus, which then loaded anew. A page cannot delete the history nor stop Safari's Back. Now the history mirrors Fundus' stack: one entry per step (folder, album, a file in one column, a file opened from it), none for the top list – with nothing of Fundus' in it, Safari's Back has nowhere to go there. Every Back takes one step off the stack and Fundus then takes its entry away; Safari's Back takes the entry itself and Fundus the step. Both from the same finger count once – after a swipe of Fundus' its entry goes only 0.7 s later, so Safari's Back of that finger takes that one and never one more. Safari's Forward opens nothing again. Pages before Fundus in its window (a sign-in page): one entry below the top list stays, so a Back there keeps Fundus (size log: "history before Fundus: yes/no"). Check 'onedoor' extended (history = stack at every step, Safari's Back out of the album, Forward; fails on 1.2.4.28).

## 1.2.4.28 — 2026-12-16

- iPad, one column (Jo, video of 1.2.4.26): the music bar stood in the middle of the screen and moved with the list, the head of the page was gone. iPadOS had moved the visible part of the page down again (#21) – this time in the list, where only the viewer followed it since 1.2.4.23. Now Fundus scrolls the page itself by as much as iPadOS moved it, so head, list and music bar line up with the screen again – once per shift, never on and on, not while typing or zoomed with two fingers. The size log notes it as "vv realigned by …". Check 'vvmove' extended (the list part fails on 1.2.4.27).

## 1.2.4.27 — 2026-12-16

- Fundus never leaves its page by itself any more (Jo, iPad video: with 1.2.4.26 a swipe back in the top list showed Fundus' start screen – the page loaded anew). With nothing on the stack 1.2.4.26 let a Back leave the page in a browser tab, and told a tab from the app by what Safari reports; the iPad, posing as a Mac, did not report the app – the Back left the page and Safari loaded Fundus anew. The same test held back 1.2.4.25's guard, so it had probably never worked on the iPad. Now a Back with nothing on the stack changes nothing, in the app and in a tab alike. The size log notes at the start whether Safari reports the app ("app window: yes/no"). Check 'rootguard' changed (fails on 1.2.4.26).

## 1.2.4.26 — 2026-12-15

- Back – one door (Jo: "a stack: push on the way in, pop on the way back; an empty stack – no back arrow, no swipe back, the card's own swipe free"). Fundus' own stack alone decides what Back shows: every step deeper (folder, album, a file in one column, a file opened from a file) is on it with the list's place and the entry marked; the back arrow, a swipe, Esc and the browser's/system's Back each take exactly one step off it (navBack). The browser's history is no longer used for the steps: before, every step was one there too, and Safari's own Back (the swipe from the screen's edge, Android's back key) came as a second door – a step swallowed, the album's songs flashing, the page left and Fundus started anew. It keeps only two steps of Fundus: a Back of the browser lands below, Fundus puts its step back at once and takes one step off its stack. Safari's Back right after a swipe of ours (the same finger) – or ours right after its – counts once. With nothing on the stack the app stays; in a browser tab Back leaves the page as ever.
- Gone with it: the special ways for the browser's history when turning between one and two columns (1.2.4.12), stepping back through a frame's own steps when closing a file (Office), the Back skipped after a file was found deleted, and 1.2.3.28's guard for the list swipe.
- Check 'onedoor' (new): the swipe out of an album plus Safari's Back of the same finger, one step per Back (song → album → albums, back arrow gone), the player swiped away plus Safari's Back (fails on 1.2.4.25). Full run Chromium 242/242; WebKit 197 with 13 failed – none from this change (the same with 1.2.4.25, or green when run alone: load).

## 1.2.4.25 — 2026-12-15

- #22 (Jo, iPad videos; the size log of 1.2.4.24 showed "the run before … left normally" right after "back stack 1 to artist"): swiped back out of an album, the screen went black and Fundus started anew – the music stopped, the list from the start. No crash: the swipe from the screen's edge is also Safari's own Back, and at the app's first step it left the page; Safari loaded the page before it, Fundus anew. In the app (home screen, Dock) Fundus now keeps a step below its first one: a Back too many lands there and Fundus stays ("back past the start: stayed in the app" in the size log). In a browser tab Back may leave as ever; a window opened for collecting goes back to its article. Check 'rootguard' (new; fails on 1.2.4.24).

## 1.2.4.24 — 2026-12-15

- Measuring aid (Jo, iPad video: while albums were swiped back and forth with music playing, the screen went black and Fundus started anew – music stopped, the list from the start; the size log began only after that): the size log is kept on the device as it grows. At the next start it is shown as "the run before" below the current one, marked "left normally" or "ENDED WITHOUT NOTICE (crash or reload)". Every 15 s while the page shows it notes what the page holds (elements, pictures, audio, frames, list rows) – something growing before a crash shows up. Check 'sizelogkeep' (new).

## 1.2.4.23 — 2026-12-15

- iPad (Jo, screenshots and size log): the viewer's head was gone, its lower part showed at the top of the screen and the list below it; in two columns the right side stayed empty. iPadOS had moved the visible part of the page down ("vv 0@661" – and reported its height as 0) without a keyboard. Since 1.2.2.8 the viewer followed the visible part only while typing. It now follows it also when nobody types (with the window's height; not while the page is zoomed with two fingers). The size log notes it as "pin MOVED". What makes iPadOS move it is not known yet. Check 'vvmove' (new; fails on 1.2.4.22).
- #9 closed: Share → "Open in the browser" is the way for pages that refuse to be shown inside Fundus (Instagram).

## 1.2.4.22 — 2026-12-15

- #20 (Jo, Mac, screenshot): at the start Safari's own "Sign in to …" dialog came up, or the PDF open last showed only the loading card. With the session expired, Nextcloud asked the browser for a password for files fetched over WebDAV. All of the app's file requests now go one way (davFetch): marked as requests of the page (X-Requested-With, as MiniMark does), so Nextcloud answers only 401 – then Fundus signs in again itself and asks once more. Also the file delete of the app and the Nextcloud page. Check 'davauth' (new; fails on 1.2.4.21).
- Swiping back with two fingers from a document to the list (one column) went on into the list – the rest of the momentum opened "Move to the trash" in the row under the pointer (Jo, video). Safari can stall while the list comes back; after the pause the momentum counted as a new gesture. A gesture that closed a view now stays spent across such a pause (1.2 s), and a Back by Safari's own swipe while two fingers move spends it too. Check 'gesturehold' (new; fails on 1.2.4.21).
- PDFs that could not be read for another reason of the PDF library ("Missing catalog.", read in a web request before 1.2.4.18) are read once more after the update – damaged ones now from a repaired copy.

## 1.2.4.21 — 2026-12-15

- Measuring aid (Jo, Mac: at the start the PDF open last showed only the loading card; searched and opened, it came at once): opening a PDF writes its steps with their time into the size log (long press on the version line) – start, server check, pdf.js ready, kept or to load, download answer, loaded, read by pdf.js. The server check (HEAD) gives up after 8 s and counts as no network, so a check that never answers cannot hold the PDF any more.

## 1.2.4.20 — 2026-12-15

- #11 (Jo: still only "Musterheft" magazines on top; with a typo, "Bergtourl", the tagged clips came first): "Best match" has a second step – hits with the word as written (name, title, path, contents) come before those sharing only its stem. Tags were not looked at there: English clips tagged "Bergtour" fell behind every magazine with the word in its text, after 1.2.4.19 had put them first. A tag now counts as the word written. Server check 'tags_first' extended (fails on 1.2.4.19).

## 1.2.4.19 — 2026-12-15

- #19: a new search term and at once Enter opened the row marked in the old list instead of searching – the field let go of the focus, and the Enter went on to the list's keys. Enter in the search field now only searches. Check 'qenter' (new; fails on 1.2.4.18 on the iPhone).
- #11 (Jo): searching a tag with "Best match" showed only "Musterheft" magazines. Title, headings, text and metadata of a magazine give up to 25 points, and "Best match" doubles a file opened often – more than a tag's 30. A file tagged with a searched word now stands before every file without that tag (SearchService::tagsFirst); among themselves the order by score stays. Server check 'tags_first' (new; reproduces the case: magazine 66, tagged clip 30).
- The list's paging arrows covered the progress card (Jo, screenshot): while it shows, folded or open, they sit below it – at its place in the page, so they still do not move while the list scrolls. Check 'progpager' (new).

## 1.2.4.18 — 2026-12-15

- #12 (Jo): PDFs marked "PDF not readable (reader stopped, code 255)". Cause, found with Jo's file: its table of object positions (xref) points to the wrong places; viewers rebuild it silently, the PDF library gave up ("Missing catalog") with an exception that ended the PDF process. Now a PDF the library gives up on is read once more from a copy with a table rebuilt from where its objects really are (PdfXrefRepair; the file itself stays unchanged) – in the PDF process and in the web request alike. Jo's file is a scan without text: it now goes on to text recognition like other scans.
- A PDF still not readable says why: the PDF process ends with exit code 4 and the library's reason, shown with the file ("PDF not readable: …"); a PHP crash names its line.
- Once after the update the PDFs marked "reader stopped" are read again.
- Check: server 'pdf_repair' (new).

## 1.2.4.17 — 2026-12-15

- #7 (Jo): back out of an album the music list jumped to the title played last even when nothing played any more. The mark follows the title only while one plays; otherwise the list stays where it was. Check 'albumback' (new; fails on 1.2.4.16).

## 1.2.4.16 — 2026-12-15

- The paging arrows everywhere (Jo: one door): every sheet and dialog that scrolls a long way – help, filter, settings, collect, Fundus+, mail – in the app and on the Nextcloud page, and on the Nextcloud page also its list and MiniMark's window, now have the same two arrows as the app's list and documents (FundusBoxPager in collect.js; the single "back to the top" button FundusToTop is gone). A tap one page, held to the very start or end. On the Nextcloud page holding ↓ in the list loads on part by part and glides on to the server's end (a wheel, touch or key stops it).
- Holding ↓ follows when the content grows on the way (pictures loading in the help, pages drawn) – FundusGlideEnd, also in the viewer.
- MiniMark in reading mode held a note at its start until the reader scrolled in it himself: the arrows did nothing in a note just opened (also in the app's viewer). An arrow now counts as the reader taking over.
- MiniMark's scrolling element is found by one helper for app and Nextcloud page (FundusFrameScroller).
- Help de/en. Check 'sheetpager' (new).

## 1.2.4.15 — 2026-12-15

- "Manage Fundus+" (app and Nextcloud page): under the drag link a button "Download the bookmark file with icon" (Jo: Chrome shows the Fundus icon only on an imported bookmark). The server makes fundus-bookmarklet.html (Netscape bookmark format) on every download from the same code as the drag link – same server address, same sv id, so a new bookmarklet version is in it at once; signed-in users only. The icon is img/pwa/icon-32.png, icon-any-192.png made 32×32 once (pixel-identical to Jo's working file). Below it a short how-to for importing it into Chrome. Help de/en.
- Checks: server 'bookmark_file' (new), 'plusnochrome' extended.

## 1.2.4.14 — 2026-12-15

- Holding a list's paging arrow glides to the very start or end like in a document (Jo: it jumped). When the start or end lies outside the part loaded, that part is loaded first, the page is put a screen and a half before it, and then it glides there. Check 'pagewin' (fails on 1.2.4.13).

## 1.2.4.13 — 2026-12-15

- One kind of paging arrows for the list and for documents (Jo: the same look and behaviour everywhere – one door, FundusPager in collect.js): ↑ one page up, ↓ one page down, gliding; held: to the very start or end – of the whole list on the server, of the document. A document in the viewer (PDF, text, mail, Markdown in MiniMark) now has both arrows, shown while it is longer than the view – before, one "back to the top" button that showed only after scrolling down. At an end the arrow concerned is switched off. Help de/en. The sheets and dialogs, and the Nextcloud page, follow in the next version.
- Checks: 'docpager' (new), 'pagewin' (holding ↓ to the list's end), 'totop' (holding ↑).

## 1.2.4.12 — 2026-12-15

- iPad: Back after turning to two columns (Jo, OFFEN #6, part of #10). A file opened upright leaves a step in the history; turned across, that step was kept and the next Back – whichever it was – was swallowed: out of an album or folder opened after turning (e.g. by a tap on the cover), the first swipe back did nothing visible and only the second went back. The left-over step is now taken back at once when turning across; only when another step already lies above it, the old way applies. Check 'stalestep' (Chrome and WebKit; fails on 1.2.4.11).

## 1.2.4.11 — 2026-12-15

- The two paging arrows in every list (Jo: "sinngemäß auch in die Listen der anderen Filter"): a list longer than the screen, or with more on the server, has them at its top right as the music list – one page up, one page down, gliding, switched off only at the list's real start or end. "Back to the top" is now holding the upper arrow – to the very first entry, also when the part loaded starts further down. A list shorter than the screen shows no arrows. Help de/en. Checks 'music' and 'pagewin' extended.

## 1.2.4.10 — 2026-12-15

- Music list, paging with the arrows (Jo, OFFEN #5): the page now stands where the arrow put it until scrolled on. The list is a window – a part loaded below drops rows far above and keeps the rows in sight in place; the arrows glided to fixed positions and then ran past by what was dropped, so pages jumped over rows and the end seemed to recede. They glide step by step relative to where the page is now. The down arrow is switched off only at the list's real end on the server (before: at the end of the part loaded so far), the up arrow only at its real beginning. Loading on stays as it is. Check 'pagewin' (Chrome and WebKit; fails on 1.2.4.9).

## 1.2.4.9 — 2026-12-15

- Music list: the two page arrows stay in their place (Jo, OFFEN #3/#4: on the iPad beside the player they wandered while the list glided; on the iPhone they stood aside after coming back from an album, once both were gone). They were placed again at every scroll, by where the head stood on the screen at that moment – which moves while iOS glides and bounces. Now they go by the head's height, like the A–Z bar, and are placed only when the layout changes (window, columns, A–Z bar, viewer, list or head size) – and shown again then, not only after scrolling. Check 'music' extended (fails on 1.2.4.8).

## 1.2.4.8 — 2026-12-15

- "Pause download", "Resume download" and "Cancel" in the loading card (Jo: slow or hanging downloads). They come softly after 2 s of loading. A PDF is now downloaded by Fundus itself: pausing keeps what has come, resuming asks the server only for the rest (Range, If-Range with the ETag – a file changed meanwhile comes whole again); a broken connection pauses by itself ("Connection lost"). "Cancel" is the viewer's Back – in every loading card, also MiniMark's on the Nextcloud page; pictures and videos still loading stop. Before, a PDF went on downloading after Back. The ring stands still while paused and stays however long the pause takes.
- A PDF opened for the first time shows once it is all there (before, pdf.js could show the first page earlier where the server allowed parts – on Jo's server it came at about 90 % anyway); kept on the device it opens at once.
- Help de/en. Check 'loadcancel' (Chrome and WebKit; fails on 1.2.4.7).

## 1.2.4.7 — 2026-12-15

- PDFs kept on the device (Jo: on the iPhone the same PDF was loaded anew at every opening). The PDFs opened last stay in the app's own store, together up to 300 MB (one up to 150 MB); the one used longest ago goes first. Before a kept PDF is shown, a short request asks the server whether the file has changed (its ETag) – changed: loaded anew; no network: the kept one is shown. A PDF opened for the first time is fetched whole in the background so that it can be kept. Signing out deletes them all. App only (the Nextcloud page has no PDF viewer of its own); help de/en. Check 'pdfkeep' (Chrome and WebKit; fails on 1.2.4.6).

## 1.2.4.6 — 2026-12-15

- Checks over the sources (stage 3 of the split, Jo): `node tools/code_check.js` looks for a name declared twice at the top of the same script, top-level names nothing uses, comments in the middle of a line that seem to hide code, and comments not in English (CSS too). Findings already reported are listed in tests/code_check_known.txt; a new one stops publishing and the store checks. Found and only reported, not changed: two names nothing uses (FH_SHOW in the app, mmVersionLabel on the Nextcloud page). Nothing changes in the app.

## 1.2.4.5 — 2026-12-15

- Style sheets split into small files like the scripts (stage 2, Jo): src/css/<name>/NN-part.css → `node tools/build.js` → the same css/app.css, css/fundus.css and css/admin.css as before, byte for byte – nothing changes in the app.

## 1.2.4.4 — 2026-12-15

- MiniMark 1.4.4.11 (index.html, sw.js, changelog, manuals; Fundus' own .htaccess kept): in the collect dialog MiniMark starts with its toolbar folded on every device, without a flash – more room to write (Jo). The saved toolbar setting is not touched; a note in the viewer and MiniMark alone are as before. Check 'mmfold' (fails with MiniMark 1.4.4.10).

## 1.2.4.3 — 2026-12-15

- Collect, Document: "Choose files …" looks like "Choose photos …" (blue frame, Jo) – it was the only source picker still in gold. App and Nextcloud page. Check 'pickbtn' (fails on 1.2.4.2).

## 1.2.4.2 — 2026-12-15

- A pinch over an HTML mail no longer zooms the whole app (Jo, Mac Safari). The mail's frame ran none of Fundus' own listeners in Safari (a frame without scripts); now it may, while the mail's own scripts stay stopped by the policy at the top of the mail's page (MailService::safeHtml, default-src 'none'), after the server has already taken them out – only for pages built that way, anything else keeps the old frame. The guard is there as soon as the mail's text is, not only after every picture has loaded (that gap was in Chrome too). In Safari this also brings what the frame did elsewhere already: links in the mail open inside the app, the height follows late pictures.
- Over another site's page in the viewer the app still cannot stop a pinch (help de/en says so).
- Check 'mailzoom' (Chrome and WebKit, fails on 1.2.4.1) and server check mail_html.php (the policy and the frame's expectation stay in step).

## 1.2.4.1 — 2026-12-15

- Sources split into small files (Jo; the pattern MiniMark uses since 1.3.5.1): the scripts are now written in src/js/<name>/NN-part.js and put together by `node tools/build.js` into the same js/<name>.js as before – byte for byte identical to 1.2.4.0, nothing changes in the app. `node tools/build.js --check` reports a delivered file that differs from its sources; publishing and the store checks stop then. src/ stays out of the store package, the installer and the server; the public repository has it.

## 1.2.4.0 — 2026-12-14

Store version 1.2.4:
- PDFs: the store package now brings the helpers that read PDF text – with 1.2.3 PDFs could not be read.
- Swipe left deletes any own file or empty folder (into the trash bin, after asking); shares from others stay untouched.
- “Open in Nextcloud” in the share menu of every file.
- Unsaved changes are no longer lost when another document is opened.
- The folder field of the collect dialog keeps the recently used folders, like the search history.
- Two columns: ↑/↓ move in the list or scroll the document – where the mouse pointer is.
- Video over a slow connection: “Try again”, and opened again it loads afresh.
- On a computer mouse and trackpad no longer zoom the whole app; PDFs and pictures still zoom.
- The repository keeps the known open faults in OFFEN.md next to this file.

## 1.2.3.39 — 2026-12-14

- No page zoom by mouse or trackpad in the app on a computer (Jo: the Magic Mouse zoomed the whole app deep in). Pinch and Ctrl/Cmd + wheel are stopped for the page, also in a same-origin page in the viewer (MiniMark, Nextcloud); PDFs and pictures still zoom themselves; iPhone/iPad keep their zoom; ⌘+/⌘−/⌘0 still work. Safari's smart zoom (one-finger double tap) cannot be stopped by a page – the help says how to undo or switch it off.

## 1.2.3.38 — 2026-12-14

- Swiping a folder with something in it away: the message now reads “Only empty folders can be deleted.” (de: „Nur leere Ordner können gelöscht werden.“, Jo).

## 1.2.3.37 — 2026-12-14

- Video over a slow line (Jo): one failed load made the video “cannot be played here” until the app was loaded again – the failed player was kept. Now a failed video is not kept; the message offers “Try again”, and opened again later it loads afresh. What failed (network, format/server, decode, aborted) goes into the size log. After 4 s without a first picture the video is fetched once more only when nothing at all has arrived – before, a slow but progressing download was thrown away.
- Help (de/en) updated.

## 1.2.3.36 — 2026-12-14

- Store package: PDFs could not be read (“Failed opening required …/tools/pdf_font_fix.php”). The process that reads a PDF and its font repair lay in tools/, which the store package leaves out. Both now lie in lib/Pdf/, which every package contains. The store package's file list is one script (tools/release_files.sh) for building and for a check that reads a PDF inside such a package; test plans and notes (tests/) are no longer part of the store package either.

## 1.2.3.35 — 2026-12-14

- Share list: “Open in Nextcloud” now for every file, notes and clips (Markdown) included – in the app it opens Nextcloud's Files app with the file inside the viewer, as “Open Fundus in Nextcloud” in the settings does; Back returns to the file.
- The public repository carries the list of known open faults of the current version (OFFEN_<version>.md) next to this changelog.
- Help (de/en) updated.

## 1.2.3.34 — 2026-12-14

- Delete by a swipe to the left now for every document and folder of one's own, not only clips – app and Nextcloud page alike, through the same way as clips: asked first, into Nextcloud's trash bin (restorable). A folder only when it is empty; otherwise a message and it stays (checked before asking to delete, and again by the server when deleting: POST /api/folder/delete, check=1 only asks). Files and folders someone else shared, and albums, cannot be swiped. The search answer carries `del` for each hit.
- Help (de/en) updated.

## 1.2.3.33 — 2026-12-14

- Two columns, computer: with the cursor in the viewer's find field (after ⌘F, or put there when a document opens from a search), ↓ opened the field's list of words – a PDF did not scroll, the list did not go on. The list now opens only with a click into the field or typing; ↑/↓ follow the mouse pointer as everywhere (over the document: scroll, over the list: entry before/after). The same for MiniMark's find field while its list is closed.
- MiniMark's find field opens its list of words as soon as it gets the cursor, also when Fundus puts it there – a request for the MiniMark chat (not changed here).
- Help (de/en) updated.

## 1.2.3.32 — 2026-12-14

- Collect dialog, folder list (Jo's test of 1.2.3.30): a new folder (suggested or typed) is listed first. On opening only the folders used lately follow – folders the index had found for an earlier word no longer mix in (they had no ×, and some only contained the word somewhere inside). While typing, index folders show only if their path contains what is typed, after the ones used lately and still without ×, as they are not in the history.
- Help (de/en) updated.

## 1.2.3.31 — 2026-12-14

- Two columns: a note with unsaved changes was replaced without asking when another entry was picked in the list (click or ↑/↓) – opening a file never checked for unsaved changes, only closing did. Now every way that puts another file into the viewer asks first (opening from the list or with the keys, links, favourites, restart); “Keep editing” leaves the note and the gold frame where they were, “Close without saving” opens the other file without a second question.
- Help (de/en) updated.

## 1.2.3.30 — 2026-12-14

- Collect dialog (app and Fundus+): the folder list works like the search history. On opening it shows all folders used lately, newest first – also when the field already holds a suggested new folder; typing narrows it. Each folder can be removed with ×, “Clear history” (two taps) removes all. New: POST /api/collect/folders/remove.
- Lists dropping down under a field (search history, folders, tag suggestions) have one shared background, set apart from the dialog: `--fa-pop` / `--fa-pop-on` in app.css, `--fx-pop` / `--fx-pop-on` on the Nextcloud page. In dark mode clearly lighter than the dialog.
- Help (de/en) updated; a sentence of the two-column help corrected.

## 1.2.3.29 — 2026-12-14

- Music list: the page-down arrow now sits right under the page-up arrow at the top right of the list. At the start or end of the list the arrow concerned is switched off (pale) instead of hidden, so both arrows always keep their place.
- Help (de/en) updated.

## 1.2.3.28 — 2026-12-14

- Two columns: after a swipe back over the list the list no longer stays black for about 8 seconds. On the iPad (Safari) the browser's own back swipe from the screen edge went back first; the app's swipe then hid the list again with nothing left to show it. A Back that already happened during the swipe is now recognised: the list is not hidden and not sent back a second time.
- Two columns, computer: the arrow keys ↑/↓ work where the mouse pointer is – over the list they open the entry before/after, over the document they scroll it (also MiniMark notes and clips that were clicked into). Text being edited under the pointer keeps the cursor keys. Without a mouse it stays as before (where was clicked last). One column unchanged.
- Help (de/en) updated.

## 1.2.3.27 — 2026-12-14

- Signing in again after a pause (Jo: "the simpler the better"): every request of the start was refused, each tried the cookie sign-in, failed (5–8 lines in the sign-in log), and only then the device password signed in. With a device password that one goes first now – one sign-in, the requests once more; the cookie sign-in only without one or when it fails. The same one way for searches, saving and deleting.
- Measuring aid for the black list after Back (Jo: still black for about 8 s on the iPad – the list was kept and put back, the size log says so; here it could not be made to happen): the size log notes when the list is held out of sight by a swipe and shown again, and 0.3, 1.5, 4 and 8.5 s after each Back the list's state (opacity, held, animations, moved, rows, scroll) and what lies on top in the middle of the list column.
- Checks: 'signinorder' – session expired at the start: one device sign-in, no cookie attempts, the list comes (fails on 1.2.3.26); 'acctguard' notes every note shown from the start (it read them once at the end and missed one already gone).

## 1.2.3.26 — 2026-12-13

- Back to a list (Jo, video: iPad, "All" while music played – the player's cover opened the album; swiping back showed an empty black list for seconds, then the list came): the list is kept for Back when one goes deeper (folder, album, the player's cover), so that Back shows it at once – but it was kept only while no search ran. A long list loading its next rows (seconds on the server) was not kept, and Back had to wait for the server with the list out of sight. Now the rows shown are kept also while more of them are loading; the answer on its way is dropped, the list loads on from where it stood. Measuring aid: the size log notes at each step deeper whether the list was kept ("deeper: list kept …" / "NOT kept …").
- Check 'backkept': going deeper while the next rows of a long list are still loading – Back shows the list at once, the late answer leaves it whole (fails on 1.2.3.25).

## 1.2.3.25 — 2026-12-13

- The Chrome extension is gone (Jo): "Manage Fundus+" (app and Fundus page) holds the bookmark and the iOS shortcut (the app also Android's share menu). Removed: its section, download and texts (de/en), the folder extension/ and its download address, its outdated hint and the closing of its window, its fingerprint in update_fundus.sh and make_release.sh, the help's entry, INSTALL and the GitHub README. A page sent by a still installed old extension is taken like one from the bookmark. The bookmark and the iOS shortcut are unchanged.
- Check 'plusnochrome': "Manage Fundus+" in the app and on the Fundus page, and the help in both languages, name no Chrome extension; bookmark and shortcut are there (fails on 1.2.3.24).

## 1.2.3.24 — 2026-12-13

- MiniMark 1.4.4.10 (index.html, sw.js, changelog, manuals; Fundus' own .htaccess kept): saving no longer asks "changed outside the editor" when the file only got a newer time but still holds what was loaded or last saved (touched by a sync client or the server); when it really differs, the question names both times (Jo: the question came on ⌘S in the viewer).
- Checked for the MiniMark chat: Fundus never writes a Markdown file when it is opened or saved in the viewer (indexing only reads). It writes one only when tags are changed in the properties panel, and into a new clip when its pictures are fetched afterwards (within about a minute of collecting).

## 1.2.3.23 — 2026-12-13

- Print in Safari (Jo: a clip opened and printed at once – Safari asked "This website is trying to print"): only the page laid out after the tap may print, and Safari allows that only right from a tap – Fundus turns the row gold ("Print now") for Safari and prints on the next tap. Safari was known by the word "Safari" in its identifier; without it (an app placed in the Dock …) it was taken for Chrome, and the page printed by itself once laid out. Now Safari's engine (WebKit) decides. Measuring aid: each print notes in the size log (long press on the version line) whether it came right from a tap and whether Safari was known.
- The clip PDF (iPhone/iPad): words of the same look go onto the page in one piece – copied or searched text keeps its spaces ("MaxMuster" in Jo's PDF). Its links work in the PDF itself (saved in Files); a printout cannot keep them – Jo's PDF was iOS's print, which turns links into text.
- Check 'printtap': Safari's engine without its name prints only on the tap on "Print now" (fails on 1.2.3.22).

## 1.2.3.22 — 2026-12-13

- Embedded pieces behind a consent box (Jo: the Instagram note in a Spiegel clip linked to the article, not the post): Spiegel keeps the post in a <template> beside the box, filled only after consent – Fundus+ dropped it as clutter before the page left the browser, so the server never saw the address (YouTube in that layout too). Fundus+ now notes the address of an embedded post (Instagram permalink first; YouTube, X, TikTok, Vimeo … as the server knows them) and a video's title on the element around it before tidying up; the server's note takes them from there. The services' tracking parts (utm_…, ig_rid, si …) are left out of the link. Fundus+ must be set up again (bookmarklet changed). Help mentions Instagram.
- Checks: 'bmembed' – the whole way, page in Spiegel's layout → Fundus+ → server: Instagram links to the post, YouTube to the video with its title (both fail on 1.2.3.21); embed_consent.php: the address as Fundus+ notes it, without tracking parts. Also run once on the real page Jo sent (not kept: someone else's page).

## 1.2.3.21 — 2026-12-13

- List pictures (Jo: on the iPad clip pictures were sometimes missing after a start, until the next start): after a pause the sign-in is renewed as the app starts; a picture asked for in that moment was refused (the server saw no one signed in) and the list showed the stand-in for good – the searches try again, the pictures did not. Now a failed picture shows its stand-in at once and is asked for again after 1.5, 4 and 10 s; it takes its place when it comes. Clip pictures and music covers in the list (app and Fundus page), the player's cover and the mini player's cover. Each later success or final failure is noted in the sign-in log ("picture loaded on try …"), to confirm the cause on the device.
- Check 'picretry': the first ask for every picture refused – all pictures are in the list a moment later (app and Fundus page; fails on 1.2.3.20).

## 1.2.3.20 — 2026-12-13

- iPhone/iPad, Print (Jo's test of 1.2.3.19: nothing happened): a web app on the home screen cannot print itself – iOS ignores the page's print command there (Safari prints). Apple's share window prints PDFs and pictures only. Now "Print" makes a clip a PDF (headings, text with bold/italic/colour/links, quotes, lists, code, tables, pictures; its own simple A4 layout) as the share list opens and hands it to Apple's share window – choose "Print" there. PDFs and pictures go to the share window as they are (as up to 1.2.3.16). Not ready yet: the row turns gold ("Print now"), the next tap shares. New third-party part: jsPDF 4.2.1 (MIT, js/jspdf/, loaded only for this; THIRD-PARTY.md).
- Print or share as a web page right after opening a clip gave an empty page: MiniMark was asked before it showed the document. The app and the Fundus page now wait for MiniMark's "ready" of that document.
- Checks: 'iosprint' – Print hands a PDF to the share window, the PDF holds the clip's text (read back with PDF.js), the page does not print itself; 'printearly' – Print at once after opening prints the clip's text (both fail on 1.2.3.19). Help updated (de/en).

## 1.2.3.19 — 2026-12-13

- iPhone/iPad (Jo's test of 1.2.3.18): "Print" in the share list now opens Apple's print window with the document itself, as on a computer. Before it opened Apple's share window, which offers "Print" only for PDFs and pictures – never for a clip, not even as a web page. A clip is laid out in Fundus' own page as the list opens; where it is not ready yet the row turns gold ("Print now") and the next tap prints. Cmd+P on an iPad keyboard goes the same way. "Share, save, print …" is unchanged (Apple's share window, a clip as a web page). Help updated.
- Check 'iosprint' now taps "Print" and checks that the print window gets the clip and the share window is not opened (fails on 1.2.3.18), plus the counter-check for "Share, save, print …".
- Test plans: one file per version, tests/Fundus_Tests_<version>.md, in Jo's format; tests/ keeps every plan as the archive.

## 1.2.3.18 — 2026-12-13

- Fix (Jo): the folder chooser opened from the collect sheet could not be scrolled – by finger, trackpad or wheel. The scroll lock (the list behind an open sheet stays still) took the sheet that comes last in the page for the one on top; the collect sheet comes after the folder chooser. Now the sheet the finger or pointer is in decides, else the one stacked highest – for every sheet or dialog over another one; on the Fundus page Nextcloud's own folder picker over the collect dialog scrolls too (it was stopped the same way). New checks 'folderscroll' and 'folderscrollnc', both failing on 1.2.3.17.
- New way of working against regressions:
  - tests/BESTAETIGT.md: every function Jo confirmed, with device, version and the check that guards it.
  - tests/TESTPLAN.md: per version, what only a real device can show (iPhone/iPad, iOS windows, the server) – numbered, with steps and the expected result. The first one holds everything open since 1.2.3.10.
  - The whole browser round runs before every delivery, in Chrome and in WebKit (Safari's engine): FUNDUS_ENGINE=chromium | webkit | both. Checks that need Chrome's devtools are skipped in WebKit and say so.
  - Checks made steady: 'morph' notes each glide as it starts; 'collect' waits until the dialog is in place (a cold start in WebKit is slower); 'totop' scrolls directly where mobile WebKit has no mouse wheel, and allows the fewer frames of Safari's own smooth scrolling on Linux.
- WebKit results only the device can settle show as OPEN (not FAIL) and stand in the test plan: the collect glide (fails in turn on this machine; confirmed on the iPhone in 1.2.3.13) and MiniMark back-to-top (the note's frame loads again after scrolling – test plan 1).

## 1.2.3.17 — 2026-12-13

- Sign-in log: a window of its own over the settings, like the size log (Share, Close); closed, it stays closed. Before it hung at the bottom of the settings and was there again at every opening (1.2.3.16 only hid it until then).
- iPhone/iPad: the share list has its own "Print" entry again, as on a computer – Apple's share window offered no "Print" for a clip (a web page). Help updated.
- Checks: 'authlog', 'iosprint' (both fail on 1.2.3.16).

## 1.2.3.16 — 2026-12-13

- Sign-in log (measuring aid in the settings): the same two buttons as the size log's window – "Share" and "Close" (closes the settings), same look and order.

## 1.2.3.15 — 2026-12-13

- Security: Fundus signed in silently with a device password kept in the browser, whoever it belonged to. On Jo's iPhone Safari a device password of another account (left from a sign-in on 7 December) signed in when Safari's own sign-in had run out, and clips went into that account without a word. Now a device password is used only for the account last signed in in this browser; one of another account is revoked on the server and forgotten, and the sign-in page shows. Signed in as one account, a kept device password of another goes at once.
- After a silent sign-in a note says as whom ("Signed in again as …").
- The collect dialog says which account the clip goes into ("Signed in to … as …") – app and Nextcloud page.
- Sign-in log (measuring aid): a Share button, as for the size log.
- Checks: 'acctguard' (fails on 1.2.3.14).

## 1.2.3.14 — 2026-12-13

- Collect: "Collect" tapped while the folder for the site is still being looked up on the server now waits for it (at most 4 s). Before, the clip went to the first guess ("/Fundus/spiegel") instead of the folder in use ("/Dokumente/SPIEGEL") – on the iPhone, where the answer comes later, every time.
- Build: a change of the page code the iOS shortcut carries (js/bookmarklet.js) is noticed – the ntfy message says that the shortcut has to be signed on a Mac (1.2.3.13 came without that note).
- Checks: 'folderwait' (fails on 1.2.3.13).

## 1.2.3.13 — 2026-12-13

- Clips: highlighted quotes keep their colour (Spiegel's red). Fundus+ (bookmark, Chrome extension, iOS shortcut) reads the colour of short quote-like parts from the page as shown – it is only in the page's style sheet – and marks the copy; the server writes the quote as "> **<span style="color:#…">…</span>**", which MiniMark shows. Only clearly coloured text (not black, grey, white).
- Fundus+ changes with it: bookmark, Chrome extension and iOS shortcut have to be set up anew once (the app says so when collecting with an old one). The shortcut needs update_fundus.sh on a Mac (signing).
- Collect dialog: the change to "Saved in …" and back ("Collect more") glides – the height moves from the old to the new, the new content fades in (it jumped before).
- Checks: 'bmcolor' (browser), 'pull_quote.php' (colour), 'morph' (collect ↔ done) – all fail on 1.2.3.12.

## 1.2.3.12 — 2026-12-13

- Fundus+: after gliding in, the dialog no longer drops and rises once more – the sheets' own short lift stayed switched off only for the glide and then played a second time.
- Clips (Spiegel, checked with a real article): the embedded video sits beside the consent box in the same section – the note now covers the whole section, links to the video and names it ("> **Externer Inhalt: YouTube** – „…“ – nicht im Clip enthalten. [Im Original ansehen](…)"). Before, the note was left out of the clip.
- Checks: 'glide' (no second lift), 'embed_consent.php' (Spiegel's real layout). Both fail on 1.2.3.11.

## 1.2.3.11 — 2026-12-13

- Clips: a consent box in place of an embedded piece ("Empfohlener externer Inhalt" on Spiegel, "Empfohlener redaktioneller Inhalt" …) becomes one short note: "> **Externer Inhalt: YouTube** – nicht im Clip enthalten. [Im Original ansehen](…)" – the link is the piece's own address when the box carries it, else the article. Found by its wording (heading + consent sentence) and, as before, by its class; boxes found by class were dropped without a word until now.
- Help: clips – quotes in bold, embedded content as a note.
- Checks: server 'embed_consent.php' (fails on 1.2.3.10).

## 1.2.3.10 — 2026-12-13

- Server: `sudo fundus-update` installs the waiting version without ntfy (deploy service 10) – the same checks as the button, progress in the terminal; `--check` only tells. The button afterwards says "already installed". The deploy service takes up a newer version of itself when it starts (also after a Fundus update installed by hand).
- Swipe back in the list (out of an album, a folder): the list pushed out stays out of sight until the one before is in – before, it stood in place again for a moment and the change looked hard.
- Clips: highlighted quotes ("pull quotes": data-area="quote", classes with quote/pullquote/zitat, a figure with only a blockquote, a short aside, large bold text starting with a quotation mark) become "> **…**"; who said it stays plain. Quotes in the running text as before.
- Fundus+: the dialogs glide all the way in from the bottom edge and out again; the black page stays until the window goes.
- Size log: each Back (what it goes to, kept or loaded) and each "back to the music" – measuring aid for a Back that went to the playing album first.
- Checks: 'glide' (new), 'music' (swipe back), server 'pull_quote.php', tests/deploy_now.py (as root). All fail on 1.2.3.9.

## 1.2.3.9 — 2026-12-13

- A file read and closed in one column belongs to its list: once another list is shown, turning to two columns no longer opens it again (it lay over the music list after turning back). Same list: as before; restart in two columns: as before.
- A–Z bar: no 620 px limit – it reaches down to the + button on tall screens (upright iPad, tall windows).
- A list that must first come from the server (back out of an album after a restart, into a folder or album, back to the music's list) slides out at once instead of standing still and switching hard.
- Two columns: a tap on the big player (not on a button, the bar or the star) brings back the list it plays from; the player stays.
- Size log: the A–Z bar's on/off with its reason and how it is drawn (measuring aid: bar and page arrows missing now and then).
- Checks: 'turnlist' (new), 'music' extended (player tap, back glide); musmock plays two minutes of silence. All fail on 1.2.3.8.

## 1.2.3.8 — 2026-12-13

- Restarted inside an album: a back step to the list above is set up, so the back arrow leads out again.
- Two columns, player at full width: pulling the gold tab inward (or tapping it) brings the list back like the full-width button; the touch no longer reaches the system's edge-swipe back.
- Filter sheet: the saved filters sit on a softly tinted, rounded field so they stand out.
- Checks: 'music' covers the tab pull/tap and the album restart (fail on 1.2.3.7).

## 1.2.3.7 — 2026-12-13

- Two columns: hiding the list (viewer to full width) and showing it again glides – the viewer's edge moves, the list slides out at its side and back in.
- Two columns, A–Z bar: the letter shows over the list – it stood in the middle of the screen, under the viewer. The size log notes each letter picked (measuring aid for the iPad).
- Music list (with the A–Z bar): the upper arrow goes one page up (it only reached the start of the part loaded anyway), a second arrow below goes one page down – both gliding. Other lists keep “back to the top”. Help updated.
- New browser check: music list paging, the letter over the list, the viewer to full width and back.

## 1.2.3.6 — 2026-12-12

- Mail: new mails were fetched twice from the mail server in the same run (since 1.2.0.1) – the line between new and old mails is now the one from before the run.
- Fundus+ (collecting from Safari or a bookmark): the device password is asked for at once, not after 4 s, and the window waits for it (at most 2 s) before going back to the article. Safari, which keeps its own sign-in, often never got one – and asked for the password again and again.
- New checks: no mail fetched twice; the device password when opened for collecting.

## 1.2.3.5 — 2026-12-12

- MiniMark 1.4.4.9 taken over.
- A document converted into a clip (PDF, Word, Markdown) whose own main heading stands further down (a PDF report: authority's name first, then “# Aviation Accident Preliminary Report”): that heading is the clip's title – as MiniMark reports it on converting –, and Fundus no longer puts a second main heading from the file's name above it. A “# comment” in a code block does not count.
- New server check: converted documents and their title.

## 1.2.3.4 — 2026-12-12

- With a mouse (computer, iPad with trackpad) the wide search field gets narrow again once the mouse moves on to the list or the document (after 0.3 s, no flicker); it keeps the focus – typing on widens it again. Touch unchanged. Help updated.
- New browser check: narrow again with the mouse.

## 1.2.3.3 — 2026-12-12

- Search, “Best match”: a word in a file's tags counts 30 instead of 8 – a clip tagged “Bergtour” fell behind every magazine with the word a few times in its text (text gives up to 10). The update reads the files that have tags once more in the background (only those). Help: tags come first in “Best match”.
- New server check: tag weight and the one-time reading of tagged files.

## 1.2.3.2 — 2026-12-12

- Clips of web pages built from tables (The Aviation Herald): the clip was one giant table row with navigation buttons, ads and comments. Tables that only lay the page out are taken apart now, so the article is found; its paragraphs stay apart; a hidden counting pixel and the site's general description no longer come along. Tables of data stay tables.
- App settings: “Signed in to **server** as **login**” – server and login name in bold, the login name instead of the display name.
- New server check: the page converter (layout tables, data tables, paragraphs, description). The server checks now also install the app's two page packages.

## 1.2.3.1 — 2026-12-12

- App settings: the line under the title names the server too – “Signed in to <server> as <name>”; on narrow phones it may take two lines instead of being cut off.

## 1.2.3.0 — 2026-12-12

Store version 1.2.3 – fixes for 1.2.2:
- Text recognition: every PDF failed with the service set up by 1.2.2 (Ghostscript could not write its temporary files). The service now tests itself at every start with a small PDF; a failed self-test shows on the admin page and no PDFs are sent until it works. Run the OCR setup again after updating.
- Collecting from the browser (Fundus+): the black background no longer hides the sign-in.
- iPad: after switching to another app, closing the viewer no longer leaves it invisible for every file opened afterwards; the viewer no longer keeps a wrong height after returning or turning.
- Back to the top glides on iPad and iPhone with the first tap, also in Markdown files.
- Folding phones opened across in Safari get two columns.
- Collected articles over several pages: no doubled page headings.
- Labels of buttons and other controls can no longer be selected.
- Fundus+ setup: the server address is always filled in.
- Not yet confirmed on a real device: labels not selectable in Safari on iPhone/iPad.

## 1.2.2.11 — 2026-12-12

- Two columns on a folding phone opened across in Safari (iPhone Duo: 951×585 – Safari's bars take the rest of the height): the short side needs 500 points now, not 600. A phone held across (at most about 440) stays in one column.
- Labels of controls can no longer be selected (a long press on a button marked its word and iOS offered "Copy") – app and Nextcloud page. Text fields, mails, documents and the help stay selectable; list entries are no longer selectable.
- New browser checks: columns by window size, selectable or not.

## 1.2.2.10 — 2026-12-12

- iPad: after switching to another app (iOS turns the app across and back for a moment) the next Back only slid the viewer out of sight – it stayed open, and every file opened afterwards stayed invisible until the app was restarted. Found with the size log of 1.2.2.9. The viewer's own history step is now taken back instead of a second one on top, and a Back that closes the viewer is never swallowed. Cause: since 1.1.2.32.
- New browser check: turned across and back, Back, next file shows.
- The measuring aid of 1.2.2.9 stays for now.

## 1.2.2.9 — 2026-12-12

- Measuring aid only (no change in behaviour): the size log (long press on the version line in the settings) now also records opening the viewer and where it stood a moment later, every new decision on the viewer's height (what had the focus, what iOS reported), the app going to the background and back, and script errors. For Jo's report: after collecting in Safari the viewer no longer showed until the app was restarted.

## 1.2.2.8 — 2026-12-12

- iPad/iPhone viewer: back from another app or after turning the device, it no longer keeps a passing smaller height (it ended at two thirds of the screen). It only follows a smaller visible area while a text field has the focus (keyboard), also inside MiniMark. Test version, not yet confirmed on iOS.
- New browser check: viewer height without/with keyboard, after returning, after turning.

## 1.2.2.7 — 2026-12-12

- Back to the top on iPad and iPhone: Safari's own smooth scrolling (the first tap only flickered); all scrolled parts of a MiniMark page glide together; a safety glide when it still is not at the top after 1.5 s.
- Collected articles over several pages: a page's heading is no longer shown twice.
- The storage line never breaks an app page that is still open from before.

## 1.2.2.6 — 2026-12-12

- Back to the top in a Markdown file (MiniMark): Fundus glides MiniMark's page itself, like the other viewers – before, it jumped.

## 1.2.2.5 — 2026-12-12

- OCR service: a self-test at every start (one small PDF through Ghostscript, tesseract and ocrmypdf). Fails it, the admin page shows the reason in red and Fundus sends it no PDFs until it works again.
- Fundus+: the server address to copy is never empty – the page's own address stands in.
- Checks: the main flows in a real browser (tests/ui) – collect signed in and out on iPhone and iPad, the Fundus+ address, search, example filters, back to the top, help, storage warning; required before every store version.

## 1.2.2.4 — 2026-12-12

- Collect: the black background never covers the sign-in, and it goes after 8 s when no collect dialog came (on the iPad Fundus+ showed only a black page).

## 1.2.2.3 — 2026-12-12

- OCR service: every PDF failed with “Ghostscript rasterizing failed” since 1.2.0.2 – Ghostscript may not write its temporary files in the service's folder on the disk. The programs use the private /tmp again; the service removes their leftovers after every PDF and at the start. The waiting PDFs stay on the disk.

## 1.2.2.2 — 2026-12-12

- Back to the top in MiniMark documents: Fundus asks MiniMark to glide (setPos with glide) – takes effect with a MiniMark that knows it.

## 1.2.2.1 — 2026-12-12

- “Back to the top” button also in the help and every long sheet or dialog (filter, settings, collect, Fundus+), in the app and on the Nextcloud page.

## 1.2.2.0 — 2026-12-12

- Store version 1.2.2: three example saved filters (“Good Morning”, “Mucke”, “Favorite Clips”), a help with a picture for every topic (light and dark, German and English) and the buttons as small icons in the text, tooltip with the long press on the filter button.

## 1.2.1.3 — 2026-12-12

- Help: a picture for every topic, light or dark like the page, German and English; the buttons the text names show as small icons (taken from the real buttons of the page).

## 1.2.1.2 — 2026-12-12

- Help: the three example filters with pictures (German and English).
- Filter button: tooltip “Filter – long press: back to the default”.

## 1.2.1.1 — 2026-12-12

- Three example saved filters for every user who has none yet: “Good Morning” (mails of the last 24 hours), “Mucke” (music only, by artist), “Favorite Clips” (favourite clips only). Once only – deleted ones do not come back.

## 1.2.1.0 — 2026-12-12

- Store version 1.2.1: everything since 1.2.0 – new mails always first, warning and pause when the server's storage runs short, OCR service cleans up after itself, plain black behind the collect dialog, checks before every store version, new App Store pictures (the Duo first).

## 1.2.0.3 — 2026-12-12

- Collect: everything behind the collect dialog is plain black – also an open viewer (it stayed bright before).

## 1.2.0.2 — 2026-12-12

- Server storage running short: a line above the progress (app, Nextcloud page, admin page); when it is
  critical, e-mail and text recognition pause and go on by themselves; admins get a Nextcloud notification.
- OCR service: works in /var/lib/fundus-ocr on the disk instead of /tmp; a stopped run takes all its
  programs and their temporary files with it; leftovers are removed at the start.
- Checks before every store version (tests/run_checks.sh): mail index over time, storage, OCR service –
  the publish script builds no store version when one fails.
- New App Store pictures (fundus-1 … fundus-4, the Duo first); a private line in one of them made unreadable.

## 1.2.0.1 — 2026-12-12

- Mail: new mails are always fetched first. After the mail period was widened (e.g. 30 days → all), the mails dropped before were re-fetched oldest first and ahead of new mails, so new mails did not appear for a long time. Re-fetched and older mails now follow, newest first.

## 1.2.0.0 — 2026-12-11

- Store version 1.2: "Best match" learns from what you open – files you open often, and files you opened after certain search words, move up when you search again (only with this order, invisible, fading over a quarter of a year, cleared with the history). New App Store pictures.

## 1.1.9.3 — 2026-12-11

- "Best match" learns from the user's habits (Jo: choices – adds to the ranking, invisible, fades by half in a quarter of a year), only with this order: a file opened often moves up in every search it matches (up to +50 %); files opened after certain search words (word stems, "nearly the same" words count too) come up together when those words are searched again (up to +100 %); together at most twice its score, among the matching files only – hits with the words in name or title stay in front. Only a file open for 3 seconds counts (app: shown in the viewer; Fundus page: no other hit opened within 3 s). Kept per user on the server (all devices); "Clear history" clears it. New: LearnService, POST /api/learn. Help updated.
- App Store pictures under new names (store-1 … store-4) – the store takes them with the next store version.

## 1.1.9.2 — 2026-12-11

- App Store pictures: the other three replaced too (Jo) – the filter on the iPhone, the player with the list on the left and a file with the list on the right on the iPad; same file names, so the store shows them without a new store version.

## 1.1.9.1 — 2026-12-11

- App Store picture: the store kept the old first screenshot (list.png) after 1.1.9 – that file now holds the iPhone Duo picture too, so the store shows it whichever of the two it has.

## 1.1.9.0 — 2026-12-11

- Store version 1.1.9: PDF text can be marked and copied exactly; a simpler share menu ("The file", links with a time you choose, up to "for ever"); Cmd/Ctrl+P prints at once; filter "Period" (last x hours/days/weeks, today, this week …), "Not read" for unread mails; long press on the filter button back to the default; mail addresses searched as a whole (wildcards allowed); two columns on foldables; many smaller fixes. New first screenshot for the App Store.

## 1.1.8.33 — 2026-12-11

- Two columns on touch devices: the window's own size decides, no longer the screen's (Jo's size log: the unfolded iPhone Duo reports a window of 867×669 but a screen of 466×678 – its outer screen – so it stayed in one column). Rule: wider than high, short side at least 600, at least 740 wide. A phone held across stays in one column (short side under 600).

## 1.1.8.32 — 2026-12-11

- A mail opened right at the start (two columns: the one shown last) no longer fails with "The mail could not be loaded" when the sign-in is still being renewed (Jo: Ubuntu at every start). A refused or unanswered first try renews the sign-in the way every other request does, then tries once more. Should it still fail, the message says why in short ("HTTP 401", "network" …).
- Two columns on touch devices from 740 points width (list 320 + viewer 420) instead of 900 – an unfolded foldable held across (Jo: iPhone Duo) gets them; a phone held across still not (its short side is under 600).

## 1.1.8.31 — 2026-12-11

- Personal settings, mail account, "Only mails of the last … days": Safari offered the user's mail addresses for it (it took the field for a mail address by its name and its label). Now a plain number field (no arrows; × back to all) whose name, id and label link say nothing of mail – no mail addresses to fill in.

## 1.1.8.30 — 2026-12-11

- Long press – one rule for every control (Jo): when the time is reached the control pulses once clearly (it swells a little, a gold ring goes out; with "reduce motion" a short flash), plus a short buzz where the device has one; then its action runs, the following click does nothing more, the browser's long-press menu stays away. One shared piece of code (js/collect.js) on both pages; the filter button and the version line use it now, every later long press will too. Help updated.

## 1.1.8.29 — 2026-12-11

Review (Jo: "one door"):
- Fundus page: "Not read" follows "E-mail" in the kind list as in the app (opens with it, goes with it, its count the unread mails) – no box "Unread mails" of its own any more. So a mail read there always leaves the list.
- Old states cleaned up in both: "Not read" without "E-mail" or in its third state ("hidden") goes. The server no longer knows "Not read hidden" (it still hid files whose contents could not be read, unseen).
- Period: one place works it out for the app and the Fundus page (js/collect.js). On the Fundus page a saved filter with "Last 24 h" etc. stays relative: a note above "From" with ×, sent to the server to the second (before: turned into dates, to the day); the filter count counts it as one; the saved filter shows as chosen and is saved again as it is. Typing a date takes its place.
- Help updated.

## 1.1.8.28 — 2026-12-11

- Search: wildcards in or at a mail address still work (Jo) – "hans*@example.com", "*@example.com", "h?ns@example.com", "hans@example.*", "hans@*"; * stands for any characters of an address, ? for one. Phrases with a wildcard in a word ("rech* 2025") no longer miss files where that word is longer. Help updated.

## 1.1.8.27 — 2026-12-11

- Search: a mail address in the search field always counts as a whole, as if in quotes (Jo) – "hans@example.com" finds exactly this address, not "ohans@example.com" or "hans@example.com.au"; upper and lower case do not matter. Help updated.

## 1.1.8.26 — 2026-12-11

- A long press on the filter button sets the filter back to its default at once (Jo) – as "Reset" in the sheet: kinds, folder and order as saved with "Save as default", no period; the search word stays. A short message says so; an open filter closes. A short tap opens the filter as before. Help updated.

## 1.1.8.25 — 2026-12-11

- "Not read" is now only for mails (Jo): a choice after "E-mail" in the filter, as the music tags after "Music & audio" – shown while "E-mail" is chosen, off with it; its number counts the unread mails. The kind button "Not read" (files whose contents could not be read) is gone; old filters with it alone lose it. On the Nextcloud page the box is called "Unread mails". Server: "unread" means mails not read yet in every path.
- In that list a mail read turns grey at once and leaves it as soon as another entry opens or the viewer closes.
- Help updated.

## 1.1.8.24 — 2026-12-11

- "Not read" with "E-mail": a mail read there leaves the list (Jo) – not while it is shown, but as soon as another entry opens or the viewer closes; the count goes down with it. On the Nextcloud page when the mail window closes. Help updated.

## 1.1.8.23 — 2026-12-11

- Filter: a number typed into "Last [x] h" and straight onto "Show matches": one tap takes it and closes the filter (before: the first tap only left the field – on the iPad the keyboard going away moved the button). The number is selected when the field is entered, so typing replaces it.
- Filter: "Not read" together with "E-mail" shows the mails not yet read in the mailbox (Jo) – with "Today" the unread mails of today. "Not read" alone keeps its meaning (files whose contents could not be read); its count includes the unread mails while "E-mail" is chosen.
- Search field on a computer: Esc leaves it as Enter does – it narrows again (Jo). An open file stays.
- Help updated.

## 1.1.8.22 — 2026-12-11

- Filter: "Period" is a chip among the kinds (Jo). Tapped, its choices follow it as the music tags follow "Music & audio": "Last 24 h" (chosen at once; the number can be typed, the unit taps through hours, days, weeks), "Today", "Yesterday", "This week" (from Monday), "This month", "This year", or "From – to …", which shows the two date fields. One at a time; a second tap on "Period" turns it off. The section "Period" with the date fields always shown is gone – the filter is shorter. A relative period is worked out at each search in the device's own time and stays relative in a saved filter (on the Nextcloud page such a saved filter becomes the dates it covers at that moment). Above the list it shows as one chip, e.g. "Last 24 h ×", with a clock sign. Older filters with dates become "From – to …".
- Server: from/to also take a moment ("@seconds"); saved filters keep "span".
- Public links: the setting "Public links (days)" is gone again (Jo: choice A) – sharing offers the last choice in gold instead, kept on the server for all devices.
- Help updated.

## 1.1.8.21 — 2026-12-11

- Settings, "Public links (days)": in a narrow list column the choices go below the label instead of running out of the row (Jo's iPad: ∞ was cut off).
- A public link goes with a note, "Valid for 2 days, until 13.12.2026" (in Fundus' language), where the share window passes text on – mail, messages; none for a link without end. Copying the link (no share window) keeps the bare address. Help updated.

## 1.1.8.20 — 2026-12-11

- Public links: "∞" – valid for ever – as a further choice, when sharing and in the settings (Jo). Not offered when the Nextcloud admin set a limit for public links (a default "for ever" then becomes the longest allowed). On Nextcloud 30 and later the link gets no default end date put on it. An existing never-ending link is used again for "∞" only.

## 1.1.8.19 — 2026-12-11

- Public links: valid for the days you choose (Jo: choice B), no longer always 2. "Send a link → Public" first asks "How long shall the public link be valid?" – 1, 2, 7 or 30 days, the default in gold; a tap makes the link. The default is set in the app's settings, "Public links (days)", kept on the server for all devices and the Fundus page. A limit the Nextcloud admin set for public links is kept to (its days become the last choice). The date is fixed on the link: changing the default later does not change links already sent. An existing link is used again only when it ends on the very day chosen (before: any that lasted at least as long – it could hand out more time than chosen).
- New: GET/POST /api/share/days; /api/share/public takes days. Help updated.

## 1.1.8.18 — 2026-12-11

- Share list (Jo: choice A – Android had more entries than the computer): outside iPhone/iPad, "Send the file", "Send as a web page" and "Save on this device" are one entry, "The file", with the choices "Send" (where the browser can share files), "As web page" (mails, clips) and "Save" – as "Send a link" holds "Public" and "Internal". Gold, busy and the notes work on the choices as on the rows before. iPhone/iPad unchanged. Help updated.

## 1.1.8.17 — 2026-12-11

- iPad turned (Jo's recording: one column stayed ~0.2 s after the turn, then the columns jumped): Safari reports the device's turn later than the window's new size, and the two columns waited for it. The window's own shape now decides (wider than high), at once – during iPadOS' own turn. The later checks stay as a safety net.

## 1.1.8.16 — 2026-12-11

- iPad turned: one column ↔ two columns no longer comes 0.5–1 s late. As soon as the window's shape matches the device's turn the columns change (before: only once the size had been still for 200 ms after the turn); the later check stays as a safety net.

## 1.1.8.15 — 2026-12-11

- One column → two columns: the divider no longer runs on its own as a gold line from the right – it moves with the viewer's edge (with an open document from the left with it, else in from the right with the empty side), and it does not light up while it slides under the mouse.

## 1.1.8.14 — 2026-12-11

- Cmd+P / Ctrl+P on a computer opens the print dialog at once for the document shown: its printout (PDF from the viewer up to 40 pages, picture, mail) is laid out a moment after it opened, in Fundus' own page – no waiting, and Safari no longer asks "This website is trying to print". A clip is laid out when asked (it may still be edited).

## 1.1.8.13 — 2026-12-11

- One column ↔ two columns (iPad turned, window made wider or narrower) glides, as switching the list's side does: going to two columns the viewer's side slides in from its edge (an open document slides from full width to its place, uncovering the list); going back to one column an open document widens over the list, else the list widens to the full window. Not with "reduce motion".

## 1.1.8.12 — 2026-12-11

- Share list (Jo: choice A): the file is made ready as the list opens – a PDF straight from the viewer (not loaded again), other files up to 60 MB fetched at once, a mail or clip made into its web page. Every entry works on the first tap: no gold "Print now" / "Send now" in between, and Safari on the Mac no longer asks "This website is trying to print" (the printout is laid out in Fundus' own page, not in a hidden frame).
- iPhone/iPad: "Send the file", "Save on this device" and "Print" are one entry, "Share, save, print …" – Apple's share window with mail, AirDrop, Save to Files and Print.
- The two link entries are one, "Send a link", with the choices "Public" and "Internal" in it.

## 1.1.8.11 — 2026-12-11

- PDF text marking rebuilt properly (Jo: "as in the Mac's Preview"): the text layer no longer guesses. While pdf.js draws a page it notes where every letter goes (a small, marked addition to js/pdfjs/pdf.mjs); each drawn line becomes one invisible text line over it, every letter exactly as wide as the drawn one. A marking starts and ends at the letters, a double click takes the word, copying keeps lines and spaces. Independent of the browser's smallest font size and of the PDF's fonts; rotated pages too. Pages with drawn (Type 3) fonts or vertical text keep pdf.js' own text layer. The ink-matching of 1.1.8.9/1.1.8.10 is gone.

## 1.1.8.10 — 2026-12-11

- PDF text marking: 1.1.8.9 placed the word pieces wrong (too high, squeezed) in browsers with a smallest font size – the iPhone and many Macs. The pieces are now measured as they show, whatever pdf.js' scaling for the smallest font size, and the height correction is limited to half a line.

## 1.1.8.9 — 2026-12-11

- PDF text marking hits the words: pdf.js' text pieces (a whole line in a stand-in font) are matched with the drawn page – each word gets its own piece at its drawn place and width, the line at its drawn height. Marking no longer misses words or stops inside them, and on the iPhone it no longer sits between two lines. Lines whose words cannot be told apart keep pdf.js' piece (at the drawn height).

## 1.1.8.8 — 2026-12-11

- Settings, filter or folder sheet open: the search field rests (dimmed, no typing) – it changed the list behind the sheet, unseen on a phone. Gear and filter button stay usable.
- PDF viewer: text can be marked and copied – pdf.js' see-through text layer over each page (drag with the mouse, double click marks a word, press and hold on iPhone/iPad). A double click beside the text still zooms.

## 1.1.8.7 — 2026-12-11

- Settings, filter and folder sheet: the list's head is no longer dimmed (Jo: choice A) – the gold on-state of the gear and the filter button is clearly seen, and both work directly (a second tap closes; the gear while the filter is open swaps the two).
- One on-state for the app's head buttons: the properties button of a Markdown file now also shows a gold icon while open (before: a dark round background).

## 1.1.8.6 — 2026-12-11

- The gear and the filter button show while their sheet is open – with the on-state of the viewer's head buttons (a gold icon, as for find and photo details).

## 1.1.8.5 — 2026-12-11

- A second tap on the gear closes the settings, a second tap on the filter button closes the filter – also where the sheet's shade lies over the button.

## 1.1.8.4 — 2026-12-11

- Pull to refresh: the list gives more and springs back with a clear bounce.
- The list gets the viewer's "back to the top" button: top right below the head (left of the A–Z bar), once the list is scrolled well down; a tap glides it back up. Not while the viewer covers the list.

## 1.1.8.3 — 2026-12-11

- Tidying after the PHPStan check (no change in what Fundus does): function descriptions made to match the code (OCR settings, page conversion), an unused helper and three unused constructor values removed, empty-part filters written out plainly.

## 1.1.8.2 — 2026-12-11

- Review (Jo): the app's search table showed "Can not use pipe character in translations" in German for the row "One of them – also ODER or |" – texts with "|" now come straight from the German file.
- OCR text kept for very large PDFs: recognised again, the old text is replaced (instead of possibly failing), and the text of a PDF deleted for good is removed (not one in the trash bin or left out by the user).

## 1.1.8.1 — 2026-12-11

- Mail account: "Only mails of the last … days" was not saved (the server dropped the value) and always went back to "all" – now kept.
- Personal settings: under "A mail opens in" Nextcloud showed "Can not use pipe character in translations" instead of the hint – the hint no longer has a "|". The field no longer runs off a narrow screen.

## 1.1.8.0 — 2026-12-11

- Store version 1.1.8: the period for mails per account (with × back to "all"), a click into the viewer closes the settings in two columns, and "Getting started" in the App Store description says that text recognition needs the installer on the server.

## 1.1.7.3 — 2026-12-11

- "Only mails of the last … days" is set per mail account now, in the account's form (below the spam folder) – no longer one field for all accounts. A plain field for digits with × to go back to "all" (no +/– arrows; browsers no longer offer the mail addresses for it). The account list shows "last N days". A value set in 1.1.6.1–1.1.7.2 appears in every account until changed there.

## 1.1.7.2 — 2026-12-11

- Two columns: anything opened in the viewer (a file, a link, "Settings in Nextcloud", going back to the one before) closes the settings, filter or folder sheet over the list – "Settings in Nextcloud" opened on the right left the settings open, and the mail gone back to no longer scrolled.

## 1.1.7.1 — 2026-12-11

- Two columns: a tap or click into the viewer (also into a mail, a PDF or MiniMark) closes the settings, filter or folder sheet over the list – the tap does its work too. The viewer keeps scrolling while such a sheet is open.

## 1.1.7.0 — 2026-12-11

- Store version 1.1.7: "Only mails of the last … days" is a setting of each user (personal settings), no longer of the admin.

## 1.1.6.1 — 2026-12-11

- "Only mails of the last … days" moved from the admin page to each user's personal settings (below the mail accounts) – every user decides for their own mails. A value set on the admin page in 1.1.5.1–1.1.6.0 no longer counts.

## 1.1.6.0 — 2026-12-11

- Store version 1.1.6: mail purge on switch-off and the period for mails, the folding mail head, a sturdier app start and the new "Getting started" steps.

## 1.1.5.3 — 2026-12-11

- App start signed out (computer just woke up, network not there yet): the device sign-in tries again when the network is back, or every 3 s for about 30 s, before the sign-in screen shows.
- Sign-in screen in a wide window: the parts of the two-column view (right side, bar, buttons) no longer cover it – the app looked half drawn.
- "Open the view in Nextcloud" → "Open Fundus in Nextcloud" / „Fundus in Nextcloud öffnen“.
- App Store description, "Getting started": no fixed address any more (it depends on the server) – Fundus' ☰ menu in Nextcloud → "Open or install Fundus in the browser"; installing in Safari on the Mac added.

## 1.1.5.2 — 2026-12-11

- Mail view (app and Nextcloud page): the head folds – arrow next to the subject or a tap on the subject; folded, one line with sender and date stays. The choice is kept for all mails; a search word in a folded head opens it.

## 1.1.5.1 — 2026-12-11

- Admin page, e-mail: switching e-mail off removes every mail from the index at once (asked first; the accounts stay, the mailboxes are not touched; switched on again, the mails are fetched anew).
- Admin page, e-mail: "Only mails of the last … days" – older mails are not fetched, and those already in the index leave it at the next mail run (IMAP SEARCH SINCE). Empty: all.

## 1.1.5.0 — 2026-12-10

- Store version 1.1.5 (replaces 1.1.4, which was not released to the store): the German summary and headline say "über den Inhalt". Otherwise the same content as 1.1.4.0.

## 1.1.4.0 — 2026-12-10

- Store version 1.1.4: new App Store description (English and German) with features and getting started; settings with a gear, theme (automatic, light, dark), saved filters with ×, unread-mail dot, soft list changes, "back to the top" in the viewer, OCR for very large and damaged PDFs. Same content as 1.1.3.7.

## 1.1.3.7 — 2026-12-10

- App Store page: a new, fuller description in English and German (what Fundus does, its features, getting started) and a new short summary; the description was shown as a code block before (indented lines).

## 1.1.3.6 — 2026-12-10

- Swipe actions: the red (delete) and orange (spam) colour goes on behind the card's rounded corners – the button reaches 28 px under the card (app and Nextcloud page).

## 1.1.3.5 — 2026-12-10

- The list changes softly everywhere (one door): one step deeper (folder, album, music list) slides in from the right, Back from the left – also in the left column of two (album titles → album list was a hard switch); a new list from filter or search fades in (not while typing).
- A tap through a sheet's shade onto the music bar closes the sheet and does what was tapped (e.g. "next" with the settings open).
- Settings: "List" is now "List position".

## 1.1.3.4 — 2026-12-10

- Viewer: "back to the top" glides there softly (its own animation, about 0.3 to 0.7 s) also when the device asks for less motion – the browser's smooth scrolling then jumped; a wheel or touch on the way stops it.

## 1.1.3.3 — 2026-12-10

- The account sheet is now "Settings": a gear instead of the person at the top left, the title "Settings" with "Signed in as …" small below it; the hint line under the language is gone (its text stays the automatic button's tooltip). Help and store description follow.

## 1.1.3.2 — 2026-12-10

- Account sheet: a "Theme" row under the language – automatic (like the device), light or dark, symbols like the language row; applies at once, kept per device (js/theme.js switches the style sheets' colour-scheme rules).
- App Store description: a "Getting started" section, and a German description (shown in the store with the next store version).

## 1.1.3.1 — 2026-12-10

- Saved filters: choosing one empties the search field unless the filter was saved with a search (app and Nextcloud page).

## 1.1.3.0 — 2026-12-10

- First version for the Nextcloud App Store (app certificate issued by Nextcloud). Same content as 1.1.2.94.

## 1.1.2.94 — 2026-12-10

- Admin page: the zip of failed OCR PDFs is named with the time too (fundus-ocr-failed-YYYY-MM-DD-HH-MM.zip); its list shows the user's local times instead of UTC.
- OCR service 7: for broken pictures only the Ghostscript rewrite is tried (the other second tries would each run the whole recognition for nothing), and Ghostscript now repacks JPEGs instead of passing them through – tested with Jo's "Musterheft 2021-03": the rewritten copy reads cleanly.

## 1.1.2.93 — 2026-12-10

- Collecting from the bookmark/extension in split view: the movable divider is hidden under the dimmed background too.

## 1.1.2.92 — 2026-12-10

- OCR service 6: writes the recognised text along (`--sidecar`, served at /jobs/<id>/text); a broken picture ("broken data stream") or an invalid result (exit 4) gets the second tries too, now also a copy rewritten by Ghostscript.
- OCR: a result too big for Fundus' PDF reader is checked by that text instead of failing; the text is kept (app data, tied to date and size) and the indexer takes it as the content of the big PDF – such files become searchable.
- "…ocrmypdf_error.pdf" files are left out of the list and the search.

## 1.1.2.91 — 2026-12-10

- Sheets (filter, account, forward …) open at their top again instead of where they were scrolled to when closed.
- PDF viewer: the loading ring shows how much of the file has come (percentage) instead of only the turning arc; every report keeps the ring another minute.

## 1.1.2.90 — 2026-12-10

- Viewer: a "back to the top" button over the top right of a long document once it is scrolled down more than a screen, like Chrome's PDF viewer – PDF, text, mail and MiniMark (asked for its place, sent to the start with setPos).

## 1.1.2.89 — 2026-12-10

- Saved filters: deleted with the × on the pill (asks first), like the × of the filter chips and of the search history; the long press of its own is gone (one way to delete).

## 1.1.2.88 — 2026-12-10

- Admin page, text recognition: "Try the failed ones again" also switches a stopped recognition back on – failed ones queued first, then on. Switched off by hand it stays off.

## 1.1.2.87 — 2026-12-10

- OCR (important): the copy of the original could vanish while the job ran (Nextcloud's temporary files are cleared when a file system is set up anew) – the version check then failed and the "putting back" wrote an EMPTY file. Now: Fundus' own temporary files; the original's fingerprint is taken before the write; putting back uses the copy or else the original from the version list, and writes nothing at all without it. The first write refuses an unreadable result too.
- Mail: 1.1.2.83 saved new mails without their subject as title (log: "Undefined array key title/tags"); fixed, and the titles are repaired once from the subject.

## 1.1.2.86 — 2026-12-10

- Swipe actions: only the button of the side the row moves to shows – also while it springs back –, and a row being swiped no longer takes the press look (smaller, greyed), which let both buttons shine through on the iPhone. Smoother on Safari (position once per frame), and a trackpad swipe right after another one counts at once instead of being swallowed as momentum.

## 1.1.2.85 — 2026-12-10

- Swipe actions: an open row dragged back stops in the middle (a little give) instead of going on into the other side's action – delete cancelled no longer opens "spam". The rows settle with a springy bounce, the action sign pops in and its question springs up (calm with reduced motion).

## 1.1.2.84 — 2026-12-10

- PDF reading from cron: a reader process that started and then died on a PDF (out of memory, killed, fatal error) now counts as "too heavy"; the PDF is no longer read again inside the cron process, which ran out of 1 GB and ended the whole background job every few minutes on the same PDF.
- OCR: a crash guard around the plausibility check – a PDF whose check ended the job is marked failed ("too heavy for Fundus' PDF reader") instead of coming again.

## 1.1.2.83 — 2026-12-10

- Mail: a mail's date is its arrival on the mail server (INTERNALDATE), as in a mail program – not the date in its header. Mails indexed before get it once per folder at the next mail run (only the dates are fetched).

## 1.1.2.82 — 2026-12-10

- Filter: saved filters. "Save as …" keeps kinds, folder, period, order (and the search if asked) under a name; the names show as pills at the top of the filter (app) or in a "Saved filters" list (Nextcloud page). Tap sets the combination, the matching one is highlighted; same name replaces; long press / right click deletes. Kept per user on the server (`/api/filter/presets`).
- Mail: taking over the read state works in small steps and can no longer stop a mail run (one statement with every unread mail of a big folder could fail).

## 1.1.2.81 — 2026-12-10

- Filter: new sort order "Recently recognised", offered only while the kind "OCR" is on (app and Nextcloud page); the PDFs converted last come first. Without "OCR" it counts as newest first. Can be saved as default.

## 1.1.2.80 — 2026-12-10

- Mail: unread mails show a small orange dot at the top right of their card (app and Nextcloud page); it goes when the mail is opened, and at the next sync when it was read elsewhere. New column `seen` in `fundus_mail`.
- OCR: the recognised PDF gets the original's date plus one minute instead of the date of now, so it no longer turns up among the newest files; the original stays in the version history.
- Collecting from the bookmark, the extension or the share menu: the page behind the collect dialog is dimmed away from the first paint on.

## 1.1.2.79 — 2026-12-10
- MiniMark 1.4.4.8 included: inside Fundus ⌘+ / ⌘− / ⌘0 reach the browser also while the cursor is in a document, so they zoom Fundus as a whole (MiniMark's own text zoom stays on its −/+ buttons and the trackpad pinch).

## 1.1.2.78 — 2026-12-10
- Zoom on iPhone and iPad: a row in the account sheet with −, the percentage (tap: back to 100 %) and + (75–150 %), kept per device. The page asks to be laid out narrower or wider (its viewport), so layout, dividing line and letter bar keep working. Computers: no row – the browser's ⌘+ / ⌘− / ⌘0.

## 1.1.2.77 — 2026-12-10
- Every button answers a press: it gives way a little and darkens while held (lighter on dark heads and dark buttons; wide rows and the footer buttons only slightly) – in the app and on the Nextcloud page, also on iOS. Without movement when the device asks for reduced motion.

## 1.1.2.76 — 2026-12-10
- MiniMark 1.4.4.7 included: a save that meets “HTTP 423 Locked” (the file briefly locked, e.g. while being indexed) is tried again by itself for about 6.5 s.
- ⌘S / Ctrl+S saves the open MiniMark document also when the list or the search field has the focus – in the app and on the Nextcloud page; the browser's “save page” no longer opens.
- The filter chips above the list fold away like the progress pill: a small chip with the number of filters on the left folds and unfolds them (remembered on the device).
- In two columns, scrolling a document to its end no longer scrolls the list behind it (every scrolling box of the viewer keeps its scrolling to itself).

## 1.1.2.75 — 2026-12-10
- Account sheet: the Fundus sign beside “Signed in as …”.
- Filter: “Save as default” keeps the current kinds, folder, order (and artist/album/title list, favourites only) for the user on the server; “Reset” brings it back – in the app and on the Nextcloud page (button there too), on every device. Without a saved default: newest first, without e-mail and OCR, as before.
- The size log's title and its “copied” note are translated now.

## 1.1.2.74 — 2026-12-09
- Installer: Nextcloud in Docker – All-in-One (container `nextcloud-aio-nextcloud`) and other Docker installations are found by themselves when neither a snap nor a regular installation is on the server, or chosen with `--docker=NAME`. The app goes into the container's `custom_apps`, `occ` runs via `docker exec`, PHP in the container is reloaded. Snap and regular installations: unchanged.
- Text recognition with Docker: ocrmypdf and the OCR service on the server, listening on the gateway of the container's network; the service waits for that address after a reboot.
- Deploy service: reads the installed version (and its own update) from the container.
- INSTALL.md: section on All-in-One and Docker.

## 1.1.2.73 — 2026-12-09
- App icon on computers (Ubuntu, Windows): rounded corners drawn in, like MiniMark's ("any" icons); phones keep the full-bleed one they cut themselves ("maskable").
- Narrowing the window in two columns: the columns follow at once again – the viewer was squeezed to a strip while the list kept its width (since 1.1.2.66 the layout waited for the size to settle; now only iPad and iPhone do).

## 1.1.2.72 — 2026-12-09
- OCR service 5: a PDF with a page that would be drawn far too large (ocrmypdf: "DecompressionBombError … exceeds limit") is tried once more with such pages (above 250 megapixels) left without text – the other pages get theirs. Seen with approach charts holding a very finely placed picture (1.4 billion pixels).

## 1.1.2.71 — 2026-12-09
- MiniMark 1.4.4.6 included: the reading place in Markdown keeps the share of the top block cut off (fy), so a picture that gets smaller or larger with the width stays at the same place.

## 1.1.2.70 — 2026-12-09
- The reading place stays when the viewer gets wider or narrower (dragging the line, a wider window, the list put aside): PDF and text by the block at the top and how far it is cut off, Markdown through MiniMark (getPos / setPos).

## 1.1.2.69 — 2026-12-09
- Turned across into two columns with nothing open: the entry marked in the list (gold frame) opens on the right; only without a mark the last opened file. The size log also notes closing and what opened.

## 1.1.2.68 — 2026-12-09
- Turned upright, closed with the back arrow, turned across again: the entry still marked in the list opens on the right again. Closing in one column no longer forgets it – only closing in two columns does.

## 1.1.2.67 — 2026-12-09
- The search field lets go of the focus when the keyboard is put away or something else is tapped – on iOS it stayed focused, wide, and covered the account button.
- Back at the top of the list (no folder, album or artist list) by any way, the list's back arrow goes away – it stayed after a reset since the Fundus sign left the head.

## 1.1.2.66 — 2026-12-09
- Two columns on iPad decided by the device lying across (screen orientation, with fallbacks), the device's short side ≥ 600 pt and the window ≥ 900 pt wide – the on-screen keyboard no longer turns it into one column; computers unchanged (window shape). From FZL-12C's findings.
- Size events: also the device's orientation change; decided after 200 ms of stillness, sizes below 200 pt passed over.
- Size log: long press on the version line in the account sheet shows every size event and decision, to share.

## 1.1.2.65 — 2026-12-09
- The iPhone stays in one column, also across (the rule of 1.1.2.64 for phones is taken back – it was the iPad that started in one column).
- iPad started across: the window size is asked again shortly after start and when the app comes back to the front, as iPadOS may report it late.

## 1.1.2.64 — 2026-12-09
- iPhone across: two columns (a touch device across, as soon as list and document fit side by side); the size is asked again shortly after start, as iOS may report it late.
- Head: account button on the left, the Fundus sign left the head (B2); the field glides wider over account and filter while typing.
- A search term too long for the narrow field shows shortened in the middle once typing ends.

## 1.1.2.63 — 2026-12-09
- While typing, the search field widens over the filter and account buttons, which glide out to the right and back in when the search is sent or the keyboard closes.
- The list of earlier searches is always as wide as the cards of the list.

## 1.1.2.62 — 2026-12-09
- The list's head is one row now – Fundus sign (tap: filters back to start), search, filter, account – and exactly as high as the viewer's head; in two columns both heads form one dark band, the dividing line starts below it.
- Help: the head; Back from a map returns to the document at the place read.

## 1.1.2.61 — 2026-12-09
- MiniMark 1.4.4.5 included.
- The reading place in a Markdown file is now asked from MiniMark (getPos) before a step out, and handed back on return (setPos) – it holds while pictures load, also when the file was opened with search words. The interim workaround of 1.1.2.60 is gone.

## 1.1.2.60 — 2026-12-09
- Back from a step (e.g. the map of a photo's place) returns to the place in the document where you were reading, not to its top – MiniMark files (block at the top) and the other viewers (scroll position).

## 1.1.2.59 — 2026-12-09
- Two columns: a map, a page or another file opened from an open document (e.g. a photo's place link) is a step again – Back is shown there and returns to the document. Hidden only on the top level. One rule for every way (link, folder, file in Nextcloud, mail attachment).

## 1.1.2.59 — 2026-12-09
- Two columns: anything opened from an open viewer (a map or page link, another file, an attachment) is a step of its own again, so its Back arrow returns to the document. Back / × is hidden only on the top level. One rule for one and two columns.

## 1.1.2.58 — 2026-12-09
- Light mode: the fine grey edge now also frames the field cards in every sheet (filter, account, share, folders, collect, servers) — one rule for all.
- Dark mode: no card edges anymore (list, progress, sheets).
- The progress card keeps clear of the A–Z bar, like the list.

## 1.1.2.57 — 2026-12-09

- Light appearance: the list's ground is the first light one again; the cards stand out by a fine grey edge, the filter chips above the list by a thin dark frame. Dark appearance: the cards get the same fine grey edge. The progress card has the same edge as the list cards.

## 1.1.2.56 — 2026-12-09

- List: only the star at the corner of a cover, clip picture or file badge switches the favourite – with an area of about 44 points around it, easy to hit with a finger. A tap on the rest of the picture opens the entry. App and Nextcloud page; help updated.

## 1.1.2.55 — 2026-12-09

- Two columns: the list keeps its width when the window is made wider or narrower (also on turning the iPad); only when too little room is left for the document does it get narrower. Dragging the line sets the width, a double tap sets 40 % of the window as at first.

## 1.1.2.54 — 2026-12-09

- Light appearance: the list's ground is a lighter warm grey (H1) – the darker one of 1.1.2.53 did not look right.

## 1.1.2.53 — 2026-12-09

- The list's ground no longer follows the viewer (too restless). Instead, more contrast between ground and cards: light appearance – a warm grey ground behind the white cards, the filter chips above the list a little lighter; dark appearance – the ground as before, the cards a shade lighter. The cards change only with the system's light/dark appearance.

## 1.1.2.52 — 2026-12-09

- The progress pill opens and closes gliding, and it unfolds when work begins and folds away when it is done – the list below moves along softly instead of jumping.

## 1.1.2.51 — 2026-12-09

- The entry opened last (and the one the arrow keys move to) has a gold frame again, thicker than the thin one under the mouse – the blue one was lost beside a dark list ground. App and Nextcloud page; help updated.

## 1.1.2.50 — 2026-12-09

- Two columns: the list's ground takes the tone of what the viewer shows and fades over with every new choice – dark beside the music player, pictures and videos, grey beside a PDF, light beside documents, clips and mails. The cards stay as they are; the count line reads on every ground.

## 1.1.2.49 — 2026-12-09

- Reset of the filters (app: "Reset" and the Fundus sign; Nextcloud page: reset) leaves out OCR too: the list starts without e-mails and without OCR, newest first.

## 1.1.2.48 — 2026-12-09

- Two columns: the viewer has no × any more (closing only emptied the right side – the list is beside it anyway), and Esc no longer empties it. The back arrow shows only where it leads back to a file (an attachment → its mail). One column: as before.

## 1.1.2.47 — 2026-12-09

- Every change soft, one rule (Jo): in two columns the viewer fades in when a file is opened from the list, the next file fades over the one before, and closing fades it out (a file opened meanwhile ends that at once). One column: the viewer slides in and out as before. Notes over the viewer, toasts, the lists below a field and the A–Z bar fade in and out. On the Nextcloud page the windows now also close the way they open (fading, sinking a little). With "reduce motion" set on the device everything is at once.

## 1.1.2.46 — 2026-12-09

- Music player: resetting the filters while the player is open no longer switches "favourites only" off. The star looks at the list that plays, not at the list shown, so it keeps its state (as repeat does).

## 1.1.2.45 — 2026-12-09

- Two columns: the viewer can no longer be swiped out to the side (a leftover of one column); a swipe only goes back to the file it was opened from, as its back arrow.
- A file open in the viewer that is changed on the server (PDF, picture, video, text and clips) shows a note with "Load anew". Not while it is edited here, not for Office files, music or mails.
- "Open the view in Nextcloud" in the account sheet opens the browser again – the one exception to "every link stays in the app".
- A–Z bar: placed by the head's own height. On the Mac it was squeezed to one row after picking a letter (it was measured while the page was held still).
- From the music bar back into the big player: it fades in softly.

## 1.1.2.44 — 2026-12-09

- App description for the store: the fourth screenshot (the music player) is in too.

## 1.1.2.43 — 2026-12-09

- Two columns: switching the list to the other side glides – list, viewer, the line between them, the buttons and the open account sheet slide to their new place.
- Prepared for the Nextcloud App Store (no store version yet): app description with licence AGPL-3.0-or-later, categories files and tools, three screenshots, Nextcloud 33 to 35 (the versions still maintained); THIRD-PARTY.md lists every component of others with its licence; the store package gets its changes as "## X.Y.Z" with all builds since the store version before (tools/store_changelog.py).

## 1.1.2.42 — 2026-12-09

- Language in the account sheet: "Automatic" is an "A" in a circular arrow (instead of the phone with a cog).

## 1.1.2.41 — 2026-12-09

- Collect dialog (app and Nextcloud page): a folder button at the right of the folder field, behind a thin line, as in the filter. It opens the folder picker (app: Fundus' own, over the dialog; Nextcloud page: Nextcloud's) in the folder already in the field.

## 1.1.2.40 — 2026-12-09

- Two columns: the page number of a PDF ("Page 6") sits in the middle of the viewer, not of the window.
- A–Z lists while the server changes a lot (OCR running): the list jumped back to its top on the second automatic refresh – a refresh that found nothing new left the list's window wrongly marked. It stays where it is now; a letter picked stays picked.
- The A–Z bar is placed with its own position value too (Safari on the Mac drew it only after resizing the window).

## 1.1.2.39 — 2026-12-09

- Filter sheet (app): × at the top closes it; "Reset" is a dark red button at the end of the type buttons, at the right edge.
- Language in the account sheet: icons – a phone with a cog for automatic, the German and the British flag (drawn, so Windows shows them too).

## 1.1.2.38 — 2026-12-09

- Admin page, OCR: "Download the failed ones (zip)" – the failed PDFs the admin may open himself (his own and those shared with him), each with its kept failed result if there is one, and failed.txt with date, path and reason. Other users' files are left out and only counted.
- Changing the language asks first (app and Nextcloud page): Fundus restarts, music stops, unsaved changes in MiniMark and a link being collected are lost. The question uses the same sheet/dialog as "unsaved changes".
- A mail opened in Fundus counts as read on the mail server (as in a mail program). Help and personal settings say so.

## 1.1.2.37 — 2026-12-09

- OCR: "Nextcloud kept no version of the original" – the cause. Nextcloud's versions app keeps the old content through the file system of the user worked for; in the background job that was not set up for the file's owner, so the write made no version. Now it is set up for the owner before each write. The error note shows what Nextcloud listed right after the write (before putting the original back) and whose file system was in use.

## 1.1.2.36 — 2026-12-09

- Two columns: paging in the player (or through pictures) brings the list along – the new title is marked and glides into sight below the head, on the iPad too.
- Two columns with the player open: the list keeps its own light ground all the way down; before, the dark ground of the player showed between the rows further down and scrolled along.
- Two columns on the iPad: the A–Z bar sits clear of the wide catch area of the line, every letter can be picked again.

## 1.1.2.35 — 2026-12-09

- Account sheet of the app: icons instead of words. Manage “Fundus+” (puzzle), Help (question mark) and Sign out (door with arrow, red) sit side by side; language reads Auto · DE · EN; the list side shows two small sidebar icons. Hovering or a long press shows the name.

## 1.1.2.34 — 2026-12-09

- Turning the iPad back to two columns: what was open comes back on the viewer side instead of the empty side with the Fundus sign. Also when it was opened in one column, or the viewer had gone in between without being closed on purpose. Closed on purpose (×, arrow, Esc, swipe back), the side stays empty.

## 1.1.2.33 — 2026-12-09

- Two columns on the iPad: the line between list and viewer is easy to catch with a finger – a catch area of 45 points and a bigger handle in the middle (gold while dragging); the tab that brings the list back is bigger too. With a mouse it stays as it was.

## 1.1.2.32 — 2026-12-09

- Two columns in the Fundus app (iPad across, a wide window on a computer; every iPhone stays in one column, a folding phone opened wide counts as a tablet by its size): the whole list with search and filter on one side, the viewer with its title bar on the other, a line between them to drag (double tap / double click: as at first). The list on the left or on the right (account menu). Dragged to the edge, or with the four-corner button in the viewer's title bar, the list goes aside; a tab at the edge brings it back. × empties the viewer side (← when there is a file to go back to inside it). The list marks and follows what is open; after deleting or moving to spam the open entry, the next one opens. ↑/↓ on a computer open the entry before/after. The title of the open file can be dragged onto the desktop or into another app (Chrome/Edge: the file, Safari: a link). What was open last opens again at the next start. The music bar stays with the list; filter, account and folder sheets open over the list only. The Nextcloud page stays as it is.
- OCR: the new content is now written as the file's owner – Nextcloud keeps the version before a write only for the user signed in, and in the background nobody is. That was why "Nextcloud kept no version of the original" came now and then (the one "version" listed was the file itself).

## 1.1.2.31 — 2026-12-09

- Administration settings → OCR: the list of failed PDFs says how many there are in all – "Failed PDFs – the newest 200 of 1,234" when it does not show them all, else "Failed PDFs (n)". "Try the failed ones again" always takes all of them.

## 1.1.2.30 — 2026-12-09

- One gesture, one action: two fingers on the trackpad that close a view (back swipe) no longer go on in the list row now under the pointer – the momentum after it opened "Spam" or "Delete" there. The rest of such a gesture also starts no pull to refresh. Rows answer only to a gesture of their own.
- "Reset" (app filter, Nextcloud page) and a tap on the Fundus sign set the kinds to "without E-mail".
- White strip at the bottom of the iPhone/iPad home screen app with a short page (an album of one song): new attempt at its cause – with the status bar drawn over, iOS makes the frame for fixed layers shorter by its height while the page is shorter than the screen. The page is now always at least that much taller (home screen app only). Not yet checked on a device.

## 1.1.2.29 — 2026-12-09

- Three states for every filter button (but "All" and "File names", which is a way of searching): only this kind – hidden – off. Several kinds can be hidden at once (e.g. "without PDF", "without E-mail"). Favourites, "Not read" and OCR can be hidden too. The server leaves them out already in its query where the kind is known there (folders, PDF, music, pictures and videos, clips, code, mails, favourites, not read, OCR).

## 1.1.2.28 — 2026-12-09

- The filter can now also hide: the "E-mail" button has three states – only mails, mails hidden, off. Hidden, the button is crossed out with a closed eye and "without E-mail" shows above the list; on the Nextcloud page the box shows a dash. The count in the filter still says how many mails there are. Kept like every other filter (also after reopening the app).

## 1.1.2.27 — 2026-12-09

- OCR: "Nextcloud kept no version of the original" although the one version listed had the original's size. Fundus now compares every listed version by its content, also one dated like the file now. If the original is really not found, only this PDF is marked as failed (the original is put back) and OCR goes on; it stops for everyone only after three such PDFs in a row or when putting back fails.
- Mails in HTML (iPhone, Safari on the Mac): the header did not scroll along at times and the end of the mail could not be reached, or the header went away only halfway – the mail's frame scrolled inside itself. It got its height only when every picture had loaded (until then 200 px), and a mail made smaller to fit kept its full height inside. Now the frame takes its height as soon as the text is there, follows every later change, and never scrolls on its own.

## 1.1.2.26 — 2026-12-09

- Spam: each mail account can have a spam folder (personal settings, in the account's form; "Fetch folder list" offers all folders, the server's own spam folder is suggested). Then a mail in the list can be dragged to the right: an orange button with a shield appears on the left, asks "Move mail to spam?", and the mail moves into that folder on the mail server and leaves the list. Works without the permission to delete; a mail already in the spam folder has no swipe to the right. App and Nextcloud page alike, also with two fingers on the trackpad.
- Swiping: a drag in a direction the row has no action for no longer opens the row when let go.

## 1.1.2.25 — 2026-12-09

- Switching "Mails can be deleted in the Fundus list" in the personal settings now reaches an open Fundus app or Nextcloud page at once: its list is rebuilt the next time it looks for changes (when you come back to it, at the latest within a minute) – no restart needed.

## 1.1.2.24 — 2026-12-09

- OCR stopped with "Nextcloud kept no version of the original" although the original was in the version history (Jo's screenshot: initial version 488 KB, current 423 KB). Fundus now finds the original by its content (not only by its size) and looks up to three times, as Nextcloud may list a new version a moment late. Only if the original is really missing does OCR stop.
- When the original has to be put back, Fundus waits a second first – in the same second Nextcloud took both writes for one version, and the file stayed the OCR result although the note said otherwise. Afterwards Fundus checks the file's size and says plainly if putting back failed.

## 1.1.2.23 — 2026-12-09

- Mails can be deleted from the list with the same gesture as clips: drag the row to the left, tap the bin. The mail goes into the trash folder of the mail server (restorable there) and leaves Fundus at once. Switched on per user in the personal settings ("Mails can be deleted in the Fundus list", off at first). Fundus never deletes for good: a mail already in the trash folder, or a server without one, stays with a message. The trash folder is the one the server marks as such, otherwise found by its usual names (Trash, Papierkorb, Gelöscht, Deleted Items …).
- OCR "Nextcloud kept no version of the original": the note now also says which versions Nextcloud listed and on which kind of storage the file lies, so the cause can be found.
- Help: links in mails open in Fundus (the text still said "in the browser").

## 1.1.2.22 — 2026-12-09

- iPad home screen app, an album with one song: the light strip below the music bar and the big player is now in their colour. The strip is a gap of iOS below the screen's fixed layers (the height of the home bar); 1.1.2.21 tried to reach into it from the bar and the player, but iOS draws nothing of them there. Now the page's ground under everything takes the colour of what is at the bottom. Not yet checked on a device.

## 1.1.2.21 — 2026-12-08

- Music bar and big player on an album with a single song: no white strip below them any more on the iPad (the dark background reaches past the bottom edge). Not yet checked on a device.
- The note "Cover from the internet · remove" under a fetched cover is gone from the big player.
- The app no longer grows slower while you browse albums with music playing: each page of the viewer lets go of its music players, listeners and timers when you leave it; a player that is replaced lets go of its file; list rows that are gone are no longer watched.
- "One door": helpers the app and the Nextcloud page each had their own copy of (fitting, copying, scroll position, folder of a path …) now exist once, shared by both.

## 1.1.2.20 — 2026-12-08

- Files left "content still to be read" with nothing in the queue to read them (Jo: about 18 000) are found and queued again – once an hour, in the background.
- A file that cannot be opened after its tries no longer stays waiting for ever: it is marked "could not be opened (several tries)" and listed with the failed files.
- The app's progress counts like the admin page: "done" only when the index has nearly nothing left to read, not just the queue.

## 1.1.2.19 — 2026-12-08

- Every link opened from the app stays in the app (clips, mails, a photo's details, the account sheet): one way for all links. The share button's new "Open in the browser" (and "Send the link") is the only way out.
- Safe against links that carry code: only web addresses open (javascript:, data:, file: … are refused); other sites run in a sandboxed frame – own origin, no navigating or replacing the app, no windows, no downloads, no referrer; anything of this server that is not a Nextcloud page (raw files, public downloads, the API) shows without scripts and in an origin of its own; a site leading back to this server is not shown. Unencrypted (http) pages are not shown in the app.

## 1.1.2.18 — 2026-12-08

- Pull to refresh on a trackpad: the moment the fingers lift, the page springs back in one move. (A Mac keeps sending the swing after lifting; it was taken as pulling on, so the page stayed down about a second.) The pull follows the fingers more calmly.
- Links in a clip to a map or a Nextcloud page really open without MiniMark's question now (1.1.2.17 did not: MiniMark answers the click first). Other links ask as before.
- A file Nextcloud has to show opens in its folder with the file marked, without the details panel; a panel Nextcloud opens later anyway is closed too (watched until you click in the page).

## 1.1.2.17 — 2026-12-08

- Pull to refresh: let go and the page springs back up in one move – no stop at the spinner; the loading shows in the count line. The pull is a little stiffer.
- A link in a clip to a map or a Nextcloud page opens in the app at once, without MiniMark's question "open in the browser?" (reading: a click; editing: ⌘/Ctrl-click).
- A Nextcloud page in the app opens without the details panel beside the file.

## 1.1.2.16 — 2026-12-08

- Pull to refresh in one piece: the page below the title bar follows the pull (finger or trackpad) and gets stiffer, the spinner turns in the gap; let go and it springs to the spinner's place, stays while the list loads – the old list stays in sight until the new one is there – and springs back.
- Inside the app: files Fundus cannot show itself, folders, the map of a photo's place (OpenStreetMap's map for other pages, with a marker) and links to pages of your Nextcloud open in the viewer; Back / × returns.
- Mails show in "All" too (newest first, with the files); left out only when other kinds are chosen.
- Text dropped on the window goes into the note itself (MiniMark), with its formatting; marked text from outside is taken reliably (also when the browser tells its kind late). Text dropped on a field stays the field's.
- A file deleted in Nextcloud (e.g. a clip in Files) leaves the list at the next look at it: the list checks the entries it shows and drops those no longer there or in the trash bin.

## 1.1.2.15 — 2026-12-08

- Pull to refresh works on computers too: at the top of the list, two fingers on the trackpad (or the wheel) pulling down open the same spinner and load the list anew. A fast scroll up that only swings past the top does not count.
- The whole app no longer slides down with a pull (Safari on the iPhone, Chrome on a computer): the page has no bounce at its top or end any more.
- Drag and drop (app and Nextcloud page): files, a link or text dragged onto the window open the fitting collect dialog – pictures "Photos", other files "Document", a link "Link", text "Note"; with the dialog already open on that kind they are added. A frame shows where to drop. Help updated.

## 1.1.2.14 — 2026-12-08

- Mail viewer (app and Nextcloud page): search words are also found and marked in the header – subject, sender, recipients, date line, account. The find bar starts there, so a word found in the header no longer makes the view jump to the end of the mail. Help updated.

## 1.1.2.13 — 2026-12-08

- App: pull the result list down at its top to load it anew – a spinner above the list turns until the fresh list is there. Taps, sideways row swipes, scrolling and open sheets are not affected. Help updated.
- Mail account settings: the pull gesture of 1.1.2.12 is removed again (it was meant for the result list); the spinner while "Fetch folder list" runs stays.

## 1.1.2.12 — 2026-12-08

- Mail account: pulling the folder list down (touch) fetches it anew; a spinner above the list shows while the list is fetched – also after "Fetch folder list". Help updated.

## 1.1.2.11 — 2026-12-08

- Personal settings → mail account: the button "Test connection" is now called "Fetch folder list" – that is what it does. Help updated.

## 1.1.2.10 — 2026-12-08

- Test release for the ntfy notifications (no change in the app).

## 1.1.2.9 — 2026-12-08

- The order "Newest first, names on top" is removed again (too easily confused with "Newest first"); preset and after "Reset" stays "Newest first". A filter saved with it becomes "Newest first".

## 1.1.2.8 — 2026-12-08

- New search order "Newest first, names on top", now preset and chosen by "Reset": files with all search words in their name or title (a mail: its subject) come first, then all others – each newest first. Without search words it is simply newest first. App and Nextcloud page; help updated.

## 1.1.2.7 — 2026-12-08

- Search order: preset and after "Reset" (filter, Fundus sign) is now "Newest first" instead of "Best match" – in the app and on the Nextcloud page. Help updated.

## 1.1.2.6 — 2026-12-08

- INSTALL.md and the deploy setup: on the iPhone the ntfy web app (ntfy.sh/app on the Home Screen) is recommended instead of the App Store app, which shows messages late; do not reserve the topic, or the server gets "403 forbidden".

## 1.1.2.5 — 2026-12-08

- Third test release for notifications through the ntfy web app (no change in the app).

## 1.1.2.4 — 2026-12-08

- Second test release for notifications through the ntfy web app (no change in the app).

## 1.1.2.3 — 2026-12-08

- Test release for notifications through the ntfy web app (no change in the app).

## 1.1.2.2 — 2026-12-08

- Deploy service: ntfy messages no longer carry a replacement id – the ntfy iOS app does not support replacing messages and delivered them late.

## 1.1.2.1 — 2026-12-08

- Deploy service: a message ntfy does not take (connection reset) is no longer lost – it is tried again after 10 s, then kept and sent after 1 minute and then every 5 minutes, in the right order.
- Administration settings → Fundus show the installed version and when it was installed.

## 1.1.2.0 — 2026-12-08

- Version 1.1.2: everything since 1.1.1.0 – e-mail search and viewer (HTML/text, pictures, attachments in Fundus' own viewer, deletions followed), shared folders in search, fair text recognition across users with repair of broken PDFs, settings for place names and album covers per user, verified GitHub releases.

## 1.1.1.141 — 2026-12-08

- Test release for the verified release commit (no change in the app).

## 1.1.1.140 — 2026-12-08

- GitHub releases show "Verified": the release workflow makes a commit with the same content through GitHub's API (GitHub signs it, the repository owner is the author) and tags the release on it. Main commits stay as they are. Needs the new release.yml pasted on github.com.

## 1.1.1.139 — 2026-12-08

- E-mail: deleted mails leave Fundus at the next check (every 5 minutes) in every chosen folder – each run first looks for deletions everywhere, then reads new and older mails. Mails only marked as deleted (e.g. Thunderbird) leave at once; unmarked again, they come back.

## 1.1.1.138 — 2026-12-08

- INSTALL.md: qpdf recommended for text recognition (repairs PDFs Ghostscript cannot draw); the installer's `--ocr` installs it too.

## 1.1.1.137 — 2026-12-07

- Text recognition: PDFs whose pages Ghostscript cannot draw ("Ghostscript rasterizing failed") get further tries – another drawing program where ocrmypdf has one, going on over single bad pages, and a copy repaired with qpdf (if installed).
- E-mail: search words are marked in the HTML view too, and the app's find bar works there; opened from a search, the bar opens with the words in every view.

## 1.1.1.136 — 2026-12-07

- Printing in Safari on a computer: no empty page after every page any more; the document is made ready first and "Print now" prints it with the next tap – Safari no longer asks "This website is trying to print".

## 1.1.1.135 — 2026-12-07

- Printing on a computer (Safari, the app from the Dock): PDFs and pictures came out as empty pages; the hidden print frame now has the size of a page.

## 1.1.1.134 — 2026-12-07

- Nextcloud page: the mail window looks like the app's – header lines close together, small "HTML | Text" switch, the share button right next to ×. Nextcloud's own styles for lists and buttons no longer reach into it.

## 1.1.1.133 — 2026-12-07

- E-mail: the share button works for mails and their attachments – print, save on this device and (where the device can) send. A mail goes as one web page as it is shown (HTML or text) with its header; pictures inside the mail come along. App: the share button in the viewer; Nextcloud page: a share button in the mail window, and the list's share menu of a mail offers only what fits.

## 1.1.1.132 — 2026-12-07

- E-mail: PDF and picture attachments open in Fundus' own viewer – in the app with search, zoom and Back to the mail; on the Nextcloud page inside the mail window with "Back to the mail" and "Download". Cmd/Ctrl-click still opens a new tab.

## 1.1.1.131 — 2026-12-07

- E-mail: in the personal settings → Fundus you choose which view a mail opens in – HTML (after a search the text with the search words marked, as before), always HTML or always text. Mails sent only as HTML have a text view too.
- Deploy service (ntfy): "installing …" and "installed" replace the offer of the same version, so its "Update & Install" button goes away after the tap (where the ntfy app supports replacing notifications); a second tap after the installation is answered with "already installed".

## 1.1.1.130 — 2026-12-07

- List: the framed paper clip of mails with attachments sits at the same height as the framed "OCR".

## 1.1.1.129 — 2026-12-07

- Deploy service (ntfy): a tap on "Update & Install" is seen at once (an open connection instead of a check every 15 s), and a message "installing …" with sound answers right away. Takes effect from the next update on, after this version has replaced the service.
- List: the framed "OCR" and the paper clip of mails with attachments in grey instead of gold.

## 1.1.1.128 — 2026-12-07

- Filter: choosing "E-mail" sets the order to newest first, "Music & audio" to name A–Z.
- E-mail: the list marks mails with attachments with a framed paper clip at the end of the line, like "OCR" at PDFs. PDF and picture attachments open in a new browser tab; other attachments download.
- App: the account dialog's "Settings in Nextcloud" says below what is there (place names, album covers – also those without a match –, e-mail accounts, text recognition).
- GitHub: new commits are attributed to the repository owner.

## 1.1.1.127 — 2026-12-07

- Place names and album covers from the internet (with the cover numbers and the albums without a match) moved from the app's account dialog and the menu of the Nextcloud page into the personal settings → Fundus ("Photos and music"). The app's account dialog has a row "Settings in Nextcloud", the Nextcloud page's menu an item "Settings".
- App: a tap on the Fundus sign while the filter is open resets the filters and closes it.
- E-mail: attachments and "Load pictures from the internet" as outlined pills with outlined icons; a paper clip in the lists marks mails with attachments.
- GitHub page: Fundus described as a content management system.

## 1.1.1.126 — 2026-12-07

- E-mail: "Load pictures from the internet" is shown as a pill, so it is recognisable as a button.

## 1.1.1.125 — 2026-12-07

- E-mail: pictures inside a mail are shown. Pictures from the internet load with a button "Load pictures from the internet", or right away if switched on in the personal settings → Fundus (off at first). Fundus fetches them through the server, so the sender learns that the mail was opened, but not the device or place.

## 1.1.1.124 — 2026-12-07

- E-mail: attachments can be downloaded – a tap fetches the attachment from the mail server and the browser downloads it as usual.
- E-mail: mails wider than the window (newsletters with a fixed width) are made smaller to fit instead of being cut off.
- E-mail: web addresses in the text view are links that open in the browser.

## 1.1.1.123 — 2026-12-07

- **Shared files**: the search finds files others share with you (shares, group folders, external storages) reliably – before, at most 300 of other people's files were checked per search, and other users' private files used up that limit. Shared files now also appear in the list without a search word (newest, filters, folders).
- **Text recognition (OCR) fair for several users**: users take turns, each with their newest PDFs first; one user's thousands of waiting PDFs no longer hold up another user's new one. The OCR service on the server takes turns too (updated with this installation).

## 1.1.1.122 — 2026-12-07

- **Releases on GitHub for every version**: each version gets a release with the installer (app, PHP libraries and the signed iPhone shortcut in one file) and its changes; X.Y.Z.0 is marked "Latest", every other version "Pre-release". A new workflow `release.yml` builds them on GitHub and, for X.Y.Z.0, also hands the version to the App Store (replaces `appstore.yml`). INSTALL.md shows the workflow file and how to add it on github.com.
- The installer is now built by one script (`tools/build_installer.sh`), the same way for the server delivery and the GitHub releases.

## 1.1.1.121 — 2026-12-07

- Deploy service (ntfy): the message after installing says "Updating 1.1.1.120 to 1.1.1.121 took 22 s." (on a new server "Installing … took …") instead of "In 22 s.". The installed service takes this over after this installation, so the next message shows it.

## 1.1.1.120 — 2026-12-07

- **E-mail accounts (IMAP), stage 1**: the admin allows them (Administration settings → Fundus, off by default); each user adds mailboxes in the personal settings → Fundus (server, user, password stored encrypted, "Test connection", folders – inbox and sent mails chosen). A background job (every 5 minutes) indexes sender, recipients, subject, date and text of every mail, newest first, without attachments (their names can be searched); mails deleted on the server or folders no longer chosen leave the index. Read-only: nothing changes on the mail server.
- Mails appear in the search results among the files (sender · account/folder · date); the filter "E-mail" lists only them; an empty search without that filter shows files only. A tap fetches the mail from the mail server: header, attachment names, HTML in a sealed frame (no scripts, nothing loaded from outside) or the text with the search words marked, "HTML | Text" to switch. App viewer and Nextcloud page (dialog). Mails can be favorites.
- Progress row "E-mail" while mails are indexed; `occ fundus:mail [user] [--minutes=N]`.
- Own IMAP client (no PHP extension, no library), tested against Dovecot.
- INSTALL.md: e-mail accounts (3c), who may change the public repository, adding a workflow file on github.com, the steps when the iPhone shortcut changes. ntfy note: "… once on a Mac …".

## 1.1.1.119 — 2026-12-07

- Deploy service (ntfy): the message starts with "Update 1.1.1.118 -> 1.1.1.119" (or "Install …" on a server without Fundus) instead of "Installed: …" at the end; the button is called "Update & Install". The installed service takes this over after the next installation.

## 1.1.1.118 — 2026-12-07

- Help (app, Nextcloud page and docs/HELP.md, docs/HILFE.md on GitHub) restructured: a table of contents at the top (tap a line to jump there), twelve chapters with sub-headings, short lists instead of long paragraphs. Music has its own chapter (artist/album/title, letter bar, favorites, player, listening while searching, album covers); scanned PDFs (OCR) too. The Google-like search inputs and the keys are tables.
- Help links scroll inside the help and leave the address alone.

## 1.1.1.117 — 2026-12-07

- INSTALL.md (also docs/INSTALL.md on GitHub): the build computer may be macOS or apt-based Linux; one table lists the only differences (Homebrew vs. apt, shortcut signing and screen notification only on macOS). Installing the app on Android and on any computer described.
- update_fundus.sh: hints for missing tools name the right command for the system (brew or apt).

## 1.1.1.116 — 2026-12-07

- GitHub page: states clearly that indexing, OCR and search run on the server, the app is only the interface and loads file data only on demand (read, edit, play); the same browser app on Linux, macOS, Windows, iOS, Android and more.
- Deploy service: checks GitHub every minute instead of every 5 minutes (new setups; existing ones: FETCH_EVERY=60 in /etc/fundus-deploy/config).

## 1.1.1.115 — 2026-12-07

- GitHub page: fourth screenshot – the music player (cover of the author's own band 3ST).

## 1.1.1.114 — 2026-12-07

- GitHub page: new list screenshot in full height (search "Helios"); the license appears only once (LICENSE, no extra COPYING).

## 1.1.1.113 — 2026-12-07

- GitHub page: three screenshots in the README (list with progress, filters, viewer with search).

## 1.1.1.112 — 2026-12-07

- Server tools in English: installer, update script, deploy service (including its ntfy messages and the "Install" button), deploy setup, publishing and release scripts.
- GitHub page in English: README, docs/INSTALL.md, docs/SERVER.md, SECURITY.md, bug and feature forms. User help stays in both languages (docs/HELP.md, docs/HILFE.md).
- Deploy setup: a first setup (no earlier settings) stopped silently without showing key and topic – fixed.
- Publishing: workflow files and tags are not pushed (the GitHub access from Claude may not); the App Store workflow is added once on github.com.

## 1.1.1.111 — 2026-12-07

- App-Beschreibung (appinfo/info.xml) mit GitHub: Fehler melden → github.com/Sergeij2000/fundus/issues, Quelltext → github.com/Sergeij2000/fundus, Dokumentation für Nutzer (docs/HELP.md) und Administratoren (docs/INSTALL.md). Der App Store zeigt diese Links an. README mit Link „Fehler melden“; INSTALL.md mit dem fertigen Befehl für das Deploy-Setup.

## 1.1.1.110 — 2026-12-07

- Remote-Build mit zwei Repositorys: **öffentlich** `fundus` – Quelltext (AGPL), README, docs/, CHANGELOG, LICENSE, SECURITY, Formulare für Fehler und Wünsche, GitHub-Action „App Store“; **privat** `fundus-deploy` – nur der Installer für den eigenen Server. Angaben des eigenen Servers werden im öffentlichen Repository ersetzt (auch im Quelltext); bleibt eine übrig, bricht der Build ab.
- GitHub-Action „App Store“: Bei jeder Version X.Y.Z.0 wartet sie auf die Freigabe in der GitHub-App, baut und signiert fundus-X.Y.Z.tar.gz (tools/make_release.sh, jetzt auch unter Linux), legt es als GitHub-Release mit den Änderungen ab und meldet es bei apps.nextcloud.com an. Schlüssel nur als Secret bei GitHub. Einrichtung: INSTALL.md 3b.

## 1.1.1.109 — 2026-12-07

- Remote-Build: Das GitHub-Repository wird lesbar. Zweig **main**: README mit Projektbeschreibung (deutsch, kurz englisch), Funktionen, Voraussetzungen und Dokumenten-Übersicht; docs/INSTALL.md, docs/HILFE.md und docs/HELP.md (aus der Hilfe der App), docs/SERVER.md, CHANGELOG.md, LICENSE, SECURITY.md – je Version ein Commit und ein Tag. Angaben des eigenen Servers (Adresse, Benutzer, internes Netz, ntfy-Thema) werden ersetzt; bleibt eine übrig, bricht der Build ab. Zweig **deploy**: Installer und manifest.json für den Server-Dienst.

## 1.1.1.108 — 2026-12-07

- Ausliefern ohne Mac (vorbereitet): tools/publish_fundus.sh baut den Installer (mit PHP-Bibliotheken) und legt ihn mit manifest.json in ein privates GitHub-Repository; der Deploy-Dienst auf dem Server (tools/deploy/, einmalig mit fundus_deploy_setup.sh einrichten) meldet eine neue Version per ntfy mit Knopf „Installieren“ und installiert nach dem Tipp sofort (Prüfsumme geprüft), Ergebnis wieder per ntfy. Nur Verbindungen nach außen; Deploy-Schlüssel ohne Schreibrecht. Siehe INSTALL.md 3b.
- Installer: Ein Paket ohne iPhone-Kurzbefehl behält den bisher installierten.

## 1.1.1.107 — 2026-12-07

- Suche: `typ:ocr` (auch `ext:ocr`, `filetype:ocr`) wirkt wie der Filter „OCR“ – zusätzlich zum übrigen Filter, z. B. `typ:ocr rechnung`; über der Liste „Aus dem Suchfeld: OCR“. In der ?-Tabelle und der Hilfe ergänzt.

## 1.1.1.106 — 2026-12-07

- Liste (App und Nextcloud-Seite): OCR erscheint als umrahmtes **OCR** wie der Knopf im PDF-Viewer (App: gold, Seite: Schriftfarbe); fehlgeschlagen: rot mit „fehlgeschlagen“, Grund als Tipp.
- Filter: neuer Eintrag „OCR“ – nur PDFs, die durch die Texterkennung gegangen sind (erkannt oder fehlgeschlagen), mit Anzahl; kombinierbar wie „Nicht gelesen“.

## 1.1.1.105 — 2026-12-07

- Großer Player (App): Direkt über dem Cover, waagerecht mittig, steht „4 von 12“ – der wievielte Titel der Liste spielt –, in Größe und Farbe der Album-Zeile. Ohne Cover steht es über dem Titel. Im Querformat über dem Cover in der linken Spalte.

## 1.1.1.104 — 2026-12-07

- Verwaltung → Fundus: neuer Abschnitt „Alle Benutzer“ ganz oben mit Dateien erfassen, Inhalte indizieren und OCR-Erkennung über alle Nutzer zusammen (fertige Schritte als „✓ Anzahl“), alle 30 s aktuell – nur für Admins. Die Fortschrittsanzeige in App und Fundus-Seite bleibt persönlich.

## 1.1.1.103 — 2026-12-07

- Fortschritt (App und Nextcloud-Seite): Ein fertiger Schritt zeigt nur noch „✓ Anzahl“ ohne Balken; Balken nur bei Schritten, die noch laufen. Auf der Nextcloud-Seite ist der noch offene Teil eines Balkens jetzt sichtbar (graue Spur auf grauem Grund fehlte).

## 1.1.1.102 — 2026-12-07

- OCR: Ein kleineres Ergebnis gilt nicht mehr als Fehler. Jo hat die als „viel kleiner“ abgelehnten PDFs geprüft (19–43 % der Originalgröße): gleicher Inhalt, gleiche Seiten, durchsuchbar. Nur ein fast leeres Ergebnis (unter 5 % oder unter 1 KB) wird noch abgelehnt. Seitenzahl, Lesbarkeit, Versionsverlauf und die Obergrenze bleiben geprüft.

## 1.1.1.101 — 2026-12-07

- „?“-Tabelle: Scrollen bewegte die Liste dahinter weiterhin (Jo, Safari und Chrome). Die Tabelle gilt jetzt wie jedes offene Blatt und jeder Dialog für die gemeinsame Scroll-Sperre (scrolllock.js): Solange sie offen ist, scrollt nur die Tabelle, die Liste bleibt stehen. Eigene Mausrad-/Finger-Abfangung der Tabelle entfernt. Neue Versionsnummer, damit der Browser die Dateien sicher neu lädt.

## 1.1.1.100 — 2026-12-07

- Suche: Ein einzelnes ? im Suchfeld blendet eine Tabelle aller Sucheingaben weich ein (App und Nextcloud-Seite), jede andere Eingabe blendet sie weich aus; für „?“ wird nicht gesucht. Hilfe und Tooltip des Suchfelds ergänzt.
- OCR: Ein unstimmiges Ergebnis heißt jetzt „Scan.ocrmypdf_error.pdf“ statt „Scan.pdf.ocrmypdf_error“ – es bleibt ein PDF und öffnet sich wie jedes andere. Solche Dateien kommen selbst nie in die OCR-Erkennung. Eine Datei mit dem alten Namen wird beim nächsten Versuch für dasselbe PDF entfernt.

## 1.1.1.99 — 2026-12-07

- Suche wie bei Google, deutsch und englisch: `-wort` und `-"wortgruppe"` lassen aus, `ODER`/`OR`/`|` für eines von beiden, Klammern gruppieren, `"a * b"` (* = ein oder mehrere Wörter), `a NAHE(5) b` / `AROUND(5)`, Zahlenbereich `100..500`, `titel:`/`intitle:`, `pfad:`/`inurl:`, `text:`/`intext:`. Wortanfänge zählen wie bei der normalen Suche.
- `typ:`/`ext:`/`filetype:` (Endung wie docx oder Art wie pdf, bilder, musik), `ordner:`/`site:`, `nach:`/`after:` und `vor:`/`before:` (Jahr, Monat, Tag) gelten statt Art, Ordner und Zeitraum im Filter; über der Liste steht dann „Aus dem Suchfeld: …“ (App und Nextcloud-Seite).
- Hilfe ergänzt.

## 1.1.1.98 — 2026-12-06

- „Kleine Scans vergrößern“ wählt jetzt jeder Nutzer selbst (persönliche Einstellungen → Fundus), standardmäßig aus. Der Schalter auf der Verwaltungsseite ist weg; ändert man ihn, bleibt die Warteschlange, wie sie ist.

## 1.1.1.97 — 2026-12-06

- OCR-Ordner wählt jetzt jeder Nutzer selbst: persönliche Einstellungen → Fundus mit Schalter „Text in meinen gescannten PDFs erkennen“, „In diesen Ordnern erkennen“ (Standard /, mehrere mit ; oder , getrennt) und „Diese Ordner auslassen“ (Standard leer; / ist dort nicht erlaubt – dafür gibt es den Schalter). Eine Änderung baut nur die Warteschlange dieses Nutzers neu auf. Der Abschnitt erscheint nur, wenn der OCR-Dienst eingerichtet ist; ist die OCR vom Administrator ausgeschaltet, steht dort ein Hinweis.
- Verwaltungsseite: Die beiden Ordnerfelder sind weg (Hinweis auf die persönlichen Einstellungen). Bisher dort eingestellte Ordner werden beim Update einmalig zum Startwert jedes Fundus-Nutzers, der noch nichts gewählt hat.
- Rote Hinweise auf Verwaltungs- und Einstellungsseite gut lesbar.

## 1.1.1.96 — 2026-12-06

- OCR-Erkennung: neues Feld „Diese Ordner auslassen“ (durch Komma getrennt, z. B. /Musik, /Fotos; samt Unterordnern). Beim Ändern wird die Warteschlange neu aufgebaut, ohne diese Ordner.
- OCR-Dienst nutzt jetzt alle Prozessorkerne des Servers (bisher fest 2). Fundus fragt das selbst ab; die Verwaltungsseite zeigt die Zahl hinter der ocrmypdf-Version. Der Installer richtet den Dienst neu ein (Dienst-Version 4).

## 1.1.1.95 — 2026-12-06

- Verwaltung → Fundus: Der Stopp-Hinweis der OCR-Erkennung ist gut lesbar – dunkle Schrift auf hellrotem Grund mit rotem Rand links (im dunklen Design hell auf dunkelrot).

## 1.1.1.94 — 2026-12-06

- Verwaltung → Fundus: Liste „Fehlgeschlagene PDFs“ (neueste zuerst, bis 200) mit Datum/Uhrzeit, Benutzer und Pfad als Link in die Dateien-App (öffnet den Ordner, die Datei markiert) und dem Grund darunter. Wird alle 30 s und nach „Erneut versuchen“/„Leeren“ aktualisiert.

## 1.1.1.93 — 2026-12-06

- OCR hält nicht mehr wegen eines einzelnen PDFs an: Ist das Ergebnis unstimmig (viel kleiner/größer, andere Seitenzahl, unlesbar) oder kann ocrmypdf das PDF nicht verarbeiten (z. B. verschlüsselt), wird nur dieses PDF rot als fehlgeschlagen markiert, die Datei bleibt unverändert, die übrigen laufen weiter. Ein unstimmiges Ergebnis liegt zum Ansehen neben der Datei als „<Name>.pdf.ocrmypdf_error“ und wird gelöscht, sobald das PDF später erkannt wird. Jede solche Datei steht auch im Nextcloud-Log.
- Alles angehalten wird weiterhin, wenn das Original nicht im Versionsverlauf liegt oder das Speichern scheitert. Der Hinweis dazu erscheint auf der Verwaltungsseite jetzt ohne Neuladen, und der Schalter springt auf aus.

## 1.1.1.92 — 2026-12-06

- OCR-Erkennung schneller: Fundus gibt dem OCR-Dienst jetzt bis zu 16 PDFs auf einmal statt 2. Vorher stand der Dienst zwischen zwei Hintergrundläufen (alle 5 Minuten) meist still – höchstens etwa 24 PDFs pro Stunde.
- Verwaltung → Fundus: Die Zahlen sind als „Alle Benutzer“ gekennzeichnet (die Zeile „OCR-Erkennung“ auf der Fundus-Seite zählt nur die eigenen PDFs – daher die Unterschiede). Dazu, wie viele gerade beim Dienst sind, eine Zeile mit dem Tempo (letzte Stunde, zuletzt fertig, geschätzte Restzeit); die Geschwindigkeitszeile wird jetzt auch alle 30 s erneuert.
- Fortschritt (App und Nextcloud-Seite): Die Zeile „OCR-Erkennung“ zeigt „… pro Stunde“.
- Hilfe: Spektrum-Pille (bewegt sich beim Spielen) und OCR-Tempo beschrieben.
- MiniMark 1.4.4.1 unverändert übernommen: eingebettet gibt es sich nicht mehr als eigene Web-App aus (kein eigenes Manifest, kein eigener Service Worker; ein früherer wird abgemeldet). Fundus' Service Worker und Caches bleiben unberührt.

## 1.1.1.91 — 2026-12-06

- Viewer: OCR-Knopf in der Titelzeile kleiner; er wächst unter der Maus wie alle anderen Knöpfe der Titelzeilen.

## 1.1.1.90 — 2026-12-06

- Musik-Player: Das echte Spektrum (Balken folgen der Musik) ist entfernt, auf allen Geräten wieder die animierte Pille. Der Ton läuft dadurch wieder direkt aus dem Browser – ⏮ ⏭ und ±15 s springen auch in Desktop-Safari sofort. Die Änderungen aus 1.1.1.65, 1.1.1.66, 1.1.1.80 (Android) und 1.1.1.89 sind damit zurückgenommen.

## 1.1.1.89 — 2026-12-06

- Musik-Player (Desktop-Safari): ⏮ ⏭ und ±15 s reagierten verzögert, und ein Stück der alten Stelle war noch zu hören. Der Ton läuft für die Spektrum-Pille durch Web Audio, wo Safari etwa eine halbe Sekunde puffert. Jetzt mit kürzester Latenz, und beim Sprung wird der alte Ton sofort abgeschnitten.

## 1.1.1.88 — 2026-12-06

- Titel, die nichts sagen („Foto“, „Scan“, „Untitled“, „Dokument1“ …), aus PDFs und Office-Dateien werden nicht mehr als Überschrift gezeigt – stattdessen der Dateiname. Schon gespeicherte solche Titel werden einmal entfernt.
- PDF-Viewer der App: Knopf „OCR“ links neben der Lupe bei erkannten PDFs (statt „· OCR Datum“ in der Titelzeile). Er legt den erkannten Text sichtbar über den Scan; das Datum steht im Tooltip. Fehlgeschlagen: rot, Grund im Tooltip.
- Verwaltungsseite: Geschwindigkeit der OCR-Erkennung – wie lange die letzten 20 PDFs brauchten, im Schnitt je Seite. Der Installer bringt den OCR-Dienst dafür auf den neuen Stand.

## 1.1.1.87 — 2026-12-06

- OCR-Erkennung: Ausschalten und ein anderer Ordner wirken jetzt sofort, auch auf einen Hintergrundlauf, der schon läuft. Bisher arbeitete ein laufender Lauf (bis zu einigen Minuten) mit den alten Einstellungen weiter und nahm noch PDFs des alten Ordners auf.
- Verwaltungsseite: Eine Anfrage, die nicht antwortet, hält spätestens nach 30 Sekunden nicht mehr alle folgenden auf (z. B. „Warteschlange leeren“).

## 1.1.1.86 — 2026-12-06

- WICHTIG, Fehler behoben: Nach der OCR-Erkennung fehlte das Original im Versionsverlauf. Fundus gab der neuen Datei ihr altes Datum zurück; Nextcloud benennt Versionen nach dem Datum und hielt das gesicherte Original deshalb für die aktuelle Datei. Jetzt bekommt die Datei das Datum der Erkennung.
- Neue Absicherung: Fundus ersetzt nur, wenn Nextclouds Versionen eingeschaltet sind, und prüft danach, ob das Original im Versionsverlauf steht. Fehlt es, legt Fundus das Original sofort zurück und hält die OCR-Erkennung an.

## 1.1.1.85 — 2026-12-06

- Verwaltungsseite, OCR-Erkennung: Knopf „Warteschlange leeren“ (zweimal klicken) – die wartenden PDFs kommen von der Liste, die Dateien bleiben unverändert; was der OCR-Dienst gerade bearbeitet, wird dort verworfen. Beim Wiedereinschalten wird der Ordner neu durchsucht.

## 1.1.1.84 — 2026-12-06

- Großer Musik-Player: Die ausgeblendete Titelleiste kommt auch zurück, wenn die Maus an ihren Platz fährt, und bleibt sichtbar, solange die Maus darauf liegt.

## 1.1.1.83 — 2026-12-06

- OCR-Erkennung: neuer Schalter „Kleine Scans vergrößern (genauer, langsamer)“ auf der Verwaltungsseite, Vorgabe an. Die Seiten werden mit 400 dpi erkannt – hilft bei Handyfotos und kleinen Scans; die Bilder im PDF bleiben unverändert. Der Installer bringt den OCR-Dienst dafür auf den neuen Stand.

## 1.1.1.82 — 2026-12-06

- OCR-Erkennung: Gelöschte Dateien zählen nicht mehr mit (Verwaltungsseite und Fortschrittsbalken) und verschwinden beim nächsten Hintergrundlauf aus der Liste.
- Das einmalige Neueinlesen der PDFs mit wenig Text gilt erst als erledigt, wenn es ganz durchgelaufen ist – ein abgebrochener Lauf holt es nach.

## 1.1.1.81 — 2026-12-06

- Nextcloud-Seite: Das Filter-Menü „Art“ öffnet sich über der Statuszeile unten (sie lag bisher darüber).
- Nextcloud-Seite: Kein Stern mehr am rechten Rand der Listeneinträge – der Stern am Bild genügt (auch für Alben).

## 1.1.1.80 — 2026-12-06

- OCR-Sicherheitsnetz: Jedes Ergebnis wird vor dem Ersetzen geprüft – lesbar, gleiche Seitenzahl, nicht viel kleiner oder größer als das Original, danach mit der erwarteten Größe gespeichert. Bei jedem Fehler (auch wenn ocrmypdf scheitert) hält die OCR-Erkennung an und schaltet sich aus; die Datei bleibt unverändert. Die Verwaltungsseite zeigt rot Datei und Grund, die Fortschrittsanzeige „angehalten – siehe Verwaltungseinstellungen“. Erst Wiedereinschalten setzt fort. Wurde gar kein Text erkannt (Foto, leere Seite), bleibt die Datei ebenfalls unverändert – das ist kein Fehler.
- PDF-Text: Text in einer OCR-Textschicht (ocrmypdf, viele Scanner-Apps) wurde bisher nicht gelesen – solche PDFs waren über ihren Inhalt nicht auffindbar. Jetzt schon; alle PDFs mit wenig Text werden einmal neu eingelesen. Scans, die schon eine Textschicht haben, schickt die OCR-Erkennung nicht mehr zu ocrmypdf.
- Spektrum-Pille: lief nach einer Weile im Hintergrund wie in Zeitlupe (Desktop und Android) – der Browser hatte die Bildfolge verworfen, nur noch viermal pro Sekunde kam ein Bild. Sie startet jetzt von selbst neu. Unter Android ist das echte Spektrum wieder an.

## 1.1.1.79 — 2026-12-06

- OCR-Ergebnis sichtbar: In der Liste (App und Nextcloud-Seite) steht bei erkannten PDFs „OCR“, bei fehlgeschlagenen rot „OCR fehlgeschlagen“ (Grund beim Darüberzeigen). Im Viewer der App steht unter dem Titel hinter dem Pfad „OCR“ mit Datum bzw. rot „OCR fehlgeschlagen“.

## 1.1.1.78 — 2026-12-06

- Fehler behoben: Die OCR-Erkennung hielt den ganzen Hintergrundlauf von Nextcloud auf, solange ocrmypdf an einem PDF arbeitete (bis zu 30 Minuten) – neue Dateien wurden so lange nicht eingelesen, auch bei anderen Nutzern. Jetzt arbeitet der OCR-Dienst selbstständig: Fundus gibt PDFs dort ab und holt fertige Ergebnisse beim nächsten Lauf ab; der Hintergrundlauf ist nach wenigen Sekunden fertig.
- Der Installer aktualisiert den OCR-Dienst dabei von selbst.

## 1.1.1.77 — 2026-12-06

- „Texterkennung“ heißt jetzt „OCR-Erkennung“ (Fortschrittsanzeige, Verwaltungsseite, Hilfe, Installer).
- Nextcloud-Seite: Zeilen der Fortschrittsanzeige, die gerade nichts zu tun haben („Wortlisten erstellen“, „Albumcover-Suche“), standen leer mit da – sie bleiben jetzt weg.

## 1.1.1.76 — 2026-12-06

- Installer: richtet den OCR-Dienst für die Texterkennung selbst ein bzw. aktualisiert ihn, wenn ocrmypdf auf dem Server ist (fehlt die deutsche Sprache, wird sie per apt nachinstalliert). Mit `--ocr` installiert er auch ocrmypdf; `--no-ocr` lässt den Dienst unberührt. Kein Befehl mehr von Hand.

## 1.1.1.75 — 2026-12-06

- Fehler behoben: Die Fundus-App (eigene App-Seite) brach seit 1.1.1.71 mit „Interner Serverfehler“ ab. Ursache: Texte der Verwaltungsseite mit Platzhaltern (%s) wurden für die App ohne Werte übersetzt – PHP verweigert das. Solche Texte nimmt die App nicht mehr mit.

## 1.1.1.74 — 2026-12-06

- Großer Musik-Player: Unter Album und Jahr stehen Format und Bitrate, z. B. „AAC · 256 kbit/s“ (Durchschnitt aus Dateigröße und Spieldauer; nahe an einer üblichen Rate wird diese gezeigt; .m4a weit über AAC-Raten heißt „ALAC“).
- Sperrbildschirm und Kontrollzentrum: ⏮ und ⏭ statt der 10-Sekunden-Sprünge; der Balken dort verschiebt die Stelle. Bei ausgeschaltetem Bildschirm geht ⏮/⏭ im selben Player weiter (wie das Ende eines Titels seit 1.1.1.73).

## 1.1.1.73 — 2026-12-06

- Fortschrittsanzeige (App und Nextcloud-Seite): eigener Balken „Texterkennung“ – wie viele PDFs dieses Nutzers schon erkannt sind, solange noch welche warten.
- Musik bei ausgeschaltetem Bildschirm (iPhone): Am Ende eines Titels geht es auch aus dem großen Player heraus im selben Player mit dem nächsten Titel weiter – bisher wurde dafür ein neuer Player gestartet, den iOS ohne Tipp manchmal ablehnte, und die Musik blieb stehen. Kommt der Bildschirm zurück, zeigt der Player den Titel, der gerade läuft.

## 1.1.1.72 — 2026-12-06

- Texterkennung: Auf der Verwaltungsseite lässt sich ein Ordner angeben („Nur in diesem Ordner“, z. B. /Scans; / = alle Dateien) – nur PDFs darin und in seinen Unterordnern werden erkannt. Wechselt der Ordner, wird die Warteliste neu gebildet. Die Texterkennung ist nach der Installation aus; Ordner und Sprachen lassen sich schon vor dem Einschalten einstellen.

## 1.1.1.71 — 2026-12-06

- Texterkennung (OCR) für gescannte PDFs: Ein Administrator schaltet sie in den Verwaltungseinstellungen unter „Fundus“ für alle Nutzer ein und wählt die Sprachen (Vorgabe Deutsch und Englisch). PDFs mit kaum Text je Seite bekommen dann im Hintergrund mit ocrmypdf eine unsichtbare Textschicht; die Datei wird ersetzt und behält ihr Datum, das Original liegt im Versionsverlauf. Seiten mit Text bleiben unverändert. Schon eingelesene Scans kommen beim Einschalten einmal dran.
- Dafür läuft auf dem Server ein kleiner Dienst (tools/ocr: einmal `sudo bash fundus_ocr_setup.sh`). Ist keiner eingerichtet – etwa auf einer gehosteten Nextcloud –, zeigt die Verwaltungsseite die Texterkennung gar nicht.
- Filter „Musik & Audio“: Beim Einschalten ist „Interpret“ gleich vorgewählt (App und Nextcloud-Seite).
- Verwaltungsseite: Zahlen (wartend, fertig, hatten schon Text, fehlgeschlagen) und „Fehlgeschlagene erneut versuchen“.

## 1.1.1.70 — 2026-12-06

- MiniMark 1.4.4.0 (unverändert übernommen): Die Suchleiste steht eingebettet direkt unter Fundus' Titelleiste – auf dem iPhone kein großer Abstand mehr, auch mit vorbesetztem Suchbegriff.

## 1.1.1.69 — 2026-12-06

- Spektrum-Pille: unter Android wieder das gleichmäßige Muster (echt lief sie nach ausgeschaltetem Bildschirm wie in Zeitlupe).
- Großer Musik-Player: Blendet sich die Titelleiste aus, nimmt ihr Platz die Farbe des Players an – kein weißer Balken mehr (helles und dunkles Design).

## 1.1.1.68 — 2026-12-06

- MiniMark 1.4.3.0 (neuer Stand, unverändert übernommen): Der Einrichtungsdialog „Arbeitsweise wählen“ erscheint in Fundus nicht mehr (Lesen, Bearbeiten, Erfassen).
- Liste: Das automatische Mitlaufen zum gespielten Stück (und die Pfeiltasten) hält den Eintrag oberhalb der Musikleiste unten.
- Großer Musik-Player: Die Titelleiste blendet sich nach 10 Sekunden aus; ein Tipp in den Player (nicht auf Knöpfe, Cover oder Zeitleiste) holt sie für weitere 10 Sekunden zurück.
- Spektrum-Pille: probeweise auch unter Android (Chrome) echt – bitte prüfen, ob die Musik bei ausgeschaltetem Bildschirm und in der Minileiste weiterspielt.
- Viewer (MiniMark, PDF, Bilder …): bleibt im sichtbaren Teil des Bildschirms, auch wenn auf dem iPhone die Tastatur die Seite hochschiebt – die Titelleiste bleibt oben.

## 1.1.1.67 — 2026-12-06

- Lautstärke-Regler im Player: am unteren Ende ein ×, das die Lautstärke sofort auf 0 setzt (stumm); bei 0 ist es gold. Der Regler bleibt dabei offen.

## 1.1.1.66 — 2026-12-06

- Spektrum-Pille am Rechner: Die Balken kleben nicht mehr oben. Messbereich der Analyse erweitert (−90 bis −10 dB statt −100 bis −30 dB, laute Bässe stießen an die Obergrenze), dazu ein Ausgleich je Band (Auto-Leveling): jeder Balken zeigt, wie weit sein Band über seinem Pegel der letzten gut einer Sekunde liegt – Schläge springen hoch, Balken fallen weich zurück; Lautstärke und leise Stellen gleicht das von selbst aus. An „Sunset Prophesy“ abgestimmt: im Mittel halbe Höhe, ganz oben etwa 12–15 % der Zeit (vorher 54 %).

## 1.1.1.65 — 2026-12-06

- Spektrum-Pille im großen Player: Am Rechner (Mac, Windows, Linux) folgen die sieben Balken der Musik selbst – Bässe links, Höhen rechts; die eingestellte Lautstärke wird herausgerechnet. Auf iPhone, iPad und Android bleibt die bisherige gleichmäßige Bewegung (dort hielte die Analyse die Musik bei gesperrtem Bildschirm an).
- Wechselt die Musik von selbst oder per Minileiste zum nächsten Stück, gleitet die Liste weich dorthin (vorher ein Sprung).

## 1.1.1.64 — 2026-12-06

- „Nur Favoriten“ wirkt jetzt: Die Suche des Servers bekam die Auswahl nicht weitergereicht (die Schnittstelle kannte den neuen Wert nicht) und lieferte deshalb wie bei „In Liste ganz oben“ alle Einträge.

## 1.1.1.63 — 2026-12-06

- Filter „Favoriten“ (App und Nextcloud-Seite): darunter klappen wie bei „Musik & Audio“ zwei Einträge auf – „In Liste ganz oben“ (voreingestellt, wie bisher: Favoriten oben, dann alle anderen) und „Nur Favoriten“ (nur Favoriten, in der gewählten Sortierung). „Nur Favoriten“ erscheint als eigener Chip und zählt im Filter-Zähler.

## 1.1.1.62 — 2026-12-06

- Ein Album öffnen, während Musik daraus läuft (aus der Alben- oder Interpretenliste): Das laufende Stück ist in der Stückliste markiert und in Sicht (vorher das erste Stück).
- Wechselt die Musik das Stück, während die Liste zu sehen ist (Minileiste ⏮ ⏭ oder nächstes Stück von selbst), wandert die Markierung mit – in Sicht gebracht nur, wenn die bisherige Markierung zu sehen war (eine von Hand anders gerollte Liste bleibt stehen).

## 1.1.1.61 — 2026-12-06

- MiniMark 1.4.3.0 (neuer Stand aus dem MiniMark-Chat) übernommen: Erweitertes MD ist jetzt auch in MiniMarks eigener Nextcloud-App immer eingeschaltet; für Fundus (eingebettet) unverändert immer an. Geändert gegenüber 1.1.1.57 nur index.html und changelog.md.

## 1.1.1.60 — 2026-12-06

- Minileiste → großer Player: Die Liste, aus der du kommst, markiert vorher das laufende Stück (oder sein Album) – Zurück zeigt danach den richtigen Eintrag, auch über mehrere Stufen (Player → Stückliste → Albenliste).
- Markierung nach Zurück: ein zweiter Versuch nach knapp einer halben Sekunde, falls Safari auf dem iPhone die Seitenposition erst nach seiner Wischbewegung zurücksetzt.

## 1.1.1.59 — 2026-12-06

- Markierung des laufenden Stücks: gilt jetzt in jeder Musikliste, auch in der Stückliste eines geöffneten Albums (vorher nur mit Buchstabenleiste). Die Liste rollt das Stück in Sicht, nachdem der Browser beim Zurück die alte Seitenposition wiederhergestellt hat – vorher stellte er die Liste danach wieder nach oben.

## 1.1.1.58 — 2026-12-06

- Liste (App und Nextcloud-Seite): Das ganze Cover, Clip-Bild oder Datei-Symbol schaltet den Favoriten-Stern um (vorher nur der kleine Stern); der Stern wird beim Drüberfahren größer. Geöffnet wird ein Eintrag mit einem Tipp auf seinen Text. Wischen zum Löschen beginnt weiterhin auch auf dem Bild.
- Player (Musik und Video): Die Knöpfe werden beim Drüberfahren größer wie die übrigen Knöpfe.
- App: Ein Tipp auf das Fundus-Zeichen oben links schaltet alle Filter aus, leert das Suchfeld und vergisst die Zurück-Schritte.
- Musikliste mit Buchstabenleiste: Nach dem Schließen des Players und beim Zurück aus einem Album ist das Stück markiert, das gerade spielt (in Interpret- und Albumlisten sein Album), und in Sicht gebracht.

## 1.1.1.57 — 2026-12-06

- MiniMark 1.4.3.0 übernommen (unverändert aus dem MiniMark-Chat; ohne Funktionsänderung gegenüber 1.4.2.1): Lizenzangaben im Manifest, eingebettet ist das Erweiterte Markdown immer eingeschaltet (keine Nachfrage, kein Hinweisbalken). Fundus' eigene minimark/.htaccess bleibt; deepl.php und dlcount.php der Web-Fassung gehören nicht in Fundus.

## 1.1.1.56 — 2026-12-06

Favoriten neu gebaut (statt der Einzelsicherungen aus 1.1.1.51–1.1.1.55):
- Ein Favoriten-Speicher für App und Nextcloud-Seite. Kein Stern hat mehr einen eigenen Stand: Liste, Listen für Zurück, Player, Musikleiste, Viewer, Dokumentfenster und Album-Sterne werden aus ihm gezeichnet.
- Server-Antworten tragen eine Stand-Nummer (Uhr des Servers); eine Antwort, die älter ist als das Bekannte, ändert nichts. Noch nicht gespeicherte Klicks liegen über dem Stand des Servers; lehnt der Server einen ab, gilt für diese Datei wieder sein Stand, spätere Klicks bleiben.
- Alben werden aus ihren Stücken gezählt: Der Server schickt zu jedem Album seine Stücke und zu jedem Stück sein Album.
- Nach dem Speichern wird die Liste nicht mehr neu geholt (nur unter „Favoriten“, damit die Reihenfolge stimmt); Zeilen werden wegen eines Sterns nie neu gezeichnet – keine verschluckten Klicks, kein Springen.
- Entfernt: Warten auf das Speichern, Verwerfen und Einrechnen von Antworten, Zählervergleiche, Nachtragen in gemerkte Listen.
- Neuer Belastungstest tests/fav_stress.js (langsamer Server, vertauschte Antworten, Ablehnungen; App und Seite) – läuft vor jeder Lieferung, die Favoriten oder Listen berührt. Wird nicht auf den Server übertragen.

## 1.1.1.55 — 2026-12-06

- Albumcover-Suche: Unter einem Album ohne Treffer, zu dem ein Dienst eine nächste Antwort kennt, steht „Übernehmen“: Das Bild dieser Antwort wird das Cover des Albums (Zeile und Zahlen sofort, zurück, falls es nicht klappt). Bei Alben, die vor dieser Version gesucht wurden, fragt Fundus dazu einmal neu nach. Schmale Bildschirme: Name oben, Knöpfe darunter.
- Favoriten: Listen warten nicht mehr, bis alle Umschaltungen gespeichert sind – ein Tipp auf ein Album gleich nach seinem Stern öffnet es sofort; noch nicht gespeicherte Umschaltungen werden in die Antwort des Servers eingerechnet. Vorher blockierte das Warten das Öffnen (beim Album-Stern setzt der Server alle Stücke einzeln, das dauert), weitere Tipps legten doppelte Schritte an, und Zurück sprang an den Anfang.

## 1.1.1.54 — 2026-12-05

- Liste springt nicht mehr an den Anfang: Jede Auffrischung im Hintergrund (Favorit gespeichert, Zurück, Änderung auf dem Server) holt so viele Einträge, wie gerade geladen sind, und die Liste bleibt beim aktuellen Eintrag stehen – App und Nextcloud-Seite, ein Weg für alle. Die App frischt jetzt auch lange Listen auf (vorher blieben sie bis zum Neuladen alt).
- Sterne reagieren beim ersten Tippen: Eine Antwort des Servers, die vor dem letzten Umschalten erfragt wurde, wird verworfen; Einträge, deren Stand der Server bestätigt, werden nicht neu gezeichnet (vorher wurde die Zeile unter dem Finger ersetzt, der Tipp ging verloren oder der Stern sprang kurz zurück).
- Nextcloud-Seite: Nach einer Auffrischung ohne Änderung lädt das Weiterscrollen nicht mehr vom Anfang.

## 1.1.1.53 — 2026-12-05

- App: Zurück aus einem Album in die Albenliste zeigt den Album-Stern so, wie er im Album zuletzt stand (voll, halb, leer) – sofort; danach holt die Liste den Stand vom Server. Das gilt für jede Liste, zu der man mit Zurück kommt, wenn sich unterwegs Favoriten geändert haben.
- Ein ganzes Album umgeschaltet (Albenliste oder „… Titel“): jedes seiner Stücke gilt auch im Player, in der Musikleiste und bei „nur Favoriten“ abspielen sofort als (kein) Favorit – Stücke, die man danach einzeln umgeschaltet hat, behalten ihren Stand.

## 1.1.1.52 — 2026-12-05

- update_fundus.sh: Signieren des iPhone-Kurzbefehls bis zu viermal (Pausen 3, 6, 10 s) – der erste Versuch scheiterte oft, weil macOS seinen Signierdienst erst startet. Scheitert es ganz, steht die Meldung von macOS dabei.

## 1.1.1.51 — 2026-12-05

- Alle Schalter zeigen die Änderung sofort, ohne auf den Server zu warten: Sterne in der Liste (App und Nextcloud-Seite, auch der Stern rechts in der Zeile der Seite), Stern am Player-Cover und im Dokumentfenster, Album-Stern, Sprache, Ortsnamen, Albumcover, „Alle neu suchen“, Ausschließen/Zurückholen von Alben, Bearbeiten/Fertig und die Schalter der Admin-Seite.
- Alle Änderungen gehen nacheinander und in der Reihenfolge der Klicks an den Server; keine geht verloren. Lehnt der Server ab, zeigt Fundus wieder den Stand des Servers.
- Ein Stern zeigt sich überall gleich: Liste, Player, Dokumentfenster, Musikleiste; der Album-Stern zählt die Stücke mit.
- Knöpfe in den Titelleisten (App oben, Viewer/Player, Kopf der Nextcloud-Seite, Dokumentfenster) werden beim Drüberfahren größer wie die Sterne.

## 1.1.1.50 — 2026-12-05

- Großer Player: der Favoriten-Stern oben in der Titelzeile ist weg; er steht nur noch am Cover.
- Stern hinter „… Titel“ (geöffnetes Album, App und Nextcloud-Seite): derselbe Stern wie an den Bildern, gleich groß, beim Drüberfahren größer. Ein Klick färbt ihn und die Sterne aller Stücke sofort um; lehnt der Server ab, springen sie zurück. Auch die Album-Zeilen der Nextcloud-Seite benutzen diesen Stern.
- Liste: in hohen Einträgen sitzt der Stern an der Ecke des Bildes, nicht mehr unten am Eintrag. Clips haben denselben kleinen Stern wie alle anderen Einträge.
- Bilder mit Rahmen (Text-Vorschau eines Clips): der ausgesparte Viertelkreis bekommt dieselbe Randlinie.

## v1.1.1.49 — 2026-12-05

- Favoriten-Stern sitzt mit seinem Mittelpunkt auf der rechten unteren Ecke des Bildes; das Bild ist darum als Viertelkreis ausgespart (Listen, großer Player, Musikleiste). Stern etwas kleiner, mit Abstand zur Aussparung.

## v1.1.1.48 — 2026-12-05

- Favoriten-Stern in einer ausgesparten Ecke von Cover, Clip-Bild und Datei-Symbol: grauer Umriss, golden bei Favoriten, leer sonst, beim Darüberfahren etwas größer; Klick schaltet um (Listen, großer Player). Musikleiste: nur Anzeige.

## v1.1.1.47 — 2026-12-05

- Kein Favorit: beim Darüberfahren erscheint am Bild (Liste, großer Player) ein leerer Stern; ein Klick macht den Eintrag zum Favoriten (Album: alle Stücke). Bei Touch-Bedienung aus.

## v1.1.1.46 — 2026-12-05

- Favoriten-Stern am Bild lässt sich wegklicken (Listen in App und Nextcloud-Seite, großer Player); beim Album gehen alle Stücke aus den Favoriten.
- Geöffnetes Album: Zusatz „Reihenfolge auf dem Album“ entfernt.

## v1.1.1.45 — 2026-12-05

- Album-Stern (geöffnetes Album, Album-Zeile der Nextcloud-Seite): schwarze Kontur, wenn halb oder ganz gefüllt.
- Favoriten-Sterne in den Listen so groß wie der Album-Stern; Stern am Cover des großen Players kleiner.

## v1.1.1.44 — 2026-12-05

- Favoriten-Stern: Kontur überall schwarz; in der Musikleiste unten rechts, etwas über das Cover hinaus.

## v1.1.1.43 — 2026-12-05

- Favoriten-Stern ohne Scheibe und Ring: goldener Stern mit feiner Kontur – schwarz im hellen, weiß im dunklen Design (Player und Musikleiste immer weiß).

## v1.1.1.42 — 2026-12-05

- Favoriten-Stern: Ring schwarz auf hellem, weiß auf dunklem Grund (statt Gold); im Player und in der Musikleiste immer weiß.

## v1.1.1.41 — 2026-12-05

- Weniger Anfragen an den Server, solange nichts passiert: Änderungen und Fortschritt einmal pro Minute statt alle 10 bzw. 20 Sekunden, bei Bedienung sofort (höchstens alle 10 Sekunden). Soll iOS helfen, nach dem Wechsel ins WLAN eine langsame Mobilfunkverbindung aufzugeben. Abschaltbar im Code (QUIET_POLL).

## v1.1.1.40 — 2026-12-05

- Favoriten-Stern am Bild besser sichtbar: größer, weiter außerhalb des Bildes, mit Goldring (Listen in App und Nextcloud-Seite, Player, Musikleiste).

## v1.1.1.39 — 2026-12-05

- App-Daten: getestet bis Nextcloud 35 (Jos Server: 35.0.3).

## v1.1.1.38 — 2026-12-05

- MiniMark 1.4.2.0 übernommen: AGPL-3.0-or-later (minimark/COPYING), Hunspell unter LGPL 2.1, Emojis nur noch als Unicode (keine Bilder von GitHub, keine Verbindung nach außen).

## v1.1.1.37 — 2026-12-05

- Verwaltungseinstellungen → Fundus: Internetdienste erlauben, Ortsnamen-Server, Cover-Dienste einzeln (MusicBrainz, Deezer, Apple). Bestehende Installation: alles bleibt erlaubt; neue: alles aus.
- App: Schalter für Ortsnamen und Albumcover ausgegraut, wenn der Administrator sie abgeschaltet hat.
- App-Store: Lizenztext (COPYING, AGPL-3.0-or-later), Autor und Adressen in info.xml, Paket-Skript tools/make_release.sh (signiert).
- Player: blieb schwarz, wenn im Hintergrund zum nächsten Titel gewechselt wurde – behoben.

## v1.1.1.36 — 2026-12-05

- Favoriten: ganzes Album auf einmal – Stern im geöffneten Album (App und Nextcloud-Seite) und in der Album-Zeile der Nextcloud-Seite; vorher traf der Stern der Album-Zeile nur einen Titel.

## v1.1.1.35 — 2026-12-05

- Favoriten-Stern überall gleich am Bild: Nextcloud-Seite (statt dauerhaft rechts in der Zeile), Cover im Player, Cover in der Musikleiste.

## v1.1.1.34 — 2026-12-05

- Albumcover: zweiter, unscharfer Durchgang bei Apple und Deezer (Interpret + Album frei, Wörter des Albumnamens im Treffer, nur eindeutige Treffer).
- Albumcover: verstümmelte Umlaute nach Zeichensatz-Umstellung werden für die Suche repariert.
- Liste „ohne Treffer“ zeigt die nächste Antwort der Dienste; alle bisherigen Fehlschläge werden einmal neu gesucht.

## v1.1.1.33 — 2026-12-05

- Albumcover: Fortschrittszeile und Statuszeile heißen „Albumcover-Suche … von … Alben“ – die Zahl zählt gesuchte Alben (geladen + ohne Treffer), nicht geladene Cover.

- Player: AirPlay vollständig entfernt – keine Lautsprecher-Adressen mehr (Server-Adressen abgeschaltet, auch schon ausgegebene), kein AirPlay-Zeichen; Musik darf nicht mehr an AirPlay-Lautsprecher gehen.

## v1.1.1.32 — 2026-12-05

- Liste (App): der Favoriten-Stern steht an Cover, Clip-Bild oder Datei-Symbol statt vor dem Titel.

## v1.1.1.31 — 2026-12-05

- Player: Lautsprecher-Auswahl entfernt (nicht stabil). Stattdessen zeigt ein goldenes AirPlay-Zeichen im Player und in der Leiste unten, wenn die Musik über AirPlay läuft.
- AirPlay über das System: die Lautsprecher bekommen automatisch die signierten Adressen; zurück auf dem Gerät nehmen neue Titel wieder die normale Adresse.

## v1.1.1.30 — 2026-12-05

- Musik: Alben mit Namen ohne suchbare Wörter („#1's“, „21“, „X“) öffnen sofort statt nach 10–20 s.

## v1.1.1.29 — 2026-12-05

- Player (iPhone): Blättern zwischen Titeln springt nicht mehr – das Cover gleitet Bild für Bild, auch wenn das iPhone kurz beschäftigt ist; das neue Cover wird vorher fertig vorbereitet.
- Konto-Menü: „Alle neu suchen“ steht in der Zeile hinter den Zahlen.

## v1.1.1.28 — 2026-12-05

- Konto-Menü: Knopf „Alle ohne Treffer neu suchen“ nimmt alle Alben ohne Treffer wieder in die Cover-Suche.

## v1.1.1.27 — 2026-12-05

- Albumcover: Alben, die neu gesucht werden, zählen im Konto-Menü als „offen“; der Fortschrittsbalken läuft dafür mit.

## v1.1.1.26 — 2026-12-05

- Albumcover: Sampler („Various“, „VA“, „Diverse“ …) werden nur nach dem Albumtitel gesucht (MusicBrainz über „Various Artists“).
- Albumcover: Zusätze wie „CD 1 v 2“, „[Deluxe Edition]“, „(Remastered)“ werden vor der Suche abgeschnitten.
- Bisher nicht gefundene Alben werden einmal neu gesucht.

## v1.1.1.25 — 2026-12-05

- AirPlay: Lautstärke-Knopf öffnet den AirPlay-Dialog mit den Reglern der Lautsprecher.
- Albumcover: früher nicht gefundene Alben werden mit allen drei Diensten neu gesucht; iTunes-Suche verbessert.
- Konto-Menü: ausgeschlossene Alben lassen sich wieder in die Suche aufnehmen.

## v1.1.1.24 — 2026-12-05

- Viewer: Blättern beginnt erst, wenn die neue Seite fertig gezeichnet ist (iPhone).
- App: Lizenzinformationen öffnen über dem Konto-Dialog, der danach wieder sichtbar ist.
- AirPlay: Lautsprecher bekommen eine 12 Stunden gültige, signierte Adresse für die Musik (sie können sich nicht anmelden).

## v1.1.1.23 — 2026-12-05

- Viewer: Blättern auf dem iPhone gleitet weich (neue Animationstechnik).

## v1.1.1.22 — 2026-12-05

- Nextcloud-Seite: Versionsnummern stehen in der zweiten Fußzeile wie in der App.

## v1.1.1.21 — 2026-12-05

- Nextcloud-Seite: „Lizenzinformationen“ steht beim Claude-Satz; Esc schließt jedes Fenster wie sein × (abbrechen, nichts gespeichert).

## v1.1.1.20 — 2026-12-05

- Lizenzinformationen als eigenes Fenster (Nextcloud-Seite: Statuszeile, App: Versionszeile im Konto-Dialog) statt der langen Paketzeile.
- Nextcloud-Seite: Fenster blenden weich ein.

## v1.1.1.19 — 2026-12-05

- Suchfeld leeren in Interpret-/Album-/Titel-Listen: die Liste bleibt jetzt wirklich beim gezeigten Eintrag.
- Konto-Dialog und Nextcloud-Seite: verwendete Pakete mit Link zur Projektseite und Lizenz.

## v1.1.1.18 — 2026-12-05

- Nextcloud-Seite: „Albumcover“ in der Statuszeile vor „PDF-Text“.

## v1.1.1.17 — 2026-12-05

- Nextcloud-Seite: Statuszeile zeigt den Stand der Albumcover.

## v1.1.1.16 — 2026-12-05

- Albumcover: Fortschritt zeigt nur echte Zahlen und bewegt sich mit jedem Album; Suche läuft länger je Runde.
- Nextcloud-Seite: Statuszeile mit den Versionsnummern bleibt unten immer sichtbar.

## v1.1.1.15 — 2026-12-05

- Konto-Menü: Album ausschließen wirkt sofort; die Liste „ohne Treffer“ ist beim Öffnen immer zugeklappt.

## v1.1.1.14 — 2026-12-05

- Albumcover: zuerst Deezer, dann Apple (iTunes), zuletzt MusicBrainz – deutlich schneller.
- Fortschrittsbalken „Albumcover“ in App und Nextcloud-Seite; endet auch, wenn Alben dreimal fehlschlugen (sie stehen dann unter „ohne Treffer“).
- Konto-Menü: Alben dauerhaft von der Cover-Suche ausschließen.
- Player: „Nur Favoriten“ mit nur einem Favoriten und „Liste wiederholen“ spielt diesen Titel wieder von vorn.

## v1.1.1.13 — 2026-12-05

- Albumcover aus dem Internet: „Neu suchen“ funktioniert auch, während die Hintergrundsuche läuft; ein langsames Cover-Archiv hält die Suche nicht mehr auf.

## v1.1.1.12 — 2026-12-05

- Konto-Menü: Stand der Albumcover aus dem Internet, Liste der Alben ohne Treffer mit „Neu suchen“.

## v1.1.1.11 — 2026-12-05

- Viewer: Blättern von Stück zu Stück gleitet weich (beide Seiten als ein Streifen, sanfte Kurve).
- A–Z-Leiste: Der Buchstabe der gerade sichtbaren Einträge ist markiert.
- Albenliste: goldener Stern am Cover, wenn das Album Favoriten enthält (voll: alle, halb: einige).
- Suchfeld leeren in Interpret-/Album-/Titel-Listen: die Liste bleibt beim gerade gezeigten Eintrag stehen.

## v1.1.1.10 — 2026-12-04

- Musik: Stücke ohne eigenes Cover zeigen das Cover eines anderen Stücks desselben Albums.

## v1.1.1.9 — 2026-12-04

- AirPlay-Auswahl (Safari) erscheint mit ihrer Spitze am Lautsprecher-Knopf.
- Lautstärke-Regler im Player (Tipp auf den Lautstärke-Knopf), unten = stumm; auf iPhone/iPad weiter nur Stummschalten; schließt sich nach 5 s ohne Bedienung.

## v1.1.1.8 — 2026-12-04

- A–Z-Leiste: Ziehen über mehrere Buchstaben landet direkt beim richtigen Buchstaben (kein Zwischenstand im alten Bereich).
- Albumcover aus dem Internet (MusicBrainz / Cover Art Archive) für Alben ohne Cover – im Konto-Menü einschaltbar, falsche Cover im Player entfernbar.
- Player: Lautsprecher-Knopf (Ausgabegerät, AirPlay), nur sichtbar wenn der Browser wählen kann.
- Blättern mit Trackpad / Magic Mouse: ein Wischen = ein Titel.

## v1.1.1.7 — 2026-12-04

- Zurück in die Liste sofort, ohne neues Laden (Cover bleiben).
- Favoriten-Stern im Player schaltet sich nicht mehr von selbst ein, wenn ein Titel Favorit wird.

## v1.1.1.6 — 2026-12-04

- Listen als gleitendes Fenster: Sprung mit der A–Z-Leiste und Zurück laden nur den Bereich um die Stelle; beim Scrollen wandert das Fenster mit, die sichtbaren Einträge bleiben stehen.

## v1.1.1.5 — 2026-12-04

- A–Z-Leiste: Sprung lädt in einer Anfrage, die Liste flackert nicht mehr.
- Zurück aus Album oder Ordner: die Liste steht wieder an derselben Stelle.

## v1.1.1.4 — 2026-12-04

- Musik-Listen (Interpret, Album, Titel): Leiste A–Z rechts zum Springen, alphabetische Sortierung ohne Suchwort, kleine Buchstaben-Überschriften in der Liste.

## v1.1.1.3 — 2026-12-04
- Player: the star sits evenly between the spectrum pill and the repeat button.

## v1.1.1.2 — 2026-12-04
- Music bar slides in from below and out again.
- Player: star "favourites only" between the spectrum pill and repeat; faint when the list has no favourites.
- Paging music: covers and tags show at once (neighbours preloaded, the album's picture kept).

## v1.1.1.1 — 2026-12-04
- Music player in landscape: in a narrower window the cover shrinks instead of the controls; the play button stays round.

## v1.1.1.0 — 2026-12-04
- Version raised to 1.1.1.0 (same state as 1.1.0.91).
- MiniMark 1.4.1.0 embedded.

## v1.1.0.91 — 2026-12-04
- Viewer find bar: MiniMark's colours in light and dark mode (it stayed white in dark mode).

## v1.1.0.90 — 2026-12-04
- Music: an album's favourites keep their place among its songs (they were split off before 1.1.0.89 and moved to the front in 1.1.0.89).

## v1.1.0.89 — 2026-12-04
- Music: an album's favourites come first among its songs (opened album and the music list).

## v1.1.0.88 — 2026-12-04
- Music: paging (swipe, arrow keys, arrows) follows the repeat button – shuffle picks at random, "list" wraps; the 15 in the jump buttons centred; a title opened from another list goes on with that list.

## v1.1.0.87 — 2026-12-04
- Nextcloud page menu: "Open or install Fundus in the browser".
- Icon addresses carry their own icon version instead of the app version: Chrome and Edge no longer report "App update available" with every release.

## v1.1.0.86 — 2026-12-04
- Music bar: a × to stop the music and hide the bar.

## v1.1.0.85 — 2026-12-04
- Music player: volume, spectrum pill and repeat on the grid of the buttons above, with more room; in landscape the paging arrow no longer covers the remaining time.

## v1.1.0.84 — 2026-12-04
- Music player: new 15 s icons, bigger buttons, a small animated spectrum pill below play/pause (still when paused).

## v1.1.0.83 — 2026-12-04
- Music player: 15 s back / on buttons beside play; volume and repeat moved to a row below.

## v1.1.0.82 — 2026-12-04
- Two-finger swipe back: no longer set off by a slightly slanted scroll; one swipe goes back one step only (it went on from the list behind).
- The list loads on by itself near its end (no "Show more"), in the app and on the Nextcloud page; in long lists rows far off screen are emptied and filled again on the way back.

## v1.1.0.81 — 2026-12-04
- MiniMark 1.4.0.16 embedded: thin, quiet scroll bars on Windows and Linux.
- Windows/Linux: no page scrollbar in the app (it showed a second bar behind the viewer); inner areas get a thin one.

## v1.1.0.80 — 2026-12-04
- Music player fits the screen: in landscape the whole cover on the left, title and controls (further apart) on the right; follows turning the device.

## v1.1.0.79 — 2026-12-04
- Album rows: "Artist · Album" as the title, the year alone below.

## v1.1.0.78 — 2026-12-04
- Artist without search words: albums listed by artist A–Z, then by year.
- Swipe back in the list (as out of the player): from an album to the albums, from a folder, and on through earlier steps.

## v1.1.0.77 — 2026-12-04
- Repeat button: new state "Shuffle" – the songs of the list in random order, each once per round; ⏮ goes back.

## v1.1.0.76 — 2026-12-04
- Music bar: the cover opens the player of the song playing (over its album list).
- While music plays, a song chosen in the list starts at once.
- Paging music: the next title slides in right behind the one going out.

## v1.1.0.75 — 2026-12-04
- App: music keeps playing in the background while you search; a bar at the bottom with cover (back to the album), previous, play/pause and next.
- Media keys control the background music.

## v1.1.0.74 — 2026-12-04
- Fix: an opened album showed no songs in larger music collections.

## v1.1.0.73 — 2026-12-04
- Artist and Album list albums; an album opens like a folder with its songs in album order (app and Nextcloud page).
- Title lists the matching songs.
- Turning "Music & audio" off also clears Artist/Album/Title and an opened album.

## v1.1.0.72 — 2026-12-04
- Songs of an album stay together in album order (disc, track); albums follow the chosen sort.
- Track and disc numbers read from ID3v2, ID3v1.1, MP4, FLAC/OGG; music files read once more.
- Fix: tag slots were misread when the first or last tag was empty.

## v1.1.0.71 — 2026-12-04
- Artist/Album/Title buttons: only music stays in the list while one is on, even with other kinds ticked.

## v1.1.0.70 — 2026-12-03
- Music player redesigned (gold progress, times row, prev/play/next); volume left, repeat right.
- Auto-advance to the next music title in the list (photos/videos skipped); ⏭ starts the next title at once.
- Repeat button: off / list / one title, stored per device.

## v1.1.0.69 — 2026-12-03
- Music: Fundus' own player bar – play/pause, time, a bar showing what is loaded and what has played with the position always visible (tap or drag to move), sound on/off; the same in every browser.

## v1.1.0.68 — 2026-12-03
- Reading music for the search is faster: the embedded cover (often several MB per song) is no longer read while indexing, only noted; the tags are read frame by frame.

## v1.1.0.67 — 2026-12-03
- Music pages like photos and videos: arrow buttons, "2 of 3", ← →, media keys and a sideways swipe (not on the player's bar).

## v1.1.0.66 — 2026-12-03
- Music (MP3, M4A/AAC/ALAC, FLAC, OGG/Opus): title, artist, album and year are read from the file (no new library) and searchable; the embedded album cover shows in the list (app and page), large in the player with the tags, and in the system's media controls. Music files are read once after the update.
- Filter: with "Music & audio" chosen, "Artist", "Album" and "Title" appear right after it (own colour, opening and closing softly): the words are then looked for in that tag only.

## v1.1.0.65 — 2026-12-03
- Media keys act only while a video or a sound file is shown (play/pause, previous to the start); with a photo they do nothing. A sound file shows its name in the system's media controls too.

## v1.1.0.64 — 2026-12-03
- Media keys next / previous page with photos too, not only with videos.

## v1.1.0.63 — 2026-12-03
- Media key "previous": first back to the start of the video, pressed again at the start the previous photo or video (as music players do); "next" goes to the next one.

## v1.1.0.62 — 2026-12-03
- Video viewer: the keyboard's media keys (Mac and Windows) and the system's media controls play / pause the shown video; next / previous go to the next / previous photo or video. The video's name shows in the system's media controls.

## v1.1.0.61 — 2026-12-03
- Photo/video viewer: Space plays or pauses a video; ← → go to the previous / next photo or video also after a click into the video. Help: keys table.

## v1.1.0.60 — 2026-12-03
- PDF viewer: stepping through matches no longer leaves a white page with only the orange mark on it. A page that came back into view while its drawing was being cancelled is drawn again; pages flown past while gliding are not drawn at all (they had filled the queue).

## v1.1.0.59 — 2026-12-03
- MiniMark 1.4.0.15 embedded. In the app's PDF and text viewer the step to the next / previous match (Enter, Shift+Enter, the arrow buttons) glides like in MiniMark – same timing and curve; the first match while typing and on opening stays immediate; "reduce motion" jumps; a match already in sight is not scrolled to.

## v1.1.0.58 — 2026-12-03
- MiniMark 1.4.0.14 embedded. The keys go to the document the same way in every MiniMark view: Fundus asks MiniMark (focusDoc) instead of guessing its elements – arrows, page keys and space scroll program files (xml, py, json, cpp) as well as Markdown, at opening and after Esc in the find bar.

## v1.1.0.57 — 2026-12-03
- Arrow keys in the list (app and Fundus page): the marked row is shown below the head that stays at the top, no longer under it; the first row scrolls the list to its very top.

## v1.1.0.56 — 2026-12-03
- One way for the keys to reach what a viewer shows (MiniMark, PDF, text), when it opens and after the find bar closes. Also fixed: a PDF or text opened without a search – the arrow keys scrolled the list behind the viewer instead of the document.

## v1.1.0.55 — 2026-12-03
- After leaving the find field with Esc, the arrow keys scroll the text again (MiniMark, PDF and text viewer); in MiniMark's edit mode the cursor stays in the text as before.

## v1.1.0.54 — 2026-12-03
- Fundus page: the time left shows also while a few files wait (they counted as an open job without pace, so it stayed at "being estimated").
- Opened from a Fundus search on a computer: the cursor is in the find field (MiniMark, PDF and text), so Enter / Shift+Enter go to the next / previous place at once. On phones and tablets as before (no on-screen keyboard).

## v1.1.0.53 — 2026-12-03
- Mac app: a sideways trackpad swipe on the list no longer pages the browser back (the whole app slid away to the right). The app's own sideways swipes (rows, pictures, viewer) work as before.

## v1.1.0.52 — 2026-12-03
- The word lists are a third row in the usual progress display ("Making word lists", with bar, count and time left) on the page and in the app; folded, the line shows the step still open. The separate display of 1.1.0.51 is gone.

## v1.1.0.51 — 2026-12-03
- Making the word lists for what was read before is much faster: short texts are only marked (all of a batch at once, their text is not read), the lists of a batch are saved together.
- Progress: while the word lists are being made, the Fundus page and the app show "Making word lists for the search: … of …" with a bar; searching works meanwhile.

## v1.1.0.50 — 2026-12-03
- "Best match" no longer reads the whole texts of the best 300 hits: long texts (over 32 KB) keep a list of their words (about 6–7 % of the text), and the check whether a word stands in a text as typed reads that list. Same order as before; a word with other characters (e-mail, v1.1) is still looked for in the text. Lists for what was read before are made once from the stored texts (in the background, or at once with occ fundus:index).

## v1.1.0.49 — 2026-12-03
- The list "Code" without a search word is fast: program files carry the mark kind = 'code' in the index (set when a file is read or renamed; all existing entries are marked once after the update, in the background, and again when the list of program endings changes). Before, the database compared every name with 268 endings (7.3 s on Jo's server).

## v1.1.0.48 — 2026-12-03
- MiniMark 1.4.0.13 embedded: find no longer counts hidden places (folded header), marks in program files of any size, typing stays fluid in large files.

## v1.1.0.47 — 2026-12-03
- Viewer find field (PDF, text): the recently used words show below it as in MiniMark – tap takes one, × removes it, ↓/↑/↩/Esc. Built on the same list component as the search history (js/history.js) instead of the browser's datalist; one shared list with MiniMark's find field.
- MiniMark 1.4.0.12 embedded (lists of recent words in its find and replace fields).

## v1.1.0.46 — 2026-12-03
- MiniMark 1.4.0.11 embedded (its change concerns only the desktop app; the web part differs by version number only).

## v1.1.0.45 — 2026-12-03
- MiniMark 1.4.0.10 embedded: in program files (JSON, scripts …) found words are now highlighted (yellow, current one orange), both for the own find bar and for the words of the Fundus search.

## v1.1.0.44 — 2026-12-03
- MiniMark 1.4.0.9 embedded: text files with an appended binary part (e.g. the Fundus installer) open as text, the binary part is written back unchanged on save; stray control characters (e.g. from PDF conversion) are removed on open with a notice.

## v1.1.0.43 — 2026-12-03
- Nach dem Schließen einer Datei springt die Liste nicht mehr von selbst zum verlassenen Eintrag zurück.

## v1.1.0.42 — 2026-12-03
- PDFs und Textdateien zeigen beim Laden dieselbe Ladekarte wie alle anderen Dateien.
- Intern vereinheitlicht: Öffnen-Regeln, Hervorhebung der Suchwörter, Favoriten-Stern, Tastatursteuerung der App.
- „Öffnen“ nach dem Erfassen eines Office-Dokuments nutzt Nextcloud Office.

## v1.1.0.41 — 2026-12-03
- Betrachter schließen: auch Nextcloud Office gleitet jetzt weich hinaus, wie Bilder, PDFs und MiniMark (ein gemeinsamer Ablauf für alle).

## v1.1.0.40 — 2026-12-03
- Nextcloud Office: „Zurück“ zeigt die Liste sofort, ohne weiße Pause.

## v1.1.0.39 — 2026-12-03
- Nextcloud Office: „Zurück“ nach Benutzung des Office-Menüs führt wieder zur Liste (vorher weißer, eingefrorener Bildschirm auf dem iPhone); der Office-Knopf „Dokument schließen“ ist am Computer ausgeblendet.

## v1.1.0.38 — 2026-12-03
- Office-Diagnose nur noch bei eingeschalteter Diagnose (Kontomenü).

## v1.1.0.37 — 2026-12-03
- Nextcloud Office: Ladekarte „Office-Anwendung wird gestartet …“, die Ansicht erscheint sobald das Dokument da ist; Office-Zurückpfeil auf dem iPhone ausgeblendet.

## v1.1.0.36 — 2026-12-03
- Nextcloud Office: statt des Server-Ladebilds die Fundus-Ladekarte, bis das Dokument da ist; die Symbole der Office-Leiste zucken nicht mehr; Tipp auf den Titel zeigt eine Diagnose zum Office-Zurückpfeil.

## v1.1.0.35 — 2026-12-03
- Suche im Betrachter: ohne vorherige Fundus-Suche steht das zuletzt gesuchte Wort im Feld, frühere Wörter werden zur Auswahl angeboten.

## v1.1.0.34 — 2026-12-03
- ⌘F / Strg+F öffnet im PDF- und Textbetrachter die Fundus-Suche (statt der Browser-Suche); in der Liste geht es ins Suchfeld.

## v1.1.0.33 — 2026-12-03
- Erfasste Dokumente und PDFs erscheinen nach wenigen Sekunden in der Liste (vorher erst nach dem Hintergrundlauf); die Liste lädt nach dem Erfassen selbst nach, bis der neue Eintrag da ist.
- App: nach einem Update meldet sie einmal „Fundus wurde auf Version … aktualisiert“.

## v1.1.0.32 — 2026-12-03
- Erfassen einer PDF-Adresse (z. B. über Fundus+ aus Safari): das PDF wird als Dokument im gewählten Ordner gesichert statt eines leeren Clips.

## v1.1.0.31 — 2026-12-03
- Nextcloud Office: zweiter Anlauf, den eigenen Zurück-Pfeil von Office auszublenden (mehr Wege, auch über seine Lage oben links).

## v1.1.0.30 — 2026-12-03
- „Angepinnt“ heißt jetzt „Favoriten“; statt der Nadel ein Stern (Umriss, als Favorit golden gefüllt). App, Seite, Hilfe.

## v1.1.0.29 — 2026-12-03
- Filter „Angepinnt“: zeigt jetzt alle Einträge, die angepinnten zuerst (in der gewählten Sortierung). Ohne diesen Filter bleibt die normale Reihenfolge.

## v1.1.0.28 — 2026-12-03
- Nextcloud Office in der App: der eigene Zurück-Pfeil von Office wird ausgeblendet; zurück geht es über Fundus.

## v1.1.0.27 — 2026-12-03
- Angepinnte Einträge stehen in der Liste ganz oben, untereinander in der gewählten Sortierung (App und Seite).
- iPhone: Titelleisten etwas tiefer, Titel und Knöpfe liegen nicht mehr in der Unschärfe unter der Statusleiste.

## v1.1.0.26 — 2026-12-03
- Nextcloud Office: ein Tipp auf „Zurück“ führt direkt zur Liste (vorher mehrere Tipps, dazwischen der leere Server-Hintergrund).

## v1.1.0.25 — 2026-12-03
- Videos: die Ladekarte verschwindet nach spätestens 2,5 s, wenn das iPhone nichts lädt, und liegt nicht mehr über dem Play-Knopf.

## v1.1.0.24 — 2026-12-03
- Filterliste: „Clip“ und „Ordner“ folgen direkt auf „Angepinnt“.

## v1.1.0.23 — 2026-12-03
- Filter: der Filterdialog zeigt immer alle Arten, auch während einer Suche.
- Bilder und Videos zeigen beim Laden dieselbe Ladekarte („Laden“) wie andere Dateien.
- Videos: die Ladeanzeige verschwindet, sobald das Vorschaubild da ist (vorher drehte er auf dem iPhone dauerhaft weiter).

## v1.1.0.22 — 2026-12-03
- Filter „E-Mail“ wieder aufgenommen; „E-Mail“ und „Sonstige“ stehen am Ende der Liste.

## v1.1.0.21 — 2026-12-03
- Word-, Excel-, PowerPoint- und LibreOffice-Dateien öffnen sich in der App in Nextcloud Office (lesen und bearbeiten). Ohne Nextcloud Office auf dem Server wie bisher in Nextcloud.

## v1.1.0.20 — 2026-12-03
- Word-/Excel-Dateien zeigten in der App nur Zeichensalat; sie öffnen wieder in Nextcloud.
- Wischen zu einem Video: Video wird sofort angestoßen, Vorschaubild vom Server, Drehkreisel bis zum ersten Bild, nach 4 s erneuter Versuch.
- Filter: alphabetisch sortiert, „Nur Dateinamen“ heißt „Dateinamen“, „E-Mail“ entfällt.

## v1.1.0.19 — 2026-12-02
- Fotodaten-Fenster in der App fährt von unten hinein und wieder hinaus (Tipp auf (i) oder den Griff) und lässt sich am Griff nach unten wegschieben.

## v1.1.0.18 — 2026-12-02
- Filter: „Bilder“ und „Videos“ zu einem Filter „Bilder & Videos“ zusammengefasst (App und Nextcloud-Seite). Ein früher gespeichertes „Bilder“ oder „Videos“ wird automatisch zu „Bilder & Videos“.

## v1.1.0.17 — 2026-12-02
- Neu: (i)-Knopf bei Fotos und Videos zeigt Aufnahmedatum, Ort (mit Kartenlink), Kamera, Objektiv, Belichtung, Brennweite und Größe; bei Videos Länge und Auflösung. In der App im Viewer-Kopf (Blatt über dem Bild, bleibt beim Blättern offen, Esc schließt), auf der Nextcloud-Seite in der Zeile (Dialog).
- Server: neue Schnittstelle `/api/exif`.

## v1.1.0.16 — 2026-12-02
- PDF viewer (app): the + / − buttons are gone (zooming is by pinch, double tap, Ctrl/⌘ + wheel or the trackpad). The pill at the bottom shows only the page in view ("Seite 18") – "1 / 204" looked like a count of finds. Taps go through it to the PDF.
- Help: adjusted.

## v1.1.0.15 — 2026-12-02
- App: a note or clip opened from a search showed two counts – MiniMark's find bar at the top and a second pill at the bottom with other word forms (e.g. 371 and 352). The app no longer hands MiniMark its own marks; the find bar is the only one, as on the Nextcloud page.

## v1.1.0.14 — 2026-12-02
- MiniMark 1.4.0.8 included: typographic quotes („…“, “…”, «…») mark a word sequence in MiniMark too – the same places as in Fundus.

## v1.1.0.13 — 2026-12-02
- One set of search rules everywhere – the list, the Nextcloud page, the find bar for PDFs and text files and MiniMark (1.4.0.7 included): words each on their own, "quoted words" in this order with any spaces, hyphens or line breaks between them; „typographic quotes“ count as quotes too (the iPhone keyboard makes those). "long-term" now finds the same places as "long term". MiniMark gets the search word with its quotes and counts the same places as Fundus.
- Help: the magnifier follows the same rules as the search.

## v1.1.0.12 — 2026-12-02
- A note or clip opened from a Fundus search starts with MiniMark's find bar open and the search word in it, its places marked – as PDFs and text files do (app and Nextcloud page). The keys stay with the text (arrow keys scroll), no keyboard comes up on a phone. Opened without a search: as before.

## v1.1.0.11 — 2026-12-02
- One find bar for everything (app): PDFs and text files get the same find bar as MiniMark – under the head, a field with the count inside and a clear button, ⌃ ⌄ and ×. Opened from a Fundus search it appears by itself with the search word and its places marked (without bringing up the keyboard); the magnifier opens it with the caret in the field. The dark pill at the bottom is gone.
- Text files can be searched with the magnifier too.
- Help: the magnifier in PDFs and text files.

## v1.1.0.10 — 2026-12-02
- MiniMark 1.4.0.5 included: it puts Fundus' search word into its find field itself. Fundus' interim filling of that field is gone again; nothing changes for the user.

## v1.1.0.9 — 2026-12-02
- PDF viewer (app): zooming works again on the iPhone, in every way – pinch with two fingers (smoothly from page width up to 4×, around the fingers), double tap in to 2.5× at the place and the next one back to page width, Ctrl/⌘ + mouse wheel or the trackpad on a computer (around the mouse), double click, and the + / − buttons (from the current size). After zooming the pages are drawn sharp at the new size. Only the PDF zooms, not the whole app.
- The swipe back no longer takes a two-finger gesture for itself, and rests while a PDF is zoomed (one finger then moves the page).
- PDF viewer (app): find in the PDF with the magnifier in the head, as in Markdown files. The field opens at the top (the keyboard does not cover it); typing searches the PDF for exactly that text, Enter goes to the next place, Shift+Enter to the one before, Esc or × closes the field (the next Esc the PDF). Searched with Fundus before: its search word is in the field already and its places stay marked.
- The same for Markdown files and clips in MiniMark (app and Nextcloud page): the magnifier opens MiniMark's find bar with Fundus' search word already in it, searched at once. A word already typed there stays.
- Help: zooming PDFs, the magnifier in PDFs.

## v1.1.0.8 — 2026-12-02
- App: the list no longer flickers while typing a search word. It was dimmed for every search and lit again with the answer – with every letter. Now it is dimmed only when an answer takes longer than a second; the spinner in the count line still shows that a search runs.

## v1.1.0.7 — 2026-12-02
- Typing a search word: a clip that matched before and after no longer twitches with every letter. The list is still made anew (other marks), but each new row takes over the preview picture of the row before for the same file, so nothing loads or blinks again. App and Nextcloud page.

## v1.1.0.6 — 2026-12-02
- A file MiniMark does not open (not text) showed its reason twice: MiniMark shows it itself, also inside Fundus. Fundus' own message is gone again.

## v1.1.0.5 — 2026-12-02
- MiniMark 1.4.0.4 included: a file that is not text under a text or code name (e.g. an installer script with its archive behind it) no longer makes it hang; MiniMark does not open it.
- Fundus shows MiniMark's reason as a message (app and Nextcloud page) – before, the viewer just stayed empty.
- Reading text and program files stops where the text ends (first NUL character): the archive behind an installer script no longer ends up in the search as nonsense words.

## v1.1.0.4 — 2026-12-02
- Installing seemed to hang at "Kurzer Einlese-Durchlauf": the one-time re-reading of program files looked for them with 250 conditions on every name and queued them one by one (about 14 000 files: minutes). Now one pass over the names and 500 files per database statement.
- The installer's short indexing run no longer waits for a cron run that is already reading.
- The list of code endings is read from MiniMark once and kept (APCu), not on every search.

## v1.1.0.3 — 2026-12-02
- MiniMark 1.4.0.3 included (its Nextcloud app offers "Open with MiniMark" for code files too; the part inside Fundus is unchanged).

## v1.1.0.2 — 2026-12-02
- New kind "Code" in the filter (app and Nextcloud page): program files – every ending MiniMark shows with syntax colours (taken from the bundled MiniMark, so Fundus follows when it learns more). They open in MiniMark with the code in colour; the list shows their ending (PY, C, SWIFT …).
- Program files are read as text now, also those Nextcloud gives no text type (.swift, .go …). All program files are read once more in the background after the update.
- Help: program files and the filter "Code".
- MiniMark 1.4.0.2 included (1.4.0.1 plus a fix in its own upload): all languages of highlight.js (about 190 – assembler, BASIC, Pascal, Fortran, Ada, Haskell …), loaded only when a file needs them. The "Code" kind follows its list of endings and file names (CMakeLists.txt, nginx.conf, Jenkinsfile …).

## v1.1.0.1 — 2026-12-02
- A note or clip opened in MiniMark (by Enter or a click) gets the keys at once: arrow keys, page keys and space scroll the text without clicking into it first. Before, they scrolled the list behind (app) or did nothing (Nextcloud page).
- Help: keys table with scrolling in an open note or clip.

## v1.1.0.0 — 2026-12-02
- New version number 1.1.0.0 – it sums up the 1.0.4 series (help, progress ring, arrow keys and Esc, reading right after saving, …). No change in function compared to 1.0.4.86.
- MiniMark 1.4.0.0 included (new number for the 1.3.9 series, no change in function).

## v1.0.4.86 — 2026-12-02
- Help: after an update with a new iOS shortcut, the old “Fundus+” may have to be deleted in the Shortcuts app by hand before adding the new one.

## v1.0.4.85 — 2026-12-02
- Help: the iOS shortcut needs "Ausführen von Skripten erlauben" and "Teilen großer Datenmengen erlauben" (Allow Running Scripts, Allow Sharing Large Amounts of Data).
- German texts in "Manage Fundus+" use the setting's name as iOS shows it: „Ausführen von Skripten erlauben“.

## v1.0.4.84 — 2026-12-02
- Help: the section "What is Fundus?" rewritten (reading and indexing in the background, finding files through the database in a fraction of a second, collecting).

## v1.0.4.83 — 2026-12-02
- MiniMark 1.3.9.26 included (manual only).
- Help: new first sentence (Fundus is an app on the Nextcloud server), searching via the Nextcloud page or the standalone web app, and a new section "Installing": the web app on iPhone/iPad, Android, Mac and PC, and the Fundus+ helpers (bookmark, Chrome extension, iOS shortcut, Android share menu).

## v1.0.4.82 — 2026-12-02
- New: Help in German and English – in the app under Account → Help, on the Nextcloud page in the menu → Help. Short and plain: searching, the list, viewing and editing, collecting, Fundus+, settings, keys. Shown in Fundus' language.

## v1.0.4.81 — 2026-12-02
- Arrow keys move the blue marker also when a row of the list has the focus (after clicking it, or after MiniMark closed) – on the Nextcloud page they scrolled the window instead. The focus moves along, so Enter opens the marked row. App and Nextcloud page.
- Esc inside MiniMark (reading, no find bar or MiniMark dialog open) goes back to the list, as Esc outside it. App and Nextcloud page.

## v1.0.4.80 — 2026-12-02
- MiniMark 1.3.9.25 included: the last steps after building a large document run in small pieces, the page stays scrollable.
- Progress ring: third step "Fertigstellen" (green ring, turning arc, no percentage) while MiniMark finishes ({finish}), app and Nextcloud page.
- List: the blue frame (arrow keys, opened last) wins over the gold frame under the mouse on the same row (app and Nextcloud page).

## v1.0.4.79 — 2026-12-02
- MiniMark 1.3.9.24 included: building a large document frees its memory as it goes (the 40 MB "Flughandbuch" ended the web view on the iPhone shortly before the end). For comparison `&build=0` in MiniMark's address builds in one go as up to 1.3.9.21.

## v1.0.4.78 — 2026-12-02
- Opening a file in MiniMark: the progress card shows from the start (after 0.25 s) – an arc turns in the ring with "Laden" until MiniMark reports how far it is, then the same ring shows the percentage. Before, a spinner showed first and the card replaced it. Other kinds of files keep the spinner.

## v1.0.4.77 — 2026-12-02
- Reading right after saving: Markdown files without a size limit. Embedded pictures are dropped while reading and reading stops after 1 million characters, so even very large notes take only seconds – after the response, the save does not wait. Over 500 MB a file gets its name and folders only, as before. Plain text stays at 5 MB.

## v1.0.4.76 — 2026-12-02
- Reading right after saving: Markdown files up to 100 MB (pictures pasted into a note sit in the file and are dropped while reading – a 43 MB note with photos waited for the background run; 40 MB read in 0.2 s). Plain text stays at 5 MB.
- `occ fundus:status`: queue paths without the leading "files".

## v1.0.4.75 — 2026-12-02
- MiniMark 1.3.9.23 included.
- Arrow up/down on the list (app and Nextcloud page) move the blue marker to the entry above/below; Enter opens it.
- Reading right after saving (notes, clips): waits at most 3 s for rows the background run holds (MySQL waited up to 50 s – "delete 31 s" in the log); then the background run reads the file. Only .md/.markdown/.txt up to 5 MB – scripts and installers (.sh) wait for the background run. A file read at once leaves the queue.
- `occ fundus:status` shows the last files read right after saving with the outcome (or why not), and Nextcloud's cron mode and last cron run; the same at debug level in the log.
- Leftovers of the old photo drop are removed through the root folder (IAppDataFactory does not exist in Nextcloud 35).

## v1.0.4.74 — 2026-12-02
- Progress ring for large Markdown files opened in MiniMark (app and Nextcloud page): gold "Laden" while downloading, green "Aufbauen" while MiniMark builds the document (MiniMark 1.3.9.22 `build` message); spinner until the first report; replaces the old progress bar.
- Ring sits on a light card (dark in dark mode) so it stays readable over the document.
- Files that load in one go show no ring (no flicker).

## v1.0.4.73 — 2026-12-02

- MiniMark 1.3.9.22: im MiniMark-Tab öffnen ⌘O/⇧⌘S eine Nextcloud-Dateiauswahl.
- Der Spinner dreht sich auch, wenn „Bewegung reduzieren“ eingeschaltet ist (iPad).
- Clips von Webseiten: Bilder von Bild-Servern (CDN, z. B. cdni.…) werden übernommen – Fundus fragt sie jetzt wie ein Browser mit der Seite als Herkunft an.
- Der zuletzt geöffnete Eintrag der Liste bleibt mit einem feinen blauen Rahmen markiert; Enter öffnet ihn wieder (App und Nextcloud-Seite).

## v1.0.4.72 — 2026-12-02

- Spinner in Safari: die 0,25 s Wartezeit steckt jetzt in der Animation selbst statt in einer Startverzögerung, die Safari bei beschäftigter Seite nicht abarbeitet.

## v1.0.4.71 — 2026-12-02

- Spinner beim Aufbereiten auch in Safari (Mac und iPhone): er wird jetzt von Anfang an gezeichnet, nur unsichtbar, und erscheint nach 0,25 s.

## v1.0.4.70 — 2026-12-02

- Spinner auch beim erneuten Öffnen einer großen Markdown-Datei (aus dem Cache) auf dem iPhone: MiniMark startet erst, wenn der Spinner einmal gezeichnet ist.

## v1.0.4.69 — 2026-12-02

- Der Spinner beim Aufbereiten der Anzeige erscheint schon nach 0,25 s (vorher 1 s), bei allen Dateiarten.

## v1.0.4.68 — 2026-12-02

- Spinner bei allen Dateiarten, sobald das Aufbereiten der Anzeige länger als 1 s dauert – auch während ein großes Markdown-Dokument aufgebaut wird (erstes Laden und aus dem Cache), bei PDF bis die erste Seite da ist, bei Text und Bildern.

## v1.0.4.67 — 2026-12-02

- Hinweis lautet jetzt „Fundus und MiniMark wurden mit Hilfe von Anthropic Claude Opus 5.5 erstellt“ und steht im Konto-Dialog ohne Leerzeile direkt über der Versionsangabe.

## v1.0.4.66 — 2026-12-02

- Hinweis „Fundus wurde mit Hilfe von Anthropic Claude Opus 5.5 erstellt“ im Konto-Dialog der App, in der Fußzeile der Nextcloud-Seite und in der App-Beschreibung.

## v1.0.4.65 — 2026-12-02

- App-Start auf dem iPhone: das Logo zuckt auch nicht mehr kurz.
- Teilen → Datei senden in Chrome/Edge: Markdown-Dateien gehen als Textdatei (.txt) mit gleichem Inhalt (Chrome sendet keine .md-Dateien); Dateiarten, die Chrome gar nicht sendet, sind gleich ausgegraut statt erst nach dem Antippen.

## v1.0.4.64 — 2026-12-02

- App-Start auf dem iPhone ruhiger: das Fundus-Logo des Startbildschirms erscheint gleich an der Stelle, an der iOS es zeigt (es sprang vorher nach unten).
- Die Liste baut sich beim Start nicht mehr sichtbar neu auf: Einträge, die schon angezeigt sind, bleiben stehen, die Vorschaubilder verschwinden nicht mehr kurz.

## v1.0.4.63 — 2026-12-02

- App-Start nach einem Update: lädt nur noch einmal neu statt zweimal (das Symbol zuckte, die Liste baute sich mehrfach auf).

## v1.0.4.62 — 2026-12-02

- Erfassen über iOS-Kurzbefehl, Lesezeichen oder Chrome-Erweiterung lädt immer die aktuelle Fundus-Version vom Server statt einer im Browser gespeicherten älteren – damit geht es auch beim ersten Erfassen nach einem Update zurück zum Artikel.
- Ortsnamen bei Fotos: wenn OpenStreetMap die Straße kennt, steht sie dabei („Berlin, Musterstraße“), sonst nur der Ort; die Überschrift nennt nur den Ort.

## v1.0.4.61 — 2026-12-01

- iOS-Kurzbefehl: sein Beschreibungstext erwähnt keine Fotos und keinen Foto-Schlüssel mehr.

## v1.0.4.60 — 2026-12-01

- „Fundus+ verwalten“: die Server-Adresse steht in einem Feld mit Kopier-Symbol; Kopieren (auch beim Antippen von „iOS-Kurzbefehl laden“) zeigt eine Meldung und klappt jetzt auch auf dem iPhone.
- Erfassen: Titelfeld auch bei „Notiz“ (freiwillig – sonst aus der Notiz) und bei „Dokument“ als Clip (freiwillig – sonst vom Dokument).

## v1.0.4.59 — 2026-12-01

- Erfassen über den iOS-Kurzbefehl (und Lesezeichen/Erweiterung) direkt nach einem Fundus-Update: nach „Erfassen“ oder „Abbrechen“ geht es wieder zurück zum Artikel, statt Fundus im Browser offen zu lassen. Die neue Version lädt beim nächsten Start der App.

## v1.0.4.58 — 2026-12-01

- Fotos über den iOS-Kurzbefehl erfassen ist wieder entfernt – Fotos werden mit der „+“-Taste erfasst. Der Kurzbefehl nimmt wieder nur Webseiten; „Fundus+ verwalten“ zeigt keine Foto-Adresse mehr. Auf dem Server liegen gebliebene Fotos und Schlüssel werden einmal aufgeräumt.
- Erfassen → Fotos: der Knopf „Fotos wählen“ ist blau umrandet; neues Feld „Titel (freiwillig – sonst von den Fotos)“.
- „Fundus+ verwalten“ zeigt unter „iOS-Kurzbefehl“ die Adresse deiner Nextcloud (ohne https://) mit „Kopieren“; der Kurzbefehl fragt beim Hinzufügen mit der Vorgabe „https://“ – die kopierte Adresse direkt dahinter einsetzen.
- „iOS-Kurzbefehl laden“ kopiert beim Antippen auch gleich die Server-Adresse (mit Meldung).
- Erfassen: die Art wieder als Knöpfe wie im Filter statt als Auswahlliste.
- App: alle Texte in „Fundus+ verwalten“ und anderswo wieder auf Deutsch (einige neuere Texte blieben englisch).

## v1.0.4.57 — 2026-12-01

- Schalter „Ortsnamen“ im Konto-Dialog jetzt auf Deutsch.
- Foto-Clips heißen nicht mehr „Notiz“, wenn das Bild vor der Überschrift steht: der Titel ist die erste Zeile mit Text (z. B. „Fotos vom 23.11.2026“).
- Beim schnellen Löschen mehrerer Einträge springt die Liste nicht mehr (App und Nextcloud-Seite): die Liste wird erst nach dem Löschen aufgefrischt und bleibt dabei an ihrer Stelle.

## v1.0.4.56 — 2026-12-01

- Fotos über „+“ erfassen: der Ortsname kann jetzt bei OpenStreetMap nachgeschlagen werden (vorher nur Koordinaten). Neuer Schalter „Ortsnamen“ im Konto-Dialog der App und im Menü der Nextcloud-Seite, Standard: aus. Übermittelt werden nur die Koordinaten.

## v1.0.4.55 — 2026-12-01

- Bildansicht am Mac (Chrome und Safari): mehrere schnelle Wischer hintereinander blättern jetzt jeder um – vorher wurde ein neuer Wisch, solange der Schwung des vorigen noch lief, verschluckt.
- Bildansicht: lädt ein Bild länger, gleitet es nach spätestens 1,2 s trotzdem herein, der Spinner bleibt bis es da ist; kommt nach 6 s nichts, wird es noch einmal angefordert (gegen das gelegentlich schwarz bleibende Bild am iPhone).
- Fotos erfassen: auf dem Gerät verkleinerte Fotos werden immer als JPEG gespeichert (Safari lieferte manchmal PNG – dieselben Fotos ergaben einmal 45 MB, einmal 9 MB); weniger Speicherbedarf beim Verkleinern.

## v1.0.4.54 — 2026-12-01
- **Erstes Foto-Erfassen nach einem Update:** Fundus merkte beim Abholen der Fotos, dass auf dem Server eine neuere Version liegt, und lud die Seite mitten im Abholen neu – die Fotos gingen verloren, übrig blieb die Liste. (1.0.4.51 hatte das nur für den bereits offenen Dialog verhindert, nicht für die Sekunden davor.) Jetzt wartet das Neuladen, bis das Abholen und der Erfassen-Dialog vorbei sind.

## v1.0.4.53 — 2026-12-01
- **Blättern auch über Videos:** Die Ansicht blättert durch Fotos und Videos der Liste in ihrer Reihenfolge („3 von 17“ zählt beide); Pfeile, Wischen, Trackpad und Pfeiltasten wie bei Fotos. Ein Video startet erst nach einem Tipp auf Abspielen und hält an, wenn weitergeblättert wird. Vorab geholt werden bei Videos nur Länge und erstes Bild. Wischen auf der Bedienleiste des Videos spult wie gewohnt, statt zu blättern; nach einem Klick ins Video spulen auch die Pfeiltasten. Musik und Ton blättern nicht mit.

## v1.0.4.52 — 2026-12-01
- **Bildansicht lädt wieder wie bis 1.0.4.40:** das Original, die Nachbarbilder (vorher/nachher) vorgeladen. Entfernt, was seither dazukam und in Safari (Mac und iPhone) bremste: das ausdrückliche Dekodieren der Bilder in voller Größe, die Vorschau-zuerst-Ladung und eine Dauer-Ebene auf dem Bild. Behalten: die vorgeladenen Bilder werden direkt gezeigt.
- **Trackpad:** Das Blättern geschieht, sobald die Finger weit genug sind – nicht mehr erst nach dem Nachschwung (das gab die schwarze Pause ohne Spinner).
- **Ordner-Filter mit Ordnersymbol:** Ein Ordner namens „Bilder“ sah in der Filterzeile aus wie die Art „Bilder“ ein zweites Mal.
- **Fotos erfassen:** Art, Ordner und Tags bleiben aufgeklappt, damit der Ordner geändert werden kann.

## v1.0.4.51 — 2026-12-01
- **Fotos vom iPhone gehen beim ersten Mal nicht mehr verloren:** Kam gerade eine neue Fundus-Version an, lud sich die Seite neu, während der Erfassen-Dialog mit den Fotos offen war – zurück blieb die Liste, und die Fotos waren auf dem Server schon gelöscht. Jetzt wartet das Neuladen, bis der Dialog zu ist; die Fotos bleiben auf dem Server, bis der Dialog geschlossen ist, und erscheinen nach einem Neuladen wieder.
- **Nach dem Erfassen** versucht Fundus den vom Kurzbefehl geöffneten Tab zu schließen (wo Safari es zulässt).
- **Bildunterschrift:** „Berlin am 28.11.2026 um 14:05 Uhr“ – der Ortsname ist der Link zur Karte. Ohne Ortsnamen wie bisher mit Koordinaten.

## v1.0.4.50 — 2026-12-01
- **Fotos vom iPhone: Datum und Uhrzeit wieder in der Bildunterschrift.** Der Kurzbefehl schreibt die Aufnahmezeit als „2026-12-01T13:19:05+0100“ – diese Schreibweise kann Safari nicht lesen, das Datum fiel weg. Fundus liest sie jetzt selbst (Uhrzeit so, wie sie am Aufnahmeort war); notfalls steht die Zeit so da, wie sie kam.
- **Ort in der Bildunterschrift:** Mit Ortsnamen ist der Name selbst der Link zur Karte (OpenStreetMap), die Koordinaten stehen nicht mehr extra da; ohne Ortsnamen sind die Koordinaten der Link.

## v1.0.4.49 — 2026-12-01
- **Bildansicht schnell auch auf dem iPhone:** Gezeigt wird zuerst Nextclouds Vorschau des Fotos (höchstens 2048 Pixel, rund 0,3 MB, vom Browser behalten) statt des Originals (3–6 MB) – das lud lange, und das iPhone warf die vorgeladenen Originale wieder aus dem Speicher (schwarzer Bildschirm). Beim Hineinzoomen kommt das Original mit allen Details nach. Solange ein Bild noch nicht gezeichnet ist, dreht sich der Spinner.
- **Blättern mit dem Trackpad:** Zwei Finger seitwärts blättern zum nächsten/vorigen Bild; das Bild folgt den Fingern, der Nachschwung blättert nicht doppelt. Gezoomt verschieben zwei Finger das Bild. Bei einem einzelnen Bild führen zwei Finger nach rechts weiter zurück zur Liste.

## v1.0.4.48 — 2026-12-01
- **Fotos über den iPhone-Kurzbefehl – Ursache gefunden:** Ein falscher Klassenname im neuen Server-Teil ließ seit 1.0.4.37 jeden Aufruf mit einem Serverfehler scheitern – beim Abliefern durch den Kurzbefehl wie beim Abholen durch die App („konnten nicht geholt werden“). Behoben und jetzt gegen die echten Nextcloud-Schnittstellen geprüft.
- **Kurzbefehl vereinfacht:** Die Adresse mit Foto-Schlüssel sieht jetzt so aus: `https://…/index.php/apps/fundus/k/<Schlüssel>`. Der Kurzbefehl sendet nur noch jedes Foto dorthin und öffnet danach Fundus – keine Zerlegung der Adresse, keine Sendungsnummer mehr. Kurzbefehl neu hinzufügen, mit der neuen Adresse aus „Fundus+ verwalten“.
- **Klare Meldungen:** Kommt nichts an, sagt Fundus warum (Serverfehler mit Code, Foto leer/zu groß/falsches Format, oder: vom Kurzbefehl kam nichts an – dann die Adresse prüfen).

## v1.0.4.47 — 2026-12-01
- **Bildansicht lädt wieder vor:** Die Nachbarbilder wurden zwar geladen, vom Browser aber wieder verworfen (Nextcloud erlaubt kein Zwischenspeichern) – beim Blättern dann neu geladen, mit schwarzer Pause. Jetzt bleiben die vorgeladenen Bilder erhalten und werden direkt gezeigt. Ein Bild gleitet erst herein, wenn es gezeichnet werden kann; lädt es doch länger, dreht sich in der Mitte ein Spinner.
- **Drucken auf iPhone/iPad:** PDFs und Bilder gehen nach „Jetzt drucken“ ins Teilen-Fenster, dort „Drucken“. Clips werden direkt gedruckt; wo die App vom Home-Bildschirm keinen Druckdialog öffnet, geht die Seite ebenfalls ins Teilen-Fenster. Kein bildschirmfüllendes Fenster ohne Bedienelemente mehr.

## v1.0.4.46 — 2026-12-01
- **Blatt hinunterwischen (Trackpad, Finger):** Seit 1.0.4.43 lief nach dem Hinunterwischen noch die Schließ-Animation – das Blatt sprang dafür wieder hoch und glitt erneut hinunter. Jetzt bleibt es nach dem Wischen einfach weg.

## v1.0.4.45 — 2026-12-01
- **„In Nextcloud öffnen“ im Teilen-Menü** statt als eigener Knopf im Kopf der Ansicht (gleiches Icon, gleiche Regel: nicht für Markdown, das MiniMark zeigt). Auch auf der Fundus-Seite im Teilen-Menü.

## v1.0.4.44 — 2026-12-01
- **Drucken:** neuer Eintrag im Teilen-Menü (App und Fundus-Seite). Gedruckt wird das Dokument selbst, nicht der Bildschirm: PDFs Seite für Seite, Clips so, wie MiniMark sie zeigt, Bilder auf die Seite eingepasst. Cmd/Ctrl+P bei offener Datei druckt ebenso das Dokument (auch in MiniMark). iPhone/iPad: nach dem Vorbereiten „Jetzt drucken“ tippen.
- **Teilen-Menü mit Icons** vor jedem Eintrag.

## v1.0.4.43 — 2026-12-01
- **Zurückwischen animiert (wie in iPhone-Apps):** Die Ansicht folgt dem Finger und auf dem Trackpad den zwei Fingern, mit Schatten am Rand; die Liste dahinter ist abgedunkelt und wird heller. Weit genug losgelassen gleitet die Ansicht hinaus, sonst zurück. Dieselbe Bewegung beim Schließen über den Zurück-Pfeil, die Zurück-Taste und Esc; beim Öffnen gleitet sie von rechts herein. In der App und für MiniMark auf der Fundus-Seite.
- **Blätter schließen animiert:** Konto, „Fundus+ verwalten“, Erfassen und die übrigen Blätter der App gleiten beim Schließen hinunter und blenden aus – wie sie beim Öffnen hereinkommen.

## v1.0.4.42 — 2026-12-01
- **MiniMark 1.3.9.19:** Auf iPhone/iPad zoomte beim Öffnen einer Datei das ganze Fenster samt Werkzeugleiste hinein – Safari tut das nicht mehr von selbst; Zoomen mit zwei Fingern vergrößert weiterhin nur das Dokument. In Fundus keine Änderung.

## v1.0.4.41 — 2026-12-01
- **MiniMark 1.3.9.18:** großer eingescannter PDF-Import ohne Absturz (Flughandbuch, 445 Seiten): Seiten mit erkanntem Text als Text, Bilder im Rahmen eines Budgets; über 1500 Seiten mit Meldung abgelehnt.
- **Spinner beim Öffnen:** Solange eine Datei gelesen, aber noch nicht angezeigt ist (z. B. lange Datei aus dem Zwischenspeicher), dreht sich in der Mitte ein Spinner – in der App und auf der Fundus-Seite.
- **Bildansicht:** Zoomen mit zwei Fingern (bis 5×), Verschieben des gezoomten Bildes, Doppeltipp zoomt hinein/heraus; am Computer Trackpad-Zoom und Ziehen mit der Maus. Blättern gleitet: das Bild folgt beim Wischen dem Finger, das nächste gleitet herein (auch mit Pfeilen und Tasten). Solange gezoomt, schließt Wischen vom Rand die Ansicht nicht.

## v1.0.4.40 — 2026-12-01
- **iPhone-Kurzbefehl, Fotos:** Der Kurzbefehl schickte das Foto-Feld leer ab (ein Datei-Feld braucht in Kurzbefehlen eine zusätzliche Hülle) – deshalb kam nichts an. Behoben; Kurzbefehl neu hinzufügen.
- **Erfassen-Dialog auf kurzen Bildschirmen:** Fotos-Knopf, Hinweis und Meldungen wurden übereinander gezeichnet (auch die Fehlermeldung war dadurch unsichtbar). Jetzt rollt das Blatt stattdessen.

## v1.0.4.39 — 2026-12-01
- **Bildvorschau der App: blättern.** Durch die Bilder der Liste in ihrer Reihenfolge (Liste auf einen Ordner gefiltert = die Bilder dieses Ordners): Pfeile links/rechts am Bild, Wischen nach links/rechts, Pfeiltasten. Unter dem Titel „3 von 17“; das nächste und vorige Bild werden vorab geladen. Zurück schließt die Vorschau wie bisher. Am Ende der geladenen Liste wird die nächste Seite nachgeladen.

## v1.0.4.38 — 2026-12-01
- **MiniMark 1.3.9.17** (PDF-Import von Zeitschriftenseiten: zweispaltiger Text als Absätze, Silbentrennungen zusammengefügt, Spalten unter breiten Bildern nicht mehr als Tabelle, versteckte Lizenzmarken und Kolumnentitel weggelassen). In Fundus keine Änderung.

## v1.0.4.37 — 2026-12-01
- **iPhone-Kurzbefehl: Fotos kommen jetzt sicher an.** Safari gab die Bilder aus der Zwischenablage nicht an die Seite weiter. Der Kurzbefehl schickt die verkleinerten Fotos jetzt selbst an den Server; Fundus öffnet danach „Erfassen → Fotos“ mit den Fotos samt Datum, Uhrzeit und Ort. Knopf „Fotos einsetzen“ und Einsetz-Feld entfallen (damit auch die überlappende Darstellung).
- **Foto-Schlüssel:** „Fundus+ verwalten“ (App und Fundus-Seite) zeigt die Adresse für den Kurzbefehl mit persönlichem Schlüssel, mit „Kopieren“ und „Neuer Schlüssel“. Der Schlüssel erlaubt nur das Abliefern von Fotos; falsche Schlüssel werden gebremst; nicht abgeholte Fotos werden nach einem Tag gelöscht. Ein alter Kurzbefehl bekommt einen Hinweis, ihn neu hinzuzufügen.
- **Große Clips (z. B. umgewandelte Zeitschrift, 24 MB):** wurden als „zu groß zum Lesen“ nicht als Clip erkannt. Markdown wird jetzt stückweise gelesen, eingebettete Bilder dabei übersprungen; das Vorschaubild kommt aus dem Dateianfang. Bereits betroffene Dateien werden einmalig neu gelesen.

## v1.0.4.36 — 2026-12-01
- **MiniMark 1.3.9.16** (Desktop-App: Sichern in Cloud-Ordner ohne Nebendatei, wenn der Ordner das Umbenennen verweigert; abgelehnter Schritt ins Start-Protokoll). In Fundus keine Änderung.

## v1.0.4.35 — 2026-12-01
- **Fotos in Aufnahme-Reihenfolge** (die Fotoauswahl liefert die neuesten zuerst); ohne Datum wie gewählt.
- **Android: Datum/Ort kamen nicht mit** – geteilte Bilder ohne Dateityp/-endung wurden nicht als JPEG erkannt (bzw. verworfen); jetzt am Inhalt erkannt.
- **iPhone-Kurzbefehl: „Fotos einsetzen“ übernahm nichts** – Safari gibt aus der Zwischenablage nur PNG-Bilder an Webseiten; der Kurzbefehl legt die Fotos jetzt als PNG ab (Kurzbefehl neu hinzufügen). Zusätzlich ein Feld „Oder hier lange tippen und „Einsetzen“ wählen“. Der Knopf ist hervorgehoben wie in den anderen Erfassen-Arten.

## v1.0.4.34 — 2026-12-01
- **Liste bleibt hinter offenen Blättern/Dialogen stehen** (App: alle Blätter wie Konto, Fundus+ verwalten, Teilen, Filter, Ordner, Erfassen; Fundus-Seite: alle Dialoge): Wischen mit Trackpad oder Finger scrollt nur noch, was im Blatt scrollen kann – nie die Liste dahinter. Die Position der Liste bleibt erhalten.

## v1.0.4.33 — 2026-12-01
- **„Fundus+ verwalten“ (App und Fundus-Seite):** iOS-Kurzbefehl mit Fotos beschrieben; „Einmal einschalten“ als Liste: „Skripts ausführen erlauben“ (Webseiten) und „Teilen großer Datenmengen erlauben“ (viele Fotos), dazu beim ersten Lauf „Immer erlauben“. Android-Text nennt die Galerie. INSTALL.md ebenso.

## v1.0.4.32 — 2026-12-01
- **Fotos – Überschrift:** Ort der meisten Fotos (wenn bekannt) und ihr Tag bzw. Zeitraum vom ersten bis zum letzten Foto („Friedrichshafen, 12.–14.02.2026“); ohne Ort „Fotos vom …“. Folgt beim Hinzufügen/Entfernen, solange sie nicht von Hand geändert wurde.
- **Bildunterschrift** mit Uhrzeit: „Aufgenommen am 12.02.2026 um 10:27 Uhr · Ort · Koordinaten“.
- **iPhone/iPad: Kurzbefehl „Fundus+“ auch im Teilen-Menü von Fotos/Dateien.** Er verkleinert die Fotos, liest Aufnahmezeit, Koordinaten und Ort (Apple), legt die Fotos in die Zwischenablage und öffnet Fundus in Safari; dort „Fotos einsetzen“ antippen. Webseiten aus Safari wie bisher. Kurzbefehl muss neu hinzugefügt werden.
- **Android: Fundus im Teilen-Menü der Galerie** (Fotos, mehrere) – öffnet „Erfassen → Fotos“ (Web Share Target per POST, der Service Worker übergibt die Fotos).

## v1.0.4.31 — 2026-12-01
- **Fotos erfassen** (neue Art „Fotos“, App und Fundus-Seite): mehrere Fotos aus Mediathek, Kamera oder Dateien in einen Clip. Verkleinert nach der Regel für eingebettete Bilder (höchstens 1200 × 1600, JPEG 78) – im Browser, sonst auf dem Server (JPEG, PNG, GIF, WebP; HEIC nur im Browser, Safari). Aufrecht gedreht, versteckte Bilddaten entfernt. Unter jedem Foto: Aufnahmedatum und Koordinaten (Link zur OpenStreetMap-Karte). Danach in MiniMark weiterschreiben; weitere Fotos werden angehängt, entfernte Fotos verschwinden samt Unterschrift, der Text bleibt. Datum des Clips = Zeitpunkt des Erfassens.
- **Teilen → „In Clip umwandeln“ auch für Fotos** aus der Nextcloud.

## v1.0.4.30 — 2026-12-01
- **MiniMark 1.3.9.14:** PDF-Import erkennt gedruckte Inhaltsverzeichnisse (verschachtelte Liste mit Links, ohne Punktleisten), Abbildungs-/Tabellenverzeichnisse, römische Seitenzahlen, lange rahmenlose Tabellen.
- **Geräte-Passwort für die App (iPad meldete sich über Nacht ab):** Die App holt sich, solange man angemeldet ist, einmal ein eigenes Nextcloud-App-Passwort (Nextclouds eigener Weg, wie die Nextcloud-Apps; sichtbar und widerrufbar unter Persönliche Einstellungen › Sicherheit). Ist die Sitzung weg und „angemeldet bleiben“ klappt nicht, meldet sich die App damit still wieder an. Widerrufen → vergessen, Anmeldeseite. Abmelden in der App löscht es hier und auf dem Server.
- **Anmelde-Protokoll** (Diagnose): abgewiesene Anfragen, stille Neuanmeldung, Geräte-Passwort – im Konto-Blatt sichtbar, solange die Messhilfe an ist (fünfmal auf die Versionszeile tippen).

## v1.0.4.29 — 2026-12-01
- **MiniMark 1.3.9.13** (× im Such-/Ersetzen-Feld; Safari: alte Suchmarken bleiben nicht mehr stehen).
- **Ganzer Name und Pfad als Hinweis** am Titel der Ansicht (App und Fundus-Seite): beim Überfahren mit der Maus und beim Klicken/Antippen des Titels; erneutes Tippen schließt.
- **Fundus-Seite: Teilen-Knopf im Kopf der MiniMark-Ansicht** mit demselben Menü; „Im eigenen Browser-Tab öffnen“ ist jetzt ein Punkt dieses Menüs (statt eigenem Knopf) – und damit auch in der App (öffnet MiniMark in Safari).
- **Webseiten erfassen: Codeblöcke ohne HTML** – farbig hervorgehobener Code kam mit `<span>`-Tags und als Zitat in den Clip (ZeroBrane); jetzt reiner Text im Codeblock. Platzhalterbilder (t.gif, 1×1) fallen weg.

## v1.0.4.28 — 2026-12-01
- **MiniMark 1.3.9.12** (Suchleiste eingebettet, F3).
- **Lupe „Im Text suchen“** im Kopf der Ansicht (App und Fundus-Seite), links neben der Pinnadel: öffnet/schließt MiniMarks Suchleiste – im Lese- und im Bearbeitungsmodus; golden, solange sie offen ist (auch wenn per ⌘F/Esc/× geöffnet oder geschlossen).

## v1.0.4.27 — 2026-11-30
- **Teilen → „Auf diesem Gerät speichern“** (App und Fundus-Seite): Chrome/Edge am Computer fragen nach dem Ort, sonst lädt der Browser die Datei in „Downloads“ (iPhone: mit der Frage, wohin).

## v1.0.4.26 — 2026-11-30
- **MiniMark 1.3.9.11** (HTML-Import; zusammengefasste Tabellenzellen beim Einfügen).
- **„In Clip umwandeln“ auch für HTML-Dateien** (.html, .htm) – Teilen-Menü in App und Fundus-Seite, ebenso „Datei wählen …“ beim Erfassen als Dokument → Clip.

## v1.0.4.25 — 2026-11-30
- Fundus-Seite: Teilen-Knopf sitzt in der Listenzeile dicht neben der Pinnadel.

## v1.0.4.24 — 2026-11-30
- **MiniMark 1.3.9.10:** Querformat-Seiten verkleinern den Rest nicht mehr (alles in Hochformat-Breite, breite Tabellen scrollen für sich); besserer PDF-Import.
- **„In Clip umwandeln“ auch für Markdown, das noch kein Clip ist** (App und Fundus-Seite). Umwandelbar: PDF, Word (.docx), Text (.txt), Markdown (.md, .markdown). Der Clip kommt neben das Original.

## v1.0.4.23 — 2026-11-30
- **MiniMark 1.3.9.9:** Lesemodus zeigt die Zurück-/Vor-Knöpfe nach einem Sprung wieder (Inhaltsverzeichnis, Querverweis, Fußnote), Titelseite mit Kopf, Fuß und Logo; besserer PDF-Import (Briefköpfe, Listen, Summen, Randtext).

## v1.0.4.22 — 2026-11-30
- **Teilen auf der Fundus-Seite:** In jeder Listenzeile (bei Mausberührung, wie die Pinnadel) ein Teilen-Knopf mit demselben Menü wie in der App: Als Webseite senden (Clips; ohne sie zu öffnen), Datei senden, In Clip umwandeln (PDF, Word, Text), öffentlichen bzw. internen Link senden.
- **Ein gemeinsames Teilen-Menü (js/share.js) für App und Fundus-Seite:** Die Einträge stehen nur noch an einer Stelle – ein neuer Punkt erscheint auf beiden Seiten.

## v1.0.4.21 — 2026-11-30
- **Verschobene Dateien sofort am neuen Ort:** Beim Verschieben oder Umbenennen übernimmt der Index den neuen Ort sofort (bei einem Ordner für alles darin). Die Liste zeigt die Datei dort, Öffnen klappt gleich; neu eingelesen wird im Hintergrund wie bisher. Vorher zeigte die Liste bis zum nächsten Durchlauf den alten Ort, und Öffnen meldete „nicht gefunden“.
- **Absicherung beim Öffnen (App und Fundus-Seite):** Parallel zum Öffnen fragt Fundus nach, wo die Datei jetzt liegt (feste Nextcloud-Nummer). Woanders: wird von dort geöffnet, der Index nachgezogen. Weg: Ansicht zu, Hinweis, Eintrag verschwindet aus der Liste.
- **Teilen → „In Clip umwandeln“** (App, bei PDF, Word, Text): öffnet „Erfassen“ als Dokument → Clip mit dieser Datei, MiniMark wandelt sie um; Ordner = der Ordner der Datei. Die von Hand gewählte Art/Variante im Erfassen bleibt gemerkt.

## v1.0.4.20 — 2026-11-30
- **MiniMark 1.3.9.7** (Lesemodus iPhone: kein Zurückspringen an den Anfang mehr; Messhilfe zeigt, wer die Position ändert).
- **Clips mit HTML-Bildern (PDF-/Word-Import):** MiniMark schreibt Bilder mit fester Breite als `<img …>`. Die Liste zeigte deshalb `<img src="" …>` im Textausschnitt, und das Vorschaubild kam vom ersten Bild in Markdown-Schreibweise – bei der Dissertation eine fast leere Seite (weiß). Jetzt: HTML-Tags raus aus dem Text (Bild → Beschreibung), Vorschau vom ersten Bild in beiden Schreibweisen, (fast) einfarbige Bilder werden übersprungen. Clips werden einmal neu eingelesen; die Vorschau-Adresse ist neu (kein altes Bild aus dem Zwischenspeicher).

## v1.0.4.19 — 2026-11-30
- **Messhilfe für das Scroll-Springen auf dem iPhone:** Fünfmal schnell auf die Versionszeile im Konto-Menü tippen schaltet MiniMarks Messanzeige (&diag=1) im Leser ein bzw. aus (nur auf diesem Gerät).

## v1.0.4.18 — 2026-11-30
- **Tooltip „MiniMark“ weg:** Über einem geöffneten Clip erschien der Tooltip des MiniMark-Rahmens und verschwand nicht mehr (im Rahmen bekommt die Seite kein „Maus verlässt“). Rahmen bekommen nie einen Tooltip; ihr Titel bleibt nur für Vorlesehilfen.

## v1.0.4.17 — 2026-11-30
- **Versionen:** Fundus-Seite (Statuszeile) und App (Konto-Menü) zeigen neben der Fundus- auch die MiniMark-Version.
- Tooltips im Menü: „Ausnahmen …“ → „Dateien und Ordner, die Fundus nicht einlesen soll“, „Dateien neu einlesen“ → „Indizierung aktualisieren“.
- Fundus-Seite: Übersetzungen werden erst beim ersten Gebrauch gelesen – robust, falls das Skript vor dem Seiteninhalt läuft.

## v1.0.4.16 — 2026-11-30
- **Eigene Tooltips im Stil von MiniMark** (Fundus-Seite und App mit Maus/Trackpad): erscheinen zuverlässig nach etwa einer halben Sekunde, direkt nacheinander sofort; unter dem Element, oben, wenn unten kein Platz ist; auch beim Ansteuern mit der Tastatur. Die Tooltips des Browsers kamen nur gelegentlich.
- Menü der Fundus-Seite: jeder Eintrag hat jetzt einen erklärenden Tooltip (auch die Sprachwahl, ebenso in der App).

## v1.0.4.15 — 2026-11-30
- **MiniMark spricht die Sprache von Fundus:** Fundus stellt MiniMarks Spracheinstellung vor jedem Öffnen auf die eigene Sprache (Leser, Notiz, Dokument-Clip; App und Fundus-Seite). Das eigenständige MiniMark bleibt unberührt.

## v1.0.4.14 — 2026-11-30
- **Sprachschalter** (App und Fundus-Seite) zeigt die neue Wahl sofort an, nicht erst nach der Antwort des Servers; lehnt der Server ab, springt er zurück.

## v1.0.4.13 — 2026-11-30
- **Englisch:** Fundus spricht Englisch, sobald Nextcloud-Konto *oder* Gerät (Betriebssystem/Browser) nicht auf Deutsch stehen; Deutsch nur, wenn beide Deutsch sind. Gilt für App (auch Anmeldeseite), Fundus-Seite und Meldungen des Servers gleich.
- **Sprachschalter:** App → Konto-Menü „Sprache: Automatisch / Deutsch / English“, Fundus-Seite → Menü ☰ ebenso. Die Wahl gilt für das Konto auf allen Geräten; die Seite lädt danach in der neuen Sprache.
- Feste deutsche Texte übersetzbar gemacht: Hinweis „App-Datei nicht geladen“, Sprachangabe der Seiten, Kommentare der Standard-Ausschlussliste (jetzt zweisprachig).
- **Fundus-Seite – Knöpfe im MiniMark-Kopf** in derselben Reihenfolge wie in der App: Pinnadel, Eigenschaften, Stift/Haken (danach „eigener Tab“ und Schließen).
- **Chrome-Erweiterung** folgt der Sprache von Chrome (Deutsch/Englisch); **iOS-Kurzbefehl** mit zweisprachigem Hinweis und Adressfrage – beide einmal neu einrichten.

## v1.0.4.12 — 2026-11-30
- **Fundus-Seite – Filterknopf:** Pfeil etwas größer und kräftiger; er zeigt jetzt den Ist-Zustand: nach oben = Filterbereich zugeklappt, nach unten = aufgeklappt.

## v1.0.4.11 — 2026-11-30
- **Fundus-Seite – Filterknopf:** Filterzeichen wieder in voller Größe, der kleine Pfeil sitzt unten rechts in der Ecke (Variante B).

## v1.0.4.10 — 2026-11-30
- **Fundus-Seite – Filterknopf:** wieder quadratisch und ohne Rahmen wie früher; ein kleineres Filterzeichen mit Pfeil daneben zeigt, ob der Filterbereich zu- (Pfeil nach unten) oder aufgeklappt ist (Pfeil nach oben, hinterlegt).

## v1.0.4.9 — 2026-11-30
- **Installer heißt jetzt `fundus_installer_vX_Y_Z_B.sh`** (bisher fundus_install_v…). Das Update-Skript räumt am Mac und auf dem Server auch Installer mit dem alten Namen weg. INSTALL.md und Werkzeuge angepasst.
- **App – Ordnerauswahl im Filter:** Rechts im Ordnerfeld öffnet ein Knopf die Ordnerauswahl (Ordner für Ordner, Weg oben zum Zurückgehen, „… wählen“ übernimmt). Versteckte und ausgeschlossene Ordner erscheinen nicht. Neu auf dem Server: /api/folders.
- **Fundus-Seite – Filterknopf:** zeigt mit Rahmen und Pfeil, ob der Filterbereich auf- oder zugeklappt ist (aufgeklappt: blau, Pfeil nach oben).
- MiniMark 1.3.9 (6): Lesemodus flackert auf dem iPhone beim Scrollen nicht mehr.

## v1.0.4.8 — 2026-11-30
- **Fundus-Seite – MiniMark wie in der App:** öffnet im Lesemodus. Der Stift im Kopf schaltet in den Editor, der Haken sichert und kehrt zum Lesen zurück (oranger Punkt am Haken bei ungesicherten Änderungen). „In eigenem Tab öffnen“ öffnet weiter direkt den Editor.

## v1.0.4.7 — 2026-11-30
Sicherheitsprüfung (Pentest) – Behebungen:
- **Suche:** Die mitgeschickte Zeitmessung enthält Treffer- und Größenzahlen nur noch für Admins. Sie wurden vor der Zugriffsprüfung gezählt und verrieten, wie viele Dokumente anderer Benutzer auf ein Suchwort passen. Der Status nennt die Warteschlange aller Benutzer nicht mehr.
- **Installer:** Entwickler-Notizen (MEMORY/, SESSION, CHANGELOG, KONZEPT, README, INSTALL) und die Mac-Werkzeuge kommen nicht mehr auf den Server – sie enthielten Servername, Benutzer, interne Adresse und Port.
- **Eigenschaften:** „Quelle“ ist nur noch bei Webadressen (http/https) ein Link; anderes steht als Text da.
- **Abmelden:** löscht auch MiniMarks Zwischenspeicher der geöffneten Clips.
- **Sicherheitsregel für MiniMark:** Die eingebettete MiniMark-Kopie bekommt eine eigene Sicherheitsregel (Content-Security-Policy, in minimark/.htaccess): Daten nur an den eigenen Server, keine Plug-ins, keine fremden Rahmen. Damit sind KI und DeepL in Fundus nicht erreichbar; das Standalone-MiniMark ist nicht betroffen.
- MiniMark 1.3.9 (5): Handbuch beschreibt die Regel.

## v1.0.4.6 — 2026-11-30
- **iPhone-Kurzbefehl für jeden Server:** Der Kurzbefehl „Fundus+“ hat keine fest eingebaute Adresse mehr. Beim Hinzufügen auf dem iPhone fragt er einmal nach der Nextcloud-Adresse (vorbelegt mit https://nextcloud.com); Leerzeichen, ein Schrägstrich am Ende und ein fehlendes https:// werden ausgeglichen. Ein Mac signiert ihn einmal, jeder Server kann ihn anbieten.
- **Sicherung:** Ein Server bietet „Kurzbefehl laden“ nur an, wenn der mitgelieferte Kurzbefehl zu ihm passt (neu: für alle; ein älterer mit fest eingebauter Adresse cloud.example.com nur dort).

## v1.0.4.5 — 2026-11-30
- MiniMark 1.3.9 (4): Ein geöffneter Clip zuckt beim Scrollen nicht mehr (seit 1.3.9 (2) zog ein nicht aufgehobener Scroll-Schutz die Ansicht beim Wischen mit dem Finger zurück).
- INSTALL.md: Update und Erstinstallation, Deinstallieren und Neuinstallieren ausführlich.

## v1.0.4.4 — 2026-11-30
- **Anpinnen:** Im Kopf des Lesers (App) bzw. von MiniMark (Fundus-Seite) steht eine Pinnadel – schräg und umrandet wie 📌, wenn nicht angepinnt; senkrecht und gold, wenn angepinnt. Ein Tipp schaltet um. Angepinnte Einträge tragen in der Liste eine kleine Pinnadel vor dem Titel. Im Filter gibt es bei „Art“ den Eintrag „Angepinnt“ (kombinierbar mit anderen Arten). Gilt pro Benutzer und nur in Fundus, unabhängig von den Nextcloud-Favoriten.
- **Fundus-Seite:** Jede Zeile hat rechts eine Pinnadel – sie erscheint beim Darüberfahren (auf Touch-Geräten immer) und bleibt sichtbar, solange der Eintrag angepinnt ist. So lassen sich auch PDF, Bilder und andere Dateien anpinnen, die in Nextcloud öffnen.

## v1.0.4.3 — 2026-11-30
- **Liste ruhiger:** Meldet der Server eine Änderung irgendwo in Nextcloud (Indizieren, Abgleich, andere Benutzer), holt die Liste die Treffer still im Hintergrund und baut sich nur neu auf, wenn sich bei den angezeigten Treffern wirklich etwas geändert hat. Kein mehrfaches Neuladen mehr nach der Rückkehr aus einem Clip. App und Fundus-Seite gleich.
- **Teilen – Als Webseite senden:** Bei Clips und Notizen (in MiniMark geöffnet) steht oben die neue Zeile. MiniMark macht daraus eine einzige Webseiten-Datei (.html) mit allen Bildern, immer hell; sie lässt sich per WhatsApp, Mail usw. überall lesen. „Datei senden“ schickt weiter die md-Datei.
- MiniMark 1.3.9 (3) (liefert die Webseite) und 1.3.9 (2): Im Lesemodus reagieren Objekte (Bilder, Tabellen, Formeln, Diagramme, Code …) nicht mehr wie im Editor – keine Griffe, Rahmen oder Menüs. Text markieren, Links und Suchtreffer bleiben.

## v1.0.4.2 — 2026-11-30
- **Teilen – Datei senden:** Es geht nur noch die Datei selbst hinaus. Bisher kam der Dateiname als zweites Teil mit (eigene txt-Datei beim Empfänger; WhatsApp machte daraus eine Textnachricht statt eines Dokuments).

## v1.0.4.1 — 2026-11-29
- MiniMark 1.3.9 (1): Beim Öffnen eines Dokuments blitzt die Werkzeugleiste nicht mehr kurz auf (Android, Chrome, Safari); eingebettet kein kurz falsches Farbschema.

## v1.0.4.0 — 2026-11-29
- Dunkles Design: Die App wird dunkel, wenn das Betriebssystem auf dunkel steht (alle Ansichten, Dialoge und die Leiste oben). Die Fundus-Seite in Nextcloud folgt dem Nextcloud-Design (bei „Systemeinstellung“ ebenfalls dem Betriebssystem).
- MiniMark 1.3.9 (0): eingebettet ohne Handbuch- und Einstellungs-Knopf in der Werkzeugleiste; Farbschema folgt immer dem System.

## v1.0.3.59 — 2026-11-29
- MiniMark 1.3.8 (29): Import-Hinweise für Word und PDF einheitlich – reine Info verschwindet nach etwa 6 s von selbst, nur Hinweise auf verlorene Inhalte bleiben mit × stehen; beim Erfassen ohne „noch nicht gesichert“. Leere Seite ohne den Hinweis „Beginne zu schreiben …“.

## v1.0.3.58 — 2026-11-29
- Clip öffnen wartet nicht mehr auf die MiniMark-Prüfung beim Start („Rahmen 1,50 s“) – das war die Ursache für das langsame Laden und den Laufbalken auf dem iPhone. Gewartet wird nur noch, wenn tatsächlich gerade eine neue MiniMark-Version übernommen wird.

## v1.0.3.57 — 2026-11-29

- **Messzeile erweitert (Tipp auf die Trefferzahl nach dem Öffnen eines Clips):** welche MiniMark-Version im Rahmen
  läuft, welche Version MiniMarks Offline-Helfer hat (aktiv / wartend / wird geladen) und wie viele
  Fortschrittsmeldungen mit welcher Dateigröße kamen – um langsames Laden und den Laufbalken auf iOS einzugrenzen.

## v1.0.3.56 — 2026-11-29

- **App: Tippen auf Statusleiste/Dynamic Island führt an den Listenanfang (iPhone, iPad).** Bisher scrollte nicht die
  Seite, sondern ein Kasten darin (overflow-x auf html und body machte body zum Scrollbereich) – iOS fand nichts zum
  Hochscrollen, und Fundus' eigenes Zurücksetzen der Liste (window.scrollTo) wirkte nicht. Jetzt scrollt die Seite;
  seitlich steht weiterhin nichts über.

## v1.0.3.55 — 2026-11-29

- **„Datei wählen …“ löst wieder aus.** Der Fokus auf den Knopf klappte Art/Ordner/Tags ein, der Knopf rutschte unter
  dem Zeiger nach oben und der Klick ging daneben. Einklappen jetzt nur beim Schreiben (Textfelder, MiniMark), nicht
  bei Knöpfen.
- **Überschrift nicht doppelt bei langen Titeln.** Eine Überschrift ganz oben in Notiz/umgewandeltem Dokument wird als
  Ganzes zur Clip-Überschrift (bisher auf 70 Zeichen gekürzt – die gekürzte Fassung kam dazu, die Zeile blieb stehen).

## v1.0.3.54 — 2026-11-29

- **HTTP 400 beim Erfassen von Notizen und umgewandelten Dokumenten behoben** (Fehler aus 1.0.3.53): „md“ war als
  Text-Parameter angegeben, die App schickt aber eine Zahl – Nextcloud lehnt das mit 400 ab. Jetzt wie „pasted“ gelesen.
- Testumgebung: antwortet wie Nextcloud mit 400, wenn ein Text-Parameter etwas anderes bekommt, und liest auch die
  per getParam gelesenen Angaben aus dem Controller.

## v1.0.3.53 — 2026-11-29

- **Fehler seit 1.0.3.32 behoben: Markdown aus MiniMark kam beim Server nicht als Markdown an.** Die Schnittstelle
  (ApiController::collect) reichte die Angaben „md“ (Text ist schon Markdown) und „file“ (Name des umgewandelten
  Dokuments) nicht an den Dienst weiter. Folge: Notizen und umgewandelte Dokumente wurden wie getippter Klartext
  behandelt – MiniMarks Kopfbereich landete als Text im Clip, jede Zeile bekam zwei Leerzeichen angehängt, und Titel
  bzw. Dateiname wurden „Notiz“. Jetzt: Kopfbereich übernommen, Titel aus der Überschrift bzw. dem Dateinamen.
- Kopfbereich wird auch erkannt, wenn seine Zeilen Leerzeichen am Ende haben.
- Testumgebung: reicht an den Dienst jetzt nur die Angaben weiter, die auch die echte Schnittstelle nennt (aus deren
  Quelltext gelesen) – so fällt so ein Fehler beim Testen auf.

## v1.0.3.52 — 2026-11-29

- **Dokument „In Clip umwandeln“.** Unter Art „Dokument“ ein Umschalter: „Als Original ablegen“ (wie bisher, mehrere
  Dateien, ohne Tags) oder „In Clip umwandeln“: eine Markdown-, Word- oder PDF-Datei wählen – MiniMark wandelt sie samt
  Bildern um und zeigt sie im Dialog (bearbeitbar); Erfassen legt sie als Clip mit Tags ab. Titel: Überschrift ganz oben,
  sonst der Dateiname. Die Wahl wird gemerkt. App und Fundus-Seite. Braucht MiniMark 1.3.8 (27) (eingebaut).
- **Ladebalken: Ursache des Zappelns behoben.** Der unsichtbare Balken stand von Anfang an in seiner Lauf-Form (30 %);
  der erste Fortschritt machte ihn sichtbar und ließ ihn auf den echten Wert schrumpfen. Jetzt steht er leer bereit und
  springt beim ersten Fortschritt ohne Animation auf den Wert; der Laufbalken nur noch, wenn nach 1,5 s nichts kommt.

## v1.0.3.51 — 2026-11-29

- **Laufbalken erst nach 5 s ohne Fortschritt.** Bei großen Clips braucht der Server oft länger als 1,5 s bis zu den
  ersten Daten – der Laufbalken erschien dann noch kurz vor dem echten Fortschrittsbalken.

## v1.0.3.50 — 2026-11-29

- **Ladebalken ohne Gezappel.** Der hin- und herlaufende Balken erscheint erst, wenn nach 1,5 s noch keine
  Fortschrittsmeldung von MiniMark da ist (ältere MiniMark, Server ohne Größenangabe); sonst gleich der sich füllende
  Balken. Kurze Ladevorgänge zeigen gar keinen Balken.

## v1.0.3.49 — 2026-11-29

- **Neue MiniMark-Version gleich beim ersten Clip (wieder).** Beim ersten Start einer neuen Fundus-Version holt Fundus
  MiniMark einmal neu und übernimmt es sofort (gemerkt je Gerät); danach keine Prüfungen bis zum nächsten Paket. Öffnet
  man währenddessen einen Clip, wird höchstens 1,5 s gewartet. Bremst nicht mehr, seit MiniMarks Helfer die Clip-Dateien
  nicht mehr durchreicht (MiniMark 1.3.8 (23)).

## v1.0.3.48 — 2026-11-29

- **MiniMark 1.3.8 (26) eingebaut:** MiniMark hält gelesene Clips selbst vor (mit Nextclouds Versionskennzeichen) und
  fragt beim nächsten Öffnen nur „geändert?“ – unveränderte Clips erscheinen sofort, auch in Safari und auf dem iPhone
  (dort nutzte der Browser seinen eigenen Zwischenspeicher nicht). Höchstens 50 Dateien / 100 MB; bei Abmeldung geleert.

## v1.0.3.47 — 2026-11-29

- **Ladebalken beim Öffnen eines Clips.** Oben im Leser (App) bzw. im MiniMark-Fenster (Fundus-Seite) läuft ein schmaler
  Balken, bis MiniMark den Clip zeigt; sobald MiniMark meldet, wie viel der Datei schon da ist, füllt er sich (MiniMark
  1.3.8 (25)). Ohne Größenangabe des Servers läuft er nur. Verschwindet beim Anzeigen, spätestens nach 60 s.
- **MiniMark 1.3.8 (25) eingebaut** (meldet den Lesefortschritt).

## v1.0.3.46 — 2026-11-29

- **MiniMark 1.3.8 (24) eingebaut:** Clip-Dateien werden mit Nachfrage beim Server gelesen („geändert?“) – eine
  unveränderte Datei kommt aus dem Zwischenspeicher des Browsers, statt jedes Mal ganz neu geladen zu werden.

## v1.0.3.45 — 2026-11-29

- **MiniMark 1.3.8 (23) eingebaut:** MiniMarks Offline-Helfer (Service Worker) fasst nur noch MiniMarks eigene Dateien an;
  Clip-Dateien, Bilder und Anmeldeschlüssel aus Nextcloud lädt der Browser direkt. Auf dem iPhone dauerte das Lesen einer
  2,4-MB-Clip-Datei vorher 5,4 s. (Wirkt, sobald die neue MiniMark-Version auf dem Gerät übernommen ist – ab dem zweiten,
  spätestens dritten geöffneten Clip.)

## v1.0.3.44 — 2026-11-29

- **MiniMark-Auffrischung beim Start zurückgenommen.** Seit 1.0.3.35 übernahm Fundus beim ersten Start einer neuen
  Fundus-Version MiniMark von sich aus; seitdem öffneten Clips auf dem iPhone sehr langsam (gemessen: MiniMark nach
  0,1 s geladen, Clip erst nach ~15 s angezeigt). Jetzt wieder wie vorher: MiniMark übernimmt neue Versionen selbst;
  Fundus greift nur noch ein, wenn eine Notiz stumm bleibt (alte MiniMark ohne Notizmodus).
- Zeiten-Hinweis: zusätzlich „Datei … gelesen in …“ (Größe und Ladezeit der Datei im MiniMark-Rahmen).
- Bleibt: Rahmen kommt mit fertiger Adresse auf die Seite (Safari: ein Zurück genügt).

## v1.0.3.43 — 2026-11-29

- **Messung beim Öffnen eines Clips (App).** Nach dem Öffnen eines Markdown-Clips zeigt der Zeiten-Hinweis (Tipp auf die
  Trefferzahl) zusätzlich: Rahmen · MiniMark geladen · angezeigt (je ab dem Tipp) und ob MiniMark aus seinem
  Offline-Vorrat kam – um die langsame Anzeige auf dem iPhone einzugrenzen.

## v1.0.3.42 — 2026-11-29

- **Clip öffnen wieder ohne Verzögerung.** Seit 1.0.3.35 fragte Fundus vor jedem MiniMark-Rahmen erst MiniMarks
  Offline-Vorrat ab (auf dem iPhone spürbar). Jetzt wird nur noch gewartet, während Fundus MiniMark gerade auffrischt
  (erster Start einer neuen Fundus-Version, höchstens 1,5 s); sonst kommt der Rahmen sofort.

## v1.0.3.41 — 2026-11-29

- **Safari/iPhone: Clip öffnen ohne weißen Zwischenschritt, ein Zurück genügt.** Seit 1.0.3.35 bekam der MiniMark-Rahmen
  seine Adresse erst, nachdem er schon auf der Seite war – Safari legt dafür einen eigenen Schritt in den Verlauf (Zurück
  zeigte erst eine leere Seite). Jetzt kommt der Rahmen mit fertiger Adresse auf die Seite (Leser der App, MiniMark-Dialog
  der Fundus-Seite, Notiz im Erfassen-Dialog). Das Warten auf eine gerade laufende MiniMark-Auffrischung ist auf 1,5 s
  begrenzt.
- **MiniMark 1.3.8 (22) eingebaut:** Formeln und Werkzeuge mit Dialog setzen den Cursor wieder an die richtige Stelle
  (auch nach dem automatischen Einklappen der Werkzeugleiste in Safari/iOS).

## v1.0.3.40 — 2026-11-29

- **MiniMark 1.3.8 (21) eingebaut:** die Notiz im Erfassen-Dialog hat dieselbe Schriftgröße wie später beim Lesen
  (15 px statt 12 px); erweiterte Gestaltung setzt keine „schriftgroesse: 9pt“ mehr.

## v1.0.3.39 — 2026-11-29

- **Erfassen: Art, Ordner, Tags klappen ein.** Oben als eigener Bereich; beim Öffnen ausgeklappt, beim Tippen/Klicken in
  MiniMark oder in ein Feld darunter auf eine Zeile „Art · Ordner · Tags“ eingeklappt – ein Tipp darauf klappt wieder auf;
  fehlt der Ordner beim Erfassen, klappt er auf. Alle Arten, App und Fundus-Seite.
- **Gleiche Reihenfolge bei allen Arten:** Webadresse · (Inhalt einfügen) · Titel · (Markierter Text) · Notiz; Notiz:
  MiniMark; Dokument: Dateien (ohne Tags). „Auswahl“: markierter Text jetzt nach Webadresse und Titel.
- **Weniger Abstand** zwischen Dialogkopf und „Art“ sowie zwischen MiniMark und „Erfassen“.

## v1.0.3.38 — 2026-11-29

- **MiniMark 1.3.8 (20) eingebaut:** die eingeblendete Werkzeugleiste klappt nach einem Werkzeug, beim Weiterschreiben
  oder nach einem Klick in den Text wieder ein (eingebettetes Bearbeiten und Notiz).
- **iPhone/iPad: kein automatisches Hineinzoomen** mehr, wenn ein Feld mit kleiner Schrift den Fokus bekommt (z. B. die
  Notiz in MiniMark): `maximum-scale=1` im Viewport, nur auf iOS (dort bleibt das Zoomen mit zwei Fingern möglich;
  Android würde es verlieren). App und Fundus-Seite.
- **Notiz mit MiniMark-Dokumenteigenschaften:** schreibt MiniMark eigene Eigenschaften (Kopfbereich, z. B. Schriftgröße,
  „minimark: 1“), kommen sie jetzt in Fundus' Kopfbereich statt als zweiter Kopfbereich in den Text.

## v1.0.3.37 — 2026-11-29

- **Notiz: Überschrift nicht doppelt.** Im einfachen Textfeld als „# Titel“ getippte erste Zeile stand im Clip zweimal
  (Überschrift aus dem Titel + die Zeile selbst). Die erste Zeile wird jetzt ohne Markdown-Zeichen mit dem Titel verglichen.

## v1.0.3.36 — 2026-11-29

- **MiniMark-Auffrischung nur noch einmal je Fundus-Version.** MiniMark ändert sich nur mit einem neuen Paket: beim ersten
  Start einer neuen Fundus-Version holt und übernimmt Fundus MiniMark einmal (gemerkt je Gerät in
  `fundus.minimark.synced`); danach keine Prüfungen mehr – auch nicht bei der Rückkehr ins Fenster. Ohne MiniMark-Vorrat
  (nie geöffnet) wird nichts gemerkt und beim nächsten Start nachgesehen (ohne Netz). Vor einem MiniMark-Rahmen wird nur
  noch auf eine gerade laufende Auffrischung gewartet.

## v1.0.3.35 — 2026-11-29

- **Neue MiniMark-Version gleich beim ersten Dokument.** `window.FundusMiniMark` (collect.js, für App und Fundus-Seite):
  sucht beim Start (nach 1 s) und bei jeder Rückkehr ins Fenster (höchstens einmal je Minute) eine neuere MiniMark-Version
  in MiniMarks Offline-Vorrat, übernimmt sie sofort; vor jedem MiniMark-Rahmen (Leser, Fundus-Seite, Notiz) wird auf eine
  gerade geladene Version gewartet (höchstens 4 s). Bisher zeigte erst das zweite oder dritte Dokument die neue Version.
  Notiz nach einem Update: MiniMark nach ~2 s statt ~6 s.

## v1.0.3.34 — 2026-11-29

- **Notiz: MiniMark statt Ersatz-Textfeld nach einem Update.** MiniMark hält sich offline vor; der erste Notiz-Dialog nach
  einem Update bekam noch die alte Version (ohne Notizmodus) → Textfeld ohne Werkzeugleiste, und das für die ganze
  Sitzung. Jetzt: stumm → Fundus holt die neue MiniMark-Version, übernimmt sie und lädt den Editor neu (einmalig ~6 s);
  Fundus stößt die Aktualisierung außerdem 4 s nach dem Start an. Textfeld nur noch, wenn auch danach nichts kommt –
  und nur für diesen Dialog.

## v1.0.3.33 — 2026-11-29

- **MiniMark 1.3.8 (19) eingebaut** – mit Notizmodus (`#embed=1&note=1`): Notizen im Erfassen-Dialog werden jetzt in
  MiniMark geschrieben (App und Fundus-Seite).

## v1.0.3.32 — 2026-11-29

- **Notiz im eingebetteten MiniMark.** Bei „Notiz“ ersetzt MiniMark (`#embed=1&note=1`) Titel- und Textfeld; die erste
  Zeile wird Titel (Überschrift) und Dateiname, der Rest bleibt Markdown wie geschrieben. Der Dialog wird dafür fast
  bildschirmhoch. Braucht MiniMark mit Notizmodus (Protokoll: ready/note, get→md, focus, submit); ältere MiniMark-Versionen
  melden sich nicht → nach wenigen Sekunden das bisherige Textfeld (ohne Titelfeld).
- **„Notiz verwerfen?“** Abbrechen, ×, Esc oder Wegwischen bei einer Notiz mit Text fragt erst nach.
- **Tags direkt unter „Ordner“** bei allen Arten.
- **Wegwischen mit dem Trackpad:** Zwei Finger nach unten schließen Blätter und den Erfassen-Dialog (Mausrad nicht).

## v1.0.3.31 — 2026-11-29

- **Erfassen: Art als Auswahlliste.** Statt sechs Knöpfen eine Klappliste „Art“ (spart Platz), alphabetisch sortiert;
  Pfeil eingerückt wie bei den übrigen Listen. App und Fundus-Seite gleich.
- **Wegwischen nach unten schließt.** Erfassen-Dialog (App und Fundus-Seite, nur mit dem Finger) sowie in der App alle
  Blätter mit Griffleiste (Filter, Konto, Lesezeichen, Teilen) lassen sich nach unten wegwischen – wirkt wie Abbrechen/×.
  Kurzes Ziehen federt zurück; ist eine Liste darin hochgescrollt, scrollt der Finger zuerst.

## v1.0.3.30 — 2026-11-29

- **Erfassen, Notiz: Tags über dem Text.** Bei „Notiz“ stand „Tags“ zuletzt, die Vorschlagsliste verschwand hinter
  „Erfassen“. Reihenfolge jetzt Titel, Tags, Text. Außerdem rollt der Dialog beim Aufklappen der Liste so weit, dass
  sie ganz zu sehen ist (bei allen Arten).

## v1.0.3.29 — 2026-11-29

- **update_fundus.sh meldet, welche Werkzeuge neu eingerichtet werden müssen:** Es vergleicht das zuletzt
  installierte Projekt mit dem neuen Paket – Lesezeichen (Code des Lesezeichens), Chrome-Erweiterung (deren Dateien
  und der Code) und iPhone-Kurzbefehl (Code und Aufbau, nicht die angezeigte Versionsnummer), genau so gerechnet wie
  der Server, der „veraltet“ meldet (geänderte Kommentare zählen nicht). Am Ende steht dann ein roter, umrahmter
  Block „NACH DER INSTALLATION NEU EINRICHTEN“ mit den betroffenen Werkzeugen und wie man sie lädt; die
  Mitteilung am Mac/Telefon nennt sie auch. Sonst eine Zeile „unverändert – nichts neu einrichten“.

## v1.0.3.28 — 2026-11-29

- **Erfassen-Dialog: Tag-Vorschläge wie im Eigenschaften-Feld.** In „Tags“ (oder nach einem Komma) klappen sofort
  die zuletzt benutzten Tags auf; Tippen zeigt passende vorhandene Tags. Antippen (oder Pfeiltasten + Enter) setzt
  den Tag ein und hängt „, “ an, die Liste bleibt für den nächsten offen; Esc schließt nur die Liste, Enter ohne
  Auswahl erfasst wie bisher. App und Fundus-Seite gleich.
- **Tag-Liste sofort da:** Fundus lädt die Liste einmal je Seite, schon kurz nach dem Start, und hält sie im
  Browser vor (je Nutzer); Erfassen-Dialog und Eigenschaften-Feld teilen sie. Ist sie älter als eine Minute, wird
  sie im Hintergrund erneuert. Neu benutzte Tags rücken sofort nach vorn.

## v1.0.3.27 — 2026-11-29

- **Zurück nach dem Haken fragt nicht mehr „nicht gesichert“:** Speichert MiniMark nach dem Haken noch im Hintergrund,
  wartet „Zurück“ (Knopf, Wischen, Browser-Zurück) auf das Speichern – Meldung „Speichern …“ – und schließt dann.
  Nur wenn das Speichern scheitert oder nach 20 s nicht durch ist, kommt die Frage wie bisher.
- **Zeitmessung:** Ein Tipp auf die eingeblendeten Zeiten blendet nur sie aus und öffnet nicht den Treffer darunter.
- **Erfassen (SPIEGEL-Interviews):** Der ganze Interviewtext stand als Zitat da – SPIEGEL kennzeichnet den Fließtext
  mit „RichText--highlight“, das galt als Textkasten. Fließtext-Abschnitte gelten nicht mehr als Kasten; echte
  Kästen („Zur Person“) und hervorgehobene Zitate bleiben Zitate.
- **Erfassen: „Außerdem in dieser Ausgabe“ / „Mehr zum Thema“** (Hinweise auf andere Artikel, von der Seite als
  related_articles / article_teaser markiert) samt Überschrift, Lesezeit und Bild fallen weg. Andere
  Referenzseiten (heise, t-online) unverändert.

## v1.0.3.26 — 2026-11-29

- **MiniMark 1.3.8 (18) übernommen** (unverändert): Der Haken schaltet sofort auf Lesen, gespeichert wird dahinter
  (Fehler: Meldung, zurück zum Bearbeiten). Beim Bearbeiten in Fundus keine Tab-Leiste. Auf Touch-Geräten startet
  die Werkzeugleiste eingeklappt (Knopf oben rechts klappt sie auf), mit Maus bleibt alles wie bisher.

## v1.0.3.25 — 2026-11-29

- **Orangefarbener Punkt am Haken:** Beim Bearbeiten eines Dokuments in der App zeigt der Haken oben einen orangen
  Punkt, solange die Datei ungespeicherte Änderungen hat (Farbe wie MiniMarks „geändert“-Punkt); nach dem Speichern
  verschwindet er.
- Für MiniMark beauftragt (eigener Chat): beim Bearbeiten in Fundus ohne Tab-Leiste, Werkzeugleiste hinter einem
  ☰-Knopf, Haken schaltet sofort auf Lesen und speichert im Hintergrund.

## v1.0.3.24 — 2026-11-29

- **Zeitmessung ausblenden:** Ein zweiter Tipp auf die Trefferzahl blendet die Zeiten wieder aus (Schalter), ebenso
  jeder Tipp oder Klick an eine andere Stelle im Fundus-Fenster; sonst verschwinden sie nach 15 s von selbst.

## v1.0.3.23 — 2026-11-29

- **Listen ohne Suchwort schneller** (z. B. „Clip“, neueste zuerst): Die Datenbank kannte nur den Besitzer als
  Suchhilfe und las für die 30 neuesten Clips alle Einträge des Nutzers (0,8 s auf Jos Server). Zwei neue
  Datenbank-Indizes (Besitzer + Datum, Besitzer + Art + Datum) – sie werden beim Update einmalig angelegt.
- Zeitmessung: Bei Listen ohne Suchwort heißt der erste Server-Schritt jetzt „Liste“ statt „Wörter“.

## v1.0.3.22 — 2026-11-29

- **Suche schneller: die Textausschnitte unter den Treffern.** Jos Messung zeigte: von 5,4–6,1 s Serverzeit
  („steuern 2025“, 575 Treffer, darunter ganze SPIEGEL-Ausgaben, 8,3 MB Text auf der ersten Seite) gingen 5,3–5,9 s
  allein in die Ausschnitte. Fundus zerlegte dafür jeden langen Text vollständig in Wörter und bestimmte von jedem
  die Grundform; jetzt werden nur noch die Wörter herausgesucht, die mit den Anfangsbuchstaben eines Suchworts
  beginnen (Umlaute mitbedacht), und die Fundstelle wird in einem Durchgang gesucht statt Wort für Wort. Gleiche
  Ergebnisse (Vergleich alt/neu: Hervorhebungen und Ausschnitte identisch), im Test rund 50-mal schneller.

## v1.0.3.21 — 2026-11-29

- **Zeitmessung der Suche, zweite Zeile: die Schritte auf dem Server.** Wörter nachschlagen (mit Zahl der
  Kandidaten), Daten laden, Prüfen (mit Zahl der geprüften Freigaben), Ordnen (mit Zahl und Größe der dafür
  gelesenen Volltexte), Seite, Texte der angezeigten Treffer (Größe) und Ausschnitte. Anlass: auf dem iPhone
  brauchte der Server 5,2 s für „steuern 2025“ (PDF), auf dem Mac 0,9 s ohne Suchwort. Die Meldung ist breiter und
  bleibt 15 s stehen.

## v1.0.3.20 — 2026-11-29

- **Zeitmessung der Suche (App):** Ein Tipp auf die Trefferzahl („12 Treffer · beste zuerst“) zeigt, wo die Zeit
  der letzten Suche blieb: Anmeldung (Sicherheitszeichen, Wiederholungen mit ihren Antworten, z. B. „401, 401, 200“,
  stille Neuanmeldung), Server, Netz und Anzeige. Der Server meldet seine Rechenzeit dafür mit. Anlass: auf dem
  iPad dauern Suchen deutlich länger.

## v1.0.3.19 — 2026-11-28

- **Erfassen: ein Bild in mehreren Größen nur noch einmal.** Seiten wie SPIEGEL legen dasselbe Bild zweimal an
  (eine Größe für breite, eine für schmale Bildschirme, die andere jeweils versteckt) – im Clip stand es doppelt
  (Aufmacherbild und „Mehr zum Thema“). Folgt auf ein Bild ohne Text dazwischen ein Bild mit derselben Beschreibung
  im selben Link, Listenpunkt, Bildrahmen oder <picture>, bleibt nur das größere. Galerien mit verschiedenen
  Bildern bleiben unberührt. Gilt für alle Erfassungswege.

## v1.0.3.18 — 2026-11-28

- **MiniMark 1.3.8 (17) übernommen** (unverändert): Im Lesemodus erscheint die Leiste „Dokumenteigenschaften“ nicht
  mehr – die Angaben zeigt Fundus' Eigenschaften-Feld. Beim Bearbeiten ist sie wie bisher da und lässt sich öffnen;
  in der Datei bleibt alles unverändert.

## v1.0.3.17 — 2026-11-28

- **MiniMark 1.3.8 (16) übernommen** (unverändert aus dem MiniMark-Chat): Im Lesemodus auf dem iPhone beginnt das
  Dokument ohne Suchbegriff oben, ohne graue Streifen oben und unten (die Bildschirmränder des iPhones wurden im
  Fundus-Rahmen doppelt berücksichtigt). Messhilfe: &diag=1 im Link.

## v1.0.3.16 — 2026-11-28

- **Tag-Liste kürzer:** Die aufgeklappte Vorschlagsliste ist höchstens etwa fünf Zeilen hoch (ein Viertel der
  Bildschirmhöhe, höchstens 180 Punkte) und lässt sich darin verschieben – auf dem Telefon bleibt Platz für die
  Tastatur. Mit den Pfeiltasten gewählte Einträge rollen ins Bild.
- **Eigenschaften starten immer zugeklappt:** Jedes geöffnete Dokument beginnt mit geschlossener Tag-/
  Eigenschaften-Anzeige (vorher merkte sich Fundus den letzten Zustand). App und Fundus-Seite gleich.

## v1.0.3.15 — 2026-11-28

- **Tags: zuletzt benutzte sofort zur Auswahl.** Ein Tipp/Klick in „Tag hinzufügen …“ klappt gleich die zuletzt
  benutzten Tags auf (neueste zuerst, bis zu 8, ohne die schon gesetzten). Antippen fügt hinzu, die Liste bleibt für
  den nächsten offen; Pfeiltasten wählen, Esc schließt, Tippen sucht wie bisher in allen Tags. „Zuletzt benutzt“ merkt
  sich Fundus beim Hinzufügen im Eigenschaften-Feld und beim Erfassen mit Tags; vorher gelten die Tags der zuletzt
  geänderten Dateien.
- **Tags unter dem Eingabefeld:** Das Feld steht jetzt in voller Breite oben, die Vorschläge direkt darunter, die
  vorhandenen Tags darunter – auf dem Telefon wird das Feld nicht mehr schmal. App und Fundus-Seite gleich.

## v1.0.3.14 — 2026-11-28

- **Kurzbefehl: erst den alten löschen, dann neu laden.** iOS legt trotz „Ersetzen“ einen zweiten „Fundus+“ an.
  Der Hinweis „Kurzbefehl veraltet“ sagt jetzt „Lösch zuerst den alten „Fundus+“ in der Kurzbefehle-App, dann lade
  ihn neu.“; ebenso die Beschreibung beim iOS-Kurzbefehl unter „„Fundus+“ verwalten“ (App und Fundus-Seite).

## v1.0.3.13 — 2026-11-28

- **Alle drei Werkzeuge heißen jetzt „Fundus+“** (vorher „Fundus ↑“): Lesezeichen, Chrome-Erweiterung und
  iPhone-Kurzbefehl, ebenso alle Texte, Hinweise und der Menüeintrag „„Fundus+“ verwalten“. Grund: Seit dem Namen
  mit Pfeil ersetzte iOS beim Neuladen den vorhandenen Kurzbefehl nicht mehr, sondern legte einen zweiten an. Das
  „+“ ist ein gewöhnliches Zeichen; der Kurzbefehl wird als „Fundus+.shortcut“ geladen.
- Einmalig: Kurzbefehl neu laden und die alten „Fundus ↑“ löschen; Erweiterung neu laden; Lesezeichen neu in die
  Leiste ziehen (oder umbenennen).

## v1.0.3.12 — 2026-11-28

- **☰-Menü der Fundus-Seite neu geordnet und benannt:** „„Fundus ↑“ verwalten“, „Fundus im Browser öffnen“
  (vorher „Fundus-App“), „Dateien neu einlesen“ (vorher „Meine Dateien neu einlesen“, auch während des Laufs),
  „Ausnahmen …“. Pfeiltasten folgen der neuen Reihenfolge. Das ☰-Menü steht jetzt ganz rechts, das „+“ links
  daneben.

## v1.0.3.11 — 2026-11-28

- **Fundus-Seite in Nextcloud wie die App aufgebaut** (weiter im Nextcloud-Stil): Neben der Suche ein Filter-Knopf
  (Symbol, mit Zahl der aktiven Filter), der die Filter auf- und zuklappt – jetzt bei jeder Fensterbreite, der
  Zustand bleibt gemerkt. Rechts daneben ein ☰-Menü mit „„Fundus ↑“ verwalten“, „Ausnahmen …“, „Meine Dateien neu
  einlesen“ (zeigt wie bisher, wenn es läuft) und „Fundus-App“; schließt mit Auswahl, Klick daneben oder Esc,
  Pfeiltasten gehen durch die Einträge. Der Erfassen-Knopf rechts in der Zeile zeigt wie in der App nur noch „+“ (runder Knopf in der
  Nextcloud-Hauptfarbe, Hinweis beim Darüberfahren). Unten steht nur noch die Statuszeile.

## v1.0.3.10 — 2026-11-28

- **Tags sofort sichtbar:** Ein neuer oder entfernter Tag erscheint sofort in der Liste des Clips; geschrieben wird
  gleich danach im Hintergrund. Mehrere Änderungen kurz hintereinander gehen zusammen hinaus, und eine Änderung
  während eines laufenden Schreibens folgt ihm – nichts geht verloren, das Eingabefeld behält den Fokus.
- **Mehrere Clips kurz hintereinander löschen:** Jeder gelöschte Clip verschwindet sofort aus der Liste und kommt
  in eine Warteschlange; Nextcloud erledigt einen nach dem anderen. Am Ende eine Meldung („3 Clips sind im
  Papierkorb.“); klappt einer nicht, kommt er mit Meldung zurück in die Liste. Wer die Seite verlässt, solange noch
  welche warten, wird vom Browser gefragt. App und Fundus-Seite gleich.

## v1.0.3.9 — 2026-11-28

- **Startbildschirm ohne Sonderweg:** Auch das iPhone bekommt keine festen Startbilder mehr – wie das iPad zeigt
  es beim Öffnen sofort den dunklen Hintergrund und dann das Fundus-Logo der Seite (in jeder Größe unverzerrt).

## v1.0.3.8 — 2026-11-28

- **Eigenschaften im Kopf der Ansicht:** Bei Markdown-Dateien (Clips und alle anderen .md) klappt ein neuer Knopf
  (Tag-Symbol) unter Titel und Pfad die Eigenschaften auf: Quelle (Link), Autor, Erfasst/Erstellt – und die
  Tags als Kärtchen mit ×. Neue Tags im Feld dahinter, mit Vorschlägen aus den schon verwendeten Tags (Häufigkeit,
  Pfeiltasten, ↩ übernimmt oder legt neu an, Komma trennt). Jede Änderung wird sofort in die Datei geschrieben
  (Kopfbereich wird angelegt, wenn er fehlt), die Ansicht lädt neu, die Suche kennt die Tags Sekunden später.
  Mit ungespeicherten Änderungen in MiniMark warten die Tags; wurde die Datei inzwischen geändert, werden die
  Eigenschaften neu geladen statt überschrieben. Auf- oder zugeklappt bleibt gemerkt. App und Fundus-Seite gleich.
- **App so breit wie das Fenster:** keine schmale Spalte mehr in der Mitte (iPad quer, breite App-Fenster);
  iPhone quer frei von der Kamera-Aussparung. Dialoge bleiben wie sie sind.
- **iPad: kein verzerrtes Startbild mehr:** Die Startbilder für iPads entfallen – quer, in Split View oder mit
  Stage Manager passte die Fenstergröße nie genau, und iPadOS zog das Bild in die Breite. Jetzt erscheint sofort der
  dunkle Hintergrund mit dem unverzerrten Fundus-Startbild der Seite.

## v1.0.3.7 — 2026-11-28

- **Hänger beim Speichern, eigentliche Ursache:** Der Clip war nach ~3 s eingelesen (auf dem Mac schon sichtbar),
  das Speichern wartete danach aber weiter: Fundus nahm den Clip aus der Warteschlange des Hintergrund-Einlesens
  bzw. trug ihn dort ein – und hatte das Hintergrund-Einlesen ihn gerade in Arbeit, wartete das, bis es mit seinem
  ganzen Stapel fertig war (84–94 s). Jetzt wird nur eingetragen, was noch nicht wartet (eine Abfrage, die nie
  wartet), und nichts mehr herausgenommen – das Hintergrund-Einlesen sieht den Clip unverändert und erledigt den
  Eintrag sofort.
- **„Aus der Zwischenablage“ als vorgeschlagener Knopf (blau umrandet)**, solange die Seite noch nicht übernommen
  ist – darf der Browser ohne Nachfrage hineinsehen, nur wenn dort wirklich etwas liegt. Gleich in App und
  Fundus-Seite.
- **Große Bilder kommen nach:** Bilder, die beim Speichern zu langsam kamen oder zu groß waren (heises Originale
  mit mehreren MB, z. B. beim Einfügen unter Android), lädt der Server nach der Antwort noch einmal – mit bis zu
  60 s und 60 MB je Bild – und setzt sie verkleinert in den Clip. Die Fertig-Meldung sagt „N große Bilder werden
  noch geladen und erscheinen gleich im Clip.“ Bilder, die der Server nicht lesen kann (Format), wandelt wie
  bisher der Browser um.
- **Tabelle seitlich scrollen springt nicht mehr zur Liste zurück (Mac, zwei Finger):** Eine Wischbewegung, die
  über etwas beginnt, das selbst seitlich scrollt (breite Tabelle, Codeblock, zu breite Seite), gehört ganz diesem –
  auch wenn es am linken Rand ankommt und der Schwung weiterläuft. Zurück wischen geht von überall sonst.
  App und Fundus-Seite (MiniMark) gleich.

## v1.0.3.6 — 2026-11-28

- **Speichern wartet nicht mehr auf den Suchindex:** Ein Clip (oder eine in MiniMark gespeicherte Notiz) wird erst
  eingelesen, nachdem die Antwort an den Browser gegangen ist. Das Erfassen ist damit nach wenigen Sekunden
  fertig (gemessen: 101,6 s, davon 94,2 s Index); die Liste zeigt den Clip wenige Sekunden später.
- **Ursache messen:** Dauert das Einlesen eines Clips länger als 10 s, steht im Nextcloud-Protokoll, wo die Zeit
  blieb („Fundus: indexing … at once took … s (terms …, delete …, doc …, postings …, commit …)“).
- Ein leeres Zitat („>“ ohne Text) entfällt.

## v1.0.3.5 — 2026-11-28

- **Ursache sichtbar machen:** Kann der Browser eine Folgeseite nicht aufbereiten, schickt er den Grund mit; der
  Server lädt diese Seite dann selbst (der Clip bleibt vollständig) und schreibt den Grund ins Nextcloud-Protokoll
  („Fundus: the browser could not prepare page …“).

## v1.0.3.4 — 2026-11-28

- **Lesezeichen/Kurzbefehl/Erweiterung blieben bei „Fundus: 4 …“ stehen:** Ging beim Laden einer Folgeseite
  eines mehrseitigen Artikels etwas schief (ein Fehler beim Aufbereiten dieser Seite), lief das Erfassen nicht
  weiter – das Fenster blieb stehen. Jetzt wird eine solche Seite übersprungen, und nach spätestens 40 s wird mit
  dem gesendet, was da ist. Das Fenster zeigt den Fortschritt („Fundus: 2 / 4 …“).
- Lesezeichen „Fundus ↑“ neu in die Leiste ziehen, Erweiterung und iPhone-Kurzbefehl neu laden.

## v1.0.3.3 — 2026-11-28

Aus dem Vergleich des heise-Drucker-Artikels über Lesezeichen, Erweiterung, iPhone und Android:
- **Autor:** Im Browser kam „heise online“ statt „Rudolf Opitz“ – die Haupttext-Erkennung hielt einen Link auf
  die Website für die Autorzeile. Jetzt zählt der im Seitenkopf genannte Autor, außer er ist nur der Name der Website.
- **Leere Zeilen aus Leerzeichen** (44 im Artikel, von leeren Absätzen der Seite) entfallen; Bild-Links ohne
  Leerzeichen in den Klammern („[![…](…)](…)“).
- **Eigenwerbung der Seite** („Mehr von c't Magazin“: ein Bild, das auf eine Start- oder Rubrikseite derselben
  Website verlinkt) wird weggelassen – kam beim Einfügen unter Android mit.

## v1.0.3.2 — 2026-11-28

- **Hängen beim Speichern (Erweiterung):** Beim Speichern liest Fundus den Clip sofort in die Suche ein. Lief
  gleichzeitig das Einlesen im Hintergrund, hielt dieses seine Datenbankzeilen fest, und das Speichern wartete
  bis zu 50 s darauf (im Protokoll: „Lock wait timeout“). Jetzt wartet das sofortige Einlesen höchstens 3 s; dann
  übernimmt es der Hintergrund. Die im Browser umgewandelten Bilder lösen nicht mehr bei jedem Viertel ein
  erneutes Einlesen aus, sondern nur einmal am Ende; ein neuer Clip wird nach dem sofortigen Einlesen nicht noch
  einmal im Hintergrund gelesen.
- **Zeitangabe:** Dauert das Erfassen 3 s oder länger, nennt die Fertig-Meldung jetzt auch die Zeit für die Bilder
  im Browser und deren Speichern (davon Server) – so ist bei einem Hänger erkennbar, ob Server oder Browser wartet.

## v1.0.3.1 — 2026-11-28

- **Installer ohne Warnflut:** Der Mac packte Datei-Zusatzangaben mit ein (z. B. die Download-Quarantäne), das
  tar auf dem Server warnte bei jeder Datei („Ignoriere unbekanntes Schlüsselwort …“). Der Mac lässt sie jetzt
  weg, und der Installer überhört sie zusätzlich (auch bei älteren Installern harmlos).

## v1.0.3.0 — 2026-11-28

- Neue Versionsreihe 1.0.3 (Stand wie 1.0.2.86): ein Installer für alle Server, Werkzeuge „Fundus ↑“,
  Bilder in Anzeigegröße, lesbare Fehlermeldungen.

## v1.0.2.86 — 2026-11-28

- **Alle drei Werkzeuge heißen „Fundus ↑“:** iPhone-Kurzbefehl (Dateiname „Fundus ↑.shortcut“, iOS übernimmt ihn
  als Namen), Chrome-Erweiterung (Name, Eintrag im Rechtsklick-Menü; Knopf-Tooltip „Fundus ↑ – Seite in Fundus
  erfassen“) und wie schon das Lesezeichen. Alle Texte in App und Fundus-Seite („„Fundus ↑“ verwalten“, Hinweise
  auf veraltete Fassungen, Anleitungen) nennen den neuen Namen.

## v1.0.2.85 — 2026-11-28

- **Lesezeichen heißt „Fundus ↑“** (vorher „In Fundus erfassen“): kurzer Name für die Lesezeichenleiste.
  Auch der Hinweis auf ein veraltetes Lesezeichen nennt den neuen Namen. Erweiterung und iPhone-Kurzbefehl
  heißen weiter „In Fundus erfassen“.

## v1.0.2.84 — 2026-11-28

- **Ein Installer statt Upload-Ordner:** `update_fundus.sh` packt App, PHP-Bibliotheken und iPhone-Kurzbefehl
  in eine einzige Datei `fundus_install_vX_Y_Z_B.sh` (neben das ZIP) und lädt nur diese nach `~/Downloads`.
  Auf dem Server: `bash ~/Downloads/fundus_install_vX_Y_Z_B.sh` (fragt selbst nach sudo). Eine Prüfsumme
  verhindert, dass eine unvollständig übertragene Datei installiert.
- **Auch für andere Server:** Die Datei allein genügt. Der Installer findet Nextcloud selbst (Snap oder normale
  Installation, z. B. `/var/www/nextcloud`), sonst `--nextcloud=/pfad`.
- Der frühere Upload-Ordner `~/Downloads/fundus` wird beim ersten Hochladen entfernt.

## v1.0.2.83 — 2026-11-28

Durchsicht aller Fehlermeldungen:
- **Serverfehler lesbar:** Ein unerwarteter Fehler beim Erfassen oder beim Speichern der Ausschlussliste
  kommt als Satz („Auf dem Server ist ein Fehler aufgetreten (…). Die Einzelheiten stehen im
  Nextcloud-Protokoll.“) statt als rohe Programmmeldung.
- **Bilder, die Webadresse bleiben, werden genannt:** Die Fertig-Meldung sagt, wie viele Bilder sich nicht
  laden ließen.
- **Fundus-Seite, Link in MiniMark auf eine fehlende Datei:** Meldung „Die Datei wurde nicht gefunden.“ wie in
  der App (vorher nichts). Kurzmeldungen erscheinen jetzt auch über einem offenen Dialog. Eine verlinkte
  Markdown-Datei öffnet mit Überschrift und Pfadzeile wie jede andere.
- **App, Link teilen:** Lehnt das Teilen-Menü ab oder geht es schief, sagt die App das (vorher nichts).

## v1.0.2.82 — 2026-11-28

- **„Inhalt einfügen“ speicherte nicht (seit 1.0.2.64):** Beim Ergänzen von Titelbild und Vorspann aus dem
  Seitenkopf wurden intern die Kopfangaben des Clips überschrieben, das Speichern brach mit einem Fehler ab.
  Behoben; Teilen ohne Einfügen war nicht betroffen.
- **Fehlermeldungen im Erfassen-Dialog sichtbar:** Die Meldungszeile rollt bei einem Fehler ins Bild (auf dem
  Handy lag sie unter dem sichtbaren Teil, der Fehler blieb unbemerkt).

## v1.0.2.81 — 2026-11-28

- **Bilder in Anzeigegröße statt Riesen-Original (heise u. ä.):** Seiten, die ihre Bilder per Skript zeichnen
  (heise: Original mit bis zu 5760 px und mehreren MB), haben gleich daneben eine einfache Fassung in den
  Größen, die die Seite zeigt. Fundus nimmt jetzt diese (Server, Chrome-Erweiterung und iPhone gleich).
  Vorher blieben einzelne Bilder wegen der Größe als Webadresse stehen, und das Nachladen im Browser
  dauerte lange (iPhone 15 s).
- **Bilder mit „Display“ in der Beschreibung fielen weg:** Die Erkennung von Video-Vorschaubildern („play“)
  schlug auch bei „Display“ an. Jetzt nur noch bei ganzen Wörtern.
- **Bild als Link auf sich selbst:** Beim Einbetten eines im Browser umgewandelten Bildes wurde auch das
  Linkziel („groß ansehen“) durch die Bilddaten ersetzt, der Clip wurde doppelt so groß. Jetzt bleibt das
  Linkziel die Webadresse.
- Erweiterung und iPhone-Kurzbefehl neu installieren (geänderter Erfassungscode).

## v1.0.2.80 — 2026-11-28

- **Langer Dateiname im Kopf:** Die Pfadzeile unter dem Titel kürzt einen zu langen Dateinamen in der Mitte
  („/Fundus/Heise/Drucker mit N…omeoffice.md“), sodass Anfang und Endung sichtbar bleiben. Passt sich beim
  Ändern der Fenstergröße an; der volle Pfad steht im Tooltip. Gleich in der App und auf der Fundus-Seite.

## v1.0.2.79 — 2026-11-28

- **Kopf beim Öffnen einer Datei, korrigiert:** Oben steht der Titel des Clips (bei anderen Dateien der
  Dateiname), darunter der vollständige Pfad mit Dateinamen. 1.0.2.78 ließ den Dateinamen weg, weil die
  Überschrift bisher schon der Dateiname war. Gleich in der App und auf der Fundus-Seite.

## v1.0.2.78 — 2026-11-28

- **Große Tabellen verdrängen den Artikel nicht mehr:** Auf der Seite „Fazit und Testtabelle“ hielt die
  Artikelerkennung die große Testtabelle (voller Kommas) für den eigentlichen Artikel – Fazit-Text, Tabellentitel
  und die Kopfzeile „Gerät …“ fielen weg. Tabellen werden jetzt bei der Erkennung nicht mitbewertet und danach
  wieder an ihre Stelle gesetzt. Gilt für alle Seiten und Tabellen.
- **Werbebanner fallen weg:** Ein Bild, das nur ein Link auf eine andere Seite mit Kampagnen-Kennung ist
  (wt_mc=, utm_…, affiliate…), ist Eigenwerbung (Newsletter-, Shop-, Abo-Banner) und kommt nicht mehr in den
  Clip. Artikelbilder verlinken auf das Bild selbst und bleiben.
- **Dateiname im Kopf:** Beim Öffnen einer Datei steht unter dem Titel jetzt der Dateiname und der Ordner (in
  der App und auf der Fundus-Seite); „Geöffnet in MiniMark“ entfällt.

## v1.0.2.77 — 2026-11-28

- **Titelbild nicht mehr auf jeder Seite:** Bei mehrseitigen Artikeln setzte Fundus Vorspann und Titelbild vor
  jede weitere Seite – das Titelbild stand so mehrfach im Clip (iPhone: 17 Bilder). Jetzt nur noch einmal oben.
- **Gesperrte Folgeseiten:** Muss der Server eine weitere Seite selbst laden und ist sie nur für Abonnenten,
  steht dort jetzt ein Hinweis statt Abo-Werbung und fremder Artikel-Teaser.
- **Zustimmungs-Kästen fallen weg:** „Empfohlener redaktioneller Inhalt … mit Ihrer Zustimmung wird hier …
  geladen“ (Preisvergleich, Videos usw.) kommt nicht mehr in den Clip; eingebettete Tabellen stehen weiter an
  ihrer Stelle.
- **Tabellen bleiben zusammen:** Leere Zwischenzeilen in Tabellen und Leerzeilen zwischen Tabellenzeilen, die
  eine Tabelle in Einzelzeilen zerfallen ließen, werden entfernt.

## v1.0.2.76 — 2026-11-28

- **Tabellen auch auf den weiteren Seiten eines Artikels:** Erfasst man Seite 1 eines mehrseitigen Artikels,
  holt das Lesezeichen die übrigen Seiten selbst nach – deren eingebettete Tabellen gingen dabei verloren, an
  ihrer Stelle blieb „Empfohlener redaktioneller Inhalt“. Jetzt setzt es auch dort die Tabellen-Merker.
- Lesezeichen, Erweiterung und Kurzbefehl haben sich geändert – bitte neu installieren.

## v1.0.2.75 — 2026-11-28

- **Durchsicht nach ähnlichen Fehlern wie bei „Versicherung 2024“:** Alle Stellen geprüft, an denen Wörter,
  Wortstämme, Schlagwörter, Ordner, Ausschluss-Muster oder Kopfangaben als Schlüssel dienen (PHP macht daraus
  Zahlen, wenn sie wie Zahlen aussehen). Indizierung, Ausschlüsse, Kopfangaben und Datenbankabfragen gehen
  damit schon richtig um; betroffen waren nur die beiden in 1.0.2.73/74 behobenen Stellen der Suche.
- Zusätzliche Absicherung: Der Textausschnitt unter einem Treffer nimmt Suchwörter immer als Text.

## v1.0.2.74 — 2026-11-28

- **Suche mit Zahlen – jetzt wirklich behoben:** 1.0.2.73 korrigierte nur die erste Stelle. Die im Text
  gefundene „2024“ wurde danach noch einmal zur Zahl und ließ den Textausschnitt scheitern. Jetzt geprüft mit
  dem echten Wortzerleger über Markierung und Textausschnitt (u. a. „Versicherung 2024“, „Rechnung 17 2024 Mai“).

## v1.0.2.73 — 2026-11-28

- **Suche mit Zahlen scheiterte** („Suche fehlgeschlagen“ z. B. bei „Steuererklärung 2024“): Beim Markieren der
  Fundstellen machte PHP aus dem Suchwort „2024“ eine Zahl, die Wortvergleiche brachen ab. Behoben.
- Beim Erfassen wurde der Bildtyp parallel geladener Bilder falsch gelesen (Warnung „Array to string
  conversion“ im Nextcloud-Protokoll). Behoben.

## v1.0.2.72 — 2026-11-28

- **Erfassen bei offener Fundus-App:** Ist die Fundus-App am Computer offen, leitet Chrome eine Erfassung aus
  dem Browser (Lesezeichen, Erweiterung) in dieses App-Fenster um. Dort ging sie bisher verloren – vorne blieb
  z. B. der Dialog „„In Fundus erfassen“ verwalten“ stehen. Jetzt öffnet das App-Fenster den Erfassen-Dialog
  mit der Seite.
- Kommt eine Erfassung an (Browser oder Teilen-Menü), schließen sich vorher alle offenen Dialoge, Menüs und
  Hinweise.
- Esc schließt jetzt auch „„In Fundus erfassen“ verwalten“ und den Teilen-Dialog.

## v1.0.2.71 — 2026-11-28

- **Fehler aus 1.0.2.70 behoben: Erweiterung, Lesezeichen und Kurzbefehl starteten nicht**
  („Uncaught SyntaxError: Unexpected end of input“). Der Erfassen-Code wird für sie zu einer einzigen Zeile
  zusammengezogen; zwei neue Kommentarzeilen mit `//` machten dort den ganzen Rest zum Kommentar. Kommentare
  korrigiert, und das Zusammenziehen entfernt solche Zeilen künftig selbst.
- Bitte Erweiterung, Lesezeichen und Kurzbefehl noch einmal neu installieren.

## v1.0.2.70 — 2026-11-28

- **Eingebettete Tabellen (Datawrapper) kommen als Markdown-Tabelle in den Clip:** heise, Spiegel, Zeit u. a.
  binden Tabellen als Fenster von Datawrapper ein – auf der Seite selbst stehen keine Daten. Fundus lädt beim
  Erfassen die öffentliche Datendatei jeder Tabelle (höchstens 12 je Seite) und setzt sie mit ihrem Titel an die
  Stelle des Fensters – auch wenn es noch hinter einem Zustimmungs-Kasten („Empfohlener redaktioneller Inhalt“)
  wartet. Ist eine Tabelle nicht ladbar, bleibt alles wie bisher.
- Lesezeichen, Erweiterung und Kurzbefehl schicken dafür statt der Fenster einen Merker mit. **Sie haben sich
  damit geändert** – Fundus zeigt beim nächsten Erfassen den Hinweis zum Neu-Installieren.

## v1.0.2.69 — 2026-11-28

- **Kästen am echten Spiegel-Aufbau abgeglichen:** Die Kastenüberschrift („Wie diese Geschichte entstanden ist“)
  fehlte – sie ist beim Spiegel nur eine fette Zeile, kein Überschrift-Element; jetzt kommt sie fett ins Zitat.
- **Hervorgehobene Zitate** aus dem Text (»Das große Geld …«) werden ebenfalls Markdown-Zitate.
- **Keine Bedienelemente als Kasten:** Die aufklappbare KI-Zusammenfassung und der Hinweis „Beitrag ist
  freigeschaltet … von 4 Beiträgen verfügbar“ rutschten mit 1.0.2.68 in den Clip – Kästen mit Knöpfen oder
  nachgeladenen Teilen bleiben jetzt draußen wie vorher.
- „Foto:“ und der Name des Fotografen stehen wieder in einer Zeile.

## v1.0.2.68 — 2026-11-28

- **Textkästen werden zu Zitaten:** Ein Kasten neben dem Fließtext (z. B. Spiegel „Wie diese Geschichte
  entstanden ist“, Infokästen) kommt als Markdown-Zitat (`> …`) in den Clip, seine Überschrift fett, Bild und
  Bildunterschrift bleiben im Zitat. Erkannt an Kasten-Bezeichnungen im Seitenaufbau oder an einer
  Hintergrundfarbe; nicht als Kasten gelten Link-Listen, Autorenkästen, Teilen-Leisten sowie Abo- und
  Werbekästen.
- **Tabellen bleiben Tabellen** (Markdown-Tabelle statt Fließtext).
- Bilder und Bildunterschriften innerhalb eines Zitats behalten das Zitatzeichen.

## v1.0.2.67 — 2026-11-27

- **Kein „sudo pkill -f fundus:index“ mehr vor der Installation:** Das Installationsskript beendet ein laufendes
  Einlesen (fundus:index) jetzt selbst, bevor es die alte Version entfernt – notfalls mit Nachdruck nach 10 s.
  Installieren ist damit eine einzige Zeile.

## v1.0.2.66 — 2026-11-27

- **Installation liest gleich an:** Am Ende startet das Installationsskript einen kurzen Einlese-Durchlauf
  (höchstens 1 Minute). Einmalige Nacharbeiten einer neuen Version – etwa das Neueinlesen der Markdown-Dateien
  aus 1.0.2.65 – laufen damit sofort statt erst nach 5–10 Minuten mit dem Hintergrund-Durchlauf.

## v1.0.2.65 — 2026-11-27

- **Keine Backslashes mehr in Titeln:** Enthält ein Titel Anführungszeichen, steht er im Kopf der Datei als
  `"… \"Spirale der Firmenpleiten\""` – so verlangt es das Format. Fundus las diese Schutzzeichen mit, die Liste
  zeigte `\"Spirale der Firmenpleiten\`. Jetzt werden sie beim Lesen aufgelöst (auch `\\`, `\u00fc`, `'It''s'`).
  Nach der Installation liest Fundus einmalig alle Markdown-Dateien neu ein, damit bestehende Titel stimmen.

## v1.0.2.64 — 2026-11-27

- **Eingefügter Inhalt bekommt Titelbild, Vorspann und Autor:** Die stehen im unsichtbaren Kopf der Seite und
  kommen beim Kopieren nicht mit. Fundus holt sie jetzt von der Adresse der Seite dazu (auch bei Bezahlartikeln
  frei zugänglich) – der Clip sieht aus wie mit dem Lesezeichen am Mac erfasst.

## v1.0.2.63 — 2026-11-27

- **Neu: „Inhalt einfügen“ im Erfassen-Dialog:** Für Android (und als Notlösung überall). Im Artikel alles
  markieren und kopieren, an Fundus teilen, dann ins neue Feld einfügen – oder „Aus der Zwischenablage“ tippen.
  Fundus übernimmt die Seite so, wie du sie kopiert hast, mit Überschriften und Bildern, auch angemeldet sichtbare
  Bezahlartikel. Das Feld erscheint bei „Vereinfachte Seite“ und „Ganze Seite“, solange nicht schon Lesezeichen,
  Erweiterung oder Kurzbefehl die Seite gebracht haben.
- **Bezahlseiten beim Laden durch den Server:** Statt „Mehr lesen über“ und Skript-Code kommt jetzt der Anriss –
  richtiger Titel, Vorspann, Titelbild – mit dem Vermerk „Nur Anriss“. Nach dem Speichern sagt Fundus, wie man den
  ganzen Artikel bekommt.
- **Allgemein:** Skript-Reste und Platzhalter („__proto_headline__“) fallen aus erfassten Seiten heraus. Eine
  Überschrift aus einem Seitenkasten wird nicht mehr zum Titel, wenn sie mit dem Seitentitel nichts gemein hat.
- Android-Teilen-Beschreibung im Menü „„In Fundus erfassen“ verwalten“ nennt den Weg über „Inhalt einfügen“.

## v1.0.2.62 — 2026-11-27

- **Keine „&amp;“ mehr im Clip:** Zeichen wie „&“, Anführungszeichen und geschützte Leerzeichen standen als
  HTML-Code im erfassten Text („Berlin &amp; Brandenburg“). Jetzt als normale Zeichen – auch wenn die Seite sie
  doppelt verschlüsselt hatte. In Code-Abschnitten und Link-Adressen bleibt alles, wie es ist; „&lt;“/„&gt;“
  bleiben stehen, damit Text wie „<b>“ nicht zu HTML wird. Gilt für neu erfasste Clips.

## v1.0.2.61 — 2026-11-27

- **Kurzbefehl: zurück zum Artikel auch nach einer Anmeldung:** War Fundus in Safari gerade abgemeldet, führte
  die Anmeldung auf die nackte Fundus-Seite – ohne Erfassen-Dialog und ohne den Weg zurück zum Artikel; der
  Fundus-Tab blieb offen. Jetzt kehrt die Anmeldung genau dorthin zurück: der Dialog öffnet sich mit der Seite,
  und nach „Fertig“ geht es zum Artikel. Gilt ebenso für Lesezeichen und Android-Teilen.

## v1.0.2.60 — 2026-11-27

- **Löschen sofort aus der Liste:** Nach „Löschen“ verschwindet der Clip sofort aus der Liste und taucht auch bei
  späteren Aktualisierungen nicht wieder auf; Nextcloud legt ihn im Hintergrund in den Papierkorb. Dauert das
  (langsames Netz) und meldet Nextcloud „gesperrt“ (423 – der Clip wird gerade noch verschoben), wartet Fundus und
  prüft erneut, statt einen Fehler zu zeigen. Nur wenn das Löschen wirklich scheitert, kommt der Clip mit einer
  Meldung zurück. App und Fundus-Seite.
- **iOS-Kurzbefehl zeigt seine Version:** Ganz oben im Kurzbefehl steht jetzt ein Hinweis „In Fundus erfassen –
  Version …“ mit der Fundus-Adresse (zu sehen beim Hinzufügen und Öffnen in der Kurzbefehle-App). Das Update-Skript
  signiert ihn deshalb bei jeder neuen Version neu.

## v1.0.2.59 — 2026-11-27

- **Erfassen immer im Browser:** Die Auswahl „In der Fundus-App erfassen“ ist weg. Lesezeichen und
  Chrome-Erweiterung öffnen den Erfassen-Dialog immer im Browser (Lesezeichen: eigenes Fenster bzw. Tab;
  Erweiterung: kleines Fenster, im Vollbild ein Tab neben dem Artikel), auch wenn die Fundus-App offen ist. Die
  Erweiterung braucht dafür keine Berechtigung für die Fundus-Adresse mehr (einmal neu laden – der Hinweis
  beim Erfassen sagt es).
- **Android:** Teilen bei schon offener Fundus-App öffnet den Erfassen-Dialog jetzt auch dort.

## v1.0.2.58 — 2026-11-27

- **Löschen bei langsamem Netz:** Bricht der Löschauftrag unterwegs ab (Funkloch, Zeitüberschreitung nach 30 s),
  versucht Fundus es nach einem Moment selbst noch einmal; kam der erste schon an, gilt „schon weg“ als Erfolg.
  Und eine Liste, die noch unterwegs war, als gelöscht wurde, bringt den gelöschten Clip nicht mehr zurück.
  App und Fundus-Seite.

## v1.0.2.57 — 2026-11-27

- **Chrome-Erweiterung ohne Umweg:** Ist die Fundus-App offen, gibt die Erweiterung die Seite direkt an sie und
  holt sie nach vorn – kein Zwischen-Tab mit „In der Fundus-App erfassen“ mehr; die App bleibt danach offen.
  Ist sie nicht offen, öffnet sich ein kleines Fenster. Läuft Chrome im Vollbild (macOS machte daraus ein
  bildschirmfüllendes Fenster), öffnet sich stattdessen ein Tab neben dem Artikel, der sich nach „Fertig“
  schließt und zum Artikel zurückkehrt. Die Erweiterung muss dafür einmal neu geladen werden (der Hinweis beim
  Erfassen sagt es); sie bekommt die Berechtigung für deine Fundus-Adresse.
- **„In Fundus erfassen“ verwalten:** Einleitung weg, kurze Überschriften ohne Nummern (Lesezeichen,
  Chrome-Erweiterung, iOS-Kurzbefehl, Android-Teilen-Menü), Trennlinien zwischen den Abschnitten.

## v1.0.2.56 — 2026-11-27

- **Fundus-App bleibt offen:** Wurde eine Seite über die Chrome-Erweiterung in der schon offenen Fundus-App
  erfasst, schloss sich nach „Fertig“ die App. Jetzt schließt sich nur das kleine Fenster der Erweiterung –
  auch dann, wenn die Seite an die App übergeben wurde.
- **Konto-Menü aufgeräumt:** „Ansicht in Nextcloud öffnen“ (vorher „Computer-Ansicht öffnen“) und
  „„In Fundus erfassen“ verwalten“. Dort stehen die vier Wege in eigenen Abschnitten mit kurzer Beschreibung:
  1) Lesezeichen, 2) Chrome-Erweiterung, 3) iOS-Kurzbefehl, 4) „Fundus“ im Teilen-Menü von Android – alles auf
  Deutsch (in der App fehlten Übersetzungen). Gleich auf der Fundus-Seite.

## v1.0.2.55 — 2026-11-27

- **Android: Fundus im Teilen-Menü:** Ist die Fundus-App auf dem Startbildschirm installiert, steht „Fundus“ im
  Teilen-Menü jeder App. Eine geteilte Seite öffnet den Erfassen-Dialog („Vereinfachte Seite“, der Server lädt
  sie); mit markiertem Text als „Auswahl“. Die Lesezeichen-Anleitung für Android und „Code kopieren“ entfallen.
- **Chrome-Erweiterung „In Fundus erfassen“ (Mac/PC):** ersetzt den Lesezeichen-Knopf – Knopf neben der
  Adressleiste, Eintrag im Rechtsklick-Menü, Alt+Shift+F. Nimmt die Seite wie der Lesezeichen-Knopf (gleicher
  Code): so wie du sie siehst, mit Markierung und Folgeseiten. Erfassen-Dialog in eigenem kleinen Fenster, das sich
  nach „Fertig“ schließt. Laden im Fenster „Lesezeichen-Knopf“ („Chrome-Erweiterung laden“), entpacken, in
  chrome://extensions mit „Entpackte Erweiterung laden“. Veraltet sie, kommt beim Erfassen ein Hinweis.

## v1.0.2.54 — 2026-11-27

- **Lesezeichen-Knopf für Android (Chrome):** Im Fenster „Lesezeichen-Knopf“ (App und Fundus-Seite) gibt es jetzt
  „Code kopieren“ und eine kurze Anleitung: Lesezeichen anlegen, bearbeiten, Code als Adresse einfügen; zum
  Erfassen „Fundus“ in die Adressleiste tippen und das Lesezeichen wählen.

## v1.0.2.53 — 2026-11-27

- **Suchfeld auf dem iPhone:** Antippen öffnete die Liste der letzten Suchbegriffe so schnell, dass iOS das Feld
  nicht aktivierte (kein Cursor, keine Eingabe) – derselbe Fehler wie beim Ordnerfeld (1.0.2.42). Jetzt gilt für
  alle Listen unter einem Eingabefeld eine gemeinsame Regel: auf Touch-Geräten öffnet die Liste erst, wenn das
  Feld aktiv ist; mit der Maus sofort. App und Fundus-Seite; künftige Listen nutzen dieselbe Regel.

## v1.0.2.52 — 2026-11-27

- **Trackpad: Zeile federt sofort zurück:** Nach dem Wischen mit zwei Fingern schickt Chrome noch bis zu einer
  Sekunde lang „Schwung“ nach. Fundus wartete diesen ab, bevor die Zeile an den Mülleimer federte. Jetzt erkennt
  es das Ausklingen und federt sofort; der restliche Schwung wird geschluckt.

## v1.0.2.51 — 2026-11-27

- **Ordner-Vorschlag aus der Webadresse:** Beim Erfassen mit Webadresse (Lesezeichen-Knopf, Kurzbefehl, Link
  eingefügt) schlägt das Ordnerfeld den Namen der Website vor, so wie er in der Adresse steht:
  `www.spiegel.de` → `/Fundus/spiegel`, `www.t-online.de` → `/Fundus/t-online`. Gibt es schon einen Ordner
  dieses Namens in anderer Schreibweise („Spiegel“, „FAZ“) oder an anderer Stelle, nimmt Fundus diesen. Selbst
  getippt oder aus der Liste gewählt, bleibt die eigene Wahl. Ohne Webadresse (Notiz, Dokument): wie bisher der
  zuletzt benutzte Ordner.

## v1.0.2.50 — 2026-11-27

- **MiniMark 1.3.8.15 übernommen** (unverändert aus dem MiniMark-Chat): Der Kopfbereich eines Clips wird jetzt
  auf allen Wegen erkannt – auch per Mail weitergeleitet (Byte-Order-Mark, Windows-Zeilenenden); beim Sichern
  bleibt die Datei, wie sie war. Dazu Desktop-App mit Electron 45.5.0.

## v1.0.2.49 — 2026-11-27

- **Zeile federt zum Mülleimer zurück:** Weiter als bis zum Mülleimer geschoben, gibt die Zeile nur noch zäh nach
  (wie ein Gummiband) und federt beim Loslassen genau bis an den Mülleimer zurück – mit Finger, Maus und
  Trackpad. Endet das Ziehen auf ungewöhnliche Weise (Loslassen außerhalb, Browser bricht ab, Fenster verliert
  den Fokus), federt sie trotzdem zurück statt stehen zu bleiben.

## v1.0.2.48 — 2026-11-27

- **Clip zum Löschen auch mit dem Trackpad zur Seite schieben:** Mit zwei Fingern nach links über einen Clip
  wischen schiebt die Zeile zur Seite und zeigt den Mülleimer (wie in Mail auf dem Mac); nach rechts schiebt sie
  zurück. Ziehen mit gedrückter Maustaste geht weiterhin.

## v1.0.2.47 — 2026-11-27

- **Hinweis bei veraltetem Kurzbefehl oder Lesezeichen-Knopf:** Beide senden jetzt die Version ihres Codes mit.
  Kommt ein Clip von einem älteren Stand, erscheint über dem Erfassen-Dialog ein kleines Popup: beim iPhone-
  Kurzbefehl mit „Kurzbefehl laden“ und „Später“, beim Lesezeichen-Knopf mit kurzer Anleitung. Nur wenn sich
  der Code wirklich geändert hat (geänderte Kommentare zählen nicht). Kurzbefehle und Knöpfe von vor dieser
  Version gelten als veraltet – einmal neu einrichten, dann ist Ruhe bis zur nächsten echten Änderung.

## v1.0.2.46 — 2026-11-27

- **Zurückwischen aus Dokumenten und Clips:** Ein geöffnetes Dokument (auch in MiniMark) schließt mit
  - Touch: vom linken Rand nach rechts wischen – die Ansicht folgt dem Finger;
  - Trackpad: mit zwei Fingern nach rechts wischen, wie „Zurück“ in Chrome.
  Wie der Zurück-Pfeil: bei ungesicherten Änderungen kommt erst die Nachfrage. App und Fundus-Seite. Solange ein
  Dokument offen ist, ist das eigene Zurückwischen des Browsers aus (sonst ginge es doppelt zurück).

## v1.0.2.45 — 2026-11-27

- **Erfassen-Knopf: Zähler oder Sekunden, nicht beides:** Beim Umwandeln der Bilder („2 von 2“) und beim
  Hochladen mehrerer Dateien („1/3 · …“) zeigt der Knopf keine Sekunden mehr; die Sekunden laufen nur beim
  Speichern des Clips.

## v1.0.2.44 — 2026-11-27

- **Löschen klappt beim ersten Mal:** Der Löschauftrag an Nextcloud lief ohne die Absicherung, die alle anderen
  Anfragen der App haben. War das Sicherheitszeichen der Sitzung gerade veraltet oder wurde die Anmeldung gerade
  erneuert, scheiterte der erste Versuch. Jetzt holt Fundus dann ein frisches Zeichen und versucht es erneut
  (App: bis zur stillen Neuanmeldung, wie bei der Suche; Fundus-Seite: mit frischem Zeichen).

## v1.0.2.43 — 2026-11-27

- **Mini-Seite statt Symbol bei Clips ohne Bild:** In der Liste (App und Fundus-Seite) zeigt ein Clip ohne Bild
  jetzt eine kleine weiße Seite mit seinem Titel und dem Anfang des Textes statt des „CLIP“-Symbols. Gilt sofort
  auch für alle vorhandenen Clips; ebenso, wenn ein Vorschaubild nicht geladen werden kann.

## v1.0.2.42 — 2026-11-27

- **Löschen über den Mülleimer:** Einen Clip nach links ziehen schiebt die Zeile zur Seite und zeigt einen roten
  Mülleimer. Erst ein Tipp/Klick darauf fragt in einem kleinen Popup daneben „Clip löschen?“ – „Löschen“ legt
  ihn in den Papierkorb. Tipp woanders hin oder „Abbrechen“: die Zeile gleitet zurück. Der große Dialog entfällt.
- **Ordnerfeld auf dem iPhone:** Antippen öffnete die Liste der zuletzt benutzten Ordner so schnell, dass iOS das
  Feld nicht mehr aktivierte (kein Cursor, keine Eingabe). Auf Touch-Geräten öffnet die Liste jetzt erst, wenn
  das Feld aktiv ist.
- **Kurzbefehl: zurück zum Artikel über seine Adresse:** Nach dem Erfassen springt Fundus direkt zur Adresse des
  Artikels zurück (statt „Zurück“ im Verlauf, das nach einer Anmeldeseite danebengehen konnte).
- **Spiegel-Titelbild:** Trägt das Vorschaubild der Seite eine eigene Kennung in der Adresse (Spiegel), zählt
  nur noch ein Bild mit derselben Kennung als „schon vorhanden“. Vorher galt das Heft-Cover aus dem
  Werbekasten als Titelbild, und das echte Titelbild fehlte.

## v1.0.2.41 — 2026-11-27

- **Löschen ohne Warten im Dialog:** Nach „Löschen“ schließt sich die Nachfrage sofort; die Liste wird grau, bis
  der Clip gelöscht und die Liste neu geladen ist (App und Fundus-Seite).

## v1.0.2.40 — 2026-11-27

- **Clips durch Ziehen nach links löschen:** In der Liste (App und Fundus-Seite) einen Clip mit dem Finger oder
  mit gedrückter Maustaste nach links ziehen – dahinter erscheint rot „Löschen“. Weiter als ein Drittel der
  Zeile und loslassen: Nachfrage „Clip löschen?“, dann kommt der Clip in den Papierkorb von Nextcloud (dort
  wiederherstellbar). Kürzer gezogen oder „Abbrechen“: die Zeile gleitet zurück. Ziehen öffnet den Clip nicht;
  nach oben/unten scrollt die Liste wie bisher.

## v1.0.2.39 — 2026-11-27

- **Dateien mit Datum in der Zukunft nicht mehr bei jeder Installation nachgeholt:** Das Nachholen nach einem
  Update („Änderungen seit …“) nahm auch Dateien, deren Änderungsdatum in der Zukunft liegt (Kamera mit falsch
  gestellter Uhr, z. B. Insta360-Videos vom „02.12.2026“). Sie kamen bei jedem Update in die Warteschlange,
  obwohl sich nichts geändert hatte. Jetzt zählen nur Daten bis eine Stunde nach jetzt.

## v1.0.2.38 — 2026-11-27

- **Kurzbefehl-Knopf auch auf der Fundus-Seite:** Im Fenster „Lesezeichen-Knopf“ der Fundus-Seite (und ebenso im
  gleichen Blatt der App) steht jetzt „iPhone-Kurzbefehl „In Fundus erfassen“ laden“ – wie im Konto-Menü der App.

## v1.0.2.37 — 2026-11-26

- **Kein „hängender“ Fortschritt bei 99 % mehr:** Warten nur noch wenige Dateien (bis 20 – gerade gespeichert
  oder geändert, kommen beim nächsten Hintergrundlauf dran), zeigen App und Fundus-Seite keinen Fortschritt.
- **`occ fundus:status <user>`** listet bei bis zu 20 wartenden Dateien jede einzeln: Schritt (Name/Inhalt),
  seit wann, Versuche, Herkunft und Pfad – so ist sichtbar, was wartet und ob es wirklich hängt.
- **Clips auf der Fundus-Seite nicht mehr unten abgeschnitten:** Die Zeile ist jetzt wirklich doppelt so hoch
  (Bild und drei Textzeilen ganz sichtbar).

## v1.0.2.36 — 2026-11-26

- **Titelbild fehlte (Tagesspiegel):** Fundus nahm das Vorschaubild der Seite nicht in den Clip, wenn dessen
  Dateiname irgendwo im Text vorkam („…/merz.jpeg“ – und „Merz“ steht im Artikel) oder wenn am Anfang nur ein
  Platzhalter-Bild stand, das später ohnehin wegfällt. Jetzt zählt der Dateiname nur in Bildadressen, und nur
  echte Bilder gelten als schon vorhandenes Titelbild.

## v1.0.2.35 — 2026-11-26

- **iPhone-Kurzbefehl direkt aus der App laden:** Das Update-Skript signiert den Kurzbefehl am Mac und lädt ihn
  mit der App auf den Server. Auf dem iPhone steht im Konto-Menü der Fundus-App „iPhone-Kurzbefehl „In Fundus
  erfassen“ laden“ – antippen, „Kurzbefehl hinzufügen“. Kein AirDrop, nichts mehr in „Downloads“.

## v1.0.2.34 — 2026-11-26

- **Kurzbefehl kommt fertig signiert vom Update-Skript:** `update_fundus.sh` erzeugt den iPhone-Kurzbefehl
  „In Fundus erfassen“ am Mac selbst, signiert ihn und legt ihn in „Downloads“ (zeigt ihn im Finder) – nur wenn
  er sich geändert hat. Danach nur noch per AirDrop aufs iPhone. Der Knopf „Kurzbefehl laden“ und das Signieren
  von Hand entfallen.

## v1.0.2.33 — 2026-11-26

- **Kurzbefehl „In Fundus erfassen“ für iPhone und iPad:** Im Teilen-Menü von Safari erfasst er die Seite so, wie
  du sie siehst – wie der Lesezeichen-Knopf am Mac (auch angemeldete Seiten, Markierung, weitere Seiten eines
  Artikels). Der Erfassen-Dialog öffnet sich im selben Tab; nach „Fertig“ oder „Abbrechen“ geht es zurück zum
  Artikel. Laden über „Kurzbefehl laden“ beim Lesezeichen-Knopf (App und Fundus-Seite), am Mac einmal signieren,
  per AirDrop aufs iPhone (Anleitung in INSTALL.md).

## v1.0.2.32 — 2026-11-26

- **Listeneintrag unter der Maus mit goldenem Rand:** In App und auf der Fundus-Seite bekommt der Eintrag, über
  dem die Maus steht, einen dünnen goldenen Rahmen (nichts verschiebt sich; auf Touch-Geräten nicht).

## v1.0.2.31 — 2026-11-26

- **Keine Bild-Dateinamen mehr im Suchtext:** Bildbeschreibungen, die nur ein Dateiname oder Code sind
  („12A3456_001“, „foto.jpg“), kommen nicht mehr in den Suchtext und damit nicht mehr in die Vorschauzeilen der
  Liste. Echte Beschreibungen bleiben; Zeichen wie „&#95;“ werden aufgelöst. Clips werden einmalig neu gelesen.
- **Leerzeichen in zusammengesetzten Überschriften:** Besteht die Überschrift einer Seite aus Dachzeile und
  Titel („Neu, stark, effizient und teuer“ + „Mercedes-Benz …“), kommt beim Erfassen ein Leerzeichen dazwischen.

## v1.0.2.30 — 2026-11-26

- **Erfassen-Knopf nach dem Umwandeln:** Sind alle Bilder umgewandelt, zeigt der Knopf wieder „Der Clip wird
  gespeichert …“ mit den Sekunden, statt bei „8 von 8“ stehen zu bleiben. Der Mittelpunkt vor den Sekunden
  (1.0.2.29) ist wieder weg.

## v1.0.2.29 — 2026-11-26

- **Sekunden im Erfassen-Knopf abgesetzt:** Die mitlaufende Zeit steht jetzt nach einem Mittelpunkt
  („Bilder werden umgewandelt … 8 von 8 · 5 s“, ebenso beim Sichern).

## v1.0.2.28 — 2026-11-26

- **Bilder zuerst als JPEG/PNG anfordern:** Beim Abholen von Bildern bittet der Server jetzt ausdrücklich um
  JPEG oder PNG statt WebP/AVIF. Viele Bildserver liefern dann gleich ein Format, das der Server selbst
  verkleinern kann – die Umwandlung im Browser wird seltener nötig. Kommt trotzdem WebP/AVIF, bleibt es bei der
  Umwandlung im Browser (1.0.2.27).

## v1.0.2.27 — 2026-11-26

- **WebP-Bilder kommen jetzt auch in den Clip:** Was der Server nicht umwandeln kann (WebP, AVIF – auf Jos Server
  fehlt beides), wandelt nach dem Sichern der Browser um: Der Erfassen-Dialog holt jedes solche Bild über den
  Server, verkleinert es (höchstens 1200 × 1600, auf weißem Grund) und bettet es als JPEG in den Clip ein. Der
  Knopf zeigt dabei „Bilder werden umgewandelt … 1 von 3“. Was nicht klappt, behält seine Web-Adresse.
  App und Fundus-Seite; der Lesezeichen-Knopf bleibt unverändert.

## v1.0.2.26 — 2026-11-26

- **Vorschau-Fehler aus 1.0.2.25 behoben:** Die Vorschau nahm das erste Bild überhaupt – stand vorn eines, das nur
  als Web-Adresse im Clip ist (z. B. bei Spiegel), verdrängte es das eigene Bild. Jetzt wieder zuerst das erste
  eigene Bild des Clips; nur ein Clip ganz ohne eigenes Bild nimmt eines aus dem Web. Vorhandene Clips liest der
  nächste Indexlauf dafür noch einmal neu.

## v1.0.2.25 — 2026-11-26

- **Vorschau auch für Bilder, die im Web geblieben sind:** Konnte der Server ein Bild nicht umwandeln (WebP bei
  n-tv), steht im Clip seine Web-Adresse – die Liste zeigte dann keine Vorschau. Jetzt lädt der Browser diese
  Vorschau direkt von der Seite. Vorhandene Clips liest der nächste Indexlauf dafür einmal neu.
- **Zeitmessung genauer:** Die Dauer-Zeile nennt jetzt auch „Datei“ (Schreiben des Clips in Nextcloud). Der Clip
  wird dabei nicht mehr zweimal eingelesen.
- `occ fundus:status` zeigt, welche Bildformate der Server umwandeln kann (GD, ImageMagick; WebP, AVIF, HEIC).

## v1.0.2.24 — 2026-11-26

- **Bilder nur noch im Clip selbst:** Fundus legt keine Originale mehr im versteckten Ordner `.pictures` ab. Die Bilder
  stehen verkleinert (höchstens 1200 × 1600 Pixel) direkt in der Markdown-Datei – der Clip ist vollständig und auch
  in Obsidian und anderen Programmen mit Bildern lesbar, und beim Löschen eines Clips bleibt nichts zurück.
  Bilder, die der Server bisher nicht verkleinern konnte (WebP u. Ä.), wandelt er jetzt mit ImageMagick um, falls
  vorhanden; kleine SVG-Grafiken kommen unverändert hinein. Geht beides nicht, bleibt die Web-Adresse des Bildes.
- **Aufräumen alter Bilddateien:** `nextcloud.occ fundus:tidy-pictures <Benutzer>` listet Bilddateien in
  `.pictures`-Ordnern, auf die kein Clip mehr verweist; mit `--delete` werden sie gelöscht (leere `.pictures`-Ordner
  auch). Bilder, die ein Clip noch als Datei verwendet, bleiben.

## v1.0.2.23 — 2026-11-26

- **Mehrseitige Artikel in einem Clip** (z. B. Golem): Fundus erkennt die weiteren Seiten eines Artikels (Links wie
  „…-2.html“, „?page=2“, „/seite-2/“ oder „nächste Seite“) und hängt ihren Haupttext samt Bildern an, jede Seite
  unter einer Zwischenüberschrift (der Seitentitel aus dem Inhaltsverzeichnis, sonst „Seite 2“). Die Liste der
  eigenen Seiten des Artikels fällt dabei weg. Höchstens 10 Seiten.
  - **Lesezeichen-Knopf:** lädt die weiteren Seiten selbst im Browser – mit deiner Anmeldung, also auch hinter
    einer Bezahlschranke. **Dafür den Knopf einmal neu in die Lesezeichenleiste ziehen** (Konto-Menü der App oder
    Knopf unten auf der Fundus-Seite; den alten löschen).
  - **Nur Adresse eingegeben (App, Fundus-Seite):** der Server holt die weiteren Seiten (ohne Anmeldung).

## v1.0.2.22 — 2026-11-26

- **Jeder Treffer zeigt, wo er passt:** Fundus findet Wörter auch in anderer Form („strasse“ → „Straße“, „haus“
  → „Häuser“, halb getippt „Häu“ → „Häuser“). Markiert wurde bisher aber nur das getippte Wort – stand es so nicht
  im Text, war in der Liste und in der geöffneten Datei nichts markiert. Jetzt liefert die Suche zu jedem Treffer
  die Wörter mit, über die er gefunden wurde; sie werden in Titel, Textauszug, MiniMark, PDF und Textanzeige
  markiert, und der Textauszug zeigt die Stelle.

## v1.0.2.21 — 2026-11-26

- **Filter in der App reagieren sofort:** Ein Tipp auf Art, Sortierung, Ordner oder Zeitraum zeigt sich gleich am
  Knopf; gesucht wird erst beim Schließen des Filters („Treffer anzeigen“ bzw. Esc) – einmal für alle Änderungen.
  Vorher lief nach jedem Tipp eine Suche, und der Knopf wechselte erst, wenn sie fertig war.
- **Keine Treffer mehr über Wortähnlichkeit:** „heise“ fand auch Texte mit „heißt“ – Fundus verglich den
  Wortstamm („heis“) als Wortanfang und „heißt“ beginnt so („heiss“). Den Wortstamm als Wortanfang nimmt Fundus
  jetzt nur noch, wenn das Wort gerade erst getippt wird („Häu“ findet weiter „Haus“). Ein vollständiges Wort
  findet seine Formen („Häuser“ → „Haus“) und Wörter, die mit ihm selbst beginnen („heise“ → „heise.de“).

## v1.0.2.20 — 2026-11-26

- **Fortschrittsanzeige „Dateien erfassen“ ohne Phantom-Rest:** Sie verglich mit Nextclouds Dateizahl, die auch
  absichtlich ausgelassene Dateien (Ausschlussliste) enthält – rund 5.000 bei Jo. Darum kam sie nie auf 100 %, und
  sobald ein paar Dateien warteten, stand dort „noch etwa 9 Tage“. Jetzt: erfasst von (erfasst + wartend).
- `occ fundus:status`: Zeit des letzten Hintergrundlaufs in der eingestellten Zeitzone (vorher UTC – sah eine
  Stunde zu alt aus); ein unbekannter Benutzername wird gemeldet statt „0 Dateien“ zu zeigen.

## v1.0.2.19 — 2026-11-26

- **Fundus-Seite in Nextcloud: Bedienelemente wieder da** (Fehler seit 1.0.2.0, beim Entfernen der Mappen mit
  weggefallen): MiniMark-Fenster schließt wieder mit × und Esc (mit Rückfrage bei Ungesichertem), der Pfeil öffnet
  es im eigenen Tab, „Ohne Sichern schließen / Weiter bearbeiten“ funktionieren; die × in Ordner, Tag, Von, Bis
  leeren das Feld wieder; „Ausschlüsse“ öffnet wieder; Links aus MiniMark auf andere Dateien öffnen wieder.

## v1.0.2.18 — 2026-11-26

- **Clip-Zeilen immer genau doppelt so hoch** wie normale Einträge (App und Fundus-Seite). Lange Titel werden
  gekürzt (App: höchstens 2 Zeilen, Fundus-Seite: 1 Zeile), Ort in einer Zeile, darunter der Text.
- **Erfassen zeigt, wo die Zeit bleibt:** Dauert das Sichern 3 s oder länger, steht unter „Gesichert in …“ eine
  Zeile wie „Dauer 30 s: Senden 3 s · Bilder 22 s · Seite 1 s · Index 2 s · Rest 2 s“ (auch im Nextcloud-Protokoll).
- **Bilder gleichzeitig laden:** Der Server holte die Bilder einer Seite eins nach dem anderen – bei 10 Bildern
  dauerte das Erfassen entsprechend lange. Jetzt holt er bis zu 8 gleichzeitig (über Nextclouds eigenen
  Web-Zugriff, mit denselben Grenzen: 8 s je Bild, 20 s insgesamt).
- Ein neuer Clip wird nicht mehr zweimal in den Index gelesen (seit 1.0.2.11 tat das schon das Datei-Ereignis).

## v1.0.2.17 — 2026-11-26

- **Kein Autorenfoto als Titelbild mehr:** Fotos der Autoren (im Autorenkasten oder als Link auf die Autorenseite),
  Avatare und kleine Symbole (höchstens 150 Pixel laut Seite) kommen nicht mehr in den Clip. Bei t-online wurde das
  Foto der Autorin sonst zum ersten Bild und damit zur Vorschau; jetzt ist es die Wetterkarte.

## v1.0.2.16 — 2026-11-26

- **MiniMark 1.3.8.13 übernommen** (unverändert aus dem MiniMark-Chat): Eingebettete Bilder mit Titel werden
  angezeigt – auch in schon erfassten Clips (Spiegel, t-online …).
- Bilder in neuen Clips behalten ihren Titel wieder (Rücknahme aus 1.0.2.15, auf Jos Wunsch).

## v1.0.2.15 — 2026-11-26

- **Bilder in Clips wieder sichtbar (t-online, Spiegel …):** Fundus schrieb an Bilder einen Titel (dieselbe
  Beschreibung noch einmal). MiniMark kann ein eingebettetes Bild mit Titel nicht anzeigen. Neue Clips bekommen
  keinen Titel mehr an Bildern; für vorhandene liegt ein Prompt an den MiniMark-Chat bei.
- **Erfassen schneller:** Bilder werden nacheinander geladen; ein hängendes Bild hielt bis zu 15 s auf. Jetzt
  höchstens 8 s je Bild (5 s für den Verbindungsaufbau) und 20 s für alle zusammen – danach behalten die übrigen
  Bilder ihre Web-Adresse.

## v1.0.2.14 — 2026-11-26

- **„Anmeldung abgelaufen“ nach dem Erfassen aus dem Browser – Ursache behoben:** Die Seite, die der
  Lesezeichen-Knopf aufruft, wird von der gelesenen Seite (heise, Spiegel …) aus angesprochen. Dabei schickt der
  Browser keine Nextcloud-Cookies mit; Nextcloud legte deshalb eine leere Sitzung an, und deren Cookie ersetzte
  im Browser die echte Anmeldung – alle offenen Fundus-Fenster waren danach abgemeldet. Diese Seite gibt jetzt
  keine Cookies mehr zurück.
- **Stilles Wiederanmelden in der App:** Meldet der Server trotzdem „nicht angemeldet“, meldet sich die App im
  Hintergrund über das „angemeldet bleiben“ neu an (wie der Knopf „Anmelden“, nur unsichtbar) und versucht es
  noch einmal. Erst wenn das nicht geht, erscheint die Anmeldeseite.

## v1.0.2.13 — 2026-11-26

- **t-online & Co.: Bilder im Clip sichtbar.** Manche Seiten legen um Bild und Bildunterschrift einen Link, der nur
  ihre eigene Bildergalerie öffnet. In Markdown geht das nicht – MiniMark zeigte die Bilder als Text. Solche Links
  fallen jetzt weg (Bild und Unterschrift bleiben), ebenso „Vergrößern“-Symbole. Ein Bild mit echtem Link auf eine
  andere Seite bleibt verlinkt.
- **Vorschautext in der Liste ohne Bild-Code:** Statt „![imago images …](…)“ steht nur noch die Bildbeschreibung.
  Vorhandene Clips liest der nächste Indexlauf dafür einmal neu.

## v1.0.2.12 — 2026-11-26

- **Offene Datei woanders gelöscht** (App und Fundus-Seite): Wird die Datei, die gerade in MiniMark (bzw. in der
  App-Anzeige) offen ist, gelöscht – in Nextcloud, auf einem anderen Gerät –, schließt Fundus sie innerhalb von
  etwa 10 Sekunden und meldet „„…“ wurde gelöscht.“ Hat sie ungesicherte Änderungen, bleibt sie offen, und ein
  roter Hinweis sagt „Diese Datei wurde gelöscht. Sichern legt sie neu an.“ (Antippen blendet ihn aus; nach dem
  Sichern verschwindet er von selbst.)

## v1.0.2.11 — 2026-11-26

- **Clips und Textdateien sofort in Fundus:** Markdown- und Textdateien (Clips, Notizen …) liest Fundus jetzt
  gleich beim Anlegen, Ändern, Kopieren oder Zurücklegen aus dem Papierkorb – sie stehen sofort in der Liste,
  ein in MiniMark gesicherter Clip hat sofort die neue Vorschau. Vorher kam das erst mit dem nächsten
  Hintergrundlauf (bis etwa 10 Minuten). PDF, Office, Bilder u. Ä. bleiben beim Hintergrundlauf, damit das
  Hochladen schnell bleibt.
- **Kopierte Dateien und Ordner** nimmt Fundus jetzt direkt auf (vorher erst bei einer späteren Prüfung).
- Zurücklegen aus dem Papierkorb: Fundus hört jetzt auf Nextclouds richtiges Ereignis dafür (1.0.2.9 hatte einen
  falschen Namen; es klappte trotzdem, nur erst beim Hintergrundlauf).

## v1.0.2.10 — 2026-11-26

- Erfassen: Der Knopf zeigt beim Sichern jetzt für alle Arten **„Der Clip wird gespeichert …“** (statt „Lade die
  Seite …“ bzw. „Speichere …“). Dokumente zeigen weiter den Dateinamen und den Fortschritt.

## v1.0.2.9 — 2026-11-26

- **Aus dem Papierkorb zurückgelegt → wieder in Fundus:** Wird eine Datei oder ein Ordner in Nextcloud aus dem
  Papierkorb wiederhergestellt, nimmt Fundus sie (bzw. den Ordner mit allem darin) neu auf. Bisher blieben sie
  unsichtbar, weil Nextcloud dabei kein gewöhnliches Datei-Ereignis meldet.

## v1.0.2.8 — 2026-11-26

- **Spiegel: Titelbild nur noch einmal im Clip.** Das Titelbild aus den Angaben der Seite (seit 1.0.2.4) kommt
  nur noch dazu, wenn der Artikel am Anfang kein eigenes Bild hat. Spiegel gibt dort eine andere Adresse und
  Größe an als für das Bild im Artikel, deshalb stand es doppelt drin.
- **Vorschau auch für WebP-Bilder:** Kann der Server ein Bild nicht selbst verkleinern (WebP u. Ä.), nimmt die
  Clip-Vorschau Nextclouds eigenes Vorschaubild.

## v1.0.2.7 — 2026-11-26

- **Erfassen zeigt, dass es arbeitet:** Der Knopf „Erfassen“ wird während des Sicherns zu einem Knopf mit
  drehendem Kreis und Text („Lade die Seite …“, „Sichere …“) und zählt ab 3 Sekunden die Sekunden mit. Er ist
  dabei gesperrt (ein zweiter Klick tut nichts), sieht aber nicht mehr ausgegraut aus. App und Fundus-Seite.
- **„Anmeldung abgelaufen“ nach dem Erfassen aus dem Browser:** Fragt Fundus den Server und bekommt „nicht
  angemeldet“, versucht es jetzt ein drittes Mal nach gut einer Sekunde, bevor es die Anmeldung zeigt. Browser-Tab
  des Lesezeichens und App-Fenster teilen sich das „angemeldet bleiben“; erneuert der eine es gerade, sieht der
  andere einen Moment lang abgemeldet aus.
- „1 Bild übernommen“ statt „1 Bilder übernommen“.

## v1.0.2.6 — 2026-11-26

- **Übersicht der nicht gelesenen Dateien:** Neuer Filter **„Nicht gelesen“** in App und Fundus-Seite (kombinierbar
  mit den anderen Arten und Ordnern). Er zeigt die Dateien, deren Inhalt Fundus nicht lesen konnte; in der Zeile
  steht der Grund: zu groß zum Lesen, verschlüsselt, Lesen brach mehrmals ab, ein fehlender Baustein auf dem
  Server oder „Fehler: …“ mit der Meldung. Der Grund wird ab jetzt gespeichert; bei früher fehlgeschlagenen
  Dateien steht „Grund unbekannt“, bis sie neu gelesen werden.
- **Auf dem Server:** `nextcloud.occ fundus:status --failed` listet dieselben Dateien mit Pfad und Grund,
  `--retry` lässt sie noch einmal lesen.

## v1.0.2.5 — 2026-11-26

- **MiniMark 1.3.8.12 übernommen** (unverändert aus dem MiniMark-Chat): In Fundus bleibt keine Änderung mehr
  unbemerkt – der Haken („Fertig“) sichert sie, der Zurück-Pfeil fragt nach.

## v1.0.2.4 — 2026-11-26

- **Webseiten erfassen (z. B. heise):** Das Titelbild kommt jetzt mit – auch wenn die Seite es in einem eigenen
  Bild-Baustein zeigt; fehlt es im Artikeltext, holt Fundus es aus den Angaben der Seite (dasselbe Bild, das
  beim Teilen in sozialen Netzen erscheint). Ebenso der Vorspann unter der Überschrift. Werbung,
  Video-Player (samt „Video abspielen“-Bild und Menütexten wie „Wiedergabegeschwindigkeit“), Menüs und
  versteckte Teile fliegen vorher raus. Bildunterschriften stehen in einer eigenen Zeile unter dem Bild.
  „Ganze Seite“ behält Navigation und Seitenspalten, nur Werbung und Player fallen weg.
- **Das Vorschaubild eines Clips folgt seinem Inhalt:** Es ist immer das erste Bild, das im Clip steht
  (eingebettet oder als Datei daneben). Wird das erste Bild ausgetauscht, gelöscht oder davor eines eingefügt,
  ändert sich die Vorschau nach dem Sichern mit. Der Server macht das Vorschaubild selbst (quadratisch,
  Bildmitte). Neue Clips schreiben deshalb kein „image:“ mehr in den Kopf. Vorhandene Clips liest der nächste
  Indexlauf einmal neu ein.

## v1.0.2.3 — 2026-11-26

- **Lesezeichen-Knopf und offene Fundus-App (Chrome):** Ist ein Fenster der installierten Fundus-App offen,
  zeigt der Knopf nur noch **„In der Fundus-App erfassen“**. Ein Klick holt das App-Fenster nach vorn, dort
  öffnet sich der Erfassen-Dialog mit der Seite; der Browser-Tab schließt sich. „Hier im Browser erfassen“
  bleibt als zweiter Weg. Ohne offene App läuft alles wie bisher im Tab bzw. kleinen Fenster.
  (Chrome ab Version 139; die App bekommt dafür die Einstellung „vorhandenes Fenster nach vorn holen“ –
  Chrome übernimmt sie beim nächsten Start der App.)
- Lesezeichen-Knopf wieder ohne 🗂️ (die Weltkugel davor lässt sich nicht entfernen).

## v1.0.2.2 — 2026-11-26

- **Nach dem Erfassen baut sich die Liste neu auf** – auch mit Suchbegriff, und in allen offenen
  Fundus-Fenstern dieses Browsers (App, Fundus-Seite), also auch, wenn über den Lesezeichen-Knopf in einem
  eigenen Fenster erfasst wurde. Vorher erschien der Clip erst nach einer Filteränderung.
- **Die Liste folgt jeder Änderung:** Der Server merkt sich die Zeit der letzten Änderung (Datei angelegt,
  geändert, gelöscht – auch in der Nextcloud-Dateiansicht oder auf einem anderen Gerät). App und Fundus-Seite
  fragen alle 10 Sekunden und beim Zurückkehren nach und bauen die Liste neu auf. Nicht, solange weitere Seiten
  nachgeladen sind, die Anzeige oder ein Dialog offen ist – dann direkt danach.
- **Gelöschte Dateien verschwinden zuverlässig:** Vor dem Anzeigen prüft Fundus, ob die Treffer noch
  existieren; was fehlt (z. B. in den Papierkorb verschoben), fliegt aus Liste und Index.

## v1.0.2.1 — 2026-11-26

- **Bilder gesicherter Seiten:** Die Originale liegen im versteckten Ordner `.pictures/` neben dem Clip (in
  Fundus und in der Nextcloud-Dateiansicht unsichtbar). Der Clip selbst enthält **verkleinerte Kopien
  eingebettet** (höchstens 1200 × 1600 Pixel, JPEG) und ist damit für sich vollständig. Das Vorschaubild in
  der Liste kommt aus dem ersten Original.
- Eingebettete Bilder landen nicht im Suchindex; Clips werden dafür ganz gelesen (bis 40 MB).
- Lesezeichen-Knopf heißt jetzt „🗂️ In Fundus erfassen“ – so ist er in der Lesezeichenleiste erkennbar
  (ein eigenes Symbol erlauben Browser für solche Knöpfe nicht). Zum Übernehmen den Knopf neu in die Leiste ziehen.

## v1.0.2.0 — 2026-11-26

Erfassen neu, wie bei Joplin und Obsidian: **Clips statt Mappen.**

- **Ein Clip = eine Markdown-Datei** im gewählten Ordner, mit Kopfangaben (Titel, Quelle, Autor, Datum,
  Schlagwörter) – lesbar auch in Obsidian, MiniMark und jedem Texteditor.
- **Ordner** frei wählbar (zuletzt benutzte oben, Tippen sucht Ordner): ein Name ohne „/“ liegt in `/Fundus`,
  „/Arbeit/Clips“ genau dort; fehlende Ordner werden angelegt. **Schlagwörter** mit Komma getrennt.
- **Arten:** Notiz · Link · Auswahl · Vereinfachte Seite (Hauptinhalt) · Ganze Seite · Dokument (hochladen).
  Bilder gesicherter Seiten landen in `Bilder/` neben dem Clip.
- **In der Liste** sind Clips doppelt so hoch, mit einem kleinen quadratischen Vorschaubild (erstes Bild des
  Clips); ohne Bild steht „CLIP“ da. Neuer Filter **„Clip“**.
- Nach dem Erfassen: „Öffnen“ zeigt den neuen Clip in MiniMark.
- **Entfernt:** Mappen mit Übersichtsdatei, „MAP“-Einträge, „⋯“ (Umbenennen/Löschen), „Datei verknüpfen“,
  „+“ an Treffern, „Zur Mappe hinzufügen“. Der Datei-Browser verhält sich wieder wie vor den Mappen.
- Bereits angelegte Mappen bleiben als normale Ordner und Dateien erhalten.
- Datenbank: zwei kleine Spalten (Clip-Kennung, Vorschaubild) – beim Update automatisch.

## v1.0.1.6 — 2026-11-26

- **Lesezeichen-Knopf repariert:** Der Dialog blieb leer. Viele Seiten und Nextcloud trennen aus
  Sicherheitsgründen die Verbindung zum neu geöffneten Fenster, deshalb kam nichts an. Der Knopf schickt die
  Seite jetzt wie ein Formular an Fundus; Fundus legt sie kurz im Browser ab und öffnet den Dialog damit.
  Funktioniert auch, wenn der Browser einen Tab statt eines Fensters öffnet.
  **Den Knopf bitte einmal neu in die Lesezeichenleiste ziehen** (der alte zeigt auf den alten Weg).

## v1.0.1.5 — 2026-11-26

- **Keine Reiter mehr:** Mappen stehen als je ein Eintrag (Abzeichen „MAP“) in der normalen Liste, ihr Inhalt
  nicht einzeln. Datum = letzte Änderung in der Mappe, danach wird sortiert; bei „Beste Treffer“ stehen
  Mappen oben. Eine Suche findet die Mappe, wenn ein Wort irgendwo in ihr vorkommt; der Ausschnitt kommt aus
  der besten Datei darin. „⋯“ (umbenennen, löschen) nur an Mappen. Wer einen Ordner in einer Mappe öffnet,
  sieht dort den Inhalt wie gewohnt.
- **Überschriften in Markdown zählen mehr** in der Suche (alle Ebenen, nach dem Titel). Vorhandene
  Markdown-Dateien werden dafür einmal neu eingelesen.
- **Lesezeichen-Knopf „In Fundus erfassen“** (Bookmarklet, Mac): Konto-Menü der App bzw. Knopf unten auf
  der Fundus-Seite → in die Lesezeichenleiste ziehen. Auf einer Seite angeklickt, öffnet er Fundus in einem
  kleinen Fenster mit der Seite, so wie der Browser sie zeigt (auch hinter Bezahlschranken), und der
  Markierung als Zitat. „Fertig“ schließt das Fenster.
- Gesicherte Webseiten bekommen die Überschrift des Artikels als Titel statt des Tab-Titels („… | heise online“).

## v1.0.1.4 — 2026-11-26

- **Reiter „Dateien | Mappen“** oben (App: in der Kopfzeile, Fundus-Seite: vor dem Suchfeld) statt des Knopfs
  „Mappen“. Suchfeld und Filter wirken im gewählten Bereich. Unter „Mappen“ ohne Suchbegriff und Art: die
  Mappen selbst (zuletzt benutzte zuerst; Zeitraum und Sortierung gelten). Antippen öffnet die Übersicht in
  MiniMark. Mit Suchbegriff: Treffer nur aus den Mappen.
- **Mappe umbenennen und löschen:** „⋯“ an jeder Mappe. Umbenennen ändert Ordner, Übersichtsdatei und deren
  Überschrift. Löschen braucht ein zweites Tippen und verschiebt die Mappe in den Papierkorb von Nextcloud.

## v1.0.1.3 — 2026-11-26

- **Knopf „Mappen“** – in der App oben neben dem Konto, auf der Fundus-Seite neben „Erfassen“: alle Mappen,
  die zuletzt benutzten oben, mit Suchfeld. Antippen öffnet die Übersicht der Mappe in MiniMark.

## v1.0.1.2 — 2026-11-26

- **Erfassen meldete immer „Unknown kind“** (Webseite, Link, Notiz …): Der Server gab die Angaben aus dem
  Dialog nicht weiter. Behoben.

## v1.0.1.1 — 2026-11-26

- **MiniMark 1.3.8.11** übernommen: In Mappen funktionieren Bilder und Links auf Dateien daneben
  (Seiten/…, Dokumente, ../…). Ein Link öffnet die Datei in Fundus, „Zurück“ führt zur Übersicht.

## v1.0.1.0 — 2026-11-26

Stufe 2 „Erfassen“, Schritt 1: Mappen und Erfassen-Dialog.

- **Mappen:** Eine Mappe ist ein Ordner in `/Fundus/<Name>/` mit der Übersicht `<Name>.md` (neueste Einträge
  oben: Titel, Datum · Art, Quelle, Notiz; Ausschnitte als Zitat). Geteilt wird über die normale
  Nextcloud-Ordnerfreigabe.
- **Erfassen-Dialog** – derselbe in der Fundus-App („+“) und auf der Fundus-Seite in Nextcloud (Knopf
  „Erfassen“): Mappe wählen (zuletzt benutzte oben, Tippen sucht, neuer Name legt eine neue Mappe an,
  „Öffnen“ zeigt die Übersicht in MiniMark), Art wählen: Notiz, Link, Ausschnitt, Webseite, Dokument, Datei.
- **Webseite → Markdown:** Fundus lädt die Seite, behält nur den Hauptinhalt (ohne Menüs/Werbung) und legt
  ihn als `Seiten/<Titel>.md` ab, die Bilder in `Seiten/Bilder/`. Neue Bausteine `fivefilters/readability.php`
  und `league/html-to-markdown`; fehlen sie, ist nur „Webseite“ ausgegraut.
- **Dokument:** wird direkt in die Mappe hochgeladen (mehrere auf einmal möglich).
- **Datei:** vorhandene Nextcloud-Datei suchen und verknüpfen – sie bleibt, wo sie ist. Auch über „Teilen →
  Zur Mappe hinzufügen“ in der App und das „+“ an jedem Treffer auf der Fundus-Seite.
- **Links aus MiniMark** (sobald MiniMark sie meldet): verknüpfte Dateien öffnen in Fundus, „Zurück“ führt
  zur vorherigen Datei.
- `update_fundus.sh`: kennt `composer.lock` die neuen Bibliotheken noch nicht, läuft einmal
  `composer update` statt `install`.
- Die Bibliotheken der App überlagern Nextclouds eigene nicht mehr (`prepend-autoloader: false`).

## v1.0.0.92 — 2026-11-26

- **Teilen – Datei, die der Browser nicht teilen will** (z. B. Markdown in Chrome auf dem Mac): Statt immer
  wieder „Teilen wurde nicht erlaubt“ zeigt die Zeile jetzt, dass dieser Browser die Dateiart nicht teilt,
  und verweist auf die Links.

## v1.0.0.91 — 2026-11-26

- **Fundus-App startete mit 1.0.0.90 nicht** („Fundus ist gerade nicht erreichbar …“): Ein neuer
  Übersetzungstext enthielt ein Prozentzeichen, an dem Nextclouds Übersetzung scheitert – die App-Seite
  brach mit einem Serverfehler ab. Text ohne Prozentzeichen, die Prozentzahl wird jetzt eingesetzt.

## v1.0.0.90 — 2026-11-26

- **Teilen in der Fundus-App mit Auswahl**:
  - „Datei senden“: Die Datei wird nur für diesen Moment vom Server geladen (im Speicher, nichts auf dem
    Gerät abgelegt) und als echte Datei an das Teilen-Menü gegeben (Nachrichten, Mail, AirDrop …). Mit
    Fortschritt; braucht das Laden zu lange, wird die Zeile golden („Jetzt senden“) und ein zweites Tippen
    öffnet das Teilen-Menü (iOS verlangt dafür einen frischen Fingertipp). Nur angeboten bis 200 MB und wenn
    der Browser Dateien teilen kann.
  - „Öffentlichen Link senden“: Nextcloud-Freigabelink, öffnet ohne Anmeldung, nur lesen, kein Passwort,
    2 Tage gültig. Ein passender, noch gültiger Link derselben Datei wird wiederverwendet.
  - „Internen Link senden“: wie bisher (nur mit Nextcloud-Anmeldung).

## v1.0.0.89 — 2026-11-26

- **Suchverlauf** (App und Nextcloud-Seite): Beim Antippen des Suchfelds bzw. beim Tippen klappt darunter
  eine Liste früherer Suchbegriffe auf (die letzten 10, beim Tippen nur die passenden). Antippen sucht
  sofort – die eingestellten Filter bleiben, wie sie sind. × entfernt einen Eintrag, „Verlauf löschen“
  (zweimal tippen) alle. Gemerkt wird ein Begriff bei Enter, beim Öffnen eines Treffers oder wenn er 3 s
  mit Treffern stehen bleibt – nicht jedes halb getippte Wort. Am Mac auch mit Pfeiltasten und Enter.
- Der Verlauf liegt auf dem Server in den Nextcloud-Einstellungen des Kontos (höchstens 30 Begriffe) und
  ist damit auf allen Geräten gleich.

## v1.0.0.88 — 2026-11-26

- **MiniMark 1.3.8 (10) übernommen** (unverändert aus dem MiniMark-Chat): Beim Lesen in Fundus lädt MiniMark
  sich nicht mehr selbst neu; ein Update wird beim nächsten Öffnen einer Datei wirksam. Die Startlage
  (erste Fundstelle) bleibt stehen, bis man selbst scrollt.

## v1.0.0.87 — 2026-11-26

- **MiniMark 1.3.8 (9) übernommen** (unverändert aus dem MiniMark-Chat): Im Lesemodus beginnt das Dokument
  auf dem iPhone oben, die erste Fundstelle steht im oberen Drittel. In Fundus übernimmt MiniMark neue
  Versionen selbst (ohne Rückfrage, nie mitten in ungesicherten Änderungen).

## v1.0.0.86 — 2026-11-26

- **MiniMark 1.3.8 (8) übernommen** (unverändert aus dem MiniMark-Chat): Im Lesemodus belegt auf dem iPhone
  kein grauer Balken mehr den Platz über dem Dokument.

## v1.0.0.85 — 2026-11-26

- **Markdown in der Fundus-App erst zum Lesen**: MiniMark 1.3.8 (7) übernommen (unverändert aus dem
  MiniMark-Chat). Fundus öffnet Markdown-Dateien jetzt im Lesemodus – nur das Dokument, ohne Tab-, Werkzeug-
  und Statusleiste, keine Tastatur. Oben neben „Teilen“ ein Stift: schaltet in den normalen
  Bearbeitungsmodus; dort wird er zum Haken („Fertig“), der sichert und zurück zum Lesen schaltet. Klappt
  das Sichern nicht, bleibt MiniMark beim Bearbeiten und zeigt den Fehler.

## v1.0.0.84 — 2026-11-26

- **PDF-Fundstellen auf dem iPhone**: Seitenbild und Markierungen füllen jetzt genau denselben Rahmen
  der Seite. Vorher bemaß Safari das Seitenbild anders als den Rahmen, die Markierungen rutschten nach
  unten weg, je weiter unten auf der Seite, desto mehr.

## v1.0.0.83 — 2026-11-26

- **Fortschrittsanzeige stimmt wieder** (App und Nextcloud-Seite): Die mitlaufende Zahl zwischen zwei
  echten Zählungen konnte weit vorauslaufen (bis 100 %) und blieb dann stehen. Das Tempo wird jetzt über
  mindestens 20 s gemessen, die Vorschau läuft höchstens ~45 s voraus und wird zurückgenommen, wenn sie zu
  weit war. Die zugeklappte Zeile zeigt denselben Stand wie die aufgeklappte.
- **PDF-Fundstellen**: Markierung immer an der Schriftzeile ausgerichtet (manche PDFs, z. B. aus der
  MiniMark-Seitenansicht, setzten sie eine Zeile zu tief); Teile eines Treffers in einer Zeile werden zu
  einer Markierung zusammengefasst statt vieler kleiner.

## v1.0.0.82 — 2026-11-25

- **MiniMark 1.3.8 (6) übernommen** (unverändert aus dem MiniMark-Chat): Markdown-Dateien aus einer Suche
  zeigen jetzt ebenfalls alle Fundstellen markiert, springen zur ersten und haben die Leiste „⌃ 3 / 12 ⌄“.

## v1.0.0.81 — 2026-11-25

- **PDF-Fundstellen sitzen genauer** (Fundus-App): Die Markierung wird jetzt mit der Schriftbreite des
  Textes vermessen statt gleichmäßig auf die Buchstaben verteilt, die Höhe kommt aus den Schriftmaßen.
  Markierungen, die keinen Sinn ergeben (außerhalb der Seite, unsichtbarer Text), werden weggelassen.

## v1.0.0.80 — 2026-11-25

- **Suchbegriff in der geöffneten Datei anspringen** (Fundus-App): Wurde ein PDF oder eine Textdatei über
  eine Suche gefunden, markiert die App alle Fundstellen (gelb, die aktuelle orange) und springt zur ersten.
  Unten eine Leiste „⌃ 3 / 12 ⌄“ mit Tasten zum Antippen; mit Tastatur auch Enter / Shift+Enter. Bei PDFs
  wird Seite für Seite gesucht, die Anzahl wächst dabei („3 / 12+“). Markiert werden dieselben Wörter und
  Wortformen wie in der Trefferliste. Beim Vergrößern bleibt die aktuelle Fundstelle im Blick.
- Markdown: Fundus gibt MiniMark die Suchwörter mit (`&find=…`); markiert wird, sobald MiniMark das
  unterstützt (Prompt für den MiniMark-Chat liegt bei).

## v1.0.0.79 — 2026-11-25

- **Lebendigere Fortschrittsanzeige** (Nextcloud-Seite und App): Zwischen zwei echten Zählungen (alle ~30 s)
  zählen die Zahlen und Balken sekündlich im zuletzt gemessenen Tempo weiter – eine Vorhersage, die jede
  echte Zählung korrigiert. Sie läuft höchstens ~45 s voraus und zählt nie rückwärts (außer die echte Zahl
  sinkt, z. B. nach neuen Ausnahmen).

## v1.0.0.78 — 2026-11-25

- **Fundus-Seite in Nextcloud lädt sich nach einem Update selbst neu** (wie die App), sobald der Server
  eine neuere Version meldet – nicht während MiniMark ungespeicherte Änderungen hat. Eine Seite, die über
  ein Update hinweg offen blieb, lief sonst mit dem alten Programm weiter; eine Seite von vor 1.0.0.70 rief
  dabei eine entfernte Schnittstelle auf und ihre Fortschrittsanzeige blieb stehen.

## v1.0.0.77 — 2026-11-25

- **Entwickler-Ordner werden ausgelassen** (Standard-Ausnahmen): `node_modules`, `bower_components`, `vendor`,
  `__pycache__`, `venv`, `site-packages`, `Pods`, `DerivedData`, `*.framework` – fremde oder erzeugte
  Programmdateien, die man nicht über Fundus sucht (`.git` u. ä. waren als versteckte Ordner schon
  ausgenommen). Wer die Ausnahmen schon einmal selbst gespeichert hat, bekommt den Block einmalig
  angehängt. Bereits erfasste Einträge daraus werden beim nächsten Lauf aus dem Index und der
  Warteschlange entfernt. Einzelne Zeilen lassen sich unter „Ausnahmen …“ wieder löschen.

## v1.0.0.76 — 2026-11-25

- **MySQL-Speicher für Tabellen automatisch:** install_fundus.sh prüft `innodb_buffer_pool_size` und erhöht
  ihn einmalig und dauerhaft (`SET PERSIST`) auf 2 GB (Server ab 8 GB RAM) bzw. 1 GB (ab 4 GB); nie kleiner.
  Der Snap-Standard von 128 MB war der Hauptgrund für das langsame Einlesen.
- Neue **README.md** mit Abschnitt „Server-Einstellungen / MySQL-Speicher“ (Hintergrund, Messwerte,
  Befehle von Hand, Rücknahme); Hinweis in INSTALL.md.

## v1.0.0.75 — 2026-11-25

- **Wortverzeichnis nach Datei geordnet (MySQL):** Die Tabelle „welches Wort steht in welcher Datei“ war nach
  Wörtern sortiert. Jede Datei mit 500 Wörtern schrieb so an 500 verstreute Stellen einer 2,3-Millionen-
  Zeilen-Tabelle, und vor dem Neu-Einlesen wurde ebenso verstreut gelöscht – zufällige Plattenarbeit für
  jede Datei (gemessen: 85 von 100 Sekunden „Speichern“). Jetzt liegen die Wörter einer Datei beieinander.
  Gesucht wird über einen zusätzlichen Index – die Suche bleibt gleich schnell.
  Einmaliger Umbau der Tabelle beim Update (einige Minuten).
- `fundus:index` zeigt das Speichern aufgeteilt: Wörter nachschlagen, alte Einträge löschen, Eintrag
  schreiben, Wortverzeichnis schreiben.

## v1.0.0.74 — 2026-11-25

- **Inhalte deutlich schneller indizieren:** Fundus speichert jetzt 25 Dateien (höchstens 10 Sekunden Arbeit)
  mit einem einzigen Datenbank-Abschluss statt drei bis vier je Datei. Jeder Abschluss wartet, bis die
  Platte ihn wirklich geschrieben hat; auf dem RAID war das der größte Teil der Zeit (gemessen: rund ein
  Drittel der Zeit wartete der Server auf die Platte, kleine Dateien brauchten bis zu 9 s). Stirbt ein Lauf
  mitten im Stapel, wird der Stapel vollständig zurückgenommen und später neu gelesen.
- `fundus:index` zeigt in den 100er-Zeilen zusätzlich die Zeit für die Abschlüsse („commit“).

## v1.0.0.73 — 2026-11-25

- **Verschlüsselte PDFs mit leerem Passwort werden gelesen** – typisch für gekaufte Zeitschriften („Kopie
  lizensiert an …“, z. B. Musterheft). Fundus entschlüsselt sie in eine Arbeitskopie nur zum Lesen
  (RC4 40/128 Bit, AES-128, AES-256 nach PDF-Standard), das Original bleibt unverändert, die Kopie wird
  sofort gelöscht. PDFs, die ein echtes Passwort brauchen, bleiben „nicht lesbar“. Keine neue Abhängigkeit.
- Einmalig werden alle PDFs, deren Inhalt bisher nicht lesbar war, erneut gelesen.

## v1.0.0.72 — 2026-11-25

- `fundus:index -m`: die Minuten zählen erst, wenn der Lauf arbeitet (nicht schon beim Warten auf Cron).
- Messung genauer: je Datei die Zeit fürs Finden, Lesen und Speichern (`-v`), in den 100er-Zeilen die Summen.

## v1.0.0.71 — 2026-11-25

- **Sonderzeichen in Texten repariert** („Ã–sterreich“, „â‚¬“, „Â»“ statt „Österreich“, „€“, „»“). Ein einziges
  ungültiges Byte im gelesenen Text (häufig in PDFs) ließ Fundus den ganzen Text als altes
  Windows-Format umdeuten. Jetzt werden nur die ungültigen Bytes umgewandelt, alles andere bleibt.
- Einmalig werden alle Einträge mit so verstümmelten Zeichen neu gelesen.

## v1.0.0.70 — 2026-11-25

- **Nur noch ein Einlese-Weg: im Hintergrund.** Die Fundus-Seite in Nextcloud liest keine Dateien mehr selbst
  ein (sie tat es in 12-Sekunden-Anfragen ohne Pause und hielt damit alle anderen Indexer ab). Sie zeigt nur
  noch den Fortschritt: „Liest im Hintergrund …“ oder „Wartet auf den nächsten Hintergrundlauf …“.
  „Neu einlesen“ stellt die Dateien in die Warteschlange.
- **Sperre der Datenbank:** „Ein Indexer zur Zeit“ ist jetzt eine Sperre von MySQL/PostgreSQL selbst. Stirbt
  ein Lauf, ist sie im selben Moment frei (vorher bis zu 2 Minuten bzw. 1 Stunde).
- **`occ fundus:index` wartet** auf einen laufenden Cron-Durchgang (höchstens 10 Minuten, `-w`) und
  übernimmt dann, statt abzubrechen.
- **Messung eingebaut:** `fundus:index` schreibt alle 100 Dateien Tempo (Dateien/Minute), langsamste Datei
  mit Dauer und Art sowie die Verteilung der Arten. Dateien über 30 Sekunden stehen im Nextcloud-Protokoll.
- **PDF-Hilfsprozess** startet mit denselben PHP-Einstellungen wie Nextcloud. Kann er aus einem anderen
  Grund als Speicher/Zeit nicht lesen, liest Fundus das PDF direkt – ein PDF wird nie nur wegen des
  Hilfsprozesses als „nicht lesbar“ markiert (Fehler aus 1.0.0.68).

## v1.0.0.69 — 2026-11-25

- **PDFs aus Elsevier-Zeitschriften (und ähnliche) werden jetzt gelesen.** Ursache des Speicherüberlaufs war
  ein Fehler in der PDF-Bibliothek: Steht in einer Schrift-Übersetzungstabelle das Listenende direkt vor
  dem Abschlusswort (ohne Leerzeichen), erkennt sie den Eintrag nicht, liest Bruchstücke als riesige
  Zeichenbereiche (bis zu 3,6 Milliarden Zeichen) und läuft über. Fundus lädt jetzt eine korrigierte Kopie
  dieses Teils der Bibliothek (tools/pdf_font_fix.php; die Bibliothek selbst bleibt unverändert).
- Einmalig werden alle PDFs, deren Inhalt bisher nicht lesbar war, erneut gelesen.

## v1.0.0.68 — 2026-11-25

- **Indizierung stand still – behoben.** Ursache: einzelne PDFs ließen die PDF-Bibliothek mehr als 1 GB
  Speicher anfordern; PHP brach den ganzen Cron-Lauf ab. Danach blieb Fundus' „ein Indexer zur Zeit“-Sperre
  bis zu einer Stunde liegen, und die folgenden Läufe taten nichts.
  - PDFs werden jetzt (bei Cron und occ) in einem eigenen kleinen Prozess gelesen (tools/pdf_text.php,
    höchstens 90 s). Scheitert er, wird nur dieses PDF als „Inhalt nicht lesbar“ markiert – nach Namen
    bleibt es auffindbar –, und es geht mit der nächsten Datei weiter.
  - Die Sperre ist jetzt eine „Ausleihe“ mit Ablaufzeit, die während der Arbeit erneuert wird: Stirbt ein
    Lauf, ist sie nach spätestens 2 Minuten frei.

## v1.0.0.67 — 2026-11-25

- **Inhalte schneller indizieren:** Dateien auf der lokalen Platte (RAID) werden jetzt direkt dort gelesen,
  statt sie vorher in eine Arbeitskopie zu kopieren (PDFs, Office-Dateien, der Anfang jedes Fotos). Office-
  Dateien werden dabei ausdrücklich nur lesend geöffnet. Solange noch Namen erfasst werden, bekommen die
  Inhalte jetzt die Hälfte jedes Laufs statt eines Viertels.

## v1.0.0.66 — 2026-11-25

- **iPhone: keine Anmeldung bei jedem Start mehr.** Beim Start meldet Nextcloud dich über das „angemeldet
  bleiben“-Cookie wieder an – und erneuert es dabei. Die App schickte gleich mehrere Anfragen auf einmal;
  nur die erste kam mit dem Cookie durch, die anderen sahen „abgemeldet“ aus, und die App zeigte die
  Anmeldung. Jetzt geht genau eine Anfrage voraus, alle anderen warten auf sie; der Service Worker meldet
  sich erst danach. Kommt trotzdem einmal „abgemeldet“ zurück, versucht die App es einmal erneut.
- **Kein „Seite nicht gefunden“ mehr während eines Updates:** Ist Fundus gerade nicht erreichbar (z. B.
  während install_fundus.sh), zeigt die App eine Warteseite mit Spinner, die es alle 5 Sekunden selbst
  erneut versucht und dann die neue Version öffnet – statt Nextclouds Fehlerseite.

## v1.0.0.65 — 2026-11-25

- **PDFs mit pdf.js** (Mozilla, liegt jetzt in Fundus): alle Seiten untereinander, an die Bildschirmbreite
  angepasst, Seitenzähler „3 / 12“, Knöpfe größer/kleiner. Große PDFs werden stückweise vom Server
  gelesen, die erste Seite erscheint sofort; nichts wird auf dem Gerät gespeichert. Gleich auf iPhone und Mac.
- **Suche reagiert sichtbar:** Während der Server sucht, wird die alte Liste blass und neben der Anzahl dreht
  ein Spinner. Geänderte Filter erscheinen sofort als Chips, nicht erst mit der Antwort. Eine neue Suche
  bricht die noch laufende ab – langsame Antworten stauen sich nicht mehr.
- **Updates der installierten App (iOS):** Übernimmt eine neue Version, lädt die App sich neu, sobald der
  Browser das meldet (wie in MiniMark), statt auf eine Nachricht zu warten, die beim Start verloren gehen
  konnte. Beim Laden der neuen Version wartet die App auf den Server, statt nach 8 Sekunden die alte
  Version zu zeigen. Ein neues Anlegen der Home-Bildschirm-Verknüpfung ist nicht mehr nötig.

## v1.0.0.64 — 2026-11-25

- **Direkt in der App** (wie bis 1.0.0.60): Bilder, Videos, Musik, PDFs und Textdateien. PDFs wieder auf
  dem Weg von 1.0.0.60. Alles andere (Office, Archive …) öffnet ohne Umweg in Nextcloud – keine Karte,
  kein „Herunterladen“. Kann das Gerät ein Video- oder Musikformat nicht abspielen, steht im Fenster ein
  Hinweis mit „In Nextcloud öffnen“. Oben rechts im Anzeigefenster gibt es diesen Weg ebenfalls.

## v1.0.0.63 — 2026-11-25

- **Dateien öffnen in Nextcloud:** Alle Dateien außer Markdown öffnen wieder in Nextclouds eigenem Viewer
  (Bilder, Videos, Musik, PDFs, Office …). Die Anzeige in der App, die Karte mit „Herunterladen“ und der
  Knopf „In Nextcloud öffnen“ sind entfernt. Markdown öffnet weiter in MiniMark, Ordner in der App.
- **Startbild unter iOS:** Beim Start der Fundus-App vom Home-Bildschirm zeigt iOS jetzt ein dunkles
  Startbild mit dem Fundus-Logo statt eines weißen Bildschirms (für alle aktuellen iPhones und iPads).
  Wirksam erst, wenn die App einmal neu zum Home-Bildschirm hinzugefügt wurde.

## v1.0.0.62 — 2026-11-25

- **Ordner öffnen repariert:** Der Inhalt eines geöffneten Ordners kommt jetzt direkt von Nextcloud statt
  aus dem Fundus-Index – alle Unterordner und Dateien sind da, auch noch nicht erfasste. Unterordner
  erscheinen immer (auch wenn ein Art-Filter wie „Bilder“ gesetzt ist), damit man weiter hineingehen kann.
- **PDFs öffnen vorerst wieder in Nextcloud** (alle Seiten, an den Bildschirm angepasst). Die Anzeige in der
  App zeigte unter iOS nur die erste Seite, nicht angepasst, und scheiterte an großen Dateien.

## v1.0.0.61 — 2026-11-25

- **Service Worker – sofortiger Start:** Die App liegt jetzt auf dem Gerät. Beim Öffnen erscheint sie
  sofort, mit den Treffern vom letzten Mal; frische Treffer ersetzen sie, sobald der Server antwortet.
  Auch ohne Netz öffnet sie (mit den letzten Treffern) statt einer Fehlerseite.
- **Zuverlässige Updates (auch iOS):** Jede neue Version bringt einen neuen Service Worker mit, der
  sofort übernimmt und der App Bescheid gibt; die App lädt dann die neue Version direkt vom Server.
  Nichts wartet auf das Schließen aller Fenster, ein hängender Server hält nichts auf (nach wenigen
  Sekunden geht es mit dem Gespeicherten weiter), und ein verpasstes Update wird beim nächsten
  Zurückkehren in die App nachgeholt.
- Abmelden löscht die gespeicherte App-Seite und die letzten Treffer vom Gerät.
- **Ordner öffnen in der App** zeigt jetzt den Inhalt des Ordners (Unterordner zuerst) wie ein
  Dateibrowser, statt der neuesten Dateien aus dem ganzen Baum. Vorher sah ein geöffneter Unterordner oft
  genauso aus wie der Ordner darüber.

## v1.0.0.60 — 2026-11-25

- **Startbildschirm mit Spinner:** Sobald die Seite da ist, zeigt die App Logo und einen drehenden Kreis
  (dunkel, kein weißer Bildschirm mehr), bis die ersten Treffer da sind. Beim Laden einer neuen Version
  steht „Lade die neue Version …“.
- **Update-Erkennung auch beim Zurückkehren:** Die App fragt den Server sofort, wenn sie wieder in den
  Vordergrund kommt (iOS lädt sie dabei nicht neu) und beim Start – eine neue Version wird so gleich erkannt.

## v1.0.0.59 — 2026-11-25

- Ist die Liste gekürzt (ohne Suchbegriff höchstens 2.000 Einträge, mit Suchbegriff 5.000), steht hinter
  der Zahl ein „+“: „2.000+ Treffer anzeigen“, „2.000+ Einträge“ – in der App und in der Desktop-Ansicht.

## v1.0.0.58 — 2026-11-25

- **Sicheres App-Update:** Die App merkt nach einem Update selbst, dass der Server neuer ist, und lädt
  sich einmal neu (Suchbegriff und Filter bleiben; nicht bei ungespeicherten MiniMark-Änderungen).
  Ist der Server gerade beschäftigt (Update, Wartung, kein Netz), zeigt sie „Der Server ist kurz
  beschäftigt – neuer Versuch …“ und versucht es von selbst erneut, statt leer zu bleiben. Ein
  abgelaufenes Sicherheitstoken wird automatisch erneuert. Die App-Seite kommt nie aus dem Browser-Cache.

## v1.0.0.57 — 2026-11-25

- Fehler behoben: In der App öffnete sich der Filter nicht mehr (Namensgleichheit im Skript seit 1.0.0.56).

## v1.0.0.56 — 2026-11-25

- **Mehrere Arten kombinierbar** (z. B. Bilder + Videos), in der App und in der Desktop-Ansicht.
  App: im Filter jede Art an- und abtippen, „Alle“ hebt die Auswahl auf; jede gewählte Art ist ein
  eigener Chip. Desktop: das Feld „Art“ öffnet eine Liste mit Häkchen. „Nur Dateinamen“ lässt sich mit
  Arten kombinieren (z. B. nur Dateinamen + PDF).
- Die Desktop-Ansicht merkt sich Suchbegriff und Filter jetzt auch beim nächsten Öffnen (wie die App).

## v1.0.0.55 — 2026-11-25

- **Fehler behoben: Einträge verschwanden aus dem Index.** Fand Nextclouds Suche nach der internen
  Dateinummer eine Datei nicht, hielt Fundus sie für gelöscht und warf ihren Eintrag weg – so gingen rund
  160.000 Einträge verloren (fast ganz „Dokumente“, „Notizen“, ein Drittel von „Photos“). Jetzt gilt eine
  Datei nur noch als gelöscht, wenn Nextclouds Dateitabelle das bestätigt; sonst sucht Fundus sie über
  ihren Pfad oder versucht es später noch einmal.
- **Einmalige Reparatur:** Nach dem Update stellt Fundus alle Dateien ohne Index-Eintrag wieder in die
  Warteschlange (Herkunft „repair“). Zusätzlich gibt es `occ fundus:scan <user> --missing`.

## v1.0.0.54 — 2026-11-25

- **Dateien öffnen in der App selbst** statt im Nextcloud-Fenster: Bilder, Videos, Musik, PDFs und
  Textdateien werden direkt angezeigt bzw. abgespielt. Bilder, die der Browser nicht kann (z. B. RAW),
  kommen als Nextcloud-Vorschau. Alles andere (Office, Archive, nicht abspielbare Videoformate) zeigt
  eine Karte mit Name, Größe, Datum und den Knöpfen „Herunterladen“ und „In Nextcloud öffnen“.
- Neuer Knopf oben rechts im Anzeigefenster: „In Nextcloud öffnen“ (nicht bei Markdown/MiniMark).

## v1.0.0.53 — 2026-11-25

- Zurück-Knopf der App sitzt jetzt links neben dem Suchfeld (gleiche Form wie der Filter-Knopf rechts) und
  ist nur da, wenn es einen Schritt zurück gibt.

## v1.0.0.52 — 2026-11-25

- **Zurück in der App:** Wer einen Ordner öffnet, kommt mit dem Zurück-Pfeil oben links (oder Wischen vom
  linken Rand, Zurück-Taste bei Android, Esc) wieder in die vorherige Ansicht – mit Suchbegriff und Filtern
  von vorher, Schritt für Schritt auch über mehrere Ordner. Eine in MiniMark geöffnete Datei schließt sich
  auf demselben Weg (mit Rückfrage bei ungespeicherten Änderungen).
- **Klarere Zählzeile ohne Suchbegriff:** statt „Zuletzt geändert · 37“ jetzt „37 Einträge · neueste zuerst“
  (bzw. die gewählte Sortierung).
- Kein blauer Fokusrahmen mehr nach dem Antippen der Fortschrittsanzeige oder eines Treffers (nur bei
  Tastaturbedienung).

## v1.0.0.51 — 2026-11-25

- **Fortschritt auch in der Computer-Ansicht ein- und ausklappbar:** Ein Klick auf die Fortschrittsanzeige
  (oder Enter/Leertaste) klappt sie auf eine Zeile mit Balken zusammen – die noch offene Aufgabe mit
  Prozent und Restzeit, wie in der App –, der nächste Klick wieder auf. Der Zustand wird gemerkt.
  Meldungen wie „Vorbereiten …“ oder Fehler bleiben immer offen.

## v1.0.0.50 — 2026-11-25

- **Fortschritt in der App aufklappbar:** Ein Tipp auf die Fortschrittszeile zeigt die ausführliche Ansicht
  wie in der Computer-Ansicht – „Dateien erfassen“ und „Inhalte indizieren“ je mit Zahlen, Prozent und
  Balken, Restzeit und Erklärung. Der nächste Tipp klappt sie wieder zu. Der Zustand wird gemerkt.

## v1.0.0.49 — 2026-11-25

- **Fortschritt sofort sichtbar:** Die aufwendigen Zählungen (Index, mit Inhalt, Gesamtzahl der Dateien,
  Fortschritt) hält der Server jetzt fertig bereit: Der Hintergrund-Job aktualisiert sie alle 5 Minuten,
  beim Lesen über die Seite höchstens alle 30 Sekunden. Fundus-Seite und App bringen die gespeicherten
  Werte gleich beim Öffnen mit – Fortschritt und Statuszeile stehen sofort da, frische Werte folgen
  wenige Sekunden später. Auch die laufenden Statusabfragen werden dadurch schneller.

## v1.0.0.48 — 2026-11-25

- **Ordner in der App öffnen zeigt wieder den Inhalt:** Ohne Suchwort sah Fundus nur die 2 000 zuletzt
  geänderten Einträge an und filterte erst danach nach Ordner und Zeitraum – ältere Ordner blieben leer
  („Keine Treffer“). Ordner und Zeitraum wirken jetzt direkt in der Datenbank (gilt auch für die
  Computer-Ansicht).
- **Letzter Suchbegriff bleibt:** Die App merkt sich den Suchbegriff (zusätzlich zu den Filtern) und zeigt
  ihn beim nächsten Öffnen wieder.
- **Knopf „Fundus-App“ öffnet im Browser:** Er führt jetzt auf `…/apps/fundus/web` – dieselbe App-Seite,
  aber außerhalb des Bereichs der installierten App, und in einem neuen Tab. Die installierte Fundus-App
  beansprucht nur noch ihre eigene Seite (`…/app`) statt ganz Nextcloud. Bereits installierte App-Symbole
  einmal löschen und neu hinzufügen, damit das wirkt.

## v1.0.0.47 — 2026-11-24

- **× im Suchfeld** – in der Computer-Ansicht und in der App: erscheint, sobald etwas eingegeben ist, leert
  das Feld und zeigt wieder die zuletzt geänderten Einträge. Am Computer ist es dasselbe × wie bei Ordner,
  Tag und Datum. Das eingebaute × des Browsers ist ausgeblendet, damit nicht zwei erscheinen.

## v1.0.0.46 — 2026-11-24

- **Knopf „Fundus-App“** rechts neben dem Suchfeld der Computer-Ansicht: öffnet die eigenständige App in
  einem eigenen Browser-Tab (von dort aus installierbar). Auf schmalen Bildschirmen nur das Symbol.

## v1.0.0.45 — 2026-11-24

- **Fundus-Symbol in den Farben von MiniMark:** Verlauf von oben #D78D37 nach unten #A85F24, Zeichen in
  Creme #F8EFE2 – für das App-Symbol (Home-Bildschirm, Dock) und das Logo in der App (Kopfleiste,
  Anmeldebildschirm). Das einfarbige Symbol in Nextclouds App-Leiste bleibt weiß, wie Nextcloud es verlangt.

## v1.0.0.44 — 2026-11-24

- **MiniMark 1.3.8.5** aus dem MiniMark-Chat unverändert eingebaut (Inhalt von `web/` ohne `.htaccess` und
  PHP; Fundus' eigene `minimark/.htaccess` bleibt). Damit: nur die angeklickte Datei, keine früheren Tabs,
  einzeilige Statusleiste, nie breiter als der Bildschirm, kein irreführender Speicher-Hinweis bei
  Nextcloud-Dateien, kein Konsolenfehler beim Herausklicken.

## v1.0.0.43 — 2026-11-24

- **App wird nicht mehr breiter als der Bildschirm:** Auf dem iPhone konnte MiniMark das Fenster verbreitern;
  das blieb auch nach dem Zurück so. MiniMark steckt jetzt in einem festen, abgeschnittenen Rahmen, die App
  lässt kein seitliches Scrollen mehr zu und springt beim Schließen auf Bildschirmbreite zurück.
- Fundus öffnet MiniMark mit dem Zusatz `embed=1` (App und Computer-Seite): Eine MiniMark-Version, die ihn
  kennt, zeigt dann nur die angeklickte Datei, ohne frühere Tabs, mit schlanker Statusleiste. Ältere
  MiniMark-Versionen übergehen den Zusatz.

## v1.0.0.42 — 2026-11-24

- **App blieb weiß:** Nextclouds Sicherheitsregeln ließen die App-Datei vermutlich nicht laufen. Die Seite
  gibt der Datei jetzt Nextclouds Freigabe-Kennung (Nonce) mit und schaltet die strengere Regel ab.
- Auch ohne laufendes Skript erscheint jetzt sofort der richtige Bildschirm (Anmelden bzw. Suche), und
  ein Hinweis sagt, falls die App-Datei nicht geladen wurde.

## v1.0.0.41 — 2026-11-24

- **Fundus als eigenständige App (PWA) ohne Nextcloud-Oberfläche** unter `…/apps/fundus/app`, nach dem
  freigegebenen Entwurf: dunkle Kopfleiste mit Suchfeld und Filter-Knopf (Zahl der aktiven Filter), aktive
  Filter als Chips zum Entfernen, Trefferkarten (Art, Name, Ordner, Datum mit Uhrzeit, Ausschnitt mit
  Markierung), schmale Fortschrittszeile mit Restzeit, Filter-Blatt von unten (Art mit Trefferzahl,
  Ordner, Zeitraum, Sortierung, „N Treffer anzeigen“), Markdown in MiniMark im Vollbild (Zurück, Teilen,
  Rückfrage bei ungespeicherten Änderungen), Konto-Blatt (Computer-Ansicht, Abmelden), eigener
  Anmeldebildschirm mit „Bei Nextcloud anmelden“. Ordner-Treffer zeigen den Ordnerinhalt in der App;
  andere Dateien öffnen in Nextclouds Anzeige. Filter werden auf dem Gerät gemerkt. „+“ zeigt vorerst
  einen Hinweis (Erfassen folgt).
- Das installierte App-Symbol startet jetzt in dieser App (Manifest), auch wenn es von der Fundus-Seite
  aus installiert wird.
- `update_fundus.sh` prüft auch die Versionsnummer in `js/app.js`.

## v1.0.0.40 — 2026-11-24

- **Ursache des ständigen Nachschubs gefunden:** Ein Nextcloud-Hintergrundprozess (`cron.php`) lief seit
  11:47 ununterbrochen, weil der Fundus-Job alle 5 Minuten wieder fällig war und den Prozess dadurch nie
  enden ließ. Er arbeitete die ganze Zeit mit dem Fundus-Code von damals – alle späteren Korrekturen
  erreichten ihn nicht. Jetzt läuft Fundus höchstens einmal pro Hintergrundprozess, und ein Prozess, der
  noch eine ältere Fundus-Version im Speicher hat, lässt Fundus ganz aus (Protokoll-Hinweis); der nächste,
  frisch gestartete Prozess übernimmt.

## v1.0.0.39 — 2026-11-24

- **Wichtig – Updates kommen jetzt auch im Browser an:** `install_fundus.sh` startet nach dem Einspielen
  PHP neu (`snap restart nextcloud.php-fpm`, wenige Sekunden Unterbrechung). Vorher konnte PHP den alten
  Programmcode im Speicher behalten: Die Datenbank war schon neu, die Fundus-Seite lief aber mit dem alten
  Server-Code weiter. So kamen Korrekturen seit etwa v1.0.0.27 (u. a. gegen den Nachschub in der
  Warteschlange) bei der Seite womöglich nie an.

## v1.0.0.38 — 2026-11-24

- **Neue Fortschrittsanzeige mit zwei Balken und festen Gesamtzahlen:**
  „Dateien erfassen – 178.495 von 1.043.210 – 17 %“: wie viele deiner Dateien und Ordner Fundus kennt,
  gemessen an allem, was in deiner Nextcloud liegt (ohne Papierkorb, versteckte und temporäre Dateien).
  „Inhalte indizieren – 58.647 von 112.300 – 52 %“: bei wie vielen Dateien mit lesbarem Inhalt (Text,
  PDF, Office, E-Mail, Foto-Daten) der Inhalt durchsuchbar ist. Darunter „Datei: …“ und eine grobe
  Restzeit („Noch etwa 9 Stunden“), geschätzt aus dem Tempo der letzten Minuten.
  Die Zahlen kommen vom Server und bleiben nach dem Neuladen gleich. Kürzere Erklärung darunter.

## v1.0.0.37 — 2026-11-24

- **Filter auf dem Handy eingeklappt:** Auf schmalen Bildschirmen stehen die Filter hinter einem Knopf
  „Filter“ neben dem Suchfeld; eine Zahl darauf zeigt, wie viele Filter gerade wirken. Offen/zu wird
  gemerkt. Am Computer bleibt alles wie bisher.
- Konzept: Lesezeichen sichern den Seitentext mit, markierter Text zusätzlich (Abschnitt „Erfassen von
  Links“).

## v1.0.0.36 — 2026-11-24

- **Fundus als App installierbar (PWA-Grundlage):** Eigenes App-Manifest und App-Symbol. Auf dem iPhone/iPad
  in Safari „Teilen → Zum Home-Bildschirm“, auf dem Mac in Safari „Ablage → Zum Dock hinzufügen“, in
  Chrome „Installieren“ – Fundus startet dann als eigene App direkt in der Suche. Auf der Fundus-Seite
  ersetzt Fundus dafür das Nextcloud-weite Manifest und Symbol durch seine eigenen.
- Konzept: PWA statt iOS-Hülle/Electron; Teilen-Menü auf iOS über Kurzbefehl, dazu Bookmarklet.

## v1.0.0.35 — 2026-11-24

- Trefferliste zeigt beim Änderungsdatum auch die Uhrzeit („28.10.2019, 14:32“).

## v1.0.0.34 — 2026-11-24

- **Keine „Schritt 1/2“-Anzeige mehr:** Namen und Inhalte werden nebeneinander gelesen, die Nummerierung
  war irreführend. Die Zeile nennt die größere Aufgabe mit Fortschritt („Inhalte lesen: 1.234 von
  63.175“) und die andere nur, solange dort etwas offen ist („Dateinamen: 52 offen“). Die Anzeige „Gesamtzahl
  noch offen“ mit hin- und herlaufendem Balken entfällt.

## v1.0.0.33 — 2026-11-24

- **Kürzere, verständlichere Fortschrittsanzeige:** z. B. „Schritt 1 von 2: Dateinamen erfassen – 872
  erledigt, Gesamtzahl noch offen · Inhalte: 63.175 offen · Index: 111.747 Dateien, 48.250 mit Inhalt“;
  Schritt 2: „Schritt 2 von 2: Inhalte lesen – … von …“.

## v1.0.0.32 — 2026-11-24

- **Ständiger Nachschub in Schritt 1 abgestellt (Absicherung):** Ein schon bekannter Ordner am selben Ort
  stellt beim Durchgehen nichts mehr nach; nur neue Ordner (was noch nicht im Index ist) und verschobene
  Ordner (alles darunter). Papierkorb, Versionen, Uploads und andere interne Nextcloud-Bereiche kommen
  nie mehr in die Warteschlange.
- **Herkunft je Eintrag:** Jeder Eintrag in der Warteschlange merkt sich, wer ihn hinzugefügt hat (Knopf,
  Update-Prüfung, Dateiänderung, Ordner, Erstlauf …). Damit lässt sich ein unerwarteter Nachschub mit
  einer Datenbankabfrage zuordnen. Neue Spalte `origin` (Datenbank-Migration beim Update).
- Fällt das schnelle Einstellen in die Warteschlange auf den langsamen Weg zurück, steht das jetzt als
  Warnung im Nextcloud-Protokoll.

## v1.0.0.31 — 2026-11-24

- **Ehrliche Fortschrittsanzeige in Schritt 1:** Kommen beim Durchsuchen der Ordner laufend neue Dateien
  dazu, steht dort „Ordner werden durchsucht: … Namen erfasst, … warten, es kommen laufend neue dazu“ und
  der Balken läuft hin und her, statt ein falsches „fast fertig“ zu zeigen. Prozente erst wieder, wenn
  30 Sekunden lang nichts Neues dazukam.
- **Inhalte nebenher:** Solange in Schritt 1 Namen warten, geht ein Viertel jedes Durchgangs an Schritt 2.
  Neue Dateien werden so früher auch im Text durchsuchbar; die Anzeige nennt „nebenher: … Inhalte gelesen,
  … warten“. Gilt für die Seite und den Hintergrund-Job.

## v1.0.0.30 — 2026-11-24

- **Prüfung nach dem Update schneller:** Sie hielt alle Einträge auf externen Speichern und in
  Gruppenordnern für verschoben und stellte sie nach jedem Update erneut in Schritt 1. Jetzt vergleicht
  sie dort den Pfad richtig (Einhängepunkt + Pfad im Speicher); nur wirklich verschobene, umbenannte oder
  gelöschte Einträge kommen nach.

## v1.0.0.29 — 2026-11-24

- **„Beste Treffer“: genaue Treffer zuerst.** Treffer, die das Suchwort so enthalten, wie es getippt wurde
  (oder eine längere Form: „Foreigner“ → „Foreigners“), stehen vor Treffern, die nur dieselbe Grundform
  haben („Foreign“). Geprüft werden Name, Titel und Pfad aller Treffer und der Inhalt der besten 300
  übrigen. Andere Sortierungen bleiben unverändert; wer nur das genaue Wort will, setzt es in
  Anführungszeichen.

## v1.0.0.28 — 2026-11-24

- **MiniMark öffnet innerhalb von Fundus** – in einem großen Fenster über der Trefferliste statt in einem
  eigenen Browser-Tab; funktioniert damit auch, wenn Nextcloud als Desktop-App installiert ist. Schließen
  mit × (oder Esc, solange der Fokus nicht in MiniMark liegt); bei ungespeicherten Änderungen fragt Fundus
  vorher („Weiter bearbeiten“ / „Ohne Speichern schließen“). Der Pfeil-Knopf in der Titelleiste verschiebt
  MiniMark in einen eigenen Browser-Tab; ⌘-/Strg-Klick auf den Treffer öffnet ihn wie bisher direkt dort.
  Suche, Filter und Trefferliste bleiben unverändert stehen. Auf schmalen Bildschirmen füllt das Fenster
  die ganze Fläche.
- Fundus erlaubt Nextcloud ausdrücklich, Inhalte vom eigenen Server in der Seite einzubetten.

## v1.0.0.27 — 2026-11-24

- **Schritt 1 endet wieder, Balken zeigt echten Fortschritt:** Ordner, die nicht im eigenen Speicher
  liegen (externe Speicher, Gruppenordner, Freigaben), stellten beim Erfassen ihren ganzen Inhalt erneut in
  die Warteschlange – auch Dateien, die schon erfasst waren. Jede Datei wurde so einmal pro Ordnerebene
  darüber wieder bearbeitet; die Warteschlange füllte sich laufend nach und der Balken klebte rechts.
  Jetzt kommt beim Durchgehen eines Ordners nur noch nach, was noch nicht im Index ist; nur ein
  verschobener oder umbenannter Ordner stellt seinen ganzen Inhalt neu ein (neue Pfade).

## v1.0.0.26 — 2026-11-24

- **× zum Leeren auch bei Tag, Von und Bis** – wie beim Ordner: erscheint, sobald etwas im Feld steht,
  leert es und sucht neu. Bei den Datumsfeldern sitzt es rechts neben dem Kalender-Symbol.
- Fehler behoben: Das × im Ordnerfeld war auch bei leerem Feld zu sehen (die Darstellung der Knöpfe
  überdeckte das Ausblenden). Gilt jetzt für alle kleinen Knöpfe.

## v1.0.0.25 — 2026-11-24

- **Ruhiger Upload-Zähler:** Statt der zuckenden Statuszeile von lftp zeigt `update_fundus.sh` beim
  Hochladen eine Zeile „übertrage 120 / 275 Dateien …“, die mitzählt. Fehlermeldungen von lftp erscheinen
  weiterhin in einer eigenen Zeile.

## v1.0.0.24 — 2026-11-24

- **Upload-Fehler behoben:** `update_fundus.sh` brach mit „put: invalid option -- 'o'“ ab – die Fertig-Marke
  wurde mit einer Schreibweise hochgeladen, die lftp nicht kennt. Sie wird jetzt wie alle anderen Dateien
  übertragen. Enthält alles aus v1.0.0.23 (englische Wortformen).

## v1.0.0.23 — 2026-11-24

- **Englische Wortformen:** Neben den deutschen werden jetzt auch englische Wortformen zusammengeführt
  („invoices“ findet „invoice“, „running“ findet „run“). Jedes Wort steht unter seiner deutschen und
  seiner englischen Grundform im Index; Wörter mit ä/ö/ü/ß gelten nur als deutsch.
- **Einmaliges Neueinlesen:** Das Indexformat hat sich geändert (Version 2), deshalb liest Fundus nach dem
  Update alle Dateien einmal neu ein. Die Suche läuft währenddessen weiter.
- Statusanzeigen nennen die englischen Wortformen: `install_fundus.sh`, `update_fundus.sh`, Statuszeile
  („Wortformen: Deutsch + Englisch“), `occ fundus:status` („English word forms“).

## v1.0.0.22 — 2026-11-24

- **Upload robuster:** Bricht die Übertragung ab, versucht `update_fundus.sh` es einmal von vorn. Als
  letzte Datei kommt eine Fertig-Marke mit; `install_fundus.sh` installiert nur, wenn sie da ist und zur
  Version passt – eine zu früh gestartete Installation kann einen halb hochgeladenen Ordner nicht mehr
  übernehmen (und löschen).

## v1.0.0.21 — 2026-11-24

- **Fortschrittsbalken:** Kamen nach einem abgeschlossenen Schritt neue Dateien hinzu (z. B. Schritt 1 lief
  wieder an, während Schritt 2 schon las), zählte der Balken gegen die alte Gesamtzahl und klebte am rechten
  Rand. Jetzt beginnt die Zählung für die neuen Dateien von vorn; kommen während eines Schritts Dateien
  dazu, wächst die Gesamtzahl und der Balken rückt entsprechend zurück.

## v1.0.0.20 — 2026-11-24

- **Sortierung in beide Richtungen:** „Beste Treffer“, „Neueste zuerst“, „Älteste zuerst“, „Name A–Z“,
  „Name Z–A“. Ohne Suchwort kommen die Einträge gleich in dieser Reihenfolge aus der Datenbank – „Älteste
  zuerst“ beginnt also wirklich mit den ältesten.

## v1.0.0.19 — 2026-11-24

- Liste „Art“ alphabetisch (in der Sprache der Oberfläche), „Alle“ bleibt oben.

## v1.0.0.18 — 2026-11-24

- **Treffer je Art:** Während einer Suche zeigt die Liste „Art“ hinter jedem Eintrag die Zahl der Treffer
  („Alle (10)“, „Ordner (1)“, „Musik & Audio (9)“ …) – mit allen übrigen Filtern (Ordner, Tag, Zeitraum).
  So sieht man vor dem Umschalten, wo etwas zu finden ist. Ohne Suchwort stehen keine Zahlen.
- Trefferzähler über der Liste fett und mit Tausenderpunkt; ohne Suchwort heißt es „… zuletzt geänderte
  Einträge“ (vorher „Dateien“, obwohl auch Ordner dabei sein können).

## v1.0.0.17 — 2026-11-24

- **Phrasensuche:** Text in Anführungszeichen (`"We live here"`, auch „…“ oder »…«) findet nur Dateien,
  in denen genau diese Wörter in dieser Reihenfolge direkt hintereinander stehen – egal ob dazwischen ein
  Leerzeichen, ein Satzzeichen oder ein Zeilenumbruch steht; Groß-/Kleinschreibung zählt nicht. Geprüft
  werden Name, Ordnerpfad, Titel und gelesener Text. Phrasen lassen sich mit normalen Wörtern und
  Platzhaltern kombinieren (`"rech* für" hangar`), auch mit „Nur Dateinamen“. Der Textausschnitt zeigt die
  Stelle der Phrase, die ganze Phrase wird markiert. Phrasen-Treffer stehen vorn.

## v1.0.0.16 — 2026-11-24

- **Ordner sind suchbar:** Fundus nimmt jetzt auch Ordner (mit Namen und übergeordneten Ordnern) in den
  Index auf. Ein Klick auf einen Ordner-Treffer öffnet ihn in „Dateien“. Beim ersten Start dieser Version
  werden die Ordner einmal nachgetragen.
- **Neue Arten im Filter:** „Ordner“, „Nur Dateinamen“ (Treffer nur, wenn alle Suchwörter im Dateinamen
  stehen – der Inhalt zählt nicht), „Videos“, „Musik & Audio“. Leeres Suchfeld + Art = die zuletzt
  geänderten Einträge dieser Art.
- **Platzhalter in der Suche:** `*` = beliebige Zeichen, `?` = ein Zeichen. Nur Buchstaben/Ziffern (z. B.
  `rech*`, `m?ller`, `*karte*`) suchen in Wörtern von Namen und Inhalten; mit Punkt, Unterstrich usw.
  (z. B. `IMG_*.jpg`, `*.pdf`) im ganzen Datei- oder Ordnernamen. Kombinierbar mit normalen Wörtern.
  Treffer werden auch hier markiert; Hinweis als Tooltip am Suchfeld.
- Gelöschte Ordner verschwinden sofort aus dem Index.

## v1.0.0.15 — 2026-11-24

- **Speichern der Ausnahmen schnell:** Bisher wurden nach dem Speichern zusätzlich ALLE Dateien des
  Benutzers neu vorgemerkt – bei großen Speichern eine sehr große Datenbank-Anweisung, die sich außerdem mit
  dem gleichzeitig laufenden Einlesen um dieselbe Tabelle stritt. Jetzt nur noch, wenn ein Muster
  **entfernt** wurde (nur dann können Dateien wieder hinzukommen).
- **Anzeige beim Aufräumen:** „Räume auf: 5.000 von 17.617 Einträgen geprüft, 400 entfernt …“ – in Schritten
  zu je 5.000 Einträgen; am Ende „Ausnahmen gespeichert: … geprüft, … entfernt.“
- Während des Speicherns pausiert das Einlesen der Seite, damit beide nicht gleichzeitig in dieselben
  Tabellen schreiben.

## v1.0.0.14 — 2026-11-24

- **Aufräumen nach dem Speichern der Ausnahmen viel schneller:** Bisher wurde jeder ausgenommene Eintrag
  einzeln gelöscht (drei Datenbankbefehle je Datei – bei Tausenden `.DS_Store` sehr langsam). Jetzt: eine
  Abfrage liest die Einträge seitenweise, die Treffer werden gesammelt mit wenigen Löschbefehlen entfernt
  (500 je Befehl). Gilt auch für das einmalige Aufräumen nach dem Update und für gelöschte Dateien beim
  Namen-Erfassen.

## v1.0.0.13 — 2026-11-24

- **Spinner, solange Fundus arbeitet:** im Ausnahmen-Dialog beim Laden der Liste und beim Speichern und
  Aufräumen (Liste und Knöpfe ruhen solange, × und Abbrechen bleiben bedienbar) – und ebenso im
  Fortschrittsfeld beim Vormerken und Einlesen; bei „Fertig“ und bei Fehlern verschwindet er.

## v1.0.0.12 — 2026-11-24

- **Ausnahmen-Dialog lag sichtbar unten auf der Seite** und ließ sich nicht schließen: Nextclouds eigene
  Gestaltung zeigt Dialoge auch im geschlossenen Zustand an. Jetzt ist er zu, bis man „Ausnahmen …“ drückt,
  erscheint dann mittig über abgedunkelter Seite und schließt mit ×, Esc oder Abbrechen.
- Kommentare in der Standard-Ausnahmeliste auf Deutsch.

## v1.0.0.11 — 2026-11-24

- **Ausnahmen wirken auch auf alte Einträge:** Dateien, die schon vor 1.0.0.10 im Index standen (z. B.
  `.DS_Store`), wurden nur entfernt, wenn man die Ausnahmeliste speicherte. Jetzt räumt Fundus beim nächsten
  Einlesen einmal für alle Benutzer auf (und wieder, falls sich die Vorgaben ändern), und die Suche zeigt
  ausgenommene Dateien ohnehin nie mehr an.

## v1.0.0.10 — 2026-11-24

- **Ausnahmen:** Knopf „Ausnahmen …“ unten auf der Seite. Eine Liste von Mustern bestimmt, welche Dateien
  und Ordner nicht eingelesen werden. Vorgabe: versteckte Dateien und Ordner (`.DS_Store`, `._Name`,
  `.git`, `.~lock…#`), Office-Sperr- und Temporärdateien (`~$*`, `~*.tmp`, `*.tmp`), `Thumbs.db`,
  `desktop.ini`, `Icon?`, unfertige Downloads (`*.part`, `*.crdownload`). `*` = beliebige Zeichen,
  `?` = ein Zeichen, `#` = Kommentar; ein Muster gilt für Datei- und Ordnernamen, mit `/` für einen Pfadteil.
  Speichern entfernt passende Einträge sofort aus dem Index; was nicht mehr ausgenommen ist, wird eingelesen.
  Die Liste gilt je Benutzer für seine eigenen Dateien.
- Ausgenommene Dateien werden gar nicht erst vorgemerkt; wird eine Datei in einen ausgenommenen Namen
  umbenannt, verschwindet sie aus dem Index.
- **Fortschritt:** zeigt immer die Gesamtzahl im Index und wie viele davon schon mit Inhalt gelesen sind.
- Unveränderte Dateien werden beim erneuten Vormerken im ersten Schritt sofort übersprungen (kein erneutes
  Lesen des Inhalts).

## v1.0.0.9 — 2026-11-24

- **Namen erfassen viel schneller:** Statt jede Datei einzeln über das Dateisystem von Nextcloud zu
  öffnen (ca. 0,5 s je Datei), liest Fundus Name, Ordner, Größe und Datum für bis zu 500 Dateien auf einmal
  direkt aus Nextclouds Dateiliste und speichert sie in einem Zug. Ordner und Dateien auf externen
  Speichern, Gruppenordnern und Freigaben gehen weiter den langsameren Weg.
- Neue Suchwörter werden gesammelt in die Datenbank geschrieben statt einzeln (schneller auch beim Lesen
  der Inhalte).

## v1.0.0.8 — 2026-11-24

- Feld „Ordner“: zeigt „Alle Ordner“, solange nichts eingetragen ist. Neben der Eingabe von Hand
  öffnet der Ordner-Knopf die Ordnerauswahl von Nextcloud; „×“ im Feld stellt wieder auf alle Ordner.

## v1.0.0.7 — 2026-11-24

- **Einlesen in zwei Schritten:** Zuerst werden von allen wartenden Dateien nur Name und Ordner erfasst
  (einige Tausend pro Minute) – damit ist alles schnell über den Namen auffindbar. Danach werden die
  Inhalte gelesen, **neueste Dateien zuerst**. Noch nicht gelesene Dateien tragen „Inhalt folgt“.
- **Fortschritt verständlicher:** „Schritt 1 von 2 – Namen erfassen: X von Y“ bzw. „Schritt 2 von 2 –
  Inhalte lesen …“, darunter die Datei, die gerade gelesen wird, und die Zahl im Index. Ein Satz erklärt,
  was Fundus einliest.
- **Umfang:** Fundus liest jetzt alle Dateien ein, die man in Nextcloud öffnen kann – neben den eigenen
  auch externe Speicher, Gruppenordner und Freigaben (bisher nur der eigene Speicher). Beim ersten Start
  dieser Version werden diese einmal vorgemerkt.
- Fotos: für die EXIF-Daten wird nur der Anfang der Datei gelesen (512 KB) statt der ganzen Datei.
- Feld „Ordner“: Platzhalter „z. B. /Dokumente“ (vorher „/Fundus“ – sah aus wie eine Einschränkung, war aber
  nur ein Beispiel; leer = alle Ordner).

## v1.0.0.6 — 2026-11-24

- **Keine Lücke mehr beim Update:** Das Installationsskript holt nach, was in den Sekunden passierte,
  in denen Fundus aus war – Dateien, die in dieser Zeit geschrieben wurden, kommen in die Warteschlange;
  Index-Einträge, deren Datei inzwischen gelöscht, verschoben oder umbenannt wurde, werden bereinigt.
- `occ fundus:scan` kann das auch von Hand: `--since=<Unix-Zeit>` (nur seitdem geschriebene Dateien)
  und `--check` (Index gegen die Dateiliste von Nextcloud prüfen).

## v1.0.0.5 — 2026-11-24

- **Fortschrittsanzeige beim Einlesen:** Unter der Suche erscheint ein Balken mit „Lese Dateien ein:
  X von Y · Z im Index“. Die Seite liest dabei selbst ein (je Anfrage ca. 12 s), statt nur auf den
  Cron zu warten; läuft gerade der Hintergrundjob, zeigt sie dessen Fortschritt. Am Ende „Fertig: …“,
  Fehler stehen rot mit Grund.
- Startet von selbst, wenn beim Öffnen Dateien warten oder der Index noch leer ist (erster Start:
  alle Dateien werden vorgemerkt).
- „Meine Dateien neu einlesen“ zeigt „Merke vor …“ und dann den Fortschritt; der Knopf ist währenddessen
  gesperrt und beschriftet.
- **Vormerken viel schneller:** alle Dateien eines Benutzers mit einer einzigen Datenbank-Anweisung statt
  einer je Datei (bisher konnte das bei vielen Dateien Minuten dauern – der Knopf blieb so lange grau).
- Nur ein Einleser gleichzeitig (Cron, occ oder Seite) – keine doppelte Arbeit.

## v1.0.0.4 — 2026-11-24

- Installationsskript zeigt, was es tut: Quelle, Ziel, Version (alt → neu), ob die PHP-Bibliotheken
  dabei sind, dann die Schritte 1/4 bis 4/4 mit ✓/✗, die von Nextcloud gemeldete Version und die Dauer.

## v1.0.0.3 — 2026-11-24

- Installation auf dem Server direkt aus dem Upload:
  `bash /home/BENUTZER/Downloads/fundus/tools/install_fundus.sh` – das Skript muss nicht mehr nach
  extra-apps kopiert werden.

## v1.0.0.2 — 2026-11-24

- **Neues Build-Skript** `tools/update_fundus.sh` nach dem Muster von MiniMarks update_electron.sh:
  `SFTP_PASS='…' ./tools/update_fundus.sh ~/Downloads/fundus_v1_0_0_2.zip` aus `~/Electron/Fundus`.
  Prüft die Versionen, aktualisiert das Projekt, holt die PHP-Bibliotheken, lädt per SFTP hoch und
  prüft das Ergebnis auf dem Server; Meldung am Ende per Mitteilung und Push.
- Skripte liegen jetzt in `tools/` (vorher `deploy/`); `build_fundus.sh` und `command_lines.txt` entfallen.

## v1.0.0.1 — 2026-11-24

- **MiniMark eingebunden** (MiniMark 1.3.8.4): Ein Klick auf eine Markdown-Datei in den
  Suchergebnissen öffnet sie in MiniMark – immer im selben Browser-Tab, jede Datei als eigener
  MiniMark-Tab. Sichern schreibt direkt zurück nach Nextcloud; wurde die Datei dort inzwischen
  geändert, fragt MiniMark vorher nach.
- INSTALL.md und SESSION.md liegen jetzt im Paketstamm (wie bei MiniMark).

## v1.0.0.0 — 2026-11-24

Erste Version (Ausbaustufe 1: Grundgerüst und Suche).

- **Einlesen im Hintergrund:** Neue, geänderte, verschobene und gelöschte Dateien werden
  vorgemerkt und alle 5 Minuten per Nextcloud-Cron eingelesen (je Lauf höchstens 4 Minuten).
  Uploads werden dadurch nicht langsamer.
- **Erster Lauf:** Nach der Installation werden automatisch alle Dateien aller Benutzer
  vorgemerkt. Ebenso, wenn sich das Index-Format ändert (z. B. Stemmer nachträglich installiert).
- **Lesbare Formate:** PDF (smalot/pdfparser), DOCX/XLSX/PPTX, ODT/ODS/ODP, Markdown (mit
  Kopfdaten title/tags), TXT/CSV/JSON/XML, HTML, E-Mail (.eml, auch mehrteilig), Fotos (EXIF:
  Datum, Kamera, GPS). Alle anderen Dateien sind über Namen und Ordner auffindbar.
- **Suche:** Alle Wörter müssen vorkommen; deutsche Wortformen werden zusammengeführt
  („Rechnungen“ findet „Rechnung“); Treffer erscheinen schon beim Tippen. Titel, Tags und
  Dateiname zählen mehr als Fließtext.
- **Filter:** Art, Ordner, Tag, Zeitraum; Sortierung nach Treffergüte, Datum oder Name.
- **Pro Benutzer:** Jeder findet nur, was er öffnen darf; geteilte Dateien erscheinen beim
  Empfänger mit „geteilt von …“.
- **Ordner /Fundus** wird beim ersten Öffnen der App angelegt.
- **Nextcloud-Suchleiste:** Fundus liefert Treffer als eigene Gruppe „Fundus (Dateiinhalte)“.
- **occ-Befehle:** `fundus:status`, `fundus:index`, `fundus:scan`.
- **Schutz vor Endlosschleifen:** Eine Datei, die dreimal beim Einlesen abbricht (z. B. zu wenig
  Speicher), wird nur noch über den Namen indiziert.
- **Deploy-Skripte** nach dem Muster des insta360viewers (`deploy/`).
