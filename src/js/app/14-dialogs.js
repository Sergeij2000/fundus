//@@ app.js – fading, questions, share from the viewer, outdated Fundus+ hints
	/** Fades an element in (opacity), unless the system asks for less motion. */
	function viewerFade(el, ms) {
		if (el && Element.prototype.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
		}
	}
	/** The open file once more from the server, in the same place in the history. */
	function viewerReload() {
		const h = viewer.hit;
		if (!h || $('fa-viewer').hidden) {
			return;
		}
		try {
			imgCache.delete(davUrl(h));   // a picture loaded before would be shown again
		} catch (e) {
			// nothing kept
		}
		openViewer(h, viewer.mode, true);
	}
	/** The etag of the file just opened: what "changed" is measured against. */
	async function viewerEtagTake(h) {
		viewer.etag = '';
		viewer.ownEdit = false;
		if (!h || !h.fileId || !CHANGE_WATCH.includes(viewer.mode)) {
			return;
		}
		try {
			const r = await api('/api/exists?id=' + h.fileId);
			if (viewer.hit === h && r && r.etag && !viewer.etag) {
				viewer.etag = r.etag;
			}
		} catch (e) {
			// taken at the next look for changes
		}
	}

	async function checkViewerGone() {
		const h = viewer.hit;
		if (!h || !h.fileId || $('fa-viewer').hidden || h.gone) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + h.fileId);
		} catch (e) {
			return;
		}
		if (viewer.hit !== h) {
			return;
		}
		if (r.exists !== false) {
			viewerChangedCheck(h, r);
			return;
		}
		if (viewerDirty()) {
			h.gone = true;   // saving makes a new file (new id): do not close it later for this
			const g = $('fa-viewer-gone');
			g.classList.remove('fa-viewer-changed');
			g.textContent = tr('This file was deleted. Saving creates it anew.');
			g.hidden = false;
			return;
		}
		nav.viewer = false;
		closeViewerNow();
		toast(tr('“{name}” was deleted.', { name: h.name }));
	}

	/*
	 * After the tick MiniMark is back in reading mode at once and saves behind it. Until the server has
	 * the file, MiniMark still counts it as changed: that is no reason to ask "discard changes?" –
	 * wait for the save instead (up to 20 s; only if it still has not gone through, ask as before).
	 */
	function viewerSaving() {
		const b = $('fa-viewer-edit');
		return !b.hidden && !b.classList.contains('fa-editing') && viewerDirty();
	}

	/*
	 * The one question sheet (fa-ask): "unsaved changes in MiniMark" as before, and since 1.1.2.38 the
	 * restart for another language. o: { title, text, go, keep, onGo } – without o: MiniMark's question,
	 * its "close without saving" closes the viewer.
	 */
	const ask = { onGo: null };
	function askOpen(o) {
		const q = o || {};
		$('fa-ask-title').textContent = q.title || tr('Unsaved changes');
		$('fa-ask-text').textContent = q.text || tr('MiniMark has changes that are not saved yet. If you close it now, they are lost.');
		$('fa-ask-discard').textContent = q.go || tr('Close without saving');
		$('fa-ask-keep').textContent = q.keep || tr('Keep editing');
		ask.onGo = q.onGo || null;
		$('fa-ask').classList.toggle('fa-ask-log', !!q.log);   // the size log: lines kept, small, scrolling
		// a name to type and a choice to tick (1.1.2.82: "Save as …"); the main button then is the action
		$('fa-ask-field').hidden = !q.input;
		$('fa-ask-input').value = q.input ? (q.input.value || '') : '';
		$('fa-ask-input').placeholder = q.input ? (q.input.placeholder || '') : '';
		$('fa-ask-checkrow').hidden = !q.check;
		$('fa-ask-check').checked = !!(q.check && q.check.checked);
		$('fa-ask-checktext').textContent = q.check ? q.check.label : '';
		$('fa-ask-discard').className = q.primaryGo ? 'fa-primary' : 'fa-secondary';
		$('fa-ask-keep').className = q.primaryGo ? 'fa-secondary' : 'fa-primary';
		$('fa-ask').classList.toggle('fa-ask-form', !!q.primaryGo);
		openSheet('fa-ask');
		if (q.input) {
			setTimeout(() => {
				$('fa-ask-input').focus();
				$('fa-ask-input').select();
			}, 250);
		}
	}

	function afterSave(go) {
		if (!viewerSaving()) {
			if (viewerDirty()) {
				askOpen();
			} else {
				go();
			}
			return;
		}
		if (afterSave.busy) {
			return;   // already waiting (a second tap on "back")
		}
		afterSave.busy = true;
		toast(tr('Saving …'), 20000);
		const t0 = Date.now();
		const tick = setInterval(() => {
			if (viewerSaving() && Date.now() - t0 < 20000) {
				return;
			}
			clearInterval(tick);
			afterSave.busy = false;
			hideToast();
			if (viewerDirty()) {
				askOpen();   // not saved (an error, or editing again): ask as before
			} else {
				go();
			}
		}, 200);
	}

	/*
	 * Back out of the viewer in one step (1.1.0.26). A page inside the viewer's frame that moves on
	 * by itself (Nextcloud Office: its one-time link leads on to the editor) adds its own steps to
	 * the browser's history – a plain Back went back inside the frame (the server's empty
	 * background), it took several taps to reach the list. The frame goes first, then Back skips
	 * whatever steps it left.
	 */
	/*
	 * Leaving the viewer – one door for every kind of file and every way (arrow, Esc, swipe, the browser's
	 * Back – all through navBack and closeViewer) (1.1.0.41):
	 *  1. the view slides out with its live content (picture, PDF, MiniMark, Office …);
	 *  2. once it is out of sight it is closed – or the file this one was opened from comes back instead.
	 * Since 1.2.4.26 no Back through the browser's history any more (before, Fundus stepped back through
	 * it, past the steps a frame such as Office's had added; the stack alone decides now).
	 */
	function viewerBack() {
		const fr = $('fa-viewer-frame').querySelector('iframe');
		const done = () => {
			if (fr && viewer.mode === 'office') {
				fr.remove();
			}
			if (viewer.prev.length) {
				viewerStepBack();   // back to the file this one was opened from, at its place
				return;
			}
			nav.viewer = false;
			closeViewerNow();
		};
		if (viewer.prev.length) {
			done();
			return;
		}
		const out = () => {
			$('fa-viewer').classList.add('fa-viewer-leaving');   // out of sight until closeViewerNow
			done();
		};
		if (swipeBack && !$('fa-viewer').hidden) {
			swipeBack.leave(out);
		} else {
			out();
		}
	}
	// the 360° viewer's own page asks to be closed (Esc in it, 1.2.7.76): as Esc in Fundus
	window.addEventListener('message', (e) => {
		if (e.origin === location.origin && e.data && e.data.type === 'insta360-close' && viewer.mode === '360') {
			escRest();
		}
	});
	function closeViewer() {
		viewer.byUser = true;   // closed on purpose: not opened again in two columns (splitRestore)
		if (isSplit() && !nav.viewer) {
			// two columns: back to the file this one was opened from, else the right side empties
			const go = () => {
				if (viewer.prev.length) {
					viewerStepBack();
				} else {
					closeViewerNow();
				}
			};
			if (viewerDirty()) {
				afterSave(go);
			} else {
				go();
			}
			return;
		}
		if (viewerDirty()) {
			afterSave(() => {
				if (nav.viewer) {
					viewerBack();
				} else {
					closeViewerNow();
				}
			});
			return;
		}
		if (nav.viewer) {
			viewerBack();
		} else {
			closeViewerNow();
		}
	}

	/*
	 * Share (viewer head): a sheet with three ways.
	 *  - Send the file: it is loaded from the server for this moment only (in memory, up to
	 *    200 MB) and handed to the system share sheet (Messages, Mail, AirDrop …).
	 *  - Public link: Nextcloud link that opens without signing in, read only, 2 days.
	 *  - Internal link: needs a Nextcloud sign-in (as before).
	 * The share sheet must open right from a tap. When loading took too long for that (iOS),
	 * the row turns gold – "Send now" – and the next tap opens it.
	 */
	/** The share list (js/share.js – the same entries as on the Fundus page). */
	let shareUi = null;
	function shareList() {
		if (!shareUi && window.FundusShare) {
			shareUi = window.FundusShare({
				list: $('fa-share-list'),
				cls: { row: 'fa-row fa-row2', main: 'fa-row-main', sub: 'fa-row-sub', ready: 'fa-ready', pill: 'fa-kind' },
				// the PDF the viewer shows: its data straight from the viewer, nothing loaded again (1.1.8.12)
				pdfData: (h) => (viewer.pdf && viewer.pdf.doc && viewer.hit && viewer.hit.fileId === h.fileId ? viewer.pdf.doc.getData() : null),
				tr,
				lang: D.lang,
				toast,
				api,
				apiPost,
				davUrl,
				internalUrl: (h) => location.origin + D.root + '/index.php/f/' + h.fileId,
				// the clip as it is shown (with unsaved changes), from the open MiniMark
				exportPage: () => mmExportHtml(),
				log: (t) => sizeLog(t),   // measuring aids of the share list (1.2.3.23)
				canPage: () => !!mmFrame(),   // only for a document MiniMark shows right now
				convert: collect && D.minimark ? (file, folder) => collect.open({ file, folder }) : null,
				mailClip: collect ? (h) => mailCollect([h], null) : null,   // the open mail as a clip (js/collect 09-mail-clip.js)
				// MiniMark alone in a browser tab (the app: Safari); with unsaved changes first save them here
				openTab: D.minimark ? (h) => {
					if (viewerDirty()) {
						toast(tr('Please save your changes first.'));
						return;
					}
					window.open(D.minimark + '#nc=' + encodeURIComponent(davUrl(h)) + '&embed=1', '_blank', 'noopener');
				} : null,
				canTab: () => !!mmFrame(),
				openNc: openInNextcloud,   // was a button in the viewer head
				// a mail as one web page (1.1.2.14): the one shown, else fetched
				mailPage: (h) => (h.help ? window.FundusHelp.page((path) => api(path), h.title)
					: (viewer.mailData && viewer.mailData.id === h.fileId ? Promise.resolve(viewer.mailData) : mailFetch(h.fileId)).then((m) => window.FundusMail.page(m, tr))),
				dirty: viewerDirty,
				close: () => closeSheet('fa-share'),
			});
		}
		return shareUi;
	}

	function shareViewer() {
		const h = viewer.hit;
		const ui = shareList();
		if (!h || !ui) {
			return;
		}
		ui.show(h);
		openSheet('fa-share');
	}

	function shareClose() {
		if (shareUi) {
			shareUi.reset();
		}
		closeSheet('fa-share');
	}

	/** MiniMark's answers to {exportHtml:{id}}, by id (see the message listener). */
	const mmExports = new Map();

	/** The document as MiniMark shows it, as one self-contained web page (MiniMark 1.3.9.3+). */
	function mmExportHtml() {
		const fr = mmFrame();
		if (!fr || !fr.contentWindow) {
			return Promise.reject(new Error('no MiniMark'));
		}
		const id = 'x' + Date.now() + Math.random().toString(36).slice(2, 7);
		const seq = viewer.seq;
		return new Promise((resolve, reject) => {
			// only once MiniMark shows the document (its "ready"); another document opened meanwhile: none
			const ask = () => {
				if (viewer.seq !== seq || mmFrame() !== fr) {
					reject(new Error('changed'));
					return;
				}
				fr.contentWindow.postMessage({ mmFundus: { exportHtml: { id } } }, location.origin);
			};
			const t = setTimeout(() => {
				mmExports.delete(id);
				reject(new Error('timeout'));
			}, 60000);
			mmExports.set(id, (m) => {
				clearTimeout(t);
				mmExports.delete(id);
				if (m.ok && typeof m.html === 'string') {
					resolve(m);
				} else {
					reject(new Error(m.error || 'failed'));
				}
			});
			if (viewer.mmReadySeq === seq) {
				ask();
			} else {
				mmReadyWait.push(ask);
			}
		});
	}
	const mmReadyWait = [];

	// ---------------------------------------------------------------- init

	/*
	 * Opened by the bookmarklet (?collect=1): its receiving page left address, title, marked text and
	 * the page as the browser showed it in this browser's storage (IndexedDB "fundus"). Taken once
	 * and deleted; then the collect dialog opens with it. Nothing there (opened by hand): empty dialog.
	 */
	/** Running as the installed app (own window), not in a browser tab. */
	const isAppWindow = () => (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches
		|| window.matchMedia('(display-mode: window-controls-overlay)').matches)) || window.navigator.standalone === true;
	let lastHandoff = 0;

	/**
	 * closeAfter: true in the bookmarklet's tab / little window (closing the dialog closes it),
	 * false in the app window (the dialog closes, the app stays).
	 */
	/**
	 * A small popup over the collect dialog: the installed shortcut / bookmark button is outdated
	 * (via: 'shortcut' or 'bookmark').
	 */
	function outdatedHint(via) {
		if (document.querySelector('.fa-hintpop')) {
			return;
		}
		const kind = via === 'shortcut' ? via : 'bookmark';
		const TEXT = {
			shortcut: [tr('Your shortcut “Fundus+” is outdated'),
				tr('It still works, but newer things are missing. Delete the old “Fundus+” in the Shortcuts app first, then load it anew.'), D.shortcut, tr('Load the shortcut'), 'Fundus+.shortcut'],
			bookmark: [tr('Your bookmark button “{name}” is outdated', { name: 'Fundus+' }),
				tr('It still works, but newer things are missing. Set it up anew: account menu → bookmark button, drag it onto the bookmarks bar and delete the old one.'), '', '', ''],
		}[kind];
		const pop = document.createElement('div');
		pop.className = 'fa-hintpop';
		pop.setAttribute('role', 'alertdialog');
		const t = document.createElement('p');
		t.className = 'fa-hintpop-t';
		t.textContent = TEXT[0];
		const x = document.createElement('p');
		x.textContent = TEXT[1];
		const btns = document.createElement('div');
		btns.className = 'fa-hintpop-btns';
		const later = document.createElement('button');
		later.type = 'button';
		later.className = 'fa-hintpop-no';
		later.textContent = TEXT[2] ? tr('Later') : tr('OK');
		later.addEventListener('click', () => pop.remove());
		btns.appendChild(later);
		if (TEXT[2]) {
			const load = document.createElement('a');
			load.className = 'fa-hintpop-yes';
			load.href = TEXT[2];
			load.setAttribute('download', TEXT[4]);
			load.textContent = TEXT[3];
			load.addEventListener('click', () => setTimeout(() => pop.remove(), 300));
			btns.appendChild(load);
		}
		pop.append(t, x, btns);
		document.body.appendChild(pop);
		later.focus();
	}

	/*
	 * Photos for "Collect → Photos": ?shared=1 – shared from another app on Android (manifest
	 * share_target, POST): the service worker took the photos (and any text) and keeps them in the
	 * cache "fundus-share" until here. (The iPhone shortcut's photo path is gone again, 1.0.4.58.)
	 * True when it took the start (the rest of shareIn() then has nothing to do).
	 */
	function photosIn(q, own) {
		if (own) {
			try {
				sessionStorage.removeItem('fundus.drop');   // left from 1.0.4.48–57
			} catch (e) {
				// nothing kept
			}
		}
		if (!collect || !q.has('shared')) {
			return false;
		}
		if (own) {
			history.replaceState(history.state, '', location.pathname);   // reloading must not open it again
		}
		(async () => {
			let meta = null;
			const photos = [];
			try {
				const c = await caches.open('fundus-share');
				const base = D.api + '/__share/';
				const m = await c.match(base + 'meta');
				meta = m ? await m.json() : null;
				for (const key of (meta && meta.files) || []) {
					const r = await c.match(key);
					if (r) {
						const b = await r.blob();
						photos.push(new File([b], decodeURIComponent(r.headers.get('X-Name') || '') || tr('Photo'), { type: b.type }));
					}
				}
				await caches.delete('fundus-share');
			} catch (e) {
				meta = null;
			}
			if (photos.length) {
				closeOverlays();
				collect.open({ photos });
			} else if (meta) {
				shareIn(new URLSearchParams({ share_title: meta.title || '', share_text: meta.text || '', share_url: meta.url || '' }));
			}
		})();
		return true;
	}

	/**
	 * Android: something shared to Fundus from another app (manifest share_target, GET
	 * ?share_url=…&share_text=…&share_title=…). Chrome often puts the address into the text. A
	 * shared page: the server loads it ("simplified page"); with marked text: a clip of that text.
	 */
	function shareIn(params) {
		const q = params || new URLSearchParams(location.search);
		if (photosIn(q, !params)) {
			return;
		}
		if (!collect || !['share_url', 'share_text', 'share_title'].some((k) => q.has(k))) {
			return;
		}
		if (!params) {
			history.replaceState(history.state, '', location.pathname);   // reloading must not share again
		}
		const title = (q.get('share_title') || '').trim();
		let text = (q.get('share_text') || '').trim();
		let url = (q.get('share_url') || '').trim();
		if (!/^https?:\/\//i.test(url)) {
			const m = text.match(/https?:\/\/\S+/i);
			url = m ? m[0] : '';
		}
		if (url) {
			text = text.split(url).join(' ').replace(/\s+/g, ' ').trim();
		}
		if (text === title || /^[-–—|:·\s"„“”]*$/.test(text)) {
			text = '';
		}
		if (!url && !text) {
			return;
		}
		closeOverlays();
		collect.open({
			kind: url ? (text ? 'clip' : 'page') : 'note',
			url,
			title: text ? title : '',
			pageTitle: title,
			text,
		});
	}

	/**
	 * A collecting that arrives (from a browser or the share menu) comes first: every open sheet,
	 * menu and popup goes, so the collect dialog is not hidden behind it.
	 */
	function closeOverlays() {
		['fa-ask', 'fa-bm', 'fa-lic', 'fa-acct', 'fa-share', 'fa-filter'].forEach((id) => {
			if ($(id) && !$(id).hidden) {
				closeSheet(id);
			}
		});
		document.querySelectorAll('.fa-hintpop').forEach((n) => n.remove());
	}

	/** Opens the collect dialog with page data (bookmarklet, shortcut), or empty. */
	function showCollected(d) {
		closeOverlays();
		if (!d || typeof d.url !== 'string') {
			collect.open();
			return;
		}
		const html = typeof d.html === 'string' ? d.html : '';
		const sel = typeof d.selection === 'string' ? d.selection : '';
		collect.open({
			kind: html ? 'page' : (sel ? 'clip' : 'link'),
			url: d.url,
			// a saved page takes the article's own title; a link the title of the tab
			title: html ? '' : String(d.title || ''),
			pageTitle: String(d.title || ''),   // when the page itself names none (1.3.5.5)
			text: sel,
			html,
			pages: Array.isArray(d.pages) ? d.pages : [],   // further pages of the article
		});
		// sent by an older bookmarklet/shortcut: say so (it has to be set up anew)
		const outdated = D.bmver && d.sv !== D.bmver;
		if (outdated) {
			setTimeout(() => outdatedHint(d.via), 400);
		}
	}

	function collectFromBrowser(closeAfter) {
		lastHandoff = Date.now();
		fromBrowser = closeAfter;
		const show = (d) => showCollected(d);
		// The address without ?collect=1: reloading must not open the dialog again
		history.replaceState(history.state, '', location.pathname);
		if (!window.indexedDB) {
			show(null);
			return;
		}
		const req = indexedDB.open('fundus', 1);
		req.onupgradeneeded = () => req.result.createObjectStore('handoff');
		req.onerror = () => show(null);
		req.onsuccess = () => {
			try {
				const tx = req.result.transaction('handoff', 'readwrite');
				const store = tx.objectStore('handoff');
				const get = store.get('collect');
				get.onsuccess = () => {
					const v = get.result;
					store.delete('collect');
					// only fresh data (a few minutes old at most)
					show(v && Date.now() - v.t < 10 * 60 * 1000 ? v.d : null);
				};
				get.onerror = () => show(null);
			} catch (e) {
				show(null);
			}
		};
	}

	/*
	 * The private area (1.2.7.86, Jo): files in the user's private folders and files marked private are left out of
	 * everything while it is locked – the server does not send them. Unlocked by a filter pill with a lock (once a PIN
	 * is set): a tap asks for the PIN, then the pill is gold with the lock open and a chip "Private ×" stands above the
	 * list – its × locks again. The server locks by itself after some minutes without use; the status (every few
	 * seconds) tells, and pill, chip and list follow at once.
	 */
	const privacy = { on: false, open: false };
	const PRIV_SHUT = '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
	const PRIV_OPEN = '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.8"/></svg>';

	function privacyShow(p) {
		const was = privacy.open;
		const wasOn = privacy.on;
		privacy.on = !!(p && p.on);
		privacy.open = privacy.on && !!(p && p.open);
		// its time runs out: asked right then (1.3.5.12) – the status alone comes once a minute, so long it all stayed in sight. The
		// server decides: a search on the way has given it more time. A clock that is ahead: every 15 s, not on and on.
		clearTimeout(privacyShow.t);
		if (privacy.open && p.until) {
			const left = p.until * 1000 - Date.now();
			privacyShow.t = setTimeout(pollStatus, left > 0 ? left + 1000 : 15000);
		}
		if (was !== privacy.open || wasOn !== privacy.on) {
			renderChips();
			if (!$('fa-filter').hidden) {
				renderSheet();
			}
		}
		if (was && !privacy.open) {
			privacyGone();
		} else if (!was && privacy.open && abl()) {
			seenForget();
			abl().privacy();
		}
	}

	/*
	 * NOTHING PRIVATE STAYS IN SIGHT (1.3.5.12, Jo: on locking, the private files stood there dimmed until the ordinary list
	 * had come). The one door for every way of locking – the chip's ×, the pill in the filter, the server's own time:
	 *  1. What is private goes from the screen at once, before the server is asked and however slow it is: the viewer (without
	 *     sliding or fading out), the binder "Private" with its way and tabs, the music.
	 *  2. A list with a private file in it is emptied as a whole ("Loading …"). A list without one stays where it is: no
	 *     flicker for who reads something ordinary.
	 *  3. Nothing comes back: answers on their way are dropped, lists kept for "back" are let go, the list and the file kept
	 *     for the next start never hold private ones (searchRun, splitRemember).
	 *  4. The new list is asked for only after the server has locked – before, it would send the private ones again.
	 *  5. Unsaved changes in a private text: locked by hand, Fundus asks first, as when the viewer is closed.
	 *  6. The server's own time is watched here too (privacyShow), so it is gone a second after it ran out.
	 * Test: tests/ui/private_gone.js.
	 */
	const privIn = (list) => (list || []).some((h) => h && h.priv);
	let shutAnew = false;   // the list was emptied, or a new one on its way was dropped: asked for as a new one after the lock
	function privacyShut() {
		pickNone();   // what is chosen may be private
		seenForget();
		const was = abl() ? abl().shut() : false;
		fprops.page = null;   // the filing's properties: made anew when they are opened again
		if (music.h && music.h.priv) {
			musicClose();
		}
		if (!$('fa-viewer').hidden && ((viewer.hit && viewer.hit.priv) || privIn(viewer.prev))) {
			$('fa-viewer').hidden = true;   // at once: closeViewerNow lets a viewer in sight slide or fade out
			nav.viewer = false;
			closeViewerNow();
			splitRemember(null);
		}
		nav.snap = nav.snap.map((sn) => (sn && privIn(sn.hitList) ? null : sn));
		st.seq++;   // an answer on its way may still hold private files, also for a list that shows none yet
		if (st.ctrl) {
			st.ctrl.abort();
		}
		shutAnew = shutAnew || !!(st.searching && st.fresh);
		setSearching(false);
		if (!was && !privIn(st.hitList)) {
			return;
		}
		shutAnew = true;
		Object.assign(st, { hitList: [], base: 0, offset: 0, total: 0, more: false, partOf: 0, end: {}, sig: '', shownKey: '', rowsKept: false, holdAt: null });
		lastOpened = '';
		try {
			localStorage.removeItem(LASTOPEN_KEY);
		} catch (e) {
			// nothing kept
		}
		showListLoading();
		renderChips();
	}
	function privacyList() {
		search(false, !shutAnew);   // as a new list a failure is said; else only looked whether something changed
		shutAnew = false;
		if (abl()) {
			abl().shutDone();
		}
	}

	/** Locked now (by the server, or it has answered): the list comes again without the private ones. */
	function privacyGone() {
		privacyShut();
		privacyList();
	}

	/** "pin:0", "wait:120" … from the server, in words. */
	function privacyWhy(msg) {
		const [why, n] = String(msg || '').split(':');
		const secs = parseInt(n, 10) || 0;
		const wait = secs > 90 ? tr('{n} minutes', { n: String(Math.ceil(secs / 60)) }) : tr('{n} seconds', { n: String(secs) });
		if (why === 'wait') {
			return tr('Too many wrong passwords – please wait {time}.', { time: wait });
		}
		if (why === 'pin') {
			return secs > 0 ? tr('Wrong password. Too many wrong ones – please wait {time}.', { time: wait }) : tr('Wrong password.');
		}
		return tr('That did not work ({error}).', { error: String(msg || '') });
	}

	async function privacyLockNow() {
		privacyShut();
		await Promise.race([pickFlush(), new Promise((ok) => setTimeout(ok, 3000))]);   // deleting confirmed just now: before the server hides them
		try {
			privacyShow(await apiPost('/api/private/lock', {}));
		} catch (e) {
			toast(privacyWhy(e.message), 5000);
			privacyList();   // still unlocked, the chip stands there: the ordinary list
		}
	}
	function privacyLock() {
		if (!$('fa-viewer').hidden && viewer.hit && viewer.hit.priv && viewerDirty()) {
			afterSave(privacyLockNow);
			return;
		}
		privacyLockNow();
	}

	async function privacyUnlock() {
		let binder = null;
		const a = await window.FundusAsk({
			tr,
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
					const s = await apiPost('/api/private/unlock', { pin });
					binder = s.binder || null;
					privacyShow(s);
					return '';
				} catch (e) {
					return privacyWhy(e.message);
				}
			},
		});
		if (a.ok) {
			// what lies in the private folders stands only in the binder "Private" (1.3.5.11): there, else nothing would be seen of it
			if (binder && abl()) {
				if (!$('fa-filter').hidden) {
					closeSheet('fa-filter');
				}
				abl().openId(binder.id, binder.name);
				return;
			}
			// in the filter sheet: the list follows when it closes, as with every choice there; else at once
			if ($('fa-filter').hidden) {
				search(false, true);
			} else {
				sheetChanged();
			}
		}
	}

	/** A private file's card (unlocked): a small lock before its title. */
	function privacyMark(title, h, cls) {
		if (!h.priv) {
			return;
		}
		const m = document.createElement('span');
		m.className = cls;
		m.title = tr('Private');
		m.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
		title.prepend(m);
	}
