//@@ app.js – Markdown to MiniMark, two columns, divider, reading place
	/**
	 * Markdown → MiniMark here (it reads and saves straight on the server); folder → its contents
	 * here; every other file → Nextcloud's own viewer. Files stay on the server, nothing is downloaded.
	 */
	/*
	 * The entry opened last stays marked in the list (a thin blue frame, 1.0.4.73) – also after
	 * going back, after a refresh and on the next start; Enter opens it again.
	 */
	/*
	 * The list scrolls in its own box (1.2.4.34, Jo: "app window"): the page itself never scrolls. Before,
	 * the whole page scrolled and everything else lay on it as pinned layers – iPadOS moved the visible
	 * part against them (the music bar in the middle, the head gone), a turn rebuilt a page 12 000 points
	 * tall, and in two columns the page could be pushed sideways. One door for the list's scrolling.
	 */
	function listBox() {
		return document.getElementById('fa-main');
	}
	function listY() {
		const b = listBox();
		return b ? b.scrollTop : 0;
	}
	function listTo(y) {
		const b = listBox();
		if (b) {
			b.scrollTop = Math.max(0, y);
		}
	}
	function listBy(d) {
		const b = listBox();
		if (b) {
			b.scrollTop += d;
		}
	}
	/** Height of the list's box (what shows of it). */
	function listView() {
		const b = listBox();
		return b && b.clientHeight ? b.clientHeight : window.innerHeight;
	}
	function listMax() {
		const b = listBox();
		return b ? Math.max(0, b.scrollHeight - b.clientHeight) : 0;
	}

	const LASTOPEN_KEY = 'fundus.app.lastOpened';
	let lastOpened = '';
	try {
		lastOpened = localStorage.getItem(LASTOPEN_KEY) || '';
	} catch (e) {
		// nothing kept
	}
	// ------------------------------------------------------------ two columns (1.1.2.32, Jo)
	/*
	 * iPad across or a wide window on a computer: the list on one side, the viewer on the other –
	 * both at once. A phone stays in one column in every position (its shorter side is at most about 440
	 * points); a folding phone opened wide counts as a tablet by its size. The one door for the
	 * viewer stays: openViewer / closeViewer – in two columns the viewer only takes no steps in the
	 * browser's history (Back belongs to the list then), and its arrow becomes × unless there is a
	 * file to go back to inside it.
	 */
	const SPLIT_KEY = 'fundus.app.split';
	const LIST_MIN = 320;
	const VIEW_MIN = 420;
	function isSplit() {
		return split.on;
	}
	/*
	 * Two columns or one (1.1.2.66, from FZL-12C's findings): on a computer the window's shape decides; on
	 * iPad and iPhone the device's own lying across – the window's height there drops when the on-screen
	 * keyboard opens and made "across" look like "upright". The device must be at least 500 pt on its short
	 * side (the iPhone stays in one column) and the window at least 900 pt wide (an iPad sharing the screen
	 * with another app stays in one column while narrower).
	 */
	function splitTouch() {
		const ua = navigator.userAgent || '';
		if (/iPad|iPhone|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
			return true;
		}
		return !!(window.matchMedia && !(window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches));
	}
	function splitWanted() {
		if (!D.uid) {
			return false;
		}
		const w = window.innerWidth;
		const hgt = window.innerHeight;
		if (splitTouch()) {
			// the window's own shape decides (1.1.8.17): Safari reports the device's turn later than the new size
			// wide enough for both columns (1.1.8.32, Jo: an unfolded foldable stayed in one column at under
			// 900 points) – still never a phone held across (its short side is at most about 440). The window's
			// own size counts, not the screen's (1.1.8.33: the iPhone Duo reports its outer screen, 466×678).
			// 500, not 600 (1.2.2.11, Jo: the Duo unfolded across in Safari is 951×585 – Safari's bars take
			// the rest – and stayed in one column)
			return w > hgt && Math.min(w, hgt) >= 500 && w >= LIST_MIN + VIEW_MIN;
		}
		return w >= 900 && w > hgt * 1.15 && Math.min(w, hgt) >= 600;
	}
	/*
	 * The size log (1.1.2.66, Jo): every size event and every decision, to see on the device which value was
	 * wrong should the iPad start in one column again. Long press on the version line in the account sheet.
	 */
	const sizeLogT0 = performance.now();
	const sizeLogRows = [];
	// script errors too (1.2.2.9): a step that broke off shows up here
	window.addEventListener('error', (e) => sizeLog('ERROR ' + String(e.message || '').slice(0, 120) + ' @' + (e.lineno || '?')));
	window.addEventListener('unhandledrejection', (e) => sizeLog('ERROR (async) ' + String((e.reason && e.reason.message) || e.reason || '').slice(0, 120)));
	document.addEventListener('visibilitychange', () => sizeLog(document.hidden ? 'hidden' : 'visible'));
	function sizeLog(ev) {
		let o = '-';
		try {
			o = screen.orientation ? screen.orientation.type : (typeof window.orientation === 'number' ? 'o' + window.orientation : '-');
		} catch (e) {
			// none
		}
		const vv = window.visualViewport;
		const land = window.matchMedia ? (window.matchMedia('(orientation: landscape)').matches ? 'L' : 'P') : '?';
		sizeLogRows.push(String(Math.round(performance.now() - sizeLogT0)).padStart(6) + ' ms  ' + ev.padEnd(12) +
			' win ' + window.innerWidth + '×' + window.innerHeight +
			'  scr ' + screen.width + '×' + screen.height + '  ' + o +
			'  vv ' + (vv ? Math.round(vv.width) + '×' + Math.round(vv.height) : '-') +
			'  mq ' + land + '  → ' + (splitWanted() ? '2' : '1') + (split.on ? ' (2)' : ' (1)'));
		if (sizeLogRows.length > 400) {
			sizeLogRows.splice(2, sizeLogRows.length - 400);   // the first two (the start) stay; 400, not 80 (1.2.4.30: a turn was cut off)
		}
		sizeLogKeep();
	}
	/*
	 * The size log outlives the page (1.2.4.24, Jo, iPad video: while albums were swiped the screen went
	 * black and Fundus started anew – the log of the run before was lost). Kept on the device as it grows;
	 * at the next start it becomes "the run before", with whether it ended on its own (pagehide) or not.
	 */
	const SIZELOG_KEY = 'fundus.sizelog';
	const sizeLogStart = new Date();
	let sizeLogT = 0;
	let sizeLogPrev = null;
	function sizeLogKeep(now) {
		const put = () => {
			sizeLogT = 0;
			try {
				localStorage.setItem(SIZELOG_KEY, JSON.stringify({ at: sizeLogStart.toISOString(), ended: !!sizeLogKeep.ended, rows: sizeLogRows }));
			} catch (e) {
				// no room: not kept
			}
		};
		if (now) {
			clearTimeout(sizeLogT);
			put();
		} else if (!sizeLogT) {
			sizeLogT = setTimeout(put, 1000);
		}
	}
	try {
		sizeLogPrev = JSON.parse(localStorage.getItem(SIZELOG_KEY) || 'null');
		localStorage.removeItem(SIZELOG_KEY);
	} catch (e) {
		sizeLogPrev = null;
	}
	window.addEventListener('pagehide', () => {
		sizeLogKeep.ended = true;
		sizeLogKeep(true);
	});
	window.addEventListener('pageshow', () => {
		sizeLogKeep.ended = false;
	});
	// what the page holds, every 15 s while it shows: something growing before a crash shows up here
	setInterval(() => {
		if (document.hidden) {
			return;
		}
		const n = (sel) => document.querySelectorAll(sel).length;
		const mem = performance.memory ? ' heap ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '';
		sizeLog('holds: nodes ' + n('*') + ', img ' + n('img') + ', audio ' + n('audio, video') + ', frames ' + n('iframe') + ', rows ' + n('#fa-results > li') + mem);
	}, 15000);
	/** A log handed on: the share sheet, else the clipboard – the size log and the sign-in log alike. */
	function shareLog(title, text) {
		if (navigator.share) {
			navigator.share({ title: 'Fundus ' + title, text }).catch(() => {});
		} else if (navigator.clipboard) {
			navigator.clipboard.writeText(text).then(() => toast(tr('Copied to the clipboard'))).catch(() => {});
		}
	}
	function sizeLogShow() {
		const head = 'Fundus ' + VERSION + ' · ' + (navigator.userAgent || '') + '\n' + (splitTouch() ? 'touch' : 'desk') + '\n\n';
		const p = sizeLogPrev;
		const before = p && p.rows ? '\n\n— the run before, started ' + new Date(p.at).toLocaleString() + (p.ended ? ', left normally' : ', ENDED WITHOUT NOTICE (crash or reload)') + ' —\n' + p.rows.join('\n') : '';
		const text = head + sizeLogRows.join('\n') + before;
		askOpen({
			title: tr('Size log'),
			text,
			go: tr('Share'),
			keep: tr('Close'),
			log: true,
			onGo: () => shareLog(tr('Size log'), text),
		});
	}
	function splitDevice() {
		return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'desk';
	}
	function splitLoad() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_KEY) || '{}');
			split.right = !!j.right;
			// the list's width in pixels (1.1.2.55, Jo: a wider window must not widen the list); before a share
			const px = Number(j[splitDevice() + 'Px']);
			const fr = Number(j[splitDevice()]);
			if (px >= LIST_MIN) {
				split.px = px;
			} else if (fr > 0.1 && fr < 0.9) {
				split.px = Math.round(fr * window.innerWidth);
			}
		} catch (e) {
			// the defaults
		}
	}
	function splitSave() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_KEY) || '{}');
			j.right = split.right;
			if (split.px > 0) {
				j[splitDevice() + 'Px'] = Math.round(split.px);
			} else {
				delete j[splitDevice() + 'Px'];
			}
			delete j[splitDevice()];
			localStorage.setItem(SPLIT_KEY, JSON.stringify(j));
		} catch (e) {
			// this session only
		}
	}
	/** Classes and the list's width; the side buttons in the account menu. */
	/*
	 * The list changes sides gliding (1.1.2.43, Jo): every part of the two columns is measured before
	 * and after the change and slides from where it stood to where it stands now – the list, the
	 * viewer or its empty side, the line between them, the + button, the A–Z bar, the music bar and
	 * the open account sheet. Without motion wanted (system setting): at once, as before.
	 */
	const SPLIT_PARTS = ['.fa-main', '#fa-viewer', '#fa-split-empty', '#fa-split-bar', '.fa-fab', '#fa-pickbar', '#fa-az', '.fa-mini', '#fa-acct'];
	function splitSlide(change) {
		const els = SPLIT_PARTS.map((q) => document.querySelector(q)).filter((el) => el && !el.hidden && el.getClientRects().length);
		const before = els.map((el) => el.getBoundingClientRect().left);
		change();
		if (!isSplit() || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		els.forEach((el, i) => {
			const dx = before[i] - el.getBoundingClientRect().left;
			if (Math.abs(dx) > 1) {
				el.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'translateX(0)' }],
					{ duration: 340, easing: 'cubic-bezier(.22, .8, .24, 1)' });
			}
		});
	}

	/*
	 * One column ↔ two columns (1.1.8.13, Jo: "gliding, as when the list changes sides"): the viewer's
	 * side slides in from its edge or out over the list, the list widens or narrows softly. Measured
	 * before and after the change; a part that shows in both glides from its old place (or is uncovered
	 * from its old width), a part that comes slides in from the viewer's edge.
	 */
	function splitMorph(change) {
		const Q = ['.fa-main', '#fa-viewer', '#fa-split-empty', '#fa-split-bar'];
		const vis = (el) => el && !el.hidden && el.getClientRects().length && getComputedStyle(el).display !== 'none';
		const els = Q.map((q) => document.querySelector(q));
		const before = els.map((el) => (vis(el) ? el.getBoundingClientRect() : null));
		change();
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		const after = els.map((el) => (vis(el) ? el.getBoundingClientRect() : null));
		const W = window.innerWidth;
		// the viewer's side now (two columns): the edge new parts come in from
		const side = after[1] || after[2];
		const fromDx = side ? (split.right ? -side.right : W - side.left) : 0;
		const opt = { duration: 380, easing: 'cubic-bezier(.22, .8, .24, 1)' };
		// the bar sits on the viewer side's inner edge: it moves with that edge, never on its own
		const s0 = (before[1] && after[1]) ? before[1] : null;
		const barDx = s0 ? (split.right ? s0.right - after[1].right : s0.left - after[1].left) : fromDx;
		const bar = els[3];
		if (bar && after[3]) {
			// no hover colour while the bar slides under a resting pointer
			bar.style.pointerEvents = 'none';
			setTimeout(() => { bar.style.pointerEvents = ''; }, opt.duration + 40);
			if (Math.abs(barDx) > 1) {
				bar.animate([{ transform: 'translateX(' + barDx + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		}
		els.forEach((el, i) => {
			const r0 = before[i];
			const r1 = after[i];
			if (!r1 || i === 3) {
				return;
			}
			if (!r0) {
				if (fromDx && i === 2) {
					el.animate([{ transform: 'translateX(' + fromDx + 'px)' }, { transform: 'translateX(0)' }], opt);
				}
				return;
			}
			if (r1.width > r0.width + 1) {
				// wider now: uncovered from its old width
				const l = Math.max(0, r0.left - r1.left);
				const r = Math.max(0, r1.right - r0.right);
				el.animate([{ clipPath: 'inset(0 ' + r + 'px 0 ' + l + 'px)' }, { clipPath: 'inset(0 0 0 0)' }], opt);
			} else if (Math.abs(r0.left - r1.left) > 1) {
				el.animate([{ transform: 'translateX(' + (r0.left - r1.left) + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		});
	}

	function splitLayout() {
		const b = document.body.classList;
		b.toggle('fa-split', split.on);
		b.toggle('fa-split-right', split.on && split.right);
		b.toggle('fa-split-max', split.on && split.max);
		document.querySelectorAll('.fa-langseg button[data-side]').forEach((x) => {
			const on = (x.dataset.side === 'right') === split.right;
			x.classList.toggle('fa-on', on);
			x.setAttribute('aria-checked', on ? 'true' : 'false');
		});
		viewerDragUi();
		imgNavFresh();   // large: the arrows in every viewer
		const full = $('fa-viewer-full');
		if (full) {
			full.setAttribute('aria-pressed', split.max ? 'true' : 'false');
			const label = tr(split.max ? 'Show the list' : 'Hide the list');
			full.setAttribute('aria-label', label);
			full.title = label;
		}
		if (!split.on) {
			return;
		}
		const w = window.innerWidth;
		// a fixed width – only made narrower when the window leaves too little for the viewer
		if (!(split.px > 0)) {
			split.px = Math.round(w * split.frac);   // first time: 40 % of the window, from then on fixed
		}
		const list = Math.round(Math.min(Math.max(split.px, LIST_MIN), w - VIEW_MIN));
		document.documentElement.style.setProperty('--fa-list', list + 'px');
	}
	/** The window's size decides (also on turning the iPad, or a window made wider or narrower). */
	function splitCheck(ev) {
		const t0 = performance.now();
		splitCheckRun(ev);
		const took = performance.now() - t0;
		if (took > 60) {
			sizeLog('columns took ' + Math.round(took) + ' ms');   // measuring aid (1.2.4.30)
		}
	}
	function splitCheckRun(ev) {
		const want = splitWanted();
		sizeLog(typeof ev === 'string' ? ev : (ev && ev.type) || 'check');
		if (want !== split.on) {
			split.on = want;
			const open = !$('fa-viewer').hidden;
			if (want) {
				// two columns: the open file is no step of the back stack – Back belongs to the list (1.2.4.26:
				// only the stack, no step of the browser's history to take back or skip any more)
				if (open) {
					nav.viewer = false;
				}
			} else {
				split.max = false;
				// one column: Back closes the open file again
				if (open) {
					nav.viewer = true;
				}
			}
			histSync();   // one column: the open file is an entry again; two: not
			splitMorph(splitLayout);
			miniDraw();
			viewerBackIcon();
			if (want) {
				// back in two columns (turned the iPad back, 1.1.2.34, Jo): what was open comes back
				// instead of the empty side
				splitRestore();
			}
			return;
		}
		splitLayout();
	}
	/** The list put aside (the viewer alone) – only while something is open. */
	function splitMax(on) {
		const want = !!on && isSplit() && !$('fa-viewer').hidden;
		const v = $('fa-viewer');
		const main = document.querySelector('.fa-main');
		const bar = $('fa-split-bar');
		const r0 = want !== split.max && !v.hidden ? v.getBoundingClientRect() : null;
		const b0 = r0 && bar ? bar.getBoundingClientRect().left : 0;
		split.max = want;
		splitLayout();
		// the button pressed lets go: Space, Enter and the page keys are the document's (1.3.3.5: they
		// pressed the button again and brought the list back)
		if (r0 && document.activeElement && (document.activeElement === $('fa-viewer-full') || main.contains(document.activeElement))) {
			document.activeElement.blur();
			viewerFocus();
		}
		if (!want && r0 && viewer.hit) {
			markLast(viewer.hit.path);   // the list is back: at what was turned to meanwhile (1.3.3.3)
		}
		// gliding (1.2.3.7, Jo: "fluid, as when the list changes sides"): the viewer's edge moves to the
		// screen's edge (or back), the list slides out at its side (or back in), the divider with it
		if (!r0 || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		const r1 = v.getBoundingClientRect();
		const W = window.innerWidth;
		const opt = { duration: 380, easing: 'cubic-bezier(.22, .8, .24, 1)' };
		v.animate([{ left: r0.left + 'px', right: (W - r0.right) + 'px' }, { left: r1.left + 'px', right: (W - r1.right) + 'px' }], opt);
		const away = (split.right ? 1 : -1) * (main ? main.getBoundingClientRect().width + 2 : W);
		const parts = [main, $('fa-az'), document.querySelector('.fa-fab'), $('fa-pickbar'), $('fa-listtop'), $('fa-listdown')]
			.filter((el) => el && !el.hidden && el.getClientRects().length);
		parts.forEach((el) => el.animate(want
			? [{ visibility: 'visible', transform: 'translateX(0)' }, { visibility: 'visible', transform: 'translateX(' + away + 'px)' }]
			: [{ transform: 'translateX(' + away + 'px)' }, { transform: 'translateX(0)' }], opt));
		if (bar && bar.getClientRects().length) {
			const dx = b0 - bar.getBoundingClientRect().left;
			if (Math.abs(dx) > 1) {
				bar.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		}
	}
	/** Is the list in sight beside or without the viewer? */
	function listInView() {
		return $('fa-viewer').hidden || (isSplit() && !split.max);
	}
	/** Brings it into sight: two columns – back from the side; one – the file on top of it closes. */
	function listShow() {
		if (listInView()) {
			return;
		}
		if (isSplit()) {
			splitMax(false);
		} else {
			closeViewer();
		}
	}
	/**
	 * On a computer (1.1.2.32, Jo; in one column too 1.3.3.5): the title of the file shown can be dragged out of
	 * the window – onto the desktop, into the Finder or another app. Chrome and Edge drop the file
	 * itself (DownloadURL); Safari knows no such drag and drops a link to it. Not for mails.
	 */
	function viewerDragUi() {
		const t = document.querySelector('.fa-viewer-titles');
		const h = viewer.hit;
		const can = !!h && !h.mail && !!(h.path || h.url) && !$('fa-viewer').hidden
			&& !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
		t.draggable = can;
		t.classList.toggle('fa-dragout', can);
		t.title = can ? tr('Drag onto the desktop or into another app') : '';
	}
	function viewerDragStart(e) {
		const h = viewer.hit;
		if (!h || !e.dataTransfer || !e.currentTarget.draggable) {
			e.preventDefault();
			return;
		}
		const url = new URL(davUrl(h), location.href).href;
		const name = String(h.name || 'file').replace(/[:\/]/g, '_');
		e.dataTransfer.effectAllowed = 'copy';
		try {
			e.dataTransfer.setData('DownloadURL', (h.mime || 'application/octet-stream') + ':' + name + ':' + url);
		} catch (er) {
			// a browser without it: the link below
		}
		e.dataTransfer.setData('text/uri-list', url);
		e.dataTransfer.setData('text/plain', url);
	}
	/** The viewer's arrow: × in two columns, unless there is a file to go back to inside it. */
	function viewerBackIcon() {
		const b = $('fa-viewer-back');
		if (!b) {
			return;
		}
		const x = isSplit() && !viewer.prev.length;
		// two columns (1.1.2.48, Jo): no × – closing would only empty the right side; the list is beside it.
		// Back to the file it was opened from stays (an attachment → its mail).
		b.hidden = x;
		if (b.dataset.icon === (x ? 'x' : 'back')) {
			return;
		}
		b.dataset.icon = x ? 'x' : 'back';
		b.innerHTML = x
			? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
			: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
		b.setAttribute('aria-label', tr(x ? 'Close' : 'Back to the search'));
	}
	/** What was open last: opened again when the app starts in two columns. */
	const SPLIT_LAST = 'fundus.app.splitLast';
	function splitRemember(h, mode) {
		try {
			if (h && h.priv) {
				localStorage.removeItem(SPLIT_LAST);   // a private file never opens by itself at the next start (1.3.5.12)
			} else if (h && (h.fileId || h.url) && !h.attachment) {
				const keep = Object.assign({}, h);
				delete keep.snippet;
				delete keep.marks;
				localStorage.setItem(SPLIT_LAST, JSON.stringify({ h: keep, mode, k: lastKey() }));
			} else if (!h) {
				localStorage.removeItem(SPLIT_LAST);
			}
		} catch (e) {
			// not kept
		}
	}
	/*
	 * The file kept for two columns belongs to the list it was read beside (1.2.3.9, Jo: an article read
	 * and closed in one column, then the music list chosen – turned across, the article opened on the
	 * right; turned back, it lay over the albums). While it is open, every list shown is its list; once
	 * it is closed, another list lets it go. Called after each list shown.
	 */
	function splitLastTie() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_LAST) || 'null');
			if (!j || !j.h) {
				return;
			}
			const k = lastKey();
			if (!$('fa-viewer').hidden && !viewer.leaving) {
				if (j.k !== k) {
					j.k = k;
					localStorage.setItem(SPLIT_LAST, JSON.stringify(j));
				}
			} else if (j.k !== k) {
				localStorage.removeItem(SPLIT_LAST);
				sizeLog('last file let go (other list)');
			}
		} catch (e) {
			// nothing kept
		}
	}
	/*
	 * The reading place stays when the viewer gets wider or narrower (1.1.2.70, Jo) – dragging the line,
	 * a window made wider, the list put aside or brought back. Kept all the time from the reader's own
	 * scrolling; on a width change it is put back, while the text flows anew (PDF pages are drawn again).
	 * MiniMark tells and takes its place by message (getPos / setPos, MiniMark 1.4.4.5); the other viewers
	 * by the block at the top of the view and how far it is cut off.
	 */
	const keep = { place: null, mm: null, hold: 0, w: 0, mmT: 0, askT: 0 };
	function keepAnchor() {
		const box = $('fa-viewer-frame');
		if (box.scrollTop <= 0) {
			return { top: 0 };
		}
		const r = box.getBoundingClientRect();
		let el = document.elementFromPoint(r.left + r.width / 2, r.top + 6);
		if (!el || !box.contains(el) || el === box) {
			return { frac: box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight) };
		}
		// up to the largest block below the frame that is still only a part of the whole (a PDF page, a paragraph)
		while (el.parentElement && el.parentElement !== box && el.parentElement.offsetHeight < box.scrollHeight * 0.9) {
			el = el.parentElement;
		}
		const e = el.getBoundingClientRect();
		return { el, fy: e.height > 0 ? (r.top - e.top) / e.height : 0, frac: box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight) };
	}
	/*
	 * Paging arrows for the document in the viewer and for the list (1.2.4.13, Jo: the same look and
	 * behaviour everywhere in Fundus – one door; FundusPager, js/collect.js). Before: the viewer had one "back to the top"
	 * button (1.1.2.90), the list two paging arrows (1.2.3.7 music, 1.2.4.11 every list). Now both have the
	 * same two arrows: one page up / down, gliding; held: to the very beginning or end – of the document,
	 * of the whole list on the server. Shown while there is more than fits.
	 */
	(function pagerSetup() {
		const box = $('fa-viewer-frame');
		// ---- the document in the viewer: PDF, text, mail – and MiniMark, which scrolls inside its own page
		// the element scrolling MiniMark's text: one way for app and Nextcloud page (js/collect.js, 1.2.4.16)
		const mmScroller = () => (viewer.mode !== 'md' || box.scrollHeight > box.clientHeight + 8 ? null : window.FundusFrameScroller(mmFrame()));
		const mmScrolled = () => window.FundusFrameScrolled(mmFrame());
		const docEl = () => mmScroller() || box;
		const docLong = (el) => el.scrollHeight > el.clientHeight + 8;
		const vpager = window.FundusPager({
			up: $('fa-totop'),
			down: $('fa-viewdown'),
			onCls: 'fa-totop-on',
			labels: { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') },
			visible: () => !$('fa-viewer').hidden && viewer.mode !== 'filing' && docLong(docEl()),   // a binder's properties: they would lie over its buttons
			canUp: () => docEl().scrollTop > 2,
			canDown: () => { const el = docEl(); return el.scrollTop + el.clientHeight < el.scrollHeight - 2; },
			page: (dir) => { const el = docEl(); window.FundusScroll.by(el, dir * Math.max(120, el.clientHeight - 60)); },
			end: (dir) => {
				const el = docEl();
				if (dir < 0) {
					// MiniMark: everything scrolled in its page glides together – on iPad and iPhone the page
					// itself can be a little off its top besides MiniMark's scrolling part (1.2.2.7)
					const many = el !== box ? mmScrolled() : [];
					(many.length ? many : [el]).forEach((x) => window.FundusScroll.top(x));
				} else {
					window.FundusScroll.end(el);
				}
			},
		});
		const vplace = () => {
			// over the top right of the document (right edge by the style sheet, as before)
			// MiniMark: in the top right corner of its document area, below the toolbar when it is folded out (1.2.4.44)
			const k = viewer.mode === 'md' ? window.FundusFrameDocCorner(mmFrame()) : null;
			if (k) {
				window.FundusPagerAt(vpager, k, window.FundusPagerGap);
				return;
			}
			[vpager.up, vpager.down].forEach((b) => { b.style.right = ''; });
			vpager.place('', box.offsetTop + 12);
		};
		const vupdate = () => {
			vplace();
			$('fa-viewer').style.setProperty('--fa-nav-y', box.offsetTop / 2 + 'px');   // the arrows on the viewer: at the middle of the document
			vpager.update();
		};
		box.addEventListener('scroll', vpager.update, { passive: true });
		// a new document starts at its top; the viewer opening, closing, getting wider
		new MutationObserver(vupdate).observe(box, { attributes: true, attributeFilter: ['class'] });
		new MutationObserver(vupdate).observe($('fa-viewer'), { attributes: true, attributeFilter: ['hidden'] });
		if (window.ResizeObserver) {
			new ResizeObserver(vupdate).observe(box);
		}
		// MiniMark (and pages loading late, PDF pages drawn) tell nothing by themselves: looked at now and then
		let mmHooked = null;
		setInterval(() => {
			if ($('fa-viewer').hidden) {
				return;
			}
			if (viewer.mode === 'md') {
				window.FundusFrameBarWatch(mmFrame(), vupdate);
			}
			const el = mmScroller();
			if (el && el !== mmHooked) {
				mmHooked = el;
				el.addEventListener('scroll', vpager.update, { passive: true });
			}
			vupdate();
		}, 700);
		// sheets to read that scroll a long way (licence) have the same arrows (1.2.4.16); dialogs
		// to fill in (filter, settings, collect …) none (1.2.4.45, Jo: they lay over the saved filters)
		const pageLabels = { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') };
		document.querySelectorAll('#fa-lic .fa-sheet-body').forEach((b) => window.FundusBoxPager(b, pageLabels));

		// ---- the list: over its top right corner, below the head – left of the A–Z bar when that shows
		const lbtn = $('fa-listtop');
		const dbtn = $('fa-listdown');
		if (!lbtn || !dbtn) {
			return;
		}
		// a list longer than the screen, or with more on the server (or the music list with its A–Z bar)
		const paging = () => {
			const az = $('fa-az');
			if (az && !az.hidden) {
				return true;
			}
			const ul = $('fa-results');
			if (!ul || !ul.firstElementChild || ul.firstElementChild.classList.contains('fa-empty')) {
				return false;
			}
			return listMax() > 8 || partLeft(1) || partLeft(-1);
		};
		const pageSize = () => {
			return Math.max(120, window.FundusRows.bottom() - window.FundusRows.top() - 60);   // what shows of the list
		};
		const lpager = window.FundusPager({
			up: lbtn,
			down: dbtn,
			onCls: 'fa-totop-on',
			labels: { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') },
			visible: () => paging() && !$('fa-main').hidden && (isSplit() || $('fa-viewer').hidden),
			// switched off only at the real start or end of the list on the server (1.2.4.10, Jo)
			canUp: () => listY() > 2 || partLeft(-1),
			canDown: () => listY() < listMax() - 8 || partLeft(1),
			page: (dir) => window.FundusScroll.by(listBox(), dir * pageSize(), { steps: true }),
			// held: the window of the list around its first or last entry on the server (1.2.4.11/13)
			// When the start or end is not in the part loaded, that part is loaded first and the page put a
			// screen and a half before it – then it glides there, as in a document (1.2.4.14, Jo: it jumped)
			end: async (dir) => {
				const run = Math.round(listView() * 1.5);
				if (dir < 0) {
					if (partLeft(-1)) {
						await winAt(0, 0);
						listTo(Math.min(run, listMax()));
					}
					window.FundusScroll.by(listBox(), -listY(), { steps: true, whole: true });   // the list: frame by frame, as paging
					return;
				}
				if (!st.partOf && st.offset < st.total) {
					await winAt(Math.max(0, st.total - 1), 0);
					listTo(Math.max(0, listMax() - run));
				}
				window.FundusScroll.by(listBox(), listMax() - listY(), { steps: true, whole: true });
			},
		});
		const above = ['fa-space', 'fa-offer', 'fa-progress'].map($).filter(Boolean);
		const lplace = () => {
			const ul = $('fa-results');
			const head = document.querySelector('.fa-head');
			if (!ul || !head) {
				return;
			}
			// flush with the filter button's right edge (1.2.4.44, Jo); before: the cards' right edge (1.2.4.33)
			const fb = $('fa-filter-btn');
			const fr = fb && fb.offsetParent !== null ? fb.getBoundingClientRect() : null;
			const card = ul.querySelector('.fa-hit');
			let right = fr && fr.width ? fr.right : card ? card.getBoundingClientRect().right : ul.getBoundingClientRect().right;
			const az = $('fa-az');
			if (az && !az.hidden) {
				right = Math.min(right, az.getBoundingClientRect().left - window.FundusPagerGap);   // room to the letters (1.2.4.45, Jo)
			}
			// the head's own height, as for the A–Z bar (azPlace): its place on screen is no measure – on
			// the iPad and iPhone it moved while the list glided and bounced, and the arrows with it (1.2.4.9)
			// below the progress card while it shows, folded or open (1.2.4.19, Jo: the arrows covered it) –
			// its place in the page, not on screen, so the arrows still do not move while the list scrolls
			// 1.2.7.35 (Jo: the arrows stood far below the top): below the progress card only while it can be seen –
			// they go up with it as it scrolls away and then stay below the head; worked out from the list's own
			// scroll position, not from places on screen (which jump while the list bounces)
			lspot.x = Math.round(right - (lbtn.offsetWidth || 44));
			lspot.head = head.offsetHeight;
			lspot.prog = 0;
			// 1.3.1.6: the same for every notice above the list – storage, the template missing, proposals on offer
			above.forEach((c) => {
				if (!c.hidden && c.offsetParent !== null) {
					lspot.prog = Math.max(lspot.prog, c.getBoundingClientRect().bottom - listBox().getBoundingClientRect().top + listY());
				}
			});
			lspot.top = -1;   // placed anew (the left edge may have changed)
			lmove();
		};
		const lspot = { x: 0, head: 0, prog: 0, top: -1 };
		const lmove = () => {
			const top = Math.round(Math.max(lspot.head, lspot.prog - Math.max(0, listY())) + 12);
			if (top !== lspot.top) {
				lspot.top = top;
				lpager.place(lspot.x + 'px', top);
			}
		};
		// Placed only when the layout changes, never while scrolling (1.2.4.9, Jo): the window, the columns
		// and the A–Z bar coming or going (body classes), the viewer, the list or the head changing size.
		const relayout = () => {
			lplace();
			lpager.update();
		};
		listBox().addEventListener('scroll', () => {
			if (lspot.prog > lspot.head) {
				lmove();   // only while there is a progress card to go up with
			}
			lpager.update();
		}, { passive: true });
		window.addEventListener('resize', relayout);
		if (window.ResizeObserver) {
			const ro = new ResizeObserver(relayout);
			ro.observe($('fa-results'));
			ro.observe(document.querySelector('.fa-head'));
			above.forEach((c) => ro.observe(c));   // folded open and shut, other text
		}
		above.forEach((c) => new MutationObserver(relayout).observe(c, { attributes: true, attributeFilter: ['hidden'] }));
		new MutationObserver(relayout).observe($('fa-viewer'), { attributes: true, attributeFilter: ['hidden'] });
		new MutationObserver(() => setTimeout(relayout, 450)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
		new MutationObserver(lpager.update).observe($('fa-results'), { childList: true });
	})();

	function keepPut() {
		const box = $('fa-viewer-frame');
		const p = keep.place;
		if (!p) {
			return;
		}
		if (p.top === 0) {
			box.scrollTop = 0;
		} else if (p.el && box.contains(p.el) && p.el.offsetHeight > 0) {
			const r = box.getBoundingClientRect();
			const e = p.el.getBoundingClientRect();
			box.scrollTop += (e.top + p.fy * e.height) - r.top;
		} else if (p.frac !== undefined) {
			box.scrollTop = p.frac * Math.max(0, box.scrollHeight - box.clientHeight);
		}
	}
	function keepSetup() {
		const box = $('fa-viewer-frame');
		box.addEventListener('scroll', () => {
			if (!keep.hold && viewer.mode !== 'md') {
				keep.place = keepAnchor();
			}
		}, { passive: true });
		if (!window.ResizeObserver) {
			return;
		}
		new ResizeObserver(() => {
			const w = box.clientWidth;
			if (!w || w === keep.w || $('fa-viewer').hidden) {
				keep.w = w;
				return;
			}
			const first = !keep.w;
			keep.w = w;
			if (first) {
				return;
			}
			clearTimeout(keep.hold);
			keep.hold = setTimeout(() => {
				keep.hold = 0;
			}, 600);
			if (viewer.mode === 'md') {
				// MiniMark: once the width has been still for a moment, back to the place it told last
				clearTimeout(keep.mmT);
				keep.mmT = setTimeout(() => {
					const fr = mmFrame();
					if (keep.mm && fr && fr.contentWindow) {
						fr.contentWindow.postMessage({ mmFundus: { setPos: keep.mm } }, location.origin);
					}
				}, 120);
				return;
			}
			keepPut();
			requestAnimationFrame(keepPut);   // once more when the pages have their new height
			setTimeout(keepPut, 250);
		}).observe(box);
	}
	/** MiniMark's place, asked shortly after the reader scrolled there (not while the width changes). */
	function keepMmAsk() {
		clearTimeout(keep.askT);
		keep.askT = setTimeout(() => {
			const fr = mmFrame();
			if (keep.hold || !fr || viewer.mode !== 'md') {
				return;
			}
			mmPosAsk(fr).then((pos) => {
				if (pos && !keep.hold) {
					keep.mm = pos;
				}
			});
		}, 250);
	}
	/*
	 * No page zoom by mouse or trackpad on a computer (1.2.3.39, Jo: the Magic Mouse zoomed the whole
	 * app deep in and it would not come back). Pinch (Safari: gesture events; Chrome/Edge/Firefox: a wheel
	 * with Ctrl) and Ctrl/Cmd + wheel are stopped for the page – heard last, on the window, so the PDF
	 * and picture viewers still zoom their own content first. The same for same-origin pages in the
	 * viewer (MiniMark, Nextcloud). iPhone/iPad keep their zoom (settings row, two fingers).
	 * Not stoppable from a page: Safari's smart zoom (a double tap with one finger on the Magic Mouse, with two on a trackpad). It enlarges what is drawn, and as
	 * every pinch was stopped there was no way back but ⌘0 (1.3.6.59, Jo). So while the page stands enlarged nobody in it gets the pinch, it is the browser's:
	 * from the beginning of a pinch to its end, also when it reaches the normal size on the way.
	 */
	function noPageZoom(w) {
		if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
			return;
		}
		if (!w || w.fxNoZoom) {
			return;
		}
		w.fxNoZoom = true;
		const large = () => !!window.visualViewport && window.visualViewport.scale > 1.01;
		let back = false;
		const leave = (e) => e.stopImmediatePropagation();   // heard first: neither stopped below nor taken by a picture or a PDF
		w.addEventListener('gesturestart', (e) => {
			back = large();
			if (back) {
				leave(e);
			}
		}, true);
		['gesturechange', 'gestureend'].forEach((n) => w.addEventListener(n, (e) => {
			if (back) {
				leave(e);
			}
		}, true));
		w.addEventListener('wheel', (e) => {
			if (e.ctrlKey && large()) {
				leave(e);
			}
		}, { capture: true, passive: true });
		['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => w.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
		w.addEventListener('wheel', (e) => {
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
			}
		}, { passive: false });
	}
	/** The zoom row in the account sheet (1.1.2.78): iPhone and iPad only – zoom.js does the work. */
	function zoomSetup() {
		const Z = window.FundusZoom;
		if (!Z || !Z.on) {
			return;
		}
		$('fa-zoomrow').hidden = false;
		const show = () => {
			const z = Z.get();
			$('fa-zoom-reset').textContent = Math.round(z * 100) + ' %';
			$('fa-zoom-out').disabled = z <= Z.steps[0];
			$('fa-zoom-in').disabled = z >= Z.steps[Z.steps.length - 1];
			$('fa-zoom-reset').setAttribute('aria-pressed', z === 1 ? 'true' : 'false');
		};
		const step = (d) => {
			const i = Z.steps.indexOf(Z.get());
			const n = Z.steps[Math.max(0, Math.min(Z.steps.length - 1, i + d))];
			Z.set(n);
			show();
		};
		$('fa-zoom-out').addEventListener('click', () => step(-1));
		$('fa-zoom-in').addEventListener('click', () => step(1));
		$('fa-zoom-reset').addEventListener('click', () => {
			Z.set(1);
			show();
		});
		show();
	}
	function splitRestore() {
		if (!isSplit() || (!$('fa-viewer').hidden && !viewer.leaving)) {
			return;
		}
		if (!sessionOk) {
			// not before the server has answered once: a file loaded straight while signed out brings up
			// the browser's own sign-in dialog (1.2.4.41)
			whenSignedIn(splitRestore);
			return;
		}
		// the entry marked in the list (gold frame) first – what you see is what opens on the right
		// (1.1.2.69, Jo: turned across again after closing upright, nothing opened)
		const mark = document.querySelector('#fa-results .fa-hit.fa-last');
		const li = mark ? mark.closest('li') : null;
		const h = li ? hitOfRow(li) : null;
		const mode = h ? openMode(h) : '';
		if (h && mode) {
			sizeLog('open marked');
			openViewer(h, mode, true);
			return;
		}
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_LAST) || 'null');
			if (j && j.h && j.mode) {
				sizeLog('open last');
				openViewer(j.h, j.mode, true);
				return;
			}
		} catch (e) {
			// nothing to open
		}
		sizeLog('nothing to open');
	}
	/** The hit shown in a row of the list. */
	function hitOfRow(li) {
		return (li && li.fxHit) || null;
	}
	/** The line between the columns: drag it; double tap / double click: as at first; to the edge: the list aside. */
	function splitBarSetup() {
		const bar = $('fa-split-bar');
		if (!bar) {
			return;
		}
		let id = null;
		let x0 = 0;
		let moved = false;
		let lastTap = 0;
		// The list aside: the tab at the edge is pulled inwards (1.2.3.8, Jo: pulling it did nothing of
		// ours – on the iPad the system's own "back" swipe from the screen's edge took over, went back
		// through the history and left a black screen). Pulled a little way: the list comes back, as
		// with the button. The touch is kept from the system.
		let maxId = null;
		let maxX0 = 0;
		bar.addEventListener('touchstart', (e) => {
			if (split.max) {
				e.preventDefault();
			}
		}, { passive: false });
		bar.addEventListener('pointerdown', (e) => {
			if (split.max && !(e.pointerType === 'mouse' && e.button !== 0)) {
				maxId = e.pointerId;
				maxX0 = e.clientX;
				try {
					bar.setPointerCapture(maxId);
				} catch (er) {
					// moves still come while on the tab
				}
				e.preventDefault();
				return;
			}
			if (split.max || (e.pointerType === 'mouse' && e.button !== 0)) {
				return;
			}
			id = e.pointerId;
			x0 = e.clientX;
			moved = false;
			try {
				bar.setPointerCapture(id);
			} catch (er) {
				// moves still come while on the line
			}
			bar.classList.add('fa-dragging');
			document.body.classList.add('fa-split-drag');
			e.preventDefault();
		});
		bar.addEventListener('pointermove', (e) => {
			if (e.pointerId === maxId) {
				if ((split.right ? maxX0 - e.clientX : e.clientX - maxX0) > 24) {
					maxId = null;
					bar.maxPulled = Date.now();   // the click that follows does not put it aside again
					splitMax(false);
				}
				return;
			}
			if (e.pointerId !== id) {
				return;
			}
			if (Math.abs(e.clientX - x0) > 4) {
				moved = true;
			}
			const w = window.innerWidth;
			const list = split.right ? w - e.clientX : e.clientX;
			split.edge = list < LIST_MIN - 100 && !$('fa-viewer').hidden;
			split.px = Math.min(Math.max(list, LIST_MIN), w - VIEW_MIN);
			splitLayout();
		});
		const end = (e) => {
			if (e.pointerId === maxId) {
				// a tap on the tab (the touch kept from the system brings no click): the list back too
				maxId = null;
				if (e.type === 'pointerup' && split.max) {
					bar.maxPulled = Date.now();
					splitMax(false);
				}
				return;
			}
			if (e.pointerId !== id) {
				return;
			}
			id = null;
			bar.classList.remove('fa-dragging');
			document.body.classList.remove('fa-split-drag');
			if (split.edge) {
				split.edge = false;
				splitMax(true);   // dragged to the edge: the list aside
			} else if (!moved) {
				const now = Date.now();
				if (now - lastTap < 350) {
					split.px = Math.round(window.innerWidth * split.frac);   // double tap: as at first (40 % of the window now)
					splitLayout();
					lastTap = 0;
				} else {
					lastTap = now;
				}
			}
			splitSave();
		};
		bar.addEventListener('pointerup', end);
		bar.addEventListener('pointercancel', end);
		// the list aside: a tap on the tab at the edge brings it back
		bar.addEventListener('click', () => {
			if (split.max && !(bar.maxPulled && Date.now() - bar.maxPulled < 600)) {
				splitMax(false);
			}
		});
	}

	function markLast(path) {
		if (!path) {
			return;
		}
		lastOpened = path;
		try {
			localStorage.setItem(LASTOPEN_KEY, path);
		} catch (e) {
			// kept for this session only
		}
		let follow = null;
		[...$('fa-results').children].forEach((li) => {
			const b = li.querySelector('.fa-hit');
			if (b) {
				b.classList.toggle('fa-last', li.dataset.path === path);
				if (li.dataset.path === path) {
					follow = li;
				}
			}
		});
		// two columns: the list follows the viewer (paging through pictures and music, the next after
		// deleting). 1.1.2.36 (Jo: paging in the player left the list behind on the iPad): the same way
		// the music bar brings its title into sight – below the head, gliding, after the page turn's
		// frame; scrollIntoView did not move the list on the iPad
		// one column: turned on in the viewer, the list behind it follows too, so closing shows that picture;
		// the same with the list aside (1.3.3.3)
		if (follow && (isSplit() || !$('fa-viewer').hidden)) {
			if (listCtl) {
				listCtl.unpark(follow);
			}
			requestAnimationFrame(() => {
				if (follow.isConnected) {
					window.FundusRows.show(follow, false, true);
				}
			});
		}
		// near the end of what is loaded, the next part comes ahead of time: the list behind the viewer (one
		// column, the viewer large) does not scroll and would not load by itself (1.3.3.3)
		if (follow) {
			const at = st.hitList.findIndex((x) => follow.fxHit && entryIs(x, follow.fxHit));
			const dir = at >= st.hitList.length - 8 ? 1 : (at < 8 ? -1 : 0);
			if (dir && partLeft(dir)) {
				listPart(dir);
			} else if (at < 8 && partLeft(-1)) {
				listPart(-1);
			}
		}
	}

	/**
	 * A document with unsaved changes is never replaced without asking (1.2.3.31, Jo: another entry
	 * picked in the list, by click or by ↑/↓, closed it without a word). Every way that opens another
	 * file comes through here: openHit (list, keys) and openViewer (links, favourites, restart …).
	 * true: go on; false: asked – "Close without saving" runs again() (then let through once).
	 */
	function leaveAsked(h, again) {
		if (Date.now() - (viewer.leaveOk || 0) < 3000 || $('fa-viewer').hidden || !viewerDirty() || (h && viewer.hit && viewer.hit.path === h.path)) {
			return true;
		}
		askOpen({
			onGo: () => {
				viewer.leaveOk = Date.now();   // answered: the way on (also when it waits for MiniMark) asks no more
				again();
			},
		});
		return false;
	}

