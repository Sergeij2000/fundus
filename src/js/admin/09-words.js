//@@ admin.js – document recognition: the words documents are recognised by
/*
 * Administration settings → Fundus → "Document recognition" (1.3.6.49, Jo: "internal definitions are always bad, for nobody can check which there are"). Built after
 * the picture he agreed to. The server's part, with the rules: lib/Service/WordLists.php.
 *  1. Shut at first; nothing has to be done here. A search opens the lists it finds the word in and says so when it is in none.
 *  2. Yellow: built-in, green: added, grey and struck through: switched off (the arrow has it again). × removes an own word, switches a built-in one off.
 *  3. Nothing is sent before "Apply": each change makes Fundus look through all documents. Until then the line at the foot says so.
 *  4. Enter takes exactly what was typed; what is left typed is taken, too, several with ";". A word that is there already is shown, not added twice.
 *  5. Inside a group some lists stand together under a heading of their own, shut at first like the group (1.3.6.50). Of a long list – the given names – only the
 *     beginning is shown until all are asked for; a search shows the words it found, what is changed is always there.
 *  6. Whatever decides what is open – a click, a search, "only changed ones" –, a head can always be shut and opened (1.3.6.51, Jo: "I can open it, but not
 *     shut it"). What is shut or opened during a search or in "only changed ones" holds until these change.
 *  7. Kinds of document can be added (name first, the name is its first word), renamed and deleted; built-in ones are switched off, like words.
 * Test: tests/ui/word_lists.js
 */
