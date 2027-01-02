/**
 * One editor for the filing binders (1.2.7.4, Jo: "the admin may make a company's default set instead of the private
 * person's"): binders, tabs and tabs below (five levels), each with its name, its rules folded away (words or numbers,
 * senders, folders – one is enough; only these document types; not what lies in another binder), "+ Tab", "×".
 *   FundusBinderEditor(o)  o.treeBox, o.msg, o.t, o.op(what) → Promise(info): add {parent, name}, set {id, name |
 *                          rules | star}, del {id}; o.show(node) (the count, personal page), o.stars (the template:
 *                          the ✱ choice), o.template (the questions), o.empty (text without binders), o.onDraw(info),
 *                          the proposal as a draft (1.2.7.6): o.idPrefix, o.busyText / o.doneText, o.noConfirm,
 *                          o.countTitle, o.decorate(node, head), o.after(node, item); a node with fixed: name only shown;
 *                          moving (1.2.7.7): op move {id, parent} and merge {id, into} – "⇄" in each row, dragging
 *                          on a Mac; o.terms(node) → Promise(numbers): how many each line of the rules brings;
 *                          o.known(level, text, whole) → Promise({names, more, pending, old}): the names there are (js/ask 06-names.js)
 *                          o.quick: the server saves without counting when told { quick: true }; o.truth() → Promise(info), at once, when a change was refused;
 *                          o.levels(list): the levels have changed. Every change goes through js/ask 07-nowait.js
 *                          o.quiet: nothing is said while it is counted, the numbers are pale (the app)
 *   → { set(info, asked), asked(), change(what, done), focusNew(id), at(id) (shows a node) }
 *
 * AN ANSWER IS TAKEN ONLY … (1.3.6.54, Jo: "things entered a moment ago vanish again and the position suddenly jumps", on a big filing, where answers take
 * seconds). The server's tree goes one way onto the page, take(), and only
 *  1. when it was asked for while nothing was on its way to the server – asked() gives the mark for it, null: not now –,
 *  2. when nothing was changed here since. What is refused needs no second try: the change that came between is counted once it is quiet (countSoon()).
 *  3. Never under the reader's hands: while something is typed or pressed it waits. A tree changed below the fields drawn from the old one lost the next entry.
 *  4. Whatever is drawn anew, what one looks at stays where it is on the screen: the field with the cursor, else the row touched last, else the top one in
 *     sight (held()). A finger leaves no cursor behind, and tabs that make themselves come in above.
 * Test: tests/ui/nc_kept.js
 * Whose filing it is and what the server is asked stands in 02-own.js, js/admin and the proposal of js/personal.
 */
