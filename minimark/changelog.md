# MiniMark – Changelog

Version numbers read *marketing version (build)*, e.g. 1.2.5 (10) = 1.2.5.10.

## 1.4.5 (6)

- Update scripts: server addresses, user names and the push topic are no longer part of the package. They stand in
  a small file on your own computer (`~/.config/minimark/zugang.conf`, see INSTALL.md, 1.5). Passwords are not read
  from it.
- Comments, notes and test files contain invented examples only. Nothing changes in MiniMark itself.

## 1.4.5 (5)
- Copying a single link puts its bare address on the clipboard as plain text; addresses in longer text come without < >. Pasted into MiniMark, Mail or Word, the link keeps its name.
- Fixed: an address in < > with an & in it was shown as text instead of a link.

## 1.4.5 (4)
- Fixed: ⌘Q did not quit a Safari web app while a document in reading mode or a page of the page view had the keyboard. ⌘Q, ⌘H, ⌘M, ⌘W and ⌘, now always stay with the browser and macOS.

## 1.4.5 (3)
- Embedded in Fundus, MiniMark can take over its design: colors, corners and font of the controls and dialogs, light and dark. The document, print and export stay as they are; on its own MiniMark looks as before.

## 1.4.5 (2)
- The copy button of code blocks now works in the views without editing too: reading mode (Fundus), page view and standard Markdown view. Without a mouse it always shows there. A block split over several pages is copied completely.
- Fixed: the copy button did not turn blue when pointed at and showed no tick after copying.

## 1.4.5 (1)
- Fixed: printing from the page view in Safari (also as a web app and embedded in Fundus) put a blank sheet after every page. Safari counts whole points, so a page exactly as high as the paper spilled over.

## 1.4.5 (0)
- Project: the build and update script `update_electron.sh` is now called `update_minimark.sh`. MiniMark itself is unchanged.

## 1.4.4 (17)
- New help: short, with 49 pictures, in German and English. The question-mark button opens it as a Markdown tab, as the manual before. It covers setting up, the interface, each everyday task, a key table for Mac and Windows/Linux and what to do when something does not work.
- The complete manual stays as a reference; links in the help open it in a tab of its own, at the right heading (now also in the web version). It has been corrected where the program had moved on.
- In a dark document the help shows dark pictures; print, PDF, HTML and Word always get the light ones.
- Help and pictures are also there without a connection (web version: loaded in advance, about 3 MB; desktop app: included).

## 1.4.4 (16)
- Fix: a Markdown note that contains the text “⟦Base64 data …⟧” (e.g. a note about MiniMark) can be saved again. The check for lost Base64 data now only applies where data is folded, only to real marks (with a size), and ignores marks that were already in the file.
- A file whose own text holds the very same mark as a folded block is shown unfolded.
- When folded data really is missing, a dialog offers “Save as copy …” instead of a short notice; the original file stays untouched.

## 1.4.4 (15)

Fixed (1.4.4.14): a save while another was still writing was dropped, and the first then marked the later text as saved. Now a save that comes during writing is done right after, with the text as it is then – never two writes of one file at once. A file is marked saved only if its text is still the one written; a failed write keeps the save waiting behind it. Only while the question „changed outside“ is open does a further save do nothing.

## 1.4.4 (14)

The last two browser dialogs are MiniMark's own now: the question when a file was changed outside (also embedded in Fundus) and the question when closing a tab with unsaved changes. While the first is open a second save does nothing; „Cancel“ writes nothing and the text stays changed. The tab closes only after the answer. The browser's own warning when leaving the page with unsaved text stays (browsers allow no other there).

## 1.4.4 (13)

Mermaid diagrams: a code block with the language mermaid is drawn as its diagram (light and dark design); a click opens its text for editing, a faulty diagram shows its error. The file keeps the plain code block. Print, PDF, HTML and Word get the diagram as a picture. Mermaid (MIT) is bundled and loaded only for documents that contain a diagram. Desktop app: Electron 45.8.2.

## 1.4.4 (12)

Long Base64 data in text and code files (a JSON with a logo and a whole PDF as Base64, data:…;base64,… addresses, Base64 blocks in e-mails and PEM files) is shown as one line ⟦Base64 data, size – kept unchanged when saved⟧ and written back byte for byte when saved. Such files now open many times faster; highlighting and search skip the data. The line cannot be edited; a file whose data is missing for a line (an old recovery copy) is not saved. Markdown documents are unchanged (their data addresses are pictures).

## 1.4.4 (11)

In Fundus' capture dialog (embedded note) the toolbar starts folded on every device, from the first frame on – more room to write. The saved toolbar setting stays as it is; Fundus' viewer and MiniMark on its own are unchanged.

## 1.4.4 (10)

Saving no longer asks „changed outside the editor“ when the file only got a newer time but still holds what was loaded or last saved (touched by a sync client or the server). When the content really differs, the question now also tells when the file was changed and when it was loaded or last saved here.

## 1.4.4 (9)

PDF import improved with a report made by Hancom PDF (HWP): tables made of shaded cells (no visible lines) become real tables – also with a heading cell over all columns and white rows between shaded ones; multi-line cells are joined. A box mark before a short bold or larger line („□ Synopsis“) is a heading, not a task; a list mark on a larger line of its own, with no list around it and a gap or table after it („◦ Black Boxes“), is a subheading. In documents whose paragraphs start with an indented line and whose lines end unevenly, a short line no longer ends its paragraph. A paragraph going on on the next page is joined (in all documents: no sentence end before, a small letter after). Checked against 37 earlier sample PDFs: simple texts and lists unchanged.

## 1.4.4 (8)

Embedded in Fundus, ⌘+ / ⌘− / ⌘0 (Ctrl on Windows/Linux) are left to the browser, which zooms Fundus as a whole; MiniMark's own zoom stays on the −/+ buttons in the status bar and the trackpad. Elsewhere unchanged.

## 1.4.4 (7)

Saving into Nextcloud tries again when the file is locked for a moment (HTTP 423 or 503, e.g. while Fundus indexes it) – after 0.5, 1, 2 and 3 seconds; only if it is still locked then, a plain message asks to save again. Fundus can trigger saving ({save:true}), the same as ⌘S / Ctrl+S, when ⌘S is pressed outside MiniMark.

## 1.4.4 (6)

Reading place for Fundus: getPos also reports fy, the share of the top block that is cut off (0…1); setPos with fy cuts off that share of the block's current height at every placing while held, so the place stays right when pictures got smaller or larger after the width changed.

## 1.4.4 (5)

Fundus can ask for the reading place ({getPos} → {pos:{i,off,y}}) and set it ({setPos}) when it loads a document again after another view: the place is held while pictures above it load, ends at once when the reader scrolls, touches, clicks or types, falls back to the scroll position or the end when the block is gone, and wins over the start position and the jump to the first search mark.

## 1.4.4 (4)

LaTeX import compared with a compiled PDF: drawings of the picture environment (\put, \multiput, circles, lines, arrows, ovals, Bézier curves, boxes, text) are embedded as a picture; theorems defined with \newtheorem are numbered (Theorem 1 (Name).), equations are numbered at the right edge like LaTeX; own environments (\newenvironment) are used as defined; \item[label] shows the label instead of the number (a bullet stays a list item); symbol-only formulas ($\bullet$, $\Box$) become characters; \LaTeX in the title stays; a lone " prints as ”; a nested list no longer makes its list loose; {\sf …} is no longer reported. Numbered formulas (\tag) now show their number at the right edge instead of over the formula.

## 1.4.4 (3)

LaTeX import improved with real-world files: example sentences (\enumsentence, \ex, glosses with \shortex/\exg) become numbered examples with an aligned two-row table and the translation in quotes; trees (\node, tree-dvips) become tables, connecting lines are named in the hint; small caps become capitals; simple sub/superscripts and primes right after a word (John$_i$, C$'$) become text instead of raw dollar signs; stray line breaks (\\) at paragraph ends no longer show; text after \end{document} is ignored as in LaTeX. Fixed: a table containing `$'` or `$&` in a cell broke when the document was shown.

## 1.4.4 (2)

LaTeX import: File → Import → “LaTeX File …” (also in the desktop app's menu) converts a `.tex` file into a new Markdown document – own converter, no new library. Title, author and date (header and heading), chapters and sections, bold/italic/typewriter, lists (also nested and description lists), formulas (stay TeX, align/gather/eqnarray as display formulas), tables (with alignment and merged cells spread), figures with captions (pictures beside the file embedded in the desktop app), footnotes, links, quotes, code blocks with language, page breaks, references to sections as links, citations and bibliography, umlauts, accents and quotes, and simple own commands (\newcommand, also in formulas). What cannot be taken over (included files, .bib, unknown commands' formatting) the hint names. Opening a `.tex` file still shows its source.

## 1.4.4 (1)

In Nextcloud – embedded in Fundus and as MiniMark's own Nextcloud app – MiniMark no longer presents itself as a web app of its own: no manifest, no home-screen title and icon (taken out at the very top of the page) and no service worker; one registered earlier for MiniMark's folder is signed off and its caches deleted. On the iPhone a tap on the Live Activity of Fundus' music player opened MiniMark instead of Fundus. On its own (web app, desktop app) nothing changes.

## 1.4.4 (0)

Embedded in Fundus on the iPhone: the find bar (opened with a search term) stood far below Fundus' title bar – iOS reports the screen's safe area (about 59 pt) inside the frame too. In Nextcloud (Fundus and MiniMark's own Nextcloud app) the bar now keeps only its 8 px; Fundus keeps the safe area. MiniMark on its own (web app, desktop) is unchanged.

## 1.4.3 (0)

Release for the Nextcloud app store (with Fundus). It contains the licence (AGPL-3.0-or-later), Hunspell under the LGPL 2.1, only Unicode emojis (no pictures from GitHub) and Extended MD always on in Nextcloud: embedded in Fundus and now also in MiniMark's own Nextcloud app („Open with MiniMark“) – no question to switch it on, no hint bar, the switch in the settings shown on and locked. The app keeps opening files as before (no Fundus one-file mode). In Nextcloud the setup dialog „Choose your way of working“ no longer appears on start or after an update either (from the settings it still opens).

## 1.4.2 (1)

Embedded in Fundus (reading, editing, collecting), Extended MD is always on: the question to switch it on (it came up after an update) and the hint bar no longer appear; the switch in the settings is shown on and cannot be changed there. MiniMark on its own keeps its setting.

## 1.4.2 (0)

Prepared for publishing (Fundus in the Nextcloud app store):
- Licence: MiniMark is free software under the GNU Affero General Public License, version 3 or later (AGPL-3.0-or-later) – file `COPYING` (project, web package, Nextcloud app), notice at the top of index.html, licence and author (Jo Fabry, info@jofabry.de, project page) in manifest.json, the desktop app's package.json and the Nextcloud app; new chapter „Licence“ in the manual.
- Hunspell (spell checking) is used under its LGPL 2.1 option instead of the MPL 1.1 (not compatible with the (A)GPL); licence text and notice changed, with where the changed source and the build script are.
- Emojis: GitHub's own picture emojis (:octocat:, :shipit: …) are gone – they loaded pictures from github.githubassets.com (a connection to an outside server without asking, third-party copyright). Only Unicode emojis remain; such codes stay as text.

## 1.4.1 (0)

New version number 1.4.1 – no change in function compared to 1.4.0 (16). It sums up the 1.4.0 series: all highlight.js languages and „Open with MiniMark“ for code files in Nextcloud, files with a binary part kept byte for byte, the find bar with Fundus' search rules, marks in the text view at any size, recently used search terms, smooth steps between hits, keys to the document and thin scroll bars when embedded.

## 1.4.0 (16)

Embedded in Fundus on Windows and Linux: thin, quiet scroll bars (`scrollbar-width: thin; scrollbar-color: rgba(128,128,128,.45) transparent`) for the document and every scrolling part, page view included – as in Fundus 1.1.0.81. macOS, iOS and MiniMark on its own are unchanged.

## 1.4.0 (15)

Stepping to the next or previous hit glides like a jump to a link or a contents entry: ↩ / ⇧↩ in the find bar, its ⌃ ⌄ buttons, F3 / ⌘G – in the editor, the text view and the page view, and the ⌃ ⌄ of Fundus' marks. The first hit while typing is still placed at once; with “reduce motion” in the system nothing glides.

## 1.4.0 (14)

Keys in the document (reported from Fundus 1.1.0.57):
- New message `{mmFundus:{focusDoc:true}}`: puts the focus where the arrows, Page Up/Down, space and Home/End scroll the visible text – in every view (reading, text view, page view; reading and editing: the caret). Closing the find bar with Esc or × gives the keys back the same way.
- Reading mode of the text view (code files): the keys scroll the text directly, like the reading view – no caret moving line by line any more (also after a click into the text); no caret shown. Editing keeps the caret. Space scrolls in reading mode (it was blocked).
- The layer with colours and marks moves with the text at once on every scroll (keys, wheel, bar, jumps), not only in the next frame.
- Desktop app: built with Electron 45.6.1 (was 45.6.0).

## 1.4.0 (13)

Find (reported from Fundus 1.1.0.47):
- Hidden text no longer counts: hits in the folded header box (document properties) or other hidden parts are neither counted nor jumped to – the counter matches what can be seen; unfolding the box brings them in. A formula is found once (not again in its hidden MathML). Same for Fundus' marks.
- Marks in the text view at any size: over 3 MB the marks were missing. Large texts (over 1 MB) now get the plain layer in parts like code files; over 3 MB only while there are marks to show (measured with 7 MB: always on, it doubled opening and typing time) – the marks come after a moment.
- Typing in the find field of a large document (over 200 000 characters) searches after a 300 ms pause, not on every key; ↩, the arrows and replacing search at once.

## 1.4.0 (12)

Find and replace: recently used terms (like Fundus' search and PDF bar). Clicking into the find or the replace field shows the last 10 terms below it, newest first; typing narrows the list, ↓/↑ and ↩ or a click/tap take one (searching at once), × removes one, Esc closes the list (a second Esc the bar). On touch devices the list opens only once the field has the focus (else iOS drops the tap). A term is kept when it is used: ↩, replacing, or 3 seconds of rest with hits; up to 30, shared by all tabs and the copy in Fundus.

## 1.4.0 (11)

Desktop app: built with Electron 45.6.0 (was 45.5.0, a maintenance release). No change to MiniMark itself.

## 1.4.0 (10)

Text view (code files – JSON, .sh, .js …): the find bar now marks its hits on the text as in the editor, all yellow and the current one orange – with and without syntax colours (the marks sit on the layer that draws the colours), up to 3 MB; larger files show the current hit as the selection and the context line as before. Fundus' marks (`#…&find=`) now work in the text view too: marked, the first hit in the upper third, the ⌃ 1 / n ⌄ bar; typing ends them. Typing in the text while the find bar is open no longer moves the caret to the current hit.

## 1.4.0 (9)

Files that are not only text open again instead of being refused (1.4.0.4 refused them):
- Binary data behind text (an install script with its archive, e.g. `fundus_installer_vX.sh`): the text opens normally, editable and in colour; the binary part shows as one line `⟦binary data, 14.5 MB – kept unchanged when saved⟧` that cannot be edited and is never saved – in its place the bytes are written back unchanged (checked byte for byte, also over Nextcloud and in the desktop app). If the text before them would not come back exactly (not UTF-8, mixed line ends), the file is read only: saving is blocked with a note.
- Single control characters in text (e.g. a PDF turned into Markdown, some hundred of them) no longer mark a file as binary: they are taken out when it opens, with a note; the file changes only when saved. Binary now means a stretch where a fifth of the characters are control characters or invalid bytes, or with NUL characters.
- The PDF import (and every other import) no longer writes control characters into the Markdown.
Only files that are no text from the first line on are still refused.

## 1.4.0 (8)

Fundus' search rules: typographic quotes mark a word sequence too – `"` `„` `“` `”` `«` `»`, each opening and closing, also mixed (iPhone keyboards type `„…“`); `„long term“` now finds what `"long term"` finds (was 0). Embedded find bar and Fundus' marks.

## 1.4.0 (7)

Fundus' search rules, as amended: within a term, a hyphen, dashes (U+2010–U+2015) and “/” count like a space – `long-term` finds the same as `"long term"`. The input is split exactly as in Fundus (`"…"` one term, an unclosed `"` runs to the end, else each word); a term counts from 2 characters without `*` and `?`. Applies to the embedded find bar and to Fundus' marks.

## 1.4.0 (6)

Embedded in Fundus, the find bar now searches by Fundus' rules, so its count matches Fundus' hit list and PDF bar (Fundus: 105–114 places for "long term", MiniMark found 3): case does not matter, words count each on their own and as word starts, "quoted words" as a sequence with any non-letters between them (long-term, Long-Term, a hyphen at a line end, also from one paragraph into the next – such a hit is not replaced), `*` and `?` as wildcards, words under 2 characters left out. The quotes stay in the field. Opened by Fundus with a term, the bar starts at the first hit (1/n), not at the caret. Ticking “regular expression” searches as before; MiniMark on its own is unchanged.

## 1.4.0 (5)

Embedded in Fundus: the magnifier can now bring Fundus' search term along (`{mmFundus:{find:true,text:'…'}}`). MiniMark puts it into the find field if that is empty, searches at once like after typing and selects it, so typing overwrites it. Without `text` nothing changes; a term already in the field stays.

## 1.4.0 (4)

Fixed – a file that is not text under a text or code name (Fundus: the 15 MB installer `fundus_installer_v1_1_0_4.sh` – a script with an archive behind it) made MiniMark hang: the archive bytes were shown as 15 MB of characters (13 s in Chromium, far longer in the desktop app). MiniMark now recognises where a file stops being text (a NUL character or many control characters) and does not open it, with a note naming the line – saving it as text would also have destroyed it. Text in another encoding (Latin-1) still opens. Embedded, Fundus gets `{error}` with that note, then `ready`.

## 1.4.0 (3)

New – Nextcloud app: "Open with MiniMark" in the Files app's menu (…) also for code files – the same endings and names MiniMark opens as code (about 250 endings and names such as Makefile, CMakeLists.txt, nginx.conf, Jenkinsfile; upper or lower case alike). The list is taken from MiniMark's own when the package is built, so both always agree. Web pages and pictures (html, htm, svg) stay out, and a .ts file that Nextcloud knows as a video is not offered. The file opens in the code view with colours and is saved as it is. Clicking the file itself still opens Nextcloud's viewer.

## 1.4.0 (2)

Fixed – uploading the web version stopped at the new language files: the folder vendor/hljs/ did not exist on the server yet, and the upload creates folders only from a fixed list. Now every folder of the files to upload is created first. Because the upload stopped, the Nextcloud installer was not built and uploaded either – it follows again after the web version.

## 1.4.0 (1)

New – all languages of highlight.js for code files and code blocks (Jo, Fundus 1.1.0.2): besides the 36 built in, 157 more – assembler (x86, ARM, AVR, MIPS), BASIC, Pascal/Delphi, Fortran, Ada, Haskell, Erlang/Elixir, Scala, Dart, Julia, MATLAB, Lisp/Scheme/Clojure, OCaml/F#, PowerShell, batch files, Groovy/Gradle, CMake, Nginx/Apache configuration, Protobuf, LaTeX, VHDL/Verilog, Arduino and many others. Each comes as a file of its own and is loaded only when a file or code block of that language is shown, so starting MiniMark stays as fast and small as before (iPhone); once loaded it is kept for offline use. About 250 file endings and some fixed names (CMakeLists.txt, nginx.conf, .htaccess, Dockerfile, Gemfile, Jenkinsfile …) open as code. Endings with two meanings: .m Objective-C, .pl Perl, .s ARM and .asm/.inc x86 assembler, .v Verilog, .pp Pascal. COBOL is not part of highlight.js. For Fundus: `CODE_EXT` and `CODE_NAME` keep their form; .html, .htm and .svg are no longer in `CODE_EXT` (separate list for MiniMark itself, behaviour unchanged).

## 1.4.0 (0)

New version number 1.4.0 – no change in function compared to 1.3.9 (26). It sums up the 1.3.9 series: MiniMark as a Nextcloud app with its own installer and the Nextcloud file picker, large documents built in slices, the HTML import, the improved PDF import and the find bar in embedded use.

## 1.3.9 (26)

Changed – manual: "MiniMark as a Nextcloud app" and "Embedding in Nextcloud (Fundus) – address parameters" moved from chapter 1 to a new last chapter 20 "MiniMark as a Nextcloud app" (German and English).

## 1.3.9 (25)

Improved – the end of building a large document (Fundus on the iPhone: the progress stood at 95 % for 5–6 s, nothing could be scrolled). Measured with the 40 MB "Flughandbuch" (Chromium, reading mode): the finishing steps took 0.45–0.6 s in two long pieces. Now `{build}` reaches `done = total` as soon as everything is in the page, followed by the new message `{finish:true}` (Fundus can show "Finishing"), then `ready`. The finishing steps run one by one with pauses between, so the page stays scrollable; the start of the build is split the same way (was 0.4 s at once).
- Wide tables with a heading running into empty neighbour cells are measured together instead of one by one – each had cost a layout of the whole document (0.1 → 0.06 s for the "Flughandbuch"). Same result (checked on 21 documents).
- Reading mode: the object marks (frames, grips, picture badge) are drawn when editing begins; the undo start and the text to compare with already waited for it.

## 1.3.9 (24)

Fixed – iPhone: the 40 MB "Flughandbuch" ended the web view shortly before its build was complete (since 1.3.9.22). While a large document is built, MiniMark kept the whole text several times over until the very end – the text with the caret marks, its lines, every block's HTML and at the end the whole page once more as one piece. Now each block's text is released as soon as it is in the page, the whole page is no longer joined at the end, and the rest is released before the last steps. Measured in Chromium: memory peak while opening for editing 1.9 → 1.7 GB (as with 1.3.9.21 in one go), reading mode 1.1 GB (one go: 2.0 GB). Not yet checked on an iPhone. `&build=0` in the address builds a document in one go as before, to compare.

Improved – Nextcloud file picker: a name cut off at the column's edge shows completely in a tooltip on hovering (with its folder under Favorites and Recent). On a low window the list gives way, so the buttons always stay in reach (before they could end up below the window).

## 1.3.9 (23)

Changed – Nextcloud app: "Open with MiniMark" in the Files app now opens MiniMark in the same browser tab (or app window of a desktop app) in place of the Files app, no longer in a new tab. Files opened before come back as MiniMark's tabs; the browser's Back returns to the Files app.

## 1.3.9 (22)

Improved – large documents are built in slices (Fundus: the 40 MB "Flughandbuch" with 346 scanned pages). Before, MiniMark turned the whole file into the page in one step and the page (and Fundus around it) froze for about 5 seconds. Now the start of the document shows after a moment, the rest follows in slices of about 40 ms, scrolling and touches work meanwhile, and the whole is faster (reading mode 5.4 → 4.0 s, longest pause 4.7 s → 0.35 s; measured in Chromium on a computer, not on an iPhone). From 600 000 characters; smaller documents as before. The result is the same as before (checked on 21 documents, three caret positions each); a document with an unclosed HTML tag in its text is built in one go as before.
- While it is built, the document cannot be changed, saved or searched – a note says so; Fundus' "edit" and "find" wait until it is complete. Opening another file stops it.
- New message to Fundus: `{build:{done,total}}` – progress of the build in characters of the text, at most ten per second, the last one with `done` = `total`, sent after the loading progress (`progress`) and before `ready`. Alone (not embedded) a short note shows the per cent.
- Also faster in the reading mode for every document: the undo start, the text to compare with and the caret position are taken only when editing begins; the check for old picture placeholders asks then too (no question in the reading mode). Linked pictures: the document is no longer copied once more when it has none.


New – Nextcloud file picker in the Nextcloud app (and in Fundus' MiniMark when it opens in a tab of its own). Open, Save as, the first save of a new document and the exports now open a picker for the Nextcloud files: all files, favorites and recently used, folder path, new folder, search in the folder, several files at once. PDF, Word and HTML are converted as on import. The device's own dialogs stay one click away ("Open from device …", "Save on device …").

Fixed – Nextcloud app: "Open with MiniMark" did not appear in the Files app's menu with current Nextcloud versions (they keep their menu entries in a new place; MiniMark now registers in both).

## 1.3.9 (20)

New – MiniMark as a Nextcloud app. A single installer file (minimark_installer_vX_Y_Z_B.sh) installs or updates it on a Nextcloud server – snap, normal installation or Docker container; it finds Nextcloud by itself and checks its own checksum first. Nextcloud then shows "MiniMark" in its menu, and the Files app offers "Open with MiniMark" for .md and .txt files (clicking a file still opens Nextcloud's own viewer). Saving writes back into the Nextcloud file. New documents started inside MiniMark are still saved on the device.

## 1.3.9 (19)

Fixed – iPhone/iPad: on opening a file the whole window zoomed in, toolbar included. Safari zooms when the caret goes into text smaller than 16 px – a document shown at paper width on a phone is that small. MiniMark now tells Safari not to zoom by itself (on iPhone/iPad only); zooming with two fingers still zooms the document alone.

## 1.3.9 (18)

Fixed – PDF import ran out of memory with large scanned documents (Jo: a 445-page scanned manual with text recognition crashed the tab after 45 s, in Fundus and alone):
- pdf.js kept every page's decoded pictures until the end – each page now gives them back as soon as it has been read, and every drawing surface is emptied at once. The manual: at most about 0.8 GB instead of 5.7 GB and a crash; done in about 4 minutes.
- A scanned page with recognised text is taken over as text; the scan picture of the page only where the page is mostly picture (a map, a drawing), smaller.
- Pictures have a budget (about 40 MB in the document): with many pictures each gets smaller so that all fit; beyond it a picture is left out and the import says how many.
- A PDF of more than 1500 pages is refused with a message (“PDF too large to convert: … pages”), also to Fundus as the import's error.


PDF import – magazine pages (a magazine page as a clip):
- Text in two columns came out one paragraph per line in the left column: a line now ends its paragraph by the right edge of its own column, not the page's – for columns of running text (forms and address blocks as before).
- Words broken at the line end are joined again also when the hyphen is set in another font or spaces stand around the break (“Pferdestär- ken” → “Pferdestärken”); after capitals or digits the hyphen stays (“US-amerikanisch”, “8-jährig”).
- Columns under a picture over the full width (an article's first page) were read across both columns as a table; now column by column. Running text in columns the column search misses is no table either.
- Hidden text smaller than a point (the magazine's licence marks “%20va1” on every page) is left out.
- An article's running head on its pages (“IM TEST   Article title …”, smaller than the text, in the page's margin) is left out.


Desktop app: when the system refuses a save, the refused step (temporary file or replacing the document) and the file are written to the app's start log (launch.log), to find the cause.

## 1.3.9 (15)

Fixed – desktop app: saving into a cloud folder (Nextcloud, under ~/Library/CloudStorage on the Mac) failed with “not permitted (EPERM)”. MiniMark saves by writing a temporary file beside the document and then putting it in the document's place; some folders refuse that while they allow writing into the document itself. If so, MiniMark now writes the document in place.

## 1.3.9 (14)

PDF import – printed tables of contents (Jo: a thesis' contents over five pages came out as tables, headings and stray page numbers):
- A printed table of contents is recognised as such: lines ending in dot leaders and a page number (or a page number at the right edge), over several pages, with running headers and footers between them.
- It becomes MiniMark's own table of contents: a nested list, the level from the outline number (1, 1.1, 1.1.1 …) or the indent; dot leaders gone; entries broken over two lines joined, a page number standing alone on the next line goes with its entry. Entries whose heading is in the document link to it; MiniMark's page view gives the page numbers.
- Lists of figures and tables become a list keeping the printed page numbers (“Figure 3 … · 26”).
- None of these lines becomes a heading, a table or a stray contents box any more; the contents' own title is no entry.

Fixed – PDF import:
- A number standing alone in the middle of a page of contents was dropped as a page number.
- The front matter's page numbers in roman figures (“iv”) stood between the pages as text.
- A table without frame over three pages and more (a list of abbreviations) was cut into two.


New – a × in the find and the replace field empties it; the caret stays in the field (on iPad/iPhone the keyboard stays). It shows only while there is text in the field.

Fixed – iPad/iPhone/Safari: while typing a search word, the marks of the shorter words before (“R”, “RS” for “RSA”) stayed until the page was scrolled. Safari does not repaint the places a mark has left; MiniMark now has the document painted anew after every change of marks – search, Fundus' marks, multi-selection, spelling, KI reference.

## 1.3.9 (12)

New – find bar when embedded in Fundus (Jo):
- Message `{mmFundus:{find:true}}` opens the find bar in reading and in editing mode, also with the toolbar folded; caret into the field. Already open: the field gets the focus with its text selected. `{find:false}` closes it. MiniMark reports `{find:true|false}` at every opening and closing (message, keys, ×, Esc), so Fundus can show its magnifier as active.
- Reading mode: the find bar works – typing, hits marked, next/previous, Esc/× closes. Replacing, the options and everything else that changes are hidden; the document stays locked. ⌘F/Ctrl+F opens it there too, ↩, F3 and ⌘G go on. The first hit is searched from what is in sight.
- Fundus' own search marks (`&find=`) and the find bar: only one of them is open; an own search replaces the marks and the other way round.
- Switching between reading and editing keeps the bar open with its text; replacing comes and goes.
- Jumping to a hit is remembered for Back/Forward like the other jumps (everywhere, not only embedded).
- On touch devices in the frame, a hit is placed in the upper part of the view, above the on-screen keyboard.

New – F3 / ⇧F3: next / previous hit (everywhere), in addition to ⌘G / ⇧⌘G.

## 1.3.9 (11)

New – HTML import (Jo):
- File menu › Import › “HTML File …” (desktop app: File › Import). Opening an `.html`/`.htm` file in any way (Open, drag and drop, “Open with”, recent files) now imports it as a new document “Name.md”, like Word and PDF – before, it opened as source text.
- Converted the same way as pasted HTML. Of a saved web page only its main content (`<main>`/`<article>`) is taken; menus, form fields, scripts and hidden parts are left out. The character set of older pages (e.g. Windows-1252) is respected. A page without a main heading gets its title as one.
- Pictures from the web stay linked, embedded pictures stay. Pictures beside the file are embedded by the desktop app; in the browser and in Fundus they cannot be read and are left out with a hint.
- Fundus note mode: `{import}` takes `.html` too.

Fixed – pasted HTML tables with merged cells (colspan/rowspan): the cells after a merged cell slid one column to the left. Merged cells now stay merged; cells spanning rows get empty cells below.

## 1.3.9 (10)

Changed – landscape pages in the editor and in reading mode (Jo: one landscape page squeezed all portrait pages):
- Every part of the document is now shown at the width of a portrait page. Before, the paper was as wide as the widest (landscape) page, and the whole document was scaled down to fit – the portrait text became small.
- The text of the landscape pages reflows to that width. A table wider than the text scrolls sideways on its own, the page itself no longer does.
- Unchanged: the landscape orientation stays in the file; the page view, printing, PDF and Word export show those pages in landscape as before.

Fixed – a full-width table wider than the text pushed past the right edge and made the whole page scroll sideways; it now scrolls on its own.

## 1.3.9 (9)

Improved – PDF import (Jo: letters converted badly; tested with 26 PDFs: letters, invoices, manuals, studies, checklists):
- Letterheads: two blocks side by side at the top (sender/address left, contact data/reference/date right) become a two-column part, left block before right – no longer read line by line into one, the address no longer a heading.
- Body size: fine print (a letter's legal notes under 8 pt) no longer counts as body text when larger text has a fair share.
- Logos drawn as lines (no picture in the PDF) are taken over as a picture.
- List marks drawn as small dark squares or dots, and symbol-font marks without a Unicode value, make list items; a list item's next lines stay in the item.
- Text set sideways in the margin (reference numbers, „Seite 1/6“) is left out – it was read into a line and widened the margins.
- Sums with rule lines (amounts, a line of dashes, the total, equals signs) become a borderless table with the amounts right-aligned; a line of dashes is no list item and no rule line in Markdown (also in the Word import).
- A line starting at the usual left edge is no longer taken for centred text; paragraphs set in as a whole keep their indent.
- Wingdings telephone, envelope and middle dot are shown as ☎ ✉ ·.

## 1.3.9 (8)

Fixed (Jo – Fundus):
- Reading mode: the Back / Forward buttons after a jump (table of contents, cross reference, footnote) show again – the reading mode's list of hidden editing marks (1.3.9.2) had taken them over from the print list. The shortcuts for Back / Forward work in reading mode too.
- Reading mode: a title page shows its header, footer and logo again; only its dashed editing frame and label stay hidden.

## 1.3.9 (7)

Fixed (Jo – Fundus):
- Reading mode on iPhone: about a second after the first touch the document jumped back to the start. After opening, MiniMark follows the caret for up to 8 s while pictures load and stops when the user touches, clicks or types – but its own listener for that was kept away by the reading mode's gate (1.3.9.2), so it went on following the (invisible) caret at the start. Now there is one central "user took over" time that all such followers ask; in reading mode nothing follows a caret at all. Holding a place while the layout changes keeps only where the reader is now, never a place from before his scrolling; the margin-change follower also ends on touch.
- Measuring aid (#diag=1): every write of the document position with its caller and old → new value, and jumps the browser made by itself with what happened just before (picture loaded, size changed, rebuilt); the last three show in the corner.

## 1.3.9 (6)

Fixed (Jo – Fundus):
- Reading mode on iPhone: the page flickered while scrolling. MiniMark put the frame's window back to the top on every scroll and visual-viewport event – during iOS' own scrolling and rubber band. Now CSS keeps the window still (the document area hands no scrolling or rubber band on to it), and the script only steps in while the start position is held and on a real size change (turning), and only if the page really moved. Once the reader has taken over, nothing reacts to scrolling any more.

## 1.3.9 (5)

Documentation (Jo – Fundus):
- Manual, section “Embedding in Nextcloud (Fundus)”: the Content Security Policy Fundus sets for its embedded MiniMark copy, what it demands and that new outside sources must be added to it. Tested under the rule: reading, editing and saving, note, Word/PDF/Markdown import, web page export, formulas, spelling (WebAssembly), code colours (worker), service worker – no violation. No change to the program itself.

## 1.3.9 (4)

Fixed (Jo – Fundus):
- Reading mode: the page jerked while scrolling since 1.3.9 (2). The gate that keeps edit tools away also kept a finger or click from the listeners that end holding the view (scroll guard, holding the view while pictures load, following along, smooth scrolling, …) – they pulled the page back. Such listeners are now marked as "the user takes over" when registered, and the gate always hands them the event, so a later one cannot be forgotten.
- Reading mode: the hover frames of borderless tables and column boxes are no longer set at all, instead of being overridden by a rule over every hovered element.

## 1.3.9 (3)

New (Jo – Fundus):
- Embedded (#embed=1): message {exportHtml:{id}} returns the document as currently shown (with unsaved changes) as one self-contained web page for sharing: {exportHtml:{id, ok:true, html, title}} or {id, ok:false, error}. Built like File → Export → HTML (pictures embedded, formulas as MathML, no editing marks), plus: no scripts and nothing loaded, links absolute (Nextcloud links with the server address), footnotes jump within the file and back, a line with source, author and date from the header under the title, reading width 720 px, full width with margin on phones.

Fixed:
- HTML export: the page is always light – for a reader with a dark system, dark text stood on the browser's dark background.

## 1.3.9 (2)

Fixed (Jo – Fundus):
- Reading mode (#embed=1&view=1): objects no longer react as editable – no selection frame, size handles, image badge, hover frame, menus, formula or code editing, gap lines or anchor marks, no dragging or dropping; for every object kind alike (images, tables, formulas, diagrams, code, callouts, footnotes, emojis). Selecting and copying text, opening links, jumping to footnotes and search hits stay. Switching to editing brings everything back.
- Technically: one gate in front of all event listeners keeps pointer, touch, drag, clipboard and selection events in the document away from MiniMark while reading.

## 1.3.9 (1)

Fixed (Jo – Fundus):
- Embedded: the reading mode (#embed=1&view=1) applies from the very first painted frame – no toolbar, tab bar or editing interface flashing while loading (Android, Chrome and Safari desktop). In note mode the tab bar no longer flashes either, and a toolbar folded by choice or on touch devices is folded from the start. Embedded, the stored colour scheme is not applied even for a moment.

Manual:
- New section “Embedding in Nextcloud (Fundus) – address parameters”: nc=, embed=1, view=1, note=1, find=, diag=1 and the messages to and from the embedding page.

## 1.3.9 (0)

Changed (Jo – Fundus):
- Embedded (#embed=1): the toolbar no longer shows the manual and settings buttons, and the colour scheme is always automatic (follows the system). The stored choice of MiniMark itself stays untouched.

## 1.3.8 (29)

Changed (Jo):
- An empty page no longer shows the hint "Start writing or open a file (⌘O) …" – everywhere, including Fundus.

## 1.3.8 (28)

Changed (Jo – Fundus):
- Import hints follow one rule for Word and PDF, everywhere: plain information (imported, images taken over, tables found, scanned pages, text recognition, page size) goes by itself after about 6 s or on scrolling/clicking; only hints about lost content (drawings, header/footer images, unsupported image formats) stay with × until acknowledged.
- Note mode (Fundus): the hint reads "“…” imported." without "not saved yet" – Fundus saves on capture.

## 1.3.8 (27)

New (Jo – Fundus):
- Note mode (#embed=1&note=1): Fundus can hand over a file ({import:{name, data}}). Word (.docx) and PDF go through the usual import (images embedded, extended form with header), Markdown/text (.md, .markdown, .txt) is read like an opened file. The content replaces the note (no new tab). Answer {imported:{ok:true, title}} (first heading) or {imported:{ok:false, error}}; the import's hints show as a toast; large PDFs report {progress:{loaded, total}} by pages.
- Word and PDF import share one way of converting and placing the document (menu and Fundus).

## 1.3.8 (26)

New (Jo – Fundus):
- Embedded (#embed=1): MiniMark keeps the Nextcloud files it has read in its own store (with their ETag), because Safari/iOS does not use its HTTP cache for them. On the next opening it asks with If-None-Match: "304" = unchanged → the kept copy at once (progress reports full immediately), "200" → the new file, kept anew. At most 50 files / 100 MB, least recently used out first. After saving the kept copy is dropped; when logged out (401/403) the whole store is emptied. The service worker leaves this store alone.

## 1.3.8 (25)

New (Jo – Fundus):
- Embedded (#embed=1): while the Nextcloud file is read, MiniMark reports the progress to Fundus as {progress:{loaded, total}} (bytes; total 0 if the size is unknown, e.g. a packed answer), at most about every 100 ms, the last one with loaded = total; then {ready} as before. For a loading bar with large clips.

## 1.3.8 (24)

Changed (Jo – Fundus):
- Nextcloud files are read with cache "no-cache" instead of "no-store": the browser asks again with the ETag, and an unchanged file comes back as "304" without content. Before, every opening loaded the whole file anew (2.4 MB clip on iPhone: 3.6 s each time). A file changed elsewhere is still read fresh. Writing is unchanged.

## 1.3.8 (23)

Changed (Jo – Fundus):
- Service worker: requests outside MiniMark's own folder are no longer handled by it but go straight to the browser – above all Nextcloud WebDAV files (/remote.php/dav/…), images from Fundus folders and /index.php/… (csrftoken). On iPhone/Safari a 2.4 MB clip took 5.4 s to read in embedded MiniMark because the worker passed the large answer through. Only MiniMark's own files stay in the offline store.

## 1.3.8 (22)

Fixed:
- Formulas: cancelling a new formula (Esc) or closing it empty left the cursor at the start of the document (and a paragraph turned into an empty formula was gone). The cursor now stays where the formula was, and the empty paragraph comes back. Esc on an existing formula puts the cursor behind it; a block formula followed by a list or table puts the cursor right of the formula.
- Tools that take the cursor out of the text (toolbar, menus, dialogs): the place of the cursor from just before is kept, so Safari/iOS can no longer move the insertion point meanwhile.
- Embedded (Fundus): the toolbar folding by itself (1.3.8.20) put the cursor back with a bare focus, which in Safari can jump to the start of the text; it now restores the kept place, and a tap into the text sets the cursor itself.

## 1.3.8 (21)

Changed (Jo – Fundus):
- Note mode (#embed=1&note=1): the new note is no longer shown in 9 pt, and using extended formatting no longer adds "schriftgroesse: 9pt" – the note keeps the size it is later read with in Fundus.

## 1.3.8 (20)

Changed (Jo – Fundus):
- Embedded editing (#embed=1, also note mode): a folded toolbar opened just to work (touch: fold button; mouse: slide-in at the top edge) folds again by itself once a tool is done (command run, menu or select closed), when you type on, or when you click into the text. The cursor goes back into the text. The saved "toolbar folded" setting stays unchanged.

## 1.3.8 (19)

New (Jo – Fundus):
- Note mode (#embed=1&note=1): an empty, nameless document to write in, editing at once, looking like embedded editing. Nothing is saved anywhere (no file, recovery copy or tab list); Save/⌘S do nothing, no question when leaving. MiniMark reports {ready, note}; Fundus gets the text with {get:id} → {get:id, md} (also from the text view), places the cursor at the end with {focus}, and hears ⌘/Ctrl+Enter as {submit}.

## 1.3.8 (18)

Changed (Jo – Fundus):
- „Fertig“ switches to reading at once; a change is saved behind it. If saving fails: the message as usual, back to editing, Fundus gets {edit:true, error}. Switching to editing again while a save runs waits for it, so nothing typed afterwards is marked as saved.
- Editing embedded: no tab bar (one file; its name is in Fundus' header). The „changed“ dot stays (status bar, hidden tab).
- Touch devices (iPhone, iPad, Android): editing embedded starts with the toolbar folded; the fold button at the top unfolds it. With a mouse everything stays as before. Decided by how the device is used (finger or mouse), not by the width.
- Everywhere: the folded toolbar slides in only for the mouse – on touch screens a tap near the top no longer leaves it over the text.

## 1.3.8 (17)

Changed (Jo – Fundus reading mode):
- The header box „Document properties“ (front matter) is not shown in reading mode – Fundus shows those details above the document. In editing it appears as before and can be opened; in the file it stays unchanged.

## 1.3.8 (16)

Fixed (Jo – Fundus reading mode, iPhone):
- Without search words the document started too low, with grey strips above and below. Most likely cause: inside Fundus' frame the iPhone still reports the screen's safe-area margins, which reading mode added around the document. Those margins are gone (Fundus looks after the screen edges); the app area is pinned to the frame; and the start position – the top – is held, like the first search hit, until the reader touches, scrolls or types (also after turning the phone, fonts loading or a late position change).
- Measuring aid: with &diag=1 in the link a small box shows page, visual viewport and document positions.

## 1.3.8 (15)

Changed:
- Desktop app built with Electron 45.5.0 (was 45.4.1).

## 1.3.8 (14)

Fixed (Jo – Fundus clip sent by e-mail):
- A file starting with a byte order mark (BOM) showed its header (front matter) as a bold paragraph instead of the header box – in the desktop app, which reads the mark as text. Now the header is found the same on every way in (web, desktop app, double click / Open with, Fundus), also with CRLF or CR line ends, spaces after "---" and "..." as closing line.
- Saving keeps the file as it was: byte order mark, line ends (CRLF/CR) and the header's own opening and closing lines.

## 1.3.8 (13)

Fixed (Jo – Fundus clips):
- An embedded picture with a title – ![Ballon](data:image/jpeg;base64,… "Ein Ballon") – did not show: the title was taken as part of the address. Now address and title are read apart as in CommonMark, also for 'title', (title) and <address>; the file keeps its own spelling when saved.

## 1.3.8 (12)

Fixed (Jo – Fundus):
- Embedded: a change could stay unmarked, so „Fertig“ saved nothing and leaving gave no warning. Now, as a net under all ways of changing the document (typing, pictures inserted/deleted/replaced, header box, text view, tables, Undo/Redo, AI results), any change of the content is compared with the loaded text a moment later and marks the file as changed. „Fertig“ checks the content itself before saving, also from the text view.

## 1.3.8 (11)

New (Jo – Fundus folders):
- Nextcloud files: relative pictures and links work. They are resolved against the file's folder in Nextcloud (Bilder/a.jpg, ../x.pdf; percent codes as in Markdown; never above the user's own folder). Pictures show; a missing one is marked as before; the file keeps the relative path.
- Links: inside Fundus a tap hands the file to Fundus (it opens it and leads back); in MiniMark's own tab a Markdown file opens as a new tab, anything else in a new browser tab. Web links and #marks as before; links typed in MiniMark behave the same.

## 1.3.8 (10)

Fixed (Jo – Fundus, iPhone):
- Reading mode jumped back to the start a few seconds after opening, with a grey strip on top. Cause: the on-screen-keyboard helper of the iPhone also ran inside the Fundus frame, took Fundus' header above the frame for a keyboard and pushed the page down. It now works only in MiniMark's own window; around a frame the embedding app looks after the keyboard.
- The first search hit now stays in place until the reader scrolls, touches or types (no time limit).
- Embedded: a new version is taken silently but the running page is never reloaded – it takes effect with the next file Fundus opens.
- The offline storage answers only from the current version's files (before, files of an older version not yet removed could be found).

## 1.3.8 (9)

Fixed (Jo – Fundus):
- Reading mode on the iPhone: the document no longer starts about 55 px too low. Only the document area scrolls, never the embedded page itself; the first search hit lands in the upper third even if the start position is applied a moment later or the bars vanish afterwards (until the reader scrolls). Switching back from editing keeps the reading position.

New (Jo – Fundus):
- Embedded (embed=1): a new MiniMark version is taken without asking (no update bar) and the page reloads as soon as nothing can be lost – in reading mode at once, otherwise after saving or switching back to reading mode. File, reading mode and search words come back from the link.

## 1.3.8 (8)

Fixed (Jo – Fundus):
- Reading mode on the iPhone: a grey bar of about 55 px stayed above the document (the toolbar's shell kept its old height). Now every bar above and below the document goes in reading mode, whatever it is, and nothing pads the top; switching to editing brings them all back as before.

## 1.3.8 (7)

New (Jo – Fundus):
- Reading mode for Fundus (#…&embed=1&view=1): only the document over the whole area – no tab bar, toolbar, status bar or side panels. The text cannot be edited (no cursor, no keyboard on the iPhone); selecting and copying work, links open with a tap (web: new tab, #marks: jump), search marks work as before.
- Fundus switches with messages: {mmFundus:{edit:true}} → editing as embedded, {edit:false} → unsaved changes are saved to Nextcloud first, then reading mode. MiniMark reports {ready, edit} and, if saving fails, {edit:true, error}. The reading position is kept both ways.

## 1.3.8 (6)

New (Jo – Fundus):
- Opened from a Fundus search (#nc=…&find=w1|w2|…), MiniMark marks the search words (yellow, the current place orange) and jumps to the first. A floating bar at the bottom steps through them (⌃ 3 / 12 ⌄, also Enter / ⇧Enter while not typing). Same matching as in Fundus (word stems run to the word's end, * and ?, phrases over line ends). The marks are display only – the file does not become "changed", Undo stays as it was; typing removes marks and bar.

## 1.3.8 (5)

New (Jo – Nextcloud app Fundus):
- Nextcloud: when Fundus ships MiniMark (…/fundus/minimark/), MiniMark opens files of the Nextcloud account from the link (#nc=<WebDAV path>) and saves them back there; the session remembers them. (Taken over from the Fundus session.)
- Embedded mode (#…&embed=1): only the one file from the link – no earlier tabs come back, the tab list and recovery copy of the normal MiniMark stay untouched, no „+“, the one tab cannot be closed; reloading opens the file again.
- For Nextcloud files the hint "This browser can't write to files directly – saving downloads the file" no longer appears (saving writes back). The hint now follows the active tab.

Changed:
- Narrow windows (≤ 600 px, e.g. iPhone): the status bar stays one line – line/column and language step aside, a long hint is cut with "…".

## 1.3.8 (4)

Fixed (Jo, found while embedding MiniMark in Fundus):
- Leaving MiniMark (switching windows, clicking outside an iframe it runs in) raised a console error and left an open link hint standing. The hint now closes, without error.

## 1.3.8 (3)

Changed (Jo):
- "Assign Keys": "Use input" and "Factory setting" now sit under the task, next to "Show in the AI bar"; at the bottom only "System prompt …" on the left and Cancel/Save side by side on the right, as in all dialogs.
- Desktop app: File › Open Recent › "Clear History" (was "Clear Menu" / „Liste löschen“) – the same words as in the AI input history.

## 1.3.8 (2)

New (Jo):
- Every dialog (settings, AI providers, page setup …) can be moved by its dark title bar – before only "Page setup". The place is remembered until the app restarts; the dialog opens there again, always inside the window. Works with mouse and touch.

## 1.3.8 (1)

Changed (Jo):
- "About MiniMark" now uses the same controls as the settings dialog: the pick list with its arrow set in from the edge and the blue tab buttons. The look is taken from the app itself, so later changes carry over. Light like all MiniMark dialogs.

## 1.3.8 (0)

New (Jo):
- Desktop app: new "About MiniMark" window with two tabs – "Info" (icon, version, website link, copyright) and "Licences" (pick a bundled component, its licence text below). Follows light/dark mode; the test app shows its blue icon and "(Test)". Esc closes it.

## 1.3.7 (20)

Fixed (Jo):
- Mac test app: "About MiniMark" now shows the blue icon (with version, build and where the test app lies). The standard About window of macOS always used the orange icon.

Changed (Jo):
- The blue line "＋ Paragraph" between two objects now appears only next to a section or a footnote text. Elsewhere the cursor beside the object (click into the margin, then ↩) does the same.

## 1.3.7 (19)

New (Jo):
- Mac app: a copy started from anywhere but the Applications folder (e.g. straight from the build folder) is marked as a test app – blue Dock icon and "(Test)" in the window title and in "About MiniMark". The app installed from the .dmg looks as always.

## 1.3.7 (18)

New (Jo):
- AI: the line below an answer now also shows how long a local model reasoned (e.g. "2:15 min · reasoning 1:48 · 3,210 tokens · 23.8 tokens/s").
- Compare: image data (embedded pictures) is shown folded as "▸ image data PNG · 154 KB"; a click shows it, another folds it. The same picture on both sides counts as unchanged, and with "Changes only" such lines are folded even next to a change.

## 1.3.7 (17)

Fixed (Jo):
- Printing and PDF export: links that jump within the document (e.g. a hand-written table of contents) kept their chain symbol on paper. Jump-link symbols, empty-link symbols and heading symbols are now never printed – the same applies to the page view, HTML and EPUB export. Word export never contained them. The built-in table of contents keeps its page numbers.

## 1.3.7 (16)

Fixed (Jo):
- Web version: typing the address of another file on the server (e.g. vendor/LICENSE-pdfjs.txt, the licence texts) opened MiniMark with an empty file. Now only the app's own address opens the app; every other address shows the file from the server.

## 1.3.7 (15)

New (Jo):
- Mac app: one universal app for Apple Silicon and Intel Macs (macOS 12 or later). The .dmg is about twice as large.

## 1.3.7 (14)

New (Jo):
- Opening a Word (.docx) or PDF file imports it (new tab „Name.md“) – on every way of opening: „Open …“, drag and drop, „Open with“, the installed web app. Before, only Word files were recognised, and not everywhere. The Import menu stays as it was.

## 1.3.7 (13)

Improved (Jo, test 1.3.7.12):
- PDF import of scanned pages with text recognition: a table gets its column titles as head row (titles centred over their columns) and the usual grid lines as in print; a column line read as „|“ is left out.

## 1.3.7 (12)

Improved (Jo, test 1.3.7.11):
- PDF import of scanned pages with text recognition: subheadings are real headings now (level 2, in the contents), the article title is level 1. Large specks and spaced-out letters on scanned forms („L e h r e r“, „ABCD 1 2 3“) are no longer headings.

## 1.3.7 (11)

Improved (Jo, compared with the AI's import of the same magazine article):
- PDF import of scanned pages with text recognition: subheadings (set off by space, no sentence end) come as bold paragraphs, also over two lines; paragraphs end where a line ends short in its column (not the page); a word broken at the line end goes on in the next column; „Ab dem / 20. Januar“ inside a sentence is no numbered list; photo credits standing on their side and specks from photos read as letters are left out; a title over two of three columns no longer mixes with the third column; the table at the end of the article comes as a table.
- PDF import (all PDFs): a word broken with a hyphen at the line end is joined even across a larger gap (two-column pages of the LAPL/PPL handbooks: „ermächtigt“ instead of „er- / mächtigt“ as two paragraphs); „Haus- und Wohnungseigentümer“ keeps its hyphen.
- Not possible: words the text recognition already delivers without spaces („MitzunehmendemAlter“) stay so – the PDF's text layer has no spaces there.

## 1.3.7 (10)

New (Jo):
- PDF import: scanned pages with text recognition (an invisible text layer, e.g. iPhone scans or scanners with OCR) come as the page picture with the recognised text below it ("Recognised text (page n)"), read like any page – columns, lists, paragraphs. Before, the invisible text was taken as real text and the page picture was missing. The same for PDF attachments of the AI and "With template".
- PDF import: magazine pages in three columns (also with an intro or picture over two of them) are read column by column instead of across or as a table.
- PDF import: justified lines with wide word gaps no longer become tables.

## 1.3.7 (9)

Fixed (Jo, test 1.3.7.8):
- AI assistant: a reference chosen in the chip (e.g. "Whole document") and the follow-up after sending now stay until you mark something new yourself – with the mouse or finger, ⇧ + keys, ⌘A or "Select all", ⇥ to an object – or press a key. Switching tabs, undo, taking a task from the history, copying or a mere click into the text no longer change it. Before, MiniMark compared the selection before and after, which failed whenever the document was rebuilt (tab switch) or the same selection was described differently.

## 1.3.7 (8)

Fixed (Jo, test 1.3.7.7):
- AI assistant: an object chosen with a click stays the selection after switching tabs (or undo) – the switch kept the object marked, but forgot that it had been chosen, and the chip fell back to "Whole document".
- AI assistant: a reference chosen in the chip menu (e.g. "Whole document") gives way when something new is marked afterwards – like the follow-up.

## 1.3.7 (7)

Fixed (Jo, test 1.3.7.6):
- AI assistant: after an answer the chip stays on "Follow-up" until something new is marked – a click into the text (just moving the cursor) made it fall back to "Whole document".

## 1.3.7 (6)

Changed (Jo):
- AI assistant: one clear rule for what goes along and what happens with the result. The chip answers both: "On what?" – the selection (marked text or objects chosen with a click), otherwise the whole document; the cursor only for writing keys – and "What happens with the result?" – Answer, Change text, Change build, or Automatic. It shows the way already while you type ("Translate …" → Change text, "What is …?" → Answer, unclear → "?" and one question when sending).
- AI assistant: "Paragraph at the cursor" is gone (its limits could not be seen); without a selection the whole document goes along.
- AI assistant: every object chosen with a click counts as the selection (table, text box, shape …, not only pictures) and is outlined; the chip names it ("Selection · 1 table" instead of "1 picture(s)"). Objects merely reached with the arrow keys do not count.
- AI assistant: while a request runs, everything in the AI pane is locked except Stop; the chip shows "Running: …" with that request's context and result. Clicks in the document no longer change it.

## 1.3.7 (5)

Fixed (Jo, test 1.3.7.4):
- A freely placed picture is reached when walking through the text with the arrow keys (mark before, then after it, where the picture is shown) – like a freely placed table. Before, the cursor passed it.
- Esc on a freely placed picture: the cursor goes to the start of the paragraph after it (it went to its end, or stayed hidden).
- AI assistant, "Build too" on the whole document: the pictures are no longer sent along (they stay as their stand-ins) – with them the answer ran into the length limit and everything was asked a second time without them.
- AI assistant: for tasks that change the order or structure (e.g. sorting), the AI is told to move each part as a whole with everything belonging to it, to leave nothing out and to add nothing, not even a title – before, its standing rule said "never reorder", against the task.

## 1.3.7 (4)

Fixed (Jo, test 1.3.7.3):
- Arrow keys move an object only when it was chosen with a click – walking through the text with the arrow keys never moves anything (a moved table was moved again when the walking cursor reached it).
- ↑/↓ on a freely placed object moves it in the text to its new gap, as dragging does – before it was shown there but still sat at its old place, where the walking cursor found it.
- Esc on a freely placed picture: the cursor is visible again, at the start of the paragraph after it.
- AI assistant, stopped "text only": the finished lines of the part being written count too (before only whole parts), also for "Save in new tab".
- AI assistant: the note about missing parts says what is missing (e.g. "4 × page break").

Changed (Jo):
- Desktop app: "Open Recent" is kept over quitting and restarting (at most 15 files; files that no longer exist are left out), on macOS, Windows and Linux.
- The AI star in the tab is bigger.
- Desktop app built with Electron 45.4.1.

## 1.3.7 (3)

Fixed (Jo, test 1.3.7.2):
- AI assistant: a request could fail with "invalid base64" (HTTP 400) and kept failing in that chat: the text around the cursor sent along could cut a picture's data in half, which went to the AI as a broken picture. Cut picture data is no longer sent as a picture.
- AI assistant: "Build too" (e.g. sorting) sends the document in one piece – in parts, each part was sorted on its own. Long answers continue by themselves.
- AI assistant: a question about the whole document ("What is on the emergency page?", "Summarise") answers instead of sending the document back.
- Esc on a freely placed object chosen with a click puts the cursor behind it (it went in front).

Changed (Jo):
- Arrow keys: an image alone in its line, a table, formula etc. chosen with a click becomes freely placed with the first press and moves. Objects reached with the arrow keys keep the arrows for the cursor.
- Arrow keys: freely placed objects in the text jump with ↑/↓ from gap to gap between paragraphs, as when dragging.
- Arrow keys: the green guide lines show when the object lines up with an edge, the middle or another object.
- The AI star in the tab is a little bigger.

## 1.3.7 (2)

Fixed (Jo, test 1.3.7.1):
- Arrow keys now also move a text box, shape or freely placed object chosen with a simple click (before only objects chosen with ⌘-click moved). One way for all: one chosen object or several.
- AI assistant: "New chat" stays usable when the chat holds only stopped requests.
- AI assistant, "Save in new tab": an answer about the whole document takes the document's page settings along too (page, margins, font) – before, the new tab fell back to the standard page.

Changed (Jo):
- AI assistant: the status (thinking/writing, seconds, words, part) is now shown at the bottom of the answer bubble and wraps – the line below the input was cut off in a narrow sidebar.
- AI assistant: while a task runs, the document's tab shows a small pulsing AI star before its name – also seen when another tab is in front.
- AI assistant: a typed task on the whole document is decided by its words – "Translate …", "Correct …" etc. change the document, questions, "Explain …", "Summarise" answer below; when unclear ("Sort …", "Make it nicer") MiniMark asks: Text only · Build too · As answer.

## 1.3.7 (1)

New (Jo):
- Chosen objects that lie freely – freely placed pictures, tables and blocks (Extended MD) and shapes and text boxes on a picture – move with the arrow keys by 1 mm, with ⌘ (Windows/Linux: Ctrl) + arrow key by 0.1 mm, as in Word. Several chosen ones move together; one ⌘Z takes back a series of presses. Esc puts the cursor behind a freely placed object. Objects in the text flow keep the arrow keys for the cursor.
- Free positions are kept to 0.1 mm (before 0.5 mm).
- AI assistant, "text only": for a task that changes the wording of a text (translate, correct, rephrase, shorten …) MiniMark now sends the AI only the words, in numbered pieces, and puts every answer back into the unchanged document. Tables, boxes, text boxes, pictures, formatting and the whole build stay exactly as they were, however the document is built – nothing can be left out any more. A piece the AI does not give back cleanly is asked for once more; if it still fails it stays as it was and a note says how many. Long documents work too (also beyond the former size limit for whole documents).
- AI assistant: MiniMark recognises from the task whether only the text or the build too is to change; in doubt it asks ("Text only" / "Build too").
- AI assistant: tags carrying MiniMark's own data (text boxes, free positions) go to the AI as short stand-ins, like pictures, and come back unchanged. If the answer lacks some of them, a note says so.

## 1.3.7 (0)

New marketing version (Jo), content as 1.3.6 (82) – the new reference version.
- Built with Electron 45.3.4.

## 1.3.6 (82)

Changed (Jo):
- Export / import settings: an eye in the password fields shows both passwords as plain text and hides them again.
- Manual (German and English) brought up to date: version notes ("since 1.3.x") removed, the PDF import described as it is now, the Word-import details collected in the Word-import section, outdated or contradicting passages removed (reloading on outside changes, "Word export puts text boxes below the image", old migration notes), new: pictures in table cells, the password eye. The version line at the top now follows every new version.

## 1.3.6 (81)

Changed (Jo):
- Export settings: the field "Repeat password" is reddish while typing as long as it does not match, and greenish once it matches completely.

## 1.3.6 (80)

Changed (Jo):
- Settings › General: the row with Export … / Import … is called "Settings".

Fixed (Jo's test 1.3.6.79):
- AI assistant, "Beschreibe die Bilder im Dokument": when the answer named a picture in running text, e.g. "Bild 1 (…)", the picture came back as its raw data (megabytes of letters) instead of the picture – also in a new tab. A placeholder in running text is now the picture again; only in a picture's source, a link target or a setting line it is the data, in code a short "data:…".

## 1.3.6 (79)

New (Jo):
- Settings › General › Transfer: **Export …** saves settings and AI (providers, prompt keys, system prompt, DeepL glossary, own words) to a `.mmsettings` file. With a password it is encrypted (PBKDF2-SHA256 with 600,000 rounds → AES-256-GCM, built into every browser) and also holds the API keys; without a password the keys stay out. **Import …** takes such a file over: asks for the password if needed (a wrong one changes nothing), overwrites the settings of the same name, keeps all others and restarts MiniMark. Zoom, panel widths, histories and installed dictionaries stay with the device.

## 1.3.6 (78)

Fixed (Jo's test 1.3.6.77):
- Pictures in a saved table showed in other sizes after opening again: MiniMark saves such a table as HTML table, and there the pictures' `width` was not read as the picture's size. Now it is – before saving and after opening again the pictures look the same.

## 1.3.6 (77)

Fixed (Jo's test 1.3.6.76):
- iPad: large embedded pictures as HTML image (e.g. photos in a table cell) still stood as HTML text. The picture tags are now found by plain text search instead of a regular expression – nothing left for Safari's regex engine to give up on.
- Picture in a table cell: its size could only be made smaller (the cell narrowed with the picture). Now it grows and shrinks with the handles, up to the width the table can have within the text.
- Saving a table with pictures lost their width (`width="50%"` and every new size) – it is kept now.
- `?touchlog`: after opening a document, a line "Bilder (HTML): Datei … · als Bild …" shows how many HTML pictures the file has and how many were shown as pictures.

## 1.3.6 (76)

Changed (iPad, Jo):
- "⋯" in the open tab is flat like the close button ×: no frame, no background, no shadow, same colour; a light grey area when the pointer is on it.

Fixed (iPad, Jo's test):
- A large embedded picture as HTML image (`<img src="data:…">`, e.g. a photo in a table cell) was shown on the iPad as HTML text instead of the picture: Safari's regular-expression engine gave up on the search pattern for such long tags. The pattern is now written so that it handles any length – also 4–5 times faster when opening. Measured with Safari's engine (JavaScriptCore): before 2 of 3 photos recognised, now all 3; saved files unchanged.

## 1.3.6 (75)

Fixed (Jo, test 1.3.6.74):
- Slow tab switch with large embedded pictures in HTML images (`<img src="data:…">`, e.g. in a table): each picture was held three times in the document (picture, original tag, signature). Now only once – a document with three photos dropped from 11 MB to 3.6 MB; switching, ⌘Z steps and saving work on a third of the data. Saved files stay byte-identical.
- "⋯" at the cursor: lies under the toolbar's menus (it covered the font list), shows only while the cursor is in sight in the writing area (it stood over the toolbar after the on-screen keyboard closed) and is placed anew after the keyboard comes or goes.
- `?touchlog`: the box is now at the bottom left above the status line – it covered the tabs.

## 1.3.6 (74)

Fixed (iPad, Jo: slow tab switching only since 1.3.6.72):
- The "⋯" at the cursor (on the iPad always on since 1.3.6.71) measured the cursor on every scroll step, which made the iPad lay out the whole document again and again – a tab switch scrolls the page back to its place for a while. While scrolling "⋯" now steps aside and comes back when the page stands still.

## 1.3.6 (73)

Diagnosis (Jo's test 1.3.6.72: switching tabs takes 2–3 s on the iPad):
- With `?touchlog` in the address, every tab switch is logged with its time per step (saving the old tab, loading the new one, display) and the document's size and number of images.

## 1.3.6 (72)

Changed (iPad, Jo's test 1.3.6.71):
- Right click (two-finger click on the trackpad, mouse) nowhere opens a MiniMark menu any more – iPadOS laid its own menu over it also on images, formulas, lines and tabs. MiniMark's menus: "⋯" at the cursor (text, tables), the "…" knob at the top right of an object, and a new "⋯" in the open tab. A finger's long press keeps opening MiniMark's menu.
- The "⋯" at the cursor has the shape of the objects' "…" knob (rounded square, white, shadow).

## 1.3.6 (71)

Changed (iPad, Jo's test 1.3.6.70):
- Right click (two-finger click on the trackpad, mouse) in the text: only iPadOS' own menu (Einsetzen, Auswählen …) appears; MiniMark's text menu opens with the small "⋯" button above the cursor – now also when working with trackpad or mouse. A web page cannot reliably suppress iPadOS' menu there (with "Tap to Click" it comes even when the page declines it – WebKit bug 260722, open since 2023), so the two menus no longer overlap. On images, formulas, lines, objects and tabs the right click opens MiniMark's menu as before.
- Removed the workarounds of 1.3.6.67–70 (text briefly not editable, taking the focus away): the cursor stays visible and in place after a menu, also in table cells.

## 1.3.6 (70)

Fixed (iPad, Jo's test 1.3.6.69):
- Right click (two-finger click): the text stays not editable for as long as MiniMark's menu is open (iPadOS often decided after the short time before), also for a right click on a tab or the toolbar while the text has the focus.
- Clicking into a table after a menu (or any focus with the hardware keyboard's shortcut bar) no longer scrolls the page to the table's top: the line is only scrolled into sight once when the on-screen keyboard comes up.

## 1.3.6 (69)

Fixed:
- iPad, right click (two-finger click) in the text or a table: iPadOS no longer opens its own edit menu (Einsetzen/Auswählen/Automatisch ausfüllen) over MiniMark's – for the moment of the click the text is not editable, then at once again.

## 1.3.6 (68)

Fixed:
- iPad: the iPad was not recognised when Safari presents itself as „iPad“ (mobile site) – the right-click fix of 1.3.6.67 did not take effect. Now it is recognised either way.
- `?touchlog` shows in its first line what the device reports (platform, touch points, iPad recognised).

## 1.3.6 (67)

Fixed (iPad, right click with the trackpad – two-finger click – in the text):
- iPadOS showed its own edit menu (Cut/Copy/Paste/AutoFill) over MiniMark's. On the iPad the right click no longer marks the word (the cursor goes to the spot), and the text gives up the focus while MiniMark's menu is open; after the menu the cursor is back where it was. Mac unchanged.

## 1.3.6 (66)

Changed:
- Desktop app built with Electron 45.3.4.
- `?touchlog` also shows held keys (⌘ ⌃ ⇧ ⌥), key presses and clicks – to find out why ⌘-click with the iPad trackpad does nothing.

## 1.3.6 (65)

Fixed:
- AI: an answer that ends inside a table, a block or a link although the AI reported a normal end (Claude stopped a long translation at ~7000 of 32000 tokens) is continued automatically, as at the length limit – before, it ended with the warning and the „Fortsetzen“ button.

## 1.3.6 (64)

New:
- Touch with a hardware keyboard (iPad + BT keyboard, Chromebook): keys held while the finger works count as with the mouse – ⌘/Strg-tap adds objects to the selection, ⇧-tap a range, ⌘/Strg-drag with the finger marks another text passage, ⌥ on lifting copies when moving objects.

## 1.3.6 (63)

New:
- iPad/iPhone: while the on-screen keyboard is up, the toolbar folds (like „Werkzeugleiste einklappen“) and comes back when the keyboard goes; the shortcut bar of a hardware keyboard does not fold it. The saved setting is not changed; folding it by hand meanwhile stays.

## 1.3.6 (62)

Fixed (touch, Jo's iPad test 1.3.6.61):
- On-screen keyboard: the page height is checked again after a field gets or loses the focus (iOS reports the keyboard late) – the AI input stayed under the keyboard; when writing in the document the line with the cursor is scrolled into sight above the keyboard.
- „⋯“ opens the menu at the cursor as it stands – before, it marked the word there (like a right click on a word), and the next tap could mark another word.
- `?touchlog` shows at the top left (the keyboard covered it).

## 1.3.6 (61)

Fixed (touch, Jo's iPad test 1.3.6.60):
- On-screen keyboard and the shortcut bar of a hardware keyboard (iPad): the page is laid over the part still visible above them, so tab bar, toolbar and the AI input stay in sight (before, iOS pushed the page up or the keyboard covered the input).
- „⋯“ hides while the menu it opened is shown (it lay on top of the menu).

## 1.3.6 (60)

Fixed (touch, Jo's iPad test 1.3.6.59):
- Links open in Safari: the window opens directly with „Öffnen“ in the question (Safari blocked a window opened after waiting for the dialog).
- iPad/iPhone: the whole window no longer moves up when the on-screen keyboard appears (e.g. AI input); the page takes the height above the keyboard.
- A context menu opened by a finger („⋯“, long press) closes with any key (arrows move the cursor, letters write).
- A tap on „⋯“ followed by a tap into the text is no longer taken as a double tap (it marked the word).

Changed:
- Table: the column or row border being dragged shows in the accent colour from the press on (finger and mouse).

## 1.3.6 (59)

Fixed (touch, Jo's iPad test 1.3.6.58):
- A touch whose element was redrawn meanwhile (e.g. a tab on a tap) never ended: the tab menu came on a short tap, and the mouse/trackpad stayed blocked afterwards. Now the end is also heard at the element itself, and a touch counts at most 2 s.
- Grips of sidebar and AI pane and the image handles are also taken when the finger lands a little beside them; column and row borders of tables have a wider tolerance for a finger.
- Long press in text: only the device's own menu (before, MiniMark's menu came at the same time, covered by it); MiniMark's text menu via „⋯“. Images, formulas, objects and tabs keep the long press.
- Small input boxes (alt text, formula) have a ✓ to apply (Enter without a keyboard); the link hint appears after a tap and opens the link when tapped; typing closes an open context menu.

New:
- `?touchlog` in the address shows the last input events on the device (for troubleshooting).

## 1.3.6 (58)

New:
- Touch (iPad, iPhone, Android): one translator turns finger gestures into the mouse actions MiniMark already knows. Tap = click; drag on an object, handle, column border or the edge of sidebar/AI pane = move/resize (elsewhere the finger scrolls); long press = right click (context menu); double tap = double click; what appears when the mouse is over something appears on a tap. In the text a small „⋯“ button next to the cursor opens the context menu there (where MiniMark has one). Handles and grips get finger-sized hit areas. Mouse and trackpad unchanged.

## 1.3.6 (57)

Changed:
- AI providers: a switch cancelled while the new one is made ready (question „Arbeitsspeicher freigeben?“ → Abbrechen, Abbrechen in the status box, Stop) is taken back – the provider before is at work again. Before, the new one stayed chosen without its model.
- AI pane: right click on the provider button copies the model name; a long model name is shortened (…) instead of pushing „Neuer Chat“ out of the pane.

## 1.3.6 (56)

Changed:
- AI pane: the coloured status box sits at the top below the provider and shows only while a model is started or loaded. During a request the dots, the thinking box and the small line below the input say what happens (before, the box repeated it).

## 1.3.6 (55)

Changed:
- AI pane: „Neuer Chat“ is a labelled button next to the provider (before, a small icon in the header) and asks before the history is discarded.

Fixed:
- Load call: `{model}` works with and without quotes in the body (an entry with `"model":{model}` sent invalid JSON – „Body must be JSON“); a body that is no JSON gets a clear message naming the entry.

## 1.3.6 (54)

New:
- AI pane: „Kopieren“ in the thinking line copies the thinking.

Fixed:
- Strata entries created before 1.3.6.41 (without the unload address) were not converted: now each Strata entry gets the unload address and `{model}` in its load body – also a duplicated one that still named the original's model. Switching between two Strata models unloads the other one.

## 1.3.6 (53)

Changed:
- Strata: the load call takes the entry's model (`{model}` in the body; existing Strata entries are converted once). A duplicated Strata entry with another model (e.g. IQ3_S) loads that model and unloads the other one.
- AI pane: the thinking box grows up to 60 % of the chat height; with earlier answers in the chat, a new request's thinking appears below them and the chat scrolls along (before, it stayed out of sight).

## 1.3.6 (52)

Changed:
- Only one local model in memory, now everywhere: before a local model loads, every other local model is unloaded – also in the same program (two LM Studio entries, two Strata models) and also models loaded by hand. New per entry: „Im Speicher behalten“ – such a model (e.g. a small one) stays loaded.
- „AI providers“ window: list on the left, the chosen entry on the right (wider instead of taller – no more scrolling in the dialog); „Automatically start and load“ folds open below the model and says whether something is set up; for cloud providers it and „Keep in memory“ are hidden.

## 1.3.6 (51)

New:
- AI pane, local providers only: the model's thinking runs in grey above the answer while it thinks; when the answer starts it folds to „▸ Gedankengang (0:42)“ and opens again on a click. Cloud providers (Claude …) unchanged.

## 1.3.6 (50)

Changed:
- AI pane: while a request runs, the status box has no Cancel button of its own any more – Stop in the input does it (Cancel stays while a model is only being prepared after a switch).

Fixed:
- Error messages from the AI server (e.g. a model that could not be loaded) show the server's message in full as a sentence instead of cut-off JSON („… Continu“).

## 1.3.6 (49)

New:
- AI pane: below each answer the time, the number of tokens and the speed (tokens per second, from the first to the last word). The count comes from the server; „≈“ when the server sends none and MiniMark counted the streamed pieces.

## 1.3.6 (48)

Fixed:
- AI providers: switching between two entries of the same LM Studio (e.g. Flint → Qwen) now frees the model loaded before (with the same question as between apps). Before, the old model stayed and the new one failed with „insufficient system resources“.

## 1.3.6 (47)

Changed:
- AI pane: the „thinking“ bubble (three dots) has the same tail and pulses its outline while waiting.
- Desktop app (Mac): a started AI app (Strata, LM Studio) is hidden only after its model is ready – hiding during loading could stall Strata.

Fixed:
- Switching from LM Studio to Strata could hang at „Modell wird geladen“; switching again now cancels the old preparation, a stalled load is sent once more after 45 s, and after 6 min a clear message appears instead of waiting forever.
- Markdown: an SVG drawing with blank lines inside is read as one drawing (before, only the first part was a drawing, the rest became code blocks).

## 1.3.6 (46)

Changed:
- AI pane: chat bubbles have a small tail at the bottom corner (answers left, own requests right).
- Status box: the step without repeating provider and model („Denkt nach … 37 s“).

Fixed:
- Status box no longer sticks out on the right of the AI pane.
- Desktop app (Mac): hiding a started AI app also finds Strata (by the name shown in the Dock) and tries for up to 20 s.

## 1.3.6 (45)

Changed:
- AI providers: switching to a local provider gets it ready at once (free the others, start, load) instead of at the first request; a request waits for the same preparation.
- „Only one local AI in memory“ is checked on every switch – also when the new provider is ready already (before, two loaded models could stay side by side).
- AI pane: a coloured status box above the input shows what happens – provider, step and time, a progress bar when known, and Cancel – while preparing and while a request runs (Jo: the small info line was too easy to miss).
- The provider button and the status show the model really loaded (LM Studio without a chosen model).

Fixed:
- A drawing the AI put in a code block (```svg … ```) is inserted as a drawing.
- Desktop app (Mac): LM Studio / Strata started by MiniMark are hidden once they are there (they opened their window anyway); macOS asks once whether MiniMark may do so.

## 1.3.6 (44)

Fixed:
- LM Studio started (or freed) by MiniMark now loads its model: the chosen one, else the one MiniMark unloaded last, else its first language model (LM Studio's load call). Before, with „(the model loaded in the server)“ it stayed at „Loading the model …“.
- Strata: whether its model is loaded comes from its /health (loaded true/false) – no question when nothing is loaded, and the wait for its model ends when Strata reports it loaded.
- Desktop app (Mac): a started AI app opens hidden (no window in front of or behind MiniMark).
- Freeing another local AI without asking says so in the info line (and where to switch it off).

## 1.3.6 (43)

Fixed:
- Desktop app (Mac): an AI app started by MiniMark (Strata, LM Studio) opens in the background and no longer comes in front of MiniMark; if it brings itself to the front while loading, MiniMark takes the focus back during the first seconds.

## 1.3.6 (42)

New:
- AI providers: „Unload model“ may hold {id} for the loaded instance; MiniMark takes the ids from the list at the address before /{id} and from the answer to its own load call. Strata: unloads its model (…/api/native/instances/{id}/unload) instead of quitting the app, and is not asked about when nothing is loaded. Existing Strata entries get the call once.

## 1.3.6 (41)

New:
- AI: only one local AI in memory. Before MiniMark starts an app or loads a model, it checks the other local providers of the list; if LM Studio holds a model or another local AI runs, it asks: free and load (LM Studio unloads its models, others by their „Unload model“ call or by quitting their app), load anyway, or cancel. „Don't ask again“ (also a check box in the AI providers window) frees without asking. Before, Strata loaded its model while LM Studio still held one – out of memory.
- AI providers: „Unload model“ (address and JSON body) per entry.
- LM Studio: whether its model is loaded is read from its own list (no test request that would load it).

## 1.3.6 (40)

New:
- AI providers: start and load automatically (desktop app, local providers). Per entry: the app to start (by its name, Mac), a load call (address and JSON body) and an optional ready check. Before the first request of a session MiniMark starts the app if the server does not answer, sends the load call if the model is not ready and waits; the AI pane shows "Starting …" / "Loading the model … (time, % when the ready check reports it)". Stop ends the waiting. If the server goes away later, MiniMark starts and loads once more.
- Strata template: address http://127.0.0.1:1248/v1, model q2_0, app Strata and its load call; an existing Strata entry (port 1248) gets app and load call once.

## 1.3.6 (39)

New:
- AI pane: a button below the head shows provider and model at work; a click switches to another provider of the list or opens „Manage providers …“.
- Desktop app: menu AI › Providers with the same list (check mark at the one at work).
- Desktop app: the cloud addresses of the provider list may be reached (OpenRouter, Mistral …) – no new build for a new provider.
- AI: asked for pictures or illustrations, the AI draws them as inline SVG in the document instead of links to picture files that do not exist.

Fixed:
- Switching the provider shows the new provider and model in the AI pane at once (welcome text, info line), not only after the next request.

## 1.3.6 (38)

Changed:
- AI providers: the list has a dialog of its own („Manage providers …“ in Settings › Translation & AI); the settings keep only the choice of the provider at work.

Fixed:
- A double-click on a provider makes it the one at work (check mark) – it did nothing before.

## 1.3.6 (37)

New:
- AI assistant: a free list of providers instead of three fixed ones (Settings › Translation & AI). Each entry has name, interface (Claude or OpenAI-compatible), address, API key and model; "AI assistant" above the list chooses the one at work. "＋ New …" adds an entry from a template (LM Studio, Ollama, Strata, Claude, ChatGPT, OpenRouter, Mistral, custom); entries can be duplicated and deleted. Local or cloud follows from the address.
- The model list of every entry comes from its server (opening the settings, changing address or key, "Test connection").
- The settings from before (local AI, Claude, ChatGPT) move into the list on the first start, keys included.
- PDF attachments go as documents to Claude, ChatGPT and OpenRouter, to all others as text.

## 1.3.6 (36)

Fixed:
- A click into the page view closes open menus and pop-ups (File menu and all others) like a click anywhere else – only the context menu closed before.
- The paragraph style list lies above the shown toolbar when the toolbar is hidden and brought out with the mouse.
- The File menu also closes when the window loses focus, like the other menus.

## 1.3.6 (35)

Fixed:
- Menus and small pop-up panels of the toolbar (File menu and the others) lie above the page view and the tab comparison – the File menu was partly hidden behind the page view.

## 1.3.6 (34)

Changed:
- Page view: its context menu no longer offers „Page setup …“ either – only in the editor's context menu (toolbar and app menu unchanged).

## 1.3.6 (33)

Changed:
- Page view: its context menu no longer offers „These pages landscape“ – the page view only shows the document; the setting stays in the editor's context menu.

## 1.3.6 (32)

Changed (internal, "one door"):
- Desktop app built with Electron 45.3.3.
- Page view: showing and hiding it (open, close, leaving a tab, coming back) runs through one function – menus, toolbar button, zoom, tab colour and back/forward history always follow alike. Leaving a tab now also clears the back/forward history of its pages, as closing does.
- Page view: all its messages (scroll, jumps, keys, links, context menu, search) arrive at one receiver instead of two.
- Page view: the Print button in its bar takes the same way as the menu's Print. With the page view open, the menu's Print prints its pages for every document (before: documents without MiniMark layout printed the editor).
- Page view: tables split over pages and over the columns of a two-column section use one rule for the repeated head and the same marks for the continuation arrows. A one-column table keeps its repeated head even when it is split over pages.

## 1.3.6 (31)

Changed:
- Word and PDF import: the note after the import disappears as soon as the document is scrolled or clicked.

## 1.3.6 (30)

Changed:
- Page view: document tabs showing the page view are coloured in the blue of the page view's bar.
- Page view: no tooltip „Seitenansicht“ over the pages any more (it covered the checkboxes of the bar).

Fixed:
- Word import: a small picture in a drawing (checklist D „Queranflug“) lies above the drawing's lines and can be clicked – it was placed below them.

## 1.3.6 (29)

Fixed:
- Word import: emergency pages laid out as one Word table with two columns of boxes (checklist A–E) become separate boxes in a two-column section – left boxes, then right boxes, the closing text („Bei allen Notfällen …“) below. Before, the whole page was one table: split, a box lost its continuation arrows and the closing text went onto the next page with an arrow.
- Word import: a box that Word continues at the top of the next column is one box (checklist D „Notlandung mit ausgefallenem Motor“).
- Word import: a page tint anchored before a page break in the same paragraph belongs to the page before (checklist C: the first Bannerschlepp page turned red).
- Word import: WordArt labels (checklist C „Gegenanflug“) and small pictures in drawings (checklist C plane icons, checklist D „Queranflug“) are shown and lie above the drawing's lines, movable like the other text fields. WordArt text is not turned.
- Page view: the text after a two-column section counts without its bottom margin – the last box no longer moves to the next page for it (checklist A emergency page).
- Page view: the page number under each page sits on a light label, readable on dark and light backgrounds.

## 1.3.6 (28)

Fixed:
- Word import: a page tint anchored in a chapter title far into a page area (checklist C „Notfall-Checkliste“) starts a new page there – the normal checklist before it turned red.
- Word import: a picture alone in a line inside a drawing becomes part of the drawing (checklist D: the turned label „Queranflug“ stood below the Platzrunde and could not be moved into it).
- Word import: text in drawings 4 % smaller – lines that just fit in Word wrapped in the browser and the box grew over the one below (checklist A Airwork at 100 %).
- PDF import: the margins leave out a single line reaching to the paper's edge and pages read turned (LAPL manual: 3 mm right).
- Page view: a split table's last part that only holds a full-width note gets no repeated head (checklist B „Bei allen Notfällen“).
- Page view: „Tabellen nicht teilen“ keeps a table whole only if it fits on one page with its heading – else the heading stood alone (emergency page of checklist B with „Wie ein Buch“).
- Page view: the page number under each page is dark (white was hard to read on a light desk).
- Contents: its own title („Inhalt“) is no entry.
- Search: the cursor stays in the search field when switching between editor and page view.

## 1.3.6 (27)

Fixed:
- Word import: a table wider than the text area (Word lets it reach into the margins – the emergency pages of checklists A–E) now narrows the left and right margin to what it needs, the same on both sides. Before, only narrower section margins counted, so these tables were squeezed and ran onto an extra page (emergency page of checklist A: 2 pages as in Word instead of 4).
- Word import: empty rows at the end of a table are left out (they went alone onto the next page with the repeated head).

## 1.3.6 (26)

New:
- Word import: drawings made of VML shapes (older Word files: lines, curves, text boxes, groups – checklist A and C „Airwork“, „Platzrundenschema“) come in as drawings like DrawingML ones, not as loose text boxes.
- Word import: half-transparent page tints as VML shapes (checklist A) become the page colour.

Fixed:
- Word import: the page breaks added in 1.3.6.25 before chapters took the page colour of the area before (checklist B „Normal-Checkliste“ yellow) or lost it (checklist B second „Vorflugkontrolle“ page, „Kabelbrand im Flugzeug“) – the colour now follows the page tints page by page; a tint anchored in a table cell counts too.
- Word import: empty rows without side lines (spacing between the boxes of a walk-round table) split the table into separate tables, as they look in Word.
- Word import: a chapter title repeated on its next page is no second outline entry (checklist B „Vorflugkontrolle“).
- PDF import: a table whose title bar was shaded twice (cell and paragraph) came out grey as a whole (checklist B „Anflugbriefing“).
- PDF import: bullets of symbol fonts without a Unicode value showed as „�“ (LAPL manual).
- Page view: the page number under each page was hidden.
- Page view, „Like a book“: a table moved to the next page without its heading when the heading stood in a centred block (checklist B „Notfall-Checkliste“ alone on its page).
- Page view: a repeated table head with „(continued)“ ran over the next column's title.
- PDF export: the white under a box's rows reached a little beyond its coloured title row.
- Search: the current hit stays the same when switching between editor and page view.
- Hidden toolbar: after opening the page view by its button the toolbar stayed out over the page view's bar.

## 1.3.6 (25)

New:
- Landscape areas: right-click › „These pages in landscape“ turns the pages up to the next page break (data-seite="quer" at the break, „seite-anfang“ for the first pages). Page view, printing, PDF export and Word export (a section in landscape) show those pages turned; in the editor the paper is as wide as the landscape pages and the portrait parts keep their text width.
- PDF import: a page read turned (sideways table) becomes a landscape area instead of being squeezed onto a portrait page.
- Word import: landscape sections become landscape areas.

Fixed:
- Word import: a page-sized half-transparent colour area in a theme colour (checklist B, „Vorflugkontrolle“) came in as a large empty drawing; it is now the page colour.
- Word import: empty grid columns at the right of a table (from merged cells elsewhere) are left out.
- Word import: chapters of a typed table of contents start on a new page where Word put them at the top of one, and get one heading level (checklist B: „Normal-Checkliste“ was a level lower and followed the walk-round on the same page).
- Word import: a date line („Stand 10.08.2026“) or a line without letters (a white page number) is no heading – they showed up in the outline.
- Word import: text boxes anchored at the end of a page stay before the chapter starting on the next page (checklist A: Airwork boxes under „Platzrundenschema“).
- Word import: header and footer of a landscape section keep their centred and right fields.

## 1.3.6 (24)

Fixed:
- PDF import: pages whose text runs sideways (a landscape table set on an upright page – training manuals PPL and LAPL, „Nachweis der Übungen“, „Protokoll Vorprüfung“) are read turned: the tables come out row by row as on paper instead of letter columns. The upright lines of such a page (title, running head) stand before the table.

## 1.3.6 (23)

New:
- Page view: the page number stands under each page (not printed) – also for documents without page numbers in the footer.

Fixed:
- Page view: a table split over pages whose cells span several columns could lose its column widths in the continued part – the text stood one letter per line and ran off the page (checklist C, Word import, „Allgemeine Daten“). The widths now come from the column grid of the whole table.
- Page view, two columns: a column break from Word only counts once the column is at least half full – with „Tables not split“ one box stood alone in the left column and three in the right one.
- PDF export: fine lines between the rows of tables with white rows on a coloured page (emergency checklists); the table now has the background of its rows underneath.
- Page view: an open search goes on in the pages at once (before: only after typing again).
- Page setup with the page view open: one ⌘Z takes back the whole change (before: two).
- Hidden toolbar: shown again over the page view as well, not only over the sidebar.
- Desktop app, page view: ⌘Q and the other shortcuts of the app menu work again when the pages have been clicked.
- Word export: short tables (up to half a page, or all with „Tables not split“) are kept together, the header row stays with the first two rows and the last two rows stay together – as in the page view; dense tables get the line height of the editor exactly. Word broke the C172 preflight check one page later than MiniMark, so the page numbers in the table of contents did not match.

## 1.3.6 (22)

Changed:
- Page view, print and PDF have their own page breaking; Paged.js is no longer part of MiniMark. The document is laid out once at the width of the text area, MiniMark reads where every block, line and table row stands and breaks each page at the last allowed place that fits; each page is measured once more and broken earlier if it overflows. No further passes, no time limit, the same result every time. The 400-page training manual takes about 2 seconds instead of minutes (it now has 119 pages – Paged.js left many pages half empty), the checklists about half a second instead of 3–8 seconds; the PDF export uses the same pages.
- Page breaks: a heading (also a short line all in bold, such as a title bar of a Word checklist) never stands alone at the bottom of a page or column; a paragraph keeps at least two lines on each side of a break; tables split over pages keep the column widths of the whole table; the CSS of the editor applies unchanged in the pages (Paged.js rewrote some of it, e.g. the gap after numbered cells).
- Sections in two columns start on the page where they stand when their first block fits there (before: often on a new page, leaving half a page empty – checklist A, B, C172 emergency pages); the last page of a section has at least two parts, and its columns are balanced with as few split tables as possible.

## 1.3.6 (21)

Fixed:
- Page view: closing it while a long document was still being laid out left it busy for good – every later page view (also of other documents) kept spinning. A layout under way is now stopped when the page view closes, the tab changes or the document changes.
- Page view: the refining passes for column sections and the book layout stop after 30 seconds – a 400-page manual took minutes (one full layout of about 18 s per pass); checklists are unaffected (a second per pass).
- Page view, book layout: all left-hand starts and split tables are corrected in one pass instead of one per layout.

## 1.3.6 (20)

Fixed:
- PDF import: where a picture is painted over the edge of an earlier one (a GPS receiver's manual: the name lettering over the bottom of the logo), the thin overlap is left out of the earlier picture – the logo no longer carries the top of the lettering.

## 1.3.6 (19)

Changed:
- AI window: the files of a task in the input history are kept only while MiniMark runs, no longer across a restart (nothing piles up over time); the copies kept by 1.3.6.18 are removed.

## 1.3.6 (18)

New:
- AI window: the files attached to a task are kept with it in the input history (last 10 tasks with files, at most 60 MB, on this device) – taking the task back with ↑ or from the list attaches them again; stepping on to another task removes them again (unless already sent).

## 1.3.6 (17)

Fixed:
- AI window: after „Send to the AI anyway“ the question „Import with template?“ came no more for the same task (also with the files already sent); it is asked again each time.
- Import with a template: file and template are kept when importing, not already when choosing – „Cancel“ leaves the earlier ones. Opened from the AI window, „Then go over it with the AI“ is ticked.

## 1.3.6 (16)

New:
- Import with a template: the dialog keeps the last file and template and sets them again on the next opening (also after a restart); the file shows its date. A template from a tab is found again by its name.

## 1.3.6 (15)

Fixed:
- PDF import: where a text line outside a picture reaches into it, the picture is taken there from the page drawn without text – the school's logo is whole again (1.3.6.14 cut off the top of its letters).
- AI: a picture the AI wrote as <img> without its size keeps the size of the original (logo too big after the import with a template and the AI).
- Dialogs: while a dialog is at work its contents and buttons rest and look disabled, only „Cancel“ stays – „Import“ in „Import with template“ can no longer be pressed again during the AI job; the same for „Choose …“ there and „Test“ in the AI settings.

## 1.3.6 (14)

Fixed:
- AI: an answer that ends without an end reason inside a table or a block is continued at once, as at the length limit; „Go on“ and the automatic continuation start again from the last whole line, so a cut table cell no longer loses its start (text fell out of the table). The desktop app waits for the last piece of an answer before finishing it.
- AI: a picture with a size (the school's logo) the AI wrote as a plain Markdown picture keeps its size.
- PDF import: a text line reaching into a picture's box from above or below (the red „Checkliste nicht aus Flugzeug entfernen!“ over the logo) is no longer cut out with the picture.
- PDF import: the contact block on page 2 („Kontakt:“ with address lines, then SAR, BFU, AIS …) is one borderless table as in the Word import.

## 1.3.6 (13)

New:
- PDF import: lines set out with tab stops (the „• Avgas → 100LL“ list of „Allgemeine Daten“, the speed table under the traffic pattern, phone lists) become a borderless table as in the Word import – a value line under a value is a row of its own, right-aligned values stay right.

Fixed:
- Import with a template, with the AI: a picture the AI kept only as its placeholder showed as its data as text; it is now put back as the picture.
- AI window, „Send to the AI anyway“ for a conversion with a template: the result took the template's pictures (C172 photo); now the template gives only its formatting and the file to convert goes along with its own pictures.
- AI window: an answer whose connection ended before any text names what came instead of showing the raw start of the stream; the note on the retry without pictures says what happened.
- Import with a template: without an AI set up the AI option is hidden; the „Choose …“ button looks like the dialog's other buttons.

## 1.3.6 (12)

Fixed:
- A right-click into a selection keeps it: with list items selected, the right-click often left only the word under the pointer selected, so „Text → Tabelle“ got just that word.
- PDF import: on a title page only the title is a heading; the registrations, the school's name and the like are bold lines as in the Word file and no longer show up in the contents.

## 1.3.6 (11)

New:
- File › Import › „With Template …“: MiniMark imports a PDF, Word or Markdown file itself (content, tables and pictures complete) and carries a template's style over – page setup, logo, header/footer, the frames of tables of the same kind (emergency boxes, tables with a heading row) and colours of the same part (page, table heading, rows, coloured sections, text). Every rule is listed with a check box and colour swatches before the import. Optionally the AI then goes over the result chapter by chapter, each time with the matching chapter of the template; progress, cancel (keeps what is done), and chapters where the AI lost text or pictures stay as imported.
- AI window: a task like „Convert X using Y as template“ with both files attached first offers the import with the template (faster and complete); „Send to the AI anyway“ sends it as before.
- AI window: an answer that ends inside a table, a section or a link is marked as cut off (also when the AI reports a normal end), with a „Go on“ button – the AI continues exactly there and both parts become one answer. „Show original answer …“ shows the answer exactly as it came, with how each part ended.

## 1.3.6 (10)

- „Text → Tabelle“ also for selected list items (bulleted, numbered, task lists; nested items become rows of their own; list marks are not cell text) – in the editor, the context menu and the table menu, and in the source view.
- PDF import: emergency boxes white in every row (checklist A, B): fills of one colour stacked line by line count together, rows split from one band get their own height.
- PDF import: values set flush right are found even when one longer line runs past their edge (checklist B „Kabelbrand“); a one-column box under a coloured bar gets a row per line, indented lines (the step under a condition) start a new line in the cell.

## 1.3.6 (9)

Fixed:
- PDF import: white emergency boxes on a coloured page had some rows in the page colour (checklist A, B) – the white Word shaded line by line now covers every row again (lost in the rebuild of 1.3.6.8).
- Word and PDF import: „>“, „<“ and „&“ in simple tables showed as „&gt;“, „&lt;“, „&amp;“.
- AI: when the answer brings its own document setup (front matter) – also without the opening „---“ or after the document's own – it goes to the top of the document instead of showing as a heading; its settings replace the document's, the others stay.

## 1.3.6 (8)

PDF import rebuilt on the Word import's writer – one implementation instead of two:
- The part of the Word import that writes MiniMark (paragraphs, lists, headings, tab lines, tables, shaded boxes, page setup, page colours) is now shared; the PDF import hands it what it reads from the PDF in the form a Word file would give. The Word import's results are unchanged (checked character by character on six checklists and two test documents).
- Margins: the smallest of all pages, as the Word import takes the smallest of all sections (the title page aside). The work-around of 1.3.6.7 (two-column parts reaching into the margin) is gone.
- Emergency boxes come out exactly as in the Word import (C172: the boxes are identical to the Word file's).
- Two-column parts flow on over pages as in Word; a column break only where the PDF's left column ends clearly early.
- Contents lines with dot leaders become MiniMark's own contents (linked to the headings), as in the Word import.
- Simple framed tables without colours become Markdown tables, as in the Word import.
- Desktop app built with Electron 45.3.2.

## 1.3.6 (7)

PDF import:
- Two-column pages with narrower margins than the rest of the document (Word's emergency checklists) keep their width: the two-column section reaches into the margins as far as in the PDF, so the boxes wrap as in the original and fewer rows spill into the next column (checklist A: 19 instead of 23 pages, PDF 18).

## 1.3.6 (6)

PDF import:
- All imported tables can be edited now. Tables without a heading row stayed a fixed HTML block (no typing, no table menu); framed tables now get their first row as heading, borderless ones a hidden empty heading row.
- A logo at the same place on every page becomes the page logo (front matter `logo`, position and height as in the PDF) instead of being dropped.
- Pictures come in as wide as in the PDF (a large logo filled the page).
- Title pages: lines centred on the page are centred even when a picture beside them shifts the text area; a short list of centred lines (contents on the title page) stays lines instead of becoming one long heading.
- A grey bar drawn cell by cell is the table's grey heading row (C172: „2. Kabine“, „7. Linker Flügel“).
- Values set flush right: the border between label and value is placed so that the fewest of them wrap; a few values starting at the same place („AUS“ under „AUS“) no longer make a narrow right column.
- A white box on a coloured page that Word shaded line by line is white in every row (checklist B: some rows were pink).
- A note under both columns (checklist B: „Bei allen Notfällen:“) is no longer put at the end of the left column.

## 1.3.6 (5)

PDF import, measured against the Word import of the same checklist (C172: tables 18 → 38 of 41, table content 37 % → 82 %, headings 82 % → 95 %):
- Borderless tables (a coloured heading bar over white cells, as in the emergency checklist) become tables, with the bar as heading row (also over two lines), numbered steps in a narrow number column, and values set flush right in their own right-aligned cell.
- A table broken between the two columns or onto the next page stays one table; grey bars inside a table are their own heading rows; tables with a heading row are no longer joined with the one before.
- Font family (Arial, Times …), line spacing and centred text (title page, notes) are taken over; page breaks only where the PDF page ends early (a break set by hand) or the page colour changes; see-through page colours come out as seen.
- Fixed: a frame around the whole page made a second copy of the page's tables; boxes open at the page end lost their last rows; Word's symbol bullets were taken for headings; lines of the title page no longer use up a heading level.

## 1.3.6 (4)

Fixed:
- AI: a long answer stopped mid-table when a continuation was refused (service busy or request limit – a continuation resends the whole conversation). MiniMark now waits and asks again (20/40/60 s, with a note), and if it still fails, the note names the AI's error instead of only „cut off“.
- AI: conversions are told how MiniMark writes two-column pages (emergency checklists) also when no images go along.
- PDF import: tables about as wide as the text (or a column) now fill it exactly – some were a little narrower than others.
- PDF import: a picture at the same place on many pages (the school's logo in the corner) is left out after page 1; a two-column section with nothing on one side is no longer made.

## 1.3.6 (3)

New:
- PDF import: two-column pages become two-column sections like in Word (the right column after a column break); the page size (A4, A5, Letter …), margins, font size and a running header or footer with the page number are taken over, so tables have the original width; a table going on on the next page stays one table.

Fixed:
- PDF import: frames missing a side (Google Docs, Word) become complete tables (a GPS receiver's manual: „Positioning Engine“ lost its right column); a two-column table with grey bars is no longer taken for page columns; lists in two columns (a GPS receiver's manual: iPhone/iPad) read column by column, the intro above stays across; „10.Aufsetzen“ is a numbered item.
- AI: when the answer with the images attached came back empty (length limit) and was sent again without them, the note now says so instead of „Images not accepted“.

## 1.3.6 (2)

Fixed:
- AI: when the model used its whole length limit for thinking and wrote no text („Antwort zu lang“), MiniMark asks once more for the answer straight away instead of giving up.
- PDF import: two-column pages (emergency checklist) are now read column by column; running footers with a page number are removed even when they appear on a few pages only; frames missing one side (Word often leaves out the right border) become tables; „STROBE- und“ keeps its hyphen.

## 1.3.6 (1)

New:
- AI: an answer cut off at the answer's length limit is continued automatically (up to 8 parts) and joined seamlessly – long conversions (a checklist from a PDF) no longer stop half way.
- PDF import: tables (from frame lines or columns lined up; row and cell colours, rows over all columns), coloured boxes (heading bars …) as sections with a background, page colours, text colours, two-column pages read column by column, and drawings made of lines (diagrams) taken over as pictures.

## 1.3.6 (0)

Version 1.3.6 – sums up 1.3.5: text boxes and shapes on images, the colour dialog with preview, Word import of drawings, PDF import, e-book export for Apple Books.

Fixed:
- Colour dialog: previews followed by “None” / “Automatic” and OK on a colourless text left an empty undo step; now nothing is left and the redo list stays.
- Colour dialog from the app menu: placed beside what it colours – a click made just before somewhere in the document no longer steers it there.
- Clean-up: leftovers of the system colour picker and the test switches of the e-book export removed.

## 1.3.5 (188)

Fixed:
- E-book: a text box reaching past the right or bottom edge of its image (e.g. with another font) is no longer cut off – the picture grows to take it in.

## 1.3.5 (187)

Fixed:
- E-book: an image with text boxes or shapes is drawn together with them into one plain picture (JPEG or PNG like the image) – Apple Books did not scale the boxes and shapes along with the image, they were too big and cut off (also Airwork and traffic pattern in the checklist).
- Backspace at the very start of a paragraph or heading: the block before joins it, and the block keeps its own kind (as in Word). A paragraph after a heading no longer becomes part of the heading.

## 1.3.5 (186)

Fixed:
- E-book: an image with text boxes or shapes becomes one picture together with them, so the reader can scale it as a whole – in Apple Books the overlay was larger than the image and cut off (also in the checklist's Airwork and traffic pattern pictures).

## 1.3.5 (185)

Fixed:
- E-book: the picture of the text boxes and shapes laid over an image came out larger than the image and cut off in Apple Books (the reader sizes pictures its own way); it is now the background of the image area and keeps its exact size.

## 1.3.5 (184)

Fixed:
- E-book: Apple Books on the Mac (two pages side by side) showed a book of only one page blank. Every e-book now ends with an empty page, so it never has just one.

## 1.3.5 (183)

Changed:
- E-book: no title page any more – with only the cover picture Apple Books opens on the text and shows it at once (with a title page it opened on a blank page 2).
- E-book: text boxes and shapes are laid over their image as one picture, so the reader's font size no longer enlarges them; their text is the picture's description.

## 1.3.5 (182)

Changed:
- E-book: a cover picture with title and author (shown in the reader's library).
- HTML and e-book export: text boxes and shapes grow and shrink with their image, as in the editor – in an e-book reader they were bigger than their place on the image.

Fixed:
- Colour dialog and the desktop app's background colour menu: “None” in German reads “Keine” (it said “Keiner”).

## 1.3.5 (181)

Fixed:
- Text colour and background lists: “Automatic” or “None” is marked when the text has no colour of its own. The Format menu of the desktop app also lists the current colour.
- Colour dialog: the area, “None” and colour wheel buttons are flat like the other buttons (they had a raised 3-D edge).

## 1.3.5 (180)

Fixed:
- E-book (EPUB): Apple Books showed a blank page for a book that fits on one page. The e-book now starts with a title page and tells the reader where the text begins.

## 1.3.5 (179)

Fixed:
- Colour lists (toolbar and right-click menus) always show the current colour, marked, even when it is not one of the recent colours – e.g. the text colour or background of a text box.
- Table background: the colour shown for a cell, row or column is the one it has now (its own, else the colour of all its cells, else the row's or table's) – the opacity slider is usable at once.
- Colour dialog: Cancel, or OK without a change, no longer leaves the document marked as changed.
- HTML and e-book export: no editor-internal data any more (the e-book was almost three times as big); text in text boxes takes the width it needs and no longer breaks inside a word.

## 1.3.5 (178)

Changed:
- Desktop app built with Electron 45.3.1.

## 1.3.5 (177)

Fixed:
- Background “Section” with the caret or a marking in a text box or shape colours the box itself; it no longer turned it into a padded section with round corners.
- The text colour menu and dialog show the colour of the text box (or section) the text is in.
- Table background: the area follows what is chosen (whole rows or columns by their head, the whole table, else the cell); several chosen rows or columns are all coloured.
- A see-through row or cell colour in a coloured table stays see-through (e.g. over a picture) and still does not mix with the table colour.
- Colour dialog: opens beside the object it colours (right, left, below or above) and no longer covers it; it could be scrolled sideways.

## 1.3.5 (176)

Fixed:
- With the right-click menu open, a click on another object (text box, shape, image, table) closes the menu; a right-click there shows that object's menu.
- A marking kept by a toolbar menu or the app menu (font, size, colour, background, templates) is dropped as soon as you click or type in the document again. Before, later commands such as table background, stripes or page break from the right-click menu could jump to that old place.

## 1.3.5 (175)

Fixed:
- A text box (or shape) fell out of its image under it when its section was formatted with the caret or a marking inside it – section background (also “None”), section font size, alignment. Its place on the image is kept now (so since at least 1.3.5.130).
- Colour dialog: the red stroke for “none” in the preview runs the same way as in the icons.

## 1.3.5 (174)

Changed:
- Colour dialog: “None” (text colour “Automatic”, table lines “Standard (grey)”) is in the dialog and chosen when the object has no colour; it previews too.
- Table background: the area (cell, row, column, table, stripes) is chosen in the dialog, preset from the menu; switching moves the preview.
- A colour for a row or the whole table replaces the cell colours in it; a see-through row or cell colour no longer mixes with the table colour below it.
- The dialog opens right or left of the mouse inside the document area.

Fixed:
- After the dialog a kept marking could steer later commands (e.g. table colours went to an old place).

## 1.3.5 (173)

New:
- Colour dialog preview: every colour shown in the dialog appears on the object (or marked text) at once; OK keeps it as one undo step, Cancel / Esc restores the previous state – for all colour dialogs.

Fixed:
- The colour dialog opens beside the object inside the document area, never over the AI or contents panel.
- Text box background “Colour …” forgot its text box after the first colour.
- A soft see-through background (e.g. rgba …,.18) counted as dark and gave the text box white text.

## 1.3.5 (172)

Changed:
- Settings: the local AI choice names Strata too (“Local AI (LM Studio, Ollama, Strata …)”); it works like the others through its OpenAI-compatible interface.

## 1.3.5 (171)

Fixed:
- Colour dialog, all ten ways in (toolbar, app menu, text box, shape, picture, table): it starts with the object's current colour including opacity – a see-through background opened as yellow, line colours with the last “More …” colour instead of their own. Without an own colour it starts with the colour used last.
- The dialog opens beside the click on “Colour …” and keeps the object free; from the app menu still in the middle.
- “Recently used” is read fresh each time (another window may have added colours).

## 1.3.5 (170)

Changed:
- Shape fill: the “See-through” switch is gone – the opacity is set only with the slider in the colour dialog, which now opens with the fill's real opacity and applies exactly what it shows (switch and slider did not know of each other).

## 1.3.5 (169)

Fixed:
- Zooming out made a coloured page area (e.g. a red page) flash behind other content for one frame: the page colours are now redrawn before the frame is shown.

Word:
- See-through text box backgrounds are exported see-through (Word keeps their opacity); before they were mixed with white.

## 1.3.5 (168)

Changed:
- Desktop app built with Electron 45.3.0 (was 45.2.3).

## 1.3.5 (167)

Fixed:
- Colour dialog: the opacity slider showed for lines and text colour too, and an empty “Recently used” row took room – hidden rows were shown by their layout rule.

## 1.3.5 (166)

Changed:
- Colour dialog: the system picker is a colour-wheel button; the value field takes the whole width (rgba values fit); new “Opacity” slider for backgrounds and fills, also applied to a colour from the system picker.

## 1.3.5 (165)

Changed:
- Colours the same everywhere (object menus, toolbar, app menu): None / Automatic, a row with the colours used last (shared by all objects) and “Colour …”. The fixed swatches moved into the colour dialog, which shows the palettes for the purpose: backgrounds and fills Soft, Strong and White to black; lines and text the strong colours and White to black. Table lines: “Standard (grey)”. Shapes: “See-through” for the fill.

Fixed:
- A colour for several separately marked passages coloured only the last one.

## 1.3.5 (164)

Fixed:
- Desktop app (Mac): MiniMark could hang after „Open“ with the open panel still shown. While a sheet (open, save, question) is up, the app menu, window title and document are no longer changed; the latest state follows shortly after the sheet has closed.

## 1.3.5 (163)

New:
- Own colour dialog for every “More …” colour: swatches, hex field, recently used colours, button to the system picker. ↩ / OK applies the colour shown – also unchanged –, Esc / Cancel changes nothing. The system picker reported neither and applied each click at once.

Fixed:
- Centred images as wide as the column stuck out on the right (at 75 % or with a narrow window): no room is kept for the anchor symbol any more.
- “More …” for line colours no longer applies the remembered colour when it opens.

## 1.3.5 (162)

Fixed:
- Text boxes and shapes on images: the zoom was computed from the editor's width rounded to whole pixels – far down a long document the boxes lay up to 125 px beside their image (most at 200 %, also for one frame while the window was dragged). Now exact at every zoom.
- An image as wide as the column wrapped below its (invisible) anchor by a rounding fraction: 24 px more space above it after dragging the window narrower.
- Centred images with an anchor sat 10 px left of the middle (room for the anchor symbol on one side only).
- “More …” for line colours read the remembered colour only when the window started.

Word:
- A drawing centred on the text column in Word (reaching equally far into both margins) is imported centred.

## 1.3.5 (161)

Fixed:
- Text boxes and shapes stay exactly on their image at every zoom and while the window is dragged: they followed only size changes of the image, not moves (text above wrapping differently) – off by up to 300 px; at zooms other than 100 % rounding far down the document put them up to 20 px beside it.
- “More …” for line colours: the colour remembered is applied at once – closing the picker with ↩ unchanged sent nothing. Tables use the remembered colour too.

Changed:
- Line weight “None” is an icon; it keeps the line colour, which comes back with the next weight (text box, shape, picture, table).
- Tables: “No borders” left the border kind row – it is “None” under weight.

## 1.3.5 (160)

Changed:
- Lines in one unit for all objects: text box frames, shape lines, picture borders and table lines are set in pt – weight None · 0.5 · 1 · 1.5 · 2 · 3 pt plus a field for any weight (0.1–5 pt; “Other weight …” in the app menu), solid/dashed/dotted and colour, the same menu everywhere. Tables get a weight and dotted lines.
- A line colour or style on an object without line gives it a 1 pt line (table without borders: outer border).
- Older values (px) stay as they are and show converted to pt; new values are saved in pt, also by the Word import.

Word:
- Table line weight and dotted lines are exported and imported; dotted shape lines export as dotted.

## 1.3.5 (159)

Changed:
- A line colour or line style for an object without line or border gives it the thin one, the same everywhere: text box frame (thin), shape line (thin, 1 px), picture border (0.5 pt), table without borders (outer border only).

## 1.3.5 (158)

New:
- „More …“ for line colours (picture border, shape line, text box frame) starts with the colour last chosen there – shared between them, kept across restarts.
- Text box frame: „More …“ for any colour.

Fixed:
- Dragging the window: the heading under a drawing no longer jumps (the room under the image only grows while dragging and is set exactly when the window rests); ✥, … and the chain symbol move in the same frame as the image.

## 1.3.5 (157)

Fixed:
- Colour picker („More …“ everywhere): while it is open, no command or background process moves the focus back into the editor – the chosen colour always arrives (macOS cut the picker off its target).

## 1.3.5 (156)

Fixed:
- Dragging the window size: text boxes, shapes and the image's marks (✥, …, chain) follow the image in the same frame – they jumped up and down.
- Making a narrowed image (zoom below 100 %, narrow window) smaller or larger: its text boxes and shapes now shrink and grow with it.
- Desktop app: Format › Picture › Border › More … takes the chosen colour (the picker lost its target).

## 1.3.5 (155)

Fixed:
- Pinch or ⌘-scroll zoom over a drawing, table or other object: the point under the pointer stays there (the drawing slid out of view).
- A text box reaching below its image no longer covers the text after it – the space under the image grows by that much (display only).
- Text boxes and shapes follow their image at once when it gets narrower or wider (window size, zoom) – they could stay at an old place.
- Desktop app: „More …“ colours from the app menu (Format › Picture › Border, Format › Shape …) open the colour picker.

## 1.3.5 (154)

New:
- Making an image with text boxes or shapes larger or smaller (size handles, double-click on a handle) resizes them along: text size, box width and line width follow the image, already while dragging.
- Picture border: colour buttons and „More …“ (any colour), in the right-click menu and in Format › Picture.

Fixed:
- Zoom: thin lines and arrow heads of shapes no longer grow when zooming in – shapes are scaled as a whole like text boxes.
- Dragging the window size: the view keeps its place while the layout settles (it could jump far away or out of the document).

## 1.3.5 (153)

New:
- Desktop app: Format › Shape – shape, line and fill of the chosen shape, as in its right-click menu.

Changed:
- Desktop app: the picture border is now in Format › Picture (as in the image's right-click menu) instead of its own entry.

Fixed:
- Zoom and window size: the view keeps its place (⌘− could jump to the end of the document; making the window wider or narrower moved the page far up or down).
- Page view, print and PDF with the editor zoomed: text boxes and shapes on images keep their size (they were drawn too small at 150 %).
- Zoomed editor: grabbing a text box's handle no longer changes its width by itself.

## 1.3.5 (152)

Fixed:
- German menu: Fill › „Keine“ (was „Keiner“).

## 1.3.5 (151)

Changed:
- Zoom: an image carrying text boxes or shapes (e.g. an imported drawing) keeps its size; it no longer grows out of view, and its lines, arrows and texts stay exactly as they are in relation to the image. The text around it zooms as before.

Fixed:
- After zooming, text boxes and shapes are laid out on their image again at once (they could stand beside or above the image; lines there could not be chosen and the image was chosen instead).

## 1.3.5 (150)

Fixed:
- Text boxes on an image shown narrower than its own width (zoomed in above 100 %, narrow window) shrink with the image like the drawn shapes – their text covered the drawing.
- ⌘Z keeps the view where it was even when the table of contents above changed height (the last ⌘Z rolled the page up a bit).
- Shapes without fill are chosen on their outline only, as in Word; their inside lets a click through – e.g. to an arrow head lying on a chosen circle.

## 1.3.5 (149)

New:
- Desktop app: file dialogs remember the last folder used (also after a restart). Open dialogs start there; save dialogs start in the document's own folder, or in the last folder for a new document.

Fixed:
- One chosen text box: the font size menu shows its size, and a size typed or picked applies to that box only (it changed all text boxes of the image). Bold, Italic and so on work on it too.
- Toolbar menus no longer drop a single chosen text box or object when they open.
- ⌘-click on a text box right next to the chosen one adds that box (the chosen one kept the click).
- ⌘Z after formatting chosen text boxes no longer scrolls towards the end of the document.
- ⌘-click on a line or arrow lying on a chosen shape's handle adds it (the handle swallowed the click); a press on the head of an arrow counts as on the arrow, not on the image.
- Word import: pictures cropped in Word are cut like there, and white patches grouped with them are painted into the image (the Platzrunde showed blurred pieces and a stray, undeletable object in the top left corner); shapes in nested groups land in their place.

## 1.3.5 (148)

New:
- Font size menu: a field to type any size (e.g. 5 or 5.5), ↩ applies it – to text, a section or chosen text boxes.

Fixed:
- Several chosen text boxes: Bold, Italic, Underline and Strike-through are no longer greyed out and apply to the whole boxes.
- ⌘Z after formatting several ⌘-clicked text boxes or shapes keeps all of them chosen (sometimes only the first one was).
- Clicking a text box under another one brings it to the front only on screen: the order in the file stays, ⌘Z has nothing to undo and the document no longer counts as changed. Shapes keep their place.
- ⌘-click on a line or shape lying on an image chooses it instead of the image.
- ⌘Z holds the view in the desktop app (the browser could move the caret to the top of the window).
- Search and replace: a replacement with a link (Markdown or HTML `<a href>`) or other inline formatting is inserted formatted.
- Word import: numbered boxes (Notfall checklist) – the number hugs its text like in Word, the title is bold only where Word has it bold; lines break like in Word.
- Desktop app (macOS): the open file is no longer greyed out in File › Open (second attempt).

## 1.3.5 (147)

Fixed:
- Desktop app (Linux): “Install” in the update dialog followed by “Restart now” closes MiniMark again and starts the new version (since 1.3.5.42 the restart was refused because the installed app is not in the Downloads folder).

## 1.3.5 (146)

Fixed:
- Desktop app: the page no longer jumps while editing – Backspace, Delete, ↩ and typing keep the view as long as the caret is in it (the browser misjudged the caret in the enlarged editor); if an edit takes the caret out of view, MiniMark scrolls just far enough.
- Deleting a chosen object (table, image, page break …): the page no longer jumps to the next object; it is only brought into view when none of it is visible, and only as far as needed.
- Links, search and replace, drop and returning from the page view no longer let the browser scroll on its own.

## 1.3.5 (145)

Changed:
- Toolbar „Insert“: one button for the table of contents and the list of images (a menu with both), with the same icon as in the outline.
- Word import: a table as wide as the text in Word (or wider) gets full width – flush with headings and coloured bars above it (e.g. “Vorflugkontrolle”).

## 1.3.5 (144)

Changed:
- Word import: a short bold line in a larger font that ends with a colon (e.g. “Alarmfolge:”) is no longer taken for a heading – it introduces what follows.

Fixed:
- Desktop app: typing or Backspace in a text box on an image could make the page jump (the browser misjudged the caret position in the zoomed editor). While the caret is in view, the page now stays.

## 1.3.5 (143)

Fixed:
- Page view and PDF: thin lines in the page colour in tables with coloured rows (e.g. the emergency checklist) – from rows set tighter than the font and from the continuation arrow's cell.
- Page view and PDF: the arrow line under the first part of a split borderless table was invisible (drawn in the transparent border colour).
- Borderless tables with coloured rows or cells now stay inside the text edges, flush with headings and boxes above them (before they reached a bit into the margin, like borderless tables without colour still do so their text lines up).

## 1.3.5 (142)

Fixed:
- Page view and PDF: a table split at the very bottom of a page lost the arrow line under its first part (it fell outside the text area and vanished).

## 1.3.5 (141)

New:
- Word import: a table of contents typed in Word (entry, dot leader, page number) becomes MiniMark's own table of contents – entries link to their headings, page numbers and dots come from the page view.

Changed:
- With a document line spacing set, tight tables (“eng”) use it too and have no extra space above and below the text in a row – as in Word. The imported Preflight check now fits its pages as in Word.

## 1.3.5 (140)

Fixed:
- An HTML table MiniMark keeps as plain HTML (e.g. with cell formatting the table menu cannot set) lost its merged cells: a title over two columns shrank to one column and the columns shifted.

## 1.3.5 (139)

Changed:
- Word import: the page margin is per side the smallest of all sections of the Word document (MiniMark has one margin for the whole document) – pages with narrower margins in Word no longer get less room.

## 1.3.5 (138)

New:
- Document setting “Line spacing” (Page setup › Text, front matter `zeilenabstand`): default, 1, 1.15 (Word's “Single”), 1.3, 1.5, 2 – in the editor, page view, PDF and Word export.
- Word import: the line spacing of the original comes over as the document's line spacing; the column gap of two-column sections too.
- Word import: shaded boxes (a shaded title line, paragraphs below in another shade – e.g. the emergency checklist) become borderless full-width tables with the title as header row – chosen, moved and split like any table.

Fixed:
- Page view and PDF: a two-column section after a heading (e.g. “Notfall-Checkliste”) no longer leaves the heading alone on a page – the columns were measured with another gap than they were set with.
- Page view and PDF: list items split between columns no longer stand further apart than in the editor.

## 1.3.5 (137)

New:
- Text boxes and shapes: choosing them is enough to format them as a whole – click one (or several with ⌘-click or a frame), then font size (also larger/smaller), font, bold, italic, text colour, background, remove formatting from the toolbar, and line, line width, fill from the right-click menu act on all chosen boxes or shapes. No more marking the text in each box.

Fixed:
- Word import: drawings on a page narrower than the drawing (e.g. A5) – the text in the boxes shrinks with the drawing, so the boxes no longer overlap.
- Word export: shapes and text boxes no longer shift down on a full-width image.
- Page view and PDF: imported lines and curves are no longer distorted, arrow heads have their size.
- Text box look (right-click menu) keeps padding, line height and text colour, e.g. of imported boxes.
- Desktop app (Mac): the open dialog no longer shows the file open in MiniMark greyed out.

## 1.3.5 (136)

New:
- Word import (Extended MD): drawings come over as an image with MiniMark shapes and text boxes on it – a Word drawing canvas or group, or loose shapes on paragraphs without text (their height worked out from the paragraphs before, as Word lays them out; e.g. an Airwork sketch). Lines with their arrow heads, also turned or mirrored; rectangles, ellipses, triangles; text boxes with their frame, fill, width, font and size; pictures of the drawing put together into the image. Shapes MiniMark exported over an image come back onto that image.
- Shapes: new kind “curve” for Word's freeform lines (from the import), also back to Word as a curve.

Fixed:
- Word export: shapes and text boxes over an image could be shifted sideways in Word when something invisible (anchor) stood before the image.
- Word export: lines in text boxes as close as in the editor (they overflowed their box).

## 1.3.5 (135)

New:
- Toolbar „Insert“: buttons for a text box and a shape (with the list of shapes) on the chosen image – grey until an image is chosen.
- Shapes: „More …“ colours for the line and the fill, as for text boxes.

Changed:
- Image right-click menu: „Insert table on image“ is now „Insert table“.

Fixed:
- Shapes: the page no longer scrolls while a handle is dragged (an arrow tip followed the mouse badly).
- Shapes with a fill no longer blink or vanish while their size changes.
- A shape copied onto an image of another size or shape keeps its size in pixels – a circle stays a circle (also when dragged onto another image).

## 1.3.5 (134)

New:
- Shapes and arrows on an image: right-click the image › Insert shape › (desktop app: Insert › Shape on Image) – rectangle, rounded rectangle, ellipse, triangle, line, arrow, double arrow. Like text boxes they belong to their image (move, copy, delete with it). Click (on lines: on the line itself) chooses, dragging moves; handles at corners and edges, lines at their two ends (⇧: square/circle, 45° steps). Right-click: change shape, line width/dashed/colour, fill solid or see-through. Shown in page view, print, PDF and as real Word shapes in the Word export.

## 1.3.5 (133)

Improved:
- PDF import: images on text pages are taken over at their place; bold, italic and code text keep their format; a bold line in body text size stays a bold paragraph instead of becoming a heading; lines ending in “.”, “,”, “;” or “:” and text sizes used for much of the document no longer count as headings.
- AI attachments: any text file can be attached (code, Makefile, plist …, also files with other text encodings); .webloc/.url link files send their address. Only binary files are refused.
- AI assistant: the predefined keys can be folded away and unfolded with the arrow in front of “Keys (n)” – like the outline entries; the state is remembered.
- AI with a selection and attachments: the instruction to the AI now says explicitly that every paragraph of the selection must be kept.
- Compare tabs: when the comparison is closed, the editor shows the line last looked at (clicked line, current difference or the line in the upper third of the view) at the same height, with the cursor there – also with “Changes only”. Double-click a line: go there directly.

## 1.3.5 (132)

New:
- File › Import › PDF Document …: opens a PDF as Markdown in a new tab – headings from the font size, lines of a paragraph joined (also hyphenated words), bullet, numbered and check lists, contents lines without dot leaders; running headers, footers and page numbers are left out; pages without text (scans) are taken over as images.
- AI assistant: file attachments – paperclip next to the send button, drag files onto the AI pane or paste them into the input field. Word (converted like the Word import, images included), PDF, Markdown/text and images. Attachments show as chips above the input and stay with the chat of this tab until removed with ×. Without a selection the reference is “Attachments only · document untouched” and the result opens in a new tab named after the first attachment. PDFs go to Claude and OpenAI as documents, to LM Studio as text (scanned pages as images).
- Includes pdf.js (Mozilla, Apache License 2.0) – licence in vendor/LICENSE-pdfjs.txt; listed in “About MiniMark”.

## 1.3.5 (131)

Changed:
- Repeated ⌘V of text boxes / tables on an image: each further copy is offset by 20 pixels to the right and down on every image (before 3 % of the image's width and height – large on big images, wider than high on wide ones).

## 1.3.5 (130)

Fixed:
- ⌘V of several chosen text boxes / tables on images: the copies keep their arrangement (distances as on the source image), the group's top left corner goes to the pointer – before they lay exactly on each other.

## 1.3.5 (129)

Fixed:
- ⌘V with a chosen text box: the page no longer jerks. Cause (found with the paste log): the caret next to the chosen box became outdated, the caret tidy-up then moved it into the box on its image and scrolled there; a caret next to a text box is now left alone.

## 1.3.5 (128)

Fixed:
- DeepL: a selection over several blocks (heading, paragraphs, formulas, images with text boxes) is translated block by block – every block keeps its kind and place, formulas and images stay untouched (before: everything became one heading, the image moved).
- ⌘Z after a change that also updated the table of contents no longer jumps to the table of contents.

## 1.3.5 (127)

Fixed:
- ⌘V of a text box or table onto an image no longer moves the page (the view as it was at ⌘V is held).
- ⌘V without pointing anew (or pointing beside the images) goes on with the last copies – before it went back to the original's image.
- ⌘Z scrolls only to what was really undone, and only when it is out of view – not back to an old caret position.
- A click that brings a text box to the front is no ⌘Z step of its own any more.
- DeepL: a selection ending at the start of the next block (triple click, ⇧↓) – heading and paragraph stay as they were.
- Paste log: also records who scrolls the page in the 2 s after ⌘V and ⌘Z.

## 1.3.5 (126)

Changed:
- ⌘V of text boxes and tables onto images follows one rule: the target is the image you last pointed at (mouse or wheel/trackpad), taken at that moment – scrolling by the app (⌘Z, jump to the caret) no longer changes it; on its own image the copy also goes to the pointer's spot.
- New: ⌘C/⌘V log – Help › Show paste log (⌘C/⌘V) opens the folder with einsetzen.log (what was under the pointer, how the target was found, where the copy went).

Fixed:
- DeepL: translating a selection from a heading into the following paragraph kept everything as heading – the blocks now stay as they were.

## 1.3.5 (125)

Security (check of 07.11.2026):
- Desktop app: links to files open only documents, images, sound, video and folders with their program (fixed list); programs, scripts, shortcuts (.terminal, .fileloc, .webloc, .workflow, .py, .lnk, .url, .hta …) and unknown types are only shown in their folder.
- Desktop app: camera, microphone, location, notifications and other browser permissions are refused; only clipboard and full screen are allowed.
- Desktop app: Electron fuses set when building (no start as Node, no NODE_OPTIONS / inspect arguments, app only from its package).
- Desktop app: no WebSocket connections from the page.
- Web server: deepl.php only answers requests from the app itself (Origin required); HSTS switched on.
- New tool: tools/minimark-servercheck.sh – live check of the web server (headers, blocked files, PHP endpoints, TLS).

## 1.3.5 (124)

Changed:
- A click on a partly covered text box (or table on an image) brings it to the front; the menu entry is now “Send to Back” instead of “Bring to Front”.

Fixed:
- ⌘V of a text box or table: scrolling with mouse wheel or trackpad onto another image counts as moving the mouse – the copy goes onto the image under the mouse, not back onto the last image used or beside the original.

## 1.3.5 (123)

New:
- Word export: text boxes and tables on an image become Word text boxes over the image, at their place, with background and border (before: paragraphs below the image).

Fixed:
- ⌘V of text box copies near the image edge: the copies no longer lie exactly on each other (the step was taken back when the copy was moved into the image); at the edge they step the other way.
- A click on the top one of overlapping text boxes chooses that one, not one below it.
- ⌘V of a table with the mouse over an image: the image is found through anything lying over it.

## 1.3.5 (122)

New:
- Table line colours: Frame › colour swatches (grey, black, blue, red, green, orange, violet) and “More …”; saved as “linienfarbe #…” in the table mark; Word export uses it.
- Text boxes and tables on images now also on images in a line of text.
- Table menu of a table on an image: Bring to Front.

Fixed:
- ⌘V of copies onto another image: after ⌘Z the offset goes back too – the next ⌘V lands at the mouse again, not offset by the copies taken back.
- ⌘V of a copied table with the mouse over an image: also when the clipboard wraps the table (section, comments) and through the marks lying over the image.

## 1.3.5 (121)

New:
- Tables on images: a text box holding a table. Right-click an image › Insert table on image (also Insert › Table on Image), drag a table onto an image (it must lie completely on the image; partly over it, it is placed beside it as before; ⌥ = copy), or ⌘C a table and ⌘V with the mouse moved onto an image. The table tools work inside it; page view, print and PDF show it on the image. A table on an image does not change the remembered look of text boxes.

Fixed:
- After ⌘Z of all text box copies on another image, the next ⌘V without moving the mouse goes onto that image again (before: back to the original).
- Right-click into a table cell inside a text box shows the table menu.

## 1.3.5 (120)

Fixed:
- After ⌘V of a text box onto another image, further ⌘V without moving the mouse stay on that image, each slightly offset (before they went back to the original image).

## 1.3.5 (119)

Fixed:
- ⌘V of a text box goes onto the image under the mouse only when the mouse was really moved since ⌘C or the last ⌘V. Before, after ⌘Z (the page scrolls back) another image could lie under the resting mouse and get the copy.

## 1.3.5 (118)

Fixed:
- ⌘V of copied text boxes no longer touches the text at the cursor (a second ⌘V gave the original text box an empty line); the pasted text box is chosen afterwards.
- A text box pasted near the edge of an image moves in until it fits at its natural width (it could become one letter wide).

## 1.3.5 (117)

New:
- Text box: Bring to Front (right-click and Format › Text Box) for overlapping text boxes.

Changed:
- ⌘V of a copied text box: with the mouse over another image it lands on that image at the mouse; otherwise slightly offset from the original, so the copy is visible.

Fixed:
- Typing “5. ”, “- ”, “[ ] ” etc. in front of existing text turned the paragraph into a list and deleted its text. The text now stays in the list item; ⌘Z gives back the typed characters as text.

## 1.3.5 (116)

Changed:
- Desktop app: Electron 45.2.1 → 45.2.3.

## 1.3.5 (115)

Changed:
- A new text box takes over the complete look of the text box last styled or written in – background, border and the text format at the cursor (font, size, colour, bold, italic …). Remembered per tab; a new tab starts with a transparent box without border and plain text.

## 1.3.5 (114)

Changed:
- Text box menu (right-click and Format › Text Box): only Background and Border. The text in a text box is formatted with the toolbar, as in tables; a new text box takes over the last background and border.

Fixed:
- “More …” colour picker: opens at the menu also the first time (it could still open in the top left corner).
- Chosen text boxes can be grabbed again just beside their edge; before, the image under them was dragged and the choice was lost.

## 1.3.5 (113)

Fixed:
- “More …” colour picker (text box and table background, also text colour and background in their pop-ups) opens where the menu was – before it could hang in the top left corner of the window.
- No “+ Paragraph” insert lines on an image under a text box, and none while a right-click menu is open.
- Several text boxes chosen with ⌘-click on the same image move together; text boxes never take part in moving several blocks.

## 1.3.5 (112)

Changed:
- Text box menu laid out like the table menu: submenus Background (the colour swatches of the table menu plus More …), Border (line as icons: none, thin, thick, dashed; colour) and Font (the toolbar fonts, sizes, bold and italic as icons). Dark backgrounds get white text by themselves.

New:
- App menu: Insert › Text Box on Image and Format › Text Box (insert plus background, border, font – the same entries as the right-click menu).

Fixed:
- After deleting a chosen object via the right-click menu, its blue frame could stay behind.

## 1.3.5 (111)

Fixed:
- Text boxes stay visible while their image is dragged (they disappeared behind it).
- Dragging a text box across text towards another image: the box follows the mouse instead of hanging at the edge of the old image. Dropped beside the images, it lands at the nearest place on its own image.
- ⌫ at the start of a text box no longer jumps out of the box to the text or object before it.
- The ✥ and … buttons of a text box can be reached and clicked; on the way the buttons no longer switch to the image underneath. A click on ✥ or on the edge chooses the text box.
- Deleting an object (image, table …) also deletes its jump anchor (chain symbol) when the anchor stood in its own line; one ⌘Z brings both back. Before, the anchor stayed and needed a second delete and a second ⌘Z.

## 1.3.5 (110)

New:
- Text boxes on images: right-click an image › Insert text box. A text box lies on its image (own line, freely placed or wrapped), is moved by its edge and snaps to the image edges, the image centre and other text boxes; background, border, font, size, bold and italic via right-click, and the last choice is remembered for the next text box (new ones start transparent without border). It hangs on the image's jump anchor and moves, copies and deletes together with the image. Saved as a section `<div data-textfeld="…">` right after the image; shown on the image in page view, print and PDF.

## 1.3.5 (109)

Changed:
- The table of contents now follows changes to headings by itself (typing, renaming, adding, deleting), like the list of figures. One ⌘Z undoes the change together with the update.

Fixed:
- Opening a document no longer changes it: since 1.3.5.108 a missing jump anchor was added right after opening and the document was marked as changed. Lists and anchors are now brought up to date only together with a real edit, as part of the same ⌘Z step.

## 1.3.5 (108)

Fixed:
- The list of figures and missing jump anchors are now brought up to date after typing as well – before, only commands and copies triggered it, so an image that had lost its anchor got it back only after updating the list by hand. Right after ⌘Z/⇧⌘Z nothing is updated, so undo is not immediately redone.

## 1.3.5 (107)

Changed:
- A copy of an image or object that has a jump anchor (⌥-drag, copy and paste, several objects at once) automatically gets its own anchor, and an existing list of figures is updated at once – including new and deleted images. One ⌘Z undoes the copy together with the update.

## 1.3.5 (106)

Fixed:
- A jump anchor in front of an image or object (for example from the list of figures) now always moves with it – when it is placed freely, moved to another gap, dragged as a wrapped image or moved between blocks. Before, the anchor could be left behind and deleted with an empty paragraph, so the chain symbol and the jump target were gone.
- Copies of an object no longer duplicate its anchor; the list of figures gives a copy its own when it is updated.
- Dragging an object sideways whose handle sits near the top or bottom edge of the window: a slight vertical wobble no longer scrolls the document (the object moved up or down with it). Scrolling at the edge starts only on a clear movement towards it.
- An object dragged down past the window edge no longer leaves the document: scrolling stops at the end of the document and the object stays inside it.
- At its starting position an object shows the green line too when that position is also a snap point (e.g. the page centre); before, only the frame of the starting position appeared.

## 1.3.5 (105)

Changed:
- Dragging several selected objects sideways: the object you hold is the master. It snaps like a single object – text margins, page centre, its starting position and the left edge, centre and right edge of the nearest fixed object above it – and can use the whole text width for that. The other selected objects move by the same distance; each stops at the text margin on its own instead of stopping the whole group.

Fixed:
- While dragging several objects, stopping at the text margin or at the starting position always shows the green line or the frame of the starting position (before, the group sometimes stopped without any line).
- Dragging an object whose handle sits at the top edge of the window (the object above it scrolled out of view) no longer scrolls the document at once; scrolling at the window edge starts only when the mouse is moved towards that edge.

## 1.3.5 (104)

Fixed:
- Several selected objects dragged by grabbing a formula itself (not its ✥ handle): afterwards all stay selected, so the next drag moves them all again. The click that follows a drag no longer changes the selection for any kind of object.

## 1.3.5 (103)

Fixed:
- Several objects dragged together: the green snap lines and the snapping now refer to the object under the mouse pointer, not to another selected object.
- A centered or right-aligned image or table resized at a left handle stops at the left text margin and no longer jumps to the end of the document on release; the edge opposite the handle stays where it is for every alignment.
- A centered or right-aligned image dragged sideways no longer jumps to the end of the document while dragging and keeps its height; its jump anchor stays with it.
- The dashed frame shown while dragging is no longer drawn over the toolbar.
- The image source icon reappears right after dragging when the mouse is still on the image.

## 1.3.5 (102)

Fixed:
- Several objects dragged together to the right edge and back: the formula no longer disappears out of the window (an old shift value was used after it snapped to the edge).
- Resizing an image at a left handle stops at the left text margin; before, it grew beyond the margin and jumped back on release. The same applies to tables and, for freely placed objects, to the right margin.
- Resize handles are no longer drawn over the toolbar when the object sticks out above the window.
- The image source icon moves with the image and is hidden while dragging; no lone text cursor at the left margin next to a freely placed image.

## 1.3.5 (101)

Fixed:
- Resizing an object whose top edge is above the visible area: it now grows downwards, the edge opposite the handle stays where it is on the screen (before, the view moved so the object seemed to grow upwards).
- Several selected objects dragged together by the image itself: afterwards they stay selected (before, the selection was lost and the next drag moved only one object).
- A freely placed object above a heading no longer moves down when it is moved sideways (it took over the larger spacing of the heading).

Changed:
- Several objects dragged sideways together now snap like a single object – including to the left/right edge and the middle of the object above.

Changed (internal):
- Free placement cleanup, step 4 of 4: dragging one object and dragging several objects share the same snapping, display and placement.

## 1.3.5 (100)

Fixed:
- Several selected objects dragged sideways together no longer change their height or order, and no longer jump away from the mouse pointer when dragged a second time.

Changed (internal):
- Free placement cleanup, steps 1–3 of 4: one place answers "where is this object", one place sets it – dragging (single and several objects), resizing and copying all use them.

## 1.3.5 (99)

Fixed:
- Resizing an image at a corner no longer jumps: the size follows the mouse smoothly (the corner moves along the image diagonal, keeping the aspect ratio).
- An image alone in its paragraph no longer has a small extra gap below it; the text below keeps the same distance whether the image is in the text flow or placed freely.
- Freely placed code blocks and quotes keep their normal spacing to the text (they moved up a little).

## 1.3.5 (98)

Fixed:
- Resizing a freely placed image with a handle: the image shrank to its minimum size. It now resizes normally, up to the text width.

## 1.3.5 (97)

Fixed:
- Dragging a freely placed object sideways a second time: the object jumped away from the mouse pointer (to the left, partly out of the page) instead of following it.

## 1.3.5 (96)

Fixed:
- A freely placed object that moves below a wrapped image no longer leaves a large empty space: it now sits directly below the image with the normal paragraph spacing. Wrapped images in the paragraph after it no longer count as obstacles, because they move down together with that paragraph.
- Desktop app: the Table menu now also offers "Reset position" for a freely placed table, like the right-click menu.

## 1.3.5 (95)

Fixed:
- A freely placed object (image, table, formula …) no longer moves down a little when it is moved only sideways: above and below it, it keeps the normal paragraph spacing, as in the text flow. Two freely placed objects one below the other are also separated by the paragraph spacing.
- A freely placed image no longer lies on top of a wrapped image (left or right, text flowing around it) – it moves below it, as it already did for wrapped objects that were moved themselves.

## 1.3.5 (94)

Changed:
- The chain symbol of a jump target that belongs to an object (e.g. the anchors the list of images creates in front of each image, or an anchor in front of a table) now sits directly after the object at its lower right – like the chain symbol after a heading – and moves with the object, also when it is placed freely. It no longer takes up a line or space in the text (the file itself is unchanged).

## 1.3.5 (93)

Fixed:
- Moving an image freely sideways left an empty line with the anchor (chain) symbol above it when the image had a jump target (e.g. from the list of images). The anchor now sits in the margin and no empty line remains.

## 1.3.5 (92)

Fixed:
- Moving an image freely sideways while the insertion line was shown directly above it made the image jump to the end of the document. It now stays where it was dropped (same fix for tables and formulas).

## 1.3.5 (91)

Changed:
- “Reset position” for freely placed images, tables, formulas, code blocks and quotes is now directly in the right-click menu – with and without Extended MD (before: with Extended MD only under Text wrapping ›; tables had no entry).

## 1.3.5 (90)

Changed:
- “Decrease indent” is greyed when there is nothing to outdent (like Word): paragraph or object not indented, list item on the first level of a list that is not indented, code line without leading spaces.

## 1.3.5 (89)

Fixed:
- Undo: commands that change several objects at once (aligning or wrapping two chosen images, table commands) and changes that update the table of contents or list of tables automatically are undone with a single ⌘Z (before: two).
- Inline code without a selection now switches on and off for the following text like bold (before: nothing happened).
- Turning a paragraph into a code block shows its text as plain text straight away (before: bold, links or images were still shown in the code block but lost when saving).
- An empty formula that is still being entered is not saved as “$$”.
- A formula directly next to letters or digits (“A$1.3$”) is saved with a space so it is read back as a formula.
- Greyed when they cannot do anything: in markup/text view grow/shrink font, clear/copy/apply formatting; justify for a chosen table or image; “Embed all images”, “Save all as image files” and “Reset free position” when there is nothing to do.

Internal:
- New check tools/regression/wirkung.py: every enabled command in 13 situations – saving/opening keeps what you see, one ⌘Z restores, enabled commands have an effect.

## 1.3.5 (88)

Fixed:
- Inserting next to a selected object (page break, table, image, line, code block, formula …) now always goes to the side where the cursor blinks – horizontal rule, page break, spacing, table, table of contents, list of images as a block, footnote, emoji, image, formula and link in a new line of their own. Before, some of them landed at an old cursor position (e.g. the list of images at the end of the document), inside the object (a footnote inside a code block) or turned the object into something else.
- Paragraph and text formats (heading, lists, quote, alert, style, bold …) are greyed when an object is selected – a heading no longer turns a table into a heading.
- A horizontal rule inserted in a table cell or code block goes directly after it (before, it was shown but lost when saving).

## 1.3.5 (87)

Fixed:
- Switching tabs back and forth no longer adds empty undo steps (the width of tables with an overflowing header row was counted as a change).
- ⌘↩ with a page break, table or other block selected inserts the page break right next to it (before: further down at an old cursor position). Applies to the menu Insert › Page break as well.
- Message when switching Extended MD off now matches the tools (they ask instead of being greyed).

## 1.3.5 (86)

Changed:
- Tools that need Extended MD (font, colour, page setup, two columns, alignment …) no longer look greyed in standard Markdown – they are selectable like the menu entries and offer to switch Extended MD on.

Faster:
- Typing: about three times less work per character (the document was converted to text on every keystroke to check whether it is empty; object handles were measured for every object).
- Switching tabs: two to three times faster – the document was built twice.

Internal:
- 142 superfluous “does this function exist?” checks removed; the code check now reports new ones.
- Duplicated code merged (blank-page text, inserting the table of contents / list of images, aligning the close buttons).

## 1.3.5 (85)

Changed:
- Desktop menu “Page setup” in standard Markdown: selectable like the toolbar button and offers to switch on Extended MD (before: greyed).

Internal:
- New operating inventory (tools/regression/bedienung.py, doku/Bedienung.md): every command in 15 situations; toolbar button, app menu, tooltip and shortcut are checked against each other with every package.

## 1.3.5 (84)

Changed:
- Alignment button in standard Markdown: outside tables it is now selectable like the other design buttons and offers to switch on Extended MD (before: simply greyed).
- Faster caret movement and typing, especially in the desktop app: toolbar, menus and markers are updated at most once per screen frame.

Internal:
- All rules for the Page/Font toolbar buttons and the alignment button come from the command register.
- One central place for “caret moved” (selOn), overview in doku/Auswahl.md.

## 1.3.5 (83)

Fixed:
- Switching tabs: pictures, tables and text no longer “zoom in” for a moment – the paper width is calculated correctly in one go.

## 1.3.5 (82)

Fixed:
- Switching tabs: the document no longer jumps to the top for a moment before returning to its place.
- Switching between two tabs that are both in page view: no brief flash of the normal view (with the AI sidebar) in between.

## 1.3.5 (81)

Fixed:
- Toolbar › Table ▾ with a chosen table (click on the border or the bar) shows the full table menu straight away.
- Alignment ticks: a table column without its own alignment shows Left; a wrapped picture shows its side (left/right).
- ⌃⇥ / ⌃⇧⇥ (next/previous tab) also work with the cursor in a table cell – ⇥ alone still moves to the next cell.

## 1.3.5 (80)

Changed (last consistency review):
- Toolbar › Table ▾ now opens the same menu as the right-click on a table and the app menu (with Background, Borders and lines, Numbering, Appearance, Cells and columns, Text wrapping); outside a table: Insert table and Text → Table / Table → Text.
- Toolbar › Alignment: ticks and greying as in the app menu and with ⌘L/⌘E/⌘R/⌘J – also for a chosen picture or table; Justify in tables is greyed instead of hidden.
- Spelling right-click menu uses the common right-click menu (same look, closing and shortcuts as all others).
- Cut, Copy, Paste: one implementation for all right-click menus, shortcuts ⌘X/⌘C/⌘V shown; quote/code block/alert use the same entries as other objects.
- Manual: the keyboard-shortcut table is generated from the command register (it was outdated: ⇧⌘> / ⇧⌘<, ⌥⌘0–8).
- Web version: File menu greying and toolbar buttons Contents/Image list/Emoji/Compare take their state from the command register; page view lets through exactly the register's file/window shortcuts.

## 1.3.5 (79)

Changed:
- Internal: the interface texts are now written exactly once at start-up – at the point where the command register is complete, so all shortcuts are known. (1.3.5.78 wrote them a second time as a stopgap.) No visible change.

## 1.3.5 (78)

Fixed:
- Back/Forward after a jump (⌥⌘← / ⌥⌘→) now keeps its own list per tab – switching to another tab and back no longer empties it.
- Shortcuts were missing at start-up in the File menu of the toolbar and in some tooltips (zoom, find, open, save …).

Changed:
- ⇧⌘] / ⇧⌘[ (next/previous tab) and ⌘[ / ⌘] (back/forward) removed – they cannot be typed on a German Mac keyboard. ⌃⇥ / ⌃⇧⇥ and ⌥⌘← / ⌥⌘→ remain.

## 1.3.5 (77)

Changed:
- Command register now also holds the file, edit, view and window shortcuts (⌘S, ⌘O, ⌘F, ⌘G, ⌘Z, zoom, back/forward, tabs, print, settings). App menu, file menu, tooltips and the automatic check take them from there.
- ⌃9 now switches to the last tab, like Window › Last Tab (before: the ninth tab).
- Tooltip “Find and replace” on the Mac shows ⌥⌘F like the app menu (⌃H and ⇧⌘H still work).

## 1.3.5 (76)

Changed:
- Internal (command register, stage 5): an automatic check now runs with every build. It reports any app-menu entry, toolbar button or keyboard shortcut that bypasses the central command register, and any shortcut used twice. No visible change.

## 1.3.5 (75)

Fixed:
- Clear Formatting (⌃Space, toolbar button, Format menu) now also removes bold, italic, underline, strikethrough, sub-/superscript, highlight and code from the selection, like Word – previously only font, size and colours, so it seemed to do nothing on bold text. Formats that only partly overlap the selection are split at its edges.

## 1.3.5 (74)

Changed:
- Internal (command register, stage 4): every keyboard shortcut is defined once at its command. Pressing the key, the app menu, the right-click menu and the tooltips all take it from there – they can no longer disagree.
- Visible effects: Table › Insert Row Below shows ⌘↩ in the app menu like in the right-click menu; the font-size tooltip shows ⇧⌘. / ⇧⌘, like the menu; the paragraph-style tooltip lists ⌥⌘1 … ⌥⌘6.

Fixed:
- Windows/Linux: shortcuts with “,” or “.” were shown incompletely in tooltips.

## 1.3.5 (73)

Fixed:
- Tooltips with wrapped lines are only as wide as their longest line – no empty space on the right.

## 1.3.5 (72)

Fixed:
- Link tooltip shows the whole address, wrapped over several lines instead of cut off.
- Tooltips (desktop app on the Mac): long addresses without spaces wrap inside the box instead of running past its edge.

## 1.3.5 (71)

Changed:
- Tooltip over a linked picture now reads “Right-click › Open link → address” (⌘-click selects the picture). Link tooltips show “&” instead of “&amp;”.

## 1.3.5 (70)

Fixed:
- ⌘-click (Ctrl-click) on a linked picture adds it to the selection instead of asking to open the link. The link of a picture opens via right-click › Open link.
- Links and pictures with “&amp;” in the address now open or load with “&”; the .md file keeps its spelling.
- Sidebar › Images shows the location symbol (cube, chain, globe) at the bottom left of each thumbnail.

## 1.3.5 (69)

Changed:
- Picture menu: the grey “Image location” line is gone – the symbol on the picture shows where it is.
- Symbol on the picture (and in the sidebar's picture list): embedded pictures show the cube from “Embed in Document”, picture files next to the .md the chain from “Save as Image File …”; internet pictures keep the globe.

## 1.3.5 (68)

Changed:
- Picture menu (right-click and Format › Picture): a grey line shows where the picture is (on the internet, in the .md file, in the folder), followed by two clear commands: “Embed in Document” and “Save as Image File next to the .md”. Previously a toggle “Store as: Embedded | Linked” that did not mention internet pictures.
- View › Reload Images now also reloads pictures from the internet.
- Saving or exporting a new “Untitled” document suggests a file name from the main heading, otherwise from the first line of text – shortened to at most 60 characters at a word boundary.

## 1.3.5 (67)

Changed:
- Internal: the File, View, Insert, Extras and AI menus now take their state (greyed out, ticked) from the same central command list as Format, Table and Picture. No visible change – the menus behave exactly as before.

## 1.3.5 (66)

Fixed:
- Desktop app: open right-click menus and pop-ups in the document now close as soon as the mouse leaves the window towards the menu bar. macOS does not reliably report opening the app menu.

## 1.3.5 (65)

Fixed:
- Table background on a row or the whole table now also colours the grey header row – the soft colours were hidden behind the header grey.
- Opening the app menu (or switching to another window) closes any open right-click menu or pop-up in the document.
- Switching the interface language after a table right-click no longer fails.

## 1.3.5 (64)

Changed:
- Table › Background works like the former dialog: one submenu with the area at the top (Cell, Row, Column, Table, Stripes – choosing it keeps the menu open) and the colours below, ticked at the current colour of the chosen area. The submenu opens next to the right-click menu.

## 1.3.5 (63)

Changed:
- Table background is now a submenu (right-click and menu Table) instead of a dialog: Background › Cell / Row / Column / Table / Stripes, each with None, the soft, strong and grey colours (with swatches) and More …. The current colour is ticked; a custom colour ticks “More …”.

## 1.3.5 (62)

Changed:
- Format › Link … shows ⌘K like Insert › Link ….

## 1.3.5 (61)

Changed:
- Format menu also contains “Link …” (ticked when the cursor is in a link); the shortcut ⌘K stays with Insert › Link.
- Table › “No border” is ticked only for tables without any border (not for “outer” or “outer and header”); choosing it there removes all borders, choosing it again restores all borders.

Internal:
- Command register, step 2: all table and image commands (right-click menus, Table menu, Format › Image, Format › Picture Border) are defined once in the command register; right-click menu and app menu take entries, ticks and grey state from there. Verified: all right-click and app menus for 6 tables and 6 images identical before and after.

## 1.3.5 (60)

Changed (Mac):
- Subscript is now ⌃⌘T and superscript ⌃⌘H. The previous keys appeared in the menu as ⇧⌘3 (screenshot) and ⌘+ (zoom). Windows/Linux keep Ctrl+# and Ctrl+Shift++ (US: Ctrl+= and Ctrl+Shift+=).

## 1.3.5 (59)

Internal:
- Command register, step 1 (Format): bold, italic, underline, strikethrough, highlight, code, subscript, superscript, key, link, quote, lists, indent/outdent, paragraph style and alignment are now defined in one place. Toolbar buttons and app menu take their state (available, on/ticked) from there, so both always match. No visible change intended.

## 1.3.5 (58)

Fixed:
- App menu: ticks only show the current state. Clicking a ticked entry that changes nothing (e.g. “Image is embedded in the .md file”) no longer removes the tick; a tick changes only when the state really changes. Applies to all ticked entries.
- App menu Format › Image › Text wrapping: the frame of the selected image now always moves with the image (also for an image inside a line of text).

## 1.3.5 (57)

Fixed:
- App menu Format › Image: the current choice (e.g. “Image is embedded in the .md file”) is ticked but no longer grey.
- App menu: after changing text wrapping (or border) of a selected image, the image stays selected and its frame and cursor move with it.
- “Convert to Standard MD” opens the new tab without Extended MD; Extended MD entries then ask again before switching it on.

## 1.3.5 (56)

Changed (desktop app):
- Menu Table now has the same submenus as right-clicking a table – background, borders and lines, numbering, appearance, cells and columns, text wrapping – with ticks for the current choice; grey outside a table.
- New Format › Image with the entries of the image's right-click menu: alt text, replace, compress, save as embedded/linked, text wrapping; grey without a selected image.
- Page view: View › Markup/Text view and Compare tabs are grey in the menu as well, like their toolbar buttons.

## 1.3.5 (55)

Fixed:
- Word export: tables take over the font size and colour of their section (e.g. a two-column section in 7 pt) instead of the normal text size.
- Word export: text on a dark background (table rows, header rows, coloured blocks) is light as in the editor, unless it has its own colour.
- Word export: header text runs across empty header cells next to it, as in the editor; tables with tight rows keep the tight line spacing.

## 1.3.5 (54)

Fixed:
- Word export: empty table cells and empty lines no longer get an extra blank line (the browser's invisible line break was copied as a real one). Tables and lists without borders now stay as tight as in the page view.

## 1.3.5 (53)

Changed:
- Picture border in the context menu: “No border” is now the short button “Off” (the app menu keeps “No border”).

Fixed:
- Word export: the top line of a picture border was cut off.
- Word export: line spacing now matches the page view (Word counted it from the font's own line height, so lines were about 15 % further apart and two-column sections could run onto the next page).
- Converting to Standard MD removes picture borders (they are an Extended MD feature).

## 1.3.5 (52)

New:
- Picture border: right-click an image › Borders (desktop app also Format › Picture Border) – weight, line style and colour, for all selected images. Shown in the editor, page view, PDF, HTML, e-book and Word; stored as `<img … style="border:1pt solid #000000">`.

## 1.3.5 (51)

Improved:
- AI assistant: all notices about a request now appear in the chat as a red reply – e.g. “no document open”, “nothing to work on here”, “images not accepted”, “answer cut off” or “answer looks incomplete” – instead of a short pop-up or the small status line.

## 1.3.5 (50)

Improved:
- AI assistant: the notice “There is no image in the reference …” now appears in the chat as a reply (red), right below your task, instead of in the small status line.

## 1.3.5 (49)

Improved:
- AI assistant: a task about an image (“image”, “picture”, “png”, “photo” …) whose reference contains no image is not sent; MiniMark says right away to click the image first. Previously the AI searched for a long time and returned nothing.
- AI assistant: if the AI finishes without any text, the message now says that it saw nothing to do with the reference.

## 1.3.5 (48)

Fixed:
- AI assistant: a request no longer waits forever. If nothing arrives for 150 s (local LM Studio: 10 min, then 60 s between parts of the answer), it is stopped with a message and the task stays in the input field. An unexpected error also ends the request instead of leaving the panel busy.

## 1.3.5 (47)

Fixed:
- Page view, print and PDF: a two-column section that follows a full-page image (or anything else that pushes it to the next page) was split into a small first part and a new page for the rest. It now uses the full page.

## 1.3.5 (46)

Fixed:
- AI assistant: a clicked image stayed the reference only until you clicked into the AI panel – then it was lost and the AI got no image. MiniMark now keeps it (still outlined in blue) until you click into the document again; the reference reads “Selection · 1 image(s)”.

## 1.3.5 (45)

Improved:
- AI assistant: a selected image alone (clicked image or a selection containing only the image) now counts as the text to work on – e.g. “convert this image to Markdown” with several images in the document.
- AI assistant: when images are sent, the AI gets MiniMark's layout rules (two columns, column break, colours, fonts, footnotes) so a converted page looks like the image.
- AI assistant: large images are scaled down before sending; each image goes with the latest message that contains it; if images are not accepted, the reason is shown.

## 1.3.5 (44)

New:
- AI assistant: embedded images (PNG, JPEG, GIF, WebP) in the text you send now go to the AI as real images – e.g. “convert the text in the image to Markdown”. Works with Claude, OpenAI and image-capable LM Studio models. If a model cannot read images, MiniMark sends the request again without them and says so.

## 1.3.5 (43)

Fixed:
- Word export: unsafe addresses are also removed from raw HTML blocks, so the warning “some images could not be loaded” no longer appears for such an image; its description is used instead.

## 1.3.5 (42)

Security:
- Links with javascript:, vbscript: or non-image data: addresses are removed wherever content leaves MiniMark (page view, PDF, HTML, e-book, clipboard); embedded HTML also catches disguised forms (tabs, spaces, mixed case). The link text stays.
- Desktop app: MiniMark only reads and writes files you opened or saved yourself (dialog, drag & drop, Finder/“Open With”, last session, links in your documents). Opening files from links with the system app and installing updates are restricted the same way.
- Desktop app: a content security policy blocks foreign scripts, plugins and form targets.

## 1.3.5 (41)

Changed:
- Opening in the current tab now only happens via the tab's context menu (right-click › Open …). Opening via the app menu, the File button, drag & drop, “Open With” or the Finder opens files that are not open yet in new tabs again.

## 1.3.5 (40)

Changed:
- Page view: choosing an entry in the side panel (contents or images) scrolls softly there, as in the editor.

## 1.3.5 (39)

Changed:
- Opening a document (⌘O, double-click in the Finder, “Open With”, dropping onto the window) now loads it into the current tab and replaces the document there. If that has unsaved changes, MiniMark asks first: Save, Discard or Cancel. ⇧⌘T brings the previous document back. Several files at once: the first in the current tab, the others in new tabs.
- Page view: the “Contents” side panel is shown next to the pages (before it was hidden behind them); clicking an entry scrolls the pages there.
- In the Standard MD preview and the page view, the buttons for inserting a table of contents or image list are greyed out.

Fixed:
- In the Standard MD preview (and after leaving it), clicking an entry of the side panel did nothing.

## 1.3.5 (38)

Changed – toolbar and app menu now match:
- Compare tabs works like the Standard MD preview: while comparing, the button stays usable and is highlighted; clicking it again (or the menu item, which now has a checkmark) ends the comparison. The other tools are locked meanwhile.
- App menu checkmarks wherever the toolbar shows a button as active: Standard MD preview, Compare tabs / Compare with saved version, Contents (sidebar), Bold, Italic, Underline, Strikethrough, Highlight, Code, Subscript, Superscript, Key, Link, bulleted/numbered list, checklist, and the paragraph formats (Paragraph, Heading 1–6, Quote, Code block).
- In the Standard MD preview and while comparing, the Insert, Format and Table menus are greyed out like the toolbar; View › Markup/Text View and the sidebar likewise where the toolbar locks them.

## 1.3.5 (37)

Changed:
- Desktop app built with Electron 45.2.1 (before 45.1.0).

## 1.3.5 (36)

Internal:
- Safeguard against start-up failures like 1.3.5 (31): 21 values that other parts of MiniMark check for before they exist are now created so that the check can never stop the program. The code check (tools/code-pruefung.js) reports any new case of this kind.

## 1.3.5 (35)

Fixed:
- A tab whose file is missing (moved or deleted) or not loaded yet: toolbar buttons and menu commands still worked on the hidden, empty document – e.g. inserting a footnote or formula there – and marked the tab as changed. The formatting tools and the Insert, Format and Table menus are now locked for such tabs, as in the page view.
- For such tabs, View › Markup/Text View and Compare with Saved Version are greyed out (before: message “not loaded yet”).

## 1.3.5 (34)

Fixed – greyed out instead of a message, missing places:
- Insert › Image list and the image-list button of the toolbar: grey without images (the side panel button already was).
- View › Reload images: grey without linked images.
- The “update” link inside a table of contents / image list in the document: dimmed when there is nothing to update.
- Extras › Embed all images is available again in the text view when the document has images (it switches to the markup view itself).

## 1.3.5 (33)

Fixed:
- Side panel “Contents”: the button for inserting the table of contents was not greyed out when the document only has its title – it now follows the same rule as the menu.

## 1.3.5 (32)

Fixed:
- 1.3.5 (31) did not start properly when the “Contents” side panel was open: the window appeared but could not be used, and the tabs of the last session were not restored. The side panel asked which commands are available before all parts of MiniMark were loaded.

## 1.3.5 (31)

Fixed:
- Insert table of contents was not greyed out in some documents without headings (e.g. an empty heading or only the document title) – the check now uses exactly the same rule as the command.
- German: the File button's submenus are named “Importieren” and “Exportieren” as in the app menu.

## 1.3.5 (30)

Changed – greyed out instead of a message afterwards (menus, File button, toolbar, side panel, context menus):
- Export as Word, HTML and e-book, and “Save as Standard MD”: grey in the text view and for code files.
- Markup/Text view: grey for code files.
- Compare tabs: grey with only one tab. Reopen closed tab: grey when none was closed.
- Insert/update table of contents: grey without headings; image list: grey without images; embed all images: grey without images.
- Emoji: grey if the emoji list could not be loaded. AI assistant window: grey until AI is set up.
- Formatting templates: “New template …” grey when nothing is formatted at the caret.
- Messages remain only for keyboard shortcuts, which cannot be greyed out.

Fixed:
- “Save as” always appended .md (test.cpp became test.cpp.md): the dialog now accepts all Markdown, text and code extensions.
- The PDF button of the toolbar was grey in the text view although PDF works there since 1.3.5 (29).

## 1.3.5 (29)

Fixed and changed (code files and text view, from the code review):
- Desktop app: “Save as PDF” from the text view produced an empty page – it now contains the text: code files in colour, .txt files exactly as they are, Markdown typeset.
- Printing .txt files: the text is printed exactly as it is (before, Markdown marks like `**` were typeset).
- Code files: Word, HTML and e-book export now say clearly that they are only available for Markdown documents (before: “only in the markup view”, which code files cannot switch to).
- A new tab opened from a code file starts as a normal Markdown document (before: “Untitled.txt” in the text view).
- “Save as” with a code extension (e.g. .c) switches straight to the text view with colours, as when opening such a file.
- Typing in large code files no longer lags: the colours are applied in sections and, for larger files, in the background (900 KB: about 0.03 s per key instead of about 1 s).
- The “Contents” side panel stays empty for code files (lines like “# comment” are not headings).
- Makefile/Dockerfile (no extension): “Save as” offers “All files”, so no .md is appended; the desktop app also opens them via “Open With”.

## 1.3.5 (28)

Fixed:
- After closing a dialog (e.g. Settings › Save, also after switching light/dark) the caret was gone: typing did nothing, ↑/↓ only scrolled, and in the text view the position jumped to the start. Cause: when a dialog closes, the browser gives the focus back to the document but leaves the caret inside the dialog (e.g. in the “Save” button). MiniMark now puts the caret back at its previous place whenever a dialog closes – in the normal view and in the text view, for all dialogs, in the browser and the desktop app. The focus workaround from 1.3.5 (27) has been removed again.

## 1.3.5 (27)

Fixed:
- Desktop app: after switching between light and dark the caret was invisible (typing still worked). Switching changes the window's appearance and rebuilds the menu; afterwards the page no longer had the window's keyboard focus, and the caret is only drawn with focus. The app now gives the focus back to the page after the switch. The repeated redraw from 1.3.5 (26) has been removed.

## 1.3.5 (26)

Fixed:
- Text view: after switching between light and dark (menu or settings) the caret was still invisible. The desktop app changes the colours only a moment after the command – the caret is now redrawn again after that, at the same place.

## 1.3.5 (25)

Fixed (code files):
- The caret was hard to see and disappeared after switching between light and dark. The text field now lies above the colour layer, so caret and selection are always drawn on top; after a colour switch the caret is redrawn at the same place. In code files the caret is black (light) or white (dark).

## 1.3.5 (24)

Fixed (code files):
- Selecting with the mouse or ⇧+arrow keys was invisible.
- Printing: the first page was empty and the text appeared twice, shifted. Now the file prints in colour from the first page on, across as many pages as needed.
- After switching between light and dark the caret was hard to see – it now has the accent colour as in the text view.
- The “Compare tabs” button is available for code files.

Changed:
- Text view: each ⇥ / ⇧⇥ is its own step for ⌘Z (before, several in a row were undone at once).

## 1.3.5 (23)

New:
- Program code files (C, C++, JavaScript, TypeScript, Python, Swift, shell, JSON, YAML, XML/HTML, SQL and about 30 more languages, recognised by the file extension) open in the text view with syntax colours – like code blocks. The content is saved exactly as it is. Formatting tools and the Insert, Format and Table menus are locked for such files, as are the format shortcuts; ⇥ indents as the file does. Printing shows the file as a code block. Over 1 MB the file is shown without colours.
- Open dialogs offer these files (type “Code”); “Save as” keeps the extension.

## 1.3.5 (22)

Fixed:
- Text view: ⌘Z and ⇧⌘Z were slow in documents with large embedded images (about 2 s each) – now well under a second; only the changed part is put back.
- Text view: a document with large embedded images AND Arabic/Hebrew text hung again when switching. In such documents the per-line text direction stays off in the text view (right-to-left lines are then left-aligned there; the letters within each line stay in the right order). The normal view and the page view are not affected.

## 1.3.5 (21)

Fixed:
- Switching to the text view hung for minutes with documents containing large embedded images (e.g. 9 MB: about 100 seconds; broken since 1.2.7.17). Cause: the per-line text direction for right-to-left scripts made the text field very slow with long lines. It is now only used when the document contains Arabic, Hebrew or similar script. The text view still shows the document exactly as it is.

## 1.3.5 (20)

Fixed:
- Text view: changes made quickly one after another at different places are now undone one by one with ⌘Z (as in the normal view); a new line, paste or cut also starts a new step. Before, everything typed within 0.7 seconds was undone at once.

## 1.3.5 (19)

Improved (Jo):
- Undo (⌘Z) needs far less memory: embedded images are stored once instead of in every step, and each step keeps the document only once. Example: 40 steps in a document with three large images – before 237 MB (and the oldest steps were dropped), now 3 MB with all steps kept.

Internal: the style sheet (CSS) is split into 8 files by topic (src/css/01-… to 08-…); the finished app is unchanged character for character.

## 1.3.5 (18)

Changed (Jo):
- Wording of the Extended MD question and the toolbar notice: “This command is part of extended Markdown – you will leave Standard MD mode.”
- Settings: the Extended MD option now reads “On”; the dialog is a little wider so that every label fits on one line, and the ⓘ symbols line up.

## 1.3.5 (17)

Changed (Jo):
- Desktop app: the question for Extended MD menu entries now reads in plain words (“This command is part of Extended MD – you will leave Standard MD mode.”), and after switching on, the second notice “No longer standard Markdown” no longer appears.
- The same plain wording in the toolbar's notice on greyed-out Extended MD buttons.
- Keyboard shortcuts without Extended MD (alignment ⌘L/⌘E/⌘R/⌘J outside tables, larger/smaller ⇧⌘. and ⇧⌘,, page break ⌘↩ outside tables) now ask the same question and carry out the command after switching on – before, they only showed a short notice or did nothing.

## 1.3.5 (16)

Changed (Jo):
- Desktop app: menu entries for Extended MD (Font ›, Alignment, Two Columns, Section Font Size, Page Break, Blank Page) are no longer greyed out when Extended MD is off. Choosing one asks “Extended MD – switch on?”; switching on carries out the choice, Cancel changes nothing.

Fixed:
- Desktop app: ticks in the menus (e.g. Tools › Spelling) – choosing an entry now removes the tick from the previous one.
- Desktop app: Format › Alignment was always greyed out.

## 1.3.5 (15)

Changed (Jo):
- Desktop app: Format › Font › Font, Size, Font Colour and Highlight Colour are now real submenus (with colour swatches and a tick at the current choice), as are Tools › Spelling and Tools › Translate with DeepL – before, they opened the toolbar's pop-up menus.
- Insert › Table … and Table › Insert Table … open a small dialog with columns and rows, as in Word (last size remembered).
- Table menu now comes before Tools (as in Word).

Fixed:
- Page View: the Insert, Format and Table menus are greyed out and do nothing – before, they could still change the document.
- Insert › Formula (and other inserts) without a cursor in the document: goes to the start of the first paragraph – before, it could end up in the document properties box and get lost.
- Mac: “Full Screen” appeared twice in the View menu.
- Right-clicking the file in Finder (or anything that only touches the file) no longer shows the “changed by another program” bar.

## 1.3.5 (14)

New (Jo):
- File changed by another program: an orange bar above the document offers **Load changed file** or **Keep my version**. MiniMark no longer reloads silently – also not when the tab has no unsaved changes. A background tab affected shows ⚠; the web version checks when you return to the window or switch tabs.
- Desktop app: menu bar as in Word – new menus **Insert** (image, table, formula, footnote, link, emoji, rule, page break, blank page, table of contents, list of images), **Tools** (spelling, translate with DeepL, compare, embed images) and **Table**. The Format menu is much shorter and gains Font › (font, size, colour, highlight), indent and decrease indent. File gains Page Setup …, View gains Page View and Standard MD Preview (with tick). Entries that trigger a toolbar button behave exactly like it (greyed out, ticked). Compare stays under File as well. Keyboard shortcuts are unchanged.

## 1.3.5 (13)

Changed (Jo):
- Drop-down fields in all dialogs (Settings, Page setup, AI keys, glossary …) now have the same arrow as the toolbar, with space to the right edge – before, the system arrow sat right at the edge.

## 1.3.5 (12)

Fixed:
- ⌘F puts the cursor in the search field again, so you can type the search term right away (broken since 1.3.5.6).
- Checklist: ⌫ in an empty (or any) item removes only that item's box – before, it turned the whole checklist into a bullet list and the ticks were lost.
- Image dialog: the hint under “Base address for loading the images” now shows as soon as the dialog opens, not only after typing.

Internal: the check tools now read the program as code (library acorn in tools/lib, MIT licence – only for the tools, not part of the app). New tools/code-pruefung.js checks: duplicate names, keyboard/mouse only via the central place (also catches indirect ways), every text in all languages, unused texts and code, commands accidentally hidden in a comment (that is how the ⌘F fault was found). Removed: 111 unused texts (German and English), 18 unused desktop menu texts, 28 unused functions and values, 3 calls to functions that no longer existed.

## 1.3.5 (11)

Fixed:
- Paste, cut or drop right after typing, without a keyboard shortcut (e.g. via the app menu): ⌘Z now undoes only the paste – before, it also took back the text typed just before.

Internal (Jo): new automatic checks for AutoCorrect, lists, footnotes, pasting from Word/web pages/plain text and printing/PDF (tools/regression/text_proben.py). Long program lines split into readable lines – only line breaks added, verified to leave the program unchanged.

## 1.3.5 (10)

Changed (Jo):
- Right-click in a table cell now shows the cell menu as in Word: Cut, Copy, Paste for the text at the top, then Insert ›, Delete › (row, column, table), Cells and columns ›, Background …, the table formatting submenus and Table → Text. The menu of the whole table (cut/copy/delete table) comes with a right-click on the table border (✥) or via “…”.

New (Jo):
- Right-click on a quote or alert box (inside or on its border): **Alert type ›** – switch between Note, Tip, Important, Warning and Caution (the current type is ticked), turn a quote into an alert, or remove the alert.

## 1.3.5 (9)

Internal (Jo): which right-click menu appears in the document is now decided in one place – an ordered list in five steps (blocked states, object border band, objects, contents, page). The menus and when they appear are unchanged (checked automatically for 46 spots in both modes). Overview: doku/Kontextmenüs.md, menu contents: doku/Kontextmenüs-Inhalt.md.

## 1.3.5 (8)

New (Jo):
- Several selected objects dragged sideways together: holding ⌥ when releasing makes copies (as with a single object) – the originals stay where they were.

Fixed:
- Right-click on the border band of a table, code block or quote (where the move cursor ✥ shows) or on the resize handles of a selected object now selects it and opens its menu, instead of the page menu.
- ⇥ with several objects selected, then ⌘Z: every ⌘Z now undoes one step (before, every second ⌘Z seemed to do nothing), and all objects stay selected.

## 1.3.5 (7)

Internal (Jo): mouse handling in the document area now also goes through the central place (src/js/00-ereignisse.js), in the same order as before, so the app should behave exactly as before. Overview: doku/Maus.md. A few keyboard handlers that 1.3.5 (3) had missed are now included as well, so they run in their original order again (hiding tooltips and the paragraph line (+) while typing, ⌥ while dragging).

## 1.3.5 (6)

New (Jo):
- Table right-click menu (as in Word): **Insert ›** (row above, row below ⌘↩, column left, column right) and **Delete ›** (row, column) – also in Standard MD.

Changed (Jo):
- Page view cannot be changed: the replace field and its buttons are hidden in the find bar there (before they were only greyed out and did nothing).

## 1.3.5 (5)

Fixed:
- Undo could put the cursor at an old position (for example the start of the first table cell, or a paragraph before the table) if ⌘ had been pressed earlier without changing anything, e.g. for switching apps. ⌘Z now always returns the cursor to where the undone change began.

## 1.3.5 (4)

Fixed:
- Undo after adding a table row (⌘↩) or another change inside a table: the cursor now returns to the cell where it was, instead of jumping to another cell. The same applies to every block (list, quote, code): if the remembered cursor position lies in the changed block, it stays there.

## 1.3.5 (3)

Internal (Jo): all keyboard handling now goes through one central place (src/js/00-tastatur.js). The order in which the
50 keyboard handlers run is unchanged, so the app should behave exactly as before. Overview of who handles which key: doku/Tastatur.md.

## 1.3.5 (2)

Fixed:
- Find and replace: “Replace all” is now one undo step (as in Word) – before, ⌘Z took back only one replacement at a time, and with the cursor still in the search field it went to the browser and undid only the last one. Replacing a single match is its own undo step as well.

Internal (Jo): quick automatic checks for Word import/export, HTML/EPUB, page view, AI assistant, spell check, tabs, find/replace and text view (tools/regression/bereiche.py, about 30 seconds).

## 1.3.5 (1)

Internal (Jo): the source code is now split into readable files (folder src/ – 21 program files, styles, page skeleton) and
assembled into web/index.html by tools/aufbau.js. The app itself is unchanged – the assembled file is identical to 1.3.5 (0)
apart from the version number.

## 1.3.5 (0)

New marketing version (Jo), content as 1.3.4 (70) – the new reference version.
- Built with Electron 45.1.0.

## 1.3.4 (70)

Changed (Jo):
- Submenus (borders and lines, numbering, text wrapping …) show the current choice again – for tables and all other objects.
- Page view and standard view are no longer greyed out with Standard MD – they work in both modes. With Standard MD the page view leaves out the switches that would add document properties (“Like a book”, “Keep tables together”).

## 1.3.4 (69)

Changed (Jo):
- “Extended formatting” is now called **Extended MD** (German: **Erweitertes MD**) in the interface, the desktop menus and the manuals; the settings row for the notice is called **Standard MD** (German: **Standard-MD**).
- With Extended MD switched off, its tools stay visible but greyed out (font, size, colours, page setup, page break, two columns, spacing, style, page view, standard view). Hovering or clicking shows a short notice with a button to switch it on. The desktop app also has the checkbox Format › Extended MD.
- The table menu was far too long: it now has submenus – Borders and lines, Numbering, Appearance, Cells and columns, Text wrapping. Text wrapping is a submenu for image, formula, code block, quote and contents as well.
- Settings: short texts next to the checkboxes; the details moved into the (i) buttons (AutoCorrect, Standard MD with its own row).

## 1.3.4 (68)

New (Jo):
- Several chosen objects can be placed sideways together: grab them and drag horizontally first – all move by the same distance and stay at their place in the text. The group snaps to the left, centre, right and its starting position like a single object (green line); Esc cancels, ⌘Z undoes it in one step. Dragged vertically first, they still move as a block between paragraphs. Needs Extended MD, like free placement of a single object.

## 1.3.4 (67)

Changed (Jo – object handling rebuilt from 1.3.4 (62) after a written specification; the object changes of 63–66 are replaced):
- One way of being chosen for every object (image on its own line, wrapped image, image and formula in the text, formula, table, code block, quote/alert, rule, break, table of contents): a frame and the big bar on the left or right. A click wherever the move pointer ✥ appears, a margin click, ✥, …, right-click, the arrow keys and a click after dragging all lead to it. Several objects (⌘-/⇧-click) have frames but no bar.
- Arrow keys: → from the line before chooses at once (bar left), the next → moves the bar to the right, the next moves on – also for images and formulas in the text and for wrapped images (text on the left or right). ↓ works like →, ↑ like ←. With several chosen, ←/↑ keeps the first, →/↓ the last.
- Tables: the move band works on all four sides; marking columns/rows, “+”/“×” and dragging the width of the last column or the height of the last row now lie outside the band.
- Typing, ↩, ⌫/Delete (key towards the object deletes it, the other way acts on the neighbour), ⇥/⇧⇥, ⌘C/⌘X/⌘V and ⌘Z work the same at the bar for every object. A pasted object is chosen with the bar on the right, so another ⌘V puts the next copy after it; it keeps its own indent and stays in a list item.

Fixed:
- ⌘Z after ⇥ on an image or table did not undo (the change came back at once).
- ⇥ on an object moved it down first (indent changed the spacing above and below).
- Cutting a code block, quote, rule or table of contents and pasting it again lost it or mixed it into the text.

## 1.3.4 (66)

Fixed (Jo):
- Pasting with ⌘V while the bar stands beside an indented code block (e.g. right after the previous paste) put the pasted block into the indent of its neighbour, so every further ⌘V was indented one step more. It now lands beside it with its own indent.

## 1.3.4 (65)

Fixed (Jo):
- A wrapped image or an image/formula in the text chosen with the arrow keys or a margin click now shows the big bar on the side you came from (left from above/left, right from below/right), like an image on its own line – before only a small cursor, and none at all on the right.
- After the “leaving standard Markdown” notice (first ⇥ on a formula etc.) the object stays chosen.
- Table: a click just outside the frame chose a row or hit the “+” for a new row. The “+” buttons for rows and columns now sit outside the frame band; the pointer shows the move cross exactly where a click chooses the table.


Fixed (Jo – every way of choosing now works the same for every object):
- “…” chooses the object before showing its menu – for every object (before only formula, table and contents).
- A click just outside the frame chooses the object – also for a table (before it marked a row) and for images and formulas in the text.
- ←/→ choose an image or formula in the text like a block object: first press chooses it, the next one moves past.
- A wrapped (floating) image can be chosen by a click in the margin beside it, by ↓ from the line above and by ↑ from its first line.
- ⇥ on a formula, image, rule or page break no longer moves it down first; an indent never changes the spacing above and below.
- Cutting an indented code block (or any object) and pasting it twice gave pasted blocks indented one step more each time; the empty indent stayed behind. Code blocks, quotes, rules, contents and images pasted at the end of a paragraph were mixed into its text. Now they are pasted as blocks, with their own indent, and the second ⌘V lands right after the first.
- ⌘X of several chosen objects used a wrong internal step since 1.3.4.63 (fixed).


Internal (Jo, step 2 of the object rework – one selection):
- An object can be chosen in three ways (click/⌘-click, the bar before/after it from a margin click, ✥ or arrow keys, or marked as a whole). All functions that need to know what is chosen – size handles, buttons and frames, alignment, indent (⇥/⇧⇥), section font size, “Table → Text”, the position mark of freely placed objects – now ask one place instead of checking the three ways separately.
- Cut, copy and delete in the menus of image, table, formula, code block, quote/alert box and the other objects now use one common way (before: four separate ways).

Changed (follows from the above):
- “Table → Text”, the section font size and the position mark now also work for a table or object chosen by a margin click or ✥ (before only after a click on it or after dragging).
- A click on a rule, a page break or the table of contents now always chooses it (bar beside it, as a click in the margin). Before, this depended on the spot and on extended formatting: sometimes it was chosen, sometimes the cursor went into the contents.


Changed (Jo):
- The red × for deleting a table row now appears only on a selected row – the same rule as for columns. Before, it appeared whenever the mouse was in the margin beside a row, exactly where a click in the margin chooses the whole table, so that click could delete the row.

## 1.3.4 (61)

Fixed (Jo):
- A table chosen by a click in the margin, on ✥ or on its edge showed no size handles (only after dragging). The handles now appear whichever way an image or table is chosen.

## 1.3.4 (60)

Changed (Jo):
- Images and tables have the same size handles in the same places and the same look: four corners on the frame and one in the middle of the right edge (width only). Tables can now also be resized from the left and top corners; a left corner keeps the right edge in place (with extended formatting the table becomes freely placed, like an image).

Fixed:
- Dragging the right edge of the last table column moved the whole table instead of widening the column.

Internal (object rework, register):
- New register features: size handles (images; tables with extended formatting), formulas (in text and on their own line), objects that can stand in text (image, inline formula). The resize handles, the formula actions (click, double-click, ↩, right-click) and several checks now ask the register.
- Seven different hand-made lists for “this paragraph still contains an object” (each with other object types) are now one list from the register; two identical lists of places where nothing is placed freely are now one.

## 1.3.4 (59)

Changed (Jo):
- The size handle of a selected table is now a square like all other size handles (before: a circle). It stays just off the bottom-right corner.

## 1.3.4 (58)

Fixed (Jo):
- ⌘Z right after dragging a table sometimes did nothing on the first press (only the selection with the round size handle disappeared); the move was undone only by the second ⌘Z. ⌘Z now always undoes in the document, even when a handle (✥, …, size) has the keyboard focus – unless you are typing in a field or dialog.
- A code block that snaps to the middle or right edge while dragging became wider than the same block placed freely (and wider than its ⌥ copy). It now keeps the same width wherever it is placed.

## 1.3.4 (57)

Fixed (Jo):
- After dragging an object and ⌘Z, a dashed frame could stay at the place where the object had been dragged to. All helper displays of dragging (dashed frame, old place, insertion line, guides, hint) are now removed after every drag and after ⌘Z.

## 1.3.4 (56)

Fixed (Jo):
- Arrow keys at objects without text (formula, image, rule, break, contents): ↑ from below now stops after the object (before: before it), and a second ↓/↑ stops at the other side before moving on – the same as for code blocks, tables and quotes. ↑ out of a quote or alert box now stops before it instead of jumping over it.
- Choosing or dragging a table as a whole ends a column/row selection inside it; the column highlight no longer stays behind at the old place.
- Dragging several objects together that include a freely placed table: it was grabbed by its anchor (small dashed square as drag frame) and stayed where it was. Now all move together; a freely placed object keeps its horizontal position and lands in the new place.

## 1.3.4 (55)

Internal (Jo, step 1 of the object rework):
- One register of all object types (formula, inline formula, image, table, code block, quote/alert box, table of contents, rule, break, HTML/SVG block). Selection, frames, buttons, dragging, copying, undo and keyboard now ask this register instead of 18 separate hand-made lists of object types. No change in behaviour – checked with the extended object test table (509 cases incl. Delete, ⌫, ⌘C, ⌘X, ⇥/⇧⇥ and the object-specific controls), identical results before and after.

## 1.3.4 (54)

Changed (Jo, one set of rules for dragging all objects – checked with a test table of 13 object types × all actions, with and without extended formatting):
- The pointer decides where a dragged object lands, also when placing freely (before, the top edge of the object decided there, so tall objects landed one gap too early).
- Objects on their own line always land as a block – also an image on its own line (before, it landed between the words of the target paragraph). Objects in the text (image, formula) land at the text position under the pointer; an image in the text is no longer turned into a wrapped image when dragged.
- Formulas in the text now have the same frame, ✥ and … as all objects and can be dragged, copied (⌥) and moved together with others.
- ⌘-click on the table of contents, a rule or a page break itself now adds it to the selection.
- ⌥ when releasing copies again when placing objects freely (formula, image, table, short code block, quote, contents).

## 1.3.4 (53)

Fixed (Jo):
- ⌘-click on formulas on their own line only ever kept the last one chosen (each click cleared the others) – so several formulas could not be dragged together, and after a drag a different formula was chosen. Several formulas (and tables of contents) can now be chosen and dragged together.
- Placing an object freely: the dashed frame with the light blue background moves with the object again (as when moving between blocks); the old place is only marked when the object snaps back to it.
- A comment in the code had switched off the check that skips invisible objects when drawing selection frames.

## 1.3.4 (52)

Fixed (Jo):
- After moving an object, the frame with the blue background (and the hover frame with its buttons) could stay at the old place or show twice. All frames and the buttons are now re-placed after every layout change – also when other blocks shift because of a freely placed object.

## 1.3.4 (51)

Changed (Jo):
- Snap guides are green as in Word (light and dark appearance). The blue insertion line when moving blocks or objects up or down is thinner (2 instead of 3 pixels).

## 1.3.4 (50)

Changed (Jo):
- Snap guides (placing objects, dragging table columns) are hairlines in a softer colour, as in Word, instead of 2-pixel lines in full colour.

## 1.3.4 (49)

New (Jo):
- Placing objects freely: besides the page margins and centre, the dragged object now also snaps to the left edge, right edge and centre of the object directly above it, with a guide line there (for the visible edge, e.g. of a formula).

## 1.3.4 (48)

Changed (Jo):
- Copying or cutting several chosen objects keeps their order in the document (as dragging already did) – before, they were pasted in the order they had been clicked.

## 1.3.4 (47)

Fixed (Jo):
- An object chosen by a click in the margin (bar before it) was dropped when a further object was added by ⌘-click on ✥, on the object itself or on its edge. All ways can now be mixed – every further object just needs ⌘ held.

## 1.3.4 (46)

Fixed (Jo):
- ⌘-click on ✥ adds an object to the selection (or removes it) for all object types – also with extended formatting and when several are already chosen (before, it could toggle twice or reset the selection). The same for ⌘-click on the object itself and on the edge of code blocks, tables and quotes. With ⌘/⇧ held nothing is dragged.

## 1.3.4 (45)

New (Jo):
- Several objects chosen by ⌘-click can be dragged together (all object types): drag one of them by the object, its edge or ✥ – all move in their order to the new place (⌥: copy) and stay chosen. ⌘Z undoes it in one step.

Fixed (Jo):
- After dragging and ⌘Z, a frame with the blue background could stay at a wrong place or with a wrong width. Undo now removes all leftovers (bar frame, hover frame, buttons, drag states) and re-measures freely placed objects – an old slip had disabled the re-measuring after undo.

## 1.3.4 (44)

New (Jo):
- Code blocks, quotes, alert boxes and the table of contents can be placed like formulas (extended formatting): if their content is narrower than the text, dragging sideways places them freely (they become as narrow as their content); snapped left/centre/right gives the normal alignment (quotes: only left), text wrap and “Reset position” in their menu. Wide blocks are indented in tab steps when dragged sideways (like ⇥/⇧⇥); up/down moves them as before.
- A click on ✥ (or on a block without dragging) now always puts the bar before the block, also for tables and formulas with extended formatting.
- Updating the table of contents keeps its position and text wrap.

## 1.3.4 (43)

New (Jo):
- Formulas on their own line can be placed freely like tables (extended formatting): drag the formula itself or ✥ sideways or to another place. Snapped at the left, centre or right edge it simply gets that alignment; in between it keeps its position (`<!-- position: … -->` above the formula). Text wrap (top and bottom, left, right) and “Reset position” in the formula's menu; “Alignment” brings it back into the text. Page view, printing and Word export keep the position.
- Word export: formulas now keep their alignment (left/right) instead of always being centred.

## 1.3.4 (42)

Changed (Jo):
- Table → Text puts exactly one tab between two cells (empty cells = two tabs in a row). With extended formatting the lines get a common tab width (widest column plus some space) so the columns line up. Text → Table counts the tabs – the number of tabs decides the column, not the position on screen. Table → Text and back now always gives the same table (also in the text view and after saving).
- Dragging objects by themselves: image, formula, table of contents, rule, break and HTML block show the move pointer on hover and can be dragged anywhere on them (a click works as before). Code block, table, quote and alert box are grabbed at their edge (frame and a narrow strip inside); inside, dragging still selects text. A click on the edge puts the bar before the block.
- Images can now be dragged without choosing them first.

## 1.3.4 (41)

Changed:
- Desktop app built with electron-builder 26.18.0 (before 26.16.1). No change in the editor.

## 1.3.4 (40)

Changed (Jo, one look for all objects – code block, quote, alert box, table, formula, image, table of contents, rule, break):
- Mouse over or next to an object: a thin rounded frame (before: blue background for formulas, a grey line for images, nothing for code blocks, quotes and contents).
- Chosen: a stronger frame with a light blue background – also at the bar before/after a block. Included in a text selection: the same frame filled with the selection colour (before: different for formula, table, image and code).
- Buttons in the same place for all: ✥ left of the top-left corner (click chooses, drag moves; images and tables are placed freely with extended formatting), … right of the top-right corner opens the object's menu (same as right-click; code block: language and copy code). The table's move handle moved from the right to the left; code blocks, quotes, alert boxes and images can now be moved by ✥ too.
- The image badge (embedded/linked/web) now sits at the bottom-left corner. Tables without lines still show their dashed cell grid on hover.

## 1.3.4 (39)

Changed (Jo, alignment works the same for all objects):
- Formula on its own line: the Alignment button shows "centre" (its default) when the formula is chosen or the bar is before/after it, and sets it left, centre or right like other objects. Left puts it at the margin; Tab then indents it in tab steps and Shift+Tab brings it back.
- Alignment at the bar before/after an object now aligns that object (before only with the object chosen).
- Headings: the chain symbol no longer counts for the alignment – a centred or right-aligned heading now sits exactly as in page view and print (the symbol hangs to the right).
- Formula editor: “As paragraph” is now called “As text” (turns the formula back into normal text).
- Code block and table of contents move as a whole box (like image, table, formula) instead of centring the text inside; in quotes and alert boxes the text is now aligned (before: no effect).

## 1.3.4 (38)

Fixed (Jo):
- Formula on its own line: the block is now only as wide as the formula – the blue background (hover, chosen, cursor mark), the frame (also with several formulas chosen by ⌘-click) and the move handle sit at the formula instead of spanning the whole text width.

## 1.3.4 (37)

Fixed (Jo):
- Indenting an image (or a table) made it smaller with every step. Indented images and tables now keep their size and move to the right (as in Word); only the indent is saved.

## 1.3.4 (36)

Fixed (Jo):
- The current-line arrow sat between two lines after the cursor jumped to the end of a paragraph (e.g. after deleting a block with ⌫, or any jump to a paragraph end). It now sits on the line of the cursor.

## 1.3.4 (35)

Changed (Jo):
- Deleting at the bar before/after a block works like with a character in the direction of deletion: after the block ⌫ removes it, before the block Delete removes it. ⌫ before the block deletes the character to its left and the block moves up (empty line before disappears, a block before gets chosen); Delete after the block deletes the character to the right. Delete at the end of a line before a block now chooses the block (bar), like ⌫ at the start of a line after a block.

## 1.3.4 (34)

Changed (Jo, choosing objects – variant A):
- One way for all objects: clicking in the margin left or right of any object (code block, quote, alert box, table, formula, image, table of contents, rule, break) chooses it; ⌘-click adds or removes further objects.
- The bar before/after a block now means "chosen": ⌫ or Delete removes the block at once (before: first select, then delete), ⌘C/⌘X copy or cut it, Tab indents, Return or typing adds a new line.
- Frames of chosen objects are drawn as a separate layer with rounded corners – images and tables themselves stay square.

## 1.3.4 (33)

Changed (Jo, consistency check):
- "Increase/decrease indent" buttons and Format menu follow the Tab rules: block at the cursor mark, all chosen objects, code lines (line of the cursor or selected lines), list items, paragraphs.
- Right-click on a code block, quote or alert box offers "Cut / Copy / Delete code block (quote, alert box)" like tables, formulas and images.
- Right-click in a table also works without extended formatting (then: cut, copy, delete table, Table → Text).
- One frame style for everything that is chosen: the thin, semi-transparent frame of the cursor mark is now also used for chosen objects and for objects inside a text selection.

## 1.3.4 (32)

Changed (Jo):
- Every jump to a place in the text (table of contents in the text, link to a heading or table, footnote, back/forward buttons, sidebar entry, chain symbol) expands the open sidebar contents down to the target and marks it. The chain symbol additionally opens the sidebar.

## 1.3.4 (31)

Changed (Jo):
- Status bar column in the normal view counts as on screen: from the start of the visible (wrapped) line, indents of paragraphs and blocks included (cursor before a block indented by 4 characters = column 5). The line stays the line in the Markdown file.

## 1.3.4 (30)

Added (Jo):
- Clicking the chain symbol of a heading opens the sidebar contents down to that heading: sidebar and "Contents" tab shown, collapsed parents expanded, entry marked and scrolled into view.

## 1.3.4 (29)

Fixed (Jo):
- Sidebar contents: the bar now marks the section containing the cursor (also on the lowest level); before, the section at the top of the window was marked, which often was the parent. If the cursor is not visible, the section at the top of the window is used as before.
- The bar no longer overlaps the collapse arrow.

## 1.3.4 (28)

Added (Jo):
- Sidebar contents: entries with sub-entries can be collapsed and expanded with the arrow on their left (⌥-click: all); the parent is marked when the current section is collapsed. State per tab.

## 1.3.4 (27)

Build scripts (Jo):
- Options are English only: --upload-only, --notarize-only, --sign-log (update_electron.sh), --update-dist (update_web.sh). The old names still work but are no longer shown.
- --help of both scripts now lists every option with a short description (plus environment variables and examples for update_electron.sh).

## 1.3.4 (26)

Build script (Jo):
- update_electron.sh: dots while uploading to Apple stopped after the first one (Apple assigns the submission ID before the upload; the script took that as "almost done"). Dots now continue until the upload is finished.

## 1.3.4 (25)

Build script (Jo):
- update_electron.sh: uploading the .dmg to Apple showed nothing and could hang – now its own line "Lade … zu Apple hoch" with dots and duration, at most 10 minutes (MM_NOTARY_UPLOAD_TIMEOUT). The time shown is now "Apple (upload and check)" – before, the upload was missing from it (showed 50 s instead of over 5 min).

## 1.3.4 (24)

Build script (Jo):
- update_electron.sh: notarization no longer hangs silently – dots while waiting for Apple, at most 20 minutes (MM_NOTARY_TIMEOUT), then (or after Ctrl+C) the submission ID and how to finish; new option --nur-notarisieren notarizes the already built .dmg (continuing a running submission), staples it and uploads.

## 1.3.4 (23)


Fixed (Jo):
- Table menu: with a table chosen via its handle, "Table → Text" is now offered (and works) instead of "Text → Table"; "Text → Table" never appears when the selection touches a table or an object is chosen.
- Desktop app, Format › Table: the two conversion entries are now really shown/hidden (macOS ignored the change; the menu is rebuilt when needed).

## 1.3.4 (22)

Added (Jo):
- Right-click menu: "Table → Text" in a table (below "Delete table"), "Text → Table" on selected text.

## 1.3.4 (21)

Changed / added (Jo):
- "Convert table to text" is now called "Table → Text" (also in the desktop app's Format › Table menu, where it was missing).
- New "Text → Table": selected paragraphs become a table, tabs separate the columns (column from the position in the text, so Table → Text → Table gives the same table again); first line = header row. Also in the text view.
- The table menu shows only the conversion that applies: "Table → Text" inside a table, "Text → Table" when text is selected.

## 1.3.4 (20)

Changed (Jo):
- Convert table to text: every table row becomes one line, the columns are separated by tabs so that they line up (empty cells keep their column, empty trailing cells and empty rows are dropped, inline formatting stays). Also in the text view. The former list detection for enumerated first columns is gone.

Fixed:
- Table menu and table edge symbols had no effect since 1.3.4 (13): inserting/deleting rows and columns, deleting the table, converting to text, borders from the context menu, Tab in the last cell and ⌘↩ (new row). The function behind them had been removed by mistake.

## 1.3.4 (19)

Added (Jo):
- ⌘-click (Ctrl-click) left or right of any block – code block, table, quote, formula, image, table of contents, rule … – adds it to the object selection (frame) or removes it; the block at the cursor counts as the first. Works the same for all objects, including those without a handle.
- Tab / Shift+Tab indents or outdents several chosen objects at once: tables and images chosen with ⌘/⇧-click, a single selected object, or a selection across several blocks (also starting at the cursor before a block). One undo step. Fully selected code blocks and quotes show a frame like tables.

Fixed:
- The blinking cursor before/after a block (code block, table, formula …) no longer appears over the toolbar when the block is scrolled under it.

## 1.3.4 (18)

Changed (Jo):
- Cursor after a block: leaving a code block, quote or table with ↓ (last line) or → (end) first stops after the block; coming back with ↑ or ← stops there too before going into the last line. Clicking right of a block (table, image, formula, rule, …) places the cursor after it. Backspace there selects the whole block, a second Backspace deletes it.

## 1.3.4 (17)

Changed (Jo):
- Standard Markdown view: the button is now called "Convert to standard MD" and opens the standard version in a new tab ("name-standard.md", unsaved, cursor at the same place); the original document stays unchanged.

## 1.3.4 (16)

Changed (Jo):
- Standard Markdown view: cursor and scroll position are carried over in both directions (blinking bar at the same text position; scrolling in the view moves the editor to the same place; converting keeps the cursor).
- Code blocks: language label and copy symbol swapped – the language now sits at the top right, the copy symbol to its left.
- View group: Compare and Page view swapped; the Standard Markdown view button now shows an eye (it looked too much like the Markup/Text switch).
- Standard Markdown view bar laid out like the page view bar (title, convert, close cross under the settings gear; no Back button). Page view bar and its active button use the same blue.

Fixed:
- Standard Markdown view: the +paragraph line, clicks, drag and context menu still worked although the view is read-only.

## 1.3.4 (15)

Added (Jo):
- Standard Markdown view (View group): shows the document as other Markdown apps see it, read-only; back with the same button, Esc or ⌘Z. The bar at the top can convert the document to standard Markdown as one undoable step.
- The "No longer standard Markdown" notice points to this view.

## 1.3.4 (14)

Added (Jo):
- Cursor before a block: a thin frame around the block shows what Tab / Shift+Tab will move.
- Blocks that really belong to a list item (paragraph, code, table … inside the item) show a fine vertical line to their left; display only, not saved or printed.
- Selection across different blocks: Tab / Shift+Tab applies each block's own rule – list items change level (first item: whole list), paragraphs and blocks move as a whole; one undo step.

## 1.3.4 (13)

Changed – indenting, one rule per cursor position (Jo):
- Cursor before a block: ↓ (or → at line end) from the line above stops before every block – code block, table, image, formula, rule, table of contents, quote, alert box; the next ↓ goes inside, ↑ from the first line inside goes back before it; clicking left of a block places the cursor there.
- Tab / Shift+Tab before a block moves the whole block including content one tab width in or out; at the start of a paragraph or with several lines selected the lines; within text a tab character; in a list item one level (first item included: the whole list); in a code block the selected lines snap to tab stops while the block stays put; in a table cell next/previous cell.
- Tab width: new document property "Tab width (characters)", default 4; detected from code indentation (2 or 3) if not set; the Word import enters it.
- Return in an indented code line keeps the indent; in an indented paragraph the new line stays indented.
- Text view: selected lines snap to the tab stops of the tab width.
- An indented paragraph turned into a code block keeps its indent (the special case of 1.3.4 (11) that moved it into the list item above is gone).

## 1.3.4 (12)

Changed (Word import):
- Indented paragraphs and code directly below a list item become part of that item (lines inside the item) instead of separate indented sections outside the list; the list continues afterwards. Editing, indenting and code blocks then behave as the layout suggests.

Changed:
- Turning a line inside a list item – also a line below an existing code block in the item – into a code block keeps the lines before and after it as text in the item, with their line breaks.

## 1.3.4 (11)

Changed:
- Indented text directly below a list turned into a code block now goes into the last list item (at its indent, numbering continues afterwards) instead of spanning the full width; leading tabs/spaces are removed from the code.

## 1.3.4 (10)

Changed:
- Switching off the numbering or bullets of a sub-item makes it a normal paragraph inside the parent item, at the same place (before, it became a new item of the main list).

## 1.3.4 (9)

Same content as 1.3.4 (8) with all later corrections; new number so that the web version is reliably updated (a rebuild under the same number stays in the browser cache).

## 1.3.4 (8)

New:
- Table menu › "Convert table to text": rows become paragraphs, rows starting with "1.", "a)" or "-" become list items.
- Code block: copy symbol at the top right puts the code on the clipboard; "php" added to the languages.
- Several selected lines: Tab / Shift+Tab indent or outdent them all, as in Word – paragraphs, lines within a paragraph, list items and lines in code blocks (4 spaces); Shift+Tab in a code block also outdents the line with the cursor.

Changed (Word import):
- Headings marked only by font size and bold are ranked together with heading styles: largest font = level 1, equal sizes = same level; the size of most of the text counts.
- Lines numbered by hand with a tab ("1.⇥", "a)⇥", "-⇥") become lists instead of tables; indented lines below become continuation lines.
- Word numbering continues across paragraphs in between (no more "1." everywhere).
- "Preformatted Text"/"Code" paragraphs and paragraphs entirely in a fixed-width font become code blocks.
- Text starting with "##" is no longer read as a heading.

Fixed:
- Selecting a heading with the mouse across its chain symbol no longer jumps to the section.
- Lists: Shift+Tab on sub-items moves them one level up as list items (before, a second Shift+Tab turned them into loose lines that Tab could no longer indent); on the top level Shift+Tab leaves the list alone.
- Several list items turned into a code block become plain code lines without numbering, inside the item above; inside a code block the list buttons are no longer highlighted and do nothing.
- A line in a list item turned into a code block stays in the item at its indent (before, the code block spanned the full width and held a copy of the list).

## 1.3.4 (7)

Fixed:
- Appearance "Mixed": alert boxes showed the dark colours when the operating system was in dark mode; they now have the light colours.

## 1.3.4 (6)

Changed:
- The appearance "Light document" is now called "Mixed" (shorter button in the settings).

## 1.3.4 (5)

New:
- Appearance "Light document": dark interface, the document itself (also in the text view) as in the light theme. Settings and, in the desktop app, View › Appearance.

Changed:
- Creating, changing, renaming or deleting a style is no longer undone by ⌘Z; undo and redo keep the current styles. Applying a style to text can still be undone.

## 1.3.4 (4)

Changed (documentation):
- Manual: system requirements of the desktop app (macOS 13 or later, Windows 10/11 64-bit, Linux 64-bit) and a note that the desktop app ships German and English only.
- Build documentation (INSTALL.md, Build.md, electron/README.md) brought up to date: options `--nur-upload`, `--signier-protokoll`, `--no-notify`, build times, upload sign of life, language files.

## 1.3.4 (3)

Changed (build scripts):
- The "Zeiten" line in the build summary is split into up to three shorter lines (Mac, Apple steps, Windows/Linux); the number of signed files now stands right after "App signieren".
- Section headings ("=== Mac-App bauen ===" etc.) have an orange background.
- Upload: instead of "still running" lines, a dot is appended to the last output line every 3 seconds as a sign of life. Old files are deleted in a separate step before the upload, so no "rm OK" lines appear between the upload lines any more.

Changed (desktop app):
- Built with Electron 45.0.0.
- Only the German and English language files of the built-in browser engine are included – the app gets smaller and signing the Mac app takes seconds instead of about four minutes.

## 1.3.4 (2)

Changed (build scripts):
- Build times for Windows and Linux too, and intermediate times for every build step (dark green).
- Upload: the "still running" line names the file being transferred and counts from 0 for each file; the last file's line no longer goes missing.
- New option `--signier-protokoll` (Mac): after the build, shows how many files were signed, how long it took and which files were slowest.

## 1.3.4 (1)

Changed (build scripts):
- Upload to the server: a line for each file appears as soon as it is transferred (before, all lines came at the end – a long upload looked stuck), plus a sign of life every 15 seconds; a stalled connection now gives up after a few retries instead of waiting forever.
- New option `--nur-upload` for update_electron.sh: uploads the web version and the already built downloads of this version without building again.

## 1.3.4 (0)

New version number. Summary of 1.3.3:
- Word export with real Word formulas, table of contents (page numbers from the page view) and the page layout: headers/footers, logo, title page, page backgrounds, blank pages, two columns.
- Word import now also brings back the page layout of each section.
- Images and tables wrap like in Word and can be placed freely; image menu like Word (alt text, compress, embedded/linked).
- Export as HTML file and as e-book (EPUB); file menu with "Import ›" and "Export ›".
- Borderless tables flush with the text; typing `> [!NOTE]` creates an alert box; one undo history for both views.

## 1.3.3 (24)

Changed:
- File menu (toolbar): import and export entries are in their own submenus "Import ›" and "Export ›".
- Desktop app built with Electron 44.9.2.

Fixed:
- EPUB export: alignment of sections applies again to all objects (e.g. a table in a centred section is centred); table borders were missing.

## 1.3.3 (23)

Changed:
- Export menu: "As PDF …" is now "As PDF Document (.pdf) …" (desktop app) and "Export as PDF document …" (file menu).

Fixed:
- HTML and EPUB export: the title page content is centred as in page view.

## 1.3.3 (22)

New:
- Export as HTML file: a single file with formatting, embedded images and formulas (MathML) – file menu › Export.
- Export as e-book (EPUB 3): chapters split at the headings, table of contents, images and formulas; checked with the official EPUB checker (epubcheck) – file menu › Export.

## 1.3.3 (21)

New:
- An alert written on one line (`> [!NOTE] Text`) is shown as an alert box when opening; on saving the text moves to the line below, as GitHub requires.

## 1.3.3 (20)

Fixed:
- Tables with row numbers: the marks for selecting, inserting and deleting rows sit left of the number column instead of inside it.

## 1.3.3 (19)

New:
- Tables without borders are flush with the text (shifted left by the cell padding, as in Word) – in the editor, page view and Word export.
- Typing `> [!NOTE]` (or TIP, IMPORTANT, WARNING, CAUTION) turns the quote into an alert box as soon as the closing bracket is typed.

Changed:
- Undo history is kept when switching between the Markdown view (M↓) and the text view (T↓); ⌘Z also undoes changes from the other view.
- Word import: a table row whose cells all have the same colour gets it as row colour – row numbers then share the colour.

## 1.3.3 (18)

New:
- Word import, page layout per section: differing headers/footers and page backgrounds (colour shape or single-colour page-sized image behind the text) go to the page break before the section; a vertically centred first section becomes the title page with its own header/footer (several footer paragraphs: the upper ones at the bottom of the title page); "different first page" with an empty header/footer becomes "first page without header and footer"; even-page section breaks become "start on a left page"; pages holding only "intentionally left blank" become blank pages; column breaks and date fields ({today}) are kept. A document exported from MiniMark comes back with its page layout.

## 1.3.3 (17)

Fixed:
- Word export with "first page without header and footer": the logo is shown on page 1 again.

## 1.3.3 (16)

Fixed:
- Page view, print and PDF: header/footer text next to a logo on the left or right no longer runs under the logo (same as the Word export).
- Page setup › Header and footer: the input fields were squashed after switching tabs (e.g. after turning the title page off).

## 1.3.3 (15)

Fixed:
- Word export: header/footer text no longer runs under the logo – it ends before a logo on the right and starts after a logo on the left.
- Word export: tables in two-column sections are at most as wide as a column (the right column ran over the page edge).
- Word export: the table of contents carries its page numbers from the page view (as page reference fields); Word no longer updates it when opening (it showed page 1 everywhere).

## 1.3.3 (14)

New:
- Word export, stage 2 (page): headers and footers as in page view (document, first pages, title page, per page break) with page number, page count and today's date as Word fields; logo on every page; page backgrounds per area (printed too); title page vertically centred with its own header/footer (the part "at the bottom of the title page" goes into its footer); "first page without header and footer"; blank pages with their notice; "start on a left page"; two-column sections with column break. Each page break becomes a Word section break.

## 1.3.3 (13)

Changed (build scripts):
- Upload lines: one line per file after the transfer with name, size, duration and speed, e.g. "↑ dist/MiniMark-….dmg  133,0 MByte · 23 s · 5,662 MByte/s" (lftp's own lines without file name are hidden).

Fixed (build scripts):
- Whole numbers no longer show as "133, MByte" on the Mac (German number format); they read "133,0 MByte".

## 1.3.3 (12)

Changed (build scripts):
- Sizes in the script messages are human readable: Byte, kByte, MByte, GByte with up to 3 decimals (also on the upload lines).
- Times carry a unit ("3:53 min", from one hour "1:02:03 h"); the timing lines for signing and notarization are highlighted green.
- The summary line with the Mac signing/notarization times now stands at the end of the summary, right above the final line.

New:
- Alt text field and formula field: a close cross (×) at the top right, same as Esc.

Fixed:
- Dragging a table into the gap of an image: the drop line now shows where it lands (below the image when the table is below the image's middle).

## 1.3.3 (11)

Changed:
- Alt text field: clicking elsewhere no longer applies it – only ↩ applies, Esc cancels (the field gives a short shake).

Fixed:
- The object being dragged always stays on top (a table dragged over an image was hidden behind it).
- A "Top and bottom" image no longer covers a wrapped table above it; it moves down below it.
- Dropping a table into the gap of an image: below the image's middle it lands after the image, above it before – on screen and in the file (it could not be placed between an image and a following footnote).

## 1.3.3 (10)

Changed (build scripts):
- update_electron.sh measures and shows the times for app signing, .dmg signing, Apple's notarization check and stapling, plus the total Mac build time.
- update_electron.sh ends with a highlighted line showing the built version, the built parts, finish time and total duration (green when everything worked, red with errors).
- update_web.sh shows the file name on each upload line ("… bytes transferred in … seconds").

## 1.3.3 (9)

Changed:
- Tables: "Top and bottom (normal)" is the basic state of every table and stays standard Markdown. Dragging a normal table vertically only moves it between paragraphs (no marker); only dragging it sideways or choosing left/right wrapping adds the position marker. The table menu now has three text-wrapping buttons (normal, left, right); "In line with text" is gone for tables.
- Dragging a normal table no longer wraps it automatically (back to the behaviour before 1.3.3 (8)).

## 1.3.3 (8)

New:
- Images as in Word: right-click › "Alt text …" (small field right at the image; also by double-click), "Compress image …" (reduces an embedded image file to the size shown, double resolution for Retina) and "Store as: Embedded | Linked". "Edit image …" and the width field are gone – size and position are set by dragging.
- Table menu: text wrapping as a row of icons; "End wrap after this paragraph" only for wrapped tables; "Reset position" replaced by "In line with text".
- A normal table dragged by its handle now wraps like an image if there is room next to it.
- After saving, the undo history (⌘Z) starts afresh.

Fixed:
- A dragged table is shown above images and other objects while dragging.

## 1.3.3 (7)

New:
- Tables can wrap like images: right-click › "Table left – text wraps right", "Table right – text wraps left", "Top and bottom", "In line with text (normal)", plus "End wrap after this paragraph".
- Dragging a wrapped table: text flows around it live, the side follows the room, the table snaps to the start of the paragraph it lands next to (its anchor moves along).
- "Top and bottom" tables also move their anchor into the gap where they land.
- Page view, print/PDF and Word export (floating table) show wrapped tables in the same place.

## 1.3.3 (6)

Changed:
- Tabs of files that can no longer be found are shown in red italics (easier to spot with many tabs).
- Code blocks, quotes, alert boxes and sections with a background stand next to a wrapped image instead of running underneath it.
- Desktop app: Electron 44.9.1.

Fixed:
- A code block could cover a wrapped image.
- Printing no longer shows editing aids (handles, guides, back/forward buttons, pop-ups).

## 1.3.3 (5)

New:
- Check box characters ☐/☒ within the text can be ticked and unticked with a click.

Fixed:
- Dragging a wrapped image over a table no longer makes the table and text below it jitter.
- Printing no longer prints the blue selection frame of a selected image (or the selection frames of other objects).

## 1.3.3 (4)

New:
- Freely moved images wrap like in Word: drag a wrapped or in-line image and the text flows around it live, on the side with more room. The anchor moves along to the text next to the image.
- "Top and bottom" images also take their anchor along: after dragging they sit in a paragraph of their own at the new place.
- Page view, print/PDF and Word export show freely moved images in the same place (Word: wrap square / top and bottom).

Fixed:
- Word import: check boxes created with Word's Developer tab (form field) become task list items; elsewhere in the text they show as ☐/☒.

## 1.3.3 (3)

Fixed:
- Word import: arrows with text above/below (\xrightarrow, \xleftarrow …) come back as such instead of an underbrace – both MiniMark's own and Word's way of storing them.
- Word import: Word check boxes at the start of a paragraph become a task list again ("- [x] …"), including indented items, instead of a borderless table.
- Word export: \overset{!}{=} and similar stacked symbols no longer lose the upper symbol.

## 1.3.3 (2)

Changed:
- Image text wrapping works as in Word: the image's right-click menu offers "In line with text", "Image left – text wraps right", "Image right – text wraps left" and "Top and bottom" (current option ticked), plus "End wrap after this paragraph". Replaces the former "Text wrap" tick.

## 1.3.3 (1)

New:
- Selecting across objects: images, formulas, tables, rules, page breaks, spacing and contents lists lying entirely inside the selection get a frame in the selection colour.

Changed:
- Desktop app: File › Export entries are now "As PDF …" and "As Word Document (.docx) …".

Fixed:
- Word import: a formula containing LaTeX text (e.g. an incomplete formula exported from MiniMark) now comes back unchanged instead of becoming a different formula.

## 1.3.3 (0)

New:
- Word export (.docx): file menu › Export › "Export as Word document …" (desktop app: File › Export). Headings as Word styles, fonts, colours, alignment, indents, lists with real Word numbering, task lists with clickable check boxes, quotes and alert boxes, code blocks, tables (borders, colours, merged cells, row numbers, column widths, repeating header row), images (also wrapped), links, real Word footnotes, page breaks, page size and margins.
- Formulas are exported as real, editable Word equations (also chemistry).
- Table of contents is exported as a Word table of contents (Word updates the page numbers when opening).

Fixed (Word import of formulas):
- Function names (lim, sin …) upright with the limit below, overbar no longer becomes a hat, underbrace, ℝ/upright/bold/text in formulas, cases and aligned equations, hidden limits on integrals, binomial coefficients.

## 1.3.2 (24)

- Spell-check button: a small orange spark on the icon shows that AutoCorrect is on (green = spell check on).

## 1.3.2 (23)

- AutoCorrect: quotation marks now follow the language of the paragraph, section or document (German „…“ ‚…‘, English “…”, French « … », Italian/Spanish «…»); empty or undetectable → interface language.
- German closing single quote ‘ after an open ‚ (instead of the apostrophe).
- Status bar shows the detected language at the cursor.

## 1.3.2 (22)

- AutoCorrect can also be switched on and off in the spell-check drop-down of the toolbar; the button's tooltip shows its state.

## 1.3.2 (21)

Operation aligned with Word (Mac with ⌘, Windows/Linux with Ctrl; German and US keyboards):
- Tab in the text inserts a tab (saved as `&#9;`) and never leaves the editor; at the start of a paragraph it indents, Shift+Tab outdents.
- Undo right after an automatic list ("- ", "1. ", "[ ] ", "# ", "> ") brings back the typed text.
- Backspace at the start of a list item first removes only the bullet.
- New shortcuts as in Word: align left/centre/right/justify ⌘L/⌘E/⌘R/⌘J; subscript ⌘# (US ⌘=), superscript ⇧⌘+ (US ⇧⌘=); grow/shrink font ⇧⌘>/⇧⌘<; normal paragraph ⇧⌘N; bullet list ⇧⌘L; replace ⌃H / ⇧⌘H (Windows/Linux Ctrl+H); clear formatting ⌃Space; copy/paste format ⇧⌘C/⇧⌘V.
- Moved because of that: code ⇧⌘K (was ⌘E), reload images ⇧⌘R (was ⌘R), AI assistant ⌥⌘J (was ⌘J), Contents sidebar on Windows/Linux Ctrl+Shift+O (was Ctrl+Shift+L). Zoom in stays ⌘+.
- AutoCorrect while typing: typographic quotes, en dash, ellipsis, © ® ™, ½ ¼ ¾ – undo right after reverts it; can be switched off in the settings.
- Enter in a table cell starts a new line in the cell (as in Word); Tab, arrow down or ⌘Enter move on.
- Formulas: a single click selects with a frame and clears any previous selection; ⇧-click on an inline formula selects everything in between, text included; Enter on a selected formula edits it.
- Format menu (desktop app): alignment for paragraphs incl. justify, grow/shrink font, clear formatting, copy/paste format; tooltips and manual updated.

## 1.3.2 (20)

- Inline formulas: several can be selected with ⌘-click (add/remove) or ⇧-click (all in between); ⌘C copies them in one line, ⌘X cuts them, Delete removes them.

## 1.3.2 (19)

- Formula blocks: several can be selected with ⌘-click or ⇧-click on their grips (like tables and images).
- Cut (⌘X) of a selected block (formula, table …) leaves the cursor where the block was, so ⌘V puts it back in the same place; pasting at a cursor between two blocks inserts exactly there.
- Copying formulas into Word no longer shows each formula twice – only the MathML version is passed on, which Word turns into an editable equation.

## 1.3.2 (18)

- Formula block: clicking the grip at the top left selects the whole block with a frame, like tables and images; right-clicking the grip shows the formula menu (edit, cut, copy, delete). A selected block or formula copies with ⌘C and pastes with ⌘V.
- Copying a formula no longer carries the selection colour into other apps, and a single inline formula copies without extra spaces.
- Find and replace: the options (match case, regular expression, formatting) are now kept per tab, too.

## 1.3.2 (17)

- Find and replace per tab: each tab keeps its own search bar state, search text and replacement text; switching tabs restores them.

## 1.3.2 (16)

- Desktop app: ⌘Z / ⇧⌘Z now work in the input fields of open dialogs (e.g. header fields in Page setup) – the menu command used to be ignored while a dialog was open.

## 1.3.2 (15)

- Page setup on an existing document no longer switches the font size to 9 pt on its own (the text in the editor suddenly got smaller and tighter); new documents keep their 9 pt default.
- Page setup: placeholders inserted with "Insert" (page, date …) can be undone with ⌘Z.

## 1.3.2 (14)

- Page setup: header and footer fields are multi-line – ⇧↩ starts a new line (as in table cells), ↩ still applies the dialog; the lines are shown in the field and saved as `<br>`.

## 1.3.2 (13)

- Header and footer: `<br>` in a field starts a new line (page view, print, PDF); the Word import keeps the line breaks of multi-line headers/footers (e.g. a letterhead block on the right).
- Table of contents: an empty heading no longer produces an entry – its invalid link made all page numbers in the page view show 0.

## 1.3.2 (12)

- Word import: header/footer fields are placed left, centre or right by their actual tab position – e.g. a letterhead block on the right stays together in the right field.
- Word import: table borders keep their look – automatic/dark borders become black, dotted/dashed become dashed (instead of always light grey).

## 1.3.2 (11)

- Word import: the small Wingdings middle dot (used as separator in letterheads) becomes "·" instead of "•".

## 1.3.2 (10)

- Word import: Wingdings symbols (e.g. ☎ telephone, ✉ envelope) are converted to Unicode – also when written as text in the Wingdings font or as private-use characters; symbol fonts no longer count as document font.
- Word import: a paragraph starting with a number and full stop ("01. Juli 2024") no longer shows a backslash.

## 1.3.2 (9)

- Page view, two columns: long lists and boxes can now break between columns and pages item by item; a column that did not fit no longer spills onto the next page as a single wide column (more layout passes when needed).
- Word import: "Seite absichtlich freigelassen" / "intentionally left blank" gets a page of its own (Word pushed it there with many empty paragraphs).

## 1.3.2 (8)

- Word import: a page break in the middle of a paragraph is kept (e.g. "Seite absichtlich freigelassen" stays on its own page, "Normal-Checkliste" starts the next).
- Word import: coloured blocks (bars, white boxes) follow each other without gaps, as in Word.
- Word import headings: bold lines at least 2 pt larger than the text (centred: 1 pt) become headings, also with a non-bold colon at the end (NAV handout); a line directly below a heading (e.g. "(D-EXXX)") stays a subtitle; centred headings are at most level 2.

## 1.3.2 (7)

- Word import: coloured areas drawn behind the page (e.g. the yellow and red checklist pages) become the page background, set at the page break; white paragraph shading on such pages is kept.
- Word import: a coloured bar behind a paragraph becomes its background; short, fully bold lines in a clearly larger font become headings (e.g. "Notfall-Checkliste").
- Word import: lines separated by line breaks with tabs (e.g. "1. Gashebel ⇥ Leerlauf") become rows of a borderless table, right-aligned where Word uses a right tab; list numbering continues across a change of background.
- Word import: section breaks now follow Word's rule (the break type belongs to the following section), so a "continuous" section no longer starts a new page.

## 1.3.2 (6)

- Page view: with a logo at the top, the header text sits at the top edge of the logo (as in Word) instead of the middle of the margin; over a centred page-wide band it keeps a little distance from the edges.
- New document properties `kopfzeile-farbe` / `fusszeile-farbe` (colour of the header/footer text, e.g. `weiß`); the Word import takes the colour from Word automatically – light text only where the logo lies, so it never disappears on white paper.

## 1.3.2 (5)

- Word import: bold/italic text in text boxes now shows as formatting instead of literal `<strong>` tags; box lines starting with a number ("3. KURVE") no longer turn into a list.
- Word import: the closing notice stays until you click it (✕) and says correctly that one header/footer image became the logo and how many others were left out.

## 1.3.2 (4)

- Page setup: the logo can now also sit at the top (in the header) – top left, centre or right – in addition to the bottom; the top margin makes room for it and the header text stays on top of it.
- Word import: an image in the header or footer becomes the logo at the top or bottom (position and height taken from Word; a narrow logo is preferred over a page-wide band). Header/footer text from several lines is gathered per position (left | centre | right).

## 1.3.2 (3)

- Word import: bulleted/numbered lists whose items use tabs (e.g. "Avgas ⇥ 100LL") become a borderless table with the bullet in front, so the values line up as in Word; continuation lines go to the right column.
- Word import: a floating table that Word shows below the following line (e.g. the stall-speed table after "Überziehgeschwindigkeiten") now comes after that line; tables centred in Word stay centred, column alignment is kept.
- Word import: all tables use compact rows ("enge Zeilen"); bordered tables no longer get an empty grey header row – the first row is the header.

## 1.3.2 (2)

- Word import: the column of tab-separated lines is now determined from the real tab positions – a line indented with a tab no longer slips into the second column; tables made from tab lines use compact rows ("enge Zeilen") and keep the indentation.
- Word import: short paragraphs with a hanging indent (e.g. bold sub-headings) keep the position of their first line instead of taking the indent of the following text.

## 1.3.2 (1)

- New: setup dialog on first installation and after each version update (X.Y.Z) – explains standard Markdown vs. extended formatting and stores the choice (plus the "no longer standard Markdown" notice) in the settings.
- Word import: lines starting with tabs continue in the second column (term on the left, explanation lines on the right, as in Word); blank lines inside stay as spacing; such tables and lists keep their indentation instead of starting at the left margin.

## 1.3.2 (0)

- New: Word import. File menu › Import › "Word Document (.docx) …", or open/drop a .docx file. Converted into a new, unsaved tab with headings, formatting, colours, lists, tables (cell colours, merged cells, borderless), tab-separated lines as borderless tables, indents, alignment, embedded images, footnotes, formulas, page breaks, two-column sections, page size, margins, header/footer text with page number and font. Text boxes become framed boxes in reading order; drawings (lines, arrows, shapes) and header/footer images are not imported (a notice says so).
- File menu (desktop: File/Ablage) now has "Import" and "Export" submenus; "Export as PDF …" moved to "Export".
- Fixed: On Windows/Linux the File menu still said "Save as PDF …".

## 1.3.1 (35)

- "No longer standard Markdown" notice: after ⌘Z back to plain Markdown, the notice appears again on the next extended change (as after "Undo" in the notice itself).
- The notice now also appears when page layout or other document properties (minimark: 1) are added to a plain Markdown document, and for inserted SVG blocks; "Undo" in the notice also removes newly added document properties.

## 1.3.1 (34)

- New tabs always start at 100 % zoom.
- Resizing an image at a left handle (with extended layout): the image now stays where it ended up instead of jumping back to the left edge – it becomes freely placed, as if moved with the mouse (the one-time "no longer standard Markdown" notice appears).

## 1.3.1 (33)

- Zoom is now per tab, separately for the editor and the page view; new tabs start with the last value set. It is restored with the tabs.
- Fixed: Scrolling with mouse wheel or trackpad stopped while the pointer was over the "＋ Paragraph" button (or the image badge).

## 1.3.1 (32)

- Insert line in two-column sections: measured on the column width instead of the object width and shortened there as well, so it no longer runs into the table symbols at small zoom (e.g. 50 %).

## 1.3.1 (31)

- Fixed: When dragging a freely placed image to the top of a document with page layout, the blue target line appeared over the document properties box instead of below it.
- Checked: current line, object caret, grip, resize handles, image badge, insert line and drag lines all follow page margins and zoom.

## 1.3.1 (30)

- Insert line: shortened by at least 6 % on each side, and it now follows the page margins correctly when the document is zoomed (it used to run into the margin area and the table icons).

## 1.3.1 (29)

- Insert line: shortened on both sides by a fixed amount so it never reaches the grip (top left of tables/formulas) or the ↩ at footnotes; it no longer shifts to the right and past the text edge when the grip appears.

## 1.3.1 (28)

- Insert line: the "＋ Paragraph" button now stays centred instead of following the mouse, so it no longer covers symbols or handles at the edge (e.g. the ↩ at footnotes). Near a footnote's ↩ the line does not appear.

## 1.3.1 (27)

- Footnotes are sorted and renumbered automatically whenever references are added, moved (cut and paste) or removed – not only when inserting a new one. Opening a file leaves it unchanged.
- Fixed: Pasting a cut footnote reference inserted "[^1]" as plain text (and could split the paragraph); it is a footnote reference again.

## 1.3.1 (26)

- Footnotes: inserting a footnote before existing ones renumbers all footnotes in text order ([^1], [^2] … in the file too) and sorts the footnote texts accordingly. Footnotes with word labels ([^source]) keep their label and are sorted as well.

## 1.3.1 (25)

- Footnotes: Return at the end of a footnote text (or in an empty last line of it) leaves the footnote; the new line is a normal paragraph without indentation. Return in the middle still splits the footnote text.

## 1.3.1 (24)

- Fixed: Copying part of a bold, italic or otherwise formatted text (⌘C / ⌘X) lost the formatting when pasted.
- Manual: footnote display, insert line and copying spaces brought up to date.

## 1.3.1 (23)

- Fixed: Spaces at the start or end of a selection are now copied (⌘C / ⌘X) and pasted along with the text.

## 1.3.1 (22)

- Fixed: Printing and PDF export from the page view added a blank page at the end (with "like a book" on).
- Fixed: Printing from the editor (documents without page layout) still showed the ↩ at footnotes.

## 1.3.1 (21)

- Footnotes: the number in front of the footnote text is shown as [1].
- Fixed: The ↩ at footnotes still appeared in print and PDF; the page view now switches to a print version (stylesheet added just before printing or exporting).

## 1.3.1 (20)

- Fixed: Since 1.3.1 (19) the ↩ at footnotes was missing in page view as well; it is shown there again and left out only when printing or exporting a PDF.

## 1.3.1 (19)

- Fixed: The ↩ at footnotes was printed (and exported to PDF); it now appears on screen only.
- Fixed: The “＋ Paragraph” line stayed in place while typing made the text move and covered it; it now disappears when you type and comes back with the next mouse movement.

## 1.3.1 (18)

- Fixed: The “＋ Paragraph” line no longer covers the grip of the neighbouring object, and never lies on a horizontal rule (two rules in a row: the rule’s own menu and grip stay reachable). Right-clicking just beside a rule also opens its menu.
- Fixed: Pasting text whose clipboard also carries a picture (some apps add one) no longer opens the image dialog – the text is pasted. Only a picture without text opens the dialog.
- Footnotes: the number in front of the footnote text is shown raised, in text colour, as in printed works.

## 1.3.1 (17)

- Fixed: The “＋ Paragraph” line appeared when hovering over the toolbar (for objects scrolled underneath); now only over the visible text.
- Fixed: Right-clicking the “＋ Paragraph” line inserted a paragraph; now it shows the context menu of the spot below.
- Fixed: Esc with an open context menu in page view closed the preview instead of the menu.
- Page view: the ↩ at a footnote jumps back to the reference; a double-clicked word stays selected in the editor.

## 1.3.1 (16)

- Page view: keyboard shortcuts (Esc, zoom, print, find, ⌘Z …) work after clicking into the pages; find highlights matches in the pages; web links open in the browser instead of replacing the preview; footnote numbers jump to the footnote; double-click (or right-click › “Edit here”) opens the editor at that spot; right-click offers “Copy” for selected text.
- Uniform object menus: right-click on image, formula, table, rule, page break or contents list offers Cut, Copy and Delete for the object as a whole (plus “Edit …” where available).
- Formulas on their own line and rules can be dragged by a grip like tables.
- Renamed: “Save as PDF …” is now “Export as PDF …”.
- Paragraph style drop-down: every entry is shown in its own font and look (headings by size, quote, code, formula); the list is as wide as the field.
- Esc in page view first closes the find bar or an open menu.

## 1.3.1 (15)

- New: Objects on their own line (images, formulas, tables, rules, page breaks, contents lists) behave like a single character: the arrow keys stop visibly left and right of them (tables: through the cells in between), ↓/↑ go row by row in tables, ↩/typing next to an object start a new line on that side, ⌫ right / Delete left first select the object, then delete it.
- Changed: A click selects a formula; double-click, ↩ or right-click › “Edit formula …” opens the formula editor. Right-click on a formula offers edit, cut, copy and delete.
- Fixed: Walking with ↓ no longer leaves empty lines between objects; invisible cursor positions next to tables and rules (typing landed in the next code block, ↩ created an empty code block) are gone.
- Fixed: Pasting a table or formula into the middle of a paragraph splits it at the cursor; a selection is replaced.
- Fixed: Copying a selection that starts or ends inside a table takes the affected rows completely (with header row) and no empty code block.
- Desktop app: Electron 44.9.0.

## 1.3.1 (14)

- Improved: Dragging a left image handle keeps the right edge in place; freely placed images move accordingly.
- Changed: Tables now have a single round resize handle off the bottom-right corner; the corner follows the mouse and no longer competes with the column borders (⇧ = width only).
- Fixed: Pinch zoom keeps the line under the pointer in place even when the text rewraps.
- Fixed: Resize handles, insert line and formula cursor showed through context menus.

## 1.3.1 (13)

- New: Resize images with the mouse – four corner handles on a selected image, proportions kept, size shown while dragging; double-click a handle for the original size.
- New: Resize a whole table (extended formatting) – handle on the right scales all columns, the corner handle also the row heights.
- New: Trackpad pinch zoom (editor and page view), smooth between 50 and 200 %.
- Improved: A text selection now visibly includes the formulas and images inside it.

## 1.3.1 (12)

- Fixed: ⌫ in the empty line below a block formula deleted the formula as well – now it removes only the line and puts the cursor behind the formula (a second ⌫ deletes it). The same applies to images on their own line.
- Fixed: ⌘Z after ↩ behind a formula lost the cursor – it is back behind the formula.
- Fixed: Double cursor line next to images.
- ↩ behind an image creates an empty line that is not saved if left empty (as with formulas).

## 1.3.1 (11)

- New: Moving the cursor with → or ↓ onto a block formula or an image on its own line shows a cursor at the object's right edge; ↩ or typing starts a new paragraph below it, ⌫ deletes the formula. Clicking to the right of a block formula does the same.
- Improved: Wider hover zone for the “＋ Paragraph” line between objects.

## 1.3.1 (10)

- New: A paragraph can be inserted between two objects that follow each other directly (tables, code blocks, callouts, lists, formulas, images): hover over the seam and click “＋ Paragraph”, or press ↓/↑ in the last/first line of the object. Left empty, it is not saved.

## 1.3.1 (9)

- Improved: Clicking the left or right edge of an inline formula places the cursor before or after it instead of opening the formula editor – useful between two formulas.

## 1.3.1 (8)

- Fixed: Typing anywhere in a document with formulas (e.g. ↩ at the end) broke the layout of the formulas – the editor's clean-up of stray style wrappers also removed parts of the typeset formula.

## 1.3.1 (7)

- Changed: Formulas are typeset with KaTeX 0.19.0 (included, works offline) – identical on every system and in the PDF, finer spacing, far more LaTeX commands, chemical formulas with \ce and \pu (mhchem). The formula field names the error (e.g. a missing brace).

## 1.3.1 (6)

- Fixed: `$…$` or `$$…$$` typed around a formula in the formula field showed up as dollar signs – they are now left out. The paragraph style "Formula" uses the formula text of formulas already in the paragraph.
- Desktop app built with Electron 44.8.0.

## 1.3.1 (5)

- New: Formulas in LaTeX notation – `$…$` in the text, `$$…$$` or a ```math block on a line of their own (as on GitHub/Obsidian). Typeset by the browser itself (MathML), in the editor, page view and print. Enter by typing, with the ∑ button, right-click › "Insert formula …" or the paragraph style "Formula"; click a formula to edit it with a live result. No extra library.
- New: Typing a number with several digits at the start of a paragraph (e.g. `100. ` or `12) `) starts a numbered list at that number – before, only `1. ` worked.

## 1.3.1 (4)

- New: Image context menu › "Replace image …" – picks an image file and puts it in place of the old one, keeping about the same area (only the proportions change), position, alignment and description. Embedded stays embedded; a linked image gets the new file in the same folder (desktop app).

## 1.3.1 (3)

- Fixed: The bottom edge of a split table was drawn twice as thick (extra closing line on top of the table border) – now only where the table has no border there.
- Changed: The continuation arrow is drawn in one stroke, in the width and colour of the table border.
- Fixed: A fine white line between a header cell whose text runs into the next cell and its neighbour (editor, page view and print).

## 1.3.1 (2)

- Changed: The arrow under a split table now runs across the full table width – easier to see.

## 1.3.1 (1)

- Fixed: At a page-view zoom other than 100 % the closing line and arrow of a split table sat a little below the table. They are now attached to the table itself, so they stay in place at any zoom and in print.

## 1.3.1 (0)

- Release of everything since 1.3.0 – all tests of 1.3.0 (107) passed. Highlights: free placement of tables and images (drag, anchor ⚓, cross handle, Esc to cancel), "Like a book" with facing-page table splits and "Start on a left page", page-view switches that change the document, placeholders ({page}, {date} …) in the text, Finder-style selection (⌘/⇧), build notifications on Mac and iPhone.

## 1.3.0 (107)

- Changed: ⇧-click on a table handle (or an image) now selects all tables (images) from the last one clicked up to this one, as in the Finder; ⌘-click still adds or removes a single one.

## 1.3.0 (106)

- New: The placeholder buttons in Page setup insert the English forms ({page}, {pages}, {title}, {date}, {today}) when the interface is English. Both forms work everywhere (header, footer, document text). English default footer and hints use the English forms.

## 1.3.0 (105)

- Fixed: In two-column sections the table handle (top left) of a table in the right column could not be reached – it jumped to the table in the left column on the way.

## 1.3.0 (104)

- Changed: The "Like a book" and "Keep tables together" switches in page view now change the document directly – the same setting as in Page setup › Options; the document is marked as changed. (Before they were only temporary.)

## 1.3.0 (103)

- New: Page view has a "Keep tables together" switch next to "Like a book" – mirrored from Page setup › Options, temporary in the preview and reset from the document each time the preview opens; print and PDF follow the preview.

## 1.3.0 (102)

- Fixed: ⌘/⇧-click on the cross handle adds the table or image to the selection (it replaced the selection before).
- Fixed: After Esc while dragging, the object stays selected.
- Fixed: A freely placed table inside a section with its own font size (e.g. 7.5 pt) lost that size in page view and print.

## 1.3.0 (101)

- New: A click on the cross handle of a table or image selects it and shows its anchor ⚓.
- Fixed: Esc while dragging a table that had not been placed freely before left it hanging over the text (also after a later anchor drag) – it now returns to its place.

## 1.3.0 (100)

- Fixed: Esc while dragging the anchor ⚓ (or a table/contents by its handle) now cancels the drag – everything stays where it was. Before, Esc only cleared the table selection and the drag went on; the table could end up in a broken state and vanish from the page view.

## 1.3.0 (99)

- New: Header/footer placeholders ({seite}, {seiten}, {titel}, {datum}, {heute}) also work in the document text – page view, print and PDF show the current value; {seite} is the page the text is on. Not inside code.

## 1.3.0 (98)

- New: "Like a book" is a document property (Page setup › Options, key `buch`; absent = on). The switch in page view is temporary and is reset from the document each time the preview opens; print and PDF follow the preview.
- New: In book mode tables only split onto the facing page – a table that would continue after a page turn moves (with its heading) to the next left page; tables longer than a spread keep splitting. Also in two-column sections.
- New: Right-click a page break › "Start on a left page" – in book mode a blank page is inserted before it when needed.
- Fixed: The page view ignored the "Like a book" setting when laying out pages (code comment swallowed a line).

## 1.3.0 (97)

- New: Tables and images show a cross handle at the top right on hover – drag it to place the object freely; held at the top, the blue landing line stays near the pointer.
- New: If the landing line is outside the window while dragging, a note at the window edge shows before which paragraph the object will land.
- Fixed: A plain click on an image could be treated as the end of a drag (code comment swallowed a line).

## 1.3.0 (96)

- Fixed: Dragging an object only sideways no longer moves it into the gap above (the blue line jumped up); the line now sits at the top of the gap where the object will land.
- Changed: While ⌥ is held during a drag, the pointer and the anchor show a “+” (copy).
- Fixed (build script): the iPhone push for an aborted build (Ctrl-C) was not sent.

## 1.3.0 (95)

- New (build script): `update_electron.sh` reports the end of a run as a macOS notification and as a push message via ntfy (topic configurable, `--no-notify` to switch off). The app itself is unchanged.

## 1.3.0 (94)

- Fixed: The anchor ⚓ jumped after dragging an object above the window edge, after moving a table and after an ⌥-copy (the browser scrolled during the layout and the measurements slipped).
- Fixed: After a tab switch or reopening, a moved object sometimes landed elsewhere or disappeared from view – its position is now stored so that the same gap results.
- Fixed: After dropping, the view keeps the object where you let go instead of jumping.
- Fixed: Page view/print: a positioned image keeps its horizontal position relative to the margins (it was shifted when the page is narrower than the editor); images with a width in % keep their proportion.

## 1.3.0 (93)

- Changed: A positioned image or table now always sits between two paragraphs (tables, lists) – room is made there, the text around stays unchanged. The old floating placeholder inside a paragraph caused jumps with several objects, tables and note boxes. While dragging, a blue line shows the gap where the object will land; several objects in one gap stand one below the other and never push each other away. Existing positions snap to the nearest gap.
- Changed: At the old position the dashed frame turns solid instead of showing an extra guide line at the left margin.
- Fixed: Page view/print put a positioned object at the end of the document instead of at its place.
- Fixed: Dragging a table no longer makes the view jump (browser scroll anchoring) and the table keeps its width when positioned.
- Fixed: Dragging a column border live again where the header text overflows into empty cells (the border only moved on release).

## 1.3.0 (92)

- Changed: While dragging, an image or table glides over the text; the text makes way only when you let go (no more flickering, tables are no longer pushed along, smooth scrolling at the window edge).
- Changed: The symbol for embedded images is now a document with a picture (the old one looked like the anchor ⚓).
- Changed: Column guides use the table above (or below, if there is none above).
- Changed: Images show the move cursor when free positioning is possible.
- Fixed: ⌥-copy via the anchor puts the copy at the new place in the text; the anchor is updated after ⌘Z and while dragging.
- Fixed: After “Undo” in the “no longer standard Markdown” notice, the notice appears again next time.
- Fixed: Page view/print: a positioned object whose place could not be determined now stays next to its anchor instead of moving to the end of the document.

## 1.3.0 (91)

- Changed: Clearer moving – drag the object itself to place it freely, drag the anchor ⚓ to attach it to another place in the text (blue insertion line). The anchor appears for every selected image or table; a freely placed object stays where it is on the page when its anchor moves. The image and table symbols no longer move anything (click selects, right-click opens the menu); the table symbol now shows a small table instead of the move arrows.

## 1.3.0 (90)

- New: Tab context menu has “Open …”.
- Changed: Guides for dragging objects look like the guides for column dragging; column guides only show the nearest table of the same kind (same two-column section or outside of one) instead of all tables.
- Changed: The table handle shows the move cursor.
- Fixed: Moving an image or table into a standard Markdown document now shows the “no longer standard Markdown” notice.
- Fixed: Dragging an object to the window edge scrolls on smoothly (no more flickering); the anchor shows whenever a positioned object is selected or the cursor is in a positioned table.
- Fixed: Row/column selection arrows work on a positioned table; undo/redo after moving a table no longer jumps to the top of the document.
- Fixed: Copy/paste of a positioned image puts it at the cursor; images with a width in % keep their size when positioned.
- Electron 44.7.1 → 44.7.2.

## 1.3.0 (89)

- New: Images and tables can be positioned freely – drag an image by itself, a table by the strip to its right or below it. The object stays anchored to its place in the text, the text makes way above and below. Snapping with guides at the left/right margin, the page centre and the old position (shown as a dashed frame); snapped positions hold until you pull with a jerk, vertically it sticks to its height until pulled. Right-click › Reset position. Page view and print show the same layout. Stored as `data-pos="…"` on the image and `<!-- position: … -->` above the table.

## 1.3.0 (88)

- Fixed: Right-click on a word selects it (as usual on macOS); right-click on an empty spot after the end of a sentence now also shows Cut, Copy, Paste.
- Fixed: “Cut” in the right-click menu (and in the spelling menu) did nothing – it now cuts, without leaving a double space.

## 1.3.0 (87)

- Fixed: Changing the font size (or font) in Page setup no longer jumps – the same text stays in view, also on undo/redo.
- Changed: The view now holds its place on every layout change – margins, font, font size, window size, showing/hiding sidebars, images loading, content growing above.
- Changed: Right-click in the text or on an empty spot (e.g. after the end of a sentence) shows Cut, Copy, Paste plus the page menu (Page setup, Page view, …). Tables, links and images keep their own menus.

## 1.3.0 (86)

- Changed: For MiniMark documents the editor sheet uses the page's left/right margins – with different margins the text sits where it will on paper, and the dashed title page frame matches the sheet (it stuck out on the right before).
- Fixed: Changing the margins keeps the same text in view, also while typing in Page setup.
- Fixed: Redo (⇧⌘Z) of a Page setup change no longer jumps to the start of the document – cursor and view stay where they were.
- Fixed: Display-only marks of the title page and page areas no longer count as changes for undo.

## 1.3.0 (85)

- Changed: Desktop app built with Electron 44.7.1 (was 44.7.0).

## 1.3.0 (84)

- Fixed: Undo of a change made in Page setup (or any change without a remembered cursor place) no longer jumps to the start of the document – the view stays and the cursor goes to the visible place.
- Fixed: Changing the page margins keeps the same place of the document in view (the editor's text width follows the margins).
- Fixed: Switching “Like a book” on and off keeps the same page in place, also when toggled repeatedly.
- Fixed: Coming back to a tab with page view restores its scroll position more reliably.

## 1.3.0 (83)

- Fixed: After switching tabs, undo (⌘Z) jumped to the start of the document – each tab now keeps its editor content exactly (instead of rebuilding it from the text), so undo finds the right place; undoing a change of the document properties (Page setup) no longer moves the view to the top.
- Fixed: Display-only adjustments (header cell width, overflow marks) no longer create extra undo steps – one ⌘Z per change, also for Page setup.
- Fixed: Columns of tables with a merged header (e.g. in two-column sections) can be selected again; deleting such a column keeps the merged header correct and is undone with one ⌘Z.
- Changed: A row/column selection is kept when switching tabs and back.
- Changed: Switching “Like a book” in the page view keeps the same place in view.

## 1.3.0 (82)

- Fixed: Print and PDF with the page view zoomed: the first page of a two-column section stayed empty (measurements were taken at the zoom level).
- Changed: In the editor, tables in two-column sections stay whole in one column (a split without header looked wrong); the page view splits them properly.
- Changed: Short text after a two-column section (e.g. the red transponder codes) is no longer left alone on a page – the last tables move along; balancing the last page no longer splits extra tables.
- Fixed: Display-only changes (table header overflow, light/dark marks) no longer create extra undo steps – deleting a column is undone with one ⌘Z.
- Fixed: Desktop app – after switching tabs, undo or leaving the page view the document could jump to the top a moment later; such jumps are now taken back.
- Fixed: Coming back to a tab with page view restores the page view's scroll position.

## 1.3.0 (81)

- Changed: Two-column sections in the page view, print and PDF are now laid out by MiniMark itself instead of the browser's column flow: no duplicated content or empty pages, no header row left alone at the bottom of a column, at least two rows per part, headings kept with what follows, last page of a section balanced, faster.
- Fixed: The bottom/top lines and arrows of split tables are placed at the rows (were sometimes below or inside the table).
- Fixed: Undo after typing put the cursor on another word; undo after deleting a column scrolled to the end of the document.
- Fixed: Switching tabs and back no longer scrolls to a cursor outside the view – the cursor moves to the visible place.
- Changed: The page view of a tab is kept while switching tabs – no rebuild when coming back, same scroll position.
- Changed: Changes in Page setup keep the page view at the same place in the document.
- Changed: Column “×” appears only on a selected column (in the strip above the table); a dashed frame shows which table “+”/“×” belong to.

## 1.3.0 (80)

- Fixed: Tables with a merged header cell showed a narrow extra column on the right (header) and rows ending before the frame – mostly in two-column sections.
- Fixed: Split tables now also have a bottom line at the cut-off part (page view, print, PDF).
- Fixed: A page break or blank page inserted inside a coloured part keeps its background (and header/footer) – new breaks take over the settings of the break before.
- Fixed: Undo/redo puts the cursor at the changed place and no longer scrolls the view away.
- New: ⌘-click left of rows / above columns adds or removes single rows/columns from the selection.
- New: Each tab keeps its scroll position; the page view belongs to the tab it was opened in (switching tabs closes it, coming back reopens it).
- Fixed: Leaving the page view without scrolling returns exactly to the previous position and cursor.
- Fixed: The page view no longer flickers while it is built for the first time.
- Changed: English blank page text “This page is intentionally left blank”.

## 1.3.0 (79)

- Changed: Update notice (German) now reads “MiniMark … ist verfügbar”.

## 1.3.0 (78)

- Fixed: Tables flowing into the second column of a two-column section – the repeated header no longer appears twice and columns are no longer cut off after one row (split points are now fixed page by page); table rows are never split in the middle.
- Fixed: Blank page after a break with its own background (or header/footer) – the following pages keep that background instead of losing it.
- Fixed: Backspace/Delete next to a blank page removed both breaks and joined the paragraphs; now exactly one break is removed. Right-click on a break: “Delete page break” / “Delete blank page”.
- Fixed: Undo (⌘Z) no longer gets lost when switching to another tab and back.
- Fixed: Template protection – the “Standard” button in Page setup no longer removes the template mark, and saving in source view also asks before overwriting a template.

## 1.3.0 (77)

- Changed: Extended formatting is now on by default (Settings › General); the notice “no longer standard Markdown” warns before a document leaves plain Markdown.
- New: Own text for blank pages – Page setup › Page › “Blank page” (document property `leerseite`); empty = automatic by document language.
- New: The table of contents updates itself when page breaks or blank pages are inserted or deleted.

## 1.3.0 (76)

- Changed: Blank pages – only clearly German documents get the German note; all other languages (French, Spanish …) get “This page is intentionally left blank”.

## 1.3.0 (75)

- Changed: The page break button opens a menu – “Page break” or “Blank page” (two breaks in a row); desktop app: Format menu › Page Break / Blank Page.
- New: A spinner shows while the page view is being recalculated.

## 1.3.0 (74)

- New: Blank pages for book-style checklists – two page breaks in a row (⌘↩ twice) create a page with “This page is intentionally left blank” (German documents: “Diese Seite wurde absichtlich leer gelassen”), header and footer stay. The editor shows a dashed box between the two breaks.

## 1.3.0 (73)

- New: Split tables repeat their header row at the top of the continued part (next page or second column), with “(continued)” in italics after the header text – page view, print and PDF.

## 1.3.0 (72)

- Changed: Split tables – the marks are now bold black arrows “→”: bottom right of the cut-off part and top left of the continued part (instead of the grey text “continued”).
- Fixed: The continued part of a split table had no line above its first row.

## 1.3.0 (71)

- Changed: The mark below a cut-off table part is now an arrow “→” instead of a triangle.

## 1.3.0 (70)

- New: Split tables are marked in the page view, print and PDF – a small arrow ▶ at the bottom right of the cut-off part and “continued” (German: “Fortsetzung”) above the continued part, both for the next page and for the second column of a two-column section. The marks do not change the layout.

## 1.3.0 (69)

- Fixed: Undo (⌘Z) after changing the size of tables selected by their handle now really goes back; selection frames never come back with undo.
- Fixed: The red “×” to delete a table row or column appears again when hovering – for rows at the far left, for columns a little higher above the table, outside the zone where a click selects. On a selected row/column it deletes all selected ones.
- Changed: “Do not split tables across pages” also applies to two-column sections: when it is off, long tables flow on into the second column (editor and page view); when it is on, each table stays in one column.

## 1.3.0 (68)

- Fixed: Tables selected by their handle (also several with ⌘): the size menu now preselects “Section” and makes them one section; font, colour etc. in “Text” mode apply to their cells. Before, an empty line appeared above the first table.
- Fixed: Blue selection frames that stayed on tables after a change are removed by the next click elsewhere.

## 1.3.0 (67)

- New: Size menu – “Size for Text | Section”: a font size for the selected paragraphs and tables as a whole (one setting, line spacing and table padding shrink too); desktop app: Format › Section Font Size.
- New: Whole table rows and columns as in Excel – click left of a row or above a column to select it (⇧ extends), ⌘C/⌘X/Delete; ⌘V overwrites selected rows/columns, otherwise inserts below/right, outside a table it creates a new table; also pastes into Excel/Numbers.
- Changed: The table edge “+” appears only right at a row/column border; the red “×” only on selected rows/columns (no accidental deletion).

## 1.3.0 (66)

- Fixed: Pasting a copied heading (or other paragraph content) over a fully selected heading or paragraph – e.g. selected by triple-click – now replaces it; before, the old line stayed or the following paragraph was glued to the pasted heading.

## 1.3.0 (65)

- New: Desktop app – Format menu › “Two Columns” (ticked inside a two-column section; available with extended formatting).

## 1.3.0 (64)

- Fixed: A merged header cell spanning the whole table no longer runs on one line and widens the table (it was treated like a long heading with empty cells beside it) – long headings in narrow two-column sections now wrap.

## 1.3.0 (63)

- New: AI keys – new type “Save in new tab”: works on the selection or the whole document and puts the result straight into a new tab (e.g. a translation key).
- Changed: “Result only, as a new document (new tab)” is now called “Save in new tab”.

## 1.3.0 (62)

- Changed: AI assistant – long documents (whole document, replace) are processed in parts of about 7000 characters, split at page breaks or between tables and sections, and put back together; one failed part is retried once. Prevents the cut-off translations.
- Changed: Stricter AI instructions: keep every HTML tag around text (e.g. font size on the title page), Markdown markers, line structure and table rows; never reformat numbers, dates, units or phone numbers.

## 1.3.0 (61)

- Changed: Page view – the close button is a plain cross like the close buttons of the sidebars (no circle).

## 1.3.0 (60)

- Changed: Page view – the close button now sits exactly below the help and settings buttons.

## 1.3.0 (59)

- New: AI assistant – “Result only, in a new tab”: the answer alone in a new tab; for the whole document with its settings and the headers/footers from the answer (e.g. an English version as a separate document).
- Changed: A typed task such as “Translate …”, “Correct …” or “Shorten …” for the whole document now replaces the document instead of adding the answer below it (that mixed original and translation).
- Changed: Clearer menu: “Ask again (new answer)” instead of “Regenerate”, “Copy the document and apply there” instead of “Apply in copy”.
- New: Warning when an answer was cut off, stopped, or clearly has fewer sections, tables and headings than the document.

## 1.3.0 (58)

- Fixed: The dashed frame of the title page stayed in place while the AI sidebar (or the contents sidebar) was resized; it now moves with the document.

## 1.3.0 (57)

- Changed: Page view – the “Edit” button is replaced by a round close button (“Close preview”), the size of the settings icon and lined up with the icon at the right of the tab bar.

## 1.3.0 (56)

- New: AI assistant, “Whole document”: headers, footers and the title are sent as a separate block and edited along with the text (e.g. translated); a result is only taken over when it keeps the same fields and placeholders. The rest of the document properties stays untouched.
- New: The table of contents updates itself after a translation (DeepL or AI), when table numbering changes, and when table numbering or table-of-contents options are changed in Page setup.

## 1.3.0 (55)

- Changed: Toolbar – without extended formatting the “Font” group is laid out in two rows like the other groups (bold … highlight above, code … link below).

## 1.3.0 (54)

- New: DeepL translation of the whole tab now also translates headers and footers (document, first pages, title page and those set at page breaks) and the document title; placeholders such as {seite} stay untouched.

## 1.3.0 (53)

- Fixed: Page view no longer jumps up and down when it is recalculated (e.g. while changing values in Page setup): the new pages are laid out out of sight and swapped in at the same position. Switching tabs in Page setup no longer triggers a recalculation.

## 1.3.0 (52)

- New: A new, empty document stays plain Markdown but is shown in 9 pt (with extended formatting on); the document properties with font size 9 pt are only created once a MiniMark extension is used. Page setup also suggests 9 pt for documents without properties.
- New: One-time notice per document when it stops being standard Markdown, with “Undo”; can be turned off in Settings › Extended formatting.

## 1.3.0 (51)

- Changed: Editing and page view each have their own zoom; both are remembered.
- Changed: “Defaults” in Page setup now sets the font size to 9 pt (proved better for checklists).

## 1.3.0 (50)

- New: Page view – right-click a page for the same menu as in the editor (Page setup …, Page view). “Page view” is ticked; unticking it returns to editing. In the editor the item is shown unticked.
- New: Page setup shows every change immediately in the editor or page view (live preview); Cancel/Esc restores the previous state, Apply saves.
- New: The Page setup dialog can be moved by its title bar.

## 1.3.0 (49)

- Fixed: Page view/print – with a margin of 0 the header and footer were cut off. Where there is a header or footer, the top or bottom margin is now at least 10 mm (with a logo, at least the logo height + 6 mm at the bottom); the left and right margins stay as set.

## 1.3.0 (48)

- Fixed: Page view/print – a table header no longer stays alone at the bottom of a page: short tables (up to half a page) are never split, and a long table keeps at least two rows with its header.

## 1.3.0 (47)

- New: A dashed outline the size of the table, image or table of contents moves with the pointer while dragging.
- New: The table of contents (and list of images) has a handle at the top left – drag to move, ⌥ to copy.
- New: Right-click the table of contents or its handle: Update, Dot leaders to the page number, Include numbered tables. The “Update” button inside the box is gone.
- Changed: Handles stay inside the visible area when the top of a table or list is scrolled out of view.

## 1.3.0 (46)

- New: DeepL uses its quality-optimised translation where available.
- New: “Context” field in the translate menu – background information for DeepL (e.g. “aviation checklist”), not translated itself.
- New: “Glossary of technical terms …” – fixed translations per language pair (e.g. Gashebel = Throttle), created at DeepL automatically and used for every translation into that language.

## 1.3.0 (45)

- Fixed: “Whole document” no longer sends embedded image data to the AI – images go as placeholders and are restored in the answer (previously the 30,000-character limit was used up by image data, so the AI saw only the title).
- Fixed: The document properties (front matter) are no longer sent with “Whole document” and stay unchanged (previously a translation also translated the property names).
- Changed: With Claude/OpenAI, documents up to 150,000 characters are sent in full; Claude answers up to 32,000 tokens.

## 1.3.0 (44)

- New: When the AI assistant returns no text, the chat shows the AI's own reason (error message such as a low credit balance, “declined”, “answer too long”) instead of only “no text”.
- Changed: Claude answers may now be up to 16,000 tokens long (was 4,096) – enough to translate a whole document.

## 1.3.0 (43)

- Fixed: Clicking (or right-clicking) the empty area beside or below tables no longer changes how a table with overflowing text looks; a row only unfolds when you click into it or move into it with the keyboard.

## 1.3.0 (42)

- Changed: The document properties box keeps its normal text size (no longer enlarged with the paper).

## 1.3.0 (41)

- Changed: MiniMark documents are shown at the usual width again (up to 860 px), scaled from the paper so line breaks, indents and alignment still match page view.

## 1.3.0 (40)

- Fixed: MiniMark documents are shown at paper width even while the extended formatting tools are hidden (the width no longer jumps when the tools are shown).

## 1.3.0 (39)

- Changed: Table handle and image symbol look alike (white box, blue symbol) and both sit on the top-left corner; the table's “+”/“×” edge buttons no longer appear in that corner (the “+” for the first column/row moves slightly inwards).

## 1.3.0 (38)

- Fixed: Dragging a table within a two-column section now places it in the column it is dropped in (also onto the empty area below a column); the column break is adjusted so the other tables stay where they were.
- New: Right-clicking the table handle opens the table menu (the image symbol already opened the image menu).

## 1.3.0 (37)

- New: Drag a table by its handle or an image by its symbol to move it (⌥ when releasing: copy); a blue line shows the drop position.
- New: Selected tables and images can be copied/cut with ⌘C/⌘X and pasted with ⌘V – tables are inserted as their own block with all settings.
- Changed: The image symbol (embedded/linked/web) now sits at the top left of the image, like the table handle; click selects the image.

## 1.3.0 (36)

- New: “Right column starts here” (right-click a table or paragraph in a two-column section) – column break.
- New: Two-column sections show a dashed frame and centre line on hover (screen only).

## 1.3.0 (35)

- New: Page view opens at the place shown in the editor (the reverse direction since 1.3.0 (33)); both directions now also track table rows and list items.

## 1.3.0 (34)

- Changed: In MiniMark documents the editor's text width is the paper's text width (format minus margins, real size) – indents and alignment look the same as in page view.
- New: Borderless tables show a dashed grid on hover (screen only).
- Reverted: Tab in borderless tables moves to the next cell again (the tab-stop behaviour of 1.3.0 (33) is removed).

## 1.3.0 (33)

- New: In borderless tables Tab moves text into the empty cell to the right (⇧Tab at the start of a cell: to the left) – like tab stops.
- New: Leaving page view (“Edit”) shows the same place in the editor.
- Fixed: When an edited HTML table is saved as a Markdown table, column alignment taken from the cells (e.g. right-aligned values) is kept.

## 1.3.0 (32)

- New: Styles – “Style” button in the Paragraph group: character and paragraph styles stored in the document, suggestions, “New style from selection …”, “Manage styles …” (redefining a style updates every place using it).
- Changed: Page setup has three tabs – Page (paper with four margin fields and a preview, font, date), Header and footer (Document / Title page / This page, background, logo), Options (grouped).
- Changed: Toolbar – alignment moved to the Paragraph group; horizontal rule, page break and spacing moved to the Insert group.

## 1.3.0 (31)

- New: “Save as standard Markdown …” in the File menu – a copy without MiniMark extensions for other programs.
- New: Merge cells – right-click a cell: “Merge with the cell to the right” / “Unmerge cells” (saved as HTML `colspan`).
- New: “Spacing” button (Paragraph group) – empty space without text; right-click to set ½, 1, 2 or 3 lines or remove.
- New: Copy with formatting – Word, Pages and Mail receive fonts, sizes, colours, backgrounds and table borders.
- New: Text view dims formatting HTML tags, comments and embedded image data.
- New: Page view “Like a book” – first page alone, then pairs 2|3, 4|5 …
- Fixed: Page view – clicking a table-of-contents entry no longer leaves an orange focus ring; the target is briefly highlighted.
- Fixed: Centring or right-aligning a selection now also aligns bullet and numbered lists in it.

## 1.3.0 (30)

- Changed: Numbering buttons now read “1.1 - 1.n” and “1 - n”.

## 1.3.0 (29)

- Changed: The numbering buttons in the table menu read “1.1–1.n” (table and row number) and “1–n” (rows only) instead of “3.1” and “1, 2, 3”.

## 1.3.0 (28)

- New: Empty lines in the middle of a document are kept as spacer lines (saved as a line `<br>`); previously they disappeared on saving.
- New: Multiple selection – ⌘/⇧-click further table handles or images; right-click changes the settings of all selected tables (e.g. numbering, borders, compact rows) or images at once; alignment and Delete apply to all.

## 1.3.0 (27)

- New: Select a whole table (handle at the top left) or an image (click) – ↩ inserts an empty line above it, Delete removes it, Alignment applies to the whole table or image, Esc ends the selection.

## 1.3.0 (26)

- New: Zoom works in page view; with enough room two pages are shown side by side.
- Changed: Row numbers in numbered tables are larger, left-aligned in a narrower column, and in compact tables on the same line as the text.

## 1.3.0 (25)

- New: The back/forward buttons also work in page view – after clicking a table of contents entry they return to where you were.

## 1.3.0 (24)

- New: The title page has its own header and footer (e.g. the publisher in the footer, on one line with the logo).
- New: In the editor the title page looks as in page view – content centred at page height, a dashed page frame with header, footer and logo; “Two columns” is greyed out there.
- New: Right-click beside the page opens a menu with Page setup and Page view.
- New: Numbered tables appear in the table of contents below their heading (Page setup, on by default, can be switched off); the editor shows “#” as a placeholder for page numbers.
- New: Page setup has a choice at the top – Document, Title page or Page; “Page” gives the pages up to the next page break their own header, footer and background (like sections in Word). Right-click beside the page preselects Page or Title page.
- New: Template documents – with “This document is a template” ticked, saving asks whether to save a new document (without the mark) or overwrite the template.
- New: Page setup and Settings each have a “Defaults” button.
- Changed: The File group is now a single button with the file menu (now also with Print and Page setup); the Font group is rearranged (font, size, colours on top, text styles below); the button “From here at the bottom of the title page” was removed (the title-page footer replaces it; existing marks still work).

## 1.3.0 (23)

- Fixed: The row-number column had a different width in every table (numbers 3.1, 3.2 …); it now has the same width everywhere, and in compact tables the numbers sit at the top like the text.
- New: The editor already shows the table of contents with dot leaders and without bullets when dot leaders are switched on.

## 1.3.0 (22)

- New: Document date in Page setup for the placeholder {datum}; new placeholder {heute} is always the day of printing (previously {datum} was always today).
- New: Font sizes 7.5, 8 and 8.5 pt in Page setup.
- New: “From here at the bottom of the title page” (Paragraph group, with the title page switched on) – what follows sits at the bottom edge of the title page; alignment (left/right) is kept on the title page.

## 1.3.0 (21)

- New (extended formatting): Two columns – selected paragraphs and tables side by side (button next to page break); tables are not split between the columns.
- New: Table options “Compact rows” and “Let text run into empty cells beside it” (right-click in a cell).
- New: Numbering “1.” – table number only, shown before the heading in the header row, rows without numbers.
- New: Page setup – font and font size for the whole document, a logo at the bottom of every page (left, centre or right) and dot leaders in the table of contents (on by default, can be switched off).
- Changed: A long heading in the header row now makes the table wide enough for it.

## 1.3.0 (20)

- New: Background colours white, three greys and black (“White to black”). Text without its own colour turns white on dark backgrounds, like “Automatic” in Word.
- New: A long heading in a table's header row runs across the empty header cells to its right instead of wrapping; the dividing lines underneath are hidden.
- Changed: The table right-click menu is shorter – borders, lines and numbering are rows of symbols (one click, current choice highlighted).
- Changed: All right-click menus (tab, link, image, spelling, AI keys) now show symbols in the same style.

## 1.3.0 (19)

- New: Guide lines while dragging a column width – column borders of the other tables are shown and the column snaps onto them (⌥ = no snapping), as in Word.
- New: “Column widths as in the table above” in the table right-click menu.

## 1.3.0 (18)

- Fixed: A table background reached beyond the table (e.g. after widening a column by dragging); it now matches the table exactly.

## 1.3.0 (17)

- New: ⌘↩ / Ctrl+Enter in a table cell inserts a new row below the current one (shown in the table menu).

## 1.3.0 (16)

- New: Title page – the content up to the first page break is centred on a page of its own, without header and footer (Page setup).
- New: Keep tables on one page – per table (right-click) or for the whole document (Page setup). Otherwise tables are now split across pages as in Word (previously they were never split in page view).
- New: Restart table numbering at 1 – per table (right-click) or after every page break (Page setup).

## 1.3.0 (15)

- New (extended formatting): Table borders as in Word – every cell, outer border and header row, outer border only, no borders.
- New: Black or black dashed table lines, full-width tables and alternating row shading (colour selectable under Background › Stripes; the header row is excluded).
- Changed: Framed tables keep the header background; the number column has no background there.

## 1.3.0 (14)

- New (extended formatting): Column width and row height can be set by dragging the cell edge; double-click resets. Such tables are saved as HTML tables.
- New: “No borders” in the table right-click menu. It now keeps the header row as a header (previously it became the first row, which broke the numbering).
- Changed: The row icons at the left table edge sit closer together and closer to the table; insert/delete items were removed from the right-click menu (the edge icons do this).

## 1.3.0 (13)

- New: Edge icons on tables – “+” at the top or left edge inserts a column or row at that spot, “×” deletes one (for everyone).
- New (extended formatting): Right-click in a table cell for rows/columns, background and numbering.
- New: Background colours for cells, rows, columns and whole tables. Tables with colours are saved as HTML tables, without colours as Markdown tables again.
- New: HTML tables from files can be edited directly (if simple); unchanged ones are saved exactly as before.
- New: Table numbering per table (“3.1, 3.2 …” or “1, 2, 3 …”), computed and shown in an extra column; default is off. The document-wide “table numbers” field is gone.

## 1.3.0 (12)

- New: The notice for documents with extended formatting offers “Show for this document” – the tools appear only in this tab while it is open; “Hide” takes them away again. “Always show” turns the setting on as before.

## 1.3.0 (11)

- Fixed: The “Extended formatting” switch in the settings had no effect on MiniMark documents. It now decides alone for all documents and takes effect immediately while switching in the settings window (Cancel undoes it).

## 1.3.0 (10)

- Changed: The extended formatting buttons (font, size, colours, clear formatting) are now part of the “Font” group; the “Design” and “Page” groups are gone – page setup and Save as PDF are in “File”, page break in “Paragraph”, page view in “View”.
- New: Page break with ⌘↩ / Ctrl+Enter, as in Word; in the middle of a paragraph it splits it.
- New: “Save as PDF …” in the File menu.
- Changed: Font sizes in points (8–72); the box shows the size at the cursor.
- Improved: Page view updates by itself after changes (e.g. page setup) and keeps its scroll position; unusable toolbar buttons are greyed out there.
- Fixed: Undo after switching the language brought back page-break labels and document properties in the old language.

## 1.3.0 (9)

- New (extended formatting): “Page” group with page setup (format, orientation, margin, header and footer with left/centre/right fields and placeholders for page, total pages, title and date), page break, page view and – in the desktop app – “Save as PDF”.
- New: Page colours per range between page breaks (“Background › Page”), printed up to the edge of the paper.
- New: Page view shows the document in pages as printed, including page numbers in the table of contents. Printing a MiniMark document uses these pages.
- Pages are laid out with Paged.js 0.4.3 (MIT), included in the app – nothing is loaded from the internet.

## 1.3.0 (8)

- New (extended formatting): “Design” group in the toolbar with font, font size, text colour, background and “Clear formatting”.
- Font and size apply to the selection, or without a selection to what you type next.
- Background can be set for selected text, for a section (coloured box) or for the whole document; soft (semi-transparent) and strong (opaque, print-friendly) colours. Text on strong colours stays dark, also in dark mode.
- “Clear formatting” removes only font, size and colours – bold, italic and links stay.
- Document properties have a new field “Background”.

## 1.3.0 (7)

- New: “Document properties” of MiniMark documents show fixed fields (title, page, margin, header, footer, table numbers) instead of a list; other entries are read-only, everything can still be edited as text.
- Fixed: Changing a table cell no longer rewrites the whole table in standard spacing – unchanged rows (including the `|---|` line) keep their original form.
- Fixed: Indenting or aligning a paragraph selected by triple-click no longer takes the following heading along.
- Fixed: Copying whole paragraphs from an aligned or indented section now takes the formatting along.
- Fixed: Translating a selection that reaches into or out of an indented section with DeepL no longer indents it one step further.
- Fixed: The label “Page break” was printed.

## 1.3.0 (6)

- New (extended formatting): Tables can be indented – the indent buttons work with the cursor in a table and move the whole table.

## 1.3.0 (5)

- Fixed: After centring a wrapped image, choosing left or right again (also with the cursor still in the text below) puts the image back at the margin with text wrap, instead of aligning only the text.

## 1.3.0 (4)

- Fixed: In a paragraph with a wrapped image, the alignment button now moves the image (left/right margin, text flows on the other side) instead of aligning the text; “Center” puts the image in the middle on its own line and turns the wrap off.

## 1.3.0 (3)

- Changed: Images have a single “Text wrap” tick in their right-click menu. The side follows the image’s position (alignment button): text flows to the right of an image on the left and to the left of an image on the right; not available for a centred image.

## 1.3.0 (2)

- Changed: The indent buttons moved to the “Lists” group (as in Word); in lists they work even without extended formatting.
- Changed: Images – their position (left, centre, right) is set with the alignment button for the paragraph; the image's right-click menu now only offers text wrap (image left or right with text beside it, or no wrap).

## 1.3.0 (1)

- New (extended formatting, switch on): paragraph alignment – the alignment button now also works outside tables (left, centre, right, justified) for the paragraph at the cursor or the selected paragraphs.
- New (extended formatting): buttons to decrease and increase the indent; in lists they move items one level up or down.
- New (extended formatting): right-click an image to place it left or right (text flows around), centred or without alignment.
- Project: npm no longer warns about the install script of electron-winstaller (not needed for MiniMark’s Windows installer; now explicitly declined in electron/package.json).

## 1.3.0 (0)

Start of “extended formatting” – formatting beyond standard Markdown, stored as HTML in the normal .md file. This first step is about displaying and keeping it; the tools follow in the next versions.

- New: The header of a file (lines between `---` at the very start) appears as a box “Document properties”; it can be expanded and edited as text.
- New: Coloured or differently set parts of a sentence (`<span style="…">`), aligned, indented or shaded sections (`<div align="…">` / `<div style="…">`) and images with `align="left/right"` are displayed formatted instead of as source code, and can be edited like normal text.
- New: Other complete HTML blocks (e.g. tables with coloured cells, page breaks) are displayed rendered; double-click opens the HTML for editing.
- New: Settings › General › “Extended formatting” (off by default) and a notice above documents that use it. Files with extended formatting are always displayed and saved completely, whatever the switch says.
- Changed: The AI assistant is told to keep such HTML formatting unchanged.
- Project: doku/Erweiterungen.md (plan and decisions) and doku/Erweiterungen_Test.md (test file for other programs).
- Changed: Desktop app built with Electron 44.7.0 (was 44.5.1).

## 1.2.9 (38)

- Changed: Renaming a tab to a name without extension keeps the previous extension; if the old name had none either, .md is added – or .txt in the text view.

## 1.2.9 (37)

- New: “Rename” in the tab menu (right-click a tab). The name is edited right in the tab; the tab is then detached from its file and counts as unsaved, so “Save” asks where to save and the previous file is not overwritten.

## 1.2.9 (36)

- Changed: The DeepL target languages now come from DeepL’s new language list (v3), which lists every variant (e.g. English US/UK, Portuguese Brazil/Portugal) separately. If it is not reachable, the old list is used as before.
- Changed: Language names in the DeepL menu look the same on every system, e.g. “English (United States)” instead of “American English” on the Mac.

## 1.2.9 (35)

- Fixed: The DeepL menu lists all target languages again (e.g. English UK/US). The list from DeepL is now merged with MiniMark’s built-in list, because DeepL’s answer does not always contain every variant.

## 1.2.9 (34)

- Changed (desktop app, macOS): MiniMark now registers the Markdown file type explicitly (net.daringfireball.markdown, also declared by the app itself), so it should appear under “Open With” and open on double-click.
- Improved (desktop app): Opening a file from the Finder brings a hidden or minimised MiniMark window to the front; a small start log (launch.log in the app's data folder) helps to find out why a file did not open.

## 1.2.9 (33)

- New (project): doku/Build.md – build steps and the command-line options of update_electron.sh and update_web.sh.

## 1.2.9 (32)

- Fixed: The outline sidebar's scroll bar no longer covers the thin dividing line next to it (its content was 1 px too wide); the same correction applies to the AI sidebar.

## 1.2.9 (31)

- Fixed: The button for showing/hiding the toolbar no longer keeps the focus after a click, so the system’s (e.g. orange) focus frame no longer appears around it; with the Tab key it shows the app’s own blue frame, like the other buttons.

## 1.2.9 (30)

- Fixed (Windows/Linux): When the page fills the whole width, its shadow no longer spills into the gap between the document area and the scroll bar.

## 1.2.9 (29)

- Changed: The outline sidebar now also shows a thin line where its resize handle is, like the AI sidebar.
- Fixed (Windows/Linux): The document's always-visible scroll bar now sits outside the rounded document area, with the same gap as the outline's scroll bar on the left, so the rounded corners stay visible.

## 1.2.9 (28)

- Changed (desktop app, macOS): Scrolling now bounces at the top and bottom edge, as in Chrome.

## 1.2.9 (27)

- New: “New chat” in the AI sidebar confirms with a short notice that a new chat was started.

## 1.2.9 (26)

- New: Right-clicking the pencil in the AI sidebar lists all 20 keys with their shortcut and whether they are shown (✓) or hidden; choosing one opens the key dialog for that key.
- Removed: the “+ Function” button in the AI sidebar – hidden keys are now shown again via this list.

## 1.2.9 (25)

- Changed: The fixed part of the system prompt now contains a clear language rule: the AI replies in the language of the text sent along, not that of the task, the interface or earlier messages (unless the task asks for another language).
- New: “Show request …” in the ▾ menu below an answer shows exactly what was sent to the AI (system prompt, task, text sent along).
- Improved (web version): “Test connection” for a local AI now says what blocks it – the server is not reachable, the browser blocks the answer (CORS, Chrome’s local network permission), or the server does not answer the browser’s preflight request needed for the API token.
- Fixed (web version): After clicking “Reload” for an update, the update notice could appear a second time.

## 1.2.9 (24)

- Changed: In a narrow sidebar the buttons “Insert table of contents” and “Close” always stay visible; the tabs “Contents” and “Images” are shortened instead (“CON…”, “IM…”, full name as tooltip). Minimum sidebar width 180 pixels.

## 1.2.9 (23)

- New: Show/hide the “Contents” sidebar with ⌃⌘S (Mac, as in Finder and Mail) or Ctrl+Shift+L (Windows/Linux). The button tooltips and the View menu name the shortcut.

## 1.2.9 (22)

- New: Ten more AI keys on ⇧⌘1 … ⇧⌘0 (20 slots in total). “+ Function” at the end of the keys shows a hidden slot in the key dialog; saving adds it to the sidebar.
- New: Keys can be hidden (right-click › Hide, or “Show in the AI sidebar” in the key dialog). Hidden keys keep their assignment but do not react to their shortcut.
- Changed: “Send right away” is now ⌥-click or ⌥ added to the shortcut (e.g. ⌥⌘2), because ⇧⌘ now belongs to the second group of keys.
- Changed: “New chat” has a speech-bubble icon.

## 1.2.9 (21)

- Fixed: Switching the language now also relabels the AI sidebar (keys, placeholder, welcome text, reference chip, buttons).
- New: “System prompt …” in the “Assign keys” dialog – edit the basic instruction to the AI for all tasks, with a “Default” button. The technical rules are always added by MiniMark.

## 1.2.9 (20)

- New: The download dialog shows for each platform how often MiniMark has been downloaded (completed downloads from the dialog, web version and desktop app, all versions together). Only the counts are stored on the server – no IP addresses, no cookies.

## 1.2.9 (19)

- Build (Mac): After building, update_electron.sh removes the build copies of the app (dist folder, mounted disk images) from macOS’s list of apps that open .md files and registers /Applications/MiniMark.app again. Stale copies could make double-clicking a .md file do nothing.

## 1.2.9 (18)

- Changed: Both back/forward buttons are always shown together; the one that cannot be used is greyed out. They no longer change position.

## 1.2.9 (17)

- Changed: The back/forward buttons show symbols (‹ ›) instead of text, both the same width, and fade to nearly transparent after 4 seconds; pointing at them shows them fully again.

## 1.2.9 (16)

- New: Next to “← Back” there is a “Forward →” button as soon as you can jump forward again. Both sit at the bottom right of the text area (no longer over the AI sidebar).
- Changed (Mac): Tooltips and manual name only ⌥⌘← / ⌥⌘→ for back/forward.

## 1.2.9 (15)

- Changed (Mac): The tooltip of the “Back” button names the current shortcuts – ⌘[ or ⌥⌘← back, ⌘] or ⌥⌘→ forward; on a German keyboard ⌘Ü or ⌥⌘← back and ⌥⌘→ forward (⌘+ is zoom). The View menu of the desktop app shows ⌥⌘← / ⌥⌘→, which work on every keyboard layout.

## 1.2.9 (14)

- Changed: The shadow between the document and the area beside it is clearly visible now (it was too faint).

## 1.2.9 (13)

- Changed: A light shadow between the document and the area beside it (also in the text view).

## 1.2.9 (12)

- Changed: In the light theme, the area to the left and right of the document is darker, so the document stands out more clearly. The dark theme is unchanged.

## 1.2.9 (11)

- Changed: The button that collapses/expands the toolbar has a new icon (a frame with a bar, like the sidebar buttons) and sits left of the AI assistant button; all buttons in the tab bar are vertically aligned with the tab labels.
- Changed: The text area is shown as a rounded card, with the sidebars in the background – a clearer transition between sidebars and text.
- Fixed: In the text view, the text column became too narrow when both sidebars were open.

## 1.2.9 (10)

- New: The AI assistant now lives in its own sidebar on the right instead of a window. Show/hide it with ⌘J, the AI button or the new button at the right of the tab bar; its width can be dragged and is remembered. Both sidebars can be open at the same time.
- New: Each tab has its own AI chat; switching tabs switches the chat, and answers are always applied to their own document.
- New: What is sent along is decided when you send – shown in a small chip above the input field (selection, paragraph, whole document, text around the cursor, no reference, or a follow-up). Click it to change; it follows your selection in the document. “Include another document” adds other open tabs as background information.
- New: The passage an answer refers to stays highlighted in yellow until it is applied. If it has changed in the meantime, MiniMark finds it again or asks before inserting at the cursor.
- Changed: Below each answer: one button for the main target and ▾ for other targets (replace, insert at cursor, insert below, apply in copy, regenerate, show changes), plus “Copy”. “New chat” replaces “Discard”.
- Changed: ⌘1–0 trigger the AI keys only while the AI input field has the focus; otherwise they switch tabs as usual.
- Changed: The area to the left and right of the document is darker, so the document width is visible (also in the text view).
- Fixed: With a content zoom other than 100 %, the current-line marker was placed at the wrong horizontal position.

## 1.2.9 (9)

- New: Zoom for the document content in the status bar (− 100 % +, 50–200 %; click the percentage for 100 %). ⌘+ / ⌘− / ⌘0 and the View menu now zoom only the content instead of the whole window. Remembered.
- New: The width of the sidebar can be changed by dragging its right edge; double-click resets it. Remembered.
- Changed: The sidebar button in the tab bar is aligned with the tab labels.
- Changed (Mac): On a German keyboard ⌘+ is zoom; “Forward after a jump” is ⌥⌘→ there (⌥⌘← / ⌥⌘→ work on all layouts).

## 1.2.9 (8)

- Fixed: “Reduce image file” silently did nothing when the reduced file would have been larger than the original (typical for screenshots with few colours, e.g. PNG). MiniMark keeps the original as before, but now says so.

## 1.2.9 (7)

- Changed: The mouse pointer over the symbol of a link without text is the same as over a link with text (hand only while ⌘/Ctrl is held).

## 1.2.9 (6)

- New: Right-clicking a link opens a menu with “Edit link …”, “Open link …” and “Remove link” – the same for links with and without text. Spell-check suggestions still take precedence on a marked word.
- New: The right-click menu of images has “Edit image …” (the dialog that also opens on double-click).
- Changed: Links without text (symbol) no longer have special behaviour: no double-click editing and no jump on a plain click – they behave like all other links.

## 1.2.9 (5)

- Changed: A section link without text (chain symbol) jumps to the section with a plain click, like the orange chain symbol after section links.

## 1.2.9 (4)

- Changed: Links without text to web or e-mail addresses are shown as a globe; local links and section links keep the chain symbol.

## 1.2.9 (3)

- Fixed: A plain click on the symbol of a link without text opened the link directly. Like all links, it now opens only with ⌘-click (Ctrl-click) and MiniMark's confirmation. A middle click on a link no longer opens it either.

## 1.2.9 (2)

- Fixed: Hovering over the symbol of a link without text showed a second, overlapping tooltip.

## 1.2.9 (1)

- New: Links without text (`[](url)`, common in converted web pages) are recognised and shown as a small link symbol (address on hover, ⌘-click opens, double-click edits). Previously they appeared as plain text. The file stays unchanged.
- Fixed: A link with an empty address (`[text]()`) lost its brackets when saving.

## 1.2.9 (0)

- New marketing version 1.2.9 – same content as 1.2.8 (21).

## 1.2.8 (21)

- Changed: One common image dialog replaces the three previous ones (insert image, image properties, embed all linked images). It shows what the image is now, offers only the actions “Embed”, “Link” and – for existing images – “Keep as is”, and the blue button says what will happen. Fields (target folder, base address, description, width, reduce file) appear only when needed. Double-click preselects “Keep as is”, new images “Embed”.
- Changed: “Link” always means: the image file lives in the target folder next to the .md (copied, downloaded or written from embedded data; never overwritten). A dragged file that is already in the folder of the .md is linked directly. The path field and “Choose …” are gone; the option “Web address” is gone.
- Changed: “Link all images locally” also writes embedded images as files.
- New: Dragging an image from a browser opens the image dialog (Embed or Link) instead of inserting the web address silently. If the image cannot be downloaded, it is inserted with its web address and a note.
- New: When an image is dragged in from a browser or Finder/Explorer, the desktop app comes to the front.

## 1.2.8 (20)

- Changed (server upload script): Rarely changing files (icons, libraries, the 6 built-in dictionaries – about 9 MB) are only uploaded when their content has changed. A file is skipped only if its checksum matches the last upload and the file on the server has exactly the same size; otherwise it is uploaded. Force a full upload with MM_ALL=1.

## 1.2.8 (19)

- Changed (server upload script): If the dictionary version on the server cannot be read, the log now shows the reason (lftp's error message or what was received).

## 1.2.8 (18)

- Fixed (server upload script): The additional dictionaries were uploaded again (~48 MB) when the version check on the server briefly failed. Now they are only uploaded if the server really has no or a different version; otherwise the step is skipped and checked again on the next run.

## 1.2.8 (17)

- New: Right-clicking an image opens a menu with “Embed” and “Link” (no dialog; uses the last target folder and base address).
- Changed: Image dialog for images with a full web address: new, preselected option “Web address” (keeps the image as it is). “Link” downloads such an image into the “Local target folder relative to the .md file” instead of asking for a file path.
- Fixed: Double-clicking or right-clicking the small symbol on an image now acts on the image.

## 1.2.8 (16)

- Fixed: In a duplicated (still unsaved) tab, inserting or dropping an image allowed “Link” with a path relative to the original file. Now only “Embed” is possible there, as in the image dialog.
- Changed: “Compare with saved version” is greyed out (File menu and app menu) while the file has never been saved.
- Changed: “Embed all linked images …” shows the same yellow warning as the image dialogs when saving into a subfolder is not possible.

## 1.2.8 (15)

- New: Right-clicking a tab opens a context menu with “Duplicate tab”, “Save” and “Save as …”.

## 1.2.8 (14)

- Changed: When inserting or dropping an image into a document that has not been saved yet (or in the web version), “Embed” is always selected and “Link” is greyed out with a yellow warning – also if “Link” was used last time.
- Fixed: An image inserted as a link (e.g. by dragging it in) could not be undone with ⌘Z / Ctrl+Z on the first try.

## 1.2.8 (13)

- Fixed: In the text view of files with embedded images, the current-line arrow and the highlight frame after jumping from the table of contents drifted further below the actual line the further down the section was.

## 1.2.8 (12)

- Changed: Image dialog – the field “Address for relative paths” is now called “Base address for loading the images” and shows an example of the resulting download address.
- Changed: Image dialog in “Link” mode shows “Path to the image relative to the base address” and a new field “Local target folder relative to the .md file” (prefilled `pics`). “Apply” on a missing image downloads it into that folder and links it there. The “Choose …” button is gone for linked images.
- Changed: “Embed all n images” and “Link all n images locally” start immediately with the settings from the image dialog – no second dialog.

## 1.2.8 (11)

- Fixed: Code fences written with `~~~` (or longer fences) and horizontal rules written as `***`, `___` or `- - -` keep their notation when saving.
- Fixed: Items without a checkbox inside a task list no longer get `[ ]` added when saving.
- Fixed: The text view no longer shows a line break at the end of a file that has none.

## 1.2.8 (10)

- Fixed: Tables with aligned columns (padded with spaces) were compacted when switching to the text view with the cursor inside the table – the file changed and the cursor jumped to the start of the table. The layout is now kept and the cursor stays in the same cell.
- Fixed: With the cursor on an empty quote line (`>`), switching views removed that line.

## 1.2.8 (9)

- Changed: “Link all n images locally” suggests the subfolder `pics` (unless another one was used last).

## 1.2.8 (8)

- Changed: Image dialog – without a saved .md file only “Embed” is offered (preselected), “Link” is greyed out with a yellow warning. The state line at the top is gone. The button reads “Embed all n images” or “Link all n images locally” depending on the choice.

## 1.2.8 (7)

- Changed: Image dialog – shows the current state at the top (“This image is embedded / linked …”). “Embed” can always be chosen, even in an unsaved document; a linked image that is not next to the file is downloaded from an address (field “Address for relative paths”). If linking is not possible, a yellow warning explains why (not shown once the file is saved in the desktop app).

## 1.2.8 (6)

- Fixed: A file without a line break at the very end keeps it that way when saved (previously MiniMark added one).

## 1.2.8 (5)

- Fixed: An HTML block (e.g. `<pre>`) directly below the text of a list item no longer gets a blank line inserted when saving.

## 1.2.8 (4)

- Fixed: Alerts written as `> \[!NOTE]` (with a backslash, as in GitHub's own help pages) are shown as alert boxes again; the notation is kept when saving.
- Fixed: An HTML block (e.g. `<pre>`) directly below a paragraph no longer gets a blank line inserted when saving.

## 1.2.8 (3)

- Changed: Image captions are shown as normal text again (the small grey caption display from 1.2.8 (2) is removed).
- Fixed (from 1.2.8 (2)): Several line breaks in a row (⇧↩) are kept; breaks at the end of a paragraph are saved as `<br>`; a line starting with `<br>` no longer gets a backslash.

## 1.2.8 (2)

- New: Image captions – short text directly below an image is shown smaller and grey (display only, the file is unchanged).
- Fixed: Several line breaks in a row (⇧↩) were lost when switching to the text view and back, and line breaks at the end of a paragraph were not saved. Further breaks are now saved as `\`, breaks at the end of a paragraph as `<br>`.
- Fixed: A line starting with `<br>` got a backslash in front of it when saving.

## 1.2.8 (1)

- Fixed: Local AI settings – the model field showed only one model although the server offered several. It is now a list of all models from the server, fetched when the settings open.

## 1.2.8 (0)

- New marketing version 1.2.8 – same content as 1.2.7 (18).

## 1.2.7 (18)

- New: Spell check context menu – “Replace with …” lets you type your own word; replace this occurrence or all underlined occurrences at once.

## 1.2.7 (17)

- New: Manage dictionaries (bottom of the spell check menu): about 90 languages and variants can be installed from the MiniMark server and removed again – e.g. Dutch, Polish, Russian, Hebrew, Swiss German, European Portuguese. Installed dictionaries work offline; every file is verified by checksum. The included languages can be hidden.
- New: Right-to-left languages (Arabic, Hebrew, Persian …): every paragraph follows its own writing direction; if right-to-left text dominates, the whole document runs from the right (bullets, quote bar, checkboxes, tables, line arrow). Code blocks stay left-to-right. Useful e.g. after a DeepL translation into Arabic or Hebrew.
- Changed: “Automatic” spell check also detects languages by script (Cyrillic, Greek, Hebrew …) and checks each word only with dictionaries of the same script.

## 1.2.7 (16)

- Fixed: Ctrl+Z did nothing on Windows and Linux with a German keyboard (Z and Y are swapped there, so it was read as Redo). Letter shortcuts now follow the active keyboard layout.

## 1.2.7 (15)

- Fixed: After undo/redo (and other changes not made by typing, e.g. Replace, AI, DeepL) misspelled words are underlined again right away – previously only after switching the language.

## 1.2.7 (14)

- New: Spell check context menu – “All n” next to each suggestion replaces every underlined occurrence of the word at once (keeps capitalisation at sentence start and formatting; one undo step).

## 1.2.7 (13)

- Fixed: “Automatic” spell check now handles documents with more than three languages – previously one language was dropped and its text was underlined throughout.
- Changed: With “Automatic”, each paragraph is checked in its own language, so a typo is no longer accepted just because it is a valid word in another language of the document.
- Changed: Text in scripts without a dictionary (e.g. Japanese) is no longer underlined.

## 1.2.7 (12)

- New: MiniMark ships its own spell check (Hunspell with free dictionaries for German, English US/UK, French, Spanish and Italian). It behaves the same on Mac, Windows, Linux and in the web version.
- New: On the Mac the spell check language can now be chosen, as on the other platforms.
- New: The right-click menu for misspelled words is the same everywhere: suggestions, Add to Dictionary, Cut, Copy, Paste.
- Changed: The desktop app includes the dictionaries (no download needed); the web version loads a language from the server when first used and keeps it offline.
- Fixed: “Automatic” also detects short paragraphs in another language.

## 1.2.7 (11)

- Changed: The spell check setting now applies per tab; newly opened tabs start with “Off”.
- Fixed: “Automatic” detects the language paragraph by paragraph, so mixed-language texts are checked with all their languages (up to three).
- Fixed: Windows: the chosen language is now really used (before, the Windows spell checker accepted English words even with “DE”).

## 1.2.7 (10)

- Changed (trial): the desktop app on the Mac now also uses MiniMark’s own spell check (whole text checked right away). The language is still chosen by macOS.

## 1.2.7 (9)

- Fixed: Desktop app (Windows/Linux): the spell check now checks the whole text right away when it is switched on or the language is changed – MiniMark checks the words itself and draws the underlines, instead of waiting for Chromium, which only checked paragraphs being edited.
- Fixed: Desktop app: right-clicking a misspelled word shows suggestions (also on the Mac), “Add to Dictionary”, cut, copy and paste.
- Fixed: Linux: after an update MiniMark did not always restart; it now starts the new version in two independent ways (the second one quits if the first worked) and writes a short log (relaunch.log in the app’s settings folder).

## 1.2.7 (8)

- Fixed: Spell check: after switching it on or changing the language, the existing text is now checked again (before, only paragraphs that were edited afterwards).
- Changed: The highlight frames (heading, image, text view) now all have the same corner radius.

## 1.2.7 (7)

- Fixed: Desktop app: the spell check still showed no underlines. Version 1.2.7 (4)/(5) had switched it off in the app profile, and the app kept that setting permanently; it is now switched on again at every start (whether words are checked is still decided by the toolbar button).
- Changed: The highlight frame around an image selected in the Images sidebar now has rounded corners, like the one around headings.

## 1.2.7 (6)

- Fixed: Desktop app (Linux): the spell check did not work after switching it on (no underlines, hence no context menu). It now takes effect immediately. If a dictionary cannot be downloaded, a message says so.

## 1.2.7 (5)

- Changed: The spell check moved from the settings to a toolbar button (group “AI & language”) with a menu: Off (default), Automatic (by document) or a fixed language. The button label shows the current state.

## 1.2.7 (4)

- New: Optional spell check (Settings › Spelling, off by default). Language automatic (detected from the document, also two languages for mixed texts) or fixed: German, English (US/UK), French, Spanish, Italian. Code and links are not checked. Desktop app: right-click an underlined word for suggestions and “Add to Dictionary”.

## 1.2.7 (3)

- New: In the text view, jumping to a heading or image from the sidebar also highlights it briefly with a fading frame (in blue, the colour of the text view).
- Fixed: Linux desktop app: text is no longer underlined in red. Electron used its own English dictionary there; the spell check is now off on Linux, as it effectively is on Mac and Windows.

## 1.2.7 (2)

- New: Clicking a heading in the Contents sidebar briefly highlights it in the text with a fading frame, just like images from the Images sidebar.

## 1.2.7 (1)

- Fixed: Switching between markup and text view keeps the line with the cursor at the same height in the window – also in documents with many images that load only afterwards (before, the cursor could end up outside the visible area).
- Fixed: The current-line arrow no longer disappears when clicking the status bar or the empty part of the tab bar.

## 1.2.7 (0)

- Changed: Each view now has its own colour – markup orange, text blue. The view switch button, the arrow at the current line and the bar in the table of contents all use it, so you can see at a glance which view you are in.

## 1.2.6 (48)

- Changed: The markup/text view button now shows the current view by colour – blue for markup, orange for text.
- Fixed: The current-line arrow now moves along when the sidebar is shown or hidden (and when the window is resized).

## 1.2.6 (47)

- Changed: The current line is now marked with a small orange arrow on the left instead of a tinted background and bar.
- New: Linux: when a downloaded AppImage is started for the first time outside ~/Applications, MiniMark offers to set itself up there (launcher and icon in the app menu) and restarts from there – no second download needed.

## 1.2.6 (46)

- Fixed: Linux: after installing an update, **Restart** now actually starts the new version.

## 1.2.6 (45)

- Fixed: Multiple selections: paragraph style and quote now apply to all selected ranges, not just the last one.
- Fixed: Multiple selections: underline, highlight, sub-/superscript, key and code can now be switched off again (before, they could only be switched on).

## 1.2.6 (44)

- Changed: A little colour in the toolbar: buttons whose colour means something are coloured (highlight yellow, image green, AI violet, link/save/open blue, alert box and emoji orange, table teal); all others stay dark grey. Adjusted for dark mode.

## 1.2.6 (43)

- Fixed: Linux: **Restart** after installing an update could fail with “Cannot mount AppImage, please check your FUSE setup”. The new version is now started separately from the old one, once MiniMark has fully quit.

## 1.2.6 (42)

- New: In the text view the Tab key inserts a tab character (e.g. in `.txt` files). With several lines selected, Tab indents and ⇧Tab outdents them.

## 1.2.6 (41)

- Changed: Desktop app: the download dialog no longer shows the Linux terminal command – **Install …** does the same job there.

## 1.2.6 (40)

- Changed: Desktop app: the button in the update bar at the top is now called **Update**.
- New: Mac: MiniMark is registered as an app for plain-text files, so it appears under “Open With” for `.txt` and other text files.

## 1.2.6 (39)

- New: `.txt` files open in the text view, so their content stays exactly as it is. The file type in the open dialog is now “Markdown / Text”; the desktop app and the installed web app also offer themselves for `.txt` files (“Open With”).
- New: A new tab is called “Untitled.txt” in the text view and “Untitled.md” in the markup view.

## 1.2.6 (38)

- New: Desktop app (Linux): **Install …** in the download dialog sets up the downloaded AppImage in ~/Applications (launcher and icon included, using the built-in install script – no terminal needed) and then offers to restart MiniMark.
- Fixed: German wording in the Linux install script (“Kein AppImage …”).

## 1.2.6 (37)

- Fixed: German wording in the Linux download hint and the Linux install script (“das AppImage”).

## 1.2.6 (36)

- New: Desktop app (Windows): **Install …** in the download dialog starts the downloaded setup and quits MiniMark, so the setup can replace the app.
- Fixed: The **Install …** button in the download dialog now lines up with **Show in Finder**.

## 1.2.6 (35)

- New: Desktop app (Mac): after downloading an update, **Install …** opens the disk image and quits MiniMark, so dragging the new version to Applications no longer complains that the app is in use. Unsaved tabs are asked about as usual.

## 1.2.6 (34)

- Changed: New button order in the Insert group – top row: table, image, list of images; bottom row: column alignment, emoji, table of contents.

## 1.2.6 (33)

- Changed: The toolbar is now a ribbon with labelled groups (File, Paragraph, Font, Lists, Insert, AI & language, View). All previous buttons are still there.
- New: Toolbar buttons for highlight (`==…==`), quote (toggle), new tab, open, save, table of contents, list of images, sidebar and compare tabs.
- New: In a narrow window, groups that do not fit move into a "⋯ More buttons" menu instead of wrapping.
- New: Desktop app: Format › Highlight.

## 1.2.6 (32)

- New: Highlight syntax `==text==` (shown with a yellow background; typing `==text==` formats it right away). `<mark>…</mark>` in a file stays as it is.

## 1.2.6 (31)

- Changed: Settings dialog a little wider, so the buttons in the Updates section stay on one line (also with the larger Linux fonts).
- Changed: Download dialog wider and more compact; if it is still too tall, only the list scrolls while title and buttons stay in place.
- Changed: The Linux setup script (`install-linux.sh`) shows the size and a progress bar while downloading the AppImage.

## 1.2.6 (30)

- Changed: AI window – the insertion point in the preview is now an orange “▸ answer here” tag instead of a thin line.

## 1.2.6 (29)

- Changed: Download dialog – progress and result now appear in their own line below the description across the full width, so file names and hints no longer wrap; the dialog is a little wider.

## 1.2.6 (28)

- New: Desktop app – Settings › Updates always offers **Downloads …** next to “Check now”, so the files for all platforms can be downloaded even when no update is available. The update bar in the main window is unchanged.

## 1.2.6 (27)

- New: The download dialog shows a **progress bar** (percent and MB) with a cancel button. The desktop app now downloads directly into the “Downloads” folder (with “Show in Finder”) instead of handing the link to the browser.
- New: Closing the download dialog, the page or the app while a download is running asks first.

## 1.2.6 (26)

- Changed: The circle of the stop symbol uses the same grey as the history (clock) symbol.

## 1.2.6 (25)

- Changed: Stop symbol in the AI input field – dark grey circle, red square.

## 1.2.6 (24)

- Changed: The stop symbol in the AI input field now has a circle around it, the same size as the clock symbol.

## 1.2.6 (23)

- Changed: Horizontal rules (`---`) are easier to see – thicker and darker, in light and dark mode.

## 1.2.6 (22)

- Changed: AI window – the text sent along appears greyed at the top of the chat (with a note on what happens to it); the “Sent along” line is gone.
- Changed: The Apply button says what it does: “Replace selection”, “Replace paragraph”, “Insert at cursor” (or “Insert below”).
- Changed: The input field joins the chat; a bar between them sets its height. ↩ sends (⇧↩ new line); the Send button became an Enter symbol inside the field, the history button a clock symbol, both unobtrusive.
- Changed: The key assignment dialog is wider (no horizontal scrolling); its help text is behind an ⓘ.

## 1.2.6 (21)

- New: The AI window has **ten keys** (⌘1 … ⌘9, ⌘0; Shift sends right away), preset with the former menu commands and freely assignable (right-click or pencil: name, type, task).
- New: **Input history** in the AI window – ↑/↓ in the empty input field, or the clock button with a searchable list (last 50 inputs, stored on this device only).
- Changed: ⌘J and the AI button open the AI window directly; the long AI menus are gone. No more separate commands for “selection” and “cursor” – MiniMark decides from the key's type (Edit, Write, Answer, Automatic) and the selection what is sent along and what happens with the answer, and the fixed system instruction explains both forms to the AI.
- Removed: ⇧⌘J (Custom prompt) – ⌘J now opens the window with an empty input field. “More casual” and “Outline …” (from a topic) are no longer preset; both can be assigned to a key or typed.

## 1.2.6 (20)

- Fixed: Reopen closed tab – holding ⇧⌘T a little too long (key repeat) could restore a second, older tab, which then became active instead of the one just closed. Repeated triggers within a short moment are now ignored.

## 1.2.6 (19)

- Fixed (build script): building the desktop app no longer stops when macOS reports “Directory not empty” while clearing the old build folder.

## 1.2.6 (18)

- Fixed: DeepL sometimes put quotation marks half inside and half outside a link (e.g. `[“Title](…)”`). MiniMark now moves such a pair outside the link, bold or italic text: `“[Title](…)”`.

## 1.2.6 (17)

- Changed: Comparison – the left side is the reference (master) and is no longer marked red. Only the right side is marked: green for new text, a red hatched gap for missing lines and a small red mark for missing words (tooltip shows them).

## 1.2.6 (16)

- New: **Compare tabs …** and **Compare with saved version** in the File menu – two tabs (or a tab and its saved version) side by side as Markdown text, with removed/new lines and changed words highlighted, jumping between differences (↩ / ⇧↩) and an option to show changes only. Read-only.

## 1.2.6 (15)

- New: **Duplicate tab** in the File menu – the current content in a new, unsaved tab; relative images and links keep working.
- New: Shift-click **Apply** in the AI window applies the answer in a duplicated tab and leaves the original unchanged (tooltip on the button; with Shift held it reads “Apply in copy”).

## 1.2.6 (14)

- New: Keyboard shortcut ⇧⌘J (Ctrl+Shift+J) for the AI command **Custom prompt …** – for the selection if there is one, otherwise at the cursor. The web version also accepts ⌥⇧⌘J in case the browser takes ⇧⌘J.

## 1.2.6 (13)

- Changed: Settings – “Links” is now called **External links** and has an ⓘ explaining which links are affected.

## 1.2.6 (12)

- Changed: Desktop app built with Electron 44.5.1 (was 44.5.0).

## 1.2.6 (11)

- Changed: More compact **Settings** dialog – label on the left, setting on the right, in three groups; smaller appearance switch and buttons; language and AI provider as drop-down lists; explanations behind an ⓘ sign (shown on hover, pinned on click). It now fits without scrolling.

## 1.2.6 (10)

- Fixed: In the desktop app, the file menu and tab tooltips show the same tab shortcuts as the browser: ⌘T new tab, ⌘W close tab, ⇧⌘T reopen closed tab (previously the web version's shortcuts with ⌥).

## 1.2.6 (9)

- New: **ChatGPT** (OpenAI) as AI provider in Settings › AI assistant, with API key and a freely selectable model; “Test connection” lists the models available with your key.
- New: **Reopen closed tab** – ⇧⌘T (desktop app, File menu) or ⌥⇧⌘T (web version, file menu). Brings back recently closed tabs at their old position until MiniMark is quit.
- Changed: The AI answer bubble is animated while waiting (moving dots, then a blinking cursor while the answer comes in).

## 1.2.6 (8)

- New: The package contains a **doku** folder with an overview of all AI prompts (`MiniMark_KI-Prompts.md`), generated from the source code.

## 1.2.6 (7)

- New: The AI window is now a **chat**. The task of the chosen menu item appears first in the input field (in the selected language) and can be edited before **Send** (⌘↩); it then shows as the first message. Follow-ups and corrections are possible; the AI knows the whole conversation. Only **Apply** puts the latest answer into the document. The conversation is deleted after Apply or Discard.
- New: **Custom prompt …** at the top of both parts of the AI menu – write your own task; the fixed system instruction and the selection or the text around the cursor are still sent along. A line below the input shows what is sent along.
- New: **Show changes** switch for the latest answer.
- Removed: AI command “List → text” for a selection (“Bullet points → text” at the cursor remains).

## 1.2.6 (6)

- Changed: Desktop app built with Electron 44.5.0 (was 44.4.5).

## 1.2.6 (5)

- Fixed: A continuation line of a list item written without indentation was indented when saving.
- New: **Claude** (Anthropic) is available again as an AI provider besides the local AI – API key and model (Haiku 4.5, Sonnet 5, Opus 5.5) in Settings › AI assistant.

## 1.2.6 (4)

- New: AI commands **Summary** and **Outline** for a selection – apply (replace) or **Insert below**.
- Changed: The toolbar wraps group by group; only the long group of format buttons may wrap button by button. A separator at the start of a line is hidden.
- New: Separator before the DeepL and AI buttons, shown only when one of them is visible.
- Changed: The AI insert button is now called **Insert below**.

## 1.2.6 (3)

- New: AI command **List → text** for a selected list.
- New: Activity indicator in the AI preview – a running bar and a spinning circle, with the phase (asking / thinking / writing), elapsed seconds and word count.
- Changed: The AI preview window can be resized at its bottom-right corner; the size is remembered.
- Fixed: Blank lines at the edges of a selection are kept when an AI suggestion is applied.
- Fixed: Indented continuation lines of a paragraph lost their indentation when saving.

## 1.2.6 (2)

- Changed: The AI assistant now works only with a **local AI** – LM Studio or another server with an OpenAI-compatible interface (e.g. Ollama). Claude and ChatGPT have been removed; stored keys for them are deleted.
- New: Optional **API token** for local AI servers that require one (LM Studio: Developer › Server Settings), with a plain-language message if it is missing.
- Changed: The desktop app can also reach a local AI on another computer in your own network.

## 1.2.6 (1)

- New: **AI assistant** with LM Studio (local), Claude or ChatGPT (Settings › AI assistant, “Test connection”). AI button in the toolbar, ⌘J, and an **AI** menu in the desktop app.
  - With a selection: Rephrase, Shorten, Spelling & grammar, More formal, More casual, As bullet list, Explain.
  - At the cursor: Continue writing, Bullet points → text, Outline ….
  - Every suggestion appears live in a preview with the changes marked; **Apply**, **Regenerate** or **Discard**. Applied changes can be undone in one step with ⌘Z; the rest of the file stays unchanged.
- Changed: The settings dialog scrolls when it is taller than the window.

## 1.2.6 (0)

- New version 1.2.6 – same features as 1.2.5 (54), now the reference version.

## 1.2.5 (54)

- Changed: New tabs (empty, opened files, manual, changelog, translations) are always added at the far right instead of next to the current tab.

## 1.2.5 (53)

- Changed: The chain symbols at headings and section links are now orange as well.

## 1.2.5 (52)

- Changed: The current line, the marker of the current entry in the sidebar and the highlight frame of an image now use the orange of the MiniMark icon instead of dark green. The image frame is thinner (like the red frame of a missing image).

## 1.2.5 (51)

- Fixed: Text that only looks like a link but isn't one (e.g. `[a](b c)` or a placeholder image reference with spaces) was saved with added backslashes (`\[ \]`). Up to 1.2.5 (49) this broke placeholder image references from saved web pages. It is now saved unchanged.
- New: When opening a file whose placeholder image references were damaged this way, MiniMark offers to repair them (the file only changes when you save).

## 1.2.5 (50)

- New: Placeholder images from saved web pages (a grey SVG stand-in whose link points to the real image) are shown with the linked real image; the file stays unchanged. The image badge shows a dashed square for them.
- New: Repair placeholders by double-clicking the image (embed or save as a file) or with the option **Replace placeholders with the linked image** in **Embed All Linked Images …** – the link around the image is removed.
- Fixed: Images whose data address contains spaces are recognised.

## 1.2.5 (49)

- Changed: All error messages are now in plain words – also browser errors in the web version (e.g. access not allowed, browser storage full, file changed in the meantime), unknown system codes (“unexpected error (EAGAIN)”), DeepL server errors and errors when opening a file with its program. The technical code stays in brackets.
- Changed: The manual's error table now lists the message first, then the code and what to do.

## 1.2.5 (48)

- Fixed: The web version reported “Manual not reachable” – the server blocked the manual files. They are now allowed (like changelog.md).

## 1.2.5 (47)

- New: **Manual** button (question mark, next to the gear) and menu **Help › MiniMark Manual** in the desktop app: opens the manual in the selected language (German or English) in a new tab, loaded fresh from the server. Without a connection the desktop app shows its bundled copy, the web version the offline copy.
- Changed: The manuals now live in the web folder (`manual.de.md`, `manual.en.md`) and are uploaded with the web version.

## 1.2.5 (46)

- New: User manual in German and English (`docs/MANUAL.de.md`, `docs/MANUAL.en.md`) in the package.
- Changed: Error messages explain codes such as EPERM, EACCES, ENOENT or HTTP 404 in plain words (the code stays in brackets), e.g. when saving, opening, converting or downloading images.
- Fixed: Tables written in a compact or column-aligned style (`|---|---|`, `| Name   |`) are saved unchanged as long as their content is not edited.
- Fixed: A list directly below a paragraph (without a blank line) no longer gets a blank line inserted when saving.

## 1.2.5 (45)

- Fixed: Image descriptions and link texts may contain square brackets in pairs, as on GitHub – e.g. `![Image [x]](a.png)` or `[Text [1]](https://…)`. Such images were previously not recognised (and were missing from the list of images). Escaped brackets (`\[`) keep their spelling when saved; a single bracket typed into the image dialog is escaped automatically.
- Changed: The tooltip of the **Back** button (macOS) shows the key combination for the active keyboard layout, e.g. ⌘Ü / ⌘+ on a German keyboard, ⌘[ / ⌘] on a US keyboard.

## 1.2.5 (44)

- New: **List of images** – like the table of contents, a numbered list with links to all images can be inserted into the document and updated (menu **Format › Insert/Update List of Images**, the button in the sidebar on the **Images** tab, or **Update** in the list). Each image gets an invisible anchor right before it (`<a id="img-1"></a>`, also works on GitHub); existing anchors are reused. The entry shows the image description, otherwise the file name. Works in both views.

## 1.2.5 (43)

- New: The dialog **Embed All Linked Images …** has two optional fields: an **address for relative paths** (images with a relative path that are missing next to the .md file are downloaded from there, e.g. from the web server or repository the document comes from) and a **subfolder**. With a subfolder, downloaded images are saved there as files and linked relatively instead of being embedded into the .md file; existing files are never overwritten (a number is added). Both entries are remembered.
- Fixed: After embedding a previously missing image, it and its entry in the **Images** tab were still shown in red.
- Fixed: Long confirmation texts no longer break in the middle of words.

## 1.2.5 (42)

- Changed: The highlight frame of an image selected in the **Images** tab is now green, like the marker of the current entry in the sidebar.

## 1.2.5 (41)

- Changed: The highlight frame of an image selected in the **Images** tab fades out right away when you click into the document.
- Changed: With only one linked image, the button reads **Embed linked image …** and the question and message use the singular.
- Fixed: The symbol showing how an image is included updates immediately after the inclusion type changes (dialog, embed, undo) – no need to move the mouse out and back in.

## 1.2.5 (40)

- Changed: A collapsed toolbar that slid in no longer disappears when the mouse leaves the window (e.g. to the title bar or another app). It closes only when the mouse moves elsewhere inside the window.
- Changed: An image selected in the **Images** tab gets a frame that fades in and out smoothly and stays visible longer (about 3 s), together with the symbol showing how the image is included (embedded / linked / web).

## 1.2.5 (39)

- New: **Images from the internet** can be converted in the image dialog (double-click): **Embed** downloads the image into the .md file; **Link** downloads it, saves it next to the .md file and links it (desktop app). The web version can embed only if the server allows it.
- New: **Embed all linked images** – in the *Format* menu (desktop app), in the file menu (web version) and as a button in the image dialog: embeds all images that are referenced by a path or web address, with progress and a summary of what could not be embedded. One ⌘Z undoes it.

## 1.2.5 (38)

- Changed: When the toolbar wraps in a narrow window, the right-hand group (view, find, print, settings) moves to the next row as a whole and stays right-aligned; the other buttons fill the next row from the left.

## 1.2.5 (37)

- New: The **Contents** sidebar has two tabs: **Contents** (headings) and **Images** – all images with thumbnail, description and file name (or “embedded”); a click scrolls to the image and briefly highlights it. The last tab is remembered.
- Fixed: **Undo/Redo** (⌘Z / ⇧⌘Z, Edit menu) now also undoes everything MiniMark changes itself – footnotes, alert boxes, table of contents, images, subscript/superscript and so on – step by step. Typing is grouped into steps (pause or new paragraph); the cursor returns to where the change was made.
- New: **Back / Forward** like in a browser after jumping via links, table of contents, sidebar or footnotes: ⌘[ / ⌘] on the Mac (German keyboard: ⌘Ü), Alt+← / Alt+→ on Windows/Linux, mouse back/forward buttons, *View* menu, and a **← Back** button bottom right.
- Changed: Clicking or double-clicking a **footnote reference** moves the cursor to the end of the footnote text and highlights it briefly.
- Changed: The **Footnote** button moved to the insert group (after the table buttons, before *Insert image*).

## 1.2.5 (36)

- New: **Footnote button** in the toolbar (next to Superscript) – also in the web version, which has no Format menu. Inserts a reference at the cursor and the footnote text at the end of the document.

## 1.2.5 (35)

- Changed: The **image symbol** is black on a white plate (in light and dark mode), instead of green.

## 1.2.5 (34)

- New: **Footnotes** like on GitHub: references are numbered 1, 2, 3 … in the order they appear (the name in the file, e.g. `[^note]`, stays). Hovering over a reference shows the footnote text; clicking it scrolls to the footnote; **↩** at the footnote scrolls back. Footnotes without a reference are shown faded.
- New: **Insert footnote** (*Format* menu in the desktop app): adds the next free number at the cursor and the footnote text at the end of the document, where the cursor then is.
- Fixed: Footnotes written directly one after another and continuation lines without indentation (as in GitHub's example) are saved exactly as written.
- Changed: The highlight of the **current line** is paler.
- Changed: The **image symbol** (embedded / linked / web) is smaller, in the green of the link symbols on a small plate that stays visible on light and dark images. Embedded images now show an **anchor**. The symbol follows the image while scrolling.

## 1.2.5 (33)

- Fixed: **Messages** (short notices at the bottom, update and restore bars) are always on top – they were partly hidden behind tables.
- New: **⌘R** (Ctrl+R) in the desktop app reloads all linked images from disk; cursor and scroll position stay where they are. Also in *View › Reload Images*. In the web version ⌘R still reloads the page.
- New: Hovering over an image shows a small symbol in its top right corner: **embedded** (document symbol), **linked** (chain; red if the file is missing) or **web address** (globe). Its tooltip shows the path.

## 1.2.5 (32)

- Fixed: Input dialogs (image, link, table size …) and Settings no longer close when the mouse is released or clicked outside them – e.g. after selecting text in a field and moving past the dialog edge. They close only with Esc, × or their buttons. The download dialog still closes on a deliberate click outside.
- Changed: **Apply** in the image dialog reloads all linked images from disk, so images that were added or replaced in the meantime appear immediately – also when the path is unchanged. The same happens after *Save As* (new folder).

## 1.2.5 (31)

- New: **Choose …** button next to the image path in the image dialog (double-click, desktop app): for a linked image it opens a file dialog and enters the relative path of the chosen image; when linking an embedded image it asks where to save the image file.

## 1.2.5 (30)

- New: A **linked image whose file cannot be found** gets a red dashed frame (desktop app). After changing an image path in the image dialog, a message names the missing file.

## 1.2.5 (29)

- New: **Double-clicking an image** also offers **Embed** or **Link** (desktop app, saved .md file):
  - Embedded → Link: the image is saved as a file at the given path next to the .md file (asks before replacing an existing file) and linked.
  - Linked → Embed: the image file is read and embedded into the .md file.
  - For a linked image, the path can be changed.

## 1.2.5 (28)

- New: **SVG icons** written directly into the text, e.g. GitHub's Octicons `<svg … viewBox="0 0 16 16"><path d="…"/></svg>`, are shown as icons in the color of the text (inline or as a block of their own). The file keeps the original code. For safety, scripts, event handlers and external references inside the SVG are removed from the display.

## 1.2.5 (27)

- New: The **link dialog** has a **Link text** field, e.g. *GitHub Pages* for `[GitHub Pages](https://pages.github.com/)`. It is filled with the selected text or the text of the existing link. If the text stays unchanged, the formatting of the selection is kept.
- New: **Inserting images** now offers **Embed** (as before, with optional downscaling) or **Link**: the image is referenced by a relative path (suggested automatically from the location of the .md file in the desktop app) with an optional display width in px or %. The last choice is remembered. The web version cannot show linked images.
- Changed: The highlighted **current line** also shows a dark green bar on the left, like the table of contents.

## 1.2.5 (26)

- New: The **line with the text cursor** is highlighted in a very light green (the color of the table of contents) – in markup and text view, light and dark. Hidden while text is selected or the editor is not active.

## 1.2.5 (25)

- Changed: In **alert boxes**, the title line (e.g. *Warning*) now has the same line spacing as the text below it.

## 1.2.5 (24)

- Changed: Toolbar order – **Strikethrough** now sits right next to Underline, the **Emoji** button right next to Horizontal Rule.

## 1.2.5 (23)

- New: **Emoji codes** such as `:tada:` or `:+1:` are shown as emojis, like on GitHub (list from GitHub's *gemoji*, included – works offline). GitHub's own emojis such as `:shipit:` or `:octocat:` are loaded as images from GitHub; without internet the code stays as text. The file keeps the code.
- New: **Emoji button** in the toolbar (and *Format › Insert Emoji …* in the desktop app): preview of all emojis with search (English terms, e.g. *smile*, *plane*), arrow keys and ↩. Inserts the code, e.g. `:tada:`.
- New: The picker shows the **recently used** emojis on top – as many as fit into one row; resize the picker to see more.
- New: Typing a complete code such as `:smile:` turns it into the emoji right away.

## 1.2.5 (22)

- Changed: Clicking the link symbol of a heading also **copies the link** to the section again (e.g. `#weather`), in addition to scrolling it to the top.
- Fixed: Sections near the end of the document (which cannot scroll all the way to the top) were not highlighted in the **Contents** sidebar after jumping to them. The section you jumped to now stays highlighted until you scroll yourself.

## 1.2.5 (21)

- Changed: Every **heading** now always shows a green link symbol on its **right** side (instead of the symbol on the left that appeared on hover). Clicking it scrolls the heading to the top of the window, like an entry in the table of contents. It no longer copies the link – the link dialog (⌘K) suggests all sections when you type `#`.

## 1.2.5 (20)

- New: **Section links** such as `[Weather](#weather)` always show a small link symbol behind them. Clicking the symbol jumps to the section like an entry in the table of contents (no ⌘ needed).
- Changed: **Faster smooth scrolling** when jumping to a section: short distances glide gently, long distances take at most about half a second. Scrolling with the mouse or trackpad stops the animation.

## 1.2.5 (19)

- Changed: Clicking the **link symbol next to a heading** now also scrolls that section smoothly to the top of the window (like on GitHub); the link is still copied. Clicking the symbol of a custom anchor scrolls there as well.
- Changed: The **Contents** sidebar marks the current section with a bar left of the text (in the color of section links).
- Changed: The **Contents** sidebar slides in and out smoothly.

## 1.2.5 (18)

- Changed: Jumping to a section (table of contents, *Contents* sidebar, section links) now **scrolls smoothly** to the target – in both views.
- Changed: Markdown code blocks are colored like on GitHub: link targets dark green, headings blue.

## 1.2.5 (17)

- New: **Alert boxes** show the same icons as on GitHub (also in the alert menu).
- New: **Section links** – hovering over a heading shows a link icon; clicking it copies the link to the section (e.g. `#weather`). The link dialog suggests all sections when you type `#`.
- New: **Relative links** such as `[Guide](docs/guide.md)` or `/README.md#setup` open with ⌘-click in the desktop app: Markdown files in a new tab (jumping to the section), other files with their default app (programs and scripts are never started – the file is shown in its folder). `/…` means the project folder (the folder containing `.git`).
- New: **Relative images** such as `![Logo](assets/logo.png)` are shown in the desktop app (from the folder of the file). The file keeps the original path.
- New: **Custom anchors** `<a name="…"></a>` are shown as a small link symbol and can be targeted by section links (⌘-click jumps there).

## 1.2.5 (16)

- New: **Subscript**, **Superscript** and **Keyboard key** buttons next to Underline (saved as `<sub>`, `<sup>`, `<kbd>`, like on GitHub).
- Changed: **Underline** is now saved as `<ins>` (GitHub does not show `<u>`). Existing `<u>` is kept and can still be switched off.
- New: **Alert boxes** like on GitHub (Note, Tip, Important, Warning, Caution) – button with menu in the toolbar, colored boxes, saved as `> [!NOTE]` etc.
- New: **Contents sidebar** – toggle at the left end of the tab row; lists all headings, click jumps there, the current section is highlighted.
- New: **Table of contents** in the document – insert or update from the sidebar or with *Update* in the box (between `<!-- toc -->` and `<!-- /toc -->`, links like on GitHub).
- New: **Section links** such as `[Weather](#weather)` jump to the heading with ⌘-click.
- Changed: MiniMark keeps the **original spelling** when saving: `__bold__`, `_italic_`, line break with `\`, `<br/>`, list markers `*`/`+`, `1)` and backslash escapes like `\(`.
- Changed: A list whose bullet character changes (e.g. `-` then `*`) is shown as two lists, like on GitHub.
- Changed: Toolbar buttons are slightly narrower, so the toolbar still fits in one row from about 1220 px window width.

## 1.2.5 (15)

- Reference version: all changes up to 1.2.5 (14) confirmed on macOS, Windows and Linux. No functional changes.

## 1.2.5 (14)

- New: **Changelog** button in Settings (section *Desktop app* in the web app, *Updates* in the desktop app).

## 1.2.5 (13)

- New: **Changelog** button in the download dialog, so the change list can be read at any time – also after updating.

## 1.2.5 (12)

- Fixed: The **Changelog** button reported “Changelog not reachable” – the web server blocked the file.

## 1.2.5 (11)

- Changed: **No borders** now works like in other Markdown apps: if the header row has content, it becomes the first normal row and an **empty header row** is added above it. The text is then shown in normal weight everywhere (GitHub, Typora, Obsidian …). MiniMark hides the empty header row of borderless tables. Switching *No borders* off turns the first row back into the header.
- Changed: The header row of a borderless table is no longer shown in normal weight when it has content (replaces 1.2.5 (10)).

## 1.2.5 (10)

- New: **Changelog** button in the update notice (web app and desktop app) – shows this list as a new tab.
- Fixed: Text in the header row of a table could not be switched between bold and normal.
- Changed: Tables with *No borders* show their header row in normal weight (typical use: images with captions).
- Fixed: A table with *No borders* lost this setting when the text cursor was on the line directly above the table while switching between markup and text view.

## 1.2.5 (9)

- Changed: In a table cell, **⇧↩** starts a new line inside the cell; **⌘↩** has no special meaning in tables again. **↩** moves to the next row (or below the table), **⇥** to the next cell.

## 1.2.5 (8)

- Changed: **↩** in a table cell moves to the next row again (reverts 1.2.5 (7)).
- Fixed: An empty new line at the end of a table cell is now visible right away.

## 1.2.5 (7)

- Changed: **↩** in a table cell inserted a new line inside the cell (reverted in 1.2.5 (8)).

## 1.2.5 (6)

- New: Images can be **physically downscaled** when inserted – unchanged, text width (sharp on Retina), 50 % or a custom width in pixels. Also available by double-clicking an image. Makes .md files with photos much smaller.

## 1.2.5 (5)

- Changed: Hovering over the tab row also reveals the collapsed toolbar and keeps it open.

## 1.2.5 (4)

- New: The toolbar can be **collapsed** with the triangle at the right end of the tab row. When collapsed, it slides over the text when you hover over the top edge – the text does not move.

## 1.2.5 (3)

- Fixed: A scroll bar was shown in the tab row on all platforms.

## 1.2.5 (2)

- Changed: The version number is shown everywhere as *1.2.5 (2)* – status bar, update notice, download dialog, disk image name, About window.

## 1.2.5 (1)

- Changed: Status bar and About window show the version as *1.2.5 (1)*.

## 1.2.5 (0)

- Changed: Four-part version numbers (marketing version + build number).
