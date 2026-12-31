//@@ props.js – filing by example: a paper put to its place, its fellows follow; the marker; what tells two apart; stacks (1.3.6.7)
/**
 * FILING BY EXAMPLE, the page's part (the server's: lib/Service/BinderAlike.php, with the rules).
 *
 *   FundusPlace.open(o)    the panel "File away": one way for all doors (the bar of a selection, right click in the document, stacks)
 *       o.tr, o.request(method, path, data), o.host(), o.doc { id, name }, o.more (ids that go to the same place), o.at (node to begin in), o.places (where it stands: [{ path }]),
 *       o.words (searched for), o.query (the search as typed), o.changed() (something moved: the list is to be fetched anew),
 *       o.word (marked in the document), o.anchor() (what must stay in view), o.next() (the next document, or null), o.done(res), o.closed()
 *   FundusPlace.word(t, must)  words marked in the document while the panel is open: a level of the order; must: what the others must have, too
 *   FundusPlace.stacks(o)  the inbox laid on stacks: o.tr, o.request, o.host(), o.node
 *
 * RULES (Jo, 1.3.6.7)
 *  1. The reader walks to the place as in the filing itself and says "File here". Nothing is asked before that: no fields, no names for parts of
 *     a paper, no rule to confirm. The words "rule", "criterion", "pattern" do not appear.
 *     A paper that has its place already begins there – to be corrected, not walked to.
 *  1a. The way does not end at the binder (1.3.6.14, Jo: "recipient, doctor, year … marked in the document, slim and intuitive"): the text of the paper
 *     stands below, a tap on a word in it is the next level – "Health › Recipient › Doctor › Year". Dates and numbers are told apart by Fundus, a
 *     name is asked for once ("What is …?"). A word of a name is enough; stroked over, it is taken as it is. With the mouse also in the document
 *     itself. Below the path: how the binder would be sorted. For a paper that lies there already only the order is changed, nothing is filed.
 *  1b. The first folder at the top is "Inbox – without a place" (Jo): a paper filed wrongly is put back there like into any other – gone into, "File here",
 *     "Undo", the next document. It alone goes, its fellows stay. (Not a button that acts at once: tried, turned down.) Not where stacks are laid out.
 *  1c. A new tab can be made wherever he stands (1.3.6.46, Jo), also below a tab that made itself from a name: that one becomes firm (FIRM TABS in
 *     BinderTwins). Not below "without …" – that is no name.
 *  2. Then he sees which papers went along and says of a paper that it does not belong – or that another one does. "Undo" takes all of it back.
 *  3. The document stays in view: the panel lies over the list, not over the paper (wide screens), and is a low sheet on the phone. No veil.
 *  4. The marker is one pen of one colour: what is marked must be on a paper for it to go there. A tap or a stroke marks, a tap takes away.
 *     A year is what changes: a tap makes it blue, and the papers go into tabs by the year read there (1.3.6.7); once more: a mark like any other.
 *     Where a mark stands counts, too: its place goes to the server with it (words before it in the text).
 *  5. Two that look alike at two places: both side by side, one tap on what tells them apart.
 *  6. The words the paper was searched and found with are marked from the start (1.3.6.9, Jo); the × takes them away. A search joined with
 *     AND, OR and brackets is taken over whole (lib/Service/BinderJoined.php).
 * Tests: ui/place.js, ui/order.js, ui/nc_place.js, ui/nc_refile.js, ui/nc_order.js
 */
