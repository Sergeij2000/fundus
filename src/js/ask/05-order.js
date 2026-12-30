//@@ ask.js – how a binder is sorted inside: the path of levels and what comes of it (1.3.6.14)
/*
 * THE ORDER INSIDE A BINDER, drawn (Jo: "Health → recipient → doctor → years"; "slim, no hundreds of definitions, nothing to look up"). One look for
 * the panel in the app (js/props 03-place.js) and the rules on the settings page (js/binders 00-editor.js); the server: lib/Service/BinderOrder.php.
 *
 *   FundusOrder.path(box, o)   Health › [Recipient Erika Muster] › [Year 2026]. A tap on a level opens what can be done with it, right below
 *       o.tr, o.start (names before it), o.levels [{ k, name, v, is, all, own }], o.change(levels), o.rename(level) for own ones, o.hint (nothing there yet),
 *       o.all (levels to add: [{ id, name }]) – only where no document is at hand to tap in
 *       o.own(name, words) → the new level { k, name }: "A level of your own …" at the end of that list (1.3.6.15); o.names(level, add, away): its words, at the level
 *       o.persons() → [{ n, c }] names from the addresses, for the level "Recipient" (1.3.6.25); a level without any name says that nothing comes of it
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
.fx-ord-new { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.fx-ord-new input.fx-ord-field, #fundus-admin .fx-ord .fx-ord-new input.fx-ord-field { flex: none; width: 100%; }
.fx-ord-btns { display: flex; justify-content: flex-end; gap: 8px; }
.fx-ord button.fx-ord-yes, #fundus-admin .fx-ord button.fx-ord-yes { font-weight: 600; }
.fx-ord-empty { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 6px; }
.fx-ord button.fx-ord-act[hidden], #fundus-admin .fx-ord button.fx-ord-act[hidden] { display: none; }
.fx-ord-found { margin-top: 8px; }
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
		/** The words of a level, each with a tab of its own: seen, taken away, added. */
		const namesOf = (l) => {
			const w = el('div', 'fx-ord-words');
			w.appendChild(el('div', 'fx-ord-what', tr('Each of these gets a tab of its own')));
			const list = el('div', 'fx-ord-wordlist');
			l.names.forEach((n) => {
				const c = el('span', 'fx-ord-word', n);
				const x = btn('fx-ord-wordx', '×', () => o.names(l, [], [n]));
				x.setAttribute('aria-label', tr('Remove “{name}”', { name: n }));
				c.appendChild(x);
				list.appendChild(c);
			});
			const inp = field(tr('add a word …'));
			const take = () => {
				const v = words(inp.value);
				inp.value = '';
				if (v.length) {
					o.names(l, v, []);
				}
			};
			inp.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					take();
				}
			});
			inp.addEventListener('change', take);
			list.appendChild(inp);
			w.appendChild(list);
			if (l.k === 'person' && o.persons) {
				// 1.3.6.28 (Jo: "assigning the names by itself should be easy"): nothing has to be entered
				w.appendChild(el('div', 'fx-ord-what', tr('Fundus reads the recipient from the address by itself. Names entered here also count in the file name or title and as the patient in letters to a practice.')));
				const more = el('div', 'fx-ord-found');
				more.setAttribute('aria-live', 'polite');
				w.appendChild(more);
				const show = (found) => {
					const have = l.names.map((n) => n.toLowerCase());
					const left = found.filter((x) => !have.includes(x.n.toLowerCase()));
					more.textContent = '';
					if (!left.length) {
						return;
					}
					more.appendChild(el('div', 'fx-ord-what', tr('Frequent names – tap one to find it there, too')));
					const row = el('div', 'fx-ord-wordlist');
					left.forEach((x) => {
						const b = btn('fx-ord-act fx-ord-pick', '', () => {
							b.disabled = true;
							o.names(l, [x.n], []);
						});
						b.append('+ ' + x.n + ' ', el('span', 'fx-ord-n', Number(x.c).toLocaleString()));
						row.appendChild(b);
					});
					more.appendChild(row);
				};
				if (keep.found) {
					show(keep.found);
				} else {
					more.appendChild(el('div', 'fx-ord-what', tr('Looking for names in the addresses …')));
					// (the page may be drawn anew meanwhile: asked once, the answer kept)
					(keep.asking = keep.asking || o.persons()).then((f) => {
						if (!f) {   // the filing is still being counted: asked again with the next drawing
							throw new Error('counting');
						}
						keep.found = f;
						show(f);
					}).catch(() => { keep.asking = null; more.textContent = ''; });
				}
			}
			return w;
		};
		const field = (hint) => {
			const i = el('input', 'fx-pd-input fx-ord-field');
			i.type = 'text';
			i.autocomplete = 'off';
			i.placeholder = hint;
			i.setAttribute('aria-label', hint);
			return i;
		};
		/** "A level of your own …": its name and, when they are at hand, the words that get a tab. */
		const ownForm = () => {
			keep.at = '+';
			sel = -1;
			line.querySelectorAll('.fx-ord-level').forEach((x) => {
				x.classList.remove('fx-ord-on');
				x.setAttribute('aria-expanded', 'false');
			});
			menu.textContent = '';
			menu.hidden = false;
			const f = el('form', 'fx-ord-new');
			const name = field(tr('Name, e.g. kind of insurance'));
			name.maxLength = 40;
			const w = field(tr('Words, e.g. liability; household; pension'));
			const err = el('div', 'fx-ord-err');
			err.setAttribute('aria-live', 'polite');
			const no = btn('fx-ord-act', tr('Cancel'), () => {
				keep.at = undefined;
				menu.hidden = true;
				menu.textContent = '';
			});
			const yes = el('button', 'fx-ord-act fx-ord-yes', tr('Add'));
			yes.type = 'submit';
			const row = el('div', 'fx-ord-btns');
			row.append(no, yes);
			f.append(name, w, el('div', 'fx-ord-what', tr('Each word gets a tab. You can also leave this empty and tap the words in your documents when you file.')), err, row);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				if (!name.value.trim()) {
					name.focus();
					return;
				}
				yes.disabled = true;
				try {
					const l = await o.own(name.value.trim(), words(w.value));
					keep.at = undefined;
					name.value = w.value = '';   // nothing typed is left: the page may be drawn anew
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
		// levels only names make, and there are none: said, else one looks for tabs that never come
		const empty = o.names ? levels.map((l, i) => [l, i]).filter(([l]) => l.names && !l.names.length && String(l.k).startsWith('p:')) : [];
		empty.forEach(([l, i]) => {
			const p = el('div', 'fx-ord-empty', tr('“{name}” has no names yet and does nothing.', { name: l.name }) + ' ');
			const add = btn('fx-ord-act', tr('Add names …'), () => {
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

	window.FundusOrder = { path, tree };
})();
