//@@ app.js – files changed elsewhere, find bar in the viewer
	async function checkChanged() {
		if (document.visibilityState !== 'visible' || !D.uid) {
			return;
		}
		changes.last = Date.now();
		try {
			const r = await api('/api/changed');
			if (changes.t !== null && r.t !== changes.t) {
				changes.pending = true;
				checkViewerGone();
			}
			changes.t = r.t;
		} catch (e) {
			return;
		}
		if (changes.pending) {
			refreshList();
		}
	}

	/** A change came in while the list could not be rebuilt: now, if it can. */
	function refreshIfPending() {
		if (changes.pending) {
			refreshList();
		}
	}

	function watchChanges() {
		clearInterval(changes.timer);
		changes.timer = setInterval(checkChanged, POLL_CHANGES);
		checkChanged();
	}
	if (QUIET_POLL) {
		// working in Fundus: changes made elsewhere still show quickly (at most once per 10 s)
		const busy = () => {
			if (Date.now() - changes.last > 10000) {
				checkChanged();
			}
		};
		document.addEventListener('pointerdown', busy, { capture: true, passive: true });
		document.addEventListener('keydown', busy, { capture: true, passive: true });
	}

	/*
	 * No template for the filing binders yet (1.2.7.4, Jo: after a new install or an update from a version without
	 * binders): the server says so with every status, until the admin has chosen one – the admin gets a link there.
	 */
	function filingNote(box, f, tr) {
		if (!box) {
			return;   // a page from before 1.2.7.4 still open with this script
		}
		const show = !!f && !f.template;
		box.hidden = !show;
		box.textContent = '';
		if (!show) {
			return;
		}
		box.appendChild(document.createTextNode(f.admin
			? tr('No template for the filing binders yet: Fundus can propose none to the users. Please choose one on the administration page of Fundus.') + ' '
			: tr('No template for the filing binders yet: Fundus can propose none. Your administrator has to choose one on the administration page of Fundus.')));
		if (f.admin && f.url) {
			const a = document.createElement('a');
			a.href = f.url;
			a.target = '_blank';   // the app stays open
			a.rel = 'noopener';
			a.textContent = tr('To the template …');
			box.appendChild(a);
		}
	}

	async function pollStatus(given) {
		if (!given && (document.visibilityState !== 'visible' || !D.uid)) {
			return;
		}
		let s = given;
		if (!s) {
			prog.last = Date.now();
			try {
				s = await api('/api/status');
			} catch (e) {
				signedOut(e);
				return;
			}
		}
		// the server running short of storage (1.2.0.2): a line above the progress, also when nothing is in progress
		const sp = $('fa-space');
		if (sp) {   // a page from before 1.2.0.2 still open with this script: no line, no error
			sp.textContent = s.space ? s.space.text : '';
			sp.classList.toggle('fa-space-critical', !!s.space && s.space.level === 'critical');
			softShow(sp, !!s.space);
		}
		filingNote($('fa-filing'), s.filing, tr);
		window.FundusFilingOffer($('fa-offer'), s, {
			tr,
			open: () => openLinkInApp($('fa-settings').href.split('#')[0] + '#fundus-propose'),
			off: () => apiPost('/api/binders/offer', {}),
			again: () => pollStatus(),
		});
		// just installed, before the first background run (1.2.7.107): an empty list says why it is empty
		const wasFresh = prog.fresh;
		prog.fresh = !!s.fresh;
		const none = document.querySelector('#fa-results > .fa-empty');
		if (prog.fresh && !wasFresh && none && $('fa-q').value.trim() === '') {
			none.textContent = tr('Just installed: Fundus reads your files for the first time with the next background run, usually within a few minutes.');
		} else if (wasFresh && !prog.fresh) {
			if (none) {
				none.textContent = tr('No matches.');   // an unchanged (still empty) answer draws nothing anew
			}
			search(false, true);
		}
		privacyShow(s.privacy);   // the lock beside the filter (1.2.7.86)
		const p = s.progress;
		const box = $('fa-progress');
		// only a few files waiting (just saved or changed): files and contents count as done
		const settled = !p || s.settled;
		const namesOpen = !settled && (s.queueNames || 0) > 0 && p.filesKnown < p.filesTotal;
		const contentOpen = !settled && p.contentDone < p.contentTotal;
		// word lists for "best match" made from the stored texts (1.1.0.50): the third row
		const w = s.words || null;
		const cv = s.covers || null;   // album covers being looked up (1.1.1.14): the fourth row
		const oc = s.ocr || null;      // PDFs waiting for text recognition (1.1.1.73): the fifth row
		const ml = s.mail || null;     // mails being indexed (1.1.1.120): the sixth row
		const fb = s.filingCalc || null;   // the filing being worked out (1.2.7.45)
		const sv = s.stills || null;   // stills of videos being made (1.2.7.83, Jo)
		const pv = s.previews || null;   // occ fundus:previews at work (1.3.1.5, Jo)
		window.FundusStills.look(sv);   // … and those just made into the list
		prog.on = !!(namesOpen || contentOpen || w || cv || oc || ml || fb || sv || pv || prog.fresh);
		if (!namesOpen && !contentOpen && !w && !cv && !oc && !ml && !fb && !sv && !pv) {
			softShow(box, false);   // folds away softly (1.1.2.52)
			liveFiles.stop();
			liveContent.stop();
			liveWords.stop();
			liveCovers.stop();
			return;
		}
		const now = Date.now();
		const fK = p ? (namesOpen ? p.filesKnown : p.filesTotal) : 0;
		const cD = p ? (contentOpen ? p.contentDone : p.contentTotal) : 0;
		// clean-up and making of the word lists count differently: a fresh pace when one follows the other
		const mode = w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : '';
		if (prog.tidy !== mode) {
			prog.tidy = mode;
			prog.samples = [];
		}
		prog.samples = prog.samples.filter((x) => now - x.t < 600000);
		prog.samples.push({ t: now, f: fK, c: cD, w: w ? w.done : 0 });
		const kind = namesOpen ? 'f' : (contentOpen ? 'c' : (w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : (fb ? 'b' : (cv ? 'v' : (oc ? 'o' : (ml ? 'm' : (sv ? 's' : 'r')))))));
		const left = kind === 'f' ? eta('f', p.filesTotal - p.filesKnown)
			: kind === 'c' ? eta('c', p.contentTotal - p.contentDone) : kind === 'w' || kind === 't' || kind === 'z' || kind === 'k' ? eta('w', w.total - w.done) : '';
		// further jobs running at the same time: named in the folded line (1.2.6.32, Jo)
		const others = [namesOpen, contentOpen, w, fb, cv, oc, ml, sv, pv].filter(Boolean).length - 1;
		$('fa-progress-label').textContent = tr({ f: 'Recording files', c: 'Indexing contents', w: 'Making word lists', t: 'Tidying word lists', z: 'Reorganizing the database', k: 'Recognizing document types', b: 'Working out the filing', v: 'Album cover search', o: 'Text recognition', m: ml && ml.att ? 'Reading mail attachments' : 'E-mail', s: 'Video previews', r: pv && pv.repair ? 'Repairing previews' : 'Checking previews' }[kind])
			+ (others > 0 ? ' · ' + (others === 1 ? tr('1 more') : tr('{n} more', { n: String(others) })) : '');
		progShort.kind = kind;
		progShort.left = left;
		// Opened view: all rows like on the desktop page.
		if (p) {
			liveFiles.set(fK, p.filesTotal);
			liveContent.set(cD, p.contentTotal);
		}
		// only the jobs that are running – finished ones (✓) are left out (1.2.6.32, Jo)
		$('fa-pf-row').hidden = !namesOpen;
		$('fa-pc-row').hidden = !contentOpen;
		$('fa-pw-row').hidden = !w;
		// a clean-up of the word lists has its own label in the same row (1.2.6.29)
		$('fa-pw-label').textContent = tr(w && w.opt ? 'Reorganizing the database' : w && w.tidy ? 'Tidying word lists' : w && w.cls ? 'Recognizing document types' : 'Making word lists');
		reorgNote(w, $('fa-p-scope'), (t) => toast(t, 8000), kind === 'm' && ml && ml.att ? 'a' : kind === 'r' && !pv.repair ? 'p' : kind);
		if (w) {
			liveWords.set(w.done, w.total);
		} else {
			liveWords.stop();
		}
		$('fa-pb-row').hidden = !fb;
		if (fb) {
			filingRow(fb.done, fb.total);
		}
		$('fa-pv-row').hidden = !cv;
		if (cv) {
			liveCovers.set(cv.done, cv.total);
		} else {
			liveCovers.stop();
		}
		$('fa-po-row').hidden = !oc;
		if (oc) {
			ocrRow(oc.done, oc.total);
			if (oc.hour > 0) {
				// the pace (1.1.1.92, Jo: not to be seen that and how fast it goes on)
				$('fa-po-num').textContent = tr('{n} per hour', { n: fmtN(oc.hour) }) + ' · ' + $('fa-po-num').textContent;
			}
			if (oc.halted) {
				// stopped after an error (1.1.1.80): the admin switches it on again
				$('fa-po-num').textContent = tr('stopped – see the administration settings');
			}
		}
		$('fa-pm-row').hidden = !ml;
		if (ml) {
			// the PDFs attached to mails read afterwards (1.2.6.46): the same row, its own name
			$('fa-pm-label').textContent = tr(ml.att ? 'Reading mail attachments' : 'E-mail');
			mailRow(ml.done, ml.total);
		}
		$('fa-ps-row').hidden = !sv;
		if (sv) {
			stillRow(sv.done, sv.total);
			if (sv.hour > 0) {
				$('fa-ps-num').textContent = tr('{n} per hour', { n: fmtN(sv.hour) }) + ' · ' + $('fa-ps-num').textContent;   // the pace, as for OCR
			}
		}
		$('fa-pr-row').hidden = !pv;
		if (pv) {
			$('fa-pr-label').textContent = tr(pv.repair ? 'Repairing previews' : 'Checking previews');
			previewRow(pv.done, pv.total);
		}
		$('fa-p-eta').textContent = left;
		$('fa-p-eta').hidden = left === '';
		softShow(box, true);
	}

	/*
	 * Reorganized after an update (1.2.6.32, Jo: the users do not know what Fundus does): below the bar
	 * instead of the usual line while it runs, and once as a message – per reorganization and device.
	 */
	/*
	 * The line below the bar names what the running job does (1.2.6.47, Jo: "Reading mail attachments" was explained as
	 * recording names): one line per kind, the files' line for recording and indexing.
	 */
	const SCOPE_NOTES = {
		w: 'Fundus makes word lists from the stored texts, so that “Best match” finds the most fitting hits.',
		t: 'Fundus tidies its word lists – they get smaller, and search keeps working.',
		k: 'Fundus works out what each document is and whom it is from – from the texts it stored, no file is read again.',
		b: 'Fundus works out which documents go into your filing binders and tabs – list and search keep working.',
		v: 'Fundus looks up album covers for your music online.',
		o: 'Scanned PDFs get a text layer, so that their contents can be found.',
		s: 'Fundus makes a picture of each video for the lists, newest first.',
		r: 'Fundus looks through the previews Nextcloud has on record and lets those be made anew whose picture is missing. Your files are not touched.',
		p: 'Fundus looks through the previews Nextcloud has on record, whether their pictures are there. Nothing is changed.',
		m: 'Fundus reads your mails in the background, newest first.',
		a: 'Fundus fetches the PDF attachments of older mails once from the mail server and reads their beginning – so that an invoice sent by mail is recognized as an invoice.',
	};
	function reorgNote(w, scope, say, kind) {
		if (w && w.opt) {
			// the tables being rewritten (1.2.6.34): the line below the bar, no message – it takes minutes
			scope.textContent = tr('The database is being reorganized in the background. No data is lost, and search keeps working.');
			return;
		}
		const mark = w && w.reorg ? String(w.reorg) : '';
		scope.textContent = tr(mark ? 'After the update, the database is reorganized in the background. No data is lost, and search keeps working.'
			: SCOPE_NOTES[kind] || 'Fundus first records all names, so you find files by their name right away, and then indexes the contents, newest first.');
		if (!mark) {
			return;
		}
		try {
			if (localStorage.getItem('fundus.reorgSeen') === mark) {
				return;
			}
			localStorage.setItem('fundus.reorgSeen', mark);
		} catch (e) {
			return;   // no storage: the line below the bar must do
		}
		say(tr('After the update, the database is reorganized in the background. No data is lost, and search keeps working.'));
	}

	function eta(key, remaining) {
		const a = prog.samples[0];
		const b = prog.samples[prog.samples.length - 1];
		const secs = (b.t - a.t) / 1000;
		const rate = secs >= 120 ? (b[key] - a[key]) / secs : 0;
		if (rate <= 0 || remaining <= 0) {
			return '';
		}
		const m = remaining / rate / 60;
		if (m < 5) {
			return tr('A few minutes left');
		}
		if (m < 90) {
			return tr('About {n} minutes left', { n: String(Math.round(m / 5) * 5) });
		}
		const h = m / 60;
		return h < 48 ? tr('About {n} hours left', { n: String(Math.round(h)) }) : tr('About {n} days left', { n: String(Math.round(h / 24)) });
	}

	// ------------------------------------------------------------ MiniMark

	// prev: files opened from inside the viewer (a link in MiniMark, "Open folder"); Back returns to them.
	const viewer = { hit: null, mode: '', seq: 0, pdf: null, pdfTask: null, pdfDl: null, marks: [], prev: [] };

	/** WebDAV address of a file (same sign-in as this page). */
	/*
	 * A file fetched from Nextcloud (WebDAV) – the one way for all of them (1.2.4.22, Jo: at the start
	 * Safari's own "Sign in to cloud.example.com" dialog came up, or the last PDF showed only the loading
	 * card). With an expired session Nextcloud asked the browser for a password; marked as a request of
	 * the page (X-Requested-With, as MiniMark does) it does not, it only says 401 – then Fundus signs in
	 * again itself and asks once more.
	 */
	async function davFetch(url, o) {
		const opts = Object.assign({}, o, { headers: Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, (o && o.headers) || {}) });
		let res = await fetch(url, opts);
		if (res.status === 401) {
			await signInAgain(async () => {
				res = await fetch(url, opts);
			}, () => res);
		}
		return res;
	}

	function davUrl(h) {
		if (h.url) {
			return h.url;   // an attachment of a mail (1.1.2.14): fetched through Fundus from the mail server
		}
		return D.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
	}

	function minimarkUrl(h) {
		// embed=1: MiniMark shows only this file and does not restore earlier tabs (needs a MiniMark
		// version that knows it; older ones ignore it).
		// No &find= any more (1.1.0.15): after a Fundus search MiniMark opens with its find bar and the
		// search word (autoFind at ready) – the marks from &find= came on top with a pill and a count of
		// their own (other word forms: 352 next to the bar's 371). The Nextcloud page never passed them.
		// view=1: MiniMark opens read-only without its bars; the edit button switches (MiniMark ≥ 1.3.8.7).
		return D.minimark + '#nc=' + encodeURIComponent(davUrl(h)) + '&embed=1&view=1'
			+ (mmDiag() ? '&diag=1' : '');
	}

	/** The file cannot be shown here after all (e.g. a video format the device does not play). */
	function showFail(h, note, retry) {
		const box = $('fa-viewer-frame');
		box.textContent = '';
		const c = document.createElement('div');
		c.className = 'fa-vfail';
		const msg = document.createElement('div');
		msg.textContent = note;
		const nc = document.createElement('button');
		nc.type = 'button';
		nc.className = 'fa-secondary';
		if (h.attachment) {
			// an attachment (1.1.2.14): no file in Nextcloud – the browser's download instead
			nc.textContent = tr('Download');
			nc.addEventListener('click', () => {
				const a = document.createElement('a');
				a.href = h.download;
				a.download = h.name;
				document.body.appendChild(a);
				a.click();
				a.remove();
			});
		} else {
			nc.textContent = tr('Open in Nextcloud');
			nc.addEventListener('click', () => openInNextcloud(h));
		}
		if (h.webUrl && !(h.fileId > 0)) {
			c.append(msg);   // a web page: no file in Nextcloud (the share button opens it in the browser)
		} else {
			c.append(msg, nc);
		}
		if (retry) {
			// 1.2.3.37 (Jo): a video that did not load over a slow line – once more, as it comes now
			const again = document.createElement('button');
			again.type = 'button';
			again.className = 'fa-secondary';
			again.textContent = tr('Try again');
			again.addEventListener('click', retry);
			c.append(again);
		}
		box.appendChild(c);
	}

	// ---------------------------------------------------------- find in file

	/*
	 * Jumps to the searched words in an opened PDF or text file: every place is marked, the
	 * first one is shown, and "⌃ 3 / 12 ⌄" at the bottom goes to the previous or next one
	 * (buttons to tap; with a keyboard also Enter / Shift+Enter). Same words and word forms as
	 * the marks in the result list.
	 */
	const find = { list: [], at: -1, scanning: false };
	/** The find field of the PDF viewer (magnifier in its head, 1.1.0.9): open, and its timer. */
	const pdfQ = { open: false, t: 0 };

	function findReset() {
		find.list = [];
		find.at = -1;
		find.scanning = false;
		$('fa-find').hidden = true;
		pdfQ.open = false;
		clearTimeout(pdfQ.t);
		$('fa-pfind').hidden = true;
		$('fa-find-q').value = '';
		viewer.text = null;
	}

	function findUi() {
		const n = find.list.length;
		const typing = pdfQ.open;
		// typing in the PDF's find field: its count sits in the field (as in MiniMark), not in the pill
		$('fa-find').hidden = true;   // 1.1.0.11: the find bar under the head instead (as in MiniMark)
		$('fa-find-pos').textContent = n === 0 ? tr('Searching …') : (find.at + 1) + ' / ' + n + (find.scanning ? '+' : '');
		if (!typing && (n > 0 || find.scanning) && findCan()) {
			// places of the Fundus search: the bar opens with its word; with a keyboard the cursor goes
			// into it (Enter / Shift+Enter: next / previous place, 1.1.0.54), on a phone not (no keyboard)
			pdfFindToggle(true, !!(window.FundusMiniMark && window.FundusMiniMark.keyboardFirst()));
			return;
		}
		if (typing) {
			const has = findTerms($('fa-find-q').value).length > 0;
			$('fa-pfind-count').textContent = !has ? '' : (n === 0 ? (find.scanning ? '…' : '0/0') : (find.at + 1) + '/' + n + (find.scanning ? '+' : ''));
			$('fa-pfind-prev').disabled = n < 2;
			$('fa-pfind-next').disabled = n < 2;
			$('fa-pfind-clr').hidden = !$('fa-find-q').value;
		}
		$('fa-find-prev').disabled = n < 2;
		$('fa-find-next').disabled = n < 2;
	}

	/**
	 * To place i: into the upper third. smooth (a step: ↩ / ⇧↩, ⌃ ⌄): it glides there, as in MiniMark
	 * (FundusScroll, collect.js); the first place while typing or on opening: at once. A place already in
	 * sight (40 px from the edges) is not scrolled to (1.1.0.59).
	 */
	function findGo(i, smooth) {
		const n = find.list.length;
		if (!n) {
			return;
		}
		find.at = ((i % n) + n) % n;
		find.list.forEach((x, j) => x.group.forEach((el) => el.classList.toggle('fa-mark-cur', j === find.at)));
		const el = find.list[find.at].group[0];
		const box = $('fa-viewer-frame');
		let r = el.getBoundingClientRect();
		const frame = el.ownerDocument !== document && el.ownerDocument.defaultView ? el.ownerDocument.defaultView.frameElement : null;
		if (frame) {
			// a mark in a mail's HTML (1.1.2.14): its place in this page
			const fr = frame.getBoundingClientRect();
			r = { top: fr.top + r.top, bottom: fr.top + r.bottom, left: fr.left + r.left, right: fr.left + r.right };
		}
		const b = box.getBoundingClientRect();
		const inSight = r.top >= b.top + 40 && r.bottom <= b.bottom - 40;
		if (!inSight) {
			window.FundusScroll.to(box, box.scrollTop + r.top - b.top - box.clientHeight / 3, !!smooth);
		}
		if (r.left < b.left || r.right > b.right) {
			box.scrollLeft += r.left - b.left - box.clientWidth / 3;
		}
		findUi();
	}

	// ------------------------------------------------------------------ PDF

	/*
	 * PDFs with pdf.js (Mozilla, js/pdfjs): all pages one below the other, fitted to the width,
	 * larger/smaller with the buttons. Since 1.2.4.8 the file is downloaded whole by Fundus itself
	 * (pause, resume, cancel) and kept on the device (PDF_KEEP). Only the pages
	 * near the visible part are drawn; pages far away are released again (memory on phones).
	 */
	let pdfLib = null;

	async function loadPdfLib() {
		if (!pdfLib) {
			pdfLib = await import(D.web + '/js/pdfjs/pdf.mjs?v=' + VERSION);
			pdfLib.GlobalWorkerOptions.workerSrc = D.web + '/js/pdfjs/pdf.worker.mjs?v=' + VERSION;
		}
		return pdfLib;
	}

	/*
	 * PDFs kept on the device (1.2.4.7, Jo: the same PDF was loaded anew at every opening – on the
	 * iPhone over LTE). The PDFs opened last, together at most 300 MB, lie in the browser's own store
	 * (Cache Storage "fundus-pdf"); the one used longest ago goes first. Before a kept one is shown, a
	 * short HEAD asks the server for the file's ETag: changed → loaded anew; no answer at all (no
	 * network) → the kept one is shown. A PDF over 150 MB is not kept. Signing out deletes them all.
	 * The list of what is kept (ETag, size, last use) is in localStorage under PDF_KEEP.key.
	 */
	const PDF_KEEP = { name: 'fundus-pdf', key: 'fundus.pdfkept', max: 300 * 1024 * 1024, one: 150 * 1024 * 1024 };

	function pdfKeptIndex() {
		try {
			return JSON.parse(localStorage.getItem(PDF_KEEP.key) || '{}') || {};
		} catch (e) {
			return {};
		}
	}

	function pdfKeptSave(ix) {
		try {
			localStorage.setItem(PDF_KEEP.key, JSON.stringify(ix));
		} catch (e) {
			// no room for the list: the PDFs are simply loaded again
		}
	}

	/** The file's ETag on the server: a string, null (the server said no – gone, not allowed) or undefined (no network). */
	async function pdfEtag(url) {
		// an answer that does not come counts as no network (1.2.4.21, Jo: at the start the last PDF
		// showed only the loading card – the step that hung is in the size log)
		const ctrl = new AbortController();
		const t = setTimeout(() => ctrl.abort(), 8000);
		try {
			const r = await davFetch(url, { method: 'HEAD', credentials: 'include', cache: 'no-store', signal: ctrl.signal });
			pdfStep('check HTTP ' + r.status);
			return r.ok ? (r.headers.get('ETag') || '') : null;
		} catch (e) {
			pdfStep('check ' + (ctrl.signal.aborted ? 'no answer in 8 s' : 'failed: ' + ((e && e.message) || e)));
			return undefined;
		} finally {
			clearTimeout(t);
		}
	}
	/** Measuring aid (1.2.4.21): the steps of opening a PDF with their time, in the size log. */
	let pdfStepT = 0;
	function pdfStep(what) {
		sizeLog('pdf ' + Math.round(performance.now() - pdfStepT) + ' ms: ' + what);
	}

	/** { etag, data? } – data: the kept PDF, when it is still the file on the server (or the server cannot be reached). */
	async function pdfKeptGet(url) {
		const etag = await pdfEtag(url);
		const ix = pdfKeptIndex();
		const e = ix[url];
		if (!e || !window.caches) {
			return { etag };
		}
		try {
			const c = await caches.open(PDF_KEEP.name);
			if (etag !== undefined && etag !== e.etag) {
				delete ix[url];
				pdfKeptSave(ix);
				await c.delete(url);
				return { etag };
			}
			const r = await c.match(url);
			if (!r) {
				delete ix[url];
				pdfKeptSave(ix);
				return { etag };
			}
			const data = new Uint8Array(await r.arrayBuffer());
			e.used = Date.now();
			pdfKeptSave(ix);
			sizeLog('pdf: from the device (' + Math.round(data.byteLength / 1024) + ' KB' + (etag === undefined ? ', server not reached' : '') + ')');
			return { etag, data };
		} catch (err) {
			return { etag };
		}
	}

	/**
	 * Keeps a downloaded PDF, then makes room: the one used longest ago goes first. resp: a Response
	 * made of the bytes before they went to pdf.js (which takes them over), size: their length.
	 */
	async function pdfKeep(url, etag, resp, size) {
		if (!etag || !window.caches || size > PDF_KEEP.one) {
			return;
		}
		try {
			const c = await caches.open(PDF_KEEP.name);
			await c.put(url, resp);
			const ix = pdfKeptIndex();
			ix[url] = { etag, size, used: Date.now() };
			let total = Object.values(ix).reduce((sum, x) => sum + (x.size || 0), 0);
			for (const [u, x] of Object.entries(ix).sort((a, b) => a[1].used - b[1].used)) {
				if (total <= PDF_KEEP.max) {
					break;
				}
				if (u !== url) {
					total -= x.size || 0;
					delete ix[u];
					await c.delete(u);
				}
			}
			pdfKeptSave(ix);
		} catch (e) {
			// the device has no room: not kept this time
		}
	}

	/*
	 * The download of a PDF in Fundus' own hands (1.2.4.8, Jo: pause, resume and cancel a slow or
	 * hanging download). One request, read as it comes; the ring shows how much. dl (filled here):
	 * toggle() pauses (the request stops, what came is kept) or resumes (a new request asks only for
	 * the rest – Range, If-Range with the ETag: a file changed meanwhile comes whole again); cancel().
	 * A broken connection pauses by itself ("Connection lost"); "Resume" goes on from there.
	 * Resolves with the bytes, rejects on cancel or when the server refuses.
	 */
	function pdfDownload(url, etag, size, card, dl) {
		return new Promise((resolve, reject) => {
			let buf = new Uint8Array(size > 0 ? size : 1 << 20);
			let got = 0;
			let total = size > 0 ? size : 0;
			let ctrl = null;
			const put = (v) => {
				if (got + v.byteLength > buf.byteLength) {
					const more = new Uint8Array(Math.max(buf.byteLength * 2, got + v.byteLength));
					more.set(buf.subarray(0, got));
					buf = more;
				}
				buf.set(v, got);
				got += v.byteLength;
			};
			const run = async () => {
				const mine = ctrl = new AbortController();
				const headers = {};
				if (got > 0) {
					headers.Range = 'bytes=' + got + '-';
					if (etag) {
						headers['If-Range'] = etag;
					}
				}
				try {
					const r = await davFetch(url, { credentials: 'include', cache: 'no-store', headers, signal: mine.signal });
					pdfStep('download HTTP ' + r.status);
					if (!r.ok) {
						throw Object.assign(new Error('HTTP ' + r.status), { refused: true });
					}
					if (got > 0 && r.status !== 206) {
						got = 0;   // the whole file again (changed meanwhile, or no Range)
					}
					const len = Number(r.headers.get('Content-Length')) || 0;
					if (len) {
						total = got + len;
					}
					const rd = r.body.getReader();
					for (;;) {
						const { done, value } = await rd.read();
						if (done) {
							break;
						}
						put(value);
						if (card.progress && total > 0) {
							card.progress(got, total);
						}
					}
					dl.state = 'done';
					resolve(got === buf.byteLength ? buf : buf.slice(0, got));
				} catch (e) {
					if (dl.state === 'cancel' || (dl.state === 'pause' && mine.signal.aborted)) {
						return;   // stopped by hand
					}
					if (e.refused) {
						dl.state = 'fail';
						reject(e);
						return;
					}
					dl.state = 'pause';
					if (card.paused) {
						card.paused(true, tr('Connection lost'));
					}
					sizeLog('pdf: download interrupted at ' + Math.round(got / 1024) + ' KB');
				}
			};
			dl.state = 'run';
			dl.toggle = () => {
				if (dl.state === 'run') {
					dl.state = 'pause';
					ctrl.abort();
					if (card.paused) {
						card.paused(true);
					}
					sizeLog('pdf: download paused at ' + Math.round(got / 1024) + ' KB');
				} else if (dl.state === 'pause') {
					dl.state = 'run';
					if (card.paused) {
						card.paused(false);
					}
					run();
				}
			};
			dl.cancel = () => {
				if (dl.state === 'done' || dl.state === 'cancel') {
					return;
				}
				dl.state = 'cancel';
				if (ctrl) {
					ctrl.abort();
				}
				reject(new Error('cancelled'));
			};
			run();
		});
	}

	/** Signing out: no PDF of this account stays on the device. */
	async function pdfKeptClear() {
		try {
			localStorage.removeItem(PDF_KEEP.key);
			if (window.caches) {
				await caches.delete(PDF_KEEP.name);
			}
		} catch (e) {
			// nothing kept
		}
	}

	async function openPdf(h, box, seq) {
		// the card's "Pause"/"Resume" and "Cancel" (1.2.4.8): the download below, Back (closePdf)
		const dl = {};
		let spinOff = loadCard(box, '', false, { onPause: () => dl.toggle && dl.toggle() });
		const url = davUrl(h);
		pdfStepT = performance.now();
		pdfStep('open' + (performance.now() < 20000 ? ' (app start)' : ''));
		// a mail's attachment (h.url) is not kept; the check runs while pdf.js loads
		const keptP = h.url ? Promise.resolve({}) : pdfKeptGet(url);
		const lib = await loadPdfLib();
		pdfStep('pdf.js ready');
		const kept = await keptP;
		pdfStep(kept.data ? 'kept on the device' : 'to load');
		let data = kept.data;
		if (!data) {
			viewer.pdfDl = dl;
			try {
				data = await pdfDownload(url, kept.etag, h.size, spinOff, dl);
				pdfStep('loaded ' + Math.round(data.byteLength / 1024) + ' KB');
			} catch (e) {
				pdfStep('load stopped: ' + ((e && e.message) || e));
				throw e;
			} finally {
				if (viewer.pdfDl === dl) {
					viewer.pdfDl = null;
				}
			}
			if (seq !== viewer.seq) {
				return;
			}
			if (!h.url && kept.etag && data.byteLength <= PDF_KEEP.one) {
				// the copy for the device is made now: pdf.js takes the bytes over
				pdfKeep(url, kept.etag, new Response(data), data.byteLength);
			}
		}
		const task = lib.getDocument({ data, isEvalSupported: false });
		viewer.pdfTask = task;   // closing the viewer stops it (closePdf)
		const doc = await task.promise.finally(() => {
			if (viewer.pdfTask === task) {
				viewer.pdfTask = null;
			}
		});
		pdfStep('read by pdf.js, ' + doc.numPages + ' pages');
		if (seq !== viewer.seq) {
			doc.destroy();
			return;
		}
		const first = await doc.getPage(1);
		const base = first.getViewport({ scale: 1 });
		const P = viewer.pdf = { doc, scale: 1, pages: [], obs: null, ratio: base.height / base.width };
		spinOff();
		box.textContent = '';
		// the loading card stays until the first page is drawn
		spinOff = loadCard(box);
		P.spinOff = spinOff;
		const list = document.createElement('div');
		list.className = 'fa-pdf-pages';
		box.appendChild(list);
		pdfTextFit.disconnect();   // only the open PDF's pages are watched
		for (let i = 1; i <= doc.numPages; i++) {
			const pg = document.createElement('div');
			pg.className = 'fa-pdf-page';
			pg.dataset.n = String(i);
			pg.style.aspectRatio = '1 / ' + P.ratio;   // corrected once the page is drawn
			list.appendChild(pg);
			pdfTextFit.observe(pg);
			P.pages.push({ el: pg, drawn: false, busy: false, task: null, want: false, wait: 0 });
		}
		P.obs = new IntersectionObserver((entries) => {
			entries.forEach((e) => {
				const p = P.pages[Number(e.target.dataset.n) - 1];
				const n = Number(e.target.dataset.n);
				p.want = e.isIntersecting;
				clearTimeout(p.wait);
				if (e.isIntersecting) {
					// drawn once it stays near the visible part for a moment: pages flown past while
					// gliding to a match (or a fast scroll) are not drawn – they filled the queue and the
					// page arrived at stayed white (1.1.0.60)
					p.wait = setTimeout(() => drawPage(P, p, n), 120);
				} else {
					releasePage(p);
				}
			});
		}, { root: box, rootMargin: '150% 0px' });
		P.pages.forEach((p) => P.obs.observe(p.el));
		box.addEventListener('scroll', () => pdfCounter(P, box), { passive: true });
		pdfZoomUi(P);
		pdfCounter(P, box);
		$('fa-pdf-zoom').hidden = false;
		mmFindUi(false);   // the magnifier: a find field for the PDF (as in MiniMark)
		pdfFind(P, viewer.marks).catch(() => {
			find.scanning = false;
			findUi();
		});
	}

	/**
	 * Looks for the searched words page by page in the PDF's text (pdf.js) and lays a mark over
	 * every place. The first one is shown as soon as it is found; the count grows while the rest
	 * of the document is searched ("2 / 7+").
	 */
	async function pdfFind(P, marks) {
		const re = markRegex(marks);
		if (!re) {
			return;
		}
		const gen = P.findGen = (P.findGen || 0) + 1;   // a newer search (typed) stops this one
		const stale = () => viewer.pdf !== P || P.findGen !== gen;
		find.scanning = true;
		findUi();
		for (let n = 1; n <= P.doc.numPages; n++) {
			if (stale()) {
				return;
			}
			const page = await P.doc.getPage(n);
			const tc = await page.getTextContent();
			if (stale()) {
				return;
			}
			const vp = page.getViewport({ scale: 1 });
			let text = '';
			const spans = [];
			tc.items.forEach((it) => {
				if (typeof it.str !== 'string') {
					return;
				}
				spans.push({ start: text.length, it });
				text += it.str + (it.hasEOL ? ' ' : '');
			});
			re.lastIndex = 0;
			let m;
			while ((m = re.exec(text)) !== null) {
				if (m[0].length === 0) {
					re.lastIndex++;
					continue;
				}
				const a = m.index;
				const b = a + m[0].length;
				const boxes = [];
				for (const sp of spans) {
					const len = sp.it.str.length;
					if (!len || sp.start + len <= a || sp.start >= b) {
						continue;
					}
					const box = pdfMarkBox(vp, sp.it, tc.styles[sp.it.fontName],
						Math.max(a, sp.start) - sp.start, Math.min(b, sp.start + len) - sp.start);
					if (box) {
						boxes.push(box);
					}
				}
				const group = pdfMarkEls(vp, boxes);
				group.forEach((d) => P.pages[n - 1].el.appendChild(d));
				if (group.length) {
					find.list.push({ group });
					if (find.list.length === 1) {
						findGo(0);
					} else {
						findUi();
					}
				}
			}
			page.cleanup();
		}
		find.scanning = false;
		findUi();
	}

	/*
	 * Box over characters [from, to) of one pdf.js text item, in page pixels (scale 1). The item only
	 * tells where it starts and how wide it is, so the position inside it comes from measuring the
	 * text in the item's font family (like pdf.js's own text layer); height from the font's ascent
	 * and descent. Boxes that make no sense (outside the page, hidden text) are left out.
	 */
	const measureCtx = document.createElement('canvas').getContext('2d');