(function () {
	'use strict';
	function startWords() {
		const box = document.getElementById('fundus-words');
		if (!box) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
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
		const button = (cls, text, fn) => {
			const b = el('button', cls, text);
			b.type = 'button';
			b.addEventListener('click', fn);
			return b;
		};
		const call = async (body) => {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/admin/words'), {
				method: body ? 'POST' : 'GET', credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken, 'OCS-APIREQUEST': 'true' },
				body: body ? JSON.stringify(body) : undefined,
			});
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || t(body ? 'Could not be saved.' : 'Could not be loaded.'));
			}
			return back;
		};
		const LANG = { de: t('German'), en: t('English'), any: t('Any language') };
		let S = null;        // as the server has it: groups > lists > rows > words
		let kept = '';       // what is changed there, as state() writes it
		const open = new Set();   // groups, "group/heading", and lists shown whole ("all/list")
		const LONG = 60;
		const shut = new Set();   // rule 6: heads shut while a search or "only changed ones" has all open
		let adding = '';     // "list/language" whose field is open; "+kind": a new kind; "kind/…": its name
		let only = false;    // only what is changed
		let busy = false;

		const find = el('input', 'fundus-w-find');
		find.type = 'search';
		find.spellcheck = false;
		find.placeholder = t('Look for a word, e.g. “Account holder”');
		find.setAttribute('aria-label', t('Look for a word'));
		const onlyB = button('fundus-w-only', '', () => {
			only = !only;
			shut.clear();
			draw();
		});
		const tools = el('div', 'fundus-w-tools');
		tools.append(find, onlyB);
		const body = el('div', 'fundus-w-body');
		const foot = el('div', 'fundus-w-foot');
		const msg = el('p', 'fundus-admin-msg');
		msg.setAttribute('aria-live', 'polite');
		const reset = button('fundus-w-reset', t('Restore the original state …'), askReset);
		box.append(tools, body, foot, msg, reset);
		find.addEventListener('input', () => {
			shut.clear();
			draw();
		});
		const isOpen = (key) => (find.value.trim() || only ? !shut.has(key) : open.has(key));
		const kinds = () => S.groups.flatMap((g) => g.lists).filter((l) => l.kind);

		const each = (fn) => S.groups.forEach((g) => g.lists.forEach((l) => l.rows.forEach((r) => r.words.forEach((w) => fn(w, r, l, g)))));
		/** What is changed against the delivered lists, for the server; in one order, so that two states can be compared. */
		const send = () => {
			const out = {};
			each((w, r, l) => {
				if (w.own) {
					const o = out[l.id] = out[l.id] || {};
					o.add = o.add || {};
					(o.add[r.lang] = o.add[r.lang] || []).push(w.w);
				} else if (w.off) {
					const o = out[l.id] = out[l.id] || {};
					(o.off = o.off || []).push(w.w);
				}
			});
			return out;
		};
		/** Kinds of one's own, and built-in ones switched off (rule 7). */
		const sendKinds = () => ({ own: kinds().filter((l) => l.own).map((l) => ({ id: l.kind, name: l.title, off: !!l.off })), off: kinds().filter((l) => !l.own && l.off).map((l) => l.kind) });
		const state = () => JSON.stringify({ lists: send(), kinds: sendKinds() });
		/** One entry for each change; the words of a kind that is new or gone go with it. */
		const all = (s) => flat(s.lists).concat(s.kinds.own.map((k) => 'kind ' + k.id + ' ' + k.name + (k.off ? ' off' : '')), s.kinds.off.map((k) => 'off ' + k));
		const flat = (o) => Object.entries(o).flatMap(([id, x]) => (x.off || []).map((w) => id + ' - ' + w).concat(Object.entries(x.add || {}).flatMap(([k, ws]) => ws.map((w) => id + ' ' + k + ' + ' + w))));
		/** How many words are others than on the server. */
		const pending = () => {
			const [p, q] = [JSON.parse(kept), JSON.parse(state())];
			const ids = (s) => s.kinds.own.map((k) => k.id);
			const one = (id) => !(ids(p).includes(id) && ids(q).includes(id)) && (ids(p).includes(id) || ids(q).includes(id));   // new or gone
			const mine = (s) => new Set(all(s).filter((x) => !(x.startsWith('kind_') && one(x.slice(5).split(' ')[0]))));
			const renamed = ids(p).filter((id) => ids(q).includes(id) && p.kinds.own.find((k) => k.id === id).name !== q.kinds.own.find((k) => k.id === id).name).length;
			const [a, b] = [mine(p), mine(q)];
			return [...a].filter((x) => !b.has(x)).concat([...b].filter((x) => !a.has(x))).length - renamed;   // another name: one change, not two
		};
		/** Do all changes hold at once, without looking through the documents (list.now)? */
		const atOnce = () => {
			const [p, q] = [JSON.parse(kept), JSON.parse(state())];
			const now = new Set(S.groups.flatMap((g) => g.lists).filter((l) => l.now).map((l) => l.id));
			const rest = (s) => JSON.stringify([s.kinds, Object.fromEntries(Object.entries(s.lists).filter(([id]) => !now.has(id)))]);
			return rest(p) === rest(q);
		};
		const take = (r) => {
			S = r;
			kept = state();
		};
		const same = (l, a, b) => (l.case ? a === b : a.toLowerCase() === b.toLowerCase());

		/** Rule 4. */
		const add = (l, r, text) => {
			const bad = [];
			const forms = [];
			text.split(/[;\n]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach((w) => {
				if (l.pairs) {
					w = w.replace(/\s*=\s*/g, ' = ');
					if (!new RegExp(l.pairs, 'u').test(w)) {
						forms.push(w);
						return;
					}
				}
				const there = l.rows.flatMap((x) => x.words).find((x) => same(l, x.w, w));
				const bare = w.replace(/^[* ]+|[* ]+$/g, '');
				if (there) {
					delete there.off;   // a built-in one switched off: there again
				} else if (!l.pairs && bare.includes('*') || !/[\p{L}\p{N}]/u.test(bare) || (!l.pairs && bare.length < (bare === w ? 2 : 3))) {
					bad.push(w);
				} else {
					r.words.push({ w, own: true });
				}
			});
			msg.textContent = bad.length ? t('Too short, or with a “*” in the middle: {words}', { words: bad.join('; ') })
				: forms.length ? t('Please write it like “{example}”: {words}', { example: l.rows[0].words.map((x) => x.w).find((x) => x.includes('=')) || 'A = B', words: forms.join('; ') }) : '';
		};
		const field = (l, r) => {
			const i = el('input', 'fundus-w-in');
			i.type = 'text';
			i.spellcheck = false;
			i.autocapitalize = 'off';
			i.autocomplete = 'off';
			i.setAttribute('aria-label', t('New word') + ' – ' + l.title + ', ' + LANG[r.lang]);
			let done = false;
			i.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' && !e.isComposing) {
					e.preventDefault();
					done = true;
					if (i.value.trim()) {
						add(l, r, i.value);
					} else {
						adding = '';
					}
					draw();
				} else if (e.key === 'Escape') {
					e.stopPropagation();
					done = true;
					adding = '';
					draw();
				}
			});
			i.addEventListener('blur', () => setTimeout(() => {   // the click that took the cursor away comes first
				if (!done && i.isConnected) {
					done = true;
					if (i.value.trim()) {
						add(l, r, i.value);
					}
					if (adding === l.id + '/' + r.lang) {
						adding = '';
					}
					draw();
				}
			}, 150));
			return i;
		};
		const chip = (l, r, w, q) => {
			const c = el('span', 'fundus-bd-chip fundus-w-chip' + (w.own ? ' fundus-bd-chip-folders' : '') + (w.off ? ' fundus-w-off' : '') + (q && w.w.toLowerCase().includes(q) ? ' fundus-w-hit' : ''));
			c.appendChild(el('span', 'fundus-w-word', w.w));
			if (w.own || w.new) {
				c.appendChild(el('em', '', w.own ? t('own') : t('new')));
			}
			const x = button('fundus-bd-chipx', w.off ? '↺' : '×', () => {
				if (w.own) {
					r.words.splice(r.words.indexOf(w), 1);
				} else if (w.off) {
					delete w.off;
				} else {
					w.off = true;
				}
				draw();
			});
			x.title = w.own ? t('Remove “{name}”', { name: w.w }) : w.off ? t('Switch “{name}” on again', { name: w.w }) : t('Switch “{name}” off', { name: w.w });
			x.setAttribute('aria-label', x.title);
			c.appendChild(x);
			return c;
		};
		/** A name typed: Enter or leaving the field takes it, Esc does not. done(''): nothing. */
		const nameField = (value, label, done) => {
			const i = el('input', 'fundus-w-in');
			let over = false;
			const end = (v) => {
				if (!over) {
					over = true;
					adding = '';
					done(v.replace(/\s+/g, ' ').trim().slice(0, 40));
					draw();
				}
			};
			i.type = 'text';
			i.value = value;
			i.maxLength = 40;
			i.autocomplete = 'off';
			i.placeholder = label;
			i.setAttribute('aria-label', label);
			i.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' && !e.isComposing) {
					e.preventDefault();
					end(i.value);
				} else if (e.key === 'Escape') {
					e.stopPropagation();
					end('');
				}
			});
			i.addEventListener('blur', () => setTimeout(() => i.isConnected && end(i.value), 150));
			return i;
		};
		const taken = (name, but) => {
			const l = kinds().find((x) => x !== but && x.title.toLowerCase() === name.toLowerCase());
			msg.textContent = l ? t('There is a kind “{name}” already.', { name: l.title }) : '';
			return !!l;
		};
		/** Rule 7: the name of a kind with what can be done with it. */
		const kindHead = (l) => {
			const h = el('b', 'fundus-w-kind' + (l.off ? ' fundus-w-off' : ''));
			if (adding === 'kind/' + l.kind) {
				h.appendChild(nameField(l.title, t('Name of the kind'), (v) => {
					if (v && !taken(v, l)) {
						l.title = v;
					}
				}));
				return h;
			}
			h.appendChild(el('span', 'fundus-w-word', l.title));
			const act = (text, title, fn) => {
				const b = button('fundus-bd-chipx', text, fn);
				b.title = title;
				b.setAttribute('aria-label', title);
				h.appendChild(b);
			};
			if (l.own && !l.off) {
				act('✎', t('Rename “{name}”', { name: l.title }), () => {
					adding = 'kind/' + l.kind;
					draw();
				});
			}
			act(l.off ? '↺' : '×', l.off ? t('Switch “{name}” on again', { name: l.title }) : l.own ? t('Delete “{name}”', { name: l.title }) : t('Switch “{name}” off', { name: l.title }), () => {
				if (l.off) {
					l.off = false;
				} else if (l.own) {
					const g = S.groups.find((x) => x.lists.includes(l));
					g.lists.splice(g.lists.indexOf(l), 1);
				} else {
					l.off = true;
				}
				draw();
			});
			return h;
		};
		/** "+ Kind …", above all kinds; those of one's own follow, then the built-in ones. */
		const addKind = (g) => {
			const row = el('div', 'fundus-w-row fundus-w-newkind');
			if (adding !== '+kind') {
				row.appendChild(button('fundus-w-add', t('+ Kind of document …'), () => {
					adding = '+kind';
					draw();
				}));
				return row;
			}
			row.appendChild(nameField('', t('Name of the kind'), (v) => {
				if (!v || taken(v)) {
					return;
				}
				const id = 'new' + Date.now();
				const l = { id: 'kind_' + id, kind: id, own: true, off: false, title: v, hint: '', rows: [{ lang: 'any', words: v.length > 1 ? [{ w: v, own: true }] : [] }] };
				g.lists.unshift(l);
				adding = l.id + '/any';   // its words next
			}));
			return row;
		};
		/** The head of a group, or of a heading inside it: opens and shuts it (rule 6). */
		const foldHead = (cls, key, on, name, hint) => {
			const h = button('fundus-fold-btn fundus-w-h ' + cls, undefined, () => {
				if (find.value.trim() || only) {
					shut[on ? 'add' : 'delete'](key);
				} else {
					open[on ? 'delete' : 'add'](key);
				}
				draw();
				const again = body.querySelector('[data-g="' + key + '"]');
				if (again) {
					again.focus({ preventScroll: true });
				}
			});
			h.dataset.g = key;
			h.setAttribute('aria-expanded', String(on));
			h.append(el('span', 'fundus-fold-arrow', on ? '▾' : '▸'), el('b', '', name), el('span', 'fundus-w-sub', hint));
			return h;
		};
		function draw() {
			if (!S) {
				return;
			}
			const q = find.value.trim().toLowerCase();
			const n = all(JSON.parse(state())).length;
			only = only && n > 0;
			onlyB.hidden = !n;
			onlyB.textContent = t('Only changed ones ({n})', { n });
			onlyB.setAttribute('aria-pressed', String(only));
			onlyB.classList.toggle('primary', only);
			reset.hidden = !n && !all(JSON.parse(kept)).length;
			body.textContent = '';
			let shown = 0;
			S.groups.forEach((g) => {
				const lists = g.lists.filter((l) => (!q || l.title.toLowerCase().includes(q) || l.rows.some((r) => r.words.some((w) => w.w.toLowerCase().includes(q))))
					&& (!only || l.off || (l.own && l.kind) || l.rows.some((r) => r.words.some((w) => w.own || w.off))));
				if (!lists.length) {
					return;
				}
				shown++;
				const on = isOpen(g.id);
				const cat = el('div', 'fundus-w-cat');
				cat.appendChild(foldHead('', g.id, on, g.name, g.hint));
				if (on) {
					const inner = el('div', 'fundus-w-inner');
					inner.appendChild(el('p', 'fundus-w-fixed', g.fixed));
					let last = null;    // the heading the rows stand under
					let closed = false;
					if (g.lists.some((l) => l.kind) && !q && !only) {
						inner.appendChild(addKind(g));
					}
					lists.forEach((l) => {
						const head = g.lists.slice(0, g.lists.indexOf(l) + 1).reverse().find((x) => x.part);
						if (head && head !== last) {
							last = head;
							const key = g.id + '/' + head.id;
							closed = !isOpen(key);
							inner.appendChild(foldHead('fundus-w-part', key, !closed, head.part[0], head.part[1]));
						}
						if (closed) {
							return;
						}
						const row = el('div', 'fundus-w-row' + (l.names ? ' fundus-w-names' : ''));
						const left = el('div', 'fundus-w-l');
						left.appendChild(l.kind ? kindHead(l) : el('b', '', l.title));
						if (l.hint || l.own) {
							left.appendChild(el('span', '', l.hint || t('One of these words is enough.')));
						}
						const right = el('div', 'fundus-w-r');
						l.rows.forEach((r) => {
							const line = el('div', 'fundus-w-line');
							const cb = el('div', 'fundus-bd-chipbox');
							const all = r.words.length <= LONG || open.has('all/' + l.id);
							const some = all ? r.words : r.words.filter((w, i) => w.own || w.off || (q && !l.title.toLowerCase().includes(q) ? w.w.toLowerCase().includes(q) : i < LONG / 2));
							some.forEach((w) => cb.appendChild(chip(l, r, w, q)));
							if (some.length < r.words.length) {
								cb.appendChild(button('fundus-w-add fundus-w-all', t('Show all {n}', { n: r.words.length }), () => {
									open.add('all/' + l.id);
									draw();
								}));
							}
							const key = l.id + '/' + r.lang;
							if (adding === key) {
								cb.appendChild(field(l, r));
							} else {
								cb.appendChild(button('fundus-w-add', t('+ Word …'), () => {
									adding = key;
									draw();
								}));
							}
							line.append(el('i', '', LANG[r.lang]), cb);
							right.appendChild(line);
						});
						row.append(left, right);
						inner.appendChild(row);
					});
					cat.appendChild(inner);
				}
				body.appendChild(cat);
			});
			if (!shown) {
				body.appendChild(el('p', 'fundus-w-none', t('“{word}” stands in none of these lists.', { word: find.value.trim() })));
			}
			const p = pending();
			foot.textContent = '';
			foot.hidden = !p;
			if (p) {
				const say = el('span', '', undefined);
				say.append(el('b', '', p === 1 ? t('1 change') : t('{n} changes', { n: p })), ' ' + (atOnce() ? t('not applied yet. It then holds at once.') : t('not applied yet. Fundus then looks through all documents once in the background.')));
				const no = button('', t('Discard'), async () => {
					S = JSON.parse(was);
					adding = '';
					msg.textContent = '';
					draw();
				});
				const yes = button('primary', t('Take over'), () => apply());
				no.disabled = yes.disabled = busy;
				foot.append(say, no, yes);
			}
			const i = body.querySelector('.fundus-w-in');
			if (i) {
				i.focus({ preventScroll: true });
			}
		}
		let was = '';
		async function apply(what) {   // null: back to the delivered lists
			busy = true;
			const quick = what !== null && atOnce();
			msg.textContent = t('Saving …');
			draw();
			try {
				const r = await call(what === null ? { lists: {}, kinds: { own: [], off: [] } } : JSON.parse(state()));
				take(r);
				was = JSON.stringify(S);
				adding = '';
				msg.textContent = quick ? t('Saved.') : t('Saved. Fundus now looks through all documents once in the background; this can take several hours.');
			} catch (e) {
				msg.textContent = e.message;
			}
			busy = false;
			draw();
		}
		async function askReset() {
			const a = await window.FundusAsk({
				title: t('Restore the original state?'),
				text: t('Your own words and kinds of document are removed and the built-in ones switched on again. Fundus then looks through all documents once in the background.'),
				ok: t('Restore'),
				cancel: t('Cancel'),
			});
			if (a === true || (a && a.ok)) {
				apply(null);
			}
		}
		call(null).then((r) => {
			take(r);
			was = JSON.stringify(S);
			draw();
		}).catch((e) => {
			msg.textContent = e.message;
		});
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startWords);
	} else {
		startWords();
	}
})();
