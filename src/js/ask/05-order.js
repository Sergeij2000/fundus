//@@ ask.js – how a binder is sorted inside: the path of levels and what comes of it (1.3.6.14)
/*
 * THE ORDER INSIDE A BINDER, drawn (Jo: "Health → recipient → doctor → years"; "slim, no hundreds of definitions, nothing to look up"). One look for
 * the panel in the app (js/props 03-place.js) and the rules on the settings page (js/binders 00-editor.js); the server: lib/Service/BinderOrder.php.
 *
 *   FundusOrder.path(box, o)   Health › [Recipient Erika Muster] › [Year 2026]. A tap on a level opens what can be done with it, right below
 *       o.tr, o.start (names before it), o.levels [{ k, name, v, is, all, own }], o.change(levels), o.rename(level) for own ones, o.hint (nothing there yet),
 *       o.all (levels to add: [{ id, name }]) – only where no document is at hand to tap in
 *       o.own(name, kind, entries, label) → the new level { k, name }: "A level of your own …" at the end of that list (1.3.6.15); what it is – a name, a word, a
 *       number – is chosen first (1.3.6.39), then only what belongs to that can be entered. o.kind(level, 'name'|'word'): changed later
 *       o.also(level, entry, add, away): its aliases ("+ Alias …", 1.3.6.40, Jo: like "+ and …"), at every level something is entered (1.3.6.43); a level's 'also': entry → aliases
 *       o.names(level, add, away): its names or words, at the level. o.known(level id or '', typed): the known names (06-names.js). Of a level: kind, label
 *       o.keep  an object that lives longer than the drawing: which level stands open – the page is drawn anew whenever a number comes in
 *   FundusOrder.tree(box, r, o)  what sorted() answered: names and numbers, "without …" faint
 * Tests: ui/order.js, ui/order_rules.js
 */
