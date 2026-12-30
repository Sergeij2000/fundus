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
			// why it lies there, in sight and not in a tooltip: a phone has none (1.3.6.16)
			const why = (b.places || []).filter((pl) => (pl.why || []).length);
			if (why.length) {
				const ul = el('ul', 'fx-why');
				why.forEach((pl) => pl.why.forEach((t) => ul.appendChild(el('li', '', (why.length > 1 ? pl.path + ' – ' : '') + t))));
				bBox.appendChild(ul);
			}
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
					const had = ((st.binders || {}).places || []).map((x) => x.path);
					const to = (b.places || []).map((x) => x.path).filter((x) => !had.includes(x)).join(', ');
					window.FundusFiling.changed(to ? { n: 1, name: h.title || h.name || '', path: to } : null);   // the lists show it at once (1.3.1.3)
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
					const was = ((st.binders || {}).places || []).find((x) => x.id === binder);
					window.FundusFiling.changed(!on && was ? { text: tr('“{name}” taken out of “{path}”', { name: h.title || h.name || '', path: was.path }) } : null);   // the lists show it at once (1.3.1.3)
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
		/*
		 * What stands where on the sheet (1.3.6.36, PaperRoles): recipient and account, read only, and below each field the place it is from. The
		 * filing does not use it yet, so the sender's own field stays as it is and the one from the sheet is told below it when it is another.
		 */
		const paperBox = {};
		const paperSaid = {};
		function paperRow(k) {
			paperSaid[k] = el('div', 'fx-pd-said');
			paperSaid[k].hidden = true;
			rowOf[k].appendChild(paperSaid[k]);
		}
		function drawPaper(i) {
			const p = i.mail ? null : i.paper;
			const ok = !!p && p.state === 'ok';
			const say = (k, text) => {
				paperSaid[k].textContent = text;
				paperSaid[k].hidden = !text;
			};
			const from = ok ? { line: tr('from the line above the address'), head: tr('from the letterhead'), foot: tr('from the foot of the page'),
				bank: tr('the bank of this statement') }[p.fromFrom] || '' : '';
			const other = ok && p.from && p.from !== inp.sender.value;
			say('sender', !from ? '' : (other ? tr('On the sheet: {name}', { name: p.from }) + ' – ' : '') + from);
			rowOf.to.hidden = !p;
			rowOf.account.hidden = !ok || !p.account;
			if (!p) {
				return;
			}
			paperBox.to.textContent = ok && p.to ? p.to : tr('open');
			paperBox.to.classList.toggle('fx-pd-none', !ok || !p.to);
			say('to', !ok ? (p.state === 'wait' ? tr('This PDF is still being read for it') : tr('This PDF does not tell where its text stands'))
				: { address: tr('from the address field'), holder: tr('printed as account holder'), patient: tr('the patient named in the letter') }[p.toFrom]
					|| tr('no address field found'));
			paperBox.account.textContent = ok ? p.account + (p.holder ? ' · ' + p.holder : '') : '';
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
			if (k === 'sender') {
				paperRow('sender');
				['to', 'account'].forEach((p) => {
					fieldRow(p, p === 'to' ? tr('Recipient') : tr('Account'), paperBox[p] = el('div', 'fx-pd-paper'));
					rowOf[p].hidden = true;
					paperRow(p);
				});
			}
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
				if (k === 'private' || k === 'to' || k === 'account') {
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
			drawPaper(i);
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
			drawPaper({});   // the one before is not this one's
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
	window.FundusPropsKit = { el, low };   // for 03-place.js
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
/**
 * FILING BY EXAMPLE, the page's part (the server's: lib/Service/BinderAlike.php, with the rules).
 *
 *   FundusPlace.open(o)    the panel "File away": one way for all doors (the bar of a selection, right click in the document, stacks)
 *       o.tr, o.request(method, path, data), o.host(), o.doc { id, name }, o.more (ids that go to the same place), o.at (node to begin in), o.places (where it stands: [{ path }]),
 *       o.words (searched for), o.query (the search as typed), o.changed() (something moved: the list is to be fetched anew),
 *       o.word (marked in the document), o.anchor() (what must stay in view), o.next() (the next document, or null), o.done(res), o.closed()
 *   FundusPlace.word(t, must)  words marked in the document while the panel is open: a level of the order; must: what the others must have, too
 *   FundusPlace.stacks(o)  the inbox laid on stacks: o.tr, o.request, o.host(), o.node
 *
 * RULES (Jo, 1.3.6.7)
 *  1. The reader walks to the place as in the filing itself and says "File here". Nothing is asked before that: no fields, no names for parts of
 *     a paper, no rule to confirm. The words "rule", "criterion", "pattern" do not appear.
 *     A paper that has its place already begins there – to be corrected, not walked to.
 *  1a. The way does not end at the binder (1.3.6.14, Jo: "recipient, doctor, year … marked in the document, slim and intuitive"): the text of the paper
 *     stands below, a tap on a word in it is the next level – "Health › Recipient › Doctor › Year". Dates and numbers are told apart by Fundus, a
 *     name is asked for once ("What is …?"). A word of a name is enough; stroked over, it is taken as it is. With the mouse also in the document
 *     itself. Below the path: how the binder would be sorted. For a paper that lies there already only the order is changed, nothing is filed.
 *  1b. The first folder at the top is "Inbox – without a place" (Jo): a paper filed wrongly is put back there like into any other – gone into, "File here",
 *     "Undo", the next document. It alone goes, its fellows stay. (Not a button that acts at once: tried, turned down.) Not where stacks are laid out.
 *  2. Then he sees which papers went along and says of a paper that it does not belong – or that another one does. "Undo" takes all of it back.
 *  3. The document stays in view: the panel lies over the list, not over the paper (wide screens), and is a low sheet on the phone. No veil.
 *  4. The marker is one pen of one colour: what is marked must be on a paper for it to go there. A tap or a stroke marks, a tap takes away.
 *     A year is what changes: a tap makes it blue, and the papers go into tabs by the year read there (1.3.6.7); once more: a mark like any other.
 *     Where a mark stands counts, too: its place goes to the server with it (words before it in the text).
 *  5. Two that look alike at two places: both side by side, one tap on what tells them apart.
 *  6. The words the paper was searched and found with are marked from the start (1.3.6.9, Jo); the × takes them away. A search joined with
 *     AND, OR and brackets is taken over whole (lib/Service/BinderJoined.php).
 * Tests: ui/place.js, ui/order.js, ui/nc_place.js, ui/nc_refile.js, ui/nc_order.js
 */
(function () {
	'use strict';

	const { el, low } = window.FundusPropsKit;   // 01-binderpick.js
	const btn = (cls, text, run) => {
		const b = el('button', cls, text);
		b.type = 'button';
		b.addEventListener('click', run);
		return b;
	};
	const svg = (d, s) => '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
	const FOLDER = svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
	const TAB = svg('<path d="M4 9V6.5A1.5 1.5 0 0 1 5.500 5H10l1.500 4H20v9.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500z"/>');
	const PLUS = svg('<path d="M12 5v14M5 12h14"/>');
	const INBOX = svg('<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z"/>');
	const CLOCK = svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>');
	const STACK = svg('<rect x="4" y="9" width="13" height="11" rx="1.500"/><path d="M7 6h12.500a.5.5 0 0 1 .5.5V17M10 3h12.500"/>');
	const num = (n) => Number(n).toLocaleString();
	/** Words as they are compared: the server's Alike::norm(), as far as the marker needs it. */
	const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

	/** The way to a place, walked as in the filing: recent ones, steps, tabs, a new one with the tabs of another. */
	function walker(o, change) {
		const tr = o.tr;
		const box = el('div', 'fx-place-nav');
		const s = { nodes: [], recent: [], at: 0, inbox: false, adding: false, made: [] };
		const byId = (id) => s.nodes.find((n) => n.id === id) || null;
		const kids = (id) => s.nodes.filter((n) => n.parent === id);
		const wayOf = (id) => {
			const w = [];
			for (let n = byId(id), g = 0; n && g < 8; n = byId(n.parent), g++) {
				w.unshift(n);
			}
			return w;
		};
		/** The own node a place belongs to: "Taxes › 2026" with a year that made itself is "Taxes". */
		const nodeOf = (path) => {
			const w = String(path || '').split(' › ');
			for (; w.length; w.pop()) {
				const n = s.nodes.find((x) => x.path === w.join(' › '));
				if (n) {
					return n.id;
				}
			}
			return 0;
		};
		const go = (id) => {
			s.at = byId(id) ? id : 0;
			s.inbox = false;
			s.adding = false;
			draw();
			change();
		};
		const row = (icon, name, sub, run, id) => {
			const b = btn('fx-place-row', undefined, run);
			const i = el('span', 'fx-place-ic');
			i.innerHTML = icon;
			const t = el('span', 'fx-place-txt');
			t.appendChild(el('span', 'fx-place-name', name));
			if (sub) {
				t.appendChild(el('span', 'fx-place-sub', sub));
			}
			b.append(i, t);
			if (id) {
				b.dataset.node = id;
				b.appendChild(el('span', 'fx-place-go', '›'));
			}
			return b;
		};
		function draw() {
			box.textContent = '';
			const way = wayOf(s.at);
			const crumb = el('div', 'fx-place-crumb');
			const step = (label, id, here) => {
				const b = btn('fx-place-step' + (here ? ' fx-place-here' : ''), label, () => !here && go(id));
				return b;
			};
			crumb.appendChild(step(tr('Filing'), 0, !way.length && !s.inbox));
			if (s.inbox) {   // nothing below it
				crumb.append(el('span', 'fx-place-sep', '›'), step(tr('Inbox – without a place'), 0, true));
				box.appendChild(crumb);
				return;
			}
			way.forEach((n, i) => crumb.append(el('span', 'fx-place-sep', '›'), step(n.name, n.id, i === way.length - 1)));
			box.appendChild(crumb);
			const list = el('div', 'fx-place-list');
			if (!s.at && o.inbox) {   // rule 1b
				const b = row(INBOX, tr('Inbox – without a place'), '', () => {
					s.inbox = true;
					s.adding = false;
					draw();
					change();
				});
				b.classList.add('fx-place-inbox');
				b.appendChild(el('span', 'fx-place-go', '›'));
				list.appendChild(b);
			}
			if (!s.at && s.recent.length) {
				list.appendChild(el('div', 'fx-place-head', tr('Used lately')));
				s.recent.map(byId).filter(Boolean).slice(0, 4).forEach((n) => list.appendChild(row(CLOCK, n.name, n.depth > 1 ? n.path : '', () => go(n.id), n.id)));
				if (kids(0).length) {
					list.appendChild(el('div', 'fx-place-head', tr('All')));
				}
			}
			kids(s.at).forEach((n) => list.appendChild(row(s.at ? TAB : FOLDER, n.name, '', () => go(n.id), n.id)));
			const depth = way.length;
			if (depth < 5 && s.at >= 0) {
				list.appendChild(s.adding ? addForm(depth) : row(PLUS, depth ? tr('New tab …') : tr('New filing binder …'), '', () => {
					s.adding = true;
					draw();
					box.querySelector('.fx-place-new input').focus();
					box.querySelector('.fx-place-new').scrollIntoView({ block: 'nearest' });
				}));
			}
			box.appendChild(list);
		}
		function addForm(depth) {
			const f = el('form', 'fx-place-new');
			const inp = el('input', 'fx-pd-input');
			inp.type = 'text';
			inp.autocomplete = 'off';
			inp.placeholder = depth ? tr('Name of the tab') : tr('Name of the filing binder');
			inp.setAttribute('aria-label', inp.placeholder);
			f.appendChild(inp);
			// "Built like …": those that have tabs of their own – beside it first, the most likely model
			const model = s.nodes.filter((n) => kids(n.id).length && !wayOf(s.at).includes(n)).sort((a, b) => (b.parent === s.at) - (a.parent === s.at));
			const sel = el('select', 'fx-pd-select');
			if (model.length) {
				const first = el('option', '', tr('Without tabs'));
				first.value = '';
				sel.appendChild(first);
				model.forEach((n) => {
					const x = el('option', '', tr('The same tabs as “{name}”', { name: n.path }));
					x.value = n.id;
					sel.appendChild(x);
				});
				sel.setAttribute('aria-label', tr('Tabs in it'));
				f.appendChild(sel);
			}
			const err = el('div', 'fx-place-err');
			const line = el('div', 'fx-place-btns');
			const no = btn('fx-pd-no', tr('Cancel'), () => {
				s.adding = false;
				draw();
			});
			const yes = el('button', 'fx-pd-yes ' + (o.yesClass || ''), tr('Create'));
			yes.type = 'submit';
			line.append(no, yes);
			f.append(err, line);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				const name = inp.value.trim();
				if (!name || yes.disabled) {
					return;
				}
				const same = kids(s.at).find((n) => low(n.name) === low(name));
				if (same) {
					go(same.id);   // there already: gone into, not made twice
					return;
				}
				yes.disabled = true;
				try {
					const r = await o.request('POST', '/api/binders', { op: 'add', parent: s.at, name });
					s.made.push(r.id);
					if (sel.value) {
						const m = await o.request('POST', '/api/binders/alike', { op: 'same', node: r.id, other: Number(sel.value) });
						s.made.push(...m.made);
					}
					await load();
					go(r.id);
				} catch (x) {
					yes.disabled = false;
					err.textContent = x.message;
				}
			});
			return f;
		}
		async function load() {
			const r = await o.request('GET', '/api/binders?light=1');
			s.nodes = (r.nodes || []).filter((n) => n.id > 0 || n.auto);   // also tabs that made themselves from a name (BinderOrder::byTab())
			s.recent = (r.recent || []).filter((id) => id > 0);
			draw();
		}
		return { box, load, go, nodeOf, get at() { return s.at; }, get inbox() { return s.inbox; }, path: () => wayOf(s.at).map((n) => n.name).join(' › '), own: () => wayOf(s.at).filter((n) => n.id > 0).pop().name, up: () => (byId(s.at) || { parent: 0 }).parent, get made() { return s.made; }, clearMade() { s.made = []; } };
	}

	/** A paper in a list: its name, a tap shows how it begins; the button at the right judges it. */
	function paper(o, d, label, cls, run) {
		const li = el('li', 'fx-place-doc');
		const head = el('div', 'fx-place-docrow');
		const open = btn('fx-place-docname', undefined, async () => {
			const was = li.querySelector('.fx-place-peek');
			if (was) {
				was.remove();
				open.setAttribute('aria-expanded', 'false');
				return;
			}
			const peek = el('div', 'fx-place-peek', o.tr('Loading …'));
			li.appendChild(peek);
			open.setAttribute('aria-expanded', 'true');
			try {
				const r = await o.request('POST', '/api/binders/alike', { op: 'read', id: d.id });
				peek.textContent = r.lines.slice(0, 14).join('\n') || o.tr('Fundus cannot read any text in it.');
			} catch (e) {
				peek.textContent = e.message;
			}
		});
		open.setAttribute('aria-expanded', 'false');
		open.title = o.tr('Show how it begins');
		open.append(el('span', 'fx-place-name', d.name), el('span', 'fx-place-sub', [d.sub, d.file !== d.name ? d.file : ''].filter(Boolean).join(' · ')));
		head.appendChild(open);
		if (run) {
			head.appendChild(btn('fx-place-judge ' + cls, label, run));
		}
		li.appendChild(head);
		return li;
	}

	const YEAR = /^(?:19|20)\d\d$/;
	/** The year in a word: "2024", "31.12.2024", "2024/25"; '' without. */
	const yearIn = (t) => (String(t).match(/(?<!\d)(?:19|20)\d\d(?!\d)/) || [''])[0];
	/** Words marked in the document: a year alone is what changes. */
	const asMark = (t) => (YEAR.test(t.trim()) ? ['year', t.trim()] : ['text', t]);
	const sent = (m) => (m.at === undefined ? [m.k, m.v] : [m.k, m.v, m.at]);
	const pen = (tr, m) => el('mark', 'fx-place-mark' + (m.k === 'year' ? ' fx-place-year' : ''), m.k === 'year' ? tr('Year') + ' ' + m.v : m.label || m.v);
	/** "2022 (3), 2023 (1), without a year (1)" */
	const perYear = (tr, list) => list.map(([y, n]) => (y || tr('without a year')) + ' (' + num(n) + ')').join(', ');

	/** The lines of a paper as words to tap. @return {{el: Element, line: number, t: string, at: number, year: string}[]} at: words of the text before it */
	function wordsInto(page, lines) {
		const words = [];
		let before = 0;
		lines.forEach((l, i) => {
			const d = el('div', 'fx-place-line');
			l.split(/\s+/).filter(Boolean).forEach((t) => {
				const w = el('span', 'fx-place-word', t);
				w.dataset.i = words.length;
				words.push({ el: w, line: i, t, at: before, year: yearIn(t) });
				before += plain(t).split(' ').filter(Boolean).length;
				w.classList.toggle('fx-year', !!yearIn(t));
				d.append(w, ' ');
			});
			page.appendChild(d);
		});
		return words;
	}
	/** Where these words stand: [first, last] each. A person is called "Muster, Max", on the paper mostly "Max Muster" (1.3.6.32): either way. */
	function findIn(words, v) {
		const turned = /^([^,]+), ([^,]+)$/.exec(v);
		const as = findPlain(words, plain(v));
		return as.length || !turned ? as : findPlain(words, plain(turned[2] + ' ' + turned[1]));
	}
	function findPlain(words, want) {
		const out = [];
		for (let a = 0; want && a < words.length; a++) {
			for (let b = a, t = ''; b < words.length && b < a + 14 && words[b].line === words[a].line; b++) {
				t = plain(t + ' ' + words[b].t);
				if (t === want) {
					out.push([a, b]);
					break;
				}
				if (t.length > want.length) {
					break;
				}
			}
		}
		return out;
	}
	const unpaint = (words) => words.forEach((w) => w.el.classList.remove('fx-on', 'fx-on-a', 'fx-on-b', 'fx-on-y'));
	function paintSpan(words, [a, b], year) {
		for (let i = a; i <= b; i++) {
			words[i].el.classList.add('fx-on');
			words[i].el.classList.toggle('fx-on-y', !!year);
		}
		words[a].el.classList.add('fx-on-a');
		words[b].el.classList.add('fx-on-b');
	}
	/** A tap or a stroke over words of one line: run(first, last, tap). A finger that scrolls marks nothing. */
	function strokes(page, words, run) {
		const at = (e) => {
			const t = document.elementFromPoint(e.clientX, e.clientY);
			const w = t && t.closest('.fx-place-word');
			return w ? Number(w.dataset.i) : -1;
		};
		let from = -1;
		let last = -1;
		const trace = () => words.forEach((w, i) => w.el.classList.toggle('fx-trace', from >= 0 && i >= Math.min(from, last) && i <= Math.max(from, last)));
		page.addEventListener('pointerdown', (e) => {
			from = last = e.button === 0 ? at(e) : -1;
		});
		page.addEventListener('pointermove', (e) => {
			const i = from >= 0 ? at(e) : -1;
			if (i >= 0 && i !== last && words[i].line === words[from].line) {
				last = i;
				trace();
			}
		});
		const end = (e) => {
			const [a, b] = [from, last];
			from = -1;
			trace();
			if (a >= 0 && e.type === 'pointerup') {
				run(Math.min(a, b), Math.max(a, b), a === b);
			}
		};
		page.addEventListener('pointerup', end);
		page.addEventListener('pointercancel', end);
	}

	let now = null;   // the panel that is open

	function shell(o, cls, title) {
		if (now) {
			now.close();
		}
		const root = el('div', 'fx-place ' + cls);
		root.setAttribute('role', 'dialog');
		root.setAttribute('aria-label', title);
		const head = el('div', 'fx-pd-head');
		const h = el('h3', 'fx-pd-title', title);
		const x = btn('fx-pd-x', '×', () => api.close());
		x.setAttribute('aria-label', o.tr('Close'));
		head.append(h, x);
		const name = el('div', 'fx-pd-name');
		const body = el('div', 'fx-place-body');
		const say = el('div', 'fx-place-err');
		say.setAttribute('aria-live', 'polite');
		const foot = el('div', 'fx-place-foot');
		root.append(head, name, body, say, foot);
		const onKey = (e) => {
			if (e.key === 'Escape' && !document.querySelector('.fundus-ask-panel, .fx-place-menu')) {
				e.preventDefault();
				e.stopPropagation();
				api.close();
			} else if (root.contains(e.target)) {
				e.stopPropagation();   // the list's and the viewer's keys do not hear what is typed here
			}
		};
		// rule 3: over the list, where one is beside the document; else at the edge away from it
		const seat = () => {
			root.style.left = root.style.width = root.style.right = root.style.top = '';
			root.classList.remove('fx-place-side');
			if (cls.includes('fx-place-wide') || window.innerWidth < 700) {
				return;
			}
			const r = o.anchor && o.anchor() ? o.anchor().getBoundingClientRect() : null;
			if (r && r.width && window.innerWidth < 1000 && r.left < 300 && window.innerWidth - r.right < 300) {
				return;   // the document over the whole width of an upright iPad: a sheet from below, as on the phone
			}
			root.classList.add('fx-place-side');
			if (r && r.width && r.left >= 300) {
				root.style.left = '0';
				root.style.width = Math.min(r.left, 460) + 'px';
			} else if (r && r.width && window.innerWidth - r.right >= 300) {
				root.style.left = Math.max(r.right, window.innerWidth - 460) + 'px';
				root.style.right = '0';
			}
		};
		const api = {
			root, body, foot, h, name,
			say(t, busy) {
				say.textContent = t || '';
				say.classList.toggle('fx-place-busy', !!busy);
			},
			busy(on) {
				root.classList.toggle('fx-place-wait', on);
				// its parts, not the panel itself: an inert panel lets taps through. The click after a tap on a word fell on the
				// bar behind it and opened the properties (Safari on the phone, 1.3.6.32)
				[...root.children].forEach((n) => { n.inert = on; });
			},
			close() {
				if (now !== api) {
					return;
				}
				now = null;
				root.remove();
				window.removeEventListener('resize', seat);
				document.removeEventListener('keydown', onKey, true);
				if (o.closed) {
					o.closed();
				}
			},
			word: null,
		};
		now = api;
		(o.host ? o.host() : document.body).appendChild(root);
		seat();
		window.addEventListener('resize', seat);
		document.addEventListener('keydown', onKey, true);
		return api;
	}

	// ------------------------------------------------------------------ one paper (or several for the same place)

	function open(o) {
		const tr = o.tr;
		const p = shell(o, 'fx-place-one', tr('File away'));
		const more = o.more || [];
		const st = { res: null, out: [], ins: more.slice(), plus: o.word ? [asMark(o.word)] : [], made: [], marks: null };
		const post = (data) => o.request('POST', '/api/binders/alike', data);
		const nav = walker(Object.assign({ inbox: true }, o), () => st.view === 'nav' && toOrder());
		p.name.textContent = o.doc.name + (more.length ? ' ' + tr('and {n} more', { n: num(more.length) }) : '');
		let go = null;

		const run = async (f, text) => {
			p.busy(true);
			p.say(text || tr('Saving …'), true);
			try {
				await f();
				p.say('');
				return true;
			} catch (e) {
				p.say(e.message);
				return false;
			} finally {
				p.busy(false);
			}
		};
		/** After every step the list is built anew; what was moved is said, too (MOVED in js/app 15-select.js). */
		const told = (back) => {
			const r = st.res;
			const to = r ? r.way || r.path : '';
			const same = r && !r.inbox && !r.n && (o.places || []).length === 1 && o.places[0].path === to;
			const info = back ? { text: tr('Everything is back at its place.') } : r && !r.differ && to && !same ? { n: (r.n || 0) + 1 + (r.n ? 0 : more.length), name: o.doc.name, path: to } : null;
			if (o.changed) {
				o.changed(info);
			} else if (window.FundusFiling) {
				window.FundusFiling.changed(info);
			}
		};
		const own = () => st.plus.filter((m) => !m.auto);   // marked by the reader; the others came with the search
		const cut = (l) => l.map((m) => m.slice(0, 3));

		// ---- the way there, and on into the document (rule 1a)
		const ord = { at: -1, base: [], levels: [], taps: [], changed: false, way: [], tree: null, ask: 0 };
		if (o.word && YEAR.test(o.word.trim())) {
			ord.taps.push({ k: 'year', name: tr('Year'), v: o.word.trim() });
		}
		const pathBox = el('div', 'fx-ord');
		const fromBox = el('ul', 'fx-why');   // where the year and the names of the levels are from (1.3.6.16)
		const askBox = el('div', 'fx-ord-ask');
		askBox.setAttribute('aria-live', 'polite');
		const treeBox = el('div', 'fx-ord-preview');
		const textBox = el('div', 'fx-place-text');
		let words = null;   // the text of the paper: { el, line, t } per word
		const sameLevel = (a, b) => (a.k ? a.k === b.k : !b.k && low(a.name) === low(b.name));
		/** The order of the place gone to, with what was tapped so far. */
		async function toOrder() {
			const at = nav.at;
			p.root.classList.toggle('fx-place-tall', at !== 0);
			textBox.hidden = askBox.hidden = nav.inbox;   // nothing is sorted there
			if (!at || ord.at === at) {
				ord.at = at;
				paintOrder();
				return;
			}
			ord.at = at;
			let l = [];
			try {
				l = (await post({ op: 'order', id: o.doc.id, node: at })).levels;
			} catch (e) {
				p.say(e.message);
			}
			if (ord.at !== at) {
				return;
			}
			ord.levels = l;
			ord.changed = false;
			ord.taps.forEach(join);
			paintOrder();
		}
		function join(t) {
			const i = ord.levels.findIndex((x) => sameLevel(x, t));
			if (i >= 0) {
				ord.levels[i] = Object.assign({}, ord.levels[i], { v: t.v, more: t.more, pick: false });
			} else if (ord.levels.length < 6) {
				ord.levels.push(t);
			} else {
				p.say(tr('At most {n} levels.', { n: 6 }));
				return;
			}
			ord.changed = true;
		}
		const sentLevels = () => ord.levels.map((l) => ({ k: l.k || '', name: l.name, v: l.v || '', how: l.how, label: l.label, more: l.more, pick: !!l.pick,
			at: l.k === 'year' ? (st.plus.find((m) => m[0] === 'year') || [])[2] : undefined }));
		function paintOrder() {
			if (st.view !== 'nav') {
				return;
			}
			const mine = ++ord.ask;
			const none = nav.inbox || (!nav.at && !ord.taps.length);
			pathBox.hidden = fromBox.hidden = none;
			fromBox.textContent = '';
			(more.length ? [] : ord.levels).filter((l) => l.why && !l.v).forEach((l) => fromBox.appendChild(el('li', '', (l.is ? l.name + ' ' + l.is : l.name) + ': ' + l.why)));
			window.FundusOrder.path(pathBox, {
				tr, start: nav.at ? [nav.own()] : [], levels: nav.at ? ord.levels : ord.taps, hint: tr('tap in the text below …'),
				change: (l) => {
					// the year goes with its mark
					if (!l.some((x) => x.k === 'year')) {
						st.plus = st.plus.filter((m) => m[0] !== 'year');
					}
					ord.taps = ord.taps.filter((t) => l.some((x) => sameLevel(x, t)));
					if (nav.at) {
						ord.levels = l;
						ord.changed = true;
					} else {
						ord.taps = l;
					}
					paintOrder();
				},
				rename: async (l) => {
					const a = await window.FundusAsk({ tr, title: tr('Rename'), input: { value: l.name, label: tr('Name') }, ok: tr('Rename'), cancel: tr('Cancel') });
					const name = a.ok ? String(a.value || '').trim() : '';
					if (name && name !== l.name && await run(() => post({ op: 'level', a: l.k, b: name }))) {
						ord.levels.concat(ord.taps).filter((x) => x.k === l.k).forEach((x) => { x.name = name; });
						paintOrder();
					}
				},
			});
			light();
			paintGo();
			ord.way = [];
			if (!nav.at || !ord.levels.length) {
				treeBox.textContent = '';
				return;
			}
			treeBox.classList.add('fx-place-busy');
			setTimeout(async () => {
				if (mine !== ord.ask) {
					return;
				}
				let t = null;
				try {
					t = await post({ op: 'sorted', id: o.doc.id, node: nav.at, levels: sentLevels() });
				} catch (e) {
					t = null;
				}
				if (mine !== ord.ask) {
					return;
				}
				treeBox.classList.remove('fx-place-busy');
				treeBox.textContent = '';
				if (t && t.rows) {
					ord.way = t.way;
					ord.tree = t;
					showTree(treeBox, t);
				}
			}, 120);
		}
		function showTree(box, t) {
			if (t.rows.length) {
				box.appendChild(el('div', 'fx-place-head', tr('This is how it is sorted') + (t.pending ? ' (' + tr('still being counted') + ')' : '')));
				const b = el('div');
				window.FundusOrder.tree(b, t, { tr });
				box.appendChild(b);
			}
		}
		/** The words of the levels and marks light up in the text. */
		function light() {
			if (!words) {
				return;
			}
			unpaint(words);
			(nav.at ? ord.levels : ord.taps).forEach((l) => {
				const v = l.at === undefined ? l.v || l.is : '';
				const y = l.k === 'year' ? words.findIndex((w) => w.year === v) : -1;   // also inside a date
				const f = l.at !== undefined ? l.at : y >= 0 ? [y, y] : v ? findIn(words, v)[0] : null;
				if (f) {
					paintSpan(words, f, l.k === 'year');
				}
			});
		}
		/** Tapped or stroked over in the text, or marked with the mouse in the document itself. */
		async function pick(v, line, whole, span) {
			const old = (nav.at ? ord.levels : ord.taps).findIndex((l) => l.at && span && l.at[0] <= span[0] && l.at[1] >= span[1]);
			if (old >= 0) {   // tapped again: taken back
				const l = (nav.at ? ord.levels : ord.taps)[old];
				ord.taps = ord.taps.filter((x) => !sameLevel(x, l));
				if (l.k === 'year') {
					st.plus = st.plus.filter((m) => m[0] !== 'year');
				}
				if (nav.at) {
					const b = ord.base.find((x) => sameLevel(x, l));
					ord.levels = b ? ord.levels.map((x) => (x === l ? b : x)) : ord.levels.filter((x) => x !== l);
				}
				paintOrder();
				return;
			}
			let g = null;
			if (!await run(async () => { g = await post({ op: 'guess', id: o.doc.id, a: v, b: line, whole }); }, tr('Loading …'))) {
				return;
			}
			const at = words ? findIn(words, g.v).filter(([a, b]) => !span || (a <= span[1] && b >= span[0]))[0] || span : span;
			const add = (l) => {
				askBox.textContent = '';
				const t = Object.assign({ v: g.v }, l, at ? { at } : {});
				if (t.k === 'year') {
					const y = yearIn(g.v) || g.v;
					t.v = y;
					st.plus = st.plus.filter((m) => m[0] !== 'year').concat([at && words ? ['year', y, words[at[0]].at] : ['year', y]]);
				}
				ord.taps = ord.taps.filter((x) => !sameLevel(x, t)).concat([t]);
				if (nav.at) {
					const was = ord.levels.find((x) => sameLevel(x, t));
					if (was && !was.at) {
						ord.base = ord.base.filter((x) => !sameLevel(x, t)).concat([was]);
					}
					join(t);
					const now2 = ord.levels.find((x) => sameLevel(x, t));
					if (now2) {
						now2.at = t.at;
					}
				}
				paintOrder();
				pathBox.scrollIntoView({ block: 'nearest' });
			};
			if (!g.ask) {
				add(g.k ? { k: g.k, name: g.name } : { k: '', name: g.name, how: g.how, label: g.label });
				return;
			}
			ask(g, add);
		}
		const chip = (text, run2, cls) => btn('fx-ord-chip' + (cls ? ' ' + cls : ''), text, run2);
		function ask(g, add) {
			askBox.textContent = '';
			if (g.home) {
				askBox.append(el('div', 'fx-ord-q', tr('Does “{name}” belong to your household?', { name: g.v })));
				const line = el('div', 'fx-ord-chips');
				line.append(chip(tr('Yes'), () => {
					add(g.sug[0]);
					others(g.v);
				}, 'fx-ord-first'), chip(tr('No'), () => {
					g.home = false;
					ask(g, add);
				}));
				askBox.appendChild(line);
			} else {
				askBox.append(el('div', 'fx-ord-q', tr('What is “{name}”?', { name: g.v })));
				const line = el('div', 'fx-ord-chips');
				g.sug.forEach((x) => line.appendChild(chip(x.name, () => add(x))));
				const f = el('form', 'fx-ord-own');
				const inp = el('input', 'fx-pd-input');
				inp.type = 'text';
				inp.maxLength = 40;
				inp.autocomplete = 'off';
				inp.placeholder = tr('something else …');
				inp.setAttribute('aria-label', tr('Name it yourself'));
				const ok = el('button', 'fx-ord-chip', tr('OK'));
				ok.type = 'submit';
				f.append(inp, ok);
				f.addEventListener('submit', (e) => {
					e.preventDefault();
					const name = inp.value.trim();
					const known = g.sug.find((x) => low(x.name) === low(name));
					if (name) {
						add(known || { k: '', name });
					} else {
						inp.focus();
					}
				});
				line.appendChild(f);
				askBox.appendChild(line);
				const less = el('div', 'fx-place-links');
				less.append(btn('fx-pd-link', tr('Not a level: the others must have it, too'), () => {
					askBox.textContent = '';
					must(g.v);
				}), btn('fx-pd-link', tr('Cancel'), () => { askBox.textContent = ''; }));
				askBox.appendChild(less);
			}
			askBox.scrollIntoView({ block: 'nearest' });
		}
		/** The first of a household told: the others of the same name are offered. */
		async function others(v) {
			let r = null;
			try {
				r = await post({ op: 'home', a: v });
			} catch (e) {
				return;
			}
			if (!r || !(r.names || []).length || st.view !== 'nav' || askBox.childNodes.length) {
				return;
			}
			askBox.append(el('div', 'fx-ord-q', tr('Also in your household?')));
			const line = el('div', 'fx-ord-chips');
			r.names.forEach((n) => {
				const c = chip(n, () => {
					c.remove();
					const l = [ord.taps, ord.levels].map((x) => x.find((y) => y.k === 'person')).filter(Boolean);
					l.forEach((x) => { x.more = [...new Set((x.more || []).concat([n]))]; });
					if (!line.querySelector('.fx-ord-name1')) {
						askBox.textContent = '';
					}
					paintOrder();
				}, 'fx-ord-name1');
				line.appendChild(c);
			});
			line.appendChild(btn('fx-pd-link', tr('Done'), () => { askBox.textContent = ''; }));
			askBox.appendChild(line);
		}
		const must = (t) => {
			const m = asMark(t);
			st.plus = st.plus.filter((x) => (m[0] === 'year' ? x[0] !== 'year' : x[1] !== m[1])).concat([m]);
			toNav();
		};
		/** The text of the paper to tap in, read once. */
		async function text() {
			if (textBox.childNodes.length) {
				light();
				return;
			}
			let r = null;
			try {
				r = await post({ op: 'read', id: o.doc.id });
			} catch (e) {
				return;   // the panel files without it as well
			}
			textBox.textContent = '';
			if (!r.lines.length) {
				textBox.appendChild(el('div', 'fx-place-note', r.broken ? tr('The text inside this PDF is damaged, although it looks right. Fundus does not file by it. If text recognition is set up, the pages are read anew in the background.') : tr('Fundus cannot read any text in it.')));
				return;
			}
			textBox.appendChild(el('div', 'fx-place-head', tr('Sort further: tap a name, a number or a date')));
			const page = el('div', 'fx-place-page');
			words = wordsInto(page, r.lines);
			strokes(page, words, (a, b, tap) => pick(words.slice(a, b + 1).map((w) => w.t).join(' '), r.lines[words[a].line], !tap, [a, b]));
			textBox.appendChild(page);
			light();
		}
		function toNav() {
			st.view = 'nav';
			p.root.classList.toggle('fx-place-tall', nav.at !== 0);   // the document's text to tap in comes with the binder
			p.h.textContent = tr('File away');
			p.body.textContent = p.foot.textContent = '';
			if ((o.places || []).length) {
				const here = el('div', 'fx-place-now');
				here.append(el('span', 'fx-place-sub', tr('Lies in')), el('span', 'fx-place-name', o.places.map((x) => x.path).join(', ')));
				p.body.appendChild(here);
				// why (1.3.6.16): from the server, by the very rules that put it there
				const why = el('ul', 'fx-why');
				p.body.appendChild(why);
				if (!more.length) {
					post({ op: 'why', id: o.doc.id }).then((r) => {
						const list = (r.places || []).filter((x) => (x.why || []).length);
						list.forEach((x) => x.why.forEach((t) => why.appendChild(el('li', '', (list.length > 1 ? x.path + ' – ' : '') + t))));
					}).catch(() => {});
				}
			}
			const req = st.plus.filter((m) => m[0] !== 'year');
			if (req.length) {
				const by = el('div', 'fx-place-by');
				by.appendChild(el('span', 'fx-place-sub', tr('Must be on the others, too')));
				req.forEach((m) => {
					const c = pen(tr, { k: m[0], v: m[1], label: m[3] });
					const x = btn('fx-place-markx', '×', () => {
						st.plus.splice(st.plus.indexOf(m), 1);
						toNav();
					});
					x.setAttribute('aria-label', tr('Take away “{name}”', { name: m[1] }));
					c.appendChild(x);
					by.appendChild(c);
				});
				const n = el('div', 'fx-place-sub fx-place-count');
				p.body.append(by, n);
				post({ op: 'count', id: o.doc.id, marks: cut(req.filter((m) => !m.auto)), also: cut(req.filter((m) => m.auto)) }).then((c) => {
					n.textContent = c.enough ? c.n === 1 ? tr('1 other document has this') : tr('{n} other documents have this', { n: num(c.n) }) : '';
				}).catch(() => {});
			}
			p.body.append(nav.box, pathBox, fromBox, askBox, treeBox, textBox);
			go = btn('fx-pd-yes fx-place-main ' + (o.yesClass || ''), tr('File here'), () => (nav.inbox ? toInbox() : inPlace() && !own().length ? arrange() : file({})));
			p.foot.appendChild(go);
			toOrder();
			text();
		}
		const inPlace = () => (o.places || []).length > 0 && !more.length && nav.at === nav.nodeOf(o.places[0].path);
		/** Rule 1b: out of all its places. */
		const toInbox = () => run(async () => {
			const r = await post({ op: 'inbox', ids: [o.doc.id].concat(more) });
			st.res = { token: r.token, id: o.doc.id, node: 0, path: tr('Inbox – without a place'), n: 0, docs: [], near: [], marks: [], vague: false, years: null, year: null, else: 0, only: true, inbox: true };
			told();
			toDone();
			if (o.done) {
				o.done(st.res);
			}
		});
		/** It lies there already: only how the binder is sorted, and whose names stand on this paper. */
		const arrange = () => run(async () => {
			st.res = await post({ op: 'arrange', id: o.doc.id, node: nav.at, levels: sentLevels() });
			told();
			toDone();
			if (o.done) {
				o.done(st.res);
			}
		});
		function paintGo() {
			if (go) {
				if (nav.inbox) {
					go.disabled = !more.length && !(o.places || []).length;   // it lies there already
					go.textContent = tr('File here');
					go.title = '';
					return;
				}
				// where it lies already there is nothing to file, only what was marked or sorted to apply
				const same = inPlace();
				go.disabled = !nav.at || (same && !own().length && !ord.changed);
				go.textContent = same ? tr('Apply') : tr('File here');
				go.title = nav.at ? nav.path() : '';
			}
		}
		/** Files, or files anew after a judgement: the step before is taken back by the server. */
		const file = (c) => run(async () => {
			const data = { op: 'file', id: o.doc.id, node: st.res ? st.res.tab || st.res.node : nav.at, in: st.ins, out: st.out, made: nav.made, plus: st.byMark ? [] : cut(own()), also: cut(st.plus.filter((m) => m.auto)) };
			if (st.byMark && !st.res && own().length) {
				data.marks = cut(own());   // chosen in the marker: these, not a guess beside them
			}
			if (c.marks || st.marks) {
				data.marks = c.marks || st.marks;
			}
			if (ord.changed) {
				data.levels = sentLevels();
			}
			if (st.res) {
				data.token = st.res.token;
			}
			const r = await post(data);
			if (c.marks) {
				st.marks = c.marks;
			}
			st.res = r;
			told();
			r.differ ? toDiffer() : toDone();
			if (o.done) {
				o.done(r);
			}
		}, st.res ? '' : tr('Looking for others like it …'));

		// ---- what went along (rule 2)
		function toDone() {
			const r = st.res;
			p.root.classList.remove('fx-place-tall');
			st.view = 'done';
			p.body.textContent = p.foot.textContent = '';
			p.h.textContent = r.only && !r.inbox ? tr('Sorted') : tr('Filed');
			p.body.appendChild(el('div', 'fx-place-to', [r.path].concat(r.inbox ? [] : ord.way.length ? ord.way : r.year ? [r.year] : []).join(' › ')));
			if (ord.changed && ord.tree && !r.inbox) {
				showTree(p.body, ord.tree);
			}
			if (r.years) {
				p.body.appendChild(el('div', 'fx-place-note fx-place-years', tr('By year: {list}', { list: perYear(tr, r.years) })));
				if (r.years.some(([y]) => !y)) {
					p.body.appendChild(el('div', 'fx-place-note', tr('Those without a year stay in the tab above.')));
				}
			}
			const section = (text, list, label, cls, judge) => {
				p.body.appendChild(el('div', 'fx-place-head', text));
				const ul = el('ul', 'fx-place-docs');
				list.forEach((d) => ul.appendChild(paper(o, d, label, cls, () => judge(d))));
				p.body.appendChild(ul);
			};
			if (r.left) {
				// those beside it in the old tab did not follow (1.3.6.20): said, and taken along with one tap
				const l = el('div', 'fx-place-note fx-place-left', r.left.n === 1 ? tr('1 document beside it stayed in “{path}”.', { path: r.left.path }) : tr('{n} documents beside it stayed in “{path}”.', { n: num(r.left.n), path: r.left.path }));
				const b = btn('fx-pd-link', tr('Take them along'), () => run(async () => {
					const w = r.left;
					await post({ op: 'along', id: o.doc.id, ids: w.ids });
					r.left = null;
					l.textContent = '✓ ' + (w.n === 1 ? tr('1 document moved along') : tr('{n} documents moved along', { n: num(w.n) }));
					const i = { n: w.n, name: tr('1 document'), path: r.way || r.path };
					(o.changed || window.FundusFiling.changed)(i);
				}));
				l.append(' ', b);
				p.body.appendChild(l);
			}
			if (r.n) {
				section(r.n === 1 ? tr('1 more like it went along') : tr('{n} more like it went along', { n: num(r.n) }), r.docs, tr('Does not belong'), 'fx-place-no', (d) => {
					st.out.push(d.id);
					st.ins = st.ins.filter((x) => x !== d.id);
					file({});
				});
				if (r.n > r.docs.length) {
					p.body.appendChild(el('div', 'fx-place-note', tr('… and {n} more', { n: num(r.n - r.docs.length) })));
				}
			} else if (!r.only) {
				p.body.appendChild(el('div', 'fx-place-note', r.vague ? tr('Fundus found nothing on it to recognise others by. Mark what must be on them, or leave it at this one.')
					: tr('No others like it yet. Those to come will be filed here by themselves.')));
			}
			if (r.near.length) {
				section(tr('Perhaps these, too?'), r.near, tr('Belongs here'), 'fx-place-yes', (d) => {
					st.ins.push(d.id);
					st.out = st.out.filter((x) => x !== d.id);
					file({});
				});
			}
			if (r.else) {
				p.body.appendChild(el('div', 'fx-place-note', r.else === 1 ? tr('1 more like it has its place elsewhere and stays there.') : tr('{n} more like it have their place elsewhere and stay there.', { n: num(r.else) })));
			}
			if (r.marks.length || r.vague) {
				const m = el('div', 'fx-place-by');
				if (r.marks.length && !r.vague) {
					m.appendChild(el('span', 'fx-place-sub', tr('Recognised by')));
					r.marks.forEach((x) => m.appendChild(pen(tr, x)));
				}
				m.appendChild(btn('fx-pd-link', tr('Mark it yourself …'), toMark));
				p.body.appendChild(m);
			}
			if (r.marks.length && !r.vague && !r.years) {
				p.body.appendChild(btn('fx-pd-link', tr('File by year …'), toMark));
			}
			p.foot.append(btn('fx-pd-no', tr('Undo'), undo));
			const nx = o.next ? o.next(st.res) : null;
			if (nx) {
				p.foot.append(btn('fx-pd-no', tr('Done'), () => p.close()), btn('fx-pd-yes ' + (o.yesClass || ''), tr('Next document'), () => nx(nav.up())));
			} else {
				p.foot.append(btn('fx-pd-yes ' + (o.yesClass || ''), tr('Done'), () => p.close()));
			}
		}
		const undo = () => run(async () => {
			await post({ op: 'undo', token: st.res.token });
			st.res = st.marks = null;
			st.out = [];
			st.ins = more.slice();
			nav.clearMade();
			await nav.load();
			ord.at = -1;
			told(true);
			toNav();
			nav.go(nav.at);
		});

		// ---- the marker (rule 4)
		async function toMark() {
			let r = null;
			if (!await run(async () => { r = await post({ op: 'read', id: o.doc.id }); }, tr('Loading …'))) {
				return;
			}
			st.view = 'mark';
			p.root.classList.add('fx-place-tall');
			p.h.textContent = tr('What must be on it');
			p.body.textContent = p.foot.textContent = '';
			const marks = st.res ? (st.res.marks || []).map((m) => ({ k: m.k, v: m.v, label: m.label, at: m.at })) : st.plus.map((m) => ({ k: m[0], v: m[1], at: m[2], label: m[3], auto: m.auto }));
			const chips = el('div', 'fx-place-by');
			const count = el('div', 'fx-place-count');
			count.setAttribute('aria-live', 'polite');
			const page = el('div', 'fx-place-page');
			p.body.append(el('div', 'fx-place-note', r.lines.length ? tr('Tap or stroke over the words that all of them have in common.') + ' ' + tr('A year turns blue: the documents then go into tabs by the year that stands there.')
				: tr('Fundus cannot read any text in it.')), chips, count, page);
			const words = wordsInto(page, r.lines);
			const spans = new Map();   // mark → [from, to] in words
			const find = (v, at) => {
				const all = finds(v);
				return all.sort((x, y) => Math.abs(words[x[0]].at - at) - Math.abs(words[y[0]].at - at))[0] || null;
			};
			const finds = (v) => findIn(words, v);
			/** The word a year stands in, the nearest to its place. */
			const findYear = (m) => words.map((w, i) => [w, i]).filter(([w]) => w.year === m.v).sort((x, y) => Math.abs(x[0].at - m.at) - Math.abs(y[0].at - m.at)).map(([, i]) => [i, i])[0] || null;
			marks.forEach((m) => {
				const at = m.k === 'year' ? findYear(m) : m.k === 'text' || m.k === 'sender' ? find(m.v, m.at > 0 ? m.at : 0) : null;
				if (at) {
					spans.set(m, at);
				}
			});
			let timer = 0;
			let ask = 0;
			const list = (auto) => marks.filter((m) => auto === undefined || !!m.auto === auto).map(sent);
			const paint = () => {
				unpaint(words);
				spans.forEach((at, m) => paintSpan(words, at, m.k === 'year'));
				chips.textContent = '';
				marks.forEach((m) => {
					const c = pen(tr, m);
					const x = btn('fx-place-markx', '×', () => drop(m));
					x.setAttribute('aria-label', tr('Take away “{name}”', { name: m.label || m.v }));
					c.appendChild(x);
					chips.appendChild(c);
				});
				ok.disabled = !!st.res && !marks.length;
				clearTimeout(timer);
				const mine = ++ask;
				count.classList.add('fx-place-busy');
				timer = setTimeout(async () => {
					let c = null;
					try {
						c = marks.length ? await post({ op: 'count', id: o.doc.id, marks: list(false), also: list(true) }) : { n: 0, enough: false };
					} catch (e) {
						c = null;
					}
					if (mine === ask) {
						count.classList.remove('fx-place-busy');
						count.textContent = !c ? '' : !c.enough ? tr('That alone says too little – mark one more thing.') : c.n === 1 ? tr('1 other document has this') : tr('{n} other documents have this', { n: num(c.n) });
						if (c && c.enough && c.years) {
							count.appendChild(el('div', 'fx-place-sub', tr('By year: {list}', { list: perYear(tr, c.years) })));
						}
					}
				}, 350);
			};
			const drop = (m) => {
				spans.delete(m);
				marks.splice(marks.indexOf(m), 1);
				paint();
			};
			const mark = (a, b) => {
				if (a === b && words[a].year) {   // a year alone: what changes; one of them only
					const was = marks.find((m) => m.k === 'year');
					if (was) {
						spans.delete(was);
						marks.splice(marks.indexOf(was), 1);
					}
					const y = { k: 'year', v: words[a].year, at: words[a].at };
					marks.push(y);
					spans.set(y, [a, b]);
					paint();
					return;
				}
				text(a, b);
			};
			const text = (a, b) => {
				// joined with what is marked beside it in the same line; what lies inside is taken in
				[...spans].forEach(([m, [x, y]]) => {
					if ((m.k !== 'year' || (x >= a && x <= b)) && words[x].line === words[a].line && x <= b + 1 && y >= a - 1) {
						a = Math.min(a, x);
						b = Math.max(b, y);
						spans.delete(m);
						marks.splice(marks.indexOf(m), 1);
					}
				});
				const m = { k: 'text', v: words.slice(a, b + 1).map((w) => w.t).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), at: words[a].at };
				if (plain(m.v)) {
					marks.push(m);
					spans.set(m, [a, b]);
				}
				paint();
			};
			strokes(page, words, (a, b, tap) => {
				const on = tap ? [...spans].find(([, [x, y]]) => a >= x && a <= y) : null;
				if (on && on[0].k === 'year') {
					drop(on[0]);
					text(a, a);   // once more: it must be this very year
				} else if (on) {
					drop(on[0]);
				} else {
					mark(a, b);
				}
			});
			const ok = btn('fx-pd-yes ' + (o.yesClass || ''), tr('Apply'), () => {
				if (!st.res) {
					st.plus = marks.map((m) => Object.assign([m.k, m.v, m.at, m.label].filter((x, i) => i < 2 || x !== undefined || m.label), { auto: m.auto }));
					st.byMark = marks.length > 0;
					if (nav.at && marks.length && (o.places || []).length && nav.at === nav.nodeOf(o.places[0].path)) {
						file({});   // it has its place: corrected at once
					} else {
						toNav();
					}
					return;
				}
				st.out = [];   // judged by other marks: they are seen anew
				file({ marks: list() });
			});
			p.foot.append(btn('fx-pd-no', tr('Back'), () => (st.res ? toDone() : toNav())), ok);
			st.mark = (t) => {
				const [k, v] = asMark(t);
				const old = marks.find((m) => m.k === 'year');
				if (k === 'year' && old) {
					drop(old);
				}
				marks.push({ k, v });
				const f = k === 'year' ? findYear({ v, at: 0 }) : find(t, 0);
				if (f) {
					spans.set(marks[marks.length - 1], f);
					marks[marks.length - 1].at = words[f[0]].at;
				}
				paint();
			};
			paint();
		}

		// ---- two that look alike (rule 5)
		function toDiffer() {
			const d = st.res.differ;
			st.view = 'differ';
			p.h.textContent = tr('What tells them apart?');
			p.body.textContent = p.foot.textContent = '';
			p.body.appendChild(el('div', 'fx-place-note', tr('This document looks like those in “{path}”. Tap what makes the difference.', { path: d.path })));
			const answer = (a, b, whole) => run(async () => {
				st.res = Object.assign({ near: [], else: 0 }, await post({ op: 'differ', id: o.doc.id, node: st.res.tab || st.res.node, other: d.node, a, b, whole, token: st.res.token, made: nav.made, levels: ord.changed ? sentLevels() : undefined }));
				st.marks = st.res.marks.map(sent);
				told();
				toDone();
			});
			const t = el('div', 'fx-place-two');
			const col = (head, doc) => {
				const c = el('div', 'fx-place-col');
				c.append(el('span', 'fx-place-sub', head), el('span', 'fx-place-name', doc ? doc.name : ''));
				return c;
			};
			t.append(col(tr('This document'), d.mine || o.doc), col(d.path, d.other));
			p.body.appendChild(t);
			d.spots.forEach((s) => {
				const b = btn('fx-place-spot', undefined, () => answer(s.a, s.b, false));
				b.append(el('span', s.a ? '' : 'fx-place-none', s.a || tr('not on it')), el('span', s.b ? '' : 'fx-place-none', s.b || tr('not on it')));
				p.body.appendChild(b);
			});
			if (!d.spots.length) {
				p.body.appendChild(el('div', 'fx-place-note', tr('Fundus finds no difference in the text of the two.')));
			}
			const all = el('div', 'fx-place-links');
			all.append(btn('fx-pd-link', tr('No difference – all of them belong to “{path}”', { path: st.res.path }), () => answer('', '', true)),
				btn('fx-pd-link', tr('Only this one, the others stay where they are'), () => {
					delete st.res.differ;
					st.res.near = [];
					st.only = true;
					toOnly();
				}));
			p.body.appendChild(all);
			p.foot.append(btn('fx-pd-no', tr('Undo'), undo));
		}
		function toOnly() {
			toDone();
			p.body.querySelectorAll('.fx-place-note, .fx-place-by').forEach((n) => n.remove());
			p.body.appendChild(el('div', 'fx-place-note', tr('Only this document was filed here.')));
		}

		p.word = (t, whole) => {
			if (st.view === 'mark') {
				st.mark(t);
			} else if (st.view === 'done') {
				toMark().then(() => st.view === 'mark' && st.mark(t));   // seen first, applied then
			} else if (st.view === 'nav') {
				if (whole && !YEAR.test(t)) {
					must(t);
				} else {
					pick(t, t, true);
				}
			}
		};
		toNav();
		run(async () => {
			// where it stands is asked anew: the entry of the list may be older than the filing (just read in, filed on another device)
			const [now1, , found] = await Promise.all([more.length ? null : o.request('GET', '/api/binders/doc?id=' + o.doc.id).catch(() => null), nav.load(),
				(o.words || []).length || o.query ? post({ op: 'words', id: o.doc.id, a: o.query || '', words: o.words || [] }).catch(() => null) : null]);
			if (now1 && now1.places) {
				o.places = now1.places.filter((x) => x.path);
			}
			if (found && found.find) {   // joined with AND and OR: the whole of it, and nothing guessed beside it
				st.plus = [['find', found.find]].concat(st.plus);
				st.byMark = true;
			} else if (found) {   // rule 6
				st.plus = found.words.filter((w) => !st.plus.some((m) => plain(m[1]) === plain(w))).map((w) => Object.assign(['text', w, -1], { auto: true })).concat(st.plus);
			}
			toNav();
			const at = o.at || ((o.places || []).length ? nav.nodeOf(o.places[0].path) : 0);
			nav.go(at);
		}, tr('Loading …'));
		return p;
	}

	// ------------------------------------------------------------------ stacks

	function stacks(o) {
		const tr = o.tr;
		const p = shell(o, 'fx-place-wide', tr('Lay out in stacks'));
		const post = (data) => o.request('POST', '/api/binders/alike', data);
		const nav = walker(o, () => paint());
		let data = null;
		let on = null;     // the stack taken up
		let last = null;   // filed last: { token, text }
		const left = el('div', 'fx-place-stacks');
		const right = el('div', 'fx-place-target');
		const cols = el('div', 'fx-place-cols');
		cols.append(left, right);
		p.body.append(cols);
		const undoBtn = btn('fx-pd-no', tr('Undo'), () => act(async () => {
			await post({ op: 'undo', token: last.token });
			last = null;
			await load();
		}));
		const go = btn('fx-pd-yes ' + (o.yesClass || ''), tr('File here'), () => on && nav.at && file(on, nav.at));
		const back = btn('fx-pd-no fx-place-back', tr('Back'), () => take(null));
		p.foot.append(back, undoBtn, go);

		const act = async (f, text) => {
			p.busy(true);
			p.say(text || tr('Saving …'), true);
			try {
				await f();
				p.say(last ? last.text : '');
			} catch (e) {
				p.say(e.message);
			} finally {
				p.busy(false);
				paint();
			}
		};
		async function load() {
			data = await post({ op: 'stacks', node: o.node || 0 });
			on = null;
			await nav.load();
			draw();
		}
		const file = (s, node) => act(async () => {
			const r = await post({ op: 'file', id: s.id, node, marks: s.marks, made: nav.made });
			nav.clearMade();
			last = { token: r.token, text: r.n ? tr('{n} documents filed in “{path}”', { n: num(r.n + 1), path: r.path }) : tr('1 document filed in “{path}”', { path: r.path }) };
			if (window.FundusFiling) {
				window.FundusFiling.changed();
			}
			data.stacks = data.stacks.filter((x) => x !== s);
			data.total -= s.n;
			on = null;
			draw();
		});
		const take = (s) => {
			on = on === s ? null : s;
			draw();
			if (on && window.innerWidth < 700) {
				p.body.scrollTop = 0;
			}
		};
		function draw() {
			left.textContent = '';
			if (!data) {
				return;
			}
			p.name.textContent = (data.total === 1 ? tr('1 document in the inbox') : tr('{n} documents in the inbox', { n: num(data.total) }))
				+ (data.stacks.length ? ' · ' + (data.stacks.length === 1 ? tr('1 stack') : tr('{n} stacks', { n: num(data.stacks.length) })) : '')
				+ (data.pending ? ' · ' + tr('still being counted') : '');
			if (!data.stacks.length) {
				left.appendChild(el('div', 'fx-place-note', tr('No documents that look alike lie here. File the others one by one.')));
			}
			data.stacks.forEach((s) => {
				const c = el('div', 'fx-place-stack' + (s === on ? ' fx-place-on' : ''));
				const b = btn('fx-place-row', undefined, () => !c.fxDragged && take(s));
				b.setAttribute('aria-pressed', s === on ? 'true' : 'false');
				const i = el('span', 'fx-place-ic');
				i.innerHTML = STACK;
				const t = el('span', 'fx-place-txt');
				t.append(el('span', 'fx-place-name', s.name), el('span', 'fx-place-sub', s.sub));
				b.append(i, t, el('span', 'fx-place-n', num(s.n)));
				c.appendChild(b);
				if (s === on) {
					const ul = el('ul', 'fx-place-docs');
					s.docs.forEach((d) => ul.appendChild(paper(o, d)));
					if (s.n > s.docs.length) {
						ul.appendChild(el('li', 'fx-place-note', tr('… and {n} more', { n: num(s.n - s.docs.length) })));
					}
					c.appendChild(ul);
				}
				drag(c, b, s);
				left.appendChild(c);
			});
			right.textContent = '';
			right.append(el('div', 'fx-place-head', on ? tr('Where does this stack go?') : tr('Tap a stack, or drag it to its place')), nav.box);
			paint();
		}
		function paint() {
			p.root.classList.toggle('fx-place-has', !!on);
			go.disabled = !on || !nav.at;
			undoBtn.hidden = !last;
			back.hidden = !on;
		}
		/** With the mouse or a pen: onto a binder or tab at the right. Fingers scroll the list; they tap. */
		function drag(card, b, s) {
			b.addEventListener('pointerdown', (e) => {
				if (e.button !== 0 || e.pointerType === 'touch') {
					return;
				}
				const x0 = e.clientX;
				const y0 = e.clientY;
				let g = null;
				let over = null;
				let open1 = 0;
				const hit = (ev) => {
					const n = document.elementFromPoint(ev.clientX, ev.clientY);
					return n && n.closest('.fx-place-target [data-node]');
				};
				const move = (ev) => {
					if (!g && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) {
						return;
					}
					if (!g) {
						g = el('div', 'fx-place-ghost', s.name + ' · ' + num(s.n));
						p.root.appendChild(g);
					}
					ev.preventDefault();
					g.style.transform = 'translate(' + (ev.clientX + 12) + 'px,' + (ev.clientY + 8) + 'px)';
					const n = hit(ev);
					if (n !== over) {
						over && over.classList.remove('fx-place-over');
						n && n.classList.add('fx-place-over');
						over = n;
						clearTimeout(open1);
						// held over a binder: it opens, as folders do in the Finder
						open1 = n ? setTimeout(() => nav.go(Number(n.dataset.node)), 900) : 0;
					}
				};
				const end = (ev) => {
					document.removeEventListener('pointermove', move);
					document.removeEventListener('pointerup', end);
					document.removeEventListener('pointercancel', end);
					clearTimeout(open1);
					if (!g) {
						return;
					}
					g.remove();
					card.fxDragged = true;
					setTimeout(() => { card.fxDragged = false; }, 0);
					over && over.classList.remove('fx-place-over');
					const n = ev.type === 'pointerup' ? hit(ev) : null;
					const onto = ev.type === 'pointerup' && !n && document.elementFromPoint(ev.clientX, ev.clientY);
					if (n) {
						file(s, Number(n.dataset.node));
					} else if (onto && onto.closest('.fx-place-target') && nav.at) {
						file(s, nav.at);   // let go in the open binder itself
					}
				};
				document.addEventListener('pointermove', move);
				document.addEventListener('pointerup', end);
				document.addEventListener('pointercancel', end);
			});
			b.addEventListener('dragstart', (e) => e.preventDefault());
		}
		paint();
		act(load, tr('Laying the documents on stacks …'));
		return p;
	}

	/** The menu of the right click in a document. items: [label, run]. */
	function menu(x, y, items, host) {
		document.querySelectorAll('.fx-place-menu').forEach((n) => n.remove());
		const m = el('div', 'fx-place-menu');
		m.setAttribute('role', 'menu');
		const shut = () => {
			m.remove();
			document.removeEventListener('pointerdown', away, true);
			document.removeEventListener('keydown', key, true);
		};
		const away = (e) => !m.contains(e.target) && shut();
		const key = (e) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				shut();
			}
		};
		items.forEach(([label, run]) => {
			const b = btn('fx-place-menurow', label, () => {
				shut();
				run();
			});
			b.setAttribute('role', 'menuitem');
			b.addEventListener('pointerdown', (e) => e.preventDefault());   // the selection stays
			m.appendChild(b);
		});
		host.appendChild(m);
		m.style.left = Math.max(8, Math.min(x, window.innerWidth - m.offsetWidth - 8)) + 'px';
		m.style.top = Math.max(8, Math.min(y, window.innerHeight - m.offsetHeight - 8)) + 'px';
		document.addEventListener('pointerdown', away, true);
		document.addEventListener('keydown', key, true);
	}

	window.FundusPlace = {
		open, stacks, menu,
		isOpen: () => !!now && !!now.word,
		word: (t, must) => !!(now && now.word) && (now.word(t, must), true),
		close: () => now && now.close(),
	};
})();
