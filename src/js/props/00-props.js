//@@ props.js – the properties dialog
/**
 * Fundus – an entry's properties (used by the app and by the web page alike). Since 1.2.6.55 (Jo: change type,
 * filing, sender and subject of a document) for every document – PDF, Office file, text, Markdown file, mail:
 *
 *  - a line under the viewer's head with what it is: "Rechnung · Hausverwaltung · GALANT · <tag sign> Haus, Auto +1" (o.panel);
 *    a tap on it or on the head's tag button (o.button) opens
 *  - the dialog (the look of "Collect"): type to choose, filing binder and register (1.2.7.4: always), sender and subject to write, the tags as chips
 *    with suggestions (kept in Fundus for every document, 1.2.7.1); for a Markdown file also its source, author and date. Every change is written at once. A
 *    field set by hand stays when Fundus recognises the document again ("✎ by you"); "↺" hands it back. After a
 *    type: "Also the 12 other documents of Telekom?".
 *  - the same dialog from the label on a card in the list (FundusDocType.mark → window.FundusPropsOpen).
 *
 *   o.button   the head's button (optional)
 *   o.panel    the (empty) element below the head for the line (optional)
 *   o.request(method, path, data)   Promise of the server's answer (errors: Error with the message)
 *   o.tr(text, vars)
 *   o.host()   where the dialog goes (default: document.body)
 *   o.changed(h)  after each change (the viewer's title)
 *   o.doneClass, o.yesClass  the look of the buttons ("fa-primary" in the app, "primary" on the page)
 *   o.openBinders()  opens the filing binders in the personal settings (1.2.7.1)
 */
