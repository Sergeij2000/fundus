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
