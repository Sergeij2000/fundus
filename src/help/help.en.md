# Fundus – Help

Fundus finds everything in your Nextcloud: documents, photos, music, notes and, if you like, your e-mails too. It searches not only the names but also the contents. Your files stay where they are.

## Setting up Fundus {#fh-setup}

From the app store to the first search. The **administrator** does steps 1 to 5 once. From step 6 on, **every user** sets up their own Fundus. If everything is set up already, go on with [First look](#fh-what).

### Step 1: Install Fundus

In Nextcloud, click your profile picture at the top right → **Apps**, search for “Fundus” and choose **Download and enable**. The Fundus icon then appears in the bar at the top.

Fundus works at once and needs no other programs.

### Step 2: The first start

When you open Fundus for the first time, the list is still empty. Fundus reads all files with Nextcloud’s next background run: first the names, then the contents, newest first. You don’t have to start anything and can close the window. Files added later are found by their name at once, also those synchronised from a computer. Their contents follow with the next background run.

![Fundus right after the installation](setup-start 75%)

> **Nothing happens?** Nextcloud’s background jobs should be set to **Cron** (Administration → Basic settings). With “AJAX”, Fundus only goes on working while someone uses Nextcloud in the browser.

### Step 3: Choose and adapt the templates for the filing binders (optional) {#fh-setup-template}

Fundus files documents into binders, for example “1 Finance & banking” or “4 Work & taxes”. It comes with templates for this. **Private person** and **Company** are there for all users at once. Every user chooses one in [step 6](#fh-setup-filing).

So there is nothing you have to do here. There are five more templates for schools and universities, and you can make your own. All of it is under Administration → **Fundus**.

**Offer templates** decides which templates the users can choose from:

![Offer templates](setup-templates 60%)

- A tick at **Offered** makes the template visible to users.
- **For whom** limits it to groups of Nextcloud’s user management. Without a group it is there for all users. Someone in several groups sees the templates of all of them.
- The choice below decides which template users find who have not chosen one yet.

**Change a template** shows the template you choose there:

![Change a template](setup-template-done 60%)

- You can change names, tabs and rules. Every change is saved at once.
- **New template …** makes one of your own, empty or as a copy of another. Users only see it once you tick it above.
- The built-in binder names and search words follow the user’s language, English or German. So a German account finds German documents. What you enter yourself goes to all as you write it. Binders already taken over stay as they are.
- **Back to the original …** below the list undoes your changes to a built-in template. You can save the template as a file first.
- When an update brings a new version of a built-in template, your changed one stays. A note above the list then has the button **Take the new version …**.
- You can rename and delete your own templates below the list.

Binders that users have already created stay as they are.

**Document filing** holds for all users and all templates: where Fundus looks for words, which folders it never files and which mail addresses are your own.

### Step 4: Set up text recognition and video stills {#fh-setup-ocr}

Fundus works without this step too. It adds two things:

| Files | Without | With |
|---|---|---|
| Scanned PDFs | found by their name only | found by their content too |
| Videos | an icon in the list | a still picture in the list |

The app store must not install programs on your server. So Fundus shows you a ready-made command on the same administration page, under **Collecting**:

![The command on the administration page, here for a regular installation](setup-ocr 65%)

Fundus recognises how your Nextcloud is installed and puts in the right paths by itself. So your command probably looks different from the one in the picture.

**Nextcloud as a snap:**

![The command for Nextcloud as a snap](setup-ocr-snap 65%)

**Nextcloud in Docker, All-in-One (AIO) included:**

![The command for Nextcloud in Docker](setup-ocr-docker 65%)

> **Important:** Always copy the command from your own administration page, not from this help. Only there the paths are right.

This is how you do it:

1. Click **Copy**.
2. Open a terminal on the server, paste the command and press Enter. With Docker and AIO on the server itself, not in the container.
3. Wait until “Nextcloud knows the service now” appears. This takes a few minutes.
4. Reload the administration page and switch on **Text recognition for all users**.
5. Tick the **languages** that occur in your documents.

![Text recognition is switched on](setup-ocr-on 65%)

> **Never done anything like this?** The [quick start](https://github.com/Sergeij2000/fundus/blob/main/docs/QUICKSTART.md#ocr) on the internet explains every single step, also how to connect to the server. A test scan to try it out is included.

> **Not Debian or Ubuntu?** The first part of the command (`apt …`) is made for these systems. On others, install the programs it names with the package manager of your system and then run everything after the first `&&`.

> **A rented Nextcloud?** For this step you must be able to sign in to the computer itself that Nextcloud runs on. With a rented Nextcloud this is usually not possible. Everything else in Fundus works all the same.

### Step 5: Allow e-mail and internet services {#fh-setup-allow}

Everything is switched off at first. Fundus makes no connection to the outside until you allow it.

- **Allow e-mail accounts (IMAP)**, under **Collecting**: users may add their mailboxes to the search.
- **Allow internet services**, under **Service and storage**: place names for photos and album covers for music.

![Internet services](setup-services 55%)

In the section **AI** you can keep a connection to an AI, on the internet or in your own network. It is meant for later functions. At present Fundus sends no documents to the AI; only **Check the connection** asks a short question.

### Step 6: Create your own filing binders {#fh-setup-filing}

From here on every user sets up their own. The filing is still **experimental** and therefore switched off at first. Switch it on at profile picture → **Settings** → **Fundus** (under “Personal”) → **Filing (experimental)** → **switch on**. For those who have filing binders already it is on.

Once Fundus has read all files and there are no filing binders yet, a hint above the list of results reminds you:

![The hint at the proposals](setup-offer 50%)

- **Look at the proposals …** opens the personal settings with the proposals right away. Nothing is created until you take them over.
- **Do not show again** hides the hint on all devices. You can still set up the filing at any time.

Without the hint: profile picture → **Settings** → **Fundus** (under “Personal”). In the Fundus app, the gear :icon-gear: → **Settings in Nextcloud** takes you there.

As long as you have no filing binders, the **Proposals** are open right away, on a blue ground. They show the binders of the template. The number behind each name tells how many of your documents would go there:

![Proposal for the filing](setup-proposal 60%)

At **Template**, choose where the proposals come from, for example **Private person** or **Company**. You see those the administrator offers to you. The matching binders appear at once. Fundus remembers the choice for this account, so a private account can have another template than the company’s. You can change it at any time; binders you have created stay as they are.

With templates like **Company**, you also enter your own mail addresses. They tell Fundus which invoices and offers come from you:

![The template Company with its own mail addresses](setup-proposal-company 60%)

What is ticked is taken over. The button at the very bottom tells how many binders that is, for example **Take over 10 binders**:

![Take over](setup-proposal-take 60%)

At first only binders with documents are ticked. After taking over you see **My filing**, and the new binders light up for a moment:

![The finished filing](setup-filing-done 55%)

At the top you switch between **My filing** and **Proposals**. What you changed in the proposals stays until you take them over, cancel or leave the page. Binders you already have are gathered in one line of the proposals; new ones are marked **new**.

The template **Private person** has seven binders, as on a shelf: 1 Finance & banking, 2 Insurance & pensions, 3 Home & everyday life, 4 Work & taxes, 5 Personal, health & family, 6 Purchases & warranties, 7 Emergencies. The numbers keep them in this order. Photos and clips come with them. Powers of attorney and the living will are in binder 5 and in binder 7, yet there is only one file.

**To build your filing completely anew:** open **Proposals** and tick **Replace my present filing with this proposal**. You see the new filing with its numbers and can still change it. Only **Replace filing …** removes the present binders and makes the new ones. Fundus asks first and offers to save the present filing as a file. That file holds binders, tabs and rules, but not what you filed by hand. Your documents stay where they are, and the private area stays untouched.

Create a binder of your own with **New filing binder**. Under **Rules** there are two rows:

- **Comes in:** the lines by which documents come here, see [below](#fh-rule-lines). If it says “Takes every document of this kind, whoever it is from”, every invoice, for example, lies in this tab. The × behind it takes that away.
- **Sorted by:** the levels inside the binder, for example recipient, doctor and year. Make levels of your own there with **A level of your own …**, see [below](#fh-levels). Tap a level to see its names or words, add some or take them away. Fundus reads the **recipient** from the address by itself. People stand in the filing as “Example, Max”, as **senders**, too: so all given names of a family are together. “Max Example” and “Example, Max” are the same person. Names that stand in the text only do not count as recipients. What you enter at the level **Recipient** is also found in the file name or title and as the patient: a finding about Erika goes to Erika, even if it is addressed to a practice. Tabs with account numbers name the holder when the statements are addressed to somebody else.

![The rules of a filing binder](binder-rules 70%)

What is seldom needed is behind **More**, for example the tick **Photos and videos** for a binder with your pictures.

### Levels of your own: name, word or number {#fh-levels}

Under **Rules**, at **Sorted by**, tap **+ Level** and then **A level of your own …**. Give it a name and choose what it is:

- **a name:** people or companies, for example for “Property management”. Choose them from the list of known names or enter a new one. “Max Example” and “Example, Max” are the same. A name counts when it sent the document or got it, not when the text only mentions it, for example in a booking.
- **a word:** for “Kind of insurance”, say, the words liability, household and pension. Fundus looks for them in the whole text, and each gets a tab.
- **a number:** you say what stands before it, for example “Customer number”. Each number gets a tab.

**One person, two spellings?** When “Example, Erika” and “Example, Erika Maria Louise” stand there as two tabs, tap the level under **Sorted by**, for example **Recipient**:

1. Choose “Example, Erika” from the list. That is what the tab will be called.
2. Tap **+ Alias …** in her line and choose “Example, Erika Maria Louise”. Her documents now lie in the tab “Example, Erika”, too.

There are aliases at every level something is entered at, your own ones as well:

- **Sender, doctor, bank:** Tap the level. It lists the names Fundus knows already, each with **+ Alias …**. Tap it, choose the other spelling, done. “Sample Utilities” and “Sample Energy”, for example, then lie in one tab.
- **Account and kind of document:** just the same.
- **Words:** “Liability” with the alias “Haftpflicht”. Both lie in the tab “Liability”.
- **Numbers:** Every number has its tab by itself. To keep two accounts together, enter a name at **Account**, for example “Household”, and give it both account numbers as aliases.

**Senders misread from a scan** are filed with the right one by themselves, for example “Samp1e Music School” with “Sample Music School”. For that the spelling has to be almost the same, and an IBAN, phone number, tax number or web address on the documents of both has to be the same as well. The properties of the document give the reason. To keep two names apart, enter both at **Sender**.

Entries and aliases hold everywhere: in all filing binders and in the [rules](#fh-rule-lines). The × at the alias separates the two again. Fundus asks before removing, for that holds in all filing binders, too. Instead of single aliases you can enter “Example, Erika*”. The star stands for any further given names and takes “Example, Erika and Max” along, too. The list of names then only shows those none of your entries holds. The tab is called “Example, Erika”.

You can change later whether a level is a name or a word: tap the level. Levels from versions before 1.3.6.39 are words. A level without names or words does nothing; the rules say so. Levels of your own also come into being [when you file](#fh-place-order).

### Rules with “and” and “or” {#fh-rule-lines}

At **Comes in**, **one** line is enough to bring a document here. Within a line **everything** has to hold. If the same name stands on your documents in two spellings, tap **+ Alias …** behind it and choose the other one: one line is then enough for both. The alias holds everywhere else, too.

1. **+ Rule …** or **+ or …** begins a new line. First choose what you go by: **Recipient**, **Sender**, **Doctor**, a level of your own with names, **Word in the text** or **Folder**. A **folder** alone in its line goes first: all documents in it lie here, and in no other tab that would take them by another rule. Only what you file elsewhere by hand goes before that.
2. For names the list of those known appears at once, the most frequent first. Tap one, or type a few letters to shorten the list. **Enter** takes exactly what you typed. The order of given and family name does not matter.
3. **+ and …** in a line adds another condition.
4. The × takes an entry away; with the last one the line is gone. At the right you see how many documents the line finds.

An example for the tab “Garden Road”: *Recipient Example, Erika* and *Word Garden Road*, or *Recipient Northern Light Ltd*. So Erika's letters that name the street are there, and all letters to the company as well.

- **Recipient** is whom Fundus read as the recipient on the document. A line with a recipient or a name of your own level holds whatever the binders above ask for.
- **Tabs below a binder with a rule** take in only what fits both. Remove the tick at **Narrowed** and only the tab's own rule counts. What a tab took in by itself it keeps, also when you move it, merge something with the binder above it or enter a rule there.
- **A word beside such a name** may stand anywhere in the text. Otherwise the word has to stand in the name, the title or at the beginning. If it stands in the text only, it needs a second sign, such as another word from here. An expression of several words that you type yourself is enough; line ends and blanks from a PDF do no harm.
- **A minus** before a word means “without”, for example “-reminder” at **+ and …**.

> **Tip:** Wait with this step until Fundus has read all files. Otherwise binders are missing whose documents it doesn’t know yet. You can add them at any time with **Proposals**.

### Step 7: Choose folders for text recognition {#fh-setup-myocr}

This section is only there if the administrator has set up text recognition (step 4). It is then switched on for all your folders. If you only want certain folders, enter them at **Recognise in these folders**:

![Text recognition for certain folders](setup-my-ocr 55%)

### Step 8: Add a mailbox {#fh-setup-mail}

This section is only there if the administrator has allowed e-mail accounts (step 5).

1. Under **E-mail accounts**, click **Add account**.
2. Enter the IMAP server, user name and password. Your mail provider tells you the name of the server.
3. Click **Fetch folder list**. If it is confirmed in green, everything is right.
4. Click **Save**.

![Adding an e-mail account](setup-mail 45% right:2)

The mails stay on your mail server. Fundus only keeps what it needs for the search.

### Step 9: Switch on the private area (if you like) {#fh-setup-private}

Files from private folders only appear after a password of their own. Under **Private area**, click **Set password …**:

![Password for the private area](setup-private 45%)

Then choose the folders at **Private folders**. More about this under [Private area](#fh-private).

### Step 10: Put Fundus on your device as an app {#fh-install}

On the Fundus page in Nextcloud, click the gear :icon-gear: at the top left → **Open or install Fundus in the browser**:

![The settings on the Fundus page](setup-menu 38%)

Then add the page as an app:

- **iPhone and iPad:** Share → Add to Home Screen
- **Android:** Chrome’s menu → Install app
- **Chrome and Edge on a computer:** the install icon in the address bar
- **Safari on the Mac:** File → Add to Dock

Done. Just type a word at the top; Fundus searches names and contents.

## First look {#fh-what}

On a computer, and on an iPad held sideways, the list is on the left and the open document on the right.

![The Fundus app with numbers](overview 85%)

| No. | What it is | What for |
|---|---|---|
| 1 | Search field | type words, Fundus searches names and contents |
| 2 | Filter :icon-filter: | only mails, only PDFs, only this week … |
| 3 | Gear :icon-gear: | settings, help, sign out |
| 4 | Filing | your documents sorted by topic |
| 5 | List | without a search word: the newest first |
| 6 | Page arrows | one page on; hold: to the very start or end |
| 7 | Plus :icon-plus: | collect a note, web page, document or photos |
| 8 | Buttons | :icon-find: find in the text, :icon-star: favorite, :icon-tag: properties, :icon-edit: edit, :icon-full: hide the list, :icon-share: share |
| 9 | Document | here you read, look and listen |

The arrows on the left and right of a document lead to the previous and next entry of the list, whatever it is. To go through photos only, set the filter to photos. All arrows fade away after a few seconds. Move the mouse or tap the document and they are back. A click or tap on a free spot also hides them at once, the next one shows them again.

If you search for something new, the document on the right stays open. Click or tap inside it and the list scrolls to its card, if the new list of matches contains it.

On a phone you first see only the list. Tap an entry and it fills the screen. To go back, use the arrow at the top left or swipe from the left edge to the right.

> **Tip:** You can move the line between list and document. A double click on it brings back the normal layout.

## Searching {#fh-search}

Just type one or more words. Fundus finds what contains **all** of them. The places are marked yellow, in the list and in the open document.

![Search for “rechnung”](search 75%)

Fundus is not fussy:

- **bill** also finds “bills” and “billing”.
- **mueller** also finds “Müller”, **strasse** also “Straße”.
- **todo** also finds “to do”.
- Upper and lower case make no difference.

### Searching more precisely

These four are enough for almost everything:

| Input | Finds |
|---|---|
| `"electricity bill"` | exactly these words in this order |
| `bill -electricity` | bills in which “electricity” does **not** occur |
| `bill OR reminder` | either of the two |
| `invoice neumann` | Neumann’s invoices first, then everything else with both words |

> **Tip:** Type just a **?**. Fundus then shows every search input there is.

![All search inputs](search-table 42%)

### All search inputs

| Input | Effect |
|---|---|
| `"bill"` | only the whole word, not “bills” |
| `bil*` | any characters at this place |
| `m?ller` | exactly one character of any kind |
| `(bill OR reminder) electricity` | brackets hold together |
| `"bill * electricity"` | one or more words in between |
| `bill AROUND(5) electricity` | at most five words in between |
| `100..500` | a number from 100 to 500 |
| `intitle:invoice` | in the name or title |
| `intext:invoice` | only in the content |
| `inurl:scans` | in the name of the file or its folder |
| `folder:/Scans` | only in this folder |
| `filetype:pdf` | only this type, also `filetype:docx` or `filetype:ocr` |
| `after:2025` and `before:2025-06` | changed after or before this time |
| `type:invoice` | only this type of document |
| `from:neumann` | only from this sender |
| `binder:Vehicles` | only from this filing binder |

The German forms work too, for example `ODER`, `nach:` and `typ:`.

Fundus recognizes invoices, contracts, bank statements and the other document types in English and in German documents. You can search in both languages, too: `type:invoice` and `type:rechnung` find the same.

### Numbers, amounts and mail addresses

Type invoice numbers, amounts, dates and versions just as they are written: `2026-1187`, `549.00` or `04/11/2026`. A mail address finds exactly this address.

### What comes first

You choose the order in the filter. With **Best match**, Fundus learns: what you open often moves up. This knowledge stays on your server. Tap into the empty search field and your last searches appear. **Clear history** below them also deletes what was learned.

## Filtering {#fh-filter}

The filter narrows the list down. You can choose several kinds at once, plus a folder and the sorting.

![The filter](filter 34%)

Every button has three positions:

1. **Tap once:** show only this kind.
2. **Tap again:** hide this kind; the button is then crossed out.
3. **A third time:** off again.

![PDFs are hidden](filter-off 45%)

Some buttons open more choices. **E-mail** also offers “Not read”, **Music & audio** offers artist, album and title, **Period** offers today, this week and more. At “Last 24 h” you can tap the number and the unit to change them.

![Mails of the last 24 hours](filter-time 45%)

What applies right now is shown as small labels above the list. A × removes the filter:

![Active filters above the list](filter-pills 42%)

### Saving a filter

At the very bottom of the filter there are two buttons:

- **Save as …** stores the setting under a name. It then stands at the top of the filter, on all your devices.
- **Save as default** decides what the button **Reset** brings back.

![Saving a filter](filter-save 45%)

Three examples are already there: “Good Morning” shows the mails of the last 24 hours, “Mucke” only music, and “Favorite Clips” your favorite clips.

> **Good to know:** Without a default of your own, **Reset** shows everything again: all kinds, newest first. If you always want to hide e-mails, for example, switch them off in the filter and then tap **Save as default**.

> **Faster:** A long press on the filter button resets the filter at once. Your search word stays.

## Working with the list {#fh-list}

![An entry with numbers](card 55%)

| No. | What it is |
|---|---|
| 1 | the type of file; a small picture for photos, videos, music and clips |
| 2 | the star :icon-star: for favorites, a tap switches it |
| 3 | the title; with the number for invoices and the like |
| 4 | type and sender, file name, folder and date |
| 5 | a piece of the text, your search word is marked |

The gold frame shows what you opened last. An orange dot means: this mail has not been read yet.

### Deleting

**On a computer**, move the mouse to the top right of the entry. The box for [selecting](#fh-select) and the bin appear there:

![The bin under the mouse](card-buttons 45%)

After the bin :icon-trash: Fundus asks once more:

![Question before deleting](delete 45%)

**On a phone or tablet**, drag the entry to the left and tap the red bin :icon-trash::

![Drag to the left to delete](phone-delete 32%)

Deleted files are in Nextcloud’s bin and can be restored there. For a folder that is not empty, the question tells how many files are in it. What others share with you cannot be deleted here.

### Selecting cards {#fh-select}

Everything else works the same way on every device: select first, then tap in the bar at the bottom what should happen. That goes for one entry just as for many.

**On a phone or tablet**, press long on a card. After that a short tap is enough to select more cards or to drop them again. **On a computer**, move the mouse to the upper right corner of the card and click the box with a tick. A long press works with the mouse, too:

![Three entries selected](select 34%)

| Button | What it does |
|---|---|
| **File away** | puts everything into a filing binder and a tab |
| **Into the inbox** | only for filed documents: takes them out of the filing, see [Back into the inbox](#fh-filing-back) |
| **Properties** | changes tags, type, sender and subject, more about this under [Properties](#fh-props) |
| **Collect** | only with mails: makes a document of each one, more about this under [Collecting mails as documents](#fh-mail-clip) |
| **Favorite** | adds everything to the favorites or takes it out again |
| **Delete** | asks once for all of them, after that you have a few seconds for **Undo** |

- **Many at once:** draw your finger or the mouse over the circles. The circle at the upper left selects the whole list, up to 2,000 entries. A dash in it means that only some are selected so far. With all of them selected it clears them again, and you can start over.
- **Only what is in the list:** a card that leaves the current list, because you filed it or searched for something else, is no longer selected.
- **With the keyboard on a computer:** hold ⌘ or Ctrl and click to select single cards, hold Shift to select everything up to the card you click.
- **To end it:** with **Done** at the left end of the bar, on a computer also with Esc. Until then the circles stay, even with no card selected.

### More ways to do things

- **Reload:** pull the list down at its start.
- **Gather favorites:** tap **Favorites** in the filter. They then stand at the top, or the list shows only them.

## Viewing and editing {#fh-view}

### Photos and videos

Photos and videos always fill the available space, small ones too; their proportions stay. A double tap or double click shows a small photo in its original size, the next one large again. Any other photo it zooms in and out. The arrows or a swipe take you to the next entry, through the whole list. The arrows fade away after a few seconds; a tap on the picture brings them back. The :icon-info: shows when and where the photo was taken and with which camera. “Map” opens the place.

![A photo with its details](photo 65%)

To enlarge, spread two fingers, also on a trackpad. Fundus plays videos directly.

### PDFs

If you searched before, the PDF opens right at the first match. The arrows next to the search field jump to the next one.

![PDF at the match](pdf 65%)

- **Larger and smaller:** spread two fingers, double-tap, or ⌘ or Ctrl with the mouse wheel. On a Mac a double click does it, too. Only Chrome understands the double tap on the Magic Mouse or trackpad, with photos as well; Safari tells no page about it.
- **Copy text:** mark it with the mouse; on a phone or tablet, press long.
- **Offline:** the app keeps recently opened PDFs on the device.

### Notes and clips

A tap on the pen :icon-edit: opens the note for writing. The pen turns into a tick :icon-check:, which saves and ends the editing. You write in [MiniMark](#fh-minimark). On a computer, ⌘S or Ctrl+S saves too.

![Editing a note](note-edit 65%)

If you forget to save, Fundus asks before anything gets lost.

### Program code

Fundus shows program files in color, in about 190 languages. In the filter you find them under **Code**.

![Program code](code 65%)

### Word, Excel and PowerPoint

These files open in Nextcloud Office if it is set up on your server. Changes are saved there automatically. Fundus searches their text, also that of the old formats (`.doc`, `.xls`, `.ppt`) from Word 6 on. Files with a password are found by their name only.

### Searching in the document

The magnifier :icon-find: at the top searches only the open document. On a computer, ⌘F or Ctrl+F does the same.

## The filing {#fh-filing}

The filing sorts your documents by topic, like binders on a shelf. Nothing is moved: the files stay in their Nextcloud folders.

> **No filing to be seen?** It is still experimental and can be switched on and off in the personal settings of Fundus: **Filing (experimental)** → **switch on**. Switched off, everything that belongs to it is missing: **Filing ›**, **File away**, **File a folder** and the places on the cards. Your binders and rules stay stored. The binder [Private](#fh-private) appears on unlocking all the same.

> **No filing binders yet?** You create them once, quickest with Fundus’ proposals. A hint above the list of results takes you there; otherwise you find them in the personal settings under **Proposals**. How to do this is described under [Create your own filing binders](#fh-setup-filing). As long as there are none, the button **Filing ›** is missing. While the filing is worked out for the first time, the button is missing; it comes by itself.

**Filing ›** above the list opens it. The number tells how many documents are in a binder:

![The filing](filing 65%)

Tap a binder to go into it. The search field now searches only in there. The line above the list always shows in brackets how many documents are here:

![In a filing binder](filing-in 65%)

- **With a search term:** in the filing, the search only finds what lies in a binder or in the inbox. Everything else, such as music, you find outside the filing (arrow ←). The numbers then show only the matches, for each binder and tab. Binders and tabs without a match show again once you clear the search term.
- **Back:** the arrow ← goes one level up. Hold it to go to the very top.
- **Gold label on an entry:** it shows where the document is filed. A tap takes you there.
- **Tabs:** larger binders are divided, for example “Vehicles” into tabs of its own.
- **After changing a rule:** Fundus counts only the changed binder anew. This usually takes a moment. Until then there are dots instead of the numbers. Tabs and entries then appear by themselves.
- **Changed something in the settings?** The filing in the app follows by itself, about two seconds after your last entry. In another browser or on another device it does as soon as you return to the app there.
- **Still counting?** You can go on browsing. Until then Fundus shows the last state and brings it up to date as soon as the filing is worked out. After an update or a restart of the server, too, the last filing is there at once.
- **Inbox:** here is what Fundus could not place with certainty.

### File away: others like it come along {#fh-place}

You put **one** document in its place, Fundus looks for those like it and takes them along. Future ones go there by themselves.

1. Choose the card in the list (press it long, on a computer click its box) and tap **File away** at the bottom. You can choose several. On a computer a right-click in the open document works, too.
2. Go to the binder and tab it belongs to. If it does not exist yet, create it there with **New tab …**. **The same tabs as …** gives it the tabs of another one. This also works below a tab that made itself, for example “Estate” below the name of a recipient. What you file there lies only there and is not sorted by bank or year as well. Such a tab goes again by itself when it is empty and no tab of your own lies in it any more.
3. Tap **File here**.

![Filed, and others like it went along](place-done 80%)

Then you see what went along. A tap on a name shows how the document begins.

- **Does not belong:** the document stays where it was, and Fundus minds the difference from now on.
- **Belongs here:** takes in one of those Fundus was not sure about.
- **Undo:** takes the filing back as long as you have not filed anything else. Rules, names and aliases entered in the meantime stay. A new tab stays, too, if you have given it a rule or another name by then.
- **What tells them apart?** Fundus asks this when a document looks almost like those in another tab, for example with two flats in the same house. Tap what makes the difference.

Only what was in the same place goes along. What is already filed elsewhere stays there.

### Sorting further: tap words in the document {#fh-place-order}

A filing binder sorts itself inside, for example **Health › Recipient › Doctor › Year**. There is nothing to set up: when filing, simply tap the words in the document in the order it should be sorted by.

1. Choose the card in the list, tap **File away** and go to the binder. The text of the document is shown at the bottom.
2. Tap a word, such as the recipient's name. Part of a name is enough. With the mouse you can also mark it in the document beside the panel.
3. If Fundus does not know the word yet, it asks once: “What is …?” Tap a suggestion such as **Doctor**, or type a level of your own, for example “Flight school”, and choose whether it is [a name or a word](#fh-levels).

![A name Fundus does not know yet](place-ask 80%)

Dates, number plates, account numbers and numbers such as “Customer no.” need no question. The path grows at the top, and below it you see how things will be sorted:

![Recipient, doctor and year tapped](place-order 80%)

- **Changing the order:** tap a level, then **further up**, **further down** or **Remove**.
- **All other documents** in the binder are sorted by the same levels, future ones too.
- **“without Doctor”:** here lies what bears no name Fundus knows. Open a document, tap the name, then **Apply**. The other letters of this doctor follow.
- **Accounts:** Fundus takes an IBAN and the account number in it as the same account, so its statements lie in one tab.
- **Banks:** Fundus recognises the bank by the sender, by the IBAN, BIC or bank code, or by its name in the text, for IBANs from about 45 countries. If Fundus does not know a bank, tap its name in the document once and choose **Bank**. It then holds for all statements of that bank.
- **A scan without readable text:** tap the level and choose the name from the list.
- **Two spellings, two tabs?** Hold a tab in the filing, on a computer right-click it, and choose **Rename or put together …**.

If the document is in the right binder already, the button says **Apply**. Fundus then only changes how the binder is sorted.

### Why does it lie here? {#fh-place-why}

Fundus tells you. In the properties below **Filing**, and in the filing dialog below **Lies in**, you read what brought the document to its place, for example:

- “Insurance: “liability” in the file name or title”: a word from the rules of the binder fits.
- “Like a document you filed here”: Fundus learned it when you filed. Behind it stands what it recognised the document by.
- “You put it here”: that was your own decision.
- “Year 2026: from the date on the document”: this is where the year is from.

**Is it wrong?** Put the document in its right place with **File away**. If a word misleads again and again, take it out of the rules of the binder.

Fundus takes the year from the first of these it finds: the date in the file name, the date on the document (such as “Date:” or “updated:”), the date of the file. For photos, the date they were taken comes first.

### What Fundus recognises documents by {#fh-words}

Fundus reads recipient, sender and account by their place on the sheet first. A list of words helps beside that: behind “Account holder:”, for example, stands the name of the recipient. The properties then say “stands behind “Account holder””. Where “Recipient” or “Bill to” stands alone above an address, it is the recipient’s. On an invoice with bank details the account holder is not the recipient, and the bank is not the sender. What a bank sends is never an invoice.

Fundus tells the kind of a document by what the document says of itself: first its heading, then its own number (“Invoice no. 4711”), then its fields, last its title and file name. What only occurs in a sentence or a table does not count: a letter that mentions an invoice is none, and a payment order for three invoices is a payment order. A booking confirmation counts as a travel document only when it also has two words of a journey, such as arrival date and departure date. If there is nothing of it, the kind stays open.

Titles and additions belong to a name: “Prof. Dr. med. dent. Erika Sample”, “Dipl.-Ing. (FH) Max Sample”, “Max Graf von Sample”, “Max Sample jun.”, and those of other countries such as “Dott.ssa”, “MUDr.” or “mgr inż.”. A name never ends behind a title. “Dr. med. Erika Sample”, “Dr. Erika Sample” and “Erika Sample” are one person and share one tab with the fullest name, when the given name is known. To keep them apart, enter both. “Practice Dr. Sample” without a given name stays by itself, and “Max Sample jun.” is somebody else than “Max Sample”. Degrees behind the name (“MBA”) are left out. A couple stands under its family name: “Max Sample and Mrs Erika Sample” is called “Sample, Max and Erika”.

Fundus takes the whole name of a company, without its legal form: “Hotel ‘Golden Lion’ Ltd” is called “Hotel Golden Lion”, “Sample & Sons Ltd” is called “Sample & Sons”. Quotes, hyphens and capitals make no other company, nor does “and” instead of “&”. Fillers such as “International”, “Group” or “Distribution” end the name. All these words and the legal forms are listed in the document recognition. If you entered a company by its short name before, that entry goes on. To keep two companies apart whose names begin alike, enter the long name, too. The same goes for recipients; the properties show the name as it is printed on the paper.

An owners’ community is called by its street: “WEG Sample Street 18” is the recipient, even with “c/o” and the property manager below it. Invoices to it lie with the community’s statements of charges, not among your purchase receipts. For this the binder needs the word “WEG” or the community as its recipient, and its tab the document type “Statement of charges”.

A mail you sent to yourself that begins with a web address counts as a clip in the filing: it lies in the binder for clips, and words of other binders do not take it.

The words for it, for names of persons, subject, date and numbers stand in lists. The administrator sees and changes all of them in the administration settings of Fundus under **Document recognition**:

- **Look for a word** shows whether a word is in a list, and in which.
- **+ Word …** adds one of your own. A `*` at its beginning or end stands for any letters, so `*clinic*` fits “polyclinics”, too.
- **×** removes a word of your own and switches a built-in one off. The arrow switches it on again.
- **Show all** stands at long lists, for example the given names.
- **Take over** saves all changes together. Fundus then looks through all documents once in the background. With very many documents this takes hours.

Fundus does not take a fee note for an invoice? Then the administrator adds the words “fee note” under **Kind of document** at **Invoice**. One word of your own is always enough, and a search for “fee note” then prefers invoices. A rare given name is added under **Names of persons**.

**A kind of your own:** Under **Kind of document**, at the top, tap **+ Kind of document …** and type a name, for example “Prescription”. The name is its first word, more can be added. When one of them stands on the first page or in the file name, the document is of this kind. A kind of your own is renamed with the pencil and deleted with **×**; a built-in one is only switched off by **×**.

**Similar documents** shows by what Fundus tells, when you file a document, which others belong to it. Changes there hold at once.

Some lists assign one thing to another, for example **Banks with another name**. There you write “Old bank = New bank”.

### PDFs with a damaged text {#fh-place-broken}

Some PDFs look right but hold a wrong text inside. This happens with bank statements, for example. Fundus checks every PDF when it reads it and tries to save the text. If that fails, text recognition reads the pages anew, provided the administrator has set it up. The file itself stays as it is.

Until then Fundus does not file such a PDF by its content, only by its name, folder and sender. The filing dialog and the properties point this out.

### Marking it yourself, filing by year {#fh-place-mark}

Fundus finds out by itself which documents go along. If it gets that wrong, tap **Mark it yourself …** after filing and then the words all of them have in common. You can also stroke over them. A second tap takes the mark away. Just above you see how many documents match.

![Yellow must be on it, blue is the year](place-mark 80%)

- **Yellow** must be on every document, at about the same place. A report with the same words spread over the text is not one of them.
- **Blue** is a year. Fundus reads the year at this spot on every document and files it in the tab of that year. Missing tabs are made by themselves. If there is no year at that spot, the document stays in the tab above.
- If it has to be exactly this year, tap it once more. The number then turns yellow.

**A document is in the wrong year?** Choose its card in the list and tap **File away** at the bottom. Fundus begins where it lies. Tap the right year, then **Apply**. You need not tap anything else: Fundus finds the documents of the same kind itself and files them by the year at this spot, too.

**Out of a search:** what you searched for is marked already when you file. The × takes it away. A joined search becomes the rule as a whole:

`"Sample Bank" AND "Anna Example" AND ("statement" OR "securities statement")`

File one of its results, and both kinds of statements go to the same place, future ones too. You can write the same text in the personal settings, at the binder under **Rules** at **Comes in**, see [Rules](#fh-rule-lines). A minus in front means “without”.

> Fundus compares the text of a document, about the first two pages. A scan therefore needs [text recognition](#fh-ocr). Photos and videos are filed one by one.

### Emptying the inbox in stacks {#fh-place-stacks}

In the **inbox**, **Lay out in stacks …** puts documents that look alike on stacks. Drag a stack to its place with the mouse, or tap it and choose the place. That files the whole stack.

![Lay out in stacks](place-stacks 75%)

What Fundus has learned is shown in the [properties](#fh-filing-props) of the binder under **Rules**, behind **More**, in the row **Learned**. There you can take it away again.

### Changing binders and rules right in the filing {#fh-filing-props}

1. Hold a binder or tab in the filing, on a computer right-click it.
2. Choose **Properties …**.

Your whole filing opens with its rules, at this binder. You can change everything as in the personal settings: enter rules, make, rename, move and delete binders and tabs. On a computer it stands beside the list; right-click another binder there and choose **Properties …** again, and it goes to that one. Changes count at once. A tap on the number shows the binder’s documents.

Fundus makes a tab with ✱ by itself. It has no rules of its own, so those of the binder above it open. Proposals and resetting are only in the personal settings.

At the very bottom **Export filing** saves your binders, tabs and rules as a file. **Import filing …** replaces your filing with such a file. Fundus asks first and offers to save the present filing. What you filed by hand is not in the file.

### Filed wrongly? Back into the inbox {#fh-filing-back}

- **A whole binder or tab:** hold it in the filing, on a computer right-click it, choose **Properties …** and tap **×** there. The binder goes with its tabs.
- **In the filing dialog:** choose the card, tap **File away**, then **Filing** at the top. The first folder is **Inbox – without a place**. Go into it and tap **File here**.
- **Several documents:** choose them in the list and tap **Into the inbox** at the bottom. Fundus remembers that they do not belong there.
- **Changed your mind?** Right afterwards **Undo** brings everything back, deleted binders too.

The documents are always in the inbox afterwards, wherever they were before. A document that also stands in a second place when you delete a binder stays there. The inbox does not show photos and videos.

### Filing a document yourself

1. Open the document.
2. At the top, tap the button with the label :icon-tag:. It also works from the list: press and hold the entry, on a computer right-click it.
3. At **Filing binder**, choose a name or type a new one.
4. Tap **File it**.

If similar documents are to follow by themselves, use [File away](#fh-place) or write a [rule](#fh-rule-lines).

### Filing a whole folder

Tap :icon-plus: and then **File a folder**. Choose the Nextcloud folder and the binder. With the tick at the bottom this also applies to everything added later.

![Filing a folder](collect-folder 40%)

## Properties and tags {#fh-props}

The button with the label :icon-tag: above the open document shows what Fundus knows about it. In the list, [select the card](#fh-select) and tap **Properties** at the bottom.

![Properties of an invoice](properties 42% right)

“Automatic” means: Fundus found this out by itself. If something is wrong, just change it. Your entry then counts, even when Fundus reads the file again.

- **Tags** are keywords of your own. The search finds them and puts such matches first.
- **Type** and **sender** are recognised from the first page. The sender stands in the small line above the address field; without one, it is whose web address stands in the letterhead, else the name above street and town. Titles like “Power of attorney”, months and streets are no sender; if Fundus finds no name, it stays open. On printed mails the line “From” counts, on Word letters whoever signed. If you enter the sender or subject yourself, the search finds those words too.
- **Recipient** is given for PDFs, with the place it is from: the address field, the account holder or the patient. If Fundus finds no address field, it says “open”. The place is told below the sender, too. Bank and credit card statements also show the **account** with its holder. The filing goes by this, too.
- **Filing** shows where the document is filed. ⇄ moves it, × takes it out.
- **Into the new place** moves it within the filing, **In addition** puts it in both places.

Fundus does not change the file itself.

### For several at once

With several cards selected, the dialog holds for all of them together:

![Properties of several entries](select-props 50%)

- Where the entries differ it says **Different – stays as it is**. Only what you touch is changed.
- A dashed **tag** belongs to some of them only; the number says to how many. A tap gives it to all, another tap takes it away from all.
- A **folder** stands for all the files in it, in subfolders too. How many they are is shown at the top.
- Nothing is written before you tap **Apply to 3**.

## Collecting {#fh-collect}

The round button :icon-plus: takes in new things. Choose the kind at the top, then the folder and, if you like, a few tags:

| Kind | What it becomes |
|---|---|
| Note | a text of your own, with headings, lists and pictures |
| Link | a web address; the text of the page is searched too |
| Selection | a piece of text you copied from somewhere |
| Simplified page | a web page with text and pictures, without menus and ads |
| Complete page | the web page with everything, only without menus, footer and share buttons |
| Document | files from your device, as they are or converted |
| Photos | a clip with your pictures, with date and place |
| File a folder | an existing folder goes into the filing |

### Writing a note

Choose **Note**, write, **Collect**. Without a title of your own, Fundus takes the beginning of the note.

![A new note](collect-note 38%)

### Saving a web page

Choose **Simplified page** and paste the address. Fundus fetches the page and puts it into your Nextcloud as a clip. The empty field **Title** shows in grey what the clip will be called. If you write something there, your title counts. If it disappears from the internet later, you still have it. A clip takes up to 200 pictures. At the end Fundus says how many are in it; what does not fit or could not be loaded stays a web address.

![Collecting a web page](collect-page 38%)

If you have to be signed in to the page, better use [Fundus+](#fh-plus). Or copy the article and paste it at **Paste content**.

### Uploading documents

Choose **Document**, then **Choose files …** You can name the right filing binder straight away.

![Uploading documents](collect-document 38%)

> **Quicker on a computer:** drag files, pictures, a link or marked text onto the Fundus window. The right kind is then already chosen.

New things can be found after a few seconds.

### MiniMark, the editor in Fundus {#fh-minimark}

Fundus comes with **MiniMark** for writing. There is nothing to install. When collecting, it does these jobs:

| Kind | What MiniMark does |
|---|---|
| Note | You write as in a word processor: headings, lists, checklists, tables, links and pictures. |
| Document with **Convert into a clip** | Word, PDF and web page files become a text you can still change before you collect it. |
| Photos | You can write something below the pictures right away. |

Saved notes and clips open in MiniMark too, for reading and writing. They are ordinary Markdown files (`.md`) that many other programs can read.

**MiniMark is there without Fundus too**, free and without signing in:

- **In the browser:** open [minimark.jofabry.de](https://minimark.jofabry.de) and start writing. In Chrome and Edge you can install it as an app with the icon in the address bar; it then works without the internet too.
- **As a program for Mac, Windows and Linux:** on the same page, click the gear, then **Downloads …** It opens notes with a double click.

There MiniMark can do more than in Fundus, for example work with several tabs, translate and use an AI assistant.

## Collecting web pages with Fundus+ {#fh-plus}

With Fundus+ you save the page you are reading with one click. This also works with articles you have to sign in for. Set it up under gear :icon-gear: → puzzle piece :icon-puzzle::

![Manage Fundus+](plus 48%)

**On a computer**

1. Drag the button **Fundus+** into the bookmarks bar.
2. Open a web page and click the bookmark.
3. Check folder and tags, **Collect**.

**On iPhone and iPad**

1. Under Manage “Fundus+”, load the shortcut and add it. It asks once for the address of your Nextcloud.
2. In the iPhone settings under Apps → Shortcuts → Advanced, switch on **Allow Running Scripts** and **Allow Sharing Large Amounts of Data**.
3. In Safari, tap **Share** and then **Fundus+**.

**On Android** there is nothing to set up. Once Fundus is installed as an app, it is in the share menu of every app.

## Music {#fh-music}

Choose **Music & audio** in the filter. The list shows your albums by artist; the letters on the right jump ahead:

![Albums by artist](music-artist 34%)

With **Artist**, **Album** and **Title** in the filter you decide what the list is sorted and searched by. A tap on an album shows its tracks. The arrow at the top left leads back.

![An album and the player](music-player 65%)

The buttons below the cover:

- **⏮ and ⏭** go to the previous and next track.
- **The two 15s** jump 15 seconds back or ahead.
- **The speaker** sets the volume. On iPhone and iPad it only mutes.
- **The star** in the bottom row plays only your favorites. The star on the cover makes the track a favorite.
- **The arrows on the right** switch between normal, repeat the list, repeat the track and shuffle.

The music goes on while you search or read something else. A small bar then appears at the bottom. A tap on its cover opens the player again, the × ends the music. A tap on a free spot of the player shows the track in the list.

![Music goes on](music-bar 65%)

> **Covers missing?** Under Settings in Nextcloud → **Album covers from the internet**, Fundus can look for them if the administrator allows it. Your files stay unchanged.

## Scanned PDFs {#fh-ocr}

At first a scan is only a picture. Text recognition (OCR) reads it in the background; after that you also find it by its content. In the list it carries the label **OCR**.

> **Needed for this:** Text recognition must be set up on the server. The administrator does this once, see [Set up text recognition and video stills](#fh-setup-ocr). Without it you find a scan only by its name.

The button **OCR** at the top of the document lays the recognised text over the scan in red. So you see how well it was read:

![The recognised text over the scan](ocr 65%)

- **Which folders?** You decide, see [Choose folders for text recognition](#fh-setup-myocr).
- **Your original** is not lost. It is in Nextcloud among the versions of the file.
- **A red OCR** in the list means: it did not work, the file is unchanged. The reason appears when you point at it with the mouse.
- **OCR incomplete** means: single pages have no recognised text, for example because they are very large (plans, maps) or reading them took too long. To see which, open the document and tap **OCR**.
- **Long PDFs** are read in several turns. Until all pages are read, the PDF counts as waiting.
- **The latest scans** are found in the filter with **OCR** and the sorting **Recently recognised**.

## E-mails {#fh-mail}

Once your mailbox is set up, mails are in the list among your files. **E-mail** in the filter shows only them.

> **No mailbox yet?** This is how you add it: [Add a mailbox](#fh-setup-mail). If the section is missing in your settings, the administrator first has to [allow](#fh-setup-allow) e-mail accounts.

![Reading a mail](mail 65%)

- **HTML and Text** switch between the designed and the plain view.
- **Pictures from the internet** are only loaded when you want it. So the sender does not learn that you opened the mail.
- **Attachments** open with a tap. Mails with attachments carry a paper clip in the list.
- **The small arrow** next to the subject folds sender, recipients and date away.

If you open a mail in Fundus, your mail program counts it as read too. Fundus fetches new mails every five minutes.

### Collecting mails as documents {#fh-mail-clip}

To keep a mail among your documents, select it in the list and tap **Collect** at the bottom. This works with several at once. With an open mail, **Collect mail** is in the share menu :icon-share:. Then you choose folder, filing binder and tags as for every clip.

- **The mail** becomes a clip like that of a web page: title and text with its pictures. The mail’s head and signature are left out.
- **If the mail begins with a web address**, it stands as a link under the title, and Fundus suggests the folder by the website, as when collecting a page. With several mails it does so when all lead to the same website.
- **The attachments** become files of their own in the same folder. The clip links to them at its end. Fundus recognizes an invoice sent as a PDF like any other and files it, too.
- **Pictures from the internet** are left out unless you tick the box for them.
- **Your mailbox** stays as it is: the mail remains there.

If you collected a mail in this folder before, Fundus asks whether to replace it.

### Deleting and spam

Drag to the **left** and tap the red bin :icon-trash: to delete a mail. Drag to the **right** and tap the orange shield :icon-spam: to move it to the spam folder:

![Drag to the right for spam](phone-spam 32%)

On a computer, buttons for this appear under the mouse. You switch both on once, under Settings in Nextcloud:

- **Mails can be deleted in the Fundus list**
- choose a **spam folder** for the account under **Change**

Deleted mails are in the trash of your mailbox. Fundus never deletes them for good.

## Private area {#fh-private}

Not everyone who looks at your screen should see everything. Fundus shows files in the private area only after a password. Which folders are private is set under Settings in Nextcloud → **Private area**:

![Choosing private folders](private-settings 60%)

Separate several folders with **;**, for example `/Health; /Private`. The button in the field adds another folder.

Fundus shows what lies in a private folder only in the filing binder **Private**. It stands in the filing while the private area is unlocked. Each private folder is a tab in it, with a further tab for each subfolder. In the ordinary list, the search and other binders the files do not appear. To search them, open **Private** and type the term there.

You make a single file private in its **Properties**. It stays where it is and can only be seen while the private area is unlocked.

**This is how you see them again:** tap **Private** with the lock :icon-lock: in the filter:

![“Private” in the filter](private-filter 38%)

Enter your password and tap **Unlock**:

![Unlocking the private area](private-ask 28%)

Fundus now opens the filing binder **Private**. Above the list it says “Private” too, and its × locks the area again at once. Otherwise the area locks itself when you have not used Fundus for a while. Either way, everything private disappears from the list and the viewer at once.

![The private area is open](private-open 42%)

> **Important:** The private area only applies in Fundus. In Nextcloud’s Files app the files can still be seen.

> **Forgotten the password?** In the same settings, tap **Password forgotten …** With your Nextcloud password you set a new one.

## Sharing and printing {#fh-share}

The button :icon-share: shows what you can do with a document.

![Sharing](share 46% right)

- **The file:** send it or save it on the device.
- **Print:** on a computer the print dialog opens at once. On iPhone and iPad the share sheet opens; choose “Print” there.
- **Open in Nextcloud** shows the file in the Files app.
- **Send a link:** “Public” can be opened by anyone without signing in, “Internal” only by those who sign in to your Nextcloud.

For a public link, Fundus asks how long it should be valid: 1, 2, 7 or 30 days, or without limit (∞). When the time is up, it no longer opens.

## Settings {#fh-settings}

The gear :icon-gear: at the top left opens the settings of the app:

![Settings of the app](settings 34%)

| Entry | What for |
|---|---|
| Open Fundus in Nextcloud | to the Fundus page in Nextcloud. There it reads **Open or install Fundus in the browser** |
| Settings in Nextcloud | filing binders, text recognition, e-mail accounts, private area, place names, album covers, the files Fundus reads |
| :icon-puzzle: | set up Fundus+ |
| :icon-help: | this help; search it with the magnifier :icon-find:, print it with :icon-share: |
| :icon-logout: | sign out (on the Fundus page in Nextcloud, sign out with your profile picture) |
| Language | automatic, German or English |
| Appearance | like the device, always light or always dark |
| Theme | colours and shapes: Fundus, Nextcloud, Apple, Android or Windows. **Automatic** takes the theme of your device, on Linux “Fundus”. The Fundus+ window takes over appearance and theme, in another browser too |
| Zoom (iPhone and iPad only) | everything larger or smaller |
| List position | left or right of the document |

The Fundus page in Nextcloud shows the same app as on your phone or in the browser, only with Nextcloud’s bar above it. It always wears the theme “Nextcloud” in the colours of your Nextcloud. It remembers light or dark apart from the app.

**Files Fundus reads** is at the very bottom of **Settings in Nextcloud**:

- **Re-read files** brings the search up to date. You only need it when something is missing.
- **Do not read these files** sets what Fundus should leave out, one pattern per line.

## Keys on a computer {#fh-keys}

| Key | Effect |
|---|---|
| ↑ ↓ | from entry to entry in the list, scroll in the document. It depends on where the mouse pointer is |
| Enter | open the marked entry |
| Esc | closes what lies on top: a menu, a dialog, the document, last the selection of several cards; a hidden list comes back |
| ← → | previous and next entry of the list; in the music player previous and next title |
| Space | play and pause music or video, in a document one page on |
| ⌘F or Ctrl+F | in the list: to the search field, in a document: search in it |
| ⌘S or Ctrl+S | save the note |
| ⌘P or Ctrl+P | print |

## If something doesn’t work {#fh-good}

**A file is not found.**
First look above the list: does it say “without E-mail”, “without OCR” or another filter? A × removes it. New files also need a few minutes until Fundus has read them.

**A scan is found only by its name.**
Text recognition has not read it yet, its folder is left out, or it is [not set up](#fh-setup-ocr) on the server. The progress above the list shows whether scans are still waiting.

**A private document is missing.**
The private area is locked. Tap **Private** in the filter.

**A document is missing in the filing.**
Look in the **inbox** and file it from there.

**“Collecting failed – is an ad blocker on?”**
Switch the ad blocker off for the address of your Nextcloud and try again.

**A web page stays empty in Fundus.**
Some pages cannot be shown inside others. Choose **Open in the browser** in the share menu.

**At the top it says “The server’s temporary storage is almost full”.**
Please tell your administrator. Mails and text recognition go on by themselves as soon as there is room again.

**A switch is grey.**
“Switched off by the administrator” means: only they can release it.
