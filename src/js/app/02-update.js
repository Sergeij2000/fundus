//@@ app.js – learning for "best match", update notice, offline store (service worker), toasts
	/*
	 * "Best match" learns from the user's habits (1.1.9.3, Jo): a file shown in the viewer for 3 seconds
	 * counts as opened, with the search words it was found by (the server keeps it: LearnService).
	 * Paging through quickly or closing at once does not count.
	 */
	let learnT = 0;
	function learnSoon(h) {
		clearTimeout(learnT);
		if (!h || !(h.fileId > 0) || h.type === 'folder' || h.type === 'album' || !D.uid) {
			return;
		}
		const q = f.q || '';
		learnT = setTimeout(() => {
			if (viewer.hit && viewer.hit.fileId === h.fileId && !$('fa-viewer').hidden) {
				apiPost('/api/learn', { fileId: h.fileId, q }).catch(() => {});
			}
		}, 3000);
	}
	function unreadMails() {
		const k = kinds();
		return k.includes('unread') && k.includes('mail');
	}
	function readOutFlush(keepId) {
		if (!readOut.size) {
			return;
		}
		[...readOut].forEach((id) => {
			if (id === keepId) {
				return;
			}
			readOut.delete(id);
			if (!unreadMails()) {
				return;
			}
			const h = st.hitList.find((x) => Number(x.fileId) === id);
			const li = rowOf(h);
			if (li) {
				li.remove();
			}
			if (h) {
				listDrop(h);
			}
		});
	}

	/** POST with a JSON body (same sign-in handling as api()). */
	async function apiPost(path, data) {
		let res;
		for (let i = 0; i < 3; i++) {
			if (i === 2) {
				await authPause();
			}
			res = await fetch(D.api + path, {
				method: 'POST',
				credentials: 'same-origin',
				cache: 'no-store',
				headers: {
					requesttoken: await csrf(i > 0), 'OCS-APIREQUEST': 'true', Accept: 'application/json',
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(data || {}),
			});
			if (res.status !== 412 && res.status !== 401) {
				break;
			}
		}
		const post = async () => fetch(D.api + path, {
			method: 'POST',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: {
				requesttoken: await csrf(), 'OCS-APIREQUEST': 'true', Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(data || {}),
		});
		if (res.status === 401 || res.status === 403) {
			authLog('refused (HTTP ' + res.status + ') ' + path.split('?')[0]);
			await signInAgain(async () => { res = await post(); }, () => res);
		}
		if (!res.ok) {
			let msg = 'HTTP ' + res.status;
			try {
				const j = await res.json();
				if (j && j.error) {
					msg = j.error;
				}
			} catch (e) {
				// no JSON
			}
			throw new Error(msg);
		}
		return res.json();
	}

	/**
	 * After an update the server is newer than this page: load the new version (search term and
	 * filters are kept). Not while MiniMark holds unsaved changes – then on the next answer
	 * after it is closed.
	 */
	function checkVersion(server) {
		if (server && server !== VERSION) {
			reloadForUpdate(server);
		}
	}

	const upd = { busy: false, pending: '' };
	/*
	 * Opened for collecting from the browser (bookmarklet window, the iOS
	 * shortcut in the article's tab): never loaded anew for an update – that lost where to go back
	 * to, and Fundus stayed open in the browser instead of the article (1.0.4.58). The next start
	 * of the app brings the new version.
	 */
	function openedForCollecting() {
		return fromBrowser || backAfter !== '';
	}
	/** Collecting: the collect dialog is open (an update waits until it is closed). */
	function collectBusy() {
		return !$('fa-collect').hidden;
	}
	/** Collecting is over: a new version held back meanwhile is loaded now. True when it reloads. */
	function updateHeldBack() {
		if (collectBusy()) {
			return false;
		}
		if (openedForCollecting()) {
			sw.pendingReload = false;   // this window goes back to the article or closes
			upd.pending = '';
			return false;
		}
		if (sw.pendingReload) {
			sw.pendingReload = false;
			save();
			bootShow(tr('Loading the new version …'));
			pageAnew(location.pathname + '?fresh=' + Date.now());
			return true;
		}
		if (upd.pending) {
			const v = upd.pending;
			upd.pending = '';
			reloadForUpdate(v);
			return true;
		}
		return false;
	}

	/**
	 * Loads the current version, reliably also on iOS: first the service worker is asked to update
	 * (at most a few seconds), then the page is opened with "?fresh=…", which the worker always
	 * takes from the server. A second attempt for the same version only after a minute – no loop,
	 * but nothing is swallowed either: the next return to the app tries again.
	 */
	async function reloadForUpdate(server) {
		// Not in the little window of the bookmarklet: reloading would lose the page it brought
		if (upd.busy || openedForCollecting() || (!$('fa-viewer').hidden && viewerDirty())) {
			return;
		}
		if (collectBusy()) {
			// collecting just now – photos from the shortcut being fetched, or the dialog open: the
			// new version once that is over (1.0.4.54; before, the page loaded anew in the middle of
			// fetching the photos, after an update – the first collecting then failed)
			upd.pending = server;
			return;
		}
		try {
			const last = JSON.parse(sessionStorage.getItem('fundus.app.reloadedFor') || '{}');
			if (last.v === server && Date.now() - last.t < 60000) {
				return;
			}
			sessionStorage.setItem('fundus.app.reloadedFor', JSON.stringify({ v: server, t: Date.now() }));
		} catch (e) {
			// no session storage: still go on, the minute guard is then the busy flag
		}
		upd.busy = true;
		save();
		bootShow(tr('Loading the new version …'));
		try {
			const reg = sw.reg || (navigator.serviceWorker && await navigator.serviceWorker.getRegistration());
			if (reg) {
				await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 4000))]);
			}
		} catch (e) {
			// the fresh page below is enough
		}
		pageAnew(location.pathname + '?fresh=' + Date.now());
	}

	// ------------------------------------------------------- service worker

	const sw = { reg: null, reloading: false, started: false, pendingReload: false, activated: '', waitTimer: 0 };

	/** Installs the service worker (keeps the app on the device, see js/sw.js). */
	function initServiceWorker() {
		// An update brought us here with "?fresh=…": tidy the address again.
		if (/[?&]fresh=/.test(location.search)) {
			history.replaceState(history.state, '', location.pathname);
		}
		if (!('serviceWorker' in navigator) || !D.sw) {
			return;
		}
		// Proven in MiniMark: when a new worker takes over, load the page anew. This does not
		// depend on any message arriving in time – on iOS a message sent while the page was
		// still starting could get lost, and the update looked swallowed.
		const hadController = !!navigator.serviceWorker.controller;
		// The new worker says which version it is ("fundus-activated", right after it took over). The
		// same version as this page: nothing to load (1.0.4.63 – the page loaded for an update registers
		// its worker under a new address, which installs it once more; that second take-over loaded the
		// already new page a second time: the app started twice after every update). No word within
		// 3 s (iOS may lose a message while starting): loaded anew, as before.
		const swTakeover = () => {
			if (!$('fa-viewer').hidden && viewerDirty()) {
				return;   // MiniMark has unsaved changes: the next start brings the new version
			}
			if (openedForCollecting()) {
				return;   // opened by the shortcut / bookmarklet: back to the article, not reloaded
			}
			if (collectBusy()) {
				// collecting just now: the new version once that is over
				sw.pendingReload = true;
				return;
			}
			save();
			bootShow(tr('Loading the new version …'));
			pageAnew(location.pathname + '?fresh=' + Date.now());
		};
		navigator.serviceWorker.addEventListener('controllerchange', () => {
			if (!hadController || sw.reloading || sw.waitTimer) {
				return;
			}
			if (sw.activated) {
				if (sw.activated !== VERSION) {
					sw.reloading = true;
					swTakeover();
				}
				sw.activated = '';
				return;
			}
			sw.waitTimer = setTimeout(() => {
				sw.waitTimer = 0;
				const v = sw.activated;
				sw.activated = '';
				if (v !== VERSION && !sw.reloading) {
					sw.reloading = true;
					swTakeover();
				}
			}, 3000);
		});
		navigator.serviceWorker.addEventListener('message', (e) => {
			const d = e.data || {};
			if (d.type === 'fundus-activated' && d.version) {
				sw.activated = d.version;   // read by the take-over above
				if (sw.waitTimer && d.version === VERSION) {
					clearTimeout(sw.waitTimer);   // the same version: nothing to load
					sw.waitTimer = 0;
					sw.activated = '';
				}
			}
			if (d.type === 'fundus-reload' || (d.type === 'fundus-activated' && d.version && d.version !== VERSION)) {
				if (d.version === '' && D.uid) {
					pageAnew(location.pathname + '?fresh=' + Date.now());   // signed out elsewhere
				} else if (d.version && d.version !== VERSION) {
					reloadForUpdate(d.version);
				}
			}
		});
		if (navigator.serviceWorker.startMessages) {
			navigator.serviceWorker.startMessages();   // deliver messages that came in while starting
		}
		const scope = D.sw.split('?')[0].replace(/[^/]*$/, '');
		navigator.serviceWorker.register(D.sw, { scope, updateViaCache: 'none' }).then((reg) => {
			sw.reg = reg;
		}).catch(() => {
			// without a worker the app still works, only not from the device
		});
	}

	/**
	 * The worker is set up – and asked to fetch the app page anew – only once the first answer
	 * came: by then the sign-in is renewed. Earlier, its requests ran at the same time as the
	 * app's and spoiled the "stay signed in" cookie (see csrf()).
	 */
	function swAfterSignIn() {
		if (sw.started) {
			return;
		}
		sw.started = true;
		updatedNote();
		initServiceWorker();
		if (navigator.serviceWorker && navigator.serviceWorker.controller) {
			navigator.serviceWorker.controller.postMessage({ type: 'fundus-check', path: location.pathname });
		}
	}

	/*
	 * The first start of a new version says so once (1.1.0.33): an update often comes in without a
	 * visible restart (the new version is ready when the app is opened) – now it shows that it did.
	 */
	function updatedNote() {
		try {
			const last = localStorage.getItem('fundus.app.version');
			localStorage.setItem('fundus.app.version', VERSION);
			if (last && last !== VERSION) {
				setTimeout(() => toast(tr('Fundus was updated to version {v}.', { v: VERSION }), 4000), 800);
			}
		} catch (e) {
			// no storage: no note
		}
	}

	/** Back in the app: let the browser look for a new worker version too. */
	function swCheck() {
		if (sw.reg) {
			sw.reg.update().catch(() => {});
		}
	}

	/** Sign-out: nothing of this user stays on the device. */
	async function swClear() {
		try {
			localStorage.removeItem(LAST_KEY);
			if (navigator.serviceWorker && navigator.serviceWorker.controller) {
				navigator.serviceWorker.controller.postMessage({ type: 'fundus-clear' });
			}
			if (window.caches) {
				const names = await caches.keys();
				// also MiniMark's offline store of opened clips (minimark-nc): their contents must not
				// stay on a device someone signs out of (pentest 1.0.4.7)
				await Promise.all(names.filter((n) => n.startsWith('fundus-app-') || n === 'minimark-nc').map((n) => caches.delete(n)));
			}
			localStorage.removeItem('md-editor.ncKept');   // MiniMark's list of what that store held
		} catch (e) {
			// best effort
		}
	}

	/** act (1.3.5.13): { label, run } – a button in it, e.g. "Undo". */
	function toast(text, ms, act) {
		const t = $('fa-toast');
		t.textContent = text;
		t.classList.toggle('fa-toast-act', !!act);
		if (act) {
			const b = document.createElement('button');
			b.type = 'button';
			b.textContent = act.label;
			b.addEventListener('click', () => {
				hideToast();
				act.run();
			});
			t.appendChild(b);
		}
		t.hidden = false;
		delete t.dataset.timing;
		clearTimeout(toast.timer);
		toast.timer = setTimeout(hideToast, ms || 3200);
	}

	function hideToast() {
		const t = $('fa-toast');
		clearTimeout(toast.timer);
		t.hidden = true;
		delete t.dataset.timing;
	}

	/** The search times are on screen (tap on the hit count). */
	function timingShown() {
		const t = $('fa-toast');
		return !t.hidden && t.dataset.timing === '1';
	}

	// The search times go away with any tap or click elsewhere in the window. A tap on the times
	// themselves only hides them – it does not open the hit underneath.
	document.addEventListener('pointerdown', (e) => {
		if (!timingShown() || (e.target instanceof Element && e.target.closest('.fa-count'))) {
			return;
		}
		const onToast = e.target instanceof Element && !!e.target.closest('#fa-toast');
		hideToast();
		if (onToast) {
			e.preventDefault();
			e.stopPropagation();
			const eat = (c) => {
				c.preventDefault();
				c.stopPropagation();
			};
			document.addEventListener('click', eat, { capture: true, once: true });
			setTimeout(() => document.removeEventListener('click', eat, true), 600);
		}
	}, true);

	function save() {
		try {
			localStorage.setItem(STORE_KEY, JSON.stringify({ q: f.q, type: f.type, folder: f.folder, from: f.from, to: f.to, span: f.span, sort: f.sort, afield: f.afield, album: f.album, albumName: f.albumName, fav: f.fav }));
		} catch (e) {
			// private mode: not remembered
		}
	}

	function load() {
		try {
			Object.assign(f, JSON.parse(localStorage.getItem(STORE_KEY) || '{}'));
		} catch (e) {
			// keep defaults
		}
		if (f.sort === 'smart') {
			f.sort = 'date';   // the order of 1.1.2.8, removed again (1.1.2.9)
		}
		f.type = typeOf(kinds(), hiddenKinds());   // "image"/"video" from before 1.1.0.18 → "media"
		kindTidy();
		spanTidy();
	}



	function formatDate(ts) {
		return ts ? new Date(ts * 1000).toLocaleString(undefined, {
			year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
		}) : '';
	}

	function shortDate(iso) {
		const d = new Date(iso + 'T00:00:00');
		return isNaN(d) ? iso : d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' });
	}

