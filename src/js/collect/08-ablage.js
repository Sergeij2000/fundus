//@@ collect.js – the browsing view of the filing, shared by the app and the Fundus page (1.2.7.12)
/*
 * Browsing the filing like a Leitz binder (1.2.7.12, Jo): the line above the list ("2.000+ entries · newest
 * first") gets a small "Filing ›" in front; a tap shows the binders and the inbox as cards above the list.
 * Inside a binder the line becomes the way there ("Filing › Vehicles › B-XY123", each part a step back) with a
 * "←" in front: a tap one step up, a long press to the top of the filing, at the top back to the ordinary list.
 * The list shows what lies in the node itself (in none of its tabs); something searched is searched in the node
 * with all its tabs, and the cards stay and carry the matches in each instead of all documents (1.3.6.22, Jo: with a word left in the search
 * field the filing "did not open"): those without any are not shown, nor named (1.3.6.23, Jo). The number of
 * documents is always in the line, in brackets. The filter chips stay the filter's own (Jo: no mixing).
 *   FundusAblage({ tr, get(url) → Promise(json), box, list, onChange(), relabel(), redrawLine(), searching() }) → controller:
 *     active(), atTop(), params(q) → { binder, loose } for /api/search, line(countEl, totalText) → the line,
 *     openId(id), go(places, anchorEl), placeholder(text), refresh()
 */
