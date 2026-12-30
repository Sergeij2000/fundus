//@@ binders.js – the lines of a binder's rules: "Comes in" with "+ and …" and "+ or …" (1.3.6.38)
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
