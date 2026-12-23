//@@ fundus.js – status, progress, rescan, filter menu
	function showStatus(s) {
		el.status.textContent = [
			tr('Index: {n} files', { n: fmtN(s.docs) }),
			tr('waiting: {n}', { n: fmtN(s.queue) }),
			tr('content follows: {n}', { n: fmtN(s.queueContent) }),
			// album covers from the internet, when switched on (1.1.1.17; before "PDF text" since 1.1.1.18)
			s.coversAll ? tr('album cover search: {done} of {total} albums', { done: fmtN(s.coversAll.done), total: fmtN(s.coversAll.total) }) : '',
			tr('PDF text: {v}', { v: s.pdf ? tr('on') : tr('missing') }),
			tr('word forms: {v}', { v: s.stemmer === 'snowball' ? (s.stemmerEn ? tr('German + English') : tr('on')) : tr('simple') }),
		].filter(Boolean).join(' · ');
		// the server running short of storage (1.2.0.2): the line the server wrote, as in the app
		const sp = $('fundus-space');
		if (sp) {
			sp.hidden = !s.space;
			sp.textContent = s.space ? s.space.text : '';
			sp.classList.toggle('fundus-space-critical', !!s.space && s.space.level === 'critical');
		}
		filingNote($('fundus-filing'), s.filing, tr);
		window.FundusFilingOffer($('fundus-offer'), s, {
			tr,
			open: () => {
				location.href = OC.generateUrl('/settings/user/fundus') + '#fundus-propose';
			},
			off: () => postJson('/api/binders/offer', {}),
			again: () => loadStatus(),
		});
		privacyShow(s.privacy);   // the lock beside the filter (1.2.7.86)
		showVersions();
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
			a.textContent = tr('To the template …');
			box.appendChild(a);
		}
	}

	async function loadStatus() {
		try {
			const s = await api('/api/status');
			window.FundusStills.look(s.stills || null);   // stills just made into the list (1.2.7.104)
			showStatus(s);
			return s;
		} catch (e) {
			el.status.textContent = '';
			showVersions();
			return null;
		}
	}

	// ------------------------------------------------------------- progress
	// Files are read in the background only (cron, or "occ fundus:index"); the page shows how
	// far it is.

	const work = { running: false, totalN: 0, totalC: 0, doneN: 0, doneC: 0 };

	/**
	 * @param {boolean} [busy] spinner on/off; default: on while reading runs
	 */
	function progress(text, pct, sub, busy) {
		liveFiles.stop();
		liveContent.stop();
		liveWords.stop();
		liveCovers.stop();
		setFoldable(false);
		el.prog.hidden = false;
		el.progSingle.hidden = false;
		el.progRows.hidden = true;
		el.progText.parentNode.hidden = false;
		el.progEta.textContent = '';
		el.progSpin.hidden = !(busy === undefined ? work.running : busy);
		el.progText.textContent = text;
		el.progSub.textContent = sub || '';
		// pct null: total not known yet – the bar runs to and fro instead of showing a share.
		el.prog.classList.toggle('fundus-progress-open', pct === null);
		el.progBar.style.width = pct === null ? '' : Math.max(0, Math.min(100, pct)) + '%';
		el.prog.classList.toggle('fundus-progress-error', false);
	}

	function progressError(text) {
		progress(text, 100, '', false);
		el.prog.classList.add('fundus-progress-error');
	}

	function setRescanBusy(on, label) {
		el.rescan.disabled = on;
		el.rescan.textContent = on ? label : tr('Re-read files');
	}

	/**
	 * Progress against fixed yardsticks from the server (same numbers after a reload):
	 * "Recording files" = files known to Fundus of all files in the user's Nextcloud,
	 * "Indexing contents" = files with readable content done of those known.
	 */
	function showPhase(s) {
		const p = s.progress;
		if (!p) {
			return;
		}
		el.prog.hidden = false;
		el.progSpin.hidden = !s.busy;
		el.progText.textContent = s.busy ? tr('Reading in the background …') : tr('Waiting for the next background run …');
		// The bars show the activity; the head line (spinner + text) only for background reading.
		el.progText.parentNode.hidden = el.progText.textContent === '';
		el.progSingle.hidden = true;
		el.progRows.hidden = false;
		el.prog.classList.remove('fundus-progress-error');
		// only a few files waiting (settled, just saved or changed): names and contents count as done –
		// the word lists are what is open (as in the app). Those few files had no pace, so the time left
		// was never shown (1.1.0.54).
		const settled = s.queue === 0 || s.settled;
		// Names queue empty: every file there is has been recorded (the rest are exclusions).
		const filesDone = settled || (s.queueNames || 0) === 0 ? p.filesTotal : Math.min(p.filesKnown, p.filesTotal);
		const cDone = settled ? p.contentTotal : p.contentDone;
		const w = s.words || null;
		// clean-up and making of the word lists count differently: a fresh pace when one follows the other (1.2.6.29)
		const mode = w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : '';
		if (work.tidy !== mode) {
			work.tidy = mode;
			work.samples = [];
		}
		const left = eta(filesDone, p.filesTotal, cDone, p.contentTotal, w ? w.done : 0, w ? w.total : 0);
		el.progEta.textContent = left;
		// Folded view: the job that is still open, with percent and time left (like the app).
		const namesOpen = filesDone < p.filesTotal;
		const contentOpen = cDone < p.contentTotal;
		const cv = s.covers || null;
		const oc = s.ocr || null;   // PDFs waiting for text recognition (1.1.1.73)
		const ml = s.mail || null;  // mails being indexed (1.1.1.120)
		const fb = s.filingCalc || null;   // the filing being worked out (1.2.7.45)
		const sv = s.stills || null;   // stills of videos being made (1.2.7.83, Jo)
		const pv = s.previews || null;   // occ fundus:previews at work (1.3.1.5, Jo)
		progShort.kind = namesOpen ? 'f' : (contentOpen ? 'c' : (w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : (fb ? 'b' : (cv ? 'v' : (oc ? 'o' : (ml ? 'm' : (sv ? 's' : (pv ? 'r' : 'c'))))))));
		progShort.left = ['v', 'o', 'm', 'b', 's', 'r'].includes(progShort.kind) ? '' : left;
		// further jobs running at the same time: named in the folded line (1.2.6.32, Jo)
		const others = [namesOpen, contentOpen, w, fb, cv, oc, ml, sv, pv].filter(Boolean).length - 1;
		$('fundus-short-label').textContent = tr({ f: 'Recording files', c: 'Indexing contents', w: 'Making word lists', t: 'Tidying word lists', z: 'Reorganizing the database', k: 'Recognizing document types', b: 'Working out the filing', v: 'Album cover search', o: 'Text recognition', m: ml && ml.att ? 'Reading mail attachments' : 'E-mail', s: 'Video previews', r: pv && pv.repair ? 'Repairing previews' : 'Checking previews' }[progShort.kind])
			+ (others > 0 ? ' · ' + (others === 1 ? tr('1 more') : tr('{n} more', { n: String(others) })) : '');
		el.progSub.textContent = s.current ? tr('File: {file}', { file: s.current }) : '';
		liveFiles.set(filesDone, p.filesTotal);
		liveContent.set(cDone, p.contentTotal);
		// opened view: only the jobs that are running – finished ones (✓) are left out (1.2.6.32, Jo)
		$('fundus-prow-files').hidden = !namesOpen;
		$('fundus-prow-content').hidden = !contentOpen;
		el.rowWords.hidden = !w;
		// a clean-up of the word lists has its own label in the same row (1.2.6.29)
		$('fundus-prow-words-label').textContent = tr(w && w.opt ? 'Reorganizing the database' : w && w.tidy ? 'Tidying word lists' : w && w.cls ? 'Recognizing document types' : 'Making word lists');
		reorgNote(w, progShort.kind === 'm' && ml && ml.att ? 'a' : progShort.kind === 'r' && !pv.repair ? 'p' : progShort.kind);
		if (w) {
			liveWords.set(w.done, w.total);
		} else {
			liveWords.stop();
		}
		$('fundus-prow-filing').hidden = !fb;
		if (fb) {
			setRow($('fundus-bar-filing'), $('fundus-num-filing'), fb.done, fb.total);
			shortRow('b', fb.done, fb.total);
		}
		$('fundus-prow-covers').hidden = !cv;
		if (cv) {
			liveCovers.set(cv.done, cv.total);
		} else {
			liveCovers.stop();
		}
		$('fundus-prow-mail').hidden = !ml;
		if (ml) {
			$('fundus-prow-mail-label').textContent = tr(ml.att ? 'Reading mail attachments' : 'E-mail');   // 1.2.6.46
			setRow($('fundus-bar-mail'), $('fundus-num-mail'), ml.done, ml.total);
			shortRow('m', ml.done, ml.total);
		}
		$('fundus-prow-ocr').hidden = !oc;
		if (oc) {
			setRow($('fundus-bar-ocr'), $('fundus-num-ocr'), oc.done, oc.total);
			shortRow('o', oc.done, oc.total);
			if (oc.hour > 0) {
				// the pace (1.1.1.92, Jo: not to be seen that and how fast it goes on)
				$('fundus-num-ocr').textContent = tr('{n} per hour', { n: fmtN(oc.hour) }) + ' · ' + $('fundus-num-ocr').textContent;
			}
			if (oc.halted) {
				// stopped after an error (1.1.1.80): the admin switches it on again
				$('fundus-num-ocr').textContent = tr('stopped – see the administration settings');
			}
		}
		$('fundus-prow-previews').hidden = !pv;
		if (pv) {
			$('fundus-prow-previews-label').textContent = tr(pv.repair ? 'Repairing previews' : 'Checking previews');
			setRow($('fundus-bar-previews'), $('fundus-num-previews'), pv.done, pv.total);
			shortRow('r', pv.done, pv.total);
		}
		$('fundus-prow-stills').hidden = !sv;
		if (sv) {
			setRow($('fundus-bar-stills'), $('fundus-num-stills'), sv.done, sv.total);
			shortRow('s', sv.done, sv.total);
			if (sv.hour > 0) {
				$('fundus-num-stills').textContent = tr('{n} per hour', { n: fmtN(sv.hour) }) + ' · ' + $('fundus-num-stills').textContent;
			}
		}
		setFoldable(true);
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
		s: 'Fundus makes a picture of each video for the lists, newest first.',
		v: 'Fundus looks up album covers for your music online.',
		o: 'Scanned PDFs get a text layer, so that their contents can be found.',
		r: 'Fundus looks through the previews Nextcloud has on record and lets those be made anew whose picture is missing. Your files are not touched.',
		p: 'Fundus looks through the previews Nextcloud has on record, whether their pictures are there. Nothing is changed.',
		m: 'Fundus reads your mails in the background, newest first.',
		a: 'Fundus fetches the PDF attachments of older mails once from the mail server and reads their beginning – so that an invoice sent by mail is recognized as an invoice.',
	};
	function reorgNote(w, kind) {
		if (w && w.opt) {
			// the tables being rewritten (1.2.6.34): the line below the bar, no message – it takes minutes
			$('fundus-progress-scope').textContent = tr('The database is being reorganized in the background. No data is lost, and search keeps working.');
			return;
		}
		const mark = w && w.reorg ? String(w.reorg) : '';
		$('fundus-progress-scope').textContent = tr(mark ? 'After the update, the database is reorganized in the background. No data is lost, and search keeps working.'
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
			return;
		}
		if (window.OC && window.OC.Notification && window.OC.Notification.showTemporary) {
			window.OC.Notification.showTemporary(tr('After the update, the database is reorganized in the background. No data is lost, and search keeps working.'), { timeout: 8 });
		}
	}

	// ------------------------------------------------- fold / unfold progress

	let progOpen = true;
	try {
		progOpen = localStorage.getItem('fundus.progressOpen') !== '0';
	} catch (e) {
		progOpen = true;
	}

	/** Two-row progress can be folded; plain messages (errors, "Preparing …") cannot. */
	function setFoldable(on) {
		el.prog.classList.toggle('fundus-progress-toggle', on);
		el.prog.classList.toggle('fundus-progress-collapsed', on && !progOpen);
		$('fundus-progress-short').hidden = !on || progOpen;
		if (on) {
			el.prog.setAttribute('role', 'button');
			el.prog.setAttribute('tabindex', '0');
			el.prog.setAttribute('aria-expanded', progOpen ? 'true' : 'false');
			el.prog.title = tr('Show or hide details');
		} else {
			['role', 'tabindex', 'aria-expanded', 'title'].forEach((a) => el.prog.removeAttribute(a));
		}
	}

	function toggleProgress() {
		if (!el.prog.classList.contains('fundus-progress-toggle')) {
			return;
		}
		progOpen = !progOpen;
		try {
			localStorage.setItem('fundus.progressOpen', progOpen ? '1' : '0');
		} catch (e) {
			// not remembered
		}
		setFoldable(true);
	}



	// The folded line shows the open job from the same moving count as its row, so both agree.
	const progShort = { kind: '', left: '' };
	function shortRow(kind, d, t) {
		if (progShort.kind !== kind) {
			return;
		}
		const pct = t > 0 ? Math.floor((d * 100) / t) : 100;
		$('fundus-short-val').textContent = pct + ' %' + (progShort.left ? ' · ' + progShort.left : '');
		$('fundus-short-bar').style.width = pct + '%';
	}
	const liveFiles = makeLive((d, t) => {
		setRow(el.barFiles, el.numFiles, d, t);
		shortRow('f', d, t);
	});
	const liveContent = makeLive((d, t) => {
		setRow(el.barContent, el.numContent, d, t);
		shortRow('c', d, t);
	});
	// word lists for "best match" made from the stored texts (1.1.0.50): the third row
	const liveWords = makeLive((d, t) => {
		setRow(el.barWords, el.numWords, d, t);
		shortRow(['t', 'z', 'k'].includes(progShort.kind) ? progShort.kind : 'w', d, t);   // making or tidying the word lists
	});
	// album covers from the internet being looked up (1.1.1.14): the fourth row
	// real numbers only (1.1.1.16): the covers come in bursts, a forecast ran ahead and fell back
	const liveCovers = {
		set: (d, t) => {
			setRow($('fundus-bar-covers'), $('fundus-num-covers'), d, t);
			shortRow('v', d, t);
		},
		stop: () => {},
	};

	function setRow(bar, num, done, total) {
		const pct = total > 0 ? Math.floor((done * 100) / total) : 100;
		bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
		// a step that is finished: a short line with ✓, no bar (1.1.1.103, Jo: full bars said nothing)
		const fin = total > 0 && done >= total;
		const row = bar.closest('.fundus-prow');
		if (row) {
			row.classList.toggle('fundus-prow-done', fin);
		}
		num.textContent = fin ? '✓ ' + fmtN(total) : tr('{done} of {total}', { done: fmtN(done), total: fmtN(total) }) + '   ' + pct + ' %';
	}

	/**
	 * Rough time left from the pace of the last minutes. While names are still recorded only half
	 * of each run goes to contents, so contents speed up about twofold afterwards.
	 */
	function eta(fDone, fTotal, cDone, cTotal, wDone = 0, wTotal = 0) {
		const now = Date.now();
		work.samples = (work.samples || []).filter((x) => now - x.t < 600000);
		work.samples.push({ t: now, f: fDone, c: cDone, w: wDone });
		const first = work.samples[0];
		const secs = (now - first.t) / 1000;
		const remF = Math.max(0, fTotal - fDone);
		const remC = Math.max(0, cTotal - cDone);
		const remW = Math.max(0, wTotal - wDone);
		if (remF === 0 && remC === 0 && remW === 0) {
			return '';
		}
		if (secs < 120) {
			return tr('Time left is being estimated …');
		}
		// word lists are made alongside (a share of each run): the longer of the two
		const rateW = (wDone - (first.w || 0)) / secs;
		const tW = remW > 0 ? (rateW > 0 ? remW / rateW : -1) : 0;
		if (remF === 0 && remC === 0) {
			return tW > 0 ? fmtDuration(tW) : '';
		}
		const tFC = etaFiles(first, secs, fDone, fTotal, cDone, cTotal, remF, remC);
		if (tFC < 0 || tW < 0) {
			return '';
		}
		return fmtDuration(Math.max(tFC, tW));
	}

	/** Seconds left for names and contents (-1: no pace yet). */
	function etaFiles(first, secs, fDone, fTotal, cDone, cTotal, remF, remC) {
		const rateF = (fDone - first.f) / secs;
		const rateC = (cDone - first.c) / secs;
		let t = 0;
		if (remF > 0) {
			if (rateF <= 0) {
				return -1;
			}
			t = remF / rateF;
		}
		// Contents still to come with the files not recorded yet (same share as so far).
		const share = fDone > 0 ? cTotal / fDone : 0;
		const remCAll = remC + remF * share;
		const after = remF > 0 ? rateC * 2 : rateC;
		if (remCAll > 0) {
			if (after <= 0) {
				return -1;
			}
			t += Math.max(0, remCAll - rateC * t) / after;
		}
		return t;
	}

	function fmtDuration(sec) {
		const m = sec / 60;
		if (m < 5) {
			return tr('A few minutes left');
		}
		if (m < 90) {
			return tr('About {n} minutes left', { n: String(Math.round(m / 5) * 5) });
		}
		const h = m / 60;
		if (h < 48) {
			return tr('About {n} hours left', { n: String(Math.round(h)) });
		}
		return tr('About {n} days left', { n: String(Math.round(h / 24)) });
	}

	/**
	 * Shows the progress of the background indexing (cron or "occ fundus:index") while files wait.
	 * The page itself no longer reads files: before 1.0.0.70 it did, in 12-second requests one
	 * after the other, and while it was open no other indexer could work.
	 *
	 * @param {string} [note] shown first and kept in front of the final message (e.g. after saving exclusions)
	 */
	async function watch(note) {
		if (work.running) {
			return;
		}
		Object.assign(work, { running: true, samples: [] });
		if (note) {
			progress(note, 0, '', false);
			await sleep(4000);
		}
		let s = null;
		let lastRefresh = Date.now();
		try {
			for (;;) {
				s = await loadStatus();
				// none or only a few files waiting (just saved or changed), no word lists being made: done
				if (s && !s.fresh && (s.queue === 0 || s.settled) && !s.words && !s.covers && !s.ocr && !s.mail && !s.filingCalc && !s.stills && !s.previews) {
					break;
				}
				if (s && s.fresh) {   // nothing read yet, nothing to measure (1.2.7.107)
					progress(tr('Just installed: Fundus reads your files for the first time with the next background run, usually within a few minutes.'), 0, '', false);
				} else if (s) {
					showPhase(s);
					// New results while the index grows (only when nothing is being searched).
					if (Date.now() - lastRefresh > 60000 && (state.total === 0 || el.q.value.trim() === '')) {
						lastRefresh = Date.now();
						search(false);
					}
				}
				await sleep(15000);
			}
			progress((note ? note + ' ' : '') + tr('Done: {n} files in the index, {c} of them with content.', { n: fmtN(s ? s.docs : 0), c: fmtN(s ? s.docsComplete : 0) }), 100, '', false);
			setTimeout(() => {
				if (!work.running) {
					el.prog.hidden = true;
				}
			}, 8000);
			search(false);
		} finally {
			work.running = false;
		}
	}

	async function rescan() {
		if (work.running) {
			return;
		}
		setRescanBusy(true, tr('Queuing …'));
		progress(tr('Queuing your files …'), 0, '', true);
		try {
			const r = await api('/api/rescan', { method: 'POST' });
			progress(tr('{n} files queued.', { n: fmtN(r.queued) }), 0, '', true);
		} catch (e) {
			setRescanBusy(false);
			progressError(tr('Could not queue files: {err}', { err: e.message }));
			return;
		}
		setRescanBusy(false);
		watch();
	}

	// ---------------------------------------------------------- folder field

	/*
	 * A period relative to now ("Last 24 h", "Today" … 1.1.8.29), as the app has it: it comes with a saved
	 * filter, stays relative and is worked out at each search to the second (js/collect.js). Shown as a
	 * note with × above the dates; a date typed takes its place.
	 */
	function spanNow() {
		const sp = el.span ? el.span.value : '';
		if (window.FundusSpan && window.FundusSpan.relative(sp)) {
			return window.FundusSpan.range(sp);
		}
		return { from: el.from.value, to: el.to.value };
	}
	function spanUi() {
		if (!el.spanNote) {
			return;
		}
		const sp = el.span.value;
		const on = !!(window.FundusSpan && window.FundusSpan.relative(sp));
		el.spanNote.hidden = !on;
		el.spanText.textContent = on ? window.FundusSpan.label(sp, tr) : '';
		if (on) {
			el.from.value = '';
			el.to.value = '';
		}
	}

	/** Every × (folder, tag, from, to) shows only when its field has content. */
	function clearUi() {
		document.querySelectorAll('#fundus .fundus-clearbtn[data-for]').forEach((b) => {   // the private area's × goes its own way
			const f = document.getElementById(b.dataset.for);
			b.hidden = !f || f.value.trim() === '';
		});
		spanUi();
		renderType();
		filterBadge();
	}

	// ------------------------------------------------ filters folded on phones

	/** Number of active filters (type, folder, tag, from, to) on the "Filter" button. */
	function filterBadge() {
		const n = typeValues().length + hiddenKinds().length + (afield() ? 1 : 0) + (favMode() ? 1 : 0) + ['folder', 'tag', 'from', 'to'].filter((k) => el[k] && el[k].value.trim() !== '').length
			+ (el.span && el.span.value ? 1 : 0) + (privacy.open ? 1 : 0);   // the private area unlocked (1.2.7.86)
		el.filterCount.textContent = String(n);
		el.filterCount.hidden = n === 0;
	}

	function setFiltersOpen(open) {
		el.filters.classList.toggle('open', open);
		el.filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		try {
			localStorage.setItem('fundus.filtersOpen', open ? '1' : '0');
		} catch (e) {
			// private mode etc.: just not remembered
		}
	}

	/**
	 * The menu behind the ☰ button (as the app's account menu): manage "Fundus+", exclusions,
	 * re-read my files, the Fundus app. A choice closes it, as do a click elsewhere and Esc.
	 */
	function setupMenu() {
		const btn = $('fundus-menu-btn');
		const menu = $('fundus-menu');
		if (!btn || !menu) {
			return;
		}
		const items = () => [...menu.querySelectorAll('.fundus-menuitem')].filter((x) => !x.hidden);
		const setOpen = (on, focusFirst) => {
			menu.hidden = !on;
			btn.setAttribute('aria-expanded', on ? 'true' : 'false');
			if (on && focusFirst) {
				const first = items().find((x) => !x.disabled);
				if (first) {
					first.focus();
				}
			}
		};
		btn.addEventListener('click', () => setOpen(menu.hidden, false));
		btn.addEventListener('keydown', (e) => {
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				setOpen(true, true);
			}
		});
		menu.addEventListener('click', (e) => {
			if (e.target.closest('.fundus-menuitem')) {
				setOpen(false, false);   // the item does its own thing
			}
		});
		menu.addEventListener('keydown', (e) => {
			const list = items();
			const i = list.indexOf(document.activeElement);
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				const n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
				if (n) {
					n.focus();
				}
			}
		});
		document.addEventListener('pointerdown', (e) => {
			if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) {
				setOpen(false, false);
			}
		});
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape' && !menu.hidden) {
				e.preventDefault();
				setOpen(false, false);
				btn.focus();
			}
		});
	}

	/** Nextcloud's own folder picker (the same dialog as in Files). */
	function pickFolder() {
		const d = window.OC && window.OC.dialogs;
		if (!d || typeof d.filepicker !== 'function') {
			return;
		}
		const start = el.folder.value.trim() || '/';
		d.filepicker(tr('Choose folder …'), (path) => {
			const p = Array.isArray(path) ? path[0] : path;
			if (typeof p !== 'string' || p === '') {
				return;
			}
			el.folder.value = p === '/' ? '' : '/' + p.replace(/^\/+|\/+$/g, '');
			clearUi();
			search(false);
		}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, start, { allowDirectoryChooser: true });
	}

	// ------------------------------------------------------------ exclusions

	let exclDefaults = '';

	/** Dialog at work: spinner with text; list and buttons rest (only × and Cancel stay usable). */
	function exclBusy(on, text) {
		el.exclSpin.hidden = !on;
		el.exclMsg.textContent = text || '';
		el.exclText.readOnly = on;
		el.exclSave.disabled = on;
		el.exclDefaults.disabled = on;
	}


	/*
	 * The private area (1.2.7.86, Jo), as in the app: a filter with a lock once a PIN is set – shut: private files are
	 * left out (the server does not send them); a tap asks for the PIN, then it is gold with the lock open and its ×
	 * locks again. Locked by the server after some minutes without use: the status tells, the list follows.
	 */
	const privacy = { on: false, open: false };

	function privacyShow(p) {
		const field = $('fundus-priv-field');
		if (!field) {
			return;
		}
		const was = privacy.open;
		privacy.on = !!(p && p.on);
		privacy.open = privacy.on && !!(p && p.open);
		field.hidden = !privacy.on;
		const b = $('fundus-priv-btn');
		b.classList.toggle('fx-open', privacy.open);
		$('fundus-priv-label').textContent = tr(privacy.open ? 'unlocked' : 'locked');
		b.title = tr(privacy.open ? 'Private area unlocked – tap to lock' : 'Private area locked – tap to unlock with your password');
		$('fundus-priv-x').hidden = !privacy.open;
		filterBadge();
		if (was && !privacy.open) {
			search(false, true);
		}
	}

	function privacyWhy(msg) {
		const m = String(msg || '');
		const [why, n] = (m.includes(' – ') ? m.split(' – ').pop() : m).split(':');
		const secs = parseInt(n, 10) || 0;
		const wait = secs > 90 ? tr('{n} minutes', { n: String(Math.ceil(secs / 60)) }) : tr('{n} seconds', { n: String(secs) });
		if (why === 'wait') {
			return tr('Too many wrong passwords – please wait {time}.', { time: wait });
		}
		if (why === 'pin') {
			return secs > 0 ? tr('Wrong password. Too many wrong ones – please wait {time}.', { time: wait }) : tr('Wrong password.');
		}
		return tr('That did not work ({error}).', { error: m });
	}

	const privacyPost = (path, data) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) });

	async function privacyLock() {
		try {
			privacyShow(await privacyPost('/api/private/lock'));
		} catch (e) {
			// stays as it is; the next status tells
		}
	}

	async function privacyUnlock() {
		const a = await window.FundusAsk({
			title: tr('Private area'),
			input: { value: '', placeholder: tr('Password'), label: tr('Password') },
			password: true,
			ok: tr('Unlock'),
			cancel: tr('Cancel'),
			verify: async (pin) => {
				if (!pin) {
					return tr('Please enter your password.');
				}
				try {
					privacyShow(await privacyPost('/api/private/unlock', { pin }));
					return '';
				} catch (e) {
					return privacyWhy(e.message);
				}
			},
		});
		if (a.ok) {
			search(false, true);
		}
	}

	/** A private file's card (unlocked): a small lock before its title. */
	function privacyMark(title, h) {
		if (!h.priv) {
			return;
		}
		const m = document.createElement('span');
		m.className = 'fundus-privmark';
		m.title = tr('Private');
		m.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
		title.prepend(m);
	}
