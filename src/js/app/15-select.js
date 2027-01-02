//@@ app.js – selecting several cards: favourites, deleting
	/*
	 * ===== THE RULES OF THE SELECTION (1.3.5.13, Jo) – read before changing anything here =====
	 * Test for each: tests/ui/select.js; the server's side: BulkService (tests/nc_bulk.php), MailService::trashMany (tests/server/bulk_mail.php).
	 *  1. The ways in: a long press on a card (finger, pen, and since 1.3.5.16 the mouse), a right click, the box with a tick in the
	 *     card's pill under the mouse (FundusCardActs, first of its buttons; every card has that pill, also one that cannot be
	 *     deleted); cmd, ctrl or shift and a click. The card is chosen, the bar comes with "File", "Properties", "Favorite", "Delete". So everything one can do
	 *     with cards is reached in one and the same way, for one as for many: choose, then the bar. Therefore no other way to the
	 *     properties in the list – no "…" under the mouse, no long press that opens them. In the viewer its button in the head stays,
	 *     for the document shown.
	 *     Tried and dropped the same day (Jo): a button "Select" in the line above the list (in the filing on an iPhone it left only an
	 *     "N" of "Nebenkosten"), a floating button at the lower left opposite the "+".
	 *  2. While selecting, a tap anywhere on a card chooses it or not and never opens it: no swipe, no star, no label, no long press on
	 *     it. A finger or the mouse drawn over the circles chooses all it passes; shift and a click chooses up to there. None
	 *     chosen is a state like any other: rule 14.
	 *  3. Only what is in the list on screen is chosen (1.3.5.16, Jo). An entry that leaves the list – filed, deleted, another search,
	 *     filter or place in the filing – is dropped from the selection at that moment (pickKeep, pickLeave). It had been the other way
	 *     round in 1.3.5.13, to collect out of several searches: entries filed out of the inbox stayed chosen unseen, and "Delete"
	 *     for the next ones would have taken them along. The number alone does not warn anybody. Do not bring that back.
	 *     Not in the list and not loaded are two things: rows come and go in a long list (its sliding window), so the server says
	 *     which of those not loaded are still in it (POST /api/search/holds). Until it has answered, the bar waits; no answer: dropped.
	 *     The list itself is refreshed and loaded on as ever while selecting; that it never moves then: rule 10 of the list (03-search.js).
	 *  4. "All" means the whole list, also what is not loaded – fetched by the cursor, never counted. More than MAX: refused in
	 *     words, not a part of it chosen without saying so.
	 *  5. The list does not move when the selection begins or ends: the line above it keeps its height, the rows their place.
	 *  6. Deleting: one question for all, with what it is and how many files are in the folders. Gone from the list at once, then
	 *     UNDO_MS to take it back; only after that anything is deleted. Leaving Fundus meanwhile: deleted, as it was confirmed.
	 *  7. What could not be deleted comes back, chosen, with the reason.
	 *  8. One request for many (POST /api/delete, /api/pin/many) – never one per entry.
	 *  9. Locking the private area drops all that is chosen (privacyShut, pickNone); what was confirmed before goes first (pickFlush).
	 * 10. The circles are there only while selecting. Up to 1.3.5.15 the card under the mouse showed one before that, at its left edge
	 *     over the picture; Jo found it ugly (28.12.) and wanted it in the pill, where a card's other buttons are.
	 * 11. One card: "Properties" is the dialog of that entry, as in the viewer; with it closed the card is still chosen (rule 14). Several, or a
	 *     folder: the dialog for many (FundusPropsMany, js/props/02-many.js).
	 * 12. "Done" stands first in the bar, filled with the accent colour (1.3.5.21, Jo, his choice A of three). Up to 1.3.5.20 it was a
	 *     word at the upper right between "4 selected" and the page arrows, and he did not notice it. Not chosen: an outlined "✕ Clear"
	 *     at the same place, a filled pill at the top.
	 * 13. All of the list: a circle like those on the cards, above them, with the number of entries (1.3.5.22, Jo, his choice A of three, in place of
	 *     the word "All"). A dash: some are chosen, a tap takes all; filled with the tick: all are, a tap drops them all; empty: none is. Jo wants to look
	 *     at the dash first; without it the circle would be empty for "some", too (.fa-some). Not chosen: a double tick (says "read" elsewhere), a list with ticks.
	 * 14. ONLY "Done" and Esc end the selection (1.3.5.23; Esc again since 1.3.6.34, Jo, on a computer – last of all, when nothing else lies on top: keyEsc()). Up to 1.3.5.22 it was over as soon as nothing was chosen any more: with the last card
	 *     tapped again, all dropped by the circle above, all of them filed, deleted or not in the next list; also after Esc, "Properties"
	 *     of one card and collecting mails. So nobody could drop all and begin anew: the circles were gone. Now they stay, with "0 selected"
	 *     and the bar's other buttons off. Whoever adds a way to do something with the chosen cards: never call pickEnd() after it –
	 *     its only callers are the button and the key. To drop what is chosen: pickNone(), pickLeave().
	 */
	const PICK_MAX = 2000;
	const UNDO_MS = 8000;
	const pick = { on: false, map: new Map(), last: '', all: '', load: 0, drawn: false, before: null, ask: 0, wait: false };
	const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

	function pickStart() {
		if (pick.on || !D.uid) {
			return;
		}
		const ul = $('fa-results');
		const a = winAnchor(ul);
		$('fa-chips').style.minHeight = $('fa-chips').offsetHeight + 'px';   // rule 5
		pick.on = true;
		document.body.classList.add('fa-picking');
		renderChips();
		pickPaint();
		winKeep(a);
	}
	/** Only for the button "Done" and Esc (rule 14). */
	function pickEnd() {
		if (!pick.on) {
			return;
		}
		const a = winAnchor($('fa-results'));
		pick.on = false;
		pickNone();
		document.body.classList.remove('fa-picking');
		$('fa-chips').style.minHeight = '';
		renderChips();
		pickPaint();
		winKeep(a);
	}
	/** None chosen any more, the selection goes on (rule 14). */
	function pickNone() {
		pick.load++;
		pick.map.clear();
		if (pick.before) {
			pick.before.clear();   // a finger is drawn over the circles just now: it must not bring them back
		}
		pick.last = '';
		pick.all = '';
		pick.ask++;
		pick.wait = false;
		pickPaint();
	}
	function pickSet(h, on) {
		if (on) {
			pick.map.set(entryKey(h), h);
		} else {
			pick.map.delete(entryKey(h));
			pick.all = '';
		}
	}
	/** Entries no longer in the list (rule 3). */
	function pickLeave(gone) {
		if (!pick.on || !gone.some((h) => pick.map.has(entryKey(h)) || (pick.before && pick.before.has(entryKey(h))))) {
			return;   // (deleting many comes here once for each of them: no work for those not chosen)
		}
		gone.forEach((h) => {
			pickSet(h, false);
			if (pick.before) {
				pick.before.delete(entryKey(h));   // a finger is drawn over the circles just now
			}
		});
		pickPaint();
	}
	/** A new answer for the list, or another list: what is not in it is dropped (rule 3). */
	async function pickKeep() {
		if (!pick.on) {
			return;
		}
		const mine = ++pick.ask;
		const here = new Set(st.hitList.map(entryKey));
		const away = [...pick.map.values()].filter((h) => !here.has(entryKey(h)));
		const all = st.end[1] && st.end[-1];   // the whole list is loaded
		pick.wait = away.length > 0 && !all;
		if (!pick.wait) {
			pickLeave(away);
			pickPaint();   // the bar may have waited until now
			return;
		}
		pickPaint();
		let yes = new Set();
		try {
			yes = new Set((await apiPost('/api/search/holds', { list: st.lastQs, keys: away.map(entryKey) })).in);
		} catch (e) {
			// no answer: rather too few chosen than one unseen
		}
		if (mine !== pick.ask) {
			return;   // the selection is over, or another list meanwhile: asked anew
		}
		pick.wait = false;
		const now = new Set(st.hitList.map(entryKey));   // loaded by scrolling meanwhile
		pickLeave(away.filter((h) => !yes.has(entryKey(h)) && !now.has(entryKey(h))));
		pickPaint();
	}
	/** Rows of the list between two entries, both with it; the first one not loaded any more: from the list's upper edge. */
	function pickBetween(from, to) {
		const l = st.hitList;
		const a = Math.max(0, l.findIndex((x) => entryKey(x) === from));
		const b = l.findIndex((x) => entryKey(x) === to);
		return b < 0 ? [] : l.slice(Math.min(a, b), Math.max(a, b) + 1);
	}
	/** A tap or click on a card (e: null for the Enter key). True: it was for the selection. */
	function pickTap(h, e) {
		const more = !!e && (e.metaKey || e.ctrlKey);
		const range = !!e && e.shiftKey;
		if (!D.uid || (!pick.on && !more && !range)) {
			return false;
		}
		if (!pick.on) {
			pickStart();
			const l = range ? entryLast() : null;   // from the card opened last
			pick.last = l ? entryKey(l) : '';
		}
		if (range && pick.last) {
			pickBetween(pick.last, entryKey(h)).forEach((x) => pickSet(x, true));
		} else {
			pickSet(h, !pick.map.has(entryKey(h)));
		}
		pick.last = entryKey(h);
		pickPaint();
		return true;
	}
	/** A long press or a right click on a card (rule 1); while selecting: as a tap. */
	function pickHold(h) {
		pickStart();
		pickTap(h, null);
	}
	/** The circle of a card: a tap chooses, drawn over several it chooses all of them (rule 2). A copy of one, without listeners of
	 *  its own – pickSetup() hears them for the whole list: rows are made while scrolling, there every bit of work shows. */
	let circle = null;
	function pickCircle() {
		if (!circle) {
			circle = document.createElement('span');
			circle.className = 'fa-pick-c';
			circle.innerHTML = CHECK;
		}
		return circle.cloneNode(true);
	}
	function pickDraw(c, h, e0) {
		const start = entryKey(h);
		const on = !pick.map.has(start);
		const before = pick.before = new Map(pick.map);
		let y = e0.clientY;
		let raf = 0;
		pickDraw.moved = false;
		const at = () => {
			const li = [...$('fa-results').children].filter((x) => x.fxHit).find((x, i, all) => y < x.getBoundingClientRect().bottom || i === all.length - 1);
			if (!li) {
				return;
			}
			pick.map = new Map(before);
			pickBetween(start, entryKey(li.fxHit)).forEach((x) => pickSet(x, on));
			pick.last = entryKey(li.fxHit);
			pickPaint();
		};
		// held near the edge: the list goes on under the finger
		const glide = () => {
			const up = window.FundusRows.top() + 40 - y;
			const down = y - (window.FundusRows.bottom() - 40);
			if (up > 0 || down > 0) {
				listBy(up > 0 ? -Math.min(14, up / 3) : Math.min(14, down / 3));
				at();
			}
			raf = requestAnimationFrame(glide);
		};
		const move = (e) => {
			if (e.pointerId !== e0.pointerId) {
				return;
			}
			y = e.clientY;
			if (!pickDraw.moved && Math.abs(y - e0.clientY) < 8) {
				return;
			}
			if (!pickDraw.moved) {
				pickDraw.moved = true;
				raf = requestAnimationFrame(glide);
			}
			at();
		};
		const end = (e) => {
			if (e.pointerId !== e0.pointerId) {
				return;
			}
			cancelAnimationFrame(raf);
			pick.before = null;
			winMove.touch = false;   // the touch began at a row that may be out of the page by now: then nobody else hears it end
			window.removeEventListener('pointermove', move);
			['pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, end));
			setTimeout(() => {
				pickDraw.moved = false;   // the click of this very drag has come by now, or none does
			}, 60);
		};
		try {
			c.setPointerCapture(e0.pointerId);
		} catch (e) {
			// the pointer is up again already
		}
		// on the window, not on the circle (1.3.5.20): drawn far enough, its row is emptied (FundusList, park) – the circle heard no
		// pointerup any more and the list went on gliding with nobody touching it
		window.addEventListener('pointermove', move);
		['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, end));
	}
	/** Is the whole list chosen – by the circle above it, or one by one? */
	function pickFull() {
		return pick.map.size > 0 && ((!!pick.all && pick.all === lastKey()) || (st.shownKey === lastKey() && !st.more && !st.partOf && pick.map.size >= st.total));   // (only entries of this list are ever chosen: rule 3)
	}
	/** The circle for all with the number, "4 selected" in place of the line above the list. True: drawn. */
	function pickHead(box) {
		if (!pick.on) {
			return false;
		}
		let r = box.querySelector(':scope > .fa-pickhead');
		if (!r) {
			box.textContent = '';
			box.classList.remove('fa-chips-closed');
			r = document.createElement('div');
			r.className = 'fa-pickhead';
			const b = (cls, run) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = cls;
				x.addEventListener('click', run);
				return x;
			};
			const n = document.createElement('span');
			n.setAttribute('aria-live', 'polite');
			r.append(b('fa-pickall', pickAll), n);
			box.appendChild(r);
		}
		const [all, n] = r.children;
		const full = pickFull();
		if (!all.firstChild) {   // rule 13
			all.innerHTML = '<span class="fa-pickall-c" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path class="fa-some" d="M6 12h12"/><path class="fa-full" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span></span>';
		}
		all.classList.toggle('fa-pickall-full', full);
		all.classList.toggle('fa-pickall-none', !pick.map.size);
		all.lastChild.textContent = pick.busy ? tr('Loading …') : totalText();
		const label = full ? tr('Clear the selection') : tr('Select all {n}', { n: totalText() });
		if (all.getAttribute('aria-label') !== label) {
			all.setAttribute('aria-label', label);
			all.title = label;
		}
		all.setAttribute('aria-pressed', full ? 'true' : pick.map.size ? 'mixed' : 'false');
		n.textContent = tr('{n} selected', { n: fmtN(pick.map.size) });
		return true;
	}
	/** Everything that shows the selection, as it is now. */
	function pickPaint() {
		if (!pick.on && !pick.drawn) {
			return;   // called with every bite of the list (rule 8 there): nothing chosen, no work
		}
		pick.drawn = pick.on;
		[...$('fa-results').children].forEach((li) => {
			const b = li.fxHit ? li.querySelector('.fa-hit') : null;
			if (!b) {
				return;
			}
			const on = pick.on && pick.map.has(entryKey(li.fxHit));
			li.classList.toggle('fa-picked', on);
			if (pick.on) {
				b.setAttribute('aria-pressed', on ? 'true' : 'false');
			} else {
				b.removeAttribute('aria-pressed');
			}
		});
		pickHead($('fa-chips'));
		const bar = $('fa-pickbar');
		bar.hidden = !pick.on;
		if (!pick.on) {
			return;
		}
		if (!bar.children.length) {
			const add = (cls, svg, run, always) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = cls;
				x.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg><span></span>';
				x.addEventListener('click', () => (always || (pick.map.size > 0 && !pick.wait && st.shownKey === lastKey())) && run());   // another list on its way: rule 3
				bar.appendChild(x);
			};
			// first and filled (rule 12); always there, also while the others wait for the server
			add('fa-pickdone', '<path d="M5 12.5l4.5 4.5L19 7.5"/>', pickEnd, true);
			bar.lastChild.lastChild.textContent = tr('Done');
			add('fa-pick-file', '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13l2.5 2.5 2.5-2.5"/>', () => pickProps(true));
			bar.lastChild.lastChild.textContent = tr('File away');
			// chosen among what is filed: back (1.3.6.8)
			add('fa-pick-inbox', '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13l2.500-7h11L20 13v5a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18z"/>', pickInbox);
			bar.lastChild.lastChild.textContent = tr('Into the inbox');
			add('fa-pick-props', '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>', () => pickProps(false));
			bar.lastChild.lastChild.textContent = tr('Properties');
			// mails among the chosen: as clips (1.3.5.17, js/collect 09-mail-clip.js)
			add('fa-pick-mail', '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9z"/><path d="M13 3v7h7M9 15.5h6M12 12.5v6"/>', () => mailCollect([...pick.map.values()].filter((h) => h.mail)));
			bar.lastChild.lastChild.textContent = tr('Collect');
			add('fa-pick-fav', '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', pickFav);
			add('fa-pick-del', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>', () => pickDelete([...pick.map.values()]));
			bar.lastChild.lastChild.textContent = tr('Delete');
		}
		const anyMail = !!collect && [...pick.map.values()].some((h) => h.mail);
		bar.querySelector('.fa-pick-mail').hidden = !anyMail;
		const filed = [...pick.map.values()].some((h) => h.fileId > 0 && (h.places || []).some((x) => x.id > -2147483648 /* not the private binder */));
		bar.querySelector('.fa-pick-inbox').hidden = !filed;
		bar.querySelector('.fa-pick-file').hidden = !window.FundusFiling.on();
		bar.classList.toggle('fa-pick-five', anyMail || filed);
		bar.classList.toggle('fa-pick-six', filed);
		bar.classList.toggle('fa-pick-wait', pick.wait);
		[...bar.children].forEach((x) => { x.disabled = !pick.map.size && !x.classList.contains('fa-pickdone'); });   // rule 14
		const fav = bar.querySelector('.fa-pick-fav');
		const full = pick.map.size > 0 && pickFavIds().every((id) => window.FundusFav.isOn(id));
		fav.classList.toggle('fa-pick-isfav', full);
		fav.lastChild.textContent = tr(full ? 'No favorite' : 'Favorite');
		[...bar.children].filter((x) => x.fxTip !== x.textContent).forEach((x) => { x.title = x.fxTip = x.textContent; });   // in a very narrow list only the signs show
	}
	/** "Properties" or "File" (rule 11). */
	function pickProps(file) {
		const list = [...pick.map.values()];
		// papers one by one: filing by example. Folders, albums and pictures have nothing to compare: the dialog as before
		if (file && window.FundusPlace && list.length <= 300 && list.every((h) => h.fileId > 0 && h.type !== 'folder' && h.type !== 'album' && !/^(image|video|audio)\//.test(h.mime || ''))) {
			placeOpen(list);
			return;
		}
		const one = list.length === 1 && list[0].fileId > 0 && list[0].type !== 'folder' && list[0].type !== 'album' ? list[0] : null;
		if (one && !file && window.FundusPropsOpen) {
			window.FundusPropsOpen(one);
			return;
		}
		window.FundusPropsMany({
			tr, file, yesClass: 'fa-primary', n: list.length,
			ids: list.flatMap((h) => (h.type === 'folder' ? [] : h.type === 'album' && h.album ? h.album.ids || [] : [h.fileId])),
			folders: list.filter((h) => h.type === 'folder').map((h) => h.path),
			request: (m, path, data) => (m === 'GET' ? api(path) : apiPost(path, data)),
			done: (r) => {
				if (r.failed) {
					toast((r.failed === 1 ? tr('1 entry was not changed.') : tr('{n} entries were not changed.', { n: fmtN(r.failed) })) + '\n' + r.why, 8000);
				} else {
					toast('✓ ' + (r.filed && r.filed.move ? movedText({ n: r.n, name: list[0].title || list[0].name || '', path: r.filed.path }) : r.n === 1 ? tr('1 entry changed') : tr('{n} entries changed', { n: fmtN(r.n) })), 5000);
				}
				st.sig = '';
				search(false, true).then(() => {
					// the server works the filing out in the background: until then the list comes without the new place
					const dirs = list.filter((h) => h.type === 'folder').map((h) => h.path + '/');
					(r.filed ? st.hitList : []).filter((h) => h.type !== 'folder' && (list.some((x) => entryIs(x, h)) || dirs.some((d) => String(h.path).startsWith(d)))).forEach((h) => {
						h.places = (r.filed.move ? [] : h.places || []).filter((p) => p.id !== r.filed.id).concat([{ id: r.filed.id, path: r.filed.path }]);
						h.binders = 1;
						window.FundusDocType.changed(h);
					});
				});
				if (viewer.hit && !$('fa-viewer').hidden && list.some((h) => sameHit(h, viewer.hit)) && r.change.private === undefined) {
					checkViewerGone();   // its title and marks as they are now
				}
			},
		});
	}
	// ------------------------------------------------------------------ filing by example (js/props 03-place.js)
	const placeAsk = (m, path, data) => (m === 'GET' ? api(path) : apiPost(path, data));
	/** The panel for these entries: from a selection of cards and from a right click in the document – one door. */
	function placeOpen(list, word, at) {
		const h = list[0];
		if (/^(image|video)\//.test(h.mime || '') && window.FundusPropsMany && list.length === 1) {
			window.FundusPropsMany({ tr, file: true, yesClass: 'fa-primary', n: 1, ids: [h.fileId], folders: [], request: placeAsk, done: (r) => toast(r.failed ? r.why : '✓ ' + tr('1 entry changed')) });
			return;   // a photo has no words to compare
		}
		const inViewer = () => !!viewer.hit && !$('fa-viewer').hidden;
		const reading = inViewer() && sameHit(viewer.hit, h);
		const order = st.hitList.slice();   // the list as it was: those filed leave it
		const from = order.findIndex((x) => entryIs(x, h));
		window.FundusPlace.open({
			tr, request: placeAsk, yesClass: 'fa-primary', word, at,
			doc: { id: h.fileId, name: h.title || h.name },
			more: list.slice(1).map((x) => x.fileId),
			places: list.length === 1 ? (h.places || []).filter((x) => x.path) : [],
			anchor: () => (inViewer() ? $('fa-viewer') : null),
			next: (r) => {
				// also without the document open: filing starts at the cards (1.3.6.25), on a phone the list covers it
				if (list.length > 1 || from < 0) {
					return null;
				}
				const gone = new Set(r.docs.map((d) => d.id));
				const nx = order.slice(from + 1).concat(order.slice(0, from)).find((x) => x.fileId > 0 && x.type !== 'folder' && x.type !== 'album' && !gone.has(x.fileId) && !isDeleted(x) && ((h.places || []).length > 0 || !(x.places || []).length)
					&& !/^(image|video|audio)\//.test(x.mime || ''));
				return nx ? (up) => {
					window.FundusPlace.close();
					if (pick.on) {   // the chosen card is the one being filed
						pick.map.clear();
						pickSet(nx, true);
						pickPaint();
					}
					if (reading) {
						openHit(nx);
					}
					placeOpen([nx], '', up);
				} : null;
			},
			query: f.q,
			words: f.q === '' ? [] : [...f.q.matchAll(/"([^"]+)"/g)].map((m) => m[1]).concat(st.words || []),
			changed: filingAnew,
		});
	}
	function placeStacks() {
		window.FundusPlace.stacks({ tr, request: placeAsk, yesClass: 'fa-primary', node: 0, closed: () => { st.sig = ''; search(false, true); } });
	}
	// ------------------------------------------------------------------ back into the inbox (1.3.6.8; the server's rules: lib/Service/BinderBack.php)
	const filingPost = (o) => apiPost('/api/binders/alike', o);
	function filingAnew(info) {
		window.FundusFiling.changed(info);
	}
	/** What was moved where, in a sentence. */
	function movedText(i) {
		return i.text || (i.n > 1 ? tr('{n} documents moved to “{path}”', { n: fmtN(i.n), path: i.path }) : tr('“{name}” moved to “{path}”', { name: i.name.length > 60 ? i.name.slice(0, 58) + '…' : i.name, path: i.path }));
	}
	/*
	 * MOVED (1.3.6.20, Jo: "a toast that says it was moved, and the list built anew, so that the file leaves it"). One place for every way there is –
	 * the panel, the properties, several at once, the menus of the filing: whoever changes where papers lie calls FundusFiling.changed(), with what was
	 * moved. The list is asked for anew each time; an entry that lies elsewhere now is not in it any more.
	 */
	if (window.FundusFiling) {
		let soon = 0;
		window.FundusFiling.onChange((info) => {
			seenForget();
			if (!(info && info.away)) {
				changes.f = null;   // changed here: the mark the next answer brings is the new one, not news
			}
			clearTimeout(soon);
			soon = setTimeout(() => {
				st.sig = '';
				search(false, true);
			}, info && info.away ? 400 : 30);
			if (info && !info.away) {
				toast('✓ ' + movedText(info), 5000);
			}
		});
	}
	/** Said, with "Undo" for a while: it brings everything back, deleted binders too. */
	function filingDone(text, token) {
		filingAnew();
		toast(text, 20000, { label: tr('Undo'), run: async () => {
			try {
				await filingPost({ op: 'undo', token });
				toast(tr('Everything is back at its place.'));
			} catch (e) {
				toast(e.message, 6000);
			}
			filingAnew();
		} });
	}
	/**
	 * Held or right-clicked: a binder or tab of the filing. Renaming – for a tab that made itself only where it is a name (a doctor, a sender) – and its
	 * properties. Emptying and deleting stood here until 1.3.6.52; Jo took them out: deleting is the × of the properties, emptying is choosing all and
	 * "Back into the inbox".
	 */
	function filingMenu(node, x, y) {
		const items = node.id > 0 ? [[tr('Rename …'), () => filingRename(node)]] : node.named ? [[tr('Rename or put together …'), () => filingTogether(node)]] : [];
		items.push([tr('Properties …'), () => filingProps(node)]);
		window.FundusPlace.menu(x, y, items, document.body);
	}
	/*
	 * THE PROPERTIES OF A BINDER (1.3.6.53, Jo: "mirror the folders of the settings into the app"): the tree with its rules in the viewer, at the one
	 * right-clicked. One page for the whole time the app is open (js/binders 02-own.js): what is unfolded stays, and it is there at once.
	 *  - Like the help it is a step of its own over an open document: Back returns to that.
	 *  - Right-clicking another binder while it is open moves it there.
	 *  - Locking the private area lets it go (privacyShut()): it may name private folders.
	 */
	const fprops = { page: null, hit: null, id: 0 };
	function filingProps(node) {
		if (!fprops.page) {
			window.FundusFolder.from(foldersPick);
			fprops.page = window.FundusFilingPage({
				t: tr, request: placeAsk, fileUrl: D.api + '/api/binders/export',
				msg: { set textContent(s) { if (s) { toast(s, 6000); } } },   // what went wrong, and what became of a file: nothing is said to be saved here (Jo, 1.3.6.48)
				show: filingDocs,
				deleted: (r) => filingDone(tr('“{name}” deleted', { name: r.name }) + (r.n ? ' · ' + tr('{n} into the inbox', { n: fmtN(r.n) }) : ''), r.token),
				onDraw: (i) => {
					const n = i.nodes.find((x) => x.id === fprops.id);
					if (fprops.hit) {
						fprops.hit.priv = (i.privateFolders || []).length > 0;
						if (n) {
							fprops.hit.sub = tr('Filing') + ' › ' + n.path;   // renamed or moved meanwhile
							if (viewer.hit === fprops.hit) {
								viewerSub(viewer.hit);
							}
						}
					}
				},
			});
		}
		const page = fprops.page;
		fprops.id = node.id;
		const open = viewer.mode === 'filing' && !$('fa-viewer').hidden && !viewer.leaving;
		const way = tr('Filing') + ' › ' + (st.abl ? st.abl.pathOf(node) : node.name);
		const at = () => page.at(node.id).catch((e) => toast(e.message, 6000));
		if (open) {
			viewer.hit.sub = way;
			viewerSub(viewer.hit);
			at();
			return;
		}
		viewerStepIn(() => {   // may ask first (unsaved text)
			fprops.hit = { type: 'filing', fileId: 0, path: '', name: tr('Properties'), title: tr('Properties'), sub: way, page, priv: !!(fprops.hit && fprops.hit.priv) };
			openViewer(fprops.hit, 'filing');
			at();
		});
	}
	/** The documents of a binder, from its number in the properties: in the list. One column: the list lies below, so the viewer goes. */
	function filingDocs(n) {
		if (!isSplit()) {
			closeViewer();
		}
		f.q = '';
		$('fa-q').value = '';
		save();
		qClearUi();
		st.abl.openId(n.id, n.path);
	}
	async function filingRename(node) {
		const a = await window.FundusAsk({ tr, title: node.inside ? tr('Rename tab') : tr('Rename filing binder'), input: { value: node.name, label: tr('Name') }, ok: tr('Rename'), cancel: tr('Cancel') });
		const name = a.ok ? String(a.value || '').trim() : '';
		if (!name || name === node.name) {
			return;
		}
		try {
			await apiPost('/api/binders', { op: 'set', id: node.id, name, quick: true });   // saved, not counted (js/ask 07-nowait.js, rule 2)
			filingAnew();
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/** A tab that made itself: called otherwise wherever the name stands; called like another one, both are one (lib/Service/BinderOrder.php, rule 2). */
	async function filingTogether(node) {
		let l = null;
		try {
			l = await filingPost({ op: 'beside', node: node.id });
		} catch (e) {
			toast(e.message, 6000);
			return;
		}
		const a = await window.FundusAsk({ tr, title: tr('Rename or put together'), input: { value: l.name, label: tr('Name') },
			select: l.others.length ? { label: tr('Put together with'), value: '', options: [['', '–']].concat(l.others.map((x) => [x, x])) } : null, ok: tr('Apply'), cancel: tr('Cancel') });
		const name = a.ok ? String(a.selected || a.value || '').trim() : '';
		if (!name || name === l.name) {
			return;
		}
		try {
			await filingPost({ op: 'tab', node: node.id, a: name });
			filingAnew();
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/** The chosen ones out of the filing: into the inbox, whatever places they had. */
	async function pickInbox() {
		const ids = [...pick.map.values()].filter((h) => h.fileId > 0 && (h.places || []).length).map((h) => h.fileId);
		try {
			const r = await filingPost({ op: 'inbox', ids });
			filingDone(r.n === 1 ? tr('1 entry back in the inbox') : tr('{n} entries back in the inbox', { n: fmtN(r.n) }), r.token);
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/**
	 * The words marked in the document. A PDF lays its text in pieces, sometimes letter by letter, and the browser puts a line break between them:
	 * pieces that touch each other are one word, a gap or another line is a space.
	 */
	function markedWords() {
		const sel = window.getSelection();
		if (!sel || !sel.rangeCount || sel.isCollapsed) {
			return '';
		}
		const r = sel.getRangeAt(0);
		const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
		const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let out = '';
		let last = null;
		for (let n = w.nextNode(); n && out.length < 2000; n = w.nextNode()) {
			if (!r.intersectsNode(n)) {
				continue;
			}
			const part = document.createRange();
			part.setStart(n, n === r.startContainer ? r.startOffset : 0);
			part.setEnd(n, n === r.endContainer ? r.endOffset : n.data.length);
			const t = part.toString();
			if (!t) {
				continue;
			}
			const b = part.getBoundingClientRect();
			const near = last && Math.abs(b.top - last.top) < b.height / 2 && b.left - last.right < b.height * 0.18;
			out += (last && !near ? ' ' : '') + t;
			last = b;
		}
		return out.replace(/\s+/g, ' ').trim();
	}
	/** Right click in an open document: file it, or what is marked in it must be on the others. Pictures, videos and links keep the browser's menu. */
	function placeMenu() {
		// the panel is open: what is marked with the mouse in the document beside it is taken over (1.3.6.8). Fingers mark in the panel
		$('fa-viewer-frame').addEventListener('pointerup', (e) => {
			if (e.pointerType === 'touch' || e.button !== 0 || !window.FundusPlace || !window.FundusPlace.isOpen()) {
				return;
			}
			setTimeout(() => {   // a double click selects its word a moment later
				const word = markedWords();
				if (word && word.length <= 160 && /[\p{L}\p{N}]/u.test(word)) {
					window.FundusPlace.word(word);
					window.getSelection().removeAllRanges();
				}
			}, 30);
		});
		$('fa-viewer-frame').addEventListener('contextmenu', (e) => {
			const h = viewer.hit;
			if (!window.FundusPlace || !window.FundusFiling.on() || !h || !(h.fileId > 0) || !['pdf', 'text', 'mail', 'office'].includes(viewer.mode) || (e.target.closest && e.target.closest('a[href], img, video, input, textarea'))) {
				return;
			}
			const word = markedWords();
			const items = [];
			if (word && word.length <= 160) {
				const short = word.length > 40 ? word.slice(0, 38) + '…' : word;
				items.push([/^(?:19|20)\d\d$/.test(word) ? tr('File by year …') : tr('File all with “{words}” …', { words: short }), () => window.FundusPlace.word(word, true) || placeOpen([h], word)]);
			}
			items.push([tr('File away …'), () => placeOpen([h])]);
			if (word) {
				items.push([tr('Copy'), () => navigator.clipboard && navigator.clipboard.writeText(String(window.getSelection()))]);
			}
			e.preventDefault();
			window.FundusPlace.menu(e.clientX, e.clientY, items, document.body);
		});
	}
	/** The whole list (rule 4); once more: none. */
	async function pickAll() {
		const key = lastKey();
		if (pick.busy) {
			return;
		}
		if (pickFull()) {
			pickNone();   // the circles stay: rule 14
			return;
		}
		if (st.more || st.partOf || st.total > PICK_MAX) {
			toast(tr('At most {n} entries at once – please narrow the list first, e.g. with the filter or a search term.', { n: fmtN(PICK_MAX) }), 6000);
			return;
		}
		let hits = st.hitList.slice();
		const mine = ++pick.load;
		if (st.shownKey !== key || !st.end[1] || !st.end[-1]) {
			pick.busy = true;
			pickPaint();
			try {
				hits = [];
				for (let d = null; !d || d.rest;) {
					d = await listAsk(st.lastQs, d ? { ...cursorOf('after', hits[hits.length - 1]), offset: hits.length, limit: 100 } : { offset: 0, limit: 100 });
					hits.push(...d.hits.filter((x) => !hits.some((o) => entryIs(o, x))));
					if (mine !== pick.load || !d.hits.length || hits.length > PICK_MAX) {
						break;
					}
				}
			} catch (e) {
				hits = null;
			}
			pick.busy = false;
		}
		if (mine !== pick.load || !pick.on || key !== lastKey()) {
			pickPaint();
			return;   // ended, or another list meanwhile
		}
		if (!hits) {
			toast(tr('That did not work. Please try again.'));
		} else {
			hits.filter((x) => !isDeleted(x)).forEach((x) => pickSet(x, true));
			pick.all = key;
		}
		pickPaint();
	}
	/** Mails into clips: the collect dialog with them. */
	function mailCollect(mails) {
		if (collect && mails.length) {
			closeOverlays();
			collect.open({ mails });
		}
	}
	function pickFavIds() {
		return [...pick.map.values()].flatMap((h) => (h.type === 'album' && h.album ? h.album.ids || [] : h.fileId > 0 ? [h.fileId] : []));
	}
	function pickFav() {
		const ids = pickFavIds();
		const on = !ids.every((id) => window.FundusFav.isOn(id));
		window.FundusFav.setMany(ids, on);
		pickPaint();
		const n = pick.map.size;
		toast(n === 1 ? tr(on ? 'Added to the favorites.' : 'Removed from the favorites.') : tr(on ? '{n} entries added to the favorites.' : '{n} entries removed from the favorites.', { n: fmtN(n) }));
	}

	// ------------------------------------------------------------------ deleting
	/** "9 files, 2 mails and 1 folder with 14 files" */
	function pickWhat(list, files) {
		const mails = list.filter((h) => h.mail).length;
		const dirs = list.filter((h) => h.type === 'folder').length;
		const docs = list.length - mails - dirs;
		const parts = [];
		if (docs) {
			parts.push(docs === 1 ? tr('1 file') : tr('{n} files', { n: fmtN(docs) }));
		}
		if (mails) {
			parts.push(mails === 1 ? tr('1 mail') : tr('{n} mails', { n: fmtN(mails) }));
		}
		if (dirs) {
			const f1 = files === 1 ? tr('with 1 file in it') : files ? tr('with {n} files in it', { n: fmtN(files) }) : tr('(empty)');
			parts.push((dirs === 1 ? tr('1 folder') : tr('{n} folders', { n: fmtN(dirs) })) + ' ' + f1);
		}
		return parts.join(', ');
	}
	/** Asks, takes them out of the list and deletes after UNDO_MS (rule 6). Also for one full folder (the swipe). */
	async function pickDelete(list) {
		const can = list.filter((h) => window.FundusMail.deletable(h) && !(h.mail && !h.mail.del));
		if (pickDelete.busy) {
			return;
		}
		if (!can.length) {
			toast(tr('These entries cannot be deleted here: they belong to someone else, are albums, or deleting mails is switched off in the personal settings.'), 7000);
			return;
		}
		pickDelete.busy = true;
		try {
			const dirs = can.filter((h) => h.type === 'folder').map((h) => h.path);
			const look = await apiPost('/api/delete/look', { folders: dirs });
			const files = Object.values(look.files || {}).reduce((a, b) => a + b, 0);
			const text = [pickWhat(can, files) + '.'];
			if (can.some((h) => !h.mail)) {
				text.push(look.trash ? tr('Files and folders go into Nextcloud’s trash bin.') : tr('Nextcloud’s trash bin is switched off: files and folders are gone for good.'));
			}
			if (can.some((h) => h.mail)) {
				text.push(tr('Mails go into the trash folder of the mail server.'));
			}
			const stay = list.length - can.length;
			if (stay) {
				text.push(stay === 1 ? tr('1 more entry stays: it cannot be deleted here.') : tr('{n} more entries stay: they cannot be deleted here.', { n: fmtN(stay) }));
			}
			const one = can.length === 1 ? can[0].title || can[0].name : '';
			const a = await window.FundusAsk({
				tr, danger: true, title: one ? tr('Delete “{name}”?', { name: one }) : tr('Delete {n} entries?', { n: fmtN(can.length) }),
				text: text.join('\n'), ok: tr('Delete'), cancel: tr('Cancel'),
			});
			if (a.ok) {
				pickFlush();   // one still waiting: now
				pickLeave(can);   // also those not loaded; what cannot be deleted stays chosen
				pickGone(can);
			}
		} catch (e) {
			if (!signedOut(e)) {
				toast(tr('That did not work. Please try again.'));
			}
		} finally {
			pickDelete.busy = false;
		}
	}
	/** Queue of the deletions: what waits for "Undo" (list) – sent when the page goes (FundusLeave) as one request. */
	const pickQ = { list: [], busy: false, now: null, timer: 0, run: Promise.resolve() };
	function pickGone(hits) {
		// with a folder goes what lies in it, also where it stands in the list by itself
		const dirs = hits.filter((h) => h.type === 'folder').map((h) => h.path + '/');
		const along = st.hitList.filter((x) => !x.mail && dirs.some((d) => String(x.path).startsWith(d)) && !hits.some((h) => entryIs(h, x)));
		const all = hits.concat(along);
		all.forEach((h) => {
			justDeleted.set(h.path, { t: 0, id: h.fileId });
			const li = rowOf(h);
			listDrop(h);
			if (li) {
				li.remove();
			}
		});
		if (viewer.hit && !$('fa-viewer').hidden && all.some((h) => sameHit(h, viewer.hit))) {
			nav.viewer = false;
			closeViewerNow();
		}
		st.sig = '';
		search(false, true);
		pickQ.list.push({ hits, along });
		pickQ.timer = setTimeout(pickFlush, UNDO_MS);
		toast(hits.length === 1 ? tr('“{name}” deleted', { name: hits[0].title || hits[0].name }) : tr('{n} entries deleted', { n: fmtN(hits.length) }), UNDO_MS - 300, { label: tr('Undo'), run: pickUndo });
	}
	function pickBack(job) {
		job.forEach((h) => justDeleted.delete(h.path));
		st.sig = '';
		search(false, true);
	}
	function pickUndo() {
		clearTimeout(pickQ.timer);
		const j = pickQ.list.pop();
		if (j) {
			pickBack(j.hits.concat(j.along));
			toast(tr('Nothing was deleted.'));
		}
	}
	const pickItem = (h, i) => ({ k: String(i), id: h.fileId, path: h.path, folder: h.type === 'folder' });
	/** What was confirmed is deleted now. → when it is done */
	function pickFlush() {
		clearTimeout(pickQ.timer);
		const jobs = pickQ.list.splice(0);
		jobs.forEach((j) => {
			pickQ.run = pickQ.run.then(() => pickRun(j));
		});
		return pickQ.run;
	}
	async function pickRun(job) {
		const all = job.hits;
		let open = all.map(pickItem);
		const done = [];
		const failed = [];
		pickQ.busy = true;
		pickQ.now = job;
		delQ.last = Date.now();
		while (open.length) {
			try {
				const r = await apiPost('/api/delete', { items: open.slice(0, 200) });
				const ok = new Set(r.done);
				const bad = new Map(r.failed.map((x) => [x.k, x.why]));
				if (!ok.size && !bad.size) {
					throw new Error('error');
				}
				open.filter((x) => ok.has(x.k)).forEach((x) => done.push(all[x.k]));
				open.filter((x) => bad.has(x.k)).forEach((x) => failed.push({ h: all[x.k], why: bad.get(x.k) }));
				open = open.filter((x) => !ok.has(x.k) && !bad.has(x.k));
				if (open.length) {
					toast(tr('Deleting … {n} of {m}', { n: fmtN(done.length), m: fmtN(all.length) }), 30000);
				}
			} catch (e) {
				open.forEach((x) => failed.push({ h: all[x.k], why: e.message }));
				open = [];
			}
		}
		pickQ.busy = false;
		pickQ.now = null;
		delQ.last = Date.now();
		done.concat(job.along).forEach((h) => justDeleted.set(h.path, { t: Date.now(), id: h.fileId }));
		setTimeout(refreshIfPending, 3100);
		if (!failed.length) {
			if (done.length > 1 || !pickQ.list.length) {
				toast(window.FundusMail.doneText(done, tr));
			}
			return;
		}
		// rule 7: back in the list, chosen, with the reason (a private one without its name)
		pickBack(failed.map((x) => x.h).concat(job.along));
		const x = failed[0];
		const why = pickWhy(x);
		const name = x.h.priv ? '' : tr('“{name}”:', { name: x.h.title || x.h.name }) + ' ';
		toast((failed.length === 1 ? tr('1 entry was not deleted.') : tr('{n} entries were not deleted.', { n: fmtN(failed.length) })) + '\n' + name + why, 9000);
		if (!pick.map.size && listInView() && !failed.some((f1) => f1.h.priv && !privacy.open)) {
			pickStart();
			failed.forEach((f1) => pickSet(f1.h, true));
			pickPaint();
		}
	}
	function pickWhy(x) {
		const s = String(x.why || '');
		if (x.h.mail) {
			return window.FundusMail.trashError(new Error(s), tr);
		}
		return /not yours/.test(s) ? tr('It belongs to someone else, or Nextcloud does not allow it.')
			: /private/.test(s) ? tr('It holds something private. Please unlock the private area first.')
			: /changed/.test(s) ? tr('Another file has this name by now.')
			: /locked/.test(s) ? tr('It is in use at the moment. Please try again later.')
			: tr('That did not work. Please try again.');
	}
	// a page that goes may send 64 KB: files by their number alone, so 2000 fit
	const pickShort = (h, i) => (h.type === 'folder' ? pickItem(h, i) : { k: String(i), id: h.fileId });
	window.FundusLeave(pickQ, (job) => [D.api + '/api/delete', { method: 'POST', body: JSON.stringify({ items: job.hits.map(pickShort) }),
		headers: { 'Content-Type': 'application/json', requesttoken: st.token || '', 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' } }]);

	function pickSetup() {
		placeMenu();
		const on = (type, run) => $('fa-results').addEventListener(type, (e) => {
			const c = e.target instanceof Element && e.target.closest('.fa-pick-c');
			const li = c && c.closest('#fa-results > li');
			if (li && li.fxHit) {
				e.stopPropagation();   // no swipe, no long press, no pull to refresh, not the card's own tap
				run(c, li.fxHit, e);
			}
		}, { capture: true, passive: type === 'touchstart' });
		on('touchstart', () => {});
		on('pointerdown', (c, h, e) => pick.on && e.button === 0 && pickDraw(c, h, e));
		on('click', (c, h, e) => {   // shown while selecting only
			if (pickDraw.moved) {
				pickDraw.moved = false;
				return;
			}
			pickTap(h, e);
		});
		window.FundusFav.onChange(() => pick.on && pickPaint());
		// iOS may end an app in the background without a word: what was confirmed goes now
		document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && pickQ.list.length && pickFlush());
	}

