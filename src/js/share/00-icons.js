//@@ share.js – limits and icons of the share entries
/*
 * Fundus – the "Share" list, one for both front ends (app: the viewer's share sheet; Fundus page in
 * Nextcloud: the share button of a list row). The entries live only here, so a new one shows on both
 * sides at once (Jo: keep both the same).
 *
 *  - Send as a web page (Markdown shown by MiniMark): one self-contained page with all pictures.
 *  - Send the file: loaded for this moment only (in memory, up to 200 MB), then the system share sheet.
 *  - Save on this device: a place to choose where the browser can (computer), else its downloads.
 *  - Convert into a clip (PDF, Word, text, web page file, photo, Markdown that is no clip yet): the collect dialog, MiniMark converts it, saved next to it.
 *  - Collect mail (an open mail): a clip of it with its attachments, by the collect dialog.
 *  - Open in its own browser tab: MiniMark alone (documents it shows).
 *  - Open in Nextcloud: the file in Nextcloud's Files app (not Markdown: MiniMark shows that).
 *  - Print (1.0.4.44): the document itself, not the screen – a clip as MiniMark shows it, a PDF
 *    page by page (drawn by pdf.js), a picture fitted to the page. Cmd/Ctrl+P while a document is
 *    shown does the same (printKeys).
 *  - Public link: opens without signing in, read only, 2 days.
 *  - Internal link: needs a Nextcloud sign-in.
 * The share sheet and the print dialog open only right from a tap. So the file is made ready as the
 * list opens (1.1.8.12: a PDF from the viewer, else fetched up to 60 MB; a printout laid out on a
 * computer) – every entry works on the first tap. iPhone/iPad have one entry for Apple's share window
 * (send, save, print); the two links are one entry with its two choices. Only what was not ready in
 * time turns gold – "Send now" / "Print now" – for the next tap. Without a system share sheet
 * (computer browsers) a link is copied instead.
 *
 * Each entry has an icon in front (1.0.4.44).
 *
 * window.FundusShare(o) → { show(h), reset(), print(h), canPrint(h), printKeys(win, current) }
 *  o.list      element the rows go into
 *  o.cls       { row, main, sub, ready } class names of the front end
 *  o.tr        translation; o.toast(text) a short message
 *  o.api(path) GET → JSON; o.apiPost(path, data) POST → JSON
 *  o.davUrl(h) the file's WebDAV address; o.internalUrl(h) its Nextcloud link
 *  o.exportPage(h) → Promise<{html}>   the document as one web page (MiniMark), or null: no such entry
 *  o.canPage(h)  optional: whether that entry fits this file (default: a Markdown file)
 *  o.convert(file, folder)             opens the collect dialog with the file (null: no such entry)
 *  o.openTab(h) / o.canTab(h)         MiniMark with the file in a tab of its own (null: no such entry)
 *  o.openNc(h)                         the file in Nextcloud (null: no such entry)
 *  o.mailPage(h) → Promise<{html, name}>  a mail or the help as one web page (send, save, print); null: not shareable
 *  o.dirty()   unsaved changes in the shown document; o.close() closes the sheet / menu
 *  o.lang      language for numbers and dates
 */
(function () {
	'use strict';

	const SHARE_MAX = 200 * 1024 * 1024;
	/** Files MiniMark can convert into a clip (as in the collect dialog's "Choose a file"); Markdown only when not a clip yet. */
	const CLIP_FROM = /\.(pdf|docx|txt|html?|jpe?g|png|gif|webp|heic|heif)$/i;
	const CLIP_MD = /\.(md|markdown)$/i;
	const clipFrom = (h) => CLIP_FROM.test(h.name || '') || (CLIP_MD.test(h.name || '') && h.type !== 'clip');
	const MD = /\.(md|markdown|mdown)$/i;
	const PDF = /\.pdf$/i;
	const IMG = /\.(jpe?g|png|gif|webp|bmp|svg)$/i;
	// where pdf.js lies (next to this file), for printing PDFs
	const BASE = (document.currentScript && document.currentScript.src || '').replace(/share\.js.*$/, '');
	const VER = ((document.currentScript && document.currentScript.src || '').match(/[?&]v=([^&#]+)/) || [])[1] || '';
	// a mail of a mail account and an attachment of one (1.1.1.133): no file in Nextcloud – no links,
	// no Nextcloud, no clip; a mail is sent, saved and printed as a web page (o.mailPage)
	// – and so is the help (1.2.7.114): sent, saved and printed as one web page, no file in Nextcloud
	const isMail = (h) => !!h && (!!h.mail || !!h.help) && !h.attachment;
	const isAtt = (h) => !!h && !!h.attachment;
	// a web page shown in the app (1.1.2.19): a page of its own, or Nextcloud's page of a file (then a file)
	const isWeb = (h) => !!h && !!h.webUrl;
	const webOnly = (h) => isWeb(h) && !(h.fileId > 0);
	const notFile = (h) => isMail(h) || isAtt(h) || webOnly(h);
	// Safari on a computer (1.1.1.136): print() only right from a tap – after loading it asked
	// "This website is trying to print" first
	const SAFARI = /^((?!chrome|chromium|crios|android|edg).)*safari/i.test(navigator.userAgent);
	const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	// Safari's engine, also where the name "Safari" is missing (an app placed in the Dock …; 1.2.3.23, Jo: Safari asked
	// "This website is trying to print" – the page printed by itself once laid out, as only Chrome may):
	// it prints only right from a tap
	const WEBKIT = /AppleWebKit/i.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Android|Firefox|FxiOS/i.test(navigator.userAgent);
	const TAP_PRINT = SAFARI || IOS || WEBKIT;

	/* Icons of the entries (24 × 24, drawn with the text colour) */
	const ICON = {
		page: '<path d="M4 5h16v14H4z"/><path d="M4 9h16M8 13h8M8 16h5"/>',
		file: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6h14v-6"/>',
		save: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>',
		print: '<path d="M7 9V3h10v6"/><path d="M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
		place: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13l2.5 2.5 2.5-2.5"/>',
		clip: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M12 11v6M9 14h6"/>',
		tab: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
		nc: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
		public: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
		link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		browser: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/><path d="M15 9l3-3M18 6h-3M18 6v3"/>',
		apple: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6h14v-6"/>',
		links: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		weblink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
	};

