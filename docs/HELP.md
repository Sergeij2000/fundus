# Fundus – Help

<a id="fh-top"></a>

## Contents

1. [What is Fundus?](#fh-what)
1. [Searching](#fh-search)
1. [The list](#fh-list)
1. [Viewing and editing](#fh-view)
1. [Music](#fh-music)
1. [Collecting](#fh-collect)
1. [Fundus+: collecting web pages directly](#fh-plus)
1. [Scanned PDFs (OCR)](#fh-ocr)
1. [E-mail accounts](#fh-mail)
1. [Settings](#fh-settings)
1. [Keys on a computer](#fh-keys)
1. [Installing](#fh-install)
1. [Good to know](#fh-good)

<a id="fh-what"></a>

## What is Fundus?

Fundus is an app on your Nextcloud server. In the background it reads all files of your account – names, contents and details such as title, artist or place – and builds a search index from them. With it you find any file in a fraction of a second and can view it right away.

All the work happens on the server: indexing, text recognition and searching. The app on your device only shows the results and loads a file only when you read, edit or play it.

You can also use Fundus to collect notes, links, web pages and photos. Everything you collect is stored as a normal file in your Nextcloud.

<a id="fh-search"></a>

## Searching

You search in Fundus on your Nextcloud page or in the standalone Fundus app. The app runs in the browser on all common devices – computer, tablet, phone – with the same interface, and can be installed (see [Installing](#fh-install)).

### Basics

- Type one or more words. Fundus finds what contains **all** of them. “invoice” also finds “invoices”. German umlauts do not matter: *Mueller* also finds “Müller” and “Muller”, *Strasse* also “Straße”. Written together or apart does not matter: *to do* also finds “todo”, *todo* also “to do” – what is written just as typed comes first. With two or more words, files where they stand close together (at most three words between) come first – at the very top those where this is so in the file name or heading, then those with the words close in the text, the others below; this applies in every order; within each group the chosen order applies, e.g. “newest first”.
- Numbers with punctuation between them are searched in exactly this sequence, whatever separates them: *1\_2\_6\_6* finds “fundus\_v1\_2\_6\_6.zip” and “1.2.6.6”, but not “1\_2\_6\_66”. The same for *v1.2.6.6*, *IMG\_1234* or *17.12.2026*. From the text Fundus takes only certain sequences into its index: amounts (*19,90*, *1.234,56*), dates and times with seconds, versions and IP addresses, e-mail addresses, invoice, tax and phone numbers (*250912-55*, *030/123456*) and sequences with “\_” – from texts full of figures the 200 most frequent. All others (*A320-214*, *12,5*, *52.123456*) are found anyway: Fundus looks for the entries holding all parts as words and checks the exact spelling there – this takes a little longer. Only very short ones such as *3.4* are not found in the text, but in file names, paths, titles and tags. After an update Fundus adds the sequences to its index anew in the background (progress: “Making word lists”); until then it finds them in older entries by file name only.
- Fundus searches your files and what others share with you (shares, group folders, external storages) – in the list without a search word too. Such files show with their path in your files.
- **"In quotes"** finds exactly these words in this order. A single word in quotes finds only the whole word: *"invoice"* does not find “invoices”. A mail address always counts this way, even without quotes: *hans@example.com* finds exactly this address, not “ohans@example.com”. Wildcards still work in it: *hans\*@example.com*, *\*@example.com*, *h?ns@example.\**.
- **\*** stands for any characters, **?** for one character, e.g. *inv\** or *m?ller*.
- A single **?** in the search field shows all search inputs as a table; any other input hides it again.
- Without a search word the list shows the most recently changed entries.

### Searching like Google

In English or German:

| Input | Effect |
|---|---|
| *invoice -telekom* | without Telekom; also *-"telekom ag"* or *-(a b)* |
| *invoice OR reminder* | one of them (also *ODER* or *\|*); brackets group: *(invoice OR reminder) telekom* |
| *"invoice \* telekom"* | here the \* stands for one or more whole words |
| *invoice AROUND(5) telekom* | at most 5 words between (also *NAHE(5)*) |
| *100..500* | a number from 100 to 500 |
| *intitle:invoice* | in the name or document title (also *titel:*) |
| *inurl:scans* | in folder or file names (also *pfad:*) |
| *intext:invoice* | in the contents only (also *text:*) |
| *ext:pdf* | this kind only (also *filetype:*, *typ:*; e.g. *ext:docx*, *ext:images*; *ext:ocr* works as the filter “OCR”) |
| *site:/Scans* | in this folder only (also *ordner:*) |
| *after:2025*, *before:2025-06* | changed after or before a year, month or day (also *nach:*, *vor:*) |

*ext:*, *site:*, *after:* and *before:* take the place of kind, folder and period in the filter; above the list it then says “From the search field: …”.

### Document types and senders

While reading, Fundus recognises what a document is and who sent it, and shows it in the list as a label, e.g. “Invoice · Apple”. Types: invoice, payment reminder, offer, contract, insurance, bank statement, payslip, official notice, delivery note, flight documents, boarding pass, travel documents, doctor's letter, lab report, manual, statement of charges, budget plan, minutes, invitation, letter. Areas: property management, craftsmen, health, aviation, car, taxes, bank. The administrator keeps the list in the administration settings → Fundus: rename, add words, switch off, add own types and areas; an area can be given senders and folders (what lies in /WEG belongs to the property management). It judges by the head of the document (name, title, first page), the sender by the letterhead (a company with GmbH, Ltd., Inc. …, a web address) or the mail.

| *invoice apple* | A document type among the search words: its documents first, those from the named sender at the very top – then everything else with the words |
|---|---|
| *invoice craftsmen* | Type and area among the search words: craftsmen's invoices first |
| *area:craftsmen* | only this area (also *bereich:*) |
| *type:invoice*, *from:apple* | only this document type or only this sender (also *art:*, *von:*); without other words: all of them, newest first |

For documents read before, Fundus catches up in the background (“Recognizing document types” in the progress display). Overview for the administrator: *occ fundus:status --types*.

### Filter

- The **filter** narrows the list by kind, folder, tag and time span and sets the order. **Period** sits among the kind buttons, as “Music & audio” does: tapped, its choices follow it – “Last 24 h” (chosen at once; tap the number to type another, tap the unit to change between hours, days and weeks), “Today”, “Yesterday”, “This week” (from Monday), “This month”, “This year”, or “From – to …”, which shows the two date fields. One at a time; a second tap on “Period” turns it off. After typing a number, “Show matches” takes it with the same tap. With **E-mail** chosen, **Not read** follows it: only the mails not yet read – with “Today” the unread mails of today. A mail read there turns grey and leaves the list as soon as you open another entry or close it. On the Nextcloud page “Not read” follows “E-mail” in the kind list the same way. In a saved filter a period like “Last 24 h” stays relative – it means the last 24 hours whenever you choose it (on the Nextcloud page it shows as a note above “From”, with × to remove it). A **long press on the filter button** sets the filter back to its default at once (the search word stays). Every long press shows when it is reached: the button pulses once with a gold ring. The red **Reset** button sits at the end of the kind buttons, × closes the filter – so does a second tap on the filter button; the gear closes the settings the same way. While one of them is open, its button shows in gold and the search field rests. The filter chips above the list fold away: tap the small chip with the number on the left – folded, only it is shown; a tap unfolds them again (remembered on the device). After “Reset”: newest first, without e-mail and without OCR – or what you set with **“Save as default”** (at the bottom of the filter): kinds, folder and order; it applies on all devices and on the Nextcloud page. **Saved filters**: “Save as …” (at the bottom of the filter) keeps the current combination – kinds, folder, period, order, and the search if you like – under a name of your own. The names stand at the top of the filter; a tap sets it all and puts the saved search into the search field – without one the field is emptied; the matching name is gold. The same name again replaces it; the × on the pill deletes one (after asking). On the Nextcloud page they are in the “Saved filters” list with “Save as …” and “Delete”; the list is the same everywhere.
- **Three examples** are there to start with – to try, to change (set it up and save it under the same name) or to delete; deleted ones do not come back: **Good Morning** – the mails of the last 24 hours, newest first **Mucke** – music only, as a list of artists **Favorite Clips** – only the clips you marked as favourites
- **Two columns** (iPad across, a wide window on a computer; the iPhone stays in one column): the list on one side, the open document with its title bar on the other. Both heads are equally high: on the list side account, search and filter in one row. While you type in the search field it widens over filter and account; they come back once you search, the keyboard closes or – with a mouse – you move it on to the list or the document (typing on widens the field again). A long search term that no longer fits is then shown shortened in the middle (“Elk Grove … sightseeing”). Drag the line between them; a double tap or double click sets the widths as at first. The list keeps its width when you make the window wider or narrower – it only gets narrower when too little room is left for the document. Dragged to the edge – or with the four-corner button in the title bar – the list goes aside; the tab at the edge brings it back. In the settings menu you choose whether the list is on the **left or right**. The document side has no × and cannot be swiped away – the document stays until you open another; the back arrow shows only where it leads back to a file (attachment → mail, map → document), right to where you were reading; after deleting the open entry, the next one opens. On a computer ↑/↓ work where the mouse pointer is: over the list they open the entry before/after (also after a click into the document), over the document they scroll it – also while the cursor is in the document’s find field (its list of words opens with a click into the field or typing); while you write in a note with the pointer over it, they move the cursor as usual. The document’s title can be dragged onto the desktop or into another app (Chrome and Edge drop the file, Safari a link to it). At the next start what was open last opens again. Turn the iPad across again and the entry framed in gold in the list opens on the right. On iPad and iPhone the way the device lies decides, not the keyboard. Should the iPad across still show one column: in the settings menu press long on the version line – the **size log** shows what the device reported; “Share” passes it on. Settings, filter and folder choice open over the list only; a tap or click into the document closes them – so does anything opened on the right (e.g. “Settings in Nextcloud”) – and the document keeps scrolling meanwhile. Changing between one and two columns (turning the iPad, making the window wider or narrower) glides.
- **Swiping:** a finger from the left edge to the right (two fingers on a Mac) closes the document and goes one step back in the list – also in notes and clips.
- **Paging:** when a list is longer than the screen, two arrows stand one under the other at its top right; they glide one page up or down, also while more is loaded below. Only at the list's real start or end does the arrow concerned turn pale – both stay where they are. **Holding** the upper arrow takes you right back to the beginning, holding the lower one to the end – of the whole list on the server.
- **Pull the list down** at its top to load it anew – with the finger on a phone, with two fingers on the trackpad (or the wheel) on a computer. A spinner turns until the fresh list is there.
- **Private area**: files not meant for everyone who looks at your screen. In the personal settings you set a password and the private folders (**Never file** is there too: folders left out of the filing); single files are marked private in their properties. Fundus shows them only after you tap **Private** with the lock in the filter and enter the password. The × above the list locks again, or Fundus does by itself after some time without use. Nextcloud’s own apps still show the files.
- A tap on the **Fundus** sign at the top left (app) turns all filters off and empties the search field.

<a id="fh-list"></a>

## The list

- Tap an entry to open it. The one you opened last has a strong **gold frame**.
- Covers, clip pictures and file badges carry a **star** at the lower right: gold for favorites, empty otherwise. A tap on the star (or just beside it) switches the favorite; a tap on the rest of the picture or on the text opens the entry.
- Choose **Favorites** in the filter and two choices open (both in the order you chose in the filter):
  - **At the top of the list** (preset) – your favorites come first, all others below them.
  - **Favorites only** – the list shows your favorites only.
- To **delete a clip, a document or a folder**, drag its row to the left, tap the red bin and confirm with “Delete”. Everything goes to the Nextcloud trash bin and can be restored there. A folder can only be deleted when it is empty – otherwise Fundus says so and it stays. Files and folders someone else shared with you, and albums, cannot be dragged away.

<a id="fh-view"></a>

## Viewing and editing

### Notes, clips and program code

- Notes and clips open in **MiniMark**. The **pencil** lets you edit, the **tick** saves. Editing starts with the find bar closed, and the toolbar as you left it last (folded in at first). On the iPhone the spot you type at moves up above the keyboard. On a computer **⌘S** or **Ctrl+S** saves too – also while the list or the search field has the focus. If the note has unsaved changes, Fundus asks every time before anything else takes its place – another entry picked in the list (also with ↑/↓), a link followed, or closing it.
- **Program files** (e.g. .py, .c, .js, .swift, .asm, .bas – about 190 languages) open in MiniMark too, with the code in colour. The filter lists them under **Code**.
- **Properties** shows and changes the tags and other details of a note or clip.

### Searching in the text

- The **magnifier** (on a computer also **⌘F** or **Ctrl+F**) searches the open text, PDFs and text files too. In the list, ⌘F goes to the search field.
- If you searched in Fundus before, your search word is already in the field, otherwise the word you looked for last. On a computer the cursor is in it: ↩ and ⇧↩ go to the next or previous place at once.
- Tap the field and the words you looked for lately show below it: tap one to take it, × removes it. It is the same list as when you search in MiniMark.
- The magnifier follows the same rules as Fundus' search, so it finds the same places.

### Photos and videos

- Swipe or use the arrows to go to the next picture.
- If a video does not load – over a weak connection, say –, “Try again” is offered; opened again later, Fundus loads it afresh too.
- The **(i)** at the top shows when and where a photo was taken, with which camera and settings; for videos their length and size. It stays open while you page through. To close it, tap the (i) or the handle, or pull the panel down by its handle. On the Nextcloud page the (i) sits in the photo's row.

### PDFs and Office files

- Zoom **PDFs** with two fingers or a double tap (the next double tap goes back to page width); on a computer with Ctrl/⌘ + mouse wheel, the trackpad or a double click beside the text. Text in a PDF can be marked and copied: drag with the mouse on a computer (a double click on a word marks it), press and hold on iPhone and iPad. The page you are looking at is shown at the bottom.
- The app keeps the **PDFs** opened last on the device (up to 300 MB together, 150 MB each): opened again they are there at once, also without network. Fundus first asks the server briefly whether the file has changed, and loads it anew if so. Signing out deletes them.
- When loading takes longer than two seconds, **Pause download** and **Cancel** appear below the ring. What has come stays while paused; **Resume download** fetches only the rest of a PDF. If the connection breaks, Fundus pauses by itself (“Connection lost”) – Resume download goes on. Cancel closes the file like Back. Pausing is for PDFs; other files only have Cancel.
- A long document (PDF, text, mail, Markdown) has the same two arrows at its top right as the list : a tap pages one screen up or down, **holding** takes you right to the start or the end. This help, the licence and, on the Nextcloud page, the mail, the list and the MiniMark window have the same arrows. Dialogs to fill in (filter, settings, collect …) have none; while one is open, the arrows of the list and the document go away too. When the music list shows its A–Z bar, the arrows stand left of it.
- **Word, Excel and PowerPoint files** (LibreOffice too) open in **Nextcloud Office**. You read and edit them there; changes are saved automatically.
- **Every link opens inside the app** – in clips, mails, a photo’s details (its place on the map) – and so do files Fundus cannot show itself and folders (as Nextcloud’s page). Back or × returns to where you were. Only two ways leave the app: **Open in the browser** in the share menu and **Open Fundus in Nextcloud** in the settings menu. Other sites run sealed off: they cannot reach Fundus, replace it or open windows; only web addresses open (no scripts hidden in a link). A site that does not let itself be shown inside other pages stays empty – then use “Open in the browser”. Pages without encryption (http) are not shown inside the app.

### “Best match” learns

With the order **Best match** Fundus learns from what you open: a file you open often moves up in every search it matches, and files you opened after certain search words come up together when you search for them again. Only what stayed open for a few seconds counts; old habits fade (after a quarter of a year an open counts half). It only adds to the usual ranking – hits with your words as a **tag** come first, then those with them in the name or title – and it works quietly on all your devices. “Clear history” also clears what was learnt. Other orders (newest, name …) are not affected.

### Sharing

**Share** sends, saves or prints the file, or sends a link. “Open in Nextcloud” shows the file – a note or a clip too – in Nextcloud’s Files app, in the document’s window; “Back” returns to the file. The file is ready when the menu opens – every entry works on the first tap. On iPhone and iPad this is one entry, “Share, save, print …”: it opens Apple’s share window with mail, AirDrop and “Save to Files”. “Print” is an entry of its own next to it: Fundus makes a clip a PDF and opens Apple’s share window with it – choose “Print” there. PDFs and pictures go to the share window as they are. (A home-screen app cannot print by itself on iOS, and Apple offers no printing for clips otherwise.) Elsewhere the entry **The file** holds the choices “Send” (the device’s share window, where the browser offers it), “As web page” (mails and clips) and “Save”. On a computer “Print” opens the print dialog at once. Under “Send a link” choose “Public” (no sign-in, read only) or “Internal” (with a Nextcloud sign-in). “Public” then asks how long the link shall be valid – 1, 2, 7 or 30 days or ∞ (for ever; not offered when the Nextcloud admin set a limit), your last choice in gold. With the link goes a note such as “Valid for 2 days, until 13.12.2026” where the share window passes text on (mail, messages); none for ∞. The date is fixed on the link: a later link with another time does not change links already sent.

<a id="fh-music"></a>

## Music

Music (MP3, M4A, FLAC, OGG/Opus) shows its album cover and its title, artist, album and year in the list and while playing. You can search for them too.

### By artist, album or title

- With **Music & audio** chosen in the filter, **Artist** (chosen at once), **Album** and **Title** appear after it. Your words are then looked for there only, and the list shows music only.
- Only one of the three is on at a time; a second tap turns it off. Turning “Music & audio” off turns all three off.
- Choosing “Music & audio” sets the order to “Name A–Z”; you can change it afterwards as always.
- With **Artist** and **Album** the list shows albums as “Artist · Album” with the year below; songs without an album are listed one by one below them.
- An album opens like a folder: its songs stand in their order on the album. Back returns to the albums – also with a swipe (finger from the left edge to the right, on a Mac two fingers to the right).
- The songs of an album always stand together and in their order, your favorites too; the albums themselves follow the chosen sort order.

### Alphabetical list and letter bar

- Without words the list is alphabetical: with Artist by artist (each artist's albums by year), with Album by album name, with Title by title – with a small heading at the first entry of each letter. Umlauts and accents count as their base letter (Ä as A).
- A bar A–Z (and # for digits and signs) stands on the right: gold letters occur in the list, dots do not. Tap a letter or slide along the bar – the list jumps to the first matching entry. While you scroll, the current letter is marked gold.
- Here too the two arrows at the top right of the list page through it (see above).
- In two columns the big player stays open while you browse other lists on the left. A tap on the player (not on a button) brings back the list it plays from – like the cover in the music bar in one column.
- When you close the player or go back out of an album, the song playing now (or its album) is marked and shown. If you empty the search field after a search, the list stays at the entry you see at the top.

### Favorites

- The star at the cover is gold for favorites; for an album full when all its songs are favorites, half when only some are.
- A whole album becomes a favorite with the star after “… songs” (opened album) or the star on the album cover in the list. When all songs already are favorites, the same star takes them all out again.
- In the big player the star at the cover switches the favorite. In the music bar at the bottom the star only shows.

### The player

- Above the cover you see which title of the list is playing, e.g. “4 of 12”. Below album and year, format and bitrate are shown (e.g. “AAC · 256 kbit/s”, the average from file size and length).
- The buttons with “15” jump 15 seconds back or on. The small gold bars move while music plays.
- When a title ends, the next music title in the list starts by itself (photos and videos in between are skipped).
- The button on the right switches **Repeat**: off (grey), the whole list (gold with a dot), this title (gold with a “1”) or **Shuffle** (gold with crossed arrows) – each song once in a random order, then a new round; ⏮ goes back the way it came. Swiping and the arrow keys follow the button.
- The star beside it plays only the list's favorites (gold = on; faint when the list has none).
- The volume button opens a slider: the very bottom is mute, the × at its foot mutes at once. It closes after 5 seconds; the volume holds for every title. On iPhone and iPad the button only mutes – there the device's buttons set the volume.
- Held sideways, the cover is on the left and the player on the right. The title bar fades out after 10 seconds; a tap in the player (not on a button or the cover) or the mouse brings it back.
- With a trackpad or Magic Mouse one swipe turns exactly one title. On the lock screen and in Control Centre, ⏮ and ⏭ go to the previous and next title.

### Listening while you search

- Music plays on when you close the player and search for something else. A bar at the bottom shows ⏮, play/pause and ⏭; the grey × stops the music and hides the bar.
- Tap the bar's cover to get back to the player; close it and you see the album. Choose another song there and it plays at once.
- Fundus always plays music on the device itself; it does not hand it on to AirPlay speakers.

### Album covers from the internet

- When only one song of an album has a cover, the other songs in the same folder show it too.
- When no song has a cover, Fundus can fetch one: turn on **Album covers from the internet** in Nextcloud's personal settings under “Fundus” (in the app: settings menu → **Settings in Nextcloud**). Fundus then looks up album name and artist in the background – at Deezer first, then Apple (iTunes), last MusicBrainz (nothing else is sent) – and takes clear matches only. Your files stay as they are.
- Compilations (“Various”, “VA”, “Diverse” and the like, or albums by many different artists) are looked up by their title alone; additions such as “CD 1” or “(Remastered)” are left out first. If that finds nothing, it searches a second time more loosely (artist and album name as a free search term, a clear match only). Garbled names (“Ã¼” for “ü”) are repaired for the search.
- Under the switch you see how many covers are loaded, how many albums had **no match** and how many are still waiting. While covers are looked up, the progress bar at the top shows a row “Album cover search”.
- A tap on “without a match” lists those albums, each with the closest answer of the services (e.g. “Apple: Artist · Title”). If it fits, **Take over** takes the picture (about a second per album). **Search again** asks once more right away (e.g. after you corrected the tags), **Exclude** (tap twice) leaves an album out of the search; under “excluded” you bring it back. **Search all again** takes all albums without a match back at once; they then count as waiting and are asked for again in the next minutes.
- When no service answers for an album three times, it counts as “without a match”. When the search is improved, such albums are looked up once more by themselves.

<a id="fh-collect"></a>

## Collecting

The **+** button opens “Collect”. Choose what you want to keep:

- **Note**: free text.
- **Link**: a web address. Fundus keeps the page's text with it.
- **Clip**: a web page with text and pictures, or just a marked part of it. The link to the page stands under the heading. If the address is a PDF, Fundus keeps the PDF itself as a document; the search finds its text. Highlighted quotes come into the clip in bold – collected with Fundus+ also in their colour on the page. Embedded content that loads only after consent (a YouTube video or an Instagram post, say) appears as a short note with a link to the original.
- **Document**: Markdown, Word, PDF or HTML, as the original or turned into a clip.
- On a computer you can also **drag** files, a link or text onto the Fundus window: pictures go to “Photos”, other files to “Document”, a link to “Link”, text to “Note” (into the note itself, with its formatting). Is the dialog already open on that kind, they are added.
- **Photos**: with the date and, if known, the place they were taken.

You choose a folder – from the list below the field (as with the search field: a new folder at the top, below it all folders used lately; as you type only the matching ones, plus existing folders of that name – without ×, as they are not in the history yet; × removes one, “Clear history” all), or with the folder button at the right of the field, which starts in the folder already in the field – and can add a title and tags. New notes and clips can be found within seconds.

<a id="fh-plus"></a>

## Fundus+: collecting web pages directly

With Fundus+ the page you are reading goes into Fundus with one click – including articles you are signed in to. You set it up under **Manage “Fundus+”** (app: settings menu, puzzle icon ; Nextcloud page: menu). Set up only what you need:

- At the top of the collect dialog it says which account the clip goes into: “Signed in to … as …”. Fundus signs in again silently only as the account last signed in in this browser – never as anybody else.
- If collecting says “Collecting failed – is an ad blocker on?”: an ad blocker (uBlock Origin Lite, say) stopped the saving. Turn it off for your Nextcloud page – in Safari through the symbol on the left of the address bar, set the blocker’s filtering to “No filtering”.
- **Bookmark on a computer** (Safari and other browsers): drag the “Fundus+” button onto the bookmarks bar. On a page you want to keep, just click it. Chrome shows no icon of its own for such a bookmark (it keeps icons only for ordinary web addresses). Behind the collect dialog the Fundus page is dimmed (the share menu too).
- **iOS shortcut on iPhone and iPad**:
  - In Manage “Fundus+”, copy the server address, then download and add the shortcut. It asks for your Nextcloud's address: paste it there.
  - Switch on once: Settings → Apps → Shortcuts → Advanced → “Allow Running Scripts” and “Allow Sharing Large Amounts of Data”.
  - “Fundus+” then appears in Safari's share menu.
  - When a Fundus update brings a new shortcut, you may have to delete the old “Fundus+” in the Shortcuts app first, then add the new one as above.
- **Android**: no extra helper needed. Once the Fundus app is installed, “Fundus” appears in the share menu of every app.

<a id="fh-ocr"></a>

## Scanned PDFs (OCR)

Scanned PDFs (pictures without text) are at first found only by their name and folders. With **text recognition** they get an invisible text layer in the background and can then be found by their contents.

### Switching it on

- An administrator switches text recognition on in the Nextcloud administration settings under “Fundus”.
- Which of your PDFs are recognised you choose yourself in Nextcloud's personal settings under “Fundus”: a switch, the folders to recognise in (all by default) and folders to leave out (e.g. /Music). Separate several folders with ; or ,.
- There you also switch on **Enlarge small scans** (more accurate for phone photos, but slower; off at first).

### What happens

- The file is replaced; the original stays in the file's version history in Nextcloud. The recognised file gets the original's date plus one minute – so the PDF does not turn up among the newest files.
- It takes a few seconds per page. While PDFs wait, the progress display at the top shows a row “Text recognition” with your PDFs and the pace (“… per hour”).
- When several users have PDFs waiting, they take **turns**, each with their newest PDFs first. A new PDF does not wait until another user’s thousands are recognised.
- Recognised PDFs show **OCR** in the list. In the filter, “OCR” shows only these PDFs. With “OCR” on, the sort order offers **Recently recognised** as well: the PDFs converted last come first.
- In the app's PDF viewer the **OCR** button left of the magnifier lays the recognised text visibly over the scan, so you can judge the recognition. Pointing at it tells the date.

### When it does not work

- If recognition failed, the list shows a red **OCR** with “failed”; point at it for the reason. The file stays unchanged and the other PDFs go on.
- If the result did not look right (almost empty, other page count, unreadable – smaller than the original is normal), it lies beside the file for you to look at: “Scan.pdf” becomes “Scan.ocrmypdf\_error.pdf”. It goes once the PDF is recognised later.
- Very large PDFs (whole magazine scans, say) that Fundus' PDF reader cannot open are checked and searched by the recognised text the OCR service sends along. PDFs with broken pictures or an unusual make-up are repaired by the service first and tried again. The “…ocrmypdf\_error.pdf” files do not show in the list or the search – they lie in the folder only for a look.
- If Fundus cannot find the original in the version history after replacing, it puts the original back, marks only this PDF as failed and goes on. Recognition stops for all only when that happens three times in a row, when putting back fails or when saving fails, with a notice in the administration settings. There all failed PDFs are listed too, with date, reason and a link to their folder. “Try the failed ones again” queues them again and switches a stopped recognition back on in the same go.

<a id="fh-mail"></a>

## E-mail accounts

If you like, Fundus searches your mails too – mailboxes at Gmail, iCloud, GMX, web.de or your own mail server (IMAP). The mails stay on the mail server; Fundus only builds a search index.

### Setting up

- An administrator allows e-mail accounts in Nextcloud's administration settings under “Fundus”. Switching e-mail off removes all mails from the index – the mailboxes are not touched, the accounts stay set up.
- You add your account in Nextcloud's personal settings under “Fundus”: **Add account**, enter IMAP server, user name and password, then **Fetch folder list**. Fundus shows your folders; inbox and sent mails are chosen. **Save**.
- Gmail and iCloud need an app password (create it at the provider). Microsoft accounts (Outlook.com, Office 365) do not work yet.
- The password is stored encrypted and never shown again.

### Indexing

- In the background Fundus reads sender, recipients, subject, date and text of each mail – without attachments; only their names can be searched. The newest mails come first. Their date is – as in a mail program – when they arrived on the mail server, not the date the sender wrote into the mail; the order and the period filter follow it.
- For large mailboxes the first run takes a while; the progress display shows a row “E-mail”, the settings show how far each account is. After that Fundus fetches new mails every 5 minutes, always the newest first.
- When the server runs short of storage, a red line above the progress says “The server's temporary storage is almost full …”. When it is full, e-mail and text recognition pause and go on by themselves once there is room again. Admins get a Nextcloud notification.
- Delete a mail in your mail program and it leaves Fundus too. Open a mail in Fundus and it counts as read on the mail server too – as in a mail program. Mails not read yet carry a small orange dot at the top right of their card; it goes once you open the mail. Read it in another mail program and it goes at the next sync. Otherwise Fundus changes something on the mail server only when you delete a mail or move it to the spam folder. In the “Not read” filter, a mail you are reading cannot be swiped away (neither delete nor spam) until it has left the list – then delete it under “E-mail” without “Not read”.
- Removing an account takes all its mails out of the index.
- **Only mails of the last … days** (per account, in the account’s form; × goes back to “all”): e.g. 365 – Fundus does not fetch older mails, and those already in the index leave it at the next mail run. Empty: all mails.

### Searching and reading

- Mails show up in the search results among your files, with sender, account and folder. All search rules apply, e.g. *invoice after:2025*.
- With “All” the list shows mails and files together, newest first. Choose **E-mail** in the filter to see only mails.
- In the list a framed paper clip at the end of the line (like “OCR” at PDFs) shows that a mail has attachments. Choosing “E-mail” in the filter sets the list to “Newest first”. Every filter button (but “All” and “File names”) has three states: one tap shows only this kind, the next **hides it** (button crossed out with a closed eye, e.g. “without E-mail” above the list; on the Nextcloud page a dash in the box), a third tap switches the filter off. Several kinds can be hidden at once. Delete a mail in your mail program and it leaves Fundus at the next check (every 5 minutes) – also when the program only marks it as deleted. If it goes to the trash and that folder is chosen, it shows there. A tap fetches the mail fresh from the mail server: header, text and attachments. A tap on an attachment opens PDFs and pictures in Fundus' viewer (in the app with search and zoom; Back returns to the mail; on the Nextcloud page in the mail window with “Back to the mail”); anything else the browser downloads (it is fetched fresh from the mail server). HTML mails are shown sealed off – without programs and without pictures loaded from outside, so the sender does not learn that you opened them. A mail wider than the window is made smaller to fit. Pictures inside the mail show at once. Pictures from the internet load with the button **Load pictures from the internet** – or right away if you switch that on in the personal settings under “Fundus”. Fundus fetches them through your server: the sender then learns that you opened the mail, but not your device or place. Links open in Fundus – in the HTML and in the text view; only “Open in the browser” in the share menu takes them to the browser. The share button (app: at the top of the viewer; Nextcloud page: in the mail window and in the list) offers for a mail **Print**, **Save on this device** and – where the device can – **Send as a web page**: the mail as it is shown right now (HTML or text), with its header. For an opened attachment: send, save, print. **HTML | Text** switches; after a search the text with the search words marked comes first. The search words are marked in both views and in the header (subject, sender, recipients), and the find bar at the top jumps from place to place – starting in the header. Which view a mail shows first is set in the personal settings under “Fundus”: as just described, always HTML or always text. A mail sent only as HTML has a text view too (Fundus makes the text from it, links with their address).
- To **delete a mail**, switch on **Mails can be deleted in the Fundus list** in the personal settings under “Fundus”. Then drag a mail in the list to the left and tap the red bin – as for a clip. It goes to the trash folder of the mail server (restorable there in your mail program) and leaves Fundus at once. Fundus never deletes for good: if the mail is already in the trash folder or the server has none, it stays, and Fundus tells you. **Into the spam folder**: choose a **spam folder** for the account in the personal settings under “Fundus” (“Fetch folder list” shows all folders; Fundus suggests the mail server's own spam folder). Then drag a mail in the list to the right and tap the orange button with the shield – on the mail server the mail moves into that folder and leaves the list. Push an opened action back and the card stops in the middle – the other action needs a new swipe. This works without the permission to delete too.
- Mails can be favorites too (the star).
- The **head of a mail** (sender, recipients, copy, account) folds with the arrow next to the subject – or a tap on the subject. Folded, a short line with sender and date stays. Fundus keeps your choice for all mails. If a search word is in the folded head, it opens by itself.

<a id="fh-settings"></a>

## Settings

- **Language**: German, English or automatic (settings menu of the app, menu of the Nextcloud page). In the app these are icons: an “A” in a circular arrow for automatic, the German and the British flag. Fundus asks before switching, as it restarts for it.
- **Theme** (settings menu of the app): automatic like the device (half-filled circle), always light (sun) or always dark (moon). Applies at once and only on this device. MiniMark keeps following the device.
- **Settings menu of the app (gear at the top left)**: three icons at the top – puzzle for Manage “Fundus+”, question mark for help, door with arrow (red) to sign out. Hovering or a long press shows the name.
- **Zoom** (iPhone and iPad only, settings menu): − and + make Fundus smaller or larger (75 to 150 %), a tap on the percentage goes back to 100 %. The device keeps it. On a computer the browser zooms with ⌘+ and ⌘− (Ctrl+ / Ctrl−), ⌘0 resets. Mouse and trackpad (pinch, Ctrl/⌘ + wheel) no longer zoom the app – only PDFs, pictures and notes in the viewer zoom their content. Over another site’s page in the viewer Fundus cannot prevent it; pinching out brings the view back. Safari’s “Smart zoom” (one-finger double tap on the Magic Mouse) cannot be stopped by a page: a second double tap undoes it; switch it off in System Settings → Mouse → “Smart zoom”.
- The other settings are in Nextcloud's personal settings under “Fundus”: place names, album covers, e-mail accounts and text recognition. In the app the settings menu leads there with **Settings in Nextcloud**, on the Nextcloud page the menu with **Settings**.
- **Place names**: for photos that only have coordinates, Fundus looks up the place. Only the coordinates are sent. Off by default.
- **Album covers from the internet**: see [Music](#fh-music).
- Place names and album covers are only there when an administrator allows them in Nextcloud's administration settings under “Fundus”; otherwise the switches are greyed (“Switched off by the administrator”).
- On the Nextcloud page: **Exclusions** set which files and folders Fundus does not read. **Re-read files** brings the search up to date.
- Nextcloud's personal settings → “Fundus”: your text recognition (see [Scanned PDFs](#fh-ocr)) and your [e-mail accounts](#fh-mail).

<a id="fh-keys"></a>

## Keys on a computer

| Key | Effect |
|---|---|
| **↑ ↓** | move the gold frame in the list; with two columns where the mouse pointer is: list or document |
| **Enter** | open the marked entry |
| **↑ ↓, Page ↑ ↓** | scroll an open note or clip |
| **Esc** | back to the list |
| **← →** | browse photos, videos and music |
| **Space** | play or pause a video or music |
| **Media keys** | with a video or sound file: play/pause; ⏮ to the start, again: the previous one; ⏭ the next one (no effect with photos) |
| **⌘F / Ctrl+F** | in the list: to the search field; in a file: search the text |
| **⌘P / Ctrl+P** | print the open file – the print dialog comes at once (PDF, picture, mail; a clip is laid out first) |

<a id="fh-install"></a>

## Installing

### The Fundus app

Open Fundus on your Nextcloud page and choose **“Open or install Fundus in the browser”** in the menu (☰) . The first time, you sign in once with your password and confirmation code; after that Fundus stays signed in. Then install the page as an app:

- **iPhone and iPad** (Safari): share button → “Add to Home Screen”.
- **Android** (Chrome): Chrome menu (⋮) → “Install app” or “Add to Home screen”.
- **Mac** (Safari): “File” menu → “Add to Dock”.
- **Computer with Chrome or Edge** (Linux, macOS, Windows): install icon on the right of the address bar, or menu → “Cast, save and share” → “Install page as app”.

The helpers for collecting are under [Fundus+](#fh-plus).

<a id="fh-good"></a>

## Good to know

- Fundus reads new files in the background; this can take a few minutes. New notes and clips can be found within seconds.
- For very long texts, Fundus puts only the beginning (about one million characters) into the search.
- Fundus only shows files you have access to. Your files and the search stay on your Nextcloud server.
- Every switch – stars, language, place names, album covers, Edit – shows the change at once. If the server refuses it, the display springs back.