(function () {
	'use strict';

	const { el, low } = window.FundusPropsKit;   // 01-binderpick.js
	const btn = (cls, text, run) => {
		const b = el('button', cls, text);
		b.type = 'button';
		b.addEventListener('click', run);
		return b;
	};
	const svg = (d, s) => '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
	const FOLDER = svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
	const TAB = svg('<path d="M4 9V6.5A1.5 1.5 0 0 1 5.500 5H10l1.500 4H20v9.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500z"/>');
	const PLUS = svg('<path d="M12 5v14M5 12h14"/>');
	const INBOX = svg('<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z"/>');
	const CLOCK = svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>');
	const STACK = svg('<rect x="4" y="9" width="13" height="11" rx="1.500"/><path d="M7 6h12.500a.5.5 0 0 1 .5.5V17M10 3h12.500"/>');
	const num = (n) => Number(n).toLocaleString();
	/** Words as they are compared: the server's Alike::norm(), as far as the marker needs it. */
	const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

	/** The way to a place, walked as in the filing: recent ones, steps, tabs, a new one with the tabs of another. */
	function walker(o, change) {
		const tr = o.tr;
		const box = el('div', 'fx-place-nav');
		const s = { nodes: [], recent: [], at: 0, inbox: false, adding: false, made: [] };
		const byId = (id) => s.nodes.find((n) => n.id === id) || null;
		const kids = (id) => s.nodes.filter((n) => n.parent === id);
		const wayOf = (id) => {
			const w = [];
			for (let n = byId(id), g = 0; n && g < 8; n = byId(n.parent), g++) {
				w.unshift(n);
			}
			return w;
		};
		/** The own node a place belongs to: "Taxes › 2026" with a year that made itself is "Taxes". */
		const nodeOf = (path) => {
			const w = String(path || '').split(' › ');
			for (; w.length; w.pop()) {
				const n = s.nodes.find((x) => x.path === w.join(' › '));
				if (n) {
					return n.id;
				}
			}
			return 0;
		};
		const go = (id) => {
			s.at = byId(id) ? id : 0;
			s.inbox = false;
			s.adding = false;
			draw();
			change();
		};
		const row = (icon, name, sub, run, id) => {
			const b = btn('fx-place-row', undefined, run);
			const i = el('span', 'fx-place-ic');
			i.innerHTML = icon;
			const t = el('span', 'fx-place-txt');
			t.appendChild(el('span', 'fx-place-name', name));
			if (sub) {
				t.appendChild(el('span', 'fx-place-sub', sub));
			}
			b.append(i, t);
			if (id) {
				b.dataset.node = id;
				b.appendChild(el('span', 'fx-place-go', '›'));
			}
			return b;
		};
		function draw() {
			box.textContent = '';
			const way = wayOf(s.at);
			const crumb = el('div', 'fx-place-crumb');
			const step = (label, id, here) => {
				const b = btn('fx-place-step' + (here ? ' fx-place-here' : ''), label, () => !here && go(id));
				return b;
			};
			crumb.appendChild(step(tr('Filing'), 0, !way.length && !s.inbox));
			if (s.inbox) {   // nothing below it
				crumb.append(el('span', 'fx-place-sep', '›'), step(tr('Inbox – without a place'), 0, true));
				box.appendChild(crumb);
				return;
			}
			way.forEach((n, i) => crumb.append(el('span', 'fx-place-sep', '›'), step(n.name, n.id, i === way.length - 1)));
			box.appendChild(crumb);
			const list = el('div', 'fx-place-list');
			if (!s.at && o.inbox) {   // rule 1b
				const b = row(INBOX, tr('Inbox – without a place'), '', () => {
					s.inbox = true;
					s.adding = false;
					draw();
					change();
				});
				b.classList.add('fx-place-inbox');
				b.appendChild(el('span', 'fx-place-go', '›'));
				list.appendChild(b);
			}
			if (!s.at && s.recent.length) {
				list.appendChild(el('div', 'fx-place-head', tr('Used lately')));
				s.recent.map(byId).filter(Boolean).slice(0, 4).forEach((n) => list.appendChild(row(CLOCK, n.name, n.depth > 1 ? n.path : '', () => go(n.id), n.id)));
				if (kids(0).length) {
					list.appendChild(el('div', 'fx-place-head', tr('All')));
				}
			}
			kids(s.at).forEach((n) => list.appendChild(row(s.at ? TAB : FOLDER, n.name, '', () => go(n.id), n.id)));
			const depth = way.length;
			if (depth < 5 && !(way.length && way[depth - 1].none)) {   // rule 1c
				list.appendChild(s.adding ? addForm(depth) : row(PLUS, depth ? tr('New tab …') : tr('New filing binder …'), '', () => {
					s.adding = true;
					draw();
					box.querySelector('.fx-place-new input').focus();
					box.querySelector('.fx-place-new').scrollIntoView({ block: 'nearest' });
				}));
			}
			box.appendChild(list);
		}
		function addForm(depth) {
			const f = el('form', 'fx-place-new');
			const inp = el('input', 'fx-pd-input');
			inp.type = 'text';
			inp.autocomplete = 'off';
			inp.placeholder = depth ? tr('Name of the tab') : tr('Name of the filing binder');
			inp.setAttribute('aria-label', inp.placeholder);
			f.appendChild(inp);
			// "Built like …": those that have tabs of their own – beside it first, the most likely model
			const model = s.nodes.filter((n) => n.id > 0 && kids(n.id).some((x) => x.id > 0) && !wayOf(s.at).includes(n)).sort((a, b) => (b.parent === s.at) - (a.parent === s.at));
			const sel = el('select', 'fx-pd-select');
			if (model.length) {
				const first = el('option', '', tr('Without tabs'));
				first.value = '';
				sel.appendChild(first);
				model.forEach((n) => {
					const x = el('option', '', tr('The same tabs as “{name}”', { name: n.path }));
					x.value = n.id;
					sel.appendChild(x);
				});
				sel.setAttribute('aria-label', tr('Tabs in it'));
				f.appendChild(sel);
			}
			const err = el('div', 'fx-place-err');
			const line = el('div', 'fx-place-btns');
			const no = btn('fx-pd-no', tr('Cancel'), () => {
				s.adding = false;
				draw();
			});
			const yes = el('button', 'fx-pd-yes ' + (o.yesClass || ''), tr('Create'));
			yes.type = 'submit';
			line.append(no, yes);
			f.append(err, line);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				const name = inp.value.trim();
				if (!name || yes.disabled) {
					return;
				}
				const same = kids(s.at).find((n) => low(n.name) === low(name));
				if (same) {
					go(same.id);   // there already: gone into, not made twice
					return;
				}
				yes.disabled = true;
				try {
					const r = await o.request('POST', '/api/binders', { op: 'add', parent: s.at, name, quick: true });   // saved, not counted (js/ask 07-nowait.js, rule 2)
					s.made.push(...(r.made || [r.id]));
					if (sel.value) {
						const m = await o.request('POST', '/api/binders/alike', { op: 'same', node: r.id, other: Number(sel.value) });
						s.made.push(...m.made);
					}
					await load();
					go(r.id);
				} catch (x) {
					yes.disabled = false;
					err.textContent = x.message;
				}
			});
			return f;
		}
		async function load() {
			const r = await o.request('GET', '/api/binders?light=1');
			s.nodes = (r.nodes || []).filter((n) => n.id > 0 || n.auto);   // also tabs that made themselves from a name (BinderOrder::byTab())
			s.recent = (r.recent || []).filter((id) => id > 0);
			draw();
		}
		return { box, load, go, nodeOf, get at() { return s.at; }, get inbox() { return s.inbox; }, path: () => wayOf(s.at).map((n) => n.name).join(' › '), own: () => wayOf(s.at).filter((n) => n.id > 0 && !n.auto).pop().name, up: () => (byId(s.at) || { parent: 0 }).parent, get made() { return s.made; }, clearMade() { s.made = []; } };
	}

	/** A paper in a list: its name, a tap shows how it begins; the button at the right judges it. */
	function paper(o, d, label, cls, run) {
		const li = el('li', 'fx-place-doc');
		const head = el('div', 'fx-place-docrow');
		const open = btn('fx-place-docname', undefined, async () => {
			const was = li.querySelector('.fx-place-peek');
			if (was) {
				was.remove();
				open.setAttribute('aria-expanded', 'false');
				return;
			}
			const peek = el('div', 'fx-place-peek', o.tr('Loading …'));
			li.appendChild(peek);
			open.setAttribute('aria-expanded', 'true');
			try {
				const r = await o.request('POST', '/api/binders/alike', { op: 'read', id: d.id });
				peek.textContent = r.lines.slice(0, 14).join('\n') || o.tr('Fundus cannot read any text in it.');
			} catch (e) {
				peek.textContent = e.message;
			}
		});
		open.setAttribute('aria-expanded', 'false');
		open.title = o.tr('Show how it begins');
		open.append(el('span', 'fx-place-name', d.name), el('span', 'fx-place-sub', [d.sub, d.file !== d.name ? d.file : ''].filter(Boolean).join(' · ')));
		head.appendChild(open);
		if (run) {
			head.appendChild(btn('fx-place-judge ' + cls, label, run));
		}
		li.appendChild(head);
		return li;
	}

	const YEAR = /^(?:19|20)\d\d$/;
	/** The year in a word: "2024", "31.12.2024", "2024/25"; '' without. */
	const yearIn = (t) => (String(t).match(/(?<!\d)(?:19|20)\d\d(?!\d)/) || [''])[0];
	/** Words marked in the document: a year alone is what changes. */
	const asMark = (t) => (YEAR.test(t.trim()) ? ['year', t.trim()] : ['text', t]);
	const sent = (m) => (m.at === undefined ? [m.k, m.v] : [m.k, m.v, m.at]);
	const pen = (tr, m) => el('mark', 'fx-place-mark' + (m.k === 'year' ? ' fx-place-year' : ''), m.k === 'year' ? tr('Year') + ' ' + m.v : m.label || m.v);
	/** "2022 (3), 2023 (1), without a year (1)" */
	const perYear = (tr, list) => list.map(([y, n]) => (y || tr('without a year')) + ' (' + num(n) + ')').join(', ');

	/** The lines of a paper as words to tap. @return {{el: Element, line: number, t: string, at: number, year: string}[]} at: words of the text before it */
	function wordsInto(page, lines) {
		const words = [];
		let before = 0;
		lines.forEach((l, i) => {
			const d = el('div', 'fx-place-line');
			l.split(/\s+/).filter(Boolean).forEach((t) => {
				const w = el('span', 'fx-place-word', t);
				w.dataset.i = words.length;
				words.push({ el: w, line: i, t, at: before, year: yearIn(t) });
				before += plain(t).split(' ').filter(Boolean).length;
				w.classList.toggle('fx-year', !!yearIn(t));
				d.append(w, ' ');
			});
			page.appendChild(d);
		});
		return words;
	}
	/** Where these words stand: [first, last] each. A person is called "Muster, Max", on the paper mostly "Max Muster" (1.3.6.32): either way. */
	function findIn(words, v) {
		const turned = /^([^,]+), ([^,]+)$/.exec(v);
		const as = findPlain(words, plain(v));
		return as.length || !turned ? as : findPlain(words, plain(turned[2] + ' ' + turned[1]));
	}
	function findPlain(words, want) {
		const out = [];
		for (let a = 0; want && a < words.length; a++) {
			for (let b = a, t = ''; b < words.length && b < a + 14 && words[b].line === words[a].line; b++) {
				t = plain(t + ' ' + words[b].t);
				if (t === want) {
					out.push([a, b]);
					break;
				}
				if (t.length > want.length) {
					break;
				}
			}
		}
		return out;
	}
	const unpaint = (words) => words.forEach((w) => w.el.classList.remove('fx-on', 'fx-on-a', 'fx-on-b', 'fx-on-y'));
	function paintSpan(words, [a, b], year) {
		for (let i = a; i <= b; i++) {
			words[i].el.classList.add('fx-on');
			words[i].el.classList.toggle('fx-on-y', !!year);
		}
		words[a].el.classList.add('fx-on-a');
		words[b].el.classList.add('fx-on-b');
	}
	/** A tap or a stroke over words of one line: run(first, last, tap). A finger that scrolls marks nothing. */
	function strokes(page, words, run) {
		const at = (e) => {
			const t = document.elementFromPoint(e.clientX, e.clientY);
			const w = t && t.closest('.fx-place-word');
			return w ? Number(w.dataset.i) : -1;
		};
		let from = -1;
		let last = -1;
		const trace = () => words.forEach((w, i) => w.el.classList.toggle('fx-trace', from >= 0 && i >= Math.min(from, last) && i <= Math.max(from, last)));
		page.addEventListener('pointerdown', (e) => {
			from = last = e.button === 0 ? at(e) : -1;
		});
		page.addEventListener('pointermove', (e) => {
			const i = from >= 0 ? at(e) : -1;
			if (i >= 0 && i !== last && words[i].line === words[from].line) {
				last = i;
				trace();
			}
		});
		const end = (e) => {
			const [a, b] = [from, last];
			from = -1;
			trace();
			if (a >= 0 && e.type === 'pointerup') {
				run(Math.min(a, b), Math.max(a, b), a === b);
			}
		};
		page.addEventListener('pointerup', end);
		page.addEventListener('pointercancel', end);
	}

	let now = null;   // the panel that is open

	function shell(o, cls, title) {
		if (now) {
			now.close();
		}
		const root = el('div', 'fx-place ' + cls);
		root.setAttribute('role', 'dialog');
		root.setAttribute('aria-label', title);
		const head = el('div', 'fx-pd-head');
		const h = el('h3', 'fx-pd-title', title);
		const x = btn('fx-pd-x', '×', () => api.close());
		x.setAttribute('aria-label', o.tr('Close'));
		head.append(h, x);
		const name = el('div', 'fx-pd-name');
		const body = el('div', 'fx-place-body');
		const say = el('div', 'fx-place-err');
		say.setAttribute('aria-live', 'polite');
		const foot = el('div', 'fx-place-foot');
		root.append(head, name, body, say, foot);
		const onKey = (e) => {
			if (e.key === 'Escape' && !document.querySelector('.fundus-ask-panel, .fx-place-menu')) {
				e.preventDefault();
				e.stopPropagation();
				api.close();
			} else if (root.contains(e.target)) {
				e.stopPropagation();   // the list's and the viewer's keys do not hear what is typed here
			}
		};
		// rule 3: over the list, where one is beside the document; else at the edge away from it
		const seat = () => {
			root.style.left = root.style.width = root.style.right = root.style.top = '';
			root.classList.remove('fx-place-side');
			if (cls.includes('fx-place-wide') || window.innerWidth < 700) {
				return;
			}
			const r = o.anchor && o.anchor() ? o.anchor().getBoundingClientRect() : null;
			if (r && r.width && window.innerWidth < 1000 && r.left < 300 && window.innerWidth - r.right < 300) {
				return;   // the document over the whole width of an upright iPad: a sheet from below, as on the phone
			}
			root.classList.add('fx-place-side');
			if (r && r.width && r.left >= 300) {
				root.style.left = '0';
				root.style.width = Math.min(r.left, 460) + 'px';
			} else if (r && r.width && window.innerWidth - r.right >= 300) {
				root.style.left = Math.max(r.right, window.innerWidth - 460) + 'px';
				root.style.right = '0';
			}
		};
		const api = {
			root, body, foot, h, name,
			say(t, busy) {
				say.textContent = t || '';
				say.classList.toggle('fx-place-busy', !!busy);
			},
			busy(on) {
				root.classList.toggle('fx-place-wait', on);
				// its parts, not the panel itself: an inert panel lets taps through. The click after a tap on a word fell on the
				// bar behind it and opened the properties (Safari on the phone, 1.3.6.32)
				[...root.children].forEach((n) => { n.inert = on; });
			},
			close() {
				if (now !== api) {
					return;
				}
				now = null;
				root.remove();
				window.removeEventListener('resize', seat);
				document.removeEventListener('keydown', onKey, true);
				if (o.closed) {
					o.closed();
				}
			},
			word: null,
		};
		now = api;
		(o.host ? o.host() : document.body).appendChild(root);
		seat();
		window.addEventListener('resize', seat);
		document.addEventListener('keydown', onKey, true);
		return api;
	}

	// ------------------------------------------------------------------ one paper (or several for the same place)

	function open(o) {
		const tr = o.tr;
		const p = shell(o, 'fx-place-one', tr('File away'));
		const more = o.more || [];
		const st = { res: null, out: [], ins: more.slice(), plus: o.word ? [asMark(o.word)] : [], made: [], marks: null };
		const post = (data) => o.request('POST', '/api/binders/alike', data);
		const nav = walker(Object.assign({ inbox: true }, o), () => st.view === 'nav' && toOrder());
		p.name.textContent = o.doc.name + (more.length ? ' ' + tr('and {n} more', { n: num(more.length) }) : '');
		let go = null;

		const run = async (f, text) => {
			p.busy(true);
			p.say(text || tr('Saving …'), true);
			try {
				await f();
				p.say('');
				return true;
			} catch (e) {
				p.say(e.message);
				return false;
			} finally {
				p.busy(false);
			}
		};
		/** After every step the list is built anew; what was moved is said, too (MOVED in js/app 15-select.js). */
		const told = (back) => {
			const r = st.res;
			const to = r ? r.way || r.path : '';
			const same = r && !r.inbox && !r.n && (o.places || []).length === 1 && o.places[0].path === to;
			const info = back ? { text: tr('Everything is back at its place.') } : r && !r.differ && to && !same ? { n: (r.n || 0) + 1 + (r.n ? 0 : more.length), name: o.doc.name, path: to } : null;
			if (o.changed) {
				o.changed(info);
			} else if (window.FundusFiling) {
				window.FundusFiling.changed(info);
			}
		};
		const own = () => st.plus.filter((m) => !m.auto);   // marked by the reader; the others came with the search
		const cut = (l) => l.map((m) => m.slice(0, 3));

		// ---- the way there, and on into the document (rule 1a)
		const ord = { at: -1, base: [], levels: [], taps: [], changed: false, way: [], tree: null, ask: 0 };
		if (o.word && YEAR.test(o.word.trim())) {
			ord.taps.push({ k: 'year', name: tr('Year'), v: o.word.trim() });
		}
		const pathBox = el('div', 'fx-ord');
		const fromBox = el('ul', 'fx-why');   // where the year and the names of the levels are from (1.3.6.16)
		const askBox = el('div', 'fx-ord-ask');
		askBox.setAttribute('aria-live', 'polite');
		const treeBox = el('div', 'fx-ord-preview');
		const textBox = el('div', 'fx-place-text');
		let words = null;   // the text of the paper: { el, line, t } per word
		const sameLevel = (a, b) => (a.k ? a.k === b.k : !b.k && low(a.name) === low(b.name));
		/** The order of the place gone to, with what was tapped so far. */
		async function toOrder() {
			const at = nav.at;
			p.root.classList.toggle('fx-place-tall', at !== 0);
			textBox.hidden = askBox.hidden = nav.inbox;   // nothing is sorted there
			if (!at || ord.at === at) {
				ord.at = at;
				paintOrder();
				return;
			}
			ord.at = at;
			let l = [];
			try {
				l = (await post({ op: 'order', id: o.doc.id, node: at })).levels;
			} catch (e) {
				p.say(e.message);
			}
			if (ord.at !== at) {
				return;
			}
			ord.levels = l;
			ord.changed = false;
			ord.taps.forEach(join);
			paintOrder();
		}
		function join(t) {
			const i = ord.levels.findIndex((x) => sameLevel(x, t));
			if (i >= 0) {
				ord.levels[i] = Object.assign({}, ord.levels[i], { v: t.v, more: t.more, pick: false });
			} else if (ord.levels.length < 6) {
				ord.levels.push(t);
			} else {
				p.say(tr('At most {n} levels.', { n: 6 }));
				return;
			}
			ord.changed = true;
		}
		const sentLevels = () => ord.levels.map((l) => ({ k: l.k || '', name: l.name, v: l.v || '', how: l.how, label: l.label, more: l.more, pick: !!l.pick,
			at: l.k === 'year' ? (st.plus.find((m) => m[0] === 'year') || [])[2] : undefined }));
		function paintOrder() {
			if (st.view !== 'nav') {
				return;
			}
			const mine = ++ord.ask;
			const none = nav.inbox || (!nav.at && !ord.taps.length);
			pathBox.hidden = fromBox.hidden = none;
			fromBox.textContent = '';
			(more.length ? [] : ord.levels).filter((l) => l.why && !l.v).forEach((l) => fromBox.appendChild(el('li', '', (l.is ? l.name + ' ' + l.is : l.name) + ': ' + l.why)));
			window.FundusOrder.path(pathBox, {
				tr, start: nav.at ? [nav.own()] : [], levels: nav.at ? ord.levels : ord.taps, hint: tr('tap in the text below …'),
				change: (l) => {
					// the year goes with its mark
					if (!l.some((x) => x.k === 'year')) {
						st.plus = st.plus.filter((m) => m[0] !== 'year');
					}
					ord.taps = ord.taps.filter((t) => l.some((x) => sameLevel(x, t)));
					if (nav.at) {
						ord.levels = l;
						ord.changed = true;
					} else {
						ord.taps = l;
					}
					paintOrder();
				},
				rename: async (l) => {
					const a = await window.FundusAsk({ tr, title: tr('Rename'), input: { value: l.name, label: tr('Name') }, ok: tr('Rename'), cancel: tr('Cancel') });
					const name = a.ok ? String(a.value || '').trim() : '';
					if (name && name !== l.name && await run(() => post({ op: 'level', a: l.k, b: name }))) {
						ord.levels.concat(ord.taps).filter((x) => x.k === l.k).forEach((x) => { x.name = name; });
						paintOrder();
					}
				},
			});
			light();
			paintGo();
			ord.way = [];
			if (!nav.at || !ord.levels.length) {
				treeBox.textContent = '';
				return;
			}
			treeBox.classList.add('fx-place-busy');
			setTimeout(async () => {
				if (mine !== ord.ask) {
					return;
				}
				let t = null;
				try {
					t = await post({ op: 'sorted', id: o.doc.id, node: nav.at, levels: sentLevels() });
				} catch (e) {
					t = null;
				}
				if (mine !== ord.ask) {
					return;
				}
				treeBox.classList.remove('fx-place-busy');
				treeBox.textContent = '';
				if (t && t.rows) {
					ord.way = t.way;
					ord.tree = t;
					showTree(treeBox, t);
				}
			}, 120);
		}
		function showTree(box, t) {
			if (t.rows.length) {
				box.appendChild(el('div', 'fx-place-head', tr('This is how it is sorted') + (t.pending ? ' (' + tr('still being counted') + ')' : '')));
				const b = el('div');
				window.FundusOrder.tree(b, t, { tr });
				box.appendChild(b);
			}
		}
		/** The words of the levels and marks light up in the text. */
		function light() {
			if (!words) {
				return;
			}
			unpaint(words);
			(nav.at ? ord.levels : ord.taps).forEach((l) => {
				const v = l.at === undefined ? l.v || l.is : '';
				const y = l.k === 'year' ? words.findIndex((w) => w.year === v) : -1;   // also inside a date
				const f = l.at !== undefined ? l.at : y >= 0 ? [y, y] : v ? findIn(words, v)[0] : null;
				if (f) {
					paintSpan(words, f, l.k === 'year');
				}
			});
		}
		/** Tapped or stroked over in the text, or marked with the mouse in the document itself. */
		async function pick(v, line, whole, span) {
			const old = (nav.at ? ord.levels : ord.taps).findIndex((l) => l.at && span && l.at[0] <= span[0] && l.at[1] >= span[1]);
			if (old >= 0) {   // tapped again: taken back
				const l = (nav.at ? ord.levels : ord.taps)[old];
				ord.taps = ord.taps.filter((x) => !sameLevel(x, l));
				if (l.k === 'year') {
					st.plus = st.plus.filter((m) => m[0] !== 'year');
				}
				if (nav.at) {
					const b = ord.base.find((x) => sameLevel(x, l));
					ord.levels = b ? ord.levels.map((x) => (x === l ? b : x)) : ord.levels.filter((x) => x !== l);
				}
				paintOrder();
				return;
			}
			let g = null;
			if (!await run(async () => { g = await post({ op: 'guess', id: o.doc.id, a: v, b: line, whole }); }, tr('Loading …'))) {
				return;
			}
			const at = words ? findIn(words, g.v).filter(([a, b]) => !span || (a <= span[1] && b >= span[0]))[0] || span : span;
			const add = (l) => {
				askBox.textContent = '';
				const t = Object.assign({ v: g.v }, l, at ? { at } : {});
				if (t.k === 'year') {
					const y = yearIn(g.v) || g.v;
					t.v = y;
					st.plus = st.plus.filter((m) => m[0] !== 'year').concat([at && words ? ['year', y, words[at[0]].at] : ['year', y]]);
				}
				ord.taps = ord.taps.filter((x) => !sameLevel(x, t)).concat([t]);
				if (nav.at) {
					const was = ord.levels.find((x) => sameLevel(x, t));
					if (was && !was.at) {
						ord.base = ord.base.filter((x) => !sameLevel(x, t)).concat([was]);
					}
					join(t);
					const now2 = ord.levels.find((x) => sameLevel(x, t));
					if (now2) {
						now2.at = t.at;
					}
				}
				paintOrder();
				pathBox.scrollIntoView({ block: 'nearest' });
			};
			if (!g.ask) {
				add(g.k ? { k: g.k, name: g.name } : { k: '', name: g.name, how: g.how, label: g.label });
				return;
			}
			ask(g, add);
		}
		const chip = (text, run2, cls) => btn('fx-ord-chip' + (cls ? ' ' + cls : ''), text, run2);
		function ask(g, add) {
			askBox.textContent = '';
			if (g.home) {
				askBox.append(el('div', 'fx-ord-q', tr('Does “{name}” belong to your household?', { name: g.v })));
				const line = el('div', 'fx-ord-chips');
				line.append(chip(tr('Yes'), () => {
					add(g.sug[0]);
					others(g.v);
				}, 'fx-ord-first'), chip(tr('No'), () => {
					g.home = false;
					ask(g, add);
				}));
				askBox.appendChild(line);
			} else {
				askBox.append(el('div', 'fx-ord-q', tr('What is “{name}”?', { name: g.v })));
				const line = el('div', 'fx-ord-chips');
				g.sug.forEach((x) => line.appendChild(chip(x.name, () => add(x))));
				const f = el('form', 'fx-ord-own');
				const inp = el('input', 'fx-pd-input');
				inp.type = 'text';
				inp.maxLength = 40;
				inp.autocomplete = 'off';
				inp.placeholder = tr('something else …');
				inp.setAttribute('aria-label', tr('Name it yourself'));
				// a new level says what it is right away (1.3.6.39): a name counts as sender or recipient only, a word anywhere in the text
				const kinds = el('div', 'fx-ord-chips fx-ord-newkind');
				kinds.append(el('span', 'fx-ord-what', tr('This is')), ...[['name', tr('a name')], ['words', tr('a word')]].map(([how, t]) => chip(t, () => own(how))));
				kinds.hidden = true;
				const own = (how) => {
					const name = inp.value.trim();
					const known = g.sug.find((x) => low(x.name) === low(name));
					if (known || (name && how)) {
						add(known || { k: '', name, how });
					} else if (name) {
						kinds.querySelector('button').focus();
					} else {
						inp.focus();
					}
				};
				inp.addEventListener('input', () => { kinds.hidden = !inp.value.trim(); });
				f.append(inp, kinds);
				f.addEventListener('submit', (e) => {
					e.preventDefault();
					own('');
				});
				line.appendChild(f);
				askBox.appendChild(line);
				const less = el('div', 'fx-place-links');
				less.append(btn('fx-pd-link', tr('Not a level: the others must have it, too'), () => {
					askBox.textContent = '';
					must(g.v);
				}), btn('fx-pd-link', tr('Cancel'), () => { askBox.textContent = ''; }));
				askBox.appendChild(less);
			}
			askBox.scrollIntoView({ block: 'nearest' });
		}
		/** The first of a household told: the others of the same name are offered. */
		async function others(v) {
			let r = null;
			try {
				r = await post({ op: 'home', a: v });
			} catch (e) {
				return;
			}
			if (!r || !(r.names || []).length || st.view !== 'nav' || askBox.childNodes.length) {
				return;
			}
			askBox.append(el('div', 'fx-ord-q', tr('Also in your household?')));
			const line = el('div', 'fx-ord-chips');
			r.names.forEach((n) => {
				const c = chip(n, () => {
					c.remove();
					const l = [ord.taps, ord.levels].map((x) => x.find((y) => y.k === 'person')).filter(Boolean);
					l.forEach((x) => { x.more = [...new Set((x.more || []).concat([n]))]; });
					if (!line.querySelector('.fx-ord-name1')) {
						askBox.textContent = '';
					}
					paintOrder();
				}, 'fx-ord-name1');
				line.appendChild(c);
			});
			line.appendChild(btn('fx-pd-link', tr('Done'), () => { askBox.textContent = ''; }));
			askBox.appendChild(line);
		}
		const must = (t) => {
			const m = asMark(t);
			st.plus = st.plus.filter((x) => (m[0] === 'year' ? x[0] !== 'year' : x[1] !== m[1])).concat([m]);
			toNav();
		};
		/** The text of the paper to tap in, read once. */
		async function text() {
			if (textBox.childNodes.length) {
				light();
				return;
			}
			let r = null;
			try {
				r = await post({ op: 'read', id: o.doc.id });
			} catch (e) {
				return;   // the panel files without it as well
			}
			textBox.textContent = '';
			if (!r.lines.length) {
				textBox.appendChild(el('div', 'fx-place-note', r.broken ? tr('The text inside this PDF is damaged, although it looks right. Fundus does not file by it. If text recognition is set up, the pages are read anew in the background.') : tr('Fundus cannot read any text in it.')));
				return;
			}
			textBox.appendChild(el('div', 'fx-place-head', tr('Sort further: tap a name, a number or a date')));
			const page = el('div', 'fx-place-page');
			words = wordsInto(page, r.lines);
			strokes(page, words, (a, b, tap) => pick(words.slice(a, b + 1).map((w) => w.t).join(' '), r.lines[words[a].line], !tap, [a, b]));
			textBox.appendChild(page);
			light();
		}
		function toNav() {
			st.view = 'nav';
			p.root.classList.toggle('fx-place-tall', nav.at !== 0);   // the document's text to tap in comes with the binder
			p.h.textContent = tr('File away');
			p.body.textContent = p.foot.textContent = '';
			if ((o.places || []).length) {
				const here = el('div', 'fx-place-now');
				here.append(el('span', 'fx-place-sub', tr('Lies in')), el('span', 'fx-place-name', o.places.map((x) => x.path).join(', ')));
				p.body.appendChild(here);
				// why (1.3.6.16): from the server, by the very rules that put it there
				const why = el('ul', 'fx-why');
				p.body.appendChild(why);
				if (!more.length) {
					post({ op: 'why', id: o.doc.id }).then((r) => {
						const list = (r.places || []).filter((x) => (x.why || []).length);
						list.forEach((x) => x.why.forEach((t) => why.appendChild(el('li', '', (list.length > 1 ? x.path + ' – ' : '') + t))));
					}).catch(() => {});
				}
			}
			const req = st.plus.filter((m) => m[0] !== 'year');
			if (req.length) {
				const by = el('div', 'fx-place-by');
				by.appendChild(el('span', 'fx-place-sub', tr('Must be on the others, too')));
				req.forEach((m) => {
					const c = pen(tr, { k: m[0], v: m[1], label: m[3] });
					const x = btn('fx-place-markx', '×', () => {
						st.plus.splice(st.plus.indexOf(m), 1);
						toNav();
					});
					x.setAttribute('aria-label', tr('Take away “{name}”', { name: m[1] }));
					c.appendChild(x);
					by.appendChild(c);
				});
				const n = el('div', 'fx-place-sub fx-place-count');
				p.body.append(by, n);
				post({ op: 'count', id: o.doc.id, marks: cut(req.filter((m) => !m.auto)), also: cut(req.filter((m) => m.auto)) }).then((c) => {
					n.textContent = c.enough ? c.n === 1 ? tr('1 other document has this') : tr('{n} other documents have this', { n: num(c.n) }) : '';
				}).catch(() => {});
			}
			p.body.append(nav.box, pathBox, fromBox, askBox, treeBox, textBox);
			go = btn('fx-pd-yes fx-place-main ' + (o.yesClass || ''), tr('File here'), () => (nav.inbox ? toInbox() : inPlace() && !own().length ? arrange() : file({})));
			p.foot.appendChild(go);
			toOrder();
			text();
		}
		const inPlace = () => (o.places || []).length > 0 && !more.length && nav.at === nav.nodeOf(o.places[0].path);
		/** Rule 1b: out of all its places. */
		const toInbox = () => run(async () => {
			const r = await post({ op: 'inbox', ids: [o.doc.id].concat(more) });
			st.res = { token: r.token, id: o.doc.id, node: 0, path: tr('Inbox – without a place'), n: 0, docs: [], near: [], marks: [], vague: false, years: null, year: null, else: 0, only: true, inbox: true };
			told();
			toDone();
			if (o.done) {
				o.done(st.res);
			}
		});
		/** It lies there already: only how the binder is sorted, and whose names stand on this paper. */
		const arrange = () => run(async () => {
			st.res = await post({ op: 'arrange', id: o.doc.id, node: nav.at, levels: sentLevels() });
			told();
			toDone();
			if (o.done) {
				o.done(st.res);
			}
		});
		function paintGo() {
			if (go) {
				if (nav.inbox) {
					go.disabled = !more.length && !(o.places || []).length;   // it lies there already
					go.textContent = tr('File here');
					go.title = '';
					return;
				}
				// where it lies already there is nothing to file, only what was marked or sorted to apply
				const same = inPlace();
				go.disabled = !nav.at || (same && !own().length && !ord.changed);
				go.textContent = same ? tr('Apply') : tr('File here');
				go.title = nav.at ? nav.path() : '';
			}
		}
		/** Files, or files anew after a judgement: the step before is taken back by the server. */
		const file = (c) => run(async () => {
			const data = { op: 'file', id: o.doc.id, node: st.res ? st.res.tab || st.res.node : nav.at, in: st.ins, out: st.out, made: nav.made, plus: st.byMark ? [] : cut(own()), also: cut(st.plus.filter((m) => m.auto)) };
			if (st.byMark && !st.res && own().length) {
				data.marks = cut(own());   // chosen in the marker: these, not a guess beside them
			}
			if (c.marks || st.marks) {
				data.marks = c.marks || st.marks;
			}
			if (ord.changed) {
				data.levels = sentLevels();
			}
			if (st.res) {
				data.token = st.res.token;
			}
			const r = await post(data);
			if (c.marks) {
				st.marks = c.marks;
			}
			st.res = r;
			told();
			r.differ ? toDiffer() : toDone();
			if (o.done) {
				o.done(r);
			}
		}, st.res ? '' : tr('Looking for others like it …'));

		// ---- what went along (rule 2)
		function toDone() {
			const r = st.res;
			p.root.classList.remove('fx-place-tall');
			st.view = 'done';
			p.body.textContent = p.foot.textContent = '';
			p.h.textContent = r.only && !r.inbox ? tr('Sorted') : tr('Filed');
			p.body.appendChild(el('div', 'fx-place-to', [r.path].concat(r.inbox ? [] : ord.way.length ? ord.way : r.year ? [r.year] : []).join(' › ')));
			if (ord.changed && ord.tree && !r.inbox) {
				showTree(p.body, ord.tree);
			}
			if (r.years) {
				p.body.appendChild(el('div', 'fx-place-note fx-place-years', tr('By year: {list}', { list: perYear(tr, r.years) })));
				if (r.years.some(([y]) => !y)) {
					p.body.appendChild(el('div', 'fx-place-note', tr('Those without a year stay in the tab above.')));
				}
			}
			const section = (text, list, label, cls, judge) => {
				p.body.appendChild(el('div', 'fx-place-head', text));
				const ul = el('ul', 'fx-place-docs');
				list.forEach((d) => ul.appendChild(paper(o, d, label, cls, () => judge(d))));
				p.body.appendChild(ul);
			};
			if (r.left) {
				// those beside it in the old tab did not follow (1.3.6.20): said, and taken along with one tap
				const l = el('div', 'fx-place-note fx-place-left', r.left.n === 1 ? tr('1 document beside it stayed in “{path}”.', { path: r.left.path }) : tr('{n} documents beside it stayed in “{path}”.', { n: num(r.left.n), path: r.left.path }));
				const b = btn('fx-pd-link', tr('Take them along'), () => run(async () => {
					const w = r.left;
					await post({ op: 'along', id: o.doc.id, ids: w.ids });
					r.left = null;
					l.textContent = '✓ ' + (w.n === 1 ? tr('1 document moved along') : tr('{n} documents moved along', { n: num(w.n) }));
					const i = { n: w.n, name: tr('1 document'), path: r.way || r.path };
					(o.changed || window.FundusFiling.changed)(i);
				}));
				l.append(' ', b);
				p.body.appendChild(l);
			}
			if (r.n) {
				section(r.n === 1 ? tr('1 more like it went along') : tr('{n} more like it went along', { n: num(r.n) }), r.docs, tr('Does not belong'), 'fx-place-no', (d) => {
					st.out.push(d.id);
					st.ins = st.ins.filter((x) => x !== d.id);
					file({});
				});
				if (r.n > r.docs.length) {
					p.body.appendChild(el('div', 'fx-place-note', tr('… and {n} more', { n: num(r.n - r.docs.length) })));
				}
			} else if (!r.only) {
				p.body.appendChild(el('div', 'fx-place-note', r.vague ? tr('Fundus found nothing on it to recognise others by. Mark what must be on them, or leave it at this one.')
					: tr('No others like it yet. Those to come will be filed here by themselves.')));
			}
			if (r.near.length) {
				section(tr('Perhaps these, too?'), r.near, tr('Belongs here'), 'fx-place-yes', (d) => {
					st.ins.push(d.id);
					st.out = st.out.filter((x) => x !== d.id);
					file({});
				});
			}
			if (r.else) {
				p.body.appendChild(el('div', 'fx-place-note', r.else === 1 ? tr('1 more like it has its place elsewhere and stays there.') : tr('{n} more like it have their place elsewhere and stay there.', { n: num(r.else) })));
			}
			if (r.marks.length || r.vague) {
				const m = el('div', 'fx-place-by');
				if (r.marks.length && !r.vague) {
					m.appendChild(el('span', 'fx-place-sub', tr('Recognised by')));
					r.marks.forEach((x) => m.appendChild(pen(tr, x)));
				}
				m.appendChild(btn('fx-pd-link', tr('Mark it yourself …'), toMark));
				p.body.appendChild(m);
			}
			if (r.marks.length && !r.vague && !r.years) {
				p.body.appendChild(btn('fx-pd-link', tr('File by year …'), toMark));
			}
			p.foot.append(btn('fx-pd-no', tr('Undo'), undo));
			const nx = o.next ? o.next(st.res) : null;
			if (nx) {
				p.foot.append(btn('fx-pd-no', tr('Done'), () => p.close()), btn('fx-pd-yes ' + (o.yesClass || ''), tr('Next document'), () => nx(nav.up())));
			} else {
				p.foot.append(btn('fx-pd-yes ' + (o.yesClass || ''), tr('Done'), () => p.close()));
			}
		}
		const undo = () => run(async () => {
			await post({ op: 'undo', token: st.res.token });
			st.res = st.marks = null;
			st.out = [];
			st.ins = more.slice();
			nav.clearMade();
			await nav.load();
			ord.at = -1;
			told(true);
			toNav();
			nav.go(nav.at);
		});

		// ---- the marker (rule 4)
		async function toMark() {
			let r = null;
			if (!await run(async () => { r = await post({ op: 'read', id: o.doc.id }); }, tr('Loading …'))) {
				return;
			}
			st.view = 'mark';
			p.root.classList.add('fx-place-tall');
			p.h.textContent = tr('What must be on it');
			p.body.textContent = p.foot.textContent = '';
			const marks = st.res ? (st.res.marks || []).map((m) => ({ k: m.k, v: m.v, label: m.label, at: m.at })) : st.plus.map((m) => ({ k: m[0], v: m[1], at: m[2], label: m[3], auto: m.auto }));
			const chips = el('div', 'fx-place-by');
			const count = el('div', 'fx-place-count');
			count.setAttribute('aria-live', 'polite');
			const page = el('div', 'fx-place-page');
			p.body.append(el('div', 'fx-place-note', r.lines.length ? tr('Tap or stroke over the words that all of them have in common.') + ' ' + tr('A year turns blue: the documents then go into tabs by the year that stands there.')
				: tr('Fundus cannot read any text in it.')), chips, count, page);
			const words = wordsInto(page, r.lines);
			const spans = new Map();   // mark → [from, to] in words
			const find = (v, at) => {
				const all = finds(v);
				return all.sort((x, y) => Math.abs(words[x[0]].at - at) - Math.abs(words[y[0]].at - at))[0] || null;
			};
			const finds = (v) => findIn(words, v);
			/** The word a year stands in, the nearest to its place. */
			const findYear = (m) => words.map((w, i) => [w, i]).filter(([w]) => w.year === m.v).sort((x, y) => Math.abs(x[0].at - m.at) - Math.abs(y[0].at - m.at)).map(([, i]) => [i, i])[0] || null;
			marks.forEach((m) => {
				const at = m.k === 'year' ? findYear(m) : m.k === 'text' || m.k === 'sender' ? find(m.v, m.at > 0 ? m.at : 0) : null;
				if (at) {
					spans.set(m, at);
				}
			});
			let timer = 0;
			let ask = 0;
			const list = (auto) => marks.filter((m) => auto === undefined || !!m.auto === auto).map(sent);
			const paint = () => {
				unpaint(words);
				spans.forEach((at, m) => paintSpan(words, at, m.k === 'year'));
				chips.textContent = '';
				marks.forEach((m) => {
					const c = pen(tr, m);
					const x = btn('fx-place-markx', '×', () => drop(m));
					x.setAttribute('aria-label', tr('Take away “{name}”', { name: m.label || m.v }));
					c.appendChild(x);
					chips.appendChild(c);
				});
				ok.disabled = !!st.res && !marks.length;
				clearTimeout(timer);
				const mine = ++ask;
				count.classList.add('fx-place-busy');
				timer = setTimeout(async () => {
					let c = null;
					try {
						c = marks.length ? await post({ op: 'count', id: o.doc.id, marks: list(false), also: list(true) }) : { n: 0, enough: false };
					} catch (e) {
						c = null;
					}
					if (mine === ask) {
						count.classList.remove('fx-place-busy');
						count.textContent = !c ? '' : !c.enough ? tr('That alone says too little – mark one more thing.') : c.n === 1 ? tr('1 other document has this') : tr('{n} other documents have this', { n: num(c.n) });
						if (c && c.enough && c.years) {
							count.appendChild(el('div', 'fx-place-sub', tr('By year: {list}', { list: perYear(tr, c.years) })));
						}
					}
				}, 350);
			};
			const drop = (m) => {
				spans.delete(m);
				marks.splice(marks.indexOf(m), 1);
				paint();
			};
			const mark = (a, b) => {
				if (a === b && words[a].year) {   // a year alone: what changes; one of them only
					const was = marks.find((m) => m.k === 'year');
					if (was) {
						spans.delete(was);
						marks.splice(marks.indexOf(was), 1);
					}
					const y = { k: 'year', v: words[a].year, at: words[a].at };
					marks.push(y);
					spans.set(y, [a, b]);
					paint();
					return;
				}
				text(a, b);
			};
			const text = (a, b) => {
				// joined with what is marked beside it in the same line; what lies inside is taken in
				[...spans].forEach(([m, [x, y]]) => {
					if ((m.k !== 'year' || (x >= a && x <= b)) && words[x].line === words[a].line && x <= b + 1 && y >= a - 1) {
						a = Math.min(a, x);
						b = Math.max(b, y);
						spans.delete(m);
						marks.splice(marks.indexOf(m), 1);
					}
				});
				const m = { k: 'text', v: words.slice(a, b + 1).map((w) => w.t).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), at: words[a].at };
				if (plain(m.v)) {
					marks.push(m);
					spans.set(m, [a, b]);
				}
				paint();
			};
			strokes(page, words, (a, b, tap) => {
				const on = tap ? [...spans].find(([, [x, y]]) => a >= x && a <= y) : null;
				if (on && on[0].k === 'year') {
					drop(on[0]);
					text(a, a);   // once more: it must be this very year
				} else if (on) {
					drop(on[0]);
				} else {
					mark(a, b);
				}
			});
			const ok = btn('fx-pd-yes ' + (o.yesClass || ''), tr('Apply'), () => {
				if (!st.res) {
					st.plus = marks.map((m) => Object.assign([m.k, m.v, m.at, m.label].filter((x, i) => i < 2 || x !== undefined || m.label), { auto: m.auto }));
					st.byMark = marks.length > 0;
					if (nav.at && marks.length && (o.places || []).length && nav.at === nav.nodeOf(o.places[0].path)) {
						file({});   // it has its place: corrected at once
					} else {
						toNav();
					}
					return;
				}
				st.out = [];   // judged by other marks: they are seen anew
				file({ marks: list() });
			});
			p.foot.append(btn('fx-pd-no', tr('Back'), () => (st.res ? toDone() : toNav())), ok);
			st.mark = (t) => {
				const [k, v] = asMark(t);
				const old = marks.find((m) => m.k === 'year');
				if (k === 'year' && old) {
					drop(old);
				}
				marks.push({ k, v });
				const f = k === 'year' ? findYear({ v, at: 0 }) : find(t, 0);
				if (f) {
					spans.set(marks[marks.length - 1], f);
					marks[marks.length - 1].at = words[f[0]].at;
				}
				paint();
			};
			paint();
		}

		// ---- two that look alike (rule 5)
		function toDiffer() {
			const d = st.res.differ;
			st.view = 'differ';
			p.h.textContent = tr('What tells them apart?');
			p.body.textContent = p.foot.textContent = '';
			p.body.appendChild(el('div', 'fx-place-note', tr('This document looks like those in “{path}”. Tap what makes the difference.', { path: d.path })));
			const answer = (a, b, whole) => run(async () => {
				st.res = Object.assign({ near: [], else: 0 }, await post({ op: 'differ', id: o.doc.id, node: st.res.tab || st.res.node, other: d.node, a, b, whole, token: st.res.token, made: nav.made, levels: ord.changed ? sentLevels() : undefined }));
				st.marks = st.res.marks.map(sent);
				told();
				toDone();
			});
			const t = el('div', 'fx-place-two');
			const col = (head, doc) => {
				const c = el('div', 'fx-place-col');
				c.append(el('span', 'fx-place-sub', head), el('span', 'fx-place-name', doc ? doc.name : ''));
				return c;
			};
			t.append(col(tr('This document'), d.mine || o.doc), col(d.path, d.other));
			p.body.appendChild(t);
			d.spots.forEach((s) => {
				const b = btn('fx-place-spot', undefined, () => answer(s.a, s.b, false));
				b.append(el('span', s.a ? '' : 'fx-place-none', s.a || tr('not on it')), el('span', s.b ? '' : 'fx-place-none', s.b || tr('not on it')));
				p.body.appendChild(b);
			});
			if (!d.spots.length) {
				p.body.appendChild(el('div', 'fx-place-note', tr('Fundus finds no difference in the text of the two.')));
			}
			const all = el('div', 'fx-place-links');
			all.append(btn('fx-pd-link', tr('No difference – all of them belong to “{path}”', { path: st.res.path }), () => answer('', '', true)),
				btn('fx-pd-link', tr('Only this one, the others stay where they are'), () => {
					delete st.res.differ;
					st.res.near = [];
					st.only = true;
					toOnly();
				}));
			p.body.appendChild(all);
			p.foot.append(btn('fx-pd-no', tr('Undo'), undo));
		}
		function toOnly() {
			toDone();
			p.body.querySelectorAll('.fx-place-note, .fx-place-by').forEach((n) => n.remove());
			p.body.appendChild(el('div', 'fx-place-note', tr('Only this document was filed here.')));
		}

		p.word = (t, whole) => {
			if (st.view === 'mark') {
				st.mark(t);
			} else if (st.view === 'done') {
				toMark().then(() => st.view === 'mark' && st.mark(t));   // seen first, applied then
			} else if (st.view === 'nav') {
				if (whole && !YEAR.test(t)) {
					must(t);
				} else {
					pick(t, t, true);
				}
			}
		};
		toNav();
		run(async () => {
			// where it stands is asked anew: the entry of the list may be older than the filing (just read in, filed on another device)
			const [now1, , found] = await Promise.all([more.length ? null : o.request('GET', '/api/binders/doc?id=' + o.doc.id).catch(() => null), nav.load(),
				(o.words || []).length || o.query ? post({ op: 'words', id: o.doc.id, a: o.query || '', words: o.words || [] }).catch(() => null) : null]);
			if (now1 && now1.places) {
				o.places = now1.places.filter((x) => x.path);
			}
			if (found && found.find) {   // joined with AND and OR: the whole of it, and nothing guessed beside it
				st.plus = [['find', found.find]].concat(st.plus);
				st.byMark = true;
			} else if (found) {   // rule 6
				st.plus = found.words.filter((w) => !st.plus.some((m) => plain(m[1]) === plain(w))).map((w) => Object.assign(['text', w, -1], { auto: true })).concat(st.plus);
			}
			toNav();
			const at = o.at || ((o.places || []).length ? nav.nodeOf(o.places[0].path) : 0);
			nav.go(at);
		}, tr('Loading …'));
		return p;
	}

	// ------------------------------------------------------------------ stacks

	function stacks(o) {
		const tr = o.tr;
		const p = shell(o, 'fx-place-wide', tr('Lay out in stacks'));
		const post = (data) => o.request('POST', '/api/binders/alike', data);
		const nav = walker(o, () => paint());
		let data = null;
		let on = null;     // the stack taken up
		let last = null;   // filed last: { token, text }
		const left = el('div', 'fx-place-stacks');
		const right = el('div', 'fx-place-target');
		const cols = el('div', 'fx-place-cols');
		cols.append(left, right);
		p.body.append(cols);
		const undoBtn = btn('fx-pd-no', tr('Undo'), () => act(async () => {
			await post({ op: 'undo', token: last.token });
			last = null;
			await load();
		}));
		const go = btn('fx-pd-yes ' + (o.yesClass || ''), tr('File here'), () => on && nav.at && file(on, nav.at));
		const back = btn('fx-pd-no fx-place-back', tr('Back'), () => take(null));
		p.foot.append(back, undoBtn, go);

		const act = async (f, text) => {
			p.busy(true);
			p.say(text || tr('Saving …'), true);
			try {
				await f();
				p.say(last ? last.text : '');
			} catch (e) {
				p.say(e.message);
			} finally {
				p.busy(false);
				paint();
			}
		};
		async function load() {
			data = await post({ op: 'stacks', node: o.node || 0 });
			on = null;
			await nav.load();
			draw();
		}
		const file = (s, node) => act(async () => {
			const r = await post({ op: 'file', id: s.id, node, marks: s.marks, made: nav.made });
			nav.clearMade();
			last = { token: r.token, text: r.n ? tr('{n} documents filed in “{path}”', { n: num(r.n + 1), path: r.path }) : tr('1 document filed in “{path}”', { path: r.path }) };
			if (window.FundusFiling) {
				window.FundusFiling.changed();
			}
			data.stacks = data.stacks.filter((x) => x !== s);
			data.total -= s.n;
			on = null;
			draw();
		});
		const take = (s) => {
			on = on === s ? null : s;
			draw();
			if (on && window.innerWidth < 700) {
				p.body.scrollTop = 0;
			}
		};
		function draw() {
			left.textContent = '';
			if (!data) {
				return;
			}
			p.name.textContent = (data.total === 1 ? tr('1 document in the inbox') : tr('{n} documents in the inbox', { n: num(data.total) }))
				+ (data.stacks.length ? ' · ' + (data.stacks.length === 1 ? tr('1 stack') : tr('{n} stacks', { n: num(data.stacks.length) })) : '')
				+ (data.pending ? ' · ' + tr('still being counted') : '');
			if (!data.stacks.length) {
				left.appendChild(el('div', 'fx-place-note', tr('No documents that look alike lie here. File the others one by one.')));
			}
			data.stacks.forEach((s) => {
				const c = el('div', 'fx-place-stack' + (s === on ? ' fx-place-on' : ''));
				const b = btn('fx-place-row', undefined, () => !c.fxDragged && take(s));
				b.setAttribute('aria-pressed', s === on ? 'true' : 'false');
				const i = el('span', 'fx-place-ic');
				i.innerHTML = STACK;
				const t = el('span', 'fx-place-txt');
				t.append(el('span', 'fx-place-name', s.name), el('span', 'fx-place-sub', s.sub));
				b.append(i, t, el('span', 'fx-place-n', num(s.n)));
				c.appendChild(b);
				if (s === on) {
					const ul = el('ul', 'fx-place-docs');
					s.docs.forEach((d) => ul.appendChild(paper(o, d)));
					if (s.n > s.docs.length) {
						ul.appendChild(el('li', 'fx-place-note', tr('… and {n} more', { n: num(s.n - s.docs.length) })));
					}
					c.appendChild(ul);
				}
				drag(c, b, s);
				left.appendChild(c);
			});
			right.textContent = '';
			right.append(el('div', 'fx-place-head', on ? tr('Where does this stack go?') : tr('Tap a stack, or drag it to its place')), nav.box);
			paint();
		}
		function paint() {
			p.root.classList.toggle('fx-place-has', !!on);
			go.disabled = !on || !nav.at;
			undoBtn.hidden = !last;
			back.hidden = !on;
		}
		/** With the mouse or a pen: onto a binder or tab at the right. Fingers scroll the list; they tap. */
		function drag(card, b, s) {
			b.addEventListener('pointerdown', (e) => {
				if (e.button !== 0 || e.pointerType === 'touch') {
					return;
				}
				const x0 = e.clientX;
				const y0 = e.clientY;
				let g = null;
				let over = null;
				let open1 = 0;
				const hit = (ev) => {
					const n = document.elementFromPoint(ev.clientX, ev.clientY);
					return n && n.closest('.fx-place-target [data-node]');
				};
				const move = (ev) => {
					if (!g && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) {
						return;
					}
					if (!g) {
						g = el('div', 'fx-place-ghost', s.name + ' · ' + num(s.n));
						p.root.appendChild(g);
					}
					ev.preventDefault();
					g.style.transform = 'translate(' + (ev.clientX + 12) + 'px,' + (ev.clientY + 8) + 'px)';
					const n = hit(ev);
					if (n !== over) {
						over && over.classList.remove('fx-place-over');
						n && n.classList.add('fx-place-over');
						over = n;
						clearTimeout(open1);
						// held over a binder: it opens, as folders do in the Finder
						open1 = n ? setTimeout(() => nav.go(Number(n.dataset.node)), 900) : 0;
					}
				};
				const end = (ev) => {
					document.removeEventListener('pointermove', move);
					document.removeEventListener('pointerup', end);
					document.removeEventListener('pointercancel', end);
					clearTimeout(open1);
					if (!g) {
						return;
					}
					g.remove();
					card.fxDragged = true;
					setTimeout(() => { card.fxDragged = false; }, 0);
					over && over.classList.remove('fx-place-over');
					const n = ev.type === 'pointerup' ? hit(ev) : null;
					const onto = ev.type === 'pointerup' && !n && document.elementFromPoint(ev.clientX, ev.clientY);
					if (n) {
						file(s, Number(n.dataset.node));
					} else if (onto && onto.closest('.fx-place-target') && nav.at) {
						file(s, nav.at);   // let go in the open binder itself
					}
				};
				document.addEventListener('pointermove', move);
				document.addEventListener('pointerup', end);
				document.addEventListener('pointercancel', end);
			});
			b.addEventListener('dragstart', (e) => e.preventDefault());
		}
		paint();
		act(load, tr('Laying the documents on stacks …'));
		return p;
	}

	/** The menu of the right click in a document. items: [label, run]. */
	function menu(x, y, items, host) {
		document.querySelectorAll('.fx-place-menu').forEach((n) => n.remove());
		const m = el('div', 'fx-place-menu');
		m.setAttribute('role', 'menu');
		const shut = () => {
			m.remove();
			document.removeEventListener('pointerdown', away, true);
			document.removeEventListener('keydown', key, true);
		};
		const away = (e) => !m.contains(e.target) && shut();
		const key = (e) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				shut();
			}
		};
		items.forEach(([label, run]) => {
			const b = btn('fx-place-menurow', label, () => {
				shut();
				run();
			});
			b.setAttribute('role', 'menuitem');
			b.addEventListener('pointerdown', (e) => e.preventDefault());   // the selection stays
			m.appendChild(b);
		});
		host.appendChild(m);
		m.style.left = Math.max(8, Math.min(x, window.innerWidth - m.offsetWidth - 8)) + 'px';
		m.style.top = Math.max(8, Math.min(y, window.innerHeight - m.offsetHeight - 8)) + 'px';
		document.addEventListener('pointerdown', away, true);
		document.addEventListener('keydown', key, true);
	}

	window.FundusPlace = {
		open, stacks, menu,
		isOpen: () => !!now && !!now.word,
		word: (t, must) => !!(now && now.word) && (now.word(t, must), true),
		close: () => now && now.close(),
	};
})();
