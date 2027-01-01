//@@ ask.js – the one field for a name: the known ones shown at once, typing only narrows them (1.3.6.39)
/*
 * A NAME IS ENTERED HERE AND NOWHERE ELSE (Jo: "a name must be enterable at a level that consumes a name … and nowhere else"; "I see no way here to choose
 * names that are known already"). Used by the lines of the rules (js/binders 01-lines.js), at a level and for a new level (05-order.js). The server's list
 * and its rules: BinderLines::namesFor(); the kinds of levels: Slots, KINDS.
 *
 *   FundusNames(o) → the element
 *     o.tr
 *     o.level     whose names: a level's id, '' for one just being made
 *     o.kind      'word' or 'number': an entry of such a level (1.3.6.43); else a name
 *     o.known(level, typed, whole) → Promise({ names: [{ v, n, also }], more, pending, old }); none: nobody's papers are known (the administrator's template), only typing
 *     o.pick(name)   chosen or entered anew
 *     o.alias(name)  "+ Alias …" at every row (1.3.6.55): the name is entered and its alias asked for in one go; none: no such button
 *     o.have         names not to be offered again
 *     o.caught    { entry: [aliases] } – all there is at the level. What one of them holds is not offered any more (1.3.6.45, Jo), be it as the same name,
 *                 as an alias or by a star; typed all the same, the entry it belongs to is named. Not for the lines of the rules: there entries are chosen
 *     o.like         an alias for this name is looked for: those that only have more given names stand first
 *     o.keep         an object that lives longer than the drawing: what is typed
 *     o.close()      Esc; none: Esc only empties the field
 *     o.free         a remark for what else may be typed ("@address")
 *   FundusNames.said(text, tip, name, also, tr)  "… and aliases" in an element's text, the aliases in the tip
 *   FundusNames.forget()  something was entered or taken away: the lists are shown as they are and asked for again meanwhile
 *
 * RULES
 *  1. The list stands there before anything is typed, the most frequent first, each with how many documents it has.
 *  2. Any part of the name, in any order: "Sample, Max", "Max Sample" and "max sam" find the same. A comma belongs to the name and divides nothing.
 *  3. ENTER TAKES WHAT WAS TYPED, never another name (1.3.6.41, Jo: he typed a name, and each time a longer one that begins alike was put in its place).
 *     What is typed stands first and is marked: 'Enter "…" anew', or the known name when it is that very one, in either order. Any other name is taken by a
 *     tap or with the arrows only. With a "*" (Names, rule 7) the number of all it means stands beside it. A name that is there already is said to be.
 *  4. Leaving the field does nothing: what is typed stays, the list stays. A finger on a phone goes from the field to the list.
 *     One entered with aliases says so, "… and aliases" (1.3.6.42, Jo): which ones stands in the tip, and typing one of them finds the name.
 *  5. Typing never waits for the server (1.3.6.40, Jo: "much, much too long"): a level's names are fetched once for the page and looked through here. Only
 *     when there are more than were sent it is asked, too, and what it says comes in behind. A list that is old is shown and fetched anew meanwhile.
 */