(function () {
	'use strict';
	/*
	 * A redraw keeps every scroll position (1.2.7.31, Jo: unfolding a binder made the list jump to its top): the box
	 * itself, each scrolling box around it and the page – emptied and filled anew, a box falls back to its top.
	 */
	const keepScroll = window.FundusKeepScroll = (elx) => {
		const kept = [];
		for (let e = elx; e && e !== document.documentElement; e = e.parentElement) {
			if (e.scrollTop || e.scrollLeft) {
				kept.push([e, e.scrollTop, e.scrollLeft]);
			}
		}
		const se = document.scrollingElement || document.documentElement;
		kept.push([se, se.scrollTop, se.scrollLeft]);
		return () => kept.forEach(([e, top, left]) => {
			if (e.scrollTop !== top) {
				e.scrollTop = top;
			}
			if (e.scrollLeft !== left) {
				e.scrollLeft = left;
			}
		});
	};

	/*
	 * The shadow at the edge of a framed list where more follows (1.2.6.42, .fundus-scrollbox in admin.css) – set
	 * while scrolling and whenever lists change or appear. One for both settings pages (1.3.3.17).
	 */
	window.FundusScrollShade = function () {
		const mark = (el) => {
			el.classList.toggle('fsb-more-up', el.scrollTop > 2);
			el.classList.toggle('fsb-more-down', el.scrollTop + el.clientHeight < el.scrollHeight - 2);
		};
		const all = () => document.querySelectorAll('.fundus-scrollbox').forEach(mark);
		document.addEventListener('scroll', (e) => {
			if (e.target instanceof Element && e.target.classList.contains('fundus-scrollbox')) {
				mark(e.target);
			}
		}, true);
		let queued = false;
		const soon = () => {
			if (!queued) {
				queued = true;
				requestAnimationFrame(() => {
					queued = false;
					all();
				});
			}
		};
		new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
		window.addEventListener('resize', soon);
		all();
	};

	/*
	 * A field for folders with Nextcloud's folder picker beside it, as in the rules (1.2.7.41: "never filed" on the
	 * administration and the personal page – one door). o: t, label, value (list), placeholder, hint, onChange(list).
	 */
	const CHEV_RIGHT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
	const CHEV_DOWN = window.FundusChevron = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
	const RULES_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';

	/*
	 * The explanations of the settings pages behind ⓘ (1.2.7.69, Jo: the pages shorter): every hint text of some
	 * length is folded away, an ⓘ beside its heading or label shows it where it is. Not: warnings, state lines
	 * (installed version, "created / changed"), the usage line, live messages, short hints, the rules (own ⓘ).
	 * Hints drawn later (the AI part, the proposal …) are folded as they come.
	 */
	window.FundusFoldHints = function (root, t) {
		if (!root || root.dataset.hintsFolded) {
			return;
		}
		root.dataset.hintsFolded = '1';
		const SEL = 'p.settings-hint, em.fundus-admin-hint, p.fundus-admin-hint';
		const skip = (h) => !!h.dataset.hintDone || !!h.closest('.fundus-bd-rules2, .fundus-ask, .fundus-bd-terms')
			|| h.classList.contains('fundus-meta') || h.classList.contains('fundus-keep')
			|| h.classList.contains('fundus-bd-terms') || h.id === 'fundus-installed' || h.id === 'fundus-all-users' || h.hasAttribute('aria-live') || h.textContent.trim().length < 40;
		// the label in the same row above the text (label, field, line break, text)
		const rowLabel = (h) => {
			let n = h.previousElementSibling;
			while (n && n.tagName !== 'LABEL' && !n.classList.contains('fundus-admin-label')) {   // a label may be a span (the mails' period)
				n = n.previousElementSibling;
			}
			return n;
		};
		// the heading of the section the text begins: nothing between them but status lines
		const headOf = (h) => {
			for (let box = h; box && box !== root; box = box.parentElement) {
				let n = box.previousElementSibling;
				while (n && (n.tagName === 'BR' || n.classList.contains('fundus-meta'))) {
					n = n.previousElementSibling;
				}
				if (n) {
					return /^H[1-6]$/.test(n.tagName) ? n : null;
				}
			}
			return null;
		};
		const fold = (h) => {
			h.dataset.hintDone = '1';
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fundus-hint-i';
			b.textContent = 'ⓘ';
			b.title = t('Explanation');
			b.setAttribute('aria-label', t('Explanation'));
			b.setAttribute('aria-expanded', 'false');
			h.classList.add('fundus-hint-off');
			b.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				// beside the heading of a folded section: unfold it, else the text would open unseen (1.2.7.91)
				const fb = b.parentElement && b.parentElement.querySelector(':scope > button.fundus-fold-btn[aria-expanded="false"]');
				if (fb) {
					fb.click();
					if (!h.classList.contains('fundus-hint-off')) {
						return;   // was open already before folding
					}
				}
				const off = h.classList.toggle('fundus-hint-off');
				b.setAttribute('aria-expanded', String(!off));
				b.classList.toggle('fundus-on', !off);
			});
			// where it goes: into the heading above, after the label it explains, else in the hint's place.
			// Never alone on a line of its own (1.2.7.91, Jo): the first text of a section belongs to the section's
			// heading, the text below a field to the field's label
			let prev = h.previousElementSibling;
			while (prev && prev.tagName === 'BR') {
				prev = prev.previousElementSibling;
			}
			// beside a caption: into it where it fills a line of its own (after it the ⓘ would start the next line,
			// alone or before the field), else after it – one rule for every caption (1.2.7.110)
			const beside = (c) => {
				// a caption that ends in plain text: held together with its last word, so that a caption breaking on a
				// phone never leaves the ⓘ alone on the last line
				const last = c.lastChild;
				const m = last && last.nodeType === 3 ? /^([\s\S]*?)(\S+)\s*$/.exec(last.data) : null;
				if (m) {
					last.data = m[1];
					const hold = document.createElement('span');
					hold.className = 'fundus-hint-hold';
					hold.append(m[2], b);
					c.appendChild(hold);
					return;
				}
				if (/^(H[1-6]|P|DIV)$/.test(c.tagName) || getComputedStyle(c).display === 'block') {
					c.appendChild(b);
				} else {
					c.after(b);
				}
			};
			const fld = h.parentElement && h.parentElement.matches('.fundus-dr-field') ? h.parentElement : null;
			const next = h.nextElementSibling;
			const group = h.closest('.fundus-group');
			if (fld && fld.firstElementChild && fld.firstElementChild.tagName === 'SPAN') {
				fld.firstElementChild.appendChild(b);   // a field's own caption ("Never file")
			} else if (prev && /^(H[1-6]|LABEL)$/.test(prev.tagName)) {
				beside(prev);
			} else if (prev && prev.matches('.fundus-admin-row, .fundus-dr-field') && prev.querySelector('label')) {
				beside(prev.querySelector('label'));
			} else if (rowLabel(h)) {
				beside(rowLabel(h));
			} else if (headOf(h)) {
				beside(headOf(h));
			} else if (next && next.matches('.fundus-admin-row') && next.querySelector('label') && !next.querySelector('.fundus-hint-i')) {
				beside(next.querySelector('label'));   // nothing above: the text introduces the switch below ("Allow internet services")
			} else if (group && group.querySelector('.fundus-group-h')) {
				beside(group.querySelector('.fundus-group-h'));   // else the group's heading, never a line of its own
			} else {
				h.before(b);
			}
		};
		const run = () => root.querySelectorAll(SEL).forEach((h) => {
			if (!skip(h)) {
				fold(h);
			}
		});
		run();
		let tm = 0;
		new MutationObserver(() => {
			clearTimeout(tm);
			tm = setTimeout(run, 30);
		}).observe(root, { childList: true, subtree: true });
	};

	window.FundusFolderField = function (o) {
		const t = o.t;
		const split = (v) => String(v || '').split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
		const w = document.createElement('label');
		w.className = 'fundus-dr-field fundus-dr-wide fundus-dr-folders';
		const cap = document.createElement('span');
		cap.textContent = o.label;
		const i = document.createElement('input');
		i.type = 'text';
		i.spellcheck = false;
		i.value = (o.value || []).join('; ');
		i.placeholder = o.placeholder || '';
		i.addEventListener('change', () => o.onChange(split(i.value)));
		const box = document.createElement('span');
		box.className = 'fundus-dr-pickbox';
		const b = window.FundusFolder.button(t('Choose folder …'), async () => {
			if (await window.FundusFolder.add(t('Choose folder …'), i, split, '; ')) {
				o.onChange(split(i.value));
			}
		});
		box.append(i, b);
		w.append(cap, box);
		if (o.hint) {
			const h = document.createElement('em');
			h.className = 'fundus-admin-hint';
			h.textContent = o.hint;
			w.appendChild(h);
		}
		return { el: w, input: i, set: (list) => {
			if (document.activeElement !== i) {
				i.value = (list || []).join('; ');
			}
		} };
	};

	/*
	 * A box that is drawn anew while somebody works in it (1.3.2.2): an answer that comes while a word is being
	 * typed or a button is held down waits until that is done; the cursor stays in its field otherwise.
	 *   ask()   may it be drawn now? If not, redraw() is called as soon as it may
	 *   keep()  before drawing: → a function that puts the cursor back after it
	 */
	/** What scrolls the element: the box it lies in – or the page. */
	const scrollerOf = (elx) => {
		for (let e = elx; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
			if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
				return e;
			}
		}
		return document.scrollingElement || document.documentElement;
	};
	/** Scrolls what the element lies in. */
	const scrollBy2 = (elx, by) => {
		if (Math.abs(by) >= 1) {
			scrollerOf(elx).scrollTop += by;
		}
	};
	window.FundusScrollBy = scrollBy2;
	window.FundusTyping = function (box, redraw) {
		const TEXT = 'textarea, input:not([type=checkbox]):not([type=radio]):not([type=file])';
		let late = false;
		let down = false;
		let composing = false;
		const cur = () => {
			const a = document.activeElement;
			return a && a !== box && box.contains(a) ? a : null;
		};
		const dirty = () => {
			const a = cur();
			return !!a && a.matches(TEXT) && (composing || (a.fdWas !== undefined && a.value !== a.fdWas));
		};
		const later = () => setTimeout(() => {
			if (late && !down && !dirty()) {
				late = false;
				redraw();
			}
		}, 0);
		const seen = (e) => {
			if (e.target.matches && e.target.matches(TEXT)) {
				e.target.fdWas = e.target.value;
			}
		};
		box.addEventListener('focusin', seen);
		box.addEventListener('change', (e) => {
			seen(e);
			later();
		});
		box.addEventListener('focusout', later);
		box.addEventListener('compositionstart', () => {
			composing = true;
		});
		box.addEventListener('compositionend', () => {
			composing = false;
			later();
		});
		box.addEventListener('pointerdown', () => {
			down = true;
		}, true);
		['pointerup', 'pointercancel', 'dragend'].forEach((k) => document.addEventListener(k, () => {
			if (down) {
				// a touch's click comes a moment after the finger is lifted: the button has to be there still
				setTimeout(() => {
					down = false;
					later();
				}, 80);
			}
		}, true));
		return {
			ask() {
				late = down || dirty();
				return !late;
			},
			/** Something is being typed or pressed right now. */
			busy: () => down || dirty(),
			keep() {
				late = false;
				if (dirty()) {
					cur().blur();   // a phone keeps the cursor in the field when a button is tapped: the word is saved first
				}
				const a = cur();
				if (!a || !a.matches('input, select, textarea, .fundus-bd-addor, .fundus-bd-addand')) {
					return () => {};
				}
				const home = (x) => (x.closest('[data-node]') || { dataset: {} }).dataset.node;
				const node = home(a);
				const like = (x) => (a.id ? x.id === a.id : x.tagName === a.tagName && x.classList[0] === a.classList[0]
					&& x.getAttribute('aria-label') === a.getAttribute('aria-label') && home(x) === node);
				const at = [...box.querySelectorAll(a.tagName)].filter(like).indexOf(a);
				const from = a.matches(TEXT) ? a.selectionStart : null;
				const to = a.matches(TEXT) ? a.selectionEnd : null;
				return () => {
					const b = [...box.querySelectorAll(a.tagName)].filter(like)[at];
					if (!b || cur()) {
						return;
					}
					b.focus({ preventScroll: true });
					if (from !== null) {
						try {
							b.setSelectionRange(from, to);
						} catch (e) {
							// a field without a selection
						}
					}
				};
			},
		};
	};

	window.FundusBinderEditor = function (o) {
		const t = o.t;
		const treeBox = o.treeBox;
		const msg = o.msg;
		const idp = o.idPrefix || 'fundus-bd-';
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
		const starName = (s) => ({ plates: t('one per number plate'), senders: t('one per sender'), shops: t('one per shop'), suppliers: t('one per supplier'), clipfolders: t('one per clip folder'),
			photofolders: t('one per photo folder'), photoyears: t('one per year (photos)'), photoyearfolders: t('one per year, photo folders below') })[s] || s;
		let info = { nodes: [], types: [], max: 5 };
		const open = new Set();   // nodes whose rules are unfolded
		// nodes whose tabs are shown (1.2.7.44, Jo: "Fotos" with hundreds of tabs – endless scrolling): folded by
		// default, kept per page in the browser
		const unfoldKey = 'fundus-bd-unfold:' + idp + (o.template ? 'template' : '');
		const unfold = new Set((() => {
			try {
				return JSON.parse(localStorage.getItem(unfoldKey) || '[]');
			} catch (e) {
				return [];
			}
		})());
		const keepUnfold = () => {
			try {
				localStorage.setItem(unfoldKey, JSON.stringify([...unfold]));
			} catch (e) {
				// only for this visit
			}
		};
		/** Shows a node: every binder and tab above it unfolded. */
		const reveal = (id) => {
			for (let n = byIdOf(id), g = 0; n && g < 8; n = byIdOf(n.parent), g++) {
				if (n.parent) {
					unfold.add(n.parent);
				}
			}
			keepUnfold();
		};
		const byIdOf = (id) => info.nodes.find((x) => x.id === id);
		let focusAfter = 0;       // a new node: its name field gets the cursor
		let here = 0;             // the node this was opened for: framed (at())
		let moving = 0;           // the node whose "Move to …" list is open (1.2.7.7)
		let dropped = null;       // dragged onto another: {id, target} – the question "into / merge"
		let dragId = 0;
		const termsOf = {};       // node id → how many documents each line of its rules brings (loaded when the rules open)
		const linesKeep = {};     // node id → the lines as they stand and which input is open (01-lines.js, keep)
		const infoOpen = new Set();   // the ⓘ explanations shown (1.2.7.65)
		const moreOf = new Set();     // "More" unfolded (1.3.6.14)
		const orderOf = {};           // node id → which level of its order stands open (js/ask 05-order.js, keep)
		const sortedOf = {};          // node id → how it is sorted inside, as the server answered
		let multiOpen = '';           // the list of exceptions open ("id:except")
		const fine = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

		/*
		 * While the server works on a change, the tree greyed with a spinner (1.2.7.66, Jo: a changed setting – e.g.
		 * automatic tabs – showed its effect only when the answer came, a while later, with nothing to tell). Shown
		 * after a moment only, so quick answers do not flicker; no input meanwhile.
		 */
		let veilT = 0;
		const veil = (on, text) => {
			clearTimeout(veilT);
			if (!on) {
				treeBox.classList.remove('fundus-bd-busy');
				treeBox.querySelectorAll(':scope > .fundus-bd-veil').forEach((v) => v.remove());
				return;
			}
			veilT = setTimeout(() => {
				if (treeBox.querySelector(':scope > .fundus-bd-veil')) {
					return;
				}
				const v = el('div', 'fundus-bd-veil');
				v.setAttribute('aria-busy', 'true');
				const sp = el('span', 'fundus-bd-veilbox');
				sp.append(el('span', 'icon-loading-small fundus-busy-spin'), el('span', '', text || o.busyText || t('Saving …')));
				v.appendChild(sp);
				treeBox.classList.add('fundus-bd-busy');
				treeBox.appendChild(v);
			}, text ? 0 : 150);
		};
		// every change goes through the one door: shown at once, saved behind the reader's back (js/ask 07-nowait.js)
		const door = window.FundusNow({ turn: o.inTurn, done: (e) => settled(e) });
		let edits = 0;      // how many changes there were: an older answer is known by it
		let uncounted = false;   // saved without counting: the numbers are asked for when it has been quiet for a moment
		let good = '[]';   // the nodes as the server last gave them
		const setInfo = (i) => {
			info = i;
			good = JSON.stringify(i.nodes || []);
		};
		/* AN ANSWER IS TAKEN ONLY …: the mark to ask with, and the one way in. */
		const asked = () => (door.waiting ? null : edits);
		let late = null;   // an answer that came while something was typed
		const take = (i, at, then) => {
			if (at === null || at !== edits || door.waiting) {
				return false;
			}
			if (typing.ask()) {
				setInfo(i);
				draw();
				then();
			} else {
				late = [i, at, then];
			}
			return true;
		};
		const typing = window.FundusTyping(treeBox, () => {
			const l = late;
			late = null;
			if (!l || !take(...l)) {
				draw();
			}
		});
		/** Drawn anew by an answer: not while a word is being typed or a button held down. */
		const redraw = () => {
			if (typing.ask()) {
				draw();
			} else if (o.onDraw) {
				o.onDraw(info);
			}
		};
		/** Drawn a moment later: a change made by leaving a field comes before the cursor is in the next one, which would be gone. */
		const soon = () => setTimeout(redraw, 0);
		/** Ways and depths anew, after something was renamed or moved on the page. */
		const paths = () => {
			const by = new Map(info.nodes.map((x) => [x.id, x]));
			const way = (x, g) => (x.parent && by.has(x.parent) && g < 12 ? way(by.get(x.parent), g + 1).concat(x.name) : [x.name]);
			info.nodes.forEach((x) => {
				const w = way(x, 0);
				x.path = w.join(' › ');
				x.depth = w.length;
			});
		};
		/** What a change does to the tree, done here and now. The rest – tabs that make themselves, numbers – comes with the count. */
		const applied = {
			set: (w) => {
				const n = byIdOf(w.id);
				if (n && w.name) {
					n.name = w.name;
					paths();
				}
				if (n && w.rules) {
					n.rules = Object.assign(n.rules || {}, w.rules);   // the page's own, also when the field was drawn from an older tree
				}
				if (n && w.star !== undefined) {
					n.star = w.star;
				}
			},
			add: (w) => {
				w.id = door.later();
				info.nodes.push({ id: w.id, parent: w.parent, name: w.name || (w.parent ? t('New tab') : t('New filing binder')), rules: {}, count: 0, path: '', depth: 1 });
				paths();
			},
			del: (w) => {
				const gone = below(w.id);
				info.nodes = info.nodes.filter((x) => !gone.includes(x.id));
			},
			move: (w) => {
				byIdOf(w.id).parent = w.parent;
				paths();
			},
			merge: (w) => {
				info.nodes.forEach((x) => {
					if (x.parent === w.id && !x.auto) {
						x.parent = w.into;
					}
				});
				applied.del(w);
				paths();
			},
		};
		/** The server's own numbers for what is new on the page. */
		const sent = (w) => {
			const x = Object.assign({}, w);
			['id', 'parent', 'into'].forEach((k) => {
				if (x[k] !== undefined) {
					x[k] = door.own(x[k]);
				}
			});
			if (x.rules && x.rules.except) {
				x.rules = Object.assign({}, x.rules, { except: x.rules.except.map(door.own) });
			}
			return x;
		};
		/** A new node got its number: everything on the page that knows it by the one it had until now. */
		const numbered = (later, id) => {
			door.is(later, id);
			const n = byIdOf(later);
			info.nodes.forEach((x) => {
				if (x.parent === later) {
					x.parent = id;
				}
			});
			if (n) {
				n.id = id;
			}
			[open, unfold, infoOpen, moreOf].forEach((l) => l.has(later) && l.delete(later) && l.add(id));
			keepUnfold();
			if (focusAfter === later) {
				focusAfter = id;
			}
			treeBox.querySelectorAll('[data-node="' + later + '"], [data-id="' + later + '"]').forEach((e) => {
				[['node', later], ['id', later]].forEach(([k]) => {
					if (e.dataset[k] === String(later)) {
						e.dataset[k] = id;
					}
				});
			});
		};
		/**
		 * One change to the tree. quiet: the page shows it itself already (a word of a rule, a name). In the user's own filing (o.quick) all but the few that
		 * replace it whole are done at once; in the administrator's template those that change the numbers of the nodes wait for the answer, which counts nothing
		 * and is there quickly; a proposal lives on this page anyway (o.local).
		 */
		function change(what, done, quiet) {
			edits++;
			const w = Object.assign({}, what);
			// the template it belongs to: the one shown now, not the one shown when its turn comes
			if (o.template && w.base === undefined) {
				w.base = info.base;
			}
			const here = !o.local && applied[w.op] && (o.quick || quiet);
			const later = here && w.op === 'add';
			treeBox.classList.remove('fundus-bd-dragging');
			if (here || quiet) {
				treeBox.classList.add('fundus-bd-counting');
			} else if (!o.local) {
				veil(true);
			}
			msg.textContent = o.busyText !== undefined ? o.busyText : t('Saving …');
			let had = null;
			return door.change({
				now: () => {
					if (o.local) {   // a proposal: done in it at once, only the count is waited for
						treeBox.classList.add('fundus-bd-counting');
						had = o.op(Object.assign(w, { at: (extra, view) => {
							info = view;
							if (done) {
								done(extra);
							}
							redraw();
						} }));
						had.catch(() => {});
					} else if (here) {
						applied[w.op](w);
						if (done) {
							done(w);
						}
						soon();
					}
				},
				send: () => {
					if (had) {
						return had;
					}
					const x = sent(w);
					if (later) {
						delete x.id;
					}
					return o.op(here && o.quick ? Object.assign(x, { quick: true }) : x);
				},
				got: (r) => {
					if (w.op === 'reset' || w.op === 'import' || ((w.op === 'move' || w.op === 'merge') && o.template)) {
						open.clear();   // the numbers belong to the old tree
					}
					if (later && r.id) {
						numbered(w.id, r.id);
						// below a tab that made itself: that one and those above it are own tabs now (FIRM TABS in BinderTwins), known from the lowest up
						const firm = (r.made || []).slice(0, -1);
						for (let n = byIdOf(w.parent); n && n.auto && firm.length;) {
							const up = n.parent;
							delete n.auto;
							numbered(n.id, firm.pop());
							n = byIdOf(up);
						}
					}
					if (!r.nodes) {
						uncounted = true;   // saved, nothing more was said
					} else if (door.waiting > 1 && !o.local) {
						info = Object.assign({}, r, { nodes: info.nodes });   // more to come: what was changed since stays on the page
						good = JSON.stringify(r.nodes);
					} else {
						setInfo(r);
					}
					if (done && !here && !o.local) {
						done(r);
					}
				},
			});
		}
		/**
		 * Saved: said in the section "Filing" of the personal settings, and only there (Jo, 31.12.: "no general display at the bottom of the window"). The place
		 * for it (o.saved) stands at the head of the section and stays in sight while one scrolls inside it (sticky). Green by FundusSaid (js/ask 02-said.js).
		 */
		let savedT = 0;
		const saidSaved = () => {
			if (o.saved) {
				o.saved.textContent = '✓ ' + t('Saved');
				o.saved.classList.add('fundus-bd-savedon');
				clearTimeout(savedT);
				savedT = setTimeout(() => o.saved.classList.remove('fundus-bd-savedon'), 3000);
			}
		};
		const settled = async (e) => {
			veil(false);
			if (e && o.truth) {
				const at = asked();
				const i = await o.truth().catch(() => null);
				if (i) {
					take(i, at, () => {});
				}
				uncounted = true;
			} else if (e) {
				info.nodes = JSON.parse(good);   // as the server has it
			}
			if (!uncounted) {
				treeBox.classList.remove('fundus-bd-counting');
			}
			redraw();
			msg.textContent = e ? e.message : o.doneText !== undefined ? o.doneText : t('Saved');
			if (!e) {
				saidSaved();
			}
			if (uncounted) {
				countSoon();
			}
		};
		let countT = 0;
		/** Rule 2 of the door: counted once, when it has been quiet for a moment. */
		const countSoon = () => {
			clearTimeout(countT);
			countT = setTimeout(() => {
				if (door.waiting || typing.busy()) {
					countSoon();
					return;
				}
				uncounted = false;
				info.pending = true;
				afterPending(true);
			}, 900);
		};

		/**
		 * How many documents each line brings among all (1.2.7.7: the word that brings too much shows; at the line itself since 1.3.6.38). Asked once the rules
		 * shown are kept: before, the server would answer for the old ones. And asked ONCE for the same rules (1.3.5.8, Jo: "Counting …" for five minutes): the
		 * tree is drawn anew whenever a number comes in, and every drawing asked again while the first question was still being worked out; a question that
		 * failed was asked for ever. Tested by tests/ui/binders_terms.js.
		 * @returns for FundusRuleLines: place of the line → number, null still counting, false failed, '' none
		 */
		function lineCount(n, r) {
			if (!o.terms || !window.FundusRuleLines.of(r).length) {
				return () => '';
			}
			const each = window.FundusRuleLines.of(r);
			const key = JSON.stringify([each, r.types]);
			const before = termsOf[n.id] && termsOf[n.id].by || {};   // a line that was there keeps its number until the new ones are here
			let had = termsOf[n.id] && termsOf[n.id].key === key ? termsOf[n.id] : null;
			if (!door.waiting && !had) {
				const mine = had = termsOf[n.id] = { key, by: before };
				const done = (what) => {
					Object.assign(mine, what);
					if (termsOf[n.id] === mine) {
						redraw();
					}
				};
				o.terms(n).then((list) => done({ list: list || [], by: Object.fromEntries((list || []).map((x, i) => [JSON.stringify(each[i]), x])) })).catch(() => done({ failed: true }));
			}
			return (i) => (had && had.failed ? false : !had || !had.list ? (before[JSON.stringify(each[i])] === undefined ? null : before[JSON.stringify(each[i])]) : had.list[i] === undefined ? '' : had.list[i]);
		}

		function rulesOf(n) {
			const r = n.rules || {};
			// kept in the node at once: the next change – before the answer – builds on it (1.3.2.2)
			n.rules = r;
			const save = (patch) => {
				const was = JSON.parse(JSON.stringify(r));   // the server stores what changed since then, not the whole: the app may file at the same time
				Object.assign(r, patch);
				return change({ op: 'set', id: n.id, rules: Object.assign({}, r), was }, undefined, true);   // (tabs that make themselves come with the count)
			};
			const box = el('div', 'fundus-dr-row fundus-bd-rules fundus-bd-rules2');
			// the rules in plain rows (1.2.7.65, Jo: "over-complex, not understandable"): label left, the entries as
			// chips; types and exceptions a list to open; the explanations behind ⓘ; what it catches below
			const key = (k) => n.id + ':' + k;
			const info1 = (k, text) => {
				const b = el('button', 'fundus-bd-info' + (infoOpen.has(key(k)) ? ' fundus-on' : ''), 'ⓘ');
				b.type = 'button';
				b.title = t('Explanation');
				b.setAttribute('aria-label', t('Explanation'));
				b.setAttribute('aria-expanded', String(infoOpen.has(key(k))));
				const hint = el('p', 'fundus-admin-hint fundus-bd-infotext', text);
				hint.hidden = !infoOpen.has(key(k));
				b.addEventListener('click', () => {
					infoOpen.has(key(k)) ? infoOpen.delete(key(k)) : infoOpen.add(key(k));
					hint.hidden = !infoOpen.has(key(k));
					b.classList.toggle('fundus-on', !hint.hidden);
					b.setAttribute('aria-expanded', String(!hint.hidden));
				});
				return [b, hint];
			};
			let into = box;   // where the next rows go: the rules, or what is behind "More"
			const row = (label, control, infoBtn, cls) => {
				const r2 = el('div', 'fundus-bd-r' + (cls ? ' ' + cls : ''));
				const lab = el('span', 'fundus-bd-rk', label);
				const ctl = el('div', 'fundus-bd-rv');
				ctl.append(control);
				// every row keeps the room of an ⓘ at its right, so the fields end in one line (1.2.7.67, Jo)
				ctl.appendChild(infoBtn ? infoBtn[0] : el('span', 'fundus-bd-info-gap'));
				r2.append(lab, ctl);
				into.appendChild(r2);
				if (infoBtn) {
					into.appendChild(infoBtn[1]);
				}
				return r2;
			};
			/** One chip with ×. */
			const chipOf = (cls, text, label, away) => {
				const c = el('span', 'fundus-bd-chip ' + cls);
				if (label) {
					c.appendChild(label);
				}
				c.appendChild(el('span', '', text));
				const x = el('button', 'fundus-bd-chipx', '×');
				x.type = 'button';
				x.setAttribute('aria-label', t('Remove “{name}”', { name: text }));
				x.addEventListener('click', away);
				c.appendChild(x);
				return c;
			};
			/** A choice of several: the chosen ones as chips on a button; the ticks in a list below it. */
			const multi = (k, all, chosen, none, onSave) => {
				const wrap = el('div', 'fundus-bd-multi');
				const b = el('button', 'fundus-bd-multibtn');
				b.type = 'button';
				const isOpen = multiOpen === key(k);
				b.setAttribute('aria-expanded', String(isOpen));
				const names = all.filter((x) => chosen.includes(x.id));
				if (names.length) {
					names.forEach((x) => b.appendChild(el('span', 'fundus-bd-chip', x.name)));
				} else {
					b.appendChild(el('span', 'fundus-bd-none', none));
				}
				const chev = el('span', 'fundus-bd-multichev');
				chev.innerHTML = CHEV_DOWN;
				b.appendChild(chev);
				b.addEventListener('click', () => {
					multiOpen = isOpen ? '' : key(k);
					draw();
				});
				wrap.appendChild(b);
				if (isOpen) {
					const l = el('div', 'fundus-bd-multilist fundus-bd-checks');
					all.forEach((x) => {
						const id = idp + k + '-' + n.id + '-' + x.id;
						const c = el('input', 'checkbox');
						c.type = 'checkbox';
						c.id = id;
						c.checked = chosen.includes(x.id);
						c.addEventListener('change', () => {
							const on = new Set([...l.querySelectorAll('input:checked')].map((y) => y.id));
							onSave(all.filter((y) => on.has(idp + k + '-' + n.id + '-' + y.id)).map((y) => y.id));
						});
						const lab = el('label', '', x.name);
						lab.htmlFor = id;
						const w2 = el('span', 'fundus-bd-check');
						w2.append(c, lab);
						l.appendChild(w2);
					});
					wrap.appendChild(l);
				}
				return wrap;
			};
			/** A level says something else from now on: here and now, the server is told, other tabs come with the count. */
			const level = (l, now, send) => {
				edits++;
				treeBox.classList.add('fundus-bd-counting');
				return door.change({
					now: () => {
						const x = info.levels.find((y) => y.id === l.k);
						info.levels = info.levels.map((y) => (y === x ? now(Object.assign({}, x)) : y));
						termsOf[n.id] = undefined;
						soon();
					},
					send,
					got: (a) => {
						if (door.waiting < 2) {
							info.levels = a.levels;
							if (o.levels) {
								o.levels(a.levels);
							}
						}
						window.FundusNames.forget();
						Object.keys(termsOf).forEach((id) => delete termsOf[id]);   // the lines' numbers go by these names, too
						uncounted = !!o.reload;
					},
				});
			};
			const without = (list, away) => (list || []).filter((x) => !away.includes(x));
			/** Aliases of a name of a level: at "Sorted by", and at the lines of "Comes in". fresh: the name itself is not entered there yet */
			const alsoOf = (l, name, add, away) => level(l, (x) => Object.assign(x, { names: without(x.names, add), also: Object.assign({}, x.also, { [name]: without((x.also || {})[name], away).concat(add) }) }),
				() => o.levelAlso(l.k, name, add, away));
			const namesOf = (l, add, away) => level(l, (x) => Object.assign(x, { names: without(x.names, away).concat(add.filter((y) => !(x.names || []).includes(y))) }), () => o.levelNames(l.k, add, away));
			// "Comes in": its lines (01-lines.js), each with how many documents it brings
			const keepLines = linesKeep[n.id] = linesKeep[n.id] || {};
			row(t('Comes in'), window.FundusRuleLines({ tr: t, rules: r, keep: keepLines, save, again: redraw, levels: (info.levels || []).filter((x) => x.kind === 'name'), known: o.known, own: o.template, kinds: Object.fromEntries((info.types || []).map((x) => [x.id, x.name])), count: lineCount(n, r),
				also: o.levelAlso && o.levelNames ? (k, name, add, away, fresh) => {
					if (fresh) {
						namesOf({ k }, [name], []);
					}
					alsoOf({ k }, name, add, away);
				} : null }),
				info1('all', t('First choose what you go by, then its value. One line is enough; within a line everything has to hold. Names count when they sent the document or got it, not when the text only mentions them. A line with a recipient or a name of your own level holds whatever the binders above ask for; all others only bring documents that also suit the binders above.')
				+ ' ' + t('Beside such a name a word may stand anywhere in the text. Otherwise it has to stand in the name, the title or at the beginning, and one that stands in the text only needs a second sign, such as another word from here. “-word” means: without this word.')
				+ ' ' + t('Without any line a binder holds what its tabs hold and what you file by hand.')), 'fundus-bd-in');
			// narrowed by the rule of a binder above, or not (lib/Service/BinderAlone.php, rule 4): only where there is such a rule, and one of its own
			const decides = (x) => window.FundusRuleLines.of(x || {}).length > 0 || ((x || {}).types || []).length > 0 || ((x || {}).years || []).length > 0 || !!(x || {}).media;
			let above = null;
			for (let x = byIdOf(n.parent); x && !above; x = (x.rules || {}).alone ? null : byIdOf(x.parent)) {
				above = decides(x.rules) ? x : null;
			}
			if (above && decides(r)) {
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = idp + 'alone-' + n.id;
				c.checked = !r.alone;
				c.addEventListener('change', () => save({ alone: !c.checked }));
				const lab = el('label', '', t('Only what “{name}” takes in, too', { name: above.name }));
				lab.htmlFor = c.id;
				const w = el('span', 'fundus-bd-check fundus-bd-alone');
				w.append(c, lab);
				row(t('Narrowed'), w, info1('alone', t('Ticked, the rule of the binder above has to hold as well. Not ticked, this tab takes in all its own rule finds.')), 'fundus-bd-by');
			}
			// how it is sorted inside (js/ask 05-order.js; lib/Service/BinderOrder.php)
			const names = new Map((info.levels || []).map((x) => [x.id, x.name]));
			const abox = el('div', 'fundus-bd-order');
			const pathBox = el('div');
			const seen = el('div', 'fundus-bd-sorted');
			window.FundusOrder.path(pathBox, {
				tr: t, start: [n.name], levels: (r.auto || []).filter((k) => names.has(k)).map((k) => Object.assign({}, info.levels.find((x) => x.id === k), { k })), all: info.levels || [],
				keep: orderOf[n.id] = orderOf[n.id] || {},
				own: o.levelAdd ? async (name, kind, list, label) => {
					const a = await o.levelAdd(name, kind, list, label);
					info.levels = a.levels;
					if (o.levels) {
						o.levels(a.levels);
					}
					return { k: a.id, name: a.levels.find((x) => x.id === a.id).name };
				} : null,
				known: o.known,
				kind: o.levelKind ? (l, kind) => level(l, (x) => Object.assign(x, { kind }), () => o.levelKind(l.k, kind)) : null,
				also: o.levelAlso ? alsoOf : null,
				names: o.levelNames ? namesOf : null,
				change: (l) => save({ auto: l.map((x) => x.k) }),
				rename: o.levelName ? async (l) => {
					const a = await window.FundusAsk({ title: t('Rename'), input: { value: l.name, label: t('Name') }, ok: t('Rename'), cancel: t('Cancel') });
					const name = a.ok ? String(a.value || '').trim() : '';
					if (name && name !== l.name) {
						level(l, (x) => Object.assign(x, { name }), () => o.levelName(l.k, name));
					}
				} : null,
			});
			abox.append(pathBox, seen);
			row(t('Sorted by'), abox, info1('auto', t('Fundus makes these tabs by itself and keeps them up to date. Add a level, tap one to move or remove it or to see its names or words. New ones, such as property management, you make here with “A level of your own …” – first say whether it is a name, a word or a number – or when you file: tap the word in the document.')), 'fundus-bd-by');
			if (o.sorted && (r.auto || []).length) {
				const key2 = n.id + ':' + JSON.stringify((r.auto || []).map((k) => [k, (info.levels.find((x) => x.id === k) || {}).names, (info.levels.find((x) => x.id === k) || {}).also])) + ':' + n.count;
				const had = sortedOf[n.id];
				if (had && had.key === key2) {
					if (had.res) {
						window.FundusOrder.tree(seen, had.res, { tr: t, max: 8 });
					}
				} else if (!door.waiting) {   // asked once for the same order, as with the counts of the rules below
					const mine = sortedOf[n.id] = { key: key2, res: had ? had.res : null };
					o.sorted(n).then((x) => {
						mine.res = x;
						if (sortedOf[n.id] === mine) {
							redraw();
						}
					}).catch(() => {});
				}
			}
			// everything seldom needed behind "More"; what is set there is said on it, so nothing works unseen
			const rest = el('div', 'fundus-bd-more');
			const tops = info.nodes.filter((x) => x.depth === 1 && !n.path.startsWith(x.path + ' › ') && x.id !== n.id && !x.auto);
			const set = [];
			if (tops.some((x) => (r.except || []).includes(x.id))) {
				set.push(t('Not from') + ': ' + tops.filter((x) => (r.except || []).includes(x.id)).map((x) => x.name).join(', '));
			}
			if ((r.like || []).length) {
				set.push(t('Learned') + ' (' + r.like.length + ')');
			}
			if ((r.unlike || []).length) {
				set.push(t('Moved away') + ' (' + r.unlike.length + ')');
			}
			if ((r.years || []).length) {
				set.push(t('Years taken') + ': ' + r.years.join(', '));
			}
			if (r.media) {
				set.push(r.media === 'images' ? t('Photos and videos') : t('Clips'));
			}
			if (n.star) {
				set.push('✱ ' + starName(n.star));
			}
			const moreOpen = moreOf.has(n.id);
			const mb = el('button', 'fundus-bd-morebtn', (moreOpen ? '▾ ' : '▸ ') + t('More'));
			mb.type = 'button';
			mb.setAttribute('aria-expanded', String(moreOpen));
			if (set.length) {
				mb.appendChild(el('span', 'fundus-bd-moreset', set.join(' · ')));
			}
			mb.addEventListener('click', () => {
				moreOf.has(n.id) ? moreOf.delete(n.id) : moreOf.add(n.id);
				redraw();
			});
			rest.hidden = !moreOpen;
			into = rest;
			// not what lies in another binder (only binders at the top, not its own)
			if (tops.length) {
				row(t('Not from'), multi('except', tops, r.except || [], t('– none –'), (v) => save({ except: v })), info1('except', t('What already lies in the binders ticked here does not come here as well.')));
			}
			// learned when filing by example (1.3.6.7, js/props 03-place.js): to look at and take away, never to be filled in here
			const lessons = (k, label, hint) => {
				if (!(r[k] || []).length) {
					return;
				}
				const wrap = el('div', 'fundus-bd-chipbox');
				r[k].forEach((p) => {
					const words = p.m.map(([kind, v]) => (kind === 'year' ? t('by year') : kind === 'doc' ? t('one document') : kind === 'type' ? ((info.types || []).find((x) => x.id === v) || { name: v }).name : v)).join(' + ');
					const c = el('span', 'fundus-bd-chip', words);
					const x = el('button', 'fundus-bd-chipx', '×');
					x.type = 'button';
					x.setAttribute('aria-label', t('Remove “{name}”', { name: words }));
					x.addEventListener('click', () => save({ [k]: r[k].filter((y) => y !== p) }));
					c.appendChild(x);
					wrap.appendChild(c);
				});
				row(label, wrap, info1(k, hint));
			};
			lessons('like', t('Learned'), t('Learned when you filed documents here: what has all of this comes here, too. Take one away and its documents go back, except those you filed yourself.'));
			lessons('unlike', t('Moved away'), t('You filed documents of this kind somewhere else: they do not come here any more. Take it away and the rules above hold for them again.'));
			// the template: tabs made from each user's documents (1.2.7.4)
			if (o.stars) {
				const sel = el('select', 'fundus-bd-starsel');
				[['', t('– none –')], ['plates', t('one per number plate')], ['senders', t('one per sender')], ['shops', t('one per shop (invoices filed nowhere else)')],
					['suppliers', t('one per supplier (invoices and delivery notes not from the company)')], ['clipfolders', t('one per clip folder')]].forEach(([v, l]) => {
					const op = el('option', '', l);
					op.value = v;
					sel.appendChild(op);
				});
				sel.value = n.star || '';
				sel.addEventListener('change', () => {
					n.star = sel.value;
					change({ op: 'set', id: n.id, star: sel.value });
				});
				sel.setAttribute('aria-label', t('Tabs from the user’s documents (✱)'));
				row(t('✱ Tabs'), sel, info1('star', t('Tabs from the user’s documents (✱)')));
			}
			// the years photos were taken are no longer entered here (1.3.6.38, Jo: never used); those set before go on working and can be taken away
			if ((r.years || []).length) {
				const wrap = el('div', 'fundus-bd-chipbox');
				r.years.forEach((y) => wrap.appendChild(chipOf('', String(y), null, () => save({ years: r.years.filter((x) => x !== y) }))));
				row(t('Years taken'), wrap, info1('years', t('Set in an earlier version: photos taken in these years come here. Take one away and it no longer counts.')));
			}
			// pictures (1.2.7.9) and clips (1.2.7.12): this binder takes them – no other one does; one or the other
			const mrow = el('div', 'fundus-bd-media2');
			const box2 = (val, label) => {
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = idp + 'm' + val + '-' + n.id;
				c.checked = r.media === val;
				c.addEventListener('change', () => save({ media: c.checked ? val : '' }));
				const l = el('label', '', label);
				l.htmlFor = c.id;
				const w2 = el('span', 'fundus-bd-check');
				w2.append(c, l);
				return w2;
			};
			mrow.append(box2('images', t('Photos and videos')), box2('clips', t('Clips')));
			row(t('Takes also'), mrow, info1('media', t('Photos and videos: image and video files belong here – with folders above only those from these folders; no other binder takes them. Clips: the clips saved with Fundus belong here – no other binder takes them. One or the other.')), 'fundus-bd-media');
			into = box;
			box.append(mb, rest);
			// a folder of these rules is private: it stands in the binder "Private" and nowhere else – without a word this one would just
			// stay at 0 (1.3.5.11; a folder of Jo's did so for a day). Told only while the private area is unlocked.
			window.FundusRuleLines.of(r).flat().filter(([k]) => k === 'folder').forEach(([, f]) => {
				const low = String(f).replace(/\/+$/, '');
				if ((info.privateFolders || []).some((p) => low === p || low.startsWith(p + '/'))) {
					const p = el('p', 'fundus-admin-hint fundus-dr-wide fundus-bd-terms fundus-bd-private', t('{folder} is private: it appears only in the filing binder “Private”.', { folder: f }));
					p.setAttribute('role', 'status');
					box.appendChild(p);
				}
			});
			return box;
		}

		const byId = (id) => info.nodes.find((x) => x.id === id);
		/** A node and all below it (ids). */
		const below = (id) => {
			const out = [id];
			for (let i = 0; i < out.length; i++) {
				info.nodes.forEach((x) => {
					if (x.parent === out[i]) {
						out.push(x.id);
					}
				});
			}
			return out;
		};
		/** How many levels a node with its tabs takes. */
		const height = (id) => 1 + Math.max(0, ...info.nodes.filter((x) => x.parent === id && !x.auto).map((x) => height(x.id)));
		const fitsInto = (n, target) => (target ? target.depth : 0) + height(n.id) <= info.max;
		const fitsMerge = (n, target) => target.depth + height(n.id) - 1 <= info.max;

		/** The list "Move to …": the top, every other binder and tab – into it or merged with it. */
		function moveBox(n) {
			const box = el('div', 'fundus-bd-movebox');
			box.appendChild(el('p', 'fundus-bd-movehead', t('Move “{name}” with all below it to:', { name: n.name })));
			const q = el('input', 'fundus-bd-q');
			q.type = 'search';
			q.placeholder = t('Search binders and tabs');
			box.appendChild(q);
			const list = el('div', 'fundus-bd-mlist');
			const not = below(n.id);
			const rows = [];   // [row, what the search looks in]
			if (n.depth > 1) {
				const r = el('div', 'fundus-bd-mrow');
				const b = el('button', '', t('To the top – a filing binder of its own'));
				b.type = 'button';
				b.addEventListener('click', () => {
					moving = 0;
					change({ op: 'move', id: n.id, parent: 0 });
				});
				r.appendChild(b);
				list.appendChild(r);
				rows.push([r, b.textContent.toLowerCase()]);
			}
			info.nodes.filter((x) => !not.includes(x.id) && !x.auto).forEach((x) => {
				const r = el('div', 'fundus-bd-mrow fundus-bd-d' + x.depth);
				r.appendChild(el('span', 'fundus-bd-mpath', x.path));
				const into = el('button', '', t('Into it'));
				into.type = 'button';
				into.disabled = x.id === n.parent || !fitsInto(n, x);
				into.title = x.id === n.parent ? t('It is there already') : !fitsInto(n, x) ? t('At most {n} levels.', { n: info.max }) : t('“{a}” becomes a tab of “{b}”', { a: n.name, b: x.name });
				into.addEventListener('click', () => {
					moving = 0;
					change({ op: 'move', id: n.id, parent: x.id });
				});
				const merge = el('button', '', t('Merge'));
				merge.type = 'button';
				merge.disabled = !fitsMerge(n, x) || !!x.fixed;
				merge.title = x.fixed ? t('There already – only into it') : t('“{a}” goes up in “{b}”: its rules, tabs and documents', { a: n.name, b: x.name });
				merge.addEventListener('click', () => {
					moving = 0;
					change({ op: 'merge', id: n.id, into: x.id });
				});
				r.append(into, merge);
				rows.push([r, x.path.toLowerCase()]);
				list.appendChild(r);
			});
			q.addEventListener('input', () => {
				const v = q.value.trim().toLowerCase();
				rows.forEach(([r, p]) => {
					r.hidden = !!v && !p.includes(v);
				});
			});
			box.appendChild(list);
			const cancel = el('button', '', t('Cancel'));
			cancel.type = 'button';
			cancel.addEventListener('click', () => {
				moving = 0;
				draw();
			});
			box.appendChild(cancel);
			setTimeout(() => q.focus({ preventScroll: true }), 0);
			return box;
		}

		/** Dragged onto another row: into it, or merged with it. */
		function dropBox(d) {
			const a = byId(d.id);
			const b = byId(d.target);
			const box = el('div', 'fundus-bd-movebox fundus-bd-dropq');
			if (!a || !b) {
				return box;
			}
			box.appendChild(el('span', '', t('“{a}” onto “{b}”:', { a: a.name, b: b.name })));
			const into = el('button', 'primary', t('Into it'));
			into.type = 'button';
			into.disabled = a.parent === b.id || !fitsInto(a, b);
			into.addEventListener('click', () => {
				dropped = null;
				change({ op: 'move', id: a.id, parent: b.id });
			});
			const merge = el('button', '', t('Merge'));
			merge.type = 'button';
			merge.disabled = !fitsMerge(a, b) || !!b.fixed;
			merge.addEventListener('click', () => {
				dropped = null;
				change({ op: 'merge', id: a.id, into: b.id });
			});
			const no = el('button', '', t('Cancel'));
			no.type = 'button';
			no.addEventListener('click', () => {
				dropped = null;
				draw();
			});
			box.append(into, merge, no);
			return box;
		}

		function nodeEl(n) {
			const item = el('div', 'fundus-bd-node fundus-bd-d' + n.depth);
			item.dataset.node = n.id;
			const line = el('div', 'fundus-bd-line' + (here === n.id ? ' fundus-bd-here' : ''));
			const head = el('div', 'fundus-bd-head');
			const acts = el('div', 'fundus-bd-acts');
			line.append(head, acts);
			// the tabs below folded or shown (1.2.7.44): the arrow before the name only folds
			const nKids = info.nodes.filter((x) => x.parent === n.id).length;
			const twist = el('button', 'fundus-bd-twist');
			twist.type = 'button';
			twist.dataset.id = n.id;
			if (nKids) {
				const shown = unfold.has(n.id);
				twist.innerHTML = shown ? CHEV_DOWN : CHEV_RIGHT;
				twist.title = shown ? t('Fold its tabs') : t('Show its tabs');
				twist.setAttribute('aria-label', shown ? t('Fold the tabs of “{name}”', { name: n.name }) : t('Show the tabs of “{name}”', { name: n.name }));
				twist.setAttribute('aria-expanded', shown ? 'true' : 'false');
				twist.addEventListener('click', () => {
					if (unfold.has(n.id)) {
						unfold.delete(n.id);
						// folded: its rules and those of everything below it shut too (1.2.7.72, Jo)
						below(n.id).forEach((x) => open.delete(x));
						if (multiOpen && below(n.id).includes(Number(multiOpen.split(':')[0]))) {
							multiOpen = '';
						}
					} else {
						unfold.add(n.id);
					}
					keepUnfold();
					refocusTwist = n.id;
					draw();
				});
			} else {
				twist.disabled = true;
				twist.classList.add('fundus-bd-twist-none');
				twist.setAttribute('aria-hidden', 'true');
				twist.tabIndex = -1;
			}
			// the rules: a button of their own (before 1.2.7.44 the arrow before the name)
			const fold = el('button', 'fundus-bd-fold' + (open.has(n.id) ? ' fundus-bd-on2' : ''));
			fold.type = 'button';
			fold.dataset.id = n.id;
			fold.innerHTML = RULES_ICON + '<span>' + t('Rules') + '</span>';
			fold.title = t('Rules');
			fold.setAttribute('aria-label', t('Rules of “{name}”', { name: n.name }));
			fold.setAttribute('aria-expanded', open.has(n.id) ? 'true' : 'false');
			fold.addEventListener('click', () => {
				if (open.has(n.id)) {
					open.delete(n.id);
				} else {
					open.add(n.id);
				}
				refocus = n.id;
				draw();
			});
			const name = el('input', 'fundus-bd-name');
			name.type = 'text';
			name.value = n.name;
			name.setAttribute('aria-label', n.depth === 1 ? t('Name of the filing binder') : t('Name of the tab'));
			name.readOnly = !!n.fixed || !!n.auto;
			if (n.auto) {
				// an automatic tab (1.2.7.46): made by Fundus, changed in the rules of the binder above
				item.classList.add('fundus-bd-autonode');
				const up = info.nodes.find((x) => x.id === n.parent && !x.auto) || info.nodes.find((x) => x.id === n.parent);
				let top = up;
				while (top && top.auto) {
					top = info.nodes.find((x) => x.id === top.parent);
				}
				name.title = t('Made by Fundus from the documents – changed in the rules of “{name}”', { name: top ? top.name : '' });
			}
			name.addEventListener('change', () => {
				const v = name.value.trim();
				if (v && v !== n.name) {
					change({ op: 'set', id: n.id, name: v }, undefined, true);
				} else {
					name.value = n.name;
				}
			});
			name.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					name.blur();
				}
			});
			const rules = n.rules || {};
			const ruled = ['words', 'senders', 'folders', 'lines', 'types', 'years'].some((k) => (rules[k] || []).length) || rules.media === 'images' || rules.media === 'clips';
			fold.hidden = !!n.fixed || !!n.auto;
			head.append(twist, name);
			if (n.auto) {
				name.before(el('span', 'fundus-bd-automark', '✱'));
			}
			if (o.show) {
				// how many documents it holds; a tap shows them in Fundus
				// not counted yet (1.2.7.71): "…" until the numbers come
				const count = el('button', 'fundus-bd-count', n.count === null || n.count === undefined && info.pending ? '…' : String(n.count || 0));
				count.type = 'button';
				count.title = o.countTitle || t('Show its documents in Fundus');
				count.addEventListener('click', () => o.show(n));
				head.appendChild(count);
			}
			acts.appendChild(fold);
			if (o.stars && n.star) {
				acts.appendChild(el('span', 'fundus-bd-star', '✱ ' + starName(n.star)));
			}
			// a binder without rules of its own holds what its tabs hold: "only by hand" only without tabs (1.2.7.4)
			if (!ruled && !n.star && !nKids && !n.auto) {
				acts.appendChild(el('span', 'fundus-bd-norules', t('only by hand')));
			}
			if (n.depth < info.max && (!n.auto || (o.quick && !n.none))) {   // below a tab that made itself, too (1.3.6.46, FIRM TABS in BinderTwins)
				const add = el('button', 'fundus-bd-addtab', t('+ Tab'));
				add.type = 'button';
				add.title = t('A new tab in “{name}”', { name: n.name });
				add.addEventListener('click', () => {
					unfold.add(n.id);   // the new tab is to be seen
					keepUnfold();
					change({ op: 'add', parent: n.id, name: '' }, (r) => {
						focusAfter = r.id;
					});
				});
				acts.appendChild(add);
			}
			// "Move to …" (1.2.7.7, Jo): with all below it into another binder or tab, to the top, or merged
			if (!n.fixed && !n.auto) {
				const mv = el('button', 'fundus-bd-move' + (moving === n.id ? ' fundus-bd-on2' : ''), '⇄');
				mv.type = 'button';
				mv.title = t('Move to …');
				mv.setAttribute('aria-label', t('Move “{name}” to …', { name: n.name }));
				mv.setAttribute('aria-expanded', moving === n.id ? 'true' : 'false');
				mv.addEventListener('click', () => {
					moving = moving === n.id ? 0 : n.id;
					dropped = null;
					draw();
				});
				acts.appendChild(mv);
			}
			const del = el('button', 'fundus-bd-del', '×');
			del.type = 'button';
			del.title = t('Remove “{name}”', { name: n.name });
			del.setAttribute('aria-label', del.title);
			del.addEventListener('click', async () => {
				const below = info.nodes.filter((x) => x.path.startsWith(n.path + ' › ')).length;
				// a Fundus dialog (1.2.7.10) – in the draft nothing is kept, so no question there
				const ok = o.noConfirm || (await window.FundusAsk({
					title: o.template ? t('Remove “{name}” from the template?', { name: n.name }) : t('Remove “{name}”?', { name: n.name }),
					text: (below ? t('With its {n} tabs.', { n: below }) + ' ' : '') + (o.template ? t('The users’ own filing binders stay as they are.')
						: t('Its documents go back into the inbox. Your files stay untouched.')),
					ok: t('Remove'),
					cancel: t('Cancel'),
					danger: true,
				})).ok;
				if (ok) {
					open.delete(n.id);
					change({ op: 'del', id: n.id });
				}
			});
			del.hidden = !!n.fixed || !!n.auto;
			acts.appendChild(del);
			if (o.decorate) {
				o.decorate(n, head);
			}
			if (fine && !n.fixed && !n.auto) {
				// dragging on a Mac (1.2.7.7): the grip at the start of the row; dropped on another row: into or merged
				const grip = el('span', 'fundus-bd-grip', '⠿');
				grip.draggable = true;
				grip.title = t('Drag onto another binder or tab');
				grip.addEventListener('dragstart', (e) => {
					dragId = n.id;
					e.dataTransfer.effectAllowed = 'move';
					e.dataTransfer.setData('text/plain', String(n.id));
					treeBox.classList.add('fundus-bd-dragging');
				});
				grip.addEventListener('dragend', () => {
					dragId = 0;
					treeBox.classList.remove('fundus-bd-dragging');
					treeBox.querySelectorAll('.fundus-bd-drop').forEach((x) => x.classList.remove('fundus-bd-drop'));
				});
				head.insertBefore(grip, head.firstChild);
			}
			// the whole row takes a drop, its buttons too (1.2.7.53: the names are shorter now)
			line.addEventListener('dragover', (e) => {
				if (dragId && dragId !== n.id && !below(dragId).includes(n.id)) {
					e.preventDefault();
					head.classList.add('fundus-bd-drop');
				}
			});
			line.addEventListener('dragleave', (e) => {
				if (!line.contains(e.relatedTarget)) {
					head.classList.remove('fundus-bd-drop');
				}
			});
			line.addEventListener('drop', (e) => {
				e.preventDefault();
				head.classList.remove('fundus-bd-drop');
				if (dragId && dragId !== n.id && !below(dragId).includes(n.id)) {
					dropped = { id: dragId, target: n.id };
					moving = 0;
					dragId = 0;
					draw();
				}
			});
			item.appendChild(line);
			if (nKids && !unfold.has(n.id)) {
				// folded: how many tabs lie below
				const all = info.nodes.filter((x) => x.path.startsWith(n.path + ' › ')).length;
				item.appendChild(el('p', 'fundus-bd-folded', all === 1 ? t('1 tab folded') : t('{n} tabs folded', { n: all.toLocaleString() })));
			}
			if (open.has(n.id) && !n.fixed) {
				item.appendChild(rulesOf(n));
			}
			if (moving === n.id) {
				item.appendChild(moveBox(n));
			}
			if (dropped && dropped.target === n.id) {
				item.appendChild(dropBox(dropped));
			}
			if (o.after) {
				o.after(n, item);
			}
			return item;
		}

		let touched = 0;   // the node pressed last
		treeBox.addEventListener('pointerdown', (e) => {
			const r = e.target.closest('[data-node]');
			touched = r ? Number(r.dataset.node) : 0;
		}, true);
		/**
		 * Rule 4 above: remembers where on the screen stands what one looks at. @returns a function that brings it back there after drawing. Several rows are
		 * remembered: the first one may be gone afterwards.
		 */
		const held = () => {
			const box = scrollerOf(treeBox);
			const all = box === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : box.getBoundingClientRect();
			const field = treeBox.contains(document.activeElement) ? document.activeElement : null;
			const line = (r) => r.querySelector(':scope > .fundus-bd-line');
			const spot = (e) => e.getBoundingClientRect().top;
			const inSight = (y) => y >= all.top - 40 && y < all.bottom;
			const rows = [...treeBox.querySelectorAll('[data-node]')].filter(line);
			const seen = rows.map((r) => [Number(r.dataset.node), spot(line(r))]);
			// the top one in sight; above it the one whose rules fill the screen
			const first = seen.findIndex(([, y]) => y >= all.top - 1);
			const list = (first < 0 ? seen.slice(-1) : seen.slice(first, first + 12).concat(seen.slice(Math.max(0, first - 1), first))).filter(([, y], i, l) => inSight(y) || i === l.length - 1);
			const own = [field && field.closest('[data-node]') ? Number(field.closest('[data-node]').dataset.node) : 0, touched]
				.map((id) => seen.find(([x]) => x === id)).filter((x) => x && (field || inSight(x[1])));
			const fieldTop = field ? spot(field) : 0;
			return () => {
				const now = document.activeElement;
				if (field && now && now !== field && treeBox.contains(now) && now.tagName === field.tagName && inSight(fieldTop)) {
					scrollBy2(treeBox, spot(now) - fieldTop);
					return;
				}
				for (const [id, y] of own.concat(list)) {
					const r = treeBox.querySelector('[data-node="' + id + '"] > .fundus-bd-line');
					if (r) {
						scrollBy2(treeBox, spot(r) - y);
						return;
					}
				}
			};
		};

		let refocus = 0;
		let refocusTwist = 0;
		function draw() {
			if (focusAfter) {
				reveal(focusAfter);   // a new or moved node: shown
			}
			const cursor = typing.keep();
			const back = keepScroll(treeBox);
			// lists that scroll by themselves inside the tree (types, documents of the draft) stay where they are (1.3.2.3)
			const who = (e) => (e.closest('[data-node]') || { dataset: {} }).dataset.node + '/' + e.classList[0];
			const inner = [...treeBox.querySelectorAll('.fundus-bd-multilist, .fundus-bd-dlist, .fundus-bd-mlist')].filter((e) => e.scrollTop)
				.map((e) => [who(e), e.scrollTop]);
			const still = held();
			treeBox.textContent = '';
			const kids = {};
			info.nodes.forEach((n) => {
				(kids[n.parent] = kids[n.parent] || []).push(n);
			});
			const walk = (parent, into) => {
				(kids[parent] || []).forEach((n) => {
					const item = nodeEl(n);
					into.appendChild(item);
					if (kids[n.id] && unfold.has(n.id)) {
						const sub = el('div', 'fundus-bd-kids');
						item.appendChild(sub);
						walk(n.id, sub);
					}
				});
			};
			// dragged: to the top as a binder of its own
			const top = el('div', 'fundus-bd-topdrop', t('Drop here: a filing binder of its own'));
			top.addEventListener('dragover', (e) => {
				const n = dragId && byId(dragId);
				if (n && n.depth > 1) {
					e.preventDefault();
					top.classList.add('fundus-bd-drop');
				}
			});
			top.addEventListener('dragleave', () => top.classList.remove('fundus-bd-drop'));
			top.addEventListener('drop', (e) => {
				e.preventDefault();
				const n = dragId && byId(dragId);
				dragId = 0;
				if (n && n.depth > 1) {
					change({ op: 'move', id: n.id, parent: 0 });
				}
			});
			// fold or show all at once (1.2.7.44)
			const withKids = info.nodes.filter((n) => kids[n.id]);
			if (withKids.length) {
				const bar = el('div', 'fundus-bd-foldbar');
				const shut = el('button', 'fundus-bd-foldall', t('Fold all'));
				shut.type = 'button';
				shut.disabled = !withKids.some((n) => unfold.has(n.id));
				shut.addEventListener('click', () => {
					unfold.clear();
					open.clear();   // every rules box shut with it (1.2.7.72)
					multiOpen = '';
					keepUnfold();
					draw();
				});
				const show = el('button', 'fundus-bd-showall', t('Show all'));
				show.type = 'button';
				show.disabled = withKids.every((n) => unfold.has(n.id));
				show.addEventListener('click', () => {
					withKids.forEach((n) => unfold.add(n.id));
					keepUnfold();
					draw();
				});
				bar.append(shut, show);
				treeBox.appendChild(bar);
			}
			walk(0, treeBox);
			if (fine) {
				treeBox.appendChild(top);   // below the tree: showing it while dragging moves nothing
			}
			if (!info.nodes.length) {
				treeBox.appendChild(el('p', 'fundus-admin-hint fundus-keep', o.empty || t('No filing binders yet.')));
			}
			if (o.onDraw) {
				o.onDraw(info);
			}
			cursor();
			back();
			inner.forEach(([k, y]) => {
				const e = [...treeBox.querySelectorAll('.' + k.split('/')[1])].find((x) => who(x) === k);
				if (e) {
					e.scrollTop = y;
				}
			});
			if (!focusAfter) {
				still();
			}
			// the button pressed is drawn anew: the focus back on it, without scrolling (Safari scrolled to the focus)
			if (refocus) {
				const fb = treeBox.querySelector('.fundus-bd-fold[data-id="' + refocus + '"]');
				refocus = 0;
				if (fb) {
					fb.focus({ preventScroll: true });
				}
			}
			if (refocusTwist) {
				const tb = treeBox.querySelector('.fundus-bd-twist[data-id="' + refocusTwist + '"]');
				refocusTwist = 0;
				if (tb) {
					tb.focus({ preventScroll: true });
				}
			}
			if (focusAfter) {
				const i = info.nodes.findIndex((x) => x.id === focusAfter);
				focusAfter = 0;
				const inp = i < 0 ? null : treeBox.querySelector('.fundus-bd-twist[data-id="' + info.nodes[i].id + '"]')?.parentNode.querySelector('.fundus-bd-name');
				if (inp) {
					inp.focus({ preventScroll: true });
					inp.select();
					inp.scrollIntoView({ block: 'nearest' });
				}
			}
		}

		/*
		 * The numbers asked for afterwards (1.2.7.71, Jo: importing hung): a change that replaces the whole filing is
		 * answered at once, without numbers ("pending"); they come with a second question – the tree usable meanwhile,
		 * "Counting …" with a spinner below it.
		 */
		let pendingRun = 0;
		/** quietly: after a change; nothing is said, the numbers are pale until the new ones are here. */
		const afterPending = (quietly) => {
			if (!info.pending || !o.reload) {
				return;
			}
			const mine = ++pendingRun;
			// a line of its own below the message: what the change said stays
			let pl = treeBox.parentElement && treeBox.parentElement.querySelector(':scope > .fundus-bd-pending');
			if (!pl && !quietly) {
				pl = el('p', 'fundus-admin-msg fundus-busy fundus-bd-pending');
				treeBox.before(pl);
			}
			const say = (i) => {
				if (!pl) {
					return;
				}
				pl.textContent = '';
				pl.classList.add('fundus-busy');
				const b = i && i.building;
				// how far the server got, while another request works it out (1.2.7.71, Jo: nothing said it was at work)
				const how = b && b.total > 1 ? ' ' + t('({done} of {total} binders and tabs)', { done: Math.min(b.done, b.total), total: b.total }) : '';
				pl.append(el('span', 'icon-loading-small fundus-busy-spin'), el('span', '', t('Counting the documents – this may take a while …') + how));
			};
			say(info);
			// asked again and again: the answer may be the last result while another request still works it out
			const ask = (at) => (at === null ? Promise.resolve(null) : o.reload()).then((i) => {
				if (mine !== pendingRun) {
					return;
				}
				if (at === null || at !== asked()) {
					if (uncounted) {
						return;   // changed meanwhile: asked again once it is quiet (countSoon())
					}
					setTimeout(() => ask(asked()), door.waiting ? 500 : 0);
					return;
				}
				if (i && i.pending) {
					say(i);
					setTimeout(() => ask(asked()), 3000);
					return;
				}
				take(i, at, () => {
					if (pl) {
						pl.remove();
					}
					treeBox.classList.remove('fundus-bd-counting');
				});
			}).catch((e) => {
				if (mine === pendingRun && pl) {
					pl.classList.remove('fundus-busy');
					pl.textContent = e.message;
				} else if (mine === pendingRun) {
					treeBox.classList.remove('fundus-bd-counting');
					msg.textContent = e.message;
				}
			});
			ask(asked());
		};
		return {
			/** @param asked what asked() said before it was asked for; none: it is taken in any case (another template, a filing replaced). @returns was it taken? */
			set(i, at) {
				if (at !== undefined) {
					return take(i, at, () => afterPending(o.quiet));
				}
				const other = i.base !== info.base;
				late = null;
				setInfo(i);
				if (other) {
					open.clear();
					draw();
				} else {
					redraw();
				}
				afterPending(o.quiet);
				return true;
			},
			asked,
			/** Another tree is on its way: this one greyed and not to be worked in. */
			loading(on) {
				treeBox.inert = !!on;
				veil(!!on, t('Loading …'));
			},
			change: (what, done) => change(what, done).then((ok) => {
				if (!uncounted) {
					afterPending();
				}
				return ok;
			}),
			focusNew(id) {
				focusAfter = id;
			},
			/**
			 * Shows a node (1.3.6.53): unfolded, its rules open, framed, at the top of what is in sight. A tab that made itself has no rules: the one above it that
			 * has them. The rules opened for the node before are shut again. @returns is there such a node?
			 */
			at(id) {
				let n = byIdOf(id);
				while (n && n.auto) {
					n = byIdOf(n.parent);
				}
				if (!n) {
					return false;
				}
				if (here !== n.id) {
					open.delete(here);
				}
				here = n.id;
				open.add(n.id);
				unfold.add(n.id);
				reveal(n.id);
				draw();
				const line = treeBox.querySelector('.fundus-bd-here');
				const box = scrollerOf(treeBox);
				scrollBy2(treeBox, line.getBoundingClientRect().top - (box === document.scrollingElement ? 0 : box.getBoundingClientRect().top) - 14);
				return true;
			},
		};
	};
	// both settings pages: their explanations behind ⓘ (1.2.7.69)
	const foldHints = () => {
		const r = document.getElementById('fundus-admin');
		if (r) {
			window.FundusFoldHints(r, (x, v) => (window.t ? window.t('fundus', x, v) : x));
		}
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', foldHints);
	} else {
		foldHints();
	}
})();
/*
 * "COMES IN", LINE BY LINE (1.3.6.38, Jo: papers to somebody that name a street, and besides all papers to a company, into one tab – "definable somewhere in
 * the rules of a tab"; "a dedicated button '+ or …'; automatisms often hide features from the users"). One line is enough, within a line everything has to
 * hold. The server's part, with the rules: lib/Service/BinderLines.php.
 *
 *   FundusRuleLines(o) → the element
 *     o.tr
 *     o.rules     the node's rules: words, senders, folders are lines of one entry, 'lines' all others – one list here, taken apart again when saved
 *     o.save(patch)  { words, senders, folders, lines }
 *     o.keep      an object that lives longer than the drawing (the page is drawn anew whenever a number comes in): the lines as they stand – a line that gets
 *                 a second entry stays where it is –, and which input is open
 *     o.again()   draws the page anew
 *     o.count(i)  how many documents the line at place i of FundusRuleLines.of(rules) brings: a number, null still being counted, false that failed, '' not counted here
 *     o.levels    the levels that take a name [{ id, name }] – recipient, sender, doctor, one's own …
 *     o.known(level id, typed)  the names there are (js/ask 06-names.js); none: the template, it knows nobody's papers
 *     o.kinds     id → name of the kinds of document (rule 5)
 *     o.own       "{own}" may be entered as a sender (the template)
 *
 * RULES
 *  1. First it is chosen what one goes by – recipient, sender, doctor, a level of one's own, a word in the text, a folder –, then its value (1.3.6.39, Jo:
 *     "completely unintuitive": one field for all took a name for a word). Nothing is guessed from what is typed. A name can be entered only at a level
 *     that takes one, and there the known ones stand at once.
 *  2. "-" before a word: must not be there. "@" or a web address: a sender, too.
 *  3. A word or folder left typed is taken like Enter (nothing typed is lost); the × or Esc: nothing. There is never an empty line.
 *  4. Several words divided by ";": each a line of its own at "+ or …", all in the line at "+ and …".
 *  5. Nothing works unseen (1.3.6.73, Jo: all Apple receipts lay in a tab "Accounting" too, and nobody could tell why). A tab made by a proposal asks for a sender AND
 *     for invoices. The sender taken away, it took every invoice there was, and "invoices" stood folded away behind "More". Now the kinds stand right here, said in
 *     full, and with the last line they go as well: a tab nothing is entered for takes nothing by itself.
 * Tests: tests/ui/rule_lines.js, tests/ui/names_field.js
 */