(function () {
	'use strict';

	window.FundusProps = function (o) {
		const tr = o.tr;
		// h: the entry; props: its tags (and a Markdown file's front matter); info: type, sender, subject from
		// the server; mtime: the Markdown file's state as read (its front matter)
		const st = { h: null, props: null, info: null, open: false, all: null, recent: [], sug: [], active: -1, want: null, saving: false, timer: 0, mtime: {}, done: null };

		if (window.FundusTags) {
			window.FundusTags.use(o.request, o.uid);
		}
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

		const rows = el('div', 'fx-props-rows');
		const chips = el('div', 'fx-props-chips');
		const input = el('input', 'fx-props-input');
		input.type = 'text';
		input.placeholder = tr('Add a tag …');
		input.setAttribute('aria-label', tr('Add a tag …'));
		input.autocomplete = 'off';
		input.enterKeyHint = 'done';
		const sug = el('div', 'fx-props-sug');
		sug.setAttribute('role', 'listbox');
		sug.hidden = true;
		const status = el('div', 'fx-props-status');
		// input on top (full width, also on a phone), suggestions right below it, the tags under that
		const tagBox = el('div', 'fx-props-tagbox');
		tagBox.append(input, sug, chips);
		const tagRow = el('div', 'fx-props-row');
		tagRow.append(el('span', 'fx-props-k', tr('Tags')), tagBox);

		function setStatus(text, error) {
			status.textContent = text || '';
			status.classList.toggle('fx-props-err', !!error);
			status.classList.toggle('fx-props-busy', /…$/.test(text || ''));   // still at work: grey; green or red is the result (1.3.2.9, Jo)
			clearTimeout(setStatus.t);
			if (text && !error) {
				setStatus.t = setTimeout(() => {
					status.textContent = '';
				}, 2500);
			}
		}

		const isMd = (h) => !!h && /\.(md|markdown|mdown)$/i.test(h.name || '');

		function fmtDate(v) {
			const d = new Date(String(v).replace(' ', 'T'));
			if (!v || isNaN(d.getTime())) {
				return String(v || '');
			}
			const timed = /T\d|\s\d{1,2}:\d/.test(String(v));
			return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' })
				+ (timed ? ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '');
		}

		function render() {
			rows.textContent = '';
			const p = st.props || {};
			const row = (k, v) => {
				const r = el('div', 'fx-props-row');
				r.append(el('span', 'fx-props-k', k), v);
				rows.appendChild(r);
			};
			if (p.source) {
				// a link only for web addresses: a file's "source" could be javascript:… (pentest 1.0.4.7)
				if (/^https?:\/\//i.test(p.source.trim())) {
					const a = el('a', 'fx-props-link', p.source.replace(/^https?:\/\/(www\.)?/i, ''));
					a.href = p.source.trim();
					a.target = '_blank';
					a.rel = 'noopener noreferrer';
					a.title = p.source;
					row(tr('Source'), a);
				} else {
					row(tr('Source'), el('span', '', p.source));
				}
			}
			if (p.author) {
				row(tr('Author'), el('span', '', p.author));
			}
			if (p.created) {
				row(p.clip ? tr('Collected') : tr('Created'), el('span', '', fmtDate(p.created)));
			}
			renderChips();
		}

		/** The tag chips, below the input field (which stays where it is and keeps the focus). */
		function renderChips() {
			const p = st.props || {};
			chips.textContent = '';
			(p.tags || []).forEach((t) => {
				const c = el('span', 'fx-props-chip');
				c.appendChild(el('span', '', t));
				const x = el('button', 'fx-props-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove tag {tag}', { tag: t }));
				x.addEventListener('click', () => change((st.props.tags || []).filter((y) => y !== t)));
				c.appendChild(x);
				chips.appendChild(c);
			});
			chips.hidden = !(p.tags || []).length;
		}

		/** A Markdown file's front matter (source, author, date, tags) – for the dialog. */
		async function load() {
			const h = st.h;
			if (!st.open || !isMd(h)) {
				return;
			}
			try {
				const p = await o.request('GET', '/api/props?id=' + h.fileId);
				if (st.h !== h) {
					return;
				}
				// source, author, date from the front matter; the tags as Fundus keeps them (1.2.7.1)
				st.props = Object.assign({}, p, st.info && st.info.tags ? { tags: st.info.tags.slice() } : {});
				st.mtime[h.fileId] = p.mtime;
				render();
			} catch (e) {
				if (st.h === h) {
					setStatus(e.message, true);
				}
			}
		}

		async function allTags() {
			const d = await window.FundusTags.get();   // shared with the collect dialog (js/collect.js)
			st.all = d.tags;
			st.recent = d.recent;
			return st.all;
		}

		/**
		 * A change of the tags: shown at once, written right after – changes in quick succession go
		 * out together, and a change made while a write is under way follows it (never two at once).
		 * The viewer shows the file anew when all is written.
		 */
		function change(tags) {
			if (!st.props) {
				return;
			}
			// every document's tags are kept in Fundus (1.2.6.55 PDFs, Office files, mails; 1.2.7.1 Markdown files too –
			// the file is not written, so MiniMark's unsaved changes do not matter)
			const before = new Set((st.props.tags || []).map((t) => t.toLowerCase()));
			window.FundusTags.used(tags.filter((t) => !before.has(t.toLowerCase())));   // newly added: recently used
			st.props = Object.assign({}, st.props, { tags });
			renderChips();
			saveField('tags', tags);
		}

		function addTyped(text) {
			const add = String(text || '').split(',').map((t) => t.replace(/["']/g, '').replace(/\s+/g, ' ').trim()).filter((t) => t !== '');
			if (!add.length || !st.props) {
				return;
			}
			const tags = (st.props.tags || []).slice();
			add.forEach((t) => {
				if (!tags.some((y) => y.toLowerCase() === t.toLowerCase())) {
					tags.push(t);
				}
			});
			input.value = '';
			hideSug();
			if (tags.length !== (st.props.tags || []).length) {
				change(tags);
			}
			if (document.activeElement === input) {
				showSug();   // the recent tags again, for the next one
			}
		}

		// ---------------------------------------------------------------- suggestions

		function hideSug() {
			sug.hidden = true;
			st.sug = [];
			st.active = -1;
		}

		async function showSug() {
			const q = input.value.trim().toLowerCase();
			const have = new Set((st.props && st.props.tags || []).map((t) => t.toLowerCase()));
			const all = await allTags();
			if (input.value.trim().toLowerCase() !== q) {
				return;   // typed on meanwhile
			}
			if (q === '') {
				// empty field: the recently used tags (LRU), none chosen yet – Enter adds nothing
				if (document.activeElement !== input) {
					return;
				}
				const n = new Map(all.map((x) => [x.tag.toLowerCase(), x.n]));
				st.sug = st.recent.filter((t) => !have.has(t.toLowerCase())).slice(0, 8)
					.map((t) => ({ tag: t, n: n.get(t.toLowerCase()) || 0 }));
				st.active = -1;
				drawSug();
				return;
			}
			const starts = [];
			const within = [];
			all.forEach((x) => {
				const t = x.tag.toLowerCase();
				if (have.has(t)) {
					return;
				}
				if (t.startsWith(q)) {
					starts.push(x);
				} else if (t.includes(q)) {
					within.push(x);
				}
			});
			st.sug = starts.concat(within).slice(0, 8);
			if (!st.sug.some((x) => x.tag.toLowerCase() === q)) {
				st.sug.push({ tag: input.value.trim(), n: 0, fresh: true });
			}
			st.active = 0;
			drawSug();
		}

		function drawSug() {
			sug.textContent = '';
			st.sug.forEach((x, i) => {
				const r = el('div', 'fx-props-opt' + (i === st.active ? ' fx-props-on' : ''));
				r.setAttribute('role', 'option');
				r.append(el('span', '', x.fresh ? tr('Create “{tag}”', { tag: x.tag }) : x.tag), el('span', 'fx-props-n', x.fresh ? '↩' : (x.n ? String(x.n) : '')));
				// pointerdown: before the field loses focus
				r.addEventListener('pointerdown', (e) => {
					e.preventDefault();
					addTyped(x.tag);
				});
				sug.appendChild(r);
			});
			sug.hidden = st.sug.length === 0;
			const on = sug.children[st.active];
			if (on) {
				on.scrollIntoView({ block: 'nearest' });
			}
		}

		input.addEventListener('input', () => {
			if (input.value.includes(',')) {
				addTyped(input.value);   // a comma ends a tag
				return;
			}
			showSug();
		});
		input.addEventListener('keydown', (e) => {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				if (st.sug.length) {
					e.preventDefault();
					st.active = st.active < 0 ? (e.key === 'ArrowDown' ? 0 : st.sug.length - 1)
						: (st.active + (e.key === 'ArrowDown' ? 1 : -1) + st.sug.length) % st.sug.length;
					drawSug();
				}
			} else if (e.key === 'Enter') {
				e.preventDefault();
				addTyped(st.active >= 0 && st.sug[st.active] ? st.sug[st.active].tag : input.value);
			} else if (e.key === 'Escape' && !sug.hidden) {
				e.preventDefault();
				e.stopPropagation();   // closes the list, not the viewer
				hideSug();
			}
		});
		// into the field: the recently used tags open at once
		input.addEventListener('focus', () => showSug());
		input.addEventListener('pointerdown', () => {
			if (document.activeElement === input && sug.hidden) {
				showSug();
			}
		});
		input.addEventListener('blur', () => setTimeout(() => {
			if (document.activeElement !== input) {
				hideSug();
			}
		}, 150));


		// ---------------------------------------------------------------- which entries

		/** Every file and mail has the dialog – to give it a kind, tags and a place (1.2.7.61, Jo: also JSON, archives …); not folders and albums. */
		const documentish = (h) => !!h && !!h.fileId && h.type !== 'folder' && h.type !== 'album';
		const DT = () => window.FundusDocType;
		const typeName = (id) => {
			const e = st.info && (st.info.types || []).find((x) => x.id === id);
			return (e && e.name) || (DT() ? DT().label(id, tr) : id);
		};

		// ---------------------------------------------------------------- the line under the head

		function summary() {
			if (!o.panel) {
				return;
			}
			const h = st.h;
			o.panel.textContent = '';
			if (!documentish(h)) {
				o.panel.hidden = true;
				return;
			}
			const parts = [];
			if (h.doctype) {
				parts.push(h.doctypeName || (DT() ? DT().label(h.doctype, tr) : h.doctype));
			}
			if (h.places && h.places.length) {
				parts.push(h.places[0].path + (h.places.length > 1 ? ' +' + (h.places.length - 1) : ''));
			}
			if (h.sender && !h.mail) {
				parts.push(h.sender);
			}
			// the tags by name behind a tag sign (1.2.7.105, Jo: "1 Tag" read as "one day"): two, then "+3"
			const tags = h.tags || [];
			const b = el('button', 'fx-props-sum' + (parts.length || tags.length ? '' : ' fx-props-sum-empty'),
				parts.length || tags.length ? parts.join(' · ') + (parts.length && tags.length ? ' · ' : '') : tr('Classify …'));
			b.type = 'button';
			if (tags.length) {
				const g = el('span', 'fx-props-sumtags');
				g.setAttribute('aria-label', tr('Tags') + ': ' + tags.join(', '));
				g.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5V4.8C3 3.8 3.8 3 4.8 3h6.7l9.2 9.2a1.6 1.6 0 0 1 0 2.3l-6.2 6.2a1.6 1.6 0 0 1-2.3 0L3 11.5z"/><circle cx="7.8" cy="7.8" r="1.4"/></svg>';
				g.appendChild(document.createTextNode(tags.slice(0, 2).join(', ') + (tags.length > 2 ? ' +' + (tags.length - 2) : '')));
				b.appendChild(g);
			}
			b.title = tr('Type, filing, sender, subject and tags');
			b.addEventListener('click', () => openFor(h));
			o.panel.appendChild(b);
			o.panel.hidden = false;
		}

		/** A change reached the entry: the line, the cards showing it and the caller learn of it. */
		function touched() {
			summary();
			if (DT() && DT().changed) {
				DT().changed(st.h);
			}
			if (st.done) {
				st.done(st.h);
			}
			if (o.changed) {
				o.changed(st.h);
			}
		}

		// ---------------------------------------------------------------- the dialog

		const dlg = el('div', 'fx-pd');
		dlg.hidden = true;
		const panel = el('div', 'fx-pd-panel');
		panel.setAttribute('role', 'dialog');
		panel.setAttribute('aria-modal', 'true');
		const headRow = el('div', 'fx-pd-head');
		const title = el('h3', 'fx-pd-title', tr('Properties'));
		const x = el('button', 'fx-pd-x', '×');
		x.type = 'button';
		x.setAttribute('aria-label', tr('Close'));
		headRow.append(title, x);
		const nameLine = el('div', 'fx-pd-name');
		const fields = el('div', 'fx-pd-fields');
		const same = el('div', 'fx-pd-same');
		same.hidden = true;
		const done = el('button', 'fx-pd-done ' + (o.doneClass || ''), tr('Done'));
		done.type = 'button';
		tagRow.classList.add('fx-pd-row');
		// message and "Done" stay in view at the lower edge whatever unfolds above (1.3.2.10, Jo: with the list of tags open
		// both were below the edge – "Saved" was not to be seen); its line is kept free, so nothing moves when it comes
		const foot = el('div', 'fx-pd-foot');
		foot.append(status, done);
		status.setAttribute('aria-live', 'polite');
		panel.append(headRow, nameLine, tagRow, rows, fields, same, foot);   // the tags at the very top (1.2.7.98, Jo)
		dlg.appendChild(panel);
		// above the on-screen keyboard, as Fundus' questions (js/ask.js)
		const vv = window.visualViewport;
		const fit = () => {
			if (dlg.hidden || !vv) {
				return;
			}
			const below = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
			const kb = below > 80;
			dlg.classList.toggle('fx-pd-kb', kb);
			dlg.style.paddingBottom = kb ? Math.round(below) + 'px' : '';
			panel.style.maxHeight = kb ? Math.round(vv.height - 12) + 'px' : '';
		};
		if (vv) {
			vv.addEventListener('resize', fit);
			vv.addEventListener('scroll', fit);
		}
		dlg.addEventListener('click', (e) => {
			if (e.target === dlg) {
				close();
			}
		});
		x.addEventListener('click', close);
		done.addEventListener('click', close);
		const onKey = (e) => {
			// Esc with a list open (tags, binder, tab): only the list shuts
			if (e.key === 'Escape' && !dlg.hidden && sug.hidden && !panel.querySelector('.fx-col-list:not([hidden])')) {
				e.preventDefault();
				e.stopPropagation();
				close();
			}
		};

		const sel = {};
		const inp = {};
		const mark = {};
		const rowOf = {};
		function fieldRow(key, label, control) {
			const r = el('div', 'fx-props-row fx-pd-row');
			rowOf[key] = r;
			const box = el('div', 'fx-pd-ctl');
			const m = el('span', 'fx-pd-mark');
			box.append(control, m);
			r.append(el('span', 'fx-props-k', label), box);
			fields.appendChild(r);
			mark[key] = m;
			return r;
		}
		['doctype'].forEach((k) => {
			const s = el('select', 'fx-pd-select');
			s.setAttribute('aria-label', tr('Type'));
			s.addEventListener('change', () => saveField(k, s.value));
			sel[k] = s;
			fieldRow(k, tr('Type'), s);
		});
		// the filing binders (1.2.7.1): where the entry stands, taken out, moved, put into another; set up in the
		// personal settings. Always there (1.2.7.4, Jo: the fields were missing without binders): a new name makes one.
		const bRow = el('div', 'fx-props-row fx-pd-row fx-pd-binders');
		const bBox = el('div', 'fx-pd-places');
		const bEdit = el('button', 'fx-pd-link', tr('Set up filing binders …'));
		bEdit.type = 'button';
		bRow.append(el('span', 'fx-props-k', tr('Filing')), bBox);
		fields.appendChild(bRow);
		// filing by hand (1.2.7.3): binder and tab as in "File …" – used lately first, new ones made, the whole tree
		const bPick = window.FundusBinderPick ? window.FundusBinderPick({ tr }) : null;
		const bPickBox = el('div', 'fx-pd-bpick');
		const bGo = el('button', 'fx-pd-yes ' + (o.yesClass || ''), tr('File it'));
		bGo.type = 'button';
		const bMode = el('div', 'fx-file-mode');
		const bAdd = el('input');
		bAdd.type = 'radio';
		bAdd.name = 'fx-pd-mode-' + Math.random().toString(36).slice(2, 8);
		const bMove = el('input');
		bMove.type = 'radio';
		bMove.name = bAdd.name;
		bMove.checked = true;   // the default (Jo): to the new place
		const lab = (r, t) => {
			const l = el('label', 'fx-file-check');
			l.append(r, document.createTextNode(' ' + t));
			return l;
		};
		bMode.append(lab(bMove, tr('Into the new place')), lab(bAdd, tr('In addition')));
		const bGoRow = el('div', 'fx-pd-bgo');
		bGoRow.append(bMode, bGo);
		const bLearn = el('div', 'fx-pd-same');
		bLearn.hidden = true;
		if (bPick) {
			bPickBox.append(bPick.node, bGoRow, bLearn);
			fields.appendChild(bPickBox);
		}
		// the private area (1.2.7.86, Jo: single files besides the private folders): only once a PIN is set
		const privBox = el('label', 'fx-file-check fx-pd-priv');
		const privCb = el('input');
		privCb.type = 'checkbox';
		const privText = el('span', '', tr('Only while the private area is unlocked'));
		privBox.append(privCb, privText);
		fieldRow('private', tr('Private'), privBox);
		rowOf.private.hidden = true;
		privCb.addEventListener('change', async () => {
			const h = st.h;
			const on = privCb.checked;
			privCb.disabled = true;
			try {
				await o.request('POST', '/api/private/mark', { id: h.fileId, on });
				h.priv = on;
				setStatus(on ? tr('Private – not shown while the private area is locked.') : tr('No longer private.'));
				if (o.changed) {
					o.changed(h);
				}
			} catch (e) {
				privCb.checked = !on;
				setStatus(e.message, true);
			} finally {
				privCb.disabled = false;
			}
		});
		const bLinkRow = el('div', 'fx-pd-linkrow');
		bLinkRow.appendChild(bEdit);
		fields.appendChild(bLinkRow);
		bEdit.addEventListener('click', () => {
			if (o.openBinders) {
				close();
				o.openBinders();
			}
		});
		bEdit.hidden = !o.openBinders;
		bGo.addEventListener('click', () => {
			const v = bPick.value();
			if (!v.ok) {
				setStatus(tr('Please choose a filing binder.'), true);
				bPick.focus();
				return;
			}
			fileIt(v);
		});
		function drawPlaces() {
			const b = st.binders;
			const has = !!(b && b.nodes && b.nodes.length);
			bRow.hidden = !b;
			bPickBox.hidden = !b || !bPick;
			bEdit.textContent = has ? tr('Edit filing binders …') : tr('Set up filing binders …');
			if (!b) {
				return;
			}
			bBox.textContent = '';
			(b.places || []).forEach((pl) => {
				const c = el('span', 'fx-props-chip fx-pd-place' + (st.moveFrom === pl.id ? ' fx-pd-moving' : ''));
				c.appendChild(el('span', '', pl.path + (pl.hand ? ' ✎' : '')));
				c.title = pl.hand ? tr('Put here by you') : tr('Filed here by Fundus by the binder\'s rules');
				const mv = el('button', 'fx-props-x', '⇄');
				mv.type = 'button';
				mv.title = tr('Move to another binder');
				mv.setAttribute('aria-label', mv.title);
				mv.addEventListener('click', () => {
					st.moveFrom = st.moveFrom === pl.id ? 0 : pl.id;
					drawPlaces();
					if (st.moveFrom && bPick) {
						bPick.focus();
					}
				});
				const x = el('button', 'fx-props-x', '×');
				x.type = 'button';
				x.title = tr('Take out of “{name}”', { name: pl.path });
				x.setAttribute('aria-label', x.title);
				x.addEventListener('click', () => placeIt(pl.id, false, 0));
				c.append(mv, x);
				bBox.appendChild(c);
			});
			if (!(b.places || []).length) {
				bBox.appendChild(el('span', 'fx-pd-none', has ? tr('Not filed yet – in the inbox') : tr('No filing binders yet – type a name below to make one')));
			}
			if (bPick) {
				bPick.setData(b);
			}
			// moving one place (⇄): to where the fields say; else in addition or moved from all of them
			const moving = (b.places || []).find((pl) => pl.id === st.moveFrom);
			bMode.hidden = !!moving || !(b.places || []).length;
			bGo.textContent = moving ? tr('Move here') : tr('File it');
		}
		async function loadPlaces(h, quiet) {
			st.binders = null;
			st.moveFrom = 0;
			bLearn.hidden = true;
			if (bPick) {
				bPick.clear();
			}
			bMove.checked = true;
			try {
				const b = await o.request('GET', '/api/binders/doc?id=' + h.fileId);
				if (st.h === h) {
					st.binders = b;
					if (!quiet) {
						drawPlaces();
						if (bPick) {
							bPick.preset();
						}
					}
				}
			} catch (e) {
				bRow.hidden = true;   // not for this entry (e.g. not seen by the server yet)
				bPickBox.hidden = true;
			}
		}
		/** After filing: the places anew, the card follows, the learned rule asked. */
		function placed(h, b) {
			st.binders = b;
			st.moveFrom = 0;
			h.places = (b.places || []).map((pl) => ({ id: pl.id, path: pl.path }));
			h.binders = b.nodes && b.nodes.length ? 1 : 0;
			drawPlaces();
			setStatus('✓ ' + tr('Saved'));
			touched();
			if (b.learn && window.FundusLearn) {
				window.FundusLearn({ tr, request: o.request, learn: b.learn, box: bLearn, yesClass: o.yesClass });
			}
		}
		async function fileIt(v) {
			const h = st.h;
			setStatus(tr('Saving …'));
			bLearn.hidden = true;
			try {
				const b = await o.request('POST', '/api/binders/file', { ids: [h.fileId], binder: v.binder, binderName: v.binderName, tab: v.tab,
					move: bMove.checked && !st.moveFrom, from: st.moveFrom || 0 });
				if (window.FundusFiling) {
					window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
				}
				if (st.h === h) {
					placed(h, b);
					bPick.clear();
					bPick.preset();
				}
			} catch (e) {
				if (st.h === h) {
					setStatus(e.message, true);
				}
			}
		}
		async function placeIt(binder, on, from) {
			const h = st.h;
			setStatus(tr('Saving …'));
			try {
				const b = await o.request('POST', '/api/binders/doc', { id: h.fileId, binder, on, from });
				if (window.FundusFiling) {
					window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
				}
				if (st.h === h) {
					placed(h, b);
				}
			} catch (e) {
				if (st.h === h) {
					setStatus(e.message, true);
					drawPlaces();
				}
			}
		}
		const senderList = el('datalist');
		senderList.id = 'fx-pd-senders-' + Math.random().toString(36).slice(2, 8);
		['sender', 'subject'].forEach((k) => {
			const i = el('input', 'fx-props-input fx-pd-input');
			i.type = 'text';
			i.autocomplete = 'off';
			i.enterKeyHint = 'done';
			i.setAttribute('aria-label', k === 'sender' ? tr('Sender') : tr('Subject'));
			if (k === 'sender') {
				i.setAttribute('list', senderList.id);
			}
			const commit = () => {
				const v = i.value.trim();
				if (st.info && v !== String(st.info[k] || '')) {
					saveField(k, v);
				}
			};
			i.addEventListener('change', commit);
			i.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					i.blur();
				}
			});
			inp[k] = i;
			fieldRow(k, k === 'sender' ? tr('Sender') : tr('Subject'), i);
		});
		fields.appendChild(senderList);
		fields.appendChild(bLinkRow);   // the link to the settings below the fields

		function fillSelect(s, list, value, name) {
			s.textContent = '';
			const none = el('option', '', tr('– none –'));
			none.value = '';
			s.appendChild(none);
			list.map((e) => ({ id: e.id, label: e.name || name(e.id) }))
				.sort((a, b) => a.label.localeCompare(b.label))
				.forEach((e) => {
					const op = el('option', '', e.label);
					op.value = e.id;
					s.appendChild(op);
				});
			s.value = value || '';
		}

		/** The marks beside the fields: "✎ by you" with "↺" to hand it back, or "automatic". */
		function drawMarks() {
			const i = st.info;
			Object.keys(mark).forEach((k) => {
				const m = mark[k];
				m.textContent = '';
				if (k === 'private') {
					return;   // a switch, nothing recognised
				}
				if (i.hand && i.hand[k]) {
					m.className = 'fx-pd-mark fx-pd-hand';
					const back = el('button', 'fx-pd-back', '↺');
					back.type = 'button';
					const a = i.auto ? i.auto[k] : '';
					const shown = k === 'doctype' ? (a ? typeName(a) : tr('– none –')) : (a || tr('– none –'));
					back.title = tr('Back to what Fundus recognises: {v}', { v: shown });
					back.setAttribute('aria-label', back.title);
					back.addEventListener('click', () => saveField(k, null));
					m.append(el('span', '', '✎ ' + tr('by you')), back);
				} else {
					m.className = 'fx-pd-mark fx-pd-auto';
					m.textContent = tr('automatic');
					m.title = tr('Recognised by Fundus – changed by you, it stays');
				}
			});
		}

		/** A field as the server has it – unless its own change is still on the way or somebody types in it (1.3.2.2). */
		const wait = {};
		function setInput(k, v) {
			const n = inp[k];
			const typed = document.activeElement === n && n.value !== n.fdSet;
			if (!wait[k] && !typed && n.value !== v) {
				n.value = v;
			}
			if (!typed) {
				n.fdSet = n.value;
			}
		}

		function drawInfo() {
			const i = st.info;
			if (!wait.doctype) {
				fillSelect(sel.doctype, i.types || [], i.doctype, (id) => (DT() ? DT().label(id, tr) : id) || id);
			}
			setInput('sender', i.sender || '');
			setInput('subject', (i.hand && i.hand.subject) ? (i.subject || '') : '');
			inp.subject.placeholder = i.subject || i.title || tr('Recognised from the document');
			senderList.textContent = '';
			(i.senders || []).slice(0, 300).forEach((s) => {
				const op = el('option');
				op.value = s;
				senderList.appendChild(op);
			});
			// mails: their sender is their address – not to be changed here
			rowOf.sender.hidden = !!i.mail;
			// private: by a mark, or by its folder (then not to be changed here – the folder is in the settings)
			const pv = i.private || null;
			rowOf.private.hidden = !pv || !pv.on || !!i.mail;
			if (pv) {
				privCb.checked = !!(pv.marked || pv.folder);
				privCb.disabled = !!pv.folder && !pv.marked;
				privText.textContent = pv.folder && !pv.marked ? tr('Private – it lies in a private folder') : tr('Only while the private area is unlocked');
			}
			drawMarks();
		}

		/** The entry as shown in lists and the viewer, after a change on the server. */
		function adopt(i) {
			const h = st.h;
			h.doctype = i.doctype || null;
			h.doctypeName = i.doctype ? (((i.types || []).find((e) => e.id === i.doctype) || {}).name || undefined) : undefined;
			if (!i.mail) {
				h.sender = i.sender || null;
			}
			if (i.hand && i.hand.subject && i.subject) {
				h.title = i.subject;
			} else if (h.titleFrom === 'hand' || h.titleFrom === 'subject') {
				h.title = i.title || i.subject || null;
				h.titleFrom = i.title ? undefined : 'subject';
			}
			if (i.tags) {
				h.tags = i.tags.slice();
			}
		}

		/*
		 * One change after the other (1.3.2.2): side by side their answers crossed – an older one put a tag just added
		 * back out, and the next tag was then saved without it.
		 */
		let turn = Promise.resolve();
		function saveField(field, value) {
			const h = st.h;
			wait[field] = (wait[field] || 0) + 1;
			setStatus(tr('Saving …'));
			same.hidden = true;
			turn = turn.then(() => sendField(h, field, value));
			return turn;
		}

		async function sendField(h, field, value) {
			const body = { id: h.fileId, field };
			if (value === null) {
				body.reset = 1;
			} else {
				body.value = value;
			}
			let i = null;
			let bad = null;
			try {
				i = await o.request('POST', '/api/class', body);
			} catch (e) {
				bad = e;
			}
			wait[field]--;
			if (st.h !== h) {
				return;
			}
			if (i) {
				st.info = i;
				adopt(i);
			}
			if (st.info) {
				drawInfo();   // after an error: back to what is stored
				if (!wait.tags) {
					st.props = Object.assign({}, st.props || {}, { tags: (st.info.tags || []).slice() });
					renderChips();
				}
			}
			if (bad) {
				setStatus(bad.message, true);
				return;
			}
			if (!Object.values(wait).some((n) => n > 0)) {
				setStatus('✓ ' + tr('Saved'));
			}
			touched();
			if (i.same && i.same.n > 0) {
				askSame(i.same);
			}
		}

		/** "Also the 12 other documents of Telekom?" after a type (1.2.6.55). */
		function askSame(s) {
			same.textContent = '';
			const v = typeName(s.value);
			const q = s.n === 1 ? tr('Set the other document of {sender} to “{v}” too?', { sender: s.sender, v })
				: tr('Set the {n} other documents of {sender} to “{v}” too?', { n: s.n, sender: s.sender, v });
			const yes = el('button', 'fx-pd-yes ' + (o.yesClass || ''), tr('Yes'));
			yes.type = 'button';
			const no = el('button', 'fx-pd-no', tr('No'));
			no.type = 'button';
			no.addEventListener('click', () => {
				same.hidden = true;
			});
			yes.addEventListener('click', async () => {
				yes.disabled = no.disabled = true;
				try {
					const r = await o.request('POST', '/api/class/same', { id: st.h.fileId, field: s.field });
					same.hidden = true;
					setStatus('✓ ' + (r.n === 1 ? tr('1 more document changed') : tr('{n} more documents changed', { n: r.n })));
					if (DT() && DT().changedIds) {
						DT().changedIds(r.ids || [], s.field, s.value, typeName(s.value));
					}
				} catch (e) {
					yes.disabled = no.disabled = false;
					setStatus(e.message, true);
				}
			});
			same.append(el('span', 'fx-pd-q', q), yes, no);
			same.hidden = false;
		}

		/** The dialog as it will be, empty and greyed: nothing moves when the answers come. */
		function skeleton(h) {
			dlg.classList.add('fx-pd-wait');
			fields.hidden = false;
			tagRow.hidden = false;
			sel.doctype.textContent = '';
			sel.doctype.appendChild(el('option', '', ''));
			inp.sender.value = '';
			inp.subject.value = '';
			inp.sender.fdSet = inp.subject.fdSet = '';
			inp.subject.placeholder = '';
			Object.values(mark).forEach((m) => { m.textContent = ''; });
			rowOf.sender.hidden = h.type === 'mail' || !!h.mail;
			rowOf.private.hidden = true;
			bBox.textContent = '';
			bRow.hidden = false;
			bPickBox.hidden = !bPick;
			if (bPick) {
				bPick.clear();
			}
			st.props = { tags: [] };
			rows.textContent = '';
			if (isMd(h)) {
				// a note's front matter: the rows a clip has, still without their values
				[tr('Source'), tr('Author'), tr('Collected')].forEach((k) => {
					const r = el('div', 'fx-props-row');
					r.append(el('span', 'fx-props-k', k), el('span', 'fx-pd-ghost', '\u00a0'));
					rows.appendChild(r);
				});
			}
			renderChips();
			setStatus('');
			// "Loading …" beside the title – a line of its own would go again and move the rest
			if (!title.querySelector('.fx-pd-loading')) {
				const w = el('span', 'fx-pd-loading');
				w.append(el('span', 'fx-pd-spin'), document.createTextNode(tr('Loading …')));
				title.appendChild(w);
			}
		}

		async function openFor(h, onDone) {
			if (!documentish(h)) {
				return;
			}
			if (st.h !== h) {
				show(h);
			}
			st.done = onDone || null;
			st.open = true;
			(o.host ? o.host() : document.body).appendChild(dlg);
			dlg.hidden = false;
			fit();
			document.addEventListener('keydown', onKey, true);
			if (o.button) {
				o.button.classList.add('fx-props-open');
				o.button.setAttribute('aria-expanded', 'true');
			}
			nameLine.textContent = h.name || '';
			// the whole dialog at once, its fields empty and greyed until the answers are there (1.2.7.63, Jo: first
			// only the head and "Done", then the rest – unrest); the three questions asked side by side
			same.hidden = true;
			skeleton(h);
			try {
				const [i] = await Promise.all([
					o.request('GET', '/api/class?id=' + h.fileId),
					loadPlaces(h, true),
					isMd(h) ? o.request('GET', '/api/props?id=' + h.fileId).then((p) => { st.pending = p; }, () => { st.pending = null; }) : null,
				]);
				if (st.h !== h || !st.open) {
					return;
				}
				st.info = i;
				drawInfo();
				drawPlaces();
				if (bPick && st.binders) {
					bPick.preset();
				}
				if (isMd(h) && st.pending) {
					st.props = Object.assign({}, st.pending, { tags: (i.tags || []).slice() });
					st.mtime[h.fileId] = st.pending.mtime;
				} else {
					st.props = { tags: i.tags || [] };
				}
				st.pending = null;
				render();
				dlg.classList.remove('fx-pd-wait');
			} catch (e) {
				if (st.h === h) {
					dlg.classList.remove('fx-pd-wait');
					setStatus(e.message, true);
				}
			}
		}

		function close() {
			if (dlg.hidden) {
				return;
			}
			if (document.activeElement && (document.activeElement === inp.sender || document.activeElement === inp.subject)) {
				document.activeElement.blur();   // a typed value still goes out (change)
			}
			st.open = false;
			dlg.hidden = true;
			hideSug();
			document.removeEventListener('keydown', onKey, true);
			if (o.button) {
				o.button.classList.remove('fx-props-open');
				o.button.setAttribute('aria-expanded', 'false');
			}
		}

		if (o.button) {
			o.button.addEventListener('click', () => (st.open ? close() : openFor(st.h)));
			o.button.setAttribute('aria-expanded', 'false');
		}
		if (o.panel) {
			o.panel.hidden = true;
		}

		function show(h) {
			close();
			st.h = h;
			st.props = null;
			st.info = null;
			input.value = '';
			hideSug();
			setStatus('');
			if (o.button) {
				o.button.hidden = !documentish(h);
			}
			rows.textContent = '';
			chips.textContent = '';
			summary();
			// the page's MiniMark window knows only the file: its class from the server for the line
			if (h && documentish(h) && h.doctype === undefined && o.panel) {
				o.request('GET', '/api/class?id=' + h.fileId).then((i) => {
					if (st.h === h && !st.open) {
						st.info = i;
						adopt(i);
						summary();
					}
				}).catch(() => {});
			}
		}

		return {
			/** A file is shown in the viewer (null: none). */
			show,
			/** The dialog for an entry (a card's label); onDone(h) after each change. */
			open: openFor,
		};
	};
})();