(function () {
	'use strict';
	if (window.FundusNames) {
		return;
	}
	const { el } = window.FundusOrder;
	const parts = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	/** A name as it is compared: its words, whatever stands between them and in whatever order. */
	const same = (s) => parts(s).sort().join(' ');
	/** Does this entry – a star in it or not – hold the name? As Names::fits() on the server, whose list has the last word; here so that it shows at once. */
	const holds = (entry, name) => {
		if (!entry.includes('*')) {
			return same(entry) === same(name);
		}
		const flat = (s) => parts(s).join(' ');
		const p = entry.split(',');
		const ways = p.length === 2 ? [entry, p[1].trim() + ' ' + p[0].trim()] : [entry, entry.trim().replace(/^(.*\*) ([^ *]+)$/, '$2, $1')];   // "Sample, Erika*" is "Erika* Sample", too
		const re = ways.map((w) => w.split('*').map((x) => flat(x).replace(/[^\p{L}\p{N} ]/gu, '')).join('[\\p{L}\\p{N} ]*').replace(/\]\*(?=[\p{L}\p{N}])/gu, ']* '));
		return re.some((r) => new RegExp('^' + r + '$', 'u').test(flat(name)));
	};
	const SHOWN = 8;
	/** level => { a: the answer, asking } (rule 5) */
	const lists = new Map();
	/** A level changed from a word to a name has other ones to offer. */
	const idOf = (o) => o.level + (o.kind === 'word' || o.kind === 'number' ? '|' + o.kind : '');
	const fetchAll = (o, whole) => {
		const l = lists.get(idOf(o)) || {};
		lists.set(idOf(o), l);
		if (!l.asking) {
			l.asking = o.known(o.level, '', !!whole).then((a) => {
				if (a.pending && l.a && (o.kind === 'word' || o.kind === 'number')) {   // being counted anew (something was just entered): the values known before stay on offer
					a.names = a.names.concat(l.a.names.filter((x) => !a.names.some((y) => y.v === x.v)));
				}
				l.a = a;
			}).finally(() => { l.asking = null; });
		}
		return l.asking;
	};

	window.FundusNames = function (o) {
		const tr = o.tr;
		const keep = o.keep || {};
		const have = (o.have || []).map(same);
		const caught = Object.entries(o.caught || {});
		/** Which entry of the level holds this name already? */
		const owner = (v) => (caught.find(([n, also]) => [n].concat(also).some((x) => holds(x, v))) || [null])[0];
		const like = o.like ? o.like.toLowerCase() : '';
		window.FundusOrder.dress();
		const box = el('div', 'fx-names');
		const inp = el('input', 'fx-pd-input fx-ord-field');
		inp.type = 'text';
		inp.spellcheck = false;
		const sort = o.kind === 'word' || o.kind === 'number' ? o.kind : 'name';
		inp.autocapitalize = sort === 'name' ? 'words' : 'off';
		inp.autocomplete = 'off';
		inp.placeholder = sort === 'word' ? tr('Search or enter a word') : sort === 'number' ? tr('Search or enter a number') : o.known ? tr('Search or enter a name') : tr('Enter a name');
		inp.value = keep.q || '';
		inp.setAttribute('aria-label', inp.placeholder);
		inp.setAttribute('role', 'combobox');
		inp.setAttribute('aria-expanded', 'true');
		const list = el('div', 'fx-names-list');
		list.setAttribute('role', 'listbox');
		const said = el('div', 'fx-names-said');
		said.setAttribute('aria-live', 'polite');
		const note = el('div', 'fx-ord-what');
		note.setAttribute('aria-live', 'polite');
		let rows = [];
		let mark = 0;
		let gone = null;   // the name gone to with the arrows: it stays marked when the list is drawn anew
		let timer = 0;
		const take = (v, run) => {
			clearTimeout(timer);
			keep.q = inp.value = '';
			inp.blur();   // nothing typed is left: the page may be drawn anew
			(run || o.pick)(v);
		};
		const lit = () => rows.forEach((r, i) => {
			r.b.classList.toggle('fx-on', i === mark);
			r.b.setAttribute('aria-selected', String(i === mark));
		});
		const allOf = (x) => x.w || (x.w = [x.v].concat(x.also || []).map(parts));
		const found = (names, q) => names.filter((x) => allOf(x).some((w) => q.every((y) => w.some((z) => z.startsWith(y)))) && !have.includes(same(x.v)) && !(caught.length && owner(x.v)));
		const show = () => {
			const q = inp.value.trim();
			const l = lists.get(idOf(o)) || {};
			const a = l.a || {};
			let hits = found(a.names || [], parts(q));
			if (keep.for === q && keep.of) {   // what the server found beyond the names sent
				hits = hits.concat(found(keep.of.names, parts(q)).filter((x) => !hits.some((y) => y.v === x.v)));
			}
			if (like) {
				const near = (x) => (x.v.toLowerCase().startsWith(like) ? 0 : 1);
				hits = hits.map((x, i) => [x, i]).sort((x, y) => near(x[0]) - near(y[0]) || x[1] - y[1]).map((x) => x[0]);
			}
			const star = sort === 'name' && q.includes('*');
			const there = q && !star ? (o.have || []).find((x) => same(x) === same(q)) : null;
			const of = q && !star && !there ? owner(q) : null;
			const exact = star ? null : hits.find((x) => same(x.v) === same(q));
			const more = Math.max(0, hits.length - SHOWN) + (q ? 0 : a.more || 0);
			hits = exact ? [exact].concat(hits.filter((x) => x !== exact)) : hits;
			rows = hits.slice(0, SHOWN).map((x) => ({ v: x.v, n: x.n, also: x.also }));
			if (star) {
				rows.unshift({ v: q, star: true, n: hits.reduce((n, x) => n + x.n, 0) });
			} else if (q && !exact && !there && !(of && !o.like)) {   // as an alias a name may still be brought over from another entry
				rows.unshift({ v: q, anew: true });
			}
			const at = gone === null ? -1 : rows.findIndex((r) => r.v === gone);
			mark = at >= 0 ? at : q && !there && !(of && !o.like) ? 0 : -1;   // rule 3
			said.textContent = there ? (sort === 'name' ? tr('“{name}” is entered already; the order of given and family name does not matter.', { name: there }) : tr('“{name}” is entered already.', { name: there })) : of ? tr('“{name}” belongs to “{of}” already.', { name: q, of }) : '';
			said.hidden = !there && !of;
			list.textContent = '';
			rows.forEach((r) => {
				r.b = el('button', 'fx-names-row');
				r.b.type = 'button';
				r.b.setAttribute('role', 'option');
				r.b.append(el('span', '', r.star ? tr('All names like “{name}”', { name: r.v }) : r.anew ? (o.known ? tr('Enter “{name}” anew', { name: r.v }) : tr('Take “{name}”', { name: r.v })) : r.v));
				window.FundusNames.said(r.b.firstChild, r.b, r.v, r.also, tr);
				if (r.n) {
					r.b.append(el('span', 'fx-ord-n', Number(r.n).toLocaleString()));
				}
				r.b.addEventListener('click', () => take(r.v));
				if (!o.alias || r.star) {
					list.appendChild(r.b);
					return;
				}
				const line = el('div', 'fx-names-line');
				const plus = el('button', 'fx-ord-act fx-ord-alias', '+ ' + tr('Alias …'));
				plus.type = 'button';
				plus.setAttribute('aria-label', tr('Alias for “{name}”', { name: r.v }));
				plus.addEventListener('click', () => take(r.v, o.alias));
				line.append(r.b, plus);
				list.appendChild(line);
			});
			lit();
			note.textContent = o.known && !l.a && !l.failed ? tr('Loading …') : [l.failed || '', a.pending ? (sort === 'name' ? tr('Fundus is still working out senders and recipients: names may be missing here.') : tr('The filing is still being worked out: some may be missing here.')) : '',
				more > 0 ? tr('{n} more – type to find them', { n: Number(more).toLocaleString() }) : '', o.known && !q && !rows.length && !l.failed && sort === 'name' ? tr('No names known yet.') : '', o.free || ''].filter(Boolean).join(' ');
			note.hidden = !note.textContent;
		};
		/** The level's names, once for the page; then, when they are old, once more behind the reader's back. */
		const load = async () => {
			if (!o.known) {
				return;
			}
			const l = lists.get(idOf(o)) || {};
			if (!l.a) {
				await fetchAll(o).catch((e) => { (lists.get(idOf(o)) || {}).failed = e.message || tr('This did not work.'); });
			}
			const now = lists.get(idOf(o)) || {};
			if (box.isConnected) {
				show();
			}
			if (now.a && (now.a.old || now.again)) {
				const whole = now.a.old;
				now.a.old = now.again = false;
				await fetchAll(o, whole).catch(() => {});
				if (box.isConnected) {
					show();
				}
			}
		};
		/** Only when the level has more names than were sent. */
		const ask = async () => {
			const q = inp.value.trim();
			const a = (lists.get(idOf(o)) || {}).a;
			if (!o.known || !a || !a.more || q.length < 2 || keep.for === q) {
				return;
			}
			const more = await o.known(o.level, q, false).catch(() => null);
			if (more && inp.value.trim() === q) {
				keep.for = q;
				keep.of = more;
				if (box.isConnected) {
					show();
				}
			}
		};
		inp.addEventListener('input', () => {
			keep.q = inp.value;
			gone = null;
			show();
			clearTimeout(timer);
			timer = setTimeout(ask, 180);
		});
		inp.addEventListener('keydown', async (e) => {
			if (e.isComposing) {
				return;
			}
			if (e.key === 'Enter') {
				e.preventDefault();
				const q = inp.value.trim();
				if (q && o.known) {   // typed faster than the list came
					clearTimeout(timer);
					const l = lists.get(idOf(o)) || {};
					if (!l.a && l.asking) {
						await l.asking.catch(() => {});
					}
					await ask();
					show();
					if (inp.value.trim() !== q) {
						return;
					}
				}
				if (rows[mark]) {
					take(rows[mark].v);
				}
			} else if (e.key === 'Escape' && (o.close || inp.value)) {
				e.preventDefault();
				e.stopPropagation();   // the field shuts, not the page around it
				keep.q = inp.value = '';
				if (o.close) {
					inp.blur();   // nothing typed is left: the page may be drawn anew
					o.close();
				} else {
					show();
				}
			} else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
				e.preventDefault();
				mark = e.key === 'ArrowDown' ? (mark + 1) % rows.length : (Math.max(mark, 0) + rows.length - 1) % rows.length;
				gone = rows[mark].v;
				lit();
				rows[mark].b.scrollIntoView({ block: 'nearest' });
			}
		});
		box.append(inp, said, list, note);
		show();
		setTimeout(load, 0);   // the box is in the page by then
		return box;
	};
	/** A name shown somewhere that has aliases says so, and which they are in the tip (rule 3). None: as it is. */
	window.FundusNames.said = (text, tip, name, also, tr) => {
		if (also && also.length) {
			text.textContent = tr('{name} and aliases', { name });
			tip.title = tr('Aliases: {names}', { names: also.join(' · ') });
		}
	};
	window.FundusNames.forget = () => lists.forEach((l) => { l.again = true; });
})();