(function () {
	'use strict';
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
	const SINGLE = { word: 'words', from: 'senders', folder: 'folders' };
	const id = (line) => JSON.stringify(line);

	/** All lines of the rules in the server's order (BinderLines::linesOf()). */
	const linesOf = (r) => Object.keys(SINGLE).flatMap((k) => (r[SINGLE[k]] || []).map((v) => [[k, v]])).concat(r.lines || []);
	/** Taken apart again, none twice. */
	const rulesFrom = (lines) => {
		const out = { words: [], senders: [], folders: [], lines: [] };
		const seen = new Set();
		lines.forEach((l) => {
			const known = id(l).toLowerCase();
			if (!l.length || seen.has(known)) {
				return;
			}
			seen.add(known);
			if (l.length === 1 && SINGLE[l[0][0]] && !(l[0][0] === 'word' && l[0][1][0] === '-')) {
				out[SINGLE[l[0][0]]].push(l[0][1]);
			} else {
				out.lines.push(l);
			}
		});
		return out;
	};

	function build(o) {
		const tr = o.tr;
		const keep = o.keep;
		const now = linesOf(o.rules);
		const place = new Map(now.map((l, i) => [id(l), i]));
		// as they stood: only when they are the same ones (the server may have tidied them up)
		if (!keep.lines || keep.lines.length !== now.length || keep.lines.some((l) => !place.has(id(l)))) {
			const old = keep.lines || [];
			const at = old.indexOf(keep.at);
			keep.lines = now;
			if (at >= 0) {   // the line being added to stays open, though the server wrote it a little differently
				keep.at = now.find((l) => id(l) === id(keep.at)) || (now.length === old.length ? now[at] : null);
			}
		}
		const lines = keep.lines;
		if (keep.at !== '+' && !lines.includes(keep.at)) {
			keep.at = null;
		}
		const PART = { person: 'to' };   // a level's id => the kind of an entry; all others are called alike. from: addresses, and senders entered before 1.3.6.40
		const KIND = { to: tr('Recipient'), from: tr('Sender'), word: tr('Word'), folder: tr('Folder') };
		const LEVEL = {};
		const first = (l) => ['person', 'sender'].indexOf(l.id) + 1 || 9;   // recipient and sender before the others
		(o.levels || []).filter((l) => o.known || l.id === 'sender').sort((a, b) => first(a) - first(b)).forEach((l) => {   // the template: nobody's names, only the web and mail addresses of senders
			const k = PART[l.id] || l.id;
			KIND[k] = l.name;
			LEVEL[k] = l.id;
		});
		/** The button that was pressed gets the cursor back: Enter again, and the next entry can be typed. */
		const backTo = (b, me) => {
			if (keep.back && keep.back === me) {
				keep.back = null;
				setTimeout(() => b.isConnected && (document.activeElement === document.body || !document.activeElement) && b.focus({ preventScroll: true }), 0);
			}
			return b;
		};
		const save = (list) => {
			keep.lines = list;
			keep.at = null;
			o.save(Object.assign(rulesFrom(list), !list.length && now.length && (o.rules.types || []).length ? { types: [] } : {}));   // rule 5
		};
		const button = (cls, text, run) => {
			const b = el('button', cls + ' fx-ord-act', text);
			b.type = 'button';
			b.addEventListener('click', run);
			return b;
		};
		const chip = (line, p) => {
			const [k, v] = p;
			const not = k === 'word' && v[0] === '-';
			const c = el('span', 'fundus-bd-chip fundus-bd-chip-' + (SINGLE[k] || (k === 'to' ? 'to' : k === 'sender' ? 'senders' : 'names')));
			c.append(el('span', 'fundus-bd-kind', not ? tr('Without') : KIND[k] || tr('Name')), el('span', '', not ? v.slice(1) : v));
			if (LEVEL[k]) {
				c.dataset.level = LEVEL[k];
			}
			const x = el('button', 'fundus-bd-chipx', '×');
			x.type = 'button';
			x.setAttribute('aria-label', tr('Remove “{name}”', { name: v }));
			x.addEventListener('click', () => {
				const rest = line.filter((q) => q !== p);
				// what is left must not say only what may not be there: such a line would hold nothing
				save(lines.map((l) => (l === line ? (rest.some(([kk, vv]) => kk !== 'word' || vv[0] !== '-') ? rest : []) : l)).filter((l) => l.length));
			});
			c.appendChild(x);
			return c;
		};
		/**
		 * The other spellings of a name right where it stands, and "+ Alias …" (1.3.6.57, Jo: two lines "sender Apple" or "sender Apple Store", and no way to say here
		 * that they are one). They belong to the level, as everywhere (FundusOrder.aliases()): entered here they stand at "Sorted by", too. A line of its own for
		 * the new alias says nothing any more and goes. Senders entered before 1.3.6.40 ("from") become names of the level by it; addresses have no alias.
		 */
		const aliased = (box, line, p) => {
			const k = p[0] === 'from' && !/@|^\{own\}$|^\S+\.[a-z]{2,}$/i.test(p[1]) ? 'sender' : p[0];
			const l = (o.levels || []).find((x) => x.id === LEVEL[k]);
			if (!l || !o.also || !o.known) {
				return;
			}
			const alike = window.FundusOrder.alike;
			const all = Object.entries(Object.assign(Object.fromEntries((l.names || []).map((n) => [n, []])), l.also || {}));
			const mine = all.find(([n]) => alike(n, p[1])) || all.find(([, a]) => a.some((x) => alike(x, p[1])));   // an entry of the level, or an alias of one
			const head = mine ? mine[0] : p[1];
			const also = mine ? [mine[0]].concat(mine[1]).filter((x) => !alike(x, p[1])) : [];
			keep.more = keep.more || { names: {} };
			window.FundusOrder.aliases(box, { tr, l: { k: l.id, kind: l.kind }, n: p[1], also, fixed: also.includes(head) ? head : '', caught: Object.fromEntries(all), known: o.known, keep: keep.more, edit: true,
				again: () => o.again(),
				away: (a) => o.also(l.id, head, [], [a]),
				add: (a) => {
					const one = (q) => q[0] === k || (k === 'sender' && q[0] === 'from');
					o.also(l.id, head, [a], [], !mine);
					const rest = lines.filter((x) => x === line || !(x.length === 1 && one(x[0]) && alike(x[0][1], a))).map((x) => (x === line && p[0] !== k ? x.map((q) => (q === p ? [k, p[1]] : q)) : x));
					if (rest.length !== lines.length || p[0] !== k) {
						save(rest);
					}
				} });
		};
		const add = (line, parts) => {
			if (!parts.length) {
				return;
			}
			if (line) {
				const whole = line.concat(parts.filter((p) => !line.some((q) => id(q).toLowerCase() === id(p).toLowerCase())));
				if (keep.back) {
					keep.back = whole;
				}
				save(lines.map((l) => (l === line ? whole : l)));
			} else {
				save(lines.concat(parts.filter(([k, v]) => k !== 'word' || v[0] !== '-').map((p) => [p])));
			}
		};

		/** What one goes by, and below it the field for its value (rule 1). line: null a new line */
		const adder = (line) => {
			const box = el('div', 'fundus-bd-adder');
			const close = () => {
				keep.at = null;
				o.again();
			};
			const what = el('div', 'fundus-bd-what');
			what.setAttribute('role', 'group');
			what.setAttribute('aria-label', tr('What do you go by?'));
			what.appendChild(el('span', 'fx-ord-what', tr('What do you go by?')));
			Object.keys(LEVEL).concat('word', 'folder').forEach((k) => {
				const b = button('fx-ord-kind', k === 'word' ? tr('Word in the text') : KIND[k], () => {
					keep.what = k;
					keep.names = {};
					keep.seen = false;
					o.again();
				});
				b.classList.remove('fx-ord-act');
				b.dataset.k = k;
				b.setAttribute('aria-pressed', String(keep.what === k));
				what.appendChild(b);
			});
			const x = el('button', 'fundus-bd-chipx fundus-bd-shut', '×');
			x.type = 'button';
			x.setAttribute('aria-label', tr('Cancel'));
			x.addEventListener('click', close);
			box.addEventListener('keydown', (e) => {
				if (e.key === 'Escape') {
					e.preventDefault();
					e.stopPropagation();   // the choice shuts, not the page around it
					close();
				}
			});
			box.append(what, x);
			if (keep.what) {
				box.appendChild(LEVEL[keep.what] ? nameOf(line, close) : typed(line, keep.what));
			}
			if (!keep.seen) {   // opened just now, not drawn anew: the cursor into it. On a phone the list of names is not hidden behind the keyboard
				keep.seen = true;
				const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
				setTimeout(() => {
					const i = box.querySelector(keep.what ? (LEVEL[keep.what] && coarse && o.known ? 'none' : 'input') : 'button');
					if (i && i.isConnected) {
						i.focus({ preventScroll: true });
					}
				}, 0);
			}
			return box;
		};
		const nameOf = (line, close) => {
			const k = keep.what;
			return window.FundusNames({
				tr, close, keep: keep.names,
				level: LEVEL[k], known: o.known,
				have: line ? line.filter((p) => p[0] === k || (k === 'sender' && p[0] === 'from')).map((p) => p[1]) : lines.filter((l) => l.length === 1 && (l[0][0] === k || (k === 'sender' && l[0][0] === 'from'))).map((l) => l[0][1]),
				free: k !== 'sender' ? '' : o.own ? tr('Also “@address”, a web address or {own}') : tr('Also “@address” or a web address'),
				pick: (v) => add(line, [[k === 'sender' && (/@|^\{own\}$/.test(v) || !o.known) ? 'from' : k, v]]),
			});
		};
		/** A word or a folder. */
		const typed = (line, k) => {
			const inp = el('input', 'fundus-bd-chipin');
			inp.type = 'text';
			inp.spellcheck = false;
			inp.autocapitalize = 'off';
			inp.autocomplete = 'off';
			inp.placeholder = k === 'folder' ? tr('/folder') : line ? tr('Word, or “-word” for without') : tr('Word; several with “;”');
			inp.setAttribute('aria-label', KIND[k]);
			let picking = false;   // Nextcloud's folder picker is in front
			let over = false;
			const take = (byKey) => {
				keep.back = byKey ? '+' : null;   // a line: add() knows it
				const all = inp.value.split(/[;\n]+/).map((v) => v.trim()).filter((v) => v && !['-', '/'].includes(v));
				if (!all.length) {
					return;
				}
				over = true;
				inp.value = '';   // nothing typed is left: the page may be drawn anew
				if (all.every((v) => k === 'word' && v[0] === '-') && !line) {   // it would hold nothing
					keep.at = null;
					o.again();
					return;
				}
				add(line, all.map((v) => [k, k === 'folder' && v[0] !== '/' ? '/' + v : v]));
			};
			inp.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' && !e.isComposing) {
					e.preventDefault();
					take(true);
				} else if (e.key === 'Escape') {
					over = true;
					inp.value = '';
					inp.blur();   // nothing typed is left: the page may be drawn anew
				}
			});
			inp.addEventListener('blur', () => setTimeout(() => {
				if (!over && inp.isConnected && document.activeElement !== inp && !picking) {   // still there and not merely another window in front
					take();
				}
			}, 0));
			inp.addEventListener('focus', () => { picking = false; });   // Nextcloud says nothing when its picker is cancelled
			const row = el('span', 'fundus-bd-adderin' + (k === 'folder' ? '' : ' fundus-bd-wordin'));
			row.append(inp);
			if (k === 'folder') {
				const b = window.FundusFolder.button(tr('Choose folder …'), async () => {
					picking = true;
					const f = { value: '' };
					const split = (v) => String(v || '').split(/\n+/).filter(Boolean);
					const ok = await window.FundusFolder.add(tr('Choose folder …'), f, split, '\n');
					picking = false;
					if (ok && f.value) {
						over = true;
						add(line, split(f.value).map((v) => ['folder', v]));
					} else {
						inp.focus({ preventScroll: true });
					}
				});
				b.addEventListener('mousedown', (e) => e.preventDefault());   // no leaving of the field
				row.appendChild(b);
			} else {
				const b = button('fundus-bd-take', tr('Add'), () => take(true));
				b.addEventListener('mousedown', (e) => e.preventDefault());
				row.appendChild(b);
			}
			return row;
		};
		const openAt = (at, e) => {
			keep.at = at;
			keep.what = e.detail === 0 && keep.back !== undefined ? keep.what || '' : '';   // with Enter, right after an entry: another one of the same kind
			keep.names = {};
			keep.seen = false;
			o.again();
		};

		const wrap = el('div', 'fx-ord fundus-bd-lines');
		lines.forEach((l, i) => {
			const row = el('div', 'fundus-bd-lrow');
			row.appendChild(el('span', 'fundus-bd-or', i ? tr('or') : ''));
			const box = el('div', 'fundus-bd-lbox');
			l.forEach((p, j) => {
				if (j) {
					box.appendChild(el('span', 'fundus-bd-and', tr('and')));
				}
				box.appendChild(chip(l, p));
				aliased(box, l, p);
			});
			if (keep.at === l) {
				box.append(el('span', 'fundus-bd-and', tr('and')), adder(l));
			} else if (l.length < 8) {
				box.appendChild(backTo(button('fundus-bd-addand', '+ ' + tr('and …'), (e) => openAt(l, e)), l));
			}
			const n = o.count(place.get(id(l)));
			if (n !== '') {
				const c = el('span', 'fundus-bd-ln', n === null ? '…' : n === false ? '?' : Number(n).toLocaleString());
				c.title = n === null ? tr('Counting …') : n === false ? tr('This could not be counted.') : tr('{n} of all your documents', { n: Number(n).toLocaleString() });
				box.appendChild(c);
			}
			row.appendChild(box);
			wrap.appendChild(row);
		});
		const last = el('div', 'fundus-bd-lrow');
		if (keep.at === '+') {
			const box = el('div', 'fundus-bd-lbox');
			box.appendChild(adder(null));
			last.append(el('span', 'fundus-bd-or', lines.length ? tr('or') : ''), box);
		} else {
			last.append(el('span', 'fundus-bd-or', ''), backTo(button('fundus-bd-addor', '+ ' + (lines.length ? tr('or …') : tr('Rule …')), (e) => openAt('+', e)), '+'));
		}
		wrap.appendChild(last);
		const kinds = o.rules.types || [];
		if (kinds.length) {   // rule 5
			const row = el('div', 'fundus-bd-lrow fundus-bd-kinds');
			const box = el('div', 'fundus-bd-lbox');
			box.appendChild(el('span', 'fundus-bd-and', lines.length ? tr('only if it is:') : tr('Takes every document of this kind, whoever it is from:')));
			kinds.forEach((k) => {
				const name = (o.kinds || {})[k] || k;
				const c = el('span', 'fundus-bd-chip fundus-bd-chip-types');
				const x = el('button', 'fundus-bd-chipx', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove “{name}”', { name }));
				x.addEventListener('click', () => o.save({ types: kinds.filter((y) => y !== k) }));
				c.append(el('span', '', name), x);
				box.appendChild(c);
			});
			row.append(el('span', 'fundus-bd-or', ''), box);
			wrap.insertBefore(row, lines.length ? last : wrap.firstChild);
		}
		return wrap;
	}
	build.of = linesOf;
	window.FundusRuleLines = build;
})();
/*
 * THE OWN FILING – ONE CONNECTION (1.3.6.53, Jo: the folders of the settings in the app, too). The editor (00-editor.js) knows nothing of the server; what
 * the user's own filing says to it, and hears from it, stands here once for the section "Filing" of the personal settings (js/personal) and for
 * "Properties …" of a binder in the app (FundusFilingPage below). The administrator's template and a proposal have connections of their own (o.op).
 *
 *   FundusOwnFiling(o)  o.t, o.treeBox, o.msg, o.saved, o.show, o.empty, o.onDraw, o.busyText, o.doneText as for the editor;
 *                       o.request(method, path, data) → Promise(answer)
 *                       o.edited()       a change was made on this page
 *                       o.deleted(gone)  a binder or tab is gone: { name, token … } of BinderBack::emptyNode(), the token undoes it
 *                       o.fileUrl        the address the filing is downloaded from, as a file
 *     → { editor, file (below), call(method, path, data), order (what a level needs, also for a proposal), add() (a new binder, its name to be typed), again() }
 *
 * RULES
 *  1. Every change is told to the lists, once it is quiet (THE LISTS FOLLOW BY THEMSELVES in js/ask 00-ask.js).
 *  2. A change made elsewhere – in the list beside it, in another window – shows here by itself: again(). Not while something of one's own is on its way.
 * Test: tests/ui/nc_filing_page.js
 */
