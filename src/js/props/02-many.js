//@@ props.js – the properties of several entries, filing several (1.3.5.13)
/**
 * The dialogs of a selection (js/app/15-select.js), in the look of the properties dialog (.fx-pd) and with its parts – one door:
 * FundusTagSuggest, FundusBinderPick, FundusDocType.
 *   FundusPropsMany({ tr, request, host, yesClass, ids, folders, n, file, done })
 *     ids      files and mails (an album: its songs); folders: paths, they stand for the files in them, all levels
 *     n        how many cards were chosen (for the words)
 *     file     true: only the filing ("File away"), else all properties
 *     done(changed)  after it was written: { doctype?, … } – the list looks anew
 *
 * THE RULES (Jo, 1.3.5.13) – test: tests/ui/select_props.js
 *  1. Where the entries differ it says so, and nothing is changed that was not touched. A field stands for "touched" when its value
 *     is another than at the beginning – put back, it is untouched again.
 *  2. Nothing is written before "Apply to 12" – unlike the dialog of one entry, where every change goes at once: here one slip would
 *     be one in twelve documents.
 *  3. A tag some have: dashed, with their number. A tap gives it to all, the next takes it from all, the third is as before.
 *  4. Files of chosen folders count too; how many it are in the end stands in the title and on the button.
 *  5. The number that was shown is what is changed: the entries come from the first answer, a file added meanwhile is not among them.
 */
