//@@ app.js – opening an entry, back and forward, Office files
	function openHit(h) {
		if (h.type !== 'folder' && h.type !== 'album' && !leaveAsked(h, () => openHit(h))) {
			return;   // the entry framed in gold stays the open one
		}
		markLast(h.path);
		if (hist && f.q) {
			hist.remember(f.q);   // a hit opened: this search was worth keeping
		}
		if (h.type === 'folder' || h.type === 'album') {
			// One step deeper: the current view goes on the back stack. An album opens like a folder
			// (1.1.0.73): its songs in their order on the album.
			navPush();
			if (h.type === 'album') {
				f.album = h.album.key;
				f.albumName = h.name;
			} else {
				f.folder = h.path;
			}
			f.q = '';
			$('fa-q').value = '';
			qClearUi();
			save();
			updateBack();
			listLeave('in');
			// into an album while music plays (1.1.1.62, Jo): its list marks the song playing now
			search(false).then(() => {
				if (h.type === 'album') {
					markPlaying();
				}
			}).finally(listLeaveEnd);
		} else {
			const mode = openMode(h);
			if (mode) {
				viewer.fromList = true;   // a file from the list: in two columns it fades in (viewerFade)
				openViewer(h, mode);
				viewer.fromList = false;
			} else {
				viewer.fromList = true;
				openInNextcloud(h);
				viewer.fromList = false;
			}
		}
	}

	/*
	 * How a file opens – the one rule for every way (list, link in MiniMark, "Open" after
	 * collecting, favourites) (1.1.0.42): Markdown and program files in MiniMark, pictures, videos,
	 * PDFs and text in Fundus' viewer, Office files in Nextcloud Office; '' – in Nextcloud.
	 */
	function openMode(h) {
		if (is360(h)) {
			// Insta360 files in the 360° viewer (1.2.7.70): its own lean page right in the viewer (1.2.7.76, Jo: the
			// Files page on the way was ugly) – with an older viewer app through Files ('')
			return D.insta360Embed ? '360' : '';
		}
		if (h.mail) {
			return 'mail';   // a mail of a mail account (1.1.1.120): fetched from the mail server
		}
		if ((/\.(md|markdown|mdown)$/i.test(h.name) || h.type === 'code') && D.uid) {
			return 'md';   // program files too: MiniMark shows them with syntax colours
		}
		return showMode(h) || (isOffice(h) && h.fileId > 0 && office.ok !== false ? 'office' : '');
	}

	/*
	 * A file the app cannot show opens in Nextcloud – inside the app (1.1.2.16, Jo): the Nextcloud page
	 * in the viewer, with its back / close button to the list, as a map or a link of a clip does.
	 */
	function openInNextcloud(h) {
		// its folder with the file marked (1.1.2.18): "/f/<id>" asks Nextcloud to open the file, and a file
		// Nextcloud cannot show opens with its details panel – in the narrow app window that is the page
		const dir = h.path ? (dirOf(h.path) || '/') : '';
		// a file with a viewer of its own on the server (an Insta360 file in the 360° viewer, 1.2.7.70): opened with it
		const open = is360(h) ? '&openfile=true' : '';
		openWeb(D.root + (dir ? '/index.php/apps/files/files/' + h.fileId + '?dir=' + encodeURIComponent(dir) + open : '/index.php/f/' + h.fileId), h);
	}
	/**
	 * An Insta360 file for the 360° viewer (1.2.7.70, Jo). First its type: the viewer app registers image/x-insta360
	 * and video/x-insta360 – they exist only while it is installed, and hold also for a renamed file (1.2.7.74);
	 * else, for files read before it came, the ending (.insp, .insv) while the app is on.
	 */
	const no360 = new Set();   // files the 360° viewer could not open (1.2.7.78): ordinary files for this visit
	function is360(h) {
		// only while the viewer app is on: switched off, the file is an ordinary picture or video again
		if (!h || h.type === 'folder' || D.insta360 !== '1' || no360.has(h.fileId)) {
			return false;
		}
		return /^(image|video)\/x-insta360$/i.test(String(h.mime || '')) || /\.(insp|insv)$/i.test(String(h.name || h.path || ''));
	}
	/**
	 * The one rule for steps inside the viewer (1.1.2.59, Jo): whatever is opened from an open viewer
	 * (a link to a map, a page, another file, a mail's attachment) puts the file shown now on the back
	 * stack – in one column and in two. Only a file picked in the list starts afresh. So Back / × is
	 * hidden in two columns only on the top level, never on a step that has one above it.
	 */
	function viewerStepIn(go) {
		if (!leaveAsked(null, () => viewerStepIn(go))) {
			return;   // asked first – the file is not put on the way back before the answer
		}
		if (!viewer.hit || viewer.fromList || $('fa-viewer').hidden || viewer.leaving) {
			go();
			return;
		}
		const step = { h: viewer.hit, mode: viewer.mode, pos: null };
		const fr = viewer.mode === 'md' ? mmFrame() : null;
		if (!fr) {
			const box = $('fa-viewer-frame');
			step.pos = box.scrollTop > 0 ? { top: box.scrollTop } : null;
			viewer.prev.push(step);
			go();
			histSync();
			return;
		}
		// MiniMark tells where the reader is (getPos, MiniMark 1.4.4.5) – at most about 300 ms, then without
		mmPosAsk(fr).then((pos) => {
			step.pos = pos ? { mm: pos } : null;
			viewer.prev.push(step);
			go();
			histSync();
		});
	}
	/** Back one step: the file it came from, at the place it was read (1.1.2.60, Jo: a map from a long Markdown file). */
	function viewerStepBack() {
		const p = viewer.prev.pop();
		openViewer(p.h, p.mode, true);
		viewerPosSet(p.pos);
		histSync();
		histGrown();
	}
	/** MiniMark's reading place: {i, off, y}, or null when it does not answer in time. */
	function mmPosAsk(fr) {
		return new Promise((done) => {
			const id = 'p' + Date.now() + Math.random().toString(36).slice(2, 6);
			const t = setTimeout(() => {
				mmPosWait.delete(id);
				done(null);
			}, 300);
			mmPosWait.set(id, (pos) => {
				clearTimeout(t);
				mmPosWait.delete(id);
				done(pos);
			});
			try {
				fr.contentWindow.postMessage({ mmFundus: { getPos: id } }, location.origin);
			} catch (e) {
				clearTimeout(t);
				mmPosWait.delete(id);
				done(null);
			}
		});
	}
	/**
	 * Back at that place. MiniMark: handed over with setPos as soon as the new frame reports (it holds
	 * the place while pictures load and lets go when the reader moves). Other viewers: tried again while
	 * the file builds up (PDF pages) for a few seconds, until it holds – left alone once the reader scrolls.
	 */
	function viewerPosSet(pos) {
		if (!pos) {
			return;
		}
		if (pos.mm) {
			viewer.mmPos = pos.mm;   // sent by the message handler (mmPosSend)
			return;
		}
		if (!pos.top) {
			return;
		}
		const seq = viewer.seq;
		const box = $('fa-viewer-frame');
		const t0 = Date.now();
		let n = 0, held = 0, stop = false;
		const quit = () => {
			stop = true;
		};
		['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((e) => box.addEventListener(e, quit, { passive: true, once: true }));
		const tick = () => {
			if (stop || seq !== viewer.seq || $('fa-viewer').hidden || n > 60 || Date.now() - t0 > 30000) {
				return;
			}
			n++;
			let ok = false;
			if (box.scrollHeight >= pos.top + box.clientHeight || n > 20) {
				box.scrollTop = pos.top;
				ok = Math.abs(box.scrollTop - pos.top) < 2;
			}
			held = ok ? held + 1 : 0;
			if (held < 6) {
				setTimeout(tick, 150);   // about a second steady
			}
		};
		setTimeout(tick, 60);
	}
	/**
	 * A web page inside the app (1.1.2.16): Nextcloud's own pages (same server) and the map of a photo's
	 * place (OpenStreetMap's map made for showing in other pages). From an open viewer it is a step of
	 * its own – Back returns there; from the list, closing returns to the list.
	 */
	function openWeb(url, h) {
		const t = typeof url === 'string' ? webTarget(url) : url;
		if (!t || t.kind === 'blocked') {
			return;
		}
		const page = Object.assign({ fileId: 0, name: '', title: '', path: '' }, h || {}, { webUrl: t.url, webOrig: t.orig, webKind: t.kind, webMap: !!t.map });
		if (!page.name) {
			page.name = page.title = t.kind === 'nc' ? 'Nextcloud' : t.host;
		}
		if (!page.path && t.kind !== 'nc') {
			page.path = t.host;   // below the title: where the page comes from
		}
		viewerStepIn(() => openViewer(page, 'web'));
	}
	/*
	 * Every link opened from the app stays in the app (1.1.2.19, Jo) – the one door for links: in clips
	 * (MiniMark), mails, a photo's details, the account sheet. Only the share menu ("Open in the browser")
	 * leaves it. What a link may become is decided here, from the parsed address alone – never from text
	 * put together into HTML or script:
	 *  - only web addresses (https, http) open; javascript:, data:, blob:, file: and the like are refused,
	 *    mailto: / tel: are left to the device (null)
	 *  - another site ("site"): in a sandboxed frame – its scripts run in its own origin, which cannot
	 *    reach Fundus; it may not navigate or replace the app, open windows or downloads
	 *  - a page of this Nextcloud ("nc": its apps, a file, the settings): as it is – the same server and sign-in
	 *  - anything else of this server (a file's raw address, a public link's download, the API …):
	 *    "locked" – shown with scripts off and in an origin of its own, so nothing there can act as Fundus
	 *  - http: not encrypted – browsers do not show it inside an https page ("insecure")
	 *  - a map at openstreetmap.org: the map made for other pages, with a marker at the place
	 * Returns { url, orig, kind, host } or null.
	 */
	function webTarget(u) {
		let x;
		try {
			x = new URL(String(u || '').trim(), location.href);
		} catch (e) {
			return { kind: 'blocked' };
		}
		const proto = x.protocol.toLowerCase();
		if (/^(mailto|tel|sms|geo|facetime|maps):$/.test(proto)) {
			return null;   // the device's own app (mail, phone …)
		}
		if (proto !== 'https:' && proto !== 'http:') {
			return { kind: 'blocked' };   // javascript:, data:, blob:, file:, vbscript: …
		}
		const orig = x.href;
		const host = x.hostname;
		if (x.origin === location.origin) {
			const base = new URL((D.root || '') + '/', location.href).pathname.replace(/\/$/, '');
			const rest = x.pathname.startsWith(base + '/') ? x.pathname.slice(base.length) : null;
			const ncPage = rest !== null
				&& /^\/(index\.php\/)?(apps\/[a-z0-9_]+(\/|$)|f\/\d+$|settings\/)/i.test(rest)
				&& !/^\/(index\.php\/)?apps\/fundus\/api\b/i.test(rest)
				&& !/logout/i.test(rest);
			return { url: orig, orig, host, kind: ncPage ? 'nc' : 'locked' };
		}
		if (/(^|\.)openstreetmap\.org$/i.test(host) && !/\/export\/embed\.html$/.test(x.pathname)) {
			const q = x.searchParams;
			let lat = parseFloat(q.get('mlat'));
			let lon = parseFloat(q.get('mlon'));
			let z = 16;
			const m = /map=(\d+)\/(-?[\d.]+)\/(-?[\d.]+)/.exec(x.hash);
			if (m) {
				z = Number(m[1]);
				if (!Number.isFinite(lat)) {
					lat = parseFloat(m[2]);
					lon = parseFloat(m[3]);
				}
			}
			if (Number.isFinite(lat) && Number.isFinite(lon)) {
				const d = 0.004 * Math.pow(2, 16 - Math.max(3, Math.min(19, z)));
				const b = [lon - d, lat - d * 0.6, lon + d, lat + d * 0.6].map((v) => v.toFixed(6)).join(',');
				return { url: 'https://www.openstreetmap.org/export/embed.html?bbox=' + b + '&layer=mapnik&marker=' + lat.toFixed(6) + ',' + lon.toFixed(6), orig, host, kind: 'site', map: true };
			}
		}
		return { url: orig, orig, host, kind: proto === 'http:' ? 'insecure' : 'site' };
	}
	/*
	 * Moving about in a page of this Nextcloud in the viewer (1.3.3.23, Jo, iPad video: settings → Nextcloud's app menu →
	 * Fundus; back in the list one could swipe on out of it and stood in the settings again). Two things went wrong:
	 *
	 * 1. Every link followed in a frame is an entry in the history of the WHOLE window, and it stays there when the frame is
	 *    long gone. On iPhone and iPad as an app nothing may lie in there (rootGuard): iOS' own swipe goes back to it, past
	 *    Fundus. So there the page in the frame changes in place – its links by location.replace, and what the page itself
	 *    writes into the history (Files does, folder by folder) replaces the entry instead of adding one. Nothing is lost by
	 *    it: such a page has no way back of its own in the app, it is left by "‹" (swipeBack.still, 1.2.7.20). In a browser tab
	 *    and on the computer the frame keeps its steps, the browser's Back goes through them.
	 *    Forms sent by a page (rare in Nextcloud) still leave an entry; histGrown() writes that into the size log.
	 *    Not a way out: taking the entries off afterwards by history.go(-n) – they stay as "forward", and iOS swipes there too.
	 * 2. "Fundus" chosen in there opened a second Fundus inside the first – since 1.3.3.18 the whole app, with its own steps in
	 *    the history, and its js/embed.js cleared the mark "this window began with Fundus" (same tab, same storage) that the
	 *    app around it needs. One is in Fundus already: the page is closed instead, on every device (toFundus).
	 *
	 * Set anew for every page the frame gets, and looked for four times a second, because "load" of a Nextcloud page comes
	 * seconds after its bar can be tapped.
	 */
	function ncFrameHold(fr) {
		const held = () => {
			if (!fr.isConnected) {
				clearInterval(t);
				return;
			}
			let w;
			let d;
			try {
				w = fr.contentWindow;
				d = w.document;
				if (!d || d.fxHeld || !/^https?:$/.test(w.location.protocol)) {
					return;
				}
			} catch (e) {
				return;   // not a page of this server (any more)
			}
			d.fxHeld = true;
			if (isFundusPage(w.location)) {
				clearInterval(t);
				toFundus();   // got there without a link (a redirect, a script)
				return;
			}
			if (!nav.mirror) {
				const replace = w.history.replaceState.bind(w.history);
				w.history.pushState = (state, title, url) => replace(state, title, url);
			}
			// last of all, so that the page's own handling of its links comes first
			w.addEventListener('click', (e) => {
				const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
				if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
					|| (a.target && a.target !== '_self') || a.hasAttribute('download') || !/^https?:$/.test(a.protocol)) {
					return;
				}
				if (isFundusPage(a)) {
					e.preventDefault();
					toFundus();
				} else if (!nav.mirror) {
					e.preventDefault();
					w.location.replace(a.href);
				}
			});
		};
		const t = setInterval(held, 250);
		held();
	}
	/** The Fundus page or the app itself (not its settings, its files or its interface). at: a link or a location. */
	function isFundusPage(at) {
		return at.origin === location.origin && /\/apps\/fundus\/?(app|embed|web)?\/?$/.test(at.pathname);
	}
	/**
	 * Out of Nextcloud's pages in the viewer, back to where one was in Fundus. The page clicked in still holds the keyboard
	 * here; it hands it on in closeViewerNow()/viewerLeave() (1.3.4.1, Jo: cmd+Q did nothing after this way).
	 */
	function toFundus() {
		while (viewer.prev.length && viewer.prev[viewer.prev.length - 1].h.webKind === 'nc') {
			viewer.prev.pop();   // Nextcloud pages on the way here
		}
		closeViewer();
	}
	/**
	 * A Nextcloud page in the app opens the file's details beside it (1.1.2.17, Jo): closed – the page
	 * is narrow in the app. Nextcloud builds it after loading, so it is looked for for a few seconds.
	 */
	function ncSidebarOff(fr) {
		// 1.1.2.18: watched until the reader does something in the page (then it is theirs) or 20 s are over –
		// 1.1.2.17 looked only 4.5 s, a slow Nextcloud opened the panel later
		let w;
		let doc;
		try {
			w = fr.contentWindow;
			doc = w.document;
		} catch (e) {
			return;   // another server's page
		}
		if (!doc || !doc.documentElement || fr.fxSidebarWatch) {
			return;
		}
		fr.fxSidebarWatch = true;
		let mine = false;
		const close = () => {
			if (mine) {
				return;
			}
			const sb = doc.querySelector('.app-sidebar, #app-sidebar-vue, aside.app-sidebar');
			if (!sb || sb.offsetParent === null) {
				return;
			}
			try {
				const api = w.OCA && w.OCA.Files && w.OCA.Files.Sidebar;
				if (api && typeof api.close === 'function') {
					api.close();
					return;
				}
			} catch (e) {
				// the button below
			}
			const x = doc.querySelector('.app-sidebar__close, .app-sidebar-header__close, [aria-label="Close sidebar"], [aria-label="Seitenleiste schließen"]');
			if (x) {
				x.click();
			}
		};
		const obs = new MutationObserver(close);
		obs.observe(doc.documentElement, { childList: true, subtree: true });
		const stop = () => {
			obs.disconnect();
			fr.fxSidebarWatch = false;
		};
		doc.addEventListener('pointerdown', () => {
			mine = true;   // the reader's own clicks: a panel opened now stays
			stop();
		}, { capture: true, once: true });
		setTimeout(stop, 20000);
		close();
	}
	/** A link to open – inside the app (webTarget). True when taken (also when refused); false: the device's own (mailto: …). */
	function openLinkInApp(u) {
		const t = webTarget(u);
		if (!t) {
			return false;
		}
		if (t.kind === 'blocked') {
			toast(tr('This link cannot be opened.'));
			return true;
		}
		openWeb(t, t.map ? { name: tr('Map'), title: tr('Map') } : null);
		return true;
	}


	const TEXT_MAX = 2 * 1024 * 1024;   // larger text files open in Nextcloud

	/** Shown here: images, video, audio, PDF, text; '' = open in Nextcloud. */
	function showMode(h) {
		const m = String(h.mime || '').toLowerCase();
		if (m.startsWith('image/')) {
			return 'image';
		}
		if (m.startsWith('video/')) {
			return 'video';
		}
		if (m.startsWith('audio/')) {
			return 'audio';
		}
		if (m === 'application/pdf') {
			return 'pdf';
		}
		// Office files are zipped XML ("…openxmlformats-officedocument…", 1.1.0.20): not text – they
		// open in Nextcloud
		if ((m.startsWith('text/') || /(^|[/+])(json|xml)$|yaml|javascript|x-sh|x-php|x-python/.test(m)) && !/officedocument|opendocument|ms-excel|msword|ms-powerpoint/.test(m) && !(h.size > TEXT_MAX)) {
			return 'text';
		}
		return '';
	}

	/*
	 * Word, Excel, PowerPoint and LibreOffice files open in Nextcloud Office (Collabora) inside the
	 * viewer (1.1.0.21): the editor Nextcloud's own iPhone app uses – full screen, without
	 * Nextcloud's page around it, reading and editing. Without Nextcloud Office on the server they
	 * open in Nextcloud as before (office.ok false after the first try said so).
	 */
	const office = { ok: null };
	function isOffice(h) {
		const m = String(h.mime || '').toLowerCase();
		return h.type === 'office' || /officedocument|opendocument|msword|ms-excel|ms-powerpoint|rtf/.test(m);
	}
	/*
	 * Nextcloud Office's own back arrow ("<", Collabora's button "closemobile") is hidden in the
	 * viewer (1.1.0.28): Fundus' Back is the one way out (Office's own led to the server's empty
	 * page). Two ways, both repeated while the frame is there (Collabora loads late and may reload):
	 *  1. Collabora's PostMessage API: "Hide_Button" closemobile, sent to its frame (inside
	 *     Nextcloud Office's page; Fundus has the same address as Nextcloud, which Collabora
	 *     accepts messages from).
	 *  2. A style rule put into Collabora's page – possible with the built-in CODE server, whose
	 *     pages come from Nextcloud's own address.
	 */
	const OFFICE_HIDE_CSS = '[id="closemobile"],[id^="closemobile"],[id$="closemobile"],[id*="-closemobile"],[id*="_closemobile"],'
		+ '[id$="_item_closemobile"],.closemobile,[data-id="closemobile"],[data-command="closemobile"],img[src*="closemobile"],'
		+ '#toolbar-mobile-back,#closebuttonwrapper,#closebutton,.fx-office-hidden{display:none!important}';
	/** Every page inside the frame Fundus may reach (same address), the frame's own first. */
	function officeDocs(fr) {
		const out = [];
		const walk = (f, depth) => {
			let d = null;
			try {
				d = f.contentDocument;
			} catch (e) {
				d = null;   // another address
			}
			if (!d || depth > 3) {
				return;
			}
			out.push({ doc: d, frame: f });
			d.querySelectorAll('iframe').forEach((c) => walk(c, depth + 1));
		};
		walk(fr, 0);
		return out;
	}
	/*
	 * Collabora's back arrow sits at the very left of its top bar (mobile and tablet view). Should
	 * its name have changed (the rule above then misses it), the small control found there is
	 * hidden – only a button-like element no bigger than 80 × 80 in the top left corner.
	 */
	function officeHideCorner(d, diag) {
		const w = d.defaultView;
		if (!w || w.innerWidth < 200 || w.innerWidth >= 600) {
			return;   // only Collabora's phone view: on a tablet the top left holds other controls
		}
		for (const [x, y] of [[18, 20], [24, 26], [14, 14]]) {
			let el = d.elementFromPoint(x, y);
			if (diag && el && !diag.corner) {
				const r = el.getBoundingClientRect();
				diag.corner = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '')
					+ ' ' + Math.round(r.width) + '×' + Math.round(r.height)
					+ (el.parentElement ? ' < ' + el.parentElement.tagName.toLowerCase() + (el.parentElement.id ? '#' + el.parentElement.id : '') : '');
			}
			while (el && el !== d.body && el.tagName !== 'IFRAME') {
				const r = el.getBoundingClientRect();
				const clickable = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.id || el.onclick
					|| /button|btn|toolbutton|unotoolbutton/i.test(el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || ''));
				if (r.width > 80 || r.height > 80) {
					break;
				}
				if (clickable && r.left < 60 && r.top < 70 && (el.textContent || '').trim().length <= 1) {
					el.classList.add('fx-office-hidden');
					el.style.setProperty('display', 'none', 'important');
					return;
				}
				el = el.parentElement;
			}
		}
	}
	/*
	 * Watching Nextcloud Office in the viewer (1.1.0.36):
	 *  - its frame stays hidden behind Fundus' loading card until Collabora reports the document
	 *    loaded ("App_LoadingStatus" / "Document_Loaded", which it sends to Nextcloud Office's page –
	 *    Fundus listens there, same address) – not the server's desert picture with "Built-in CODE
	 *    server is starting" any more; after 40 s at the latest it shows anyway
	 *  - "Hide_Button closemobile" goes to Collabora once it is loaded (and once more 2 s later) –
	 *    before, every 0.7 s for a minute: Collabora redrew its toolbar each time (the icons
	 *    twitched on the computer). Sent from Nextcloud Office's page itself (its own postMessage):
	 *    Collabora takes such orders only from the page it is embedded in
	 *  - the style rule and the top left corner as before (phone view)
	 */
	function officeHideClose(fr, reveal) {
		const t0 = Date.now();
		const seen = new WeakSet();
		let loaded = false;
		const diag = { docs: 0, collabora: false, events: [], corner: '' };
		fr.fxDiag = diag;
		const hideMsg = JSON.stringify({ MessageId: 'Hide_Button', SendTime: Date.now(), Values: { id: 'closemobile' } });
		const sendHide = () => {
			officeDocs(fr).forEach(({ doc }, i) => {
				if (i !== 0) {
					return;
				}
				// from Nextcloud Office's page (its realm): to each frame in it
				doc.querySelectorAll('iframe').forEach((inner) => {
					try {
						doc.defaultView.Function('f', 'm', 'f.contentWindow.postMessage(m, "*")')(inner, hideMsg);
					} catch (e) {
						try {
							inner.contentWindow.postMessage(hideMsg, '*');
						} catch (er) {
							// not ready
						}
					}
				});
			});
		};
		const ready = () => {
			if (loaded) {
				return;
			}
			loaded = true;
			reveal();
			sendHide();
			setTimeout(sendHide, 2000);
		};
		// per page (document): the frame's window object stays the same when its page moves on,
		// but what listened to the page before is gone with it
		const listen = (doc) => {
			const w = doc.defaultView;
			if (!w || seen.has(doc)) {
				return;
			}
			seen.add(doc);
			w.addEventListener('message', (e) => {
				let d = e.data;
				if (typeof d === 'string') {
					try {
						d = JSON.parse(d);
					} catch (er) {
						return;
					}
				}
				const id = d && d.MessageId;
				const st = d && d.Values && d.Values.Status;
				if (id && id !== 'Hide_Button') {
					diag.events.push(id + (st ? ':' + st : ''));
					diag.events = diag.events.slice(-8);
				}
				// loaded: its own report – or, when that came before Fundus listened (on the iPhone),
				// the first word Collabora says about the open document
				if ((id === 'App_LoadingStatus' && (st === 'Document_Loaded' || st === 'Failed'))
					|| id === 'View_Added' || id === 'Views_List' || id === 'Doc_ModifiedStatus') {
					ready();
				}
			});
		};
		const tick = () => {
			if (!fr.isConnected) {
				clearInterval(timer);
				return;
			}
			const docs = officeDocs(fr);
			diag.docs = docs.length;
			docs.forEach(({ doc }, i) => {
				listen(doc);
				if (i === 0) {
					return;   // Nextcloud Office's own page
				}
				diag.collabora = true;
				try {
					if (doc.head && !doc.getElementById('fundus-hide-close')) {
						const st = doc.createElement('style');
						st.id = 'fundus-hide-close';
						st.textContent = OFFICE_HIDE_CSS;
						doc.head.appendChild(st);
					}
					// Collabora's back arrow (named "toolbar-mobile-back" in its phone view – seen with
					// Jo's iPhone, 1.1.0.37): hidden on the element itself, which beats any rule of
					// Collabora's own
					// and its "Close document" × of the computer view (#closebuttonwrapper, 1.1.0.39)
					doc.querySelectorAll('#toolbar-mobile-back, [id="closemobile"], #closebuttonwrapper, #closebutton, .fx-office-hidden').forEach((el) => {
						el.style.setProperty('display', 'none', 'important');
					});
					officeHideCorner(doc, diag);
				} catch (e) {
					// page changing just now
				}
			});
			if (!loaded && Date.now() - t0 > 40000) {
				ready();   // no word from Collabora: shown anyway
			}
			if (!docs.length && Date.now() - t0 > 3000) {
				ready();   // Nextcloud Office's page not reachable here: no word can come
			}
		};
		const timer = setInterval(tick, 500);
		tick();
	}
	async function officeUrl(h) {
		const res = await fetch(D.root + '/ocs/v2.php/apps/richdocuments/api/v1/document?format=json', {
			method: 'POST',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { requesttoken: await csrf(), 'OCS-APIREQUEST': 'true', Accept: 'application/json', 'Content-Type': 'application/json' },
			body: JSON.stringify({ fileId: h.fileId }),
		});
		if (res.status === 404 || res.status === 501) {
			// the route is missing: no Nextcloud Office here (a missing file answers inside OCS)
			const j = await res.json().catch(() => null);
			if (!j || !j.ocs) {
				office.ok = false;
			}
			throw new Error('HTTP ' + res.status);
		}
		const j = await res.json().catch(() => null);
		const url = j && j.ocs && j.ocs.data && j.ocs.data.url;
		if (!res.ok || !url) {
			throw new Error('HTTP ' + res.status);
		}
		office.ok = true;
		return url;
	}

	// ------------------------------------------------------------- back

	/**
	 * Back: entering a folder and opening a file are steps the back button (in the header,
	 * swipe back, Android's back key, Esc) undoes – one at a time, like in a browser.
	 */
	// the back stack (Back – one door, 1.2.4.26: navBack); viewer: the open file is a step of it (one column)
	const nav = { stack: [], pos: [], snap: [], viewer: false, guarded: false, lastBack: 0, lastBackHow: '', hist: 0, goPending: 0, goHold: 0, goT: 0, goWatch: 0, mirror: true, reloadTo: '', before: false };
	/*
	 * One step deeper (a folder, an album): the view so far goes on the back stack – with the place
	 * in its list (1.1.1.5): Back shows the same rows again, not the top (Jo: the artists began at A
	 * again after a jump to R).
	 */
	/*
	 * A new list comes in softly (1.1.3.5, Jo: "every change animated – one door"). One step deeper (a
	 * folder, an album, the music list) slides in from the right, Back from the left – like pages –
	 * in both layouts, also in the left column of two. Any other new list (filter, search) fades in,
	 * except while typing, where it would flicker. Without motion wanted (system setting): at once.
	 */
	function listMove() {
		const dir = listMove.want;
		listMove.want = '';
		listLeaveEnd();
		const ul = $('fa-results');
		if (!ul || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		if (dir === 'in' || dir === 'back') {
			const dx = dir === 'in' ? 56 : -56;
			ul.animate([{ transform: 'translateX(' + dx + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
				{ duration: 320, easing: 'cubic-bezier(.22, .8, .24, 1)' });
		} else if (document.activeElement !== $('fa-q')) {
			ul.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
		}
	}
	listMove.want = '';
	/*
	 * The list shown goes out at once when the next one must first come from the server (1.2.3.9, Jo:
	 * back from an album after a restart changed hard – the songs stood still until the albums were
	 * there). Out to the left when going deeper, to the right going back, like a page; the new list
	 * then slides in from the other side (listMove), which ends this. Without motion wanted: nothing.
	 */
	function listLeave(dir) {
		const ul = $('fa-results');
		if (ul && ul.fxLeave) {
			return;   // already out of sight (pushed out by a swipe): it stays out, not shown again to go out
		}
		if (!ul || !ul.children.length || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const dx = dir === 'in' ? -56 : 56;
		ul.fxLeave = ul.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + dx + 'px)', opacity: 0 }],
			{ duration: 180, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
		clearTimeout(listLeave.t);
		listLeave.t = setTimeout(listLeaveEnd, 8000);   // no answer at all: the old list shows again
	}
	/** The list out of sight at once, where a swipe has pushed it (no sliding of its own); listMove ends it. */
	function listHold() {
		const ul = $('fa-results');
		listLeaveEnd();
		if (!ul || !Element.prototype.animate) {
			return;
		}
		ul.fxLeave = ul.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
		sizeLog('list held (swipe)');   // measuring aid (1.2.3.27)
		clearTimeout(listLeave.t);
		listLeave.t = setTimeout(listLeaveEnd, 8000);
	}
	function listLeaveEnd() {
		const ul = $('fa-results');
		if (ul && ul.fxLeave) {
			ul.fxLeave.cancel();
			ul.fxLeave = null;
			sizeLog('list shown again');   // measuring aid (1.2.3.27)
		}
	}
	/*
	 * Measuring aid (1.2.3.27, Jo: after Back the list stayed black for about 8 s on the iPad; here it
	 * could not be made to happen): what the list column shows 0.3, 1.5, 4 and 8.5 s after a Back –
	 * the list's own state and what lies on top in its middle.
	 */
	function backProbe() {
		clearTimeout(backProbe.t);
		const steps = [300, 1500, 4000, 8500];
		let i = 0;
		const look = () => {
			const ul = $('fa-results');
			const main = $('fa-main') || document.body;
			const r = main.getBoundingClientRect();
			const x = Math.round(r.left + Math.min(150, r.width / 2));
			const y = Math.round(window.innerHeight * 0.6);
			const el = document.elementFromPoint(x, y);
			const li = el && el.closest('#fa-results > li');
			const what = !el ? 'nothing' : li ? (li.classList.contains('fx-parked') ? 'PARKED row' : 'row “' + li.textContent.trim().slice(0, 18) + '”')
				: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 2).join('.') : '');
			const cs = getComputedStyle(ul);
			sizeLog('after back +' + steps[i] + ' ms: list op ' + cs.opacity + (ul.fxLeave ? ' HELD' : '') + ' anims ' + (ul.getAnimations ? ul.getAnimations().length : '?')
				+ (ul.style.transform ? ' moved ' + ul.style.transform : '') + ' rows ' + ul.children.length + ' y ' + Math.round(listY()) + '/' + listBox().scrollHeight
				+ ' at ' + x + ',' + y + ': ' + what);
			i++;
			if (i < steps.length) {
				backProbe.t = setTimeout(look, steps[i] - steps[i - 1]);
			}
		};
		backProbe.t = setTimeout(look, steps[0]);
	}

	function navPush() {
		listMove.want = 'in';   // the next list slides in from the right (1.1.3.5)
		nav.stack.push({ ...f });
		nav.pos.push(listPos());
		const sn = listSnap();
		nav.snap.push(sn);
		// measuring aid (1.2.3.26): kept for Back, or why not
		sizeLog('deeper: list ' + (sn ? 'kept (' + sn.rows.length + ' rows' + (st.searching ? ', more loading' : '') + ')' : 'NOT kept (' + (st.shownKey !== lastKey() ? 'another list shown' : 'empty') + ')'));
	}
	/*
	 * The list as it stands, kept for Back (1.1.1.7, Jo: going back took seconds): its rows (with
	 * their covers, already loaded) and what is known of it. Back puts them in again at once –
	 * nothing is asked of the server.
	 */
	function listSnap(empty) {   // empty: also a list without entries (a binder with tabs only, 1.3.2.1)
		// the rows shown are this search's – also while more of it is still loading (1.2.3.26, Jo: Back
		// showed a black list for seconds – a long list was loading its next rows, nothing was kept, and
		// Back had to wait for the server); the answer on its way is dropped by the next search
		if (st.shownKey !== lastKey() || (!empty && !$('fa-results').children.length)) {
			return null;
		}
		return {
			key: lastKey(), rows: [...$('fa-results').children], hitList: st.hitList.slice(), base: st.base, offset: st.offset,
			total: st.total, more: st.more, marks: st.marks, alpha: st.alpha, counts: st.counts, sig: st.sig, lastQs: st.lastQs, partOf: st.partOf, end: { ...st.end },
		};
	}
	function listUnsnap(sn) {
		if (!sn || sn.key !== lastKey()) {
			return false;
		}
		st.rowsKept = false;
		st.seq++;   // an answer still on its way (the album's) is not wanted any more
		if (st.ctrl) {
			st.ctrl.abort();
		}
		setSearching(false);
		Object.assign(st, {
			hitList: sn.hitList, base: sn.base, offset: sn.offset, total: sn.total, more: sn.more, marks: sn.marks,
			alpha: sn.alpha, counts: sn.counts, sig: sn.sig, lastQs: sn.lastQs, partOf: sn.partOf || 0, end: sn.end || {}, sig0: st.sig0 + 1, shownKey: sn.key, failed: false, shownQ: f.q,
		});
		$('fa-results').replaceChildren(...sn.rows);
		listMove();
		window.FundusFav.paint($('fa-results'));   // its stars as the favourites stand now (1.1.1.56)
		[...$('fa-results').children].forEach((li) => {
			const b = li.querySelector('.fa-hit');
			if (b) {
				b.classList.toggle('fa-last', li.dataset.path === lastOpened);
			}
		});
		renderChips();
		renderSheet();
		azDraw();
		if (listCtl) {
			listCtl.check();
		}
		return true;
	}
	/** The first row in sight: its place in the list and its distance from where rows begin to be seen. */
	function listPos() {
		const top = window.FundusRows.top();
		const rows = $('fa-results').children;
		for (let i = 0; i < rows.length; i++) {
			const r = rows[i].getBoundingClientRect();
			if (r.bottom > top + 1) {
				const h = rows[i].fxHit;   // the entry itself: after deleting or a change on the server its place is another (1.3.3.13)
				return { idx: st.base + i, dy: r.top - top, h: h ? { type: h.type, fileId: h.fileId, path: h.path, album: h.album && { key: h.album.key } } : null };
			}
		}
		return null;
	}
	/** A row brought to dy below all that stays at the top of the list. */
	function scrollRow(li, dy) {
		if (!li) {
			return;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		const top = window.FundusRows.top();
		listTo(listY() + li.getBoundingClientRect().top - top - dy);
	}

	/*
	 * The search term in the narrow field (1.1.2.64, Jo): when it does not fit while the field is not being
	 * typed in, it shows shortened in the middle ("Elk Grove … 2019"). The field keeps the whole term; the
	 * short form lies over it and lets taps through. Updated whenever the field's size or text changes.
	 */
	function qShortSetup() {
		const inp = $('fa-q');
		const row = inp.closest('.fa-search-row');
		const el = document.createElement('span');
		el.className = 'fa-qshort';
		el.hidden = true;
		el.setAttribute('aria-hidden', 'true');
		row.appendChild(el);
		const ctx = document.createElement('canvas').getContext('2d');
		let raf = 0;
		const draw = () => {
			raf = 0;
			const v = inp.value;
			const avail = inp.clientWidth - 2;
			const cs = getComputedStyle(inp);
			ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
			const w = (t) => ctx.measureText(t).width;
			if (document.activeElement === inp || !v || avail <= 0 || w(v) <= avail) {
				el.hidden = true;
				inp.classList.remove('fa-qhide');
				return;
			}
			// the most characters that fit, half from the start and half from the end
			let lo = 0, hi = v.length;
			const cut = (n) => v.slice(0, Math.ceil(n / 2)).trimEnd() + ' … ' + v.slice(v.length - Math.floor(n / 2)).trimStart();
			while (lo < hi) {
				const mid = Math.ceil((lo + hi) / 2);
				if (w(cut(mid)) <= avail) {
					lo = mid;
				} else {
					hi = mid - 1;
				}
			}
			el.textContent = cut(lo);
			el.style.left = inp.offsetLeft + 'px';
			el.style.top = inp.offsetTop + 'px';
			el.style.width = inp.clientWidth + 'px';
			el.style.height = inp.offsetHeight + 'px';
			el.style.font = ctx.font;
			el.hidden = false;
			inp.classList.add('fa-qhide');
		};
		const soon = () => {
			if (!raf) {
				raf = requestAnimationFrame(draw);
			}
		};
		// every way the term is set (a picked search, the start, a step back …): through the field's value
		const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
		Object.defineProperty(inp, 'value', {
			configurable: true,
			get() {
				return d.get.call(this);
			},
			set(v) {
				d.set.call(this, v);
				soon();
			},
		});
		inp.addEventListener('focus', draw);
		inp.addEventListener('blur', soon);
		inp.addEventListener('input', soon);
		if (window.ResizeObserver) {
			new ResizeObserver(soon).observe(inp);   // the field gliding narrower, a turned device, two columns
		}
		window.addEventListener('resize', soon);
		soon();
	}
	function qClearUi() {
		$('fa-q-clear').hidden = $('fa-q').value === '';
	}

	function updateBack() {
		$('fa-back').hidden = nav.stack.length === 0;
		histSync();   // the browser's history follows the stack (1.2.4.29)
	}

	async function restore(s, pos, sn) {
		listMove.want = 'back';   // the list before slides back in from the left (1.1.3.5)
		const fromAlbum = !!album();
		Object.assign(f, s);
		$('fa-q').value = f.q || '';
		qClearUi();
		save();
		updateBack();
		if (listUnsnap(sn)) {
			// the list as it was, at once; then at its place
			if (pos) {
				scrollRow(rowOf(pos.h) || rowOf(st.hitList[pos.idx - st.base]), pos.dy);
			} else {
				listTo(0);
			}
			if (fromAlbum && musicPlays()) {
				markPlayingSoon();
			}
			return;
		}
		listLeave('back');   // not kept (e.g. after a restart): the list goes out while the one before loads
		try {
			st.holdAt = pos && (pos.idx > 0 || pos.dy < -2) ? pos : null;   // back at the entry it was left at: the window around it
			await search(false);
		} finally {
			listLeaveEnd();
		}
		if (fromAlbum && musicPlays()) {
			markPlayingSoon();
		}
	}
	/**
	 * Back out of an album the mark goes to the title playing (1.1.1.58) – only while one plays: with
	 * nothing playing the list stayed no longer where it was but jumped to the title played last
	 * (#7, Jo 1.2.3.28; 1.2.4.17).
	 */
	function musicPlays() {
		return !!(music.el && !music.el.paused);
	}
	/** markPlaying once the browser has put the page where it stood for this step of the history. */
	function markPlayingSoon(h) {
		setTimeout(() => requestAnimationFrame(() => markPlaying(h)), 0);
		// once more a little later: Safari on the iPhone may put the page back only after its slide
		setTimeout(() => markPlaying(h), 450);
	}

	/*
	 * Out of the player or an album back in a music list (1.1.1.58, Jo): the mark of
	 * the current entry goes to what plays now – the song, or the album it belongs to (album and
	 * artist lists) – and is brought into sight if it is in the list.
	 */
	function markPlaying(shown, follow) {
		const h = shown || music.h;
		// every music list: A–Z lists, an opened album's songs (1.1.1.59, Jo: not only with the A–Z bar)
		if (!h || !(h.fileId > 0) || !kinds().includes('audio')) {
			return;
		}
		const rows = [...$('fa-results').children];
		const li = rows.find((l) => l.dataset.path === h.path)
			|| rows.find((l) => l.fxHit && l.fxHit.type === 'album' && l.fxHit.album
				&& ((l.fxHit.album.ids || []).includes(h.fileId) || (h.ak && l.fxHit.album.key === h.ak)));
		if (!li || !li.dataset.path) {
			return;
		}
		// follow (the next title in the music bar): brought into sight only when the mark was in sight –
		// a list scrolled elsewhere by hand stays where it is
		let bring = true;
		if (follow) {
			const was = document.querySelector('#fa-results .fa-hit.fa-last');
			const r = was ? was.getBoundingClientRect() : null;
			bring = !!r && r.bottom > 0 && r.top < window.innerHeight;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		markLast(li.dataset.path);
		if (bring) {
			window.FundusRows.show(li, false, !!follow);   // the next title: gliding; above the music bar
		}
	}

