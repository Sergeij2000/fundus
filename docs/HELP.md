# Fundus – Help

## What is Fundus?

Fundus is an app on your Nextcloud server that reads all files stored in your account in the background, indexes them and writes their keywords into a database. With a search dialog you find the files on your Nextcloud server through this database in a fraction of a second and can view them. You can also use Fundus to collect notes, links, web pages and photos. Everything you collect is stored as an ordinary file in your Nextcloud.

## Searching

You search either in the Fundus app on your Nextcloud web page or in the standalone Fundus web app. The web app runs in the browser on all common devices, computer or phone, and can be installed on the home screen (see “Installing” below).

- Type one or more words. Fundus finds what contains **all** of them. “invoice” also finds “invoices”.
- **"In quotes"** finds exactly these words in this order.
- **\*** stands for any characters, **?** for one character, e.g. *inv\** or *m?ller*.
- A single word in quotes finds only the whole word: *"invoice"* does not find “invoices”.
- A single **?** in the search field shows all search inputs as a table; any other input hides it again.
- As at Google – in English or German:
  - *invoice -telekom* – without Telekom; also *-"telekom ag"* or *-(a b)*
  - *invoice OR reminder* (also *ODER* or *|*) – one of them; brackets group: *(invoice OR reminder) telekom*
  - *"invoice \* telekom"* – here the \* stands for one or more whole words
  - *invoice AROUND(5) telekom* (also *NAHE(5)*) – at most 5 words between
  - *100..500* – a number from 100 to 500
  - *intitle:invoice* (*titel:*) in the name or document title, *inurl:scans* (*pfad:*) in folder or file names, *intext:invoice* (*text:*) in the contents only
  - *ext:pdf* (*filetype:*, *typ:*; also *ext:docx* or *ext:images*; *ext:ocr* works as the filter “OCR”), *site:/Scans* (*ordner:*), *after:2025* (*nach:*) and *before:2025-06* (*vor:*; year, month or day, date of change) – they take the place of kind, folder and period in the filter; above the list it then says “From the search field: …”.
- The **filter** narrows the list by kind, folder, tag and time span and sets the order.
- Without a search word the list shows the most recently changed entries.
- A tap on the **Fundus** sign at the top left (app) turns all filters off and empties the search field.

## The list

- Tap an entry to open it. The one you opened last has a **blue frame**.
- The **star** makes an entry a **favorite**. Choose **Favorites** in the filter and two choices open below it: **At the top of the list** (preset) – your favorites come first, all others below them; **Favorites only** – the list shows your favorites only. Both in the order you chose in the filter.
- To **delete a clip**, drag its row to the left and tap the red bin. It goes to the Nextcloud trash bin and can be restored there.

## Viewing and editing