(function () {
	'use strict';
	if (window.FundusOrder) {
		return;
	}
	/* one look on the app's page and on Nextcloud's settings pages; both bring their own colours, these are the common ground */
	const LOOK = `
.fx-ord { --ord-line: var(--fa-card-line, var(--color-border-dark, #cdbf94)); --ord-ink: var(--fa-ink, var(--color-main-text, #222)); --ord-sub: var(--fa-sub-2, var(--color-text-maxcontrast, #6f6c64));
	--ord-field: var(--fa-field, var(--color-background-hover, #f4f0e2)); --ord-card: var(--fa-card, var(--color-main-background, #fff)); color: var(--ord-ink); min-width: 0; }
.fx-ord[hidden] { display: none; }
.fx-ord-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fx-ord-start { font-weight: 600; overflow-wrap: anywhere; }
.fx-ord-sep, .fx-ord-hint { color: var(--ord-sub); }
.fx-ord button.fx-ord-level, #fundus-admin .fx-ord button.fx-ord-level { display: inline-flex; flex-direction: column; align-items: flex-start; justify-content: center; min-height: 40px; max-width: 100%; margin: 0; padding: 3px 11px; box-sizing: border-box;
	border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-field); color: inherit; font: inherit; font-weight: normal; line-height: 1.25; text-align: left; cursor: pointer; }
.fx-ord button.fx-ord-level.fx-ord-on, #fundus-admin .fx-ord button.fx-ord-level.fx-ord-on { background: var(--ord-field); outline: 2px solid var(--fa-gold-dark, #8a6d1c); outline-offset: -1px; }
.fx-ord-what { font-size: 11.5px; color: var(--ord-sub); }
.fx-ord-value { overflow-wrap: anywhere; }
.fx-ord-none { color: var(--ord-sub); font-style: italic; }
.fx-ord-menu { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; padding: 8px; border-radius: 9px; background: var(--ord-field); }
.fx-ord-menu[hidden] { display: none; }
.fx-ord button.fx-ord-act, #fundus-admin .fx-ord button.fx-ord-act { min-height: 36px; margin: 0; padding: 4px 11px; border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-card); color: inherit; font: inherit; font-size: 14px; font-weight: normal; cursor: pointer; }
.fx-ord select { max-width: 100%; width: auto; min-height: 36px; margin: 0; }
.fx-ord-menu .fx-ord-names { flex: 1 1 100%; }
.fx-ord-words { flex: 1 1 100%; min-width: 0; }
.fx-ord-wordlist { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; }
.fx-ord-word { display: inline-flex; align-items: center; max-width: 100%; box-sizing: border-box; padding: 2px 3px 2px 10px; border: 1px solid var(--ord-line); border-radius: 999px; background: var(--ord-card); font-size: 14px; overflow-wrap: anywhere; }
.fx-ord button.fx-ord-wordx, #fundus-admin .fx-ord button.fx-ord-wordx { min-width: 0; min-height: 0; width: 24px; height: 24px; margin: 0; padding: 0; border: 0 !important; background: transparent; color: inherit; font-size: 16px; line-height: 1; cursor: pointer; }
.fx-ord input.fx-ord-field, #fundus-admin .fx-ord input.fx-ord-field { flex: 1 1 140px; min-width: 0; min-height: 36px; margin: 0; box-sizing: border-box; }
.fx-ord-nline { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 5px 6px; margin-top: 4px; padding: 4px 6px; border: 1px solid var(--ord-line); border-radius: 9px; background: var(--ord-card); }
.fx-ord-nline > .fx-ord-word { background: #f3e0ea; border-color: #e3c4d4; color: #74204d; }
.fx-ord button.fx-ord-alias, #fundus-admin .fx-ord button.fx-ord-alias { min-height: 30px; padding: 1px 9px; }
@media (pointer: coarse) { .fx-ord button.fx-ord-alias, #fundus-admin .fx-ord button.fx-ord-alias { min-height: 36px; } }
.fx-ord button.fx-ord-shut, #fundus-admin .fx-ord button.fx-ord-shut { margin-left: auto; width: 30px; height: 30px; font-size: 20px; }
@media (prefers-color-scheme: dark) { .fx-ord-nline > .fx-ord-word { background: #4d2a3d; border-color: #6d4058; color: #f5d3e4; } }
body[data-themes*="dark"] .fx-ord-nline > .fx-ord-word { background: #4d2a3d; border-color: #6d4058; color: #f5d3e4; }
body[data-themes*="light"] .fx-ord-nline > .fx-ord-word { background: #f3e0ea; border-color: #e3c4d4; color: #74204d; }
.fx-ord-new { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.fx-ord-new input.fx-ord-field, #fundus-admin .fx-ord .fx-ord-new input.fx-ord-field { flex: none; width: 100%; }
.fx-ord-btns { display: flex; justify-content: flex-end; gap: 8px; }
.fx-ord button.fx-ord-yes, #fundus-admin .fx-ord button.fx-ord-yes { font-weight: 600; }
.fx-ord-empty { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 6px; }
.fx-ord button.fx-ord-act[hidden], #fundus-admin .fx-ord button.fx-ord-act[hidden] { display: none; }
.fx-ord-kinds { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fx-ord button.fx-ord-kind, #fundus-admin .fx-ord button.fx-ord-kind { min-height: 36px; margin: 0; padding: 4px 13px; border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-card); color: inherit; font: inherit; font-size: 14px; font-weight: normal; cursor: pointer; }
.fx-ord button.fx-ord-kind[aria-pressed=true], #fundus-admin .fx-ord button.fx-ord-kind[aria-pressed=true] { background: #7d671f; border-color: #7d671f !important; color: #fff; }
.fx-names { width: 100%; min-width: 0; margin-top: 6px; --ord-line: var(--fa-card-line, var(--color-border-dark, #cdbf94)); --ord-card: var(--fa-card, var(--color-main-background, #fff)); }
.fx-names input.fx-ord-field, #fundus-admin .fx-names input.fx-ord-field { width: 100%; min-height: 36px; margin: 0; box-sizing: border-box; }
.fx-names-list { margin-top: 4px; }
.fx-names-said { margin-top: 5px; font-size: 14px; } .fx-names-said[hidden] { display: none; }
.fx-names button.fx-names-row, #fundus-admin .fx-names button.fx-names-row { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 36px; margin: 0; padding: 6px 9px; box-sizing: border-box; border: 0 !important;
	border-bottom: 1px solid var(--ord-line) !important; border-radius: 0; background: transparent; color: inherit; font: inherit; font-weight: normal; line-height: 1.35; text-align: left; overflow-wrap: anywhere; white-space: normal; cursor: pointer; }
.fx-names button.fx-names-row.fx-on, #fundus-admin .fx-names button.fx-names-row.fx-on { background: #efe6c8; color: #4c3f10; }
.fx-names-line { display: flex; align-items: center; border-bottom: 1px solid var(--ord-line); }
.fx-names .fx-names-line button.fx-names-row, #fundus-admin .fx-names .fx-names-line button.fx-names-row { flex: 1 1 0; min-width: 0; align-items: center; border-bottom: 0 !important; }
.fx-names-line > .fx-ord-alias { flex: none; margin-left: 6px !important; }
.fx-names .fx-on .fx-ord-n { color: inherit; }
.fx-names .fx-ord-n { flex: none; white-space: nowrap; }
.fx-ord-words:has(> .fx-ord-nline > .fx-names) > .fx-names { display: none; }   /* an alias is being chosen: one list at a time */
@media (hover: hover) { .fx-names button.fx-names-row:not(.fx-on):hover, #fundus-admin .fx-names button.fx-names-row:not(.fx-on):hover { background: var(--fa-field, var(--color-background-hover, #f4f0e2)); } }
@media (pointer: coarse) { .fx-names button.fx-names-row, #fundus-admin .fx-names button.fx-names-row { min-height: 44px; } }
.fx-ord-err { color: #b3261e; } .fx-ord-err:empty { display: none; }
.fx-ord-tree { list-style: none; margin: 0; padding: 0; }
.fx-ord-tree li { display: flex; gap: 10px; justify-content: space-between; padding: 2px 4px; }
.fx-ord-tree .fx-ord-name { overflow-wrap: anywhere; min-width: 0; }
.fx-ord-tree .fx-ord-here > .fx-ord-name { font-weight: 600; }
.fx-ord-n, .fx-ord-more { color: var(--fa-sub-2, var(--color-text-maxcontrast, #6f6c64)); font-variant-numeric: tabular-nums; }
.fx-ord-more { font-size: 13px; padding: 2px 4px; }
`;
	let dressed = false;
	const dress = () => {
		if (!dressed) {
			const st = document.createElement('style');
			st.textContent = LOOK;
			const nonce = document.querySelector('script[nonce]');
			if (nonce && nonce.nonce) {
				st.nonce = nonce.nonce;
			}
			document.head.appendChild(st);
			dressed = true;
		}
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
	const btn = (cls, text, run) => {
		const b = el('button', cls, text);
		b.type = 'button';
		b.addEventListener('click', run);
		return b;
	};

	/**
	 * Asked before a name, an alias or a word is taken away (1.3.6.42, Jo): they belong to the level, not to the binder one is in, so it goes in all of
	 * them. Adding is not asked for. of: whose alias it is. In the administrator's template a name is part of that template alone: not asked.
	 */
	const left = async (tr, known, n, of, also, run) => {
		if (known) {
			const a = await window.FundusAsk({
				tr, title: of ? tr('Remove the alias “{name}”?', { name: n }) : tr('Remove “{name}”?', { name: n }),
				text: of ? tr('Documents with “{name}” then no longer lie with “{of}”. This holds in all your filing binders.', { name: n, of })
					: (also.length ? tr('It is removed with its aliases ({names}) in all your filing binders, not only in this one.', { names: also.join(' · ') })
						: tr('It is removed in all your filing binders, not only in this one.')),
				after: tr('Your files stay untouched.'), ok: tr('Remove'), cancel: tr('Cancel'), danger: true,
			});
			if (!a.ok) {
				return;
			}
		}
		run();
	};
	/** The same entry, though the server may write it in another order ("Erika Sample", "Sample, Erika"). */
	const alike = (a, b) => [a, b].map((x) => x.toLowerCase().split(/[^\p{L}\p{N}:]+/u).filter(Boolean).sort().join(' ')).reduce((x, y) => x === y);
	/**
	 * The aliases behind a name, each with its ×, and "+ Alias …" – THE ONE DOOR for all places that show an entry of a level: its own list and, since
	 * 1.3.6.57, the lines of the rules (Jo: "Apple" alias "Apple Store" right at the sender). q: tr; l: { k, kind } the level; n: the name; also: its aliases;
	 * fixed: one of them that cannot be taken away here; caught, known: as FundusNames(); keep: what stands open; edit: may be changed; add(a), away(a);
	 * again(): draws the line anew and gives it back; fresh(): the name was entered only for an alias, and none was chosen
	 */
	const aliases = (box, q) => {
		const { tr, l, n, also, keep } = q;
		const me = l.k + '|' + n;
		also.forEach((a) => {
			const c = el('span', 'fx-ord-word', a);
			box.append(el('span', 'fx-ord-sep', tr('alias')), c);
			if (q.edit && a !== q.fixed) {
				const x = btn('fx-ord-wordx', '×', () => left(tr, q.known, a, n, [], () => q.away(a)));
				x.setAttribute('aria-label', tr('Remove “{name}”', { name: a }));
				c.appendChild(x);
			}
		});
		if (!q.edit) {
			return;
		}
		if (keep.alias && alike(keep.alias, me)) {
			const x = btn('fx-ord-wordx fx-ord-shut', '×', () => shut());
			const shut = () => {
				const fresh = keep.fresh && alike(keep.fresh, me) && !also.length;
				keep.alias = keep.fresh = null;
				if (fresh) {
					q.fresh();
				} else {
					q.again();
				}
			};
			x.setAttribute('aria-label', tr('Cancel'));
			box.append(el('span', 'fx-ord-sep', tr('alias')), x, window.FundusNames({ tr, level: l.k, kind: l.kind, like: n, have: [n].concat(also), caught: q.caught, keep: keep.names.alias = keep.names.alias || {}, known: q.known, close: shut,
				pick: (a) => {
					keep.alias = keep.fresh = null;
					q.add(a);
				} }));
			return;
		}
		box.appendChild(btn('fx-ord-act fx-ord-alias', '+ ' + tr('Alias …'), () => {
			keep.alias = me;
			keep.fresh = null;
			keep.names = keep.names || {};
			keep.names.alias = {};
			const now = q.again();
			if (now && !window.matchMedia('(pointer: coarse)').matches) {
				now.querySelector('.fx-names input').focus({ preventScroll: true });
			}
		}));
	};

	function path(box, o) {
		const tr = o.tr;
		dress();
		box.classList.add('fx-ord');
		box.textContent = '';
		const line = el('div', 'fx-ord-line');
		(o.start || []).forEach((n) => line.append(el('span', 'fx-ord-start', n), el('span', 'fx-ord-sep', '›')));
		const menu = el('div', 'fx-ord-menu');
		menu.hidden = true;
		const levels = o.levels;
		const keep = o.keep || {};
		let sel = -1;
		const set = (l) => o.change(l);
		const words = (v) => String(v || '').split(/[;,\n]+/).map((x) => x.trim()).filter(Boolean);
		const key = (l) => l.k || l.name;
		const open = (i, b) => {
			sel = sel === i ? -1 : i;
			keep.at = sel < 0 ? undefined : key(levels[i]);
			line.querySelectorAll('.fx-ord-level').forEach((x) => {
				x.classList.toggle('fx-ord-on', x === b && sel >= 0);
				x.setAttribute('aria-expanded', x === b && sel >= 0 ? 'true' : 'false');
			});
			menu.textContent = '';
			menu.hidden = sel < 0;
			box.querySelectorAll('.fx-ord-empty button').forEach((x) => { x.hidden = sel >= 0 && key(levels[sel]) === x.dataset.k; });   // it stands open already
			if (sel < 0) {
				return;
			}
			const l = levels[i];
			const swap = (j) => {
				const n = levels.slice();
				[n[i], n[j]] = [n[j], n[i]];
				set(n);
			};
			if ((l.all || []).length) {   // a paper that does not say it itself (a scan): one of the names there are
				const s = el('select', 'fx-pd-select fx-ord-names');
				s.setAttribute('aria-label', l.name);
				[['', tr('{name}: as Fundus reads it', { name: l.name })]].concat(l.all.map((x) => [x, x])).forEach(([v, t]) => {
					const op = el('option', '', t);
					op.value = v;
					s.appendChild(op);
				});
				s.value = l.pick ? l.v : '';
				s.addEventListener('change', () => set(levels.map((x, j) => (j === i ? Object.assign({}, x, s.value ? { v: s.value, pick: true } : { v: '', pick: false }) : x))));
				menu.appendChild(s);
			}
			if (l.names && o.names) {
				menu.appendChild(namesOf(l));
			} else if (l.label) {
				menu.appendChild(el('div', 'fx-ord-words fx-ord-what', tr('The number behind “{name}”', { name: l.label })));
			}
			if (i > 0) {
				menu.appendChild(btn('fx-ord-act', '← ' + tr('further up'), () => swap(i - 1)));
			}
			if (i < levels.length - 1) {
				menu.appendChild(btn('fx-ord-act', tr('further down') + ' →', () => swap(i + 1)));
			}
			if (o.rename && String(l.k).startsWith('p:')) {
				menu.appendChild(btn('fx-ord-act', tr('Rename …'), () => o.rename(l)));
			}
			menu.appendChild(btn('fx-ord-act', tr('Remove'), () => {
				keep.at = undefined;
				set(levels.filter((x, j) => j !== i));
			}));
		};
		const leave = (n, of, also, run) => left(tr, o.known, n, of, also, run);
		/** All entries of a level with their aliases: what they hold is not offered again. */
		const caught = (l) => Object.fromEntries((l.names || []).map((n) => [n, (l.also || {})[n] || []]));
		/** What is entered at a level, a line each with its aliases: seen, taken away, added. */
		const namesOf = (l) => {
			const w = el('div', 'fx-ord-words');
			const name = l.kind === 'name';
			const kindOf = l.k === 'kind' && !!o.also;   // the kind of document: Fundus knows most of them, their tabs are offered like names
			const byItself = (name || kindOf) && !String(l.k).startsWith('p:');   // Fundus reads it without any help
			if (o.kind && !byItself && String(l.k).startsWith('p:')) {
				w.appendChild(kinds(['name', 'word'], l.kind, (k) => k !== l.kind && o.kind(l, k)));
			}
			w.appendChild(el('div', 'fx-ord-what', byItself ? (kindOf ? tr('Fundus recognises most kinds of document by itself. A word entered here counts wherever it stands in the text.') : l.k === 'person' ? tr('Fundus reads the recipient from the address by itself. Names entered here also count in the file name or title and as the patient in letters to a practice.')
				: tr('Fundus reads this name from the document by itself. Names entered here also count in the file name or title.'))
				: (name ? tr('Each of these gets a tab of its own. A name counts when it sent the document or got it, not when the text only mentions it.')
					: (l.kind === 'number' ? (l.label ? tr('The number behind “{name}”', { name: l.label }) + '. ' : '') + tr('Every number gets a tab by itself. Enter one here to put others with it as aliases, or a name of your own for several numbers.')
						: tr('Each of these gets a tab of its own')))));
			keep.names = keep.names || {};
			if (l.names.length && o.known) {
				w.appendChild(el('div', 'fx-ord-what', tr('What is entered here holds with its aliases in all your filing binders: entered once, taken away everywhere.')));
			}
			if (l.names.length && o.also) {
				w.appendChild(el('div', 'fx-ord-what', name ? tr('The name is what the tab is called. Documents with one of its aliases lie there, too.')
					: tr('What stands first in a line is what the tab is called. Documents with one of its aliases lie there, too.')));
			}
			if (!l.names.length && o.also && o.known && l.kind !== 'word' || !l.names.length && kindOf) {
				w.appendChild(el('div', 'fx-ord-what', tr('Two spellings of the same? “+ Alias …” at a line puts them into one tab.')));
			}
			if (l.kind === 'word' && !o.also) {   // the administrator's template: words alone
				const list = el('div', 'fx-ord-wordlist');
				chips(list, l.names, (n) => leave(n, '', [], () => o.names(l, [], [n])));
				w.appendChild(list);
				list.appendChild(wordField((v) => o.names(l, v, [])));
				return w;
			}
			l.names.forEach((n) => w.appendChild(nameLine(l, n)));
			if (l.kind === 'word' && !(kindOf && o.known)) {
				const list = el('div', 'fx-ord-wordlist');
				list.appendChild(wordField((v) => o.names(l, v, [])));
				w.appendChild(list);
			} else {
				w.appendChild(window.FundusNames({ tr, level: l.k, kind: l.kind, have: l.names, caught: caught(l), keep: keep.names[l.k] = keep.names[l.k] || {}, known: o.known, pick: (n) => o.names(l, [n], []),
					alias: o.also ? (n) => {   // entered for its alias: taken back when none is chosen
						keep.alias = keep.fresh = l.k + '|' + n;
						keep.names.alias = {};
						keep.typing = true;
						o.names(l, [n], []);
					} : null }));
			}
			return w;
		};
		/** An entry with its aliases in a line, as the lines of the rules: "Sample, Erika alias Sample, Erika Maria [+ Alias …]". */
		const nameLine = (l, n) => {
			const also = (l.also || {})[n] || [];
			const box = el('div', 'fx-ord-nline');
			chips(box, [n], () => leave(n, '', also, () => o.names(l, [], [n])));
			if (o.also || also.length) {
				aliases(box, { tr, l, n, also, caught: caught(l), known: o.known, keep, edit: !!o.also, add: (a) => o.also(l, n, [a], []), away: (a) => o.also(l, n, [], [a]),
					fresh: () => o.names(l, [], [n]),
					again: () => {
						const now = nameLine(l, n);
						box.replaceWith(now);
						return now;
					} });
			}
			return box;
		};
		/** Entered already: each with a × */
		const chips = (list, all, away) => all.forEach((n) => {
			const c = el('span', 'fx-ord-word', n);
			const x = btn('fx-ord-wordx', '×', () => away(n));
			x.setAttribute('aria-label', tr('Remove “{name}”', { name: n }));
			c.appendChild(x);
			list.appendChild(c);
		});
		/** quiet: left with something typed, nothing happens yet (the form takes it along when it is sent: drawn anew now, the tap on "Add" would be lost) */
		const wordField = (run, quiet) => {
			const inp = field(tr('add a word …'));
			const take = () => {
				const v = words(inp.value);
				inp.value = '';
				if (v.length) {
					run(v);
				}
			};
			inp.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					take();
				}
			});
			if (!quiet) {
				inp.addEventListener('change', take);
			}
			return inp;
		};
		/** What a level is – KINDS in lib/Service/Slots.php. */
		const kinds = (which, now, run) => {
			const r = el('div', 'fx-ord-kinds');
			r.setAttribute('role', 'group');
			r.setAttribute('aria-label', tr('This is'));
			r.appendChild(el('span', 'fx-ord-what', tr('This is')));
			which.forEach((k) => {
				const b = btn('fx-ord-kind', { name: tr('a name'), word: tr('a word'), number: tr('a number') }[k], () => run(k));
				b.setAttribute('aria-pressed', String(k === now));
				r.appendChild(b);
			});
			return r;
		};
		const field = (hint) => {
			const i = el('input', 'fx-pd-input fx-ord-field');
			i.type = 'text';
			i.autocomplete = 'off';
			i.placeholder = hint;
			i.setAttribute('aria-label', hint);
			return i;
		};
		/** "A level of your own …": its name, what it is, and then only what belongs to that. What is entered so far lives in keep.form. */
		const ownForm = () => {
			keep.at = '+';
			sel = -1;
			line.querySelectorAll('.fx-ord-level').forEach((x) => {
				x.classList.remove('fx-ord-on');
				x.setAttribute('aria-expanded', 'false');
			});
			const d = keep.form = keep.form || { name: '', kind: '', list: [], label: '', names: {} };
			menu.textContent = '';
			menu.hidden = false;
			const f = el('form', 'fx-ord-new');
			const name = field(tr('Name, e.g. property management'));
			name.maxLength = 40;
			name.value = d.name;
			name.addEventListener('input', () => { d.name = name.value; });
			const again = () => {
				const typing = document.activeElement === name;
				ownForm();
				if (typing) {
					menu.querySelector('input').focus({ preventScroll: true });
				}
			};
			const err = el('div', 'fx-ord-err', d.err || '');
			err.setAttribute('aria-live', 'polite');
			const shut = () => {
				keep.at = keep.form = undefined;
			};
			const no = btn('fx-ord-act', tr('Cancel'), () => {
				shut();
				menu.hidden = true;
				menu.textContent = '';
			});
			const yes = el('button', 'fx-ord-act fx-ord-yes', tr('Add'));
			yes.type = 'submit';
			const row = el('div', 'fx-ord-btns');
			row.append(no, yes);
			f.append(name, kinds(['name', 'word', 'number'], d.kind, (k) => {
				d.kind = k;
				d.list = [];
				d.err = '';
				again();
			}));
			const list = el('div', 'fx-ord-wordlist');
			const put = (v) => {
				d.list = [...new Set(d.list.concat(v))];
				again();
				const i = menu.querySelector('.fx-ord-wordlist input');
				if (i) {
					i.focus({ preventScroll: true });
				}
			};
			chips(list, d.list, (n) => {
				d.list = d.list.filter((x) => x !== n);
				again();
			});
			if (d.kind === 'name') {
				f.append(el('div', 'fx-ord-what', tr('Each of these gets a tab of its own. A name counts when it sent the document or got it, not when the text only mentions it.')), list,
					window.FundusNames({ tr, level: '', have: d.list, caught: caught({ names: d.list }), keep: d.names, known: o.known, pick: (n) => put([n]) }));
			} else if (d.kind === 'word') {
				list.appendChild(wordField(put, true));
				f.append(el('div', 'fx-ord-what', tr('Each word gets a tab. You can also leave this empty and tap the words in your documents when you file.')), list);
			} else if (d.kind === 'number') {
				const lab = field(tr('What stands before the number, e.g. customer number'));
				lab.maxLength = 60;
				lab.value = d.label;
				lab.addEventListener('input', () => { d.label = lab.value; });
				f.append(el('div', 'fx-ord-what', tr('Fundus reads the number behind these words, and each number gets a tab.')), lab);
			}
			f.append(err, row);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				if (!d.name.trim()) {
					name.focus();
					return;
				}
				if (!d.kind) {
					err.textContent = tr('Please choose what it is.');
					return;
				}
				if (d.kind === 'word' && list.querySelector('input').value.trim()) {   // typed, not yet taken
					d.list = [...new Set(d.list.concat(words(list.querySelector('input').value)))];
				}
				yes.disabled = true;
				try {
					const l = await o.own(d.name.trim(), d.kind, d.kind === 'number' ? [] : d.list, d.kind === 'number' ? d.label.trim() : '');
					shut();
					menu.querySelectorAll('input').forEach((x) => { x.value = ''; });   // nothing typed is left: the page may be drawn anew
					if (levels.some((x) => key(x) === l.k)) {
						set(levels);
					} else {
						set(levels.concat([l]));
					}
				} catch (x) {
					yes.disabled = false;
					err.textContent = x.message;
				}
			});
			menu.appendChild(f);
			return name;
		};
		levels.forEach((l, i) => {
			if (i) {
				line.appendChild(el('span', 'fx-ord-sep', '›'));
			}
			const b = btn('fx-ord-level', undefined, () => open(i, b));
			b.setAttribute('aria-expanded', 'false');
			b.dataset.k = l.k || l.name;
			const v = l.v || l.is;
			b.append(el('span', v || l.is === '' ? 'fx-ord-what' : '', l.name));
			if (v) {
				b.append(el('span', 'fx-ord-value', v));
			} else if (l.is === '' && l.k !== 'folder') {
				b.append(el('span', 'fx-ord-value fx-ord-none', tr('not found')));
			}
			line.appendChild(b);
		});
		if (!levels.length && o.hint) {
			line.appendChild(el('span', 'fx-ord-hint', o.hint));
		}
		if (o.all && levels.length < 6) {
			const s = el('select', 'fx-ord-add');
			const have = levels.map((l) => l.k);
			s.setAttribute('aria-label', tr('Add a level'));
			[['', '+ ' + tr('Level')]].concat(o.all.filter((x) => x.id === 'folder' || !have.includes(x.id)).map((x) => [x.id, x.name])).forEach(([v, t]) => {
				const op = el('option', '', t);
				op.value = v;
				s.appendChild(op);
			});
			if (o.own) {
				const op = el('option', '', tr('A level of your own …'));
				op.value = '+';
				s.appendChild(op);
			}
			s.addEventListener('change', () => {
				if (s.value === '+') {
					s.value = '';
					ownForm().focus();
				} else if (s.value) {
					set(levels.concat([{ k: s.value, name: o.all.find((x) => x.id === s.value).name }]));
				}
			});
			if (levels.length) {
				line.appendChild(el('span', 'fx-ord-sep', '›'));
			}
			line.appendChild(s);
		}
		box.append(line);
		// levels only an entry makes, and there is none: said, else one looks for tabs that never come
		const empty = o.names ? levels.map((l, i) => [l, i]).filter(([l]) => l.names && l.kind !== 'number' && !l.names.length && String(l.k).startsWith('p:')) : [];
		empty.forEach(([l, i]) => {
			const p = el('div', 'fx-ord-empty', (l.kind === 'name' ? tr('“{name}” has no names yet and does nothing.', { name: l.name }) : tr('“{name}” has no words yet and does nothing.', { name: l.name })) + ' ');
			const add = btn('fx-ord-act', l.kind === 'name' ? tr('Add names …') : tr('Add words …'), () => {
				const b = line.querySelectorAll('.fx-ord-level')[i];
				if (sel !== i) {
					open(i, b);
				}
				const f = menu.querySelector('input.fx-ord-field');
				if (f) {
					f.focus({ preventScroll: true });
					menu.scrollIntoView({ block: 'nearest' });
				}
			});
			add.dataset.k = key(l);
			p.appendChild(add);
			box.append(p);
		});
		box.append(menu);
		const typing = keep.typing;
		keep.typing = false;
		if (typing) {   // after "+ Alias …" at a name of the list: its field stands at the top now
			setTimeout(() => {
				const f = menu.querySelector('.fx-ord-nline .fx-names input');
				if (f && f.isConnected) {
					if (!window.matchMedia('(pointer: coarse)').matches) {
						f.focus({ preventScroll: true });
					}
					f.closest('.fx-ord-nline').scrollIntoView({ block: 'nearest' });
				}
			}, 0);
		}
		if (keep.at === '+' && o.own) {
			ownForm();
		} else if (keep.at !== undefined) {
			const i = levels.findIndex((l) => key(l) === keep.at);
			if (i >= 0) {
				open(i, line.querySelectorAll('.fx-ord-level')[i]);
			}
		}
	}

	function tree(box, r, o) {
		const tr = o.tr;
		dress();
		box.textContent = '';
		const rows = r.rows || [];
		if (!rows.length) {
			return;
		}
		const num = (n) => Number(n).toLocaleString();
		const list = el('ul', 'fx-ord-tree');
		const max = o.max || 10;
		// the way of this document stays in view, whatever is cut
		let at = Math.max(0, rows.findIndex((x) => x.here) - 2);
		if (at + max > rows.length || rows.length <= max) {
			at = Math.max(0, rows.length - max);
		}
		const more = r.more + rows.length - Math.min(rows.length, max);
		if (at > 0) {
			while (at > 0 && rows[at].depth > 1) {
				at--;
			}
		}
		rows.slice(at, at + max).forEach((x) => {
			const li = el('li', (x.none ? 'fx-ord-none' : '') + (x.here ? ' fx-ord-here' : ''));
			li.style.paddingLeft = (x.depth - 1) * 16 + 'px';
			li.append(el('span', 'fx-ord-name', x.name), el('span', 'fx-ord-n', num(x.n)));
			list.appendChild(li);
		});
		box.appendChild(list);
		if (more > 0) {
			box.appendChild(el('div', 'fx-ord-more', tr('… and {n} more tabs', { n: num(more) })));
		}
	}

	window.FundusOrder = { path, tree, dress, el, aliases, alike };
})();
