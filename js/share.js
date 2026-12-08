/*
 * Fundus – the "Share" list, one for both front ends (app: the viewer's share sheet; Fundus page in
 * Nextcloud: the share button of a list row). The entries live only here, so a new one shows on both
 * sides at once (Jo: keep both the same).
 *
 *  - Send as a web page (Markdown shown by MiniMark): one self-contained page with all pictures.
 *  - Send the file: loaded for this moment only (in memory, up to 200 MB), then the system share sheet.
 *  - Save on this device: a place to choose where the browser can (computer), else its downloads.
 *  - Convert into a clip (PDF, Word, text, web page file, photo, Markdown that is no clip yet): the collect dialog, MiniMark converts it, saved next to it.
 *  - Open in its own browser tab: MiniMark alone (documents it shows).
 *  - Open in Nextcloud: the file in Nextcloud's Files app (not Markdown: MiniMark shows that).
 *  - Print (1.0.4.44): the document itself, not the screen – a clip as MiniMark shows it, a PDF
 *    page by page (drawn by pdf.js), a picture fitted to the page. Cmd/Ctrl+P while a document is
 *    shown does the same (printKeys).
 *  - Public link: opens without signing in, read only, 2 days.
 *  - Internal link: needs a Nextcloud sign-in.
 * The share sheet must open right from a tap. When loading took too long for that (iOS), the row turns
 * gold – "Send now" – and the next tap opens it. Without a system share sheet (computer browsers) a link
 * is copied instead.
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
 *  o.mailPage(h) → Promise<{html, name}>  a mail as one web page (send, save, print); null: mails not shareable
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
	// a mail of a mail account and an attachment of one (1.1.1.133): no file in Nextcloud – no links,
	// no Nextcloud, no clip; a mail is sent, saved and printed as a web page (o.mailPage)
	const isMail = (h) => !!h && !!h.mail && !h.attachment;
	const isAtt = (h) => !!h && !!h.attachment;
	// a web page shown in the app (1.1.2.19): a page of its own, or Nextcloud's page of a file (then a file)
	const isWeb = (h) => !!h && !!h.webUrl;
	const webOnly = (h) => isWeb(h) && !(h.fileId > 0);
	const notFile = (h) => isMail(h) || isAtt(h) || webOnly(h);
	// Safari on a computer (1.1.1.136): print() only right from a tap – after loading it asked
	// "This website is trying to print" first
	const SAFARI = /^((?!chrome|chromium|crios|android|edg).)*safari/i.test(navigator.userAgent);
	const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

	/* Icons of the entries (24 × 24, drawn with the text colour) */
	const ICON = {
		page: '<path d="M4 5h16v14H4z"/><path d="M4 9h16M8 13h8M8 16h5"/>',
		file: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6h14v-6"/>',
		save: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>',
		print: '<path d="M7 9V3h10v6"/><path d="M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
		clip: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M12 11v6M9 14h6"/>',
		tab: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
		nc: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
		public: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
		link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		browser: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/><path d="M15 9l3-3M18 6h-3M18 6v3"/>',
		weblink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
	};

	window.FundusShare = function (o) {
		const tr = o.tr;
		const st = { seq: 0, ctrl: null, file: null, url: '', page: null, h: null };
		const rows = {};

		function fmtSize(n) {
			return n >= 1048576 ? (n / 1048576).toLocaleString(o.lang || undefined, { maximumFractionDigits: 1 }) + ' MB'
				: Math.max(1, Math.round(n / 1024)) + ' KB';
		}
		function shortDate(iso) {
			const d = new Date(iso + 'T00:00:00');
			return isNaN(d) ? iso : d.toLocaleDateString(o.lang || undefined, { year: 'numeric', month: '2-digit', day: '2-digit' });
		}
		/*
		 * Chrome and Edge (also on Android) send only certain kinds of files, by the name's ending –
		 * not Markdown, Word, ZIP … (canShare() does not always say so beforehand; the share then just
		 * failed). Markdown goes as a text file (.txt, the same content); other kinds are not offered
		 * there (1.0.4.65). Safari sends any file.
		 */
		const CHROMIUM = !!(navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)
			&& navigator.userAgentData.brands.some((b) => /Chromium/i.test(b.brand)));
		const CHROME_OK = /\.(bmp|css|csv|ehtml|flac|gif|htm|html|ico|jfif|jpeg|jpg|m4a|m4v|mp3|mp4|mpeg|mpg|oga|ogg|ogm|ogv|opus|pdf|pjp|pjpeg|png|shtm|shtml|svg|svgz|text|tif|tiff|txt|wav|weba|webm|webp|xbm)$/i;
		function sendAs(name) {
			name = String(name || '');
			if (!CHROMIUM || CHROME_OK.test(name)) {
				return { name, txt: false };
			}
			if (MD.test(name)) {
				return { name: name.replace(/\.[^.]+$/, '') + '.txt', txt: true };
			}
			return null;
		}
		function canShareFiles() {
			try {
				return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }));
			} catch (e) {
				return false;
			}
		}

		// ---- the entries, in this order on both sides
		const ITEMS = [
			// a web page in the app (1.1.2.19): the one way out of the app – on request, here
			{ id: 'browser', main: 'Open in the browser', sub: 'Outside Fundus, in your browser',
				when: (h) => isWeb(h), go: () => {
					const h = st.h;
					close();
					// the address was checked when the page opened (only https / http)
					window.open(h.webOrig || h.webUrl, '_blank', 'noopener,noreferrer');
				} },
			{ id: 'weblink', main: 'Send the link', sub: 'The address of the page',
				when: (h) => webOnly(h), go: () => shareUrl(st.h.webOrig || st.h.webUrl, st.h.title || st.h.name || '') },
			{ id: 'page', main: 'Send as a web page', sub: 'Readable on any device, with all pictures',
				when: (h) => (isMail(h) ? !!o.mailPage : !isAtt(h) && !!o.exportPage && (o.canPage ? o.canPage(h) : MD.test(h.name || ''))) && canShareFiles(), go: sharePage },
			{ id: 'file', main: 'Send the file', sub: '',
				when: (h) => !isMail(h) && !webOnly(h) && canShareFiles() && !(h.size > SHARE_MAX), go: shareFile },
			{ id: 'save', main: 'Save on this device', sub: 'A copy of the file, e.g. in Downloads',
				when: (h) => !webOnly(h) && (!isMail(h) || !!o.mailPage), go: shareSave },
			{ id: 'print', main: 'Print', sub: 'The document itself, page by page',
				when: (h) => canPrint(h), go: () => print(st.h) },
			{ id: 'clip', main: 'Convert into a clip', sub: 'MiniMark converts it, pictures included – the clip goes next to it',
				when: (h) => !notFile(h) && !!o.convert && clipFrom(h), go: shareClip },
			{ id: 'tab', main: 'Open in its own browser tab', sub: 'MiniMark on its own, with all its menus',
				when: (h) => !notFile(h) && !!o.openTab && (o.canTab ? o.canTab(h) : MD.test(h.name || '')), go: () => { const h = st.h; close(); o.openTab(h); } },
			// moved here from the viewer head (1.0.4.45); not for Markdown: MiniMark shows it
			{ id: 'nc', main: 'Open in Nextcloud', sub: 'In the Nextcloud Files app, with all its menus',
				when: (h) => !notFile(h) && !!o.openNc && !!h.fileId && h.type !== 'folder' && !MD.test(h.name || ''), go: () => { const h = st.h; close(); o.openNc(h); } },
			{ id: 'public', main: 'Send a public link', sub: 'Opens without signing in · read only · valid for 2 days',
				when: (h) => !notFile(h), go: sharePublic },
			{ id: 'link', main: 'Send the internal link', sub: 'Opens only with a Nextcloud sign-in',
				when: (h) => !notFile(h), go: shareInternal },
		];

		ITEMS.forEach((it) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = o.cls.row;
			b.dataset.share = it.id;
			if (o.cls.role) {
				b.setAttribute('role', o.cls.role);
			}
			const m = document.createElement('span');
			m.className = o.cls.main;
			const s = document.createElement('span');
			s.className = o.cls.sub;
			const ico = document.createElement('span');
			ico.className = 'fx-share-ico';
			ico.setAttribute('aria-hidden', 'true');
			ico.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
				+ (ICON[it.id] || '') + '</svg>';
			const txt = document.createElement('span');
			txt.className = 'fx-share-txt';
			txt.append(m, s);
			b.classList.add('fx-share-row');
			b.append(ico, txt);
			b.addEventListener('click', () => it.go());
			o.list.appendChild(b);
			rows[it.id] = { b, m, s, it };
		});

		function row(id, main, sub, ready, busy) {
			const r = rows[id];
			if (main !== null) {
				r.m.textContent = main;
			}
			if (sub !== null) {
				r.s.textContent = sub;
				r.s.hidden = sub === '';
			}
			r.b.classList.toggle(o.cls.ready, !!ready);
			r.b.setAttribute('aria-busy', busy ? 'true' : 'false');
		}

		function reset() {
			st.seq++;
			if (st.ctrl) {
				st.ctrl.abort();
			}
			st.ctrl = null;
			st.file = null;   // the memory goes back at once
			st.page = null;
			st.url = '';
			st.printReady = null;
			if (st.printFrame) {
				st.printFrame.done();   // made ready, not printed: the frame goes
				st.printFrame = null;
			}
		}

		function close() {
			reset();
			o.close();
		}

		/** Fills the rows for this file (shown or hidden, texts as new). */
		function show(h) {
			reset();
			st.h = h;
			ITEMS.forEach((it) => {
				const r = rows[it.id];
				r.b.hidden = !it.when(h);
				r.b.disabled = false;
				row(it.id, tr(it.main), it.sub ? tr(it.sub) : '', false, false);
			});
			if (isMail(h)) {
				row('save', null, tr('As a web page'), false, false);
				return;
			}
			if (webOnly(h)) {
				return;   // a web page: the browser and its link only
			}
			const as = sendAs(h.name);
			if (!as) {
				row('file', null, tr('This browser does not share this kind of file – please send a link.'), false, false);
				rows.file.b.disabled = true;
				return;
			}
			let note = h.size ? fmtSize(h.size) : '';
			if (as.txt) {
				note = tr('as a text file (.txt)') + (note ? ' · ' + note : '');
			}
			if (o.dirty && o.dirty()) {
				note += (note ? ' · ' : '') + tr('unsaved changes are not included');
			}
			row('file', null, note, false, false);
		}

		/** Opens the system share sheet; false when it needs a fresh tap (iOS after loading). */
		async function shareNow(data) {
			try {
				await navigator.share(data);
				close();
				return true;
			} catch (e) {
				if (e && e.name === 'AbortError') {
					close();   // the share sheet was dismissed
					return true;
				}
				if (e && e.name === 'NotAllowedError') {
					return false;
				}
				throw e;
			}
		}

		/** The file from the server, with progress in the row; null when outdated meanwhile. */
		async function load(id, h, seq, max) {
			if (isMail(h)) {
				row(id, tr('Loading …'), null, false, true);
				const r = await o.mailPage(h);
				return seq === st.seq ? new File([r.html], mailName(h, r), { type: 'text/html' }) : null;
			}
			const ctrl = st.ctrl = (window.AbortController ? new AbortController() : null);
			row(id, tr('Loading …'), null, false, true);
			const res = await fetch(o.davUrl(h), { credentials: 'same-origin', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
			if (!res.ok) {
				throw new Error('HTTP ' + res.status);
			}
			const total = Number(res.headers.get('Content-Length')) || h.size || 0;
			let blob;
			if (res.body && res.body.getReader) {
				const reader = res.body.getReader();
				const parts = [];
				let got = 0;
				for (;;) {
					const { done, value } = await reader.read();
					if (done) {
						break;
					}
					parts.push(value);
					got += value.length;
					if (max && got > max) {
						throw new Error('too large');
					}
					if (total && seq === st.seq) {
						row(id, tr('Loading … {p}', { p: Math.min(99, Math.floor((got * 100) / total)) + ' %' }), null, false, true);
					}
				}
				blob = new Blob(parts, { type: res.headers.get('Content-Type') || h.mime || 'application/octet-stream' });
			} else {
				blob = await res.blob();
			}
			if (seq !== st.seq) {
				return null;
			}
			const as = sendAs(h.name);
			if (as && as.txt && id === 'file') {
				return new File([blob], as.name, { type: 'text/plain' });   // Chrome: Markdown as .txt
			}
			const type = (blob.type || h.mime || 'application/octet-stream').split(';')[0];
			return new File([blob], h.name, { type });
		}

		/** File name of a mail saved as a web page: its subject. */
		function mailName(h, r) {
			const base = String((r && r.name) || h.title || h.name || 'Mail').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 120) || 'Mail';
			return base + '.html';
		}

		const busy = (id) => rows[id].b.disabled || rows[id].b.getAttribute('aria-busy') === 'true';

		async function shareFile() {
			const h = st.h;
			if (!h || busy('file')) {
				return;
			}
			const btn = rows.file.b;
			if (st.file) {
				// A fresh tap that is still refused: the browser does not share this kind of file
				// (Chrome on the Mac e.g. refuses Markdown). Say so and offer the links instead.
				let ok = false;
				try {
					ok = await shareNow({ files: [st.file] });   // only the file: a title would go along as a second item
				} catch (e) {
					ok = false;
				}
				if (!ok) {
					st.file = null;
					row('file', tr('Send the file'), tr('This browser does not share this kind of file – please send a link.'), false, false);
					btn.disabled = true;
				}
				return;
			}
			const seq = ++st.seq;
			try {
				const file = await load('file', h, seq, SHARE_MAX);
				if (!file) {
					return;
				}
				if (navigator.canShare && !navigator.canShare({ files: [file] })) {
					row('file', tr('Send the file'), tr('This kind of file cannot be shared here – please send a link.'), false, false);
					btn.disabled = true;
					return;
				}
				st.file = file;
				row('file', tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);
				await shareNow({ files: [file] });
			} catch (e) {
				if (seq !== st.seq || (st.ctrl && st.ctrl.signal.aborted)) {
					return;
				}
				row('file', tr('Send the file'), tr('The file could not be loaded.'), false, false);
			}
		}

		/**
		 * Save on this device. Where the browser lets one choose the place (Chrome, Edge on a computer), its
		 * save dialog comes first – it must open right from the click – then the file is loaded and written
		 * there. Elsewhere (Safari, iPhone, Android) the browser downloads it: into Downloads, on the iPhone
		 * with its question where to put it.
		 */
		async function shareSave() {
			const h = st.h;
			if (!h || busy('save')) {
				return;
			}
			if (window.showSaveFilePicker) {
				let handle = null;
				try {
					handle = await window.showSaveFilePicker({ suggestedName: isMail(h) ? mailName(h) : h.name });
				} catch (e) {
					if (e && e.name === 'AbortError') {
						return;   // the dialog was cancelled
					}
					handle = null;   // not allowed here: download instead
				}
				if (handle) {
					const seq = ++st.seq;
					try {
						const file = await load('save', h, seq, 0);
						if (!file) {
							return;
						}
						const w = await handle.createWritable();
						await w.write(file);
						await w.close();
						close();
						o.toast(tr('Saved: {name}', { name: handle.name || h.name }));
					} catch (e) {
						if (seq !== st.seq || (st.ctrl && st.ctrl.signal.aborted)) {
							return;
						}
						row('save', tr('Save on this device'), tr('The file could not be saved.'), false, false);
					}
					return;
				}
			}
			if (isMail(h)) {
				// a mail: its web page made here, then the browser's download
				const seq = ++st.seq;
				try {
					const file = await load('save', h, seq, 0);
					if (!file) {
						return;
					}
					const u = URL.createObjectURL(file);
					const a = document.createElement('a');
					a.href = u;
					a.download = file.name;
					document.body.appendChild(a);
					a.click();
					a.remove();
					setTimeout(() => URL.revokeObjectURL(u), 60000);
					close();
				} catch (e) {
					row('save', tr('Save on this device'), tr('The file could not be saved.'), false, false);
				}
				return;
			}
			// the server sends it straight to the browser's downloads (not through memory)
			const a = document.createElement('a');
			a.href = h.download || o.davUrl(h);   // an attachment: its download address
			a.download = h.name;
			a.rel = 'noopener';
			document.body.appendChild(a);
			a.click();
			a.remove();
			close();
		}

		async function sharePage() {
			const h = st.h;
			const btn = rows.page.b;
			if (!h || busy('page')) {
				return;
			}
			if (st.page) {
				// made already, the share sheet needed a fresh tap (iOS)
				let ok = false;
				try {
					ok = await shareNow({ files: [st.page] });
				} catch (e) {
					ok = false;
				}
				if (!ok) {
					st.page = null;
					row('page', tr('Send as a web page'), tr('The web page could not be shared.'), false, false);
					btn.disabled = true;
				}
				return;
			}
			const seq = ++st.seq;
			row('page', tr('Loading …'), null, false, true);
			try {
				const r = isMail(h) ? await o.mailPage(h) : await o.exportPage(h);
				if (seq !== st.seq) {
					return;
				}
				const file = new File([r.html], isMail(h) ? mailName(h, r) : h.name.replace(/\.(md|markdown|mdown|txt)$/i, '') + '.html', { type: 'text/html' });
				if (navigator.canShare && !navigator.canShare({ files: [file] })) {
					row('page', tr('Send as a web page'), tr('The web page could not be shared.'), false, false);
					btn.disabled = true;
					return;
				}
				st.page = file;
				row('page', tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);
				await shareNow({ files: [file] });
			} catch (e) {
				if (seq !== st.seq) {
					return;
				}
				row('page', tr('Send as a web page'), tr('The web page could not be made.'), false, false);
			}
		}

		async function shareClip() {
			const h = st.h;
			if (!h || busy('clip')) {
				return;
			}
			const seq = ++st.seq;
			try {
				const file = await load('clip', h, seq, 0);
				if (!file) {
					return;
				}
				close();
				o.convert(file, String(h.path || '').replace(/\/[^/]*$/, '') || '/');
			} catch (e) {
				if (seq !== st.seq || (st.ctrl && st.ctrl.signal.aborted)) {
					return;
				}
				row('clip', tr('Convert into a clip'), tr('The file could not be loaded.'), false, false);
			}
		}

		/** Shares a link, or copies it where the system share sheet is missing (computer browsers). */
		async function shareUrl(url, title) {
			if (navigator.share) {
				return shareNow({ title, url });
			}
			try {
				await navigator.clipboard.writeText(url);
				o.toast(tr('Link copied: {url}', { url }));
			} catch (e) {
				o.toast(url);
			}
			close();
			return true;
		}

		/** Shares a link and says so when that did not work (the share sheet refused or failed). */
		async function shareOut(url, title) {
			let ok;
			try {
				ok = await shareUrl(url, title);
			} catch (e) {
				o.toast(tr('Sharing failed: {err}', { err: e.message || e.name || '' }));
				return;
			}
			if (!ok) {
				o.toast(tr('Sharing was not allowed. Please try again.'));
			}
		}

		async function sharePublic() {
			const h = st.h;
			if (!h || rows.public.b.getAttribute('aria-busy') === 'true') {
				return;
			}
			if (st.url) {
				await shareOut(st.url, h.name);
				return;
			}
			const seq = st.seq;
			row('public', tr('Creating the link …'), null, false, true);
			let r;
			try {
				r = await o.apiPost('/api/share/public', { fileId: h.fileId });
			} catch (e) {
				if (seq === st.seq) {
					row('public', tr('Send a public link'), tr('The public link could not be created: {err}', { err: e.message }), false, false);
				}
				return;
			}
			if (seq !== st.seq) {
				return;
			}
			st.url = r.url;
			row('public', tr('Send link now'), tr('valid until {date}', { date: shortDate(r.expires) }), true, false);
			await shareOut(r.url, h.name);
		}

		async function shareInternal() {
			const h = st.h;
			if (h) {
				await shareOut(o.internalUrl(h), h.name);
			}
		}

		// ---- printing

		/** What can be printed: a document MiniMark shows (its page), a PDF, a picture. */
		function canPrint(h) {
			if (!h || h.type === 'folder' || webOnly(h)) {
				return false;
			}
			const n = h.name || '';
			if (isMail(h)) {
				return !!o.mailPage;   // the mail as it is shown, with its header (1.1.1.133)
			}
			return PDF.test(n) || IMG.test(n) || (!isAtt(h) && !!o.exportPage && (o.canPage ? o.canPage(h) : MD.test(n)));
		}

		let pdfLib = null;
		async function pdfjs() {
			if (!pdfLib) {
				pdfLib = await import(BASE + 'pdfjs/pdf.mjs');
				pdfLib.GlobalWorkerOptions.workerSrc = BASE + 'pdfjs/pdf.worker.mjs';
			}
			return pdfLib;
		}

		/** A PDF as pictures of its pages (about 150 dpi), one after the other – the memory goes back page by page. */
		async function pdfPages(file, seq) {
			const lib = await pdfjs();
			const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
			const out = [];
			try {
				for (let i = 1; i <= doc.numPages; i++) {
					if (seq !== st.seq) {
						return null;
					}
					row('print', tr('Preparing … {p}', { p: i + ' / ' + doc.numPages }), null, false, true);
					const page = await doc.getPage(i);
					const vp = page.getViewport({ scale: 150 / 72 });
					const c = document.createElement('canvas');
					c.width = Math.ceil(vp.width);
					c.height = Math.ceil(vp.height);
					await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
					const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
					out.push({ url: URL.createObjectURL(blob), w: vp.width, h: vp.height });
					c.width = 0;
					c.height = 0;
					page.cleanup();
				}
			} finally {
				doc.destroy();
			}
			return out;
		}

		/** A web page of pictures, one per printed page. */
		function picturesPage(title, pics) {
			const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
			return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>'
				+ '@page{margin:0}html,body{margin:0;padding:0;background:#fff}'
				// one page each, never taller than a page (1.1.1.136): a picture a little too high ran on and
				// every second printed page came out empty (Safari)
				+ 'img{display:block;width:99%;height:auto;max-height:95vh;object-fit:contain;margin:0 auto;break-after:page;page-break-after:always;break-inside:avoid}'
				+ 'img:last-child{break-after:auto;page-break-after:auto}'
				+ '@media screen{img{height:auto;max-height:none;margin:0 auto 12px}}'
				+ '</style></head><body>' + pics.map((p) => '<img src="' + p.url + '" alt="">').join('') + '</body></html>';
		}

		/** The page to print, made ready: { html, urls } (urls: pictures to give back afterwards). */
		async function printable(h, seq) {
			const n = h.name || '';
			if (isMail(h)) {
				row('print', tr('Preparing …'), null, false, true);
				const r = await o.mailPage(h);
				return { html: r.html, urls: [] };
			}
			if (PDF.test(n)) {
				const file = await load('print', h, seq, 0);
				if (!file) {
					return null;
				}
				const pics = await pdfPages(file, seq);
				return pics && { html: picturesPage(h.title || n, pics), urls: pics.map((p) => p.url) };
			}
			if (IMG.test(n)) {
				const file = await load('print', h, seq, 0);
				if (!file) {
					return null;
				}
				const url = URL.createObjectURL(file);
				return { html: picturesPage(h.title || n, [{ url }]), urls: [url] };
			}
			row('print', tr('Preparing …'), null, false, true);
			const r = await o.exportPage(h);
			return { html: r.html, urls: [] };
		}

		/** Waits until the pictures of a document are there (at most 15 s). */
		function picturesReady(doc) {
			const imgs = [...doc.images].filter((i) => !i.complete);
			return Promise.race([
				Promise.all(imgs.map((i) => new Promise((r) => { i.onload = r; i.onerror = r; }))),
				new Promise((r) => setTimeout(r, 15000)),
			]);
		}

		/**
		 * Print in a hidden frame (the browser's print dialog shows only that document) – computer,
		 * Android. iPhone/iPad (1.0.4.47): Safari prints from a frame the whole app, and in the app
		 * from the Home Screen a window of its own shows the page full-screen without any controls and
		 * no print dialog (Jo). There instead:
		 *  - PDF, picture: the file into the share window – its "Print" prints it as it is;
		 *  - a clip: printed right in this page (everything else hidden for printing); where that
		 *    does not open the print dialog, the page goes into the share window instead.
		 * Both need a fresh tap after preparing: the row turns gold ("Print now").
		 */
		async function print(h) {
			if (!h || busy('print')) {
				return;
			}
			if (st.printFrame) {
				// made ready before (Safari): printed right from this tap
				const pf = st.printFrame;
				st.printFrame = null;
				pf.w.addEventListener('afterprint', pf.done);
				pf.w.focus();
				pf.w.print();
				setTimeout(pf.done, 120000);
				close();
				return;
			}
			if (st.printReady) {
				const r = st.printReady;
				st.printReady = null;
				if (r.file) {
					try {
						if (!(await shareNow({ files: [r.file] }))) {
							st.printReady = r;   // needs another tap
						}
					} catch (e) {
						row('print', tr('Print'), tr('The document could not be prepared for printing.'), false, false);
					}
					return;
				}
				const ok = await printInPage(r.html);
				if (!ok) {
					// no print dialog here: the share window has "Print"
					st.printReady = { file: new File([r.html], (h.name || 'Fundus').replace(/\.(md|markdown|mdown|txt)$/i, '') + '.html', { type: 'text/html' }) };
					row('print', tr('Print now'), tr('In the share window choose “Print”.'), true, false);
				}
				return;
			}
			const seq = ++st.seq;
			let r;
			try {
				if (IOS && (PDF.test(h.name || '') || IMG.test(h.name || ''))) {
					const file = await load('print', h, seq, 0);
					// the right type, so that the share window offers "Print" (a server may say octet-stream)
					r = file && { file: PDF.test(h.name || '') && file.type !== 'application/pdf' ? new File([file], file.name, { type: 'application/pdf' }) : file };
				} else {
					r = await printable(h, seq);
				}
			} catch (e) {
				if (seq === st.seq) {
					row('print', tr('Print'), tr('The document could not be prepared for printing.'), false, false);
				}
				return;
			}
			if (!r || seq !== st.seq) {
				return;
			}
			row('print', tr('Print'), tr('The document itself, page by page'), false, false);
			if (IOS) {
				st.printReady = r;
				row('print', tr('Print now'), r.file ? tr('In the share window choose “Print”.') : h.name, true, false);
				return;
			}
			if (!SAFARI) {
				close();
			}
			const f = document.createElement('iframe');
			f.setAttribute('aria-hidden', 'true');
			f.tabIndex = -1;
			// the size of an A4 page (at 96 dpi), out of sight (1.1.1.135): Safari lays out what it prints
			// from a frame at the frame's own size – in a frame of 1 × 1 px "one page high" (100vh) was
			// 1 px, and a PDF came out as empty pages
			f.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;opacity:0;pointer-events:none';
			let gone = false;
			const done = () => {
				if (!gone) {
					gone = true;
					setTimeout(() => {
						f.remove();
						r.urls.forEach((u) => URL.revokeObjectURL(u));
					}, 1000);
				}
			};
			f.addEventListener('load', async () => {
				const w = f.contentWindow;
				await picturesReady(w.document);
				if (SAFARI) {
					// ready: the next tap prints (no question from Safari)
					if (seq !== st.seq) {
						done();
						return;
					}
					st.printFrame = { w, done };
					row('print', tr('Print now'), h.name, true, false);
					return;
				}
				w.addEventListener('afterprint', done);
				w.focus();
				w.print();
				setTimeout(done, 120000);   // no afterprint (older browsers)
			}, { once: true });
			f.srcdoc = r.html;
			document.body.appendChild(f);
		}

		/**
		 * Prints a page right in this window: it goes into a part of its own (its styles kept apart
		 * from the app's), and for printing everything else is hidden. Resolves false when no print
		 * dialog came (no "beforeprint" – the app from the Home Screen on older iOS).
		 */
		function printInPage(html) {
			const doc = new DOMParser().parseFromString(html, 'text/html');
			const host = document.createElement('div');
			host.id = 'fx-printroot';
			const root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
			root.innerHTML = [...doc.querySelectorAll('style, link[rel=stylesheet]')].map((n) => n.outerHTML).join('') + doc.body.innerHTML;
			const css = document.createElement('style');
			css.id = 'fx-printcss';
			css.textContent = '#fx-printroot{display:none}@media print{body>*:not(#fx-printroot){display:none!important}#fx-printroot{display:block!important}html,body{background:#fff!important;overflow:visible!important;height:auto!important}}';
			document.head.appendChild(css);
			document.body.appendChild(host);
			let began = false;
			const before = () => {
				began = true;
				close();   // the sheet goes only once printing really begins (else it offers the share window)
			};
			const cleanup = () => {
				window.removeEventListener('beforeprint', before);
				window.removeEventListener('afterprint', cleanup);
				host.remove();
				css.remove();
			};
			window.addEventListener('beforeprint', before);
			window.addEventListener('afterprint', cleanup);
			return picturesReady(root.querySelectorAll ? { images: root.querySelectorAll('img') } : document).then(() => new Promise((res) => {
				try {
					window.print();
				} catch (e) {
					// not here
				}
				setTimeout(() => {
					if (!began) {
						cleanup();
						res(false);
					} else {
						res(true);
					}
				}, 1200);
				setTimeout(cleanup, 300000);   // no afterprint
			}));
		}

		/**
		 * Cmd/Ctrl+P while a document is shown prints that document (not the screen) – on this window
		 * and on frames inside it (MiniMark). current() → the shown file or null.
		 */
		function printKeys(win, current) {
			win.addEventListener('keydown', (e) => {
				if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'p' || e.key === 'P')) {
					const h = current();
					if (h && canPrint(h)) {
						e.preventDefault();
						e.stopPropagation();
						st.h = h;
						reset();
						print(h);
					}
				}
			}, true);
		}

		return { show, reset, print: (h) => { st.h = h; reset(); print(h); }, canPrint, printKeys };
	};
}());
