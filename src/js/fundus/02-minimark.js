//@@ fundus.js – MiniMark in the page, opening linked files, dates and sizes
	function mmFrame() {
		return el.mmFrame.querySelector('iframe');
	}

	/** True if MiniMark shows unsaved changes (a tab marked as changed or the "not saved" dot). */
	function mmDirty() {
		try {
			const f = mmFrame();
			const d = f && f.contentDocument;
			return !!(d && (d.querySelector('#tabbar .dirty') || d.querySelector('#savestate .dirtydot')));
		} catch (e) {
			return false;
		}
	}

	/** Runs fn now, or after asking when there are unsaved changes. */
	function mmConfirm(fn) {
		if (!mmDirty()) {
			fn();
			return;
		}
		askOpen(null, fn);
	}

	/*
	 * The one question dialog (as the app's, 1.1.2.38): MiniMark's unsaved changes, or o = { title,
	 * text, go, keep } for another question (the restart for another language). fn runs on "go".
	 */
	function askOpen(o, fn) {
		const q = o || {};
		$('fundus-mm-ask-title').textContent = q.title || tr('Unsaved changes');
		$('fundus-mm-ask-text').textContent = q.text || tr('MiniMark has changes that are not saved yet. If you close it now, they are lost.');
		$('fundus-mm-discard').textContent = q.go || tr('Close without saving');
		$('fundus-mm-keep').textContent = q.keep || tr('Keep editing');
		mmState.after = fn;
		el.mmAsk.showModal();
	}




	function mmLoad(url, name, id, path) {
		mmState.id = id || 0;
		mmState.load = (mmState.load || 0) + 1;   // each document shown: its own "ready" (1.2.3.20)
		// the file shown, for the share menu (from the list; a moved file keeps its new place)
		if (!mmState.hit || mmState.hit.fileId !== id) {
			mmState.hit = { fileId: id, name: String(path || '').split('/').pop(), path };
		} else if (path) {
			mmState.hit = Object.assign({}, mmState.hit, { path, name: String(path).split('/').pop() });
		}
		$('fundus-mm-gone').hidden = true;
		el.mmFrame.textContent = '';
		// The frame goes in with its address already set (a frame that gets it only after it is on the
		// page adds a step to the browser's history in Safari). A MiniMark version being fetched just
		// now is waited for first – else the old one would show this file (js/collect.js).
		const root = document.getElementById('fundus');
		// a loading bar until MiniMark has read the file (it reports the progress)
		if (mmState.bar) {
			mmState.bar.done();
		}
		mmState.bar = window.FundusMiniMark ? window.FundusMiniMark.bar(el.mmFrame, { load: tr('Loading'), build: tr('Building'), finish: tr('Finishing'), cancel: tr('Cancel'), onCancel: closeMiniMark }) : null;
		const go = () => {
			if (mmState.url !== url || !el.mm.open) {
				return;
			}
			const f = document.createElement('iframe');
			f.title = 'MiniMark';
			// view=1: MiniMark starts read-only; the pencil in the head switches to editing (as in the app)
			f.src = url + '&view=1';
			if (swipeBack) {
				swipeBack.frame(f);   // the swipe back works inside MiniMark too
			}
			f.addEventListener('load', () => {
				try {
					shareMenu().printKeys(f.contentWindow, () => (el.mm.open ? mmState.hit : null));   // Cmd+P inside MiniMark
				} catch (e) {
					// not reachable
				}
				if (window.FundusMiniMark && window.FundusMiniMark.escBack) {
					// Esc inside MiniMark while reading: back to the list (as Esc outside it, 1.0.4.81)
					window.FundusMiniMark.escBack(f, {
						editing: () => $('fundus-mm-edit').classList.contains('fx-editing'),
						findOpen: () => $('fundus-mm-find').classList.contains('fx-active'),
						close: () => {
							if (el.mm.open) {
								closeMiniMark();
							}
						},
					});
				}
			});
			el.mmFrame.appendChild(f);
			f.focus();
		};
		const wait = window.FundusMiniMark && root && root.dataset.minimark && window.FundusMiniMark.ready(root.dataset.minimark);
		// usually at once – after the spinner has been drawn once (FundusMiniMark.painted, 1.0.4.70)
		const drawn = () => (window.FundusMiniMark && window.FundusMiniMark.painted ? window.FundusMiniMark.painted() : Promise.resolve());
		(wait || Promise.resolve()).then(drawn).then(go);
		mmState.url = url;
		setTimeout(() => mmWhere(id, path, url), 0);   // still there? (the dialog is open by then)
		mmEditUi(null);   // until MiniMark reports whether it can switch (older versions: never)
		pinLoad(id);
		el.mmTitle.textContent = name;
		// the whole name and path as a tip: on hover, and on a click / tap on the (shortened) title
		el.mmTitle.parentNode.dataset.tip = name + (path ? '\n' + path : '');
		// under the title: the file's whole path with its name (like the app's viewer)
		el.mmSub.hidden = String(path || '') === '';
		fitPath(el.mmSub, path);
		if (props) {
			props.show(id ? { fileId: id, name: String(path || '').split('/').pop() || 'x.md' } : null);
		}
	}

	function openMiniMark(url, name, id, path) {
		if (mmState.leaving) {
			// still sliding out: close it at once, then open anew
			const fin = mmState.leaving;
			mmState.leaving = null;
			swipeBack.cancel();
			fin();
		}
		if (el.mm.open && mmState.url === url) {
			return;
		}
		if (el.mm.open) {
			mmConfirm(() => mmLoad(url, name, id, path));
			return;
		}
		mmLoad(url, name, id, path);
		el.mm.showModal();
		if (swipeBack) {
			swipeBack.active(true);
			swipeBack.enter();   // slides in from the right
		}
	}

	/**
	 * Alongside opening (no wait): is the file still where the list says? Moved meanwhile (the index had
	 * not caught up): load it from its new place. Gone: close, say so, and the list drops it (as in the app).
	 */
	async function mmWhere(id, path, url) {
		if (!id) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + id);
		} catch (e) {
			return;
		}
		if (!el.mm.open || mmState.id !== id || mmState.url !== url || mmDirty()) {
			return;
		}
		if (r.exists === false) {
			mmCloseNow();
			notice(tr('The file was not found.'));
			search(false, true);
			return;
		}
		if (typeof r.path === 'string' && r.path !== '' && r.path !== path) {
			const mm = minimarkHref({ name: r.name || '', path: r.path });
			if (mm) {
				mmLoad(mm, el.mmTitle.textContent, id, r.path);
			}
			search(false, true);
		}
	}

	/*
	 * MiniMark read / edit switch in the head, as in the app's viewer: MiniMark starts read-only
	 * (view=1) and reports {ready, edit}; the button sends {edit: true|false}. Going back to reading
	 * saves first (MiniMark does that); if saving fails it stays in editing and shows the error.
	 */
	function mmEditUi(edit) {
		const b = $('fundus-mm-edit');
		clearTimeout(mmEditUi.wait);
		clearInterval(mmEditUi.dirtyTimer);
		// while editing: an orange dot at the tick as long as there are unsaved changes
		b.classList.toggle('fx-dirty', edit === true && mmDirty());
		if (edit === true) {
			mmEditUi.dirtyTimer = setInterval(() => b.classList.toggle('fx-dirty', mmDirty()), 500);
		}
		b.hidden = edit === null;
		b.disabled = false;
		if (edit === null) {
			mmEditToggle.pending = 0;
			clearTimeout(mmEditToggle.wait);
		}
		b.classList.toggle('fx-editing', edit === true);
		mmFindUi(edit === null ? null : undefined);   // the magnifier comes and goes with the switch
		const label = tr(edit ? 'Done' : 'Edit');
		b.setAttribute('aria-label', label);
		b.title = label;
	}

	/** Magnifier: MiniMark's find bar open / closed (as in the app); gold while open. */
	function mmFindUi(open) {
		const b = $('fundus-mm-find');
		b.hidden = open === null;
		if (open !== undefined) {
			b.classList.toggle('fx-active', open === true);
			b.setAttribute('aria-pressed', open === true ? 'true' : 'false');
		}
	}

	function mmFindToggle() {
		const f = mmFrame();
		if (!f || !f.contentWindow) {
			return;
		}
		const find = !$('fundus-mm-find').classList.contains('fx-active');
		const text = find ? String(el.q.value || '').trim() : '';   // with its quotes: MiniMark searches by the same rules (1.4.0.7)
		// searched with Fundus: MiniMark puts its words into the empty field and searches (MiniMark 1.4.0.5)
		f.contentWindow.postMessage({ mmFundus: find && text ? { find, text } : { find } }, location.origin);
		if (find) {
			f.focus();
		}
	}

	function mmEditToggle() {
		const f = mmFrame();
		const b = $('fundus-mm-edit');
		if (!f || !f.contentWindow || b.hidden) {
			return;
		}
		// switched at once (1.1.1.51), every tap sent to MiniMark in order; its answer to the last
		// one decides (it may refuse or still be saving); no answer within 20 s: back as it was
		const edit = !b.classList.contains('fx-editing');
		mmEditToggle.pending = (mmEditToggle.pending || 0) + 1;
		b.classList.toggle('fx-editing', edit);
		const label = tr(edit ? 'Done' : 'Edit');
		b.setAttribute('aria-label', label);
		b.title = label;
		clearTimeout(mmEditToggle.wait);
		mmEditToggle.wait = setTimeout(() => {
			mmEditToggle.pending = 0;
			if (!b.hidden) {
				mmEditUi(mmEditToggle.sure === true);
			}
		}, 20000);
		f.contentWindow.postMessage({ mmFundus: { edit } }, location.origin);
	}
	/** MiniMark's answer: shown only when it answers the last tap (earlier answers are on the way). */
	function mmEditReported(edit) {
		mmEditToggle.sure = edit;
		if (mmEditToggle.pending > 0 && --mmEditToggle.pending > 0) {
			return;
		}
		clearTimeout(mmEditToggle.wait);
		mmEditUi(edit);
	}


	function mmCloseNow(atOnce) {
		shareMenuClose(true);
		mmEditUi(null);
		if (props) {
			props.show(null);
		}
		mmState.url = '';
		mmState.id = 0;
		// slides out to the right first (1.0.4.43), then closes
		const finish = () => {
			el.mm.close();
			if (swipeBack) {
				swipeBack.active(false);
			}
			el.mmFrame.textContent = '';   // ends MiniMark in the frame
		};
		if (swipeBack && el.mm.open && !atOnce) {
			mmState.leaving = finish;
			swipeBack.leave(() => {
				if (mmState.leaving === finish) {
					mmState.leaving = null;
					finish();
				}
			});
		} else {
			finish();
		}
	}

	/**
	 * Something changed on the server: if it was the file open in MiniMark being deleted
	 * (elsewhere), MiniMark closes and says so; with unsaved changes it stays open with a notice
	 * (saving creates the file anew). Same rules as in the app.
	 */
	async function mmCheckGone() {
		const id = mmState.id;
		if (!el.mm.open || !id || mmState.gone === id) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + id);
		} catch (e) {
			return;
		}
		if (r.exists !== false || mmState.id !== id || !el.mm.open) {
			return;
		}
		if (mmDirty()) {
			mmState.gone = id;   // saving makes a new file (new id): do not close it later for this
			const g = $('fundus-mm-gone');
			g.textContent = tr('This file was deleted. Saving creates it anew.');
			g.hidden = false;
			return;
		}
		const name = el.mmTitle.textContent;
		mmCloseNow();
		notice(tr('“{name}” was deleted.', { name }));
	}

	/** A short message at the bottom of the page (a few seconds). */
	function notice(text) {
		const t = $('fundus-toast');
		// an open dialog (MiniMark, collect, …) lies above the page: the message goes into the top one
		const dlgs = document.querySelectorAll('#fundus dialog[open]');
		const host = dlgs.length ? dlgs[dlgs.length - 1] : document.getElementById('fundus');
		if (host && t.parentNode !== host) {
			host.appendChild(t);
		}
		t.textContent = text;
		t.hidden = false;
		clearTimeout(notice.timer);
		notice.timer = setTimeout(() => {
			t.hidden = true;
		}, 4000);
	}

	function closeMiniMark() {
		mmConfirm(mmCloseNow);
	}

	/** MiniMark link for Markdown files: index.html#nc=<WebDAV path of this file>. */
	function minimarkHref(h) {
		const root = document.getElementById('fundus');
		const mm = root && root.dataset.minimark;
		const dav = root && root.dataset.dav;
		if (!mm || !dav || !(/\.(md|markdown|mdown)$/i.test(h.name) || h.type === 'code')) {   // program files: with syntax colours
			return null;
		}
		const path = h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
		// embed=1: MiniMark shows only this file and does not restore earlier tabs (see app.js).
		return mm + '#nc=' + encodeURIComponent(dav + '/' + path) + '&embed=1';
	}

	// -------------------------------------------------------------- collect

	function openCollect(preset) {
		if (!collect) {
			return;
		}
		// MiniMark has to close first (the dialog would sit below it); unsaved changes: ask.
		mmConfirm(() => {
			if (el.mm.open) {
				mmCloseNow(true);   // at once: the collect dialog must not open below it
			}
			collect.open(preset);
		});
	}

	/** A file to show from the collect dialog or a MiniMark link: Markdown in MiniMark, others in Nextcloud. */
	function showFile(h) {
		const mm = minimarkHref(h);
		if (mm) {
			mmState.hit = h;
			openMiniMark(mm, h.title || h.name, h.fileId, h.path);
		} else if (h.type === 'folder') {
			window.open(window.OC.generateUrl('/apps/files/') + '?dir=' + encodeURIComponent(h.path), '_blank', 'noopener');
		} else {
			window.open(window.OC.generateUrl('/f/' + h.fileId), '_blank', 'noopener');
		}
	}

	/** MiniMark asks to open a linked file (WebDAV address of this user). */
	async function openLinked(dav) {
		const root = document.getElementById('fundus');
		const base = (root && root.dataset.dav) + '/';
		if (typeof dav === 'string' && dav.startsWith(location.origin + '/')) {
			dav = dav.slice(location.origin.length);   // full address → path on this server
		}
		if (typeof dav !== 'string' || !dav.startsWith(base)) {
			return;
		}
		try {
			const path = '/' + dav.slice(base.length).split('/').map(decodeURIComponent).join('/');
			const h = await api('/api/fileinfo?path=' + encodeURIComponent(path));
			const mm = minimarkHref(h);
			if (mm) {
				mmConfirm(() => mmLoad(mm, h.title || h.name, h.fileId, h.path));
			} else {
				showFile(h);
			}
		} catch (e) {
			notice(tr('The file was not found.'));   // as in the app
		}
	}

	/**
	 * Marks the searched words (and longer forms of them) without using innerHTML – the rules shared
	 * with the app (js/collect.js). extra: this hit's own forms of the searched words ("heißt").
	 */
	function highlightInto(node, text, extra) {
		window.FundusMarks.into(node, text, state.words.concat(extra || []));
	}



	/** Date and time of last change, e.g. "28.10.2019, 14:32" (browser language). */
	function formatDate(ts) {
		if (!ts) {
			return '';
		}
		return new Date(ts * 1000).toLocaleString(undefined, {
			year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
		});
	}

	function formatSize(b) {
		if (!b) {
			return '';
		}
		const units = ['B', 'KB', 'MB', 'GB'];
		let i = 0;
		let v = b;
		while (v >= 1024 && i < units.length - 1) {
			v /= 1024;
			i++;
		}
		return new Intl.NumberFormat(undefined, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v) + ' ' + units[i];
	}

	// ---------------------------------------------------------------- status

	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	const fmtN = (n) => new Intl.NumberFormat().format(n || 0);

