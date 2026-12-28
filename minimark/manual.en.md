# MiniMark – Manual

As of version 1.4.5 (5)

This is the complete manual for looking things up. For everyday use the short [help with pictures](help.en.md) is enough.

MiniMark is a WYSIWYG editor for Markdown files (`.md`). You write as in a word
processor and MiniMark saves clean GitHub-style Markdown. A file you open and save
without changes stays byte-for-byte identical. MiniMark also keeps your own
spelling, e.g. `__bold__` instead of `**bold**` or `*` instead of `-` for bullets.

## Contents

- [1. Web version and desktop app](#1-web-version-and-desktop-app)
- [2. The interface](#2-the-interface)
- [3. Files and tabs](#3-files-and-tabs)
- [4. Writing and formatting](#4-writing-and-formatting)
- [5. Links, sections and anchors](#5-links-sections-and-anchors)
- [6. Images](#6-images)
- [7. Tables](#7-tables)
- [8. Alerts, footnotes, emojis](#8-alerts-footnotes-emojis)
- [9. Table of contents and list of images](#9-table-of-contents-and-list-of-images)
- [10. Sidebar “Contents” and “Images”](#10-sidebar-contents-and-images)
- [11. Markup view and text view](#11-markup-view-and-text-view)
- [12. Find and replace](#12-find-and-replace)
- [13. Translating with DeepL](#13-translating-with-deepl)
- [14. AI assistant](#14-ai-assistant)
- [15. Settings](#15-settings)
- [16. Updates](#16-updates)
- [17. Keyboard shortcuts](#17-keyboard-shortcuts)
- [18. Error messages](#18-error-messages)
- [19. Extended MD](#19-extended-md)
- [20. MiniMark as a Nextcloud app](#20-minimark-as-a-nextcloud-app)
- [21. Licence](#21-licence)

## 1. Web version and desktop app

MiniMark comes in two forms with the same interface:

| | Web version (PWA) | Desktop app |
|---|---|---|
| Where | in the browser at minimark.jofabry.de, installable as an app | Mac (`.dmg`, Apple Silicon and Intel), Windows (installer), Linux (AppImage) |
| Menus | **File** button in the toolbar | real menu bar |
| Files | via the browser (Chrome/Edge save directly into the file, other browsers download it) | directly, double-click in Finder/Explorer, “Open Recent” (the last 15 files, also after a restart) |
| Linked images (relative paths) | not shown | shown |
| Relative links to other files | do not open | `.md` opens in a new tab, other files open with their default program |
| Requirements | a current browser (Chrome, Edge, Safari, Firefox) | Mac with macOS 13 (Ventura) or later and an Apple or Intel chip; Windows 10/11 (64-bit, also ARM); Linux 64-bit (x86_64 or ARM) |

**Menu bar of the desktop app (as in Word):** File · Edit · View (Page View and Standard MD Preview
with a tick) · **Insert** (image, table, formula, footnote, link, emoji, rule, page break, blank page, table of contents
and list of images) · Format (character, Font › with font, size, font colour and highlight colour as submenus with
colour swatches, paragraph, lists, indent, alignment, alert box, two columns, Image › and Picture Border › as when right-clicking an image, Extended MD) · **Table** (plus the same submenus as right-clicking a table: background (area cell/row/column/table/stripes at the top, swatches below with a tick at the current colour), borders and lines, numbering, appearance, cells and columns, text wrapping – ticked for the current choice, grey outside a table) · **Tools**
(Spelling › with language and AutoCorrect, Translate with DeepL › with the target languages, compare, embed images) · AI
· Window · Help. A tick shows the current choice at the cursor; what is not available is greyed out. Extended MD entries (font, alignment, two columns, page break …) can be
chosen even with Extended MD off: MiniMark then asks whether to switch it on and carries out the choice afterwards. The same applies to the keyboard shortcuts (⌘L/⌘E/⌘R/⌘J, ⇧⌘. and ⇧⌘,, ⌘↩ outside tables). In **Page View**, Insert, Format and Table are greyed out – it cannot be changed. **Insert Table …** opens
a small dialog with columns and rows as in Word (the last size is remembered); the toolbar's table button keeps its grid.
Without a DeepL key, Tools › Translate opens the settings.

The desktop app is made for German and English. Texts that come from the built-in browser engine
(e.g. parts of the context menu) therefore appear in one of these two languages.

**Moving dialogs:** every dialog (settings, AI providers, page setup …) can be moved by its dark title bar. MiniMark
remembers the place until the next start and opens the dialog there again.

**About MiniMark** (Mac: “MiniMark” menu): tab **Info** with version, website link and copyright, tab **Licences** with
the licence texts of the bundled components (pdf.js, KaTeX, Mermaid, highlight.js, Hunspell) to pick from. Esc closes the window. It is light like all MiniMark dialogs.

The web version offers the desktop app downloads in a notice at startup and in the
settings under “Desktop app › Downloads …”. **Download** loads the file with a progress bar
(percent and MB, × cancels); at the end the browser puts it into its download folder. Closing
the dialog or the page during a download asks first. Next to each platform you see how often MiniMark
has been downloaded for it (completed downloads from this dialog, all versions together; only the numbers
are stored).

This manual uses Mac keys (⌘ ⌥ ⇧ ⌃). On Windows and Linux use **Ctrl** instead of ⌘
and **Alt** instead of ⌥. The tooltips in MiniMark always show the keys of your system.

## 2. The interface

- **Tab bar** at the top: on the left the sidebar button, then the open documents, on
  the right the button that collapses or expands the toolbar (frame with a bar) and, at the far right, the AI
  assistant button (when set up).
- **Toolbar** as a ribbon: labelled groups side by side – **File** (one button with the file menu: new tab, open, clone
  and compare tabs, save, save as, import Word document, export as PDF document, export as Word document, print, page setup, embed images), **Paragraph** (paragraph style, quote,
  alert box, horizontal rule), **Font** (top row font, size, colours and clear formatting; bottom row bold, italic,
  underline, strikethrough, highlight, code, sub-/superscript, key, link), **Lists**,
  **Insert** (table, image, list of images, column alignment, emoji, table of contents), **AI &
  language** (AI and DeepL when set up, plus the spell check), **View** (markup/text, sidebar, find,
  compare tabs); help and settings on the far right. If the toolbar does not fit a narrow
  window, the groups move from right to left into the **⋯ (More buttons)** menu.
  - **Collapsing:** The button with frame and bar on the right of the tab bar collapses the toolbar. It
    then floats in as soon as the mouse reaches the top edge of the text or the tab bar.
    It stays open when the mouse leaves the window.
- **Text area:** sits as a rounded card between the sidebars. The document is shown in it as a light column at its width; the background to the left and
  right is darker. The line with the cursor is marked with a small arrow on the left (orange in the
  markup view, blue in the text view).
- **Status bar** at the bottom: “Line x, Column y” (position in the .md file), “Not
  saved” when there are changes, the **zoom** and the version on the right.
  - **Zoom** `− 100 % +`: enlarges or reduces only the document content (50–200 %), not the interface. Click the
    percentage = 100 %. Also ⌘+ / ⌘- / ⌘0 and the View menu. The zoom applies to the current tab only,
    separately for editor and page view; MiniMark remembers it per tab, and new tabs start at 100 %. Pinching with two
    fingers on the trackpad zooms smoothly; the line under the pointer stays in place, even when the text rewraps.
- **Messages** appear briefly at the bottom centre.
- **Manual:** The question-mark button next to the gear (desktop app also Help › MiniMark Manual)
  opens the short help with pictures in a new tab, in the selected language. Links in it lead to this manual. Both are
  also there without a connection. When MiniMark is dark, the help shows dark pictures; the light ones are printed.
- **Using a finger** (iPad, iPhone, Android): a tap is a click. **Dragging** an object, a handle, a column border or
  the edge of the sidebar and the AI pane moves or resizes; elsewhere the finger scrolls the page. Handles and edges
  can be taken also a little beside them. A **long press** (½ s) is the right click and opens the context menu – on
  images, formulas, objects, tabs; in the text the device's own menu (Copy/Paste) stays, MiniMark's text menu is opened
  there by the small **“⋯” button** above the cursor. A **double tap** is the double click (e.g. image → alt text).
  Small input boxes (alt text, formula) have a **✓** to apply. The link hint appears after tapping a link; a tap on
  it opens the link. With a **keyboard on the iPad**, held keys work as with the mouse: ⌘-tap adds objects, ⇧-tap a
  range, ⌘-drag with the finger marks another text passage, ⌥ on lifting copies.
  **Right click on the iPad** (two-finger click on the trackpad, mouse): only iPadOS' own menu appears. MiniMark's
  menus: in the text **“⋯”** above the cursor, on objects the **…** knob at the top right, on the open tab its **“⋯”**.
  While the **on-screen keyboard** is up the toolbar folds (and unfolds after).
  Troubleshooting on the device: open the address with `?touchlog` – the last inputs show at the
  bottom left.

## 3. Files and tabs

- **New:** ⌘T (desktop app) or ⌥⌘T (web version) opens an empty tab. New tabs always appear
  at the far right, also for opened files, the manual, the changelog and translations. In the
  markup view the new tab is called “Untitled.md”, in the text view “Untitled.txt”.
- **Open:** ⌘O. In the desktop app also by double-clicking a `.md` file, with “Open
  With” or by dropping it onto the window. Every file that is not open yet gets a **new tab** (an empty,
  unchanged tab is used for it); if it is already open, MiniMark switches there.
  The desktop app's file dialogs remember the folder used last (also after a restart): Open starts there, Save in the
  document's folder, or for a new document in the folder used last as well.
- **Open in this tab:** right-click the tab › **Open …** – the chosen document replaces the one open there; if that
  has unsaved changes, MiniMark asks first (Save, Discard, Cancel). ⇧⌘T brings the previous one back. Several
  files: the first in this tab, the others in new tabs.
- **Text files (`.txt`):** can be opened the same way (file type “Markdown / Text”, in the
  desktop app also “Open With” – on the Mac, MiniMark is registered as an app for text files) and appear right away in the text view – the content stays
  exactly as it is – also when printing and as PDF.
- **Program code files:** files containing programs – e.g. `.c`, `.h`, `.cpp`, `.js`, `.ts`, `.py`, `.swift`,
  `.sh`, `.json`, `.yaml`, `.xml`, `.html`, `.sql`, assembler (`.asm`, `.s`, `.inc`), BASIC (`.bas`, `.vbs`), Pascal/Delphi
  (`.pas`, `.dpr`), Fortran, Ada, Haskell, Erlang/Elixir, Scala, Dart, Julia, Lisp/Scheme/Clojure, OCaml/F#, PowerShell,
  batch files, Groovy/Gradle, CMake, Nginx/Apache configuration, Protobuf, LaTeX, VHDL/Verilog, Arduino – all languages of
  highlight.js with a usual extension (about 190) – open via ⌘O (file type “Code”)
  in the text view as well, with colours as in code blocks. The extension decides the language (`.m` is Objective-C, `.pl`
  Perl, `.s` ARM and `.asm`/`.inc` x86 assembler, `.v` Verilog, `.pp` Pascal). A language beyond the most common ones loads
  its colours when the first file of it is opened (online once; then also offline). Code blocks (```asm …) use the same languages. The file is saved
  exactly as it is, “Save as” keeps the extension. Formatting tools, the Insert, Format and Table menus, the
  format shortcuts and the markup view are locked; ⇥ indents as the file does (tab or spaces). Printing and “As PDF
  Document” show the file in colour across as many pages as needed. “Compare tabs” works here too. From 1 MB without colours.
  Hits are marked yellow here too, the current one orange – at any file size (over 3 MB the marks come after a moment).
  Word, HTML and e-book are only available for Markdown documents (greyed out here). The “Contents” side panel stays empty. Saving a document
  under a code extension switches straight to the text view with colours; a new tab is Markdown again.
- **Files that are not only text:** if binary data follows the text (e.g. an install script with a packed archive), MiniMark
  shows the text normally and editable, the binary data as one line `⟦binary data, 14.2 MB – kept unchanged when saved⟧`.
  That line cannot be edited and is not saved – in its place MiniMark writes the binary data back byte for byte. If the text
  before it would not come back exactly (not UTF-8, mixed line ends), the file opens read only and saving is blocked. Single
  invisible control characters in text (e.g. from a PDF conversion) are taken out when opening, with a note; the file changes
  only when saved. The PDF import and all other imports no longer write control characters. Only files that are no text from
  the first line on are not opened.
- **Long embedded data** in code and text files (e.g. a JSON file with a logo or a whole PDF as Base64) is shown as one line
  `⟦Base64 data, 1.4 MB – kept unchanged when saved⟧`. It cannot be edited; when saved, the data is back in the file byte for
  byte. Such files open much faster, colours and search skip the data. If such a line stands in a document as ordinary text, it
  simply stays text. If the data for a line is missing (e.g. from an old recovery copy), MiniMark does not overwrite the file:
  the dialog **Not saved** offers **Save as copy …**.
- **Import Word documents (`.docx`):** file menu › Import › “Word Document (.docx) …” (desktop app: File ›
  Import), or open a `.docx` file or drop it onto the window. MiniMark converts it into a new, unsaved tab “Name.md”.
  Imported: headings, bold/italic/underline, strikethrough, super-/subscript, colours and highlighting, links, lists,
  tables (with cell colours, merged cells and without borders), tab-separated lines (as a borderless table with compact rows; lines numbered by hand like “1.⇥text”, “a)⇥text” or “-⇥text” as a list, “a)” as a sub-item, indented lines below as continuation lines), code (style “Preformatted Text”/“Code” or paragraphs entirely in a fixed-width font such as Consolas, Courier, Menlo – as a code block), numbering as in Word (continues across paragraphs in between), indented paragraphs and code directly below a list item as part of that item (lines below the item – the list continues afterwards), indents,
  alignment, images (embedded), footnotes, formulas, page breaks, two-column sections as well as page size, margins,
  header and footer (text, with page number) and font; an image in the header or footer becomes the logo at the top or bottom, including the header/footer text colour; table borders come in black, dashed or grey as in Word. Coloured page-size areas become the page background (at the page break), coloured bars behind a paragraph its background; short, fully bold lines in a larger font become headings (a line directly below counts as a subtitle) – the level follows the font size, together with the heading styles: largest font = level 1, equal size = same level; a page break in the middle of a paragraph is kept, and "intentionally left blank" gets a page of its own. Text boxes become framed boxes in reading order (with bold/italic); a notice names what cannot be imported.
  The page layout per Word section comes along too: if a section’s header, footer or page background
  (colour area or single-colour page-sized image behind the text) differs, it is set at the page break before it; a
  vertically centred first section becomes the title page (with its own header and footer – if its footer holds several
  paragraphs, the upper ones go to the bottom of the title page); “Different first page” with an empty header and footer
  becomes “First page without header and footer”; a section starting on an even page becomes “Start on a left page”; a
  page holding only “This page intentionally left blank” becomes a blank page; column breaks are kept; a date field in
  the header or footer becomes {today}.
  Also: a short, fully bold line in a clearly larger font than the text (at least 2 pt, centred 1 pt; not ending in a colon)
  becomes a heading. A table of contents typed in Word (entry, dots, page number) becomes MiniMark's own table of contents.
  If sections have different margins, the smallest applies. A shaded title line with differently shaded paragraphs below it
  (e.g. the boxes of an emergency checklist) becomes a borderless full-width table – the title as header row, numbered items
  with the number in a column of its own. **Drawings** (with Extended MD) – drawing canvas, grouped shapes or single shapes
  on empty paragraphs, e.g. an Airwork sketch – become an image with shapes and text boxes on it (on a white area if there is
  no picture under them): lines and arrows (also turned), rectangles, ellipses, triangles, freeform curves and text boxes
  with frame, fill and font. If a font is missing (e.g. “Arial Narrow”), a similar one stands in.
- **Import PDF documents:** file menu › Import › “PDF Document …” (desktop app: File › Import), or simply open a `.pdf`
  file (“Open …”, “Open with”, drop it onto the window) – MiniMark recognises it and imports it. MiniMark turns it into
  a new, unsaved tab “Name.md” – with the same building blocks as the Word import:
  - **Text:** headings from the font size (a bold line in body text size stays a bold paragraph), the lines of a
    paragraph joined (also words hyphenated at line ends), bold and italic, centred text, text colours, bullet,
    numbered and check lists; lines all in a typewriter font become code blocks.
  - **Tables** from frame lines or columns lined up, with row and cell colours – also without lines (a coloured heading
    bar over white cells, numbered steps in a narrow number column, values flush right); lines set out with tab stops
    become a borderless table. A table going on on the next page stays one table. All tables can be edited.
  - **Design:** coloured boxes (heading bars, emergency boxes) as sections with a background, page colours, two-column
    pages as two-column sections, drawings made of lines (diagrams) as a picture, page breaks where the PDF page ends
    early. A printed table of contents (dot leaders or page numbers at the right, also over
    several pages, entries broken over two lines) becomes MiniMark's own table of contents – nested by outline number or indent,
    the entries linked to their headings (page numbers come from the page view). Lists of figures and tables become a list with
    the printed page numbers.
  - **Page:** page size (A4, A5, Letter …), margins (the smallest in the document), font, font size, line spacing, a
    running header or footer with the page number (as “Page {page}”) and a logo at the same place on every page. Other
    recurring headers, footers and page numbers are left out.
  - **Images** come along at their place and as wide as in the PDF, pages without text (scans) as a whole image.
  - **Scanned pages with text recognition** (an invisible text layer, e.g. from the iPhone's scan function or a scanner with
    OCR): the page comes as a picture, below it "Recognised text (page n)" – read like any other page, magazine pages in two
    or three columns too, in reading order; titles become heading 1, subheadings heading 2. The quality depends on the recognition (handwriting is often wrong); margins and
    font size are not taken from a scan. The same for PDF attachments of the AI and "With template".
  To rebuild a PDF in the style of a template: “With Template …” (next item). Uses pdf.js (Mozilla, Apache License 2.0).
- **Import HTML files:** file menu › Import › “HTML File …” (desktop app: File › Import), or simply open an `.html` file – it is
  converted like pasted HTML into a new document “Name.md” (since 1.3.9.11; before, MiniMark opened it as source text). Of a saved
  web page only the main content counts; menus, form fields and scripts are left out. Pictures from the web stay linked. The desktop
  app embeds pictures beside the file; in the browser and in Fundus they are missing (hint). Merged table cells stay merged.
- **Import LaTeX files:** file menu › Import › “LaTeX File …” (desktop app: File › Import) – converts a `.tex` file into a new
  document “Name.md”. Opening a `.tex` file still shows its source (with colours). Taken over: title, author and date (header and
  heading), chapters and sections as headings, bold, italic, typewriter, lists, formulas (stay TeX, `align` etc. as display
  formulas), tables, pictures with captions, footnotes, links, quotes, code blocks, page breaks, references to sections (as links),
  citations, umlauts and accents, and simple own commands (`\newcommand`, `\newenvironment`). Theorems from `\newtheorem` and
  equations are numbered as in LaTeX (Theorem 1, (1)); drawings from the `picture` environment are embedded as a picture. The desktop app embeds pictures beside the file; else a
  link stays. Included files (`\input`, `.bib`) are not read; layout (font sizes, spacing) is dropped – the hint names it.
- **Import with a template:** file menu › Import › “With Template …” (desktop app: File › Import). Choose a file (PDF, Word or
  Markdown) and a template (an open tab or a Markdown/Word file). On the next opening the file (with its date in
  brackets) and template of the last import are set again (after “Cancel” the earlier ones); from the AI window “Then go
  over it with the AI” is already ticked – MiniMark keeps a copy; if the file has changed since, choose it again with “Choose …”.
  MiniMark imports the file itself – content, tables and
  pictures complete – and lists what it takes from the template; each rule can be unticked: page setup (size, margins, font,
  line spacing), logo, header/footer colours and first page, header/footer text (ticked only when the file has none of its
  own), the frame of tables of the same kind (coloured boxes such as emergency boxes, tables with a heading row) and colours of
  the same part (page background, table heading, table rows, coloured sections, text – with swatches “before → after”). If you
  like, the AI then goes over it **chapter by chapter**, each time with the matching chapter of the template (the task can be
  changed). Progress is shown; “Cancel” keeps what is done. Where the AI loses text or pictures in a chapter, the import stays
  (the message names the chapters). Result: a new tab.
- **Export as Word document (`.docx`):** file menu › Export › “Export as Word document …” (desktop app: File ›
  Export › “As Word Document (.docx) …”). MiniMark asks where to save; the `.md` file stays unchanged. The content is
  exported as it appears in the editor: headings (as Word styles “Heading 1–6”, so they also show in Word’s navigation
  pane), bold/italic/underline/strikethrough, super-/subscript, code, highlighting, font, size and colour, shading,
  alignment and indents, sections with a background, links (including jumps within the document), lists with real Word
  numbering, task lists with clickable check boxes, quotes and alert boxes, code blocks, horizontal rules, tables
  (border style, cell/row colours, stripes, merged cells, row numbers, column widths, header row repeated on every page),
  images (original or set width, wrapped left/right; text boxes and tables on an image as Word text boxes over the image), footnotes as real Word footnotes, page breaks and formulas as real
  formulas you can edit in Word (chemistry too). Page size and margins are included.
  The **table of contents** becomes a real Word table of contents (including numbered tables): the page numbers come straight from
  MiniMark’s page view. If they differ in Word, e.g. after changes there: right-click the table of contents ›
  “Update Field” › “Update page numbers only”. The **page** comes along too:
  headers and footers as in page view – for the document, the first pages, the title page and per page break –
  with {page} and {pages} as Word page numbers and {today} as a Word date field; the logo at the top or bottom of every
  page; page backgrounds (as a colour area behind the text, also when printing); the title page vertically centred with
  its own header and footer – what follows “From here at the bottom of the title page” goes into the title page’s footer
  in Word and so sits at the bottom edge; “First page without header and footer”; blank pages with their notice; “Start on
  a left page” (Word inserts an empty page if needed, without the notice); two-column sections including “Right column
  from here”. Each page break becomes a Word section break for this. Images that cannot be loaded (e.g. web images
  while offline) appear as their description, and a notice says so.
  Task lists and formulas (including arrows with text above/below) come back as task lists and identical formulas when
  such a file is imported again.
  Word check boxes (content control or Developer form field) at the start of a line also become a task list; within the
  text they appear as ☐/☒ – clicking one ticks or unticks it (works for any ☐/☒ in the text).
- **Export as HTML file (`.html`):** file menu › Export › “Export as HTML file …” (desktop app: File › Export › “As HTML
  File (.html) …”). A single file with everything in it – formatting, images (embedded), formulas (as MathML, shown by
  every current browser) – e.g. for sending by mail or for a web page. Page settings (header/footer, page colours, blank
  pages) belong to pages and are left out; the title page content is centred at the start; the table of contents consists of links without page numbers.
- **Export as e-book (`.epub`):** file menu › Export › “Export as e-book (EPUB) …”. EPUB 3 for Apple Books, Thorium,
  Calibre, Tolino etc. It gets a cover picture with the document title and an empty last page (Apple Books shows a book of only one page blank otherwise). An image with text boxes and shapes is drawn into one picture together with them – they stay in place at any font size and window size of the reader; their text is kept as the picture's description. The book is split into chapters at the headings (at heading 1 if there are several, otherwise at
  heading 2); the reader’s table of contents shows chapters and sub-chapters. Images and formulas are included, page
  settings are not (an e-book has no fixed pages). Not every reader shows formulas.
- **Save:** ⌘S, **Save As:** ⇧⌘S. After saving, the undo history (⌘Z) starts afresh.
- **File changed by another program**: an orange bar appears above the document with **Load changed
  file** (the tab gets the version from disk) and **Keep my version** (the bar disappears, the tab counts as unsaved and
  overwrites the file at the next save without asking again). MiniMark never reloads on its own. If the tab has unsaved
  changes, the bar says they will be lost when loading. If another tab is affected, it shows a ⚠ and the bar appears when
  you switch to it. The desktop app notices the change immediately, the web version when you return to the window or
  switch tabs. If the change only shows when saving, MiniMark asks in the dialog **Changed outside** and gives both times: when the
  file was changed and when it was loaded or last saved here. **Overwrite** saves your version, **Cancel** writes nothing. If the
  file only has a newer date but the same content, MiniMark does not ask.
- **Close tab:** ⌘W (desktop app) or ⌥⌘W (web version). MiniMark asks if there are
  unsaved changes.
- **Reopen closed tab:** ⇧⌘T (desktop app, File menu) or ⌥⇧⌘T (web version, file menu).
  Brings back the most recently closed tabs one by one, as they were when closed, at their
  old position. The list is kept only until MiniMark is quit.
- **Duplicate tab** (File menu or right-click on the tab): opens the current content in a new, unsaved tab
  “Name copy.md” (more: “copy 2” …). Relative images and links keep working as in the original.
- **Right-clicking a tab** opens a menu with *Duplicate tab*, *Rename*, *Open …*, *Save* and *Save as …*.
- **Rename:** the name is edited right in the tab (↩ applies, Esc cancels; without an extension the previous one is kept –
  if the old name had none either, .md is added, or .txt in the text view).
  The tab is detached from its file and counts as unsaved – like a new tab: **Save** asks where to save, the previous
  file stays unchanged. This way you can start a new version without overwriting the old one.
- **Compare** (File menu):
  - **Compare tabs …** shows the current tab and a second one side by side as Markdown text;
    **Compare with saved version** shows what changed since the last save (greyed out while the file has never been saved). Each side can be
    switched at the top (any tab, and for saved files also the saved version); ⇄ swaps the sides.
  - The left side is the **master** (reference) and stays unmarked; affected lines are only lightly
    greyed there. What is marked is how the right side differs: **green** = new on the right,
    **red hatched gap** = lines of the master missing here, **red mark** in the text = words missing
    here (pointing at it names them). If only something is missing on the right, the line is light
    red instead of light green. Equal lines sit side by side.
  - ↩ or ⇧↩ (or the arrows at the top) jumps to the next or previous difference; the top shows
    how many changes and lines there are. **Changes only** folds long unchanged stretches (click
    the grey bar to show them again).
  - Image data (embedded pictures) appears as a folded field “▸ image data PNG · 154 KB”; a click shows the data, a
    second click folds it again. The same picture on both sides counts as unchanged; with **Changes only** such lines
    are folded even next to a change.
  - When it ends, the editor shows the line last looked at, at the same height, with the cursor there: the clicked
    line, else the current difference, else the line in the upper third. Double-click a line to go there directly
    (when the active tab is one of the two sides).
  - Comparing never changes the text. Esc, ✕, switching tabs or an editing command ends it.
- **Switch tabs:** ⌘1 to ⌘9 (desktop app, ⌘9 = last tab) or ⌃1 to ⌃9 (web version),
  ⌃⇥ and ⌃⇧⇥ (desktop app).
- **Session:** All tabs are back at the next start. MiniMark offers to restore unsaved
  changes from an interrupted session. If a file can no longer be found (moved, renamed, deleted), its name in
  the tab is shown **in red italics**.
- **Print:** ⌘P or the printer button.

## 4. Writing and formatting

**Paragraph style** (drop-down on the left, ⇧⌘N for normal paragraph as in Word, ⌥⌘1 … ⌥⌘6 heading, ⌥⌘7 quote, ⌥⌘8 code block): paragraph, heading 1–6, quote,
code block, formula. The list shows every style in its own font and look; arrow keys and ↩ choose by keyboard too.

**Line break within a paragraph:** ⇧↩. Saved as two spaces at the end of the line; every further break
right after it as `\` alone on the line (so several empty lines survive, GitHub shows them the same way),
breaks at the end of a paragraph as `<br>`.

**Text formats:**

| Button / shortcut | Result in the file |
|---|---|
| Bold ⌘B | `**bold**` |
| Italic ⌘I | `*italic*` |
| Underline ⌘U | `<ins>…</ins>` |
| Strikethrough ⇧⌘X | `~~…~~` |
| Highlight (yellow background) | `==…==` – not on GitHub; there use `<mark>…</mark>` (kept as is) |
| Subscript ⌃⌘T, superscript ⌃⌘H (Windows/Linux: Ctrl+=, Ctrl+Shift+=) | `<sub>…</sub>`, `<sup>…</sup>` (H₂O, m²) |
| Key | `<kbd>…</kbd>` (e.g. ⌘C) |
| Code ⇧⌘K | `` `code` `` |

**Typing Markdown directly:** `**text**`, `*text*`, `~~text~~`, `==text==` and `` `text` `` are
formatted as you type the last character. `# ` to `###### ` at the start of a line
makes a heading, `- ` or `1. ` a list (also `100. ` – the list then starts at 100), `[ ] ` a checklist, `> ` a quote. A web address
becomes a link after the space. ⌘Z right afterwards brings back what you typed (as in Word).

**AutoCorrect** (as in Word; switch it on/off in the spell-check menu of the toolbar or in the settings, when it is on, the button's icon shows a small orange spark at the bottom right; the tooltip shows both states): while typing, "…" and '…' become the quotation marks of the language of the paragraph, section or document (English “…” ‘…’, German „…“ ‚…‘, French « … », Italian/Spanish «…»; if the document is empty or its language can't be detected, the interface language applies; a language fixed in spell check takes precedence), an apostrophe becomes ’, ` - ` or ` -- ` between words becomes the dash –, `...` becomes …, (c) (r) (tm) become © ® ™ and 1/2, 1/4, 3/4 become ½ ¼ ¾. ⌘Z right afterwards undoes the replacement.

**Line and column** in the status bar: the line is the line in the Markdown file (as in the text view). In the normal view the column counts as on screen – from the start of the visible, wrapped line; the indent of a paragraph or block counts too (per step as many characters as the tab width). So the bar before a block indented by 4 characters is in column 5. In the text view both count as in the file.

**Detected language:** the status bar at the bottom shows, next to line and column, the language at the cursor – that of the paragraph, for short paragraphs that of the section (heading to heading), otherwise that of the document. “(fixed)” means chosen in spell check; “(interface)”: not detected, the interface language applies.

**Indent and outdent (⇥ / ⇧⇥) – one rule per cursor position:**

| Cursor | ⇥ / ⇧⇥ |
|---|---|
| before a block (code block, table, image, formula, rule, table of contents, quote, alert box) | the whole block including content one tab width in or out |
| at the start of a paragraph or heading, or a selection over several lines | the lines one tab width in or out (Extended MD) |
| within the text | tab character (saved as `&#9;`), as in Word |
| in a list item | one level down or up; if the first item is included, the whole list moves in or out |
| in a code block with a selection | selected lines snap to the next or previous tab stop (with 4: 2 → 4 → 8, 6 → 4 → 0); the block stays put |
| in a code block without a selection | ⇥ fills up to the next tab stop, ⇧⇥ moves the line to the previous one |
| in a table cell | next or previous cell |

Selection across several blocks (e.g. paragraph, code block and list): each block follows its own rule – list items change level (first item included: the whole list), paragraphs and blocks move as a whole by one tab width. **Choosing objects:** clicking left of a block places the cursor before it; **⌘-click** (Windows/Linux: Ctrl-click) left or right of another block adds it to the selection (blue frame), a second ⌘-click removes it again. This works the same for all objects – code block, table, quote, alert box, formula, image, table of contents, rule, break – including those without a handle of their own. Esc or a click into the text ends the selection; ⌫ deletes all chosen, ⌘C/⌘X copies or cuts them.
**“Increase/decrease indent” buttons** (and the Format menu) follow the same rules as ⇥/⇧⇥ – just without a tab character within text: at the cursor before a block the block moves, with chosen objects all of them, in a code block the line of the cursor or the selected lines.
**Several objects:** objects chosen this way, tables and images chosen with ⌘- or ⇧-click, one selected object, or a selection across several blocks (e.g. from the cursor before a code block with ⇧↓) – ⇥/⇧⇥ indents or outdents all chosen objects, as one step for ⌘Z. Fully selected code blocks and quotes show a frame. Outdenting stops at 0; ⇥ never leaves the text. ↩ in an indented line (paragraph or code) keeps the indent.
**Cursor before a block:** ↓ (or → at the end of a line) from the line above places it to the left of the block (vertical bar; a thin frame shows which block moves with ⇥); the next ↓ goes inside (first code line, first cell); ↑ from the first line inside goes back before it. Clicking left of the block also places it there. ↩ or typing there adds a new line before the block.
**Cursor after a block:** likewise, ↓ in the last line of a code block, quote or table (or → at the end) first stops after the block; ↑ or ← from the line below also comes there first, the next step goes into the last line. Clicking right of a block (table, image, formula, rule …) places the cursor after it. When the bar is before or after a block, the block is chosen (frame). Deleting works like with a character in the direction of deletion: **after** the block ⌫ removes the block, **before** the block Delete removes it (⌘Z brings it back). In the other direction ⌫ before the block deletes the character to its left and the block moves up (an empty line before it disappears; if a block is before it, that one gets chosen); Delete after the block deletes the character to the right accordingly. ⌘C/⌘X copy or cut it, ⇥/⇧⇥ indent or outdent it, ↩ or typing adds a new line before or after it.
**Choosing objects – the same for all:** Every object – image on its own line, wrapped image, image and formula in the text, formula, table, code block, quote/alert, rule, break, table of contents – is either not chosen or chosen. Chosen means: a frame and a big bar on the left or right; the bar shows where typing, ↩ and ⌘V go. **Mouse:** a click chooses wherever the move pointer ✥ appears (bar on the nearer side) – on the whole object, or for table, code block and quote in the narrow band around the frame, on all four sides; inside, the text cursor stays. The same for a click in the page margin beside it (bar on that side; a wrapped image on its own side), ✥ (bar on the left), … and right-click (chooses and opens the menu). For tables, marking columns/rows, “+”/“×” and dragging width or height (last column on the right, last row at the bottom) lie outside this band. ⌘-click (Windows/Linux: Ctrl-click) or ⇧-click chooses several – an object already chosen is included; several have frames but no bar. **Keyboard:** → from the line before chooses at once (bar on the left), the next → moves the bar to the right, the next moves on (table, code and quote: through their text in between); ← exactly the other way, ↓ like →, ↑ like ←. Images and formulas in the text and wrapped images work the same. Several chosen: ←/↑ keeps only the first (bar left), →/↓ only the last (bar right). **At the bar:** typing or ↩ adds a new paragraph on that side for an object on its own line; for an object in the text the text goes right beside it. ⌫ deletes the object when the bar is on the right, Delete when it is on the left – the other way the key acts on the neighbour (like a character). ⇥/⇧⇥ indents/outdents the whole object (object in the text: its paragraph); it stays chosen and keeps its size. ⌘X cuts (an indent left empty goes too), ⌘V at the bar pastes after it (bar right) or before it (bar left) – the pasted object is then chosen (bar right), so another ⌘V puts the next copy after it; it keeps its own indent and stays in a list item. ⌘Z undoes each of these completely, with choice and bar as before. **Several together sideways (Extended MD):** grab several chosen objects at ✥ or the object itself and drag horizontally first – all move by the same distance and stay at their place in the text; the group snaps to left, centre, right and its starting position (green line), Esc cancels. Dragged vertically first, they move as a block between paragraphs as before. **Moving with the arrow keys (as in Word):** freely placed objects and shapes and text boxes on a picture move 1 mm with each arrow key while chosen, with ⌘ (Windows/Linux: Ctrl) + arrow key 0.1 mm – several chosen ones together. An image (alone in its line), table, formula etc. chosen with a click and not yet freely placed becomes freely placed with the first press. The arrow keys move only objects chosen with a click. Freely placed objects in the text jump with ↑/↓ from gap to gap between the paragraphs and then sit there in the text too (as when dragging); shapes and text boxes on pictures move vertically by the millimetre too. When the object lines up with an edge, the middle or another object, the green guide lines show it. One ⌘Z takes back a series of such presses, Esc puts the cursor behind the object. Objects reached with the arrow keys (mark beside them) keep the arrow keys for the cursor (as above).

**Dragging the object itself:** image, formula, table of contents, rule, break and HTML block can be grabbed anywhere –
the pointer shows the move cursor, a click chooses, pressing and moving drags. Code block,
table, quote and alert box are grabbed at the edge (the frame and a narrow strip inside, where the move cursor appears);
inside, the text cursor stays and dragging selects text. A click on the edge chooses it (bar on the nearer side); a right-click there – or on a resize handle – chooses it and opens its menu.

**Rules for dragging – the same for all objects**:
- **The pointer decides where it goes** – the blue line or mark shows it; also when placing freely.
- **Objects on their own line** (formula, image, table, code block, quote, alert box, contents, rule, break) land as a
  block between other blocks; with Extended MD narrow ones can also be placed freely sideways – also several selected
  ones together; ⌥ when releasing makes copies, the originals stay.
- **Objects in the text** (image or formula within a paragraph) land at the text position under the pointer. The inline
  formula also has the frame, ✥ and … and can be dragged. An image in the text is not turned into a wrapped image when
  dragged – choose “Image left/right” in the image menu for that.
- **⌘-click** adds any object or removes it again – at the margin, on ✥ or on the object itself.
- **Arrow keys:** ↓ stops before an object (bar before it), ↑ from below after it. The next step goes inside code
  blocks, tables, quotes and alert boxes, for all other objects to the other side – only then it moves on.
- **⌥ when releasing** always copies – when moving as when placing freely.
- **Several** chosen: only objects in the text → to the text position; otherwise all as blocks one below the other
  (objects in the text get a paragraph of their own).

**Choosing several:** ⌘-click (⇧-click: range) in the margin, on ✥, on the object itself or on the edge of a code
block, table or quote adds it or removes it again – with the key held nothing is dragged. The ways can be mixed: an object first chosen
by a click in the margin (without key) stays included at the first ⌘-click on another one. Copying, cutting and dragging always take several objects in
document order – no matter in which order they were clicked.

**Dragging several objects:** with several objects chosen by ⌘-click, drag one of them (by the object, its edge or ✥) –
all move together, in their order, to the new place (⌥ when releasing: copy); afterwards they stay chosen. Dragged sideways, the object you hold with the mouse is the **master**: it snaps like a single object (text margins, page centre, starting position, left/right edge and centre of the nearest fixed object above it, with a green line) and can use the whole text width for that. The others move by the same distance; one that reaches the text margin stops there. Only images or
inline formulas land at the text position under the pointer, otherwise all come as blocks one below the other. A click
without dragging chooses only that object. ⌘Z undoes the move in one step – also while a handle (✥, …, a size handle) still has the focus. A code block keeps the same width wherever it goes: placed freely, snapped to the centre or right, and as an ⌥ copy. Snapped left it becomes a normal full-width code block again.

**Frames and buttons – the same for all objects** (code block, quote, alert box, table, formula, image, table of contents, rule, break):
- **Mouse over or next to it:** a thin, rounded frame; left of the top-left corner **✥** (move), right of the top-right
  corner **…** (the object's menu).
- **Chosen** (click in the margin, click on ✥, bar before/after it, ⌘-click): a stronger frame with a light blue
  background; the buttons stay at the object even when the mouse is elsewhere (with one object chosen).
- **Included in a text selection:** the same frame, area in the selection colour.
- **✥:** click chooses the object (⌘ or ⇧ adds more); dragging moves it elsewhere (⌥ when releasing: copy, Esc cancels).
  With Extended MD, images and tables are placed freely – as when dragging the image itself; the anchor ⚓
  attaches them to another place in the text. Right-click on ✥ = menu.
- **…:** the same menu as right-clicking the object (table: table menu, formula: edit, contents: update, code block:
  language and copy code, image: alt text, size etc.; always cut, copy, delete).
- A table without lines additionally shows its cell grid dashed on hover. An image's badge (embedded, linked, web) sits at
  its bottom-left corner. Inline formulas get a fine frame on hover.
**Belonging to list items:** paragraphs, code blocks, tables etc. that really belong to a list item show a fine vertical line to their left. Without the line, the block is only indented and does not belong to the item above (numbering restarts after it). The line is display only; it is neither saved nor printed.
**Images and tables** keep their size when indented: they move to the right (as in Word, into the right margin if needed) instead of getting narrower. Only the indent is saved.
**Tab width:** document properties › “Tab width (characters)”, default 4. One indent step for paragraphs and blocks is as wide as the tab width in characters. If nothing is set and the code blocks are consistently indented by 2 (or 3) spaces, that width applies; the Word import then enters it.

**As in Word** (Extended MD): alignment ⌘L / ⌘E / ⌘R / ⌘J (left, centre, right, justify), grow font ⇧⌘. and shrink ⇧⌘,, clear formatting ⌃Space. **Copy format:** ⇧⌘C remembers the character format at the cursor (bold, italic, colour, font, size …), ⇧⌘V applies it to the selection or the word at the cursor; with whole paragraphs selected, the paragraph style and alignment too.

**Lists:** numbered list ⇧⌘7, bullet list ⇧⌘L (or ⇧⌘8), checklist ⇧⌘9. ⇥ indents, ⇧⇥ outdents. ⌫ at the start of a list item first removes only the bullet (in a checklist only that item's box – the other boxes and ticks stay), a second ⌫ joins the text to the previous paragraph (as in Word).

**Horizontal rule:** ⇧⌘- or `---` followed by ↩.

**Code block:** Use “+ Language” to choose the programming language (e.g. js, python, bash, php, sql). The code then gets
syntax colours. The language is shown at the top right of the block; the copy symbol to its left (on hover) puts the whole code on the clipboard – in the views without editing too: reading mode (`view=1`, e.g. in Fundus), page view and standard Markdown view; without a mouse it always shows there. A block split over several pages is copied completely. A line in a list item turned into a code block stays in the item and starts at its indent. Several list items turned into a code block keep only their text (one line per item, no numbers); the block sits in the item above. Inside a code block the list buttons have no effect. Switching off the numbering (or bullets) of a sub-item turns it into a normal paragraph in the parent item at the same place – e.g. an explanatory line between two code blocks. An indented paragraph turned into a code block (or quote …) keeps its indent.

**Multiple selections** (markup view only): Dragging or double-clicking with ⌘ held
down adds more ranges. Formatting (including paragraph style and quote), deleting and
translating then apply to all selected ranges. Clicking the same format button again turns
the format off everywhere.

**Objects like a character:** Images, formulas, tables, horizontal rules, page breaks and lists of contents on their own
line behave like a single character standing alone on its line.
- **Arrow keys:** → moves from the end of a line first to the left of the object (the cursor blinks there), then – through
  the cells for tables – to its right and on to the next line; ← does the same backwards. ↓ and ↑ go line by line, in
  tables row by row in the same column. You can walk through the whole document with the arrow keys and select with ⇧.
- **Next to an object:** ↩ inserts an empty line on that side (right: below, left: above), typing starts a new line there.
  ⌫ on the right or Delete on the left first selects the object, a second press deletes it. ⌫ at the start of the line
  below an object removes an empty line or jumps behind the object. ⌘V pastes as a new line.
- **Inserting next to an object:** when the bar is at an object (also after a click: left half = left, right half = right), whatever
  you insert goes exactly to that side – horizontal rule, page break, spacing, table, table of contents and list of images as a block of
  their own, footnote, emoji, image and link in a new line of their own. With several objects chosen by ⌘-click it goes before the last one
  chosen. Paragraph and text formats (heading, lists, quote, alert, style, bold …) are greyed there – they apply to text, not to objects.
  A horizontal rule in a table cell or code block goes directly after it, like a page break.
- **Click:** a click selects an image or formula – with a frame, any previous selection is cleared (⌘-click: several; ⇧-click on an inline formula selects everything from the selected one up to it, text included); clicking beside a formula on its own line puts the cursor there. Edit by
  double-click an image: alt text; double-click a formula or right-click › “Edit formula …”: edit the formula.
- **Selecting across objects:** an object (image, formula, table, rule, page break, spacing, contents list) lying entirely inside the
  selection gets a frame in the selection colour – so you can see it is included when copying, cutting or deleting.
- **Right-clicking an object** (image, formula, table, rule, page break, contents list): “Edit …” at the top where there is
  something to edit, then always Cut, Copy, Delete for the object as a whole, then its special entries.
- **Moving:** formulas on their own line and rules have ✥ at the top left, like all objects – click
  selects (blue frame; several with ⌘ or ⇧; ⌘C/⌘X copies or cuts the whole block, ⌘V pastes it), right-click shows the object's menu, dragging moves (⌥ when releasing: copy, Esc cancels).
- **Pasting** a table or formula into the middle of a paragraph splits it at the cursor. Copying out of a table takes the
  affected rows completely.
- **New line between objects:** click into the margin right (or left) of the object – the cursor stands beside it – then ↩.
- **With the mouse next to sections and footnotes:** when a section (e.g. two columns) or a footnote text directly borders an object,
  a blue line with “＋ Paragraph” (centred) appears in the seam between them; clicking it inserts an empty paragraph. The line appears only over the text (not over the toolbar or a grip)
  and disappears when you type; right-clicking it opens the menu of the spot underneath. New lines left empty are not written to the file.

**Copying:** Spaces at the start or end of the selection are copied and pasted along with the text; part of a bold or italic text keeps its formatting.

**Undo/redo:** ⌘Z / ⇧⌘Z (Windows/Linux also Ctrl+Y). This also covers changes MiniMark
makes itself, such as an inserted list or embedded images. The history is kept when switching between M↓ and T↓ –
⌘Z also undoes changes made in the other view.

## 5. Links, sections and anchors

- **Insert/edit link:** ⌘K or the link button. The dialog has the link text and the
  address. Type `#` and MiniMark suggests the document's sections. An empty address
  removes the link.
- **Open a link:** ⌘-click. Web and e-mail addresses open in the browser or mail
  program, by default after asking (can be switched off in the settings). Hovering
  over a link shows where it leads.
- **Right-clicking a link:** menu with **Edit link …** (the same dialog as ⌘K), **Open link …** and **Remove link**
  (the text stays). If the word under the mouse pointer is marked by the spell checker, its suggestions appear instead.
- **Links without text** (`[](https://…)`, e.g. from converted web pages where the link was around an image):
  MiniMark shows them as a small symbol in link colour: a globe for web and e-mail addresses, a chain for local
  links and sections. They behave like any link (tooltip, ⌘-click, right-click). An empty link text in the edit
  dialog turns a link into such a symbol. The file stays unchanged.
- **Section links** (`[Text](#section)`): An orange chain symbol follows the link.
  Clicking it jumps to the section, as does ⌘-click on the link. Anchors are derived
  from the heading as on GitHub. Chain and globe symbols (links, headings, anchors) appear on screen only – never in print, PDF, Word, HTML or EPUB.
- **Headings:** Each heading has an orange chain symbol on its right. Clicking it scrolls
  the heading to the top and copies the link `#anchor` to the clipboard. Selecting with the mouse across the symbol does not jump.
- **Custom anchors:** `<a id="name"></a>` or `<a name="name"></a>` appear as a small
  chain symbol and are targets for `#name` links. They are invisible on GitHub.
  An anchor directly before an image or object belongs to it: the chain symbol sits at the object's lower right, and when the object is moved (freely, wrapped, to another place) the anchor moves with it. A copy (⌥-drag, copy and paste) automatically gets its own anchor. An existing list of figures is updated at once, also when images are added or deleted; one ⌘Z undoes the copy together with the update.
- **Copying links:** A single link (also a paragraph, list item or cell with nothing but a link) arrives as its address in plain text and as a link in formatted text. Within longer text, addresses come without `< >`, links with a name as `[name](address)`. Pasted into MiniMark, the link keeps its name.
- **Relative links** (`docs/file.md`, `../plan.pdf`, `/README.md#section`), desktop app
  only:
  - `.md` files open in a tab and jump to the section if one is given.
  - Other files open with their default program if they are documents, images, sound or video (e.g. PDF, Word,
    Excel, PowerPoint, Pages, text, CSV, HTML, images, MP3, MP4, ZIP) – folders too. Everything else – programs,
    scripts, shortcuts such as `.webloc` or `.terminal`, unknown types – is never started, only shown in its folder.
  - A path starting with `/` refers to the project folder, i.e. the folder containing
    `.git`.
- **Back/forward after a jump:**
  - Mac: ⌥⌘← and ⌥⌘→.
  - Windows/Linux: Alt+← and Alt+→.
  - Also the mouse back/forward buttons and the buttons at the bottom right of the text area:
    **‹** (back) and **›** (forward) always appear together after a jump; the one that cannot be used
    is greyed out. After
    4 seconds they become nearly transparent; pointing at them shows them fully again.
  - Also in **page view**: after a click in the table of contents, **‹** and **›** take you back to where you were and
    forward again.

## 6. Images

### The image dialog

One dialog for everything around images: inserting, double-clicking the badge at the lower left of an image (see below) and “All images …”. A double-click on the image itself only opens the small field for the alt text.
- **Grey box at the top:** shows what the image is **now** (web address, embedded, linked – possibly “file missing”)
  or what is being inserted.
- **Actions:**
  - **Embed in Document** (“embed” for short): The image becomes part of the `.md` file. The file is self-contained but larger.
  - **Save as Image File next to the .md** (“link” for short): The image file lives in the **Local target folder relative to the .md file** (prefilled `pics`) and the
    `.md` contains the relative path – this is how GitHub does it. MiniMark creates the file there: copied,
    downloaded or written from the embedded data. Existing files are never overwritten (then `name-2`). A dragged
    file that already lies in the folder of the `.md` (or below) is linked directly.
  - **Keep as is** (existing images only): only changes description, width or size reduction.
- **Link** needs the desktop app and a saved `.md` file; otherwise it is greyed out and a yellow warning says why.
- **The blue button says what happens:** the same as the chosen action or, for “Keep as is”, “Apply”.
- **Preselected:** “Keep as is” for existing images, “Embed” for new images.
- **Fields appear only when needed:**
  - **Local target folder** – for “Link”.
  - **Base address for loading the images** (e.g. `https://docs.github.com/`) – when a linked image is not next to
    the `.md` (or in the web version, which cannot read local files); the resulting download address is shown below.
  - **Description (alt text)** and **Width (display)** – for an existing image. Square brackets are allowed in pairs.
    Width in pixels or percent, empty = original size; with a width the image is saved as `<img … width>`.
  - **Reduce image file** – for new images (“Embed”) and embedded images: unchanged, text width (sharp on Retina),
    50 % or a custom width in pixels. The file really gets smaller. If it would get larger (typical for screenshots
    with few colours), it stays unchanged and a note appears.
- **Embed all n images / Link all n images locally** (bottom left, for “Embed” or “Link”): applies the action to all
  matching images right away.

### Inserting

With the image button, by dragging from Finder/Explorer or from a browser, or by pasting from the clipboard – always
with the image dialog (Embed or Link). When dragging, MiniMark comes to the front.
- **Image from a browser:** MiniMark downloads it and then asks. If it cannot be downloaded (in the web version many
  sites do not allow it), it is inserted with its web address and a note appears.

### Selecting an image

Clicking an image selects it (blue frame); ⌘ adds more images, ⇧ all images up to this one (right-click: embed, link, text wrapping, border for all). **Border** (right-click the image › Borders, in the desktop app also Format › Picture › Border): weight (None, 0.5 / 1 / 1.5 / 2 / 3 pt or any; “No border” in the app menu), line (solid, dashed, dotted) and colour – like the picture border in Word; also in page view, PDF, HTML, e-book and Word. **Replace image …** (right-click the image) puts another image from a file
in the same place: it keeps about the same size (same area), only the proportions adapt; embedded stays embedded, a linked
image gets the new file in the same folder (desktop app). As with a selected table, **↩** inserts an empty line above it,
**Delete/⌫** removes the image, **Alignment** puts the whole image left, centre or right, **Esc** ends the selection.

**Resizing:** A selected image has the same handles as a table: four corners and one in the middle of the right edge (horizontal only). Dragging changes the size while keeping the proportions;
a label shows the size in pixels. The width is saved as with “Width (display)” in the image dialog. Dragging a left
corner keeps the right edge in place. With Extended MD the image stays there on release (it becomes freely
placed, as if moved); without, it returns to its alignment (left, centre, right). Double-click a
handle to return to the original size.

### Right-clicking an image

As in Word: size and position are set by dragging, the menu holds the rest: **Alt text …** (a small field
right at the image – also by **double-clicking** the image; ↩ applies, Esc or × at the top right cancels; clicking elsewhere does nothing), cut/copy/
delete, **Replace image …**, **Compress image …** (reduces an embedded image file to the size shown at double resolution so
it stays sharp on Retina; shows size and data before → after; the display in the document stays the same) and **Store as:
Embedded | Linked** (no dialog, using the last target folder, otherwise `pics`, and the last base address; if an image
with a relative path needs a base address that is not known yet, the image dialog opens). Below that the text-wrapping
options. Options that are not possible (already embedded, already linked, unsaved file, nothing to compress) are greyed out.

### Text boxes on an image

For labelling an image, e.g. a sketch or a traffic-circuit chart. **Right-click the image › Insert text box** (or click the image and use the text box button in the toolbar “Insert”) (also in the
app menu Format › Image) creates a text box at the click point; the placeholder “Text” is selected and replaced as you
type. Possible on all images in the text – own line, freely placed, wrapped or in the middle of a line of text;
extended formatting only. One image can carry several text boxes.

- **Choose and move:** grab the edge of the text box or its ✥ handle and drag; a click chooses it, “…” opens its menu. Between images it follows the mouse; dropped beside them, it lands at the nearest place on its own image. It stays on its image and snaps to the image edges, the image centre
  and the edges of the other text boxes (green lines). Dragged onto another image, it then belongs to that one. ⌥ on
  release: copy. Esc cancels. Text boxes of one image chosen with ⌘-click move together.
- **Width:** drag the handles (at most up to the image edge). Without a width of its own, the box is as wide as its text.
- **Look:** right-click into the text box or app menu Format › Text Box, laid out like the table menu: background (colour
  see “Colours”) and border (weight, line style and colour as for every object, see “Lines”). On a dark background the
  text turns white by itself. A new text box looks like the one last styled or written in: background,
  border and the text format at the cursor (font, size, colour, bold, italic …). This holds per tab; in a new tab the first box is
  transparent, without border, with plain text. The text in the box (font, size, bold …) is formatted with the toolbar, as in tables.
- **Format whole boxes:** clicking a text box or shape (several with ⌘-click or a frame) is enough – font
  size (also larger/smaller), font, bold, italic, text colour, background and “Remove formatting” in the toolbar, and line, line
  width and fill in the right-click menu act on all chosen boxes or shapes, without marking the text in them. For shapes the
  text colour sets the line colour.
- **Overlapping text boxes:** the later one lies on top. A click on a partly covered box brings it up (to write in it or grab it);
  “Send to Back” (right-click or Format › Text Box) puts it under the others again. The same holds for tables on an image.
- **Copy:** ⌘C and ⌘V. The target is the image you last pointed at since ⌘C (or the last ⌘V) – with the mouse or by moving the
  document under the pointer with wheel or trackpad; the copy goes there at the pointer's spot, on its own image too. Scrolling done
  by the app itself (⌘Z, jump to the caret) does not change the target. Without pointing anew each further copy goes 20 pixels down
  and right of the last one or the original. The same holds for tables on images. Several chosen boxes (⌘-click) keep their arrangement;
  their top left corner goes to the pointer. If a copy lands wrongly: Help › Show paste log (⌘C/⌘V) –
  the file `einsetzen.log` describes every step.
- **Table on an image:** a text box holding a table. Right-click the image › “Insert table” (also Insert › Table on
  Image), drag a table completely onto an image (⌥: copy; only partly over it, it lands beside it as before), or ⌘C a table,
  move the mouse onto an image and ⌘V. The table tools work inside as usual; page view, print and PDF show it on the image.
- **App menu:** Insert › Text Box on Image (on the chosen image) and Format › Text Box (insert and look).
- **With the image:** the text box hangs on the image's jump anchor (the image gets one automatically if needed). It moves
  with the image, is copied with it and deleted with it – one ⌘Z brings both back.
- **In the file** it is a section right after the image: `<div data-textfeld="img-3 12.5 40">` (jump anchor, left and top
  in % of the image), then the text and `</div>`. Other programs show the text below the image.
- Page view, print and PDF show the text box on the image. Word export places it as a Word text box over the image.

### Shapes and arrows on an image

For drawing into an image, e.g. a circle around a spot or an arrow pointing at it. **Right-click the image › Insert shape ›**
(desktop app: Insert › Shape on Image; toolbar “Insert”: the arrow button, once an image is clicked): rectangle, rounded rectangle, ellipse, triangle, line, arrow, double arrow. Extended MD
only. Like text boxes, shapes belong to their image: they move with it and are copied and deleted together with it.

- **App menu** (desktop app): Format › Shape – shape, line and fill of the chosen shape as in the right-click menu.
- **Image size:** making an image with text boxes or shapes larger or smaller makes their text, box width and lines grow or shrink
  along – already while dragging.
- **Colours:** the same everywhere – object menus, toolbar and app menu: “None” or “Automatic” (table lines: “Standard (grey)”), a row
  with the colours used last (shared by all objects) and **Colour …**. That opens MiniMark's colour dialog with the swatches for the
  purpose – backgrounds and fills: Soft, Strong (good for printing) and White to black; lines and text: the strong colours and White to
  black –, a field for the colour value (e.g. `#1e88e5`), “Recently used” and the colour wheel for the system picker; for
  backgrounds and fills the “Opacity” slider sets the see-through part (also for a colour from the system picker). ↩ or OK applies the colour shown
  (unchanged too), Esc or Cancel changes nothing; double-clicking a swatch applies it at once. The dialog starts with the
  current colour and opacity; without one “None” is chosen (text colour: “Automatic”, table lines: “Standard (grey)”). For table
  backgrounds the choice cell/row/column/table/stripes is at its top, preset to what is chosen (whole rows or columns by their head, the whole
  table, else the cell). The dialog opens beside the object (right, left, below or above) inside the document area without covering it. Every colour in the
  dialog shows on the object at once as a preview; OK keeps it (one ⌘Z step), Cancel restores the previous state. Several separately marked passages all
  get the colour.
- **Lines:** text box frames, shape lines, picture borders and table lines are set the same way everywhere, in points (pt):
  weight None · 0.5 · 1 · 1.5 · 2 · 3 pt, below it a field for any weight (0.1 to 5 pt, comma or point; ↩ applies; “Other
  weight …” in the app menu), line style solid, dashed or dotted and the colour (see “Colours”). “None” (struck-through icon) removes the line;
  its colour is kept and comes back with the next weight. “Colour …” starts with the object's current colour. Older values (e.g. 1 px) show
  converted to pt; new settings are saved in pt, Word import included.
- **Line colour without line:** an object without line or border that gets a line colour or style gets a 1 pt line – a table
  without borders gets the outer border only.
- **Zoom:** an image with text boxes or shapes keeps its size when zooming – everything on it stays as it is; the text around
  it gets larger or smaller.
- **Choose and move:** a click on the shape (for lines and arrows on the line itself including the head; for areas without
  fill, as in Word, on the outline – the inside lets the click through to what lies under it) chooses it; dragging moves it on the image,
  also onto another image. ⌘C/⌘V, Delete, ⌘Z and “Send to Back” as for text boxes.
- **Size:** areas have handles at the corners and edges (⇧ at a corner: square or circle). Lines and arrows have one handle at
  each end; the other end stays (⇧: in 45° steps).
- **Look** (right-click the shape): **Shape** changes the kind, **Line** sets weight, line style and colour (see “Lines”), **Fill**
  (see “Colours”); the “Opacity” slider in the colour dialog keeps the image under it visible. Copied or dragged onto another image, a
  shape keeps its size in pixels (a circle stays a circle). The next new shape in this tab looks the same; the first one is red, 1 pt,
  without fill.
- Page view, printing, PDF and Word export show the shapes in place; in Word they are real Word shapes. Other Markdown programs
  do not show them.

### Image badge

When you hover over an image, a small badge at the lower left shows how it is included:

- anchor: embedded
- chain: linked (red when the file is missing)
- globe: web address
- dashed square: placeholder, showing the linked image

The badge updates immediately after a change.

**Missing image file:** The image gets a red dashed frame.

**Placeholders from saved web pages:** When a web page is saved as Markdown, an image is
often just a grey stand-in image, and the real image is the link around it.
- **Display:** MiniMark shows such images with the linked real image. The file stays
  unchanged. The badge shows a dashed square.
- **Repair:** by double-clicking (embed or save as a file) or in the “Embed All Linked
  Images …” dialog with the option “Replace placeholders with the linked image”. The real
  image is downloaded and embedded or saved, and the link around it is removed.
- **Damaged references** (with inserted `\[` `\]`, from very old MiniMark versions): when you open such a file, MiniMark
  offers to repair them; the file only changes when you save.

**Reload images** (desktop app): ⇧⌘R or View › Reload Images reloads all linked images
from disk. Cursor and scroll position stay where they are.

### Embed or link all images

Tools › “Embed all linked images …” (web version: File menu) opens the image dialog for all images of the document,
with an overview (how many with a web address, linked, missing, embedded):
- **Embed:** all images with a web address or a relative path are embedded.
- **Link** (desktop app, saved file): all images become files in the target folder – downloaded, loaded from the base
  address for missing paths, or written from embedded data. Images already next to the `.md` stay unchanged.
- **Base address** appears when linked files are missing; `image.png` and `/image.png` are both appended.
- **Replace placeholders with the linked image** appears when there are placeholders.

MiniMark remembers base address and target folder. ⌘Z undoes everything in one step; files already saved stay. The
web version can only download images from the internet if the server allows it.

## 7. Tables

- **Insert:** table button › “Insert table …” and choose the size. The first row is the
  header row.
- **Table menu:** insert or delete rows and columns, delete the table, **Table → Text**: each table row becomes a line of text, exactly one tab separates two cells
  (as in Word). Empty cells keep their column free – two tabs in a row –, at the end of a row they are dropped. With
  Extended MD the lines get a common tab width (widest column plus some space) so the columns line up; without
  it the normal tab stops apply.
  completely empty rows are dropped; bold, links etc. in the cells stay. ⌘Z undoes it.
  **Text → Table** (appears instead when paragraphs or list items outside a table are selected; the list mark does not become cell text): each selected line becomes a table row,
  tabs separate the columns; the column follows from the **number of tabs** before it (two in a row = an empty cell
  between, leading tabs = empty cells before) – not from the position on screen. The first line becomes the header row. So “Table → Text” and back
  gives the same table again. The menu only shows the entry that currently applies: “Table → Text” when the cursor or a selection is in a table or the table is chosen via its handle; “Text → Table” only for selected paragraphs outside tables. Both are also in the right-click menu: “Table → Text” when right-clicking into a table (below “Delete table”), “Text → Table” when right-clicking selected text.
- **Column alignment:** left, centre or right, via the alignment button.
- **Selecting a whole table:** move the mouse over the table – ✥ (four arrows) appears at the top left. Clicking it
  selects the whole table (blue frame). Then:
  - **↩** inserts an empty line above it; the table moves down and stays selected. This is how you get between an image
    and a table that follow each other directly.
  - **Delete/⌫** removes the table (⌘Z brings it back).
  - **Alignment** (left, centre, right) applies to the whole table instead of one column.
  - Arrow keys put the cursor before it or into the first cell, **Esc** ends the selection.
  - **Several tables:** hold ⌘ and click ✥ of further tables (again: deselect); with ⇧ all tables from the last one clicked up to this one are
    selected (as in the Finder). Right-clicking in one of the selected tables
    changes borders, lines, numbering, full width, stripes, compact rows etc. for all of them at once (“For 3 selected
    tables”); alignment and Delete also apply to all.
  - Empty lines in the middle of the document are kept as **spacer lines** (a line `<br>` in the file; GitHub shows an
    empty line there too). Only empty lines at the very end are not saved.
- **Edge icons:** with the mouse at the top edge of a table right at a column border, a blue **+** appears (insert a
  column there); the same at the left edge at a row border for rows. A red **×** appears – the same for rows and columns – only
  once the row or column is selected (click right beside the row or above the column): for rows at the far left beside the row,
  for columns in the strip above the table at the right of the column. A click further left in the margin always chooses the whole table. If the row/column is part of a selection, the **×** deletes all selected ones. A dashed
  frame shows which table “+” and “×” belong to.
- **Whole rows and columns as in Excel:** click left of a row or above a column (the pointer becomes an arrow) to
  select it completely, ⇧ extends up to there, ⌘ adds or removes single ones. Then **⌘C** copies, **⌘X** cuts, **Delete** or the red **×** at the edge deletes.
  **⌘V** with rows/columns selected overwrites them (the table grows if needed); with the cursor in a cell the copied
  rows go below or the columns to the right; outside a table a new table is created. Copied rows/columns can also be
  pasted into Excel or Numbers. Esc clears the selection.
- **Width and height** (Extended MD only): drag the right edge of a cell to set the column width, the
  bottom edge to set the row height. A double-click on the edge returns to “automatic”. A table with its own
  width or height is saved as an HTML table.
  - While dragging, dashed **guide lines** show the column borders of the table above (or below, if there is none above) of the same kind – in the same two-column section or outside of one. Near one the column snaps
    exactly onto it (the line turns solid); hold ⌥ to drag without snapping.
  - Right-click › **Column widths as in the table above** copies all widths of the previous table.
  - **Whole table:** A selected table has the same handles as an image, in the same places on the frame: four corners and the middle of the right edge. A corner scales all columns
    and rows by the same ratio; the corner follows the mouse (not narrower than the content). A left corner keeps the right edge in place (with extended
    formatting the table becomes freely placed, like an image). Middle right or ⇧: width only. The rest of the right edge stays the border of the last column. Double-click: automatic again.
- **Right-click in a cell** shows the cell menu as in Word: at the top **Cut, Copy, Paste** for the text (a word under the
  pointer gets selected), below always (also in Standard MD) **Insert ›** (row above, row below ⌘↩, column left, column right) and
  **Delete ›** (row, column, table) – the same as the table button in the toolbar – and at the bottom **Table → Text**. The menu of the whole
  table (cut, copy, delete table …) comes with a right-click on the border (✥) or via “…”. With Extended MD (see chapter 19) the rest of the menu is grouped into submenus
  (they open on hover): **Borders and lines**, **Numbering**, **Appearance** (full width, alternating shading, compact rows,
  text into empty cells, keep on one page), **Cells and columns** (merge, column widths as above) and **Text wrapping** –
  the latter also for image, formula, code block, quote and contents:
  - **Background …** – for text, cell, row, column, table or **Stripes** (colour of the alternating rows).
  - **Borders**, **Lines** and **Numbering** appear as rows of symbols in the menu – one click chooses, the current
    setting has a blue outline. Hover over a symbol to see what it means.
  - **Borders** as in Word: every cell (default), outer border and header row, or outer border only. A table
    without borders is flush with the text: its text starts exactly at the left edge like the paragraph above (Word export too).
  - **Weight:** no line (first box), 0.5 to 3 pt or a value of your own. **Lines:** solid, dashed or dotted, below it the
    colour: **Standard (grey)** or **Colour …**.
  - **Full width:** the table spans the whole text width.
  - **Alternating row shading:** every second row below the header gets a background (grey or the colour chosen
    under Background › Stripes). Colour the header row via Background › Row.
  - **Keep on one page:** if the table no longer fits on the page it starts on the next one (only if it fits on one
    page). Without this setting it is split as in Word.
  - **Compact rows:** hardly any space in the cells, text at the top of the cell – for checklists.
  - **Number column** (`nummernspalte` in the frame comment, e.g. from the Word import of numbered boxes): the first
    column hugs the number and the text starts right after it – like Word's hanging indent.
  - **Let text run into empty cells beside it:** if the cell to the right is empty, the text extends across it (e.g. a long
    instruction across both columns). The row with the cursor shows all cells normally so you can click into the empty
    ones. Other programs show the empty cells.
  - **Numbering** of this table: **None**, **1.** (table number only, as “1.” before the heading in the header row, rows
    without numbers), **1.1 - 1.n** (table and row number) or **1 - n** (rows only); with “1.” and “1.1 - 1.n” also **Restart table number at 1 here**.
  - The file stores borders, lines, width and stripes in an invisible line above the table, e.g.
    `<!-- rahmen: aussen-kopf, schwarz, volle-breite, streifen -->`. Other programs show the table normally.
- **Long heading in the header row:** if the header cells to its right are empty, the text runs across them on one
  line instead of wrapping (as in Word), and the dividing lines there are hidden. Useful for section titles in
  checklists.
- **In a cell:**
  - ⇥ moves to the next cell.
  - ↩ or ⇧↩ starts a new line inside the cell (`<br>`), as in Word; ↓ in the last row leaves the table.
  - ⌘↩ (Windows/Linux: Ctrl+Enter) inserts a new table row below the current one.
- **No borders** (right-click › Borders and lines › Weight, first box “No line”): if nothing else is in the border line, MiniMark
  saves the invisible line `<!-- borderless -->` above the table; the header row stays the header row. Only MiniMark shows
  the table without borders, other programs with borders.
- **Images in cells:** can be made larger and smaller with the handles like any image – at most until the table fills the
  text width. The width is saved with the table (also as an HTML table).

## 8. Alerts, footnotes, emojis

**Alerts** as on GitHub: Note, Tip, Important, Warning, Caution, each with its own
symbol. Insert them with the button or Format › Alert Box – or type `> [!NOTE]` (or `[!TIP]`, `[!IMPORTANT]`,
`[!WARNING]`, `[!CAUTION]`): the closing bracket turns it into the box. The file contains `> [!NOTE]`.
MiniMark also recognises `> \[!NOTE]` (as used in GitHub's own help pages) and keeps it unchanged when
saving. As on GitHub, the alert text must start on the next line. If it is on the same line (`> [!NOTE] Text`), MiniMark still turns it into a box when opening and saves the
text on the line below. **Change the type:** right-click the box (inside or on its border) › **Alert type ›** – there
a quote can also be turned into an alert, or the alert removed.

**Footnotes:**
- **Insert** with the button (Lists group) or Insert › Footnote. The reference
  goes at the cursor, the footnote text joins the other footnotes. If the new footnote comes before existing ones,
  all are renumbered in text order (in the file too) and the footnote texts are sorted accordingly.
  The same happens when a reference is moved (cut and paste) or deleted; opening a file leaves it unchanged.
- **Display:** References are numbered. Hovering over one shows the text in a tooltip. The footnote text
  starts with its number as “[1]”.
- **Jumping:** Clicking a reference jumps to the footnote text and puts the cursor
  there. The ↩ symbol on the right of the footnote text takes you back; it is left out in print and PDF.
- **Return:** Return at the end of the footnote text leaves the footnote and starts a normal line below;
  Return in the middle splits the footnote text into two paragraphs.

**Emojis:**
- **Codes** such as `:tada:` or `:+1:` are shown as emojis (GitHub list). The file keeps
  the code.
- **Emoji button:** It opens a picker with search (English terms) and categories. The
  “Recently used” row is at the top.
- **Typing:** A typed code becomes an emoji immediately.
- **GitHub's own picture emojis** such as `:shipit:` or `:octocat:` are not shown – they stay as code in the text (they would come as pictures from GitHub's server).

**SVG icons** in the text, such as GitHub Octicons, are displayed. The original stays
unchanged in the file.

### Formulas

Formulas use the usual LaTeX notation – the same that GitHub, Obsidian, Typora and VS Code understand:

- **In the text:** `$v_y = 74\,\text{kt}$` – the formula sits in the line like a word. No space directly inside the `$`
  and no letter or digit directly after it, otherwise it stays text (so “5 $ and 10 $” remains normal text). A single `$` is
  written `\$`.
- **On a line of its own:** `$$` … `$$` (also over several lines) or a code block with the language `math`.

**Entering:** `$…$` becomes a formula as you type; `$$` (or ```` ```math ````) in an empty paragraph plus ↩ starts a formula on its
own line. Also: the **∑** button in the “Insert” group (own line in an empty paragraph, otherwise in the text), right-click ›
“Insert formula …” and the paragraph style **“Formula”** – the text of the selected paragraphs becomes the formula.

**Editing:** double-clicking a formula (or right-click › “Edit formula …”, or ↩ on a selected formula) opens a field with its text; the result is shown below as you type. A single click selects the formula. Clicking the left or right edge of an inline formula places the cursor before or after it (the pointer turns into a text cursor there); the arrow keys also step over formulas. ↩ applies, ⇧↩ starts a
new line, Esc or × at the top right cancels; empty text deletes the formula. `$` or `$$` typed around it are left out. “Inline” / “Own line” switches the kind, “As text” turns a formula
back into normal text.

Supported are among others superscripts/subscripts (`x^2`, `v_y`), fractions (`\frac{a}{b}`), roots (`\sqrt{x}`), Greek letters
(`\alpha` … `\Omega`), operators and relations (`\cdot`, `\times`, `\pm`, `\le`, `\approx`, `\to` …), functions (`\sin`,
`\log` …), sums and integrals with limits, brackets of matching size (`\left(` … `\right)`), text (`\text{kt}`), accents
(`\vec{v}`, `\bar{x}`), matrices/cases (`\begin{pmatrix}`, `\begin{cases}`, `\begin{aligned}`), labelled arrows
(`\xrightarrow{…}`), boxes (`\boxed{…}`), colours (`\color{red}{…}`) and **chemical formulas** (`\ce{H2O}`,
`\ce{CH4 + 2O2 -> CO2 + 2H2O}`, units with `\pu{1013 hPa}`). Typeset with **KaTeX** – identical everywhere, in the editor, the
page view and print/PDF; the file only contains the `$` notation. Errors show in red; the formula field says what is wrong
(e.g. a missing `}`). Translating with DeepL leaves formulas unchanged.

### Diagrams (Mermaid)

A code block with the language `mermaid` is drawn as a diagram – flowcharts (`flowchart TB` / `LR`), groups (`subgraph`),
sequence, state, class and the other diagrams of the Mermaid language. A click on the diagram opens its text above it for
editing; when the caret leaves the text, it is drawn again. A faulty diagram shows its error in red below the text. The file
keeps the code block, as GitHub, Obsidian and others read it. In the dark design the diagram is dark; print, PDF, HTML and
Word get it as a picture in light colours.

## 9. Table of contents and list of images

**Table of contents:**
- **Insert:** via Insert › Table of Contents, the button in the sidebar on the **Contents** tab or the lists button
  in the toolbar (Insert group, with a menu: table of contents, list of images).
- **Content:** a list with links to all headings, between `<!-- toc -->` and
  `<!-- /toc -->`.
- **Single H1:** A single heading 1 at the start counts as the document title and is
  left out.

**List of images:**
- **Insert:** via Insert › List of Images or the same button on the
  **Images** tab.
- **Content:** a numbered list with links to all images, between `<!-- images -->` and
  `<!-- /images -->`.
  - Each entry shows the image description, otherwise the file name.
  - MiniMark puts an invisible anchor `<a id="img-1"></a>` right before each image.
    Existing anchors directly before an image are reused.

**For both:**
- **Box:** The list appears as a grey box. Clicking an entry jumps there.
- **Update:** right-click the list (or click … at the top right) → **Update**, or insert it again. An existing list
  is replaced, not duplicated. Usually this is not needed: **both lists follow the document by themselves** – after every change
  to headings or images (typing, copying, pasting, deleting, translating, table numbers, settings in “Page setup”). One ⌘Z undoes
  the change together with the update. In the same menu (MiniMark documents): switch
  **Dot leaders to the page number** and **Include numbered tables** on and off.
- **Move:** drag by ✥ at the top left (⌥ when releasing: copy) – like all objects.

## 10. Sidebar “Contents” and “Images”

The button on the left of the tab bar, ⌃⌘S (Windows/Linux Ctrl+Shift+O) or View › Contents (Sidebar) shows and
hides the sidebar.

- **Width:** drag the right edge of the sidebar (180 pixels up to half the window; in a narrow sidebar “Contents” and “Images” are shortened, the buttons stay visible); double-click the edge = default
  width. MiniMark remembers the width.

- **Contents:**
  - lists all headings; clicking one jumps there and briefly highlights the heading with a
    frame (as with images; orange in the markup view, blue in the text view).
  - The current section is marked with a bar (orange in the markup view, blue in the text view): the section containing
    the cursor – if the cursor is not visible, the section at the top of the window.
  - **Collapsing:** entries with sub-entries have a small arrow on the left – clicking it collapses or expands them
    (without jumping), ⌥-click collapses or expands all. If the current section is in a collapsed part, its parent entry
    is marked. The state applies per tab until it is closed.
  - On every jump to a place in the text – table of contents in the text, link to a heading, footnote, back/forward,
    sidebar entry – the open sidebar expands all parent entries down to the target and marks it. Clicking the chain
    symbol of a heading also opens the sidebar (“Contents” tab) if it is closed.
- **Images:**
  - lists all images with a preview, description and file name.
  - Clicking one scrolls to the image and highlights it briefly with an orange frame and
    the inclusion badge. Clicking into the text hides the frame.
  - Missing images are shown in red.
- The button at the top of the sidebar inserts the table of contents or the list of
  images, depending on the tab.

## 11. Markup view and text view

⇧⌘E or the **M↓/T↓** button switches between them. Each view has its colour – markup orange,
text blue. The switch button, the arrow at the current line and the bar in the table of contents
all use that colour:

- **Markup view (M↓):** formatted, the way the document will look.
- **Text view (T↓):** the plain Markdown text with syntax colours.

Cursor and selection move to the matching position when you switch; the line with the cursor
stays at the same height in the window. Table of contents,
list of images, find and translate work in both views.

**Spell check:** button **Off/Auto/EN …** in the “AI & language” group. Its menu offers **Off**
(default), **Automatic (by document)**, the installed languages and **Manage dictionaries …**.
German, English (US/UK), French, Spanish and Italian are included. The setting applies **per tab**; newly opened tabs start with “Off”. “Automatic”
detects the language paragraph by paragraph and checks each paragraph in its own language (any
number of languages per document; text in other scripts such as Japanese is not checked); the button label shows the current state. Unknown words are underlined in red in the
markup view (not in code, links and addresses), right away in the whole text. A right-click shows
suggestions, **Add to Dictionary** and Cut/Copy/Paste. If the word occurs more than once, **All n** next to each
suggestion replaces all underlined occurrences at once (capitalised at the start of a sentence, formatting kept; code and
links untouched; one ⌘Z undoes everything). **Replace with …** opens a field for your own word: **Replace** changes only this spot, **Replace all n** (if the
word occurs more than once) all underlined occurrences at once. MiniMark ships its own checker (Hunspell with
free dictionaries), so it behaves the same on Mac, Windows, Linux and in the browser. The desktop app
includes the dictionaries (about 6 MB); the web version loads a language from the server the first
time it is used and keeps it for offline use. Dictionary licenses: `dict/LICENSES.txt`.

**Manage dictionaries:** at the bottom of the spell check menu. The list shows all ~90 languages and
variants (e.g. Dutch, Polish, Russian, Hebrew, Swiss German, European Portuguese) with size and a search
field. **Install** downloads a dictionary once from the MiniMark server – the desktop app stores it in its
data folder, the web version in the browser's storage – after which it works offline and appears in the
menu. **Remove** deletes it again; the included languages can be hidden and brought back instantly with
“Install”. Every file is verified against a checksum. “Automatic” detects a language by its script and
common words; languages where that is not possible are marked “fixed choice only”. A word is only checked
with dictionaries of the same script (Cyrillic, Greek, Hebrew …).

**Tabs:** In the text view the Tab key inserts a real tab character. With several lines
selected, Tab indents them all and ⇧Tab outdents them (one tab or up to 4 spaces). In the text
view, tabs are kept when saving. If a document is changed in the markup view, however,
MiniMark replaces its tabs with spaces when saving.

## 12. Find and replace

- ⌘F finds, ⌃H (as in Word; also ⇧⌘H or ⌥⌘F, Windows/Linux Ctrl+H) finds and replaces. The cursor is then in the search field – just start typing.
- **Recently used terms:** clicking into the find or replace field shows the last 10 below it (newest first); typing narrows
  the list, ↓/↑ and ↩ or a tap take one, × removes one, Esc closes the list. A term is kept on ↩, when replacing or after
  3 seconds of rest with hits (up to 30, for all tabs and in Fundus too).
- Only what can be seen is searched: text in the folded header box (document properties) or other hidden parts does not count – unfold it and it does. In large documents MiniMark searches after a short pause in typing, so typing stays fluent.
- Each tab has its own search: the search bar, search and replace text and the options stay with the tab and come back when you return to it.
- ⌘G or ↩ goes to the next match, ⇧⌘G or ⇧↩ to the previous one.
- **Replace** replaces the current match (↩ in the replace field), **Replace all**
  replaces all matches (⌘↩).
- Options: **Match case**, **Regular expression** and **Include formatting**. With
  this option, MiniMark searches the Markdown text including characters like `**`.
  Without it, only the visible text is replaced and formatting is kept.

## 13. Translating with DeepL

Enter a DeepL API key in the settings and the translate button appears. The key is
stored only on this device.
- **With a selection:** The selected text is translated in place and the formatting is
  kept.
- **Without a selection:** The whole tab is translated into a new tab, e.g.
  `todo_EN-US.md`. Headers and footers (including those of the title page and of individual pages) and the title
  are translated too; placeholders such as `{page}` or `{date}` stay.
- **Quotation marks around links:** If DeepL puts a pair of quotation marks half inside and
  half outside a link (or bold/italic text), MiniMark moves both outside: “[Title](…)” instead
  of [“Title](…)”.
- **Better translation:** MiniMark asks DeepL for its quality-optimised translation (the normal one where the account or
  language does not offer it).
- **Context:** at the bottom of the translate menu there is a “Context” field, e.g. “checklist for a light aircraft,
  aviation terminology”. DeepL uses it as background but does not translate it – especially helpful for short table
  entries. It is kept for further translations.
- **Glossary of technical terms …** (also at the bottom of the menu): per language pair a list “source = target”, e.g.
  “Gashebel = Throttle”. MiniMark creates the glossary at DeepL and uses it for every translation into that target
  language. The text must then be in the chosen source language.
- **Usage:** The settings show how many characters you have used this month.
- **Right-to-left languages** (Arabic, Hebrew, Persian …): every paragraph follows its first letter –
  Arabic text is right-aligned and runs from the right, a German paragraph next to it stays left. If
  right-to-left script dominates the document, the whole document runs from the right (list bullets,
  quote bar, checkboxes and tables on the right, line arrow on the right). Code blocks always stay left.
  The file itself is not changed. This applies to any text, not just translations.

## 14. AI assistant

The AI assistant suggests changes to your text. It works either with a **local AI** – LM
Studio or another AI server with an OpenAI-compatible interface, e.g. Ollama; the text then
does not leave your computer or your own network – or with a **cloud provider** such as Claude
(Anthropic), ChatGPT (OpenAI), OpenRouter or Mistral.
Nothing is changed without your consent.

**Setup** (Settings › Translation & AI): **“AI assistant”** chooses which provider is working (or “Off”) – switch
without entering anything again. A switch that is cancelled (question about freeing memory, Cancel while
loading) keeps the provider before. A right click on the button copies the model name. **“Manage providers …”** opens the **list** of providers in a window of its own (list on the left, the chosen entry’s details on the right);
each entry has a name, an interface, an address, an API key and a model. **“＋ New …”** adds an entry from a template (address already filled in):
LM Studio, Ollama, Strata, Claude, ChatGPT, OpenRouter, Mistral or “Custom”. **Duplicate** copies an entry (e.g. the
same provider with another model), **Delete** removes it. A double-click makes an entry the active one (check mark).
Nothing is kept until “Save” in the settings.
**Switching** also works right in the AI pane (button with provider and model below the head) and in the desktop app
via **AI › Providers**; “Manage providers …” there opens the list, “OK” saves at once.
If you ask for pictures or illustrations, the AI draws them as SVG graphics straight into the document (it cannot
deliver picture files).
Below each answer you see the **time, number of tokens and speed** (tokens per second, measured from the first to the
last word, without loading and reading in). “≈” means the server does not report the number, MiniMark counted it.
When a **local model** thinks before answering, its **reasoning** runs in grey above the answer; once the answer
starts it folds to “▸ Reasoning (0:42)” – a click opens it again; “Copy” in that line puts it on the clipboard. The reasoning time also appears in the line below the answer (“reasoning 1:48”), next to duration, tokens and tokens/s.
It is never applied to the document.
- **Interface:** “Claude (Anthropic)” or “OpenAI-compatible” – that is how LM Studio, Ollama, Strata, ChatGPT,
  OpenRouter, Mistral and practically all others talk.
- **Address:** ending in `/v1`, e.g. `http://localhost:1234/v1` (LM Studio), `http://localhost:11434/v1` (Ollama),
  `https://openrouter.ai/api/v1`. Without a path MiniMark adds `/v1`. Whether a provider is **local** (this computer
  or your own network) or in the **cloud** follows from the address: a local AI gets less text at a time, and
  MiniMark waits longer for its first word.
- **LM Studio:** load a model and start the server (Developer › Start Server).
- **Model:** a list of the models the server offers – MiniMark fetches it when the settings open and after the
  address or the key changes (“Test connection” fills it too). “(the model loaded in the server)” or “(server
  default)” leaves the choice to the server.
- **API key:** needed for cloud providers; for a local AI only if the server requires a token (LM Studio:
  Developer › Server Settings). Keys are stored only on this device.
- **Cloud:** the edited text is sent to the provider and each request costs a small amount. Claude models:
  Haiku 4.5 (fast, low cost), Sonnet 5 (standard), Opus 5.5 (most capable). PDF attachments go to Claude, ChatGPT
  and OpenRouter as documents, to all others as text.
- **Web version:** a local AI must run on the same computer and allow “CORS” (LM Studio:
  Developer › Server Settings › Enable CORS). The browser may ask whether the page may
  access local devices (Chrome: “Local network” – allow; change it via the icon left of the address › Site settings).
  With an API token the server must also answer the browser’s preflight request; if it does not, “Test connection”
  says so explicitly – then turn off the token in the server or use the desktop app. Whether a cloud provider works in
  the web version is up to the provider (access straight from the browser); “Test connection” shows it. The desktop
  app has none of these restrictions and can also reach an AI computer in your own network.
- **Start and load automatically** (desktop app, local providers; in the “AI providers” window a part that folds open below
  the model – its line tells whether something is set up there): before the first request of a session MiniMark checks
  whether the server answers. If not, it starts the app entered under **“Start app”** (the app’s name, e.g. `Strata`;
  Mac only) and waits up to 2 minutes. Then it checks whether the model is ready; if not, it sends the **“Load model”**
  call (address for POST and **Body (JSON)** – already filled in by the Strata template; `{model}` in it stands for the
  entry’s model, so a duplicated entry with another model loads that one) and waits until the model is
  ready. The AI pane shows “Starting …” or “Loading the model …” with the time elapsed; Stop ends the waiting.
  **“Ready check”**: an address the server answers while loading (GET) and the text that means “done” – if it reports a
  progress, MiniMark shows it in %. Empty: MiniMark checks with a tiny test request to the model. MiniMark never runs
  command lines here – it only starts an app by its name and sends requests to the addresses entered.
- **When switching** to a local provider MiniMark gets it ready at once (free, start, load) – not only at the first
  request. A coloured **status box** at the top below the provider shows what is happening: provider, step (“Loading „gemma-…“ …
  0:42”), a progress bar when known and **Cancel**. It shows only while starting and loading; while a request runs, the dots,
  the reasoning and the line at the bottom of the answer bubble tell it (“thinking …”). The provider
  button shows the model really loaded.
- **Only one local AI in memory:** before MiniMark starts an app or loads a model it unloads every other local model –
  also in the same program (e.g. entries “Flint” and “Qwen” in the same LM Studio, two Strata models) and also models
  loaded by hand. Except: entries with **“Keep in memory”** checked (e.g. a small model) stay loaded. For this it asks the
  local providers of the list. If LM Studio still holds a model or, say, Strata is running, MiniMark asks: **“Free and load”** (LM Studio
  unloads its models; others via **“Unload model”** – address for POST and body; `{id}` in the address stands for
  the loaded instance, e.g. for Strata `…/api/native/instances/{id}/unload` – or, without it, their app is quit),
  **“Load anyway”** or **“Cancel”**. With “Don’t ask again, always free” or the check box in the “AI providers” window
  this happens without asking. Two large models at once can exhaust the memory (the Mac then hardly responds).

**Opening:** AI button (sparkle) in the toolbar, the button at the far right of the tab bar, ⌥⌘J, or in
the desktop app **AI › Show/Hide AI Assistant**. The assistant appears as a **sidebar on the right** next to
the text; the table of contents on the left can be open at the same time. ⌥⌘J puts the cursor into the input
field; if it is already there, ⌥⌘J hides the sidebar again. Esc in the input field takes you back to the
document. Drag the left edge of the sidebar to change its **width** (double-click = default width);
MiniMark remembers the width and whether the sidebar is open.

**One chat per tab:** Every tab has its own chat – the header shows which document it belongs to.
Switching tabs switches the chat; an answer is always applied to its own document. **“New chat”** (next to the provider)
discards this tab's history after asking – afterwards the AI knows none of the earlier questions and answers. Chats are not saved; they are gone when the tab is closed or MiniMark quits.

**Context and result – the chip:** Above the input field there is a small yellow **chip**. It answers two questions:
**on what?** and **what happens with the result?**, e.g. “Whole document → Change text” or “Selection · 1 table → Answer”.
It keeps following your selection and your task – already while you type; the decision is made only when you send.
While the cursor is in the input field (or you point at the chip), the affected passage is highlighted in yellow, chosen
objects are outlined.

**On what?** – MiniMark chooses by itself, a click on the chip changes it:
- **Selection** – the selected text or the objects chosen with a click (picture, table, text box, shape …; several with
  ⌘-click). An object the cursor merely reached with the arrow keys does not count.
- **Whole document** – whenever nothing is selected. The document properties (front matter) are not sent and stay
  unchanged – except headers, footers and the title: the AI gets them as a separate block and works on them too (e.g. when
  translating); embedded images are sent only as placeholders and put back into the answer.
- **Cursor (text before and after)** – for writing keys like “Continue”; the answer is inserted there.
- **No reference** – just your task.
- **Attachments** – with files attached and nothing selected, the task is about the attachments (see below).
- **Follow-up on the previous reference** – after sending, the chip shows this: follow-ups like “even shorter” refer to
  the conversation, the text is not sent again. If you mark something new (text or objects chosen with a click), the
  chip switches by itself; merely clicking into the text does not change it. Back to the whole document: choose it in the chip.

A choice in the chip and the follow-up stay until you mark something new yourself (mouse or finger, ⇧ + keys, ⌘A or
“Select All”, ⇥ to an object) or press a key – switching tabs, ⌘Z, copying, the history or a mere click into the text do
not change them.

**What happens with the result?** – for a selection and the whole document:
- **Answer** – below in the chat, the document stays unchanged (questions, “Explain …”, “Summarise”, the Summary key …).
- **Change text** – the words only, the build stays safe (see “Text only” below; “Translate …”, “Correct …”, the Spelling
  and Shorten keys …).
- **Change build** – e.g. sort, turn into a table.
- **Automatic** – MiniMark decides from the key or the words of the task. If it is not clear (e.g. “Sort …”, “Make it
  nicer”), the chip shows “→ ?” and sending asks: **Text only** · **Build too** · **As answer**.

**While the AI is working**, the chip shows “Running: …” with the context and result of that request; input field, keys,
chip, provider choice, attaching and “New chat” are locked – only the stop button works. You can keep working in the
document; clicks there change nothing about the running request.
- **Include another document ▸** – tick other open tabs; their content is sent along as background
  information (e.g. “Selection · 318 characters + 1 document”). Answers are still applied only to the
  chat's own tab.

**The keys** at the top of the sidebar – 20 slots in two groups: ⌘1 … ⌘0 and ⇧⌘1 … ⇧⌘0 (Windows/Linux Ctrl or
Ctrl+Shift):
- A click or the shortcut puts the key's task into the input field – you can change it and send it with ↩.
  **Option-click, or Option added to the shortcut (e.g. ⌥⌘2), sends right away.** The shortcuts work only while the
  cursor is in the sidebar's input field; otherwise ⌘1 … ⌘9 switch tabs as usual.
- By default the ten slots ⌘1 … ⌘0 are assigned and shown, the ten slots ⇧⌘1 … ⇧⌘0 are free and hidden.
- **All 20 keys at a glance:** right-click the pencil at the top of the sidebar. The list shows every key with its
  shortcut; ✓ = shown, grey = hidden. A click opens the key dialog for that key – to show it, tick **Show in the AI
  sidebar** there and **Save**.
- **Fold:** the arrow in front of “Keys (n)” above the keys folds them away and back, like the outline entries. The
  shortcuts work while folded; MiniMark remembers the state.
- **Hide:** right-click a key › **Hide**, or untick **Show in the AI sidebar** in the key dialog. The assignment is
  kept; hidden keys do not react to their shortcut.
- Factory setting: 1 Rephrase, 2 Shorten, 3 Spelling, 4 More formal, 5 Summary, 6 Bullet list,
  7 Continue, 8 Outline (main points as a nested list), 9 Explain, 0 Bullets → text.
- **Assigning:** right-click a key › **Edit …** or the pencil at the top of the sidebar (desktop app also **AI ›
  Assign Keys …**): set name, type and task; **Use input** takes the text from the input field (e.g. from
  the history), **Factory setting** resets the key. Stored on this device only. Free slots without a task
  show “–”. Type **Save in new tab**: works on the selection or, without one, on the whole document and puts the
  result straight into a new tab – e.g. a key “English” with the task “Translate into English”; the original stays
  unchanged.
- **System prompt …** (in the “Assign keys” dialog): edit the basic instruction to the AI for all tasks (role and
  style, English by default); **Default** restores the built-in text. Stored on this device only. MiniMark always
  adds the technical rules (text sent along, insertion point, follow-ups) itself.
- The **type** of a key decides what happens with the result (on what is decided by the selection, otherwise the whole document):
  - **Edit:** the answer replaces the text – the words only or the build too, depending on the task.
  - **Write:** the text around the cursor; the answer is inserted there.
  - **Answer:** the answer goes below in the chat and replaces nothing; **Insert below** puts it into the document.
  - **Save in new tab:** like Edit, the result goes into a new tab.
  - **Automatic** (also for everything you type yourself): from the words of the task, asking when in doubt (see above).

**Attachments:** With the paperclip next to the send button, by dragging files onto the AI pane or by pasting them
into the input field you attach files: Word (`.docx`, converted as in the Word import, with images), PDF, images and
any text file (Markdown, text, code, Makefile, plist …; for `.webloc`/`.url` the address is sent). They show as chips above the input field and go to the AI with the next request; they stay with the chat
of this tab until you remove them with × (then they no longer go with follow-ups either). With nothing selected the
chip shows **“Attachments → new tab”**: the document is not sent, the result opens in a new tab
named after the first attachment (e.g. “Checklist.md”). Example: attach a Word checklist and a template `.md`,
“Convert the checklist in the style of the template”. PDFs go to Claude, ChatGPT and OpenRouter as documents (up to 20 MB), to
all others (e.g. LM Studio) as text (scanned pages as images – the model needs image understanding for that). Other (binary)
files are refused with a note in the chat.

**Earlier inputs:** In the empty input field ↑ brings back your last inputs (↓ goes forward).
The clock at the top right of the input field shows the list with a search field; × removes an entry, **Clear
history** removes all. The last 50 inputs are kept (only your task text, not the document text),
on this device only. Attached files are kept with the task while MiniMark runs (last 10 tasks with files, 60 MB at
most): when you take the task back, they are attached again. After a restart only the text comes back.

**The chat:**
- **Input field:** ↩ or the Enter symbol at the bottom right of the field sends, ⇧↩ adds a new line.
  The field grows with the text.
- Your message shows in small print what was sent along (e.g. “Selection · 318 characters”).
- **Answer:** It appears word by word; the stop square (in place of the Enter symbol) or Esc halts it.
  While the AI is working, the answer bubble pulses, a bar runs along the top of the chat, and at the bottom of
  the answer bubble you see whether it is thinking or writing, for how long, how many words so far and which part.
  You can keep working in the document or in another tab meanwhile: the document's tab then shows a small pulsing
  AI star ✦ before its name until the AI is done.
- **Yellow highlight:** The passage the answer refers to stays highlighted in yellow until you apply it
  (in the text view as a yellow frame around the lines).
- **Apply:** Below the latest answer there is a blue button for the main target – **Replace selection**,
  **Replace paragraph**, **Replace document**, **Insert at cursor** or **Insert below**. Only now does the
  answer go into the document. **▾** next to it offers the other targets: replace, insert at the (current)
  cursor, insert below, **Save in new tab**, **Copy the document and apply there**, plus **Ask again (new
  answer)** (the same request once more) and
  **Show changes** (red = removed, green = new) and **Show request …** (exactly what was sent to the AI: system
  prompt, task, text sent along) and **Show original answer …** (the answer exactly as it came from the AI, with how each
  part ended). **Copy** puts the answer on the clipboard.
- **Cut-off answer:** when an answer ends at the length limit or inside a table, a section or a link, a red note and the
  button **Go on** appear below it: the AI continues exactly there, both parts become one answer.
- **Converting with a template:** when a file (PDF, Word, Markdown) and a template (Markdown, Word) are attached to a task like
  “Convert … using … as template”, MiniMark first offers “Import with template” (faster, complete, pictures from the file);
  “Send to the AI anyway” sends the task as usual – the template then only for its formatting (its pictures do not go along),
  the file with its own pictures.
- If the passage has changed in the meantime, MiniMark looks for the original text in the document. If it
  cannot find it, it asks whether to insert the answer at the cursor instead.
- **Save in new tab:** puts just the answer into a new, unsaved tab (“… AI.md”). For tasks on the whole document
  the page settings (page, margins, font …) always come along. For the whole document
  (e.g. a translation) the document settings (page, margins, logo …) and the headers and footers from the answer come
  along – e.g. the English version as a document of its own; the original stays unchanged.
- **Copy the document and apply there:** also Shift-click on the blue button – MiniMark duplicates the tab and
  applies the answer only in the copy, exactly as in the original (replace or insert).
- **Translating or revising the whole document:** a typed task such as “Translate …”, “Correct …” or “Shorten …”
  replaces the document (instead of adding the answer below it).
- **Text only or the build too:** for tasks that replace a text (edit, translate, correct …) MiniMark recognises from the
  task whether only the words or the build too are to change. In doubt it asks (**Text only** / **Build too**).
  - **Text only** (e.g. translating, correcting, rephrasing, shortening): the AI gets only the words, in numbered pieces;
    tables, boxes, text boxes, pictures, formatting and the whole build stay exactly as they are – nothing can get lost,
    however the document is built. This works for very long documents too. The status shows “part 2 of 6” etc., the task
    shows “text only”. If the AI does not give a piece back cleanly, MiniMark asks for it once more; if it still fails, it
    stays unchanged and a note (⚠) gives the number.
  - **Build too** (e.g. sorting, turning into a table or list): the document goes along in one piece, so the AI
    can rebuild it as a whole; a long answer continues by itself. Pictures and the data of text boxes and shapes go
    only as short stand-ins and come back unchanged. If the answer lacks boxes or text boxes of the original, a note
    (⚠) appears below it – check before applying.
- **Long answers:** when the AI's answer reaches its length limit, MiniMark asks for the continuation by itself and
  joins it seamlessly (up to 8 parts) – e.g. for converting a long checklist.
- **Incomplete answer:** if the answer is still cut off or stopped, or the result has clearly fewer sections, tables and
  headings than the document, a warning (⚠) appears below the chat.
- After applying, the answer shows “✓ Applied”; the chat stays. The applied text is selected – a further
  task then refers to it.
- ⌘Z undoes an applied change in one step. The rest of the text stays unchanged.

## 15. Settings

Gear button, ⌘, (Mac) or Ctrl+, (Windows/Linux). The dialog has three groups – General,
Translation & AI, Desktop app or Updates – with the label on the left and the setting on the right.
Language and AI provider are chosen from a list. Explanations sit behind the **ⓘ** sign: pointing
at it shows them, a click (or tap) keeps them open.

- **Appearance:** Light, Dark, Mixed or Automatic (follows the operating system). **Mixed:** dark
  interface, the document itself (also in the text view) as in Light. In the desktop app also under View › Appearance.
- **Language:** German or English. The first start uses the system language.
- **External links:** Ask before opening a link (on/off). Applies to web pages, e-mail addresses
  and (desktop app) files opened by another program – not to jumps within the document or links
  to other Markdown files.
- **Extended MD:** show tools for formatting beyond standard Markdown (on/off, on by
  default) – see chapter 19. **Standard MD:** notice when leaving it, i.e. when a document is no longer standard Markdown (on/off). The details are behind the (i) buttons.
  On first installation and after each update to a new version (e.g. 1.3.2 → 1.3.3) a short dialog asks once whether
  you want to work with standard Markdown or Extended MD; the choice is stored here. In Nextcloud the question does not appear, Extended MD is always on there.
- **AutoCorrect:** replace while typing (on/off) – see chapter 4.
- **Settings:** **Export …** saves settings and AI (providers, prompt keys, system prompt, DeepL glossary, own words)
  to a `.mmsettings` file – encrypted with a password (AES-256) and then also with all API keys, without a password
  without keys. An eye in the password field shows the passwords as plain text; the repetition is reddish until it
  matches the password, then greenish. **Import …** takes such a file over on another device (if encrypted, after entering the password):
  settings of the same name are overwritten, all others stay; MiniMark restarts afterwards. Not included: zoom, panel
  widths, histories and installed dictionaries – they belong to the device.
- **DeepL:** enter or remove the API key.
- **AI assistant:** the list of AI providers (local or cloud, free to add) and which one is working – see chapter 14.
- **Desktop app** (web version): download notice at startup, downloads, changelog.
- **Updates** (desktop app): check for new versions automatically, “Check now”,
  **Downloads …** (always: the files for all platforms, even without an update), changelog.
- **Defaults …** (bottom left) resets all settings to how they were at the start; API keys are kept.

## 16. Updates

The desktop app checks for a new version at startup and every 12 hours.
- **Notice:** A bar with **Update** and **Changelog** appears at the top.
- **Installing:** **Download** loads the file straight into the “Downloads” folder, with a
  progress bar and **Show in Finder** at the end; you install it as the first time. On a Mac,
  **Install …** opens the disk image and quits MiniMark (unsaved tabs are asked about as usual) –
  then just drag MiniMark to Applications, without the “still in use” message. On Windows,
  **Install …** starts the setup and quits MiniMark the same way. On Linux, **Install …** sets up
  the new AppImage in `~/Applications` (with launcher and icon in the app menu) and then offers
  **Restart**. The first time a downloaded AppImage is started on Linux (e.g. straight from
  “Downloads”), MiniMark asks **Set up MiniMark?** – **Set Up** copies it to `~/Applications`,
  adds the launcher and restarts from there; **Just Run** does not ask again. Closing the
  dialog or quitting during a download asks first. There are no automatic updates.
- **Web version:** It reports a new version with a **Reload** button.

## 17. Keyboard shortcuts

| Action | Mac | Windows/Linux |
|---|---|---|
| New tab | ⌘T (web: ⌥⌘T) | Ctrl+T (web: Ctrl+Alt+T) |
| Open | ⌘O | Ctrl+O |
| Save / Save as | ⌘S / ⇧⌘S | Ctrl+S / Ctrl+Shift+S |
| Close tab | ⌘W (web: ⌥⌘W) | Ctrl+W (web: Ctrl+Alt+W) |
| Reopen closed tab | ⇧⌘T (web: ⌥⇧⌘T) | Ctrl+Shift+T (web: Ctrl+Alt+Shift+T) |
| Tab 1–9 (9 = last) | ⌘1 … ⌘9 (web: ⌃1 … ⌃9) | Ctrl+1 … Ctrl+9 |
| Next / previous tab (desktop app) | ⌃⇥ / ⌃⇧⇥ | Ctrl+Tab / Ctrl+Shift+Tab |
| Print | ⌘P | Ctrl+P |
| Undo / Redo | ⌘Z / ⇧⌘Z | Ctrl+Z / Ctrl+Shift+Z (also Ctrl+Y) |
| Bold / Italic / Underline | ⌘B / ⌘I / ⌘U | Ctrl+B / Ctrl+I / Ctrl+U |
| Strikethrough | ⇧⌘X | Ctrl+Shift+X |
| Code / Link | ⇧⌘K / ⌘K | Ctrl+Shift+K / Ctrl+K |
| Subscript / Superscript | ⌃⌘T / ⌃⌘H | Ctrl+# (also Ctrl+=) / Ctrl+Shift++ |
| Align left / centre / right / justify | ⌘L / ⌘E / ⌘R / ⌘J | Ctrl+L / Ctrl+E / Ctrl+R / Ctrl+J |
| Grow / shrink font | ⇧⌘. / ⇧⌘, | Ctrl+Shift+. / Ctrl+Shift+, (also Ctrl+<) |
| Clear formatting | ⌃Space | Ctrl+Space |
| Copy / apply format | ⇧⌘C / ⇧⌘V | Ctrl+Shift+C / Ctrl+Shift+V |
| Cut / Copy / Paste | ⌘X / ⌘C / ⌘V | Ctrl+X / Ctrl+C / Ctrl+V |
| Paragraph (normal) | ⇧⌘N (also ⌥⌘0) | Ctrl+Shift+N (also Ctrl+Alt+0) |
| Heading 1–6 | ⌥⌘1 … ⌥⌘6 | Ctrl+Alt+1 … Ctrl+Alt+6 |
| Quote / Code block | ⌥⌘7 / ⌥⌘8 | Ctrl+Alt+7 / Ctrl+Alt+8 |
| Numbered list / Bulleted list / Checklist | ⇧⌘7 / ⇧⌘L (also ⇧⌘8) / ⇧⌘9 | Ctrl+Shift+7 / Ctrl+Shift+L (also Ctrl+Shift+8) / Ctrl+Shift+9 |
| Horizontal rule | ⇧⌘- | Ctrl+Shift+- |
| Page break (in a table: row below) | ⌘↩ | Ctrl+Enter |
| Markup / text view | ⇧⌘E | Ctrl+Shift+E |
| Find / Find and replace | ⌘F / ⌥⌘F (also ⌃H, ⇧⌘H) | Ctrl+F / Ctrl+H |
| Find next / previous | ⌘G (also F3) / ⇧⌘G (also ⇧F3) | Ctrl+G (also F3) / Ctrl+Shift+G (also Shift+F3) |
| Reload images (desktop app) | ⇧⌘R | Ctrl+Shift+R |
| Back / Forward after a jump | ⌥⌘← / ⌥⌘→ | Alt+← / Alt+→ |
| Zoom in / out / 100 % | ⌘+ / ⌘- / ⌘0 | Ctrl++ / Ctrl+- / Ctrl+0 |
| Settings | ⌘, | Ctrl+, |
| Show/hide “Contents” sidebar | ⌃⌘S | Ctrl+Shift+O |
| Show/hide AI assistant | ⌥⌘J | Ctrl+Alt+J |
| Tab / indent paragraph | ⇥ in the text / ⇥ at paragraph start, ⇧⇥ | Tab / Tab at paragraph start, Shift+Tab |
| Open link / jump | ⌘-click | Ctrl-click |
| AI key (in the AI sidebar's input field) | ⌘1 … ⌘0 and ⇧⌘1 … ⇧⌘0, send right away with ⌥ added | Ctrl+1 … 0 and Ctrl+Shift+1 … 0, send right away with Alt added |
| Next cell / new line in cell | ⇥ / ↩ or ⇧↩ | Tab / Enter or Shift+Enter |

## 18. Error messages

If MiniMark cannot read or write a file or load an image, the message says in words what
is wrong, for example:

> Save failed: the drive is read-only (EROFS)

The code in brackets is only an addition for support questions. The table shows what the
messages mean and what to do.

If the AI assistant returns no text, the chat shows the reason the AI itself reports – e.g. “Your credit balance is too
low”, “request declined” or “answer too long” (then select a smaller part).

| Message | Code | What to do |
|---|---|---|
| not permitted by the system | EPERM | Mac: System Settings › Privacy & Security › Files and Folders – allow MiniMark access; check whether the file is locked |
| no permission to access this file or folder | EACCES | check the permissions of the file or folder, or save elsewhere |
| file or folder not found | ENOENT | check the path – moved, renamed or deleted? |
| the file already exists | EEXIST | choose another name |
| folder instead of file or vice versa | EISDIR, ENOTDIR | check the path |
| no disk space left | ENOSPC | free up space |
| the drive is read-only | EROFS | save elsewhere |
| the file is in use by another program | EBUSY | close the other program |
| file name or path too long or invalid | ENAMETOOLONG, EINVAL | choose a shorter or different name |
| login required / access denied | HTTP 401, 403 | check the address – the server does not release the file |
| not (or no longer) found on the server | HTTP 404, 410 | check the address or the base address |
| server error | HTTP 5xx | try again later |
| no connection to the server | – | check the internet connection and the address |
| timed out | – | try again later |
| the browser did not allow access | – | web version: confirm the browser's permission prompt or allow the file in the site settings |
| the file cannot be read | – | web version: close the file in other programs and open it again |
| the file has changed in the meantime | – | web version: open the file again |
| The file is locked in Nextcloud right now | HTTP 423, 503 | MiniMark has already tried several times (after 0.5, 1, 2 and 3 seconds) – wait a moment and save again |
| dialog “Not saved” | – | the data for a shortened Base64 line is missing – choose **Save as copy …**, the original stays unchanged |
| the browser storage is full | – | web version: close tabs you no longer need, delete site data of other sites |
| not a supported image format / file too large | – | use PNG, JPG, GIF, WebP, SVG or BMP up to 50 MB |
| unexpected error | any | try again; if it persists, pass on the message with the code in brackets |

## 19. Extended MD

Colours, fonts, alignment and page layout are not part of standard Markdown. MiniMark therefore stores
them as HTML in the normal .md file – in forms that other programs understand as far as possible. The
file stays a .md file.

**Displaying and saving always works.** When you open a file with such formatting, MiniMark shows it and
saves it completely – even if the switch in the settings is off. The switch (**Settings › General ›
Extended MD**) only switches the tools on or off – immediately while switching, still in the settings
window (Cancel undoes it), and for all documents.

**Switched off:** the tools stay visible and look normal (font, size, colours, alignment, page setup,
page break, two columns, spacing, style). Page view and standard view work in both modes – with Standard MD the page view
only leaves out the switches that write document properties (“Like a book”, “Keep tables together”). Hovering or clicking shows a notice with the
button **“Switch on Extended MD”**. The desktop app also has the checkbox **Format › Extended MD**.

**Tools (switch on):**
- **“Font” group** (additional buttons):
  - **Font** and **size** (in points as in Word, 8 to 72; “Default” removes the own size; the size at the cursor is shown) apply to the
    selected text. Without a selection they apply to what you type next. Fonts are saved with fallback fonts
    so they look similar on Mac, Windows and Linux.
  - **Size for Text | Section** (at the top of the size menu): “Section” gives the selected paragraphs and tables a font
    size as a whole – e.g. the whole preflight check at 8 pt. Line spacing and table padding shrink too, and the size
    is stored only once. With the cursor in such a section, or with tables selected by their handle (several with ⌘), “Section” is
    preselected; selected tables then become one section together. Desktop
    app: also Format › Section Font Size.
  - **Any size:** type a size into the field at the top of the size menu (e.g. 5 or 5.5) and press ↩ – works like an
    entry of the list, also on chosen text boxes. With a text box chosen the button shows its size, and the size
    applies to the chosen text boxes only.
  - **Text colour:** a click on the “A” applies the last colour used (bar below it); the arrow next to it opens
    the colours used last, **Automatic** (remove colour) and **Colour …** (colour dialog, see “Colours”).
  - **Background:** at the top of the window you choose what it applies to: **Text** (selected words),
    **Section** (paragraph at the cursor or selected paragraphs, as a coloured box) or **Document** (whole
    page; stored as `hintergrund` in the document properties). “Text” is preselected when the selection lies
    within one paragraph, otherwise “Section”. Below it the colours used last, **None** and **Colour …**. In the colour dialog **Soft** colours are semi-transparent, **Strong** colours are
    opaque and stay clearly visible when printed; text on them always stays dark, even in dark mode.
    **White to black** offers white, three greys and black. On a dark background (e.g. black), text without a colour
    of its own automatically turns white – like “Automatic” in Word.
    **Page** colours all pages from the previous to the next page break – in print and PDF up to the edge of
    the paper, in the editor as a shaded area. This way, e.g., the first pages can be yellow, the next red and
    the rest white. **None** removes the background.
  - **In tables** the window offers **Text**, **Cell**, **Row**, **Column** and **Table** (also via right-click in a
    cell › Background …). A table with colours is saved as an HTML table (Markdown tables have no colours); once all
    colours are removed it becomes a Markdown table again. HTML tables from other files can be edited directly if
    they are simple (no merged cells).
  - **Clear formatting** (T with ×): removes font, size and colours from the selected text. Bold, italic,
    links etc. stay. Without a selection it applies to the whole formatted part at the cursor.
- **Table numbering** (right-click in a cell): **Numbers 3.1, 3.2 …** (table number and row; tables are counted
  through) or **Numbers 1, 2, 3 …** (rows only). Tables have no numbering by default. The numbers sit in an extra
  column on the left, are computed and stay correct after every insertion; the file only gets the invisible line
  `<!-- nummern: tabelle.zeile -->` or `<!-- nummern: zeile -->` above the table. **Table number only** (“1. Documents”,
  “2. Cabin” …) is stored as `<!-- nummern: tabelle -->`.
- **Page** (buttons in the “File”, “Paragraph” and “View” groups):
  - **Page setup** has three tabs: **Page** (paper: format, orientation, top/bottom/left/right margin in mm with a small
    page preview; text: font, size, document date), **Header and footer** (with the choice Document / Title page /
    This page, background and logo) and **Options** (title page, tables, table of contents, template). Right-clicking
    beside a page opens the “Header and footer” tab directly. A **right-click in the text** (selects the word) or on an empty spot (e.g. after
    the end of a sentence) shows **Cut**, **Copy**, **Paste** and below them the same page menu (tables, links and images keep
    their own menu). When the layout changes (margins, font, font size, window size, sidebars, images loading), the same
    text stays in view. In **page view** the same menu appears when you right-click a
    page; “Page view” is ticked there – untick it to return to editing. Every change in the dialog shows **immediately** in
    the text or the pages, but only provisionally: **Cancel** (or Esc) restores everything, only **Apply** saves. Drag the
    dialog by its dark title bar to move it out of the way.
  - **Page setup** (“File” group): format (A4, A5, A3, Letter, Legal), portrait or landscape, margin (e.g. `20mm`; without a
    unit, mm; four values for top, right, bottom, left; with a header or footer at least 10 mm stay free at the top or
    bottom so it is not cut off, with a logo at least the logo height + 6 mm at the bottom), header and footer with one field each on the left, in
    the centre and on the right; **⇧↩** in a field starts a new line (saved as `<br>`), ↩ applies. **Insert** adds placeholders: page `{page}`, total pages `{pages}`, title
    `{title}` (the “Title” field of the document properties, otherwise the first heading), date `{date}`
    (the **document date** from “Page setup”, e.g. the revision date of a checklist; without an entry, today) and today
    `{today}` (always the day of printing). The German forms `{seite}`, `{seiten}`, `{titel}`, `{datum}`, `{heute}` work just the
    same; the Insert buttons use the language of the interface. The same placeholders also work **in the document text**: the editor shows them
    as typed, page view, print and PDF show the value – for `{page}` the page the text is on (not inside code). Optionally the first page has no header and footer. Everything is then stored in the
    document properties.
  - More settings there: **Title page** (the content up to the first page break sits centred on a page of its own,
    e.g. title, subtitle, date, picture). The title page has **its own header and footer** (e.g. the publisher in the footer, on
    one line with the logo), see the choice “Title page” in the “Header and footer” tab. In the editor the title page looks as in page view: content centred at page height, a dashed page frame
    with header, footer and logo. “Two columns” is greyed out there. Further options: **Restart table numbers at 1 after every page
    break** and **Do not split tables across pages** (for all tables of the document). Even without
    this setting, short tables (up to half a page) are never split, and the header of a long table never stays alone at
    the bottom of a page but keeps at least two rows.
  - **Font and font size** of the whole document (also in “Page setup”), e.g. Helvetica/Arial 9 pt. Text with its own font
    or size keeps it.
  - **Line spacing** of the whole document (also in “Page setup”): default, 1, 1.15 (like Word's
    “Single”), 1.3, 1.5 or 2. The Word import takes it from the original. Tight tables follow it and then, as in Word, have
    no extra space above and below the text of a row.
  - **Logo:** **Choose image …** puts a picture at the top (in the header) or at the bottom of every page – left, centre
    or right each, with a selectable height (default 15mm); a logo at the top lies behind the header text, which then sits at the top edge of the logo, and the top
    margin grows with it. The text colour of header and footer can be set in the document properties with `kopfzeile-farbe:` / `fusszeile-farbe:` (e.g. `white` or `#1f4e9c`); the Word import sets it automatically. The image is embedded in the document properties; MiniMark scales large images down.
    Visible in page view, print and PDF.
  - **Numbered tables in the table of contents** (default: on, can be switched off): when the table of contents is
    inserted or updated, numbered tables (“1. Documents”) appear below their heading, with page numbers in print.
  - **Choice in the “Header and footer” tab: Document / Title page / This page** (as in the background window). **Document** shows
    all settings. **Title page** (only with the title page switched on) shows its header, footer and background. **Page**
    applies to the pages from the previous to the next page break: own header and footer (empty fields: as in the
    document) and background – like sections in Word. The preselection follows how the dialog was opened: File menu →
    Document, **right-click beside the page** (margin or surrounding area) → Page or Title page. It is stored at the page
    break (`data-kopfzeile`, `data-fusszeile`, `data-hintergrund`), for the first pages in the document properties.
    **Defaults** resets all fields (font size 9 pt, footer “Page x of y”).
  - **Template:** tick “This document is a template”. On saving, MiniMark then asks: **Save as new document …** (a copy
    without the template mark, e.g. a new checklist from the template) or **Overwrite template**. This keeps a template
    file with all page settings safe.
  - **Dot leaders in the table of contents** (default: on): in page view, print and PDF dots lead from the entry to the
    page number and the bullets disappear. The editor already shows the dots, with “#” standing in for the page
    number. Can be switched off
    in “Page setup”.
  - **Page break** (“Insert” group, button with menu “Page break | Blank page”; ⌘↩ or Ctrl+Enter as in Word; desktop
    app: Insert menu › Page Break or Blank Page) inserts a break at the cursor: in the middle of a paragraph it splits it, at its start the break goes before it, otherwise after it.
    **Blank page** (e.g. so that a chapter of a bound checklist starts on a right-hand page again): two page breaks in a
    row (menu item “Blank page” or ⌘↩ twice). In between, a page with the note “This page is intentionally left blank” appears (only German documents get
    “Diese Seite wurde absichtlich leer gelassen”; MiniMark detects the language from the text, so the note follows a
    translation). Own text: Page setup › Page › **Blank page** (document property `leerseite`). A table of contents is
    updated automatically when page breaks or blank pages are inserted or deleted. Background, header and footer of the
    first break continue after the blank page. **Deleting:** Backspace at the start of the line after a break or Delete at
    the end of the line before it removes exactly one break; right-click on a break offers “Delete page break” and – for
    a blank page – “Delete blank page (both breaks)”, and “Start on a left page” (see page view); header and footer with the page number stay. In the editor a dashed
    box between the two breaks shows the blank page. While the page view is being
    recalculated, a spinner turns in the middle.
  - **Two columns** (button next to page break; in the desktop app also Format menu › Two Columns, with a tick): the selected paragraphs and tables are set in two columns side by side
    (click again: one column). Headings are not split between the columns. In the page view, print
    and PDF long tables flow on into the next column (with repeated header) – unless **Do not split tables across pages**
    is on in the page dialog, then each table stays in one column. In the editor each table stays whole in one column.
    Short text after the section is not left alone on a page. In the page view and in print a bold arrow → appears at the right below a cut-off table part and the
    same arrow at the left above the continued part, which also gets its top line back and starts with the table's header row, followed by “(continued)” in
    italics – for columns as well as pages. A two-column section works best
    when it fits on one page; for longer content use several sections with a page break in between. The file stores
    `<div style="column-count:2;column-gap:2em">` around the content.
  - **Page view** (“View” group) shows the document in pages as it will be printed – with header and footer, page colours
    and page numbers in the table of contents. **Print …** prints these pages (the print window also offers
    “Save as PDF”), the **cross** at the top right (“Close preview”, or Esc) returns to the editor. Changes,
    e.g. in “Page setup”, appear immediately. Buttons that do nothing in page view are greyed out. Page breaks: a heading
    (also a short bold line) never stands alone at the bottom; a paragraph keeps at least two lines at the bottom and at the
    top; tables are split only between rows, with the header row repeated, and all parts keep the column widths. A section in
    two columns still starts on the same page when its first block fits there. The page number stands under each page (not
    printed).
    Keyboard shortcuts (Esc, zoom, print, find, ⌘Z …) also work after clicking into the pages. **Find** (⌘F) highlights
    the matches in the pages, ↩ moves on. The page view cannot be changed: the replace field is hidden there, replacing works only in the editor. Web links open in the browser, the footnote
    number jumps to the footnote (‹ goes back). **Double-click** (or right-click › “Edit here”) switches to the editor at
    exactly that spot (a double-clicked word stays selected there); the ↩ at a footnote jumps back to the reference; the right-click menu also offers “Copy” when text is selected. The zoom (bottom right)
    works here too, with a value of its own – editing and page view remember their zoom separately; with enough room two pages are shown side by side. **Like a book** (top right):
    the first page on its own, then 2 and 3, 4 and 5 … side by side – left pages have even numbers. In a book a table is
    only split onto the facing page: if you would have to turn the page to see its continuation, it starts (with the
    heading before it) on the next, left page; if it is longer than a spread, it keeps splitting there. Next to it: **Keep tables
    together**. Both switches are the same as in Page setup › Options (“Like a book”, document property `buch`, absent: on;
    “Do not split across pages”): switching them in page view changes the document (it is marked as changed, ⌘Z undoes it).
    Print and “Export as PDF document” follow this setting. **Start on a left page** (right-click a page break): in a book the pages after it start
    on the left, with a blank page before it if needed – e.g. between the preflight check and the normal checklist. In the
    editor the break reads “· starts on the left”. **These pages in landscape** (right-click the text or a page of the page view): the pages from the
    page break before to the next one are turned – for a wide table among portrait pages (like a section in Word). Stored at the
    break as `data-seite="quer"` (for the pages before the first break: document property `seite-anfang: quer`); a new break in
    that part takes it over. In the editor and in reading mode every part is as wide as a portrait page – the text of the
    landscape pages reflows, a wider table scrolls sideways; the break reads “· Landscape”. Printing, PDF and Word export turn those pages too; the Word and the PDF
    import bring in landscape sections and sideways pages that way. Clicking an entry in the table of
    contents jumps to the target and highlights it briefly.
  - **Editor like the paper:** in MiniMark documents the editor has the proportions of the paper (format minus left
    and right margins), enlarged to the usual width. Line breaks, indents and alignment therefore look exactly as in page
    view and print, just larger – also while Extended MD tools are hidden. The zoom at the bottom right
    enlarges further. The “Document properties” box is not enlarged.
  - **Code blocks, quotes, alert boxes and the table of contents** behave just like formulas (see
    below) when their content is narrower than the text: when placed they become as narrow as their content. A quote
    only snaps to “normal” at the left (alignment aligns a quote's text). **Wide blocks** (lines across the whole width)
    are **indented** when dragged sideways – in tab steps as with ⇥/⇧⇥; dragged up or down they move to another place.
  - **Placing formulas freely**: a formula on its own line can be grabbed like a table (by the
    formula itself or by ✥) and dragged sideways or to another place. Snapped at the left, centre or right it gets that
    normal alignment (as with the “Alignment” button); in between it keeps its position (in the file the line
    `<!-- position: 20mm, 0mm -->` above the formula). The menu (… or right-click) offers **Text wrap** – top and
    bottom, wrapped left or right – and **Reset position**. “Alignment” brings a freely placed formula back into the
    text. Page view, printing and Word export keep the position.
  - **Free positioning** (images and tables): drag an **image by itself**, a **table by the strip to its right or below
    it** (the pointer becomes a cross) – or either by **✥ at the top left** that appears on hover
    (held at the top, the blue line stays near the pointer) in any direction; a click on ✥ selects the object and
    shows its anchor (⌘ and ⇧ for several). Esc while dragging cancels – everything stays as it was. The object stays anchored to its place in the text (⚓ in the left
    margin, dashed line to the object while it is selected) and moves along when the text before it changes. Vertically it always sits **between two paragraphs** (or tables, lists) –
    room is made there, the text above and below stays as it is; never text beside it. It stays within the text area (not in the margins). A centred or right-aligned object becomes freely placed when dragged or resized and keeps its height; its alignment is dropped. When resizing, the edge opposite the handle stays where it is and the dragged edge stops at the text margin. **Snapping** with guides (like column dragging): left and right margin, centre on the page centre, left and right edge and centre of the object directly above and the old position (dashed frame). While dragging, the object glides over the text and a **blue line** shows the gap where it will land (if it is outside the window, a note at the window edge tells before which paragraph); at the old position the frame turns solid. Several objects in the same gap stand one below the other. Once snapped it holds
    until you pull with a jerk – also from the old position at the start. Vertically it first sticks to its height; pull it
    up or down with a jerk, pushing it back snaps it in again. At the top and bottom edge of the window the document scrolls on as soon as you clearly move the mouse there (not already when the handle sits at the window edge when you grab it) – at most to the start or end of the document; the object always stays inside the document. If the starting position is also a snap point (e.g. the page centre), both the frame and the green line appear. An image copied
    with ⌘C/⌘V goes to the cursor (only the horizontal offset is kept). **Esc** while dragging cancels, **⌘Z** undoes, right-click ›
    **Reset position** puts it back into the text. Page view and print show it in the same place. Stored as
    `data-pos="20mm 15mm"` on the image and as the line `<!-- position: 20mm, 15mm -->` above the table (horizontally from
    the left margin, vertically from the anchor); other programs simply show the object at its anchor. Not in table cells,
    lists, quotes and two-column sections.
  - **Moving and copying tables and images:** two handles, two meanings – *you drag what you see*: dragging the
    **object itself** places it freely (see above), dragging the **anchor ⚓** attaches it to another place in the text.
    The anchor appears in the left margin as soon as an image or table is selected (click the image or ✥); while dragging, a blue line shows where it goes. A freely placed object stays where it is on
    the page – only its place in the text changes; an object in the text moves to the new place. Holding ⌥ when releasing
    copies instead of moving (the copy sits at the new place in the text); while ⌥ is held, the pointer and the anchor show a “+”. The menu is under … at the top right. Or **click** to select and use **⌘C / ⌘X**, put the cursor where it should go and press
    **⌘V**. A table keeps all its settings (borders, numbering, alignment, font size) and becomes a block of its own next
    to the paragraph; in a two-column section it goes into the column you drag the anchor to. All other objects (contents, code block, quote,
    formula …) are dragged by ✥.
  - **Two-column sections** show a dashed frame and centre line on hover. Blocks run in document order, first left, then
    right; MiniMark splits so both columns are about equally tall (tables are not split). To decide yourself: right-click
    a table or paragraph in the section → **Right column starts here** – this block and everything after it go right
    (choose again to undo). The file contains `<div style="break-before:column"></div>`, the editor shows “Column break”.
  - **Borderless tables** show a fine dashed grid on hover so you can see they are tables. It is not printed.
  - **Editor and page view stay at the same place:** page view opens where you are in the editor, and “Close preview” shows
    the place that was showing in page view – down to the table row or list item.
  - **Spacing** (button in the “Insert” group) inserts empty space without text, e.g. between an image and
    a table. Right-click it: height ½, 1, 2 or 3 lines, or remove. The file contains
    `<div style="padding-top:1.5em"></div>`.
  - **Merge cells:** right-click a cell → “Merge with the cell to the right” (the content moves into the merged
    cell); “Unmerge cells” splits them again. The table is then saved as HTML (`colspan`). Without merging,
    long text still runs into empty cells beside it when that option is on.
  - **Save as standard Markdown …** (File menu) writes a copy without MiniMark extensions (no page breaks,
    fonts, colours, headers or footers; only alignment stays) – for other programs.
  - **New document:** stays plain Markdown but is shown in 9 pt with Extended MD on. As soon as a MiniMark
    extension is added (colour, alignment, table formatting, page break …), MiniMark creates the document properties
    with font size 9 pt.
  - **Notice “No longer standard Markdown”:** appears once per document when it gets its first extension. **Undo**
    takes that step back, **Got it** keeps it. Page setup and other document properties count too. If ⌘Z turns the
    document back into standard Markdown, the notice appears again next time. Can be turned off in the settings.
    Indenting (a paragraph or a block) is an extension too and triggers the notice.
  - **Standard Markdown view** (View, button with the eye): shows the document as other Markdown apps see it – without
    indents, colours, fonts, page breaks. View only: typing, clicking, the +paragraph line, handles and the context menu
    are off there. The position stays the same when switching: the cursor appears there as a blinking bar at the same
    text position and height; if you scroll in the view, the editor shows the same place afterwards. Close with the cross on the right of the blue bar, the same button, **Esc** or **⌘Z**;
    any other command (e.g. ⇧⌘E) also ends the view. In the bar, **Convert to standard MD** opens the standard
    version in a new tab (“name-standard.md”, not saved yet), with the cursor at the same place; the original stays unchanged.
  - **Copy with formatting:** copied text arrives in Word, Pages or Mail with font, size, colours,
    backgrounds and table borders. Within MiniMark the Markdown text is pasted as before.
  - **Text view:** formatting HTML tags (`<span …>`, `<div …>`, table tags, comments) and embedded image
    data are dimmed so the actual text stands out.
  - **Export as PDF document …** (“File” group and file menu › Export; desktop app: File › Export › “As PDF Document (.pdf) …”) writes the pages straight to a PDF file in the desktop app;
    in the browser it opens the print window (choose “Save as PDF” there).
  - **Print** (⌘P) always prints MiniMark documents (`minimark: 1` in the document properties) via the
    pages, i.e. with header, footer and page colours. Other documents print as before.
  - The **table of contents** gets page numbers in page view, print and PDF; in the editor and in other
    programs it stays a list of links.
- **Styles** (“Style” button next to the paragraph format, “Paragraph” group): saved formatting for selected text
  (**Character**, e.g. “Warning” red and bold) or whole paragraphs (**Paragraph**, e.g. “Title bar” with a background).
  One click applies the style; “No style” removes it. **Suggestions** (Warning, Small print, Note blue, Note grey,
  Title bar, Centred bold) are copied into the document when first used. **New style from selection …** saves the
  selection's formatting under a name. **Manage styles …**: “From selection” redefines a style – every place using it
  changes too; Rename, Delete (the text keeps its look). Styles are stored in the document properties
  (`formatvorlagen:`). A place belongs to a style when it is formatted exactly like it; the button is then blue and its
  tooltip names the style. Creating, changing, renaming and deleting styles is not undone by ⌘Z; applying them to text is.
- **Toolbar:** “Paragraph” group: paragraph format, style; quote, alert box, alignment, two columns.
  “Insert” group: table, horizontal rule, image, emoji, table of contents and list of images, page break, spacing.
- **Alignment** (button in the “Paragraph” group): in tables it aligns the column as before. Otherwise it aligns
  the paragraph at the cursor or the selected paragraphs: left, centre, right or justified. Choosing the same
  again or “Align left” removes the alignment.
  With an object chosen (or at the bar before/after it) it applies to the whole object – the same for all: image,
  table, formula, code block and table of contents move as a whole to the left, centre or right (code and contents
  entries stay left-aligned inside); in quotes and alert boxes the text is aligned and the bar stays on the left. The chain symbol of a heading does not count (it hangs to the right).
  A formula on its own line is centred by default – the button then shows “centre”; “Align left” puts it at the left
  margin, ⇥ indents it from there in tab steps, ⇧⇥ moves it back.
- **Decrease / increase indent** (two buttons in the “Lists” group, as in Word): in lists they move the
  item one level up or down (like ⇧Tab or Tab) – this always works, even without the switch. Otherwise
  they indent the paragraph or the selected paragraphs in steps of two character widths – with the cursor in
  a table, the whole table.
- **Images – text wrapping as in Word:** right-click the image for four options: **In line with text** (the image sits
  in the text like a large character; an image on its own moves to the start of the following paragraph), **Image left –
  text wraps right**, **Image right – text wraps left** and **Top and bottom** (the image stands alone on its line; left,
  centre or right is set with the **Alignment** button). The current option has a tick. Below, **End wrap after this
  paragraph** stops the wrapping after the paragraph next to the image – the next paragraph then starts below the image
  (otherwise it wraps too as long as the image reaches, as in Word). With the cursor in a paragraph with a wrapped image,
  “Alignment” still applies to the image: left or right puts it at the margin, Center puts it alone in the middle. The
  option is kept in the Word export.
- **Freely moved images (as in Word):** an image “wrapped left/right” or “in line” can be dragged freely by the image
  itself: the text flows around it **live**, on the side with more room (dragging it across the middle switches the side,
  and the tick in the menu follows). The **anchor** moves along to the text next to the image, which is also where the
  image is stored in the file. A “Top and bottom” image stays between two paragraphs when dragged and gets a paragraph of
  its own there. If a gap holds several objects, the drop height decides: below the middle of the other object =
  after it, otherwise before it – and that is the order in the file too. A “Top and bottom” object moves down below a
  wrapped table or image instead of covering it. “In line with text” removes the free position. Page view, print/PDF and Word export show the image in the
  same place. Code blocks, quotes, alert boxes and sections with a background stand next to a wrapped image (they do
  not run underneath it).
- **Tables – text wrapping:** right-click in a table shows three buttons under **Text wrapping** (name on hover): **Top and
  bottom (normal)** – the basic state of every table, as in any Markdown program: text only above and below, no marker in
  the file (standard Markdown) –, **Table left – text wraps right** and **Table right – text wraps left** (only if there is
  room for text next to the table, not with “Full width”); for a wrapped table also **End wrap after this paragraph**.
  **Dragging by ✥:** dragging a normal table **vertically** only moves it between paragraphs – it
  stays normal and standard Markdown. Only when dragged **sideways** (away from the left margin) does it get a marker
  `<!-- position: … -->` (still “top and bottom”); “Top and bottom (normal)” brings it back to the left margin. A wrapped
  table flows with the text live while dragging, on the side with more room, and snaps to the start of the paragraph it
  lands next to – its anchor; stored as `<!-- position: 0mm, 0mm, links -->` or `rechts`. Page view, print/PDF and Word
  export (floating table) show it in the same place.
- Alignment and indent work on whole blocks: a paragraph in a list, a quote or an existing section takes
  the whole block with it.

- **Notice above the document:** if a file uses Extended MD and the switch is off, a notice
  appears at the top. **Show for this document** shows the tools only in this tab while it is open (not in
  other tabs; forgotten when it is closed); the notice then says so and offers **Hide**. **Always show** turns
  the switch in the settings on. ✕ hides the notice for this file.
- **Document properties:** the header of a file (lines between two `---` at the very start) appears as
  a box. A click expands it. In MiniMark documents (`minimark: 1`) it shows fixed fields: title, page
  (format), margin, header, footer, background – change them, ↩ or leaving the field applies. Other entries
  are listed below read-only; **Edit all entries as text …** opens everything for editing. For headers from
  other programs there is only **Edit as text …**. Further entries MiniMark writes itself:
  `hintergrund-anfang` (colour of the pages before the first break) and `kopf-fuss-erste-seite: nein`. The colour
  of the pages after a break is stored at the break itself
  (`<div style="break-after:page" data-hintergrund="…"></div>`).
- **Coloured or differently set parts of a sentence** (`<span style="…">`) and **aligned, indented or
  shaded sections** (`<div align="…">` or `<div style="…">` with a blank line after the start and before
  the end) appear formatted and can be edited like normal text.
- **Images with `align="left"` or `align="right"`** sit at the margin, the text flows around them.
- **Other HTML blocks** (e.g. a table with coloured cells, a page break) appear rendered. **Double-click**
  opens the HTML text for editing. Invisible blocks (page break, end of text wrap) are shown as a small
  label that is not printed.
- What other programs show: GitHub shows the alignment but no colours or fonts (the text stays
  readable). Obsidian, Typora and the VS Code preview usually show everything.

## 20. MiniMark as a Nextcloud app

### MiniMark as a Nextcloud app

MiniMark can be installed as an app of its own in a Nextcloud (installer: see INSTALL.md). Nextcloud then shows
**MiniMark** in its menu, and the Files app offers **Open with MiniMark** in the menu (…) of `.md` and `.txt` files and of code files
(the same endings and names as when opening in MiniMark, e.g. `.py`, `.asm`, `.pas`, `Makefile`).
The file opens in MiniMark – in the same browser tab or app window, in place of the Files app (back with the browser's Back or the Nextcloud menu); **Save** writes back into the Nextcloud file. Clicking the file itself still opens
Nextcloud's own viewer.

In the Nextcloud app (and in Fundus' MiniMark when it runs in a tab of its own), **Open …** (⌘O), **Save as …** (⇧⌘S), the first save of a new document and the exports (Word,
HTML …) open the **Nextcloud file picker**: "All files", "Favorites" (Nextcloud's stars) and "Recent" (Nextcloud files
last opened in MiniMark) at the top, below them the folder path to click, "New folder" and, when opening, a search
field for the folder. A click on a folder opens it; double-click or ↩ opens a file, ⌘/⇧-click several (one tab each).
PDF, Word and HTML are converted as on import; what MiniMark cannot open (videos, pictures …) is grey. When saving:
the file name at the bottom, clicking a file takes its name, MiniMark asks before replacing. The picker starts in the
current file's folder, otherwise in the one used last. **Open from device …** / **Save on device …** at the bottom left
leads to the browser's usual dialog (where the browser has none, e.g. Safari: the file chooser or a download).
DeepL translation is not
available in the Nextcloud app (it needs the web version's server).

### Embedding in Nextcloud (Fundus) – address parameters

MiniMark can live on a Nextcloud server and open and save files right there, also embedded in another page (e.g. the
**Fundus** app). This is controlled by the part of the address after `#`, several items joined with `&`, e.g.
`index.html#nc=/remote.php/dav/files/jo/Notes/Flight.md&embed=1&view=1`.

| Parameter | Effect |
|---|---|
| `nc=<WebDAV path>` | opens this Nextcloud file; Save writes back to it (Nextcloud sign-in needed). Relative links and images in the document are looked up in the same Nextcloud folder. |
| `embed=1` | embedded mode: one document only (no tab bar, no “+”), no recovery copy, colour scheme always automatic, no manual and settings buttons. On touch devices and in note mode (`note=1`) the toolbar is folded; opened for a moment it folds again by itself after the tool. |
| `view=1` | (with `embed=1`) reading mode: only the document, not editable, without its header; links open with a tap, code blocks can be copied with their button. |
| `note=1` | (with `embed=1`) note mode: an empty, nameless document to write in, no file; nothing is saved, the embedding page fetches the text. ⌘/Ctrl+↩ reports “capture”. |
| `find=<words>` | several search words separated by a vertical bar: highlights them in the document and jumps to the first hit (↩ / ⇧↩ step through). Words in `"…"` count as a phrase. |
| `diag=1` | measuring aid for troubleshooting: shows window and scroll values in a corner. |

The embedding page (same server) controls MiniMark with messages `{mmFundus:{…}}`: `edit:true/false` (editing on/off –
off saves first), `get:<id>` (returns the text as Markdown), `focus:true` (cursor to the end),
`save:true` (saves like ⌘S; a save during a save is done right after), `getPos` (returns the reading place `pos:{i,off,y,fy}`; `fy` = the share of the top
block that is cut off, 0 … 1), `setPos` (sets it again when loading and holds it until the reader scrolls, types or clicks), `import:{name,data}` (note
mode: take over Word, PDF, HTML, Markdown or text). MiniMark answers with `ready`, `edit`, `error` (also when a file cannot be opened, e.g. because it is no text – before `ready`), `progress:{loaded,total}`
(loading progress), `build:{done,total}` (building a large document after loading, in characters of the text; the last one with `done` = `total`, right after it `finish:true` for the finishing steps, then `ready`; `&build=0` in the address builds in one go as up to 1.3.9.21), `open:<path>` (link to another Nextcloud file), `get`+`md`, `submit` and `imported:{ok,title|error}`. `exportHtml:{id}` returns the document as currently shown as one self-contained web page for sharing (`exportHtml:{id,ok,html,title}` or `{id,ok:false,error}`): light, pictures embedded, formulas as MathML, nothing loaded and no JavaScript, links absolute, footnotes jump within the file, source, author and date from the header under the title. `find:true` opens the find bar (reading and editing mode, also with the toolbar folded; already open: its text selected, search anew); with `text:'…'` Fundus' search term goes into the field if it is empty – searched at once, selected for overwriting, the bar on the first hit (1/n); `find:false` closes it (closed with Esc/×, MiniMark gives the keys back to the document itself); `focusDoc:true` puts the focus where arrows, Page Up/Down, space and Home/End scroll the visible text – in every view (in the text view while reading, the keys scroll the text instead of moving a caret); at every opening and closing – whatever did it – MiniMark reports `find:true/false`. In reading mode the bar only finds (no replacing), ⌘F/Ctrl+F opens it, ↩/F3/⌘G go on; an own search replaces Fundus' marks and the other way round. Embedded, the bar searches by Fundus' rules so the count matches: case does not matter, each word on its own and also as a word start (“term” finds “terms”), quoted words as a sequence with any non-letters between them (`"long term"` finds long-term, Long Term and a hyphen at a line end; a hyphen, dashes and “/” within a term count like a space, `long-term` finds the same as `"long term"`; quotes are " „ “ ” « », also mixed; an unclosed one runs to the end), `*` and `?` as wildcards, terms under 2 characters (without `*` and `?`) do not count. With “regular expression” it searches as usual; “match case” still applies.
Embedded, MiniMark keeps files it has read in its own store (at most 50 files / 100 MB) and only loads them again when
they have changed; signing out empties it.

**Look:** At the start MiniMark reports `{mmFundus:{look:1}}`. After that, and at every change, the embedding page can send `{fundusLook:{scheme,accent,onAccent,paper,ink,muted,line,field,radius,font}}`: `scheme` is `light` or `dark`, colors as `#rrggbb`, `radius` a number in px, `font` a list of installed fonts. Every message stands on its own; whatever is missing or invalid gets MiniMark’s own value. Only controls and dialogs change, not the document, print or export. MiniMark adjusts colors that are too weak until the text is readable (4.5 : 1).

Embedded, ⌘+ / ⌘− / ⌘0 (Ctrl on Windows/Linux) go to the browser, which zooms the whole page; MiniMark's own zoom stays on the buttons
in the status bar. If a file is locked while saving (HTTP 423 or 503), MiniMark tries again four times.

**Security rule (Content Security Policy) of the Fundus copy.** The MiniMark copy embedded in Fundus runs on the same origin as
Nextcloud. As a second layer of protection Fundus sets this rule for it (only for it – not for the web or desktop version) as an
HTTP header (`minimark/.htaccess`, mod_headers):

```
Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:; media-src 'self' data: blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
```

What it demands: data only from and to the own server (WebDAV, progress, saving) – so AI services and DeepL cannot be reached
when embedded; scripts, formula fonts, dictionaries, PDF and Word import, spell checking (WebAssembly), code colours (worker)
only from the own folder (there is no service worker in Nextcloud); pictures may also come from other https addresses or be embedded (data:/blob:);
no plug-ins (object), no changed base address, forms only to the own server, embedding only by pages of the same server. Inline
scripts are still allowed (`'unsafe-inline'`) because MiniMark is a single page with built-in script. **Whoever extends MiniMark
must keep the rule in mind:** every new outside source (server, font, library, worker, frame) needs an entry here, otherwise it
will not work in Fundus. Tested under the rule: reading with pictures and search, editing and saving, note, import of
Word/PDF/Markdown, web page export, formulas, spelling, code colours – without a single violation.

## 21. Licence

MiniMark © 2026 Jo Fabry (info@jofabry.de, [project page](https://jofabry.de/index.html?project=projekt-minimark)) is free
software under the **GNU Affero General Public License, version 3 or later** (AGPL-3.0-or-later). You may use, share and change
MiniMark; whoever offers a changed version to others – also over a server – must make its source available under the same
licence. MiniMark comes **without any warranty**. The full licence text is in the file `COPYING`.

Parts by others keep their own licences: highlight.js (BSD-3-Clause), KaTeX (MIT), Mermaid (MIT), pdf.js (Apache-2.0), the gemoji emoji list
(MIT), Hunspell for spell checking (LGPL 2.1) and the dictionaries (see `dict/LICENSES.txt`). The texts are in
`vendor/LICENSE-*.txt`.

