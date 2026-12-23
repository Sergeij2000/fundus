//@@ fundus.js – exclusions, filters in the address, language, closing, start
	async function openExclusions() {
		el.exclText.value = '';
		el.excl.showModal();
		exclBusy(true, tr('Loading the list …'));
		try {
			const r = await api('/api/excludes');
			exclDefaults = r.defaults || '';
			el.exclText.value = r.text || '';
			exclBusy(false);
			el.exclText.focus();
		} catch (e) {
			exclBusy(false, tr('Could not load the list: {err}', { err: e.message }));
		}
	}

	const postJson = (path, data) => api(path, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(data),
	});

	/** Save, then tidy up page by page (5 000 entries each) with a running count. */
	async function saveExclusions() {
		exclBusy(true, tr('Saving …'));
		try {
			const r = await postJson('/api/excludes', { text: el.exclText.value });
			let checked = 0;
			let removed = 0;
			let after = 0;
			for (;;) {
				exclBusy(true, tr('Tidying up: {checked} of {total} entries checked, {removed} removed …',
					{ checked: fmtN(checked), total: fmtN(r.total), removed: fmtN(removed) }));
				const step = await postJson('/api/excludes/cleanup', { after });
				checked += step.checked;
				removed += step.removed;
				after = step.last;
				if (step.done) {
					break;
				}
			}
			if (r.relaxed) {
				// A pattern was dropped: files it kept out may come in now.
				exclBusy(true, tr('Queuing files that are no longer excluded …'));
				await api('/api/rescan', { method: 'POST' });
			}
			exclBusy(false);
			el.excl.close();
			search(false);
			watch(tr('Exclusions saved: {checked} entries checked, {n} removed.', { checked: fmtN(checked), n: fmtN(removed) }));
		} catch (e) {
			exclBusy(false, tr('Could not save: {err}', { err: e.message }));
		}
	}

	// ------------------------------------------------------------ url state

	const KEYS = ['q', 'type', 'folder', 'tag', 'from', 'to', 'span', 'sort', 'afield', 'fav', 'album', 'albumname'];

	function saveToUrl(p) {
		const qs = new URLSearchParams();
		KEYS.forEach((k) => {
			if (p[k] && !(k === 'sort' && p[k] === 'date')) {   // newest first is the default (1.1.2.7)
				qs.set(k, p[k]);
			}
		});
		const s = qs.toString();
		history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
		try {
			localStorage.setItem(FILTER_KEY, s);   // search and filters come back next time
		} catch (e) {
			// private mode: not remembered
		}
	}

	const FILTER_KEY = 'fundus.desktop.filters';

	/** From the address (a shared link) or else the last search of this browser. */
	function loadFromUrl() {
		let saved = '';
		try {
			saved = localStorage.getItem(FILTER_KEY) || '';
		} catch (e) {
			saved = '';
		}
		const qs = new URLSearchParams(location.hash.length > 1 ? location.hash.replace(/^#/, '') : saved);
		KEYS.forEach((k) => {
			if (qs.has(k) && el[k]) {
				el[k].value = k === 'sort' && qs.get(k) === 'smart' ? 'date' : qs.get(k);   // removed again (1.1.2.9)
			}
		});
		setType(typeValues(), hiddenKinds());   // "image"/"video" from before 1.1.0.18 → "media"; "Not read" only with mails

	}

	// ------------------------------------------------------------------ init

	/**
	 * Install as app (PWA): keep only Fundus' own manifest and home screen icon on this page.
	 * Nextcloud adds its site-wide ones too; browsers would take the first and install
	 * "Nextcloud" instead of Fundus.
	 */
	function useOwnAppManifest() {
		['link[rel="manifest"]', 'link[rel="apple-touch-icon"]', 'link[rel="apple-touch-icon-precomposed"]'].forEach((sel) => {
			if (!document.querySelector(sel + '[data-fundus]')) {
				return;
			}
			document.querySelectorAll(sel + ':not([data-fundus])').forEach((n) => n.remove());
		});
	}

	/** MiniMark (same origin) speaks the language Fundus speaks – see mmLang() in app.js. */
	function mmLang() {
		const root = document.getElementById('fundus');
		try {
			localStorage.setItem('md-editor.lang', root && root.dataset.lang === 'en' ? 'en' : 'de');
		} catch (e) {
			// MiniMark then follows the device
		}
	}

	/*
	 * Windows close the way they opened (1.1.2.47, Jo: every change soft – one door): they fade out,
	 * sinking a little. close() starts it; until it is over the window counts as closed already (open:
	 * false), so opening it again at once works – it then simply stays. Esc closes at once (the browser
	 * does that itself). The MiniMark window slides in its own way. Less motion wanted: at once.
	 */
	function softClose() {
		const proto = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'open');
		const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
		document.querySelectorAll('dialog.fundus-modal:not(.fundus-mm)').forEach((d) => {
			if (d.fxSoft || !proto || !proto.get) {
				return;
			}
			d.fxSoft = true;
			const close = HTMLDialogElement.prototype.close;
			const showModal = HTMLDialogElement.prototype.showModal;
			const show = HTMLDialogElement.prototype.show;
			let t = 0;
			const now = () => {
				clearTimeout(t);
				t = 0;
				d.classList.remove('fx-closing');
			};
			Object.defineProperty(d, 'open', { configurable: true, get: () => !t && proto.get.call(d) });
			d.close = (v) => {
				if (t || !proto.get.call(d)) {
					return;
				}
				if (still()) {
					close.call(d, v);
					return;
				}
				d.classList.add('fx-closing');
				t = setTimeout(() => {
					now();
					close.call(d, v);
				}, 180);
			};
			d.showModal = () => {
				if (t) {
					now();   // opened again while fading out: it stays
					if (proto.get.call(d)) {
						return;
					}
				}
				showModal.call(d);
			};
			d.show = () => {
				if (t) {
					now();
					close.call(d);   // the collect window turns from modal to not modal (folder picker)
				}
				show.call(d);
			};
		});
	}

	/*
	 * Paging arrows on the Nextcloud page as in the app (1.2.4.16, Jo: one door): the list and MiniMark's
	 * window. ↑/↓ one page, gliding; held: to the very start or end. The list loads on as it goes – held ↓
	 * glides on part by part until the server has no more (a wheel, touch or key stops it).
	 */
	function pagersSetup(labels) {
		// MiniMark's window: the text scrolls inside MiniMark's own page
		const mmPager = window.FundusBoxPager(el.mmFrame, labels, {
			el: () => window.FundusFrameScroller(mmFrame()),
			top: (x) => {
				const many = window.FundusFrameScrolled(mmFrame());
				(many.length ? many : [x]).forEach((y) => window.FundusGlideTop(y));
			},
			corner: () => window.FundusFrameDocCorner(mmFrame()),   // MiniMark's document area (1.2.4.44)
		});
		let mmHooked = null;
		setInterval(() => {
			if (!mmPager || !el.mm.open) {
				return;
			}
			window.FundusFrameBarWatch(mmFrame(), mmPager.update);
			const x = window.FundusFrameScroller(mmFrame());
			if (x && x !== mmHooked) {
				mmHooked = x;
				x.addEventListener('scroll', mmPager.update, { passive: true });
			}
			mmPager.update();
		}, 700);

		// the list: the element that scrolls the Nextcloud page (its content area, else the page itself)
		const root = $('fundus');
		const scroller = () => {
			for (let n = root.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
				if (n.scrollHeight > n.clientHeight + 8 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) {
					return n;
				}
			}
			return null;
		};
		const sc = () => scroller() || document.scrollingElement || document.documentElement;
		const glide = (dy) => window.FundusGlideBy(scroller(), dy);
		const head = () => root.querySelector('.fundus-head');
		const more = () => state.offset < state.total && !state.failed;
		const pageSize = () => {
			const h = head();
			return Math.max(120, window.innerHeight - (h ? h.getBoundingClientRect().bottom : 0) - 60);
		};
		const wait = (ms) => new Promise((r) => setTimeout(r, ms));
		const lpager = window.FundusPager({
			parent: root,
			cls: 'fx-totop fundus-listpager',
			labels,
			visible: () => {
				const f = el.results.firstElementChild;
				const s = sc();
				return !!f && el.results.offsetParent !== null && (s.scrollHeight > s.clientHeight + 8 || more());
			},
			canUp: () => sc().scrollTop > 2,
			canDown: () => { const s = sc(); return s.scrollTop + s.clientHeight < s.scrollHeight - 8 || more(); },
			page: (dir) => glide(dir * pageSize()),
			end: async (dir) => {
				if (dir < 0) {
					glide(-sc().scrollTop);
					return;
				}
				let stopped = false;
				const stop = () => {
					stopped = true;
				};
				['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, stop, { passive: true, capture: true, once: true }));
				for (let round = 0; round < 400 && !stopped; round++) {
					const s = sc();
					const before = s.scrollHeight;
					glide(s.scrollHeight - s.clientHeight - s.scrollTop);
					await wait(480);
					if (!more()) {
						break;
					}
					// the list loads its next part by itself near the end (FundusList)
					for (let t = 0; t < 40 && !stopped && sc().scrollHeight === before && more(); t++) {
						await wait(100);
					}
					if (sc().scrollHeight === before) {
						break;
					}
				}
				['wheel', 'touchstart', 'keydown'].forEach((ev) => window.removeEventListener(ev, stop, { capture: true }));
				if (!stopped) {
					const s = sc();
					glide(s.scrollHeight - s.clientHeight - s.scrollTop);
				}
			},
		});
		// over the list's top right corner, below the search bar (which stays on top)
		const place = () => {
			const r = el.results.getBoundingClientRect();
			const h = head();
			const top = Math.max(h ? h.getBoundingClientRect().bottom : 0, r.top) + 12;
			lpager.place(Math.round(r.right - 44) + 'px', Math.round(top));   // flush with the rows' right edge (1.2.4.33)
		};
		let queued = false;
		const update = () => {
			if (queued) {
				return;
			}
			queued = true;
			requestAnimationFrame(() => {
				queued = false;
				lpager.update();
				if (!lpager.up.hidden) {
					place();
				}
			});
		};
		document.addEventListener('scroll', update, { passive: true, capture: true });
		window.addEventListener('resize', update);
		new MutationObserver(update).observe(el.results, { childList: true });
		new MutationObserver(update).observe(root, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
		update();
	}

	/**
	 * The help in a window like MiniMark's (1.2.7.114, Jo): a document to read – with find and share (print,
	 * save, send), without editing. The same text and the same find rules as in the app's viewer.
	 */
	function helpSetup() {
		const dlg = $('fundus-help');
		const open = $('fundus-help-open');
		if (!dlg || !open) {
			return;
		}
		const body = $('fundus-help-body');
		const bar = $('fundus-helpfind');
		const q = $('fundus-helpfind-q');
		const found = { list: [], at: -1, t: 0 };
		const go = (i, smooth) => {
			const n = found.list.length;
			found.at = n ? ((i % n) + n) % n : -1;
			found.list.forEach((m, j) => m.classList.toggle('fa-mark-cur', j === found.at));
			$('fundus-helpfind-n').textContent = q.value.trim().length < 2 ? '' : n ? (found.at + 1) + '/' + n : '0/0';
			['prev', 'next'].forEach((k) => { $('fundus-helpfind-' + k).disabled = n < 2; });
			if (n) {
				const r = found.list[found.at].getBoundingClientRect();
				const b = body.getBoundingClientRect();
				if (r.top < b.top + 40 || r.bottom > b.bottom - 40) {
					window.FundusScroll.to(body, body.scrollTop + r.top - b.top - body.clientHeight / 3, !!smooth);
				}
			}
		};
		const look = () => {
			clearTimeout(found.t);
			// every word on its own, "in quotes" in this order – as in the app's find bar
			const words = (q.value.match(/["„“”«»][^"„“”«»]*["„“”«»]?|\S+/gu) || []).map((w) => w.replace(/["„“”«»]/g, '').trim()).filter((w) => w.replace(/[*?]/g, '').length >= 2);
			found.list = window.FundusMarks.dom(body, words);
			go(0);
		};
		const find = (on) => {
			bar.hidden = !on;
			$('fundus-help-find').classList.toggle('fx-active', on);
			$('fundus-help-find').setAttribute('aria-pressed', on ? 'true' : 'false');
			if (on) {
				q.focus();
				q.select();
			} else {
				q.value = '';
				look();
				body.focus({ preventScroll: true });
			}
		};
		open.addEventListener('click', async () => {
			bar.hidden = true;
			q.value = '';
			found.list = [];
			$('fundus-help-find').classList.remove('fx-active');
			body.textContent = tr('Loading …');
			dlg.showModal();
			const doc = document.createElement('div');
			doc.className = 'fx-help fx-help-doc';
			try {
				await window.FundusHelp.show(doc, (path) => api(path));
				body.replaceChildren(doc);
				body.scrollTop = 0;
				body.focus({ preventScroll: true });   // the arrow and page keys scroll it at once
			} catch (e) {
				body.textContent = tr('The help could not be loaded.');
			}
		});
		$('fundus-help-find').addEventListener('click', () => find(bar.hidden));
		$('fundus-helpfind-x').addEventListener('click', () => find(false));
		$('fundus-helpfind-prev').addEventListener('click', () => go(found.at - 1, true));
		$('fundus-helpfind-next').addEventListener('click', () => go(found.at + 1, true));
		q.addEventListener('input', () => {
			clearTimeout(found.t);
			found.t = setTimeout(look, 300);
		});
		q.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				go(found.at + (e.shiftKey ? -1 : 1), true);
			}
		});
		dlg.addEventListener('keydown', (e) => {
			if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'f') {
				e.preventDefault();
				find(true);
			}
		});
		// Esc: the find bar first, the window with the next one – as in the app
		dlg.addEventListener('cancel', (e) => {
			if (!bar.hidden) {
				e.preventDefault();
				find(false);
			}
		});
		$('fundus-help-share').addEventListener('click', (e) => shareMenuOpen(window.FundusHelp.hit(tr), e.currentTarget));
		dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
	}

	function init() {
		showVersions();   // at once, not only with the first status
		softClose();
		// dialogs to read that scroll a long way – help, mail, licence – have the paging arrows of the app
		// (1.2.4.16; before: one "back to the top" button, 1.2.2.1); dialogs to fill in none (1.2.4.45, Jo)
		const pageLabels = { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') };
		document.querySelectorAll('#fundus-help .fm-body, #fundus-mail .fm-body, #fundus-lic .fm-body').forEach((b) => window.FundusBoxPager(b, pageLabels));
		mmLang();
		// Cmd/Ctrl+P while MiniMark shows a file prints the file, not the page (js/share.js)
		if (shareMenu()) {
			shareMenu().printKeys(window, () => (el.mm.open ? mmState.hit : $('fundus-help') && $('fundus-help').open ? window.FundusHelp.hit(tr) : null));
		}
		// Swipe back out of MiniMark: from the left edge (touch), two fingers (trackpad) – as in the app
		if (window.FundusSwipeBack) {
			swipeBack = window.FundusSwipeBack({
				root: document.getElementById('fundus-mm'),
				isOpen: () => document.getElementById('fundus-mm').open && !mmState.leaving,
				back: () => closeMiniMark(),   // asks first with unsaved changes
			});
			document.getElementById('fundus-mm').addEventListener('close', () => swipeBack.active(false));
		}
		useOwnAppManifest();
		el = {
			q: $('fundus-q'),
			type: $('fundus-type'),
			afield: $('fundus-afield'),
			fav: $('fundus-fav'),
			album: $('fundus-album'),
			albumname: $('fundus-albumname'),
			albumBar: $('fundus-albumbar'),
			albumName: $('fundus-album-name'),
			typeBtn: $('fundus-type-btn'),
			typeMenu: $('fundus-type-menu'),
			typeLabel: $('fundus-type-label'),
			folder: $('fundus-folder'),
			tag: $('fundus-tag'),
			from: $('fundus-from'),
			to: $('fundus-to'),
			sort: $('fundus-sort'),
			count: $('fundus-count'),
			results: $('fundus-results'),
			more: $('fundus-more'),
			status: $('fundus-status'),
			rescan: $('fundus-rescan'),
			prog: $('fundus-progress'),
			progText: $('fundus-progress-text'),
			progSingle: $('fundus-progress-single'),
			progRows: $('fundus-progress-rows'),
			progEta: $('fundus-progress-eta'),
			barFiles: $('fundus-bar-files'),
			barContent: $('fundus-bar-content'),
			numFiles: $('fundus-num-files'),
			numContent: $('fundus-num-content'),
			barWords: $('fundus-bar-words'),
			numWords: $('fundus-num-words'),
			rowWords: $('fundus-prow-words'),
			progSub: $('fundus-progress-sub'),
			progSpin: $('fundus-progress-spin'),
			exclSpin: $('fundus-excl-spin'),
			folderPick: $('fundus-folder-pick'),
			excl: $('fundus-excl'),
			filters: $('fundus-filters'),
			filterToggle: $('fundus-filter-toggle'),
			filterCount: $('fundus-filter-count'),
			mm: $('fundus-mm'),
			mmFrame: $('fundus-mm-frame'),
			mmGone: $('fundus-mm-gone'),
			mmTitle: $('fundus-mm-title'),
			mmSub: $('fundus-mm-sub'),
			mmAsk: $('fundus-mm-ask'),
			exclOpen: $('fundus-excl-open'),
			exclText: $('fundus-excl-text'),
			exclMsg: $('fundus-excl-msg'),
			exclSave: $('fundus-excl-save'),
			exclDefaults: $('fundus-excl-defaults'),
			progBar: $('fundus-progress-bar'),
			reset: $('fundus-reset'),
		};
		if (!el.q) {
			return;
		}
		// the period relative to now: a field of its own (kept with the filters), its note above "From"
		el.span = document.createElement('input');
		el.span.type = 'hidden';
		el.spanNote = document.createElement('span');
		el.spanNote.className = 'fundus-spannote';
		el.spanNote.hidden = true;
		el.spanText = document.createElement('span');
		const spanX = document.createElement('button');
		spanX.type = 'button';
		spanX.className = 'fundus-iconbtn fundus-clearbtn-span';
		spanX.textContent = '×';
		spanX.setAttribute('aria-label', tr('Remove filter'));
		spanX.addEventListener('click', () => {
			el.span.value = '';
			spanUi();
			filterBadge();
			search(false);
		});
		el.spanNote.append(el.spanText, spanX);
		const fromLabel = el.from.closest('label');
		if (fromLabel) {
			fromLabel.parentNode.insertBefore(el.spanNote, fromLabel);
		}
		sortTypeOptions();
		initType();
		// an opened album: its button and the browser's Back return to the albums (1.1.0.73)
		$('fundus-album-back').addEventListener('click', () => {
			if (history.state && history.state.fundusAlbum) {
				history.back();   // the step opening it goes too
			} else {
				leaveAlbum();     // opened before a reload
			}
		});
		window.addEventListener('popstate', () => leaveAlbum());
		loadFromUrl();
		clearUi();
		// a single "?": the table of search inputs instead of a search (1.1.1.100)
		const syntax = window.FundusSyntax ? window.FundusSyntax.attach(el.q, el.q.closest('.fundus-searchrow'), tr, 'fundus-syntax') : null;
		el.q.addEventListener('input', () => {
			if (!(syntax && syntax.isOpen())) {
				scheduleSearch();
			}
		});
		['folder', 'tag'].forEach((k) => el[k].addEventListener('input', scheduleSearch));
		['from', 'to'].forEach((k) => el[k].addEventListener('change', () => {
			el.span.value = '';   // a date typed: the dates count, no longer a period relative to now
			spanUi();
			search(false);
		}));
		el.sort.addEventListener('change', () => search(false));
		// Earlier search terms below the field (js/history.js); picking one keeps the filters.
		if (window.FundusHistory) {
			hist = window.FundusHistory({
				input: el.q,
				mount: el.q.closest('.fundus-qbox'),
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data)),
				pick: () => {
					clearUi();
					clearTimeout(timer);
					search(false);
				},
				hasHits: () => state.total > 0,
				tr,
				keepFocus: true,   // 1.2.6.14: picking a term leaves the cursor here, as before
				cacheKey: 'fundus.desktop.history',
			});
		}
		el.q.addEventListener('keydown', (e) => {
			if (hist && hist.key(e)) {
				e.preventDefault();
				return;
			}
			if (e.key === 'Enter' && syntax && syntax.isOpen()) {
				return;   // the table of search inputs stays, no search for "?"
			}
			if (e.key === 'Enter') {
				clearTimeout(timer);
				search(false);
				if (hist) {
					hist.remember(el.q.value);
					hist.close();
				}
			} else if (e.key === 'Escape') {
				el.q.value = '';
				search(false);
			}
		});
		// The list loads on by itself near its end; far rows are emptied in long lists (js/collect.js)
		listCtl = window.FundusList(el.results, el.more.parentNode, el.more, {
			more: () => state.offset < state.total,
			load: () => search(true),
			failed: () => !!state.failed,
			loadingText: tr('Loading …'),
			retryText: tr('Try again'),
			onBack: (li) => {
				const a = li.querySelector('.fundus-hit-link');
				if (a) {
					a.classList.toggle('fundus-last', li.dataset.path === lastOpened);
				}
			},
		});
		pagersSetup(pageLabels);
		$('fundus-mm-pin').innerHTML = window.FundusFav.icons(16);   // the star shared with the app
		// the favourites store (1.1.1.56), as in the app
		window.FundusFav.init({
			post: postJson,
			error: () => notice(tr('The favorite could not be saved.')),
			saved: () => {
				if (typeValues().includes('pinned')) {
					search(false, true);   // "Favorites" first: the list follows once all is saved
				}
			},
		});
		$('fundus-mm-pin').addEventListener('click', pinToggle);
		// Properties of a Markdown file (js/props.js), same as in the app's viewer.
		if (window.FundusProps && $('fundus-mm-props')) {
			props = window.FundusProps({
				uid: (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '',
				button: $('fundus-mm-props'),
				panel: $('fundus-mm-props-panel'),
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data))
					.catch((e) => {
						throw new Error(String(e.message).replace(/^HTTP \d+ – /, ''));
					}),
				tr,
				host: () => $('fundus') || document.body,   // the page's styles hold inside #fundus
				doneClass: 'primary',
				yesClass: 'primary',
				// the filing binders: the personal settings (1.2.7.1)
				openBinders: () => {
					location.href = OC.generateUrl('/settings/user/fundus') + '#fundus-binders';
				},
				dirty: mmDirty,
				reload: () => {
					const f = mmFrame();
					if (f && mmState.url) {
						try {
							f.contentWindow.location.reload();   // MiniMark reads the file anew
						} catch (e) {
							f.src = mmState.url;
						}
					}
				},
			});
			// the label on a card opens the same dialog (1.2.6.55)
			window.FundusPropsOpen = (h) => props.open(h);
		}
		// Collect dialog (js/collect.js), same as in the app.
		const cDlg = $('fundus-collect');
		if (window.FundusCollect && cDlg) {
			// which account the clip goes into, as in the app (1.2.3.15): server and login name in bold
			{
				const who = $('fundus-collect-who');
				const uid = (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '';
				if (who && uid && window.t) {
					window.t('fundus', 'Signed in to {server} as {name}', { server: '\u0001s\u0001', name: '\u0001n\u0001' }).split('\u0001').forEach((part) => {
						if (part === 's' || part === 'n') {
							const b = document.createElement('strong');
							b.textContent = part === 's' ? location.hostname : uid;
							who.appendChild(b);
						} else if (part !== '') {
							who.appendChild(document.createTextNode(part));
						}
					});
				}
			}
			const root = document.getElementById('fundus');
			collect = window.FundusCollect({
				uid: (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '',
				minimark: root.dataset.minimark || '',   // notes are written in MiniMark
				body: $('fundus-collect-body'),
				searchFor: (q) => {   // "Ordner einordnen" → "Show them" (1.2.7.58)
					el.q.value = q;
					search(false);
				},
				// the button in the folder field (1.1.2.41): Nextcloud's folder picker, starting in its folder
				pickFolder: (start) => new Promise((resolve) => {
					const d = window.OC && window.OC.dialogs;
					if (!d || typeof d.filepicker !== 'function') {
						resolve(null);
						return;
					}
					// a modal dialog lies over everything, Nextcloud's picker too: the collect dialog stays
					// open, but not modal, while the picker is up
					if (cDlg.open && cDlg.matches(':modal')) {
						cDlg.close();
						cDlg.show();
					}
					d.filepicker(tr('Choose folder …'), (path) => {
						const p = Array.isArray(path) ? path[0] : path;
						resolve(typeof p === 'string' && p !== '' ? (p === '/' ? '/' : '/' + p.replace(/^\/+|\/+$/g, '')) : null);
					}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, start || '/', { allowDirectoryChooser: true });
				}),
				save: $('fundus-collect-save'),
				cancel: $('fundus-collect-cancel'),
				show: (on) => {
					if (on && !cDlg.open) {
						cDlg.showModal();
					} else if (!on && cDlg.open) {
						cDlg.close();
					}
				},
				// the server's message without "HTTP 422 – " in front
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data))
					.catch((e) => {
						throw new Error(String(e.message).replace(/^HTTP \d+ – /, ''));
					}),
				dav: root.dataset.dav,
				token: () => Promise.resolve(token()),
				imageUrl: (u) => url('/api/collect/image?url=' + encodeURIComponent(u)),
				tr,
				openFile: showFile,
				// The list is built anew (same search) – the new clip shows at once.
				saved: (r) => afterCollect(r),
			});
			// a file, link or text dragged onto the page opens the fitting collect dialog (1.1.2.15, Jo)
			if (window.FundusDropIn) {
				window.FundusDropIn(tr('Drop here to collect in Fundus'), (d) => mmConfirm(() => {
					if (el.mm.open) {
						mmCloseNow(true);
					}
					collect.drop(d);
				}));
			}
			// Collected in another Fundus window (e.g. the bookmarklet's): this list too
			// The list follows every change (same as in the app): the server's time of the last
			// change is asked every 10 seconds while the tab is visible and on return; when it moved,
			// the list is built anew – not while more pages are loaded below or a dialog is open.
			const changes = { t: null, pending: false, last: 0 };
			// Fewer requests while nothing happens (1.1.1.41, as in the app): once a minute, and on any
			// click or key if the last check is older than 10 s. To return to the old pace: QUIET_POLL = false.
			const QUIET_POLL = true;
			const checkChanged = async () => {
				if (document.visibilityState !== 'visible') {
					return;
				}
				changes.last = Date.now();
				try {
					const r = await api('/api/changed');
					if (changes.t !== null && r.t !== changes.t) {
						changes.pending = true;
						mmCheckGone();
					}
					changes.t = r.t;
				} catch (e) {
					return;
				}
				// not while clips are being deleted (or just were): the list would be rebuilt under the mouse
				const deleting = delQ.busy || delQ.list.length || Date.now() - delQ.last < 3000;
				if (changes.pending && !deleting && state.offset <= state.limit && !document.querySelector('#fundus dialog[open]')) {
					changes.pending = false;
					search(false, true);
				}
			};
			setInterval(checkChanged, QUIET_POLL ? 60000 : 10000);
			if (QUIET_POLL) {
				const busy = () => {
					if (Date.now() - changes.last > 10000) {
						checkChanged();
					}
				};
				document.addEventListener('pointerdown', busy, { capture: true, passive: true });
				document.addEventListener('keydown', busy, { capture: true, passive: true });
			}
			el.mmGone.addEventListener('click', () => {
				el.mmGone.hidden = true;   // click: away
			});
			document.addEventListener('visibilitychange', checkChanged);
			// A new package may bring a new MiniMark: once per Fundus version taken at once (js/collect.js)
			if (window.FundusMiniMark && root.dataset.minimark) {
				window.FundusMiniMark.sync(root.dataset.minimark, VERSION);
			}
			checkChanged();
			if (window.FundusCollected) {
				window.FundusCollected(() => search(false));
			}
			// the tag list ready (and kept in the browser) before a tag field is reached
			setTimeout(() => window.FundusTags && window.FundusTags.get(), 1500);
			// "+" in the filing: "Ordner einordnen" with the place one stands at (1.2.7.58, Jo); elsewhere the kind used last
			$('fundus-collect-btn').addEventListener('click', () => {
				const at = abl() && abl().filingTarget();
				openCollect(at ? { kind: 'file', keepKind: false, target: at.id } : undefined);
			});
			$('fundus-collect-x').addEventListener('click', () => collect.close());
			// Swipe the dialog down to close it, as in the app (js/swipe.js)
			if (window.FundusSheetSwipe) {
				window.FundusSheetSwipe(cDlg, () => collect.close(), collect.canClose);
			}
			// Esc: first the question or the folder list, then the dialog – a note with text asks first
			cDlg.addEventListener('cancel', (e) => {
				e.preventDefault();
				if (!collect.escape()) {
					collect.close();
				}
			});
		} else if ($('fundus-collect-btn')) {
			$('fundus-collect-btn').hidden = true;
		}
		window.addEventListener('message', (e) => {
			const f = mmFrame();
			if (e.origin !== location.origin || !f || e.source !== f.contentWindow || !e.data || !e.data.mmFundus) {
				return;
			}
			if (typeof e.data.mmFundus.open === 'string') {
				openLinked(e.data.mmFundus.open);
			}
			const p = e.data.mmFundus.progress;
			if (p && mmState.bar) {
				mmState.bar.progress(p.loaded, p.total);   // reading the file: the ring fills
			}
			const bd = e.data.mmFundus.build;
			if (bd && mmState.bar && mmState.bar.build) {
				mmState.bar.build(bd.done, bd.total);   // MiniMark builds a big document
			}
			if (e.data.mmFundus.finish && mmState.bar && mmState.bar.finish) {
				mmState.bar.finish();   // MiniMark's last steps after building
			}
			if (e.data.mmFundus.ready || typeof e.data.mmFundus.edit === 'boolean') {
				// the document is shown (1.2.3.20): an export waiting for it goes now – asked right after
				// opening, MiniMark gave an empty page (an empty printout or PDF)
				mmState.readyLoad = mmState.load;
				(mmState.readyWait || []).splice(0).forEach((go) => go());
			}
			if ((e.data.mmFundus.ready || typeof e.data.mmFundus.edit === 'boolean') && mmState.bar) {
				mmState.bar.done();
				mmState.bar = null;
			}
			if (e.data.mmFundus.ready && el.mm.open && window.FundusMiniMark && window.FundusMiniMark.focusDoc) {
				const f = mmFrame();
				if (f && !(el.q.value.trim() && mmState.hit && window.FundusMiniMark.autoFind(f, el.q.value))) {
					window.FundusMiniMark.focusDoc(f);   // arrow keys scroll the text at once
				}   // opened from a search: MiniMark's find bar open with the search word (as in the app)
			}
			if (typeof e.data.mmFundus.find === 'boolean') {
				mmFindUi(e.data.mmFundus.find);
				if (window.FundusMiniMark && window.FundusMiniMark.findReported) {
					window.FundusMiniMark.findReported(mmFrame(), e.data.mmFundus.find);
				}
			}
			if (typeof e.data.mmFundus.edit === 'boolean') {
				mmEditReported(e.data.mmFundus.edit);
				if (e.data.mmFundus.edit === false) {
					$('fundus-mm-gone').hidden = true;   // saved (the file exists again)
				}
			}
		});
		// × in folder, tag, from and to: empties the field and searches again (one way for all).
		document.querySelectorAll('#fundus .fundus-clearbtn').forEach((b) => {
			const f = document.getElementById(b.dataset.for);
			if (!f) {
				return;
			}
			f.addEventListener('input', clearUi);
			f.addEventListener('change', clearUi);
			b.addEventListener('click', () => {
				f.value = '';
				clearUi();
				search(false);
				f.focus();
			});
		});
		// MiniMark window: × or Esc closes it (asking first if something is not saved); the arrow
		// button moves it to its own browser tab. A click beside it does nothing.
		$('fundus-mm-close').addEventListener('click', closeMiniMark);
		$('fundus-mm-edit').addEventListener('click', mmEditToggle);
		$('fundus-mm-find').addEventListener('click', mmFindToggle);
		el.mmTitle.parentNode.addEventListener('click', (e) => {
			if (window.FundusTip) {
				window.FundusTip.toggle(e.currentTarget);
			}
		});
		// Language (menu): automatic, German or English – kept for the user; the page loads anew in it
		let langCur = document.getElementById('fundus').dataset.langChoice || 'auto';
		const langItems = document.querySelectorAll('#fundus .fundus-langitem[data-lang]');
		const langUi = () => langItems.forEach((x) => x.setAttribute('aria-checked', x.dataset.lang === langCur ? 'true' : 'false'));
		langUi();
		langItems.forEach((b) => {
			b.addEventListener('click', () => {
				if (b.dataset.lang === langCur) {
					return;
				}
				// the page loads anew: asked first (1.1.2.38, as in the app)
				askOpen({
					title: tr('Restart Fundus?'),
					text: tr('Fundus starts anew in the other language. Music stops, and what is not saved yet – changes in MiniMark, a link being collected – is lost.'),
					go: tr('Restart'),
					keep: tr('Cancel'),
				}, () => langChange(b));
			});
		});
		async function langChange(b) {
			const before = langCur;
			langCur = b.dataset.lang;   // shown at once (as the app); back if the server refuses
			langUi();
			try {
				const lang = langCur;
				await window.FundusSend.push(() => postJson('/api/lang', { lang }));   // in order (1.1.1.51)
				location.reload();
			} catch (e) {
				langCur = before;
				langUi();
				notice(tr('No connection to the server.'));
			}
		}
		el.mm.addEventListener('cancel', (e) => {
			e.preventDefault();
			closeMiniMark();
		});
		// Share (dialog head): the same menu as in the list rows – "Open in its own browser tab" is in it
		$('fundus-mm-share').addEventListener('click', (e) => {
			if (mmState.hit) {
				shareMenuOpen(mmState.hit, e.currentTarget);
			}
		});
		el.mmAsk.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
			mmState.after = null;
			el.mmAsk.close();
		}));
		$('fundus-mm-discard').addEventListener('click', () => {
			const fn = mmState.after;
			mmState.after = null;
			el.mmAsk.close();
			if (fn) {
				fn();
			}
		});
		el.exclOpen.addEventListener('click', openExclusions);
		helpSetup();
		const mailDlg = $('fundus-mail');
		if (mailDlg && $('fundus-mail-share')) {
			// share: the mail – or the attachment shown – to send, save or print (1.1.2.14)
			const sb = $('fundus-mail-share');
			sb.innerHTML = SHARE_ICON;
			sb.addEventListener('click', (e) => {
				if (mailView.shown) {
					shareMenuOpen(mailView.shown, e.currentTarget);
				}
			});
		}
		if (mailDlg) {
			mailDlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => mailDlg.close()));
			// "Not read" with "E-mail": the mail read just now leaves that list (1.1.8.24, Jo)
			mailDlg.addEventListener('close', () => {
				const path = mailView.readOut;
				mailView.readOut = '';
				if (!path || !(typeValues().includes('unread') && typeValues().includes('mail'))) {
					return;
				}
				const li = [...document.querySelectorAll('#fundus-results > li')].find((x) => x.dataset.path === path);
				if (li) {
					li.remove();
					state.total = Math.max(0, (state.total || 0) - 1);
					const c = el.count.firstChild;
					if (c && c.nodeType === 3) {
						c.textContent = c.textContent.replace(/\d[\d.,]*/, fmtN(state.total));
					}
				}
			});
			mailDlg.addEventListener('click', (e) => {
				if (e.target === mailDlg) {
					mailDlg.close();   // a click beside the dialog
				}
			});
		}
		const exifDlg = $('fundus-exif');
		if (exifDlg) {
			exifDlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => exifDlg.close()));
			exifDlg.addEventListener('click', (e) => {
				if (e.target === exifDlg) {
					exifDlg.close();   // a click beside the dialog
				}
			});
		}
		// Bookmarklet: how to set it up; the link itself only works on other pages
		const bm = $('fundus-bm');
		if (bm) {
			$('fundus-bm-open').addEventListener('click', () => bm.showModal());
			bm.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => bm.close()));
			srvAddrSetup($('fundus-srvaddr'), bm.querySelector('a[download="Fundus+.shortcut"]'));
			bm.querySelectorAll('.fundus-bmlink:not(.fundus-shortcutlink)').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
		}
		el.exclSave.addEventListener('click', saveExclusions);
		el.exclDefaults.addEventListener('click', () => {
			el.exclText.value = exclDefaults;
			el.exclText.focus();
		});
		// Input dialog: closes with ×, Esc or Cancel – not by a click beside it (edits would be lost).
		el.excl.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => el.excl.close()));
		// licence information (1.1.1.20): the packages used, in a window of their own
		const lic = $('fundus-lic');
		if (lic) {
			$('fundus-lic-open').addEventListener('click', () => lic.showModal());
			lic.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => lic.close()));
			lic.addEventListener('click', (e) => {
				if (e.target === lic) {
					lic.close();   // a click beside the window
				}
			});
		}
		if (window.OC && window.OC.dialogs && typeof window.OC.dialogs.filepicker === 'function') {
			el.folderPick.addEventListener('click', pickFolder);
		} else {
			el.folderPick.hidden = true;
			el.folderPick.parentNode.classList.add('nopick');
		}
		el.rescan.addEventListener('click', rescan);
		// Filters behind the filter button next to the search (remembered); the number shows active ones.
		let open = false;
		try {
			open = localStorage.getItem('fundus.filtersOpen') === '1';
		} catch (e) {
			open = false;
		}
		setFiltersOpen(open);
		el.filterToggle.addEventListener('click', () => setFiltersOpen(!el.filters.classList.contains('open')));
		// the private area (1.2.7.86): the filter with the lock – a tap unlocks (PIN) or locks, its × locks
		$('fundus-priv-btn').addEventListener('click', () => (privacy.open ? privacyLock() : privacyUnlock()));
		$('fundus-priv-x').addEventListener('click', privacyLock);
		setupMenu();
		el.filters.addEventListener('change', filterBadge);
		el.filters.addEventListener('input', filterBadge);
		filterBadge();
		// What "Reset" brings back (1.1.2.75, Jo): the filter saved as default – the same one as in the app –,
		// else newest first without mails and OCR
		let filterDef = null;
		try {
			filterDef = JSON.parse($('fundus').dataset.filterDefault || 'null');
		} catch (e) {
			filterDef = null;
		}
		el.reset.addEventListener('click', () => {
			const d = filterDef || {};
			KEYS.forEach((k) => {
				el[k].value = k === 'sort' ? 'date' : '';   // Reset: newest first (1.1.2.7, Jo)
			});
			el.type.value = d.type !== undefined ? d.type : '-mail,-ocr';   // … without mails (1.1.2.30) and OCR (1.1.2.49)
			el.folder.value = d.folder || '';
			el.sort.value = d.sort || 'date';
			el.afield.value = d.afield || '';
			el.fav.value = d.fav || '';
			clearUi();
			search(false);
			el.q.focus();
		});
		presetSetup();
		const saveDef = $('fundus-save-default');
		if (saveDef) {
			saveDef.addEventListener('click', async () => {
				const v = { type: el.type.value, folder: el.folder.value, sort: el.sort.value, afield: el.afield.value, fav: el.fav.value === 'only' ? 'only' : '' };
				const say = (m) => (window.OC && window.OC.Notification && window.OC.Notification.showTemporary ? window.OC.Notification.showTemporary(m) : null);
				try {
					const j = await api('/api/filter/default', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
					filterDef = j && j.default ? j.default : filterDef;
					say(tr('Saved as default – “Reset” brings it back'));
				} catch (e) {
					say(tr('Could not save the default'));
				}
			});
		}
		// ⌘S / Ctrl+S anywhere on the page while MiniMark is open (1.1.2.76, as in the app): saved by MiniMark
		document.addEventListener('keydown', (e) => {
			if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 's') {
				return;
			}
			const fr = el.mm.open ? mmFrame() : null;
			if (!fr) {
				return;
			}
			e.preventDefault();
			fr.contentWindow.postMessage({ mmFundus: { save: true } }, location.origin);
		}, true);
		document.addEventListener('touchstart', () => {}, { passive: true });   // iOS: pressed look of buttons (1.1.2.77)
		el.prog.addEventListener('click', toggleProgress);
		el.prog.addEventListener('keydown', (e) => {
			if ((e.key === 'Enter' || e.key === ' ') && e.target === el.prog) {
				e.preventDefault();
				toggleProgress();
			}
		});
		el.q.focus();
		search(false);
		// Counts the server keeps ready: progress and status line show at once, before asking.
		try {
			const s0 = JSON.parse($('fundus').dataset.status || 'null');
			if (s0) {
				showStatus(s0);
				if (((s0.queue > 0 && !s0.settled) || s0.words || s0.covers || s0.ocr || s0.mail || s0.filingCalc || s0.stills || s0.previews) && s0.progress) {
					showPhase(s0);
				}
			}
		} catch (e) {
			// nothing stored yet: the request below fills it in
		}
		loadStatus().then((s) => {
			// Files waiting, or nothing indexed yet (first start): show how the background gets on.
			if (s && ((s.queue > 0 && !s.settled) || s.docs === 0 || s.words || s.covers || s.ocr || s.mail || s.filingCalc || s.stills || s.previews)) {
				watch();
			} else if (s && !work.running) {
				el.prog.hidden = true;   // the stored counts showed progress, but only a few files wait
			}
		});
		// the filing is worked out when it is first needed (1.2.7.45): a look now and then, the bar comes when it runs
		setInterval(() => {
			if (work.running || document.visibilityState !== 'visible') {
				return;
			}
			loadStatus().then((s) => {
				if (s && (s.filingCalc || s.stills || s.previews) && !work.running) {
					watch();
				}
			}).catch(() => {});
		}, 20000);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
