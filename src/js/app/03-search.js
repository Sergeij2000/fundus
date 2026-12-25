//@@ app.js – searching: marked words, scheduling, timing, results, empty list
	/** Regex for the searched words (and longer forms, phrases across spaces); null if none. */
	function markRegex(marks) {
		return window.FundusMarks.regex(marks);   // the rules shared with the desktop page (js/collect.js)
	}

	/**
	 * Marks the searched words (and longer forms) without innerHTML – same rules as the desktop
	 * page. Returns the <mark> elements (the text viewer jumps between them).
	 */
	/**
	 * A mail with attachments (1.1.2.14): a framed paper clip at the end of its line in the list – the
	 * same frame and place as "OCR" of a recognised PDF (1.1.2.14, Jo).
	 */
	function mailClip(meta, h) {
		if (h.mail && h.mail.att && window.FundusMail && window.FundusMail.icon) {
			if (meta.textContent !== '') {
				meta.appendChild(document.createTextNode(' · '));
			}
			const o = document.createElement('span');
			o.className = 'fx-ocr fx-att';
			o.title = tr('Has attachments');
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge fx-att-badge';
			b.setAttribute('role', 'img');
			b.setAttribute('aria-label', o.title);
			b.appendChild(window.FundusMail.icon('clip', 12));
			o.appendChild(b);
			meta.appendChild(o);
		}
	}

	function highlightInto(node, text, marks) {
		return window.FundusMarks.into(node, text, marks || st.marks);
	}

	// ------------------------------------------------------------ screens

	function showLogin(expired) {
		authLog('sign-in screen' + (expired ? ' (expired)' : ''));
		bootDone();
		$('fa-main').hidden = true;
		$('fa-viewer').hidden = true;
		$('fa-filter').hidden = true;
		$('fa-acct').hidden = true;
		sheetButton('fa-filter', false);
		sheetButton('fa-acct', false);
		$('fa-login-expired').hidden = !expired;
		$('fa-login').hidden = false;
		// the two-column parts (right side, the bar, …) stay away from the sign-in screen (1.1.5.3, Jo)
		document.body.classList.add('fa-signin');
	}

	function signedOut(e) {
		if (e instanceof SignedOut) {
			showLogin(true);
			return true;
		}
		return false;
	}

	// ------------------------------------------------------------- search

	let timer = null;
	function scheduleSearch() {
		clearTimeout(timer);
		timer = setTimeout(() => search(false), 250);
	}

	/** What the list shows, to tell whether a fresh answer differs from it (not the server's timings). */
	const listSig = (d) => JSON.stringify([d.total, !!d.more, d.typeCounts || null, d.hits]);

	/**
	 * quiet: a refresh because something changed somewhere on the server (any file, any user,
	 * the indexer). Asked without any busy sign; the list is only rebuilt when what it shows
	 * really changed – otherwise nothing on screen moves (iPhone: the list flickered several times
	 * on return from a clip, 1.0.4.3).
	 */
	/*
	 * After collecting (1.1.0.33): the list at once, and – until the new entry is in it – quietly
	 * again after 2, 4, 7, 12 and 20 s. The server reads the new file right after its answer; a
	 * document (PDF, Word) takes a few seconds, and before it seemed as if collecting had failed.
	 */
	function afterCollect(r) {
		search(false);
		const path = r && r.path;
		if (!path) {
			return;
		}
		const delays = [2000, 4000, 7000, 12000, 20000];
		const shown = () => Array.prototype.some.call(document.querySelectorAll('li[data-path]'), (li) => li.dataset.path === path);
		const step = (i) => {
			if (i < delays.length) {
				setTimeout(() => {
					if (!shown()) {
						search(false, true);
						step(i + 1);
					}
				}, delays[i]);
			}
		};
		step(0);
	}

	/*
	 * More rows (below, above) never cancel a new list on its way (1.1.1.8): a jump in the A–Z bar
	 * asks for a new window; a part above the old window asked meanwhile took its place, and the
	 * jump landed in the old window (Jo: "first the U albums, then M").
	 */
	async function search(append, quiet) {
		if (append && st.fresh) {
			return;
		}
		if (!append) {
			readOut.clear();   // a new list from the server: read mails are not in it anyway
		}
		const mine = !append ? (st.fresh = (st.fresh || 0) + 1) : 0;
		try {
			await searchRun(append, quiet);
		} finally {
			if (mine && st.fresh === mine) {
				st.fresh = 0;
			}
		}
	}
	/*
	 * More of the list, below (dir > 0) or above what is loaded – the one door for the list itself, the
	 * viewer turning pages and ↑/↓ (1.3.3.3). Whoever asks while a part is on its way waits for that one.
	 */
	function partLeft(dir) {
		return st.shownKey === lastKey() && (partIn(dir) || partMore(dir));
	}
	const partIn = (dir) => (dir > 0 ? st.offset < st.total : st.base > 0);
	const partMore = (dir) => (!!st.partOf || (dir > 0 && st.more)) && !st.nearEnd[dir];
	/*
	 * The server gives the first 2 000 entries of a long list, or the part around one of them (listFollow). Scrolled to
	 * its end, the last (or first) row loaded is the cursor (1.3.3.11, Jo): the list goes on from there – before, it
	 * simply ended. Above, a part meets the start of the list by itself: the server then answers with places in the
	 * whole list.
	 */
	async function nearShift(dir) {
		const e = st.hitList[dir > 0 ? st.hitList.length - 1 : 0];
		const seq = st.seq;
		if (!e || !e.fileId) {
			st.nearEnd[dir] = true;
			return;
		}
		let d;
		try {
			d = await listAround(e);
		} catch (x) {
			st.failed = true;   // no answer: the list offers "Try again"
			return;
		}
		const i = d.hits.findIndex((x) => entryKey(x) === entryKey(e));
		if (seq !== st.seq) {
			return;
		}
		if (i < 0) {
			st.nearEnd[dir] = true;
			return;
		}
		const at = d.offset + i;
		const n = st.hitList.length;
		// (rows loaded before the new part's first entry: below 0 – the open photo's row and all up to it are kept)
		st.base = dir > 0 ? at + 1 - n : at;
		st.offset = st.base + n;
		Object.assign(st, { near: d.near || 0, partOf: d.partOf || 0, total: d.total, more: !!d.more, failed: false });
		st.nearEnd[dir] = !partIn(dir);
	}
	/** The list's question asked for the place of one entry: 21 rows with it among them, when the list has it. */
	async function listAround(h) {
		const qs = new URLSearchParams(st.lastQs);
		qs.set('offset', '0');
		qs.set('limit', '21');   // the answer starts at most 20 entries before it
		qs.set('at', entryKey(h));
		qs.set('near', String(h.fileId));   // beyond the end of a cut off list: the part around it
		const d = await api('/api/search?' + qs.toString());
		d.hits = d.hits || [];
		return d;
	}
	async function partLoad(dir) {
		if (!partIn(dir) && partMore(dir)) {
			await nearShift(dir);
		}
		if (partIn(dir)) {
			await search(dir > 0 ? true : 'top');
		}
	}
	function listPart(dir) {
		if (!listPart.run) {
			listPart.run = partLoad(dir).finally(() => {
				listPart.run = null;
			});
		}
		return listPart.run;
	}
	/** An entry of the list by what it is: an album or a file (1.1.1.11). */
	function entryKey(h) {
		return h.type === 'album' && h.album ? 'a:' + h.album.key : 'f:' + h.fileId;
	}
	async function searchRun(append, quiet) {
		if (quiet && (append || st.searching)) {
			return;   // a search of the reader's own is running: its answer is fresh anyway
		}
		/*
		 * A quiet refresh (a change on the server, a switch saved, Back) asks for what is shown – the
		 * same window, as many rows as are loaded (up to 100) – so the list stays where it is (1.1.1.54,
		 * Jo: it jumped to the top when more than the first part was loaded). The one way for all.
		 */
		let qLim = 0;
		let qPos = null;
		// a list shown around an entry and scrolled on over the end of that part: asked for anew around the row in
		// sight (as with the emptied search field below)
		const over = quiet && !append && st.shownKey === lastKey() && st.partOf && (st.base < 0 || st.offset > st.total);
		if (quiet && !append && !over && st.shownKey === lastKey() && st.offset > st.base) {
			qPos = listPos();
			const start = st.offset - st.base <= 100 ? st.base : Math.max(st.base, (qPos ? qPos.idx : st.base) - 30);
			qLim = Math.min(100, Math.max(st.limit, st.offset - start));
			st.startAt = start;
		}
		// what the window held before: a quiet refresh that changes nothing must leave it so (1.1.2.40, Jo:
		// with OCR running the list jumped back to its top – the second refresh then asked from the start)
		const offBefore = st.offset;
		if (!append) {
			st.offset = st.startAt;   // a window further down the list (A–Z bar, Back; 1.1.1.6)
			st.startAt = 0;
		}
		// a long list, shown around one entry (listFollow, 1.3.3.11): more of it, a quiet refresh and a jump in it
		// (winAt) stay there; any new search begins at the list's start again
		const near = append || quiet ? (st.shownKey === lastKey() ? st.near : 0) : st.nearNext;
		if (!append && !quiet) {
			st.nearNext = 0;
		}
		// the part above the window (1.1.1.6): up to WIN_PART entries before its first row
		const top = append === 'top';
		const from = top ? Math.max(0, st.base - WIN_PART) : st.offset;
		if (top && from >= st.base) {
			return;
		}
		// the search field emptied in a list with the A–Z bar (1.1.1.11, Jo): the full list comes back at
		// the entry that is at the top now, not at its beginning
		let keep = null;
		if (over || (!append && !quiet && f.q === '' && st.shownQ && afield() && !album() && st.shownKey !== lastKey() && from === 0)) {
			const a = winAnchor($('fa-results'));
			const h = a ? st.hitList[[...$('fa-results').children].indexOf(a.li)] : null;
			const head = document.querySelector('.fa-head');
			if (h) {
				keep = { key: entryKey(h), id: over ? h.fileId : 0, dy: a.top - (head ? head.getBoundingClientRect().bottom : 0) };
			}
		}
		const seq = ++st.seq;
		// A newer search replaces the one still running (nothing queues up behind slow answers).
		if (!append && st.ctrl) {
			st.ctrl.abort();
		}
		const ctrl = st.ctrl = (window.AbortController ? new AbortController() : null);
		if (!quiet) {
			setSearching(true, append);
			if (!append) {
				renderChips();   // the chosen filters show at once, not only when the answer is there
			}
		}
		const qs = new URLSearchParams({
			q: f.q, type: f.type, folder: f.folder, tag: '', from: spanRange().from, to: spanRange().to, sort: sortNow(), afield: afield(), album: album(), fav: favMode(),
			offset: String(from), limit: String(top ? st.base - from : (keep ? 80 : (qLim || st.limit))), at: keep ? keep.key : '',
			near: keep && keep.id ? String(keep.id) : (near ? String(near) : ''),
			// No search term in a folder: show what is in it (like a file browser), not its whole tree.
			children: f.q === '' && f.folder !== '' ? '1' : '',
		});
		// the node of the browsing view (1.2.7.12): its documents, or searched in it
		const ap = abl() ? abl().params(f.q) : {};
		Object.keys(ap).forEach((k) => qs.set(k, ap[k]));
		if (!append && st.abl) {
			st.abl.redraw();   // its cards only without a search term
		}
		if (!append) {
			const lq = new URLSearchParams(qs);
			lq.delete('at');   // (only for this answer's start)
			lq.set('limit', String(st.limit));
			st.lastQs = lq.toString();   // the list's question: background music fetches more of it (1.1.0.75)
		}
		let data;
		const tm = {};
		try {
			data = await api('/api/search?' + qs.toString(), ctrl ? ctrl.signal : undefined, tm);
		} catch (e) {
			if (seq !== st.seq || (ctrl && ctrl.signal.aborted)) {
				return;   // a newer search took over
			}
			setSearching(false);
			if (quiet) {
				st.offset = offBefore;
				return;   // only a look whether something changed: the next change or return asks again
			}
			if (signedOut(e)) {
				return;
			}
			if (e instanceof Busy && st.retries < 12) {
				// Server busy (e.g. being updated): say so and try again by itself.
				st.retries++;
				bootDone();
				if (!append && st.shownKey !== lastKey()) {
					renderEmpty(tr('The server is busy for a moment – trying again …'));
				}
				clearTimeout(st.retryTimer);
				st.retryTimer = setTimeout(() => {
					if (seq === st.seq) {
						search(append);
					}
				}, Math.min(15000, 1000 * 2 ** Math.min(st.retries, 4)));
				return;
			}
			st.failed = true;
			bootDone();
			if (st.shownKey === lastKey()) {
				toast(tr('Search failed. Please try again.'));   // keep what is on screen
			} else {
				renderEmpty(tr('Search failed. Please try again.'));
			}
			return;
		}
		if (!append && st.abl) {
			await st.abl.ready();   // a binder's tabs and its documents together (1.3.2.3)
		}
		if (seq !== st.seq) {
			return;   // a newer search is under way
		}
		// what it says of the favourites goes into the store – where it is not older than what is known
		window.FundusFav.learn(data, album());
		st.retries = 0;
		st.failed = false;
		bootDone();
		setSearching(false);
		swAfterSignIn();
		if (!append && from === 0 && !data.offset && !data.near) {
			try {
				localStorage.setItem(LAST_KEY, JSON.stringify({ k: lastKey(), d: data }));
			} catch (e) {
				// full or private mode: just not kept
			}
		}
		if (quiet && !append && st.shownKey === lastKey() && st.sig === listSig(withoutDeleted(data))) {
			st.offset = offBefore;
			return;   // the same as on screen: leave it be
		}
		const moved = qPos && data.offset !== st.base;
		showResults(data, append);
		if (!append) {
			st.shownQ = f.q;
		}
		if (moved && st.shownKey === lastKey()) {
			scrollRow(qPos.idx - st.base, qPos.dy);   // a long window refreshed from its middle
		}
		if (keep) {
			const i = st.hitList.findIndex((h) => entryKey(h) === keep.key);
			if (i >= 0) {
				scrollRow(i, keep.dy);
			}
		}
		tm.shown = performance.now();
		st.timing = tm;
	}

	/** The last search's times, for the hit count (tap): where a slow answer lost its time. */
	function timingText() {
		const t = st.timing;
		if (!t || !t.end) {
			return '';
		}
		const sec = (ms) => (ms / 1000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' s';
		const total = t.shown - t.start;
		const server = Math.max(0, t.server);
		const net = Math.max(0, t.end - t.start - t.auth - t.relogin - server);
		const parts = [
			tr('Sign-in {t}', { t: sec(t.auth + t.relogin) }) + (t.statuses.length > 1 || t.relogin > 1
				? ' (' + tr('tries: {list}', { list: t.statuses.join(', ') }) + (t.relogin > 1 ? ', ' + tr('silent sign-in {t}', { t: sec(t.relogin) }) : '') + ')' : ''),
			t.server >= 0 ? tr('Server {t}', { t: sec(server) }) : '',
			tr('Network {t}', { t: sec(net) }),
			tr('Display {t}', { t: sec(t.shown - t.end) }),
		].filter(Boolean);
		let text = tr('Search {t}', { t: sec(total) }) + ': ' + parts.join(' · ');
		// the server's own steps, when it sent them
		const sp = t.steps || {};
		const mb = (kb) => (kb / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' MB';
		const steps = [
			['list', tr('list {t}', { t: sec(sp.list || 0) })],
			['words', tr('words {t}', { t: sec(sp.words || 0) }) + (sp.n_cand !== undefined ? ' (' + tr('{n} candidates', { n: sp.n_cand }) + ')' : '')],
			['docs', tr('data {t}', { t: sec(sp.docs || 0) })],
			['check', tr('checking {t}', { t: sec(sp.check || 0) }) + (sp.n_shared ? ' (' + tr('{n} shared', { n: sp.n_shared }) + ')' : '')],
			['sort', tr('ranking {t}', { t: sec(sp.sort || 0) }) + (sp.n_lit ? ' (' + tr('{n} texts, {mb}', { n: sp.n_lit, mb: mb(sp.kb_lit || 0) }) + ')' : '')],
			['page', tr('page {t}', { t: sec(sp.page || 0) })],
			['texts', tr('texts {t}', { t: sec(sp.texts || 0) }) + (sp.kb_texts !== undefined ? ' (' + mb(sp.kb_texts) + ')' : '')],
			['snippets', tr('snippets {t}', { t: sec(sp.snippets || 0) })],
		].filter(([k]) => sp[k] !== undefined && !(k === 'words' && sp.list !== undefined)).map(([, v]) => v);
		if (steps.length) {
			text += '\n' + tr('Server: {steps}', { steps: steps.join(' · ') });
		}
		// the last clip opened in MiniMark: from the tap to the frame, MiniMark loaded, the file shown
		const c = st.clipTiming;
		if (c && c.ready) {
			text += '\n' + tr('Last clip “{name}”: frame {a} · MiniMark loaded {b} · shown {c} · from the offline store: {store}', {
				name: c.name.length > 30 ? c.name.slice(0, 29) + '…' : c.name,
				a: sec(c.frame - c.t0), b: sec((c.load || c.ready) - c.t0), c: sec(c.ready - c.t0),
				store: tr(c.store === 'yes' ? 'yes' : c.store === 'no' ? 'no' : 'unknown'),
			});
			if (c.fileMs !== undefined) {
				text += ' · ' + tr('file {mb} read in {t}', { mb: mb(c.fileKb), t: sec(c.fileMs) });
			}
			// to find out why a clip loads slowly: the MiniMark in the frame, its offline helper, the progress reports
			text += '\n' + tr('MiniMark {mm} · helper {sw} · progress reports {n} (size {size})', {
				mm: c.mm || '?', sw: c.sw || '?', n: String(c.reports), size: c.total < 0 ? '–' : c.total > 0 ? mb(c.total / 1024) : tr('unknown'),
			});
		}
		return text;
	}

	/**
	 * While the server works: spinner in the count line – the app visibly lives. The list is dimmed
	 * only when the answer takes longer than 1 s: dimmed and back with every letter typed made the
	 * list flicker (1.1.0.8, Jo).
	 */
	function setSearching(on, append) {
		st.searching = on;
		clearTimeout(setSearching.t);
		if (on && !append) {   // more rows at the end: the rows shown stay as they are (1.1.1.5)
			setSearching.t = setTimeout(() => $('fa-results').classList.toggle('fa-searching', st.searching), 1000);
		} else {
			$('fa-results').classList.remove('fa-searching');
		}
		const c = document.querySelector('#fa-chips .fa-count');
		if (c) {
			c.classList.toggle('fa-count-busy', on);
		}
		if (!on && !append && st.abl) {
			st.abl.landed();   // also when it failed: the list not left dimmed
		}
	}

	// Last first page of results, shown at once when the app opens with the same search.
	const LAST_KEY = 'fundus.app.last';

	function lastKey() {
		return JSON.stringify([f.q, f.type, f.folder, f.from, f.to, f.span, f.sort, afield(), album(), favMode(), abl() ? abl().params(f.q) : {}]);
	}

	/*
	 * The browsing view of the filing (1.2.7.12, Jo): "Filing ›" in the line above the list, the binders and
	 * tabs as cards above it, the way back by "←" (js/collect.js: FundusAblage, the same on the Fundus page).
	 */
	function abl() {
		if (!st.abl && window.FundusAblage && $('fa-ablage')) {
			st.abl = window.FundusAblage({
				tr,
				get: (u) => api(u),
				box: $('fa-ablage'),
				list: $('fa-results'),
				// where the list stood (1.2.7.51): back from a binder or tab to where it was
				scrollY: () => (listBox() && listBox().scrollHeight > listBox().clientHeight ? listBox().scrollTop : window.scrollY),
				scrollTo: (y) => {
					const lb = listBox();
					if (lb && lb.scrollHeight > lb.clientHeight) {
						lb.scrollTop = y;
					} else {
						window.scrollTo(0, y);
					}
				},
				searching: () => f.q !== '',
				redrawLine: () => renderChips(),
				relabel: () => {
					$('fa-q').placeholder = st.abl.placeholder(tr('Search in Fundus …'));
				},
				// the list kept when leaving a place, put in again when coming back up to it (1.3.2.1): as Back from an album
				keepList: () => {
					const sn = listSnap(true);
					st.rowsKept = !!sn;
					return sn;
				},
				putList: (sn) => !sn.hitList.some((h) => justDeleted.has(h.path)) && listUnsnap(sn),
				onChange: (back) => {
					$('fa-q').placeholder = st.abl.placeholder(tr('Search in Fundus …'));
					if (back) {
						search(false, true);   // it stands there already: only a look whether something changed
						return;
					}
					const lb = listBox();
					if (lb) {
						lb.scrollTop = 0;
					}
					window.scrollTo(0, 0);
					search(false);
				},
			});
		}
		return st.abl || null;
	}
	// a card's place label: into the filing there (1.2.7.12)
	window.FundusAblageGo = (places, anchor) => abl() && abl().go(places, anchor);
	window.FundusAblageHere = (places) => !!(abl() && abl().isHere(places));   // 1.2.7.59

	/** On opening: the results of last time right away (fresh ones replace them shortly). */
	function showLast() {
		try {
			const last = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
			if (last && last.k === lastKey() && last.d && Array.isArray(last.d.hits)) {
				showResults(last.d, false);
				return true;
			}
		} catch (e) {
			// nothing usable kept
		}
		return false;
	}

	function showListLoading() {
		renderEmpty(tr('Loading …'));
		$('fa-results').firstChild.classList.add('fa-loading');
	}

	/**
	 * Clips just deleted (path → time): an answer that was under way while deleting (slow network:
	 * an automatic refresh) must not bring them back into the list.
	 */
	const justDeleted = new Map();
	function withoutDeleted(data) {
		const now = Date.now();
		justDeleted.forEach((t, p) => {
			if (t > 0 && now - t > 120000) {   // 0: still waiting to be deleted
				justDeleted.delete(p);
			}
		});
		if (!justDeleted.size || !Array.isArray(data.hits)) {
			return data;
		}
		const hits = data.hits.filter((h) => !justDeleted.has(h.path));
		return Object.assign({}, data, { hits, total: Math.max(0, (data.total || 0) - (data.hits.length - hits.length)) });
	}






	function showResults(data, append) {
		data = withoutDeleted(data);
		// the same search as shown, rebuilt: keep the place (else from the top)
		const same = !append && data.offset === st.base && st.shownKey === lastKey() && (data.near || 0) === (st.near || 0);   // also a window further down (1.1.1.54)
		const top = append === 'top';
		const ul = $('fa-results');
		const anchor = same ? listAnchor(ul) : null;
		st.total = data.total;
		st.albumFavs = data.albumFavs || null;
		st.more = !!data.more;
		st.override = data.override || null;   // the search field in place of the filter (1.1.1.99)
		st.marks = data.marks || data.words || [];
		/*
		 * Rows already shown for the same entry stay as they are (1.0.4.64): on every start the list of
		 * last time shows at once, then the fresh answer came and every row was made anew – all the
		 * previews went blank and loaded again (the list "refreshed" visibly, Jo).
		 */
		const keep = new Map();
		if (same) {
			[...ul.children].forEach((li) => {
				if (li.fxKey && !li.classList.contains('fx-swipe-gone') && !li.classList.contains('fx-swipe-busy')) {
					keep.set(li.fxKey, li);
				}
			});
		}
		/*
		 * The previews of the rows shown so far, by file (1.1.0.7): a new letter in the search field
		 * makes every row anew (other marks), and a new picture element blinks while it loads and
		 * decodes – even for the one clip that matched before and after (Jo: "zuckt bei jeder Taste").
		 * The new row takes over the old row's preview element as it is.
		 */
		const thumbs = new Map();
		if (!append && !st.rowsKept) {   // (rows kept for the way back keep their previews)
			ul.querySelectorAll(':scope > li').forEach((li) => {
				const t = li.querySelector('.fa-thumb');
				if (t && li.dataset.thumbKey && !li.classList.contains('fx-swipe-gone')) {
					thumbs.set(li.dataset.thumbKey, t);
				}
			});
		}
		if (!append) {
			st.alpha = data.alpha || null;   // where each first letter starts (A–Z bar, 1.1.1.4)
			st.counts = data.typeCounts || null;
			if (!same) {
				ul.textContent = '';
				if (!(st.abl && st.abl.read())) {
					listTo(0);
				}
				listMove();   // the new rows come in softly (they are added below, before the next paint)
			} else {
				listMove.want = '';
				listLeaveEnd();   // the same list again: it stays as it was
			}
			st.rowsKept = false;
			st.shownKey = lastKey();
			st.near = data.near || 0;
			st.partOf = data.partOf || 0;
			st.nearEnd = {};
			st.sig = listSig(data);
			st.hitList = [];
			st.base = data.offset;
		}
		const fresh = [];
		const rows = data.hits.map((h) => {
			// without its favourite marks: a star switched never makes a row anew (its star is drawn
			// from the favourites store; 1.1.1.56)
			const key = window.FundusFav.rowKey(h, st.marks);
			let li = keep.get(key);
			if (li) {
				keep.delete(key);
			} else {
				li = renderHit(h);
				li.fxKey = key;
				li.fxHit = h;
				const old = thumbs.get(li.dataset.thumbKey || '');
				const now = li.querySelector('.fa-thumb');
				if (old && now && old !== now) {
					now.replaceWith(old);   // the preview stays as it was, nothing loads again
					thumbs.delete(li.dataset.thumbKey);
				}
			}
			fresh.push(li.fxHit);   // in list order: the image viewer pages through its images
			return li;
		});
		if (top) {
			// above the window: the rows in sight stay where they are on the screen
			const a = winAnchor(ul);
			ul.prepend(...rows);
			winKeep(a);
			st.hitList = fresh.concat(st.hitList);
			st.base = data.offset;
		} else if (append) {
			st.hitList.push(...fresh);
			rows.forEach((li) => ul.appendChild(li));
		} else if (rows.length !== ul.children.length || rows.some((li, i) => ul.children[i] !== li)) {
			ul.replaceChildren(...rows);   // nothing changed: the rows are not even touched
		}
		if (!append) {
			st.hitList = fresh;
		}
		if (anchor) {
			listRestore(ul, anchor);
		}
		if (!top) {
			st.offset = data.offset + data.hits.length;
		}
		winTrim(top);
		if (!$('fa-viewer').hidden) {
			imgNavFresh();   // the viewer open meanwhile: its arrows and "3 of 17" know the new part
		}
		if (listCtl) {
			listCtl.check();   // the next part loads by itself near the end (1.1.0.82)
		}
		if (data.total === 0) {
			if (st.abl && st.abl.active() && f.q === '') {
				$('fa-results').textContent = '';   // the filing: its cards say what is there
			} else {
				renderEmpty(prog.fresh && f.q === '' ? tr('Just installed: Fundus reads your files for the first time with the next background run, usually within a few minutes.') : tr('No matches.'));
			}
		}
		if (st.abl) {
			st.abl.landed();   // the count is the one of where we are now
		}
		renderChips();
		renderSheet();
		azDraw();
		if (abl()) {
			abl().prefetch();   // the filing's top fetched quietly: "Filing ›" shows at once (1.2.7.13)
		}
		splitLastTie();
	}

	/*
	 * The list as a sliding window (1.1.1.6, Jo): never more than WIN rows. A part loaded below drops
	 * as many rows far above (and the other way round); the rows in sight stay where they are on the
	 * screen. A jump (A–Z bar, Back) loads the window around its row only, not the list up to it.
	 */
	const WIN = 150;
	const WIN_PART = 50;
	function winAnchor(ul) {
		const head = document.querySelector('.fa-head');
		const line = head ? head.getBoundingClientRect().bottom : 0;
		for (const li of ul.children) {
			const r = li.getBoundingClientRect();
			if (r.bottom > line) {
				return { li, top: r.top };
			}
		}
		return null;
	}
	function winKeep(a) {
		if (a && a.li.isConnected) {
			const d = a.li.getBoundingClientRect().top - a.top;
			if (Math.abs(d) > 0.5) {
				listBy(d);
			}
		}
	}
	function winTrim(top) {
		const ul = $('fa-results');
		let n = ul.children.length - WIN;
		if (n <= 0 || st.hitList.length !== ul.children.length) {
			return;
		}
		// what the viewer shows stays in the list, with some rows on either side: it turns on from there (1.3.3.3)
		const at = viewer.hit && !$('fa-viewer').hidden ? imgIndex(st.hitList, viewer.hit) : -1;
		if (at >= 0) {
			n = Math.min(n, Math.max(0, (top ? st.hitList.length - 1 - at : at) - 10));
			if (n <= 0) {
				return;
			}
		}
		if (top) {
			// a part came in above: rows at the end go (far below the screen)
			for (let k = 0; k < n; k++) {
				ul.lastElementChild.remove();
			}
			st.hitList.length -= n;
			st.offset -= n;
			return;
		}
		// a part came in below: rows at the start go – only those well above the screen
		const keepFrom = -window.innerHeight;
		while (n > 0 && ul.children[n - 1].getBoundingClientRect().bottom > keepFrom) {
			n--;
		}
		if (n <= 0) {
			return;
		}
		const a = winAnchor(ul);
		for (let k = 0; k < n; k++) {
			ul.firstElementChild.remove();
		}
		winKeep(a);
		st.hitList.splice(0, n);
		st.base += n;
	}
	/** The window around entry idx of the whole list, that entry dy below the head. */
	async function winAt(idx, dy, near = st.near) {
		const i = idx - st.base;
		if (i >= 0 && idx < st.offset && st.shownKey === lastKey() && (near || 0) === (st.near || 0)) {
			scrollRow(i, dy);   // in the window already
			return;
		}
		const lim = st.limit;
		st.startAt = Math.max(0, idx - 20);
		st.nearNext = near || 0;
		st.limit = 80;
		try {
			await search(false);
		} finally {
			st.limit = lim;
		}
		if (st.shownKey === lastKey()) {
			scrollRow(idx - st.base, dy);
		}
	}

	function renderEmpty(text) {
		const ul = $('fa-results');
		ul.textContent = '';
		const li = document.createElement('li');
		li.className = 'fa-empty';
		li.textContent = text;
		ul.appendChild(li);
		$('fa-more').hidden = true;
	}

	/*
	 * A picture of the server that failed (1.2.3.20, Jo: on the iPad clip pictures were sometimes
	 * missing after a start, until the next start). After a pause the sign-in is renewed as the app
	 * starts; a picture asked for in that moment is refused (the server sees no one signed in) – the
	 * list's searches try again, the pictures did not. Now: what stands in for it shows at once, the
	 * picture is asked for again after 1.5, 4 and 10 s and takes its place when it comes (noted in
	 * the sign-in log). → the element that was put in its place, or null (gave up / nothing put).
	 */
	const PIC_RETRY = [1500, 4000, 10000];
	function picRetry(img, stand) {
		const url = img.getAttribute('src') || '';
		if (!url || /^(data|blob):/i.test(url)) {
			return;
		}
		let n = 0;
		// another picture put in its place meanwhile (the mini player's next title): stop
		const same = () => {
			const now = img.getAttribute('src') || '';
			return now === url || now.startsWith(url + (url.includes('?') ? '&' : '?') + 'r=');
		};
		const again = () => {
			if (!same()) {
				return;
			}
			if (n >= PIC_RETRY.length) {
				authLog('picture not loaded after ' + n + ' more tries: ' + url.replace(/^.*\/api\//, '').slice(0, 40));
				return;
			}
			const k = ++n;
			setTimeout(() => {
				const t = new Image();
				t.referrerPolicy = img.referrerPolicy || '';
				t.onload = () => {
					if (!same()) {
						return;
					}
					authLog('picture loaded on try ' + (k + 1) + ': ' + url.replace(/^.*\/api\//, '').slice(0, 40));
					img.src = t.src;
					stand.back(img);
				};
				t.onerror = again;
				t.src = url + (url.includes('?') ? '&' : '?') + 'r=' + k;
			}, PIC_RETRY[k - 1]);
		};
		again();
	}
	/** An <img> of the list: on failure `fallback()` in its place, and back when a later try loads. */
	function listPic(img, fallback) {
		img.addEventListener('error', () => {
			if (img.fxRetrying || !img.isConnected) {
				return;
			}
			img.fxRetrying = true;
			const fb = fallback();
			img.replaceWith(fb);
			picRetry(img, { back: (im) => { if (fb.isConnected) fb.replaceWith(im); } });
		});
	}

	/** Preview of a clip: its first picture, made by the server (the change time keeps it fresh). */
	function clipThumbUrl(h) {
		// a picture that stayed on the web: straight from there (the browser can show WebP)
		return /^https?:\/\//i.test(h.thumb) ? h.thumb : D.api + '/api/thumb?id=' + h.fileId + '&v=' + h.mtime + 'h';
	}

	/** The cover of a music file at this size (/api/thumb, 1.1.0.66; the change time keeps it fresh). */
	function coverUrl(h, size) {
		// coverId: another song of the album when this one has no cover of its own (1.1.1.9)
		return D.api + '/api/thumb?id=' + (h.coverId || h.fileId) + '&s=' + size + '&v=' + h.mtime + 'a' + (h.cover || '');
	}



	/** Badge of a program file: its ending (PY, CPP …), CODE when longer or without one (Makefile). */
	function codeLabel(name) {
		const m = String(name || '').match(/\.([a-z0-9]{1,4})$/i);
		return m ? m[1].toUpperCase() : 'CODE';
	}

