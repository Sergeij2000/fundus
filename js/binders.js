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
 *                          o.suggest(text) → Promise(names): recipients and senders for the lines (01-lines.js)
 *   → { set(info), change(what, done), focusNew(id) }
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
	/** Scrolls what the element lies in – its scrolling box, or the page. */
	const scrollBy2 = (elx, by) => {
		if (Math.abs(by) < 1) {
			return;
		}
		for (let e = elx; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
			if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
				e.scrollTop += by;
				return;
			}
		}
		(document.scrollingElement || document.documentElement).scrollTop += by;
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
		/*
		 * Changes one after the other, never two at once (1.3.2.2): with a slow server a second one was made from the
		 * state before the first – and undid it –, and the older answer could be the last one shown. The tree is drawn
		 * anew when the last of them is answered.
		 */
		let tail = Promise.resolve();
		const inTurn = o.inTurn || ((fn) => {
			const p = tail.then(fn);
			tail = p.catch(() => {});
			return p;
		});
		let waiting = 0;   // changes not answered yet
		let edits = 0;     // how many there were: an older answer is known by it
		let failed = '';
		let good = '[]';   // the nodes as the server last gave them
		const setInfo = (i) => {
			info = i;
			good = JSON.stringify(i.nodes || []);
		};
		const typing = window.FundusTyping(treeBox, () => draw());
		/** Drawn anew by an answer: not while a word is being typed or a button held down. */
		const redraw = () => {
			if (typing.ask()) {
				draw();
			} else if (o.onDraw) {
				o.onDraw(info);
			}
		};
		/**
		 * quiet: the page shows the change itself (a word of a rule, a name): no grey veil, only the numbers are pale until
		 * they are counted anew – the next word can be typed or taken away meanwhile (1.3.2.9, Jo).
		 */
		function change(what, done, quiet) {
			waiting++;
			edits++;
			if (quiet) {
				treeBox.classList.add('fundus-bd-counting');
			}
			// the template it belongs to: the one shown now, not the one shown when its turn comes
			const send = o.template && what.base === undefined ? Object.assign({ base: info.base }, what) : what;
			return o.local ? run(send, done, quiet) : inTurn(() => run(send, done, quiet));
		}
		async function run(what, done, quiet) {
			treeBox.classList.remove('fundus-bd-dragging');
			msg.textContent = o.busyText !== undefined ? o.busyText : t('Saving …');
			if (what.op !== 'terms' && !quiet) {
				veil(true);
			}
			try {
				const r = await o.op(what);
				if (what.op === 'reset' || what.op === 'import' || ((what.op === 'move' || what.op === 'merge') && o.template)) {
					open.clear();   // the numbers belong to the old tree
				}
				if (--waiting && !o.local) {
					// more to come: what was changed since stays on the page
					info = Object.assign({}, r, { nodes: info.nodes });
					good = JSON.stringify(r.nodes || []);
				} else {
					setInfo(r);
				}
				if (done) {
					done(r);
				}
				settled();
				return true;
			} catch (e) {
				failed = e.message;
				if (!--waiting) {
					info.nodes = JSON.parse(good);   // as the server has it
				}
				settled();
				return false;
			}
		}
		const settled = () => {
			if (waiting) {
				return;
			}
			veil(false);
			treeBox.classList.remove('fundus-bd-counting');
			redraw();
			msg.textContent = failed || (o.doneText !== undefined ? o.doneText : t('Saved'));
			failed = '';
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
			const key = JSON.stringify([window.FundusRuleLines.of(r), r.types]);
			let had = termsOf[n.id] && termsOf[n.id].key === key ? termsOf[n.id] : null;
			if (!waiting && !had) {
				const mine = had = termsOf[n.id] = { key };
				const done = (what) => {
					Object.assign(mine, what);
					if (termsOf[n.id] === mine) {
						redraw();
					}
				};
				o.terms(n).then((list) => done({ list: list || [] })).catch(() => done({ failed: true }));
			}
			return (i) => (had && had.failed ? false : !had || !had.list ? null : had.list[i] === undefined ? '' : had.list[i]);
		}

		function rulesOf(n) {
			const r = n.rules || {};
			// kept in the node at once: the next change – before the answer – builds on it (1.3.2.2)
			n.rules = r;
			const save = (patch) => {
				Object.assign(r, patch);
				// automatic tabs are made by the server; everything else shows at once
				const quiet = !('auto' in patch);
				const p = change({ op: 'set', id: n.id, rules: Object.assign({}, r) }, undefined, quiet);
				if (quiet) {
					redraw();
				}
				return p;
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
			// "Comes in": its lines (01-lines.js), each with how many documents it brings
			const keepLines = linesKeep[n.id] = linesKeep[n.id] || {};
			row(t('Comes in'), window.FundusRuleLines({ tr: t, rules: r, keep: keepLines, save, again: redraw, suggest: o.suggest, own: o.template, count: lineCount(n, r) }),
				info1('all', t('One line is enough; within a line everything has to hold. A recipient is whom Fundus read on the document. A line with a recipient holds whatever the binders above ask for; all others only bring documents that also suit the binders above.')
				+ ' ' + t('Beside a recipient a word may stand anywhere in the text. Otherwise it has to stand in the name, the title or at the beginning, and one that stands in the text only needs a second sign, such as another word from here. “-word” means: without this word.')
				+ ' ' + t('Without any line a binder holds what its tabs hold and what you file by hand.')), 'fundus-bd-in');
			// how it is sorted inside (js/ask 05-order.js; lib/Service/BinderOrder.php)
			const names = new Map((info.levels || []).map((x) => [x.id, x.name]));
			const abox = el('div', 'fundus-bd-order');
			const pathBox = el('div');
			const seen = el('div', 'fundus-bd-sorted');
			window.FundusOrder.path(pathBox, {
				tr: t, start: [n.name], levels: (r.auto || []).filter((k) => names.has(k)).map((k) => ({ k, name: names.get(k), names: info.levels.find((x) => x.id === k).names })), all: info.levels || [],
				keep: orderOf[n.id] = orderOf[n.id] || {},
				own: o.levelAdd ? async (name, words) => {
					const a = await o.levelAdd(name, words);
					info.levels = a.levels;
					return { k: a.id, name: a.levels.find((x) => x.id === a.id).name };
				} : null,
				names: o.levelNames ? async (l, add, away) => {
					try {
						info.levels = (await o.levelNames(l.k, add, away)).levels;
						redraw();
						if (o.reload) {   // other names, other tabs
							setInfo(await o.reload());
							redraw();
							afterPending();
						}
					} catch (e) {
						msg.textContent = e.message;
					}
				} : null,
				persons: o.persons ? () => o.persons(n) : null,
				change: (l) => save({ auto: l.map((x) => x.k) }),
				rename: o.levelName ? async (l) => {
					const a = await window.FundusAsk({ title: t('Rename'), input: { value: l.name, label: t('Name') }, ok: t('Rename'), cancel: t('Cancel') });
					const name = a.ok ? String(a.value || '').trim() : '';
					if (name && name !== l.name) {
						try {
							info.levels = (await o.levelName(l.k, name)).levels;
							redraw();
						} catch (e) {
							msg.textContent = e.message;
						}
					}
				} : null,
			});
			abox.append(pathBox, seen);
			row(t('Sorted by'), abox, info1('auto', t('Fundus makes these tabs by itself and keeps them up to date. Add a level, tap one to move or remove it or to see its words. New ones, such as doctor or flight school, you make here with “A level of your own …” or when you file: tap the word in the document.')), 'fundus-bd-by');
			if (o.sorted && (r.auto || []).length) {
				const key2 = n.id + ':' + JSON.stringify((r.auto || []).map((k) => [k, (info.levels.find((x) => x.id === k) || {}).names])) + ':' + n.count;
				const had = sortedOf[n.id];
				if (had && had.key === key2) {
					if (had.res) {
						window.FundusOrder.tree(seen, had.res, { tr: t, max: 8 });
					}
				} else if (!waiting) {   // asked once for the same order, as with the counts of the rules below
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
			const typesSet = (r.types || []).map((id) => ((info.types || []).find((x) => x.id === id) || { name: id }).name);
			const set = [];
			if (typesSet.length) {
				set.push(t('Only types') + ': ' + typesSet.join(', '));
			}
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
			// document types are no longer chosen here (1.3.6.14, Jo: never used them in rules); those set before go on working and can be taken away
			if (typesSet.length) {
				const wrap = el('div', 'fundus-bd-chipbox');
				r.types.forEach((id, i) => wrap.appendChild(chipOf('fundus-bd-chip-types', typesSet[i], null, () => save({ types: r.types.filter((y) => y !== id) }))));
				row(t('Only types'), wrap, info1('types', t('Set in an earlier version: only documents of these kinds come here by the rules. Take one away and it no longer counts.')));
			}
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
			const line = el('div', 'fundus-bd-line');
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
					n.name = v;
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
			if (n.depth < info.max && !n.auto) {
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
			// the row being worked in keeps its place on the screen, also when the order changes above it
			const at = document.activeElement && treeBox.contains(document.activeElement) ? document.activeElement.closest('[data-node]') : null;
			const rowTop = at ? at.getBoundingClientRect().top : 0;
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
			const row = at && !focusAfter ? treeBox.querySelector('[data-node="' + at.dataset.node + '"]') : null;
			if (row) {
				scrollBy2(treeBox, row.getBoundingClientRect().top - rowTop);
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
		const afterPending = () => {
			if (!info.pending || !o.reload) {
				return;
			}
			const mine = ++pendingRun;
			// a line of its own below the message: what the change said stays
			let pl = treeBox.parentElement && treeBox.parentElement.querySelector(':scope > .fundus-bd-pending');
			if (!pl) {
				pl = el('p', 'fundus-admin-msg fundus-busy fundus-bd-pending');
				treeBox.before(pl);
			}
			const say = (i) => {
				pl.textContent = '';
				pl.classList.add('fundus-busy');
				const b = i && i.building;
				// how far the server got, while another request works it out (1.2.7.71, Jo: nothing said it was at work)
				const how = b && b.total > 1 ? ' ' + t('({done} of {total} binders and tabs)', { done: Math.min(b.done, b.total), total: b.total }) : '';
				pl.append(el('span', 'icon-loading-small fundus-busy-spin'), el('span', '', t('Counting the documents – this may take a while …') + how));
			};
			say(info);
			// asked again and again: the answer may be the last result while another request still works it out
			const ask = (at) => o.reload().then((i) => {
				if (mine !== pendingRun) {
					return;
				}
				if (at !== edits || waiting) {
					setTimeout(() => ask(edits), waiting ? 500 : 0);   // changed meanwhile: this answer is older than the tree
					return;
				}
				if (i && i.pending) {
					say(i);
					setTimeout(() => ask(edits), 3000);
					return;
				}
				pl.remove();
				setInfo(i);
				redraw();
			}).catch((e) => {
				if (mine === pendingRun) {
					pl.classList.remove('fundus-busy');
					pl.textContent = e.message;
				}
			});
			ask(edits);
		};
		return {
			set(i) {
				const other = i.base !== info.base;
				setInfo(i);
				if (other) {
					open.clear();
					draw();
				} else {
					redraw();
				}
				afterPending();
			},
			/** Another tree is on its way: this one greyed and not to be worked in. */
			loading(on) {
				treeBox.inert = !!on;
				veil(!!on, t('Loading …'));
			},
			change: (what, done) => change(what, done).then((ok) => {
				afterPending();
				return ok;
			}),
			focusNew(id) {
				focusAfter = id;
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
 *     o.suggest(text) → Promise [{ k: to|from, v, n }]; none: the template, it knows nobody's papers
 *     o.own       "{own}" may be entered (the template)
 *
 * RULES
 *  1. An entry says what it is: the choice below the input names it ("as recipient", "as a word in the text"); the marked row is what Enter takes. Marked is
 *     a name known exactly like that, else the word – never a name that only begins the same.
 *  2. "/" begins a folder, "-" a word that must not be there, "@" or a web address is a sender.
 *  3. Left with something typed it is taken like Enter (nothing typed is lost); left empty, or Esc: nothing. There is never an empty line.
 *  4. Several words divided by ";": each a line of its own at "+ or …", all in the line at "+ and …".
 * Tests: tests/ui/rule_lines.js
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
			keep.lines = now;
		}
		const lines = keep.lines;
		if (keep.at !== '+' && !lines.includes(keep.at)) {
			keep.at = null;
		}
		const KIND = { to: tr('Recipient'), from: tr('Sender'), word: tr('Word'), folder: tr('Folder') };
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
			o.save(rulesFrom(list));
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
			const c = el('span', 'fundus-bd-chip fundus-bd-chip-' + (SINGLE[k] || k));
			c.append(el('span', 'fundus-bd-kind', not ? tr('Without') : KIND[k]), el('span', '', not ? v.slice(1) : v));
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

		/** The input and the choice below it. line: null a new line */
		const adder = (line) => {
			const box = el('span', 'fundus-bd-adder');
			const inp = el('input', 'fundus-bd-chipin');
			inp.type = 'text';
			inp.spellcheck = false;
			inp.autocapitalize = 'off';
			inp.autocomplete = 'off';
			inp.placeholder = o.suggest ? tr('Name, word or /folder') : o.own ? tr('Word, sender, /folder or {own}') : tr('Word, sender or /folder');
			inp.setAttribute('aria-label', line ? tr('What else has to hold') : tr('What else comes in'));
			inp.setAttribute('role', 'combobox');
			inp.setAttribute('aria-expanded', 'false');
			const list = el('div', 'fundus-bd-choice');
			list.setAttribute('role', 'listbox');
			list.hidden = true;
			let rows = [];      // { part, el }
			let mark = 0;
			let chosen = false;   // gone to with the arrows
			let known = { q: '', list: [] };   // what the server knows by these letters
			let over = false;   // taken or left
			let timer = 0;
			let picking = false;   // Nextcloud's folder picker is in front
			const plain = (v) => /^\/|^-|@/.test(v) || v === '{own}' || (/^[\w-]+(\.[\w-]+)+$/.test(v) && /\.[a-z]{2,}$/i.test(v));
			/** Rule 2: what it is by its look; '' a word or a name. */
			const looks = (v) => (v[0] === '/' ? 'folder' : v[0] === '-' ? 'word' : plain(v) ? 'from' : '');
			const exact = (v, l) => l.find((s) => s.v.toLowerCase() === v.toLowerCase());
			const said = (k, v) => (k === 'word' && v[0] === '-' ? tr('without “{name}”', { name: v.slice(1) }) : ({ to: tr('“{name}” as recipient', { name: v }), from: tr('“{name}” as sender', { name: v }),
				word: tr('“{name}” as a word', { name: v }), folder: tr('“{name}” as folder', { name: v }) })[k]);
			const ask = async (v) => {
				if (!o.suggest || looks(v) || v.length < 2) {
					return [];
				}
				if (known.q !== v) {
					const l = await o.suggest(v).catch(() => []);
					known = { q: v, list: l };
				}
				return known.list;
			};
			const close = () => {
				over = true;
				clearTimeout(timer);
				if (keep.at === (line || '+')) {
					keep.at = null;
				}
				inp.value = '';   // nothing typed is left: the page may be drawn anew
			};
			const pick = (part) => {
				keep.back = '+';
				close();
				add(line, [part]);
			};
			/** Enter, ";" and leaving the input (rule 3). */
			const take = async (byKey) => {
				keep.back = byKey ? '+' : null;   // a line: add() knows it
				const all = inp.value.split(/[;\n]+/).map((x) => x.trim()).filter((x) => x && !['-', '/'].includes(x));
				// the marked row, once the names are known (or it was gone to with the arrows); typed faster than that: looked up below
				const one = all.length === 1 && !list.hidden && rows[mark] && rows[mark].q === all[0] && (chosen || known.q === all[0]) ? rows[mark].part : null;
				close();
				if (!all.length) {
					o.again();
					return;
				}
				const parts = one ? [one] : [];
				for (const v of one ? [] : all) {
					const k = looks(v);
					const s = k ? null : exact(v, await ask(v));
					parts.push([k || (s ? s.k : 'word'), s ? s.v : v]);
				}
				add(line, parts);
			};
			const show = () => {
				const v = inp.value.trim();
				list.textContent = '';
				rows = [];
				if (v && !['-', '/'].includes(v) && !/[;\n]/.test(v)) {
					const k = looks(v);
					const l = known.q === v || v.toLowerCase().startsWith(known.q.toLowerCase()) && known.q ? known.list.filter((s) => known.q === v || s.v.toLowerCase().includes(v.toLowerCase())) : [];
					const put = (part, n) => rows.push({ part, n, q: v });
					if (k) {
						if (line || v[0] !== '-') {   // a line of its own that only says what may not be there would hold nothing
							put([k, v]);
						}
					} else {
						l.forEach((s) => put([s.k, s.v], s.n));
						put(['word', v]);
						['to', 'from'].filter((x) => (x === 'from' || o.suggest) && v.length > 2 && !l.some((s) => s.k === x && s.v.toLowerCase() === v.toLowerCase())).forEach((x) => put([x, v]));
					}
					const i = rows.findIndex((r) => r.n !== undefined && r.part[1].toLowerCase() === v.toLowerCase());
					mark = i >= 0 ? i : Math.max(0, rows.findIndex((r) => r.part[0] === 'word'));
				}
				rows.forEach((r) => {
					r.el = el('div', 'fundus-bd-choicerow');
					r.el.setAttribute('role', 'option');
					r.el.append(el('span', '', said(r.part[0], r.part[1])));
					if (r.n !== undefined) {
						r.el.append(el('span', 'fx-ord-n', Number(r.n).toLocaleString()));
					}
					r.el.addEventListener('click', () => pick(r.part));
					list.appendChild(r.el);
				});
				list.hidden = !rows.length;
				inp.setAttribute('aria-expanded', String(!list.hidden));
				lit();
			};
			const lit = () => rows.forEach((r, i) => {
				r.el.classList.toggle('fundus-on', i === mark);
				r.el.setAttribute('aria-selected', String(i === mark));
			});
			inp.addEventListener('input', () => {
				chosen = false;
				show();
				clearTimeout(timer);
				timer = setTimeout(async () => {
					const v = inp.value.trim();
					await ask(v);
					if (!over && inp.value.trim() === v) {
						show();
					}
				}, 180);
			});
			inp.addEventListener('keydown', (e) => {
				if (e.isComposing) {
					return;
				}
				if (e.key === 'Enter') {
					e.preventDefault();
					take(true);
				} else if (e.key === 'Escape') {
					e.preventDefault();
					e.stopPropagation();   // the input shuts, not the page around it
					close();
					o.again();
				} else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
					e.preventDefault();
					chosen = true;
					mark = (mark + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
					lit();
					rows[mark].el.scrollIntoView({ block: 'nearest' });
				}
			});
			// a tap on the choice or the folder button is no leaving
			box.addEventListener('mousedown', (e) => {
				if (e.target !== inp) {
					e.preventDefault();
				}
			});
			inp.addEventListener('blur', () => setTimeout(() => {
				// still there and not merely another window in front
				if (!over && inp.isConnected && document.activeElement !== inp && !picking) {
					take();
				}
			}, 0));
			inp.addEventListener('focus', () => { picking = false; });   // Nextcloud says nothing when its picker is cancelled
			const folder = window.FundusFolder.button(tr('Choose folder …'), async () => {
				picking = true;
				const f = { value: '' };
				const split = (v) => String(v || '').split(/\n+/).filter(Boolean);
				const ok = await window.FundusFolder.add(tr('Choose folder …'), f, split, '\n');
				picking = false;
				if (ok && f.value) {
					close();
					add(line, split(f.value).map((v) => ['folder', v]));
				} else {
					inp.focus({ preventScroll: true });
				}
			});
			const row = el('span', 'fundus-bd-adderin');
			row.append(inp, folder);
			box.append(row, list);
			if (!keep.seen) {   // opened just now, not drawn anew: the cursor into it
				keep.seen = true;
				setTimeout(() => inp.isConnected && inp.focus({ preventScroll: true }), 0);
			}
			return box;
		};
		const openAt = (at) => {
			keep.at = at;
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
			});
			if (keep.at === l) {
				box.append(el('span', 'fundus-bd-and', tr('and')), adder(l));
			} else if (l.length < 8) {
				box.appendChild(backTo(button('fundus-bd-addand', '+ ' + tr('and …'), () => openAt(l)), l));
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
			last.append(el('span', 'fundus-bd-or', ''), backTo(button('fundus-bd-addor', '+ ' + (lines.length ? tr('or …') : tr('Rule …')), () => openAt('+')), '+'));
		}
		wrap.appendChild(last);
		return wrap;
	}
	build.of = linesOf;
	window.FundusRuleLines = build;
})();
