//@@ collect.js – the collect dialog: building it, kinds, folder list
	window.FundusCollect = function (o) {
		const tr = o.tr;
		// Whatever is saved from here carries the time zone of this device: the server's own idea of it may be missing, then clips were
		// saved an hour or two early (1.3.6.2, THE TIME A CLIP IS SAVED AT in CollectService). One place for all kinds, mails too.
		const send = o.request;
		o = Object.assign({}, o, {
			request: (method, path, data) => {
				let zone = '';
				try {
					zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
				} catch (e) {
					// without: the server's
				}
				return send(method, path, method === 'POST' && /^\/api\/collect(\/mail)?$/.test(path) ? Object.assign({ zone }, data) : data);
			},
		});
		const st = {
			kind: 'page', folders: [], base: '/Fundus', pageOk: true, loaded: 0, busy: false, done: null, tick: 0, saveLabel: '',
			uploads: [], searchSeq: 0, found: [], listOpen: false, listTyped: false, active: -1,
			docMode: (function () { try { return localStorage.getItem(DOCMODE_KEY) === 'clip' ? 'clip' : 'orig'; } catch (e) { return 'orig'; } }()),
			docName: '', docTitle: '', importing: null,   // a document converted into a clip: its file's name, the file sent to MiniMark
			photos: [], photoMd: null,   // "Photos": the prepared photos ({name, src, size, cap}), the clip made of them
			folderAuto: true,   // the folder is still the suggestion (from the web address), not typed or picked
			browser: null,   // page content from the bookmarklet: {html, selection}
		};
		try {
			const k = localStorage.getItem(KIND_KEY);
			if (KINDS.some((x) => x[0] === k)) {
				st.kind = k;
			}
		} catch (e) {
			// keep the default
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

		// ------------------------------------------------------------------ build

		const form = el('div', 'fx-col');
		const doneBox = el('div', 'fx-col-done');
		doneBox.hidden = true;
		o.body.append(form, doneBox);

		// Kind first: it decides which fields follow. Buttons, as the kinds in the filter (1.0.4.58 – the
		// drop-down is gone again: the top part folds away while writing, so there is room)
		const kindRow = el('div', 'fx-col-kinds');
		const kindBox = el('div', 'fx-col-modes fx-col-kindbtns');
		kindBox.setAttribute('role', 'group');
		kindBox.setAttribute('aria-label', tr('Type'));
		const kindOpt = {};
		KINDS.filter(([id]) => id !== 'file' || window.FundusFile).forEach(([id, label]) => {
			const b = el('button', 'fx-col-mode', tr(label));
			b.type = 'button';
			b.dataset.kind = id;
			b.setAttribute('aria-pressed', 'false');
			b.addEventListener('click', () => {
				setKind(id);
				if (id === 'file' && filing) {
					filing.open('', 0);   // the binders as they are now
				}
			});
			kindOpt[id] = b;
			kindBox.appendChild(b);
		});
		kindRow.append(el('span', 'fx-col-label', tr('Type')), kindBox);

		// Folder: field with a list below (used lately first; typing searches folders; a new name → new folder)
		const mRow = el('div', 'fx-col-mrow');
		const mLabel = el('label', 'fx-col-label', tr('Folder'));
		const mBox = el('div', 'fx-col-mbox');
		const mInput = el('input', 'fx-col-input fx-col-minput');
		mInput.type = 'text';
		mInput.autocomplete = 'off';
		mInput.spellcheck = false;
		mInput.setAttribute('autocapitalize', 'off');
		mInput.placeholder = tr('e.g. Heise or /Work/Clips');
		mInput.id = 'fx-col-folder-' + Math.random().toString(36).slice(2, 8);
		mLabel.htmlFor = mInput.id;
		const mList = el('div', 'fx-col-list');
		mList.hidden = true;
		mList.setAttribute('role', 'listbox');
		mList.addEventListener('mousedown', (e) => e.preventDefault());   // keep the focus in the field
		// a button at the right of the field opens the folder picker (1.1.2.41, Jo: as in the filter) –
		// it starts in the folder already in the field; the app and the Nextcloud page bring their own
		const mField = el('div', 'fx-col-mfield');
		mField.appendChild(mInput);
		if (typeof o.pickFolder === 'function') {
			const pickBtn = el('button', 'fx-col-mpick');
			pickBtn.type = 'button';
			pickBtn.title = tr('Choose folder …');
			pickBtn.setAttribute('aria-label', tr('Choose folder …'));
			pickBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
			pickBtn.addEventListener('mousedown', (e) => e.preventDefault());   // the field keeps no focus: its list stays shut
			pickBtn.addEventListener('click', async () => {
				hideList();
				let p = null;
				try {
					p = await o.pickFolder(mInput.value.trim());
				} catch (e) {
					p = null;
				}
				if (typeof p === 'string') {
					pick(p === '' ? '/' : p);
				}
			});
			mField.classList.add('fx-col-haspick');
			mField.appendChild(pickBtn);
		}
		mBox.append(mField, mList);
		mRow.append(mLabel, mBox);

		// Fields (shown per kind)
		const fields = el('div', 'fx-col-fields');
		const field = (key, label, kind, opts) => {
			const w = el('label', 'fx-col-field');
			w.dataset.f = key;
			const cap = el('span', 'fx-col-label', tr(label));
			const inp = el(kind === 'area' ? 'textarea' : 'input', kind === 'area' ? 'fx-col-area' : 'fx-col-input');
			if (kind !== 'area') {
				inp.type = kind || 'text';
			}
			Object.assign(inp, opts || {});
			w.append(cap, inp);
			fields.appendChild(w);
			return inp;
		};
		const fUrl = field('url', 'Web address', 'url', { placeholder: 'https://…', autocomplete: 'off', spellcheck: false });
		fUrl.setAttribute('autocapitalize', 'off');
		fUrl.setAttribute('inputmode', 'url');
		const fText = field('text', 'Text', 'area', { rows: 6 });
		const fTitle = field('title', 'Title', 'text', { autocomplete: 'off' });
		// Document: choose files (several possible)
		const docBox = el('div', 'fx-col-field fx-col-docs');
		docBox.dataset.f = 'doc';
		const docBtn = el('button', 'fx-col-pickbtn fx-col-default', tr('Choose files …'));   // a source picker: looks like "Choose photos" (1.2.4.3, Jo)
		docBtn.type = 'button';
		const docInput = el('input');
		docInput.type = 'file';
		docInput.multiple = true;
		docInput.hidden = true;
		const docList = el('ul', 'fx-col-chosen');
		// Store the files as they are, or convert one (Markdown, Word, PDF) into a clip with MiniMark
		const modeRow = el('div', 'fx-col-modes');
		modeRow.setAttribute('role', 'group');
		const modeBtn = {};
		[['orig', 'Store as original'], ['clip', 'Convert into a clip']].forEach(([id, label]) => {
			const b = el('button', 'fx-col-mode', tr(label));
			b.type = 'button';
			b.addEventListener('click', () => setDocMode(id));
			modeBtn[id] = b;
			modeRow.appendChild(b);
		});
		docBox.append(el('span', 'fx-col-label', tr('Documents')), modeRow, docBtn, docInput, docList);
		fields.appendChild(docBox);
		// Photos: from the photo library, the camera or files (several), made into one clip
		const photoBox = el('div', 'fx-col-field fx-col-docs fx-col-photos');
		photoBox.dataset.f = 'photos';
		// marked like "From the clipboard" (blue frame): the one thing to do here (Jo, 1.0.4.58)
		const photoBtn = el('button', 'fx-col-pickbtn fx-col-default', tr('Choose photos …'));
		photoBtn.type = 'button';
		const photoInput = el('input');
		photoInput.type = 'file';
		photoInput.multiple = true;
		photoInput.accept = 'image/*';
		photoInput.hidden = true;
		const photoList = el('ul', 'fx-col-chosen fx-col-photolist');
		const photoSum = el('p', 'fx-col-hint fx-col-photosum');   // number and size of all (photoTotal)
		photoSum.hidden = true;
		photoSum.setAttribute('role', 'status');
		photoBox.append(el('span', 'fx-col-label', tr('Photos')), photoBtn, photoInput, photoList, photoSum);
		fields.appendChild(photoBox);
		// mails from the list (1.3.5.17): js/collect 09-mail-clip.js
		const mails = window.FundusMailClip ? window.FundusMailClip({ tr, el, request: o.request, busy, setMsg, askChoice, convertWeb: (r) => (o.imageUrl ? convertWeb(r) : 0),
			changed: () => setKind('mail', false) }) : null;
		if (mails) {
			fields.appendChild(mails.node);
		}
		// Content from the clipboard (copied in the browser, e.g. "Select all" + "Copy" on a phone):
		// the page as the user sees it – signed in – when the bookmarklet is not at hand
		const pasteBox = el('div', 'fx-col-field fx-col-paste');
		pasteBox.dataset.f = 'paste';
		const pasteArea = el('textarea', 'fx-col-area fx-col-pastearea');
		pasteArea.rows = 2;
		pasteArea.placeholder = tr('Paste here (tap and hold, or ⌘V / Ctrl+V)');
		const pasteBtn = el('button', 'fx-col-pickbtn', tr('From the clipboard'));
		pasteBtn.type = 'button';
		pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.read);
		const pasteStat = el('p', 'fx-col-pastestat');
		pasteStat.hidden = true;
		const pasteDrop = el('button', 'fx-col-pickbtn', tr('Remove'));
		pasteDrop.type = 'button';
		pasteDrop.hidden = true;
		const pasteBtns = el('div', 'fx-col-pastebtns');
		pasteBtns.append(pasteBtn, pasteDrop);
		pasteBox.append(el('span', 'fx-col-label', tr('Paste content')), pasteArea, pasteStat, pasteBtns);
		fields.appendChild(pasteBox);
		const fTags = field('tags', 'Tags', 'text', { autocomplete: 'off', placeholder: tr('separated by commas') });
		fTags.setAttribute('autocapitalize', 'off');
		window.FundusTags.use(o.request, o.uid);
		tagSuggest(fTags);
		const fNote = field('note', 'Note', 'area', { rows: 3 });
		// Note: written in MiniMark (embedded, #embed=1&note=1); its first line becomes the title.
		// A MiniMark that does not know this mode (no {ready, note} message) → the plain text field.
		const mmBox = el('div', 'fx-col-field fx-col-mm');
		mmBox.dataset.f = 'mm';
		const mmWait = el('p', 'fx-col-mmwait', tr('Loading …'));
		mmBox.appendChild(mmWait);
		fields.appendChild(mmBox);
		const mm = { fr: null, ready: false, failed: !o.minimark, retried: false, timer: 0, asks: new Map(), n: 0 };

		// Art, Ordner, Tags: on top, in a part that folds to one line while writing below it (more room,
		// above all for MiniMark on a phone); a tap on that line opens it again
		const tagsWrap = fTags.parentNode;
		const top = el('div', 'fx-col-top');
		const topSum = el('button', 'fx-col-topsum');
		topSum.type = 'button';
		topSum.setAttribute('aria-expanded', 'true');
		const topSumText = el('span', 'fx-col-topsumtext');
		topSum.append(topSumText, el('span', 'fx-col-topsumarrow'));
		topSum.addEventListener('click', () => fold(false));
		const topBody = el('div', 'fx-col-topbody');
		// documents from the computer straight into a filing binder (1.2.7.3, Jo): binder and tab as everywhere
		// (js/props.js FundusBinderPick) – only for documents kept as they are, and once the user has binders
		const bp = { pick: null, wrap: el('div', 'fx-col-binders'), has: false, loaded: 0 };
		bp.wrap.hidden = true;
		topBody.append(kindRow, mRow, bp.wrap, tagsWrap);
		top.append(topSum, topBody);

		const hint = el('p', 'fx-col-hint');
		const msg = el('p', 'fx-col-msg');
		msg.setAttribute('aria-live', 'polite');
		// "Ordner einordnen" (1.2.7.58): the documents of a Nextcloud folder into a filing binder – its own fields
		const filing = window.FundusFile ? window.FundusFile({ tr, request: o.request, pickFolder: o.pickFolder, show: o.searchFor,
			close: () => close(true), yesClass: o.save.className }) : null;
		if (filing) {
			filing.node.hidden = true;
		}
		form.append(top, fields, hint, msg);
		if (filing) {
			form.insertBefore(filing.node, hint);
		}

		// Shown after collecting
		const doneText = el('p', 'fx-col-donetext');
		const doneBtns = el('div', 'fx-col-donebtns');
		const doneOpen = el('button', 'fx-col-pickbtn', tr('Open'));
		doneOpen.type = 'button';
		const doneMore = el('button', 'fx-col-pickbtn', tr('Collect more'));
		doneMore.type = 'button';
		doneBtns.append(doneOpen, doneMore);
		const doneTime = el('p', 'fx-col-donetime');
		doneBox.append(doneText, doneTime, doneBtns);

		// ------------------------------------------------------------ behaviour

		/* Which fields a kind uses, in this order. */
		const USE = {
			// tags first, right under the folder (room below for their suggestions); a note has no
			// title field – its first line is the title – and is written in MiniMark ('mm') if possible
			// the same order for every kind (Art, Ordner and Tags stand above, in the part that folds away);
			// a web page gets "Paste content" after the address, marked text comes after the title
			note: ['title', 'text'],
			link: ['url', 'title', 'note'],
			clip: ['url', 'title', 'text', 'note'],
			page: ['url', 'title', 'note'],
			full: ['url', 'title', 'note'],
			doc: ['doc'],
			photo: ['photos', 'title'],
			file: [],   // its fields are the filing's own (FundusFile)
			mail: ['mails', 'title', 'note'],
		};
		const LABEL = {
			text: { note: 'Text', clip: 'Marked text', page: 'Marked text', full: 'Marked text' },
			url: { clip: 'Source (web address)' },
			title: {
				link: 'Title (optional – taken from the page)', page: 'Title (optional – taken from the page)',
				full: 'Title (optional – taken from the page)', clip: 'Title (optional)',
				photo: 'Title (optional – taken from the photos)',
				note: 'Title (optional – taken from the note)', doc: 'Title (optional – taken from the document)',
			},
		};
		const HINT = {
			page: 'Fundus loads the page and keeps its main text and images (without menus and ads).',
			full: 'Fundus keeps the whole page with its images, only without menus, footer and share buttons.',
			doc: 'The files are uploaded into the folder.',
			mail: 'The attachments become files of their own in the same folder. The mail itself stays in your mailbox.',
		};

		// ---- the top part folds while writing below it
		let foldQuiet = 0;   // until then a focus does not fold (the dialog's own first focus)
		function foldText() {
			const k = KINDS.find((x) => x[0] === st.kind);
			const parts = [k ? tr(k[1]) : st.kind === 'mail' ? tr('E-mail') : '', mInput.value.trim() || '…'];
			const tags = fTags.value.split(',').map((t) => t.trim()).filter((t) => t !== '');
			if (tags.length && !tagsWrap.hidden) {
				parts.push(tags.join(', '));
			}
			topSumText.textContent = parts.join(' · ');
		}
		function fold(on, force) {
			if (on && ((!force && Date.now() < foldQuiet) || top.classList.contains('fx-col-folded'))) {
				return;
			}
			if (on) {
				hideList();
				foldText();
			}
			top.classList.toggle('fx-col-folded', on);
			topSum.setAttribute('aria-expanded', on ? 'false' : 'true');
		}
		// a field below gets the focus, or a tap / typing in MiniMark (its frame is of the same origin): fold
		// Only fields to write in: a button below (Choose a file …, the document pills) moved up under the
		// pointer as the part folded on its focus – the click then missed it
		fields.addEventListener('focusin', (e) => {
			if (e.target.matches('textarea, input:not([type="file"]):not([type="button"]):not([type="checkbox"]):not([type="radio"])')) {
				fold(true);
			}
		});
		function foldOnFrame(fr) {
			try {
				const d = fr.contentDocument;
				['pointerdown', 'keydown'].forEach((t) => d.addEventListener(t, () => fold(true), { capture: true, passive: true }));
			} catch (e) {
				// not reachable: stays open
			}
		}

		/** MiniMark is the editor: a note, or a document converted into a clip. */
		function mmUse() {
			return st.kind === 'note' || st.kind === 'photo' || (st.kind === 'doc' && st.docMode === 'clip');
		}
		function setDocMode(id) {
			if (st.docMode === id) {
				return;
			}
			st.docMode = id;
			try {
				localStorage.setItem(DOCMODE_KEY, id);
			} catch (e) {
				// not remembered
			}
			st.uploads = [];
			st.docName = '';
			renderChosen();
			if (mm.fr) {
				mmStop();   // a new, empty document
			}
			setKind(st.kind);
		}

		/** The sheet / dialog around the body (the page's frame). */
		function frameOf() {
			return o.body.closest('.fa-sheet, dialog') || o.body.parentNode;
		}

		// ---- MiniMark for notes
		function mmStart() {
			if (mm.failed || mm.fr) {
				return;
			}
			const fr = el('iframe', 'fx-col-mmframe');
			fr.setAttribute('aria-label', 'MiniMark');
			fr.style.visibility = 'hidden';   // shown once it has said it can do notes
			mmWait.hidden = false;
			mm.timer = setTimeout(mmFail, 15000);
			fr.addEventListener('load', () => {
				if (fr.getAttribute('src')) {
					foldOnFrame(fr);
				}
				if (!mm.ready && fr.getAttribute('src')) {   // not the empty frame before its address is set
					clearTimeout(mm.timer);
					mm.timer = setTimeout(mmFail, 4000);   // loaded but silent: an older MiniMark
				}
			});
			mm.fr = fr;
			// a MiniMark version being fetched just now first (else the old one would answer); the frame
			// goes in with its address set (else Safari adds a step to the browser's history)
			const go = () => {
				if (mm.fr === fr) {
					fr.src = o.minimark + '#embed=1&note=1';
					mmBox.appendChild(fr);
				}
			};
			const wait = window.FundusMiniMark.ready(o.minimark);
			if (wait) {
				wait.then(go);
			} else {
				go();
			}
		}
		function mmStop() {
			clearTimeout(mm.timer);
			if (mm.fr) {
				mm.fr.remove();
				mm.fr = null;
			}
			mm.ready = false;
			mm.asks.forEach((a) => a.reject(new Error('gone')));
			mm.asks.clear();
		}
		/*
		 * A silent frame: most likely an old MiniMark from its store (one without notes). Look for the
		 * new one now and take it (window.FundusMiniMark). True: the newest version is in charge.
		 */
		function mmFresh() {
			return window.FundusMiniMark.check(o.minimark);
		}

		async function mmFail() {
			if (mm.ready || !mm.fr) {
				return;
			}
			const fr = mm.fr;
			if (!mm.retried) {
				// silent: most likely the old version from MiniMark's store – load again once the new one is in charge
				mm.retried = true;
				clearTimeout(mm.timer);
				mm.timer = setTimeout(mmFail, 40000);
				if (await mmFresh() && mm.fr === fr && !mm.ready) {
					clearTimeout(mm.timer);
					mm.timer = setTimeout(mmFail, 15000);
					try {
						fr.contentWindow.location.reload();
					} catch (e) {
						fr.src = fr.src;
					}
					return;
				}
				if (mm.ready || mm.fr !== fr) {
					return;
				}
			}
			mm.failed = true;   // this dialog: the plain text field (the next one tries MiniMark again)
			mmStop();
			if (st.kind === 'note') {
				setKind('note');
			}
		}
		function mmPost(m) {
			try {
				mm.fr.contentWindow.postMessage({ mmFundus: m }, location.origin);
			} catch (e) {
				// gone meanwhile
			}
		}
		window.addEventListener('message', (e) => {
			if (!mm.fr || e.source !== mm.fr.contentWindow || e.origin !== location.origin || !e.data || !e.data.mmFundus) {
				return;
			}
			const m = e.data.mmFundus;
			if (m.ready && m.note && !mm.ready) {
				mm.ready = true;
				clearTimeout(mm.timer);
				mm.fr.style.visibility = '';
				mmWait.hidden = true;
				if (mmUse() && !form.hidden) {
					focusFirst();
				}
				mmImportNow();   // a file chosen while MiniMark was still loading
			}
			if (m.get !== undefined && typeof m.md === 'string') {
				const a = mm.asks.get(m.get);
				if (a) {
					mm.asks.delete(m.get);
					a.resolve(m.md);
				}
			}
			if (m.submit) {
				submit();   // ⌘/Ctrl + Enter inside MiniMark
			}
			if (m.imported) {
				busy(false);
				if (m.imported.ok) {
					setMsg('');
					st.docTitle = String(m.imported.title || '').trim();   // the document's own heading (MiniMark 1.4.4.9)
					suggestTitle();
				} else {
					setMsg(tr('The file could not be converted: {error}', { error: String(m.imported.error || '') }), true);
				}
			}
		});
		/** The note as written: MiniMark's Markdown, or the plain text field. */
		function noteText() {
			if (!mm.fr) {
				return Promise.resolve(fText.value);
			}
			if (!mm.ready) {
				return Promise.resolve('');
			}
			return new Promise((resolve, reject) => {
				const id = ++mm.n;
				const t = setTimeout(() => {
					mm.asks.delete(id);
					reject(new Error(tr('The note could not be read.')));
				}, 5000);
				mm.asks.set(id, {
					resolve: (v) => { clearTimeout(t); resolve(v); },
					reject: (er) => { clearTimeout(t); reject(er); },
				});
				mmPost({ get: id });
			});
		}
		/** The chosen file goes to MiniMark, which converts it into the document shown (Markdown, Word, PDF). */
		async function mmImportNow() {
			const f = st.kind === 'photo' ? st.photoMd : st.kind === 'note' ? st.noteFile
				: (st.docMode === 'clip' && st.kind === 'doc' && st.uploads[0]);
			if (!f || !mm.ready || st.importing === f) {
				return;
			}
			st.importing = f;
			if (st.kind === 'note') {
				// text dropped on the window (1.1.2.16): into the note as it came (with its formatting)
				st.noteFile = null;
				mm.fr.contentWindow.postMessage({ mmFundus: { import: { name: f.name, data: await f.arrayBuffer() } } }, location.origin);
				return;
			}
			if (st.kind !== 'photo') {
				fold(true, true);   // Art, Ordner, Tags to one line: room for the converted document
			}
			// (photos: they stay open – the folder is often changed for photos; 1.0.4.52)
			busy(true, st.kind === 'photo' ? tr('Preparing the photos …') : tr('Converting “{name}” …', { name: f.name }));
			try {
				const data = await f.arrayBuffer();
				mm.fr.contentWindow.postMessage({ mmFundus: { import: { name: f.name, data } } }, location.origin, [data]);
			} catch (e) {
				busy(false);
				setMsg(e.message, true);
			}
		}

		/** A note with text that closing would throw away. */
		async function hasNote() {
			if (st.done || st.busy || !mmUse() || form.hidden) {
				return false;
			}
			try {
				return (await noteText()).trim() !== '';
			} catch (e) {
				return false;
			}
		}

		// ---- "Discard note?" (on Cancel, ×, Esc or swiping down with text in the note)
		let askBox = null;
		function askDiscard() {
			if (!askBox) {
				askBox = el('div', 'fx-col-ask');
				const panel = el('div', 'fx-col-askpanel');
				panel.setAttribute('role', 'alertdialog');
				const go = el('button', o.save.className + ' fx-col-askgo', tr('Discard'));
				go.type = 'button';
				go.addEventListener('click', () => close(true));
				const stay = el('button', o.cancel.className + ' fx-col-askstay', tr('Keep writing'));
				stay.type = 'button';
				stay.addEventListener('click', () => {
					closeAsk();
					if (mm.ready) {
						mmPost({ focus: true });
					}
				});
				panel.append(el('h3', 'fx-col-asktitle', tr(st.kind === 'doc' || st.kind === 'photo' ? 'Discard clip?' : 'Discard note?')), el('p', 'fx-col-asktext', tr('The text you wrote will be lost.')), go, stay);
				askBox.appendChild(panel);
				askBox.addEventListener('click', (e) => {
					if (e.target === askBox) {
						closeAsk();
					}
				});
			}
			askBox.querySelector('.fx-col-asktitle').textContent = tr(st.kind === 'doc' || st.kind === 'photo' ? 'Discard clip?' : 'Discard note?');
			frameOf().appendChild(askBox);
			askBox.hidden = false;
			askBox.querySelector('.fx-col-askstay').focus();
		}
		function closeAsk() {
			if (askBox) {
				askBox.hidden = true;
			}
		}

		/*
		 * A question with several answers (1.2.6.43: a file of that name is there already) – the look of
		 * "Discard note?". buttons: [{id, label, danger}] (the last one has the focus); all: a checkbox "Apply to all"
		 * below the text. Resolves {id, all}; a tap beside it or Esc: the first button's id (cancel).
		 */
		function askChoice(title, text, buttons, all) {
			return new Promise((resolve) => {
				const box = el('div', 'fx-col-ask');
				const panel = el('div', 'fx-col-askpanel fx-col-choice');
				panel.setAttribute('role', 'alertdialog');
				panel.append(el('h3', 'fx-col-asktitle', title), el('p', 'fx-col-asktext', text));
				let cb = null;
				if (all) {
					const lab = el('label', 'fx-col-askall');
					cb = el('input');
					cb.type = 'checkbox';
					lab.append(cb, document.createTextNode(' ' + tr('Apply to all')));
					panel.append(lab);
				}
				const end = (id) => {
					document.removeEventListener('keydown', key, true);
					box.remove();
					resolve({ id, all: !!(cb && cb.checked) });
				};
				const key = (e) => {
					if (e.key === 'Escape') {
						e.preventDefault();
						e.stopPropagation();
						end(buttons[0].id);
					}
				};
				const btns = buttons.map((b) => {
					const x = el('button', (b.danger ? o.save.className + ' fx-col-askgo' : o.cancel.className + ' fx-col-askstay') + ' fx-col-askbtn', b.label);
					x.type = 'button';
					x.addEventListener('click', () => end(b.id));
					return x;
				});
				panel.append(...btns);
				box.appendChild(panel);
				box.addEventListener('click', (e) => {
					if (e.target === box) {
						end(buttons[0].id);
					}
				});
				document.addEventListener('keydown', key, true);
				frameOf().appendChild(box);
				btns[btns.length - 1].focus();
			});
		}

		function setKind(id, keep) {
			if ((id === 'page' || id === 'full') && !st.pageOk) {
				return;
			}
			kindOpt.file && (kindOpt.file.hidden = !window.FundusFiling.on());
			if (id === 'file' && (!filing || !window.FundusFiling.on())) {
				id = 'doc';
			}
			if (id === 'mail' && st.kind !== 'mail') {
				st.kindWas = st.kind;   // back to it with the next opening
			}
			st.kind = id;
			kindRow.hidden = id === 'mail';
			try {
				if (keep !== false && id !== 'mail') {
					localStorage.setItem(KIND_KEY, id);   // not when the filing chose it for where one stands (1.2.7.58)
				}
			} catch (e) {
				// not remembered
			}
			// "Ordner einordnen": the filing's fields instead of the collect fields, its button "Einordnen" (1.2.7.58)
			const isFile = id === 'file';
			mRow.hidden = isFile;
			if (filing) {
				filing.node.hidden = !isFile;
			}
			saveLabel();
			Object.keys(kindOpt).forEach((k) => kindOpt[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'));
			// From the browser with marked text: a web page keeps the marked text as a quote, too
			const use = USE[id].slice();
			if (id === 'mail' && mails.list.length > 1) {
				use.splice(use.indexOf('title'), 1);   // each takes its subject
			}
			if ((id === 'page' || id === 'full') && st.browser && st.browser.selection) {
				use.splice(use.indexOf('title') + 1, 0, 'text');
			}
			// Paste field: for a web page, unless the bookmarklet brought the page already
			if ((id === 'page' || id === 'full') && !(st.browser && !st.browser.pasted)) {
				use.splice(use.indexOf('url') + 1, 0, 'paste');
				markPaste();
			}
			if (id === 'note' && !mm.failed) {
				use[use.indexOf('text')] = 'mm';
				mmStart();
			}
			// a document converted into a clip: the file, then MiniMark showing the result
			const docClip = id === 'doc' && st.docMode === 'clip';
			if (docClip) {
				use.push('title');   // a title of one's own, else the document's (1.0.4.60)
			}
			if (docClip || id === 'photo') {
				use.push('mm');
				mmStart();
			}
			Object.keys(modeBtn).forEach((m) => modeBtn[m].setAttribute('aria-pressed', m === st.docMode ? 'true' : 'false'));
			docInput.multiple = !docClip;
			docInput.accept = docClip ? '.md,.markdown,.txt,.docx,.pdf,.html,.htm' : '';
			docBtn.textContent = tr(docClip ? 'Choose a file …' : 'Choose files …');
			// a note (and a converted document) gets (nearly) the whole screen
			frameOf().classList.toggle('fx-col-tall', id === 'note' || docClip || id === 'photo');
			use.forEach((k) => fields.appendChild(fields.querySelector('[data-f="' + k + '"]')));
			tagsWrap.hidden = (id === 'doc' && !docClip) || isFile;   // an original document gets no tags, a clip does
			bpShow();
			fields.querySelectorAll('[data-f]').forEach((w) => {
				const k = w.dataset.f;
				w.hidden = !use.includes(k);
				const labels = LABEL[k];
				if (labels) {
					w.querySelector('.fx-col-label').textContent = tr(labels[id] || (k === 'url' ? 'Web address' : k === 'title' ? 'Title' : 'Text'));
				}
			});
			hint.textContent = id === 'photo' ? tr('Each photo is made smaller (at most {w} × {h} pixels); when and where it was taken goes below it. You can still write in the clip below.', { w: PHOTO.w, h: PHOTO.h })
				: docClip ? tr('Markdown, Word, PDF or HTML – MiniMark converts it, images included; you can still edit it below.')
				: (id === 'page' || id === 'full') && st.browser
				? tr(st.browser.pasted ? 'The page comes from the clipboard, as you copied it.' : 'The page comes from your browser, as you see it – also parts only visible when signed in.')
				: (HINT[id] ? tr(HINT[id]) : '');
			hint.hidden = hint.textContent === '';
			setMsg('');
			suggestFolder();   // a kind with or without web address
			suggestTitle();
		}

		/*
		 * THE TITLE, PROPOSED (1.3.6.11, Jo): the empty title field shows in grey what the clip will be called without a title of one's own.
		 *  1. A placeholder, no value: who types writes his own title, who leaves it empty gets this one – the server makes it again on saving
		 *     (CollectService::titleFor() is the same rule; test: tests/ui/collect_title.js).
		 *  2. Web page, whole page, link, marked text: the server reads the page. Until it answers the tab's title stands there, if known.
		 *     Photos: place and date. A converted document: its heading, else the file's name. A note: its first line (the plain field;
		 *     MiniMark's stands right below). A mail has its subject in the field already.
		 *  3. Never in the way: after a pause in typing, only for a complete address, no message when it fails, a late answer for another
		 *     address is dropped, an answer had already is kept while the dialog lives.
		 */
		const titles = new Map();   // what was asked => the title
		let titleTimer = null;
		let titleFor = '';
		const firstLine = (s) => {
			const t = (String(s || '').trim().split('\n')[0] || '').replace(/^[#>*\-\s]+/, '').trim();
			return t.length > 70 ? t.slice(0, 70).replace(/\s+\S*$/, '') + ' …' : t;
		};
		function suggestTitle() {
			clearTimeout(titleTimer);
			const put = (t) => {
				fTitle.placeholder = t || '';
			};
			const k = st.kind;
			titleFor = '';
			if (k === 'photo') {
				put(st.photoTitle);
				return;
			}
			if (k === 'doc') {
				put(st.docMode === 'clip' ? st.docTitle || String(st.docName || '').replace(/\.(md|markdown|txt|docx|pdf|html?)$/i, '') : '');
				return;
			}
			const url = fUrl.value.trim();
			if (k === 'note' || (k === 'clip' && !url)) {
				put(k === 'note' && mm.fr ? '' : firstLine(fText.value));
				return;
			}
			if (!['page', 'full', 'link', 'clip'].includes(k) || !/^(https?:\/\/)?[^\s/:]+\.[^\s/.]{2,}([/:?#]|$)/i.test(url)) {
				put('');
				return;
			}
			const html = st.browser ? st.browser.html : '';
			const key = [k, url, html.length].join(' ');
			if (titles.has(key)) {
				put(titles.get(key));
				return;
			}
			const tab = url === st.pageUrl ? st.pageTitle : '';
			put(tab);
			titleFor = key;
			titleTimer = setTimeout(async () => {
				const data = { kind: k, url };
				if (tab) {
					data.tabTitle = tab;
				}
				if (html) {
					data.html = html;
					if (st.browser && st.browser.pasted) {
						data.pasted = 1;
					}
				}
				let t = '';
				try {
					t = String((await o.request('POST', '/api/collect/title', data)).title || '');
				} catch (e) {
					return;   // without a proposal
				}
				if (t) {
					titles.set(key, t);
				}
				if (titleFor === key && t) {
					put(t);
				}
			}, 500);
		}

		/* Takes copied content: HTML when the clipboard has it (headings, pictures), else plain text. */
		function takePaste(html, text) {
			html = String(html || '').trim();
			text = String(text || '').trim();
			if (!html && !text) {
				setMsg(tr('The clipboard is empty.'), true);
				return;
			}
			if (!html) {
				const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
				html = text.split(/\n\s*\n/).map((x) => '<p>' + esc(x.trim()).replace(/\n/g, '<br>') + '</p>').join('\n');
			}
			if (!/<body[\s>]/i.test(html)) {
				// a copied part of a page: a page of its own, titled as the shared page
				const t = (st.pageTitle || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
				html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + t + '</title></head><body>' + html + '</body></html>';
			}
			const pics = (html.match(/<img\b/gi) || []).length;
			const chars = (text || html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').length;
			st.browser = { html, selection: '', pages: [], pasted: true };
			pasteArea.value = '';
			pasteArea.hidden = true;
			pasteBtn.hidden = true;
			pasteBtn.classList.remove('fx-col-default');
			pasteDrop.hidden = false;
			pasteStat.hidden = false;
			pasteStat.textContent = tr('Taken: {chars} characters, {n} pictures.', { chars: chars.toLocaleString(), n: pics });
			setKind(st.kind);
		}

		function dropPaste() {
			if (st.browser && st.browser.pasted) {
				st.browser = null;
			}
			pasteArea.value = '';
			pasteArea.hidden = false;
			pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.read);
			pasteDrop.hidden = true;
			pasteStat.hidden = true;
		}

		pasteArea.addEventListener('paste', (e) => {
			const cd = e.clipboardData;
			if (!cd) {
				return;   // left to the input event below
			}
			e.preventDefault();
			takePaste(cd.getData('text/html'), cd.getData('text/plain'));
		});
		// Text put in without a paste event (keyboard clipboard suggestions): plain text
		pasteArea.addEventListener('input', () => {
			if (pasteArea.value.trim().length > 20) {
				takePaste('', pasteArea.value);
			}
		});
		/*
		 * "From the clipboard" as the default button while the page is not taken yet: forgetting it
		 * gives only the teaser of a paywalled article. Where the browser lets us look without asking
		 * (permission already given), only when the clipboard really holds something.
		 */
		async function markPaste() {
			const on = (v) => pasteBtn.classList.toggle('fx-col-default', v && !pasteBtn.hidden && !(st.browser && st.browser.pasted));
			on(true);
			try {
				const p = navigator.permissions && await navigator.permissions.query({ name: 'clipboard-read' });
				if (!p || p.state !== 'granted') {
					return;
				}
				let has = false;
				for (const item of await navigator.clipboard.read()) {
					if (item.types.includes('text/html') || item.types.includes('text/plain')) {
						has = true;
					}
				}
				on(has);
			} catch (e) {
				// cannot look: it stays marked
			}
		}
		window.addEventListener('focus', () => {
			if (!pasteBtn.hidden && pasteBox.offsetParent !== null) {
				markPaste();   // back from the browser, maybe with something copied
			}
		});

		pasteBtn.addEventListener('click', async () => {
			try {
				let html = '';
				let text = '';
				for (const item of await navigator.clipboard.read()) {
					if (!html && item.types.includes('text/html')) {
						html = await (await item.getType('text/html')).text();
					}
					if (!text && item.types.includes('text/plain')) {
						text = await (await item.getType('text/plain')).text();
					}
				}
				takePaste(html, text);
			} catch (e) {
				setMsg(tr('The clipboard could not be read. Tap and hold the field and choose “Paste”.'), true);
				pasteArea.focus();
			}
		});
		pasteDrop.addEventListener('click', () => {
			dropPaste();
			setKind(st.kind);
		});

		function setMsg(text, error) {
			// the browser's own words for a request that never left it (Safari "Load failed", Chrome
			// "Failed to fetch", Firefox "NetworkError …") within a second of sending: an ad blocker
			// holding it back (1.2.4.32, Jo: uBlock Origin Lite on the iPhone stopped every clip at once
			// with "Load failed"). Later it is a connection lost on the way – the browser's words stay.
			if (error && st.sentAt && Date.now() - st.sentAt < 1000 && /Load failed|Failed to fetch|NetworkError/i.test(String(text || ''))) {
				text = tr('Collecting failed – is an ad blocker on? Turn it off for this page and try again.');
			}
			if (error) {
				st.sentAt = 0;
			}
			msg.textContent = text || '';
			msg.classList.toggle('fx-col-err', !!error);
			// an error must be seen: the message line may be below the visible part of the sheet
			if (error && text && msg.scrollIntoView) {
				msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
			}
		}

		function busy(on, text, counted) {
			st.busy = on;
			o.save.disabled = on;
			form.classList.toggle('fx-col-busy', on);
			form.querySelectorAll('input, textarea, button, select').forEach((n) => {
				n.disabled = on;
			});
			// The button itself shows that work is going on (turning circle, what happens, seconds):
			// the message line below may be out of sight, and loading a page with its pictures takes a while
			clearInterval(st.tick);
			o.save.classList.toggle('fx-col-saving', on);
			if (on) {
				setMsg(text || tr('Saving …'));
				// the line with the progress in sight (1.2.7.85, Jo: since the dialog grew – binder and tab – it stayed
				// below the visible part when collecting started); only when it is not seen already
				if (msg.scrollIntoView && !st.busySeen) {
					st.busySeen = true;
					msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				}
				if (!st.saveLabel) {
					st.saveLabel = o.save.textContent;
				}
				const t0 = Date.now();
				const show = () => {
					const sec = Math.floor((Date.now() - t0) / 1000);
					// a label with its own count ("2 of 3") shows no seconds: one or the other
					o.save.textContent = (text || tr('Saving …')) + (!counted && sec >= 3 ? ' ' + sec + ' s' : '');
				};
				show();
				st.tick = setInterval(show, 1000);
			} else if (st.saveLabel) {
				o.save.textContent = st.saveLabel;
				st.saveLabel = '';
			}
			if (!on) {
				st.busySeen = false;   // the next collecting brings it into sight again
			}
			if (!on && !st.pageOk) {
				kindOpt.page.disabled = true;
				kindOpt.full.disabled = true;
			}
		}

		// Filing binders (1.2.7.3) ---------------------------------------------

		function bpShow() {
			bp.wrap.hidden = !(bp.has && ((st.kind === 'doc' && st.docMode !== 'clip') || st.kind === 'mail'));
		}
		/** The main button's word: "Collect", or "File it" for "Ordner einordnen" (1.2.7.58). */
		function saveLabel() {
			if (!st.busy && !st.done) {
				o.save.textContent = tr(st.kind === 'file' ? 'File it' : 'Collect');
			}
		}
		async function bpLoad() {
			if (!window.FundusFiling.on()) {
				bp.has = false;
				bp.loaded = 0;
				bpShow();
				return;
			}
			if (!window.FundusBinderPick || Date.now() - bp.loaded < 30000) {
				return;
			}
			try {
				const d = await o.request('GET', '/api/binders?light=1');
				bp.loaded = Date.now();
				bp.has = !!(d.nodes && d.nodes.length);
				if (bp.has && !bp.pick) {
					bp.pick = window.FundusBinderPick({ tr, inCollect: true });
					bp.wrap.appendChild(bp.pick.node);
				}
				if (bp.pick) {
					bp.pick.setData(d);
				}
			} catch (e) {
				bp.has = false;
			}
			bpShow();
		}
		/** After the files are in: into the binder chosen (if one is). @return its way ('' none) */
		async function bpFile(ids) {
			const v = bp.pick && !bp.wrap.hidden ? bp.pick.value() : null;
			if (!v || !v.ok || !ids.length) {
				return '';
			}
			const r = await o.request('POST', '/api/binders/file', { ids, binder: v.binder, binderName: v.binderName, tab: v.tab });
			if (window.FundusFiling) {
				window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
			}
			bp.loaded = 0;   // a new binder or tab: the lists anew next time
			return r.path || '';
		}

		// Folder list ------------------------------------------------------

		async function loadFolders(force) {
			if (!force && Date.now() - st.loaded < 30000) {
				return;
			}
			st.foldersBusy = true;   // submit waits for it (1.2.3.14)
			try {
				const r = await o.request('GET', '/api/collect/folders');
				st.folders = Array.isArray(r.folders) ? r.folders : [];
				st.base = r.base || '/Fundus';
				st.pageOk = r.page !== false;
				st.loaded = Date.now();
			} catch (e) {
				setMsg(tr('The folders could not be loaded: {err}', { err: e.message }), true);
			}
			st.foldersBusy = false;
			['page', 'full'].forEach((k) => {
				kindOpt[k].disabled = !st.pageOk;
				kindOpt[k].title = st.pageOk ? '' : tr('Saving web pages is not available on this server.');
			});
			if (!st.pageOk && (st.kind === 'page' || st.kind === 'full')) {
				setKind('link');
			}
			if (st.folderAuto || mInput.value.trim() === '') {
				st.folderAuto = true;
				suggestFolder();   // from the web address, else the folder used last
			}
			if (st.listOpen) {
				renderList();
			}
		}

		/**
		 * The folder name a web address suggests: the name of the site, as written there
		 * ("www.spiegel.de" → "spiegel", "www.t-online.de" → "t-online"). '' for no web address.
		 */
		function siteName(url) {
			let host = '';
			try {
				const u = new URL(String(url || '').trim());
				if (!/^https?:$/.test(u.protocol)) {
					return '';
				}
				host = u.hostname.toLowerCase();
			} catch (e) {
				return '';
			}
			if (/^[0-9.]+$/.test(host) || host.includes(':') || !host.includes('.')) {
				return '';   // an address by number: no name
			}
			const parts = host.split('.');
			parts.pop();   // .de, .com …
			if (parts.length > 1 && /^(co|com|org|net|gv|ac|or|ne|go)$/.test(parts[parts.length - 1])) {
				parts.pop();   // .co.uk, .gv.at …
			}
			const name = parts.pop() || '';
			// as in the address ("spiegel", "t-online"); an existing folder in another spelling
			// ("Spiegel", "FAZ") is found by suggestFolder()
			return name;
		}

		/**
		 * Folder from the web address (variant A): "/Fundus/spiegel" – or an existing folder of that
		 * name in any spelling ("/Fundus/Spiegel" if there is one, also among the folders used lately). Only while the folder is still the suggestion (not typed or picked);
		 * without a web address the folder used last.
		 */
		let siteSeq = 0;
		function suggestFolder() {
			if (!st.folderAuto) {
				return;
			}
			const name = USE[st.kind].includes('url') ? siteName(fUrl.value) : st.kind === 'mail' && mails ? siteName(mails.url(siteName)) : '';   // a mail: 09-mail-clip.js, rule 6
			const seq = ++siteSeq;
			if (!name) {
				if (st.folders.length) {
					mInput.value = st.folders[0];
				}
				return;
			}
			const lower = name.toLowerCase();
			const base = (p) => p.replace(/\/+$/, '').split('/').pop().toLowerCase();
			const used = st.folders.find((p) => base(p) === lower);
			mInput.value = used || (st.base || '/Fundus') + '/' + name;
			if (used) {
				return;
			}
			// a folder of that name not used lately (in any spelling, e.g. "Spiegel", "FAZ"): that one
			st.suggesting = seq;
			o.request('GET', '/api/search?q=' + encodeURIComponent(name) + '&type=folder&limit=30').then((r) => {
				if (seq !== siteSeq || !st.folderAuto) {
					return;
				}
				const found = (r.hits || []).filter((h) => h.type === 'folder' && base(h.path) === lower).map((h) => h.path);
				if (found.length) {
					const inBase = found.filter((p) => p.toLowerCase().startsWith((st.base || '/Fundus').toLowerCase() + '/'));
					mInput.value = (inBase.length ? inBase : found).sort((a, b) => a.length - b.length)[0];
				}
			}).catch(() => {
				// the suggestion stays
			}).finally(() => {
				if (st.suggesting === seq) {
					st.suggesting = 0;
				}
			});
		}

		/** What the typed text means as a path ("Heise" → "/Fundus/Heise"). */
		const asPath = (v) => {
			const t = v.trim().replace(/\/+$/, '');
			return t === '' ? '' : (t.startsWith('/') ? t : st.base + '/' + t);
		};
		const same = (a, b) => a.toLowerCase() === b.toLowerCase();

		// The list of folders works as the search history does (1.2.3.30, Jo: one door): on opening the
		// folders used lately, newest first – a new folder in the field (suggested or typed) first of all
		// (1.2.3.32, Jo) –; once typed into, the matching ones, then folders of the same name found in
		// the index (not used yet: no ×). × takes one off, "Clear history" (two taps) all of them.
		function listItems() {
			const typed = mInput.value.trim();
			const path = asPath(typed);
			const known = (p) => st.folders.some((f) => same(f, p));
			let recent = st.folders;
			let found = [];
			if (st.listTyped && typed) {
				const t = typed.toLowerCase();
				recent = st.folders.filter((p) => p.toLowerCase().includes(t));
				found = st.found.filter((p) => !known(p) && p.toLowerCase().includes(t));
			}
			const out = [];
			if (typed && !known(path) && !found.some((p) => same(p, path))) {
				out.push({ path, isNew: true, recent: false });
			}
			recent.concat(found).slice(0, 40).forEach((p) => out.push({ path: p, isNew: false, recent: known(p) }));
			return out;
		}

		let clearTimer = null;
		function forget(path) {
			st.folders = path === null ? [] : st.folders.filter((f) => !same(f, path));
			o.request('POST', '/api/collect/folders/remove', path === null ? { all: '1' } : { path }).then((r) => {
				if (r && Array.isArray(r.folders)) {
					st.folders = r.folders;
					if (st.listOpen) {
						renderList();
					}
				}
			}).catch(() => {});
		}

		function renderList() {
			const items = listItems();
			mList.textContent = '';
			st.active = Math.min(st.active, items.length - 1);
			if (!items.length) {
				mList.hidden = true;
				return;
			}
			items.forEach((it, i) => {
				const row = el('div', 'fx-hist-row' + (i === st.active ? ' fx-hist-on' : '') + (it.isNew ? ' fx-col-new' : '')
					+ (!it.isNew && same(it.path, asPath(mInput.value)) ? ' fx-col-cur' : ''));
				row.setAttribute('role', 'option');
				const b = el('button', 'fx-hist-q');
				b.type = 'button';
				b.textContent = it.isNew ? tr('New folder “{name}”', { name: it.path }) : it.path;
				b.addEventListener('click', () => pick(it.path));
				row.appendChild(b);
				if (it.recent) {
					const del = el('button', 'fx-hist-del');
					del.type = 'button';
					del.textContent = '×';
					del.title = tr('Remove from history');
					del.setAttribute('aria-label', tr('Remove from history') + ': ' + it.path);
					del.addEventListener('click', () => {
						forget(it.path);
						renderList();
					});
					row.appendChild(del);
				}
				mList.appendChild(row);
			});
			if (st.folders.length) {
				const clear = el('button', 'fx-hist-clear');
				clear.type = 'button';
				clear.textContent = tr('Clear history');
				clear.addEventListener('click', () => {
					// two taps: the whole list is gone otherwise by one slip of the finger
					if (!clear.classList.contains('fx-hist-sure')) {
						clear.classList.add('fx-hist-sure');
						clear.textContent = tr('Really clear the whole history?');
						clearTimeout(clearTimer);
						clearTimer = setTimeout(() => {
							if (st.listOpen) {
								renderList();
							}
						}, 4000);
						return;
					}
					forget(null);
					renderList();
				});
				mList.appendChild(clear);
			}
			mList.hidden = false;
		}

		function showList() {
			st.listOpen = true;
			st.active = -1;
			renderList();
		}

		function hideList() {
			st.listOpen = false;
			mList.hidden = true;
		}

		function pick(path) {
			st.folderAuto = false;
			st.listTyped = false;
			mInput.value = path;
			hideList();
		}

		/** Folders whose name contains the typed text (from the index), next to the ones used lately. */
		let folderTimer = null;
		function searchFolders() {
			clearTimeout(folderTimer);
			const q = mInput.value.trim().split('/').filter(Boolean).pop() || '';
			if (q.length < 2) {
				st.found = [];
				return;
			}
			folderTimer = setTimeout(async () => {
				const seq = ++st.searchSeq;
				try {
					const r = await o.request('GET', '/api/search?q=' + encodeURIComponent(q) + '&type=folder&limit=12');
					if (seq === st.searchSeq) {
						st.found = (r.hits || []).filter((h) => h.type === 'folder').map((h) => h.path);
						if (st.listOpen) {
							renderList();
						}
					}
				} catch (e) {
					// the list of folders used lately is enough
				}
			}, 250);
		}

		mInput.addEventListener('focus', () => {
			loadFolders(false);
			showList();
		});
		// A tap or click opens the list (the shared rule for such lists, js/history.js)
		if (window.FundusOpenOnTap) {
			window.FundusOpenOnTap(mInput, showList);
		}
		mInput.addEventListener('input', () => {
			st.folderAuto = false;   // typed: the user's choice from now on
			searchFolders();
			st.listOpen = true;
			st.listTyped = true;   // narrowed to what is typed from now on
			st.active = -1;
			renderList();
		});
		mInput.addEventListener('blur', () => setTimeout(() => {
			hideList();
			// typed into "since the field was entered": the next visit shows all again. Reset here, not on
			// opening the list – an opening that came late (a tap's timer, the folders' answer) undid typing
			if (document.activeElement !== mInput) {
				st.listTyped = false;
			}
		}, 150));
		mInput.addEventListener('keydown', (e) => {
			const n = mList.hidden ? 0 : mList.querySelectorAll('.fx-hist-row').length;
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				if (mList.hidden) {
					showList();
				} else {
					st.active = Math.min(n - 1, st.active + 1);
					renderList();
				}
			} else if (e.key === 'ArrowUp' && n) {
				e.preventDefault();
				st.active = Math.max(-1, st.active - 1);
				renderList();
			} else if (e.key === 'Enter') {
				e.preventDefault();
				if (n && st.active >= 0) {
					pick(listItems()[st.active].path);
				} else {
					hideList();
				}
			} else if (e.key === 'Escape' && !mList.hidden) {
				e.preventDefault();
				e.stopPropagation();
				hideList();
			}
		});