(function () {
	'use strict';
	window.FundusOwnFiling = function (o) {
		let mine = false;   // what the lists hear next was said by this page itself
		const call = async (method, path, data) => {
			let back;
			try {
				back = await o.request(method, '/api/binders' + path, data);
			} catch (e) {
				throw e.said === false ? new Error(o.t('Could not be saved.')) : e;
			}
			if (data && window.FundusFiling && (path === '' ? !['export', 'resetinfo', 'terms', 'base'].includes(data.op)
				: data.op === 'adopt' || (path === '/alike' && ['level', 'newlevel', 'levelkind', 'names', 'also'].includes(data.op)))) {
				mine = true;
				window.FundusFiling.soon();
			}
			return back;
		};
		const levelOp = (what) => call('POST', '/alike', what);
		/* levels of the order (js/ask 05-order.js): one's own are the user's, in the filing and in a proposal alike */
		const order = {
			levelName: (k, name) => levelOp({ op: 'level', a: k, b: name }),
			levelAdd: (name, kind, words, label) => levelOp({ op: 'newlevel', a: name, b: kind, words, label }),
			levelKind: (k, kind) => levelOp({ op: 'levelkind', a: k, b: kind }),
			levelNames: (k, words, away) => levelOp({ op: 'names', a: k, words, away }),
			levelAlso: (k, name, words, away) => levelOp({ op: 'also', a: k, b: name, words, away }),
			known: (k, q, whole) => levelOp({ op: 'known', a: k, b: q, whole }),   // the names a level may have (js/ask 06-names.js)
		};
		const editor = window.FundusBinderEditor(Object.assign({
			t: o.t, treeBox: o.treeBox, msg: o.msg, saved: o.saved, show: o.show, empty: o.empty, onDraw: o.onDraw, busyText: o.busyText, doneText: o.doneText, levels: o.levels, quiet: o.quiet,
			quick: true,
			op: async (what) => {
				if (o.edited) {
					o.edited();
				}
				const r = await call('POST', '', what);
				if (r.gone && r.gone.token && o.deleted) {
					o.deleted(r.gone);
				}
				return r;
			},
			terms: (n) => call('POST', '', { op: 'terms', id: n.id }).then((r) => r.terms || []),
			// the order inside a binder and the one field "Comes in" (1.3.6.14)
			sorted: (n) => levelOp({ op: 'sorted', node: n.id, levels: n.rules.auto }),
			truth: () => call('GET', '?quick=1'),
			reload: () => call('GET', ''),   // the numbers after a change answered without them (1.2.7.71)
		}, order));
		let turn = 0;
		/** The filing as the server has it now. Something of one's own on its way, or changed meanwhile: not asked for, not taken – the count after it brings everything. */
		const again = async (quick) => {
			const at = editor.asked();
			const mineNow = ++turn;
			if (at === null) {
				return;
			}
			const i = await call('GET', quick ? '?quick=1' : '');
			if (mineNow === turn) {
				editor.set(i, at);
			}
		};
		if (window.FundusFiling) {
			window.FundusFiling.onChange((info) => {
				const own = mine && !info;
				if (!info) {
					mine = false;   // (news from elsewhere may come before one's own)
				}
				if (!own && o.treeBox.isConnected) {
					again().catch(() => {});   // offline: what stands here stays
				}
			});
		}
		/*
		 * THE FILING AS A FILE (1.2.7.55, Jo; here for both places since 1.3.6.84): fundus-ablage-<user>-2026-12-20_16-44.json, in the template's form – the
		 * administrator can take it as the template, and a template's file can become the user's structure.
		 */
		const t = o.t;
		const file = {
			/**
			 * The question before the present filing goes (proposal, file, reset): what is removed, and a copy first. n: { binders, tabs, hand }; w: title, text before
			 * the list, after, ok, say (where it says why nothing happened), failed. → true: go on
			 */
			async wipe(n, w) {
				const a = await window.FundusAsk({
					title: w.title,
					text: (w.text || '') + t('These are removed:'),
					chips: [t('{n} filing binders', { n: n.binders }), t('{n} tabs', { n: n.tabs }), t('{n} filed by hand', { n: n.hand })],
					after: w.after,
					check: n.binders || n.tabs ? { label: t('Save your present filing as a file first'), checked: true } : null,
					ok: w.ok, cancel: t('Cancel'), danger: true,
				});
				if (!a.ok) {
					return false;
				}
				const kept = a.checked ? await window.FundusCopyFirst(o.fileUrl, t, w.ok) : true;
				if (!kept) {
					w.say.textContent = kept === null ? w.failed || t('The copy could not be saved – nothing was replaced.') : t('Nothing was replaced.');
				}
				return !!kept;
			},
			async save() {
				await call('POST', '', { op: 'resetinfo' }).catch(() => {});   // signs in again where that is needed (the app); a download cannot
				const f = await window.FundusSaveFile(o.fileUrl);
				o.msg.textContent = f ? t('“{name}” goes to your downloads.', { name: f.name }) + (f.data.neverLocked ? ' ' + t('“Never file” is not in it: the private area is locked.') : '')
					: t('The filing could not be saved as a file.');
			},
			/** @param w busy(), idle(): around the replacing, which takes a while */
			async take(f, w) {
				const text = await f.text();
				let j = null;
				try {
					j = JSON.parse(text);
				} catch (e) {
					j = null;
				}
				if (!j || j.kind !== 'fundus-binder-template' || !Array.isArray(j.nodes) || !j.nodes.length) {
					o.msg.textContent = t('This is no file of a Fundus filing structure.');
					return;
				}
				let n = { binders: 0, tabs: 0, hand: 0 };
				try {
					n = await call('POST', '', { op: 'resetinfo' });
				} catch (e) {
					// asked without the numbers
				}
				const tops = j.nodes.filter((x) => !x.parent).length;
				if (!(await file.wipe(n, { title: t('Replace your filing with “{name}”?', { name: f.name }), ok: t('Replace filing'), say: o.msg,
					text: t('In the file: {b} filing binders, {t} tabs.', { b: tops, t: j.nodes.length - tops }) + ' ', after: t('Your files and the private area stay untouched.') }))) {
					return;
				}
				w.busy();
				let ok = false;
				let got = null;
				try {
					ok = await editor.change({ op: 'import', json: text }, (r) => {
						got = r.imported;
					});
				} finally {
					w.idle();
				}
				if (ok && got) {
					o.msg.textContent = t('Filing imported: {n} binders and tabs.', { n: got.nodes }) + (got.neverLocked ? ' ' + t('“Never file” was not taken over: the private area is locked.') : '') + (got.stars ? ' ' + t('{n} entries marked ✱ of the template were left out – “Proposals” makes them from your documents.', { n: got.stars }) : '');
				}
			},
			/** The two buttons and the hidden field for the file. */
			buttons(save, take, field, w) {
				save.addEventListener('click', async () => {
					save.disabled = true;
					try {
						await file.save();
					} finally {
						save.disabled = false;
					}
				});
				take.addEventListener('click', () => field.click());
				field.addEventListener('change', () => {
					const f = field.files && field.files[0];
					field.value = '';
					if (f) {
						file.take(f, w);
					}
				});
			},
		};
		return {
			editor, file, call, order, again,
			add: () => editor.change({ op: 'add', parent: 0, name: '' }, (r) => {
				editor.focusNew(r.id);
			}),
		};
	};

	/*
	 * THE FILING IN THE APP (1.3.6.53, Jo): the folders with their rules, opened at one of them; the menu of a binder calls it "Properties …" (js/app
	 * 15-select.js). Everything of the settings but what concerns the filing as a whole: no proposals, no reset (Jo). The file – export, import – since 1.3.6.84 (Jo).
	 *   FundusFilingPage(o)  o as above → { el, at(node, again) }: el goes into the viewer; at() shows a node – now if it is known, else when the server has answered
	 */
	window.FundusFilingPage = function (o) {
		const el = document.createElement('div');
		el.className = 'fundus-bd-app';
		const tree = document.createElement('div');
		tree.className = 'fundus-bd-tree';
		const acts = document.createElement('p');
		acts.className = 'fundus-bd-actions';
		const button = (text, title) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.textContent = text;
			b.title = title || '';
			return b;
		};
		const plus = button('+ ' + o.t('New filing binder'));
		const save = button(o.t('Export filing'), o.t('Your filing binders and tabs with their rules as a JSON file – the administrator can also take it as the template.'));
		const take = button(o.t('Import filing …'), o.t('Takes the binders and tabs from a file – your own or the administrator’s template – in place of yours.'));
		const field = document.createElement('input');
		field.type = 'file';
		field.accept = 'application/json,.json';
		field.hidden = true;
		acts.hidden = true;   // with the tree
		acts.append(plus, save, take, field);
		el.append(tree, acts);
		const own = window.FundusOwnFiling(Object.assign({}, o, { treeBox: tree, busyText: '', doneText: '', quiet: true, onDraw: (i) => {
			acts.hidden = false;
			if (o.onDraw) {
				o.onDraw(i);
			}
		} }));
		plus.addEventListener('click', own.add);
		own.file.buttons(save, take, field, {
			busy: () => {
				acts.inert = true;
				own.editor.loading(true);
			},
			idle: () => {
				acts.inert = false;
				own.editor.loading(false);
			},
		});
		let hand = 0;   // once the reader has touched it, nothing brings him to a binder any more but he himself
		['pointerdown', 'keydown', 'wheel'].forEach((k) => el.addEventListener(k, () => hand++, { capture: true, passive: true }));
		return {
			el,
			async at(id) {
				const known = own.editor.at(id);
				const was = ++hand;
				if (!known && acts.hidden) {
					own.editor.loading(true);
				}
				try {
					await own.again(true);
				} finally {
					own.editor.loading(false);
				}
				return known || (was === hand && own.editor.at(id));
			},
		};
	};
})();
