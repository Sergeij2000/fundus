//@@ app.js – keyboard: arrows over list and viewer, Esc
	/* ---------------------------------------------------------------- ↑/↓ where the pointer is (1.2.3.28) */
	const keyAt = { x: -1, y: -1, frame: null };   // the mouse pointer: where, and in which page of the viewer
	/*
	 * The keys – one register (1.3.3.5, after MiniMark's): every key of the app is entered here with a name, and
	 * one listener asks the entries in this order; the first that takes a key ends it. tools/code_check.js
	 * reports any other keydown listener on the document or window (kind "key"). By 1.3.3.4 there were four again.
	 *   frame: also while the keys are in a page inside the viewer (MiniMark, a mail);
	 *   first(e): asked on the way down, before what has the focus hears the key (a video, the browser's own).
	 */
	const KEYS = [
		{ name: 'save (⌘S)', run: keySave, first: () => true, only: true },
		{ name: 'play / pause (Space, media keys)', run: keyPlay, first: (e) => !!e.target && e.target.tagName === 'VIDEO' },
		{ name: 'before / after (← →, media keys)', run: keyPage, first: (e) => !!e.target && e.target.tagName === 'VIDEO', frame: true },
		{ name: 'list and document (↑ ↓)', run: keyArrows, frame: true },
		{ name: 'find (⌘F)', run: keyFind },
		{ name: 'close, one at a time (Esc)', run: keyEsc },
		{ name: 'open the marked entry (Enter)', run: keyList },
	];
	function keyRun(e, doc, down) {
		const k = KEYS.find((x) => (doc === document || x.frame) && (down ? !!x.first && x.first(e) : !x.only) && x.run(e, doc));
		if (k) {
			e.preventDefault();
			if (down || doc !== document) {
				e.stopPropagation();
			}
		}
	}
	function keysSetup() {
		document.addEventListener('keydown', (e) => keyRun(e, document, true), true);
		document.addEventListener('keydown', (e) => keyRun(e, document, false));
		quitProbe();
	}
	/*
	 * Measuring aid for cmd+Q (1.3.4.2, Jo, Safari web app on the Mac). It only watches: nothing is held back, no focus is moved.
	 *
	 * WHAT IS KNOWN. After gear → settings in Nextcloud → Nextcloud's menu → Fundus, cmd+Q does nothing until the search field
	 * is clicked. Measured in Chrome and WebKit here: the iframe that had the keyboard was removed with the viewer, and
	 * document.hasFocus() is false from then on. The same complaint in 1.2.6.14 (00-history.js), solved there by leaving the click alone.
	 * WHAT WAS TRIED AND TAKEN BACK. 1.3.4.1 handed the keyboard to an invisible element (1 px, opacity 0, tabindex -1) in
	 * place of every blur() and before anything closed. document.hasFocus() was true then – and on Jo's Mac cmd+Q did nothing
	 * AT ALL. So hasFocus() does not prove that cmd+Q works, no test here can, and Fundus itself holds the key back nowhere
	 * (measured). Do not build that again without a log from the Mac that names the cause.
	 * WHAT TO READ in the size log ("Messzeilen"; it outlives the app, "the run before"):
	 *   "cmd down …"   the page heard the cmd key; "cmd+Q heard …" the Q as well: the page had the keyboard, macOS did not act
	 *   "cmd down" without Q: macOS took the key; nothing at all: the page did not have the keyboard
	 *   each with who has the focus and the last moves of it, newest first.
	 */
	const focusTrail = [];
	const focusName = (el) => (el && el.tagName ? el.tagName.toLowerCase() + (el.id ? '#' + el.id : (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '')) : 'nobody');
	function quitHeard(e, where) {
		const q = e.metaKey && String(e.key).toLowerCase() === 'q';
		if (e.repeat || !(q || e.key === 'Meta')) {
			return;
		}
		sizeLog((q ? 'cmd+Q heard' : 'cmd down') + ' in ' + where + ', focus ' + focusName(document.activeElement) + ' ' + document.hasFocus()
			+ (e.defaultPrevented ? ', HELD BACK' : '') + '; ' + focusTrail.map((x) => x.what + ' -' + Math.round((performance.now() - x.t) / 100) / 10 + 's').join(', '));
		sizeLogKeep(true);   // the app may be gone the next moment
	}
	function quitProbe() {
		if (splitTouch()) {
			return;
		}
		const move = (what) => {
			focusTrail.unshift({ what, t: performance.now() });
			focusTrail.length = Math.min(focusTrail.length, 6);
		};
		document.addEventListener('focusin', (e) => move('to ' + focusName(e.target)), true);
		document.addEventListener('focusout', (e) => move('from ' + focusName(e.target)), true);
		window.addEventListener('focus', () => move('window on'));
		window.addEventListener('blur', () => move('window off'));
		window.addEventListener('keydown', (e) => quitHeard(e, 'Fundus'));
	}
	/** A page inside the viewer hears its keys itself: the entries marked "frame" are asked first there. */
	function keysFrame(w) {
		w.addEventListener('keydown', (e) => keyRun(e, w.document, false), true);
		w.addEventListener('keydown', (e) => quitHeard(e, 'the page inside'), true);   // measuring aid, see quitProbe
	}
	/** ⌘S / Ctrl+S while a MiniMark document is open (1.1.2.76, Jo): saved by MiniMark – the browser's own
	 *  "save page" never opens. Inside MiniMark's frame the keys go to MiniMark anyway. */
	function keySave(e) {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 's') {
			return false;
		}
		const fr = viewer.mode === 'md' && !$('fa-viewer').hidden ? mmFrame() : null;
		if (!fr) {
			return false;
		}
		fr.contentWindow.postMessage({ mmFundus: { save: true } }, location.origin);
		return true;
	}
	/** The hit of the row marked in the list; null: none. */
	function entryLast() {
		const li = lastOpened ? [...$('fa-results').children].find((x) => x.dataset.path === lastOpened) : null;
		return li ? hitOfRow(li) : null;
	}
	/** ↑/↓ in the list with one column: the mark goes on, Enter opens (the file would lie over the list). */
	async function entryMark(dir) {
		const cur = entryLast();
		const all = entryList(true);
		const t = cur ? entryNear(cur, dir, { any: true }) || await entryFind(cur, dir, { any: true }) : all[dir > 0 ? 0 : all.length - 1];
		const li = rowOf(t);
		if (!li || !li.dataset.path || !$('fa-viewer').hidden) {
			return;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		const a = document.activeElement;
		markLast(li.dataset.path);
		window.FundusRows.show(li, li === $('fa-results').firstElementChild && !partLeft(-1));
		if (a && a.closest && a.closest('#fa-results')) {
			li.querySelector('.fa-hit').focus({ preventScroll: true });   // Enter opens the marked row
		}
	}
	/** ↑/↓: over the viewer – or with nothing else in sight – what it shows scrolls; in the list the entry
	 *  before / after (two columns: opened, one: marked). A field, a dialog or a video keep their keys. */
	function keyArrows(e, doc) {
		const dir = e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0);
		if (!dir || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing) {
			return false;
		}
		if (document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		const inViewer = !listInView() || (shown('fa-viewer') && split.keys === 'viewer');
		const a = doc.activeElement;
		// the viewer's find field gets the cursor by itself when a document opens from a search: while its
		// list of words is closed, ↑/↓ follow the pointer as everywhere (1.2.3.33, Jo: ↓ opened that list,
		// a PDF did not scroll)
		const listShut = (inp) => {
			const box = inp.parentElement && inp.parentElement.querySelector('.fhist');   // MiniMark's list of words
			return !box || box.hidden;
		};
		const findIdle = (a === $('fa-find-q') && !(findHist && findHist.isOpen()))
			|| (doc !== document && !!a && a.id === 'q' && !!a.closest('#findbar') && listShut(a));   // MiniMark's find field
		const typing = !findIdle && !!(a && (/^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(a.tagName) || a.isContentEditable));
		// a field of the app itself (search, tags) keeps its keys; text in the viewer (MiniMark) only while
		// the pointer is over it – then the caret moves as in any text
		if (typing && (doc === document || inViewer)) {
			return false;
		}
		if (inViewer) {
			return keyScroll(dir, e.repeat);
		}
		if (!entryList(true).length) {
			return false;
		}
		if (!isSplit()) {
			entryMark(dir);
		} else if (entryLast() || shown('fa-viewer')) {
			entryGo(dir, { list: true });
		} else if (entryList().length) {
			openHit(entryList()[0]);
		}
		return true;
	}
	/** Scrolls what lies under the pointer in the viewer one step, as the arrow keys do there. */
	function keyScroll(dir, repeat) {
		const frame = $('fa-viewer-frame');
		let doc = document;
		let el = null;
		if (keyAt.frame && frame.contains(keyAt.frame)) {
			try {
				doc = keyAt.frame.contentWindow.document;
				el = doc.elementFromPoint(keyAt.x, keyAt.y);
			} catch (err) {
				doc = null;
			}
		} else if (keyAt.x >= 0) {
			el = document.elementFromPoint(keyAt.x, keyAt.y);
			if (el instanceof HTMLIFrameElement && frame.contains(el)) {
				try {
					doc = el.contentWindow.document;
					const r = el.getBoundingClientRect();
					el = doc.elementFromPoint(r.width / 2, r.height / 2);
				} catch (err) {
					el.focus();   // another site's page: it takes the keys from now on
					return true;
				}
			}
		}
		if (!doc) {
			return false;
		}
		const view = doc.defaultView;
		const canScroll = (x) => {
			if (x === doc.scrollingElement || x === doc.body) {
				return doc.scrollingElement.scrollHeight > doc.scrollingElement.clientHeight + 1;
			}
			const oy = view.getComputedStyle(x).overflowY;
			return (oy === 'auto' || oy === 'scroll' || oy === 'overlay') && x.scrollHeight > x.clientHeight + 1;
		};
		let box = el;
		while (box && box.nodeType === 1 && !canScroll(box)) {
			box = box.parentElement;
		}
		if (!box && doc === document) {
			// the pointer on a part of the viewer that does not scroll (its bar): what the viewer shows
			box = [frame, ...frame.querySelectorAll('*')].find((x) => x.clientHeight > 80 && canScroll(x)) || null;
		}
		if (!box && doc !== document && canScroll(doc.scrollingElement)) {
			box = doc.scrollingElement;
		}
		if (!box) {
			return false;
		}
		if (box === doc.body) {
			box = doc.scrollingElement;
		}
		box.scrollBy({ top: dir * 40, behavior: repeat ? 'auto' : 'smooth' });
		return true;
	}
	/** The pointer back over the list: another site's page in the viewer gives the keys back (they
	 *  cannot be heard inside it). */
	function keysOutOfFrame() {
		const a = document.activeElement;
		if (!(a instanceof HTMLIFrameElement) || !$('fa-viewer').contains(a)) {
			return;
		}
		try {
			if (a.contentWindow.document) {
				return;   // a page of this server: its keys are heard there
			}
		} catch (err) {
			a.blur();
		}
	}

	/* ---------------------------------------------------------------- keyboard (1.1.0.42) */
	const SHEETS = ['fa-ask', 'fa-collect', 'fa-folders', 'fa-filter', 'fa-acct', 'fa-bm', 'fa-lic', 'fa-share'];
	const shown = (id) => !!$(id) && !$(id).hidden;
	/** ⌘F / Ctrl+F: Fundus' find bar in a PDF or text file (not the browser's, which cannot look
	 *  into a PDF's pages, 1.1.0.34); in the list the search field. A dialog open: the browser's. */
	function keyFind(e) {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'f'
			|| document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		if (shown('fa-viewer')) {
			if (!findCan()) {
				return false;
			}
			pdfFindToggle(true);
			return true;
		}
		barFocus($('fa-q'));
		$('fa-q').select();
		return true;
	}
	/** Esc: what lies on top closes first – a dialog, the photo details, the find bar, the viewer,
	 *  then the sheets. */
	function keyEsc(e) {
		if (volPop && e.key === 'Escape') {
			volClose();   // the volume first
			return true;
		}
		if (e.key !== 'Escape') {
			return false;
		}
		if (shown('fa-ask')) {
			closeSheet('fa-ask');
		} else if (shown('fa-folders') && fold.onTake) {
			const done = fold.onTake;   // the folder picker over the collect sheet: it first
			fold.onTake = null;
			closeSheet('fa-folders');
			done(null);
		} else if (shown('fa-collect')) {
			if (!collect) {
				closeSheet('fa-collect');
			} else if (!collect.escape()) {
				collect.close();   // a note with text asks first
			}
		} else if (isSplit() && ['fa-folders', 'fa-filter', 'fa-acct'].some(shown)) {
			closeSheet(['fa-folders', 'fa-filter', 'fa-acct'].find(shown));   // two columns: the list's sheet first
		} else if (!viewerEsc()) {
			const id = ['fa-lic', 'fa-folders', 'fa-filter', 'fa-acct', 'fa-bm', 'fa-share'].find(shown);   // the top one first
			if (id) {
				closeSheet(id);
			}
		}
		return false;   // as before: the browser may still do its own (leaving full screen …)
	}
	/** Esc for the viewer, wherever the key was heard (also inside MiniMark and the 360° viewer; 1.3.3.5). */
	function viewerEsc() {
		if (!shown('fa-viewer')) {
			return false;
		}
		if (exif.open) {
			exifToggle(false);   // the photo details first, the viewer with the next Esc
		} else if (pdfQ.open) {
			pdfFindToggle(false);   // the find field first, the file with the next Esc
		} else if (viewer.prev.length || !isSplit()) {
			closeViewer();   // two columns: only back to the file it came from (1.1.2.48)
		} else if (!listInView()) {
			listShow();   // the list put aside comes back; beside it nothing is closed
		} else {
			return false;
		}
		return true;
	}
	/** ←/→ in the viewer: the entry before/after, whatever is shown – also in a video clicked into (1.1.0.61;
	 *  before, the arrows sought in it there). */
	function keyPage(e, doc = document) {
		const media = e.key === 'MediaTrackNext' || e.key === 'MediaTrackPrevious';
		if (media) {
			return e.key === 'MediaTrackPrevious' ? vidPrev() : mediaNext();
		}
		if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing
			|| !shown('fa-viewer') || pdfZoomed() || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		const a = doc.activeElement;
		// MiniMark: while reading; written in, the arrows move the caret. Office, web pages, the 360° viewer keep theirs
		const read = doc !== document && viewer.mode === 'md' && !$('fa-viewer-edit').classList.contains('fa-editing');
		// a program file is shown in a text field – while only read it takes no keys (1.3.3.15, Jo: pages as a note does)
		if (a && ((/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(read && a.id === 'source')) || a.getAttribute('role') === 'slider')) {
			return false;
		}
		if (doc !== document && viewer.mode !== 'mail' && !read) {
			return false;
		}
		if (doc === document && a && a.isContentEditable) {
			return false;
		}
		entryGo(e.key === 'ArrowLeft' ? -1 : 1);
		return true;
	}
	/** m:ss or h:mm:ss */
	function clock(sec) {
		if (!isFinite(sec) || sec < 0) {
			return '0:00';
		}
		sec = Math.floor(sec);
		const h = Math.floor(sec / 3600);
		const m = Math.floor((sec % 3600) / 60);
		const s = String(sec % 60).padStart(2, '0');
		return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s;
	}
	/**
	 * Fundus' player for music (1.1.0.69; look of 1.1.0.70, Jo's choice "4"): a free bar with what is
	 * loaded (light), what has played (gold) and the position as a dot that is always there – tap or
	 * drag it –, the time played and left below, then ⏮ play/pause ⏭ and sound on/off. All through the
	 * one way of the viewer: play/pause as Space and the media keys (vidPlay), ⏮ ⏭ as the media keys
	 * (vidPrev: first to the start; mediaNext).
	 */
	function playerBar(m) {
		const el = (tag, cls) => {
			const x = document.createElement(tag);
			x.className = cls;
			return x;
		};
		const bar = el('div', 'fa-player');
		const ico = (name) => '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">' + {
			play: '<path fill="currentColor" d="M8 5v14l11-7z"/>',
			pause: '<path fill="currentColor" d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>',
			prev: '<path fill="currentColor" d="M6 5h2.2v14H6zM19 5v14L9.2 12z"/>',
			next: '<path fill="currentColor" d="M15.8 5H18v14h-2.2zM5 5l9.8 7L5 19z"/>',
			on: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
			off: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
		}[name] + '</svg>';
		const track = el('div', 'fa-player-track');
		track.setAttribute('role', 'slider');
		track.setAttribute('aria-label', tr('Position'));
		const buf = el('div', 'fa-player-buf');
		const done = el('div', 'fa-player-done');
		const dot = el('div', 'fa-player-dot');
		track.append(buf, done, dot);
		const times = el('div', 'fa-player-times');
		const tNow = el('span', '');
		const tLeft = el('span', '');
		times.append(tNow, tLeft);
		const btn = (cls, label, html, fn) => {
			const b = el('button', 'fa-player-btn ' + cls);
			b.type = 'button';
			if (label) {
				b.setAttribute('aria-label', tr(label));
			}
			if (html) {
				b.innerHTML = html;
			}
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				fn();
			});
			return b;
		};
		const play = btn('fa-player-play', '', '', () => {
			if (!vidPlay()) {
				const pr = m.paused ? m.play() : (m.pause(), null);
				if (pr && pr.catch) {
					pr.catch(() => {});
				}
			}
		});
		const prev = btn('', 'Previous file', ico('prev'), () => vidPrev());
		const next = btn('', 'Next file', ico('next'), () => mediaNext());
		// 15 s back / on (1.1.0.83, Jo's "B"): a circle arrow with 15 in it; never past the start or the end
		// as Apple's (1.1.0.84, Jo): an almost closed circle, a filled arrow head at the top, 15 bold inside
		const jumpIco = (fwd) => '<svg width="32" height="32" viewBox="0 0 28 28" aria-hidden="true">'
			+ '<g' + (fwd ? ' transform="matrix(-1 0 0 1 28 0)"' : '') + '>'
			+ '<path d="M14.6 4.05A10 10 0 1 1 8.6 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
			+ '<path d="M10.6 4.05 15 1.3v5.5z" fill="currentColor"/></g>'
			// in the middle of the circle (14/14) – 1.1.0.88: the baseline guess sat low on the iPhone
			+ '<text x="14" y="14.7" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="currentColor" font-family="system-ui, -apple-system, sans-serif">15</text></svg>';
		const jump = (sec) => {
			const d = m.duration;
			m.currentTime = Math.max(0, Math.min(isFinite(d) && d > 0 ? d - 0.25 : m.currentTime + sec, m.currentTime + sec));
		};
		const back15 = btn('fa-player-jump', '15 seconds back', jumpIco(false), () => jump(-15));
		const fwd15 = btn('fa-player-jump', '15 seconds on', jumpIco(true), () => jump(15));
		// volume (1.1.1.9): a slider pill opens above it; where a page cannot set the volume (iPhone,
		// iPad) it only mutes
		const vol = btn('fa-player-vol', '', '', () => {
			if (volSettable) {
				volOpen(vol);
			} else {
				m.muted = !m.muted;
			}
		});
		// repeat: off → the list → this title → off (1.1.0.70)
		const rep = btn('fa-player-rep', '', '', () => {
			repeatNext();
			drawRep();
		});
		const drawRep = () => {
			const r = repeatMode();
			rep.dataset.mode = r;
			// Jo's choice "B": off grey, on gold with a dot below; one title: with a 1 in it
			rep.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
				+ (r === 'shuffle'
					? '<path d="M3 7h3.5c2 0 3.2.9 4.3 2.6l2.4 4.8c1.1 1.7 2.3 2.6 4.3 2.6H21M18 14l3 3-3 3M3 17h3.5c1.4 0 2.4-.5 3.2-1.3M14 8.3c.8-.8 1.8-1.3 3.2-1.3H21M18 4l3 3-3 3"/>'
					: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>')
				+ (r === 'one' ? '<path d="M11.2 10.2l1.3-1v6" stroke-width="1.6"/>' : '') + '</svg>'
				+ '<span class="fa-player-repdot" aria-hidden="true"></span>';
			const label = { off: 'Repeat: off', all: 'Repeat: the list', one: 'Repeat: this title', shuffle: 'Shuffle' }[r];
			rep.setAttribute('aria-label', tr(label));
			rep.title = tr(label);
			rep.dataset.tip = tr(label);   // the tip shown on hover follows at once
		};
		drawRep();
		// Jo's "B" (1.1.0.83): the five big ones in a row, volume and repeat below at the sides
		const row = el('div', 'fa-player-row');
		row.append(prev, back15, play, fwd15, next);
		// below play/pause a pill with a little spectrum (Jo's "A", 1.1.0.84): it moves while playing
		const pill = el('div', 'fa-player-eq');
		pill.setAttribute('aria-hidden', 'true');
		for (let i = 0; i < 7; i++) {
			pill.appendChild(el('span', ''));
		}
		// favourites only (1.1.1.2): between the pill and repeat; grey when the list has none
		const fav = btn('fa-player-fav', 'Favourites only', '', () => {
			if (fav.disabled) {
				return;
			}
			try {
				localStorage.setItem(FAVONLY_KEY, favOnly() ? '0' : '1');
			} catch (e) {
				// stays as it is
			}
			favDraw();
		});
		fav.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.3 6-.9z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
			+ '<span class="fa-player-repdot" aria-hidden="true"></span>';
		const sub = el('div', 'fa-player-sub');
		sub.append(vol, pill, fav, rep);
		favDraw(fav);
		bar.append(track, times, row, sub);

		let drag = null;   // the position while the dot is dragged
		const draw = () => {
			const d = m.duration;
			const t = drag !== null ? drag : m.currentTime;
			const known = isFinite(d) && d > 0;
			const pct = known ? Math.min(100, (t / d) * 100) : 0;
			done.style.width = pct + '%';
			dot.style.left = pct + '%';
			let b = 0;
			try {
				for (let i = 0; i < m.buffered.length; i++) {
					if (m.buffered.start(i) <= m.currentTime + 0.5) {
						b = Math.max(b, m.buffered.end(i));
					}
				}
			} catch (e) {
				b = 0;
			}
			buf.style.width = (known ? Math.min(100, (b / d) * 100) : 0) + '%';
			tNow.textContent = clock(t);
			tLeft.textContent = known ? '−' + clock(d - t) : '';
			track.setAttribute('aria-valuenow', String(Math.round(t)));
			const paused = m.paused || m.ended;
			pill.classList.toggle('fa-player-eq-on', !paused);
			if (play.dataset.state !== String(paused)) {
				play.dataset.state = String(paused);
				play.innerHTML = ico(paused ? 'play' : 'pause');
				play.setAttribute('aria-label', tr(paused ? 'Play' : 'Pause'));
			}
			const muted = m.muted || m.volume === 0;
			if (vol.dataset.state !== String(muted)) {
				vol.dataset.state = String(muted);
				vol.innerHTML = ico(muted ? 'off' : 'on');
				vol.setAttribute('aria-label', tr(volSettable ? 'Volume' : (muted ? 'Sound on' : 'Sound off')));
			}
		};
		// smooth while playing (timeupdate comes only four times a second)
		let raf = 0;
		let lastTick = 0;
		const tick = () => {
			lastTick = performance.now();
			draw();
			raf = !m.paused && bar.isConnected ? requestAnimationFrame(tick) : 0;
		};
		/*
		 * The frame loop back after the page was out of sight (1.1.1.80, Jo: the player ran as in slow
		 * motion after it had lain in the background – on the desktop and on Android). The
		 * browser had dropped the waiting frame; the loop counted as running and was never asked for
		 * again, so only the four time updates a second moved the bars. Now: no frame for a while
		 * while playing and in sight → the loop starts afresh.
		 */
		const revive = () => {
			if (!m.paused && bar.isConnected && !document.hidden && performance.now() - lastTick > 300) {
				if (raf) {
					cancelAnimationFrame(raf);
				}
				raf = requestAnimationFrame(tick);
			}
		};
		// the player of the music may outlive this bar (1.1.0.75): when the page goes, the bar lets go of
		// it (1.1.2.21 – before it waited for the music's next event after that, and a paused title opened
		// again and again gathered listeners that each kept a whole old page)
		const ac = new AbortController();
		viewerOnGone(() => {
			ac.abort();
			if (raf) {
				cancelAnimationFrame(raf);
				raf = 0;
			}
		});
		const on = (ev, fn) => {
			m.addEventListener(ev, () => {
				if (bar.isConnected) {
					fn();
				}
			}, { signal: ac.signal });
		};
		['loadedmetadata', 'durationchange', 'progress', 'pause', 'ended', 'volumechange', 'seeked'].forEach((ev) => on(ev, draw));
		on('timeupdate', () => {
			draw();
			revive();
		});
		document.addEventListener('visibilitychange', revive, { signal: ac.signal });
		on('play', () => {
			if (!raf) {
				raf = requestAnimationFrame(tick);
			}
		});
		// tap or drag on the bar: to that place (released: the music goes on from there)
		const at = (x) => {
			const r = track.getBoundingClientRect();
			const d = m.duration;
			return isFinite(d) && d > 0 ? Math.max(0, Math.min(1, (x - r.left) / r.width)) * d : 0;
		};
		track.addEventListener('pointerdown', (e) => {
			e.stopPropagation();
			track.setPointerCapture(e.pointerId);
			drag = at(e.clientX);
			bar.classList.add('fa-player-drag');
			draw();
		});
		track.addEventListener('pointermove', (e) => {
			if (drag !== null) {
				drag = at(e.clientX);
				draw();
			}
		});
		const end = () => {
			if (drag === null) {
				return;
			}
			try {
				m.currentTime = drag;
			} catch (err) {
				// not seekable yet
			}
			drag = null;
			bar.classList.remove('fa-player-drag');
			draw();
		};
		track.addEventListener('pointerup', end);
		track.addEventListener('pointercancel', end);
		draw();
		return bar;
	}

