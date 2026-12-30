//@@ ask.js – the one field for a name: the known ones shown at once, typing only narrows them (1.3.6.39)
/*
 * A NAME IS ENTERED HERE AND NOWHERE ELSE (Jo: "a name must be enterable at a level that consumes a name … and nowhere else"; "I see no way here to choose
 * names that are known already"). Used by the lines of the rules (js/binders 01-lines.js), at a level and for a new level (05-order.js). The server's list
 * and its rules: BinderLines::namesFor(); the kinds of levels: Slots, KINDS.
 *
 *   FundusNames(o) → the element
 *     o.tr
 *     o.known(typed) → Promise({ names: [{ v, n }], more, pending }); none: nobody's papers are known (the administrator's template), only typing
 *     o.pick(name)   chosen or entered anew
 *     o.have         names not to be offered again
 *     o.keep         an object that lives longer than the drawing: what is typed, what was answered
 *     o.close()      Esc; none: Esc only empties the field
 *     o.free         a remark for what else may be typed ("@address")
 *
 * RULES
 *  1. The list stands there before anything is typed, the most frequent first, each with how many documents it has.
 *  2. Any part of the name, in any order: "Sample, Max", "Max Sample" and "max sam" find the same. A comma belongs to the name and divides nothing.
 *  3. The marked row is what Enter takes: the name typed out, else the first one found; none before something is typed. What nobody knows is a row of its own: 'Enter "…" anew'.
 *  4. Leaving the field does nothing: what is typed stays, the list stays. A finger on a phone goes from the field to the list.
 * Test: tests/ui/names_field.js
 */
(function () {
	'use strict';
	if (window.FundusNames) {
		return;
	}
	const { el } = window.FundusOrder;
	/** A name as it is compared: its words, whatever stands between them and in whatever order. */
	const same = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');

	window.FundusNames = function (o) {
		const tr = o.tr;
		const keep = o.keep || {};
		const have = (o.have || []).map(same);
		window.FundusOrder.dress();
		const box = el('div', 'fx-names');
		const inp = el('input', 'fx-pd-input fx-ord-field');
		inp.type = 'text';
		inp.spellcheck = false;
		inp.autocapitalize = 'words';
		inp.autocomplete = 'off';
		inp.placeholder = o.known ? tr('Search or enter a name') : tr('Enter a name');
		inp.value = keep.q || '';
		inp.setAttribute('aria-label', inp.placeholder);
		inp.setAttribute('role', 'combobox');
		inp.setAttribute('aria-expanded', 'true');
		const list = el('div', 'fx-names-list');
		list.setAttribute('role', 'listbox');
		const note = el('div', 'fx-ord-what');
		note.setAttribute('aria-live', 'polite');
		let rows = [];
		let mark = 0;
		let timer = 0;
		const take = (v) => {
			clearTimeout(timer);
			keep.q = inp.value = '';
			inp.blur();   // nothing typed is left: the page may be drawn anew
			o.pick(v);
		};
		const lit = () => rows.forEach((r, i) => {
			r.b.classList.toggle('fx-on', i === mark);
			r.b.setAttribute('aria-selected', String(i === mark));
		});
		const show = () => {
			const q = inp.value.trim();
			const a = keep.of || {};
			const fresh = keep.for === q;
			const found = (fresh ? a.names || [] : []).filter((x) => !have.includes(same(x.v)));
			list.textContent = '';
			rows = found.map((x) => ({ v: x.v, n: x.n }));
			const exact = rows.findIndex((r) => same(r.v) === same(q));
			if (q && exact < 0 && (fresh || !o.known) && !have.includes(same(q))) {
				rows.push({ v: q, anew: true });
			}
			mark = exact >= 0 ? exact : q ? 0 : -1;
			rows.forEach((r) => {
				r.b = el('button', 'fx-names-row');
				r.b.type = 'button';
				r.b.setAttribute('role', 'option');
				r.b.append(el('span', '', r.anew ? (o.known ? tr('Enter “{name}” anew', { name: r.v }) : tr('Take “{name}”', { name: r.v })) : r.v));
				if (r.n) {
					r.b.append(el('span', 'fx-ord-n', Number(r.n).toLocaleString()));
				}
				r.b.addEventListener('click', () => take(r.v));
				list.appendChild(r.b);
			});
			lit();
			note.textContent = o.known && !fresh ? tr('Loading …') : [a.failed || '', a.pending ? tr('Fundus is still working out senders and recipients: names may be missing here.') : '',
				a.more > 0 ? tr('{n} more – type to find them', { n: Number(a.more).toLocaleString() }) : '', o.known && !q && !rows.length && !a.failed ? tr('No names known yet.') : '', o.free || ''].filter(Boolean).join(' ');
			note.hidden = !note.textContent;
		};
		const ask = async () => {
			const q = inp.value.trim();
			if (!o.known || (keep.for === q && !(keep.of || {}).failed)) {
				show();
				return;
			}
			const mine = keep.ask = (keep.ask || 0) + 1;
			const a = await o.known(q).catch((e) => ({ names: [], failed: e.message || tr('This did not work.') }));
			if (mine === keep.ask) {
				keep.for = q;
				keep.of = a;
				if (box.isConnected) {
					show();
				}
			}
		};
		inp.addEventListener('input', () => {
			keep.q = inp.value;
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
				if (q && o.known && keep.for !== q) {   // typed faster than the server answers
					clearTimeout(timer);
					await ask();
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
					ask();
				}
			} else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
				e.preventDefault();
				mark = e.key === 'ArrowDown' ? (mark + 1) % rows.length : (Math.max(mark, 0) + rows.length - 1) % rows.length;
				lit();
				rows[mark].b.scrollIntoView({ block: 'nearest' });
			}
		});
		box.append(inp, list, note);
		show();
		ask();
		return box;
	};
})();
