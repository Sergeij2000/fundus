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
		apple: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6h14v-6"/>',
		links: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		weblink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
	};

	window.FundusShare = function (o) {
		const tr = o.tr;
		const st = { seq: 0, ctrl: null, file: null, url: '', note: '', page: null, h: null };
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
		/** iPhone/iPad: a mail or a document MiniMark shows goes into the share window as its web page. */
		function pageOf(h) {
			return isMail(h) ? !!o.mailPage : !isAtt(h) && !!o.exportPage && (o.canPage ? o.canPage(h) : MD.test(h.name || ''));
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
			// iPhone / iPad (1.1.8.12, Jo): one entry for Apple's share window – it has mail, AirDrop,
			// "Save to Files" and "Print"; the file is ready before the tap, so it opens at once
			{ id: 'apple', main: 'Share, save, print …', sub: 'Mail, AirDrop, save in Files, print',
				when: (h) => IOS && canShareFiles() && !webOnly(h) && h.type !== 'folder' && !(h.size > SHARE_MAX), go: shareApple },
			// not on iPhone/iPad (1.1.8.18, Jo: Android had more entries than the computer): sending, the web
			// page and saving are choices in one entry, as the two links are – the three items below become them
			{ id: 'filegrp', main: 'The file', sub: '', when: (h) => !IOS && FILE_GROUP.some((g) => ITEMS.find((x) => x.id === g.id).when(h)), go: null, group: true },
			{ id: 'page', main: 'Send as a web page', sub: 'Readable on any device, with all pictures',
				when: (h) => !IOS && (isMail(h) ? !!o.mailPage : !isAtt(h) && !!o.exportPage && (o.canPage ? o.canPage(h) : MD.test(h.name || ''))) && canShareFiles(), go: sharePage },
			{ id: 'file', main: 'Send the file', sub: '',
				when: (h) => !isMail(h) && !webOnly(h) && canShareFiles() && !(h.size > SHARE_MAX) && (!IOS || pageOf(h)), go: shareFile },
			{ id: 'save', main: 'Save on this device', sub: 'A copy of the file, e.g. in Downloads',
				when: (h) => !IOS && !webOnly(h) && (!isMail(h) || !!o.mailPage), go: shareSave },
			{ id: 'print', main: 'Print', sub: 'The document itself, page by page',
				// iPhone/iPad too (1.2.3.17, Jo): Apple's share window offers no "Print" for a clip (a web page);
				// since 1.2.3.19 it opens Apple's print window itself, as on a computer
				when: (h) => canPrint(h), go: () => print(st.h) },
			{ id: 'clip', main: 'Convert into a clip', sub: 'MiniMark converts it, pictures included – the clip goes next to it',
				when: (h) => !notFile(h) && !!o.convert && clipFrom(h), go: shareClip },
			{ id: 'tab', main: 'Open in its own browser tab', sub: 'MiniMark on its own, with all its menus',
				when: (h) => !notFile(h) && !!o.openTab && (o.canTab ? o.canTab(h) : MD.test(h.name || '')), go: () => { const h = st.h; close(); o.openTab(h); } },
			// moved here from the viewer head (1.0.4.45); not for Markdown: MiniMark shows it
			{ id: 'nc', main: 'Open in Nextcloud', sub: 'In the Nextcloud Files app, with all its menus',
				when: (h) => !notFile(h) && !!o.openNc && !!h.fileId && h.type !== 'folder' && !MD.test(h.name || ''), go: () => { const h = st.h; close(); o.openNc(h); } },
			// the two links in one entry (1.1.8.12, Jo): the choice right in it
			{ id: 'links', main: 'Send a link', sub: 'Public: without signing in, read only, for the days you choose · Internal: with a Nextcloud sign-in', when: (h) => !notFile(h), go: null,
				pills: [
					{ id: 'public', main: 'Public', title: 'Opens without signing in · read only · for the days you choose', go: () => (st.url ? sharePublic(0) : pickDays()) },
					{ id: 'link', main: 'Internal', title: 'Opens only with a Nextcloud sign-in', go: () => shareInternal() },
				] },
		];

		// the members of "The file" (not iOS) and their choice's label, in this order
		const FILE_GROUP = [{ id: 'file', label: 'Send' }, { id: 'page', label: 'As web page' }, { id: 'save', label: 'Save' }];
		const pills = {};
		let groupBox = null;
		let groupRow = null;
		ITEMS.forEach((it) => {
			const member = !IOS && FILE_GROUP.find((g) => g.id === it.id);
			if (member) {
				// a choice in "The file": the row's state (text, gold, busy, disabled, hidden) goes on the choice
				const pb = document.createElement('button');
				pb.type = 'button';
				pb.className = 'fx-share-pill' + (o.cls.pill ? ' ' + o.cls.pill : '');
				pb.dataset.share = it.id;
				pb.addEventListener('click', () => it.go());
				groupBox.appendChild(pb);
				rows[it.id] = { b: pb, m: pb, s: groupRow.s, it, label: member.label };
				return;
			}
			// an entry with its own choices is no button itself (buttons cannot hold buttons)
			const b = document.createElement(it.pills || it.group ? 'div' : 'button');
			if (!(it.pills || it.group)) {
				b.type = 'button';
			}
			b.className = o.cls.row;
			b.dataset.share = it.id;
			const hasPills = !!(it.pills || it.group);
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
				+ (ICON[it.group ? 'file' : it.id] || '') + '</svg>';
			const txt = document.createElement('span');
			txt.className = 'fx-share-txt';
			txt.append(m, s);
			b.classList.add('fx-share-row');
			b.append(ico, txt);
			if (hasPills) {
				b.classList.add('fx-share-group');
				const box = document.createElement('span');
				box.className = 'fx-share-pills';
				if (it.group) {
					groupBox = box;
				}
				(it.pills || []).forEach((pl) => {
					const pb = document.createElement('button');
					pb.type = 'button';
					pb.className = 'fx-share-pill' + (o.cls.pill ? ' ' + o.cls.pill : '');
					pb.dataset.share = pl.id;
					pb.addEventListener('click', () => pl.go());
					box.appendChild(pb);
					pills[pl.id] = { b: pb, pl };
				});
				txt.appendChild(box);
			} else {
				b.addEventListener('click', () => it.go());
			}
			o.list.appendChild(b);
			rows[it.id] = { b, m, s, it };
			if (it.group) {
				groupRow = rows[it.id];
			}
		});

		/*
		 * How long a public link stays valid (1.1.8.19, Jo: choice B): "Public" first shows the days
		 * to choose, the last choice in gold (1.1.8.22: no setting of its own); a tap on one makes the
		 * link. The choices come from the server (within the admin's limit) when the sheet opens.
		 */
		const linkDays = { days: 2, choices: [1, 2, 7, 30] };
		const dayBox = rows.links.b.querySelector('.fx-share-pills');
		const dayPills = [];
		function daysText(d) {
			if (d < 0) {
				return '∞';   // for ever (1.1.8.20, Jo)
			}
			return d === 1 ? tr('1 day') : tr('{n} days', { n: d });
		}
		function dayPillsDraw() {
			dayPills.forEach((b) => b.remove());
			dayPills.length = 0;
			linkDays.choices.forEach((d) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fx-share-pill' + (o.cls.pill ? ' ' + o.cls.pill : '');
				b.dataset.days = String(d);
				b.textContent = daysText(d);
				b.title = d < 0 ? tr('The public link is valid for ever') : tr('The public link is valid for {days}', { days: daysText(d) });
				if (d < 0) {
					b.setAttribute('aria-label', tr('For ever'));
				}
				b.classList.toggle('fx-ready', d === linkDays.days);
				b.hidden = true;
				b.addEventListener('click', () => {
					daysShown(false);
					sharePublic(d);
				});
				dayBox.appendChild(b);
				dayPills.push(b);
			});
		}
		function daysShown(on) {
			pills.public.b.hidden = on;
			pills.link.b.hidden = on;
			dayPills.forEach((b) => { b.hidden = !on; });
			rows.links.s.textContent = on ? tr('How long shall the public link be valid?') : tr(rows.links.it.sub);
		}
		function pickDays() {
			if (!pills.public.b.hidden && pills.public.b.getAttribute('aria-busy') === 'true') {
				return;
			}
			dayPillsDraw();
			daysShown(true);
			const first = dayPills.find((b) => b.classList.contains('fx-ready')) || dayPills[0];
			if (first) {
				first.focus({ preventScroll: true });
			}
		}
		/** The user's default and the choices, from the server – each time the sheet opens (changed elsewhere). */
		async function daysLoad() {
			if (!o.api) {
				return;
			}
			try {
				const r = await o.api('/api/share/days');
				if (r && Array.isArray(r.choices) && r.choices.length) {
					linkDays.choices = r.choices.map(Number).filter((d) => d > 0 || d === -1);
					linkDays.days = Number(r.days) || linkDays.choices[0];
				}
			} catch (e) {
				// offline: the last known choices
			}
		}

		function row(id, main, sub, ready, busy) {
			const r = rows[id];
			if (main !== null) {
				// a choice shows its short label, not the entry's long name
				r.m.textContent = r.label && main === tr(r.it.main) ? tr(r.label) : main;
			}
			if (sub !== null) {
				r.s.textContent = sub;
				r.s.hidden = sub === '';
			}
			r.b.classList.toggle(r.label ? 'fx-ready' : o.cls.ready, !!ready);
			r.b.setAttribute('aria-busy', busy ? 'true' : 'false');
		}

		/** A link choice: its text (null: as at first), gold when it needs a fresh tap, busy while made. */
		function pill(id, text, ready, isBusy) {
			const p = pills[id];
			if (!p) {
				return;
			}
			p.b.textContent = text === null ? tr(p.pl.main) : text;
			p.b.title = tr(p.pl.title);
			p.b.classList.toggle('fx-ready', !!ready);
			p.b.setAttribute('aria-busy', isBusy ? 'true' : 'false');
		}

		function reset() {
			st.seq++;
			if (st.prep && st.prep.print) {
				st.prep.print.drop();
			}
			st.prep = null;
			if (st.ctrl) {
				st.ctrl.abort();
			}
			st.ctrl = null;
			st.file = null;   // the memory goes back at once
			st.page = null;
			st.url = '';
			st.note = '';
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
				row(it.id, tr(it.main), r.label ? null : (it.sub ? tr(it.sub) : ''), false, false);
			});
			Object.keys(pills).forEach((id) => pill(id, null, false, false));
			daysShown(false);
			daysLoad();
			if (IOS && pageOf(h) && !isMail(h)) {
				row('file', tr('Send the Markdown file'), null, false, false);
			}
			setTimeout(() => prepare(h, st.seq), 0);   // after the sheet is drawn
			if (isMail(h)) {
				if (!rows.save.label) {
					row('save', null, tr('As a web page'), false, false);
				}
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
		async function load(id, h, seq, max, asIs) {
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
			if (as && as.txt && id === 'file' && !asIs) {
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

		/*
		 * Made ready as the sheet opens (1.1.8.12, Jo: "over several cushions"): a browser opens its
		 * share window or print dialog only right from a tap – loading after the tap used it up, so the
		 * row turned gold and wanted a second tap, and Safari asked "This website is trying to print"
		 * on top. Now the file is there before the tap: a PDF the viewer shows comes from the viewer
		 * (nothing loaded again), other files up to 60 MB are fetched as the sheet opens, a mail or a
		 * clip is made into its web page. On a computer the printout is laid out too, in this page
		 * (not in a hidden frame), so "Print" opens the print dialog at once.
		 */
		const PRE_MAX = 60 * 1024 * 1024;
		const PRINT_PAGES = 40;   // larger PDFs are laid out for printing only when asked

		async function prepFile(h, seq, id) {
			if (isMail(h)) {
				const r = await o.mailPage(h);
				return new File([r.html], mailName(h, r), { type: 'text/html' });
			}
			if (IOS && pageOf(h)) {
				const r = await o.exportPage(h);
				return new File([r.html], String(h.name || 'Fundus').replace(/\.(md|markdown|mdown|txt)$/i, '') + '.html', { type: 'text/html' });
			}
			if (PDF.test(h.name || '') && o.pdfData) {
				const d = await o.pdfData(h);
				if (d) {
					return new File([d], h.name, { type: 'application/pdf' });
				}
			}
			if (h.size > PRE_MAX) {
				return null;
			}
			const f = await load(id, h, seq, SHARE_MAX, true);
			// the right type, so that Apple's share window offers "Print" (a server may say octet-stream)
			return f && PDF.test(h.name || '') && f.type !== 'application/pdf' ? new File([f], f.name, { type: 'application/pdf' }) : f;
		}

		async function prepare(h, seq) {
			if (seq !== st.seq || !h || h.type === 'folder' || webOnly(h)) {
				return;
			}
			const id = IOS ? 'apple' : ['file', 'print', 'save'].find((x) => !rows[x].b.hidden);
			if (!id || rows[id].b.hidden || (IOS && rows.apple.b.hidden)) {
				return;
			}
			const P = st.prep = { file: null, print: null, want: null, wantPrint: null };
			const keep = { m: rows[id].m.textContent, s: rows[id].s.textContent };
			row(id, tr('Loading …'), null, false, true);
			let file = null;
			try {
				file = await prepFile(h, seq, id);
			} catch (e) {
				file = null;
			}
			if (seq !== st.seq || st.prep !== P) {
				return;
			}
			row(id, keep.m, keep.s, false, false);
			P.file = file;
			if (P.want) {
				P.want(file);
			}
			if (canPrint(h) && !rows.print.b.hidden && !(primed && primed.k === keyOf(h))) {
				preparePrint(h, seq, file, P);
			}
		}

		async function preparePrint(h, seq, file, P) {
			const keep = { m: rows.print.m.textContent, s: rows.print.s.textContent };
			try {
				const r = await printable(h, seq, file, true);
				if (!r || seq !== st.seq || st.prep !== P) {
					if (r) {
						r.urls.forEach((u) => URL.revokeObjectURL(u));
					}
					if (seq === st.seq) {
						row('print', keep.m, keep.s, false, false);
					}
					return;
				}
				const pr = await printRoot(r);
				if (seq !== st.seq || st.prep !== P) {
					pr.drop();
					return;
				}
				P.print = pr;
				row('print', keep.m, keep.s, false, false);
				if (P.wantPrint) {
					P.wantPrint();
				}
			} catch (e) {
				if (seq === st.seq) {
					row('print', keep.m, keep.s, false, false);
				}
			}
		}

		/** Apple's share window with the file – right in the tap, nothing awaited before it. */
		function shareTap(file, id) {
			if (navigator.canShare && !navigator.canShare({ files: [file] })) {
				row(id, null, tr('This kind of file cannot be shared here – please send a link.'), false, false);
				rows[id].b.disabled = true;
				return;
			}
			navigator.share({ files: [file] }).then(() => close(), (e) => {
				if (e && e.name === 'AbortError') {
					close();   // the share window was dismissed
				} else if (e && e.name === 'NotAllowedError') {
					row(id, tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);   // needs a fresh tap
				} else {
					o.toast(tr('Sharing failed: {err}', { err: (e && (e.message || e.name)) || '' }));
				}
			});
		}

		/** iPhone/iPad: send, save, print – all in Apple's share window. */
		async function shareApple() {
			const h = st.h;
			if (!h) {
				return;
			}
			const P = st.prep;
			if (P && P.file) {
				shareTap(P.file, 'apple');
				return;
			}
			if (P && rows.apple.b.getAttribute('aria-busy') === 'true') {
				// still loading: ready, the row turns gold and the next tap opens the share window
				P.want = (file) => {
					if (file) {
						row('apple', tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);
					}
				};
				return;
			}
			// not made ready (too large, or failed): now, then the next tap
			const seq = ++st.seq;
			const Q = st.prep = { file: null, print: null, want: null, wantPrint: null };
			try {
				const file = await prepFile(Object.assign({}, h, { size: 0 }), seq, 'apple');
				if (seq !== st.seq || !file) {
					return;
				}
				Q.file = file;
				row('apple', tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);
			} catch (e) {
				if (seq === st.seq) {
					row('apple', tr('Share, save, print …'), tr('The file could not be loaded.'), false, false);
				}
			}
		}

		async function shareFile() {
			const h = st.h;
			if (!h) {
				return;
			}
			if (busy('file')) {
				if (st.prep && !st.prep.file) {
					// still loading: ready, the row turns gold – the next tap sends
					st.prep.want = (file) => {
						if (file) {
							row('file', tr('Send now'), file.name + ' · ' + fmtSize(file.size), true, false);
						}
					};
				}
				return;
			}
			const btn = rows.file.b;
			if (!st.file && st.prep && st.prep.file && !IOS) {
				// made ready as the sheet opened: the share window right now
				const as = sendAs(h.name);
				const f = as && as.txt ? new File([st.prep.file], as.name, { type: 'text/plain' }) : st.prep.file;
				st.file = f;
				shareTap(f, 'file');
				return;
			}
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
						const file = (st.prep && st.prep.file) || await load('save', h, seq, 0);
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
					const file = (st.prep && st.prep.file) || await load('save', h, seq, 0);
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
		async function shareUrl(url, title, text) {
			if (navigator.share) {
				// a note goes with the link where the share window passes it on (mail, messages); copying keeps the bare address
				return shareNow(text ? { title, text, url } : { title, url });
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
		async function shareOut(url, title, text) {
			let ok;
			try {
				ok = await shareUrl(url, title, text);
			} catch (e) {
				o.toast(tr('Sharing failed: {err}', { err: e.message || e.name || '' }));
				return;
			}
			if (!ok) {
				o.toast(tr('Sharing was not allowed. Please try again.'));
			}
		}

		async function sharePublic(days) {
			const h = st.h;
			if (!h || pills.public.b.getAttribute('aria-busy') === 'true') {
				return;
			}
			if (st.url) {
				await shareOut(st.url, h.name, st.note);
				return;
			}
			const seq = st.seq;
			pill('public', tr('Creating …'), false, true);
			let r;
			try {
				r = await o.apiPost('/api/share/public', { fileId: h.fileId, days: days || 0 });
			} catch (e) {
				if (seq === st.seq) {
					pill('public', null, false, false);
					o.toast(tr('The public link could not be created: {err}', { err: e.message }));
				}
				return;
			}
			if (seq !== st.seq) {
				return;
			}
			st.url = r.url;
			// "Valid for 2 days, until 13.12.2026" with the link (1.1.8.21, Jo) – none for a link without end
			st.note = r.expires && days > 0 ? tr('Valid for {days}, until {date}', { days: daysText(days), date: shortDate(r.expires) })
				: r.expires ? tr('Valid until {date}', { date: shortDate(r.expires) }) : '';
			pill('public', tr('Send link now') + ' · ' + (r.expires ? tr('valid until {date}', { date: shortDate(r.expires) }) : tr('valid for ever')), true, false);
			await shareOut(r.url, h.name, st.note);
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
		async function pdfPages(file, seq, maxPages, quiet) {
			const alive = typeof seq === 'function' ? seq : () => seq === st.seq;
			const lib = await pdfjs();
			const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
			const out = [];
			try {
				if (maxPages && doc.numPages > maxPages) {
					return null;   // too many to lay out ahead: when asked
				}
				for (let i = 1; i <= doc.numPages; i++) {
					if (!alive()) {
						return null;
					}
					if (!quiet) {
						row('print', tr('Preparing … {p}', { p: i + ' / ' + doc.numPages }), null, false, true);
					}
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
		async function printable(h, seq, ready, ahead, quiet) {
			const n = h.name || '';
			if (isMail(h)) {
				if (!quiet) {
					row('print', tr('Preparing …'), null, false, true);
				}
				const r = await o.mailPage(h);
				return { html: r.html, urls: [] };
			}
			if (PDF.test(n)) {
				const file = ready || await load('print', h, seq, 0, true);
				if (!file) {
					return null;
				}
				const pics = await pdfPages(file, seq, ahead ? PRINT_PAGES : 0, quiet);
				return pics && { html: picturesPage(h.title || n, pics), urls: pics.map((p) => p.url) };
			}
			if (IMG.test(n)) {
				const file = ready || await load('print', h, seq, 0, true);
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
		 * The page to print laid out in this page, hidden (1.1.8.12): its own part, its styles kept apart
		 * from the app's; for printing everything else is hidden. → { print(), drop() } once its pictures
		 * are there. Printing this page right from the tap opens the print dialog at once – a hidden frame
		 * made Safari ask "This website is trying to print" first.
		 */
		async function printRoot(r) {
			const doc = new DOMParser().parseFromString(r.html, 'text/html');
			const host = document.createElement('div');
			host.id = 'fx-printroot';
			const root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
			root.innerHTML = [...doc.querySelectorAll('style, link[rel=stylesheet]')].map((n) => n.outerHTML).join('') + doc.body.innerHTML;
			const css = document.createElement('style');
			css.id = 'fx-printcss';
			css.textContent = '#fx-printroot{display:none}@media print{body>*:not(#fx-printroot){display:none!important}#fx-printroot{display:block!important}html,body{background:#fff!important;overflow:visible!important;height:auto!important}}';
			document.querySelectorAll('#fx-printroot, #fx-printcss').forEach((n) => n.remove());   // one at a time
			document.head.appendChild(css);
			document.body.appendChild(host);
			let gone = false;
			const drop = () => {
				if (!gone) {
					gone = true;
					host.remove();
					css.remove();
					(r.urls || []).forEach((u) => URL.revokeObjectURL(u));
				}
			};
			await picturesReady({ images: root.querySelectorAll ? root.querySelectorAll('img') : [] });
			return {
				drop,
				ok: () => host.isConnected,
				print() {
					const after = () => {
						window.removeEventListener('afterprint', after);
						setTimeout(drop, 500);
					};
					window.addEventListener('afterprint', after);
					window.print();
					setTimeout(drop, 300000);   // no afterprint (older browsers)
				},
			};
		}

		/*
		 * Cmd/Ctrl+P on a computer (1.1.8.14, Jo): the printout of the document shown is laid out a moment
		 * after it opened, so the keys open the print dialog at once – Safari would ask "This website is
		 * trying to print" for one laid out only after the keys. PDFs from the viewer (up to 40 pages),
		 * pictures and mails; a clip is laid out when asked (it may still be edited).
		 */
		let primed = null;
		const keyOf = (h) => (h ? String(h.fileId || h.url || h.name || '') + '@' + String(h.mtime || '') : '');
		function dropPrimed() {
			if (primed && primed.pr) {
				primed.pr.drop();
			}
			primed = null;
		}
		async function prime(h) {
			const fine = !window.matchMedia || window.matchMedia('(pointer: fine)').matches;
			if (IOS || !fine || !h || !canPrint(h) || (!isMail(h) && !PDF.test(h.name || '') && !IMG.test(h.name || ''))) {
				dropPrimed();
				return;
			}
			const k = keyOf(h);
			if (primed && primed.k === k) {
				return;
			}
			dropPrimed();
			const me = primed = { k, pr: null };
			const alive = () => primed === me;
			try {
				let file = null;
				if (PDF.test(h.name || '')) {
					const d = o.pdfData ? await o.pdfData(h) : null;
					if (!d) {
						if (alive()) {
							primed = null;   // not loaded in the viewer yet: asked again once it is
						}
						return;
					}
					file = new File([d], h.name, { type: 'application/pdf' });
				}
				const r = await printable(h, alive, file, true, true);
				if (!r || !alive()) {
					if (r) {
						r.urls.forEach((u) => URL.revokeObjectURL(u));
					}
					if (alive()) {
						primed = null;
					}
					return;
				}
				const pr = await printRoot(r);
				if (!alive()) {
					pr.drop();
					return;
				}
				me.pr = pr;
			} catch (e) {
				if (alive()) {
					primed = null;
				}
			}
		}

		/**
		 * Print. On a computer from this page (printRoot) – laid out as the sheet opened, so the dialog
		 * opens at once. Not laid out yet (a long PDF, Cmd+P): laid out now with progress in the row,
		 * then printed – Safari needs a fresh tap for that ("Print now"). iPhone/iPad the same (1.2.3.19):
		 * Apple's share window cannot print a clip; Cmd+P on an iPad keyboard comes here too.
		 */
		async function print(h) {
			if (!h) {
				return;
			}
			// iPhone/iPad as on a computer (1.2.3.19, Jo): Apple's share window offers "Print" only for
			// PDFs and pictures, never for a clip (also not as a web page) – so this page prints itself
			if (primed && primed.pr && primed.k === keyOf(h) && primed.pr.ok()) {
				// laid out ahead (Cmd/Ctrl+P, or the share list): the dialog at once – laid out again after
				const pr = primed.pr;
				primed = null;
				close();
				pr.print();
				setTimeout(() => prime(h), 1500);
				return;
			}
			if (st.prep && st.prep.print) {
				const pr = st.prep.print;
				st.prep.print = null;
				close();
				pr.print();
				return;
			}
			if (busy('print')) {
				if (st.prep && !st.prep.print) {
					// being laid out: printed when ready (Chrome, Edge), or the row turns gold (Safari)
					st.prep.wantPrint = () => {
						if (SAFARI || IOS) {
							row('print', tr('Print now'), h.name, true, false);
						} else {
							const pr = st.prep.print;
							st.prep.print = null;
							close();
							pr.print();
						}
					};
				}
				return;
			}
			const seq = ++st.seq;
			let pr;
			try {
				const r = await printable(h, seq, st.prep && st.prep.file, false);
				if (!r || seq !== st.seq) {
					if (r) {
						r.urls.forEach((u) => URL.revokeObjectURL(u));
					}
					return;
				}
				pr = await printRoot(r);
			} catch (e) {
				if (seq === st.seq) {
					row('print', tr('Print'), tr('The document could not be prepared for printing.'), false, false);
				}
				return;
			}
			if (seq !== st.seq) {
				pr.drop();
				return;
			}
			if (SAFARI || IOS) {
				// Safari, iPhone/iPad: only right from a tap – the next one prints
				st.prep = st.prep || { file: null, print: null, want: null, wantPrint: null };
				st.prep.print = pr;
				row('print', tr('Print now'), h.name, true, false);
				return;
			}
			close();
			pr.print();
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

		return { show, reset, print: (h) => { st.h = h; reset(); print(h); }, canPrint, printKeys, prime };
	};
}());