(function () {
	'use strict';

	const ICON = {
		folders: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 21h12a2 2 0 0 0 2-2v-8"/></svg>',
		folder: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
		lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
		tab: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>',
		inbox: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z"/></svg>',
		back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
	};
	const INBOX = 'inbox';   // the inbox as a step of the way
	const PRIVATE = -2147483648;   // the binder "Private"; its tabs lie below (PrivateBinder.php)

	window.FundusAblage = function (o) {
		const tr = o.tr;
		const box = o.box;
		let way = null;      // null: the ordinary list; []: the top of the filing; else [{id, name}] down to the node
		let hits = null;     // searched: { at: place, n: matches per card } of the last answer
		let view = null;     // the answer of /api/binders/browse for where we are
		let seq = 0;
		let longAt = 0;      // when "←" was held last
		let stale = false;
		/*
		 * A place not seen before (1.3.2.3): its documents wait until its tabs are known – else they were pushed down by
		 * the whole height of the tabs a moment later; at most 2.5 s.
		 */
		let ready = Promise.resolve();
		let isReady = () => {};
		let prefetched = false;   // the list's count is of the place before (its answer not there yet)
		// what each node looked like last (1.2.7.13, Jo: it has to appear at once): shown at once, then brought up to date
		const memo = new Map();
		const MEMO_KEY = 'fundus-ablage-top';
		/*
		 * The filing switched off (FilingSwitch.php, rule 5): what is left is the binder "Private" while it is open. There is no top to go to then – the way
		 * begins with the binder itself, and in front of the list stands its name instead of "Filing".
		 */
		const off = () => !window.FundusFiling.on();
		try {
			if (off()) {
				localStorage.removeItem(MEMO_KEY);
			}
			const top = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null');
			if (top && Array.isArray(top.kids)) {
				memo.set(0, top);
			}
		} catch (e) {
			// no storage: the first look waits for the server
		}
		/*
		 * "Filing ›" is not there as long as the filing is being worked out after the app was opened (1.3.6.58, Jo: it showed "(0)" and nothing came of it). Two say so:
		 * the progress (working()) and the filing's own first answer, "pending" with no earlier numbers. Once it has been there it stays for this visit: a count
		 * in between – a rule changed, new mail – has the last numbers to show. How it was is remembered, so that it does not flash up when opened again.
		 */
		const BUSY_KEY = 'fundus-ablage-busy';
		const busy = { by: false, bare: false, answered: false, was: false, settled: false };
		try {
			busy.was = localStorage.getItem(BUSY_KEY) === '1';
		} catch (e) {
			// not remembered: it may be there for a moment
		}
		// (1.3.6.72, Jo: the last filing is to be there at the start) The last result is kept, here and on the server: with its numbers there is something to
		// show, and "Filing ›" is there at once, whatever is being counted behind it
		const known = () => {
			const top = memo.get(0);
			return !!top && !top.quick && (top.kids || []).some((k) => k.count > 0);
		};
		const hidden = () => !busy.settled && !known() && (busy.by || busy.bare || busy.was);
		/** Is this answer worth keeping? One from before a change as well, as long as it has all its numbers: it is shown first and then brought up to date. */
		const whole = (r) => !r.pending || (!!r.old && !(r.kids || []).some((k) => k.count === null));
		const busyNow = (now) => {
			const before = hidden();
			Object.assign(busy, now);
			if (now.by !== undefined || now.bare !== undefined) {
				busy.was = busy.was && !(busy.answered && !busy.by && !busy.bare);
			}
			busy.settled = busy.settled || (busy.answered && !busy.by && !busy.bare);
			try {
				localStorage.setItem(BUSY_KEY, hidden() ? '1' : '');
			} catch (e) {
				// as above
			}
			if (hidden() !== before && o.redrawLine) {
				setTimeout(() => o.redrawLine(), 0);
			}
		};
		// whether the user has filing binders at all (1.2.7.38, Jo): without any, "Filing ›" is not shown – it would only
		// lead to the inbox; null: not known yet (first visit), shown until the server says
		const hasBinders = () => {
			const top = memo.get(0);
			return top ? (top.kids || []).length > 0 : null;
		};
		const keep = (id, r) => {
			const before = id === 0 ? hasBinders() : null;
			memo.set(id, r);
			if (id === 0 && hasBinders() !== before && o.redrawLine) {
				setTimeout(() => o.redrawLine(), 0);
			}
			if (id === 0) {
				try {
					// "Private" is kept nowhere in the browser (PrivateBinder, rule 6)
					localStorage.setItem(MEMO_KEY, JSON.stringify(Object.assign({}, r, { kids: (r.kids || []).filter((k) => !k.priv) })));
				} catch (e) {
					// full or not allowed: only for this visit
				}
			}
		};
		/** The nodes below, fetched quietly so a tap on them shows at once (the server keeps its counts). */
		let warmQ = [];
		const aged = new Set();   // kept, but from before a count that was still under way
		let warming = false;
		let ahead = 0;
		const warm = (ids) => {
			warmQ = ids.filter((id) => !memo.has(id) || aged.has(id)).slice(0, 40);   // (from before a count: once more when that is through, and their lists then)
			ahead = 12;   // so many lists: the server has others to answer, too
			if (warming) {
				return;
			}
			warming = true;
			const next = () => {
				const id = warmQ.shift();
				if (id === undefined) {
					warming = false;
					return;
				}
				o.get('/api/binders/browse?id=' + id).then((r) => {
					if (whole(r)) {
						keep(id, r);
					}
					aged[r.pending ? 'add' : 'delete'](id);
					return !r.pending && r.loose > 0 && !r.priv && o.listAhead && ahead-- > 0 ? o.listAhead(paramsOf(id)) : null;   // and what one sees first in it
				}).catch(() => {}).then(() => setTimeout(next, 30));
			};
			setTimeout(next, 300);
		};
		const el = (tag, cls, text) => {
			const n = document.createElement(tag);
			if (cls) {
				n.className = cls;
			}
			if (text !== undefined) {
				n.textContent = text;
			}
			return n;
		};
		const here = () => (way && way.length ? way[way.length - 1] : null);

		/*
		 * Where the list stood, per place (1.2.7.51, Jo: back from a binder or tab the list as it was – like back from a
		 * document): kept when leaving a place, set again when coming back up to it, once the list is there.
		 */
		const ys = new Map();
		let restoreY = null;
		/*
		 * The list itself is kept as well (1.3.2.1, Jo: back in the binder its tabs stood at the top for a moment, then
		 * jumped to where they were – the place was only set once the list had come from the server). Back up it is there
		 * at once, at its place, as when going back from an album; what changed meanwhile is brought up to date quietly.
		 */
		const lists = new Map();
		let holdY = null;    // to stay there while the cards are drawn anew; the reader's own scrolling ends it
		let holdT = 0;
		const hold = (y) => {
			holdY = y;
			clearTimeout(holdT);
			holdT = setTimeout(() => {
				holdY = null;
			}, 3000);
			settle();
		};
		/*
		 * Scrolled by hand since the place was opened (1.3.2.9, Jo: right after opening the filing the list jumped back to
		 * its top): its list, coming a moment later, then does not start from the top.
		 */
		let read = false;
		/** Nothing of its own follows the cards here (the top; a binder with tabs only): the list left behind goes at once. */
		const bare = () => !!view && way !== null && !(o.searching && o.searching()) && (!way.length || (here().id !== INBOX && view.loose === 0));
		const settle = () => {
			if (holdY !== null && Math.abs(o.scrollY() - holdY) > 1) {
				o.scrollTo(holdY);
			}
		};
		['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => {
			holdY = null;
			read = true;
		}, { capture: true, passive: true }));
		const placeKey = (w) => (w === null ? 'list' : w.length ? String(w[w.length - 1].id) : 'top');
		/*
		 * The binder or tab opened last (1.2.7.52, Jo: marked with the gold frame like the document opened last in the
		 * list – one door): the one gone into, or back up the one come from; kept for the next visit.
		 */
		const LAST_KEY = 'fundus-ablage-last';
		let lastNode = '';
		try {
			lastNode = localStorage.getItem(LAST_KEY) || '';
		} catch (e) {
			lastNode = '';
		}
		const markLast = (id) => {
			lastNode = String(id);
			try {
				localStorage.setItem(LAST_KEY, lastNode);
			} catch (e) {
				// only for this visit
			}
		};
		/** Where we are changed: its tabs from the server, then the host searches anew. */
		async function go(next) {
			if (next !== null && !next.length && off()) {
				next = null;
			}
			if (o.scrollY) {
				holdY = null;
				if (!o.list || !o.list.classList.contains('fx-abl-wait')) {   // (left before its own list was there: what was kept of it before stays)
					ys.set(placeKey(way), o.scrollY());
					lists.delete(placeKey(way));
					const sn = o.keepList ? o.keepList() : null;
					if (sn) {
						lists.set(placeKey(way), sn);
						if (lists.size > 8) {
							lists.delete(lists.keys().next().value);
						}
					}
				}
				// back up (to a place on the way there, the top or the ordinary list): to where it stood
				const up = next === null || (way !== null && next.length < way.length && next.every((x, i) => way[i] && String(way[i].id) === String(x.id)));
				restoreY = up && ys.has(placeKey(next)) ? ys.get(placeKey(next)) : null;
			}
			if (next !== null && next.length && (way === null || next.length > way.length)) {
				markLast(next[next.length - 1].id);   // gone into
			} else if (way !== null && next !== null && way.length > next.length) {
				markLast(way[next.length].id);   // back up: the one come from, on the place shown now
			}
			way = next;
			const mine = ++seq;
			clearTimeout(againT);
			broke = 0;
			listOld = false;
			read = false;
			const h = here();
			const id = h ? h.id : 0;
			view = way === null ? null : (h && h.id === INBOX ? { path: [], kids: [], count: 0, loose: 0, inbox: null } : memo.get(id) || null);
			stale = way !== null;
			isReady();
			if (way !== null && !view) {
				ready = new Promise((res) => {
					isReady = res;
					setTimeout(res, 2500);
				});
			}
			const kept = restoreY !== null ? lists.get(placeKey(next)) : null;
			draw();
			if (kept && o.putList && o.putList(kept)) {
				const y = restoreY;
				restoreY = null;
				stale = false;
				if (o.list) {
					o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
				}
				if (o.redrawLine) {
					o.redrawLine();
				}
				if (o.relabel) {
					o.relabel();
				}
				hold(y);
				o.onChange(true);
			} else {
				leave();
			}
			if (way === null || (h && h.id === INBOX)) {
				return;
			}
			await names(id, h, mine);
		}
		/** Another place whose list must first come from the server. */
		function leave() {
			if (o.list) {
				o.list.classList.toggle('fx-abl-bare', bare());
				o.list.classList.add('fx-abl-wait');   // the list of the place before: dimmed, a spinner, until the new one is there
			}
			if (o.redrawLine) {
				o.redrawLine();   // "←" and the way at once – the count follows with the list
			}
			o.onChange(false);
			if (restoreY !== null) {
				o.scrollTo(restoreY);   // as far as the cards reach, before anything is seen at the top; the rest with the list
			}
		}
		/*
		 * THE FILING STILL BEING WORKED OUT (1.3.5.5, Jo: a new one stood there with 0 entries and without tabs, and
		 * nothing ever changed that). After a change of the rules the server counts everything anew, on a large stock for a
		 * minute or more; what it answers meanwhile is from before the change. It says so now ("pending" with the tabs,
		 * "filingPending" with the list, js/app/03-search.js), and the place we are in is asked for again until it is there –
		 * tabs and list both. Also when the answer broke off: the names stood there with "…" for good.
		 * Every way to a place ends here (names(), pending()); nobody else asks again.
		 * Since 1.3.6.42 (Jo: working it out blocked browsing) no answer waits for the count: the server gives the last result ("pending", "old") and one
		 * request of its own, count(), has it work the new one out. What one stands in is asked for again when that is through.
		 * Tests: tests/ui/ablage_pending.js, ablage_kept.js.
		 */
		let counting = null;
		let sore = 0;   // counts that failed in a row: asked for ever later, in the end not any more
		/** The one place that has the server count. → its answer for the top, null: failed */
		const count = () => counting || (counting = o.get('/api/binders/browse?work=1&id=0').then((r) => {
			sore = 0;
			if (!r.pending) {
				keep(0, r);
			}
			return r;
		}, () => {
			sore++;
			return null;
		}).finally(() => { counting = null; }));
		let againT = 0;
		let listOld = false;   // the list too came from before the change: asked for anew with the tabs
		let broke = 0;         // answers broken off in a row: asked again ever later, in the end not any more
		function again(id, h, mine, failed) {
			clearTimeout(againT);
			broke = failed ? broke + 1 : 0;
			if (broke > 7) {
				return;
			}
			const look = () => {
				if (mine !== seq || way === null) {
					return;
				}
				if (document.hidden) {
					againT = setTimeout(look, 3000);   // not while nobody looks
					return;
				}
				names(id, h, mine);
			};
			if (failed) {
				againT = setTimeout(look, Math.min(60000, 1500 * 2 ** broke));
				return;
			}
			if (sore > 7) {
				return;
			}
			count().then((r) => {
				if (mine === seq) {   // another request at it, or failed: in a while
					clearTimeout(againT);
					againT = setTimeout(look, r && !r.pending ? 0 : r ? 3000 : Math.min(60000, 1500 * 2 ** sore));
				}
			});
		}
		/** The tabs of the place from the server: names and numbers as they are now. */
		async function names(id, h, mine) {
			try {
				if (!view) {
					// nothing seen here yet: the names first (no counting), the numbers right after
					o.get('/api/binders/browse?quick=1&id=' + id).then((q) => {
						if (mine === seq && !view) {
							view = q;
							draw();
							settle();
						}
					}).catch(() => {});
				}
				const r = await o.get('/api/binders/browse?id=' + id);
				if (whole(r)) {
					keep(id, r);   // never the unfinished one: it would be shown first at every visit
				}
				if (mine !== seq) {
					return;
				}
				if (r.pending) {
					listOld = true;
					view = r;
					draw();
					settle();
					again(id, h, mine);
					return;
				}
				view = r;
				if (h && Array.isArray(r.path) && r.path.length) {
					way = r.path.map((p) => ({ id: p.id, name: p.name }));   // the names as they are now
				}
				draw();
				if (o.redrawLine) {
					o.redrawLine();
				}
				settle();
				warm((r.kids || []).map((k) => k.id));
				if (o.relabel) {
					o.relabel();   // the search field's hint with the real name
				}
				if (listOld) {
					listOld = false;
					o.onChange(true);   // where it stands: only brought up to date
				}
			} catch (e) {
				if (mine === seq && h && e && e.status === 422) {   // it is no more – put together with another, an alias now: out of it, to what it lay in (1.3.6.44)
					memo.delete(id);
					go(way.slice(0, -1));
					return;
				}
				if (mine === seq && !view) {
					view = { path: [], kids: [], count: 0, loose: 0, inbox: null, error: true };
					draw();
				}
				if (mine === seq) {
					again(id, h, mine, true);
				}
			}
		}

		/**
		 * A tab's name: whole as long as there is room. One ending in a long number (an account, a contract) is cut in front of its last digits
		 * when the line is too narrow, for these tell it from the others (1.3.6.17). The text itself always stays whole.
		 */
		const nameIn = (n, name) => {
			const m = /^(.*?)((?:\d ?){5}\d)$/.exec(name);
			if (!m || !/\d ?\d$/.test(m[1].trimEnd())) {
				n.textContent = name;
				return n;
			}
			n.classList.add('fx-abl-num');
			n.title = name;
			n.append(el('span', '', m[1]), el('span', '', m[2]));
			return n;
		};
		/** The number for the line: of the list where it is searched, filtered or the inbox, else all in the node with its tabs; '' while not known. */
		const numberHere = (total) => {
			const h = here();
			if ((o.searching && o.searching()) || (o.narrowed && o.narrowed()) || (h && h.id === INBOX)) {
				return stale ? '' : String(total);
			}
			// (kept by a version before 1.3.6.22: the top had none)
			if (!view || (view.pending && !view.old) || view.quick || typeof view.count !== 'number' || (!h && !view.count && ((view.kids || []).some((k) => k.count > 0) || view.inbox > 0))) {
				return '';
			}
			return Number(view.count).toLocaleString();
		};
		/** The cards above the list: the inbox and the binders at the top, a node's tabs inside it. */
		function draw() {
			box.textContent = '';
			const asked = !!(o.searching && o.searching());
			const found = asked && hits && hits.at === placeKey(way) ? hits.n : null;
			// searched: the cards come with the matches; before the first answer, and in the inbox, there are none
			box.hidden = way === null || (asked && !found);
			if (way !== null && view) {
				isReady();   // the list may come – also when there are no cards to wait for
			}
			if (way === null || !view || box.hidden) {
				return;
			}
			if (o.list && o.list.classList.contains('fx-abl-wait')) {
				o.list.classList.toggle('fx-abl-bare', bare());   // known a moment later
			}
			const list = el('ul', 'fx-abl-nodes');
			const card = (icon, name, n, onTap, cls, id, node) => {
				const li = el('li');
				const b = el('button', 'fx-abl-node' + (cls ? ' ' + cls : '') + (id !== undefined && String(id) === lastNode ? ' fx-abl-last' : ''));
				b.type = 'button';
				const ic = el('span', 'fx-abl-ic');
				ic.innerHTML = ICON[icon];
				const nm = nameIn(el('span', 'fx-abl-name'), name);
				const cnt = el('span', 'fx-abl-count', n === null || n === undefined || n < 0 ? '…' : Number(n).toLocaleString());
				b.append(ic, nm, cnt);
				b.addEventListener('click', onTap);
				if (node && o.nodeMenu) {
					// rename, properties (1.3.6.8, 1.3.6.53): held, on a computer the right button – as with the cards of the list
					let at = null;
					const menu = () => at && o.nodeMenu(node, at[0], at[1]);
					b.addEventListener('pointerdown', (e) => { at = [e.clientX, e.clientY]; });
					b.addEventListener('contextmenu', (e) => {
						e.preventDefault();
						if (e.pointerType !== 'touch') {
							at = [e.clientX, e.clientY];
							menu();
						}
					});
					if (window.FundusLongPress) {
						window.FundusLongPress(b, menu);
					}
					b.title = tr('Hold or right-click: rename, properties');
				}
				li.appendChild(b);
				list.appendChild(li);
			};
			const nOf = (id, n) => (found ? found[id] || 0 : n);
			if (!way.length && view.inbox !== null && view.inbox !== undefined && !(found && !nOf(INBOX))) {
				card('inbox', tr('Inbox – without a place'), nOf(INBOX, view.inbox), () => go([{ id: INBOX, name: tr('Filing inbox') }]), 'fx-abl-inbox', INBOX);
			}
			(view.kids || []).filter((k) => !found || nOf(k.id)).forEach((k) => card(way.length ? 'tab' : (k.priv ? 'lock' : 'folder'), k.name, nOf(k.id, k.count), () => go(way.concat([{ id: k.id, name: k.name, named: k.named }])), '', k.id, k.priv ? null : { id: k.id, name: k.name, named: k.named, inside: way.length > 0 }));
			if (list.children.length) {
				box.appendChild(list);
			}
			if (!list.children.length && !found && !way.length) {
				box.appendChild(el('p', 'fx-abl-note', tr('No filing binders yet – set them up in the personal settings of Fundus.')));
			}
			if (found) {
				return;   // below them the matches, not "only what lies in here itself"
			}
			if (way.length && here().id === INBOX && o.stacks) {
				const b = el('button', 'fx-abl-stacks', tr('Lay out in stacks …'));   // js/props 03-place.js
				b.type = 'button';
				b.title = tr('Fundus lays documents that look alike on stacks – file a whole stack at once');
				b.addEventListener('click', () => o.stacks());
				box.appendChild(b);
			}
			if (view.pending && !view.old) {   // (the last numbers there: they are put right in a moment, the progress line tells of it)
				box.appendChild(el('p', 'fx-abl-note', tr('Counting the documents – this may take a while …')));
			}
			if (way.length && here().id !== INBOX && (view.kids || []).length) {
				// what follows: the documents of the node itself
				box.appendChild(el('p', 'fx-abl-sec', view.loose === null || view.loose === undefined ? tr('Only in “{name}”', { name: here().name })
					: tr('Only in “{name}” · {n}', { name: here().name, n: Number(view.loose).toLocaleString() })));
			}
		}

		function paramsOf(id, q) {
			if (id === 0) {
				return { binder: q ? '#all' : '#0' };   // the top: no documents of its own; searched: all that lies in the filing (1.3.6.24, Jo)
			}
			if (id === INBOX) {
				return { binder: 'eingang' };
			}
			return q ? { binder: '#' + id } : { binder: '#' + id, loose: '1' };
		}
		const ctl = {
			/** Resolves when the cards of this place are there: the host draws its list then. */
			ready: () => ready,
			/** The reader has scrolled in this place already: its list does not begin at the top any more. */
			read: () => way !== null && read,
			active: () => way !== null,
			atTop: () => way !== null && way.length === 0,
			/** The search's extra parameters: the node, and "only what lies in it itself" when nothing is searched. */
			params(q) {
				if (way === null) {
					return {};
				}
				const h = here();
				return paramsOf(h ? h.id : 0, q);
			},
			placeholder(text) {
				const h = here();
				return h ? tr('Search in “{name}” …', { name: h.name }) : way !== null ? tr('Search in the filing …') : text;
			},
			/** The line above the list: "Filing ›" in front of the count, or "←" and the way. */
			line(countEl, total) {
				const wrap = el('span', 'fx-abl-line');
				if (way === null && (hasBinders() === false || hidden())) {
					countEl.classList.add('fx-abl-counttext');
					wrap.classList.add('fx-abl-none');
					wrap.append(countEl);
					return wrap;
				}
				if (way === null) {
					const tag = el('button', 'fx-abl-tag');
					tag.type = 'button';
					tag.innerHTML = ICON.folders;
					const lone = off() && memo.get(0) ? memo.get(0).kids[0] : null;
					if (off() && !lone) {   // switched off a moment ago
						wrap.append(countEl);
						return wrap;
					}
					tag.appendChild(el('span', '', (lone ? lone.name : tr('Filing')) + ' ›'));
					tag.title = lone ? lone.name : tr('Browse the filing binders');
					tag.addEventListener('click', (e) => {
						e.stopPropagation();
						go(lone ? [{ id: lone.id, name: lone.name }] : []);
					});
					countEl.classList.add('fx-abl-counttext');
					wrap.append(tag, countEl);
					return wrap;
				}
				const back = el('button', 'fx-abl-back');
				back.type = 'button';
				back.innerHTML = ICON.back;
				back.title = tr('Back one step – long press: to the top of the filing');
				back.setAttribute('aria-label', back.title);
				if (window.FundusLongPress) {
					window.FundusLongPress(back, () => {
						longAt = Date.now();
						go(way.length ? [] : null);
					});   // before the tap (its click guard first)
				}
				back.addEventListener('click', () => {
					// the line is drawn anew after a long press: the finger let go over the new "←" – not a tap
					if (Date.now() - longAt < 900) {
						return;
					}
					go(way.length ? way.slice(0, -1) : null);
				});
				const crumb = el('span', 'fx-abl-crumb');
				const step = (label, next, last) => {
					const b = nameIn(el('button', 'fx-abl-step' + (last ? ' fx-abl-here' : '')), label);
					b.type = 'button';
					b.addEventListener('click', () => {
						if (!last) {
							go(next);
						}
					});
					return b;
				};
				// every step with the separator in front of it, so the front ones can be dropped as a whole
				const parts = off() ? [] : [{ way: [], node: step(tr('Filing'), [], !way.length) }];
				way.forEach((w, i) => parts.push({ way: way.slice(0, i + 1), node: step(w.name, way.slice(0, i + 1), i === way.length - 1) }));
				parts.forEach((pt, i) => {
					if (i) {
						crumb.appendChild(el('span', 'fx-abl-sep', '›'));
					}
					crumb.appendChild(pt.node);
				});
				// how many documents are in here – searched or filtered: of those. Always there, 0 too (1.3.6.22)
				const n = numberHere(total);
				if (n !== '') {
					crumb.appendChild(el('span', 'fx-abl-total', '(' + n + ')'));
				}
				// where one stands: the same menu with the right button (held, the way leads to the top)
				if (way.length && here().id !== INBOX && !(way[0].id <= PRIVATE) && o.nodeMenu) {
					parts[parts.length - 1].node.addEventListener('contextmenu', (e) => {
						e.preventDefault();
						if (e.pointerType !== 'touch') {
							o.nodeMenu({ id: here().id, name: here().name, named: here().named, inside: way.length > 1, here: true }, e.clientX, e.clientY);
						}
					});
				}
				// a long press anywhere on the way leads to the top of the filing, as on "←" (1.2.7.59, Jo)
				crumb.title = tr('Long press: to the top of the filing');
				if (window.FundusLongPress) {
					window.FundusLongPress(crumb, () => {
						longAt = Date.now();
						go([]);
					});
				}
				// the finger let go after a long press: no tap on a step or the "…"
				crumb.addEventListener('click', (e) => {
					if (Date.now() - longAt < 900) {
						e.stopPropagation();
						e.preventDefault();
					}
				}, true);
				wrap.append(back, crumb);
				// too long: the front steps give way to one "…" (a tap goes there), the last one is cut at its end
				const fit = () => {
					if (!crumb.isConnected) {
						window.removeEventListener('resize', fit);
						return;
					}
					let dots = crumb.querySelector('.fx-abl-dots');
					// the last one gives way by itself, so the line never runs over: it has to be asked whether it is cut (1.3.6.18)
					const cut = () => [parts[parts.length - 1].node].concat([...parts[parts.length - 1].node.children]).some((x) => x.scrollWidth > x.clientWidth + 1);
					while ((crumb.scrollWidth > crumb.clientWidth + 1 || cut()) && parts.length > 1) {
						const gone = parts.shift();
						const sep = gone.node.nextSibling;
						gone.node.remove();
						if (sep && sep.classList.contains('fx-abl-sep')) {
							sep.remove();
						}
						if (dots) {
							dots.nextSibling.remove();   // its separator
							dots.remove();
						}
						dots = step('…', gone.way, false);
						dots.classList.add('fx-abl-dots');
						dots.title = (off() ? [] : [tr('Filing')]).concat(gone.way.map((w) => w.name)).join(' › ');
						crumb.insertBefore(el('span', 'fx-abl-sep', '›'), crumb.firstChild);
						crumb.insertBefore(dots, crumb.firstChild);
					}
				};
				requestAnimationFrame(fit);
				window.addEventListener('resize', fit);
				return wrap;
			},
			/**
			 * Whether one of these places is where one stands in the filing (1.2.7.59, Jo: there a tap on the card's
			 * gold label opened the place again instead of the document).
			 */
			isHere(places) {
				const h = here();
				return !!(h && h.id !== INBOX && (places || []).some((p) => String(p.id) === String(h.id)));
			},
			/** A card's place: open that node; several: a small choice first (the menu of the filing: placed, closed by a tap beside it and by Esc there). */
			go(places, anchor) {
				if (!places || !places.length) {
					return;
				}
				if (places.length === 1) {
					ctl.openId(places[0].id, places[0].path);
					return;
				}
				const r = anchor.getBoundingClientRect();
				window.FundusPlace.menu(r.left, r.bottom + 4, places.map((p) => [p.path, () => ctl.openId(p.id, p.path)]), document.body);
			},
			/**
			 * Where one stands, for "+" (1.2.7.58): null outside the filing; else { id } – the binder or tab to file into
			 * (an automatic tab stands for the one above it that is one's own), 0 at the top or in the inbox.
			 */
			filingTarget() {
				if (way === null) {
					return null;
				}
				const own = way.filter((x) => typeof x.id === 'number' && x.id > 0);
				return { id: own.length ? own[own.length - 1].id : 0 };
			},
			/** The filing counted anew where it has to be (the server works it out for this question). */
			count,
			/** One step up: what one stood in is gone. */
			up() {
				if (way !== null && way.length) {
					go(way.slice(0, -1));
				}
			},
			/** The way to a card's node, in words. */
			pathOf: (node) => (node.here ? way : (way || []).concat(node)).map((x) => x.name).join(' › '),
			/** Open a node by its number: its way comes from the server. */
			openId(id, path) {
				go([{ id, name: path ? String(path).split(' › ').pop() : '…' }]);
			},
			/**
			 * The private area was unlocked (1.3.5.11): the binder "Private" comes.
			 */
			privacy() {
				[...memo.keys()].forEach((k) => k <= PRIVATE && memo.delete(k));
				if (way !== null && !way.length) {
					names(0, null, seq);   // at the top: its card comes
				} else if (way === null) {
					look();   // whether there is a filing at all: "Filing ›" in the line
				}
			},
			/**
			 * It is being locked (1.3.5.12; NOTHING PRIVATE STAYS IN SIGHT in js/app/14-dialogs.js): the binder "Private" goes at once,
			 * without asking the server; nothing that was kept of it may be seen again. Who stands in it is led out, to the
			 * ordinary list. True: led out – the list has to be asked for anew, once the server has locked.
			 */
			shut() {
				[...memo.keys()].forEach((k) => k <= PRIVATE && memo.delete(k));
				const bare0 = (r) => (r && r.kids ? Object.assign({}, r, { kids: r.kids.filter((k) => !k.priv) }) : r);
				if (memo.get(0)) {
					memo.set(0, bare0(memo.get(0)));
				}
				lists.clear();
				ys.clear();
				if (Number(lastNode) <= PRIVATE) {
					markLast('');
				}
				clearTimeout(againT);
				seq++;   // tabs on their way are not wanted any more
				asked++;
				isReady();
				if (way && way.length && way[0].id <= PRIVATE) {
					way = null;
					view = null;
					stale = false;
					restoreY = null;
					draw();
					if (o.list) {
						o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
					}
					if (o.relabel) {
						o.relabel();   // the search field no longer names it
					}
					return true;
				}
				if (way !== null) {
					view = bare0(view);
					draw();
				}
				return false;
			},
			/** Locked on the server: what the filing holds now (the card "Private" is gone, perhaps the whole filing). */
			shutDone() {
				const h = here();
				if (way === null) {
					look();
				} else if (!h || h.id !== INBOX) {
					names(h ? h.id : 0, h, seq);
				}
			},
			refresh() {
				if (way !== null) {
					go(way);
				}
			},
			redraw: draw,
			/** The answer of a search: the matches in each binder or tab right below (inPlaces); nothing found at all: none in any. */
			found(data) {
				const n = way !== null && o.searching && o.searching() && !(here() && here().id === INBOX) ? data.inPlaces || (data.total === 0 ? {} : null) : null;
				if (n || !(o.searching && o.searching())) {
					hits = n ? { at: placeKey(way), n } : null;
				}
				draw();
			},
			/** The list's answer for where we are is there: its count may show again. */
			/** The list just come is from before the last change of the filing: asked for again with the tabs (1.3.5.5). */
			pending() {
				const h = here();
				if (way === null) {
					return;
				}
				listOld = true;
				if (h && h.id === INBOX) {   // no tabs of its own: the list alone
					clearTimeout(againT);
					const mine = seq;
					if (sore <= 7) {
						count().then((r) => {
							againT = setTimeout(() => mine === seq && o.onChange(true), r && !r.pending ? 0 : 3000);
						});
					}
					return;
				}
				again(h ? h.id : 0, h, seq);
			},
			landed() {
				stale = false;
				if (o.list) {
					o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
				}
				if (restoreY !== null && o.scrollTo) {
					const y = restoreY;
					restoreY = null;
					// the list and the cards drawn first; the rows may still come in – tried again a few times until it fits
					let tries = 0;
					const at = seq;   // given up when the user goes elsewhere meanwhile
					const put = () => {
						if (at !== seq) {
							return;
						}
						o.scrollTo(y);
						if (Math.abs(o.scrollY() - y) > 4 && ++tries < 15) {
							setTimeout(put, 100);
						}
					};
					requestAnimationFrame(put);
				}
			},
			/** The progress says whether the filing is being worked out (js/app 10-changes.js). */
			working(on) {
				if (on !== busy.by) {
					busyNow({ by: on });
				}
			},
			/** Fetched quietly once the list is there: a tap on "Filing ›" shows at once. */
			prefetch() {
				if (!prefetched) {
					prefetched = true;
					// soon when it is not known yet whether there are binders at all (the line waits for it)
					setTimeout(look, hasBinders() === null ? 50 : 1500);
				}
			},
		};
		/*
		 * The filing changed elsewhere (1.3.1.3): what was kept of it is out of date. Whether there are binders at all
		 * is asked first without counting – right after the first ones were made the numbers can take a while.
		 */
		let asked = 0;
		const look = async (names) => {
			const mine = ++asked;
			try {
				if (names === true) {
					const q = await o.get('/api/binders/browse?quick=1&id=0');
					if (mine !== asked) {
						return;
					}
					if (((q.kids || []).length > 0) !== hasBinders()) {
						keep(0, q);
					}
				}
				const r = await o.get('/api/binders/browse?id=0');
				if (mine !== asked) {
					return;
				}
				busyNow({ bare: !!r.pending && !r.old, answered: true });
				if (r.pending) {   // still being worked out: the names are known, the numbers in a while (1.3.5.5)
					if (whole(r)) {
						keep(0, r);
						warm((r.kids || []).map((k) => k.id));
					}
					clearTimeout(soon);
					if (sore <= 7) {
						count().then((x) => {
							if (mine === asked) {
								clearTimeout(soon);
								soon = setTimeout(() => look(), x && !x.pending ? 0 : 5000);
							}
						});
					}
					return;
				}
				keep(0, r);
				if (way !== null && hasBinders() === false) {
					go(null);   // standing in a filing that is gone: back to the ordinary list
				}
				warm((r.kids || []).map((k) => k.id));
			} catch (e) {
				// no connection: as it was
			}
		};
		let soon = 0;
		const anew = () => {
			clearTimeout(soon);
			soon = setTimeout(() => {
				[...memo.keys()].forEach((id) => id !== 0 && memo.delete(id));
				look(true);
				// also the cards one is looking at: a binder deleted or renamed here stood there until the next visit (1.3.6.8)
				const h = here();
				if (way !== null && !(h && (h.id === INBOX || h.id <= PRIVATE))) {
					names(h ? h.id : 0, h, seq);
				}
			}, 300);
		};
		if (window.FundusFiling) {
			window.FundusFiling.onChange(anew);
		}
		// back after a while: it may have been changed on another device
		let left = 0;
		document.addEventListener('visibilitychange', () => {
			if (document.hidden) {
				left = Date.now();
			} else if (left && Date.now() - left > 60000) {
				anew();
			}
		});
		return ctl;
	};
}());
