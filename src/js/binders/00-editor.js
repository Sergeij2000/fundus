//@@ binders.js – the tree editor of filing binders: the personal settings and the admin's template (1.2.7.4)
/**
 * One editor for the filing binders (1.2.7.4, Jo: "the admin may make a company's default set instead of the private
 * person's"): binders, tabs and tabs below (five levels), each with its name, its rules folded away (words or numbers,
 * senders, folders – one is enough; only these document types; not what lies in another binder), "+ Tab", "×".
 *   FundusBinderEditor(o)  o.treeBox, o.msg, o.t, o.op(what) → Promise(info): add {parent, name}, set {id, name |
 *                          rules | star}, del {id}; o.show(node) (the count, personal page), o.stars (the template:
 *                          the ✱ choice), o.template (the questions), o.empty (text without binders), o.onDraw(info),
 *                          o.editTypes() (a link beside the document types: the admin page's list, 1.2.7.5);
 *                          the proposal as a draft (1.2.7.6): o.idPrefix, o.busyText / o.doneText, o.noConfirm,
 *                          o.countTitle, o.decorate(node, head), o.after(node, item); a node with fixed: name only shown
 *   → { set(info), change(what, done), focusNew(id) }
 */
(function () {
	'use strict';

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
		const split = (v) => String(v || '').split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
		const starName = (s) => ({ plates: t('one per number plate'), senders: t('one per sender'), shops: t('one per shop'), suppliers: t('one per supplier') })[s] || s;
		let info = { nodes: [], types: [], max: 5 };
		const open = new Set();   // nodes whose rules are unfolded
		let focusAfter = 0;       // a new node: its name field gets the cursor

		async function change(what, done) {
			msg.textContent = o.busyText !== undefined ? o.busyText : t('Saving …');
			try {
				const r = await o.op(what);
				if (what.op === 'reset') {
					open.clear();   // the numbers belong to the old tree
				}
				info = r;
				if (done) {
					done(r);
				}
				draw();
				msg.textContent = o.doneText !== undefined ? o.doneText : t('Saved');
			} catch (e) {
				msg.textContent = e.message;
				draw();
			}
		}

		/** Nextcloud's folder picker. */
		const pickFolder = (inp, onPick) => {
			const d = window.OC && window.OC.dialogs;
			if (!d || typeof d.filepicker !== 'function') {
				return;
			}
			const have = split(inp.value);
			d.filepicker(t('Choose folder …'), (path) => {
				const p = Array.isArray(path) ? path[0] : path;
				if (typeof p !== 'string' || p === '' || p === '/') {
					return;
				}
				const f = '/' + p.replace(/^\/+|\/+$/g, '');
				if (!have.includes(f)) {
					inp.value = have.concat(f).join('; ');
					onPick(inp.value);
				}
			}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, have.length ? have[have.length - 1] : '/', { allowDirectoryChooser: true });
		};
		const field = (label, value, hint, onChange, wide, folders) => {
			const w = el('label', 'fundus-dr-field' + (wide ? ' fundus-dr-wide' : '') + (folders ? ' fundus-dr-folders' : ''));
			const i = el(wide ? 'textarea' : 'input');
			if (!wide) {
				i.type = 'text';
			} else {
				i.rows = Math.min(5, Math.ceil(String(value).length / 90) + 1);
			}
			i.value = value;
			i.placeholder = hint;
			i.spellcheck = false;
			i.autocapitalize = 'off';
			i.addEventListener('change', () => onChange(i.value));
			w.appendChild(el('span', '', label));
			if (folders) {
				const box = el('span', 'fundus-dr-pickbox');
				const b = el('button', 'fundus-dr-pick');
				b.type = 'button';
				b.title = t('Choose folder …');
				b.setAttribute('aria-label', t('Choose folder …'));
				b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
				b.addEventListener('click', (ev) => {
					ev.preventDefault();
					pickFolder(i, onChange);
				});
				box.append(i, b);
				w.appendChild(box);
			} else {
				w.appendChild(i);
			}
			return w;
		};

		function rulesOf(n) {
			const r = n.rules || {};
			const save = (patch) => change({ op: 'set', id: n.id, rules: Object.assign({}, r, patch) });
			const box = el('div', 'fundus-dr-row fundus-bd-rules');
			box.appendChild(el('p', 'fundus-admin-hint fundus-dr-wide', t('Fundus files a document here when it has one of these words, senders or folders – and, if types are ticked, is of one of them. A tab only gets documents that also suit the binders above it. Without any rules only what you put here yourself.')));
			box.appendChild(field(t('Words or numbers'), (r.words || []).join('; '), t('e.g. B-VF533; Kfz-Steuer – separated by ;'), (v) => save({ words: split(v) }), true));
			box.appendChild(field(t('Senders'), (r.senders || []).join('; '), o.template ? t('Company names or mail addresses (@domain.de), separated by ; – {own}: the company’s own addresses')
				: t('Company names or mail addresses (@domain.de), separated by ;'), (v) => save({ senders: split(v) })));
			box.appendChild(field(t('Folders'), (r.folders || []).join('; '), t('e.g. /House/Craftsmen'), (v) => save({ folders: split(v) }), false, true));
			// only these document types
			const types = el('div', 'fundus-dr-field fundus-dr-wide fundus-bd-types');
			types.appendChild(el('span', '', t('Only these document types (none ticked: all)')));
			const tl = el('div', 'fundus-bd-checks');
			info.types.forEach((ty) => {
				const id = idp + 't-' + n.id + '-' + ty.id;
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = id;
				c.checked = (r.types || []).includes(ty.id);
				c.addEventListener('change', () => save({ types: info.types.filter((x) => x.id === ty.id ? c.checked : (r.types || []).includes(x.id)).map((x) => x.id) }));
				const lab = el('label', '', ty.name);
				lab.htmlFor = id;
				const w = el('span', 'fundus-bd-check');
				w.append(c, lab);
				tl.appendChild(w);
			});
			types.appendChild(tl);
			// the admin page (1.2.7.5): the list of document types is below, folded away – a way there
			if (o.editTypes) {
				const go = el('button', 'fundus-bd-typelink', t('Edit document types …'));
				go.type = 'button';
				go.addEventListener('click', o.editTypes);
				types.appendChild(go);
			}
			box.appendChild(types);
			// the template: tabs made from each user's documents (1.2.7.4)
			if (o.stars) {
				const sw = el('label', 'fundus-dr-field fundus-dr-wide');
				sw.appendChild(el('span', '', t('Tabs from the user’s documents (✱)')));
				const sel = el('select');
				[['', t('– none –')], ['plates', t('one per number plate')], ['senders', t('one per sender')], ['shops', t('one per shop (invoices filed nowhere else)')],
					['suppliers', t('one per supplier (invoices and delivery notes not from the company)')]].forEach(([v, l]) => {
					const op = el('option', '', l);
					op.value = v;
					sel.appendChild(op);
				});
				sel.value = n.star || '';
				sel.addEventListener('change', () => change({ op: 'set', id: n.id, star: sel.value }));
				sw.appendChild(sel);
				box.appendChild(sw);
			}
			// not what lies in another binder (only binders at the top, not its own)
			const tops = info.nodes.filter((x) => x.depth === 1 && !n.path.startsWith(x.path + ' › ') && x.id !== n.id);
			if (tops.length) {
				const ex = el('div', 'fundus-dr-field fundus-dr-wide fundus-bd-types');
				ex.appendChild(el('span', '', t('Not what already lies in')));
				const el2 = el('div', 'fundus-bd-checks');
				tops.forEach((x) => {
					const id = idp + 'x-' + n.id + '-' + x.id;
					const c = el('input', 'checkbox');
					c.type = 'checkbox';
					c.id = id;
					c.checked = (r.except || []).includes(x.id);
					c.addEventListener('change', () => save({ except: tops.filter((y) => y.id === x.id ? c.checked : (r.except || []).includes(y.id)).map((y) => y.id) }));
					const lab = el('label', '', x.name);
					lab.htmlFor = id;
					const w = el('span', 'fundus-bd-check');
					w.append(c, lab);
					el2.appendChild(w);
				});
				ex.appendChild(el2);
				box.appendChild(ex);
			}
			return box;
		}

		function nodeEl(n) {
			const item = el('div', 'fundus-bd-node fundus-bd-d' + n.depth);
			const head = el('div', 'fundus-bd-head');
			const fold = el('button', 'fundus-bd-fold', open.has(n.id) ? '▾' : '▸');
			fold.type = 'button';
			fold.title = t('Rules');
			fold.setAttribute('aria-label', t('Rules'));
			fold.setAttribute('aria-expanded', open.has(n.id) ? 'true' : 'false');
			fold.addEventListener('click', () => {
				if (open.has(n.id)) {
					open.delete(n.id);
				} else {
					open.add(n.id);
				}
				draw();
			});
			const name = el('input', 'fundus-bd-name');
			name.type = 'text';
			name.value = n.name;
			name.setAttribute('aria-label', n.depth === 1 ? t('Name of the filing binder') : t('Name of the tab'));
			name.readOnly = !!n.fixed;
			name.addEventListener('change', () => {
				const v = name.value.trim();
				if (v && v !== n.name) {
					change({ op: 'set', id: n.id, name: v });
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
			const ruled = ['words', 'senders', 'folders', 'types'].some((k) => (rules[k] || []).length);
			fold.style.visibility = n.fixed ? 'hidden' : '';   // keeps its place: the names stay in line
			head.append(fold, name);
			if (o.show) {
				// how many documents it holds; a tap shows them in Fundus
				const count = el('button', 'fundus-bd-count', String(n.count || 0));
				count.type = 'button';
				count.title = o.countTitle || t('Show its documents in Fundus');
				count.addEventListener('click', () => o.show(n));
				head.appendChild(count);
			}
			if (o.stars && n.star) {
				head.appendChild(el('span', 'fundus-bd-star', '✱ ' + starName(n.star)));
			}
			// a binder without rules of its own holds what its tabs hold: "only by hand" only without tabs (1.2.7.4)
			if (!ruled && !n.star && !info.nodes.some((x) => x.parent === n.id)) {
				head.appendChild(el('span', 'fundus-bd-norules', t('only by hand')));
			}
			if (n.depth < info.max) {
				const add = el('button', 'fundus-bd-addtab', t('+ Tab'));
				add.type = 'button';
				add.title = t('A new tab in “{name}”', { name: n.name });
				add.addEventListener('click', () => change({ op: 'add', parent: n.id, name: '' }, (r) => {
					focusAfter = r.id;
				}));
				head.appendChild(add);
			}
			const del = el('button', 'fundus-bd-del', '×');
			del.type = 'button';
			del.title = t('Remove “{name}”', { name: n.name });
			del.setAttribute('aria-label', del.title);
			del.addEventListener('click', () => {
				const below = info.nodes.filter((x) => x.path.startsWith(n.path + ' › ')).length;
				const q = o.template ? (below ? t('Remove “{name}” with its {n} tabs from the template?', { name: n.name, n: below }) : t('Remove “{name}” from the template?', { name: n.name }))
					: below ? t('Remove “{name}” with its {n} tabs? Your documents stay where they are.', { name: n.name, n: below })
						: t('Remove “{name}”? Your documents stay where they are.', { name: n.name });
				if (o.noConfirm || window.confirm(q)) {
					open.delete(n.id);
					change({ op: 'del', id: n.id });
				}
			});
			del.hidden = !!n.fixed;
			head.appendChild(del);
			if (o.decorate) {
				o.decorate(n, head);
			}
			item.appendChild(head);
			if (open.has(n.id) && !n.fixed) {
				item.appendChild(rulesOf(n));
			}
			if (o.after) {
				o.after(n, item);
			}
			return item;
		}

		function draw() {
			treeBox.textContent = '';
			const kids = {};
			info.nodes.forEach((n) => {
				(kids[n.parent] = kids[n.parent] || []).push(n);
			});
			const walk = (parent, into) => {
				(kids[parent] || []).forEach((n) => {
					const item = nodeEl(n);
					into.appendChild(item);
					if (kids[n.id]) {
						const sub = el('div', 'fundus-bd-kids');
						item.appendChild(sub);
						walk(n.id, sub);
					}
				});
			};
			walk(0, treeBox);
			if (!info.nodes.length) {
				treeBox.appendChild(el('p', 'fundus-admin-hint', o.empty || t('No filing binders yet.')));
			}
			if (o.onDraw) {
				o.onDraw(info);
			}
			if (focusAfter) {
				const i = info.nodes.findIndex((x) => x.id === focusAfter);
				focusAfter = 0;
				const inp = treeBox.querySelectorAll('.fundus-bd-name')[i];
				if (inp) {
					inp.focus({ preventScroll: true });
					inp.select();
					inp.scrollIntoView({ block: 'nearest' });
				}
			}
		}

		return {
			set(i) {
				info = i;
				draw();
			},
			change,
			focusNew(id) {
				focusAfter = id;
			},
		};
	};
})();
