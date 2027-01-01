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
	 * And it is brought into sight (1.3.5.4): a list rebuilt keeps its place on the screen (listAnchor), so a new entry
	 * at its top stood above it, half under the search bar – there, but not to be seen. Test: ui/delete_again.js.
	 */
	let collected = null;
	function collectedShow() {
		const li = collected && Date.now() - collected.t < 60000 ? [...$('fa-results').children].find((x) => x.dataset.path === collected.path) : null;
		if (li) {
			collected = null;
			window.FundusRows.show(li, li === li.parentElement.firstElementChild && !st.base && !st.partOf);
		}
	}
	function afterCollect(r) {
		const path = r && r.path;
		collected = path ? { path, t: Date.now() } : null;
		search(false);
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
	 * ===== THE RULES OF THE LIST – read before changing anything here =====
	 * Each of them was asked for by Jo and lost at least once in a rebuild. Each has a test that fails without it.
	 *  1. Loading goes on in the background with 20 to 30 entries in hand, more with a slow server; the reader never comes to the end of what
	 *     is loaded and never sees it stop. (AHEAD in js/collect/03-list-helpers.js; test list_ahead.js)
	 *  2. While the list moves, nobody sets its place and no rows are taken out above: in Safari that ends the swing.
	 *     Tidying waits until it rests. (winTrimSoon, winCalm; test list_ahead.js)
	 *  3. The known entry is the cursor. Never count places: after deleting, or a change on the server, a counted
	 *     place is wrong and entries are missing. (cursorOf, listAsk; test list_cursor.js)
	 *  4. No end after the first 2 000 entries. (parameter near, st.partOf; tests list_follow.js, nc_list_far.js)
	 *  5. The rows in sight stay where they are on the screen, whatever is loaded, dropped or refreshed.
	 *     (winAnchor/winKeep, hold in searchRun; tests list_ahead.js, no_jumps.js)
	 *  6. An entry never stands behind what stays over the list. (window.FundusRows; test list_edge.js)
	 *  7. The open document keeps its page arrows and finds its card in any list that holds it, loaded or not.
	 *     (listHolds, listGo; tests list_cursor.js, list_follow.js)
	 *
	 *  8. Loading on never holds the list up: a part goes in a few rows at a time, and the cards' pictures leave the server room
	 *     for the list's question. (BITE in searchRun, window.FundusPics; test list_smooth.js)
	 *  9. The end the reader scrolls to comes first; the other end waits until the list rests, and never keeps it back.
	 *     (goes/onward in js/collect/03-list-helpers.js, winCalm; test list_onward.js)
	 *
	 * 10. A refresh in the background goes in where the reader is WHEN IT COMES, not where he was when it was asked for, and only with
	 *     the list at rest. (quietPlace; test select_loading.js. 1.3.5.20, Jo: "selecting cards, the list sometimes scrolls away when
	 *     I get to the end and it loads". A tap makes Fundus ask whether something changed (QUIET_POLL); with a change the answer took
	 *     seconds on his server, he had scrolled on meanwhile and was taken back.)
	 *
	 * Tried and dropped – do not go back to it:
	 *  - Counting places (offset + rows loaded) for the next part: wrong after every deletion, 1 of 100 entries and more
	 *    never showed (up to 1.3.3.12).
	 *  - Asking twice, first where the cursor stands and then for what follows (nearShift, 1.3.3.11/12): slower, and what
	 *    changed on the server between the two answers was lost.
	 *  - Taking rows out right after a part has come in: fine in Chrome, stops the swing in Safari (1.3.3.13).
	 *  - Measuring the look-ahead in screens: became 5 entries when the cards grew taller.
	 *  - A fixed stock of 30: not enough on Jo's server, which takes seconds (his video of 25.12.2026).
	 *  - Testing with short lists only: the first "back to the card" (1.3.3.10) did nothing in Jo's list of many thousand
	 *    entries. New things here are tried with thousands of entries and in a real Nextcloud.
	 * How Jo uses it: two columns on the Mac in Safari, a photo or PDF open for a long time while searching, clearing the
	 * search and scrolling on; on the iPhone quick swipes through long lists. Both must stay smooth.
	 *
	 * All of it holds for one column, two columns and the list put aside – and everyone who needs an entry of the list
	 * (viewer, keys, deleting, music) comes through listPart, listGo, rowOf and listDrop, never by an index of the rows.
	 */
	/*
	 * More of the list, below (dir > 0) or above what is loaded – the one door for the list itself, the
	 * viewer turning pages and ↑/↓ (1.3.3.3). Whoever asks while a part is on its way waits for that one.
	 *
	 * The last (or first) entry loaded is the cursor: the server gives what stands behind (or in front of) it
	 * (1.3.3.13, Jo). Nobody counts places any more: after deleting, or a mail read, the count was wrong and entries
	 * were missing. st.base and st.offset only number the rows shown ("3 of 17").
	 */
	function partLeft(dir) {
		return st.shownKey === lastKey() && !st.end[dir];
	}
	function listPart(dir) {
		if (!listPart.run) {
			listPart.run = search(dir > 0 ? true : 'top').finally(() => {
				listPart.run = null;
			});
		}
		return listPart.run;
	}
	/**
	 * How many entries a part below brings. Finding the place costs the server far more than some entries more or less,
	 * so a slow one is asked seldom and for many (1.3.3.14): on Jo's server 30 at a time took up to 3.5 s each.
	 */
	const BITE = 4;   // rows put in between two pictures of the screen
	/** The screen's next picture – or a moment, where none is drawn (another tab in front). */
	const nextPicture = () => new Promise((ok) => {
		const t = setTimeout(ok, 100);
		requestAnimationFrame(() => {
			clearTimeout(t);
			ok();
		});
	});
	const partSize = () => ((st.partMs || 0) > 700 ? 100 : 60);
	/** An entry as the cursor: { how: key } and its number, by which the server finds it in any depth. how: after, before, at. */
	function cursorOf(how, h) {
		return h ? { [how]: entryKey(h), near: h.type !== 'album' && h.fileId ? String(h.fileId) : '' } : {};
	}
	/** A list's question (qs) asked for a part of it: o as in cursorOf, or offset; limit; lead: entries before "at". */
	async function listAsk(qs, o, signal, tm) {
		const p = new URLSearchParams(qs);
		['at', 'after', 'before', 'near', 'lead'].forEach((k) => p.delete(k));
		p.set('offset', '0');
		Object.keys(o).forEach((k) => p.set(k, String(o[k])));
		let d;
		window.FundusPics.hold(true);   // the cards' pictures step back meanwhile (1.3.3.21)
		try {
			d = await api('/api/search?' + p.toString(), signal, tm);
		} finally {
			window.FundusPics.hold(false);
		}
		d.hits = d.hits || [];
		if (d.rest === undefined) {
			d.rest = d.offset + d.hits.length < d.total;
		}
		return d;
	}
	/** The row of an entry, the entry of a row – never by counting: a row deleted a moment ago still folds up. */
	function rowOf(h) {
		return h ? [...$('fa-results').children].find((li) => li.fxHit && entryIs(li.fxHit, h)) || null : null;
	}
	/** An entry leaves the list (deleted, a mail read in "not read"). */
	function listDrop(h) {
		const i = st.hitList.findIndex((x) => entryIs(x, h));
		if (i < 0) {
			return;
		}
		st.hitList.splice(i, 1);
		st.offset--;
		st.sig = '';   // no longer what the server said last: the next refresh compares nothing
		st.total = Math.max(0, st.total - 1);
		renderChips();   // the count above the list
		pickLeave([h]);
	}
	/**
	 * The list brought to an entry not loaded, in one question (1.3.3.13): the part around it takes the place of what is
	 * loaded. Not in this list: nothing changes. dy: its distance from the top.
	 */
	async function listGo(h, dy) {
		if (listPart.run) {
			await listPart.run;   // one after the other: that part may already hold it
		}
		const seq = st.seq;
		const key = lastKey();
		if (st.shownKey !== key || !h || !(h.fileId > 0)) {
			return false;
		}
		const d = await listAsk(st.lastQs, { ...cursorOf('at', h), limit: 80 });
		if (seq !== st.seq || key !== lastKey()) {
			return false;
		}
		listGo.known = { ask: listAskKey(h), yes: !!d.cursor };
		if (!d.cursor || !d.hits.some((x) => entryIs(x, h))) {
			return false;
		}
		st.seq++;   // a part of the old window still on its way is not wanted any more
		d.typeCounts = d.typeCounts || st.counts;   // a part of the same list: its numbers per kind are still those
		showResults(d, false);
		scrollRow(rowOf(h), dy);
		return true;
	}
	const listAskKey = (h) => st.shownKey + '|' + st.sig0 + '|' + entryKey(h);
	/** Does the list hold this entry, though it is not loaded? undefined: not known yet – asked, then the viewer's arrows are drawn. */
	function listHolds(h) {
		if (st.shownKey !== lastKey() || (st.end[1] && st.end[-1]) || !(h.fileId > 0)) {
			return false;
		}
		const ask = listAskKey(h);
		if (listGo.known && listGo.known.ask === ask) {
			return listGo.known.yes;
		}
		clearTimeout(listHolds.t);
		listHolds.t = setTimeout(async () => {
			if (ask !== listAskKey(h) || st.fresh || viewer.hit !== h) {
				return;
			}
			try {
				const d = await listAsk(st.lastQs, { ...cursorOf('at', h), lead: 0, limit: 1 });
				if (ask === listAskKey(h)) {
					listGo.known = { ask, yes: !!d.cursor };
					imgNavFresh();
				}
			} catch (e) {
				// no answer: asked again with the next list
			}
		}, 350);
		return undefined;
	}
	/** An entry of the list by what it is: an album or a file (1.1.1.11). */
	function entryKey(h) {
		return h.type === 'album' && h.album ? 'a:' + h.album.key : 'f:' + h.fileId;
	}
	/**
	 * A quiet refresh has its answer: waits until the list rests, then says which row keeps its place (rule 10).
	 * → { h, dy }; null: from the start of the list, nothing to keep; false: the answer does not fit any more – asked anew later.
	 */
	async function quietPlace(data, seq) {
		let waited = false;
		while (!winRest() && $('fa-results').offsetParent !== null) {
			waited = true;
			await new Promise((ok) => setTimeout(ok, 60));
			if (seq !== st.seq) {
				return false;
			}
		}
		const a = winAnchor($('fa-results'));
		if (!a || !a.li.fxHit || (listY() <= 2 && st.end[-1])) {
			return null;
		}
		const i = data.hits.findIndex((h) => entryIs(h, a.li.fxHit));
		if (waited && (i < 0 || (data.rest && i > data.hits.length - 20))) {
			return false;   // he has scrolled out of the part that was asked for
		}
		return { h: a.li.fxHit, dy: a.top - window.FundusRows.top() };
	}
	/** The change is not shown yet: once more as soon as the list rests and nothing is loading. */
	function refreshAtRest() {
		changes.pending = true;
		clearTimeout(refreshAtRest.t);
		refreshAtRest.t = setTimeout(() => (winRest() && !st.searching && !listPart.run ? refreshIfPending() : refreshAtRest()), 300);
	}
	/*
	 * LISTS SEEN BEFORE (1.3.6.42, Jo: going to and fro between two binders the list came anew each time, and slowly). The first part of every list is kept
	 * for as long as the app is open: asked for once more, it is there at once, and what changed is brought up to date quietly – the one way for all changes
	 * (searchRun, quiet). What lies one step ahead in the filing is fetched before anybody goes there (listAhead).
	 *  - Only first parts, with the very question as the key (lastKey). Never shown in place of a list that is to open at a certain entry (holdAt, the A–Z bar).
	 *  - Thrown away when the filing changes and when the private area is locked or unlocked: nothing private may be seen again (NOTHING PRIVATE STAYS IN SIGHT).
	 * Test: tests/ui/ablage_kept.js
	 */
	const seen = new Map();
	const SEEN = 100;
	function seenKeep(key, data) {
		seen.delete(key);
		seen.set(key, data);
		if (seen.size > SEEN) {
			seen.delete(seen.keys().next().value);
		}
	}
	const seenForget = () => {
		seen.clear();
		seenForget.n = (seenForget.n || 0) + 1;   // an answer still on its way is not kept either
	};
	/** The list a step into the filing would show, fetched behind the reader's back. */
	async function listAhead(params) {
		const key = lastKey(params);
		const n = seenForget.n;
		if (f.q !== '' || album() || seen.has(key) || document.hidden) {
			return;
		}
		const d = await listAsk(listQs(params), { offset: 0, limit: st.limit });
		if (n === seenForget.n && !d.filingPending && !seen.has(key)) {
			seenKeep(key, d);
		}
	}
	/** The question of a list as the filters stand, without a place in it. */
	function listQs(params) {
		const qs = new URLSearchParams({
			q: f.q, type: f.type, folder: f.folder, tag: '', from: spanRange().from, to: spanRange().to, sort: sortNow(), afield: afield(), album: album(), fav: favMode(),
			// No search term in a folder: show what is in it (like a file browser), not its whole tree.
			children: f.q === '' && f.folder !== '' ? '1' : '',
		});
		// the node of the browsing view (1.2.7.12): its documents, or searched in it
		Object.keys(params).forEach((k) => qs.set(k, params[k]));
		return qs;
	}
	async function searchRun(append, quiet) {
		if (quiet && (append || st.searching)) {
			return;   // a search of the reader's own is running: its answer is fresh anyway
		}
		const before = !append && !quiet && !st.holdAt && !st.startAt && !(f.q === '' && st.shownQ && afield()) && st.shownKey !== lastKey() ? seen.get(lastKey()) : null;
		if (before) {
			st.seq++;   // the answer to the list before this one is not wanted any more
			if (st.ctrl) {
				st.ctrl.abort();
			}
			setSearching(false);
			if (st.abl) {
				st.abl.found(before);
			}
			st.lastQs = listQs(abl() ? abl().params(f.q) : {}).toString();
			showResults(before, false);
			st.shownQ = f.q;
			quiet = true;
		}
		const forgot = seenForget.n;
		const mine = st.shownKey === lastKey();   // more of, or again, the list on screen
		const top = append === 'top';
		const live = st.hitList.filter((x) => !isDeleted(x));
		// what is asked for, and the row that stays where it is on the screen
		let ask = { offset: st.startAt, limit: st.limit };
		let hold = null;
		if (append) {
			// the entry at the edge of what is loaded is the cursor (its place only for a server that lost it)
			const e = live[top ? 0 : live.length - 1];
			ask = { ...cursorOf(top ? 'before' : 'after', e), offset: top ? Math.max(0, st.base - WIN_PART) : Math.max(0, st.offset), limit: top ? (st.base > 0 ? Math.min(WIN_PART, st.base) : WIN_PART) : partSize() };
		} else {
			st.startAt = 0;
			const a = winAnchor($('fa-results'));
			const seenHit = a && a.li.fxHit ? a.li.fxHit : null;
			const dy = a ? a.top - window.FundusRows.top() : 0;
			if (quiet && mine && live.length) {
				/*
				 * A quiet refresh (a change on the server, a switch saved, Back) asks for what is shown – the same
				 * window, as many rows as are loaded (up to 100) – so the list stays where it is (1.1.1.54, Jo: it
				 * jumped to the top when more than the first part was loaded). The one way for all.
				 */
				const n = Math.min(100, Math.max(st.limit, live.length));
				if (!st.end[-1] || live.length > 100) {
					const from = live.length <= 100 ? 0 : Math.max(0, live.findIndex((x) => seenHit && entryIs(x, seenHit)) - 30);
					ask = { ...cursorOf('at', live[from]), lead: 0, offset: Math.max(0, st.base + from), limit: n };
				} else {
					ask = { offset: 0, limit: n };   // from the start: what is new shows at the top
				}
				hold = seenHit && (listY() > 2 || !st.end[-1]) ? { h: seenHit, dy } : null;
			} else if (st.holdAt) {
				hold = st.holdAt;   // back at the place it was left (winTo)
				ask = { ...cursorOf('at', hold.h), offset: Math.max(0, (hold.idx || 0) - 20), limit: 80 };
			} else if (!quiet && f.q === '' && st.shownQ && afield() && !album() && !mine && !ask.offset && seenHit) {
				// the search field emptied in a list with the A–Z bar (1.1.1.11, Jo): the full list comes back at
				// the entry that is at the top now, not at its beginning
				hold = { h: seenHit, dy };
				ask = { ...cursorOf('at', seenHit), offset: 0, limit: 80 };
			}
			st.holdAt = null;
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
		const qs = listQs(abl() ? abl().params(f.q) : {});
		if (!append && st.abl) {
			st.abl.redraw();   // with a search term its cards carry the matches: they come with the answer
			if (f.q !== '' && st.abl.active()) {
				qs.set('places', '1');   // how many of them lie in each binder or tab (1.3.6.22)
			}
		}
		if (!append) {
			st.lastQs = qs.toString();   // the list's question, without a place in it: every part of it is asked with this (listAsk)
		}
		let data;
		const tm = {};
		const t0 = performance.now();
		try {
			data = await listAsk(qs, ask, ctrl ? ctrl.signal : undefined, tm);
			// the cursor is gone on the server (just deleted): the entry before it, else its place
			for (const back of append ? [1, 2, 5, 20] : []) {
				const e = data.cursor === false && seq === st.seq ? live.filter((x) => !isDeleted(x)).slice(top ? 0 : -back)[top ? back : 0] : null;
				if (!e) {
					break;
				}
				const d = await listAsk(qs, { ...ask, ...cursorOf(top ? 'before' : 'after', e) }, ctrl ? ctrl.signal : undefined, tm);
				data = d.cursor ? d : data;
			}
		} catch (e) {
			if (seq !== st.seq || (ctrl && ctrl.signal.aborted)) {
				return;   // a newer search took over
			}
			setSearching(false);
			if (quiet) {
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
			st.abl.found(data);
		}
		if (!append && st.abl && data.filingPending) {
			st.abl.pending();   // the filing still being worked out: this list again in a moment (1.3.5.5)
		}
		if (!append) {
			placesLater(!!data.placesPending);
		}
		if (!append && st.abl) {
			await st.abl.ready();   // a binder's tabs and its documents together (1.3.2.3)
		}
		if (append) {
			// how long a part takes here and now: rises at once, falls slowly (one quick answer proves nothing)
			const ms = performance.now() - t0;
			st.partMs = Math.max(ms, (st.partMs || 0) * 0.7 + ms * 0.3);
		}
		if (top && !(await winCalm())) {   // rows put in above move the place: not in the middle of a swing (rule 2)
			// not put in at all then – it would keep the part below from coming (1.3.3.22); at rest it is asked for again
			if (seq === st.seq) {
				setSearching(false);
			}
			return;
		}
		if (seq !== st.seq) {
			if (quiet) {
				refreshAtRest();   // a part loaded meanwhile took its turn: the change is still to be shown
			}
			return;   // a newer search is under way
		}
		// what it says of the favourites goes into the store – where it is not older than what is known
		window.FundusFav.learn(data, album());
		st.retries = 0;
		st.failed = false;
		bootDone();
		setSearching(false);
		swAfterSignIn();
		if (!append && !data.offset && !data.partOf) {
			if (forgot === seenForget.n) {
				seenKeep(lastKey(), data);
			}
			lastLists.put(lastKey(), data);
		}
		if (quiet && !append && st.shownKey === lastKey() && st.sig === listSig(withoutDeleted(data))) {
			return;   // the same as on screen: leave it be
		}
		if (quiet && mine && live.length && st.shownKey === lastKey()) {
			const at = await quietPlace(data, seq);
			if (at === false || seq !== st.seq) {
				refreshAtRest();
				return;
			}
			hold = at;
		}
		if (append === true) {
			/*
			 * A part below goes in a few rows at a time, one bite per picture the screen draws (rule 8). All at once, 60 to 100
			 * rows took 40 ms on Jo's Mac – the list stood still for some pictures, the short jerk he saw (25.12.2026). After
			 * every bite the list is complete in itself: its last entry is the cursor, so breaking off leaves no hole.
			 */
			const all = data.hits;
			for (let i = 0; i < all.length || !i; i += BITE) {
				if (i) {
					await nextPicture();
					if (seq !== st.seq) {
						return;   // a newer search is under way: what is in stays right
					}
				}
				const last = i + BITE >= all.length;
				showResults(last && !i ? data : { ...data, hits: all.slice(i, i + BITE), offset: data.offset + i, rest: last ? data.rest : true }, true, false);
			}
		} else {
			showResults(data, append, quiet && mine);
		}
		if (!append) {
			st.shownQ = f.q;
			const li = hold ? rowOf(hold.h) || (hold.idx === undefined ? null : rowOf(st.hitList[hold.idx - st.base])) : null;
			if (li && !(quiet && Math.abs(li.getBoundingClientRect().top - window.FundusRows.top() - hold.dy) < 1.5)) {
				scrollRow(li, hold.dy);
			}
		}
		tm.shown = performance.now();
		st.timing = tm;
	}

	/**
	 * The cards came without their places, because the filing changed and is to be counted (1.3.6.9): the count is asked for and the list again until
	 * they are there. Until then nobody asked in an ordinary search – the cards stayed without, or with the old ones, until the next look.
	 */
	let placesT = 0;
	let placesN = 0;
	function placesLater(wait) {
		clearTimeout(placesT);
		if (!wait || !abl()) {
			placesN = 0;
			return;
		}
		if (placesN > 20) {
			return;   // the server does not get through: the next look asks again
		}
		placesT = setTimeout(async () => {
			placesN++;
			await abl().count();
			search(false, true);
		}, Math.min(15000, 300 + placesN * 1500));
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
			['filing', tr('filing {t}', { t: sec(sp.filing || 0) })],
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

	/*
	 * LISTS KEPT FOR THE NEXT START (1.3.6.72, Jo: "building up the list after a restart takes rather long"). Shown at once when the app opens; the server's answer
	 * then takes their place. Until 1.3.6.71 only the list shown last was kept: whoever had looked into the filing began with "Loading …" the next time, for
	 * the app opens with the ordinary list (the last search and filters, but no binder). Now the last few are, each under its question.
	 *  - Private files are never kept: it may be locked then (1.3.5.12). Only they are left out; before, one of them threw the whole list away.
	 *  - No room in the browser: the oldest go first. Test: tests/ui/start_list.js
	 */
	const LAST_KEY = 'fundus.app.last';
	const lastLists = {
		MOST: 8,
		all() {
			try {
				const l = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
				return Array.isArray(l) ? l : l && l.k && l.d ? [l] : [];   // one alone: as it was written until 1.3.6.71
			} catch (e) {
				return [];
			}
		},
		get(k) {
			const x = this.all().find((l) => l.k === k);
			return x && x.d && Array.isArray(x.d.hits) ? x.d : null;
		},
		put(k, data) {
			const open = data.hits.filter((h) => !h.priv);
			const d = open.length === data.hits.length ? data : Object.assign({}, data, { hits: open, total: Math.max(open.length, (data.total || 0) - (data.hits.length - open.length)) });
			const l = [{ k, d }].concat(this.all().filter((x) => x.k !== k));
			for (let n = Math.min(l.length, this.MOST); n > 0; n = n > 1 ? Math.floor(n / 2) : 0) {
				try {
					localStorage.setItem(LAST_KEY, JSON.stringify(l.slice(0, n)));
					return;
				} catch (e) {
					// no room: fewer of them
				}
			}
			try {
				localStorage.removeItem(LAST_KEY);   // private mode, or full: rather none than an old one
			} catch (e) {
				// nothing kept
			}
		},
	};

	function lastKey(params) {
		return JSON.stringify([f.q, f.type, f.folder, f.from, f.to, f.span, f.sort, afield(), album(), favMode(), params || (abl() ? abl().params(f.q) : {})]);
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
				// a filter is on: the list's number, not that of the whole binder (1.3.6.22)
				narrowed: () => !!(f.type || f.folder || f.from || f.to || f.span || favMode()),
				nodeMenu: window.FundusPlace ? (node, x, y) => filingMenu(node, x, y) : null,
				stacks: window.FundusPlace ? () => placeStacks() : null,
				redrawLine: () => renderChips(),
				listAhead,
				relabel: () => {
					$('fa-q').placeholder = st.abl.placeholder(tr('Search in Fundus …'));
				},
				// the list kept when leaving a place, put in again when coming back up to it (1.3.2.1): as Back from an album
				keepList: () => {
					const sn = listSnap(true);
					st.rowsKept = !!sn;
					return sn;
				},
				putList: (sn) => !sn.hitList.some((h) => isDeleted(h)) && listUnsnap(sn),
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
			const last = lastLists.get(lastKey());
			if (last) {
				showResults(last, false);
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
	 * an automatic refresh) must not bring them back into the list. By path AND file id (1.3.5.4, Jo): a page collected
	 * anew right after its clip was deleted has the same path but is another file – by path alone it stayed out of the
	 * list for two minutes, as if the index were slow. Always ask isDeleted(), never the map. Test: ui/delete_again.js.
	 */
	const isDeleted = (h) => {
		const d = justDeleted.get(h.path);
		return !!d && (!d.id || !h.fileId || String(d.id) === String(h.fileId));
	};
	const justDeleted = new Map();
	function withoutDeleted(data) {
		const now = Date.now();
		justDeleted.forEach(({ t }, p) => {
			if (t > 0 && now - t > 120000) {   // 0: still waiting to be deleted
				justDeleted.delete(p);
			}
		});
		if (!justDeleted.size || !Array.isArray(data.hits)) {
			return data;
		}
		const hits = data.hits.filter((h) => !isDeleted(h));
		return Object.assign({}, data, { hits, rawCount: data.hits.length, total: Math.max(0, (data.total || 0) - (data.hits.length - hits.length)) });
	}






	function showResults(data, append, again) {
		data = Object.assign({ rawCount: (data.hits || []).length }, withoutDeleted(data));
		if (append) {
			// (only if the server no longer knew the cursor: never one entry twice)
			data.hits = data.hits.filter((h) => !st.hitList.some((x) => entryIs(x, h)));
		}
		// the same search as shown, rebuilt: keep the place (else from the top)
		const same = !append && st.shownKey === lastKey() && (!!again || (data.offset === st.base && (data.partOf || 0) === (st.partOf || 0)));   // also a window further down (1.1.1.54)
		const top = append === 'top';
		const ul = $('fa-results');
		const anchor = same ? listAnchor(ul) : null;
		st.total = data.total;
		st.albumFavs = data.albumFavs || null;
		st.more = !!data.more;
		st.override = data.override || null;   // the search field in place of the filter (1.1.1.99)
		st.marks = data.marks || data.words || [];
		if (!append) {
			st.words = data.words || [];   // what was searched for: marked from the start when filing (js/props 03-place.js, rule 6)
		}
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
			st.sig = listSig(data);
			st.sig0 = (st.sig0 || 0) + 1;
			st.hitList = [];
			st.base = data.offset;
			st.end = { [-1]: !data.partOf && !data.offset, 1: !data.rest };
		} else {
			// (an empty part: the end – nothing more is asked for)
			st.end[top ? -1 : 1] = (top ? !data.partOf && !data.offset : !data.rest) || !data.rawCount;
		}
		st.partOf = data.partOf || 0;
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
			st.base = st.partOf ? st.base - fresh.length : data.offset;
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
		if (!append) {
			collectedShow();
		}
		if (append && !top && !st.partOf) {
			st.base = data.offset + data.hits.length - st.hitList.length;
		}
		st.offset = st.base + st.hitList.length;
		winTrimSoon();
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
		pickPaint();
		if (!append) {
			pickKeep();
		}
		if (!append || !$('fa-filter').hidden) {
			renderSheet();   // (closed, it is drawn when it opens – not with every bite of a part)
		}
		azDraw();
		if (abl()) {
			abl().prefetch();   // the filing's top fetched quietly: "Filing ›" shows at once (1.2.7.13)
		}
		splitLastTie();
	}

	/*
	 * The list as a sliding window (1.1.1.6, Jo): about WIN rows. At rest a list grown longer drops
	 * as many rows far above (and the other way round); the rows in sight stay where they are on the
	 * screen. A jump (A–Z bar, Back) loads the window around its row only, not the list up to it.
	 */
	const WIN = 150;       // rows kept at rest, more of them while scrolling
	const WIN_PART = 50;   // entries asked for at once above
	function winAnchor(ul) {
		const line = window.FundusRows.top();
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
	/*
	 * The list in motion is left alone (rule 2; 1.3.3.14, Jo: it visibly stopped for loading): setting its place takes the
	 * swing out of it in Safari (Chrome keeps the place by itself, so the fault does not show there). Rows far away go, and
	 * a part above comes in, when it has come to rest – that part earlier only when the reader gets close to it.
	 * Up to 1.3.3.12 the list was not tidied at all while a document was open beside it, so nobody noticed; 1.3.3.13 began
	 * to tidy it then too, right after each part that came in. Do not call winTrim directly after loading again.
	 */
	const winMove = { at: 0, touch: false, t: 0 };
	// (a finger or the mouse drawn over the circles, pick.before: the row it began at must stay)
	const winRest = () => !winMove.touch && !pick.before && performance.now() - winMove.at > 180;
	function winWatch() {
		listBox().addEventListener('scroll', () => {
			winMove.at = performance.now();
			winTrimSoon();
		}, { passive: true });
		['touchstart', 'touchend', 'touchcancel'].forEach((n) => document.addEventListener(n, (e) => {
			winMove.touch = e.touches.length > 0;
			winMove.at = performance.now();
		}, { passive: true }));
	}
	function winTrimSoon() {
		clearTimeout(winMove.t);
		if ($('fa-results').children.length > WIN) {
			winMove.t = setTimeout(() => (winRest() ? winTrim() : winTrimSoon()), 400);
		}
	}
	/** Until the list rests, or the reader is nearly at its upper edge. False: he goes on downwards and needs the next part there. */
	async function winCalm() {
		const ul = $('fa-results');
		while (ul.offsetParent !== null && !winRest() && ul.getBoundingClientRect().top < window.FundusRows.top() - listView() * 1.2) {
			if (listCtl && listCtl.onward()) {
				return false;
			}
			await new Promise((ok) => setTimeout(ok, 60));
		}
		return true;
	}
	// Rows kept on either side of what is in sight. Must stay well above what is loaded ahead (listCtl.aheadRows, js/collect/
	// 03-list-helpers.js), else what is dropped here is loaded again at once, for ever.
	const winNear = () => Math.max(60, (listCtl ? listCtl.aheadRows() : 0) + 30);
	function winTrim() {
		const ul = $('fa-results');
		let n = ul.children.length - WIN;
		if (n <= 0 || ul.offsetParent === null || st.hitList.length !== ul.children.length) {
			return;
		}
		if (listPart.run) {
			// a part is on its way: it joins on to the entry now at the edge. Dropping that one leaves a gap in the list
			// (found while building 1.3.3.14: "398 entries, one hole" on scrolling up)
			winTrimSoon();
			return;
		}
		const a = winAnchor(ul);
		const at = a ? [...ul.children].indexOf(a.li) : 0;
		// what the viewer shows may go too: it is found again by itself (listGo, 1.3.3.13)
		const below = Math.max(0, Math.min(n, ul.children.length - at - 10 - winNear()));
		const above = Math.max(0, Math.min(n - below, at - winNear()));
		for (let k = 0; k < below; k++) {
			ul.lastElementChild.remove();
		}
		if (below) {
			st.hitList.length -= below;
			st.offset -= below;
			st.end[1] = false;
		}
		for (let k = 0; k < above; k++) {
			ul.firstElementChild.remove();
		}
		if (above) {
			winKeep(a);
			st.hitList.splice(0, above);
			st.base += above;
			st.end[-1] = false;
		}
	}
	/** The window around entry idx of the whole list (a letter of the A–Z bar, its start, its end), that entry dy from the top. */
	async function winAt(idx, dy) {
		const i = idx - st.base;
		if (i >= 0 && idx < st.offset && st.shownKey === lastKey() && !st.partOf) {
			scrollRow(rowOf(st.hitList[i]), dy);   // in the window already
			return;
		}
		const lim = st.limit;
		st.startAt = Math.max(0, idx - 20);
		st.limit = 80;
		try {
			await search(false);
		} finally {
			st.limit = lim;
		}
		if (st.shownKey === lastKey()) {
			scrollRow(rowOf(st.hitList[idx - st.base]), dy);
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

