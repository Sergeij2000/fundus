//@@ props.js – choosing a filing binder and a tab; filing a folder's documents; the learned rule (1.2.7.3)
/**
 * Filing by hand (1.2.7.3, Jo: "as with Collect: a list of binders with the ones used lately, below it the tabs of
 * the binder, both able to make a new one and with a button to look through all"):
 *
 *   FundusBinderPick({tr})   two fields – "Filing binder", "Tab" – each with its list (used lately first, then all;
 *                            typing narrows; a new name: "New …"), and the button at the right showing the whole tree.
 *                            .node, .setData({nodes, recent}), .value() → {binder, binderName, tab, ok}, .focus()
 *   FundusLearn(o)           the question after filing by hand: "From now on file everything from … here?" –
 *                            yes / no / never for this tab (POST /api/binders/learn)
 *   FundusFile(o)            the kind "Ordner einordnen" of the collect dialog (1.2.7.58): the documents of a folder
 *                            (with its subfolders or not) into a binder and tab; in addition or moved; the folder
 *                            as a rule for the documents to come.
 *
 * The look is that of the collect dialog's folder field (.fx-col-mfield, .fx-col-list, .fx-hist-row) and of the
 * properties dialog (.fx-pd) – one door.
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
	const low = (s) => String(s || '').trim().toLowerCase();
	const SEP = ' › ';
	const FOLDER_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
	const TREE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6M8 12h6M8 19h6M6 5v14M6 12h2M6 19h2"/><path d="M17 12h3M17 19h3M14 5h6"/></svg>';

	window.FundusBinderPick = function (o) {
		const tr = o.tr;
		const st = { nodes: [], recent: [], binderId: 0 };
		const node = el('div', 'fx-bp');

		/** One field with its list: items() → [{label, value, isNew, depth}], pick(item). */
		function field(label, placeholder, items, pick, browseItems) {
			// the rows as the dialog around them has them: the properties dialog's, or the collect dialog's (o.inCollect)
			const row = el('div', o.inCollect ? 'fx-col-mrow fx-bp-row' : 'fx-props-row fx-pd-row fx-bp-row');
			const box = el('div', 'fx-col-mbox');
			const f = el('div', 'fx-col-mfield fx-col-haspick');
			const inp = el('input', 'fx-col-input fx-col-minput');
			inp.type = 'text';
			inp.autocomplete = 'off';
			inp.spellcheck = false;
			inp.setAttribute('autocapitalize', 'off');
			inp.placeholder = placeholder;
			inp.setAttribute('aria-label', label);
			const list = el('div', 'fx-col-list');
			list.hidden = true;
			list.setAttribute('role', 'listbox');
			list.addEventListener('mousedown', (e) => e.preventDefault());
			const btn = el('button', 'fx-col-mpick');
			btn.type = 'button';
			btn.title = tr('Show all');
			btn.setAttribute('aria-label', tr('Show all'));
			btn.innerHTML = TREE_SVG;
			btn.addEventListener('mousedown', (e) => e.preventDefault());
			f.append(inp, btn);
			box.append(f, list);
			row.append(el(o.inCollect ? 'label' : 'span', o.inCollect ? 'fx-col-label' : 'fx-props-k', label), box);
			const s = { typed: false, all: false, active: -1 };
			const render = () => {
				const its = s.all ? browseItems() : items(s.typed ? inp.value : '');
				list.textContent = '';
				s.its = its;
				if (!its.length) {
					list.hidden = true;
					return;
				}
				its.forEach((it, i) => {
					const r = el('div', 'fx-hist-row' + (it.isNew ? ' fx-col-new' : '') + (i === s.active ? ' fx-hist-on' : '') + (it.head ? ' fx-bp-head' : ''));
					r.setAttribute('role', 'option');
					if (it.head) {
						r.appendChild(el('span', 'fx-bp-headtext', it.label));
						list.appendChild(r);
						return;
					}
					const b = el('button', 'fx-hist-q', it.label);
					b.type = 'button';
					if (it.depth > 1) {
						b.style.paddingLeft = (10 + 16 * (it.depth - 1)) + 'px';
					}
					b.addEventListener('click', () => {
						close();
						pick(it);
					});
					r.appendChild(b);
					list.appendChild(r);
				});
				list.hidden = false;
			};
			const open = (all) => {
				s.all = !!all;
				s.active = -1;
				render();
			};
			const close = () => {
				list.hidden = true;
				s.all = false;
			};
			inp.addEventListener('focus', () => open(false));
			if (window.FundusOpenOnTap) {
				window.FundusOpenOnTap(inp, () => open(false));
			}
			inp.addEventListener('input', () => {
				s.typed = true;
				open(false);
				if (o.onChange) {
					o.onChange();
				}
			});
			inp.addEventListener('blur', () => setTimeout(() => {
				close();
				if (document.activeElement !== inp) {
					s.typed = false;
				}
			}, 150));
			inp.addEventListener('keydown', (e) => {
				const pickable = (s.its || []).map((it, i) => (it.head ? -1 : i)).filter((i) => i >= 0);
				if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
					e.preventDefault();
					if (list.hidden) {
						open(false);
						return;
					}
					const at = pickable.indexOf(s.active);
					const next = e.key === 'ArrowDown' ? pickable[Math.min(pickable.length - 1, at + 1)] : (at <= 0 ? -1 : pickable[at - 1]);
					s.active = next === undefined ? -1 : next;
					render();
				} else if (e.key === 'Enter') {
					e.preventDefault();
					const it = s.active >= 0 ? s.its[s.active] : null;
					close();
					if (it) {
						pick(it);
					}
				} else if (e.key === 'Escape' && !list.hidden) {
					e.preventDefault();
					e.stopPropagation();
					close();
				}
			});
			btn.addEventListener('click', () => {
				if (!list.hidden && s.all) {
					close();
				} else {
					inp.focus({ preventScroll: true });
					open(true);
				}
			});
			return { row, inp, close };
		}

		const byId = () => {
			const m = new Map();
			st.nodes.forEach((n) => m.set(n.id, n));
			return m;
		};
		const topOf = (n, m) => {
			let x = n;
			for (let g = 0; x && x.parent && g < 6; g++) {
				x = m.get(x.parent);
			}
			return x;
		};
		const rel = (n, top) => n.path.slice(top.path.length + SEP.length);

		/** The binders: used lately first, then the others A–Z; a typed new name first. */
		function binderItems(typed) {
			const m = byId();
			const tops = st.nodes.filter((n) => n.depth === 1);
			const recent = [];
			st.recent.forEach((id) => {
				const n = m.get(id);
				const t = n && topOf(n, m);
				if (t && !recent.includes(t)) {
					recent.push(t);
				}
			});
			const t = low(typed);
			const match = (n) => !t || low(n.name).includes(t);
			const out = [];
			if (t && !tops.some((n) => low(n.name) === t)) {
				out.push({ label: tr('New filing binder “{name}”', { name: typed.trim() }), value: typed.trim(), isNew: true });
			}
			const rec = recent.filter(match);
			const rest = tops.filter((n) => !recent.includes(n) && match(n));
			if (rec.length && rest.length && !t) {
				out.push({ head: true, label: tr('Used lately') });
			}
			rec.forEach((n) => out.push({ label: n.name, value: n.name, id: n.id }));
			if (rec.length && rest.length && !t) {
				out.push({ head: true, label: tr('All') });
			}
			rest.forEach((n) => out.push({ label: n.name, value: n.name, id: n.id }));
			return out;
		}
		/** The whole tree: a tap on a tab takes its binder too. */
		function treeItems() {
			return st.nodes.map((n) => ({ label: n.name, depth: n.depth, id: n.id, node: n }));
		}
		/** The tabs of the chosen binder: used lately first, then all in the order of the tree. */
		function tabItems(typed) {
			const m = byId();
			const top = currentTop();
			const tabs = top ? st.nodes.filter((n) => n.depth > 1 && topOf(n, m) === top) : [];
			const t = low(typed);
			const match = (n) => !t || low(rel(n, top)).includes(t);
			const out = [];
			if (t && !tabs.some((n) => low(rel(n, top)) === low(typed.replace(/\s*(›|>|\/)\s*/g, SEP)))) {
				out.push({ label: tr('New tab “{name}”', { name: typed.trim() }), value: typed.trim(), isNew: true });
			}
			const rec = st.recent.map((id) => m.get(id)).filter((n) => n && tabs.includes(n) && match(n));
			if (rec.length && !t) {
				out.push({ head: true, label: tr('Used lately') });
				rec.forEach((n) => out.push({ label: rel(n, top), value: rel(n, top), id: n.id }));
				out.push({ head: true, label: tr('All') });
			}
			tabs.filter(match).forEach((n) => out.push({ label: t ? rel(n, top) : n.name, depth: t ? 1 : n.depth - 1, value: rel(n, top), id: n.id }));
			return out;
		}
		function tabTree() {
			return tabItems('').filter((it) => !it.head && it.depth !== undefined);
		}
		function currentTop() {
			const v = low(bField.inp.value);
			return st.nodes.find((n) => n.depth === 1 && low(n.name) === v) || null;
		}

		const bField = field(tr('Filing binder'), tr('Choose or type a new name'), binderItems, (it) => {
			if (it.node) {
				setNode(it.node.id);
			} else {
				bField.inp.value = it.value;
				if (low(it.value) !== low(st.lastBinder)) {
					tField.inp.value = '';
				}
				st.lastBinder = it.value;
				tField.inp.focus({ preventScroll: true });
			}
			if (o.onChange) {
				o.onChange();
			}
		}, treeItems);
		const tField = field(tr('Tab'), tr('empty: into the binder itself'), tabItems, (it) => {
			tField.inp.value = it.value;
			if (o.onChange) {
				o.onChange();
			}
		}, tabTree);
		node.append(bField.row, tField.row);

		/** Shows a node in the fields: its binder above, the way below it in the tab field. */
		function setNode(id) {
			const m = byId();
			const n = m.get(id);
			if (!n) {
				return;
			}
			const top = topOf(n, m);
			bField.inp.value = top.name;
			tField.inp.value = n === top ? '' : rel(n, top);
			st.lastBinder = top.name;
		}

		return {
			node,
			setData(d) {
				st.nodes = (d && d.nodes) || [];
				st.recent = (d && d.recent) || [];
			},
			value() {
				const name = bField.inp.value.trim();
				const top = currentTop();
				const tab = tField.inp.value.trim();
				return { binder: top ? top.id : 0, binderName: top ? top.name : name, tab, ok: name !== '' };
			},
			set: setNode,
			/** Preset: the binder used last (the tab empty). */
			preset() {
				const m = byId();
				const n = st.recent.map((id) => m.get(id)).find(Boolean);
				if (n && !bField.inp.value) {
					bField.inp.value = topOf(n, m).name;
					st.lastBinder = bField.inp.value;
				}
			},
			clear() {
				bField.inp.value = '';
				tField.inp.value = '';
			},
			focus() {
				bField.inp.focus();
			},
			close() {
				bField.close();
				tField.close();
			},
		};
	};

	/**
	 * The learned rule as a question in a box (the look of "the other documents of this sender too?"):
	 * o.tr, o.request, o.learn (the server's proposal), o.box (where it goes), o.done(answer).
	 */
	window.FundusLearn = function (o) {
		const tr = o.tr;
		const L = o.learn;
		const box = o.box;
		box.textContent = '';
		const what = L.kind === 'senders' ? (L.value.includes('@') ? tr('from {v}', { v: L.value }) : tr('from “{v}”', { v: L.value }))
			: L.kind === 'folders' ? tr('from the folder {v}', { v: L.value }) : tr('with “{v}”', { v: L.value });
		const q = tr('From now on file everything {what} in “{path}”?', { what, path: L.path })
			+ (L.more > 0 ? ' ' + (L.more === 1 ? tr('That brings 1 more document there now.') : tr('That brings {n} more documents there now.', { n: L.more })) : '');
		box.appendChild(el('span', 'fx-pd-q', q));
		const send = async (answer) => {
			box.querySelectorAll('button').forEach((b) => {
				b.disabled = true;
			});
			try {
				await o.request('POST', '/api/binders/learn', { node: L.node, answer, kind: L.kind, value: L.value, types: L.types || [], key: L.key });
				if (window.FundusFiling) {
					window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
				}
				box.textContent = '';
				box.appendChild(el('span', 'fx-pd-q', answer === 'yes' ? '✓ ' + tr('Rule added – you find it in the filing binders’ settings.') : '✓ ' + tr('Not asked again.')));
				setTimeout(() => {
					box.hidden = true;
				}, 2500);
				if (o.done) {
					o.done(answer);
				}
			} catch (e) {
				box.appendChild(el('span', 'fx-pd-q fx-props-err', e.message));
			}
		};
		[['yes', 'fx-pd-yes ' + (o.yesClass || ''), tr('Yes')], ['no', 'fx-pd-no', tr('No')], ['never', 'fx-pd-no', tr('Never for this tab')]].forEach(([a, cls, label]) => {
			const b = el('button', cls, label);
			b.type = 'button';
			b.addEventListener('click', () => send(a));
			box.appendChild(b);
		});
		box.hidden = false;
	};

	/**
	 * "File …": the documents of a folder into a binder and tab (1.2.7.3) – since 1.2.7.58 a kind of the collect dialog
	 * ("Ordner einordnen", Jo: everything that brings something into Fundus behind the "+"), no dialog of its own.
	 * o: tr, request, pickFolder(start), yesClass, show(query) – shows the binder's documents in the list.
	 * → { node, open(folder, target) – target: a binder or tab id to preset, run() – files; false when something is
	 *     missing (said in the status) }
	 */
	window.FundusFile = function (o) {
		const tr = o.tr;
		const node = el('div', 'fx-file');
		const intro = el('p', 'fx-col-hint', tr('The documents of a folder into a filing binder – nothing is moved, the files stay where they are.'));

		// the folder in Nextcloud: the same field as the collect dialog's folder
		const fRow = el('div', 'fx-col-mrow');
		const fBox = el('div', 'fx-col-mbox');
		const fField = el('div', 'fx-col-mfield' + (o.pickFolder ? ' fx-col-haspick' : ''));
		const fInp = el('input', 'fx-col-input fx-col-minput');
		fInp.type = 'text';
		fInp.autocomplete = 'off';
		fInp.spellcheck = false;
		fInp.setAttribute('autocapitalize', 'off');
		fInp.placeholder = tr('e.g. /Documents/Car');
		fInp.setAttribute('aria-label', tr('Folder in Nextcloud'));
		fField.appendChild(fInp);
		if (o.pickFolder) {
			const pb = el('button', 'fx-col-mpick');
			pb.type = 'button';
			pb.title = tr('Choose folder …');
			pb.setAttribute('aria-label', tr('Choose folder …'));
			pb.innerHTML = FOLDER_SVG;
			pb.addEventListener('click', async () => {
				let p = null;
				try {
					p = await o.pickFolder(fInp.value.trim());
				} catch (e) {
					p = null;
				}
				if (typeof p === 'string') {
					fInp.value = p === '' ? '/' : p;
					preview();
				}
			});
			fField.appendChild(pb);
		}
		fBox.appendChild(fField);
		fRow.append(el('span', 'fx-col-label', tr('Folder in Nextcloud')), fBox);
		const check = (label, on) => {
			const l = el('label', 'fx-file-check');
			const c = el('input');
			c.type = 'checkbox';
			c.checked = on;
			l.append(c, document.createTextNode(' ' + label));
			return [l, c];
		};
		const [subL, subC] = check(tr('Subfolders too'), true);
		const pre = el('div', 'fx-file-preview');
		const sub = el('div', 'fx-file-sub');
		sub.append(subL, pre);

		const pick = window.FundusBinderPick({ tr, inCollect: true, onChange: () => {} });
		// documents filed already: in addition (they stay where they are, too) or moved
		const modeRow = el('div', 'fx-file-mode');
		const radio = (val, label, on) => {
			const l = el('label', 'fx-file-check');
			const r = el('input');
			r.type = 'radio';
			r.name = 'fx-file-mode';
			r.value = val;
			r.checked = on;
			l.append(r, document.createTextNode(' ' + label));
			modeRow.appendChild(l);
			return r;
		};
		// the default (Jo, 1.2.7.3): filed documents go to the new place; in addition is the other choice
		radio('move', tr('Into the new place (out of their old binders)'), true);
		const addR = radio('add', tr('In addition (they stay in their old binders too)'), false);
		modeRow.hidden = true;
		const [futL, futC] = check(tr('Documents to come in this folder (and its subfolders) too'), true);
		futL.classList.add('fx-file-future');
		const status = el('p', 'fx-props-status');
		status.setAttribute('aria-live', 'polite');
		const learnBox = el('div', 'fx-pd-same');
		learnBox.hidden = true;
		const show = el('button', 'fx-col-pickbtn', tr('Show them'));
		show.type = 'button';
		show.hidden = true;
		node.append(intro, fRow, sub, pick.node, modeRow, futL, learnBox, status, show);
		const setStatus = (t, err) => {
			status.textContent = t || '';
			status.classList.toggle('fx-props-err', !!err);
			if (t) {
				status.scrollIntoView({ block: 'nearest' });   // never below the edge (1.3.2.10)
			}
			status.classList.toggle('fx-props-busy', /…$/.test(t || ''));   // still at work: grey; green or red is the result (1.3.2.9, Jo)
		};

		let seq = 0;
		let asked = '';
		let count = 0;
		async function preview(again) {
			const folder = fInp.value.trim();
			if (!folder) {
				pre.textContent = '';
				modeRow.hidden = true;
				asked = '';
				return;
			}
			const key = folder + '|' + subC.checked;
			if (key === asked && !again) {
				return;   // Enter and the change after it: asked once
			}
			asked = key;
			const my = ++seq;
			// the old count stays until the new one comes: nothing moves under the pointer
			if (!pre.textContent) {
				pre.textContent = tr('Counting …');
			}
			try {
				const r = await o.request('POST', '/api/binders/file', { folder, sub: subC.checked, preview: true });
				if (my !== seq) {
					return;
				}
				const by = Object.keys(r.by || {}).slice(0, 3).map((k) => k + ' ' + r.by[k]).join(', ');
				pre.textContent = (r.count === 1 ? tr('1 document') : tr('{n} documents', { n: r.count }))
					+ (r.placed ? ', ' + tr('{n} filed already ({where})', { n: r.placed, where: by }) : '');
				modeRow.hidden = !r.placed;
				count = r.count;
			} catch (e) {
				if (my === seq) {
					pre.textContent = e.message;
				}
			}
		}
		fInp.addEventListener('change', () => preview());
		fInp.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') {
				e.preventDefault();
				preview();
			}
		});
		subC.addEventListener('change', () => preview());

		let lastPath = '';
		let busy = false;
		async function run() {
			if (busy) {
				return false;
			}
			const v = pick.value();
			const folder = fInp.value.trim();
			if (!folder) {
				setStatus(tr('Please choose a folder.'), true);
				fInp.focus();
				return false;
			}
			if (!v.ok) {
				setStatus(tr('Please choose a filing binder.'), true);
				pick.focus();
				return false;
			}
			if (asked && !count) {
				setStatus(tr('No documents in this folder.'), true);
				return false;
			}
			busy = true;
			setStatus(tr('Filing …'));
			learnBox.hidden = true;
			try {
				const r = await o.request('POST', '/api/binders/file', { folder, sub: subC.checked, binder: v.binder, binderName: v.binderName, tab: v.tab,
					move: !addR.checked && !modeRow.hidden, future: futC.checked });
				if (window.FundusFiling) {
					window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
				}
				lastPath = r.path;
				setStatus('✓ ' + (r.n === 1 ? tr('1 document filed in “{path}”.', { path: r.path }) : tr('{n} documents filed in “{path}”.', { n: r.n, path: r.path })));
				show.hidden = !o.show;
				load(0);
				if (r.learn) {
					window.FundusLearn({ tr, request: o.request, learn: r.learn, box: learnBox, yesClass: o.yesClass });
				}
				preview(true);
				return true;
			} catch (e) {
				setStatus(e.message, true);
				return false;
			} finally {
				busy = false;
			}
		}
		show.addEventListener('click', () => {
			if (o.close) {
				o.close();
			}
			o.show('ablage:"' + lastPath.split(SEP).join('/') + '"');
		});

		/** The binders anew; target: the node to preset (a binder or tab), else the one used last. */
		async function load(target) {
			try {
				const d = await o.request('GET', '/api/binders?light=1');
				pick.setData(d);
				if (target) {
					pick.set(target);
				}
				pick.preset();
			} catch (e) {
				setStatus(e.message, true);
			}
		}

		return {
			node,
			run,
			open(folder, target) {
				setStatus('');
				learnBox.hidden = true;
				show.hidden = true;
				if (target) {
					pick.clear();   // where one stands in the filing: the target, not the one used last
				}
				if (folder) {
					fInp.value = folder;
				}
				load(target || 0);
				preview(true);
			},
			focus() {
				(fInp.value ? pick : fInp).focus({ preventScroll: true });
			},
			close() {
				pick.close();
			},
		};
	};
	window.FundusPropsKit = { el, low };   // for 03-place.js
})();