(function () {
	'use strict';
	window.FundusPropsMany = function (o) {
		const tr = o.tr;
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
		const num = (n) => Number(n).toLocaleString();
		const dlg = el('div', 'fx-pd fx-pm fx-pd-wait');
		const panel = el('div', 'fx-pd-panel');
		panel.setAttribute('role', 'dialog');
		panel.setAttribute('aria-modal', 'true');
		const head = el('div', 'fx-pd-head');
		const title = el('h3', 'fx-pd-title', o.file ? tr('File away') : tr('Properties'));
		const x = el('button', 'fx-pd-x', '×');
		x.type = 'button';
		x.setAttribute('aria-label', tr('Close'));
		head.append(title, x);
		const name = el('div', 'fx-pd-name', tr('Loading …'));
		const fields = el('div', 'fx-pd-fields');
		const foot = el('div', 'fx-pd-foot');
		const status = el('div', 'fx-props-status');
		status.setAttribute('aria-live', 'polite');
		const cancel = el('button', 'fx-pd-no', tr('Cancel'));
		const go = el('button', 'fx-pd-done ' + (o.yesClass || ''), tr('Apply'));
		cancel.type = go.type = 'button';
		go.disabled = true;
		foot.append(status, cancel, go);
		panel.append(head, name, fields, foot);
		dlg.appendChild(panel);
		const say = (t, err) => {
			status.textContent = t || '';
			status.classList.toggle('fx-props-err', !!err);
			status.classList.toggle('fx-props-busy', /…$/.test(t || ''));
		};
		let busy = false;
		let c = null;   // what the server said: what they have in common
		const close = () => {
			if (busy) {
				return;
			}
			dlg.remove();
			document.removeEventListener('keydown', onKey, true);
		};
		const onKey = (e) => {
			if (e.key === 'Escape' && !panel.querySelector('.fx-col-list:not([hidden]), .fx-props-sug:not([hidden])')) {
				e.preventDefault();
				e.stopPropagation();
				close();
			}
		};
		// above the on-screen keyboard: js/ask.js, 04-seen.js
		x.addEventListener('click', close);
		cancel.addEventListener('click', close);
		dlg.addEventListener('click', (e) => e.target === dlg && close());

		// ---------------------------------------------------------------- the fields
		const row = (label, ctl, cls) => {
			const r = el('div', 'fx-props-row fx-pd-row' + (cls ? ' ' + cls : ''));
			const b = el('div', 'fx-pd-ctl');
			b.appendChild(ctl);
			r.append(el('span', 'fx-props-k', label), b);
			fields.appendChild(r);
			return r;
		};
		const MIXED = '\u0000';
		const pick = window.FundusBinderPick({ tr, onChange: () => paint() });
		const tags = new Map();   // lower case → { tag, n, want: undefined as before | true all | false none }
		let type = null;
		let priv = null;
		const text = {};
		let future = null;
		let add = null;

		function choice(list, value) {
			const s = el('select', 'fx-pd-select');
			(value === null ? [{ id: MIXED, label: tr('Different – stays as it is') }] : []).concat(list).forEach((e) => {
				const op = el('option', '', e.label);
				op.value = e.id;
				s.appendChild(op);
			});
			s.value = value === null ? MIXED : value;
			s.fxWas = s.value;
			s.addEventListener('change', paint);
			return s;
		}
		function build() {
			const n = c.n;
			const T = window.FundusDocType;
			if (!o.file) {
				// tags at the top, as in the dialog of one entry
				const box = el('div', 'fx-props-tagbox');
				const inp = el('input', 'fx-props-input');
				inp.type = 'text';
				inp.placeholder = tr('Add a tag …');
				inp.setAttribute('aria-label', tr('Add a tag …'));
				inp.autocomplete = 'off';
				inp.enterKeyHint = 'done';
				const sug = el('div', 'fx-props-sug');
				sug.setAttribute('role', 'listbox');
				sug.hidden = true;
				const chips = el('div', 'fx-props-chips');
				box.append(inp, sug, chips);
				const r = el('div', 'fx-props-row fx-pd-row');
				r.append(el('span', 'fx-props-k', tr('Tags')), box);
				fields.appendChild(r);
				c.tags.forEach((t) => tags.set(t.tag.toLowerCase(), { tag: t.tag, n: t.n }));
				const draw = () => {
					chips.textContent = '';
					[...tags.values()].forEach((t) => {
						const all = t.want === undefined ? t.n >= n : t.want;
						const b = el('button', 'fx-props-chip fx-pm-tag' + (t.want === false ? ' fx-pm-off' : all ? ' fx-pm-all' : ' fx-pm-some'));
						b.type = 'button';
						b.append(el('span', '', t.tag), el('small', '', t.want === false ? tr('taken away') : all ? tr('all') : num(t.n)));
						b.title = t.want === false ? tr('Taken away from all – tap: as before') : all ? tr('All have it – tap: take it away') : tr('{n} of {m} have it – tap: give it to all', { n: num(t.n), m: num(n) });
						b.addEventListener('click', () => {
							// rule 3; one that all have: away and back; a new one: away means gone
							if (!t.n) {
								tags.delete(t.tag.toLowerCase());
							} else if (t.n >= n) {
								t.want = t.want === false ? undefined : false;
							} else {
								t.want = t.want === undefined ? true : t.want ? false : undefined;
							}
							draw();
							paint();
						});
						chips.appendChild(b);
					});
					chips.hidden = !tags.size;
				};
				const put = (txt) => {
					String(txt || '').split(',').map((t) => t.replace(/["']/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean).forEach((t) => {
						const k = t.toLowerCase();
						const was = tags.get(k);
						tags.delete(k);
						// to the front: seen at once
						const rest = [...tags];
						tags.clear();
						tags.set(k, was ? Object.assign(was, { want: was.n >= n ? undefined : true }) : { tag: t, n: 0, want: true });
						rest.forEach(([a, b]) => tags.set(a, b));
					});
					inp.value = '';
					sugs.hide();
					draw();
					paint();
				};
				add = () => inp.value.trim() && put(inp.value);   // typed and not finished with Enter: counts all the same
				inp.addEventListener('input', (e) => {
					if (inp.value.includes(',')) {
						e.stopImmediatePropagation();
						put(inp.value);
					}
					paint();
				});
				const sugs = window.FundusTagSuggest({ input: inp, box: sug, tr, fresh: true, word: () => inp.value.trim(), have: () => [...tags.values()].filter((t) => t.want || t.n >= n).map((t) => t.tag), pick: put });
				inp.addEventListener('keydown', (e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						put(inp.value);
					}
				});
				draw();
				type = choice([{ id: '', label: tr('– none –') }].concat(c.types.map((e) => ({ id: e.id, label: e.name || (T ? T.label(e.id, tr) : '') || e.id })).sort((a, b) => a.label.localeCompare(b.label))), c.doctype);
				type.setAttribute('aria-label', tr('Type'));
				row(tr('Type'), type);
			}
			// the filing: where they stand, and the binder and tab to choose
			const places = el('div', 'fx-pd-places');
			c.places.slice(0, 6).forEach((p) => {
				const s = el('span', 'fx-props-chip fx-pd-place');
				s.append(el('span', '', p.path), el('small', '', p.n >= n ? tr('all') : num(p.n)));
				places.appendChild(s);
			});
			if (c.places.length > 6) {
				places.appendChild(el('span', 'fx-pd-none', tr('and {n} more', { n: num(c.places.length - 6) })));
			}
			if (c.unfiled) {
				places.appendChild(el('span', 'fx-pd-none', c.unfiled >= n ? tr('Not filed yet – in the inbox') : tr('{n} not filed yet', { n: num(c.unfiled) })));
			}
			const pr = el('div', 'fx-props-row fx-pd-row fx-pd-binders');
			pr.append(el('span', 'fx-props-k', tr('Filing')), places);
			pick.setData(c);
			const mode = el('div', 'fx-file-mode');
			const nm = 'fx-pm-' + Math.random().toString(36).slice(2, 8);
			const radio = (t, on) => {
				const l = el('label', 'fx-file-check');
				const r = el('input');
				r.type = 'radio';
				r.name = nm;
				r.checked = on;
				l.append(r, document.createTextNode(' ' + t));
				mode.appendChild(l);
				return r;
			};
			radio(tr('Into the new place'), true);
			const more = radio(tr('In addition'), false);
			mode.hidden = !c.places.length;
			pick.fxMove = () => !more.checked;
			const box = el('div', 'fx-pd-bpick');
			box.append(pick.node, mode);
			if (o.folders.length === 1 && !o.ids.length) {
				const l = el('label', 'fx-file-check fx-file-future');
				future = el('input');
				future.type = 'checkbox';
				l.append(future, document.createTextNode(' ' + tr('Documents to come in this folder (and its subfolders) too')));
				box.appendChild(l);
			}
			if (window.FundusFiling.on()) {
				fields.append(pr, box);
			}
			if (!o.file) {
				const list = el('datalist');
				list.id = nm + '-s';
				c.senders.slice(0, 300).forEach((s) => {
					const op = el('option');
					op.value = s;
					list.appendChild(op);
				});
				['sender', 'subject'].forEach((k) => {
					const i = el('input', 'fx-props-input fx-pd-input');
					i.type = 'text';
					i.autocomplete = 'off';
					i.value = c[k] || '';
					i.fxWas = i.value;
					i.placeholder = c[k] === null ? tr('Different – stays as it is') : k === 'subject' ? tr('Recognised from the document') : '';
					i.setAttribute('aria-label', k === 'sender' ? tr('Sender') : tr('Subject'));
					if (k === 'sender') {
						i.setAttribute('list', list.id);
					}
					i.addEventListener('input', paint);
					text[k] = i;
					if (k === 'subject' || c.mails < n) {   // only mails: their sender is their address
						row(k === 'sender' ? tr('Sender') : tr('Subject'), i);
					}
				});
				fields.appendChild(list);
				if (c.private.on && c.mails < n) {
					priv = choice([{ id: '1', label: tr('Private – only while the private area is unlocked') }, { id: '0', label: tr('Not private') }],
						c.private.n === 0 ? '0' : c.private.n >= n - c.mails ? '1' : null);
					priv.setAttribute('aria-label', tr('Private'));
					row(tr('Private'), priv);
				}
			}
		}
		/** What was touched (rule 1). */
		function changes() {
			const out = {};
			if (type && type.value !== type.fxWas) {
				out.doctype = type.value;
			}
			Object.keys(text).forEach((k) => {
				const v = text[k].value.trim();
				if (v !== text[k].fxWas.trim()) {
					out[k] = v;
				}
			});
			const on = [...tags.values()].filter((t) => t.want === true).map((t) => t.tag);
			const off = [...tags.values()].filter((t) => t.want === false).map((t) => t.tag);
			if (on.length) {
				out.tagsAdd = on;
			}
			if (off.length) {
				out.tagsDel = off;
			}
			if (priv && priv.value !== priv.fxWas) {
				out.private = priv.value === '1';
			}
			return out;
		}
		const place = () => {
			const v = pick.value();
			return v.ok ? v : null;
		};
		function paint() {
			if (!c || busy) {
				return;
			}
			const typed = panel.querySelector('.fx-props-tagbox input');
			go.disabled = !place() && !Object.keys(changes()).length && !(typed && typed.value.trim());
		}

		// ---------------------------------------------------------------- writing
		async function write() {
			if (add) {
				add();
			}
			const change = changes();
			const at = place();
			if (!at && !Object.keys(change).length) {
				return;
			}
			busy = true;
			go.disabled = cancel.disabled = true;
			fields.inert = true;
			say(tr('Saving …'));
			const bad = new Map();
			let filed = null;
			try {
				if (at) {
					const body = { binder: at.binder, binderName: at.binderName, tab: at.tab, move: pick.fxMove() };
					if (future && future.checked) {
						Object.assign(body, { folder: o.folders[0], sub: true, future: true });
					} else {
						body.ids = c.ids;
					}
					const r = await o.request('POST', '/api/binders/file', body);
					filed = { id: r.node, path: r.path, move: body.move };
				}
				let left = Object.keys(change).length ? c.ids.slice() : [];
				while (left.length) {
					const r = await o.request('POST', '/api/bulk/change', { ids: left.slice(0, 2000), change });
					const seen = new Set(r.done.concat(r.failed.map((f) => f.id)));
					r.failed.forEach((f) => bad.set(f.id, f.why));
					if (!seen.size) {
						throw new Error(tr('That did not work. Please try again.'));
					}
					left = left.filter((i) => !seen.has(i));
					if (left.length) {
						say(tr('Saving {n} of {m} …', { n: num(c.ids.length - left.length), m: num(c.ids.length) }));
					}
				}
				busy = false;
				close();
				if (at && window.FundusFiling) {
					window.FundusFiling.changed();
				}
				o.done({ change, filed, n: c.ids.length - bad.size, failed: bad.size, why: bad.size ? [...bad.values()][0] : '' });
				if (change.tagsAdd && window.FundusTags) {
					window.FundusTags.used(change.tagsAdd);
				}
			} catch (e) {
				busy = false;
				go.disabled = cancel.disabled = false;
				fields.inert = false;
				say(e.message, true);   // what is written already stays; "Apply" again does the rest
			}
		}
		go.addEventListener('click', write);

		(o.host ? o.host() : document.body).appendChild(dlg);
		document.addEventListener('keydown', onKey, true);
		o.request('POST', '/api/bulk/common', { ids: o.ids, folders: o.folders }).then((r) => {
			c = r;
			dlg.classList.remove('fx-pd-wait');
			if (!c.n) {
				name.textContent = tr('Nothing to change here: the folder holds no files, or they belong to someone else.');
				return;
			}
			const less = o.ids.length - c.n;
			name.textContent = (c.n === 1 ? tr('1 entry') : tr('{n} entries', { n: num(c.n) })) + (o.folders.length ? ' · ' + tr('with the files in the chosen folders, all levels') : '')
				+ (!o.folders.length && less > 0 ? ' · ' + (less === 1 ? tr('1 more cannot be changed here') : tr('{n} more cannot be changed here', { n: num(less) })) : '');
			go.textContent = o.file ? (c.n === 1 ? tr('File it') : tr('File {n}', { n: num(c.n) })) : c.n === 1 ? tr('Apply') : tr('Apply to {n}', { n: num(c.n) });
			build();
			paint();
		}, (e) => {
			dlg.classList.remove('fx-pd-wait');
			name.textContent = '';
			say(/too many/.test(e.message) ? tr('These are more than {n} files. Please choose fewer folders.', { n: num(20000) }) : e.message, true);
		});
		return { close };
	};
})();