- Notes and clips open in **MiniMark**. The **pencil** lets you edit, the **tick** saves.
- **Music** (MP3, M4A, FLAC, OGG/Opus) shows its album cover and its title, artist, album and year in the list and while playing; you can search for them too. With **Music & audio** chosen in the filter, **Artist** (chosen at once), **Album** and **Title** appear after it: your words are then looked for there only, and the list shows music only. With **Artist** and **Album** the list shows the matching albums as “Artist · Album” with the year below (songs without an album one by one below them); tap an album and it opens like a folder with its songs in their order on the album, and Back returns to the albums – also with the same swipe as out of the player (finger from the left edge to the right, on a Mac two fingers to the right). Without words the list is alphabetical: with **Artist** the albums by artist (A–Z), each artist’s by year; with **Album** by album name; with **Title** the songs by title – with a small heading at the first entry of each letter. With words you see the matching albums or songs. A bar A–Z (and # for digits and signs) then stands on the right: gold letters occur in the list, dots do not. Tap a letter or slide your finger along the bar – the list jumps to the first entry with that initial, shown large in the middle. While you scroll, the letter of the entries in sight is marked gold in the bar. When you close the player or go back out of an album, the list marks the song playing now (with Artist and Album its album, in an opened album the song) and shows it – also when you open the album the music is playing from, and when the music moves on to the next song. If you narrow the list with a word and empty the search field again, the list stays at the entry you see at the top. Covers, clip pictures and file badges carry a star on their lower right corner, the picture cut out round it as a quarter circle – in the lists of the app and the Nextcloud page, at the cover in the player and in the music bar below: gold for favourites, empty otherwise; for an album full when all its songs are favourites, half when only some are. To make a whole album a favourite, use the star after “… songs” (opened album, app and Nextcloud page) or the star on the album cover in the list: all its songs become favourites; when all already are, the same star takes them all out again. Every switch – stars, language, place names, album covers, “Search all again”, Edit – shows the change at once; Fundus sends the changes to the server in the right order, also when you tap quickly one after the other. If the server refuses, the display springs back. The star after “… songs” and the stars of all songs change together. In the list a tap anywhere on a cover, clip picture or file badge switches the favourite (a tap on its text opens the entry); in the big player a click on the star at the cover – for an album for all its songs. In the big player the star is at the cover only, no longer at the top in the title bar. In the music bar the star only shows. Umlauts and accents count as their base letter (Ä as A). When only one song of an album has a cover, the other songs in the same folder show it too. When none of an album’s songs has a cover, Fundus can fetch one from the internet: turn on **Album covers from the internet** in the account menu. Fundus then looks up album name and artist in the background – at Deezer first, then Apple (iTunes), last MusicBrainz (nothing else is sent) and takes clear matches only. Compilations (“Various”, “VA”, “Diverse”, “Verschiedene” and the like, or albums without an album artist by many different artists) are looked up by their title alone; additions such as “CD 1”, “1 v 2”, “\[Deluxe Edition\]” or “(Remastered)” are left out first. If that finds nothing, it searches a second time more loosely: artist and album name as a free search term, taking a result by this artist whose title holds the album name’s words – only a clear one. Names garbled by a change of character set (“Ã¼” for “ü”) are repaired for the search; your files stay as they are. Under an album without a match you see the closest answer of the services, for example “Apple: Artist · Title” – it shows what the service calls the album. If it fits, **Take over** takes its picture as the album’s cover (taken by mistake: “Cover from the internet · remove” in the player); that takes about a second per album, so a while for many albums. Your files stay as they are. Under such a cover the player shows “Cover from the internet · remove”: tap twice to remove a wrong cover, and that album is not looked up again. Under the switch in the account menu you see how many covers are loaded, how many albums had no match and how many are still waiting. A tap on “without a match” lists those albums; “Search again” asks once more right away, for example after you corrected the tags; “Exclude” (tap twice) leaves an album out of the search; under “excluded” “Search again” brings it back. **Search all again** after the numbers takes all albums without a match back into the search at once; they then count as waiting, and the background search asks for them again in the next minutes. While covers are looked up, the progress bar at the top shows a row “Album cover search”: how many albums were looked up already (loaded and without a match together), of all albums without a cover of their own. When no service answers for an album three times, it counts as “without a match”. When the search is improved, albums “without a match” are looked up once more: until then they count as “waiting” and the “Album cover search” bar runs along. Turning “Music & audio” off turns Artist, Album and Title off too. Only one of the three is on at a time; a second tap turns it off. The songs of an album always stand together in the list, in their order on the album, your favourites too; the albums themselves follow the chosen sort order. Music plays on when you close the player and search for something else: a bar at the bottom then shows ⏮, play/pause and ⏭. The grey × on the right stops the music and hides the bar. Tap its cover to get back to the player with the song playing; close it and you see its album. Choose another song there while music plays and it starts at once. It ends only when you start another title. The buttons with “15” next to play/pause jump 15 seconds back or on. The small gold bars below them move while the music plays. Above the cover you see which title of the list is playing, e.g. “4 of 12”. Below album and year, the format and bitrate are shown (e.g. “AAC · 256 kbit/s”; the bitrate is the average from file size and length). On the lock screen and in Control Centre, ⏮ and ⏭ go to the previous and next title. Held sideways, the cover is on the left and the player on the right. The player’s title bar fades out after 10 seconds; a tap in the player (not on a button or the cover), or the mouse at its place, brings it back. When a title ends, the next music title in the list starts by itself (photos and videos in between are skipped). The button on the right of the player switches **Repeat**: off (grey), the whole list (gold with a dot) or this title (gold with a “1”) or **Shuffle** (gold with crossed arrows): the songs of the list come in a random order, each once, then a new round starts; ⏮ goes back the way it came. Swiping and the arrow keys follow the button the same way. The star beside it plays only the list’s favourites (gold = on); it is faint when the list has none. A tap on the volume button opens a slider above it: the very bottom is mute; the × at the foot of the slider mutes at once. After 5 seconds untouched it closes by itself. The volume holds for every title. Place names and album covers from the internet are only there when an administrator allows them in Nextcloud’s Administration settings under “Fundus”; otherwise both switches in the account menu are greyed (“Switched off by the administrator”). Fundus always plays music on the device itself; it does not hand it on to AirPlay speakers. iPhone and iPad let no page set the volume – there the button only mutes, and the device’s buttons set the volume. With a trackpad or Magic Mouse one swipe turns exactly one title.
- **Program files** (e.g. .py, .c, .js, .swift, .asm, .bas – about 190 languages) open in MiniMark too, with the code in colour. The filter lists them all under **Code**.
- The **magnifier** (on a computer also **⌘F** or **Ctrl+F**) searches the open text, PDFs and text files too. In the list, ⌘F goes to the search field. If you searched in Fundus before, your search word is already in the field – on a computer with the cursor in it, so ↩ and ⇧↩ go to the next or previous place at once – otherwise the word you looked for last; tap the field and the words you looked for lately show below it – tap one to take it, × removes it from the list. It is the same list as when you search in MiniMark. The magnifier follows the same rules as Fundus' search, so it finds the same places.
- With photos and pictures, swipe or use the arrows to go to the next one. The **(i)** at the top shows when and where a photo was taken, with which camera and settings; for videos their length and size. It stays open while you page through. To close it, tap the (i) or the handle, or pull the panel down by its handle. On the Nextcloud page the (i) sits in the photo's row.
- **Word, Excel and PowerPoint files** (LibreOffice too) open in **Nextcloud Office** in the app. You can read and edit them there; changes are saved automatically. On the Nextcloud page, Nextcloud opens them in Nextcloud Office itself.
- Zoom **PDFs** with two fingers or a double tap (the next double tap goes back to page width); on a computer with Ctrl/⌘ + mouse wheel, the trackpad or a double click. The page you are looking at is shown at the bottom.
- **Share** sends the file or a link. A public link is valid for two days and is read only.
- **Properties** shows and changes the tags and other details of a note or clip.

## Collecting

The **+** button opens “Collect”. Choose what you want to keep:

- **Note**: free text.
- **Link**: a web address. Fundus keeps the page's text with it.
- **Clip**: a web page with text and pictures, or just a marked part of it. If the address is a PDF, Fundus keeps the PDF itself as a document; the search finds its text.
- **Document**: Markdown, Word, PDF or HTML, as the original or turned into a clip.
- **Photos**: with the date and, if known, the place they were taken.

You choose a folder and can add a title and tags.

## Fundus+: collecting web pages directly

With Fundus+ the page you are reading goes into Fundus with one click, including articles you are signed in to. You set it up under **Manage “Fundus+”**:

- **Bookmark** for Safari and other browsers on a computer.
- **Chrome extension** for Chrome on a computer.
- **iOS shortcut** in the share menu of iPhone and iPad.
- **Android**: once installed, the Fundus app appears in the share menu.

## Settings

- **Language**: German, English or automatic.
- **Place names**: for photos that only have coordinates, Fundus looks up the place. Only the coordinates are sent. Off by default.
- On the Nextcloud page: **Exclusions** set which files and folders Fundus does not read. **Re-read files** brings the search up to date.

## Keys on a computer

| **↑ ↓** | move the blue frame in the list |
|---|---|
| **Enter** | open the marked entry |
| **↑ ↓, Page ↑ ↓** | scroll an open note or clip |
| **Esc** | back to the list |
| **← →** | browse photos, videos and music |
| **Space** | play or pause a video or music |
| **Media keys** | with a video or sound file: play/pause; ⏮ to the start, again: the previous one; ⏭ the next one (no effect with photos) |
| **⌘P / Ctrl+P** | print the open file |

## Good to know

- New notes and clips can be found within seconds. Other new files are read in the background, which can take a few minutes.
- For very long texts, Fundus puts only the beginning (about one million characters) into the search.
- **Scanned PDFs** (pictures without text) are found only by their name and folders – unless an administrator switched on **text recognition** in the Nextcloud administration settings under “Fundus”. Which of your PDFs are recognised you choose yourself in Nextcloud’s personal settings under “Fundus”: a switch, the folders to recognise in (all by default) and folders to leave out (e.g. /Musik); separate several folders with ; or ,. There you also switch on “Enlarge small scans” (more accurate for phone photos, but slower; off at first). Then such PDFs get an invisible text layer in the background and can be found by their contents. The file is replaced; the original stays in the file's version history in Nextcloud. It takes a few seconds per page, so many scans take a while; while PDFs wait, the progress display at the top shows a row “Text recognition” with your PDFs and the pace (“… per hour”). Recognised PDFs show “OCR” in the list; if it failed, a red **OCR** with “failed” appears (point at it for the reason). In the filter, “OCR” shows only the PDFs that went through recognition. The file then stays unchanged and the other PDFs go on. If the result did not look right (almost empty, other page count, unreadable – smaller than the original is normal), it lies beside the file as “….ocrmypdf\_error.pdf” (“Scan.pdf” becomes “Scan.ocrmypdf\_error.pdf”; it opens like any PDF) for you to look at; it goes once the PDF is recognised later. Only when Nextcloud could not keep the original or saving failed does recognition stop for all, with a notice in the administration settings. There all failed PDFs are listed too, with date, reason and a link that opens their folder in Files. In the app’s PDF viewer an **OCR** button then sits left of the magnifier: it lays the recognised text visibly over the scan, so you can judge the recognition; pointing at it tells the date.
- Fundus only shows files you have access to. Your files and the search stay on your Nextcloud server.

## Installing

### The Fundus web app

Open Fundus on your Nextcloud web page and choose **“Open or install Fundus in the browser”** in the menu (☰). The first time, you sign in once with your password and confirmation code; after that Fundus stays signed in. Then install the page as an app:

- **iPhone and iPad** (Safari): share button → “Add to Home Screen”.
- **Android** (Chrome): Chrome menu (⋮) → “Install app” or “Add to Home screen”.
- **Mac** (Safari): “File” menu → “Add to Dock”.
- **Mac or PC** (Chrome): install icon on the right of the address bar, or Chrome menu → “Cast, save and share” → “Install page as app”.

### The helpers for collecting (Fundus+)

Everything you need is in Fundus under **Manage “Fundus+”** (app: account sheet, Nextcloud page: menu). Set up only what you need on your devices:

- **Bookmark on a computer** (Safari and other browsers): drag the “Fundus+” button onto the bookmarks bar. On a page you want to keep, just click it.
- **Chrome extension on a computer**: download and unpack it, and keep the folder. In Chrome open *chrome://extensions*, switch on “Developer mode” at the top right, choose “Load unpacked” and pick the folder. You then have a Fundus button next to the address bar and the keys Alt+Shift+F.
- **iOS shortcut on iPhone and iPad**: in Manage “Fundus+”, copy the server address, then download and add the shortcut. It asks for your Nextcloud's address: paste it there. Switch on once: Settings → Apps → Shortcuts → Advanced → “Allow Running Scripts” and “Allow Sharing Large Amounts of Data”. “Fundus+” then appears in Safari's share menu. When a Fundus update brings a new shortcut, you may have to delete the old “Fundus+” in the Shortcuts app by hand first, then add the new one as above.
- **Android**: no extra helper needed. Once the Fundus web app is installed, “Fundus” appears in the share menu of every app.
