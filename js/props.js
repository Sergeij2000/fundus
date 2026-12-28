/**
 * Fundus – an entry's properties (used by the app and by the web page alike). Since 1.2.6.55 (Jo: change type,
 * filing, sender and subject of a document) for every document – PDF, Office file, text, Markdown file, mail:
 *
 *  - the tag button in the viewer's head (o.button) opens it (until 1.3.3.5 a line under the head too, Jo: it took height
 *    from the document and stood out white between the dark head and a dark picture);
 *  - the dialog (the look of "Collect"): type to choose, filing binder and register (1.2.7.4: always), sender and subject to write, the tags as chips
 *    with suggestions (kept in Fundus for every document, 1.2.7.1); for a Markdown file also its source, author and date. Every change is written at once. A
 *    field set by hand stays when Fundus recognises the document again ("✎ by you"); "↺" hands it back. After a
 *    type: "Also the 12 other documents of Telekom?".
 *  - the same dialog for a card chosen in the list ("Properties" in the bar, js/app/15-select.js → window.FundusPropsOpen); for several: 02-many.js.
 *
 *   o.button   the head's button (optional)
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
			sugs.hide();
			if (tags.length !== (st.props.tags || []).length) {
				change(tags);
			}
			if (document.activeElement === input) {
				sugs.show();   // the recent tags again, for the next one
			}
		}

		// ---------------------------------------------------------------- suggestions

		// a comma ends a tag; asked before the list's own "input"
		input.addEventListener('input', (e) => {
			if (input.value.includes(',')) {
				e.stopImmediatePropagation();
				addTyped(input.value);
			}
		});
		const sugs = window.FundusTagSuggest({ input, box: sug, tr, fresh: true, word: () => input.value.trim(),
			have: () => (st.props && st.props.tags) || [], pick: addTyped });
		input.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') {   // nothing chosen in the list: what was typed
				e.preventDefault();
				addTyped(input.value);
			}
		});


		// ---------------------------------------------------------------- which entries

		/** Every file and mail has the dialog – to give it a kind, tags and a place (1.2.7.61, Jo: also JSON, archives …); not folders and albums. */
		const documentish = (h) => !!h && !!h.fileId && h.type !== 'folder' && h.type !== 'album';
		const DT = () => window.FundusDocType;
		const typeName = (id) => {
			const e = st.info && (st.info.types || []).find((x) => x.id === id);
			return (e && e.name) || (DT() ? DT().label(id, tr) : id);
		};

		/** A change reached the entry: the cards showing it and the caller learn of it. */
		function touched() {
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
		// above the on-screen keyboard: js/ask.js, 04-seen.js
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

		async function openFor(h, onDone, onClose) {
			if (!documentish(h)) {
				return;
			}
			if (st.h !== h) {
				show(h);
			}
			st.done = onDone || null;
			st.closed = onClose || null;
			st.open = true;
			(o.host ? o.host() : document.body).appendChild(dlg);
			dlg.hidden = false;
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
			sugs.hide();
			document.removeEventListener('keydown', onKey, true);
			const closed = st.closed;
			st.closed = null;
			if (closed) {
				closed();
			}
			if (o.button) {
				o.button.classList.remove('fx-props-open');
				o.button.setAttribute('aria-expanded', 'false');
			}
		}

		if (o.button) {
			o.button.addEventListener('click', () => (st.open ? close() : openFor(st.h)));
			o.button.setAttribute('aria-expanded', 'false');
		}

		function show(h) {
			close();
			st.h = h;
			st.props = null;
			st.info = null;
			input.value = '';
			sugs.hide();
			setStatus('');
			if (o.button) {
				o.button.hidden = !documentish(h);
			}
			rows.textContent = '';
			chips.textContent = '';
		}

		return {
			/** A file is shown in the viewer (null: none). */
			show,
			/** The dialog for an entry (a card's label); onDone(h) after each change. */
			open: openFor,
		};
	};
})();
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
})();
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
			fields.append(pr, box);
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
