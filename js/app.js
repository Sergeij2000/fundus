/**
 * Fundus as its own app (PWA): search, filters, MiniMark – without Nextcloud's interface.
 * Uses the same API as the Fundus page in Nextcloud. Plain JS, no build step.
 */
(function () {
	'use strict';
	// shared with the Nextcloud page (1.1.2.21, "one door"): one copy of these helpers, in collect.js
	const { dirOf, fitNow, fitPath, copyNow, makeLive, miniPage, scrollBoxOf, listAnchor, listRestore } = window.FundusUtil;

	/*
	 * iOS zooms the whole page when a text field with a small font gets the focus – also inside
	 * MiniMark's frame (the note in the collect dialog) – and leaves it zoomed, wider than the screen.
	 * maximum-scale=1 stops that; iOS still lets the user zoom with two fingers. Only on iOS:
	 * Android would lose the two-finger zoom with it.
	 */
	(function () {
		const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		const vp = iOS && document.querySelector('meta[name="viewport"]');
		if (vp && !/maximum-scale/.test(vp.content)) {
			vp.content += ', maximum-scale=1';
		}
	}());


	const VERSION = '1.3.6.86';

	const body = document.body;
	const D = body.dataset;
	const L10N = (() => {
		try {
			return JSON.parse(D.l10n || '{}');
		} catch (e) {
			return {};
		}
	})();

	document.addEventListener('DOMContentLoaded', () => {
		if (window.FundusSaid) {
			window.FundusSaid.tr = tr;   // "Saved" in green (1.3.2.4)
		}
	});

	/** Translated text with {placeholders}. */
	function tr(key, vars) {
		let s = L10N[key] || key;
		Object.keys(vars || {}).forEach((k) => {
			s = s.split('{' + k + '}').join(vars[k]);
		});
		return s;
	}

	const $ = (id) => document.getElementById(id);
	const fmtN = (n) => Number(n || 0).toLocaleString();

	const FOLDER_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

	const KINDS = [
		['', 'All'], ['pinned', 'Favorites'], ['folder', 'Folders'], ['names', 'File names'], ['unread', 'Not read'], ['ocr', 'OCR'], ['clip', 'Clip'], ['pdf', 'PDF'], ['office', 'Office'],
		['text', 'Text & Markdown'], ['code', 'Code'], ['media', 'Images & videos'], ['audio', 'Music & audio'],
		['mail', 'E-mail'], ['other', 'Other'],
	];
	// What "Reset" and the Fundus sign set the kinds to: "All" (1.3.4.0, Jo). Before that mails (1.1.2.30) and recognised
	// scans (1.1.2.49) were left out – a scan just recognised was then "not found" after a reset. Whoever wants that
	// again sets it in the filter and taps "Save as default" (filterDef below); a default saved earlier stays as it is.
	const TYPE_RESET = '';
	const SORTS = [
		['score', 'Best match', 'best first'], ['date', 'Newest first', 'newest first'],
		['date_asc', 'Oldest first', 'oldest first'], ['name', 'Name A–Z', 'name A–Z'],
		['name_desc', 'Name Z–A', 'name Z–A'],
		// only with the filter "OCR" on: the PDFs recognised last first (1.1.2.81, Jo – the OCR
		// result keeps nearly the original's date, so "newest first" no longer shows them)
		['ocr', 'Recently recognised', 'recently recognised'],
	];
	const TYPE_LABEL = { folder: 'DIR', album: 'ALB', clip: 'CLIP', pdf: 'PDF', office: 'DOC', text: 'TXT', code: 'CODE', image: 'IMG', video: 'VID', audio: 'AUD', mail: 'MAIL', other: '···' };

	const STORE_KEY = 'fundus.app.filters';
	// album/albumName (1.1.0.73): an album opened like a folder – its key for the server, its name for the chip
	// the order a fresh start and "Reset" choose (1.1.2.7, Jo): newest first – "best match" often ranks badly
	const SORT_DEFAULT = 'date';
	/*
	 * What "Reset" brings back (1.1.2.75, Jo): the filter saved as default with "Save as default" (kinds,
	 * folder, order, artist/album/title list, favourites – kept for the user on the server), else the
	 * built-in start: newest first, all kinds.
	 */
	let filterDef = null;
	try {
		filterDef = JSON.parse(document.body.dataset.filterDefault || 'null');
	} catch (e) {
		filterDef = null;
	}
	// saved filters (1.1.2.82, Jo): filter combinations under a name of the user's own, kept on the server
	let presets = [];
	try {
		presets = JSON.parse(document.body.dataset.filterPresets || '[]') || [];
	} catch (e) {
		presets = [];
	}
	function filterStart() {
		const d = filterDef || {};
		return {
			type: d.type !== undefined ? d.type : TYPE_RESET, folder: d.folder || '', from: '', to: '', span: '',
			sort: d.sort || SORT_DEFAULT, afield: d.afield || '', album: '', albumName: '', fav: d.fav || '',
		};
	}
	const f = { q: '', type: '', folder: '', from: '', to: '', span: '', sort: SORT_DEFAULT, afield: '', album: '', albumName: '', fav: '' };
	// two columns (1.1.2.32, Jo): on, list put aside, list on the right, the list's share of the width
	const split = { on: false, max: false, right: false, frac: 0.4, px: 0, keys: 'list', edge: false };   // px: the list's width (1.1.2.55), 0 = 40 % of the window
	let hist = null;   // search history (js/history.js)
	const mmPosWait = new Map();   // getPos questions to MiniMark waiting for their answer
	let swipeBack = null;   // swipe back out of the viewer (js/swipe.js)
	let listCtl = null;     // the list loading on by itself (js/collect.js FundusList)
	let collect = null;   // collect dialog (js/collect.js)
	let props = null;     // properties panel of a Markdown file in the viewer (js/props.js)
	let fromBrowser = false;   // opened by the bookmarklet (?collect=1)
	let backAfter = '';   // opened by the iPhone shortcut in the article's tab: where to go back to (&back=)
	const st = { hitList: [], base: 0, startAt: 0, offset: 0, limit: 30, total: 0, partOf: 0, end: {}, sig0: 0, holdAt: null, marks: [], counts: null, seq: 0, token: '', retries: 0, retryTimer: null, failed: false };

	// ------------------------------------------------------------ helpers

	/*
	 * Security token for API calls. Only ONE request for it at a time, and every API call waits
	 * for it: when the app starts after iOS closed it, Nextcloud signs the user in again from the
	 * "stay signed in" cookie – and that cookie is renewed on use. Several requests at once all
	 * tried to use the same cookie, only the first succeeded, the others looked signed out and
	 * the app asked for the sign-in on every start.
	 */
	let csrfPending = null;
	async function csrf(fresh) {
		if (st.token && !fresh) {
			return st.token;
		}
		if (!csrfPending) {
			csrfPending = (async () => {
				const r = await fetch(D.root + '/index.php/csrftoken', { credentials: 'same-origin', cache: 'no-store' });
				if (r.ok) {
					st.token = (await r.json()).token || '';
				}
				return st.token;
			})().finally(() => {
				csrfPending = null;
			});
		}
		return csrfPending;
	}

	/** Start screen with spinner (in the page itself): away once there is something to see. */
	function bootDone() {
		const b = $('fa-boot');
		if (b) {
			b.classList.add('fa-boot-gone');
		}
	}

	/** Spinner back on, e.g. while the new version loads. */
	function bootShow(text) {
		const b = $('fa-boot');
		if (b) {
			$('fa-boot-text').textContent = text;
			b.style.animation = 'none';
			b.classList.remove('fa-boot-gone');
		}
	}

	class SignedOut extends Error {}

	/**
	 * Signed out for the server, but the browser may still hold the "stay signed in" cookie: a
	 * hidden frame opens the sign-in page, which signs in again from it and ends at a tiny page.
	 * Then the request is tried once more; only if that fails too, the sign-in screen shows.
	 * At most once a minute.
	 */
	let reloginAt = 0;
	let reloginPending = null;
	function silentSignIn() {
		if (reloginPending) {
			return reloginPending;   // several requests at once: one sign-in for all
		}
		if (!D.relogin || Date.now() - reloginAt < 60000) {
			return Promise.resolve(false);
		}
		reloginAt = Date.now();
		reloginPending = new Promise((resolve) => {
			const fr = document.createElement('iframe');
			fr.hidden = true;
			fr.setAttribute('aria-hidden', 'true');
			const end = (ok) => {
				clearTimeout(t);
				fr.remove();
				resolve(ok);
			};
			const t = setTimeout(() => end(false), 15000);
			fr.addEventListener('load', () => end(true));
			fr.src = D.relogin;
			document.body.appendChild(fr);
		}).then(async (ok) => {
			st.token = '';
			if (ok) {
				await csrf(true);
			}
			return ok;
		}).finally(() => {
			reloginPending = null;
		});
		return reloginPending;
	}

	/*
	 * Signed out (a refused request): signed in again, then the request once more (retry(); now()
	 * gives its answer). With a device password that one goes first (1.2.3.27, Jo: "the simpler the
	 * better" – after a pause every request of the start tried the cookie sign-in, failed, and only then
	 * the device password signed in); the cookie sign-in only without one, or when it fails.
	 */
	async function signInAgain(retry, now) {
		const bad = () => now().status === 401 || now().status === 403;
		if (deviceGet() && await deviceSignIn()) {
			await retry();
			if (!bad()) {
				return;
			}
		}
		if (await silentSignIn()) {
			await retry();
			authLog('cookie sign-in ' + (now().ok ? 'ok' : 'failed (HTTP ' + now().status + ')'));
		}
	}

	/*
	 * Sign-in log (diagnosis, Jo 01.12.2026: the iPad signed out overnight, the iPhone not): what the
	 * server refused and how signing in again went – kept on this device (last 40), shown in the
	 * account sheet while the measuring aid is on (five taps on the version line).
	 */
	const AUTHLOG = 'fundus.authlog';
	function authLog(ev) {
		try {
			const d = new Date();
			const p2 = (n) => String(n).padStart(2, '0');
			const t = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
			const l = JSON.parse(localStorage.getItem(AUTHLOG) || '[]');
			l.push(t + '  ' + ev);
			localStorage.setItem(AUTHLOG, JSON.stringify(l.slice(-60)));
		} catch (e) {
			// private mode: no log
		}
	}
	/*
	 * The sign-in log (five taps on the version line): a window of its own over the settings, like the
	 * size log – Share and Close; closed, it stays closed (1.2.3.17, Jo: it hung at the bottom of the
	 * settings and was there again at every opening until five more taps).
	 */
	function authLogShow() {
		let l = [];
		try {
			l = JSON.parse(localStorage.getItem(AUTHLOG) || '[]');
		} catch (e) {
			l = [];
		}
		const text = 'Fundus ' + VERSION + ' · ' + (navigator.userAgent || '') + '\n' + location.hostname + ' · ' + (D.uid || '–') + '\n\n'
			+ 'device password: ' + (deviceGet() ? 'yes' : 'no') + '\n' + (l.length ? l.slice().reverse().join('\n') : '–');
		askOpen({
			title: tr('Sign-in log'),
			text,
			go: tr('Share'),
			keep: tr('Close'),
			log: true,
			onGo: () => shareLog(tr('Sign-in log'), text),
		});
	}

	/*
	 * Device password (Jo 01.12.2026): Nextcloud's "stay signed in" cookie is replaced on every use;
	 * when iPadOS ends the app in that very moment, the new one never arrives and the old one is gone –
	 * signed out. So the app keeps its own app password, as Nextcloud's apps do: made once while signed
	 * in (Nextcloud: Personal settings › Security lists it as a device and can revoke it), kept on this
	 * device only, never sent anywhere but to this Nextcloud. Signed out, the app signs in with it
	 * (a new browser session, the rest – MiniMark, files – works as before). Refused (revoked): forgotten.
	 * Signing out in the app deletes it here and on the server.
	 */
	const DEVICE = 'fundus.device';
	/*
	 * Whose device password it is (1.2.3.15, Jo – it was dangerous): the device password is kept for the
	 * server's address, not for a person. Signed out, Fundus used to sign in with whatever was kept –
	 * on Jo's iPhone that was another account's, left from an earlier sign-in in that Safari, and his
	 * clips went into that account without a word. Now it signs in only as the account that was last
	 * signed in in this browser (LASTUID); a device password of anybody else is revoked on the server
	 * and forgotten here, and the sign-in page shows.
	 */
	const LASTUID = 'fundus.lastuid';
	function lastUid() {
		try {
			return localStorage.getItem(LASTUID) || '';
		} catch (e) {
			return '';
		}
	}
	function deviceStored() {
		try {
			const d = JSON.parse(localStorage.getItem(DEVICE) || 'null');
			return d && d.pass && d.login ? d : null;
		} catch (e) {
			return null;
		}
	}
	function deviceGet() {
		const d = deviceStored();
		if (!d) {
			return null;
		}
		if (D.uid) {
			return d.uid === D.uid ? d : null;
		}
		const last = lastUid();
		if (last && d.uid !== last) {
			deviceDrop(d);   // another account's: not used, revoked
			return null;
		}
		return d;
	}
	/** A device password that is not this browser's account's any more: revoked on the server, forgotten here. */
	function deviceDrop(d) {
		authLog('device password of another account (' + d.uid + ') revoked and forgotten');
		deviceForget();
		fetch(D.root + '/ocs/v2.php/core/apppassword?format=json', {
			method: 'DELETE',
			credentials: 'omit',
			cache: 'no-store',
			headers: { Authorization: basic(d), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
		}).catch(() => {});
	}
	function deviceForget() {
		try {
			localStorage.removeItem(DEVICE);
		} catch (e) {
			// nothing kept
		}
	}
	const basic = (d) => 'Basic ' + btoa(unescape(encodeURIComponent(d.login + ':' + d.pass)));

	/** Signed in: make the device password once (Nextcloud's own endpoint for app passwords). */
	function deviceEnsure() {
		if (!D.uid || deviceGet() || deviceEnsure.busy) {
			return deviceEnsure.p || Promise.resolve();
		}
		deviceEnsure.busy = true;
		deviceEnsure.p = deviceMake();
		return deviceEnsure.p;
	}
	async function deviceMake() {
		try {
			const r = await fetch(D.root + '/ocs/v2.php/core/getapppassword?format=json', {
				credentials: 'same-origin',
				cache: 'no-store',
				headers: { 'OCS-APIREQUEST': 'true', Accept: 'application/json', requesttoken: await csrf() },
			});
			if (!r.ok) {
				authLog('device password not given (HTTP ' + r.status + ')');
				return;
			}
			const j = await r.json();
			const pass = j && j.ocs && j.ocs.data && j.ocs.data.apppassword;
			if (pass) {
				localStorage.setItem(DEVICE, JSON.stringify({ uid: D.uid, login: D.loginName || D.uid, pass, at: Date.now() }));
				authLog('device password made');
			}
		} catch (e) {
			// next start
		} finally {
			deviceEnsure.busy = false;
		}
	}

	/** Signed out: sign in with the device password (one try for all requests at once). */
	let devicePending = null;
	let deviceNoNet = false;   // the last device sign-in failed for the network, not for the password (1.1.5.3)
	function deviceSignIn() {
		const d = deviceGet();
		if (!d) {
			return Promise.resolve(false);
		}
		if (!devicePending) {
			devicePending = (async () => {
				let r;
				try {
					r = await fetch(D.root + '/ocs/v2.php/cloud/user?format=json', {
						credentials: 'same-origin',
						cache: 'no-store',
						headers: { Authorization: basic(d), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
					});
				} catch (e) {
					authLog('device sign-in: no network');
					deviceNoNet = true;
					return false;
				}
				deviceNoNet = false;
				if (r.status === 401) {
					authLog('device sign-in refused (HTTP 401) – device password revoked, forgotten');
					deviceForget();
					return false;
				}
				if (!r.ok) {
					authLog('device sign-in failed (HTTP ' + r.status + ')');
					deviceNoNet = r.status >= 500;   // server not ready (waking up, updating): worth another try
					return false;
				}
				st.token = '';
				await csrf(true);
				authLog('device sign-in ok');
				return true;
			})().finally(() => {
				devicePending = null;
			});
		}
		return devicePending;
	}

	/** Before the last try after a 401/412: a moment for a sign-in renewal elsewhere to finish. */
	function authPause() {
		return new Promise((r) => setTimeout(r, 1200));
	}

	/** The server is busy for a moment (update, maintenance, no network): try again shortly. */
	class Busy extends Error {}

	/*
	 * timing (optional): filled with where the time went – waiting for the sign-in (security token,
	 * repeated tries, silent sign-in), the server's own work, the rest (network, transfer).
	 */
	/*
	 * Whether the server has taken a request of this page yet (1.2.4.41, Jo: a sign-in dialog of the
	 * browser at every start). A page from the app's store can come up with its sign-in gone; what it
	 * then loads straight from the files (the song or picture opened last) is refused with the server's
	 * own sign-in request, and the browser shows its dialog. So such loads wait for the first answer.
	 */
	let sessionOk = false;
	const sessionWait = [];
	function sessionSeen() {
		if (!sessionOk) {
			sessionOk = true;
			authLog('first answer: signed in');
			sessionWait.splice(0).forEach((f) => f());
		}
	}
	/** Runs f now when the server has answered this page once, else after its first answer. */
	function whenSignedIn(f) {
		if (sessionOk) {
			f();
		} else {
			sessionWait.push(f);
		}
	}

	async function api(path, signal, timing) {
		let res;
		const tm = Object.assign(timing || {}, { start: performance.now(), auth: 0, statuses: [], relogin: 0, server: -1, end: 0 });
		for (let i = 0; i < 3; i++) {
			if (i === 2) {
				const p0 = performance.now();
				await authPause();
				tm.auth += performance.now() - p0;
			}
			const c0 = performance.now();
			const token = await csrf(i > 0);
			tm.auth += performance.now() - c0;
			const f0 = performance.now();
			try {
				res = await fetch(D.api + path, {
					credentials: 'same-origin',
					cache: 'no-store',
					signal,
					headers: { requesttoken: token, 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
				});
			} catch (e) {
				if (signal && signal.aborted) {
					throw e;   // replaced by a newer search
				}
				throw new Busy('network');
			}
			tm.statuses.push(res.status);
			if (res.status === 401 || res.status === 412) {
				tm.auth += performance.now() - f0;   // a refused try is sign-in time, too
			}
			// 412: the security token went stale (e.g. after a server update); 401: the sign-in was
			// just being renewed by another request – in both cases: new token, try again; the third
			// time after a short pause (the browser tab of the bookmarklet and this window share the
			// "stay signed in" cookie; while one renews it, the other briefly looks signed out).
			if (res.status !== 412 && res.status !== 401) {
				break;
			}
		}
		const r0 = performance.now();
		const refused = res.status === 401 || res.status === 403;
		if (refused) {
			authLog('refused (HTTP ' + res.status + ') ' + path.split('?')[0]);
		}
		const again = async () => {
			try {
				res = await fetch(D.api + path, {
					credentials: 'same-origin',
					cache: 'no-store',
					headers: { requesttoken: await csrf(), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
				});
			} catch (e) {
				throw new Busy('network');
			}
		};
		if (refused) {
			await signInAgain(again, () => res);
		}
		tm.relogin = performance.now() - r0;
		if (res.status === 401 || res.status === 403) {
			throw new SignedOut();
		}
		if (res.status === 503 || res.status === 502 || res.status === 504 || res.status === 412) {
			throw new Busy('HTTP ' + res.status);
		}
		if (res.ok) {
			sessionSeen();
		}
		if (!res.ok) {
			throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
		}
		checkVersion(res.headers.get('X-Fundus-Version'));
		// Server-Timing: "search;dur=5180, words;dur=40, …, n_cand;desc="5000"" – the server's steps and counts
		tm.steps = {};
		(res.headers.get('Server-Timing') || '').split(',').forEach((part) => {
			const m = /^\s*([\w-]+)\s*;\s*(?:dur=([\d.]+)|desc="?([^"]*)"?)/.exec(part);
			if (m) {
				tm.steps[m[1]] = Number(m[2] !== undefined ? m[2] : m[3]);
			}
		});
		tm.server = tm.steps.search !== undefined ? tm.steps.search : -1;
		let data;
		try {
			data = await res.json();
		} catch (e) {
			throw new Busy('no JSON');   // e.g. Nextcloud's maintenance page
		}
		tm.end = performance.now();
		return data;
	}

	/**
	 * "Not read" (1.2.4.46, Jo): a mail being read can no longer be swiped – not deleted, not moved to
	 * spam – until it has left the list. Opening marks it read on the mail server; a delete on top of
	 * that reported success while the mail stayed in its folder.
	 */
	function readHold(id, on) {
		const li = rowOf(st.hitList.find((x) => Number(x.fileId) === Number(id)));
		if (li) {
			li.classList.toggle('fx-swipe-held', on);
		}
	}

	/** One mail, fetched by the server from the mail server (1.1.1.120); the server's error text on failure. */
	async function mailFetch(id) {
		if (unreadMails()) {
			readHold(id, true);   // from the moment it opens
		}
		const once = async (fresh) => {
			try {
				return await fetch(D.api + '/api/mail/message?id=' + id, {
					credentials: 'same-origin', cache: 'no-store',
					headers: { requesttoken: await csrf(fresh), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
				});
			} catch (e) {
				return null;   // no network (yet)
			}
		};
		let res = await once(false);
		// refused or no answer (1.1.8.32, Jo: at the start on Ubuntu the mail shown last never loaded): the
		// sign-in renewed the way every other request does it (api()), then once more
		if (!res || res.status === 401 || res.status === 403 || res.status === 412) {
			try {
				await api('/api/changed');
			} catch (e) {
				// signed out for good or offline: the try below says so
			}
			res = await once(true);
		}
		if (!res) {
			readHold(id, false);
			throw new Error('network');
		}
		const d = await res.json().catch(() => ({}));
		if (!res.ok) {
			readHold(id, false);   // not opened, not marked read: it may be swiped again
			throw new Error(d.error || ('HTTP ' + res.status));
		}
		if (window.FundusMail && window.FundusMail.read) {
			window.FundusMail.read(id, st.hitList);   // opened = read on the server: its dot goes (1.1.2.80)
		}
		if (unreadMails()) {
			readOut.add(Number(id));   // leaves the list of unread mails once it is no longer shown
			// till then its card turns grey (1.1.8.25, Jo)
			const li = rowOf(st.hitList.find((x) => Number(x.fileId) === Number(id)));
			if (li) {
				li.classList.add('fa-readout');
			}
		}
		return d;
	}

	/*
	 * "Not read" with "E-mail" (1.1.8.23): the unread mails. One read here leaves that list (1.1.8.24,
	 * Jo) – not while it is shown, but as soon as another entry opens or the viewer closes.
	 */
	const readOut = new Set();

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

	/** Regex for the searched words (and longer forms, phrases across spaces); null if none. */
	function markRegex(marks) {
		return window.FundusMarks.regex(marks);   // the rules shared with the desktop page (js/collect.js)
	}

	/**
	 * Marks the searched words (and longer forms) without innerHTML – same rules as the desktop
	 * page. Returns the <mark> elements (the text viewer jumps between them).
	 */
	/**
	 * A mail with attachments (1.1.2.14): a framed paper clip at the end of its line in the list – the
	 * same frame and place as "OCR" of a recognised PDF (1.1.2.14, Jo).
	 */
	function mailClip(meta, h) {
		if (h.mail && h.mail.att && window.FundusMail && window.FundusMail.icon) {
			if (meta.textContent !== '') {
				meta.appendChild(document.createTextNode(' · '));
			}
			const o = document.createElement('span');
			o.className = 'fx-ocr fx-att';
			o.title = tr('Has attachments');
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge fx-att-badge';
			b.setAttribute('role', 'img');
			b.setAttribute('aria-label', o.title);
			b.appendChild(window.FundusMail.icon('clip', 12));
			o.appendChild(b);
			meta.appendChild(o);
		}
	}

	function highlightInto(node, text, marks) {
		return window.FundusMarks.into(node, text, marks || st.marks);
	}

	// ------------------------------------------------------------ screens

	function showLogin(expired) {
		authLog('sign-in screen' + (expired ? ' (expired)' : ''));
		bootDone();
		$('fa-main').hidden = true;
		$('fa-viewer').hidden = true;
		$('fa-filter').hidden = true;
		$('fa-acct').hidden = true;
		sheetButton('fa-filter', false);
		sheetButton('fa-acct', false);
		$('fa-login-expired').hidden = !expired;
		$('fa-login').hidden = false;
		// the two-column parts (right side, the bar, …) stay away from the sign-in screen (1.1.5.3, Jo)
		document.body.classList.add('fa-signin');
	}

	function signedOut(e) {
		if (e instanceof SignedOut) {
			showLogin(true);
			return true;
		}
		return false;
	}

	// ------------------------------------------------------------- search

	let timer = null;
	function scheduleSearch() {
		clearTimeout(timer);
		timer = setTimeout(() => search(false), 250);
	}

	/** What the list shows, to tell whether a fresh answer differs from it (not the server's timings). */
	const listSig = (d) => JSON.stringify([d.total, !!d.more, d.typeCounts || null, d.hits]);

	/**
	 * quiet: a refresh because something changed somewhere on the server (any file, any user,
	 * the indexer). Asked without any busy sign; the list is only rebuilt when what it shows
	 * really changed – otherwise nothing on screen moves (iPhone: the list flickered several times
	 * on return from a clip, 1.0.4.3).
	 */
	/*
	 * After collecting (1.1.0.33): the list at once, and – until the new entry is in it – quietly
	 * again after 2, 4, 7, 12 and 20 s. The server reads the new file right after its answer; a
	 * document (PDF, Word) takes a few seconds, and before it seemed as if collecting had failed.
	 * And it is brought into sight (1.3.5.4): a list rebuilt keeps its place on the screen (listAnchor), so a new entry
	 * at its top stood above it, half under the search bar – there, but not to be seen. Test: ui/delete_again.js.
	 */
	let collected = null;
	function collectedShow() {
		const li = collected && Date.now() - collected.t < 60000 ? [...$('fa-results').children].find((x) => x.dataset.path === collected.path) : null;
		if (li) {
			collected = null;
			window.FundusRows.show(li, li === li.parentElement.firstElementChild && !st.base && !st.partOf);
		}
	}
	function afterCollect(r) {
		const path = r && r.path;
		collected = path ? { path, t: Date.now() } : null;
		search(false);
		if (!path) {
			return;
		}
		const delays = [2000, 4000, 7000, 12000, 20000];
		const shown = () => Array.prototype.some.call(document.querySelectorAll('li[data-path]'), (li) => li.dataset.path === path);
		const step = (i) => {
			if (i < delays.length) {
				setTimeout(() => {
					if (!shown()) {
						search(false, true);
						step(i + 1);
					}
				}, delays[i]);
			}
		};
		step(0);
	}

	/*
	 * More rows (below, above) never cancel a new list on its way (1.1.1.8): a jump in the A–Z bar
	 * asks for a new window; a part above the old window asked meanwhile took its place, and the
	 * jump landed in the old window (Jo: "first the U albums, then M").
	 */
	async function search(append, quiet) {
		if (append && st.fresh) {
			return;
		}
		if (!append) {
			readOut.clear();   // a new list from the server: read mails are not in it anyway
		}
		const mine = !append ? (st.fresh = (st.fresh || 0) + 1) : 0;
		try {
			await searchRun(append, quiet);
		} finally {
			if (mine && st.fresh === mine) {
				st.fresh = 0;
			}
		}
	}
	/*
	 * ===== THE RULES OF THE LIST – read before changing anything here =====
	 * Each of them was asked for by Jo and lost at least once in a rebuild. Each has a test that fails without it.
	 *  1. Loading goes on in the background with 20 to 30 entries in hand, more with a slow server; the reader never comes to the end of what
	 *     is loaded and never sees it stop. (AHEAD in js/collect/03-list-helpers.js; test list_ahead.js)
	 *  2. While the list moves, nobody sets its place and no rows are taken out above: in Safari that ends the swing.
	 *     Tidying waits until it rests. (winTrimSoon, winCalm; test list_ahead.js)
	 *  3. The known entry is the cursor. Never count places: after deleting, or a change on the server, a counted
	 *     place is wrong and entries are missing. (cursorOf, listAsk; test list_cursor.js)
	 *  4. No end after the first 2 000 entries. (parameter near, st.partOf; tests list_follow.js, nc_list_far.js)
	 *  5. The rows in sight stay where they are on the screen, whatever is loaded, dropped or refreshed.
	 *     (winAnchor/winKeep, hold in searchRun; tests list_ahead.js, no_jumps.js)
	 *  6. An entry never stands behind what stays over the list. (window.FundusRows; test list_edge.js)
	 *  7. The open document keeps its page arrows and finds its card in any list that holds it, loaded or not.
	 *     (listHolds, listGo; tests list_cursor.js, list_follow.js)
	 *
	 *  8. Loading on never holds the list up: a part goes in a few rows at a time, and the cards' pictures leave the server room
	 *     for the list's question. (BITE in searchRun, window.FundusPics; test list_smooth.js)
	 *  9. The end the reader scrolls to comes first; the other end waits until the list rests, and never keeps it back.
	 *     (goes/onward in js/collect/03-list-helpers.js, winCalm; test list_onward.js)
	 *
	 * 10. A refresh in the background goes in where the reader is WHEN IT COMES, not where he was when it was asked for, and only with
	 *     the list at rest. (quietPlace; test select_loading.js. 1.3.5.20, Jo: "selecting cards, the list sometimes scrolls away when
	 *     I get to the end and it loads". A tap makes Fundus ask whether something changed (QUIET_POLL); with a change the answer took
	 *     seconds on his server, he had scrolled on meanwhile and was taken back.)
	 *
	 * Tried and dropped – do not go back to it:
	 *  - Counting places (offset + rows loaded) for the next part: wrong after every deletion, 1 of 100 entries and more
	 *    never showed (up to 1.3.3.12).
	 *  - Asking twice, first where the cursor stands and then for what follows (nearShift, 1.3.3.11/12): slower, and what
	 *    changed on the server between the two answers was lost.
	 *  - Taking rows out right after a part has come in: fine in Chrome, stops the swing in Safari (1.3.3.13).
	 *  - Measuring the look-ahead in screens: became 5 entries when the cards grew taller.
	 *  - A fixed stock of 30: not enough on Jo's server, which takes seconds (his video of 25.12.2026).
	 *  - Testing with short lists only: the first "back to the card" (1.3.3.10) did nothing in Jo's list of many thousand
	 *    entries. New things here are tried with thousands of entries and in a real Nextcloud.
	 * How Jo uses it: two columns on the Mac in Safari, a photo or PDF open for a long time while searching, clearing the
	 * search and scrolling on; on the iPhone quick swipes through long lists. Both must stay smooth.
	 *
	 * All of it holds for one column, two columns and the list put aside – and everyone who needs an entry of the list
	 * (viewer, keys, deleting, music) comes through listPart, listGo, rowOf and listDrop, never by an index of the rows.
	 */
	/*
	 * More of the list, below (dir > 0) or above what is loaded – the one door for the list itself, the
	 * viewer turning pages and ↑/↓ (1.3.3.3). Whoever asks while a part is on its way waits for that one.
	 *
	 * The last (or first) entry loaded is the cursor: the server gives what stands behind (or in front of) it
	 * (1.3.3.13, Jo). Nobody counts places any more: after deleting, or a mail read, the count was wrong and entries
	 * were missing. st.base and st.offset only number the rows shown ("3 of 17").
	 */
	function partLeft(dir) {
		return st.shownKey === lastKey() && !st.end[dir];
	}
	function listPart(dir) {
		if (!listPart.run) {
			listPart.run = search(dir > 0 ? true : 'top').finally(() => {
				listPart.run = null;
			});
		}
		return listPart.run;
	}
	/**
	 * How many entries a part below brings. Finding the place costs the server far more than some entries more or less,
	 * so a slow one is asked seldom and for many (1.3.3.14): on Jo's server 30 at a time took up to 3.5 s each.
	 */
	const BITE = 4;   // rows put in between two pictures of the screen
	/** The screen's next picture – or a moment, where none is drawn (another tab in front). */
	const nextPicture = () => new Promise((ok) => {
		const t = setTimeout(ok, 100);
		requestAnimationFrame(() => {
			clearTimeout(t);
			ok();
		});
	});
	const partSize = () => ((st.partMs || 0) > 700 ? 100 : 60);
	/** An entry as the cursor: { how: key } and its number, by which the server finds it in any depth. how: after, before, at. */
	function cursorOf(how, h) {
		return h ? { [how]: entryKey(h), near: h.type !== 'album' && h.fileId ? String(h.fileId) : '' } : {};
	}
	/** A list's question (qs) asked for a part of it: o as in cursorOf, or offset; limit; lead: entries before "at". */
	async function listAsk(qs, o, signal, tm) {
		const p = new URLSearchParams(qs);
		['at', 'after', 'before', 'near', 'lead'].forEach((k) => p.delete(k));
		p.set('offset', '0');
		Object.keys(o).forEach((k) => p.set(k, String(o[k])));
		let d;
		window.FundusPics.hold(true);   // the cards' pictures step back meanwhile (1.3.3.21)
		try {
			d = await api('/api/search?' + p.toString(), signal, tm);
		} finally {
			window.FundusPics.hold(false);
		}
		d.hits = d.hits || [];
		if (d.rest === undefined) {
			d.rest = d.offset + d.hits.length < d.total;
		}
		return d;
	}
	/** The row of an entry, the entry of a row – never by counting: a row deleted a moment ago still folds up. */
	function rowOf(h) {
		return h ? [...$('fa-results').children].find((li) => li.fxHit && entryIs(li.fxHit, h)) || null : null;
	}
	/** An entry leaves the list (deleted, a mail read in "not read"). */
	function listDrop(h) {
		const i = st.hitList.findIndex((x) => entryIs(x, h));
		if (i < 0) {
			return;
		}
		st.hitList.splice(i, 1);
		st.offset--;
		st.sig = '';   // no longer what the server said last: the next refresh compares nothing
		st.total = Math.max(0, st.total - 1);
		renderChips();   // the count above the list
		pickLeave([h]);
	}
	/**
	 * The list brought to an entry not loaded, in one question (1.3.3.13): the part around it takes the place of what is
	 * loaded. Not in this list: nothing changes. dy: its distance from the top.
	 */
	async function listGo(h, dy) {
		if (listPart.run) {
			await listPart.run;   // one after the other: that part may already hold it
		}
		const seq = st.seq;
		const key = lastKey();
		if (st.shownKey !== key || !h || !(h.fileId > 0)) {
			return false;
		}
		const d = await listAsk(st.lastQs, { ...cursorOf('at', h), limit: 80 });
		if (seq !== st.seq || key !== lastKey()) {
			return false;
		}
		listGo.known = { ask: listAskKey(h), yes: !!d.cursor };
		if (!d.cursor || !d.hits.some((x) => entryIs(x, h))) {
			return false;
		}
		st.seq++;   // a part of the old window still on its way is not wanted any more
		d.typeCounts = d.typeCounts || st.counts;   // a part of the same list: its numbers per kind are still those
		showResults(d, false);
		scrollRow(rowOf(h), dy);
		return true;
	}
	const listAskKey = (h) => st.shownKey + '|' + st.sig0 + '|' + entryKey(h);
	/** Does the list hold this entry, though it is not loaded? undefined: not known yet – asked, then the viewer's arrows are drawn. */
	function listHolds(h) {
		if (st.shownKey !== lastKey() || (st.end[1] && st.end[-1]) || !(h.fileId > 0)) {
			return false;
		}
		const ask = listAskKey(h);
		if (listGo.known && listGo.known.ask === ask) {
			return listGo.known.yes;
		}
		clearTimeout(listHolds.t);
		listHolds.t = setTimeout(async () => {
			if (ask !== listAskKey(h) || st.fresh || viewer.hit !== h) {
				return;
			}
			try {
				const d = await listAsk(st.lastQs, { ...cursorOf('at', h), lead: 0, limit: 1 });
				if (ask === listAskKey(h)) {
					listGo.known = { ask, yes: !!d.cursor };
					imgNavFresh();
				}
			} catch (e) {
				// no answer: asked again with the next list
			}
		}, 350);
		return undefined;
	}
	/** An entry of the list by what it is: an album or a file (1.1.1.11). */
	function entryKey(h) {
		return h.type === 'album' && h.album ? 'a:' + h.album.key : 'f:' + h.fileId;
	}
	/**
	 * A quiet refresh has its answer: waits until the list rests, then says which row keeps its place (rule 10).
	 * → { h, dy }; null: from the start of the list, nothing to keep; false: the answer does not fit any more – asked anew later.
	 */
	async function quietPlace(data, seq) {
		let waited = false;
		while (!winRest() && $('fa-results').offsetParent !== null) {
			waited = true;
			await new Promise((ok) => setTimeout(ok, 60));
			if (seq !== st.seq) {
				return false;
			}
		}
		const a = winAnchor($('fa-results'));
		if (!a || !a.li.fxHit || (listY() <= 2 && st.end[-1])) {
			return null;
		}
		const i = data.hits.findIndex((h) => entryIs(h, a.li.fxHit));
		if (waited && (i < 0 || (data.rest && i > data.hits.length - 20))) {
			return false;   // he has scrolled out of the part that was asked for
		}
		return { h: a.li.fxHit, dy: a.top - window.FundusRows.top() };
	}
	/** The change is not shown yet: once more as soon as the list rests and nothing is loading. */
	function refreshAtRest() {
		changes.pending = true;
		clearTimeout(refreshAtRest.t);
		refreshAtRest.t = setTimeout(() => (winRest() && !st.searching && !listPart.run ? refreshIfPending() : refreshAtRest()), 300);
	}
	/*
	 * LISTS SEEN BEFORE (1.3.6.42, Jo: going to and fro between two binders the list came anew each time, and slowly). The first part of every list is kept
	 * for as long as the app is open: asked for once more, it is there at once, and what changed is brought up to date quietly – the one way for all changes
	 * (searchRun, quiet). What lies one step ahead in the filing is fetched before anybody goes there (listAhead).
	 *  - Only first parts, with the very question as the key (lastKey). Never shown in place of a list that is to open at a certain entry (holdAt, the A–Z bar).
	 *  - Thrown away when the filing changes and when the private area is locked or unlocked: nothing private may be seen again (NOTHING PRIVATE STAYS IN SIGHT).
	 * Test: tests/ui/ablage_kept.js
	 */
	const seen = new Map();
	const SEEN = 100;
	function seenKeep(key, data) {
		seen.delete(key);
		seen.set(key, data);
		if (seen.size > SEEN) {
			seen.delete(seen.keys().next().value);
		}
	}
	const seenForget = () => {
		seen.clear();
		seenForget.n = (seenForget.n || 0) + 1;   // an answer still on its way is not kept either
	};
	/** The list a step into the filing would show, fetched behind the reader's back. */
	async function listAhead(params) {
		const key = lastKey(params);
		const n = seenForget.n;
		if (f.q !== '' || album() || seen.has(key) || document.hidden) {
			return;
		}
		const d = await listAsk(listQs(params), { offset: 0, limit: st.limit });
		if (n === seenForget.n && !d.filingPending && !seen.has(key)) {
			seenKeep(key, d);
		}
	}
	/** The question of a list as the filters stand, without a place in it. */
	function listQs(params) {
		const qs = new URLSearchParams({
			q: f.q, type: f.type, folder: f.folder, tag: '', from: spanRange().from, to: spanRange().to, sort: sortNow(), afield: afield(), album: album(), fav: favMode(),
			// No search term in a folder: show what is in it (like a file browser), not its whole tree.
			children: f.q === '' && f.folder !== '' ? '1' : '',
		});
		// the node of the browsing view (1.2.7.12): its documents, or searched in it
		Object.keys(params).forEach((k) => qs.set(k, params[k]));
		return qs;
	}
	async function searchRun(append, quiet) {
		if (quiet && (append || st.searching)) {
			return;   // a search of the reader's own is running: its answer is fresh anyway
		}
		const before = !append && !quiet && !st.holdAt && !st.startAt && !(f.q === '' && st.shownQ && afield()) && st.shownKey !== lastKey() ? seen.get(lastKey()) : null;
		if (before) {
			st.seq++;   // the answer to the list before this one is not wanted any more
			if (st.ctrl) {
				st.ctrl.abort();
			}
			setSearching(false);
			if (st.abl) {
				st.abl.found(before);
			}
			st.lastQs = listQs(abl() ? abl().params(f.q) : {}).toString();
			showResults(before, false);
			st.shownQ = f.q;
			quiet = true;
		}
		const forgot = seenForget.n;
		const mine = st.shownKey === lastKey();   // more of, or again, the list on screen
		const top = append === 'top';
		const live = st.hitList.filter((x) => !isDeleted(x));
		// what is asked for, and the row that stays where it is on the screen
		let ask = { offset: st.startAt, limit: st.limit };
		let hold = null;
		if (append) {
			// the entry at the edge of what is loaded is the cursor (its place only for a server that lost it)
			const e = live[top ? 0 : live.length - 1];
			ask = { ...cursorOf(top ? 'before' : 'after', e), offset: top ? Math.max(0, st.base - WIN_PART) : Math.max(0, st.offset), limit: top ? (st.base > 0 ? Math.min(WIN_PART, st.base) : WIN_PART) : partSize() };
		} else {
			st.startAt = 0;
			const a = winAnchor($('fa-results'));
			const seenHit = a && a.li.fxHit ? a.li.fxHit : null;
			const dy = a ? a.top - window.FundusRows.top() : 0;
			if (quiet && mine && live.length) {
				/*
				 * A quiet refresh (a change on the server, a switch saved, Back) asks for what is shown – the same
				 * window, as many rows as are loaded (up to 100) – so the list stays where it is (1.1.1.54, Jo: it
				 * jumped to the top when more than the first part was loaded). The one way for all.
				 */
				const n = Math.min(100, Math.max(st.limit, live.length));
				if (!st.end[-1] || live.length > 100) {
					const from = live.length <= 100 ? 0 : Math.max(0, live.findIndex((x) => seenHit && entryIs(x, seenHit)) - 30);
					ask = { ...cursorOf('at', live[from]), lead: 0, offset: Math.max(0, st.base + from), limit: n };
				} else {
					ask = { offset: 0, limit: n };   // from the start: what is new shows at the top
				}
				hold = seenHit && (listY() > 2 || !st.end[-1]) ? { h: seenHit, dy } : null;
			} else if (st.holdAt) {
				hold = st.holdAt;   // back at the place it was left (winTo)
				ask = { ...cursorOf('at', hold.h), offset: Math.max(0, (hold.idx || 0) - 20), limit: 80 };
			} else if (!quiet && f.q === '' && st.shownQ && afield() && !album() && !mine && !ask.offset && seenHit) {
				// the search field emptied in a list with the A–Z bar (1.1.1.11, Jo): the full list comes back at
				// the entry that is at the top now, not at its beginning
				hold = { h: seenHit, dy };
				ask = { ...cursorOf('at', seenHit), offset: 0, limit: 80 };
			}
			st.holdAt = null;
		}
		const seq = ++st.seq;
		// A newer search replaces the one still running (nothing queues up behind slow answers).
		if (!append && st.ctrl) {
			st.ctrl.abort();
		}
		const ctrl = st.ctrl = (window.AbortController ? new AbortController() : null);
		if (!quiet) {
			setSearching(true, append);
			if (!append) {
				renderChips();   // the chosen filters show at once, not only when the answer is there
			}
		}
		const qs = listQs(abl() ? abl().params(f.q) : {});
		if (!append && st.abl) {
			st.abl.redraw();   // with a search term its cards carry the matches: they come with the answer
			if (f.q !== '' && st.abl.active()) {
				qs.set('places', '1');   // how many of them lie in each binder or tab (1.3.6.22)
			}
		}
		if (!append) {
			st.lastQs = qs.toString();   // the list's question, without a place in it: every part of it is asked with this (listAsk)
		}
		let data;
		const tm = {};
		const t0 = performance.now();
		try {
			data = await listAsk(qs, ask, ctrl ? ctrl.signal : undefined, tm);
			// the cursor is gone on the server (just deleted): the entry before it, else its place
			for (const back of append ? [1, 2, 5, 20] : []) {
				const e = data.cursor === false && seq === st.seq ? live.filter((x) => !isDeleted(x)).slice(top ? 0 : -back)[top ? back : 0] : null;
				if (!e) {
					break;
				}
				const d = await listAsk(qs, { ...ask, ...cursorOf(top ? 'before' : 'after', e) }, ctrl ? ctrl.signal : undefined, tm);
				data = d.cursor ? d : data;
			}
		} catch (e) {
			if (seq !== st.seq || (ctrl && ctrl.signal.aborted)) {
				return;   // a newer search took over
			}
			setSearching(false);
			if (quiet) {
				return;   // only a look whether something changed: the next change or return asks again
			}
			if (signedOut(e)) {
				return;
			}
			if (e instanceof Busy && st.retries < 12) {
				// Server busy (e.g. being updated): say so and try again by itself.
				st.retries++;
				bootDone();
				if (!append && st.shownKey !== lastKey()) {
					renderEmpty(tr('The server is busy for a moment – trying again …'));
				}
				clearTimeout(st.retryTimer);
				st.retryTimer = setTimeout(() => {
					if (seq === st.seq) {
						search(append);
					}
				}, Math.min(15000, 1000 * 2 ** Math.min(st.retries, 4)));
				return;
			}
			st.failed = true;
			bootDone();
			if (st.shownKey === lastKey()) {
				toast(tr('Search failed. Please try again.'));   // keep what is on screen
			} else {
				renderEmpty(tr('Search failed. Please try again.'));
			}
			return;
		}
		if (!append && st.abl) {
			st.abl.found(data);
		}
		if (!append && st.abl && data.filingPending) {
			st.abl.pending();   // the filing still being worked out: this list again in a moment (1.3.5.5)
		}
		if (!append) {
			placesLater(!!data.placesPending);
		}
		if (!append && st.abl) {
			await st.abl.ready();   // a binder's tabs and its documents together (1.3.2.3)
		}
		if (append) {
			// how long a part takes here and now: rises at once, falls slowly (one quick answer proves nothing)
			const ms = performance.now() - t0;
			st.partMs = Math.max(ms, (st.partMs || 0) * 0.7 + ms * 0.3);
		}
		if (top && !(await winCalm())) {   // rows put in above move the place: not in the middle of a swing (rule 2)
			// not put in at all then – it would keep the part below from coming (1.3.3.22); at rest it is asked for again
			if (seq === st.seq) {
				setSearching(false);
			}
			return;
		}
		if (seq !== st.seq) {
			if (quiet) {
				refreshAtRest();   // a part loaded meanwhile took its turn: the change is still to be shown
			}
			return;   // a newer search is under way
		}
		// what it says of the favourites goes into the store – where it is not older than what is known
		window.FundusFav.learn(data, album());
		st.retries = 0;
		st.failed = false;
		bootDone();
		setSearching(false);
		swAfterSignIn();
		if (!append && !data.offset && !data.partOf) {
			if (forgot === seenForget.n) {
				seenKeep(lastKey(), data);
			}
			lastLists.put(lastKey(), data);
		}
		if (quiet && !append && st.shownKey === lastKey() && st.sig === listSig(withoutDeleted(data))) {
			return;   // the same as on screen: leave it be
		}
		if (quiet && mine && live.length && st.shownKey === lastKey()) {
			const at = await quietPlace(data, seq);
			if (at === false || seq !== st.seq) {
				refreshAtRest();
				return;
			}
			hold = at;
		}
		if (append === true) {
			/*
			 * A part below goes in a few rows at a time, one bite per picture the screen draws (rule 8). All at once, 60 to 100
			 * rows took 40 ms on Jo's Mac – the list stood still for some pictures, the short jerk he saw (25.12.2026). After
			 * every bite the list is complete in itself: its last entry is the cursor, so breaking off leaves no hole.
			 */
			const all = data.hits;
			for (let i = 0; i < all.length || !i; i += BITE) {
				if (i) {
					await nextPicture();
					if (seq !== st.seq) {
						return;   // a newer search is under way: what is in stays right
					}
				}
				const last = i + BITE >= all.length;
				showResults(last && !i ? data : { ...data, hits: all.slice(i, i + BITE), offset: data.offset + i, rest: last ? data.rest : true }, true, false);
			}
		} else {
			showResults(data, append, quiet && mine);
		}
		if (!append) {
			st.shownQ = f.q;
			const li = hold ? rowOf(hold.h) || (hold.idx === undefined ? null : rowOf(st.hitList[hold.idx - st.base])) : null;
			if (li && !(quiet && Math.abs(li.getBoundingClientRect().top - window.FundusRows.top() - hold.dy) < 1.5)) {
				scrollRow(li, hold.dy);
			}
		}
		tm.shown = performance.now();
		st.timing = tm;
	}

	/**
	 * The cards came without their places, because the filing changed and is to be counted (1.3.6.9): the count is asked for and the list again until
	 * they are there. Until then nobody asked in an ordinary search – the cards stayed without, or with the old ones, until the next look.
	 */
	let placesT = 0;
	let placesN = 0;
	function placesLater(wait) {
		clearTimeout(placesT);
		if (!wait || !abl()) {
			placesN = 0;
			return;
		}
		if (placesN > 20) {
			return;   // the server does not get through: the next look asks again
		}
		placesT = setTimeout(async () => {
			placesN++;
			await abl().count();
			search(false, true);
		}, Math.min(15000, 300 + placesN * 1500));
	}

	/** The last search's times, for the hit count (tap): where a slow answer lost its time. */
	function timingText() {
		const t = st.timing;
		if (!t || !t.end) {
			return '';
		}
		const sec = (ms) => (ms / 1000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' s';
		const total = t.shown - t.start;
		const server = Math.max(0, t.server);
		const net = Math.max(0, t.end - t.start - t.auth - t.relogin - server);
		const parts = [
			tr('Sign-in {t}', { t: sec(t.auth + t.relogin) }) + (t.statuses.length > 1 || t.relogin > 1
				? ' (' + tr('tries: {list}', { list: t.statuses.join(', ') }) + (t.relogin > 1 ? ', ' + tr('silent sign-in {t}', { t: sec(t.relogin) }) : '') + ')' : ''),
			t.server >= 0 ? tr('Server {t}', { t: sec(server) }) : '',
			tr('Network {t}', { t: sec(net) }),
			tr('Display {t}', { t: sec(t.shown - t.end) }),
		].filter(Boolean);
		let text = tr('Search {t}', { t: sec(total) }) + ': ' + parts.join(' · ');
		// the server's own steps, when it sent them
		const sp = t.steps || {};
		const mb = (kb) => (kb / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' MB';
		const steps = [
			['list', tr('list {t}', { t: sec(sp.list || 0) })],
			['words', tr('words {t}', { t: sec(sp.words || 0) }) + (sp.n_cand !== undefined ? ' (' + tr('{n} candidates', { n: sp.n_cand }) + ')' : '')],
			['docs', tr('data {t}', { t: sec(sp.docs || 0) })],
			['check', tr('checking {t}', { t: sec(sp.check || 0) }) + (sp.n_shared ? ' (' + tr('{n} shared', { n: sp.n_shared }) + ')' : '')],
			['sort', tr('ranking {t}', { t: sec(sp.sort || 0) }) + (sp.n_lit ? ' (' + tr('{n} texts, {mb}', { n: sp.n_lit, mb: mb(sp.kb_lit || 0) }) + ')' : '')],
			['page', tr('page {t}', { t: sec(sp.page || 0) })],
			['filing', tr('filing {t}', { t: sec(sp.filing || 0) })],
			['texts', tr('texts {t}', { t: sec(sp.texts || 0) }) + (sp.kb_texts !== undefined ? ' (' + mb(sp.kb_texts) + ')' : '')],
			['snippets', tr('snippets {t}', { t: sec(sp.snippets || 0) })],
		].filter(([k]) => sp[k] !== undefined && !(k === 'words' && sp.list !== undefined)).map(([, v]) => v);
		if (steps.length) {
			text += '\n' + tr('Server: {steps}', { steps: steps.join(' · ') });
		}
		// the last clip opened in MiniMark: from the tap to the frame, MiniMark loaded, the file shown
		const c = st.clipTiming;
		if (c && c.ready) {
			text += '\n' + tr('Last clip “{name}”: frame {a} · MiniMark loaded {b} · shown {c} · from the offline store: {store}', {
				name: c.name.length > 30 ? c.name.slice(0, 29) + '…' : c.name,
				a: sec(c.frame - c.t0), b: sec((c.load || c.ready) - c.t0), c: sec(c.ready - c.t0),
				store: tr(c.store === 'yes' ? 'yes' : c.store === 'no' ? 'no' : 'unknown'),
			});
			if (c.fileMs !== undefined) {
				text += ' · ' + tr('file {mb} read in {t}', { mb: mb(c.fileKb), t: sec(c.fileMs) });
			}
			// to find out why a clip loads slowly: the MiniMark in the frame, its offline helper, the progress reports
			text += '\n' + tr('MiniMark {mm} · helper {sw} · progress reports {n} (size {size})', {
				mm: c.mm || '?', sw: c.sw || '?', n: String(c.reports), size: c.total < 0 ? '–' : c.total > 0 ? mb(c.total / 1024) : tr('unknown'),
			});
		}
		return text;
	}

	/**
	 * While the server works: spinner in the count line – the app visibly lives. The list is dimmed
	 * only when the answer takes longer than 1 s: dimmed and back with every letter typed made the
	 * list flicker (1.1.0.8, Jo).
	 */
	function setSearching(on, append) {
		st.searching = on;
		clearTimeout(setSearching.t);
		if (on && !append) {   // more rows at the end: the rows shown stay as they are (1.1.1.5)
			setSearching.t = setTimeout(() => $('fa-results').classList.toggle('fa-searching', st.searching), 1000);
		} else {
			$('fa-results').classList.remove('fa-searching');
		}
		const c = document.querySelector('#fa-chips .fa-count');
		if (c) {
			c.classList.toggle('fa-count-busy', on);
		}
		if (!on && !append && st.abl) {
			st.abl.landed();   // also when it failed: the list not left dimmed
		}
	}

	/*
	 * LISTS KEPT FOR THE NEXT START (1.3.6.72, Jo: "building up the list after a restart takes rather long"). Shown at once when the app opens; the server's answer
	 * then takes their place. Until 1.3.6.71 only the list shown last was kept: whoever had looked into the filing began with "Loading …" the next time, for
	 * the app opens with the ordinary list (the last search and filters, but no binder). Now the last few are, each under its question.
	 *  - Private files are never kept: it may be locked then (1.3.5.12). Only they are left out; before, one of them threw the whole list away.
	 *  - No room in the browser: the oldest go first. Test: tests/ui/start_list.js
	 */
	const LAST_KEY = 'fundus.app.last';
	const lastLists = {
		MOST: 8,
		all() {
			try {
				const l = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
				return Array.isArray(l) ? l : l && l.k && l.d ? [l] : [];   // one alone: as it was written until 1.3.6.71
			} catch (e) {
				return [];
			}
		},
		get(k) {
			const x = this.all().find((l) => l.k === k);
			return x && x.d && Array.isArray(x.d.hits) ? x.d : null;
		},
		put(k, data) {
			const open = data.hits.filter((h) => !h.priv);
			const d = open.length === data.hits.length ? data : Object.assign({}, data, { hits: open, total: Math.max(open.length, (data.total || 0) - (data.hits.length - open.length)) });
			const l = [{ k, d }].concat(this.all().filter((x) => x.k !== k));
			for (let n = Math.min(l.length, this.MOST); n > 0; n = n > 1 ? Math.floor(n / 2) : 0) {
				try {
					localStorage.setItem(LAST_KEY, JSON.stringify(l.slice(0, n)));
					return;
				} catch (e) {
					// no room: fewer of them
				}
			}
			try {
				localStorage.removeItem(LAST_KEY);   // private mode, or full: rather none than an old one
			} catch (e) {
				// nothing kept
			}
		},
	};

	function lastKey(params) {
		return JSON.stringify([f.q, f.type, f.folder, f.from, f.to, f.span, f.sort, afield(), album(), favMode(), params || (abl() ? abl().params(f.q) : {})]);
	}

	/*
	 * The browsing view of the filing (1.2.7.12, Jo): "Filing ›" in the line above the list, the binders and
	 * tabs as cards above it, the way back by "←" (js/collect.js: FundusAblage, the same on the Fundus page).
	 */
	function abl() {
		if (!st.abl && window.FundusAblage && $('fa-ablage')) {
			st.abl = window.FundusAblage({
				tr,
				get: (u) => api(u),
				box: $('fa-ablage'),
				list: $('fa-results'),
				// where the list stood (1.2.7.51): back from a binder or tab to where it was
				scrollY: () => (listBox() && listBox().scrollHeight > listBox().clientHeight ? listBox().scrollTop : window.scrollY),
				scrollTo: (y) => {
					const lb = listBox();
					if (lb && lb.scrollHeight > lb.clientHeight) {
						lb.scrollTop = y;
					} else {
						window.scrollTo(0, y);
					}
				},
				searching: () => f.q !== '',
				// a filter is on: the list's number, not that of the whole binder (1.3.6.22)
				narrowed: () => !!(f.type || f.folder || f.from || f.to || f.span || favMode()),
				nodeMenu: window.FundusPlace ? (node, x, y) => filingMenu(node, x, y) : null,
				stacks: window.FundusPlace ? () => placeStacks() : null,
				redrawLine: () => renderChips(),
				listAhead,
				relabel: () => {
					$('fa-q').placeholder = st.abl.placeholder(tr('Search in Fundus …'));
				},
				// the list kept when leaving a place, put in again when coming back up to it (1.3.2.1): as Back from an album
				keepList: () => {
					const sn = listSnap(true);
					st.rowsKept = !!sn;
					return sn;
				},
				putList: (sn) => !sn.hitList.some((h) => isDeleted(h)) && listUnsnap(sn),
				onChange: (back) => {
					$('fa-q').placeholder = st.abl.placeholder(tr('Search in Fundus …'));
					if (back) {
						search(false, true);   // it stands there already: only a look whether something changed
						return;
					}
					const lb = listBox();
					if (lb) {
						lb.scrollTop = 0;
					}
					window.scrollTo(0, 0);
					search(false);
				},
			});
		}
		return st.abl || null;
	}
	// a card's place label: into the filing there (1.2.7.12)
	window.FundusAblageGo = (places, anchor) => abl() && abl().go(places, anchor);
	window.FundusAblageHere = (places) => !!(abl() && abl().isHere(places));   // 1.2.7.59

	/** On opening: the results of last time right away (fresh ones replace them shortly). */
	function showLast() {
		try {
			const last = lastLists.get(lastKey());
			if (last) {
				showResults(last, false);
				return true;
			}
		} catch (e) {
			// nothing usable kept
		}
		return false;
	}

	function showListLoading() {
		renderEmpty(tr('Loading …'));
		$('fa-results').firstChild.classList.add('fa-loading');
	}

	/**
	 * Clips just deleted (path → time): an answer that was under way while deleting (slow network:
	 * an automatic refresh) must not bring them back into the list. By path AND file id (1.3.5.4, Jo): a page collected
	 * anew right after its clip was deleted has the same path but is another file – by path alone it stayed out of the
	 * list for two minutes, as if the index were slow. Always ask isDeleted(), never the map. Test: ui/delete_again.js.
	 */
	const isDeleted = (h) => {
		const d = justDeleted.get(h.path);
		return !!d && (!d.id || !h.fileId || String(d.id) === String(h.fileId));
	};
	const justDeleted = new Map();
	function withoutDeleted(data) {
		const now = Date.now();
		justDeleted.forEach(({ t }, p) => {
			if (t > 0 && now - t > 120000) {   // 0: still waiting to be deleted
				justDeleted.delete(p);
			}
		});
		if (!justDeleted.size || !Array.isArray(data.hits)) {
			return data;
		}
		const hits = data.hits.filter((h) => !isDeleted(h));
		return Object.assign({}, data, { hits, rawCount: data.hits.length, total: Math.max(0, (data.total || 0) - (data.hits.length - hits.length)) });
	}






	function showResults(data, append, again) {
		data = Object.assign({ rawCount: (data.hits || []).length }, withoutDeleted(data));
		if (append) {
			// (only if the server no longer knew the cursor: never one entry twice)
			data.hits = data.hits.filter((h) => !st.hitList.some((x) => entryIs(x, h)));
		}
		// the same search as shown, rebuilt: keep the place (else from the top)
		const same = !append && st.shownKey === lastKey() && (!!again || (data.offset === st.base && (data.partOf || 0) === (st.partOf || 0)));   // also a window further down (1.1.1.54)
		const top = append === 'top';
		const ul = $('fa-results');
		const anchor = same ? listAnchor(ul) : null;
		st.total = data.total;
		st.albumFavs = data.albumFavs || null;
		st.more = !!data.more;
		st.override = data.override || null;   // the search field in place of the filter (1.1.1.99)
		st.marks = data.marks || data.words || [];
		if (!append) {
			st.words = data.words || [];   // what was searched for: marked from the start when filing (js/props 03-place.js, rule 6)
		}
		/*
		 * Rows already shown for the same entry stay as they are (1.0.4.64): on every start the list of
		 * last time shows at once, then the fresh answer came and every row was made anew – all the
		 * previews went blank and loaded again (the list "refreshed" visibly, Jo).
		 */
		const keep = new Map();
		if (same) {
			[...ul.children].forEach((li) => {
				if (li.fxKey && !li.classList.contains('fx-swipe-gone') && !li.classList.contains('fx-swipe-busy')) {
					keep.set(li.fxKey, li);
				}
			});
		}
		/*
		 * The previews of the rows shown so far, by file (1.1.0.7): a new letter in the search field
		 * makes every row anew (other marks), and a new picture element blinks while it loads and
		 * decodes – even for the one clip that matched before and after (Jo: "zuckt bei jeder Taste").
		 * The new row takes over the old row's preview element as it is.
		 */
		const thumbs = new Map();
		if (!append && !st.rowsKept) {   // (rows kept for the way back keep their previews)
			ul.querySelectorAll(':scope > li').forEach((li) => {
				const t = li.querySelector('.fa-thumb');
				if (t && li.dataset.thumbKey && !li.classList.contains('fx-swipe-gone')) {
					thumbs.set(li.dataset.thumbKey, t);
				}
			});
		}
		if (!append) {
			st.alpha = data.alpha || null;   // where each first letter starts (A–Z bar, 1.1.1.4)
			st.counts = data.typeCounts || null;
			if (!same) {
				ul.textContent = '';
				if (!(st.abl && st.abl.read())) {
					listTo(0);
				}
				listMove();   // the new rows come in softly (they are added below, before the next paint)
			} else {
				listMove.want = '';
				listLeaveEnd();   // the same list again: it stays as it was
			}
			st.rowsKept = false;
			st.shownKey = lastKey();
			st.sig = listSig(data);
			st.sig0 = (st.sig0 || 0) + 1;
			st.hitList = [];
			st.base = data.offset;
			st.end = { [-1]: !data.partOf && !data.offset, 1: !data.rest };
		} else {
			// (an empty part: the end – nothing more is asked for)
			st.end[top ? -1 : 1] = (top ? !data.partOf && !data.offset : !data.rest) || !data.rawCount;
		}
		st.partOf = data.partOf || 0;
		const fresh = [];
		const rows = data.hits.map((h) => {
			// without its favourite marks: a star switched never makes a row anew (its star is drawn
			// from the favourites store; 1.1.1.56)
			const key = window.FundusFav.rowKey(h, st.marks);
			let li = keep.get(key);
			if (li) {
				keep.delete(key);
			} else {
				li = renderHit(h);
				li.fxKey = key;
				li.fxHit = h;
				const old = thumbs.get(li.dataset.thumbKey || '');
				const now = li.querySelector('.fa-thumb');
				if (old && now && old !== now) {
					now.replaceWith(old);   // the preview stays as it was, nothing loads again
					thumbs.delete(li.dataset.thumbKey);
				}
			}
			fresh.push(li.fxHit);   // in list order: the image viewer pages through its images
			return li;
		});
		if (top) {
			// above the window: the rows in sight stay where they are on the screen
			const a = winAnchor(ul);
			ul.prepend(...rows);
			winKeep(a);
			st.hitList = fresh.concat(st.hitList);
			st.base = st.partOf ? st.base - fresh.length : data.offset;
		} else if (append) {
			st.hitList.push(...fresh);
			rows.forEach((li) => ul.appendChild(li));
		} else if (rows.length !== ul.children.length || rows.some((li, i) => ul.children[i] !== li)) {
			ul.replaceChildren(...rows);   // nothing changed: the rows are not even touched
		}
		if (!append) {
			st.hitList = fresh;
		}
		if (anchor) {
			listRestore(ul, anchor);
		}
		if (!append) {
			collectedShow();
		}
		if (append && !top && !st.partOf) {
			st.base = data.offset + data.hits.length - st.hitList.length;
		}
		st.offset = st.base + st.hitList.length;
		winTrimSoon();
		if (!$('fa-viewer').hidden) {
			imgNavFresh();   // the viewer open meanwhile: its arrows and "3 of 17" know the new part
		}
		if (listCtl) {
			listCtl.check();   // the next part loads by itself near the end (1.1.0.82)
		}
		if (data.total === 0) {
			if (st.abl && st.abl.active() && f.q === '') {
				$('fa-results').textContent = '';   // the filing: its cards say what is there
			} else {
				renderEmpty(prog.fresh && f.q === '' ? tr('Just installed: Fundus reads your files for the first time with the next background run, usually within a few minutes.') : tr('No matches.'));
			}
		}
		if (st.abl) {
			st.abl.landed();   // the count is the one of where we are now
		}
		renderChips();
		pickPaint();
		if (!append) {
			pickKeep();
		}
		if (!append || !$('fa-filter').hidden) {
			renderSheet();   // (closed, it is drawn when it opens – not with every bite of a part)
		}
		azDraw();
		if (abl()) {
			abl().prefetch();   // the filing's top fetched quietly: "Filing ›" shows at once (1.2.7.13)
		}
		splitLastTie();
	}

	/*
	 * The list as a sliding window (1.1.1.6, Jo): about WIN rows. At rest a list grown longer drops
	 * as many rows far above (and the other way round); the rows in sight stay where they are on the
	 * screen. A jump (A–Z bar, Back) loads the window around its row only, not the list up to it.
	 */
	const WIN = 150;       // rows kept at rest, more of them while scrolling
	const WIN_PART = 50;   // entries asked for at once above
	function winAnchor(ul) {
		const line = window.FundusRows.top();
		for (const li of ul.children) {
			const r = li.getBoundingClientRect();
			if (r.bottom > line) {
				return { li, top: r.top };
			}
		}
		return null;
	}
	function winKeep(a) {
		if (a && a.li.isConnected) {
			const d = a.li.getBoundingClientRect().top - a.top;
			if (Math.abs(d) > 0.5) {
				listBy(d);
			}
		}
	}
	/*
	 * The list in motion is left alone (rule 2; 1.3.3.14, Jo: it visibly stopped for loading): setting its place takes the
	 * swing out of it in Safari (Chrome keeps the place by itself, so the fault does not show there). Rows far away go, and
	 * a part above comes in, when it has come to rest – that part earlier only when the reader gets close to it.
	 * Up to 1.3.3.12 the list was not tidied at all while a document was open beside it, so nobody noticed; 1.3.3.13 began
	 * to tidy it then too, right after each part that came in. Do not call winTrim directly after loading again.
	 */
	const winMove = { at: 0, touch: false, t: 0 };
	// (a finger or the mouse drawn over the circles, pick.before: the row it began at must stay)
	const winRest = () => !winMove.touch && !pick.before && performance.now() - winMove.at > 180;
	function winWatch() {
		listBox().addEventListener('scroll', () => {
			winMove.at = performance.now();
			winTrimSoon();
		}, { passive: true });
		['touchstart', 'touchend', 'touchcancel'].forEach((n) => document.addEventListener(n, (e) => {
			winMove.touch = e.touches.length > 0;
			winMove.at = performance.now();
		}, { passive: true }));
	}
	function winTrimSoon() {
		clearTimeout(winMove.t);
		if ($('fa-results').children.length > WIN) {
			winMove.t = setTimeout(() => (winRest() ? winTrim() : winTrimSoon()), 400);
		}
	}
	/** Until the list rests, or the reader is nearly at its upper edge. False: he goes on downwards and needs the next part there. */
	async function winCalm() {
		const ul = $('fa-results');
		while (ul.offsetParent !== null && !winRest() && ul.getBoundingClientRect().top < window.FundusRows.top() - listView() * 1.2) {
			if (listCtl && listCtl.onward()) {
				return false;
			}
			await new Promise((ok) => setTimeout(ok, 60));
		}
		return true;
	}
	// Rows kept on either side of what is in sight. Must stay well above what is loaded ahead (listCtl.aheadRows, js/collect/
	// 03-list-helpers.js), else what is dropped here is loaded again at once, for ever.
	const winNear = () => Math.max(60, (listCtl ? listCtl.aheadRows() : 0) + 30);
	function winTrim() {
		const ul = $('fa-results');
		let n = ul.children.length - WIN;
		if (n <= 0 || ul.offsetParent === null || st.hitList.length !== ul.children.length) {
			return;
		}
		if (listPart.run) {
			// a part is on its way: it joins on to the entry now at the edge. Dropping that one leaves a gap in the list
			// (found while building 1.3.3.14: "398 entries, one hole" on scrolling up)
			winTrimSoon();
			return;
		}
		const a = winAnchor(ul);
		const at = a ? [...ul.children].indexOf(a.li) : 0;
		// what the viewer shows may go too: it is found again by itself (listGo, 1.3.3.13)
		const below = Math.max(0, Math.min(n, ul.children.length - at - 10 - winNear()));
		const above = Math.max(0, Math.min(n - below, at - winNear()));
		for (let k = 0; k < below; k++) {
			ul.lastElementChild.remove();
		}
		if (below) {
			st.hitList.length -= below;
			st.offset -= below;
			st.end[1] = false;
		}
		for (let k = 0; k < above; k++) {
			ul.firstElementChild.remove();
		}
		if (above) {
			winKeep(a);
			st.hitList.splice(0, above);
			st.base += above;
			st.end[-1] = false;
		}
	}
	/** The window around entry idx of the whole list (a letter of the A–Z bar, its start, its end), that entry dy from the top. */
	async function winAt(idx, dy) {
		const i = idx - st.base;
		if (i >= 0 && idx < st.offset && st.shownKey === lastKey() && !st.partOf) {
			scrollRow(rowOf(st.hitList[i]), dy);   // in the window already
			return;
		}
		const lim = st.limit;
		st.startAt = Math.max(0, idx - 20);
		st.limit = 80;
		try {
			await search(false);
		} finally {
			st.limit = lim;
		}
		if (st.shownKey === lastKey()) {
			scrollRow(rowOf(st.hitList[idx - st.base]), dy);
		}
	}

	function renderEmpty(text) {
		const ul = $('fa-results');
		ul.textContent = '';
		const li = document.createElement('li');
		li.className = 'fa-empty';
		li.textContent = text;
		ul.appendChild(li);
		$('fa-more').hidden = true;
	}

	/*
	 * A picture of the server that failed (1.2.3.20, Jo: on the iPad clip pictures were sometimes
	 * missing after a start, until the next start). After a pause the sign-in is renewed as the app
	 * starts; a picture asked for in that moment is refused (the server sees no one signed in) – the
	 * list's searches try again, the pictures did not. Now: what stands in for it shows at once, the
	 * picture is asked for again after 1.5, 4 and 10 s and takes its place when it comes (noted in
	 * the sign-in log). → the element that was put in its place, or null (gave up / nothing put).
	 */
	const PIC_RETRY = [1500, 4000, 10000];
	function picRetry(img, stand) {
		const url = img.getAttribute('src') || '';
		if (!url || /^(data|blob):/i.test(url)) {
			return;
		}
		let n = 0;
		// another picture put in its place meanwhile (the mini player's next title): stop
		const same = () => {
			const now = img.getAttribute('src') || '';
			return now === url || now.startsWith(url + (url.includes('?') ? '&' : '?') + 'r=');
		};
		const again = () => {
			if (!same()) {
				return;
			}
			if (n >= PIC_RETRY.length) {
				authLog('picture not loaded after ' + n + ' more tries: ' + url.replace(/^.*\/api\//, '').slice(0, 40));
				return;
			}
			const k = ++n;
			setTimeout(() => {
				const t = new Image();
				t.referrerPolicy = img.referrerPolicy || '';
				t.onload = () => {
					if (!same()) {
						return;
					}
					authLog('picture loaded on try ' + (k + 1) + ': ' + url.replace(/^.*\/api\//, '').slice(0, 40));
					img.src = t.src;
					stand.back(img);
				};
				t.onerror = again;
				t.src = url + (url.includes('?') ? '&' : '?') + 'r=' + k;
			}, PIC_RETRY[k - 1]);
		};
		again();
	}
	/** An <img> of the list: on failure `fallback()` in its place, and back when a later try loads. */
	function listPic(img, fallback) {
		img.addEventListener('error', () => {
			if (img.fxRetrying || !img.isConnected) {
				return;
			}
			img.fxRetrying = true;
			const fb = fallback();
			img.replaceWith(fb);
			picRetry(img, { back: (im) => { if (fb.isConnected) fb.replaceWith(im); } });
		});
	}

	/** Preview of a clip: its first picture, made by the server (the change time keeps it fresh). */
	function clipThumbUrl(h) {
		// a picture that stayed on the web: straight from there (the browser can show WebP)
		return /^https?:\/\//i.test(h.thumb) ? h.thumb : D.api + '/api/thumb?id=' + h.fileId + '&v=' + h.mtime + 'h';
	}

	/** The cover of a music file at this size (/api/thumb, 1.1.0.66; the change time keeps it fresh). */
	function coverUrl(h, size) {
		// coverId: another song of the album when this one has no cover of its own (1.1.1.9)
		return D.api + '/api/thumb?id=' + (h.coverId || h.fileId) + '&s=' + size + '&v=' + h.mtime + 'a' + (h.cover || '');
	}



	/** Badge of a program file: its ending (PY, CPP …), CODE when longer or without one (Makefile). */
	function codeLabel(name) {
		const m = String(name || '').match(/\.([a-z0-9]{1,4})$/i);
		return m ? m[1].toUpperCase() : 'CODE';
	}

	/*
	 * The A–Z bar (1.1.1.4, Jo's variant C): with "Music & audio" and Artist, Album or Title chosen,
	 * a column A–Z (and #) on the right; the letters that occur are gold and jump to the first entry
	 * with that letter (tap or slide along), the others are dots. Parts of the list not loaded yet
	 * load first.
	 */
	const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
	let azEl = null;
	let azWant = '';
	let azBusy = false;
	function azDraw() {
		const on = !!(afield() && !album() && st.alpha && Object.keys(st.alpha).length && st.total > 0);
		// measuring aid (1.2.3.9, Jo: now and then the music list showed without the bar and the page
		// arrows): each change of the bar, why, and how it is drawn a moment later
		const why = (afield() || '-') + (album() ? ' album' : '') + ' alpha ' + (st.alpha ? Object.keys(st.alpha).length : 0) + ' total ' + st.total;
		if (on !== azDraw.on) {
			azDraw.on = on;
			sizeLog('az ' + (on ? 'on' : 'off') + ' (' + why + ')');
			if (on) {
				setTimeout(() => {
					if (azEl) {
						const cs = getComputedStyle(azEl);
						const r = azEl.getBoundingClientRect();
						sizeLog('az shown ' + (azEl.hidden ? 'hidden' : cs.display + '/' + cs.opacity + '/' + cs.visibility) + ' ' + Math.round(r.top) + '+' + Math.round(r.height) + (cs.transform !== 'none' ? ' ' + cs.transform : ''));
					}
				}, 800);
			}
		}
		if (!on) {
			if (azEl) {
				azEl.hidden = true;
			}
			document.body.classList.remove('fa-az-on');
			return;
		}
		if (!azEl) {
			azEl = document.createElement('nav');
			azEl.id = 'fa-az';
			azEl.className = 'fa-az';
			azEl.setAttribute('aria-label', tr('Jump to letter'));
			AZ.forEach((L) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.dataset.l = L;
				azEl.appendChild(b);
			});
			const tip = document.createElement('div');
			tip.className = 'fa-az-tip';
			tip.hidden = true;
			document.body.appendChild(tip);
			let down = false;
			let tipT = 0;
			const at = (e) => {
				const r = azEl.getBoundingClientRect();
				const k = Math.floor((e.clientY - r.top) / (r.height / AZ.length));
				return AZ[Math.max(0, Math.min(AZ.length - 1, k))];
			};
			const pick = (e) => {
				const L = at(e);
				if (st.alpha && st.alpha[L] !== undefined) {
					clearTimeout(tipT);
					tip.textContent = L;
					// over the list (1.2.3.7, Jo: in two columns the letter stood in the middle of the
					// screen – under the viewer, never seen)
					const m = isSplit() ? document.querySelector('.fa-main').getBoundingClientRect() : null;
					tip.style.left = m ? Math.round(m.left + m.width / 2) + 'px' : '';
					tip.hidden = false;
					if (L !== pick.last) {
						pick.last = L;
						sizeLog('az ' + L + ' at ' + Math.round(listY()) + ' (' + e.pointerType + ')');   // measuring aid (1.2.3.7)
					}
					azJump(L);
				}
			};
			azEl.addEventListener('pointerdown', (e) => {
				e.preventDefault();
				down = true;
				try {
					azEl.setPointerCapture(e.pointerId);
				} catch (x) {
					// older browsers: without capture
				}
				pick(e);
			});
			azEl.addEventListener('pointermove', (e) => {
				if (down) {
					pick(e);
				}
			});
			const up = () => {
				down = false;
				pick.last = '';
				clearTimeout(tipT);
				tipT = setTimeout(() => { tip.hidden = true; }, 400);
			};
			azEl.addEventListener('pointerup', up);
			azEl.addEventListener('pointercancel', up);
			azEl.addEventListener('click', (e) => {
				const b = e.target.closest('button');
				if (b && e.detail === 0 && st.alpha && st.alpha[b.dataset.l] !== undefined) {
					azJump(b.dataset.l);   // keyboard, screen reader
				}
			});
			document.body.appendChild(azEl);
		}
		[...azEl.children].forEach((b) => {
			const has = st.alpha[b.dataset.l] !== undefined;
			b.textContent = has ? b.dataset.l : '•';
			b.classList.toggle('fa-az-has', has);
			b.tabIndex = has ? 0 : -1;
			b.setAttribute('aria-hidden', has ? 'false' : 'true');
		});
		azPlace();
		azEl.hidden = false;
		document.body.classList.add('fa-az-on');
		azMark();
	}

	/*
	 * The letter of the first row in sight is marked in the bar (1.1.1.11, Jo) – while the list is
	 * scrolled, and after a jump.
	 */
	let azRaf = 0;
	function azMark() {
		if (!azEl || azEl.hidden) {
			return;
		}
		const a = winAnchor($('fa-results'));
		const h = a ? a.li.fxHit : null;
		const L = h && h.letter ? h.letter : '';
		[...azEl.children].forEach((b) => b.classList.toggle('fa-az-cur', b.dataset.l === L));
	}
	listBox().addEventListener('scroll', () => {
		if (azEl && !azEl.hidden && !azRaf) {
			azRaf = requestAnimationFrame(() => {
				azRaf = 0;
				azMark();
			});
		}
	}, { passive: true });
	// the bar starts below the head (its height differs: chips, a second row)
	function azPlace() {
		const head = document.querySelector('.fa-head');
		if (azEl && head) {
			// the head's own height (1.1.2.45, Jo: squeezed to one row on the Mac) – it always stands at the
			// top; its place on screen is no measure: while a sheet holds the page still it is shifted up
			const top = head.offsetHeight + 8 + 'px';
			azEl.style.setProperty('--fa-az-top', top);
			// also as its own value (1.1.2.40, Jo: on the Mac the bar showed only after resizing the
			// window – Safari did not draw it anew for the changed variable alone)
			azEl.style.top = top;
		}
	}
	window.addEventListener('resize', () => { if (azEl && !azEl.hidden) azPlace(); });

	async function azJump(L) {
		azWant = L;
		if (azBusy) {
			return;   // the newest letter is taken up when the running load is done
		}
		azBusy = true;
		try {
			while (azWant) {
				const want = azWant;
				const idx = st.alpha ? st.alpha[want] : undefined;
				if (idx === undefined) {
					break;
				}
				await winAt(idx, 8);
				if (want === azWant) {
					azWant = '';
				}
			}
		} finally {
			azBusy = false;
		}
	}


	/*
	 * Favourites (1.1.1.11, Jo's "A"; for every entry since 1.1.1.32): a small gold star at the
	 * corner of the cover, the clip's picture or the file's badge – not in the title any more. An
	 * album: full when all its songs are favourites, half when some are.
	 */
	function favBox(h, pic) {
		// the star clicked away (1.1.1.46): the list again
		return window.FundusFav.box(h, pic, tr, fmtN, true);
	}

	function renderHit(h) {
		const li = document.createElement('li');
		li.dataset.path = h.path || '';
		li.dataset.thumbKey = [h.fileId, h.mtime, h.thumb || '', h.title || ''].join('|');   // same preview (showResults)
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'fa-hit';
		const badge = document.createElement('span');
		badge.className = 'fa-type fa-type-' + h.type;
		badge.textContent = h.type === 'clip' ? 'CLIP' : /\.(md|markdown|mdown)$/i.test(h.name) ? 'MD' : h.type === 'code' ? codeLabel(h.name) : (TYPE_LABEL[h.type] || '···');
		// Music with a cover (only with the kind "Music & audio" chosen, the server decides; 1.1.0.66):
		// the cover as the clip's picture is shown; when it does not load, the badge. An album: its cover.
		if ((h.type === 'audio' || h.type === 'album') && h.thumb) {
			b.classList.add('fa-hit-clip');
			const img = document.createElement('img');
			img.className = 'fa-thumb';
			img.alt = '';
			window.FundusPics.load(img, coverUrl(h, 240));
			listPic(img, () => badge);
			b.appendChild(favBox(h, img));
		} else if ((h.type === 'image' || h.type === 'video') && h.fileId > 0) {
			// a picture shows itself (1.2.7.77, Jo): Nextcloud's preview – for an Insta360 photo the 360° viewer's own;
			// a video its still too (1.2.7.82/83, Jo); when none comes, the badge
			b.classList.add('fa-hit-clip');
			const img = document.createElement('img');
			img.className = 'fa-thumb';
			img.alt = '';
			const preview = listPreview(h, 240);
			// a video (1.2.7.83): Fundus' own still first (made on the server with ffmpeg – Nextcloud in a snap has
			// none), then Nextcloud's preview; Insta360 files (.insv/.insp) only the 360° viewer's, through Nextcloud
			const own = h.type === 'video' && !/insta360/i.test(String(h.mime || '')) && !/\.(insv|insp)$/i.test(String(h.name || ''));
			// s=2 (1.3.4.0): the browser keeps a still for a year – the black ones made before that version must not come back
			const still = D.root + '/index.php/apps/fundus/api/still/' + h.fileId + '?s=2&v=' + (h.mtime || 0);
			window.FundusPics.load(img, own ? still : preview);
			// no picture for this one (e.g. HEIC without Imagick): the badge at once; asked again only when it may still
			// come – refused while the sign-in is renewed, or being made by the 360° viewer (1.3.0.2)
			const noPic = () => {
				if (own && img.src.indexOf('/api/still/') >= 0) {
					img.addEventListener('error', noPic, { once: true });
					window.FundusPics.load(img, preview);
				} else if (img.isConnected) {
					img.replaceWith(badge);
					if (own) {
						window.FundusStills.wait(badge, still, 'fa-thumb');   // its still may be made any moment
					}
					// The app shows the list of last time before the server has taken its sign-in: every picture is refused
					// then, and the rows stay as they are when the fresh answer brings the same list – so: right after it
					whenSignedIn(() => window.FundusPreviewAgain(badge, own ? [still, preview] : [preview], 'fa-thumb', !own && h.type === 'video' || /insta360/i.test(String(h.mime || '')) || /\.insp$/i.test(String(h.name || ''))));
				}
			};
			img.addEventListener('error', noPic, { once: true });
			b.appendChild(favBox(h, img));
		} else if (h.type === 'album') {
			b.appendChild(favBox(h, badge));
		} else if (h.type === 'clip') {
			b.classList.add('fa-hit-clip');
			if (h.thumb) {
				const img = document.createElement('img');
				img.className = 'fa-thumb';
				img.alt = '';
				img.referrerPolicy = 'no-referrer';
				window.FundusPics.load(img, clipThumbUrl(h));
				listPic(img, () => miniPage(h, 'fa-thumb'));
				b.appendChild(favBox(h, img));
			} else {
				b.appendChild(favBox(h, miniPage(h, 'fa-thumb')));
			}
		} else {
			b.appendChild(favBox(h, badge));
		}
		const bd = document.createElement('span');
		bd.className = 'fa-hit-body';
		const title = document.createElement('span');
		title.className = 'fa-hit-title';
		const hm = h.marks && h.marks.length ? st.marks.concat(h.marks) : undefined;   // this hit's own forms too
		const DT = window.FundusDocType;
		const head = DT ? DT.heading(h, tr) : (h.title || h.name);   // the subject rather than the file name (1.2.6.45)
		highlightInto(title, head, hm);
		privacyMark(title, h, 'fa-privmark');   // a private file, the area unlocked (1.2.7.86)
		bd.appendChild(title);
		const meta = document.createElement('span');
		meta.className = 'fa-hit-meta';
		const parts = [];
		if (DT ? DT.nameAdds(h, head) : (h.title && h.title !== h.name && h.type !== 'album')) {
			parts.push(h.name);
		}
		if (h.type === 'album' && h.album) {
			parts.push(h.album.count === 1 ? tr('1 song') : tr('{n} songs', { n: fmtN(h.album.count) }));
		}
		if (h.mail) {
			// a mail (1.1.1.120): sender, account / folder, date
			parts.push(h.mail.from, dirOf(h.path).replace(/^\//, ''), formatDate(h.mtime));
		} else {
			// the last folders only, the whole path as tip (1.2.6.45)
			parts.push(DT ? DT.place(dirOf(h.path)) : dirOf(h.path), formatDate(h.mtime));
			if (dirOf(h.path)) {
				meta.title = dirOf(h.path);
			}
		}
		if (h.shared && h.owner) {
			parts.push(tr('shared by {user}', { user: h.owner }));
		}
		if (h.why) {
			parts.push(tr(h.why[0], { msg: h.why[1] }));   // why the contents could not be read
		} else if (h.status === 1) {
			parts.push(tr('name only'));
		} else if (h.status === 2) {
			parts.push(tr('content could not be read'));
		} else if (h.status === 3) {
			parts.push(tr('content follows'));
		}
		meta.textContent = parts.filter(Boolean).join(' · ');
		if (window.FundusDocType) {
			window.FundusDocType.mark(meta, h, tr);   // "Rechnung · Apple" (1.2.6.37)
		}
		ocrNote(meta, h);
		mailClip(meta, h);
		bd.appendChild(meta);
		if (h.snippet) {
			const sn = document.createElement('span');
			sn.className = 'fa-hit-snippet';
			highlightInto(sn, h.snippet, hm);
			bd.appendChild(sn);
		}
		b.appendChild(bd);
		if (h.type === 'folder') {
			b.setAttribute('aria-label', tr('Show contents of this folder') + ': ' + h.name);
		} else if (h.type === 'album') {
			b.setAttribute('aria-label', tr('Show the songs of this album') + ': ' + h.name);
		}
		if (h.path && h.path === lastOpened) {
			b.classList.add('fa-last');
		}
		b.appendChild(pickCircle());
		b.addEventListener('click', (e) => pickTap(h, e) || openHit(h));   // selecting (1.3.5.13): chosen, not opened
		if (h.letterFirst) {
			// the first entry with a new letter: a small heading above it (A–Z bar, 1.1.1.4)
			const sec = document.createElement('div');
			sec.className = 'fa-sec';
			sec.textContent = h.letter;
			li.appendChild(sec);
		}
		const dot = window.FundusMail && window.FundusMail.unreadDot ? window.FundusMail.unreadDot(h, tr) : null;
		if (dot) {
			b.appendChild(dot);   // a mail not read yet (1.1.2.80)
		}
		li.appendChild(b);
		// A clip: drag the row to the left (finger or mouse) to delete it, after asking
		// a mail too, when the user allows it in the personal settings (1.1.2.23): into the mail server's trash
		let swipe = null;
		if (window.FundusSwipe && D.uid && window.FundusMail.deletable(h)) {
			swipe = window.FundusSwipe(li, b, window.FundusMail.swipeOpts(h, tr, () => deleteClip(h), () => deleteClip(Object.assign({}, h, { toSpam: true })), folderEmpty));
		}
		// chosen by a long press or a right click (1.3.5.13: rule 1 in 15-select.js); with a mouse also bin and spam as buttons
		if (window.FundusCardActs) {
			window.FundusCardActs(li, b, { hold: D.uid ? () => pickHold(h) : null, swipe, tr });
		}
		// "Not read": a mail read or being read keeps its grey and its lock when the list is drawn anew (1.2.4.47)
		if (h.mail && unreadMails() && (readOut.has(Number(h.fileId)) || (viewer.hit && Number(viewer.hit.fileId) === Number(h.fileId) && !$('fa-viewer').hidden))) {
			li.classList.add('fx-swipe-held');
			if (readOut.has(Number(h.fileId))) {
				li.classList.add('fa-readout');
			}
		}
		return li;
	}

	/**
	 * Delete confirmed: the clip leaves the list at once (and stays out of every refresh); Nextcloud
	 * moves it into the trash bin in the background – on a slow network that may take a while. Only
	 * if that really fails does it come back, with a message.
	 */
	/** A folder to delete by a swipe: empty? Else Fundus asks (1.3.5.13; before: only empty ones). */
	async function folderEmpty(h) {
		try {
			const r = await apiPost('/api/folder/delete', { path: h.path, check: '1' });
			if (r && r.empty) {
				return true;
			}
			pickDelete([h]);   // a full one (1.3.5.13): the same question as for a selection, with the number of files in it
		} catch (err) {
			toast(tr('Could not delete: {err}', { err: (h.title || h.name) + ' – ' + window.FundusMail.folderError(err, tr) }));
		}
		return false;
	}

	function deleteClip(h) {
		// the one open goes – the next of the list takes its place (1.1.2.32)
		const open = viewer.hit && viewer.hit.path === h.path && !$('fa-viewer').hidden ? viewer.hit : null;
		const next = open ? entryNear(h, 1) : null;
		const prev = open ? entryNear(h, -1) : null;
		const show = (t) => (t ? openHit(t) : closeViewerNow());
		justDeleted.set(h.path, { t: 0, id: h.fileId });   // out of the list until it is done
		delQ.last = Date.now();
		listDrop(h);
		if (open && !next && partLeft(1)) {
			// the last one loaded: the list goes on (1.3.3.13 – the one before it came instead)
			(async () => {
				let t = null;
				try {
					if (!prev) {
						await listPart(1);
					}
					t = prev ? await entryFind(prev, 1) : entryList()[0];
				} catch (e) {
					// no answer: the one before
				}
				if (viewer.hit === open) {
					show(t || prev);
				}
			})();
		} else if (open) {
			show(next || prev);
		}
		delQ.list.push(h);
		runDeletes();
		return true;
	}

	/**
	 * Clips to delete, one after the other: the next can be deleted at once (the row is gone), and
	 * none is lost while an earlier one is still being moved into the trash bin – also several
	 * in quick succession. One message at the end.
	 */
	const delQ = { list: [], busy: false, now: null, done: [], last: 0 };
	async function runDeletes() {
		if (delQ.busy) {
			return;   // the running one takes it next
		}
		delQ.busy = true;
		while (delQ.list.length) {
			const h = delQ.list.shift();
			delQ.now = h;
			try {
				// into the spam folder (swipe to the right, 1.1.2.26), into the trash, or a clip into Nextcloud's bin
				await (h.toSpam ? apiPost('/api/mail/spam', { id: h.fileId }) : h.mail ? apiPost('/api/mail/delete', { id: h.fileId })
					: h.type === 'folder' ? apiPost('/api/folder/delete', { path: h.path }) : deleteFile(h));
				justDeleted.set(h.path, { t: Date.now(), id: h.fileId });   // a refresh may still find it for a moment
				delQ.done.push(h);
			} catch (err) {
				justDeleted.delete(h.path);
				toast(tr(h.toSpam ? 'Could not move to spam: {err}' : 'Could not delete: {err}', { err: (h.title || h.name) + ' – ' + (h.toSpam ? window.FundusMail.spamError(err, tr) : h.mail ? window.FundusMail.trashError(err, tr) : h.type === 'folder' ? window.FundusMail.folderError(err, tr) : err.message) }));
				st.sig = '';
				search(false, true);   // back into the list, which stays where it is
			}
		}
		delQ.busy = false;
		delQ.now = null;
		delQ.last = Date.now();
		setTimeout(refreshIfPending, 3100);   // a change held back meanwhile: now
		const n = delQ.done.length;
		if (n) {
			toast(window.FundusMail.doneText(delQ.done, tr));
			delQ.done = [];
		}
	}
	// leaving while some are still waiting: they are deleted all the same (js/swipe.js, 1.2.7.101)
	window.FundusLeave(delQ, (h) => {
		const head = { requesttoken: st.token || '', 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' };
		const post = (path, data) => [D.api + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head), body: JSON.stringify(data) }];
		return h.toSpam ? post('/api/mail/spam', { id: h.fileId }) : h.mail ? post('/api/mail/delete', { id: h.fileId })
			: h.type === 'folder' ? post('/api/folder/delete', { path: h.path }) : [davUrl(h), { method: 'DELETE', headers: head }];
	});


	/**
	 * WebDAV DELETE: Nextcloud puts the file into the trash bin (restorable there). With the same
	 * sign-in handling as api(): a stale token or a sign-in being renewed just then (the first
	 * attempt failed at times) – new token, again; then the silent sign-in. 404: already gone.
	 */
	async function deleteFile(h) {
		// One attempt: at most 2 minutes. A network error counts as status 0 and is tried again.
		const del = async (fresh) => {
			const ctrl = window.AbortController ? new AbortController() : null;
			const timer = ctrl ? setTimeout(() => ctrl.abort(), 120000) : null;
			try {
				return await fetch(davUrl(h), {
					method: 'DELETE', credentials: 'same-origin', cache: 'no-store',
					headers: { requesttoken: await csrf(fresh), 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' },   // no password dialog of the browser (1.2.4.22)
					signal: ctrl ? ctrl.signal : undefined,
				});
			} catch (e) {
				return { ok: false, status: 0 };
			} finally {
				clearTimeout(timer);
			}
		};
		let res = await del(false);
		let authTries = 0;
		for (let i = 0; i < 12 && !res.ok && res.status !== 404; i++) {
			if (res.status === 412 || res.status === 401) {
				if (++authTries > 2) {
					break;
				}
				if (authTries === 2) {
					await authPause();
				}
				res = await del(true);
			} else if (res.status === 0 || res.status === 423) {
				// 0: the network; 423 "locked": an earlier attempt is still moving it into the trash
				await new Promise((r) => setTimeout(r, 2500));
				res = await del(false);
			} else {
				break;
			}
		}
		if (res.status === 401 || res.status === 403) {
			await signInAgain(async () => { res = await del(false); }, () => res);
		}
		// 404: gone – an earlier attempt got through, only its answer was lost
		if (!res.ok && res.status !== 404) {
			throw new Error(res.status ? 'HTTP ' + res.status : tr('no connection'));
		}
	}



	/**
	 * Markdown → MiniMark here (it reads and saves straight on the server); folder → its contents
	 * here; every other file → Nextcloud's own viewer. Files stay on the server, nothing is downloaded.
	 */
	/*
	 * The entry opened last stays marked in the list (a thin blue frame, 1.0.4.73) – also after
	 * going back, after a refresh and on the next start; Enter opens it again.
	 */
	/*
	 * The list scrolls in its own box (1.2.4.34, Jo: "app window"): the page itself never scrolls. Before,
	 * the whole page scrolled and everything else lay on it as pinned layers – iPadOS moved the visible
	 * part against them (the music bar in the middle, the head gone), a turn rebuilt a page 12 000 points
	 * tall, and in two columns the page could be pushed sideways. One door for the list's scrolling.
	 */
	function listBox() {
		return document.getElementById('fa-main');
	}
	function listY() {
		const b = listBox();
		return b ? b.scrollTop : 0;
	}
	function listTo(y) {
		const b = listBox();
		if (b) {
			b.scrollTop = Math.max(0, y);
		}
	}
	function listBy(d) {
		const b = listBox();
		if (b) {
			b.scrollTop += d;
		}
	}
	/** Height of the list's box (what shows of it). */
	function listView() {
		const b = listBox();
		return b && b.clientHeight ? b.clientHeight : window.innerHeight;
	}
	function listMax() {
		const b = listBox();
		return b ? Math.max(0, b.scrollHeight - b.clientHeight) : 0;
	}

	const LASTOPEN_KEY = 'fundus.app.lastOpened';
	let lastOpened = '';
	try {
		lastOpened = localStorage.getItem(LASTOPEN_KEY) || '';
	} catch (e) {
		// nothing kept
	}
	// ------------------------------------------------------------ two columns (1.1.2.32, Jo)
	/*
	 * iPad across or a wide window on a computer: the list on one side, the viewer on the other –
	 * both at once. A phone stays in one column in every position (its shorter side is at most about 440
	 * points); a folding phone opened wide counts as a tablet by its size. The one door for the
	 * viewer stays: openViewer / closeViewer – in two columns the viewer only takes no steps in the
	 * browser's history (Back belongs to the list then), and its arrow becomes × unless there is a
	 * file to go back to inside it.
	 */
	const SPLIT_KEY = 'fundus.app.split';
	const LIST_MIN = 320;
	const VIEW_MIN = 420;
	function isSplit() {
		return split.on;
	}
	/*
	 * Two columns or one (1.1.2.66, from FZL-12C's findings): on a computer the window's shape decides; on
	 * iPad and iPhone the device's own lying across – the window's height there drops when the on-screen
	 * keyboard opens and made "across" look like "upright". The device must be at least 500 pt on its short
	 * side (the iPhone stays in one column) and the window at least 900 pt wide (an iPad sharing the screen
	 * with another app stays in one column while narrower).
	 */
	function splitTouch() {
		const ua = navigator.userAgent || '';
		if (/iPad|iPhone|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
			return true;
		}
		return !!(window.matchMedia && !(window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches));
	}
	function splitWanted() {
		if (!D.uid) {
			return false;
		}
		const w = window.innerWidth;
		const hgt = window.innerHeight;
		if (splitTouch()) {
			// the window's own shape decides (1.1.8.17): Safari reports the device's turn later than the new size
			// wide enough for both columns (1.1.8.32, Jo: an unfolded foldable stayed in one column at under
			// 900 points) – still never a phone held across (its short side is at most about 440). The window's
			// own size counts, not the screen's (1.1.8.33: the iPhone Duo reports its outer screen, 466×678).
			// 500, not 600 (1.2.2.11, Jo: the Duo unfolded across in Safari is 951×585 – Safari's bars take
			// the rest – and stayed in one column)
			return w > hgt && Math.min(w, hgt) >= 500 && w >= LIST_MIN + VIEW_MIN;
		}
		return w >= 900 && w > hgt * 1.15 && Math.min(w, hgt) >= 600;
	}
	/*
	 * The size log (1.1.2.66, Jo): every size event and every decision, to see on the device which value was
	 * wrong should the iPad start in one column again. Long press on the version line in the account sheet.
	 */
	const sizeLogT0 = performance.now();
	const sizeLogRows = [];
	// script errors too (1.2.2.9): a step that broke off shows up here
	window.addEventListener('error', (e) => sizeLog('ERROR ' + String(e.message || '').slice(0, 120) + ' @' + (e.lineno || '?')));
	window.addEventListener('unhandledrejection', (e) => sizeLog('ERROR (async) ' + String((e.reason && e.reason.message) || e.reason || '').slice(0, 120)));
	document.addEventListener('visibilitychange', () => sizeLog(document.hidden ? 'hidden' : 'visible'));
	function sizeLog(ev) {
		let o = '-';
		try {
			o = screen.orientation ? screen.orientation.type : (typeof window.orientation === 'number' ? 'o' + window.orientation : '-');
		} catch (e) {
			// none
		}
		const vv = window.visualViewport;
		const land = window.matchMedia ? (window.matchMedia('(orientation: landscape)').matches ? 'L' : 'P') : '?';
		sizeLogRows.push(String(Math.round(performance.now() - sizeLogT0)).padStart(6) + ' ms  ' + ev.padEnd(12) +
			' win ' + window.innerWidth + '×' + window.innerHeight +
			'  scr ' + screen.width + '×' + screen.height + '  ' + o +
			'  vv ' + (vv ? Math.round(vv.width) + '×' + Math.round(vv.height) : '-') +
			'  mq ' + land + '  → ' + (splitWanted() ? '2' : '1') + (split.on ? ' (2)' : ' (1)'));
		if (sizeLogRows.length > 400) {
			sizeLogRows.splice(2, sizeLogRows.length - 400);   // the first two (the start) stay; 400, not 80 (1.2.4.30: a turn was cut off)
		}
		sizeLogKeep();
	}
	/*
	 * The size log outlives the page (1.2.4.24, Jo, iPad video: while albums were swiped the screen went
	 * black and Fundus started anew – the log of the run before was lost). Kept on the device as it grows;
	 * at the next start it becomes "the run before", with whether it ended on its own (pagehide) or not.
	 */
	const SIZELOG_KEY = 'fundus.sizelog';
	const sizeLogStart = new Date();
	let sizeLogT = 0;
	let sizeLogPrev = null;
	function sizeLogKeep(now) {
		const put = () => {
			sizeLogT = 0;
			try {
				localStorage.setItem(SIZELOG_KEY, JSON.stringify({ at: sizeLogStart.toISOString(), ended: !!sizeLogKeep.ended, rows: sizeLogRows }));
			} catch (e) {
				// no room: not kept
			}
		};
		if (now) {
			clearTimeout(sizeLogT);
			put();
		} else if (!sizeLogT) {
			sizeLogT = setTimeout(put, 1000);
		}
	}
	try {
		sizeLogPrev = JSON.parse(localStorage.getItem(SIZELOG_KEY) || 'null');
		localStorage.removeItem(SIZELOG_KEY);
	} catch (e) {
		sizeLogPrev = null;
	}
	window.addEventListener('pagehide', () => {
		sizeLogKeep.ended = true;
		sizeLogKeep(true);
	});
	window.addEventListener('pageshow', () => {
		sizeLogKeep.ended = false;
	});
	// what the page holds, every 15 s while it shows: something growing before a crash shows up here
	setInterval(() => {
		if (document.hidden) {
			return;
		}
		const n = (sel) => document.querySelectorAll(sel).length;
		const mem = performance.memory ? ' heap ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '';
		sizeLog('holds: nodes ' + n('*') + ', img ' + n('img') + ', audio ' + n('audio, video') + ', frames ' + n('iframe') + ', rows ' + n('#fa-results > li') + mem);
	}, 15000);
	/** A log handed on: the share sheet, else the clipboard – the size log and the sign-in log alike. */
	function shareLog(title, text) {
		if (navigator.share) {
			navigator.share({ title: 'Fundus ' + title, text }).catch(() => {});
		} else if (navigator.clipboard) {
			navigator.clipboard.writeText(text).then(() => toast(tr('Copied to the clipboard'))).catch(() => {});
		}
	}
	function sizeLogShow() {
		const head = 'Fundus ' + VERSION + ' · ' + (navigator.userAgent || '') + '\n' + (splitTouch() ? 'touch' : 'desk') + '\n\n';
		const p = sizeLogPrev;
		const before = p && p.rows ? '\n\n— the run before, started ' + new Date(p.at).toLocaleString() + (p.ended ? ', left normally' : ', ENDED WITHOUT NOTICE (crash or reload)') + ' —\n' + p.rows.join('\n') : '';
		const text = head + sizeLogRows.join('\n') + before;
		askOpen({
			title: tr('Size log'),
			text,
			go: tr('Share'),
			keep: tr('Close'),
			log: true,
			onGo: () => shareLog(tr('Size log'), text),
		});
	}
	function splitDevice() {
		return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'desk';
	}
	function splitLoad() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_KEY) || '{}');
			split.right = !!j.right;
			// the list's width in pixels (1.1.2.55, Jo: a wider window must not widen the list); before a share
			const px = Number(j[splitDevice() + 'Px']);
			const fr = Number(j[splitDevice()]);
			if (px >= LIST_MIN) {
				split.px = px;
			} else if (fr > 0.1 && fr < 0.9) {
				split.px = Math.round(fr * window.innerWidth);
			}
		} catch (e) {
			// the defaults
		}
	}
	function splitSave() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_KEY) || '{}');
			j.right = split.right;
			if (split.px > 0) {
				j[splitDevice() + 'Px'] = Math.round(split.px);
			} else {
				delete j[splitDevice() + 'Px'];
			}
			delete j[splitDevice()];
			localStorage.setItem(SPLIT_KEY, JSON.stringify(j));
		} catch (e) {
			// this session only
		}
	}
	/** Classes and the list's width; the side buttons in the account menu. */
	/*
	 * The list changes sides gliding (1.1.2.43, Jo): every part of the two columns is measured before
	 * and after the change and slides from where it stood to where it stands now – the list, the
	 * viewer or its empty side, the line between them, the + button, the A–Z bar, the music bar and
	 * the open account sheet. Without motion wanted (system setting): at once, as before.
	 */
	const SPLIT_PARTS = ['.fa-main', '#fa-viewer', '#fa-split-empty', '#fa-split-bar', '.fa-fab', '#fa-pickbar', '#fa-az', '.fa-mini', '#fa-acct'];
	function splitSlide(change) {
		const els = SPLIT_PARTS.map((q) => document.querySelector(q)).filter((el) => el && !el.hidden && el.getClientRects().length);
		const before = els.map((el) => el.getBoundingClientRect().left);
		change();
		if (!isSplit() || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		els.forEach((el, i) => {
			const dx = before[i] - el.getBoundingClientRect().left;
			if (Math.abs(dx) > 1) {
				el.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'translateX(0)' }],
					{ duration: 340, easing: 'cubic-bezier(.22, .8, .24, 1)' });
			}
		});
	}

	/*
	 * One column ↔ two columns (1.1.8.13, Jo: "gliding, as when the list changes sides"): the viewer's
	 * side slides in from its edge or out over the list, the list widens or narrows softly. Measured
	 * before and after the change; a part that shows in both glides from its old place (or is uncovered
	 * from its old width), a part that comes slides in from the viewer's edge.
	 */
	function splitMorph(change) {
		const Q = ['.fa-main', '#fa-viewer', '#fa-split-empty', '#fa-split-bar'];
		const vis = (el) => el && !el.hidden && el.getClientRects().length && getComputedStyle(el).display !== 'none';
		const els = Q.map((q) => document.querySelector(q));
		const before = els.map((el) => (vis(el) ? el.getBoundingClientRect() : null));
		change();
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		const after = els.map((el) => (vis(el) ? el.getBoundingClientRect() : null));
		const W = window.innerWidth;
		// the viewer's side now (two columns): the edge new parts come in from
		const side = after[1] || after[2];
		const fromDx = side ? (split.right ? -side.right : W - side.left) : 0;
		const opt = { duration: 380, easing: 'cubic-bezier(.22, .8, .24, 1)' };
		// the bar sits on the viewer side's inner edge: it moves with that edge, never on its own
		const s0 = (before[1] && after[1]) ? before[1] : null;
		const barDx = s0 ? (split.right ? s0.right - after[1].right : s0.left - after[1].left) : fromDx;
		const bar = els[3];
		if (bar && after[3]) {
			// no hover colour while the bar slides under a resting pointer
			bar.style.pointerEvents = 'none';
			setTimeout(() => { bar.style.pointerEvents = ''; }, opt.duration + 40);
			if (Math.abs(barDx) > 1) {
				bar.animate([{ transform: 'translateX(' + barDx + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		}
		els.forEach((el, i) => {
			const r0 = before[i];
			const r1 = after[i];
			if (!r1 || i === 3) {
				return;
			}
			if (!r0) {
				if (fromDx && i === 2) {
					el.animate([{ transform: 'translateX(' + fromDx + 'px)' }, { transform: 'translateX(0)' }], opt);
				}
				return;
			}
			if (r1.width > r0.width + 1) {
				// wider now: uncovered from its old width
				const l = Math.max(0, r0.left - r1.left);
				const r = Math.max(0, r1.right - r0.right);
				el.animate([{ clipPath: 'inset(0 ' + r + 'px 0 ' + l + 'px)' }, { clipPath: 'inset(0 0 0 0)' }], opt);
			} else if (Math.abs(r0.left - r1.left) > 1) {
				el.animate([{ transform: 'translateX(' + (r0.left - r1.left) + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		});
	}

	function splitLayout() {
		const b = document.body.classList;
		b.toggle('fa-split', split.on);
		b.toggle('fa-split-right', split.on && split.right);
		b.toggle('fa-split-max', split.on && split.max);
		document.querySelectorAll('.fa-langseg button[data-side]').forEach((x) => {
			const on = (x.dataset.side === 'right') === split.right;
			x.classList.toggle('fa-on', on);
			x.setAttribute('aria-checked', on ? 'true' : 'false');
		});
		viewerDragUi();
		imgNavFresh();   // large: the arrows in every viewer
		const full = $('fa-viewer-full');
		if (full) {
			full.setAttribute('aria-pressed', split.max ? 'true' : 'false');
			const label = tr(split.max ? 'Show the list' : 'Hide the list');
			full.setAttribute('aria-label', label);
			full.title = label;
		}
		if (!split.on) {
			return;
		}
		const w = window.innerWidth;
		// a fixed width – only made narrower when the window leaves too little for the viewer
		if (!(split.px > 0)) {
			split.px = Math.round(w * split.frac);   // first time: 40 % of the window, from then on fixed
		}
		const list = Math.round(Math.min(Math.max(split.px, LIST_MIN), w - VIEW_MIN));
		document.documentElement.style.setProperty('--fa-list', list + 'px');
	}
	/** The window's size decides (also on turning the iPad, or a window made wider or narrower). */
	function splitCheck(ev) {
		const t0 = performance.now();
		splitCheckRun(ev);
		const took = performance.now() - t0;
		if (took > 60) {
			sizeLog('columns took ' + Math.round(took) + ' ms');   // measuring aid (1.2.4.30)
		}
	}
	function splitCheckRun(ev) {
		const want = splitWanted();
		sizeLog(typeof ev === 'string' ? ev : (ev && ev.type) || 'check');
		if (want !== split.on) {
			split.on = want;
			const open = !$('fa-viewer').hidden;
			if (want) {
				// two columns: the open file is no step of the back stack – Back belongs to the list (1.2.4.26:
				// only the stack, no step of the browser's history to take back or skip any more)
				if (open) {
					nav.viewer = false;
				}
			} else {
				split.max = false;
				// one column: Back closes the open file again
				if (open) {
					nav.viewer = true;
				}
			}
			histSync();   // one column: the open file is an entry again; two: not
			splitMorph(splitLayout);
			miniDraw();
			viewerBackIcon();
			if (want) {
				// back in two columns (turned the iPad back, 1.1.2.34, Jo): what was open comes back
				// instead of the empty side
				splitRestore();
			}
			return;
		}
		splitLayout();
	}
	/** The list put aside (the viewer alone) – only while something is open. */
	function splitMax(on) {
		const want = !!on && isSplit() && !$('fa-viewer').hidden;
		const v = $('fa-viewer');
		const main = document.querySelector('.fa-main');
		const bar = $('fa-split-bar');
		const r0 = want !== split.max && !v.hidden ? v.getBoundingClientRect() : null;
		const b0 = r0 && bar ? bar.getBoundingClientRect().left : 0;
		split.max = want;
		splitLayout();
		// the button pressed lets go: Space, Enter and the page keys are the document's (1.3.3.5: they
		// pressed the button again and brought the list back)
		if (r0 && document.activeElement && (document.activeElement === $('fa-viewer-full') || main.contains(document.activeElement))) {
			document.activeElement.blur();
			viewerFocus();
		}
		if (!want && r0 && viewer.hit) {
			markLast(viewer.hit.path);   // the list is back: at what was turned to meanwhile (1.3.3.3)
		}
		// gliding (1.2.3.7, Jo: "fluid, as when the list changes sides"): the viewer's edge moves to the
		// screen's edge (or back), the list slides out at its side (or back in), the divider with it
		if (!r0 || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
			return;
		}
		const r1 = v.getBoundingClientRect();
		const W = window.innerWidth;
		const opt = { duration: 380, easing: 'cubic-bezier(.22, .8, .24, 1)' };
		v.animate([{ left: r0.left + 'px', right: (W - r0.right) + 'px' }, { left: r1.left + 'px', right: (W - r1.right) + 'px' }], opt);
		const away = (split.right ? 1 : -1) * (main ? main.getBoundingClientRect().width + 2 : W);
		const parts = [main, $('fa-az'), document.querySelector('.fa-fab'), $('fa-pickbar'), $('fa-listtop'), $('fa-listdown')]
			.filter((el) => el && !el.hidden && el.getClientRects().length);
		parts.forEach((el) => el.animate(want
			? [{ visibility: 'visible', transform: 'translateX(0)' }, { visibility: 'visible', transform: 'translateX(' + away + 'px)' }]
			: [{ transform: 'translateX(' + away + 'px)' }, { transform: 'translateX(0)' }], opt));
		if (bar && bar.getClientRects().length) {
			const dx = b0 - bar.getBoundingClientRect().left;
			if (Math.abs(dx) > 1) {
				bar.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'translateX(0)' }], opt);
			}
		}
	}
	/** Is the list in sight beside or without the viewer? */
	function listInView() {
		return $('fa-viewer').hidden || (isSplit() && !split.max);
	}
	/** Brings it into sight: two columns – back from the side; one – the file on top of it closes. */
	function listShow() {
		if (listInView()) {
			return;
		}
		if (isSplit()) {
			splitMax(false);
		} else {
			closeViewer();
		}
	}
	/**
	 * On a computer (1.1.2.32, Jo; in one column too 1.3.3.5): the title of the file shown can be dragged out of
	 * the window – onto the desktop, into the Finder or another app. Chrome and Edge drop the file
	 * itself (DownloadURL); Safari knows no such drag and drops a link to it. Not for mails.
	 */
	function viewerDragUi() {
		const t = document.querySelector('.fa-viewer-titles');
		const h = viewer.hit;
		const can = !!h && !h.mail && !!(h.path || h.url) && !$('fa-viewer').hidden
			&& !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
		t.draggable = can;
		t.classList.toggle('fa-dragout', can);
		t.title = can ? tr('Drag onto the desktop or into another app') : '';
	}
	function viewerDragStart(e) {
		const h = viewer.hit;
		if (!h || !e.dataTransfer || !e.currentTarget.draggable) {
			e.preventDefault();
			return;
		}
		const url = new URL(davUrl(h), location.href).href;
		const name = String(h.name || 'file').replace(/[:\/]/g, '_');
		e.dataTransfer.effectAllowed = 'copy';
		try {
			e.dataTransfer.setData('DownloadURL', (h.mime || 'application/octet-stream') + ':' + name + ':' + url);
		} catch (er) {
			// a browser without it: the link below
		}
		e.dataTransfer.setData('text/uri-list', url);
		e.dataTransfer.setData('text/plain', url);
	}
	/** The viewer's arrow: × in two columns, unless there is a file to go back to inside it. */
	function viewerBackIcon() {
		const b = $('fa-viewer-back');
		if (!b) {
			return;
		}
		const x = isSplit() && !viewer.prev.length;
		// two columns (1.1.2.48, Jo): no × – closing would only empty the right side; the list is beside it.
		// Back to the file it was opened from stays (an attachment → its mail).
		b.hidden = x;
		if (b.dataset.icon === (x ? 'x' : 'back')) {
			return;
		}
		b.dataset.icon = x ? 'x' : 'back';
		b.innerHTML = x
			? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
			: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
		b.setAttribute('aria-label', tr(x ? 'Close' : 'Back to the search'));
	}
	/** What was open last: opened again when the app starts in two columns. */
	const SPLIT_LAST = 'fundus.app.splitLast';
	function splitRemember(h, mode) {
		try {
			if (h && h.priv) {
				localStorage.removeItem(SPLIT_LAST);   // a private file never opens by itself at the next start (1.3.5.12)
			} else if (h && (h.fileId || h.url) && !h.attachment) {
				const keep = Object.assign({}, h);
				delete keep.snippet;
				delete keep.marks;
				localStorage.setItem(SPLIT_LAST, JSON.stringify({ h: keep, mode, k: lastKey() }));
			} else if (!h) {
				localStorage.removeItem(SPLIT_LAST);
			}
		} catch (e) {
			// not kept
		}
	}
	/*
	 * The file kept for two columns belongs to the list it was read beside (1.2.3.9, Jo: an article read
	 * and closed in one column, then the music list chosen – turned across, the article opened on the
	 * right; turned back, it lay over the albums). While it is open, every list shown is its list; once
	 * it is closed, another list lets it go. Called after each list shown.
	 */
	function splitLastTie() {
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_LAST) || 'null');
			if (!j || !j.h) {
				return;
			}
			const k = lastKey();
			if (!$('fa-viewer').hidden && !viewer.leaving) {
				if (j.k !== k) {
					j.k = k;
					localStorage.setItem(SPLIT_LAST, JSON.stringify(j));
				}
			} else if (j.k !== k) {
				localStorage.removeItem(SPLIT_LAST);
				sizeLog('last file let go (other list)');
			}
		} catch (e) {
			// nothing kept
		}
	}
	/*
	 * The reading place stays when the viewer gets wider or narrower (1.1.2.70, Jo) – dragging the line,
	 * a window made wider, the list put aside or brought back. Kept all the time from the reader's own
	 * scrolling; on a width change it is put back, while the text flows anew (PDF pages are drawn again).
	 * MiniMark tells and takes its place by message (getPos / setPos, MiniMark 1.4.4.5); the other viewers
	 * by the block at the top of the view and how far it is cut off.
	 */
	const keep = { place: null, mm: null, hold: 0, w: 0, mmT: 0, askT: 0 };
	function keepAnchor() {
		const box = $('fa-viewer-frame');
		if (box.scrollTop <= 0) {
			return { top: 0 };
		}
		const r = box.getBoundingClientRect();
		let el = document.elementFromPoint(r.left + r.width / 2, r.top + 6);
		if (!el || !box.contains(el) || el === box) {
			return { frac: box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight) };
		}
		// up to the largest block below the frame that is still only a part of the whole (a PDF page, a paragraph)
		while (el.parentElement && el.parentElement !== box && el.parentElement.offsetHeight < box.scrollHeight * 0.9) {
			el = el.parentElement;
		}
		const e = el.getBoundingClientRect();
		return { el, fy: e.height > 0 ? (r.top - e.top) / e.height : 0, frac: box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight) };
	}
	/*
	 * Paging arrows for the document in the viewer and for the list (1.2.4.13, Jo: the same look and
	 * behaviour everywhere in Fundus – one door; FundusPager, js/collect.js). Before: the viewer had one "back to the top"
	 * button (1.1.2.90), the list two paging arrows (1.2.3.7 music, 1.2.4.11 every list). Now both have the
	 * same two arrows: one page up / down, gliding; held: to the very beginning or end – of the document,
	 * of the whole list on the server. Shown while there is more than fits.
	 */
	(function pagerSetup() {
		const box = $('fa-viewer-frame');
		// ---- the document in the viewer: PDF, text, mail – and MiniMark, which scrolls inside its own page
		// the element scrolling MiniMark's text: one way for app and Nextcloud page (js/collect.js, 1.2.4.16)
		const mmScroller = () => (viewer.mode !== 'md' || box.scrollHeight > box.clientHeight + 8 ? null : window.FundusFrameScroller(mmFrame()));
		const mmScrolled = () => window.FundusFrameScrolled(mmFrame());
		const docEl = () => mmScroller() || box;
		const docLong = (el) => el.scrollHeight > el.clientHeight + 8;
		const vpager = window.FundusPager({
			up: $('fa-totop'),
			down: $('fa-viewdown'),
			onCls: 'fa-totop-on',
			labels: { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') },
			visible: () => !$('fa-viewer').hidden && viewer.mode !== 'filing' && docLong(docEl()),   // a binder's properties: they would lie over its buttons
			canUp: () => docEl().scrollTop > 2,
			canDown: () => { const el = docEl(); return el.scrollTop + el.clientHeight < el.scrollHeight - 2; },
			page: (dir) => { const el = docEl(); window.FundusScroll.by(el, dir * Math.max(120, el.clientHeight - 60)); },
			end: (dir) => {
				const el = docEl();
				if (dir < 0) {
					// MiniMark: everything scrolled in its page glides together – on iPad and iPhone the page
					// itself can be a little off its top besides MiniMark's scrolling part (1.2.2.7)
					const many = el !== box ? mmScrolled() : [];
					(many.length ? many : [el]).forEach((x) => window.FundusScroll.top(x));
				} else {
					window.FundusScroll.end(el);
				}
			},
		});
		const vplace = () => {
			// over the top right of the document (right edge by the style sheet, as before)
			// MiniMark: in the top right corner of its document area, below the toolbar when it is folded out (1.2.4.44)
			const k = viewer.mode === 'md' ? window.FundusFrameDocCorner(mmFrame()) : null;
			if (k) {
				window.FundusPagerAt(vpager, k, window.FundusPagerGap);
				return;
			}
			[vpager.up, vpager.down].forEach((b) => { b.style.right = ''; });
			vpager.place('', box.offsetTop + 12);
		};
		const vupdate = () => {
			vplace();
			$('fa-viewer').style.setProperty('--fa-nav-y', box.offsetTop / 2 + 'px');   // the arrows on the viewer: at the middle of the document
			vpager.update();
		};
		box.addEventListener('scroll', vpager.update, { passive: true });
		// a new document starts at its top; the viewer opening, closing, getting wider
		new MutationObserver(vupdate).observe(box, { attributes: true, attributeFilter: ['class'] });
		new MutationObserver(vupdate).observe($('fa-viewer'), { attributes: true, attributeFilter: ['hidden'] });
		if (window.ResizeObserver) {
			new ResizeObserver(vupdate).observe(box);
		}
		// MiniMark (and pages loading late, PDF pages drawn) tell nothing by themselves: looked at now and then
		let mmHooked = null;
		setInterval(() => {
			if ($('fa-viewer').hidden) {
				return;
			}
			if (viewer.mode === 'md') {
				window.FundusFrameBarWatch(mmFrame(), vupdate);
			}
			const el = mmScroller();
			if (el && el !== mmHooked) {
				mmHooked = el;
				el.addEventListener('scroll', vpager.update, { passive: true });
			}
			vupdate();
		}, 700);
		// sheets to read that scroll a long way (licence) have the same arrows (1.2.4.16); dialogs
		// to fill in (filter, settings, collect …) none (1.2.4.45, Jo: they lay over the saved filters)
		const pageLabels = { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') };
		document.querySelectorAll('#fa-lic .fa-sheet-body').forEach((b) => window.FundusBoxPager(b, pageLabels));

		// ---- the list: over its top right corner, below the head – left of the A–Z bar when that shows
		const lbtn = $('fa-listtop');
		const dbtn = $('fa-listdown');
		if (!lbtn || !dbtn) {
			return;
		}
		// a list longer than the screen, or with more on the server (or the music list with its A–Z bar)
		const paging = () => {
			const az = $('fa-az');
			if (az && !az.hidden) {
				return true;
			}
			const ul = $('fa-results');
			if (!ul || !ul.firstElementChild || ul.firstElementChild.classList.contains('fa-empty')) {
				return false;
			}
			return listMax() > 8 || partLeft(1) || partLeft(-1);
		};
		const pageSize = () => {
			return Math.max(120, window.FundusRows.bottom() - window.FundusRows.top() - 60);   // what shows of the list
		};
		const lpager = window.FundusPager({
			up: lbtn,
			down: dbtn,
			onCls: 'fa-totop-on',
			labels: { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') },
			visible: () => paging() && !$('fa-main').hidden && (isSplit() || $('fa-viewer').hidden),
			// switched off only at the real start or end of the list on the server (1.2.4.10, Jo)
			canUp: () => listY() > 2 || partLeft(-1),
			canDown: () => listY() < listMax() - 8 || partLeft(1),
			page: (dir) => window.FundusScroll.by(listBox(), dir * pageSize(), { steps: true }),
			// held: the window of the list around its first or last entry on the server (1.2.4.11/13)
			// When the start or end is not in the part loaded, that part is loaded first and the page put a
			// screen and a half before it – then it glides there, as in a document (1.2.4.14, Jo: it jumped)
			end: async (dir) => {
				const run = Math.round(listView() * 1.5);
				if (dir < 0) {
					if (partLeft(-1)) {
						await winAt(0, 0);
						listTo(Math.min(run, listMax()));
					}
					window.FundusScroll.by(listBox(), -listY(), { steps: true, whole: true });   // the list: frame by frame, as paging
					return;
				}
				if (!st.partOf && st.offset < st.total) {
					await winAt(Math.max(0, st.total - 1), 0);
					listTo(Math.max(0, listMax() - run));
				}
				window.FundusScroll.by(listBox(), listMax() - listY(), { steps: true, whole: true });
			},
		});
		const above = ['fa-space', 'fa-offer', 'fa-progress'].map($).filter(Boolean);
		const lplace = () => {
			const ul = $('fa-results');
			const head = document.querySelector('.fa-head');
			if (!ul || !head) {
				return;
			}
			// flush with the filter button's right edge (1.2.4.44, Jo); before: the cards' right edge (1.2.4.33)
			const fb = $('fa-filter-btn');
			const fr = fb && fb.offsetParent !== null ? fb.getBoundingClientRect() : null;
			const card = ul.querySelector('.fa-hit');
			let right = fr && fr.width ? fr.right : card ? card.getBoundingClientRect().right : ul.getBoundingClientRect().right;
			const az = $('fa-az');
			if (az && !az.hidden) {
				right = Math.min(right, az.getBoundingClientRect().left - window.FundusPagerGap);   // room to the letters (1.2.4.45, Jo)
			}
			// the head's own height, as for the A–Z bar (azPlace): its place on screen is no measure – on
			// the iPad and iPhone it moved while the list glided and bounced, and the arrows with it (1.2.4.9)
			// below the progress card while it shows, folded or open (1.2.4.19, Jo: the arrows covered it) –
			// its place in the page, not on screen, so the arrows still do not move while the list scrolls
			// 1.2.7.35 (Jo: the arrows stood far below the top): below the progress card only while it can be seen –
			// they go up with it as it scrolls away and then stay below the head; worked out from the list's own
			// scroll position, not from places on screen (which jump while the list bounces)
			lspot.x = Math.round(right - (lbtn.offsetWidth || 44));
			lspot.head = head.offsetHeight;
			lspot.prog = 0;
			// 1.3.1.6: the same for every notice above the list – storage, the template missing, proposals on offer
			above.forEach((c) => {
				if (!c.hidden && c.offsetParent !== null) {
					lspot.prog = Math.max(lspot.prog, c.getBoundingClientRect().bottom - listBox().getBoundingClientRect().top + listY());
				}
			});
			lspot.top = -1;   // placed anew (the left edge may have changed)
			lmove();
		};
		const lspot = { x: 0, head: 0, prog: 0, top: -1 };
		const lmove = () => {
			const top = Math.round(Math.max(lspot.head, lspot.prog - Math.max(0, listY())) + 12);
			if (top !== lspot.top) {
				lspot.top = top;
				lpager.place(lspot.x + 'px', top);
			}
		};
		// Placed only when the layout changes, never while scrolling (1.2.4.9, Jo): the window, the columns
		// and the A–Z bar coming or going (body classes), the viewer, the list or the head changing size.
		const relayout = () => {
			lplace();
			lpager.update();
		};
		listBox().addEventListener('scroll', () => {
			if (lspot.prog > lspot.head) {
				lmove();   // only while there is a progress card to go up with
			}
			lpager.update();
		}, { passive: true });
		window.addEventListener('resize', relayout);
		if (window.ResizeObserver) {
			const ro = new ResizeObserver(relayout);
			ro.observe($('fa-results'));
			ro.observe(document.querySelector('.fa-head'));
			above.forEach((c) => ro.observe(c));   // folded open and shut, other text
		}
		above.forEach((c) => new MutationObserver(relayout).observe(c, { attributes: true, attributeFilter: ['hidden'] }));
		new MutationObserver(relayout).observe($('fa-viewer'), { attributes: true, attributeFilter: ['hidden'] });
		new MutationObserver(() => setTimeout(relayout, 450)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
		new MutationObserver(lpager.update).observe($('fa-results'), { childList: true });
	})();

	function keepPut() {
		const box = $('fa-viewer-frame');
		const p = keep.place;
		if (!p) {
			return;
		}
		if (p.top === 0) {
			box.scrollTop = 0;
		} else if (p.el && box.contains(p.el) && p.el.offsetHeight > 0) {
			const r = box.getBoundingClientRect();
			const e = p.el.getBoundingClientRect();
			box.scrollTop += (e.top + p.fy * e.height) - r.top;
		} else if (p.frac !== undefined) {
			box.scrollTop = p.frac * Math.max(0, box.scrollHeight - box.clientHeight);
		}
	}
	function keepSetup() {
		const box = $('fa-viewer-frame');
		box.addEventListener('scroll', () => {
			if (!keep.hold && viewer.mode !== 'md') {
				keep.place = keepAnchor();
			}
		}, { passive: true });
		if (!window.ResizeObserver) {
			return;
		}
		new ResizeObserver(() => {
			const w = box.clientWidth;
			if (!w || w === keep.w || $('fa-viewer').hidden) {
				keep.w = w;
				return;
			}
			const first = !keep.w;
			keep.w = w;
			if (first) {
				return;
			}
			clearTimeout(keep.hold);
			keep.hold = setTimeout(() => {
				keep.hold = 0;
			}, 600);
			if (viewer.mode === 'md') {
				// MiniMark: once the width has been still for a moment, back to the place it told last
				clearTimeout(keep.mmT);
				keep.mmT = setTimeout(() => {
					const fr = mmFrame();
					if (keep.mm && fr && fr.contentWindow) {
						fr.contentWindow.postMessage({ mmFundus: { setPos: keep.mm } }, location.origin);
					}
				}, 120);
				return;
			}
			keepPut();
			requestAnimationFrame(keepPut);   // once more when the pages have their new height
			setTimeout(keepPut, 250);
		}).observe(box);
	}
	/** MiniMark's place, asked shortly after the reader scrolled there (not while the width changes). */
	function keepMmAsk() {
		clearTimeout(keep.askT);
		keep.askT = setTimeout(() => {
			const fr = mmFrame();
			if (keep.hold || !fr || viewer.mode !== 'md') {
				return;
			}
			mmPosAsk(fr).then((pos) => {
				if (pos && !keep.hold) {
					keep.mm = pos;
				}
			});
		}, 250);
	}
	/*
	 * No page zoom by mouse or trackpad on a computer (1.2.3.39, Jo: the Magic Mouse zoomed the whole
	 * app deep in and it would not come back). Pinch (Safari: gesture events; Chrome/Edge/Firefox: a wheel
	 * with Ctrl) and Ctrl/Cmd + wheel are stopped for the page – heard last, on the window, so the PDF
	 * and picture viewers still zoom their own content first. The same for same-origin pages in the
	 * viewer (MiniMark, Nextcloud). iPhone/iPad keep their zoom (settings row, two fingers).
	 * The double tap on the Magic Mouse or trackpad ("smart zoom"): Chrome asks the page first, by a wheel with Ctrl that does not move
	 * (touchpad_pinch_event_queue.cc) – stopped here like the others, and smartTap() tells the PDF and picture viewers. Safari tells nobody: there
	 * the app stands in a frame, so that it enlarges nothing (src/js/frame).
	 */
	/** Is this wheel a double tap on the mouse or trackpad (1.3.6.65)? A pinch moves, its end cannot be stopped. */
	function smartTap(e) {
		return e.ctrlKey && e.cancelable && !e.deltaX && !e.deltaY;
	}
	function noPageZoom(w) {
		if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
			return;
		}
		if (!w || w.fxNoZoom) {
			return;
		}
		w.fxNoZoom = true;
		['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => w.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
		w.addEventListener('wheel', (e) => {
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
			}
		}, { passive: false });
	}
	/** The zoom row in the account sheet (1.1.2.78): iPhone and iPad only – zoom.js does the work. */
	function zoomSetup() {
		const Z = window.FundusZoom;
		if (!Z || !Z.on) {
			return;
		}
		$('fa-zoomrow').hidden = false;
		const show = () => {
			const z = Z.get();
			$('fa-zoom-reset').textContent = Math.round(z * 100) + ' %';
			$('fa-zoom-out').disabled = z <= Z.steps[0];
			$('fa-zoom-in').disabled = z >= Z.steps[Z.steps.length - 1];
			$('fa-zoom-reset').setAttribute('aria-pressed', z === 1 ? 'true' : 'false');
		};
		const step = (d) => {
			const i = Z.steps.indexOf(Z.get());
			const n = Z.steps[Math.max(0, Math.min(Z.steps.length - 1, i + d))];
			Z.set(n);
			show();
		};
		$('fa-zoom-out').addEventListener('click', () => step(-1));
		$('fa-zoom-in').addEventListener('click', () => step(1));
		$('fa-zoom-reset').addEventListener('click', () => {
			Z.set(1);
			show();
		});
		show();
	}
	function splitRestore() {
		if (!isSplit() || (!$('fa-viewer').hidden && !viewer.leaving)) {
			return;
		}
		if (!sessionOk) {
			// not before the server has answered once: a file loaded straight while signed out brings up
			// the browser's own sign-in dialog (1.2.4.41)
			whenSignedIn(splitRestore);
			return;
		}
		// the entry marked in the list (gold frame) first – what you see is what opens on the right
		// (1.1.2.69, Jo: turned across again after closing upright, nothing opened)
		const mark = document.querySelector('#fa-results .fa-hit.fa-last');
		const li = mark ? mark.closest('li') : null;
		const h = li ? hitOfRow(li) : null;
		const mode = h ? openMode(h) : '';
		if (h && mode) {
			sizeLog('open marked');
			openViewer(h, mode, true);
			return;
		}
		try {
			const j = JSON.parse(localStorage.getItem(SPLIT_LAST) || 'null');
			if (j && j.h && j.mode) {
				sizeLog('open last');
				openViewer(j.h, j.mode, true);
				return;
			}
		} catch (e) {
			// nothing to open
		}
		sizeLog('nothing to open');
	}
	/** The hit shown in a row of the list. */
	function hitOfRow(li) {
		return (li && li.fxHit) || null;
	}
	/** The line between the columns: drag it; double tap / double click: as at first; to the edge: the list aside. */
	function splitBarSetup() {
		const bar = $('fa-split-bar');
		if (!bar) {
			return;
		}
		let id = null;
		let x0 = 0;
		let moved = false;
		let lastTap = 0;
		// The list aside: the tab at the edge is pulled inwards (1.2.3.8, Jo: pulling it did nothing of
		// ours – on the iPad the system's own "back" swipe from the screen's edge took over, went back
		// through the history and left a black screen). Pulled a little way: the list comes back, as
		// with the button. The touch is kept from the system.
		let maxId = null;
		let maxX0 = 0;
		bar.addEventListener('touchstart', (e) => {
			if (split.max) {
				e.preventDefault();
			}
		}, { passive: false });
		bar.addEventListener('pointerdown', (e) => {
			if (split.max && !(e.pointerType === 'mouse' && e.button !== 0)) {
				maxId = e.pointerId;
				maxX0 = e.clientX;
				try {
					bar.setPointerCapture(maxId);
				} catch (er) {
					// moves still come while on the tab
				}
				e.preventDefault();
				return;
			}
			if (split.max || (e.pointerType === 'mouse' && e.button !== 0)) {
				return;
			}
			id = e.pointerId;
			x0 = e.clientX;
			moved = false;
			try {
				bar.setPointerCapture(id);
			} catch (er) {
				// moves still come while on the line
			}
			bar.classList.add('fa-dragging');
			document.body.classList.add('fa-split-drag');
			e.preventDefault();
		});
		bar.addEventListener('pointermove', (e) => {
			if (e.pointerId === maxId) {
				if ((split.right ? maxX0 - e.clientX : e.clientX - maxX0) > 24) {
					maxId = null;
					bar.maxPulled = Date.now();   // the click that follows does not put it aside again
					splitMax(false);
				}
				return;
			}
			if (e.pointerId !== id) {
				return;
			}
			if (Math.abs(e.clientX - x0) > 4) {
				moved = true;
			}
			const w = window.innerWidth;
			const list = split.right ? w - e.clientX : e.clientX;
			split.edge = list < LIST_MIN - 100 && !$('fa-viewer').hidden;
			split.px = Math.min(Math.max(list, LIST_MIN), w - VIEW_MIN);
			splitLayout();
		});
		const end = (e) => {
			if (e.pointerId === maxId) {
				// a tap on the tab (the touch kept from the system brings no click): the list back too
				maxId = null;
				if (e.type === 'pointerup' && split.max) {
					bar.maxPulled = Date.now();
					splitMax(false);
				}
				return;
			}
			if (e.pointerId !== id) {
				return;
			}
			id = null;
			bar.classList.remove('fa-dragging');
			document.body.classList.remove('fa-split-drag');
			if (split.edge) {
				split.edge = false;
				splitMax(true);   // dragged to the edge: the list aside
			} else if (!moved) {
				const now = Date.now();
				if (now - lastTap < 350) {
					split.px = Math.round(window.innerWidth * split.frac);   // double tap: as at first (40 % of the window now)
					splitLayout();
					lastTap = 0;
				} else {
					lastTap = now;
				}
			}
			splitSave();
		};
		bar.addEventListener('pointerup', end);
		bar.addEventListener('pointercancel', end);
		// the list aside: a tap on the tab at the edge brings it back
		bar.addEventListener('click', () => {
			if (split.max && !(bar.maxPulled && Date.now() - bar.maxPulled < 600)) {
				splitMax(false);
			}
		});
	}

	function markLast(path) {
		if (!path) {
			return;
		}
		lastOpened = path;
		try {
			localStorage.setItem(LASTOPEN_KEY, path);
		} catch (e) {
			// kept for this session only
		}
		let follow = null;
		[...$('fa-results').children].forEach((li) => {
			const b = li.querySelector('.fa-hit');
			if (b) {
				b.classList.toggle('fa-last', li.dataset.path === path);
				if (li.dataset.path === path) {
					follow = li;
				}
			}
		});
		// two columns: the list follows the viewer (paging through pictures and music, the next after
		// deleting). 1.1.2.36 (Jo: paging in the player left the list behind on the iPad): the same way
		// the music bar brings its title into sight – below the head, gliding, after the page turn's
		// frame; scrollIntoView did not move the list on the iPad
		// one column: turned on in the viewer, the list behind it follows too, so closing shows that picture;
		// the same with the list aside (1.3.3.3)
		if (follow && (isSplit() || !$('fa-viewer').hidden)) {
			if (listCtl) {
				listCtl.unpark(follow);
			}
			requestAnimationFrame(() => {
				if (follow.isConnected) {
					window.FundusRows.show(follow, false, true);
				}
			});
		}
		// near the end of what is loaded, the next part comes ahead of time: the list behind the viewer (one
		// column, the viewer large) does not scroll and would not load by itself (1.3.3.3)
		if (follow) {
			const at = st.hitList.findIndex((x) => follow.fxHit && entryIs(x, follow.fxHit));
			const dir = at >= st.hitList.length - 8 ? 1 : (at < 8 ? -1 : 0);
			if (dir && partLeft(dir)) {
				listPart(dir);
			} else if (at < 8 && partLeft(-1)) {
				listPart(-1);
			}
		}
	}

	/**
	 * A document with unsaved changes is never replaced without asking (1.2.3.31, Jo: another entry
	 * picked in the list, by click or by ↑/↓, closed it without a word). Every way that opens another
	 * file comes through here: openHit (list, keys) and openViewer (links, favourites, restart …).
	 * true: go on; false: asked – "Close without saving" runs again() (then let through once).
	 */
	function leaveAsked(h, again) {
		if (Date.now() - (viewer.leaveOk || 0) < 3000 || $('fa-viewer').hidden || !viewerDirty() || (h && viewer.hit && viewer.hit.path === h.path)) {
			return true;
		}
		askOpen({
			onGo: () => {
				viewer.leaveOk = Date.now();   // answered: the way on (also when it waits for MiniMark) asks no more
				again();
			},
		});
		return false;
	}

	function openHit(h) {
		if (h.type !== 'folder' && h.type !== 'album' && !leaveAsked(h, () => openHit(h))) {
			return;   // the entry framed in gold stays the open one
		}
		markLast(h.path);
		if (hist && f.q) {
			hist.remember(f.q);   // a hit opened: this search was worth keeping
		}
		if (h.type === 'folder' || h.type === 'album') {
			// One step deeper: the current view goes on the back stack. An album opens like a folder
			// (1.1.0.73): its songs in their order on the album.
			navPush();
			if (h.type === 'album') {
				f.album = h.album.key;
				f.albumName = h.name;
			} else {
				f.folder = h.path;
			}
			f.q = '';
			$('fa-q').value = '';
			qClearUi();
			save();
			updateBack();
			listLeave('in');
			// into an album while music plays (1.1.1.62, Jo): its list marks the song playing now
			search(false).then(() => {
				if (h.type === 'album') {
					markPlaying();
				}
			}).finally(listLeaveEnd);
		} else {
			const mode = openMode(h);
			if (mode) {
				viewer.fromList = true;   // a file from the list: in two columns it fades in (viewerFade)
				openViewer(h, mode);
				viewer.fromList = false;
			} else {
				viewer.fromList = true;
				openInNextcloud(h);
				viewer.fromList = false;
			}
		}
	}

	/*
	 * How a file opens – the one rule for every way (list, link in MiniMark, "Open" after
	 * collecting, favourites) (1.1.0.42): Markdown and program files in MiniMark, pictures, videos,
	 * PDFs and text in Fundus' viewer, Office files in Nextcloud Office; '' – in Nextcloud.
	 */
	function openMode(h) {
		if (is360(h)) {
			// Insta360 files in the 360° viewer (1.2.7.70): its own lean page right in the viewer (1.2.7.76, Jo: the
			// Files page on the way was ugly) – with an older viewer app through Files ('')
			return D.insta360Embed ? '360' : '';
		}
		if (h.mail) {
			return 'mail';   // a mail of a mail account (1.1.1.120): fetched from the mail server
		}
		if ((/\.(md|markdown|mdown)$/i.test(h.name) || h.type === 'code') && D.uid) {
			return 'md';   // program files too: MiniMark shows them with syntax colours
		}
		return showMode(h) || (isOffice(h) && h.fileId > 0 && office.ok !== false ? 'office' : '');
	}

	/*
	 * A file the app cannot show opens in Nextcloud – inside the app (1.1.2.16, Jo): the Nextcloud page
	 * in the viewer, with its back / close button to the list, as a map or a link of a clip does.
	 */
	function openInNextcloud(h) {
		// its folder with the file marked (1.1.2.18): "/f/<id>" asks Nextcloud to open the file, and a file
		// Nextcloud cannot show opens with its details panel – in the narrow app window that is the page
		const dir = h.path ? (dirOf(h.path) || '/') : '';
		// a file with a viewer of its own on the server (an Insta360 file in the 360° viewer, 1.2.7.70): opened with it
		const open = is360(h) ? '&openfile=true' : '';
		openWeb(D.root + (dir ? '/index.php/apps/files/files/' + h.fileId + '?dir=' + encodeURIComponent(dir) + open : '/index.php/f/' + h.fileId), h);
	}
	/**
	 * An Insta360 file for the 360° viewer (1.2.7.70, Jo). First its type: the viewer app registers image/x-insta360
	 * and video/x-insta360 – they exist only while it is installed, and hold also for a renamed file (1.2.7.74);
	 * else, for files read before it came, the ending (.insp, .insv) while the app is on.
	 */
	const no360 = new Set();   // files the 360° viewer could not open (1.2.7.78): ordinary files for this visit
	function is360(h) {
		// only while the viewer app is on: switched off, the file is an ordinary picture or video again
		if (!h || h.type === 'folder' || D.insta360 !== '1' || no360.has(h.fileId)) {
			return false;
		}
		return /^(image|video)\/x-insta360$/i.test(String(h.mime || '')) || /\.(insp|insv)$/i.test(String(h.name || h.path || ''));
	}
	/**
	 * The one rule for steps inside the viewer (1.1.2.59, Jo): whatever is opened from an open viewer
	 * (a link to a map, a page, another file, a mail's attachment) puts the file shown now on the back
	 * stack – in one column and in two. Only a file picked in the list starts afresh. So Back / × is
	 * hidden in two columns only on the top level, never on a step that has one above it.
	 */
	function viewerStepIn(go) {
		if (!leaveAsked(null, () => viewerStepIn(go))) {
			return;   // asked first – the file is not put on the way back before the answer
		}
		if (!viewer.hit || viewer.fromList || $('fa-viewer').hidden || viewer.leaving) {
			go();
			return;
		}
		const step = { h: viewer.hit, mode: viewer.mode, pos: null };
		const fr = viewer.mode === 'md' ? mmFrame() : null;
		if (!fr) {
			const box = $('fa-viewer-frame');
			step.pos = box.scrollTop > 0 ? { top: box.scrollTop } : null;
			viewer.prev.push(step);
			go();
			histSync();
			return;
		}
		// MiniMark tells where the reader is (getPos, MiniMark 1.4.4.5) – at most about 300 ms, then without
		mmPosAsk(fr).then((pos) => {
			step.pos = pos ? { mm: pos } : null;
			viewer.prev.push(step);
			go();
			histSync();
		});
	}
	/** Back one step: the file it came from, at the place it was read (1.1.2.60, Jo: a map from a long Markdown file). */
	function viewerStepBack() {
		const p = viewer.prev.pop();
		openViewer(p.h, p.mode, true);
		viewerPosSet(p.pos);
		histSync();
		histGrown();
	}
	/** MiniMark's reading place: {i, off, y}, or null when it does not answer in time. */
	function mmPosAsk(fr) {
		return new Promise((done) => {
			const id = 'p' + Date.now() + Math.random().toString(36).slice(2, 6);
			const t = setTimeout(() => {
				mmPosWait.delete(id);
				done(null);
			}, 300);
			mmPosWait.set(id, (pos) => {
				clearTimeout(t);
				mmPosWait.delete(id);
				done(pos);
			});
			try {
				fr.contentWindow.postMessage({ mmFundus: { getPos: id } }, location.origin);
			} catch (e) {
				clearTimeout(t);
				mmPosWait.delete(id);
				done(null);
			}
		});
	}
	/**
	 * Back at that place. MiniMark: handed over with setPos as soon as the new frame reports (it holds
	 * the place while pictures load and lets go when the reader moves). Other viewers: tried again while
	 * the file builds up (PDF pages) for a few seconds, until it holds – left alone once the reader scrolls.
	 */
	function viewerPosSet(pos) {
		if (!pos) {
			return;
		}
		if (pos.mm) {
			viewer.mmPos = pos.mm;   // sent by the message handler (mmPosSend)
			return;
		}
		if (!pos.top) {
			return;
		}
		const seq = viewer.seq;
		const box = $('fa-viewer-frame');
		const t0 = Date.now();
		let n = 0, held = 0, stop = false;
		const quit = () => {
			stop = true;
		};
		['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((e) => box.addEventListener(e, quit, { passive: true, once: true }));
		const tick = () => {
			if (stop || seq !== viewer.seq || $('fa-viewer').hidden || n > 60 || Date.now() - t0 > 30000) {
				return;
			}
			n++;
			let ok = false;
			if (box.scrollHeight >= pos.top + box.clientHeight || n > 20) {
				box.scrollTop = pos.top;
				ok = Math.abs(box.scrollTop - pos.top) < 2;
			}
			held = ok ? held + 1 : 0;
			if (held < 6) {
				setTimeout(tick, 150);   // about a second steady
			}
		};
		setTimeout(tick, 60);
	}
	/**
	 * A web page inside the app (1.1.2.16): Nextcloud's own pages (same server) and the map of a photo's
	 * place (OpenStreetMap's map made for showing in other pages). From an open viewer it is a step of
	 * its own – Back returns there; from the list, closing returns to the list.
	 */
	function openWeb(url, h) {
		const t = typeof url === 'string' ? webTarget(url) : url;
		if (!t || t.kind === 'blocked') {
			return;
		}
		const page = Object.assign({ fileId: 0, name: '', title: '', path: '' }, h || {}, { webUrl: t.url, webOrig: t.orig, webKind: t.kind, webMap: !!t.map });
		if (!page.name) {
			page.name = page.title = t.kind === 'nc' ? 'Nextcloud' : t.host;
		}
		if (!page.path && t.kind !== 'nc') {
			page.path = t.host;   // below the title: where the page comes from
		}
		viewerStepIn(() => openViewer(page, 'web'));
	}
	/*
	 * Every link opened from the app stays in the app (1.1.2.19, Jo) – the one door for links: in clips
	 * (MiniMark), mails, a photo's details, the account sheet. Only the share menu ("Open in the browser")
	 * leaves it. What a link may become is decided here, from the parsed address alone – never from text
	 * put together into HTML or script:
	 *  - only web addresses (https, http) open; javascript:, data:, blob:, file: and the like are refused,
	 *    mailto: / tel: are left to the device (null)
	 *  - another site ("site"): in a sandboxed frame – its scripts run in its own origin, which cannot
	 *    reach Fundus; it may not navigate or replace the app, open windows or downloads
	 *  - a page of this Nextcloud ("nc": its apps, a file, the settings): as it is – the same server and sign-in
	 *  - anything else of this server (a file's raw address, a public link's download, the API …):
	 *    "locked" – shown with scripts off and in an origin of its own, so nothing there can act as Fundus
	 *  - http: not encrypted – browsers do not show it inside an https page ("insecure")
	 *  - a map at openstreetmap.org: the map made for other pages, with a marker at the place
	 * Returns { url, orig, kind, host } or null.
	 */
	function webTarget(u) {
		let x;
		try {
			x = new URL(String(u || '').trim(), location.href);
		} catch (e) {
			return { kind: 'blocked' };
		}
		const proto = x.protocol.toLowerCase();
		if (/^(mailto|tel|sms|geo|facetime|maps):$/.test(proto)) {
			return null;   // the device's own app (mail, phone …)
		}
		if (proto !== 'https:' && proto !== 'http:') {
			return { kind: 'blocked' };   // javascript:, data:, blob:, file:, vbscript: …
		}
		const orig = x.href;
		const host = x.hostname;
		if (x.origin === location.origin) {
			const base = new URL((D.root || '') + '/', location.href).pathname.replace(/\/$/, '');
			const rest = x.pathname.startsWith(base + '/') ? x.pathname.slice(base.length) : null;
			const ncPage = rest !== null
				&& /^\/(index\.php\/)?(apps\/[a-z0-9_]+(\/|$)|f\/\d+$|settings\/)/i.test(rest)
				&& !/^\/(index\.php\/)?apps\/fundus\/api\b/i.test(rest)
				&& !/logout/i.test(rest);
			return { url: orig, orig, host, kind: ncPage ? 'nc' : 'locked' };
		}
		if (/(^|\.)openstreetmap\.org$/i.test(host) && !/\/export\/embed\.html$/.test(x.pathname)) {
			const q = x.searchParams;
			let lat = parseFloat(q.get('mlat'));
			let lon = parseFloat(q.get('mlon'));
			let z = 16;
			const m = /map=(\d+)\/(-?[\d.]+)\/(-?[\d.]+)/.exec(x.hash);
			if (m) {
				z = Number(m[1]);
				if (!Number.isFinite(lat)) {
					lat = parseFloat(m[2]);
					lon = parseFloat(m[3]);
				}
			}
			if (Number.isFinite(lat) && Number.isFinite(lon)) {
				const d = 0.004 * Math.pow(2, 16 - Math.max(3, Math.min(19, z)));
				const b = [lon - d, lat - d * 0.6, lon + d, lat + d * 0.6].map((v) => v.toFixed(6)).join(',');
				return { url: 'https://www.openstreetmap.org/export/embed.html?bbox=' + b + '&layer=mapnik&marker=' + lat.toFixed(6) + ',' + lon.toFixed(6), orig, host, kind: 'site', map: true };
			}
		}
		return { url: orig, orig, host, kind: proto === 'http:' ? 'insecure' : 'site' };
	}
	/*
	 * Moving about in a page of this Nextcloud in the viewer (1.3.3.23, Jo, iPad video: settings → Nextcloud's app menu →
	 * Fundus; back in the list one could swipe on out of it and stood in the settings again). Two things went wrong:
	 *
	 * 1. Every link followed in a frame is an entry in the history of the WHOLE window, and it stays there when the frame is
	 *    long gone. On iPhone and iPad as an app nothing may lie in there (rootGuard): iOS' own swipe goes back to it, past
	 *    Fundus. So there the page in the frame changes in place – its links by location.replace, and what the page itself
	 *    writes into the history (Files does, folder by folder) replaces the entry instead of adding one. Nothing is lost by
	 *    it: such a page has no way back of its own in the app, it is left by "‹" (swipeBack.still, 1.2.7.20). In a browser tab
	 *    and on the computer the frame keeps its steps, the browser's Back goes through them.
	 *    Forms sent by a page (rare in Nextcloud) still leave an entry; histGrown() writes that into the size log.
	 *    Not a way out: taking the entries off afterwards by history.go(-n) – they stay as "forward", and iOS swipes there too.
	 * 2. "Fundus" chosen in there opened a second Fundus inside the first – since 1.3.3.18 the whole app, with its own steps in
	 *    the history, and its js/embed.js cleared the mark "this window began with Fundus" (same tab, same storage) that the
	 *    app around it needs. One is in Fundus already: the page is closed instead, on every device (toFundus).
	 *
	 * Set anew for every page the frame gets, and looked for four times a second, because "load" of a Nextcloud page comes
	 * seconds after its bar can be tapped.
	 */
	function ncFrameHold(fr) {
		const held = () => {
			if (!fr.isConnected) {
				clearInterval(t);
				return;
			}
			let w;
			let d;
			try {
				w = fr.contentWindow;
				d = w.document;
				if (!d || d.fxHeld || !/^https?:$/.test(w.location.protocol)) {
					return;
				}
			} catch (e) {
				return;   // not a page of this server (any more)
			}
			d.fxHeld = true;
			if (isFundusPage(w.location)) {
				clearInterval(t);
				toFundus();   // got there without a link (a redirect, a script)
				return;
			}
			if (!nav.mirror) {
				const replace = w.history.replaceState.bind(w.history);
				w.history.pushState = (state, title, url) => replace(state, title, url);
			}
			// last of all, so that the page's own handling of its links comes first
			w.addEventListener('click', (e) => {
				const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
				if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
					|| (a.target && a.target !== '_self') || a.hasAttribute('download') || !/^https?:$/.test(a.protocol)) {
					return;
				}
				if (isFundusPage(a)) {
					e.preventDefault();
					toFundus();
				} else if (!nav.mirror) {
					e.preventDefault();
					w.location.replace(a.href);
				}
			});
		};
		const t = setInterval(held, 250);
		held();
	}
	/** The Fundus page or the app itself (not its settings, its files or its interface). at: a link or a location. */
	function isFundusPage(at) {
		return at.origin === location.origin && /\/apps\/fundus\/?(app|embed|web)?\/?$/.test(at.pathname);
	}
	/** Out of Nextcloud's pages in the viewer, back to where one was in Fundus. */
	function toFundus() {
		while (viewer.prev.length && viewer.prev[viewer.prev.length - 1].h.webKind === 'nc') {
			viewer.prev.pop();   // Nextcloud pages on the way here
		}
		closeViewer();
	}
	/**
	 * A Nextcloud page in the app opens the file's details beside it (1.1.2.17, Jo): closed – the page
	 * is narrow in the app. Nextcloud builds it after loading, so it is looked for for a few seconds.
	 */
	function ncSidebarOff(fr) {
		// 1.1.2.18: watched until the reader does something in the page (then it is theirs) or 20 s are over –
		// 1.1.2.17 looked only 4.5 s, a slow Nextcloud opened the panel later
		let w;
		let doc;
		try {
			w = fr.contentWindow;
			doc = w.document;
		} catch (e) {
			return;   // another server's page
		}
		if (!doc || !doc.documentElement || fr.fxSidebarWatch) {
			return;
		}
		fr.fxSidebarWatch = true;
		let mine = false;
		const close = () => {
			if (mine) {
				return;
			}
			const sb = doc.querySelector('.app-sidebar, #app-sidebar-vue, aside.app-sidebar');
			if (!sb || sb.offsetParent === null) {
				return;
			}
			try {
				const api = w.OCA && w.OCA.Files && w.OCA.Files.Sidebar;
				if (api && typeof api.close === 'function') {
					api.close();
					return;
				}
			} catch (e) {
				// the button below
			}
			const x = doc.querySelector('.app-sidebar__close, .app-sidebar-header__close, [aria-label="Close sidebar"], [aria-label="Seitenleiste schließen"]');
			if (x) {
				x.click();
			}
		};
		const obs = new MutationObserver(close);
		obs.observe(doc.documentElement, { childList: true, subtree: true });
		const stop = () => {
			obs.disconnect();
			fr.fxSidebarWatch = false;
		};
		doc.addEventListener('pointerdown', () => {
			mine = true;   // the reader's own clicks: a panel opened now stays
			stop();
		}, { capture: true, once: true });
		setTimeout(stop, 20000);
		close();
	}
	/** A link to open – inside the app (webTarget). True when taken (also when refused); false: the device's own (mailto: …). */
	function openLinkInApp(u) {
		const t = webTarget(u);
		if (!t) {
			return false;
		}
		if (t.kind === 'blocked') {
			toast(tr('This link cannot be opened.'));
			return true;
		}
		openWeb(t, t.map ? { name: tr('Map'), title: tr('Map') } : null);
		return true;
	}


	const TEXT_MAX = 2 * 1024 * 1024;   // larger text files open in Nextcloud

	/** Shown here: images, video, audio, PDF, text; '' = open in Nextcloud. */
	function showMode(h) {
		const m = String(h.mime || '').toLowerCase();
		if (m.startsWith('image/')) {
			return 'image';
		}
		if (m.startsWith('video/')) {
			return 'video';
		}
		if (m.startsWith('audio/')) {
			return 'audio';
		}
		if (m === 'application/pdf') {
			return 'pdf';
		}
		// Office files are zipped XML ("…openxmlformats-officedocument…", 1.1.0.20): not text – they
		// open in Nextcloud
		if ((m.startsWith('text/') || /(^|[/+])(json|xml)$|yaml|javascript|x-sh|x-php|x-python/.test(m)) && !/officedocument|opendocument|ms-excel|msword|ms-powerpoint/.test(m) && !(h.size > TEXT_MAX)) {
			return 'text';
		}
		return '';
	}

	/*
	 * Word, Excel, PowerPoint and LibreOffice files open in Nextcloud Office (Collabora) inside the
	 * viewer (1.1.0.21): the editor Nextcloud's own iPhone app uses – full screen, without
	 * Nextcloud's page around it, reading and editing. Without Nextcloud Office on the server they
	 * open in Nextcloud as before (office.ok false after the first try said so).
	 */
	const office = { ok: null };
	function isOffice(h) {
		const m = String(h.mime || '').toLowerCase();
		return h.type === 'office' || /officedocument|opendocument|msword|ms-excel|ms-powerpoint|rtf/.test(m);
	}
	/*
	 * Nextcloud Office's own back arrow ("<", Collabora's button "closemobile") is hidden in the
	 * viewer (1.1.0.28): Fundus' Back is the one way out (Office's own led to the server's empty
	 * page). Two ways, both repeated while the frame is there (Collabora loads late and may reload):
	 *  1. Collabora's PostMessage API: "Hide_Button" closemobile, sent to its frame (inside
	 *     Nextcloud Office's page; Fundus has the same address as Nextcloud, which Collabora
	 *     accepts messages from).
	 *  2. A style rule put into Collabora's page – possible with the built-in CODE server, whose
	 *     pages come from Nextcloud's own address.
	 */
	const OFFICE_HIDE_CSS = '[id="closemobile"],[id^="closemobile"],[id$="closemobile"],[id*="-closemobile"],[id*="_closemobile"],'
		+ '[id$="_item_closemobile"],.closemobile,[data-id="closemobile"],[data-command="closemobile"],img[src*="closemobile"],'
		+ '#toolbar-mobile-back,#closebuttonwrapper,#closebutton,.fx-office-hidden{display:none!important}';
	/** Every page inside the frame Fundus may reach (same address), the frame's own first. */
	function officeDocs(fr) {
		const out = [];
		const walk = (f, depth) => {
			let d = null;
			try {
				d = f.contentDocument;
			} catch (e) {
				d = null;   // another address
			}
			if (!d || depth > 3) {
				return;
			}
			out.push({ doc: d, frame: f });
			d.querySelectorAll('iframe').forEach((c) => walk(c, depth + 1));
		};
		walk(fr, 0);
		return out;
	}
	/*
	 * Collabora's back arrow sits at the very left of its top bar (mobile and tablet view). Should
	 * its name have changed (the rule above then misses it), the small control found there is
	 * hidden – only a button-like element no bigger than 80 × 80 in the top left corner.
	 */
	function officeHideCorner(d, diag) {
		const w = d.defaultView;
		if (!w || w.innerWidth < 200 || w.innerWidth >= 600) {
			return;   // only Collabora's phone view: on a tablet the top left holds other controls
		}
		for (const [x, y] of [[18, 20], [24, 26], [14, 14]]) {
			let el = d.elementFromPoint(x, y);
			if (diag && el && !diag.corner) {
				const r = el.getBoundingClientRect();
				diag.corner = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '')
					+ ' ' + Math.round(r.width) + '×' + Math.round(r.height)
					+ (el.parentElement ? ' < ' + el.parentElement.tagName.toLowerCase() + (el.parentElement.id ? '#' + el.parentElement.id : '') : '');
			}
			while (el && el !== d.body && el.tagName !== 'IFRAME') {
				const r = el.getBoundingClientRect();
				const clickable = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.id || el.onclick
					|| /button|btn|toolbutton|unotoolbutton/i.test(el.className && el.className.baseVal !== undefined ? el.className.baseVal : (el.className || ''));
				if (r.width > 80 || r.height > 80) {
					break;
				}
				if (clickable && r.left < 60 && r.top < 70 && (el.textContent || '').trim().length <= 1) {
					el.classList.add('fx-office-hidden');
					el.style.setProperty('display', 'none', 'important');
					return;
				}
				el = el.parentElement;
			}
		}
	}
	/*
	 * Watching Nextcloud Office in the viewer (1.1.0.36):
	 *  - its frame stays hidden behind Fundus' loading card until Collabora reports the document
	 *    loaded ("App_LoadingStatus" / "Document_Loaded", which it sends to Nextcloud Office's page –
	 *    Fundus listens there, same address) – not the server's desert picture with "Built-in CODE
	 *    server is starting" any more; after 40 s at the latest it shows anyway
	 *  - "Hide_Button closemobile" goes to Collabora once it is loaded (and once more 2 s later) –
	 *    before, every 0.7 s for a minute: Collabora redrew its toolbar each time (the icons
	 *    twitched on the computer). Sent from Nextcloud Office's page itself (its own postMessage):
	 *    Collabora takes such orders only from the page it is embedded in
	 *  - the style rule and the top left corner as before (phone view)
	 */
	function officeHideClose(fr, reveal) {
		const t0 = Date.now();
		const seen = new WeakSet();
		let loaded = false;
		const diag = { docs: 0, collabora: false, events: [], corner: '' };
		fr.fxDiag = diag;
		const hideMsg = JSON.stringify({ MessageId: 'Hide_Button', SendTime: Date.now(), Values: { id: 'closemobile' } });
		const sendHide = () => {
			officeDocs(fr).forEach(({ doc }, i) => {
				if (i !== 0) {
					return;
				}
				// from Nextcloud Office's page (its realm): to each frame in it
				doc.querySelectorAll('iframe').forEach((inner) => {
					try {
						doc.defaultView.Function('f', 'm', 'f.contentWindow.postMessage(m, "*")')(inner, hideMsg);
					} catch (e) {
						try {
							inner.contentWindow.postMessage(hideMsg, '*');
						} catch (er) {
							// not ready
						}
					}
				});
			});
		};
		const ready = () => {
			if (loaded) {
				return;
			}
			loaded = true;
			reveal();
			sendHide();
			setTimeout(sendHide, 2000);
		};
		// per page (document): the frame's window object stays the same when its page moves on,
		// but what listened to the page before is gone with it
		const listen = (doc) => {
			const w = doc.defaultView;
			if (!w || seen.has(doc)) {
				return;
			}
			seen.add(doc);
			w.addEventListener('message', (e) => {
				let d = e.data;
				if (typeof d === 'string') {
					try {
						d = JSON.parse(d);
					} catch (er) {
						return;
					}
				}
				const id = d && d.MessageId;
				const st = d && d.Values && d.Values.Status;
				if (id && id !== 'Hide_Button') {
					diag.events.push(id + (st ? ':' + st : ''));
					diag.events = diag.events.slice(-8);
				}
				// loaded: its own report – or, when that came before Fundus listened (on the iPhone),
				// the first word Collabora says about the open document
				if ((id === 'App_LoadingStatus' && (st === 'Document_Loaded' || st === 'Failed'))
					|| id === 'View_Added' || id === 'Views_List' || id === 'Doc_ModifiedStatus') {
					ready();
				}
			});
		};
		const tick = () => {
			if (!fr.isConnected) {
				clearInterval(timer);
				return;
			}
			const docs = officeDocs(fr);
			diag.docs = docs.length;
			docs.forEach(({ doc }, i) => {
				listen(doc);
				if (i === 0) {
					return;   // Nextcloud Office's own page
				}
				diag.collabora = true;
				try {
					if (doc.head && !doc.getElementById('fundus-hide-close')) {
						const st = doc.createElement('style');
						st.id = 'fundus-hide-close';
						st.textContent = OFFICE_HIDE_CSS;
						doc.head.appendChild(st);
					}
					// Collabora's back arrow (named "toolbar-mobile-back" in its phone view – seen with
					// Jo's iPhone, 1.1.0.37): hidden on the element itself, which beats any rule of
					// Collabora's own
					// and its "Close document" × of the computer view (#closebuttonwrapper, 1.1.0.39)
					doc.querySelectorAll('#toolbar-mobile-back, [id="closemobile"], #closebuttonwrapper, #closebutton, .fx-office-hidden').forEach((el) => {
						el.style.setProperty('display', 'none', 'important');
					});
					officeHideCorner(doc, diag);
				} catch (e) {
					// page changing just now
				}
			});
			if (!loaded && Date.now() - t0 > 40000) {
				ready();   // no word from Collabora: shown anyway
			}
			if (!docs.length && Date.now() - t0 > 3000) {
				ready();   // Nextcloud Office's page not reachable here: no word can come
			}
		};
		const timer = setInterval(tick, 500);
		tick();
	}
	async function officeUrl(h) {
		const res = await fetch(D.root + '/ocs/v2.php/apps/richdocuments/api/v1/document?format=json', {
			method: 'POST',
			credentials: 'same-origin',
			cache: 'no-store',
			headers: { requesttoken: await csrf(), 'OCS-APIREQUEST': 'true', Accept: 'application/json', 'Content-Type': 'application/json' },
			body: JSON.stringify({ fileId: h.fileId }),
		});
		if (res.status === 404 || res.status === 501) {
			// the route is missing: no Nextcloud Office here (a missing file answers inside OCS)
			const j = await res.json().catch(() => null);
			if (!j || !j.ocs) {
				office.ok = false;
			}
			throw new Error('HTTP ' + res.status);
		}
		const j = await res.json().catch(() => null);
		const url = j && j.ocs && j.ocs.data && j.ocs.data.url;
		if (!res.ok || !url) {
			throw new Error('HTTP ' + res.status);
		}
		office.ok = true;
		return url;
	}

	// ------------------------------------------------------------- back

	/**
	 * Back: entering a folder and opening a file are steps the back button (in the header,
	 * swipe back, Android's back key, Esc) undoes – one at a time, like in a browser.
	 */
	// the back stack (Back – one door, 1.2.4.26: navBack); viewer: the open file is a step of it (one column)
	const nav = { stack: [], pos: [], snap: [], viewer: false, guarded: false, lastBack: 0, lastBackHow: '', hist: 0, goPending: 0, goHold: 0, goT: 0, goWatch: 0, mirror: true, reloadTo: '', before: false };
	/*
	 * One step deeper (a folder, an album): the view so far goes on the back stack – with the place
	 * in its list (1.1.1.5): Back shows the same rows again, not the top (Jo: the artists began at A
	 * again after a jump to R).
	 */
	/*
	 * A new list comes in softly (1.1.3.5, Jo: "every change animated – one door"). One step deeper (a
	 * folder, an album, the music list) slides in from the right, Back from the left – like pages –
	 * in both layouts, also in the left column of two. Any other new list (filter, search) fades in,
	 * except while typing, where it would flicker. Without motion wanted (system setting): at once.
	 */
	function listMove() {
		const dir = listMove.want;
		listMove.want = '';
		listLeaveEnd();
		const ul = $('fa-results');
		if (!ul || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		if (dir === 'in' || dir === 'back') {
			const dx = dir === 'in' ? 56 : -56;
			ul.animate([{ transform: 'translateX(' + dx + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
				{ duration: 320, easing: 'cubic-bezier(.22, .8, .24, 1)' });
		} else if (document.activeElement !== $('fa-q')) {
			ul.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
		}
	}
	listMove.want = '';
	/*
	 * The list shown goes out at once when the next one must first come from the server (1.2.3.9, Jo:
	 * back from an album after a restart changed hard – the songs stood still until the albums were
	 * there). Out to the left when going deeper, to the right going back, like a page; the new list
	 * then slides in from the other side (listMove), which ends this. Without motion wanted: nothing.
	 */
	function listLeave(dir) {
		const ul = $('fa-results');
		if (ul && ul.fxLeave) {
			return;   // already out of sight (pushed out by a swipe): it stays out, not shown again to go out
		}
		if (!ul || !ul.children.length || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const dx = dir === 'in' ? -56 : 56;
		ul.fxLeave = ul.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + dx + 'px)', opacity: 0 }],
			{ duration: 180, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
		clearTimeout(listLeave.t);
		listLeave.t = setTimeout(listLeaveEnd, 8000);   // no answer at all: the old list shows again
	}
	/** The list out of sight at once, where a swipe has pushed it (no sliding of its own); listMove ends it. */
	function listHold() {
		const ul = $('fa-results');
		listLeaveEnd();
		if (!ul || !Element.prototype.animate) {
			return;
		}
		ul.fxLeave = ul.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
		sizeLog('list held (swipe)');   // measuring aid (1.2.3.27)
		clearTimeout(listLeave.t);
		listLeave.t = setTimeout(listLeaveEnd, 8000);
	}
	function listLeaveEnd() {
		const ul = $('fa-results');
		if (ul && ul.fxLeave) {
			ul.fxLeave.cancel();
			ul.fxLeave = null;
			sizeLog('list shown again');   // measuring aid (1.2.3.27)
		}
	}
	/*
	 * Measuring aid (1.2.3.27, Jo: after Back the list stayed black for about 8 s on the iPad; here it
	 * could not be made to happen): what the list column shows 0.3, 1.5, 4 and 8.5 s after a Back –
	 * the list's own state and what lies on top in its middle.
	 */
	function backProbe() {
		clearTimeout(backProbe.t);
		const steps = [300, 1500, 4000, 8500];
		let i = 0;
		const look = () => {
			const ul = $('fa-results');
			const main = $('fa-main') || document.body;
			const r = main.getBoundingClientRect();
			const x = Math.round(r.left + Math.min(150, r.width / 2));
			const y = Math.round(window.innerHeight * 0.6);
			const el = document.elementFromPoint(x, y);
			const li = el && el.closest('#fa-results > li');
			const what = !el ? 'nothing' : li ? (li.classList.contains('fx-parked') ? 'PARKED row' : 'row “' + li.textContent.trim().slice(0, 18) + '”')
				: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 2).join('.') : '');
			const cs = getComputedStyle(ul);
			sizeLog('after back +' + steps[i] + ' ms: list op ' + cs.opacity + (ul.fxLeave ? ' HELD' : '') + ' anims ' + (ul.getAnimations ? ul.getAnimations().length : '?')
				+ (ul.style.transform ? ' moved ' + ul.style.transform : '') + ' rows ' + ul.children.length + ' y ' + Math.round(listY()) + '/' + listBox().scrollHeight
				+ ' at ' + x + ',' + y + ': ' + what);
			i++;
			if (i < steps.length) {
				backProbe.t = setTimeout(look, steps[i] - steps[i - 1]);
			}
		};
		backProbe.t = setTimeout(look, steps[0]);
	}

	function navPush() {
		listMove.want = 'in';   // the next list slides in from the right (1.1.3.5)
		nav.stack.push({ ...f });
		nav.pos.push(listPos());
		const sn = listSnap();
		nav.snap.push(sn);
		// measuring aid (1.2.3.26): kept for Back, or why not
		sizeLog('deeper: list ' + (sn ? 'kept (' + sn.rows.length + ' rows' + (st.searching ? ', more loading' : '') + ')' : 'NOT kept (' + (st.shownKey !== lastKey() ? 'another list shown' : 'empty') + ')'));
	}
	/*
	 * The list as it stands, kept for Back (1.1.1.7, Jo: going back took seconds): its rows (with
	 * their covers, already loaded) and what is known of it. Back puts them in again at once –
	 * nothing is asked of the server.
	 */
	function listSnap(empty) {   // empty: also a list without entries (a binder with tabs only, 1.3.2.1)
		// the rows shown are this search's – also while more of it is still loading (1.2.3.26, Jo: Back
		// showed a black list for seconds – a long list was loading its next rows, nothing was kept, and
		// Back had to wait for the server); the answer on its way is dropped by the next search
		if (st.shownKey !== lastKey() || (!empty && !$('fa-results').children.length)) {
			return null;
		}
		return {
			key: lastKey(), rows: [...$('fa-results').children], hitList: st.hitList.slice(), base: st.base, offset: st.offset,
			total: st.total, more: st.more, marks: st.marks, alpha: st.alpha, counts: st.counts, sig: st.sig, lastQs: st.lastQs, partOf: st.partOf, end: { ...st.end },
		};
	}
	function listUnsnap(sn) {
		if (!sn || sn.key !== lastKey()) {
			return false;
		}
		st.rowsKept = false;
		st.seq++;   // an answer still on its way (the album's) is not wanted any more
		if (st.ctrl) {
			st.ctrl.abort();
		}
		setSearching(false);
		Object.assign(st, {
			hitList: sn.hitList, base: sn.base, offset: sn.offset, total: sn.total, more: sn.more, marks: sn.marks,
			alpha: sn.alpha, counts: sn.counts, sig: sn.sig, lastQs: sn.lastQs, partOf: sn.partOf || 0, end: sn.end || {}, sig0: st.sig0 + 1, shownKey: sn.key, failed: false, shownQ: f.q,
		});
		$('fa-results').replaceChildren(...sn.rows);
		listMove();
		window.FundusFav.paint($('fa-results'));   // its stars as the favourites stand now (1.1.1.56)
		[...$('fa-results').children].forEach((li) => {
			const b = li.querySelector('.fa-hit');
			if (b) {
				b.classList.toggle('fa-last', li.dataset.path === lastOpened);
			}
		});
		renderChips();
		pickPaint();
		pickKeep();
		renderSheet();
		azDraw();
		if (listCtl) {
			listCtl.check();
		}
		return true;
	}
	/** The first row in sight: its place in the list and its distance from where rows begin to be seen. */
	function listPos() {
		const top = window.FundusRows.top();
		const rows = $('fa-results').children;
		for (let i = 0; i < rows.length; i++) {
			const r = rows[i].getBoundingClientRect();
			if (r.bottom > top + 1) {
				const h = rows[i].fxHit;   // the entry itself: after deleting or a change on the server its place is another (1.3.3.13)
				return { idx: st.base + i, dy: r.top - top, h: h ? { type: h.type, fileId: h.fileId, path: h.path, album: h.album && { key: h.album.key } } : null };
			}
		}
		return null;
	}
	/** A row brought to dy below all that stays at the top of the list. */
	function scrollRow(li, dy) {
		if (!li) {
			return;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		const top = window.FundusRows.top();
		listTo(listY() + li.getBoundingClientRect().top - top - dy);
	}

	/*
	 * The search term in the narrow field (1.1.2.64, Jo): when it does not fit while the field is not being
	 * typed in, it shows shortened in the middle ("Summer … 2019"). The field keeps the whole term; the
	 * short form lies over it and lets taps through. Updated whenever the field's size or text changes.
	 */
	function qShortSetup() {
		const inp = $('fa-q');
		const row = inp.closest('.fa-search-row');
		const el = document.createElement('span');
		el.className = 'fa-qshort';
		el.hidden = true;
		el.setAttribute('aria-hidden', 'true');
		row.appendChild(el);
		const ctx = document.createElement('canvas').getContext('2d');
		let raf = 0;
		const draw = () => {
			raf = 0;
			const v = inp.value;
			const avail = inp.clientWidth - 2;
			const cs = getComputedStyle(inp);
			ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
			const w = (t) => ctx.measureText(t).width;
			if (document.activeElement === inp || !v || avail <= 0 || w(v) <= avail) {
				el.hidden = true;
				inp.classList.remove('fa-qhide');
				return;
			}
			// the most characters that fit, half from the start and half from the end
			let lo = 0, hi = v.length;
			const cut = (n) => v.slice(0, Math.ceil(n / 2)).trimEnd() + ' … ' + v.slice(v.length - Math.floor(n / 2)).trimStart();
			while (lo < hi) {
				const mid = Math.ceil((lo + hi) / 2);
				if (w(cut(mid)) <= avail) {
					lo = mid;
				} else {
					hi = mid - 1;
				}
			}
			el.textContent = cut(lo);
			el.style.left = inp.offsetLeft + 'px';
			el.style.top = inp.offsetTop + 'px';
			el.style.width = inp.clientWidth + 'px';
			el.style.height = inp.offsetHeight + 'px';
			el.style.font = ctx.font;
			el.hidden = false;
			inp.classList.add('fa-qhide');
		};
		const soon = () => {
			if (!raf) {
				raf = requestAnimationFrame(draw);
			}
		};
		// every way the term is set (a picked search, the start, a step back …): through the field's value
		const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
		Object.defineProperty(inp, 'value', {
			configurable: true,
			get() {
				return d.get.call(this);
			},
			set(v) {
				d.set.call(this, v);
				soon();
			},
		});
		inp.addEventListener('focus', draw);
		inp.addEventListener('blur', soon);
		inp.addEventListener('input', soon);
		if (window.ResizeObserver) {
			new ResizeObserver(soon).observe(inp);   // the field gliding narrower, a turned device, two columns
		}
		window.addEventListener('resize', soon);
		soon();
	}
	function qClearUi() {
		$('fa-q-clear').hidden = $('fa-q').value === '';
	}

	function updateBack() {
		$('fa-back').hidden = nav.stack.length === 0;
		histSync();   // the browser's history follows the stack (1.2.4.29)
	}

	async function restore(s, pos, sn) {
		listMove.want = 'back';   // the list before slides back in from the left (1.1.3.5)
		const fromAlbum = !!album();
		Object.assign(f, s);
		$('fa-q').value = f.q || '';
		qClearUi();
		save();
		updateBack();
		if (listUnsnap(sn)) {
			// the list as it was, at once; then at its place
			if (pos) {
				scrollRow(rowOf(pos.h) || rowOf(st.hitList[pos.idx - st.base]), pos.dy);
			} else {
				listTo(0);
			}
			if (fromAlbum && musicPlays()) {
				markPlayingSoon();
			}
			return;
		}
		listLeave('back');   // not kept (e.g. after a restart): the list goes out while the one before loads
		try {
			st.holdAt = pos && (pos.idx > 0 || pos.dy < -2) ? pos : null;   // back at the entry it was left at: the window around it
			await search(false);
		} finally {
			listLeaveEnd();
		}
		if (fromAlbum && musicPlays()) {
			markPlayingSoon();
		}
	}
	/**
	 * Back out of an album the mark goes to the title playing (1.1.1.58) – only while one plays: with
	 * nothing playing the list stayed no longer where it was but jumped to the title played last
	 * (#7, Jo 1.2.3.28; 1.2.4.17).
	 */
	function musicPlays() {
		return !!(music.el && !music.el.paused);
	}
	/** markPlaying once the browser has put the page where it stood for this step of the history. */
	function markPlayingSoon(h) {
		setTimeout(() => requestAnimationFrame(() => markPlaying(h)), 0);
		// once more a little later: Safari on the iPhone may put the page back only after its slide
		setTimeout(() => markPlaying(h), 450);
	}

	/*
	 * Out of the player or an album back in a music list (1.1.1.58, Jo): the mark of
	 * the current entry goes to what plays now – the song, or the album it belongs to (album and
	 * artist lists) – and is brought into sight if it is in the list.
	 */
	function markPlaying(shown, follow) {
		const h = shown || music.h;
		// every music list: A–Z lists, an opened album's songs (1.1.1.59, Jo: not only with the A–Z bar)
		if (!h || !(h.fileId > 0) || !kinds().includes('audio')) {
			return;
		}
		const rows = [...$('fa-results').children];
		const li = rows.find((l) => l.dataset.path === h.path)
			|| rows.find((l) => l.fxHit && l.fxHit.type === 'album' && l.fxHit.album
				&& ((l.fxHit.album.ids || []).includes(h.fileId) || (h.ak && l.fxHit.album.key === h.ak)));
		if (!li || !li.dataset.path) {
			return;
		}
		// follow (the next title in the music bar): brought into sight only when the mark was in sight –
		// a list scrolled elsewhere by hand stays where it is
		let bring = true;
		if (follow) {
			const was = document.querySelector('#fa-results .fa-hit.fa-last');
			const r = was ? was.getBoundingClientRect() : null;
			bring = !!r && r.bottom > 0 && r.top < window.innerHeight;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		markLast(li.dataset.path);
		if (bring) {
			window.FundusRows.show(li, false, !!follow);   // the next title: gliding; above the music bar
		}
	}

	/* ---------------------------------------------------------------- ↑/↓ where the pointer is (1.2.3.28) */
	const keyAt = { x: -1, y: -1, frame: null };   // the mouse pointer: where, and in which page of the viewer
	/*
	 * The keys – one register (1.3.3.5, after MiniMark's): every key of the app is entered here with a name, and
	 * one listener asks the entries in this order; the first that takes a key ends it. tools/code_check.js
	 * reports any other keydown listener on the document or window (kind "key"). By 1.3.3.4 there were four again.
	 *   frame: also while the keys are in a page inside the viewer (MiniMark, a mail);
	 *   first(e): asked on the way down, before what has the focus hears the key (a video, the browser's own).
	 */
	const KEYS = [
		{ name: 'save (⌘S)', run: keySave, first: () => true, only: true },
		{ name: 'play / pause (Space, media keys)', run: keyPlay, first: (e) => !!e.target && e.target.tagName === 'VIDEO' },
		{ name: 'before / after (← →, media keys)', run: keyPage, first: (e) => !!e.target && e.target.tagName === 'VIDEO', frame: true },
		{ name: 'list and document (↑ ↓)', run: keyArrows, frame: true },
		{ name: 'find (⌘F)', run: keyFind },
		{ name: 'close, one at a time (Esc)', run: keyEsc },
		{ name: 'open the marked entry (Enter)', run: keyList },
	];
	function keyRun(e, doc, down) {
		const k = KEYS.find((x) => (doc === document || x.frame) && (down ? !!x.first && x.first(e) : !x.only) && x.run(e, doc));
		if (k) {
			e.preventDefault();
			if (down || doc !== document) {
				e.stopPropagation();
			}
		}
	}
	function keysSetup() {
		document.addEventListener('keydown', (e) => keyRun(e, document, true), true);
		document.addEventListener('keydown', (e) => keyRun(e, document, false));
	}
	/*
	 * cmd+Q IN THE SAFARI WEB APP ON THE MAC (Jo, 26.12.2026; solved with MiniMark 1.4.5.4, taken over in
	 * 1.3.4.3; confirmed by Jo on his Mac the same day).
	 *
	 * THE CAUSE. In a browser macOS gets cmd+Q (cmd+H, cmd+M, cmd+W, cmd+,) only when no page has called preventDefault() on
	 * it. MiniMark did, in its reading mode, for every cmd key it does not know. Fundus gives MiniMark the keys as soon as a
	 * Markdown document is shown (focusDoc, so that the arrows scroll it) – also at the start, when the last document comes
	 * back by itself, and after gear → settings in Nextcloud → "Fundus", when the document below is shown again. In all these
	 * cases cmd+Q was dead until something took the keys out of MiniMark: the search field, or another program and back.
	 * THE SOLUTION is in MiniMark (sysKey in its index.html). Here nothing had to change.
	 * THE RULE. No key handler of Fundus or of a page inside it calls preventDefault() on a key it does not use itself.
	 * Test: tests/ui/quit_key.js (every kind of document and dialog; fails with MiniMark 1.4.5.3).
	 *
	 * THE WRONG WAY, not to be tried again: 1.3.4.1 looked for the fault in WHO HAS THE FOCUS (document.hasFocus() is false after
	 * the settings) and gave it to an invisible element in place of every blur(). It cured nothing and was taken back in 1.3.4.2.
	 * It had only been measured with a text file open, never with a Markdown document.
	 *
	 * HOW IT WAS FOUND, should it come back: 1.3.4.2 wrote every cmd and cmd+Q the page heard into the size log. While the app could
	 * not be quit nothing was heard at all, although the key was pressed – so a page inside had kept it. (Aid removed in 1.3.5.0.)
	 */
	/** A page inside the viewer hears its keys itself: the entries marked "frame" are asked first there. */
	function keysFrame(w) {
		w.addEventListener('keydown', (e) => keyRun(e, w.document, false), true);
	}
	/** ⌘S / Ctrl+S while a MiniMark document is open (1.1.2.76, Jo): saved by MiniMark – the browser's own
	 *  "save page" never opens. Inside MiniMark's frame the keys go to MiniMark anyway. */
	function keySave(e) {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 's') {
			return false;
		}
		const fr = viewer.mode === 'md' && !$('fa-viewer').hidden ? mmFrame() : null;
		if (!fr) {
			return false;
		}
		fr.contentWindow.postMessage({ mmFundus: { save: true } }, location.origin);
		return true;
	}
	/** The hit of the row marked in the list; null: none. */
	function entryLast() {
		const li = lastOpened ? [...$('fa-results').children].find((x) => x.dataset.path === lastOpened) : null;
		return li ? hitOfRow(li) : null;
	}
	/** ↑/↓ in the list with one column: the mark goes on, Enter opens (the file would lie over the list). */
	async function entryMark(dir) {
		const cur = entryLast();
		const all = entryList(true);
		const t = cur ? entryNear(cur, dir, { any: true }) || await entryFind(cur, dir, { any: true }) : all[dir > 0 ? 0 : all.length - 1];
		const li = rowOf(t);
		if (!li || !li.dataset.path || !$('fa-viewer').hidden) {
			return;
		}
		if (listCtl) {
			listCtl.unpark(li);
		}
		const a = document.activeElement;
		markLast(li.dataset.path);
		window.FundusRows.show(li, li === $('fa-results').firstElementChild && !partLeft(-1));
		if (a && a.closest && a.closest('#fa-results')) {
			li.querySelector('.fa-hit').focus({ preventScroll: true });   // Enter opens the marked row
		}
	}
	/** ↑/↓: over the viewer – or with nothing else in sight – what it shows scrolls; in the list the entry
	 *  before / after (two columns: opened, one: marked). A field, a dialog or a video keep their keys. */
	function keyArrows(e, doc) {
		const dir = e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0);
		if (!dir || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing) {
			return false;
		}
		if (document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		const inViewer = !listInView() || (shown('fa-viewer') && split.keys === 'viewer');
		const a = doc.activeElement;
		// the viewer's find field gets the cursor by itself when a document opens from a search: while its
		// list of words is closed, ↑/↓ follow the pointer as everywhere (1.2.3.33, Jo: ↓ opened that list,
		// a PDF did not scroll)
		const listShut = (inp) => {
			const box = inp.parentElement && inp.parentElement.querySelector('.fhist');   // MiniMark's list of words
			return !box || box.hidden;
		};
		const findIdle = (a === $('fa-find-q') && !(findHist && findHist.isOpen()))
			|| (doc !== document && !!a && a.id === 'q' && !!a.closest('#findbar') && listShut(a));   // MiniMark's find field
		const typing = !findIdle && !!(a && (/^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(a.tagName) || a.isContentEditable));
		// a field of the app itself (search, tags) keeps its keys; text in the viewer (MiniMark) only while
		// the pointer is over it – then the caret moves as in any text
		if (typing && (doc === document || inViewer)) {
			return false;
		}
		if (inViewer) {
			return keyScroll(dir, e.repeat);
		}
		if (!entryList(true).length) {
			return false;
		}
		if (!isSplit()) {
			entryMark(dir);
		} else if (entryLast() || shown('fa-viewer')) {
			entryGo(dir, { list: true });
		} else if (entryList().length) {
			openHit(entryList()[0]);
		}
		return true;
	}
	/** Scrolls what lies under the pointer in the viewer one step, as the arrow keys do there. */
	function keyScroll(dir, repeat) {
		const frame = $('fa-viewer-frame');
		let doc = document;
		let el = null;
		if (keyAt.frame && frame.contains(keyAt.frame)) {
			try {
				doc = keyAt.frame.contentWindow.document;
				el = doc.elementFromPoint(keyAt.x, keyAt.y);
			} catch (err) {
				doc = null;
			}
		} else if (keyAt.x >= 0) {
			el = document.elementFromPoint(keyAt.x, keyAt.y);
			if (el instanceof HTMLIFrameElement && frame.contains(el)) {
				try {
					doc = el.contentWindow.document;
					const r = el.getBoundingClientRect();
					el = doc.elementFromPoint(r.width / 2, r.height / 2);
				} catch (err) {
					el.focus();   // another site's page: it takes the keys from now on
					return true;
				}
			}
		}
		if (!doc) {
			return false;
		}
		const view = doc.defaultView;
		const canScroll = (x) => {
			if (x === doc.scrollingElement || x === doc.body) {
				return doc.scrollingElement.scrollHeight > doc.scrollingElement.clientHeight + 1;
			}
			const oy = view.getComputedStyle(x).overflowY;
			return (oy === 'auto' || oy === 'scroll' || oy === 'overlay') && x.scrollHeight > x.clientHeight + 1;
		};
		let box = el;
		while (box && box.nodeType === 1 && !canScroll(box)) {
			box = box.parentElement;
		}
		if (!box && doc === document) {
			// the pointer on a part of the viewer that does not scroll (its bar): what the viewer shows
			box = [frame, ...frame.querySelectorAll('*')].find((x) => x.clientHeight > 80 && canScroll(x)) || null;
		}
		if (!box && doc !== document && canScroll(doc.scrollingElement)) {
			box = doc.scrollingElement;
		}
		if (!box) {
			return false;
		}
		if (box === doc.body) {
			box = doc.scrollingElement;
		}
		box.scrollBy({ top: dir * 40, behavior: repeat ? 'auto' : 'smooth' });
		return true;
	}
	/** The pointer back over the list: another site's page in the viewer gives the keys back (they
	 *  cannot be heard inside it). */
	function keysOutOfFrame() {
		const a = document.activeElement;
		if (!(a instanceof HTMLIFrameElement) || !$('fa-viewer').contains(a)) {
			return;
		}
		try {
			if (a.contentWindow.document) {
				return;   // a page of this server: its keys are heard there
			}
		} catch (err) {
			a.blur();
		}
	}

	/* ---------------------------------------------------------------- keyboard (1.1.0.42) */
	const SHEETS = ['fa-ask', 'fa-collect', 'fa-folders', 'fa-filter', 'fa-acct', 'fa-bm', 'fa-lic', 'fa-share'];
	const shown = (id) => !!$(id) && !$(id).hidden;
	/** ⌘F / Ctrl+F: Fundus' find bar in a PDF or text file (not the browser's, which cannot look
	 *  into a PDF's pages, 1.1.0.34); in the list the search field. A dialog open: the browser's. */
	function keyFind(e) {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'f'
			|| document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		if (shown('fa-viewer')) {
			if (!findCan()) {
				return false;
			}
			pdfFindToggle(true);
			return true;
		}
		barFocus($('fa-q'));
		$('fa-q').select();
		return true;
	}
	/*
	 * ESC CLOSES WHAT LIES ON TOP, ONE AT A TIME (Jo, 1.3.6.34: "this kind of dialog should always be closed by Esc, the one of the selection of several
	 * cards, too"): a small question or choice, a dialog, the photo details, the find bar, the viewer, the sheets, and last the selection of cards
	 * (escRest; rule 14 in 15-select.js). Whoever adds something that opens over the page: FundusAsk, FundusPlace.menu and the dialogs of js/props
	 * hear Esc themselves; a small box of its own goes into SMALL, with the button that means "no".
	 */
	const SMALL = [['.fa-hintpop', '.fa-hintpop-no'], ['.fx-swipe-pop', '.fx-swipe-no']];
	function keyEsc(e) {
		if (volPop && e.key === 'Escape') {
			volClose();   // the volume first
			return true;
		}
		if (e.key !== 'Escape') {
			return false;
		}
		const small = SMALL.map(([box, no]) => document.querySelector(box + ' ' + no)).find(Boolean);
		if (small) {
			small.click();
		} else if (shown('fa-ask')) {
			closeSheet('fa-ask');
		} else if (shown('fa-folders') && fold.onTake) {
			const done = fold.onTake;   // the folder picker over the collect sheet: it first
			fold.onTake = null;
			closeSheet('fa-folders');
			done(null);
		} else if (shown('fa-collect')) {
			if (!collect) {
				closeSheet('fa-collect');
			} else if (!collect.escape()) {
				collect.close();   // a note with text asks first
			}
		} else if (isSplit() && ['fa-folders', 'fa-filter', 'fa-acct'].some(shown)) {
			closeSheet(['fa-folders', 'fa-filter', 'fa-acct'].find(shown));   // two columns: the list's sheet first
		} else if (!viewerEsc()) {
			const id = ['fa-lic', 'fa-folders', 'fa-filter', 'fa-acct', 'fa-bm', 'fa-share'].find(shown);   // the top one first
			if (id) {
				closeSheet(id);
			} else {
				pickEnd();
			}
		}
		return false;   // as before: the browser may still do its own (leaving full screen …)
	}
	/** Esc heard in a page inside the viewer: nothing of the viewer to close – the selection. */
	function escRest() {
		if (!viewerEsc()) {
			pickEnd();
		}
	}
	/** Esc for the viewer, wherever the key was heard (also inside MiniMark and the 360° viewer; 1.3.3.5). */
	function viewerEsc() {
		if (!shown('fa-viewer')) {
			return false;
		}
		if (exif.open) {
			exifToggle(false);   // the photo details first, the viewer with the next Esc
		} else if (pdfQ.open) {
			pdfFindToggle(false);   // the find field first, the file with the next Esc
		} else if (viewer.prev.length || !isSplit()) {
			closeViewer();   // two columns: only back to the file it came from (1.1.2.48)
		} else if (!listInView()) {
			listShow();   // the list put aside comes back; beside it nothing is closed
		} else {
			return false;
		}
		return true;
	}
	/** ←/→ in the viewer: the entry before/after, whatever is shown – also in a video clicked into (1.1.0.61;
	 *  before, the arrows sought in it there). */
	function keyPage(e, doc = document) {
		const media = e.key === 'MediaTrackNext' || e.key === 'MediaTrackPrevious';
		if (media) {
			return e.key === 'MediaTrackPrevious' ? vidPrev() : mediaNext();
		}
		if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing
			|| !shown('fa-viewer') || pdfZoomed() || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		const a = doc.activeElement;
		// MiniMark: while reading; written in, the arrows move the caret. Office, web pages, the 360° viewer keep theirs
		const read = doc !== document && viewer.mode === 'md' && !$('fa-viewer-edit').classList.contains('fa-editing');
		// a program file is shown in a text field – while only read it takes no keys (1.3.3.15, Jo: pages as a note does)
		if (a && ((/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(read && a.id === 'source')) || a.getAttribute('role') === 'slider')) {
			return false;
		}
		if (doc !== document && viewer.mode !== 'mail' && !read) {
			return false;
		}
		if (doc === document && a && a.isContentEditable) {
			return false;
		}
		entryGo(e.key === 'ArrowLeft' ? -1 : 1);
		return true;
	}
	/** m:ss or h:mm:ss */
	function clock(sec) {
		if (!isFinite(sec) || sec < 0) {
			return '0:00';
		}
		sec = Math.floor(sec);
		const h = Math.floor(sec / 3600);
		const m = Math.floor((sec % 3600) / 60);
		const s = String(sec % 60).padStart(2, '0');
		return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s;
	}
	/**
	 * Fundus' player for music (1.1.0.69; look of 1.1.0.70, Jo's choice "4"): a free bar with what is
	 * loaded (light), what has played (gold) and the position as a dot that is always there – tap or
	 * drag it –, the time played and left below, then ⏮ play/pause ⏭ and sound on/off. All through the
	 * one way of the viewer: play/pause as Space and the media keys (vidPlay), ⏮ ⏭ as the media keys
	 * (vidPrev: first to the start; mediaNext).
	 */
	function playerBar(m) {
		const el = (tag, cls) => {
			const x = document.createElement(tag);
			x.className = cls;
			return x;
		};
		const bar = el('div', 'fa-player');
		const ico = (name) => '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">' + {
			play: '<path fill="currentColor" d="M8 5v14l11-7z"/>',
			pause: '<path fill="currentColor" d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>',
			prev: '<path fill="currentColor" d="M6 5h2.2v14H6zM19 5v14L9.2 12z"/>',
			next: '<path fill="currentColor" d="M15.8 5H18v14h-2.2zM5 5l9.8 7L5 19z"/>',
			on: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
			off: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
		}[name] + '</svg>';
		const track = el('div', 'fa-player-track');
		track.setAttribute('role', 'slider');
		track.setAttribute('aria-label', tr('Position'));
		const buf = el('div', 'fa-player-buf');
		const done = el('div', 'fa-player-done');
		const dot = el('div', 'fa-player-dot');
		track.append(buf, done, dot);
		const times = el('div', 'fa-player-times');
		const tNow = el('span', '');
		const tLeft = el('span', '');
		times.append(tNow, tLeft);
		const btn = (cls, label, html, fn) => {
			const b = el('button', 'fa-player-btn ' + cls);
			b.type = 'button';
			if (label) {
				b.setAttribute('aria-label', tr(label));
			}
			if (html) {
				b.innerHTML = html;
			}
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				fn();
			});
			return b;
		};
		const play = btn('fa-player-play', '', '', () => {
			if (!vidPlay()) {
				const pr = m.paused ? m.play() : (m.pause(), null);
				if (pr && pr.catch) {
					pr.catch(() => {});
				}
			}
		});
		const prev = btn('', 'Previous file', ico('prev'), () => vidPrev());
		const next = btn('', 'Next file', ico('next'), () => mediaNext());
		// 15 s back / on (1.1.0.83, Jo's "B"): a circle arrow with 15 in it; never past the start or the end
		// as Apple's (1.1.0.84, Jo): an almost closed circle, a filled arrow head at the top, 15 bold inside
		const jumpIco = (fwd) => '<svg width="32" height="32" viewBox="0 0 28 28" aria-hidden="true">'
			+ '<g' + (fwd ? ' transform="matrix(-1 0 0 1 28 0)"' : '') + '>'
			+ '<path d="M14.6 4.05A10 10 0 1 1 8.6 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
			+ '<path d="M10.6 4.05 15 1.3v5.5z" fill="currentColor"/></g>'
			// in the middle of the circle (14/14) – 1.1.0.88: the baseline guess sat low on the iPhone
			+ '<text x="14" y="14.7" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="currentColor" font-family="system-ui, -apple-system, sans-serif">15</text></svg>';
		const jump = (sec) => {
			const d = m.duration;
			m.currentTime = Math.max(0, Math.min(isFinite(d) && d > 0 ? d - 0.25 : m.currentTime + sec, m.currentTime + sec));
		};
		const back15 = btn('fa-player-jump', '15 seconds back', jumpIco(false), () => jump(-15));
		const fwd15 = btn('fa-player-jump', '15 seconds on', jumpIco(true), () => jump(15));
		// volume (1.1.1.9): a slider pill opens above it; where a page cannot set the volume (iPhone,
		// iPad) it only mutes
		const vol = btn('fa-player-vol', '', '', () => {
			if (volSettable) {
				volOpen(vol);
			} else {
				m.muted = !m.muted;
			}
		});
		// repeat: off → the list → this title → off (1.1.0.70)
		const rep = btn('fa-player-rep', '', '', () => {
			repeatNext();
			drawRep();
		});
		const drawRep = () => {
			const r = repeatMode();
			rep.dataset.mode = r;
			// Jo's choice "B": off grey, on gold with a dot below; one title: with a 1 in it
			rep.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
				+ (r === 'shuffle'
					? '<path d="M3 7h3.5c2 0 3.2.9 4.3 2.6l2.4 4.8c1.1 1.7 2.3 2.6 4.3 2.6H21M18 14l3 3-3 3M3 17h3.5c1.4 0 2.4-.5 3.2-1.3M14 8.3c.8-.8 1.8-1.3 3.2-1.3H21M18 4l3 3-3 3"/>'
					: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>')
				+ (r === 'one' ? '<path d="M11.2 10.2l1.3-1v6" stroke-width="1.6"/>' : '') + '</svg>'
				+ '<span class="fa-player-repdot" aria-hidden="true"></span>';
			const label = { off: 'Repeat: off', all: 'Repeat: the list', one: 'Repeat: this title', shuffle: 'Shuffle' }[r];
			rep.setAttribute('aria-label', tr(label));
			rep.title = tr(label);
			rep.dataset.tip = tr(label);   // the tip shown on hover follows at once
		};
		drawRep();
		// Jo's "B" (1.1.0.83): the five big ones in a row, volume and repeat below at the sides
		const row = el('div', 'fa-player-row');
		row.append(prev, back15, play, fwd15, next);
		// below play/pause a pill with a little spectrum (Jo's "A", 1.1.0.84): it moves while playing
		const pill = el('div', 'fa-player-eq');
		pill.setAttribute('aria-hidden', 'true');
		for (let i = 0; i < 7; i++) {
			pill.appendChild(el('span', ''));
		}
		// favourites only (1.1.1.2): between the pill and repeat; grey when the list has none
		const fav = btn('fa-player-fav', 'Favourites only', '', () => {
			if (fav.disabled) {
				return;
			}
			try {
				localStorage.setItem(FAVONLY_KEY, favOnly() ? '0' : '1');
			} catch (e) {
				// stays as it is
			}
			favDraw();
		});
		fav.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.3 6-.9z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'
			+ '<span class="fa-player-repdot" aria-hidden="true"></span>';
		const sub = el('div', 'fa-player-sub');
		sub.append(vol, pill, fav, rep);
		favDraw(fav);
		bar.append(track, times, row, sub);

		let drag = null;   // the position while the dot is dragged
		const draw = () => {
			const d = m.duration;
			const t = drag !== null ? drag : m.currentTime;
			const known = isFinite(d) && d > 0;
			const pct = known ? Math.min(100, (t / d) * 100) : 0;
			done.style.width = pct + '%';
			dot.style.left = pct + '%';
			let b = 0;
			try {
				for (let i = 0; i < m.buffered.length; i++) {
					if (m.buffered.start(i) <= m.currentTime + 0.5) {
						b = Math.max(b, m.buffered.end(i));
					}
				}
			} catch (e) {
				b = 0;
			}
			buf.style.width = (known ? Math.min(100, (b / d) * 100) : 0) + '%';
			tNow.textContent = clock(t);
			tLeft.textContent = known ? '−' + clock(d - t) : '';
			track.setAttribute('aria-valuenow', String(Math.round(t)));
			const paused = m.paused || m.ended;
			pill.classList.toggle('fa-player-eq-on', !paused);
			if (play.dataset.state !== String(paused)) {
				play.dataset.state = String(paused);
				play.innerHTML = ico(paused ? 'play' : 'pause');
				play.setAttribute('aria-label', tr(paused ? 'Play' : 'Pause'));
			}
			const muted = m.muted || m.volume === 0;
			if (vol.dataset.state !== String(muted)) {
				vol.dataset.state = String(muted);
				vol.innerHTML = ico(muted ? 'off' : 'on');
				vol.setAttribute('aria-label', tr(volSettable ? 'Volume' : (muted ? 'Sound on' : 'Sound off')));
			}
		};
		// smooth while playing (timeupdate comes only four times a second)
		let raf = 0;
		let lastTick = 0;
		const tick = () => {
			lastTick = performance.now();
			draw();
			raf = !m.paused && bar.isConnected ? requestAnimationFrame(tick) : 0;
		};
		/*
		 * The frame loop back after the page was out of sight (1.1.1.80, Jo: the player ran as in slow
		 * motion after it had lain in the background – on the desktop and on Android). The
		 * browser had dropped the waiting frame; the loop counted as running and was never asked for
		 * again, so only the four time updates a second moved the bars. Now: no frame for a while
		 * while playing and in sight → the loop starts afresh.
		 */
		const revive = () => {
			if (!m.paused && bar.isConnected && !document.hidden && performance.now() - lastTick > 300) {
				if (raf) {
					cancelAnimationFrame(raf);
				}
				raf = requestAnimationFrame(tick);
			}
		};
		// the player of the music may outlive this bar (1.1.0.75): when the page goes, the bar lets go of
		// it (1.1.2.21 – before it waited for the music's next event after that, and a paused title opened
		// again and again gathered listeners that each kept a whole old page)
		const ac = new AbortController();
		viewerOnGone(() => {
			ac.abort();
			if (raf) {
				cancelAnimationFrame(raf);
				raf = 0;
			}
		});
		const on = (ev, fn) => {
			m.addEventListener(ev, () => {
				if (bar.isConnected) {
					fn();
				}
			}, { signal: ac.signal });
		};
		['loadedmetadata', 'durationchange', 'progress', 'pause', 'ended', 'volumechange', 'seeked'].forEach((ev) => on(ev, draw));
		on('timeupdate', () => {
			draw();
			revive();
		});
		document.addEventListener('visibilitychange', revive, { signal: ac.signal });
		on('play', () => {
			if (!raf) {
				raf = requestAnimationFrame(tick);
			}
		});
		// tap or drag on the bar: to that place (released: the music goes on from there)
		const at = (x) => {
			const r = track.getBoundingClientRect();
			const d = m.duration;
			return isFinite(d) && d > 0 ? Math.max(0, Math.min(1, (x - r.left) / r.width)) * d : 0;
		};
		track.addEventListener('pointerdown', (e) => {
			e.stopPropagation();
			track.setPointerCapture(e.pointerId);
			drag = at(e.clientX);
			bar.classList.add('fa-player-drag');
			draw();
		});
		track.addEventListener('pointermove', (e) => {
			if (drag !== null) {
				drag = at(e.clientX);
				draw();
			}
		});
		const end = () => {
			if (drag === null) {
				return;
			}
			try {
				m.currentTime = drag;
			} catch (err) {
				// not seekable yet
			}
			drag = null;
			bar.classList.remove('fa-player-drag');
			draw();
		};
		track.addEventListener('pointerup', end);
		track.addEventListener('pointercancel', end);
		draw();
		return bar;
	}

	/** The video or sound file shown in the viewer (its player), or null – the media keys act only then
	 *  (1.1.0.65: with a photo they do nothing). */
	function viewerVideo() {
		if (!shown('fa-viewer') || (viewer.mode !== 'video' && viewer.mode !== 'audio')) {
			return null;
		}
		return $('fa-viewer-frame').querySelector(viewer.mode);
	}
	/**
	 * Play / pause / step for the shown video – the one way for Space, the keyboard's media keys and
	 * the system's media controls (1.1.0.62). A second toggle within 300 ms is the same press arriving
	 * twice (some systems send a key and a media command for it): ignored.
	 */
	const vidCtl = { at: 0 };
	function vidPlay(want) {
		const v = viewerVideo() || musicBehind();
		if (!v) {
			return false;
		}
		const now = Date.now();
		if (want === undefined) {
			if (now - vidCtl.at < 300) {
				return true;
			}
			want = v.paused || v.ended;
		}
		vidCtl.at = now;
		if (want) {
			const pr = v.play();
			if (pr && pr.catch) {
				pr.catch(() => {});
			}
		} else {
			v.pause();
		}
		return true;
	}
	/** Space or the play/pause media key on a video in the viewer: play / pause (1.1.0.61/62) – also
	 *  when the video itself has the focus (its own reaction is held back, else it would toggle twice). */
	function keyPlay(e) {
		const media = e.key === 'MediaPlayPause' || e.key === 'MediaPlay' || e.key === 'MediaPause' || e.key === 'MediaStop';
		if ((e.key !== ' ' && !media) || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.repeat
			|| !(viewerVideo() || (media && musicBehind())) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)
			|| document.activeElement.isContentEditable || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		return vidPlay(e.key === 'MediaPlay' ? true : (e.key === 'MediaPause' || e.key === 'MediaStop' ? false : undefined));
	}
	/**
	 * The system's media controls (keyboard media keys on the Mac and on Windows, headphones, the
	 * control centre) act on the shown video: play, pause, next / previous = the next / previous photo
	 * or video, as ← →. Registered once; outside the video viewer they do nothing.
	 */
	function mediaSessionSetup() {
		const ms = navigator.mediaSession;
		if (!ms || !ms.setActionHandler) {
			return;
		}
		const set = (a, fn) => {
			try {
				ms.setActionHandler(a, fn);
			} catch (e) {
				// this action is not known here
			}
		};
		set('play', () => vidPlay(true));
		set('pause', () => vidPlay(false));
		set('stop', () => vidPlay(false));
		set('nexttrack', mediaNext);
		set('previoustrack', vidPrev);
		// the lock screen shows ⏮ ⏭ instead of the 10-second jumps only while no jump is offered
		// (1.1.1.74, Jo); the bar there moves the position
		set('seekbackward', null);
		set('seekforward', null);
		set('seekto', (d) => {
			const v = viewerVideo() || musicBehind();
			if (v && d && isFinite(d.seekTime)) {
				v.currentTime = d.seekTime;
			}
		});
	}
	/**
	 * "Previous" of the media keys / controls (1.1.0.63): first back to the start of the video, from
	 * there (within the first second) to the photo or video before – as music players do. ← stays a
	 * plain step back.
	 */
	function vidPrev() {
		const v = viewerVideo();
		if ((!v || document.hidden) && music.el && (musicBehind() || v === music.el)) {
			return musicPrev();   // the music in the background (1.1.0.75)
		}
		if (!v || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		if (v.currentTime > 1) {
			v.currentTime = 0;
		} else if (viewer.mode === 'audio' && repeatMode() === 'shuffle' && !shuf.back.length) {
			v.currentTime = 0;   // shuffle goes back the way it came: nothing before this one
		} else if (PAGED.includes(viewer.mode)) {
			entryGo(-1, { play: viewer.mode === 'audio', music: true });   // music: the title before starts at once (1.1.0.70)
		}
		return true;
	}
	/** ⏭: the next one – while a video or music is shown; music: the next title starts at once (1.1.0.70). */
	function mediaNext() {
		const v = viewerVideo();
		// screen off (lock screen ⏭): the same player goes on, the big player follows when the screen
		// is back (1.1.1.74 – a new player started there may be refused by iOS)
		if ((!v || document.hidden) && music.el && (musicBehind() || v === music.el)) {
			musicStep(1, { play: true, wrap: repeatMode() === 'all' });   // the music in the background (1.1.0.75)
			return true;
		}
		if (!v || !PAGED.includes(viewer.mode) || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		entryGo(1, { play: viewer.mode === 'audio', music: true, wrap: viewer.mode === 'audio' && repeatMode() === 'all' });
		return true;
	}
	/*
	 * Repeat for music (1.1.0.70): off (to the end of the list, then stop), the list (after the last title
	 * the first again), one title (it starts again). Kept in this browser.
	 */
	const REPEAT_KEY = 'fundus.app.repeat';
	const REPEATS = ['off', 'all', 'one', 'shuffle'];
	/*
	 * Favourites only (1.1.1.2, the star in the player): only the list's favourites play – the end of
	 * a title, ⏭ ⏮, swipe, keys, shuffle and the music in the background alike. A list without
	 * favourites plays all (the star is grey then).
	 */
	const FAVONLY_KEY = 'fundus.app.favonly';
	function favOnly() {
		try {
			return localStorage.getItem(FAVONLY_KEY) === '1';
		} catch (e) {
			return false;
		}
	}
	const isFav = (x) => x.fileId > 0 && window.FundusFav.isOn(x.fileId, x.pinned);   // from the store (1.1.1.56)
	const hasFav = (list) => list.some((x) => showMode(x) === 'audio' && isFav(x));
	/** Which titles of this queue may play next. */
	function musicFilter(q) {
		const fav = favOnly() && (!!q.favs || hasFav(q.list));
		return (x) => !!x && showMode(x) === 'audio' && (!fav || isFav(x));
	}
	/*
	 * The music's queue – the one door for what plays next and before (1.3.3.15, Jo): the big player, the music bar,
	 * the media keys, ← →, a swipe, the end of a title, repeat, shuffle and "4 of 12" all ask here. It is the list the
	 * title was opened from, whatever the list beside the player shows by now, and goes on from the title itself: the
	 * last one known is the cursor, the server gives what follows. q.list: the titles known in a row around the one
	 * playing; q.edge: the entries at its ends (also ones that are no music); q.end: nothing more that way; q.base:
	 * the place of the first (null: not known).
	 *
	 * THE RULES OF THE MUSIC – each asked for by Jo, each with a test (tests/ui/music_queue.js):
	 *  1. The music goes on in the list it was started from, also when the list beside or behind it shows something else.
	 *     (Until 1.3.3.14 the big player asked the list on the screen: searched for something else, it fell silent at the
	 *     end of the title – two columns only, one column went on.)
	 *  2. Two columns: ← → in the player turn through the music's list, not through the list beside it (25.12.2026).
	 *  3. Opened from another list, the title playing goes on with that one (1.1.0.88).
	 *  4. Started in the middle of a long list it goes on to the list's end; repeat starts with the list's real first title.
	 *  5. Shuffle draws from the whole list, each title once before a new round; back goes the way it came.
	 *  6. Favourites only: the others are passed, however far away the next favourite is; a list without any plays all.
	 *  7. A list with pictures too, and still shown: ← → go through all of them, the end of a title to the next title.
	 * What comes next is fetched while a title plays (queueAhead): with the screen off, iOS lets the music go on only when
	 * the next title is there at once – never make musicEnded wait for the server when it can be avoided.
	 */
	function queueHere() {
		const all = entryList(true);
		const list = all.filter((x) => showMode(x) === 'audio');
		return {
			lk: JSON.stringify([f.q, f.type, f.folder, f.from, f.to, f.span, f.sort, f.afield, f.album, f.fav]), key: st.shownKey,
			list, edge: { [-1]: all[0], 1: all[all.length - 1] }, end: { ...st.end }, qs: st.lastQs || '', total: st.total, more: st.more,
			pure: list.length === all.length, base: st.partOf ? null : st.base, f: { ...f }, label: album() ? f.albumName : '',
		};
	}
	/** The queue for a title that opens: kept while the player turns on, else the list it was picked from, else the music's own. */
	function queueFor(h) {
		const kept = viewer.queueKeep;
		viewer.queueKeep = null;
		if (kept) {
			return kept;
		}
		if (st.shownKey === lastKey() && imgIndex(entryList(), h) >= 0) {
			return queueHere();
		}
		return music.q && imgIndex(music.q.list, h) >= 0 ? music.q
			: { lk: '', key: '', list: [h], edge: {}, end: { [-1]: true, 1: true }, qs: '', total: 1, more: false, pure: false, base: null, f: null, label: '' };
	}
	/** The title is the queue's place now; one from elsewhere (shuffle): its surroundings are asked for when needed. */
	function queueAt(q, h) {
		if (imgIndex(q.list, h) < 0) {
			Object.assign(q, { list: [h], edge: { [-1]: h, 1: h }, end: { [-1]: !q.qs, 1: !q.qs }, base: null });
		}
	}
	/** An answer of the server as the queue's titles. */
	function queuePart(q, d) {
		const list = d.hits.filter((x) => showMode(x) === 'audio');
		q.pure = q.pure && list.length === d.hits.length;
		return list;
	}
	function queueSet(q, d) {
		Object.assign(q, { list: queuePart(q, d), edge: { [-1]: d.hits[0], 1: d.hits[d.hits.length - 1] },
			end: { [-1]: !d.offset && !d.partOf, 1: !d.rest }, base: d.partOf ? null : d.offset, total: d.partOf ? q.total : d.total });
	}
	/** More of the queue behind (1) or in front of (-1) what is known; one after the other. */
	async function queueMore(q, dir) {
		while (q.run) {
			await q.run.catch(() => {});
		}
		const e = q.edge[dir];
		if (q.end[dir] || !e || !q.qs) {
			q.end[dir] = true;
			return;
		}
		q.run = listAsk(q.qs, { ...cursorOf(dir > 0 ? 'after' : 'before', e), limit: 50 });
		try {
			const d = await q.run;
			if (q.edge[dir] !== e) {
				return;   // the queue went elsewhere meanwhile
			}
			if (d.cursor === false || !d.hits.length) {
				q.end[dir] = true;
				return;
			}
			const add = queuePart(q, d).filter((x) => imgIndex(q.list, x) < 0);
			q.list = dir > 0 ? q.list.concat(add) : add.concat(q.list);
			q.edge[dir] = d.hits[dir > 0 ? d.hits.length - 1 : 0];
			q.end[dir] = dir > 0 ? !d.rest : !d.partOf && !d.offset;
			if (d.partOf) {
				q.base = null;
			} else {
				q.base = dir > 0 ? d.offset + d.hits.length - q.list.length : d.offset;
				q.total = d.total;
			}
		} finally {
			q.run = null;
		}
	}
	/** Favourites only: does the queue hold any, also where it is not known yet? */
	async function queueFavs(q) {
		if (hasFav(q.list)) {
			return true;
		}
		if (q.end[1] && q.end[-1]) {
			return false;
		}
		if (q.favs === undefined) {
			q.favs = (await listAsk(q.qs, { ...queueFavAsk(q), limit: 1 })).total > 0;
		}
		return q.favs;
	}
	/** The queue's question for its favourites alone. */
	function queueFavAsk(q) {
		const type = (new URLSearchParams(q.qs).get('type') || '').split(',').filter(Boolean);
		return { type: type.includes('pinned') ? type.join(',') : type.concat('pinned').join(','), fav: 'only' };
	}
	/** The next (1) or previous (-1) title among those known; null: none there. */
	function queueNear(q, h, dir) {
		if (repeatMode() === 'shuffle') {
			return dir < 0 ? shuf.back[shuf.back.length - 1] || null : (q.rnd && sameHit(q.rnd.of, h) && musicFilter(q)(q.rnd.t) ? q.rnd.t : null);
		}
		if (favOnly() && !hasFav(q.list) && q.favs === undefined && !(q.end[1] && q.end[-1])) {
			return null;   // not known yet whether there are favourites: asked first
		}
		const i = imgIndex(q.list, h);
		const rest = dir > 0 ? q.list.slice(i + 1) : q.list.slice(0, Math.max(0, i)).reverse();
		return rest.find(musicFilter(q)) || null;
	}
	/** The same, asking the server on; wrap: past the end the first (last) one of the whole list. */
	async function queueNext(q, h, dir, wrap) {
		if (repeatMode() === 'shuffle') {
			return queueNear(q, h, dir) || (dir > 0 ? shufflePick(q, h) : null);
		}
		if (favOnly()) {
			await queueFavs(q);
		}
		queueAt(q, h);
		for (let n = 0, cur = h, over = false; n < 60; n++) {
			const t = cur ? queueNear(q, cur, dir) : (dir > 0 ? q.list : q.list.slice().reverse()).find(musicFilter(q));
			if (t) {
				return t;
			}
			if (!q.end[dir]) {
				await queueMore(q, dir);
				continue;
			}
			if (!wrap || over) {
				return null;
			}
			over = true;
			cur = null;
			if (!q.end[-dir]) {
				// repeat: the list's own beginning (end), not that of the part known (1.3.3.15)
				queueSet(q, await listAsk(q.qs, { offset: dir > 0 ? 0 : Math.max(0, q.total - 50), limit: 50 }));
			}
		}
		return null;
	}
	/** Is there anything to turn to that way? */
	function queueLeft(q, h, dir) {
		if (repeatMode() === 'shuffle') {
			return dir > 0 ? q.total > 1 : shuf.back.length > 0;
		}
		return !!queueNear(q, h, dir) || !q.end[dir];
	}
	/** "4 of 12": the title's place in the queue; '' – not known. */
	function queueText(q, h) {
		const i = imgIndex(q.list, h);
		if (i < 0 || q.base === null || (q.list.length < 2 && q.end[1] && q.end[-1])) {
			return '';
		}
		if (q.pure) {
			return tr('{n} of {all}', { n: fmtN(q.base + i + 1), all: fmtN(q.total) + (q.more ? '+' : '') });
		}
		return q.end[-1] ? tr('{n} of {all}', { n: i + 1, all: q.list.length + (q.end[1] ? '' : '+') }) : '';
	}
	/*
	 * Shuffle (1.1.0.77): the titles of the list in a random order, each once, then a new round. ⏮
	 * goes back the way it came. The one way for the viewer and the music in the background.
	 * A long list (1.3.3.15): out of the whole of it, not only of what is loaded – a part from a random place is asked
	 * for. Picked ahead of time (queueAhead), so the next title is there at once, also with the screen off.
	 */
	const shuf = { done: new Set(), back: [] };
	const hitKey = (h) => String(h.fileId || h.path);
	/** The title left for another by shuffle: it was played; ⏮ comes back to it. */
	function shuffleLeave(h, dir) {
		if (dir > 0) {
			shuf.done.add(hitKey(h));
			shuf.back.push(h);
		} else {
			const t = shuf.back.pop();
			if (t) {
				shuf.done.delete(hitKey(t));
			}
		}
	}
	async function shufflePick(q, cur) {
		const any = (l) => (l.length ? l[Math.floor(Math.random() * l.length)] : null);
		const fav = favOnly() && await queueFavs(q);
		const ok = musicFilter(q);
		const left = (l) => l.filter((x) => ok(x) && !shuf.done.has(hitKey(x)) && !sameHit(x, cur));
		const whole = q.end[1] && q.end[-1];
		let total = q.total;
		const part = async (offset) => {
			const d = await listAsk(q.qs, { ...(fav ? queueFavAsk(q) : {}), offset, limit: 30 });
			total = d.total;
			return left(d.hits);
		};
		for (let round = 0; round < 2; round++) {
			let t = whole ? any(left(q.list)) : null;
			if (!whole) {
				if (fav) {
					t = any(await part(0));
				}
				for (let n = 0; n < 5 && !t && total > 0; n++) {
					t = any(await part(Math.floor(Math.random() * Math.max(1, total - 15))));
				}
				for (let o = 0; o < total && !t; o += 30) {
					t = any(await part(o));   // nearly all played: the ones left are looked up
				}
			}
			if (t) {
				return t;
			}
			shuf.done.clear();   // all played: a new round, not starting with the one just heard
		}
		return null;
	}
	/** What comes next is made ready while this one plays: at the edge of what is known the next part, with shuffle the pick. */
	function queueAhead(q, h) {
		if (repeatMode() === 'shuffle') {
			if (!q.rnd || !sameHit(q.rnd.of, h)) {
				q.rnd = null;
				shufflePick(q, h).then((t) => {
					q.rnd = t ? { of: h, t } : null;
				}).catch(() => {});
			}
			return;
		}
		const i = imgIndex(q.list, h);
		[1, -1].forEach((dir) => {
			if (!q.end[dir] && (dir > 0 ? q.list.length - 1 - i : i) < 3) {
				queueMore(q, dir).then(() => {
					if (viewer.queue === q && viewer.mode === 'audio') {
						imgNavFresh();
					}
				}).catch(() => {});
			}
		});
	}
	function repeatMode() {
		try {
			const r = localStorage.getItem(REPEAT_KEY);
			return REPEATS.includes(r) ? r : 'off';
		} catch (e) {
			return 'off';
		}
	}
	function repeatNext() {
		const r = REPEATS[(REPEATS.indexOf(repeatMode()) + 1) % REPEATS.length];
		try {
			localStorage.setItem(REPEAT_KEY, r);
		} catch (e) {
			// not kept
		}
		return r;
	}
	/** A title has played to its end: the same again, the next one, or (at the end, without repeat) stop. */
	function musicEnded(m) {
		// Screen off or another app in front (1.1.1.73, Jo: on the iPhone the music stopped at the end
		// of a title now and then): the next title goes into the same player, as for the music behind
		// the list – a new player started without a tap is refused by iOS there. The viewer follows
		// when the screen is back (musicViewerSync).
		if (document.hidden || $('fa-viewer').hidden || viewer.mode !== 'audio' || viewerVideo() !== m) {
			if (m === music.el) {
				// in the background (1.1.0.75): the same again, the next title of its album, or stop
				if (repeatMode() === 'one') {
					m.currentTime = 0;
					m.play().catch(() => {});
				} else {
					musicStep(1, { play: true, wrap: repeatMode() === 'all', ended: true });
				}
			}
			return;
		}
		const r = repeatMode();
		if (r === 'one') {
			m.currentTime = 0;
			vidPlay(true);
			return;
		}
		entryGo(1, { play: true, music: true, wrap: r === 'all', again: true });
	}
	/*
	 * Music in the background (1.1.0.75): the title playing goes on when the viewer closes and a new
	 * search starts, until another title is started. Its queue is the list it was started from (an
	 * album: its songs in their order). Below the list a bar (Jo's choice "1"): the cover – back to
	 * that list –, title and album, ⏮ play/pause ⏭, a gold line for the position. Media keys, repeat
	 * and the end of a title work on it as in the viewer.
	 */
	const music = { el: null, h: null, q: null };
	function sameHit(a, b) {
		return !!a && !!b && (a.fileId ? a.fileId === b.fileId : a.path === b.path);
	}
	/** The music playing (or paused) while the viewer does not show it – what the media keys and the bar act on. */
	function musicBehind() {
		return music.el && !viewerVideo() ? music.el : null;
	}
	/** The album a music hit belongs to, from its line in the list (for keeping the picture). */
	function albumOf(h) {
		const t = musicTags(h);
		return t.album ? (t.album + '\n' + t.artist).toLowerCase() : '';
	}
	/** The covers of the titles before and after are fetched now, so paging shows them at once. */
	function musicPreload(h) {
		const q = viewer.queue;
		queueAhead(q, h);
		const list = q.list;
		const i = imgIndex(list, h);
		const keep = [];
		const ok = musicFilter(q);
		[1, -1].forEach((dir) => {
			for (let j = i + dir, n = 0; list[j] && n < 2; j += dir) {
				if (ok(list[j])) {
					n++;
					if (list[j].thumb === '@' && list[j].fileId > 0) {
						const im = new Image();
						im.src = coverUrl(list[j], 800);
						keep.push(im);
					}
				}
			}
		});
		musicPreload.keep = keep;   // held, so the browser does not drop them early
	}
	/** Title, artist, album of a music hit from its line in the list (title · artist · album …). */
	function musicTags(h) {
		const p = String(h.snippet || '').split(' · ');
		return { title: p[0] || h.name, artist: p[1] || '', album: p[2] || '', cover: h.thumb === '@' };
	}
	/** A player for this title (one per title shown; the one that plays becomes the music). */
	/*
	 * Volume (1.1.1.9, Jo): the speaker button opens a slider pill above it – bottom is 0, which is
	 * "mute"; the level is kept for every title and the music in the background. iPhone and iPad let no page set the volume (their buttons
	 * do it): there the button only mutes, as before.
	 */
	const VOL_KEY = 'fundus.app.volume';
	const volSettable = (() => {
		try {
			const a = document.createElement('audio');
			a.volume = 0.5;
			return Math.abs(a.volume - 0.5) < 0.01;
		} catch (e) {
			return false;
		}
	})();
	function volLevel() {
		try {
			const v = parseFloat(localStorage.getItem(VOL_KEY) || '');
			return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
		} catch (e) {
			return 1;
		}
	}
	function volApply(m) {
		if (!m || !volSettable) {
			return;
		}
		const v = volLevel();
		m.volume = v;
		m.muted = v === 0;
	}
	function volSet(v) {
		v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
		try {
			localStorage.setItem(VOL_KEY, String(v));
		} catch (e) {
			// for the players of now only
		}
		volApply(music.el);
		const vm = viewerVideo();
		if (vm && vm.tagName === 'AUDIO') {
			volApply(vm);
		}
		if (volPop) {
			volPop.fxDraw();
		}
	}
	let volPop = null;
	let volIdle = 0;
	/** Nothing touched for 5 s: the slider closes by itself (Jo). Not while a finger holds it. */
	function volKeepOpen(holding) {
		clearTimeout(volIdle);
		if (volPop && !holding) {
			volIdle = setTimeout(volClose, 5000);
		}
	}
	function volClose() {
		clearTimeout(volIdle);
		if (volPop) {
			volPop.remove();
			volPop = null;
		}
	}
	function volOpen(b) {
		if (volPop) {
			volClose();
			return;
		}
		const pop = document.createElement('div');
		pop.className = 'fa-vol-pop';
		pop.setAttribute('role', 'slider');
		pop.setAttribute('aria-label', tr('Volume'));
		pop.setAttribute('aria-orientation', 'vertical');
		pop.setAttribute('aria-valuemin', '0');
		pop.setAttribute('aria-valuemax', '100');
		pop.tabIndex = 0;
		const rail = document.createElement('div');
		rail.className = 'fa-vol-rail';
		const fill = document.createElement('div');
		fill.className = 'fa-vol-fill';
		const knob = document.createElement('div');
		knob.className = 'fa-vol-knob';
		rail.append(fill, knob);
		// × at the foot of the pill: straight to 0 – silent, as mute (1.1.1.67, Jo)
		const zero = document.createElement('button');
		zero.type = 'button';
		zero.className = 'fa-vol-zero-btn';
		zero.setAttribute('aria-label', tr('Sound off'));
		zero.title = tr('Sound off');
		zero.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
		zero.addEventListener('pointerdown', (e) => e.stopPropagation());   // not a drag on the slider
		zero.addEventListener('click', (e) => {
			e.stopPropagation();
			volSet(0);
			volKeepOpen();
		});
		pop.append(rail, zero);
		pop.fxDraw = () => {
			const v = volLevel();
			fill.style.height = (v * 100) + '%';
			knob.style.bottom = 'calc(' + (v * 100) + '% - 9px)';
			pop.setAttribute('aria-valuenow', String(Math.round(v * 100)));
			pop.classList.toggle('fa-vol-zero', v === 0);
		};
		const at = (e) => {
			const r = rail.getBoundingClientRect();
			return 1 - (e.clientY - r.top) / r.height;
		};
		let drag = false;
		pop.addEventListener('pointerdown', (e) => {
			e.preventDefault();
			e.stopPropagation();
			drag = true;
			volKeepOpen(true);
			try {
				pop.setPointerCapture(e.pointerId);
			} catch (x) {
				// without capture
			}
			volSet(at(e));
		});
		pop.addEventListener('pointermove', (e) => {
			if (drag) {
				volSet(at(e));
			}
		});
		const up = () => {
			drag = false;
			volKeepOpen();
		};
		pop.addEventListener('pointerup', up);
		pop.addEventListener('pointercancel', up);
		pop.addEventListener('wheel', (e) => {
			e.preventDefault();
			volSet(volLevel() - e.deltaY / 400);
			volKeepOpen();
		}, { passive: false });
		pop.addEventListener('keydown', (e) => {
			const d = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
			if (d) {
				e.preventDefault();
				e.stopPropagation();
				volSet(volLevel() + d);
				volKeepOpen();
			}
		});
		document.body.appendChild(pop);
		volPop = pop;
		volKeepOpen();
		pop.fxDraw();
		const r = b.getBoundingClientRect();
		pop.style.left = (r.left + r.width / 2 - pop.offsetWidth / 2) + 'px';
		pop.style.bottom = (window.innerHeight - r.top + 8) + 'px';
		const off = (e) => {
			if (volPop && !volPop.contains(e.target) && !b.contains(e.target)) {
				volClose();
			}
			if (!volPop) {
				document.removeEventListener('pointerdown', off, true);
			}
		};
		document.addEventListener('pointerdown', off, true);
		pop.focus({ preventScroll: true });
	}

	// The choice of speakers, AirPlay addresses and the AirPlay mark (1.1.1.8–1.1.1.32) are gone (Jo
	// 05.12.2026: the Sonos took over again by themselves). A device chosen then is forgotten.
	try {
		localStorage.removeItem('fundus.app.sink');
	} catch (e) {
		// nothing kept
	}
	function musicElement(h, onFail) {
		const m = document.createElement('audio');
		m.preload = 'metadata';
		m.setAttribute('playsinline', '');
		m.fxHit = h;
		m.addEventListener('error', () => {
			if (viewerVideo() === m) {
				onFail();
			}
		});
		m.addEventListener('play', () => {
			musicAdopt(m);
			mediaSessionNow(m.fxHit);   // its name in the system's media controls
		});
		m.addEventListener('ended', () => musicEnded(m));   // the next title, or the same again (repeat)
		// format and bitrate line in the player (1.1.1.74): known once the length is known
		['loadedmetadata', 'durationchange'].forEach((ev) => m.addEventListener(ev, () => {
			if (m.fxFmt) {
				m.fxFmt();
			}
		}));
		['play', 'pause', 'ended', 'timeupdate', 'durationchange'].forEach((ev) => m.addEventListener(ev, () => {
			if (m === music.el) {
				miniDraw();
			}
		}));
		// never onto AirPlay speakers by itself (1.1.1.33, Jo: the Sonos began to play on their own
		// at the next title) – Fundus plays here only
		m.disableRemotePlayback = true;
		m.setAttribute('x-webkit-airplay', 'deny');
		m.src = davUrl(h);
		volApply(m);    // and its volume (1.1.1.9)
		return m;
	}
	/** A title starts: it is the music now – a new one stops the one before; the list it came from is its queue. */
	function musicAdopt(m) {
		const h = m.fxHit;
		if (music.el === m) {
			music.h = h;
			miniDraw();
			return;
		}
		if (music.el) {
			mediaRelease(music.el);   // not only removed: its file let go (1.1.2.21)
		}
		music.el = m;
		music.h = h;
		musicQueue(viewerVideo() === m && viewer.queue ? viewer.queue : music.q);
		miniDraw();
	}
	/** From now on the music goes on in this queue; another list: shuffle starts afresh. */
	function musicQueue(q) {
		if (musicQueue.lk !== q.lk) {
			shuf.done.clear();
			shuf.back = [];
			musicQueue.lk = q.lk;
		}
		music.q = q;
	}
	/**
	 * A media element let go (1.1.2.21, Jo – the app grew slower while browsing albums with music
	 * playing): stopped and its file dropped, so the browser frees its buffer and decoder at once –
	 * a removed <audio> that still has its address keeps them.
	 */
	function mediaRelease(m) {
		if (!m) {
			return;
		}
		try {
			m.pause();
			m.removeAttribute('src');
			m.load();
		} catch (e) {
			// already gone
		}
		m.remove();
	}
	/** What a viewer page set up for its time only (listeners on the music player, frame loops): undone when it goes. */
	const viewerGone = [];
	function viewerOnGone(fn) {
		viewerGone.push(fn);
	}
	/**
	 * The viewer's page goes (closed, another file): the music playing moves out of it and plays on
	 * (musicRescue); everything else of the page lets go (1.1.2.21): its listeners on the music player,
	 * and the players of titles only looked at.
	 */
	function viewerLeave() {
		musicRescue();
		viewerGone.splice(0).forEach((fn) => {
			try {
				fn();
			} catch (e) {
				// one of them failing must not keep the others
			}
		});
		$('fa-viewer-frame').querySelectorAll('audio').forEach((a) => {
			if (a !== music.el) {
				mediaRelease(a);
			}
		});
	}
	/** The viewer's page goes (closed, another file): the music playing moves out of it and plays on. */
	function musicRescue() {
		const m = music.el;
		if (m && !m.paused && $('fa-viewer-frame').contains(m)) {
			let home = $('fa-music-home');
			if (!home) {
				home = document.createElement('div');
				home.id = 'fa-music-home';
				home.hidden = true;
				document.body.appendChild(home);
			}
			home.appendChild(m);   // moved, not removed: it keeps playing
		}
	}
	/** Next / previous title of the music's queue (more of a long list fetched first). */
	async function musicStep(dir, opts = {}) {
		const m = music.el;
		if (!m || musicStep.busy) {
			return false;
		}
		const q = music.q;
		const was = music.h;
		const shuffle = repeatMode() === 'shuffle';
		if (shuffle && dir < 0 && !shuf.back.length) {
			m.currentTime = 0;
			return true;
		}
		let h = queueNear(q, was, dir);   // at once when known: with the screen off iOS lets the music go on only so
		if (!h) {
			musicStep.busy = true;
			try {
				h = await queueNext(q, was, dir, opts.wrap);
			} catch (e) {
				// stays with what is known
			}
			musicStep.busy = false;
			if (music.el !== m || music.h !== was) {
				return false;   // another title was started meanwhile
			}
		}
		if (!h) {
			miniDraw();   // the end of the list: it stops
			return false;
		}
		if (shuffle) {
			shuffleLeave(was, dir);
		}
		queueAt(q, h);
		queueAhead(q, h);
		music.h = h;
		m.fxHit = h;
		m.src = davUrl(h);
		if (opts.play !== false) {
			m.play().catch(() => {});
		}
		mediaSessionNow(h);
		miniDraw();
		markPlaying(h, true);   // the list marks the new title (1.1.1.62, Jo), in view or behind the viewer (1.3.3.5)
		return true;
	}
	/**
	 * Back on the screen: the big player shows the title playing – it may have gone on in the background
	 * (screen off) while the player still showed the one before (1.1.1.73). Same player, no break.
	 */
	function musicViewerSync() {
		if (document.hidden || $('fa-viewer').hidden || viewer.mode !== 'audio' || !music.el || !music.h) {
			return;
		}
		if (viewerVideo() === music.el && sameHit(viewer.hit, music.h)) {
			return;
		}
		if (!music.el.paused || sameHit(music.el.fxHit, music.h)) {
			viewer.queueKeep = music.q;
			openViewer(music.h, 'audio', true);
		}
	}
	document.addEventListener('visibilitychange', musicViewerSync);
	/**
	 * Format and bitrate of a title (1.1.1.74, Jo's "A"): the format from the file name, the bitrate as
	 * the average from size and length (right for constant and variable rates; a large picture in the
	 * file adds a few per cent, so a value close to a usual rate shows that rate). An .m4a far above
	 * any AAC rate is Apple Lossless.
	 */
	const AUDIO_FORMATS = { mp3: 'MP3', m4a: 'AAC', m4b: 'AAC', aac: 'AAC', mp4: 'AAC', flac: 'FLAC', ogg: 'Ogg Vorbis', oga: 'Ogg Vorbis',
		opus: 'Opus', wav: 'WAV', aif: 'AIFF', aiff: 'AIFF', wma: 'WMA', alac: 'ALAC', ape: 'APE', wv: 'WavPack' };
	const USUAL_KBPS = [64, 96, 128, 160, 192, 224, 256, 320];
	function audioFormatText(h, dur) {
		const ext = String(h.name || h.path || '').split('.').pop().toLowerCase();
		let name = AUDIO_FORMATS[ext] || ext.toUpperCase();
		let kbps = 0;
		if (h.size > 0 && dur > 1 && isFinite(dur)) {
			kbps = (h.size * 8) / dur / 1000;
			const near = USUAL_KBPS.find((u) => kbps >= u * 0.97 && kbps <= u * 1.06);
			kbps = near || Math.round(kbps);
			if (name === 'AAC' && kbps >= 500) {
				name = 'ALAC';
			}
		}
		return name + (kbps > 0 ? ' · ' + fmtN(kbps) + ' kbit/s' : '');
	}
	/** ⏮ for the music behind: first to the start of the title, then the title before. */
	function musicPrev() {
		const m = music.el;
		if (m.currentTime > 1) {
			m.currentTime = 0;
		} else {
			musicStep(-1, { play: true, wrap: repeatMode() === 'all' });
		}
		return true;
	}
	/*
	 * Two columns, the big player beside a list browsed elsewhere (1.2.3.9, Jo): a tap on the player
	 * – not on one of its buttons, the bar or the star – brings back the list it plays from, like the
	 * cover in the small player does in one column. The player stays as it is. A swipe (paging to the
	 * next title) is no tap.
	 */
	function playerTapHome(wrap, h) {
		let x0 = 0;
		let y0 = 0;
		let t0 = 0;
		wrap.addEventListener('pointerdown', (e) => {
			x0 = e.clientX;
			y0 = e.clientY;
			t0 = Date.now();
		});
		wrap.addEventListener('click', (e) => {
			if (!t0 || Math.hypot(e.clientX - x0, e.clientY - y0) > 10 || Date.now() - t0 > 600
				|| e.target.closest('button, a, input, select, textarea, [role=button], [role=slider], .fa-player')
				|| !music.h || !sameHit(music.h, h) || !sameHit(viewer.hit, h)) {
				return;
			}
			if (listInView()) {
				musicHome(true);
			} else if (Date.now() - Math.max(navWake.at || 0, headShow.at || 0) > 400) {
				// the list out of sight (one column, or put aside): it comes, at this title (1.3.3.5). A tap on
				// a player whose bar or arrows have faded only brings those back
				musicHome(true).then(listShow);
			}
		});
	}
	/**
	 * The cover in the bar: back to the player of the title playing (Jo 04.12.2026) – over the list it
	 * came from, so ← → page through that album and closing the player shows it; Back returns to the
	 * search before. The title plays on without a break (the viewer takes the same player).
	 */
	async function musicHome(listOnly) {
		if (!music.q || !music.q.f || !music.h) {
			return;
		}
		const key = (x) => JSON.stringify([x.q, x.type, x.folder, x.from, x.to, x.sort, x.afield, x.album, x.fav]);
		// the list left behind marks what plays (its song, or its album) before it is kept for Back –
		// Back then shows that entry (1.1.1.60, Jo)
		markPlaying(music.h);
		sizeLog('music home' + (listOnly === true ? ' (player tap)' : '') + (key(f) !== key(music.q.f) ? ' to ' + (music.q.f.albumName || music.q.f.q || music.q.f.afield || 'list') : ' (list already shown)') + ' stack ' + nav.stack.length);
		/*
		 * THE PLAYER FIRST, its list behind it (1.3.3.24, Jo, video: on the way back into the big player one saw an empty list
		 * of titles and that it was being searched for). The player needs nothing of that list – it has the title and its queue.
		 * Waiting for the server's answer before opening it (until 1.3.3.23) showed that emptiness for as long as the answer took.
		 * Test: tests/ui/music_home.js.
		 */
		const play = () => {
			viewer.queueKeep = music.q;   // the list beside or behind is not there yet: the queue it plays from goes on
			viewer.fadeIn = true;
			openHit((st.shownKey === lastKey() && (st.hitList || []).find((x) => sameHit(x, music.h))) || music.h);
			viewer.fadeIn = false;   // only this opening (it may also not open the viewer)
		};
		if (key(f) !== key(music.q.f)) {
			navPush();
			Object.assign(f, music.q.f);
			$('fa-q').value = f.q || '';
			qClearUi();
			save();
			updateBack();
			if (listOnly !== true) {
				play();
			}
			listLeave('in');
			try {
				await search(false);
			} finally {
				listLeaveEnd();
			}
			markPlayingSoon();   // the list beside or behind the player shows the title playing
		} else if (listOnly === true) {
			markPlayingSoon();   // the player stays as it is
		} else {
			play();
		}
	}
	/** The star in the player: on (gold, filled, dot), off (grey outline), no favourites in the list (faint). */
	function favDraw(b) {
		b = b || document.querySelector('#fa-viewer-frame .fa-player-fav');
		if (!b) {
			return;
		}
		// the list that plays (1.1.2.46, Jo: resetting the filters from the player switched the star off –
		// the list shown changed, the music did not); before the music starts, the list shown
		const q = viewer.queue;
		if (!q) {
			return;
		}
		const all = q.end[1] && q.end[-1];
		if (!hasFav(q.list) && !all && q.favs === undefined) {
			queueFavs(q).then(() => favDraw()).catch(() => {});   // a long list: the server knows (1.3.3.15)
			if (favOnly()) {
				return;
			}
		}
		const any = hasFav(q.list) || (!all && !!q.favs);
		if (!any && favOnly()) {
			// a list without favourites: the star is off (1.1.1.7, Jo) – marking a title as favourite
			// later must not turn "favourites only" on by itself; only the star itself does
			try {
				localStorage.setItem(FAVONLY_KEY, '0');
			} catch (e) {
				// stays as it is
			}
		}
		const on = favOnly() && any;
		b.disabled = !any;
		b.dataset.on = on ? '1' : '0';
		const label = tr(!any ? 'No favourites in this list' : (on ? 'Favourites only: on' : 'Favourites only: off'));
		b.title = label;
		b.dataset.tip = label;
		b.setAttribute('aria-label', label);
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
	}
	/** × in the bar: the music stops and is gone (the bar, the media keys) until a title is played again. */
	function musicClose() {
		const m = music.el;
		music.el = null;
		music.h = null;
		if (m) {
			m.pause();
			m.remove();
		}
		try {
			if (navigator.mediaSession) {
				navigator.mediaSession.metadata = null;
				navigator.mediaSession.playbackState = 'none';
			}
		} catch (e) {
			// no media session here
		}
		miniDraw();
	}
	/** The bar below the list: shown while there is music and the viewer does not show it. */
	function miniDraw() {
		let bar = $('fa-mini');
		// two columns (1.1.2.32): beside the viewer too – unless it shows the player itself
		const on = !!music.el && !!music.h && ($('fa-viewer').hidden || (isSplit() && viewer.mode !== 'audio'));
		document.body.classList.toggle('fa-mini-on', on);
		if (!bar) {
			if (!on) {
				return;
			}
			bar = document.createElement('div');
			bar.id = 'fa-mini';
			bar.className = 'fa-mini';
			const ico = (d) => '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
			bar.innerHTML = '<div class="fa-mini-line"><i></i></div><div class="fa-mini-row">'
				+ '<button type="button" class="fa-mini-cover"><img alt=""><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/></svg></button>'
				+ '<span class="fa-mini-text"><span class="fa-mini-t1"></span><span class="fa-mini-t2"></span></span>'
				+ '<button type="button" class="fa-mini-btn fa-mini-prev">' + ico('M6 5h2.2v14H6zM19 5v14L9.2 12z') + '</button>'
				+ '<button type="button" class="fa-mini-btn fa-mini-play"></button>'
				+ '<button type="button" class="fa-mini-btn fa-mini-next">' + ico('M15.8 5H18v14h-2.2zM5 5l9.8 7L5 19z') + '</button>'
				// Jo's "1" (1.1.0.86): a grey × after ⏭, set off by a thin line – it stops the music, the bar goes
				+ '<span class="fa-mini-sep" aria-hidden="true"></span>'
				+ '<button type="button" class="fa-mini-btn fa-mini-close"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>';
			bar.querySelector('.fa-mini-cover').setAttribute('aria-label', tr('Back to the player'));
			bar.querySelector('.fa-mini-cover').title = tr('Back to the player');
			bar.querySelector('.fa-mini-prev').setAttribute('aria-label', tr('Previous file'));
			bar.querySelector('.fa-mini-next').setAttribute('aria-label', tr('Next file'));
			bar.querySelector('.fa-mini-cover').addEventListener('click', musicHome);
			bar.querySelector('.fa-mini-prev').addEventListener('click', () => vidPrev());
			bar.querySelector('.fa-mini-next').addEventListener('click', () => mediaNext());
			bar.querySelector('.fa-mini-play').addEventListener('click', () => vidPlay());
			bar.querySelector('.fa-mini-close').setAttribute('aria-label', tr('Stop and close'));
			bar.querySelector('.fa-mini-close').title = tr('Stop and close');
			bar.querySelector('.fa-mini-close').addEventListener('click', musicClose);
			const img = bar.querySelector('.fa-mini-cover img');
			img.addEventListener('load', () => img.classList.add('fa-mini-has'));
			img.addEventListener('error', () => {
				img.classList.remove('fa-mini-has');
				// tried again (1.2.3.20), unless another title's cover came meanwhile
				const was = img.getAttribute('src');
				if (was && !/[?&]r=\d/.test(was)) {
					picRetry(img, { back: () => {} });
				}
			});
			bar.hidden = true;   // comes in by sliding up, below
			document.body.appendChild(bar);
		}
		// slides up from the bottom and back down (1.1.1.2)
		clearTimeout(miniDraw.t);
		if (on) {
			if (bar.hidden) {
				bar.hidden = false;
				void bar.offsetHeight;   // the start place taken, so the slide is seen
			}
			bar.classList.add('fa-mini-in');
		} else {
			bar.classList.remove('fa-mini-in');
			miniDraw.t = setTimeout(() => {
				if (!bar.classList.contains('fa-mini-in')) {
					bar.hidden = true;
				}
			}, 320);
			return;
		}
		const m = music.el;
		const h = music.h;
		if (bar.dataset.file !== String(h.fileId || h.path)) {
			bar.dataset.file = String(h.fileId || h.path);
			const t = musicTags(h);
			bar.querySelector('.fa-mini-t1').textContent = t.title;
			bar.querySelector('.fa-mini-t2').textContent = music.q.label || [t.artist, t.album].filter(Boolean).join(' · ');
			const img = bar.querySelector('.fa-mini-cover img');
			img.classList.remove('fa-mini-has');
			if (t.cover) {
				img.src = coverUrl(h, 120);
			} else {
				img.removeAttribute('src');
			}
		}
		// the star in the small cover's cut corner too (1.1.1.48): gold or empty, only shown – no click
		const fav = h.fileId > 0 && window.FundusFav.isOn(h.fileId, h.pinned);
		const favOn = fav ? '1' : '0';
		let favStar = bar.querySelector('.fa-mini-cover .fx-favstar');
		if (!favStar || favStar.dataset.on !== favOn) {
			const s = window.FundusFav.star(fav ? 1 : 0, fav ? tr('Favorite') : '');
			s.dataset.on = favOn;
			if (favStar) {
				favStar.replaceWith(s);
			} else {
				bar.querySelector('.fa-mini-cover').appendChild(s);
			}
		}
		const paused = m.paused || m.ended;
		const play = bar.querySelector('.fa-mini-play');
		if (play.dataset.state !== String(paused)) {
			play.dataset.state = String(paused);
			play.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'
				+ (paused ? 'M8 5v14l11-7z' : 'M6.5 5h4v14h-4zM13.5 5h4v14h-4z') + '"/></svg>';
			play.setAttribute('aria-label', tr(paused ? 'Play' : 'Pause'));
		}
		const d = m.duration;
		bar.querySelector('.fa-mini-line i').style.width = (isFinite(d) && d > 0 ? Math.min(100, (m.currentTime / d) * 100) : 0) + '%';
	}
	/** The shown video plays: its name in the system's media controls. */
	function mediaSessionNow(h) {
		try {
			if (navigator.mediaSession && window.MediaMetadata) {
				// music: its title, artist, album and cover (1.1.0.66), else the file name; in the
				// background its tags from the list (1.1.0.75)
				const inView = viewer.mode === 'audio' && sameHit(viewer.hit, h) && shown('fa-viewer');
				const a = inView && viewer.audio ? viewer.audio : (showMode(h) === 'audio' ? musicTags(h) : null);
				mediaSessionSetup();   // iOS forgets the ⏮ ⏭ of a page now and then: given again with every title
				navigator.mediaSession.metadata = new MediaMetadata({
					title: (a && a.title) || h.name || '',
					artist: (a && a.artist) || 'Fundus',
					album: (a && a.album) || '',
					artwork: a && a.cover ? [{ src: new URL(coverUrl(h, 512), location.href).href, sizes: '512x512', type: 'image/jpeg' }] : [],
				});
			}
		} catch (e) {
			// no media session here
		}
	}
	/** Enter on the list (nothing else open, no field in use): the marked entry opens. */
	function keyList(e) {
		if (e.key !== 'Enter' || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
			return false;
		}
		if (e.target === $('fa-q')) {
			// Enter in the search field is the search's: the field lets go of the focus first, so it
			// arrived here and opened the row marked in the old list (#19, 1.2.4.19)
			return false;
		}
		const a = document.activeElement;
		if (a && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(a.tagName) || a.isContentEditable)) {
			return false;   // a field or a button of its own – a focused row opens itself
		}
		if (shown('fa-viewer') || SHEETS.some(shown)) {
			return false;
		}
		const h = entryLast();
		if (h && !pickTap(h, null)) {
			openHit(h);
		}
		return !!h;
	}

	/*
	 * Back – one door (1.2.4.26, Jo): Fundus' own stack decides, nothing else. Every step deeper (a folder,
	 * an album, a file in one column, a file opened from a file) is on it with the list's place and the
	 * entry marked; Back – the arrow, a swipe, Esc, the browser's or the system's Back – takes exactly one
	 * step off it and shows what that step holds. An empty stack: no back arrow, no swipe back, the
	 * list's own swipes (trash, spam) are free.
	 * The browser's history mirrors the stack (1.2.4.29, Jo, iPad video of 1.2.4.27: a Back out of the
	 * player started Fundus anew, a swipe back in the top list showed a white page): one entry of Fundus
	 * per step, none for the top list. A page cannot delete the history or stop Safari's own Back (the
	 * swipe from the screen's edge, two fingers on a Mac); with nothing of Fundus' in it, that Back has
	 * nowhere to go in the app – the top list is locked. Every Back takes one step off the stack; Fundus
	 * then takes its entry away by itself (histSync). Safari's Back takes the entry itself and Fundus the
	 * step. Both from the same finger count once: after a swipe of ours its entry goes only after
	 * BACK_TWIN, so Safari's Back of the same finger takes that one – never one more, which would leave
	 * the page. A Forward of the browser is taken back.
	 * 1.2.4.25–1.2.4.27 kept a spare entry above the top list instead – that spare entry was what let
	 * Safari swipe back there (white page) and, with a swipe of ours at the same time, leave Fundus.
	 */
	const BACK_TWIN = 700;   // ms: the browser's Back right after one of ours (or ours right after its) is the same Back
	/** Steps Fundus' history entries must stand for: the stack, and in one column the open file with those it came from. */
	function navDepth() {
		if (!nav.mirror) {
			return 0;   // iPhone/iPad as an app: nothing in the history (1.2.4.30)
		}
		return nav.stack.length + (nav.viewer && viewer.hit ? 1 + viewer.prev.length : 0);
	}
	/*
	 * A page loaded anew (an update, a new sign-in) first goes back to Fundus' lowest entry and is
	 * replaced there (1.2.4.30): the entries above it would stay behind as pages of their own – a Back
	 * onto one loaded Fundus anew, and they made the next start keep an entry below the top list (the
	 * white page on a swipe back there, Jo's size log "history before Fundus: yes").
	 */
	function pageAnew(url) {
		pageAnewWatch(url);
		if (nav.guarded && !nav.before) {
			try {
				// the new page starts where this one started: nothing of Fundus' below it (what history.length
				// says then also counts the entries left above – they are no pages before Fundus)
				sessionStorage.setItem('fundus.histbottom', '1');
			} catch (e) {
				// not kept: the new page counts itself
			}
		}
		if (!nav.guarded || nav.hist <= 0 || nav.reloadTo) {
			location.replace(url);
			return;
		}
		nav.reloadTo = url;
		history.go(-nav.hist);
		setTimeout(() => location.replace(url), 700);   // no answer: anew from here
	}
	/*
	 * A safety net for loading anew (1.2.6.1, Jo: after an update the app stayed dark and hanging until it
	 * was quit – "Loading the new version …" over everything, and the new page never came; iOS may drop a
	 * navigation of an app just brought back). Still here after 8 s: loaded once more, the hard way. Still
	 * here after 20 s: the cover goes, so the app can be used, and the next return tries again.
	 */
	function pageAnewWatch(url) {
		if (pageAnewWatch.on) {
			return;
		}
		pageAnewWatch.on = true;
		setTimeout(() => {
			sizeLog('load anew: no new page after 8 s – once more');
			try {
				location.href = url;
			} catch (e) {
				location.reload();
			}
		}, 8000);
		setTimeout(() => {
			sizeLog('load anew: no new page after 20 s – the cover goes');
			pageAnewWatch.on = false;
			upd.busy = false;
			const bt = $('fa-boot');
			if (bt) {
				bt.classList.add('fa-boot-gone');
			}
		}, 20000);
	}
	/** Measuring aid (1.3.3.6): on iPhone/iPad as an app a page in the viewer must leave nothing in the history. */
	function histGrown() {
		if (!nav.mirror && nav.len && history.length > nav.len) {
			sizeLog('history: grown by ' + (history.length - nav.len) + ' while a page was in the viewer (' + viewer.mode + ')');
			nav.len = history.length;
		}
	}
	/** History = stack: entries added at once, surplus ones taken away (after a swipe of ours: BACK_TWIN later). */
	function histSync() {
		if (!nav.guarded || nav.goPending) {
			return;   // a window opened to collect; or a step back in the history still on its way (onPop goes on)
		}
		const want = navDepth();
		while (nav.hist < want) {
			nav.hist++;
			history.pushState({ fa: 'step', d: nav.hist }, '');
		}
		if (nav.hist > want) {
			const wait = nav.goHold - performance.now();
			clearTimeout(nav.goT);
			if (wait > 0) {
				nav.goT = setTimeout(histSync, wait + 10);
				return;
			}
			nav.goPending = nav.hist - want;
			sizeLog('history back ' + nav.goPending + ' (to ' + want + ')');
			history.go(-nav.goPending);
			// a frame's own entries (Office) can take the step instead and no popstate comes: then Fundus
			// counts again from where the history stands
			nav.goWatch = setTimeout(() => {
				if (nav.goPending) {
					const st = history.state || {};
					sizeLog('history back: no answer – counted again');
					nav.goPending = 0;
					nav.hist = st.fa === 'step' && typeof st.d === 'number' ? st.d : nav.hist;
					histSync();
				}
			}, 1500);
		}
	}
	/*
	 * iPhone and iPad as an app, Fundus not at the bottom of the window's history (1.3.3.6, Jo, iPad video: a swipe from
	 * the left edge pushed the whole app out, white for three seconds): signing in inside the app leaves its pages
	 * below, and the entry kept below the top list (rootGuard) gave iOS' own swipe something to go to. The window
	 * began with Fundus ("fundus.home"), so its lowest page is Fundus: the app goes down there and starts there –
	 * nothing below it, nothing to swipe to. True: on its way, this start ends here.
	 */
	const HOME = 'fundus.home';
	function homeDown() {
		try {
			if (sessionStorage.getItem(HOME) !== '1') {
				return false;
			}
			const u = new URL(location.href);
			u.searchParams.delete('fresh');
			sessionStorage.setItem('fundus.hometo', u.pathname + u.search + u.hash);
			sessionStorage.setItem('fundus.histbottom', '1');
			sessionStorage.removeItem(HOME);   // tried once: no answer – the next start keeps its entry as before
		} catch (e) {
			return false;
		}
		sizeLog('history before Fundus: down to its first page (' + (history.length - 1) + ')');
		history.go(1 - history.length);
		setTimeout(() => {
			sessionStorage.removeItem('fundus.histbottom');
			location.replace(location.pathname + '?fresh=' + Date.now());
		}, 2500);
		return true;
	}
	// the lowest page taken out of the browser's memory as it was left (signed out, say): loaded anew there
	window.addEventListener('pageshow', (e) => {
		if (e.persisted && sessionStorage.getItem('fundus.histbottom') === '1') {
			location.replace(location.pathname + '?fresh=' + Date.now());
		}
	});
	/** At the start: the page's entry is the bottom of Fundus' history (not for a window opened to collect).
	 *  True: the page is being left for the lowest one (homeDown). */
	function rootGuard() {
		const q = new URLSearchParams(location.search);
		if (q.get('back') || q.get('collect') === '1') {
			return false;   // goes back to its article by itself
		}
		try {
			history.scrollRestoration = 'manual';   // the lists keep their places themselves
		} catch (e) {
			// an older browser
		}
		// pages before Fundus in this window (a sign-in page, an earlier load): a Back past the top list
		// would leave Fundus and load it anew – then one entry below it keeps Safari's Back inside Fundus.
		// None (opened from the home screen): nothing below – Safari's Back at the top list goes nowhere.
		let bottom = false;
		try {
			bottom = sessionStorage.getItem('fundus.histbottom') === '1';   // loaded anew by Fundus at its lowest entry
			sessionStorage.removeItem('fundus.histbottom');
		} catch (e) {
			// none
		}
		const touchApp = isAppWindow() && splitTouch();
		const was = history.state || {};
		// loaded anew by iOS (the app was long in the background): the entry itself says that it is the lowest
		if (touchApp && was.fa === 'step' && was.home) {
			bottom = true;
		}
		const before = !bottom && history.length > 1;
		if (touchApp && before && homeDown()) {
			return true;
		}
		nav.before = before;
		if (before) {
			history.replaceState({ fa: 'step', d: -1 }, '');
			history.pushState({ fa: 'step', d: 0 }, '');
		} else {
			let to = '';
			try {
				sessionStorage.setItem(HOME, '1');
				to = sessionStorage.getItem('fundus.hometo') || '';   // what the start before was asked to open
				sessionStorage.removeItem('fundus.hometo');
			} catch (e) {
				// nothing kept
			}
			history.replaceState({ fa: 'step', d: 0, home: true }, '', to || undefined);
		}
		nav.hist = 0;
		nav.guarded = true;
		// iPhone and iPad as an app (1.2.4.30, Jo, videos: a white page at the left edge on every swipe back,
		// and past the top list): there Fundus' own swipe does every Back, and an entry in the history only
		// gave iOS' own swipe something to show – a blank page sliding in. So nothing goes into it there;
		// with nothing to go back to, iOS' swipe does nothing and Fundus' own swipe alone acts. A browser tab
		// and the computer keep one entry per step (the back button, two fingers on a Mac).
		nav.mirror = !touchApp;
		nav.len = history.length;
		sizeLog('history before Fundus: ' + (before ? 'yes (' + history.length + ', one entry below kept)' : 'no'));
		sizeLog('app window: ' + (isAppWindow() ? 'yes' : 'no') + (nav.mirror ? '' : ', history: none') + ' (standalone ' + (window.navigator.standalone === true ? 'yes' : String(window.navigator.standalone)) + ')');
		return false;
	}
	/** One step back off the stack. how: 'arrow', 'swipe', 'key', 'browser'. False: nothing was on it. */
	function navBack(how) {
		const now = performance.now();
		if (nav.lastBack && now - nav.lastBack < BACK_TWIN && (how === 'browser') !== (nav.lastBackHow === 'browser')) {
			sizeLog('back (' + how + ') right after ' + nav.lastBackHow + ': the same Back');
			return true;
		}
		nav.lastBack = now;
		nav.lastBackHow = how;
		if (how === 'swipe') {
			nav.goHold = now + BACK_TWIN;   // Safari's Back of the same finger may still come and take the entry
		}
		if (window.FundusGestureSpend) {
			window.FundusGestureSpend();   // the rest of the two fingers goes nowhere (1.2.4.22)
		}
		if (nav.viewer && !$('fa-viewer').hidden) {
			sizeLog('back (' + how + '): the file' + (viewer.prev.length ? ' – to the one before' : ''));
			viewer.byUser = true;
			closeViewer();   // asks first with unsaved changes; a file opened from this one comes back
			return true;
		}
		if (nav.stack.length) {
			const to = nav.stack[nav.stack.length - 1];
			sizeLog('back (' + how + ') stack ' + nav.stack.length + ' to ' + (to.albumName || to.q || to.afield || to.folder || 'list') + (nav.snap[nav.snap.length - 1] ? ' (kept)' : ' (load)'));
			backProbe();
			restore(nav.stack.pop(), nav.pos.pop(), nav.snap.pop());
			histSync();
			return true;
		}
		listLeaveEnd();   // a list held out of sight by a swipe comes back
		sizeLog('back (' + how + '): nothing below');
		return false;
	}
	/** Our Back would be the twin of the browser's just before (the same swipe): checked before a swipe holds the list. */
	function backTwin(how) {
		return !!nav.lastBack && performance.now() - nav.lastBack < BACK_TWIN && (how === 'browser') !== (nav.lastBackHow === 'browser');
	}
	function onPop() {
		if (!nav.guarded) {
			return;   // a window opened to collect: its Back goes to the article
		}
		if (nav.reloadTo) {
			location.replace(nav.reloadTo);   // back at the lowest entry: the page anew here
			return;
		}
		const s = history.state || {};
		let d = s.fa === 'step' && typeof s.d === 'number' ? s.d : null;
		if (d === null) {
			sizeLog('history: an entry not of Fundus\' – left alone');
			return;
		}
		if (d < 0) {
			// past the top list onto the entry below it: back up – Fundus stays (pages were before it)
			history.pushState({ fa: 'step', d: 0 }, '');
			sizeLog('back past the top list: stayed');
			d = 0;
		}
		if (nav.goPending) {
			// Fundus' own step back in the history arrived
			clearTimeout(nav.goWatch);
			nav.goPending = 0;
			nav.hist = d;
			histSync();
			return;
		}
		if (d === nav.hist) {
			return;   // a frame's own step (Office, a Nextcloud page) – nothing of Fundus'
		}
		if (d > nav.hist) {
			// the browser's Forward: Fundus has no step forward – taken back
			sizeLog('history: forward to ' + d + ' – taken back');
			nav.hist = d;
			histSync();
			return;
		}
		// the browser's or the system's Back: it took the entry, Fundus takes the step
		const steps = nav.hist - d;
		nav.hist = d;
		clearTimeout(nav.goT);
		if (backTwin('browser')) {
			sizeLog('back (browser) right after ' + nav.lastBackHow + ': the same Back – its entry taken');
			nav.lastBack = 0;
		} else {
			for (let i = 0; i < steps; i++) {
				navBack('browser');
				nav.lastBack = 0;   // several entries at once (a long press on Back): each one step
			}
		}
		histSync();
	}

	// -------------------------------------------------------- filter chips

	/** Chosen kinds: f.type holds one or several, comma separated ("image,video"). */
	function kinds() {
		// "image" or "video" kept from before 1.1.0.18: now the one choice "media"
		return [...new Set(f.type.split(',').filter((k) => k && k[0] !== '-').map((k) => (k === 'image' || k === 'video' ? 'media' : k)))];
	}
	/** Kinds left out of the list (1.1.2.28, Jo): "-mail" in f.type – the third state of their button. */
	function hiddenKinds() {
		return [...new Set(f.type.split(',').filter((k) => k.length > 1 && k[0] === '-').map((k) => k.slice(1)))];
	}
	/** f.type from the chosen and the hidden kinds, in the order of KINDS. */
	function typeOf(k, h) {
		return KINDS.map((x) => x[0]).filter((x) => k.includes(x)).concat(KINDS.map((x) => x[0]).filter((x) => x && h.includes(x)).map((x) => '-' + x)).join(',');
	}
	const EYE_OFF = '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.6 3.4M6.3 7.6C4.3 8.9 3 10.8 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
	/**
	 * Kinds whose button has three states – only these, then hide, then off (1.1.2.28, Jo: mail;
	 * 1.1.2.29: every kind). Not "All", and not "File names" (a way of searching, nothing to hide).
	 */
	const HIDEABLE = KINDS.map((k) => k[0]).filter((k) => k !== '' && k !== 'names' && k !== 'unread');
	/*
	 * "Not read" (1.1.8.25, Jo): only for mails – a choice after "E-mail", as the music tags after
	 * "Music & audio"; off with the mails. Old filters with it alone (unreadable files) lose it.
	 */
	function kindTidy() {
		const k = kinds();
		const h = hiddenKinds();
		if ((k.includes('unread') && !k.includes('mail')) || h.includes('unread')) {
			f.type = typeOf(k.filter((x) => x !== 'unread' || k.includes('mail')), h.filter((x) => x !== 'unread'));
		}
	}
	function tapKind(id) {
		if (HIDEABLE.includes(id)) {
			const h = hiddenKinds();
			if (kinds().includes(id)) {
				toggleKind(id);   // only these → off …
				f.type = typeOf(kinds(), h.concat(id));   // … and hidden
				return;
			}
			if (h.includes(id)) {
				f.type = typeOf(kinds(), h.filter((x) => x !== id));   // hidden → off
				return;
			}
		}
		toggleKind(id);
	}

	/** Tapping a kind adds or removes it; "All" clears the choice. */
	/** Music: the words only in its artist, album or title (1.1.0.66), in this order after "Music & audio". */
	const AFIELDS = [['artist', 'Artist'], ['album', 'Album'], ['title', 'Title']];
	/** The tag to search in – only while "Music & audio" is chosen. */
	function afield() {
		return kinds().includes('audio') && AFIELDS.some((x) => x[0] === f.afield) ? f.afield : '';
	}
	/**
	 * Below "Favorites" (1.1.1.63, Jo), as the music tags below "Music & audio": "At the top of the
	 * list" (favourites first, then all others – as before) or "Favorites only". One of the two.
	 */
	const FAVMODES = [['', 'At the top of the list'], ['only', 'Favorites only']];
	function favMode() {
		return kinds().includes('pinned') && f.fav === 'only' ? 'only' : '';
	}
	/*
	 * Period (1.1.8.22, Jo): a chip "Period" among the kinds; on, its choices follow it as the music
	 * tags follow "Music & audio" – "Last 24 h" (number and unit to change), today, yesterday, this
	 * week, month, year, or "From – to …" with the two date fields. One at a time. A relative one is
	 * worked out at each search (in this device's time) and stays relative in a saved filter.
	 * f.span: '' (off), 'last:24h', 'today', 'yesterday', 'week', 'month', 'year', 'range'.
	 */
	const SPANS = [['last', 'Last'], ['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['range', 'From – to …']];
	const LAST_DEFAULT = 'last:24h';
	function spanKind() {
		return /^last:/.test(f.span || '') ? 'last' : f.span || '';
	}
	function spanLast() {
		const m = /^last:(\d{1,4})([hdw])$/.exec(f.span || '') || /^last:(\d{1,4})([hdw])$/.exec(spanLast.kept || LAST_DEFAULT);
		return { n: Number(m[1]), u: m[2] };
	}
	function unitText(u, n) {
		if (u === 'h') {
			return tr('h');
		}
		if (u === 'd') {
			return n === 1 ? tr('day') : tr('days');
		}
		return n === 1 ? tr('week') : tr('weeks');
	}
	/** The period as the result row shows it. */
	function spanLabel() {
		return window.FundusSpan ? window.FundusSpan.label(f.span || '', tr) : '';
	}
	/** From and to for the search: dates for "From – to", moments ("@seconds") for the others (js/collect.js). */
	function spanRange() {
		if (spanKind() === 'range') {
			return { from: f.from || '', to: f.to || '' };
		}
		return window.FundusSpan ? window.FundusSpan.range(f.span || '') : { from: '', to: '' };
	}
	/** Kept consistent: dates only with "From – to", old filters with dates become "From – to". */
	function spanTidy() {
		if (typeof f.span !== 'string' || !(window.FundusSpan ? window.FundusSpan.valid(f.span) : f.span === '')) {
			f.span = '';
		}
		if (!f.span && (f.from || f.to)) {
			f.span = 'range';
		}
		if (f.span !== 'range') {
			f.from = '';
			f.to = '';
		}
	}

	/** The album opened (1.1.0.73) – only while "Music & audio" is chosen. */
	function album() {
		return kinds().includes('audio') ? f.album || '' : '';
	}

	function toggleKind(id) {
		if (id === '') {
			f.type = '';
			return;
		}
		const k = kinds();
		const i = k.indexOf(id);
		if (i >= 0) {
			k.splice(i, 1);
			if (id === 'pinned') {
				f.fav = '';   // favourites off: "only" goes with them
			}
			if (id === 'mail') {
				const u = k.indexOf('unread');
				if (u >= 0) {
					k.splice(u, 1);   // "Not read" goes with the mails (1.1.8.25)
				}
			}
			if (id === 'audio') {
				// music off: its artist / album / title choice and an opened album go with it (Jo 04.12.2026)
				f.afield = '';
				f.album = '';
				f.albumName = '';
			}
		} else {
			k.push(id);
			if (id === 'audio') {
				f.afield = 'artist';   // music on: "Artist" chosen at once (Jo, 1.1.1.71)
			}
			// the order that fits (1.1.2.14, Jo): mails newest first, music A–Z
			if (id === 'mail') {
				f.sort = 'date';
			} else if (id === 'audio') {
				f.sort = 'name';
			}
		}
		f.type = typeOf(k, hiddenKinds());
	}

	/** Number of hits; "2.000+" when the server cut the list off. */
	function totalText() {
		return fmtN(st.partOf || st.total) + (st.more ? '+' : '');
	}

	function activeCount() {
		return kinds().length + hiddenKinds().length + (afield() ? 1 : 0) + (album() ? 1 : 0) + (favMode() ? 1 : 0) + (f.folder !== '' ? 1 : 0)
			+ (privacy.open ? 1 : 0)   // the private area unlocked (1.2.7.86)
			+ (spanKind() === 'range' ? ['from', 'to'].filter((k) => f[k] !== '').length : (f.span ? 1 : 0));
	}

	function kindLabel(id) {
		const k = KINDS.find((x) => x[0] === id);
		return k ? tr(k[1]) : id;
	}

	const CHIPS_KEY = 'fundus.app.chipsOpen';
	let chipsOpen = true;
	try {
		chipsOpen = localStorage.getItem(CHIPS_KEY) !== '0';
	} catch (e) {
		chipsOpen = true;
	}
	function renderChips() {
		// back at the top (no folder, album or artist list) by any way – ×, a chip, "Reset": no steps left to
		// go back (1.1.2.67, Jo: a back arrow stayed over the list; the Fundus sign that used to clear them is gone)
		if (nav.stack.length && !f.folder && !f.album && !f.afield) {
			nav.stack.length = 0;
			nav.pos.length = 0;
			nav.snap.length = 0;
			updateBack();
		}
		const box = $('fa-chips');
		if (pickHead(box)) {
			return;   // selecting (1.3.5.13): the circle for all and "4 selected" in its place
		}
		box.textContent = '';
		const add = (label, clear, icon, own) => {
			const c = document.createElement('button');
			c.type = 'button';
			c.className = 'fa-chip';
			c.setAttribute('aria-label', tr('Remove filter') + ': ' + label);
			if (icon) {
				c.insertAdjacentHTML('beforeend', icon);
			}
			c.appendChild(document.createTextNode(label));
			c.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
			c.addEventListener('click', () => {
				if (own) {
					own();   // does its own work (the private area: locked on the server first)
					return;
				}
				clear();
				save();
				search(false);
			});
			box.appendChild(c);
		};
		// the private area unlocked (1.2.7.86, Jo): a chip with the open lock – its × locks it again
		if (privacy.open) {
			add(tr('Private'), null, PRIV_OPEN.replace('fa-kind-ico', 'fa-chip-ico'), privacyLock);
			box.lastChild.classList.add('fa-chip-priv');
		}
		kinds().forEach((id) => {
			if (id === 'unread') {
				return;   // after "E-mail" (below)
			}
			add(kindLabel(id), () => toggleKind(id));
			if (id === 'mail' && kinds().includes('unread')) {
				add(tr('Not read'), () => toggleKind('unread'));
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'pinned' && favMode()) {
				add(tr('Favorites only'), () => { f.fav = ''; });
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'audio' && afield()) {
				add(tr(AFIELDS.find((x) => x[0] === afield())[1]), () => { f.afield = ''; });
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'audio' && album()) {
				// the opened album, with a record sign (1.1.0.73)
				add(f.albumName || tr('Album'), () => { f.album = ''; f.albumName = ''; },
					'<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/></svg>');
				box.lastChild.classList.add('fa-afield');
			}
		});
		hiddenKinds().forEach((id) => {
			add(tr('without {kind}', { kind: kindLabel(id) }), () => { f.type = typeOf(kinds(), hiddenKinds().filter((x) => x !== id)); },
				EYE_OFF.replace('fa-kind-ico', 'fa-chip-ico'));
			box.lastChild.classList.add('fa-chip-hide');
		});
		if (f.folder) {
			// the folder with a folder sign: a folder named like a kind ("Bilder") looked like the kind twice
			add(f.folder.split('/').filter(Boolean).pop() || '/', () => { f.folder = ''; },
				'<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>');
		}
		const clock = '<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
		if (spanKind() === 'range') {
			const off = () => {
				if (!f.from && !f.to) {
					f.span = '';
				}
			};
			if (f.from) {
				add(tr('from {date}', { date: shortDate(f.from) }), () => { f.from = ''; off(); }, clock);
			}
			if (f.to) {
				add(tr('until {date}', { date: shortDate(f.to) }), () => { f.to = ''; off(); }, clock);
			}
		} else if (f.span) {
			add(spanLabel(), () => { f.span = ''; }, clock);
		}
		// The filter row folds away like the progress pill (1.1.2.76, Jo): folded, one small chip with the
		// number of filters stands for them; a tap unfolds them again (remembered on this device).
		const nChips = box.children.length;
		box.classList.toggle('fa-chips-closed', nChips > 0 && !chipsOpen);
		if (nChips > 0) {
			const tog = document.createElement('button');
			tog.type = 'button';
			tog.className = 'fa-chip fa-chips-tog';
			tog.setAttribute('aria-expanded', chipsOpen ? 'true' : 'false');
			tog.setAttribute('aria-label', tr(chipsOpen ? 'Hide filters' : 'Show filters'));
			tog.title = tog.getAttribute('aria-label');
			tog.innerHTML = '<svg class="fa-chip-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>' +
				'<span>' + nChips + '</span>' +
				'<svg class="fa-chips-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
			tog.addEventListener('click', () => {
				chipsOpen = !chipsOpen;
				try {
					localStorage.setItem(CHIPS_KEY, chipsOpen ? '1' : '0');
				} catch (e) {
					// not remembered
				}
				softHeight(box, renderChips);   // gliding, as the progress pill (one door)
			});
			box.insertBefore(tog, box.firstChild);
		}
		const count = document.createElement('span');
		count.className = 'fa-count' + (st.searching ? ' fa-count-busy' : '');
		if (album()) {
			// an opened album: its songs in their order on the album, whatever the chosen order
			count.textContent = st.total === 1 && !st.more ? tr('1 song') : tr('{n} songs', { n: totalText() });   // no "order on the album" (1.1.1.46, Jo)
		} else if (f.q === '') {
			// No search term: everything (in the chosen folder/period), in the chosen order;
			// "best match" has nothing to rank by and means newest first here.
			const s0 = SORTS.find((x) => x[0] === sortNow() && x[0] !== 'score') || SORTS[1];
			count.textContent = (st.total === 1 && !st.more ? tr('1 entry') : tr('{n} entries', { n: totalText() })) + ' · ' + tr(s0[2]);
		} else {
			const s = SORTS.find((x) => x[0] === sortNow()) || SORTS[0];
			count.textContent = (st.total === 1 && !st.more ? tr('1 match') : tr('{n} matches', { n: totalText() })) + ' · ' + tr(s[2]);
		}
		// the search field took the place of the filter (ext:, ordner: … 1.1.1.99)
		const ovText = f.q !== '' && window.FundusOverride ? window.FundusOverride(st.override, tr) : '';
		if (ovText) {
			const ov = document.createElement('span');
			ov.className = 'fa-override';
			ov.textContent = ' · ' + ovText;
			count.appendChild(ov);
		}
		// where the time of the last search went: a measuring aid, only with the diagnosis switched on – under the mouse
		// (1.2.7.102, Jo) and by a tap (1.2.7.103, Jo)
		if (mmDiag()) {
			count.title = timingText();
			count.addEventListener('click', () => {
				// a toggle: tapping again hides it
				if (timingShown()) {
					hideToast();
					return;
				}
				const t = timingText();
				if (t) {
					toast(t, 15000);
					$('fa-toast').dataset.timing = '1';
				}
			});
		}
		// "Filing ›" in front of it, or "←" and the way in the filing (1.2.7.12)
		box.appendChild(abl() && !album() ? abl().line(count, totalText()) : count);
		// the line stays below the search bar while the list scrolls – in the filing and in the ordinary list, one and
		// two columns (1.2.7.14; 1.2.7.35, Jo: "always" – it scrolled away outside the filing)
		const stick = !!(abl() && !album());
		box.classList.toggle('fa-chips-stick', stick);
		if (stick) {
			const head = document.querySelector('.fa-head');
			document.documentElement.style.setProperty('--fa-stick', (head ? head.offsetHeight : 0) + 'px');
		}
		if (album() && st.albumFavs) {
			// the opened album's star (1.1.1.36): all its songs favourites, or none – as on the page
			box.appendChild(window.FundusFav.albumButton(f.album, st.albumFavs.ids, st.albumFavs, tr, 'fa-albumpin'));
		}
		const n = activeCount();
		$('fa-filter-count').textContent = String(n);
		$('fa-filter-count').hidden = n === 0;
	}

	// --------------------------------------------------------- filter sheet

	/*
	 * The kind buttons are made once and then only updated (1.1.0.66): the music tags ("Artist",
	 * "Album", "Title") right after "Music & audio" open and close softly with it – buttons made anew on
	 * every tap could not move.
	 */
	const kindBtns = { built: false, byId: {}, af: {}, fav: {}, span: {}, period: null, lastN: null, lastU: null };
	function renderSheet() {
		const kindBox = $('fa-kinds');
		if (!kindBtns.built || !kindBox.firstChild) {
			const resetBtn = $('fa-filter-reset');   // kept while the box is emptied (it may sit in it)
			kindBox.textContent = '';
			// alphabetically in the user's language, "All" first, "E-mail" and "Other" last (as the
			// Nextcloud page, 1.1.0.22);
			// "Pinned", "Clip", "Folders" right after "All" (1.1.0.24)
			const FIRST = ['', 'pinned', 'clip', 'folder'];
			const LAST = ['mail', 'other'];
			const pick = (ids) => ids.map((id) => KINDS.find((k) => k[0] === id));
			const sorted = [...pick(FIRST), ...KINDS.filter((k) => !FIRST.includes(k[0]) && !LAST.includes(k[0])).sort((x, y) => tr(x[1]).localeCompare(tr(y[1]), undefined, { sensitivity: 'base' })),
				...pick(LAST)];
			sorted.filter(([id]) => id !== 'unread').forEach(([id]) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fa-kind';
				b.addEventListener('click', () => {
					tapKind(id);
					sheetChanged();
				});
				kindBox.appendChild(b);
				kindBtns.byId[id] = b;
				// right after "Favorites": at the top of the list or favourites only (1.1.1.63), as the music tags
				if (id === 'pinned') {
					FAVMODES.forEach(([fid]) => {
						const a = document.createElement('button');
						a.type = 'button';
						a.className = 'fa-kind fa-afield fa-afield-shut';
						a.addEventListener('click', () => {
							f.fav = fid;
							sheetChanged();
						});
						kindBox.appendChild(a);
						kindBtns.fav[fid] = a;
					});
				}
				// right after "E-mail": "Not read" – only the mails not read yet (1.1.8.25, Jo)
				if (id === 'mail') {
					const a = document.createElement('button');
					a.type = 'button';
					a.className = 'fa-kind fa-afield fa-afield-shut';
					a.addEventListener('click', () => {
						toggleKind('unread');
						sheetChanged();
					});
					kindBox.appendChild(a);
					kindBtns.unread = a;
				}
				// right after "Music & audio": search only in one of its tags, in a colour of their own,
				// one at a time; shown only while music is chosen
				if (id === 'audio') {
					AFIELDS.forEach(([fid]) => {
						const a = document.createElement('button');
						a.type = 'button';
						a.className = 'fa-kind fa-afield fa-afield-shut';
						a.addEventListener('click', () => {
							f.afield = f.afield === fid ? '' : fid;
							f.album = '';   // a new choice: back to the albums (or songs) it lists
							f.albumName = '';
							sheetChanged();
						});
						kindBox.appendChild(a);
						kindBtns.af[fid] = a;
					});
				}
			});
			// "Period" and its choices after the kinds (1.1.8.22, Jo), as the music tags after "Music & audio"
			const per = document.createElement('button');
			per.type = 'button';
			per.className = 'fa-kind fa-period';
			per.addEventListener('click', () => {
				if (f.span) {
					if (spanKind() === 'last') {
						spanLast.kept = f.span;   // the hours or days typed come back with it
					}
					f.span = '';
				} else {
					f.span = spanLast.kept || LAST_DEFAULT;   // on: "Last 24 h" chosen at once
				}
				spanTidy();
				sheetChanged();
			});
			kindBox.appendChild(per);
			kindBtns.period = per;
			SPANS.forEach(([sid]) => {
				const a = document.createElement(sid === 'last' ? 'div' : 'button');
				a.className = 'fa-kind fa-afield fa-afield-shut fa-span';
				if (sid === 'last') {
					// "Last [24] [h]": the number can be typed, the unit changes with a tap (h → days → weeks)
					a.classList.add('fa-lastchip');
					a.setAttribute('role', 'button');
					const lab = document.createElement('span');
					lab.className = 'fa-lastlab';
					const n = document.createElement('input');
					n.type = 'text';
					n.inputMode = 'numeric';
					n.maxLength = 4;
					n.className = 'fa-lastn';
					n.setAttribute('aria-label', tr('Number'));
					const u = document.createElement('button');
					u.type = 'button';
					u.className = 'fa-lastu';
					a.append(lab, n, u);
					n.addEventListener('input', () => {
						n.value = n.value.replace(/\D/g, '').slice(0, 4);
						const v = Number(n.value);
						if (v > 0) {
							f.span = 'last:' + v + spanLast().u;
							spanTidy();
							sheetChanged();
						}
					});
					n.addEventListener('blur', () => renderSheet());
					n.addEventListener('focus', () => n.select());   // typing replaces the number
					u.addEventListener('click', (e) => {
						e.stopPropagation();
						const l = spanLast();
						f.span = 'last:' + l.n + { h: 'd', d: 'w', w: 'h' }[l.u];
						spanTidy();
						sheetChanged();
					});
					a.addEventListener('click', (e) => {
						if (e.target === n || spanKind() === 'last') {
							if (spanKind() !== 'last') {
								f.span = 'last:' + spanLast().n + spanLast().u;
								spanTidy();
								sheetChanged();
							}
							return;
						}
						f.span = 'last:' + spanLast().n + spanLast().u;
						spanTidy();
						sheetChanged();
					});
					kindBtns.lastN = n;
					kindBtns.lastU = u;
					kindBtns.lastLab = lab;
				} else {
					a.type = 'button';
					a.addEventListener('click', () => {
						if (spanKind() === 'last') {
							spanLast.kept = f.span;
						}
						f.span = sid;
						spanTidy();
						sheetChanged();
					});
				}
				kindBox.appendChild(a);
				kindBtns.span[sid] = a;
			});
			// the private area (1.2.7.86, Jo): a pill with a lock – a tap asks for the PIN; open, a tap locks again
			const pv = document.createElement('button');
			pv.type = 'button';
			pv.className = 'fa-kind fa-privkind';
			pv.addEventListener('click', () => (privacy.open ? privacyLock() : privacyUnlock()));
			kindBox.appendChild(pv);
			kindBtns.priv = pv;
			kindBox.appendChild(resetBtn);   // the last one, pushed to the right edge (1.1.2.39)
			kindBtns.built = true;
			Object.values(kindBtns.span).forEach((a) => a.classList.toggle('fa-afield-shut', !f.span));
			// as it is now, without moving (the sheet just opened)
			const music = kinds().includes('audio');
			Object.values(kindBtns.af).forEach((a) => a.classList.toggle('fa-afield-shut', !music));
			const favs = kinds().includes('pinned');
			Object.values(kindBtns.fav).forEach((a) => a.classList.toggle('fa-afield-shut', !favs));
			if (kindBtns.unread) {
				kindBtns.unread.classList.toggle('fa-afield-shut', !kinds().includes('mail'));
			}
		}
		const mails = kinds().includes('mail');
		if (kindBtns.unread) {
			const a = kindBtns.unread;
			const n = st.counts ? (st.counts.unread || 0) : null;
			a.textContent = tr('Not read') + (n !== null && mails ? ' ' + fmtN(n) : '');
			a.setAttribute('aria-pressed', kinds().includes('unread') ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !mails);
			a.tabIndex = mails ? 0 : -1;
			a.setAttribute('aria-hidden', mails ? 'false' : 'true');
		}
		KINDS.forEach(([id, label]) => {
			const b = kindBtns.byId[id];
			if (!b) {
				return;   // "Not read": a choice of the mails (above)
			}
			const n = st.counts ? (st.counts[id] || 0) : null;
			const on = id === '' ? f.type === '' : kinds().includes(id);
			const off = id !== '' && hiddenKinds().includes(id);   // third state: left out (1.1.2.28)
			b.setAttribute('aria-pressed', on ? 'true' : 'false');
			b.classList.toggle('fa-kind-hide', off);
			b.textContent = tr(label) + (n !== null ? ' ' + fmtN(n) : '');
			if (off) {
				b.insertAdjacentHTML('afterbegin', EYE_OFF);
				b.setAttribute('aria-label', tr('{kind} hidden', { kind: tr(label) }));
			} else {
				b.removeAttribute('aria-label');
			}
		});
		const music = kinds().includes('audio');
		AFIELDS.forEach(([fid, flabel]) => {
			const a = kindBtns.af[fid];
			a.textContent = tr(flabel);
			a.setAttribute('aria-pressed', f.afield === fid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !music);   // slides open / closed (CSS)
			a.tabIndex = music ? 0 : -1;
			a.setAttribute('aria-hidden', music ? 'false' : 'true');
		});
		const favs = kinds().includes('pinned');
		FAVMODES.forEach(([fid, flabel]) => {
			const a = kindBtns.fav[fid];
			a.textContent = tr(flabel);
			a.setAttribute('aria-pressed', favs && (f.fav === 'only' ? 'only' : '') === fid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !favs);
			a.tabIndex = favs ? 0 : -1;
			a.setAttribute('aria-hidden', favs ? 'false' : 'true');
		});
		if (kindBtns.priv) {
			const b = kindBtns.priv;
			b.hidden = !privacy.on;
			b.setAttribute('aria-pressed', privacy.open ? 'true' : 'false');
			b.textContent = tr('Private');
			b.insertAdjacentHTML('afterbegin', privacy.open ? PRIV_OPEN : PRIV_SHUT);
			b.title = tr(privacy.open ? 'Private area unlocked – tap to lock' : 'Private area locked – tap to unlock with your password');
		}
		const perOn = !!f.span;
		kindBtns.period.textContent = tr('Period');
		kindBtns.period.insertAdjacentHTML('afterbegin', '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>');
		kindBtns.period.setAttribute('aria-pressed', perOn ? 'true' : 'false');
		SPANS.forEach(([sid, slabel]) => {
			const a = kindBtns.span[sid];
			if (sid === 'last') {
				const l = spanLast();
				kindBtns.lastLab.textContent = tr(slabel);
				if (document.activeElement !== kindBtns.lastN) {
					kindBtns.lastN.value = String(l.n);
				}
				kindBtns.lastU.textContent = unitText(l.u, l.n);
				kindBtns.lastU.title = tr('Hours, days or weeks');
				kindBtns.lastN.tabIndex = perOn ? 0 : -1;
				kindBtns.lastU.tabIndex = perOn ? 0 : -1;
			} else {
				a.textContent = tr(slabel);
				a.tabIndex = perOn ? 0 : -1;
			}
			a.setAttribute('aria-pressed', spanKind() === sid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !perOn);
			a.setAttribute('aria-hidden', perOn ? 'false' : 'true');
		});
		$('fa-dates').hidden = spanKind() !== 'range';
		const sorts = $('fa-sorts');
		sorts.textContent = '';
		SORTS.forEach(([id, label]) => {
			if (id === 'ocr' && !ocrOnly()) {
				return;   // "Recently recognised" only with the filter "OCR" on
			}
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-sort';
			b.setAttribute('role', 'radio');
			b.setAttribute('aria-checked', sortNow() === id ? 'true' : 'false');
			b.textContent = tr(label);
			b.insertAdjacentHTML('beforeend', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>');
			b.addEventListener('click', () => {
				f.sort = id;
				sheetChanged();
			});
			sorts.appendChild(b);
		});
		presetsRender();
		if (document.activeElement !== $('fa-folder')) {
			$('fa-folder').value = f.folder;
		}
		$('fa-folder-clear').hidden = f.folder === '';
		$('fa-from').value = f.from;
		$('fa-to').value = f.to;
		$('fa-filter-done').textContent = sheet.dirty ? tr('Show matches') : tr('Show {n} matches', { n: totalText() });
	}

	/*
	 * Filter sheet: a tap shows its effect on the buttons at once; the search runs only when the
	 * sheet is closed (Done, Esc) – not after every tap, which made the buttons lag behind.
	 */
	const sheet = { dirty: false };

	/*
	 * Folder choice for the filter (the Fundus page uses Nextcloud's file picker; the app has
	 * none): a sheet over the filter, one folder level at a time from /api/folders. The path above
	 * goes back; the button below takes the folder shown.
	 */
	const fold = { path: '', seq: 0, onTake: null };   // onTake: the folder goes there, not into the filter (collect)

	function foldersOpen() {
		fold.onTake = null;
		const cur = $('fa-folder').value.trim();
		openSheet('fa-folders');
		foldersLoad(cur.replace(/\/+$/, ''), true);
	}

	async function foldersLoad(path, fallback) {
		const seq = ++fold.seq;
		const list = $('fa-folders-list');
		const take = $('fa-folders-take');
		take.disabled = true;
		list.textContent = '';
		const wait = document.createElement('p');
		wait.className = 'fa-folders-note';
		wait.textContent = tr('Loading …');
		list.appendChild(wait);
		let r;
		try {
			r = await api('/api/folders?path=' + encodeURIComponent(path));
		} catch (e) {
			if (seq !== fold.seq) {
				return;
			}
			if (fallback && path !== '') {
				foldersLoad('', false);   // the folder in the field is gone: start at the top
				return;
			}
			wait.textContent = e.message || tr('No connection to the server.');
			return;
		}
		if (seq !== fold.seq) {
			return;
		}
		fold.path = r.path || '';
		foldersPath();
		list.textContent = '';
		(r.folders || []).forEach((name) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-row fa-folder-row';
			b.innerHTML = FOLDER_ICON;
			const t = document.createElement('span');
			t.className = 'fa-folder-name';
			t.textContent = name;
			const arrow = document.createElement('span');
			arrow.className = 'fa-folder-go';
			arrow.textContent = '›';
			b.append(t, arrow);
			b.addEventListener('click', () => foldersLoad(fold.path + '/' + name, false));
			list.appendChild(b);
		});
		if (!(r.folders || []).length) {
			const none = document.createElement('p');
			none.className = 'fa-folders-note';
			none.textContent = tr('No folders in here.');
			list.appendChild(none);
		}
		const shown = fold.path === '' ? tr('All folders') : fold.path.split('/').pop();
		take.textContent = tr('Choose “{name}”', { name: shown });
		take.disabled = false;
	}

	function foldersPath() {
		const nav = $('fa-folders-path');
		nav.textContent = '';
		const parts = fold.path.split('/').filter(Boolean);
		const crumb = (label, path, last) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-crumb' + (last ? ' fa-crumb-here' : '');
			b.textContent = label;
			b.disabled = last;
			b.addEventListener('click', () => foldersLoad(path, false));
			nav.appendChild(b);
		};
		crumb(tr('All files'), '', parts.length === 0);
		parts.forEach((p, i) => {
			const sep = document.createElement('span');
			sep.className = 'fa-crumb-sep';
			sep.textContent = '›';
			nav.appendChild(sep);
			crumb(p, '/' + parts.slice(0, i + 1).join('/'), i === parts.length - 1);
		});
	}

	/** The folder picker for the collect sheet (1.1.2.41): starts in its folder; resolves with the folder or null. */
	function foldersPick(start) {
		return new Promise((resolve) => {
			if (fold.onTake) {
				fold.onTake(null);
			}
			fold.onTake = resolve;
			openSheet('fa-folders');
			foldersLoad(String(start || '').replace(/\/+$/, ''), true);
		});
	}

	function foldersTake() {
		if (fold.onTake) {
			const done = fold.onTake;
			fold.onTake = null;
			closeSheet('fa-folders');
			done(fold.path);
			return;
		}
		f.folder = fold.path;
		$('fa-folder').value = fold.path;
		$('fa-folder-clear').hidden = fold.path === '';
		closeSheet('fa-folders');
		sheetChanged();
	}

	/*
	 * Saved filters (1.1.2.82, Jo: choice A). A tap sets the whole combination (the search runs when
	 * the sheet closes, as with every filter tap); the one matching the filter now is gold. Its × asks to
	 * delete it. "Save as …" under the order keeps the filter now under a name;
	 * the same name again replaces it.
	 */
	function presetOf(name, withQ) {
		return { name, type: f.type || '', folder: f.folder || '', sort: sortNow() || SORT_DEFAULT, afield: f.afield || '',
			fav: f.fav === 'only' ? 'only' : '', from: f.from || '', to: f.to || '', span: f.span || '', q: withQ ? f.q : '' };
	}
	function presetOn(p) {
		const now = presetOf(p.name, p.q !== '');
		return ['type', 'folder', 'sort', 'afield', 'fav', 'from', 'to', 'span', 'q'].every((k) => String(p[k] || '') === String(now[k] || ''));
	}
	function presetApply(p) {
		Object.assign(f, { type: p.type || '', folder: p.folder || '', sort: p.sort || SORT_DEFAULT, afield: p.afield || '',
			fav: p.fav || '', from: p.from || '', to: p.to || '', span: p.span || '', album: '', albumName: '' });
		kindTidy();
		spanTidy();
		// the search field takes the saved search, or is emptied (1.1.3.1, Jo)
		f.q = p.q || '';
		$('fa-q').value = f.q;
		sheetChanged();
	}
	async function presetsStore(list, done) {
		try {
			const j = await apiPost('/api/filter/presets', { presets: list });
			if (!j || !Array.isArray(j.presets)) {
				throw new Error('save');
			}
			presets = j.presets;
			renderSheet();
			toast(done);
		} catch (e) {
			toast(tr('Could not save the filter'));
		}
	}
	function presetSaveAs() {
		const on = presets.find(presetOn);
		askOpen({
			title: tr('Save filter as …'),
			text: tr('Kinds, folder, period and order are kept under this name. The same name again replaces it.'),
			input: { value: on ? on.name : '', placeholder: tr('e.g. Scans 2026') },
			check: f.q ? { label: tr('With the search “{q}”', { q: f.q }), checked: !!(on && on.q) } : null,
			go: tr('Save'),
			keep: tr('Cancel'),
			primaryGo: true,
			onGo: (r) => {
				const name = r && r.value ? r.value.replace(/\s+/g, ' ').slice(0, 40) : '';
				if (!name) {
					toast(tr('No name – nothing saved'));
					return;
				}
				const p = presetOf(name, !!(r.checked && f.q));
				const list = presets.slice();
				const i = list.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
				if (i >= 0) {
					list[i] = p;
				} else {
					list.push(p);
				}
				presetsStore(list, tr('Saved as “{name}”', { name }));
			},
		});
	}
	function presetDelete(p) {
		askOpen({
			title: tr('Delete saved filter?'),
			text: '„' + p.name + '“',
			go: tr('Delete'),
			keep: tr('Cancel'),
			onGo: () => presetsStore(presets.filter((x) => x.name !== p.name), tr('“{name}” deleted', { name: p.name })),
		});
	}
	function presetsRender() {
		const box = $('fa-presets');
		$('fa-presets-box').hidden = presets.length === 0;
		box.textContent = '';
		presets.forEach((p) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-kind fa-preset';
			b.appendChild(Object.assign(document.createElement('span'), { className: 'fa-preset-name', textContent: p.name }));
			b.title = p.q ? tr('With the search “{q}”', { q: p.q }) : '';
			b.setAttribute('aria-pressed', presetOn(p) ? 'true' : 'false');
			// the × deletes (asks first) – like the × of the filter chips and of the search history
			// (1.1.2.89, Jo: one way to delete instead of a long press of its own)
			const x = document.createElement('span');
			x.className = 'fa-preset-x';
			x.setAttribute('role', 'button');
			x.setAttribute('aria-label', tr('Delete saved filter?') + ' ' + p.name);
			x.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
			b.appendChild(x);
			b.addEventListener('click', (e) => {
				if (e.target.closest('.fa-preset-x')) {
					e.preventDefault();
					presetDelete(p);
					return;
				}
				presetApply(p);
			});
			box.appendChild(b);
		});
	}

	/** The filter "OCR" shows only recognised PDFs (not "without OCR"). */
	function ocrOnly() {
		return String(f.type || '').split(',').includes('ocr');
	}
	/** The order asked for: "Recently recognised" counts only with the filter "OCR" on, else newest first. */
	function sortNow() {
		return f.sort === 'ocr' && !ocrOnly() ? 'date' : f.sort;
	}

	function sheetChanged(noRender) {
		kindTidy();
		save();
		sheet.dirty = true;
		if (!noRender) {
			renderSheet();
		}
		renderChips();
		$('fa-filter-done').textContent = tr('Show matches');
	}

	/*
	 * Sheets slide away as they came (1.0.4.43): opening slides them up (CSS); when one is hidden
	 * – by any way: ×, Cancel, the backdrop, done – a copy of it takes its place for a moment and
	 * slides down and fades, its backdrop clearing. The real sheet is closed at once, so nothing
	 * waits for the animation. The copy has no frames (MiniMark) and cannot be touched.
	 */
	function sheetOutSetup() {
		if (!window.MutationObserver) {
			return;
		}
		// where each scrolling part of a sheet stood: a hidden sheet reads 0
		document.addEventListener('scroll', (e) => {
			const t = e.target;
			if (t && t.nodeType === 1 && t.closest('.fa-sheet-wrap')) {
				t.fxTop = t.scrollTop;
			}
		}, true);
		const mo = new MutationObserver((list) => {
			for (const m of list) {
				if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
					continue;
				}
				if (m.target.hidden && m.oldValue === null) {
					sheetGhost(m.target);
					const sh = m.target.querySelector('.fa-sheet');
					if (sh && sh.style.animation === 'none') {
						sh.style.animation = '';   // hidden now: the next opening in the app lifts in as usual
					}
				} else if (!m.target.hidden && m.oldValue !== null && sheetFull()) {
					sheetSlideIn(m.target);
				}
			}
		});
		document.querySelectorAll('.fa-sheet-wrap').forEach((w) => mo.observe(w, { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true }));
	}
	/*
	 * Collecting from outside (Fundus+: bookmark, shortcut, share menu – 1.2.3.10, Jo): the
	 * dialogs glide all the way in from the bottom edge over the black page and all the way out again,
	 * instead of the short lift of the sheets in the app.
	 */
	const SHEET_FULL_MS = 360;
	function sheetFull() {
		return document.documentElement.classList.contains('fa-collecting');
	}
	function sheetSlideIn(w) {
		const sh = w.querySelector('.fa-sheet');
		if (!sh || !sh.animate) {
			return;
		}
		// below the edge from the first frame on – the page may still be drawing its first picture
		sh.style.animation = 'none';
		sh.style.transform = 'translateY(100%)';
		requestAnimationFrame(() => requestAnimationFrame(() => {
			sh.style.transform = '';
			// the sheets' own short lift (CSS) stays off while it is open: switched on again it would play a
			// second time (1.2.3.11, Jo: after gliding in, the dialog dropped and rose once more)
			sh.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: SHEET_FULL_MS, easing: 'cubic-bezier(.22, .8, .24, 1)',
				fill: 'backwards' });   // below the edge until it really runs: now and then its first picture came a moment before (1.3.3.0)
		}));
	}
	function sheetGhost(w) {
		const sheetEl = w.querySelector('.fa-sheet');
		if (!sheetEl || sheetEl.dataset.fxGone) {
			return;   // swiped down: it is out of sight already
		}
		const g = w.cloneNode(true);
		g.hidden = false;
		g.classList.remove('fa-sheet-wrap');   // not counted as an open sheet anywhere
		g.classList.add('fa-sheet-ghost');
		g.setAttribute('aria-hidden', 'true');
		g.inert = true;
		// what was typed and chosen (a copy has the values the page came with)
		const fo = w.querySelectorAll('input, textarea, select');
		const fc = g.querySelectorAll('input, textarea, select');
		fo.forEach((el, i) => {
			if (fc[i] && el.type !== 'file') {
				fc[i].value = el.value;
				if ('checked' in el) {
					fc[i].checked = el.checked;
				}
			}
		});
		const so = [...w.querySelectorAll('*')];
		const sc = [...g.querySelectorAll('*')];
		// frames and players: an empty area instead (a copied frame would load again)
		g.querySelectorAll('iframe, video, audio').forEach((f) => {
			const d = document.createElement('div');
			d.className = f.className + ' fa-ghost-frame';
			f.replaceWith(d);
		});
		w.after(g);
		so.forEach((el, i) => {
			if (el.fxTop && sc[i]) {
				sc[i].scrollTop = el.fxTop;
			}
		});
		const full = sheetFull();
		const ms = full ? SHEET_FULL_MS : 220;
		const sh = g.querySelector('.fa-sheet');
		const bd = g.querySelector('.fa-backdrop');
		if (sh && sh.animate) {
			sh.animate(full ? [{ transform: 'none' }, { transform: 'translateY(100%)' }]
				: [{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px)', opacity: 0 }],
			{ duration: ms, easing: full ? 'cubic-bezier(.4, 0, 1, 1)' : 'ease-in', fill: 'forwards' });
		}
		if (bd && bd.animate) {
			bd.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
		}
		setTimeout(() => g.remove(), ms + 20);
	}

	/**
	 * "Signed in to cloud.example.com as …" – server and login name in bold (1.2.3.1/1.2.3.2). Under the title of
	 * the settings and of the collect dialog (1.2.3.15, Jo: clips went into another account unnoticed).
	 */
	function whoFill(who) {
		if (!who) {
			return;
		}
		const parts = tr('Signed in to {server} as {name}', { server: '\u0001s\u0001', name: '\u0001n\u0001' }).split('\u0001');
		who.textContent = '';
		parts.forEach((part) => {
			if (part === 's' || part === 'n') {
				const b = document.createElement('strong');
				b.textContent = part === 's' ? location.hostname : D.uid;
				who.appendChild(b);
			} else if (part !== '') {
				who.appendChild(document.createTextNode(part));
			}
		});
	}

	/**
	 * The button that opens a sheet shows while it is open (1.1.8.6, Jo): the gear for the settings,
	 * the filter button for the filter – the on-state of the viewer's head buttons (a gold icon).
	 */
	const SHEET_BUTTONS = { 'fa-acct': 'fa-account', 'fa-filter': 'fa-filter-btn' };
	function sheetButton(id, open) {
		// the search field rests while a sheet over the list is open (1.1.8.8)
		setTimeout(() => {
			const any = ['fa-acct', 'fa-filter', 'fa-folders'].some((x) => $(x) && !$(x).hidden);
			document.body.classList.toggle('fa-listsheet', any);
			if (any && document.activeElement === $('fa-q')) {
				$('fa-q').blur();
			}
		}, 0);
		const b = SHEET_BUTTONS[id] ? $(SHEET_BUTTONS[id]) : null;
		if (b) {
			b.classList.toggle('fa-active', open);   // the viewer head's on-state (find, details)
			b.setAttribute('aria-expanded', open ? 'true' : 'false');
		}
	}

	// The sheets over the list (settings, filter, folders): their shade starts below the list's head
	// (1.1.8.7, Jo: choice A) – the head stays bright, the gear and the filter button show their gold
	// on-state and work as ever (a second tap closes).
	const LIST_SHEETS = ['fa-acct', 'fa-filter', 'fa-folders'];
	// edge: not a row – a sheet's shade, over the line below the head too
	function shadeTop(id) {
		const head = document.querySelector('.fa-head');
		if (LIST_SHEETS.includes(id) && head && !$('fa-main').hidden) {
			$(id).style.setProperty('--fa-shade-top', Math.max(0, Math.round(head.getBoundingClientRect().bottom)) + 'px');
		}
	}
	window.addEventListener('resize', () => LIST_SHEETS.forEach((id) => {
		if ($(id) && !$(id).hidden) {
			shadeTop(id);
		}
	}));

	function openSheet(id) {
		// the head stays usable: the gear while the filter is open (or the other way round) swaps them
		const other = { 'fa-acct': 'fa-filter', 'fa-filter': 'fa-acct' }[id];
		if (other && !$(other).hidden) {
			closeSheet(other);
			if (other === 'fa-filter' && !$('fa-folders').hidden) {
				closeSheet('fa-folders');
			}
		}
		shadeTop(id);
		$(id).hidden = false;
		sheetButton(id, true);
		// every sheet opens at its top (1.1.2.91, Jo: the filter kept where it was scrolled to when closed)
		$(id).querySelectorAll('.fa-sheet-body').forEach((el) => {
			el.scrollTop = 0;
		});
	}

	function closeSheet(id) {
		$(id).hidden = true;
		sheetButton(id, false);
		if (id === 'fa-filter' && sheet.dirty) {
			sheet.dirty = false;
			search(false);   // the filters chosen in the sheet, all at once
			return;
		}
		refreshIfPending();
	}

	// ------------------------------------------------------------ progress

	const prog = { samples: [], timer: null, on: false, last: 0 };


	const pctOf = (d, t) => (t > 0 ? Math.floor((d * 100) / t) : 100);
	// The folded line shows the open job from the same moving count as its row, so both agree.
	const progShort = { kind: '', left: '' };
	const rowRender = (id, kind) => (d, t) => {
		// a step that is finished: a short line with ✓, no bar (1.1.1.103, Jo: full bars said nothing)
		const fin = t > 0 && d >= t;
		const row = $(id + '-bar').closest('.fa-prow');
		if (row) {
			row.classList.toggle('fa-prow-done', fin);
		}
		$(id + '-num').textContent = fin ? '✓ ' + fmtN(t) : tr('{done} of {total}', { done: fmtN(d), total: fmtN(t) }) + ' · ' + pctOf(d, t) + ' %';
		$(id + '-bar').style.width = pctOf(d, t) + '%';
		if (progShort.kind === kind || (kind === 'w' && ['t', 'z', 'k'].includes(progShort.kind))) {   // making or tidying the word lists
			$('fa-progress-val').textContent = pctOf(d, t) + ' %' + (progShort.left ? ' · ' + progShort.left : '');
			$('fa-progress-bar').style.width = pctOf(d, t) + '%';
		}
	};
	const liveFiles = makeLive(rowRender('fa-pf', 'f'));
	const liveContent = makeLive(rowRender('fa-pc', 'c'));
	const liveWords = makeLive(rowRender('fa-pw', 'w'));
	// album covers from the internet (1.1.1.14): real numbers only – they come in bursts (a run every
	// 10 minutes), a forecast ran ahead and fell back (1.1.1.16, Jo: 126, then 106)
	const coversRow = rowRender('fa-pv', 'v');
	const liveCovers = { set: (d, t) => coversRow(d, t), stop: () => {} };
	// scanned PDFs waiting for text recognition (1.1.1.73): real numbers, like the covers
	const ocrRow = rowRender('fa-po', 'o');
	const filingRow = rowRender('fa-pb', 'b');   // the filing being worked out (1.2.7.45)
	// mails of the mail accounts being indexed (1.1.1.120): real numbers, like the covers
	const mailRow = rowRender('fa-pm', 'm');
	const previewRow = rowRender('fa-pr', 'r');   // occ fundus:previews at work (1.3.1.5)
	const stillRow = rowRender('fa-ps', 's');   // stills of videos being made (1.2.7.83): real numbers, like the covers

	/*
	 * The list follows every change: the server notes the time of the last change to the files
	 * (written or removed in the index, any file event). Asked every 10 seconds while the app is
	 * visible and on return; when it moved, the list is built anew – unless more pages are loaded
	 * below (they would be thrown away), the viewer or a sheet is open: then as soon as that is over.
	 */
	const changes = { t: null, f: null, pending: false, timer: null, last: 0 };
	/*
	 * Fewer requests while nothing happens (1.1.1.41, Jo): an open Fundus asked the server every
	 * 10 s (changes) and 20 s (progress) – the connection was never idle, and iOS kept a slow mobile
	 * connection even after joining a WLAN (an idle one is closed; the next request takes the WLAN).
	 * Now once a minute, and on any tap or key if the last check is older than 10 s. To return to
	 * the old pace: QUIET_POLL = false.
	 */
	const QUIET_POLL = true;
	const POLL_CHANGES = QUIET_POLL ? 60000 : 10000;
	const POLL_STATUS = QUIET_POLL ? 60000 : 20000;

	function canRefresh() {
		// not while clips are being deleted (or just were): the list would be rebuilt under the finger
		if (delQ.busy || delQ.list.length || Date.now() - delQ.last < 3000) {
			return false;
		}
		// a long list is refreshed where it stands too (searchRun, 1.1.1.54)
		// also behind an open file (1.3.3.5: with one column only once it was closed)
		return !document.querySelector('.fa-sheet-wrap:not([hidden])');
	}
	/** The list as the server has it, where it stands – now, or once the viewer or sheet is closed. */
	function refreshList() {
		if (canRefresh()) {
			changes.pending = false;
			search(false, true);
		} else {
			changes.pending = true;
		}
	}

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
			// the filing changed in another browser or on another device (THE LISTS FOLLOW BY THEMSELVES in js/ask 00-ask.js)
			const other = changes.f !== null && !!r.f && r.f !== changes.f;
			changes.f = r.f || null;
			if (r.f) {
				window.FundusFiling.know(r.f !== 'off');
			}
			if (other) {
				window.FundusFiling.heard();
			}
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
		document.addEventListener('keydown', busy, { capture: true, passive: true });   // keys: watches only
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
		if (s.filing && typeof s.filing.on === 'boolean' && !given) {   // (given: kept from when the page was made)
			window.FundusFiling.know(s.filing.on);
		}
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
		if (abl()) {
			abl().working(!!fb);   // "Filing ›" comes when it is done
		}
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
		const mode = w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : w.lines ? 'n' : 'w') : '';
		if (prog.tidy !== mode) {
			prog.tidy = mode;
			prog.samples = [];
		}
		prog.samples = prog.samples.filter((x) => now - x.t < 600000);
		prog.samples.push({ t: now, f: fK, c: cD, w: w ? w.done : 0 });
		const kind = namesOpen ? 'f' : (contentOpen ? 'c' : (w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : w.lines ? 'n' : 'w') : (fb ? 'b' : (cv ? 'v' : (oc ? 'o' : (ml ? 'm' : (sv ? 's' : 'r')))))));
		const left = kind === 'f' ? eta('f', p.filesTotal - p.filesKnown)
			: kind === 'c' ? eta('c', p.contentTotal - p.contentDone) : kind === 'w' || kind === 't' || kind === 'z' || kind === 'k' || kind === 'n' ? eta('w', w.total - w.done) : '';
		// further jobs running at the same time: named in the folded line (1.2.6.32, Jo)
		const others = [namesOpen, contentOpen, w, fb, cv, oc, ml, sv, pv].filter(Boolean).length - 1;
		$('fa-progress-label').textContent = tr({ f: 'Recording files', c: 'Indexing contents', w: 'Making word lists', t: 'Tidying word lists', z: 'Reorganizing the database', k: 'Recognizing document types', n: 'Reading recipients on PDFs', b: 'Working out the filing', v: 'Album cover search', o: 'Text recognition', m: ml && ml.att ? 'Reading mail attachments' : 'E-mail', s: 'Video previews', r: pv && pv.repair ? 'Repairing previews' : 'Checking previews' }[kind])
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
		$('fa-pw-label').textContent = tr(w && w.opt ? 'Reorganizing the database' : w && w.tidy ? 'Tidying word lists' : w && w.cls ? 'Recognizing document types' : w && w.lines ? 'Reading recipients on PDFs' : 'Making word lists');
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
		n: 'Fundus reads on each PDF where recipient and sender stand, newest first. Until then, some may lie under “without recipient”.',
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
			nc.addEventListener('click', () => window.FundusSaveUrl(h.download, h.name));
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
		if (navMedia()) {
			// a picture or video that cannot be shown: still one among the others – arrows and swipe go on from here (1.3.3.4)
			zoom.img = c;
			imgNavFresh();
		}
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

	function textWidth(str, family) {
		measureCtx.font = '100px ' + (family || 'sans-serif');
		return measureCtx.measureText(str).width;
	}

	function pdfMarkBox(vp, it, style, from, to) {
		const t = it.transform;
		const size = Math.hypot(t[2], t[3]) || it.height || 10;
		const full = textWidth(it.str, style && style.fontFamily);
		const x0 = full > 0 ? textWidth(it.str.slice(0, from), style && style.fontFamily) / full : from / it.str.length;
		const x1 = full > 0 ? textWidth(it.str.slice(0, to), style && style.fontFamily) / full : to / it.str.length;
		const ascent = style && style.ascent > 0 && style.ascent < 1.5 ? style.ascent : 0.8;
		const descent = style && style.descent < 0 && style.descent > -1 ? style.descent : -0.2;
		// item space: x along the baseline, y up; mapped through the item's matrix (rotated text too)
		const hx = Math.hypot(t[0], t[1]) || 1;
		const ux = [t[0] / hx, t[1] / hx];
		// "up" is always at right angles to the baseline: some PDFs (e.g. printed by Safari/Chrome)
		// carry a mirrored text matrix, and taking its y axis put the marks a line too low
		const uy = [-ux[1], ux[0]];
		const w = it.width || 0;
		const pts = [[w * x0, size * descent], [w * x1, size * descent], [w * x0, size * ascent], [w * x1, size * ascent]]
			.map(([x, y]) => vp.convertToViewportPoint(t[4] + x * ux[0] + y * uy[0], t[5] + x * ux[1] + y * uy[1]));
		const xs = pts.map((q) => q[0]);
		const ys = pts.map((q) => q[1]);
		const L = Math.min(...xs), R = Math.max(...xs), T = Math.min(...ys), B = Math.max(...ys);
		if (!(R - L > 0.5) || !(B - T > 0.5) || R < 0 || B < 0 || L > vp.width || T > vp.height || B - T > vp.height / 4) {
			return null;
		}
		return [L, T, R, B];
	}

	// One mark per line: pieces of one hit (a PDF often splits words into several text items)
	// that lie on the same line become one box instead of a row of small overlapping ones.
	function pdfMarkEls(vp, boxes) {
		const lines = [];
		boxes.forEach((b) => {
			const l = lines.find((x) => Math.min(x[3], b[3]) - Math.max(x[1], b[1]) > 0.5 * Math.min(x[3] - x[1], b[3] - b[1]));
			if (l) {
				l[0] = Math.min(l[0], b[0]);
				l[1] = Math.min(l[1], b[1]);
				l[2] = Math.max(l[2], b[2]);
				l[3] = Math.max(l[3], b[3]);
			} else {
				lines.push(b.slice());
			}
		});
		return lines.map(([L, T, R, B]) => {
			const d = document.createElement('div');
			d.className = 'fa-pdf-mark';
			d.style.left = (L / vp.width * 100) + '%';
			d.style.top = (T / vp.height * 100) + '%';
			d.style.width = ((R - L) / vp.width * 100) + '%';
			d.style.height = ((B - T) / vp.height * 100) + '%';
			return d;
		});
	}

	async function drawPage(P, p, n) {
		if (p.drawn || p.busy || viewer.pdf !== P) {
			return;
		}
		p.busy = true;
		try {
			const page = await P.doc.getPage(n);
			if (!p.want || viewer.pdf !== P) {
				return;   // scrolled away meanwhile
			}
			const width = p.el.clientWidth || $('fa-viewer-frame').clientWidth;
			const v1 = page.getViewport({ scale: 1 });
			// at most 2600 pixels wide (zoomed 4× on a phone: 3100) – a canvas that size per page is
			// what the phone can keep in memory for the pages around the visible part
			const dpr = Math.min(window.devicePixelRatio || 1, 2, 2600 / Math.max(1, width));
			const vp = page.getViewport({ scale: (width / v1.width) * dpr });
			const canvas = document.createElement('canvas');
			canvas.width = Math.floor(vp.width);
			canvas.height = Math.floor(vp.height);
			p.el.style.aspectRatio = v1.width + ' / ' + v1.height;
			canvas.__fxGlyphs = [];   // where pdf.js draws each letter, for the text layer (1.1.8.11)
			p.task = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
			await p.task.promise;
			const glyphs = canvas.__fxGlyphs;
			delete canvas.__fxGlyphs;
			if (viewer.pdf !== P) {
				return;
			}
			const old = p.el.querySelector('canvas');
			if (old) {
				old.remove();
			}
			p.el.prepend(canvas);   // the marks of found words lie on top of it
			p.drawn = true;
			pdfTextLayer(p, page, v1, glyphs, canvas.width, canvas.height).catch(() => {});   // the text to mark and copy (1.1.8.8)
			if (P.ocrShow) {
				ocrLayer(P, p, page).catch(() => {});   // the recognised text shown: on this page too
			}
			if (Math.abs((p.el.clientWidth || width) - width) > 2) {
				// zoomed while it was being drawn: once more at the new size
				p.drawn = false;
				setTimeout(() => drawPage(P, p, n), 0);
			}
			if (P.spinOff) {
				P.spinOff();   // the first page is there
				P.spinOff = null;
				primeShown(800);   // the PDF is loaded now: its printout can be laid out
			}
		} catch (e) {
			// cancelled (scrolled away or closed) – drawn again when it comes back
		} finally {
			p.busy = false;
			p.task = null;
			// it came back while this drawing was being cancelled (the observer does not tell again):
			// draw it now – before, it stayed white with only the marks of found words on it
			if (!p.drawn && p.want && viewer.pdf === P) {
				setTimeout(() => drawPage(P, p, n), 0);
			}
		}
	}

	/*
	 * The page's text as an invisible layer over the drawing, to mark and copy (1.1.8.8; rebuilt
	 * 1.1.8.11, Jo: "the marking must hit the text, as in the Mac's Preview"). The places come from the
	 * drawing itself: while pdf.js draws the page, it notes where every letter goes (start, end, size –
	 * a small addition to js/pdfjs/pdf.mjs). Each line of the page becomes one line of invisible text
	 * laid over it, every letter exactly as wide as the drawn one (its own spacing), so a marking starts
	 * and ends where the letters are, a double click takes the word. Pages whose letters pdf.js cannot
	 * tell (drawn fonts, vertical text) get pdf.js' own text layer.
	 */
	const tlMeasure = document.createElement('canvas').getContext('2d');
	const tlWidths = new Map();
	let tlBase = null;   // the stand-in font's baseline in its 100 px line, measured once
	function tlWidth(ch) {
		let w = tlWidths.get(ch);
		if (w === undefined) {
			tlMeasure.font = '100px sans-serif';
			w = tlMeasure.measureText(ch).width;
			tlWidths.set(ch, w);
		}
		return w;
	}
	function tlBaseline() {
		if (tlBase === null) {
			tlMeasure.font = '100px sans-serif';
			const m = tlMeasure.measureText('Hxgé');
			const a = m.fontBoundingBoxAscent || 92;
			const d = m.fontBoundingBoxDescent || 23;
			tlBase = (100 - (a + d)) / 2 + a;   // line-height 1: the content box sits centred in the line
		}
		return tlBase;
	}

	async function pdfTextLayer(p, page, v1, glyphs, cw, ch) {
		const old = p.el.querySelector('.textLayer');
		if (old) {
			old.remove();
		}
		const div = document.createElement('div');
		div.className = 'textLayer';
		div.dataset.pw = String(v1.width);
		div.style.setProperty('--scale-factor', String((p.el.clientWidth || 1) / v1.width));
		div.style.setProperty('--pw', String(p.el.clientWidth || 1));
		if (glyphs && glyphs.length && !glyphs.incomplete && cw > 0 && ch > 0) {
			div.classList.add('fx-tl');
			glyphLines(div, glyphs, cw, ch);
			p.el.appendChild(div);
		} else {
			if (!pdfLib || !pdfLib.TextLayer) {
				return;
			}
			p.el.appendChild(div);
			const k = (p.el.clientWidth || 1) / v1.width;
			const tl = new pdfLib.TextLayer({ textContentSource: page.streamTextContent({ includeMarkedContent: true, disableNormalization: true }), container: div, viewport: page.getViewport({ scale: k }) });
			await tl.render();
		}
		const end = document.createElement('div');
		end.className = 'endOfContent';
		div.appendChild(end);
		// marking with the mouse: pdf.js' trick so the marking does not jump past the end of a line
		div.addEventListener('mousedown', () => div.classList.add('selecting'));
		window.addEventListener('mouseup', () => div.classList.remove('selecting'));
	}

	/** The noted letters, in drawing order, grouped into lines and laid out as invisible text. */
	function glyphLines(layer, glyphs, cw, ch) {
		const lines = [];
		let L = null;
		for (const g of glyphs) {
			const u = typeof g.u === 'string' ? g.u : '';
			if (u === '' || !(g.em > 0)) {
				continue;
			}
			const vx = g.ex - g.bx;
			const vy = g.ey - g.by;
			const len = Math.hypot(vx, vy);
			if (L) {
				const rx = g.bx - L.bx;
				const ry = g.by - L.by;
				const along = rx * L.dx + ry * L.dy;
				const perp = rx * L.dy - ry * L.dx;
				const last = L.items[L.items.length - 1];
				if (Math.abs(perp) < 0.3 * L.em && Math.abs(g.em - L.em) < 0.25 * L.em
					&& along > last.a + last.w - 0.4 * L.em && along < last.a + last.w + 4 * L.em) {
					L.items.push({ u, a: along, w: len, sp: g.sp || /^\s+$/.test(u) });
					continue;
				}
			}
			const dx = len > 0 ? vx / len : 1;
			const dy = len > 0 ? vy / len : 0;
			L = { bx: g.bx, by: g.by, dx, dy, em: g.em, items: [{ u, a: 0, w: len, sp: g.sp || /^\s+$/.test(u) }] };
			lines.push(L);
		}
		const B = tlBaseline();
		const frag = document.createDocumentFragment();
		lines.forEach((ln, li) => {
			const box = document.createElement('div');
			box.className = 'fx-tl-line';
			box.setAttribute('role', 'presentation');
			// the line's top left: the baseline's start, up by the stand-in font's baseline
			const up = B * ln.em / 100;
			const x = ln.bx + ln.dy * up;
			const y = ln.by - ln.dx * up;
			box.style.left = (x / cw * 100).toFixed(4) + '%';
			box.style.top = (y / ch * 100).toFixed(4) + '%';
			const s = (ln.em / cw / 100).toFixed(7);   // 100 px of the stand-in font → the drawn size, by page width
			const ang = Math.atan2(ln.dy, ln.dx);
			box.style.transform = (Math.abs(ang) > 0.002 ? 'rotate(' + ang.toFixed(5) + 'rad) ' : '') + 'scale(calc(var(--pw) * ' + s + '))';
			const toPx = 100 / ln.em;   // page pixels of the drawing → pixels of the 100 px stand-in font
			ln.items.forEach((it, k) => {
				const next = ln.items[k + 1];
				let target = next ? next.a - it.a : it.w;
				let gapAfter = 0;
				if (next && !it.sp && !next.sp && next.a - (it.a + it.w) > 0.15 * ln.em) {
					// words set apart without a space letter: a space for copying, as wide as the gap
					target = it.w;
					gapAfter = next.a - (it.a + it.w);
				}
				const sp = document.createElement('span');
				sp.textContent = it.u;
				sp.style.letterSpacing = (target * toPx - tlWidth(it.u)).toFixed(3) + 'px';
				box.appendChild(sp);
				if (gapAfter > 0) {
					const gap = document.createElement('span');
					gap.textContent = ' ';
					gap.style.letterSpacing = (gapAfter * toPx - tlWidth(' ')).toFixed(3) + 'px';
					box.appendChild(gap);
				}
			});
			frag.appendChild(box);
			if (li < lines.length - 1) {
				frag.appendChild(document.createElement('br'));   // a line break when copied
			}
		});
		layer.appendChild(frag);
	}

	// the page grew or shrank (zoom, a wider window): the text layer goes along at once
	const pdfTextFit = new ResizeObserver((entries) => entries.forEach((e) => {
		const tl = e.target.querySelector('.textLayer');
		if (tl) {
			tl.style.setProperty('--scale-factor', String(e.target.clientWidth / Number(tl.dataset.pw || 1)));
			tl.style.setProperty('--pw', String(e.target.clientWidth));
		}
	}));

	function releasePage(p) {
		if (p.task) {
			p.task.cancel();
		}
		const tl = p.el.querySelector('.textLayer');
		if (tl) {
			tl.remove();
		}
		const c = p.el.querySelector('canvas');
		if (c) {
			c.width = 0;   // gives the memory back at once (iOS keeps canvases otherwise)
			c.height = 0;
			c.remove();
		}
		p.drawn = false;
	}

	/** Page number while scrolling: "3 / 12". */
	function pdfCounter(P, box) {
		const mid = box.scrollTop + box.clientHeight / 2;
		let n = 1;
		for (const p of P.pages) {
			if (p.el.offsetTop <= mid) {
				n = Number(p.el.dataset.n);
			} else {
				break;
			}
		}
		$('fa-pdf-pages').textContent = tr('Page {n}', { n });   // the page only – "1 / 204" looked like a count of finds
	}

	const PDF_MAX = 4;
	function pdfZoomUi(P) {
		$('fa-viewer-frame').style.setProperty('--fa-pdf-zoom', String(P.scale));
	}
	function pdfZoomed() {
		return !$('fa-viewer').hidden && viewer.mode === 'pdf' && !!viewer.pdf && viewer.pdf.scale > 1.01;
	}

	/**
	 * Zooms the PDF to scale sc (1 = page width … PDF_MAX) so that the point of the document that was
	 * under the screen point (ax, ay) at the start (anchor from pdfAnchor) comes under (sx, sy) – the
	 * fingers' middle, the mouse, the tapped place. The pages are only stretched here (sharp again in
	 * pdfRedraw once the gesture ends).
	 */
	function pdfAnchor(cx, cy) {
		const box = $('fa-viewer-frame');
		const P = viewer.pdf;
		if (!P) {
			return null;
		}
		const r = box.getBoundingClientRect();
		const px = box.scrollLeft + cx - r.left;
		const py = box.scrollTop + cy - r.top;
		// the page under the point (or the nearest one), and where in it – pages and gaps scale
		// differently, so a plain factor would drift by many pages in a long document
		let best = P.pages[0];
		let dist = Infinity;
		for (const pg of P.pages) {
			const el = pg.el;
			const d = py < el.offsetTop ? el.offsetTop - py : (py > el.offsetTop + el.offsetHeight ? py - el.offsetTop - el.offsetHeight : 0);
			if (d < dist) {
				dist = d;
				best = pg;
				if (d === 0) {
					break;
				}
			}
			if (el.offsetTop > py + 2000) {
				break;
			}
		}
		const el = best.el;
		return { el, fx: (px - el.offsetLeft) / Math.max(1, el.offsetWidth), fy: (py - el.offsetTop) / Math.max(1, el.offsetHeight) };
	}
	function pdfScaleTo(sc, anchor, sx, sy) {
		const P = viewer.pdf;
		if (!P) {
			return;
		}
		P.scale = Math.min(PDF_MAX, Math.max(1, sc));
		pdfZoomUi(P);
		if (anchor) {
			const box = $('fa-viewer-frame');
			const r = box.getBoundingClientRect();
			box.scrollLeft = anchor.el.offsetLeft + anchor.fx * anchor.el.offsetWidth - (sx - r.left);
			box.scrollTop = anchor.el.offsetTop + anchor.fy * anchor.el.offsetHeight - (sy - r.top);
		}
	}
	/** Draws the pages in view anew at the current size (after a zoom); the others when they come. */
	function pdfRedraw() {
		const P = viewer.pdf;
		if (!P) {
			return;
		}
		const box = $('fa-viewer-frame');
		P.pages.forEach((p) => {
			p.drawn = false;   // the old drawing stays (stretched) until the sharp one replaces it
		});
		P.pages.forEach((p, i) => {
			const r = p.el.getBoundingClientRect();
			if (r.bottom > -box.clientHeight && r.top < box.clientHeight * 2.5) {
				p.want = true;
				drawPage(P, p, i + 1);
			} else {
				releasePage(p);
			}
		});
		// no jump back to the current find: the zoom keeps the place the user zoomed into
	}
	/** Smoothly to scale sc around the screen point (x, y) – double tap, buttons. */
	function pdfAnimate(sc, x, y) {
		const P = viewer.pdf;
		if (!P) {
			return;
		}
		const anchor = pdfAnchor(x, y);
		const from = P.scale;
		const to = Math.min(PDF_MAX, Math.max(1, sc));
		const t0 = performance.now();
		const ms = 200;
		cancelAnimationFrame(pdfAnimate.raf);
		const step = (now) => {
			const k = Math.min(1, (now - t0) / ms);
			const e = 1 - Math.pow(1 - k, 3);
			pdfScaleTo(from + (to - from) * e, anchor, x, y);
			if (k < 1) {
				pdfAnimate.raf = requestAnimationFrame(step);
			} else {
				pdfRedraw();
			}
		};
		pdfAnimate.raf = requestAnimationFrame(step);
	}

	/*
	 * Zooming the PDF (1.1.0.9): pinch with two fingers around their middle, double tap in (2.5×) and
	 * out again to page width, trackpad pinch / Ctrl or Cmd + wheel around the mouse, double click.
	 * One finger scrolls (also sideways when zoomed). Safari's own page zoom stays off: it scaled the
	 * whole app, and the swipe back took two fingers for itself.
	 */
	function pdfGestureSetup() {
		const box = $('fa-viewer-frame');
		const on = () => !$('fa-viewer').hidden && viewer.mode === 'pdf' && !!viewer.pdf;
		const g = { pinch: null, tap: null, wheelT: 0, gest: null };
		['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => box.addEventListener(n, (e) => {
			if (!on()) {
				return;
			}
			e.preventDefault();
			// Safari on the Mac: trackpad pinch (on the iPhone the touches below do it)
			if (g.touchAt && Date.now() - g.touchAt < 1000) {
				return;
			}
			if (n === 'gesturestart') {
				g.gest = { s0: viewer.pdf.scale, anchor: pdfAnchor(e.clientX, e.clientY), x: e.clientX, y: e.clientY };
			} else if (g.gest && n === 'gesturechange') {
				pdfScaleTo(g.gest.s0 * e.scale, g.gest.anchor, g.gest.x, g.gest.y);
			} else if (g.gest) {
				g.gest = null;
				pdfRedraw();
			}
		}));
		const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
		const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
		box.addEventListener('touchstart', (e) => {
			g.touchAt = Date.now();
			if (!on()) {
				return;
			}
			if (e.touches.length === 2) {
				const [x, y] = mid(e.touches);
				g.pinch = { d0: Math.max(10, gap(e.touches)), s0: viewer.pdf.scale, anchor: pdfAnchor(x, y) };
				g.tap = null;
				e.preventDefault();
			} else if (e.touches.length > 2) {
				g.pinch = null;
			}
		}, { passive: false });
		box.addEventListener('touchmove', (e) => {
			if (!g.pinch || !on()) {
				return;
			}
			if (e.touches.length < 2) {
				return;
			}
			e.preventDefault();
			const [x, y] = mid(e.touches);
			const sc = g.pinch.s0 * gap(e.touches) / g.pinch.d0;
			cancelAnimationFrame(g.raf);
			g.raf = requestAnimationFrame(() => pdfScaleTo(sc, g.pinch && g.pinch.anchor, x, y));
		}, { passive: false });
		box.addEventListener('touchend', (e) => {
			if (!on()) {
				return;
			}
			if (g.pinch) {
				if (e.touches.length < 2) {
					g.pinch = null;
					g.tapBlock = Date.now();   // the fingers lifting is no tap
					setTimeout(pdfRedraw, 30);
				}
				return;
			}
			// double tap: in to 2.5× at the place, the next one back to page width
			if (e.touches.length || e.changedTouches.length !== 1 || Date.now() - (g.tapBlock || 0) < 400) {
				return;
			}
			const t = e.changedTouches[0];
			const now = Date.now();
			if (g.tap && now - g.tap.at < 320 && Math.hypot(t.clientX - g.tap.x, t.clientY - g.tap.y) < 30) {
				g.tap = null;
				e.preventDefault();
				pdfAnimate(viewer.pdf.scale > 1.01 ? 1 : 2.5, t.clientX, t.clientY);
			} else {
				g.tap = { at: now, x: t.clientX, y: t.clientY };
			}
		}, { passive: false });
		box.addEventListener('touchmove', () => {
			g.tap = null;   // a scroll is no tap
		}, { passive: true });
		// Computer: trackpad pinch (Chrome: a wheel with Ctrl) or Ctrl/Cmd + mouse wheel
		box.addEventListener('wheel', (e) => {
			if (!on() || !(e.ctrlKey || e.metaKey)) {
				return;
			}
			e.preventDefault();
			const P = viewer.pdf;
			if (smartTap(e)) {   // as a double tap with a finger
				pdfAnimate(P.scale > 1.01 ? 1 : 2.5, e.clientX, e.clientY);
				return;
			}
			if (!g.wheel || Date.now() - g.wheel.at > 250 || Math.hypot(e.clientX - g.wheel.x, e.clientY - g.wheel.y) > 4) {
				g.wheel = { anchor: pdfAnchor(e.clientX, e.clientY), x: e.clientX, y: e.clientY };
			}
			g.wheel.at = Date.now();
			const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
			pdfScaleTo(P.scale * Math.exp(-dy * 0.01), g.wheel.anchor, g.wheel.x, g.wheel.y);
			clearTimeout(g.wheelT);
			g.wheelT = setTimeout(pdfRedraw, 200);
		}, { passive: false });
		box.addEventListener('dblclick', (e) => {
			if (!on() || Date.now() - (g.touchAt || 0) < 1000) {
				return;   // after a touch the double tap was handled already
			}
			if (e.target instanceof Element && e.target.closest('.textLayer span')) {
				return;   // on a word: the browser marks it (1.1.8.8) – zoom with a double click beside the text
			}
			e.preventDefault();
			pdfAnimate(viewer.pdf.scale > 1.01 ? 1 : 2.5, e.clientX, e.clientY);
		});
	}

	/*
	 * The find bar under the head (1.1.0.11) – the same for PDFs and text files as MiniMark's own: field
	 * with the count in it, ⌃ ⌄ and ×. Opened from a Fundus search it opens by itself with the search
	 * word and its places marked (no keyboard); the magnifier opens it with the caret in the field.
	 * Closing takes the marks away.
	 */
	/*
	 * The words looked for in the viewer, most recent first (1.1.0.35): opened without a Fundus
	 * search, the find field starts with the last one; the others are offered below the field.
	 */
	// one list with MiniMark's find field (1.1.0.47): same key, same rules (up to 30 kept, newest first)
	const FIND_KEY = 'md-editor.findHist';
	const FIND_OLD = 'fundus.app.findRecent';   // Fundus' own list until 1.1.0.46: merged in once
	const FH_MAX = 30;
	const FH_SHOW = 10;
	function findRecent() {
		const read = (k) => {
			try {
				const a = JSON.parse(localStorage.getItem(k) || '[]');
				return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()) : [];
			} catch (e) {
				return [];
			}
		};
		let list = read(FIND_KEY);
		const old = read(FIND_OLD);
		if (old.length) {
			list = [...list, ...old.filter((x) => !list.includes(x))];
			findPut(list);
			try {
				localStorage.removeItem(FIND_OLD);
			} catch (e) {
				// stays for the next try
			}
		}
		return list;
	}
	function findPut(list) {
		try {
			if (list.length) {
				localStorage.setItem(FIND_KEY, JSON.stringify(list.slice(0, FH_MAX)));
			} else {
				localStorage.removeItem(FIND_KEY);
			}
		} catch (e) {
			// not kept (private mode)
		}
	}
	/** Kept as used (↩, a step, closing the bar, 3 s rest with places found); through the list when it is there. */
	function findRemember(text) {
		const t = String(text || '').trim();
		if (t.length < 2) {
			return;
		}
		if (findHist) {
			findHist.remember(t);
		} else {
			findPut([t, ...findRecent().filter((x) => x !== t)]);
		}
	}
	/*
	 * The recently used words under the find field (1.1.0.47): the same list as under Fundus'
	 * search field (js/history.js – the same opening rule, ↓/↑, ↩, × per row, Esc closes the list
	 * first), but kept in this browser in the list MiniMark's find field uses, so both show the
	 * same words.
	 */
	let findHist = null;
	function findHistSetup() {
		if (!window.FundusHistory) {
			return;
		}
		const inp = $('fa-find-q');
		findHist = window.FundusHistory({
			input: inp,
			mount: inp.parentElement,
			request: (method, path, data) => {
				if (path === '/api/history/remove') {
					findPut(data && data.all ? [] : findRecent().filter((x) => x !== data.q));
				} else if (method === 'POST') {
					const t = String(data.q || '').trim();
					findPut([t, ...findRecent().filter((x) => x !== t)]);
				}
				return Promise.resolve({ items: findRecent().map((q) => ({ q })) });
			},
			pick: () => {
				pdfFindTyped();
				findUi();
			},
			hasHits: () => find.list.length > 0,
			tr,
			cacheKey: 'fundus.app.findCache',
			allUntilTyped: true,   // the field starts with the last word: all of them at first
			noClear: true,   // as in MiniMark: × per word, no "clear all"
			refetchMs: 0,    // MiniMark may have added words meanwhile: read the list each time
			keepFocus: true,   // 1.2.6.14: picking a term leaves the cursor here, as before
			arrowOpens: false,   // 1.2.3.33 (Jo): opening a document put the cursor here – ↓ opened this list
		});
	}
	/**
	 * The keys to what the viewer shows (1.1.0.56): arrows, page keys and space scroll the PDF or text
	 * (the one rule in collect.js, FundusMiniMark.focusBox – MiniMark's page goes the same way). Not
	 * while a field of the viewer has the cursor (the find field after a Fundus search).
	 */
	function viewerKeys() {
		const a = document.activeElement;
		if ($('fa-viewer').hidden || !window.FundusMiniMark
			|| (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#fa-viewer'))) {
			return;
		}
		if (viewer.mode === 'pdf' || findText()) {
			window.FundusMiniMark.focusBox($('fa-viewer-frame'));
		}
	}
	/** The keys to what the viewer shows, whatever it is. */
	function viewerFocus() {
		const fr = viewer.mode === 'md' ? mmFrame() : null;
		if (fr && window.FundusMiniMark && window.FundusMiniMark.focusDoc) {
			window.FundusMiniMark.focusDoc(fr);
		} else {
			viewerKeys();
		}
	}
	/** What is searched as text: a text file, a mail, the help (1.2.7.114). */
	const findText = () => ['text', 'mail', 'help'].includes(viewer.mode);
	function findCan() {
		return (viewer.mode === 'pdf' && !!viewer.pdf) || (findText() && !!viewer.text);
	}
	function pdfFindToggle(open, focus = true) {
		const q = $('fa-find-q');
		pdfQ.open = open;
		clearTimeout(pdfQ.t);
		$('fa-pfind').hidden = !open;
		q.placeholder = tr(findText() ? 'Find in the text' : 'Find in the PDF …');
		mmFindUi(findCan() ? open : null);
		if (open) {
			// searched with Fundus: its words are in the field already, their places stay marked
			// (a change in the field searches anew for what is typed)
			if (!q.value) {
				// as searched, quotes included (same rules); without a Fundus search: the last word
				// looked for here (1.1.0.35)
				// (the help was not found by that search: its field starts empty, 1.2.7.114)
				q.value = viewer.mode === 'help' ? '' : String(f.q || '').trim() || findRecent()[0] || '';
			}
			if (!find.list.length && !find.scanning && findTerms(q.value).length) {
				pdfFindTyped();   // the word is there but not searched (any more): search it
			}
			if (focus) {
				barFocus(q);
				q.select();
			}
		} else {
			findRemember(q.value);
			q.value = '';
			const had = document.activeElement === q;
			q.blur();
			if (had) {
				viewerKeys();   // the keys to the PDF / text again
			}
			pdfFindClear();
			if (findText() && viewer.text) {
				textFind([]);
			}
		}
		findUi();
	}
	/** All marks of found words away, a running search stopped. */
	function pdfFindClear() {
		const P = viewer.pdf;
		if (P) {
			P.findGen = (P.findGen || 0) + 1;
			P.pages.forEach((p) => p.el.querySelectorAll('.fa-pdf-mark').forEach((m) => m.remove()));
		}
		find.list = [];
		find.at = -1;
		find.scanning = false;
	}
	/**
	 * A mail's head (1.1.2.14, Jo): subject, sender, recipients … are searched too – their marks come
	 * first, so a word found there is in sight and the view does not jump to the end of the mail.
	 */
	function mailHeadMarks(marks) {
		if (viewer.mode !== 'mail') {
			return [];
		}
		const roots = $('fa-viewer-frame').querySelectorAll('.fx-mail-head .fx-mail-subject, .fx-mail-head .fx-mail-meta');
		const found = [...roots].flatMap((r) => window.FundusMarks.dom(r, marks));
		window.FundusMail.openHead($('fa-viewer-frame'));   // a word in a folded head: it opens (1.1.5.2)
		return found;
	}
	/** A text file: its text anew with the marks of these words; to the first one. */
	function textFind(marks) {
		const v = viewer.text;
		find.list = [];
		find.at = -1;
		const found = mailHeadMarks(marks).concat(v.doc ? window.FundusMarks.dom(v.doc.body, marks) : highlightInto(v.pre, v.t, marks));
		found.forEach((el) => find.list.push({ group: [el] }));
		if (find.list.length) {
			findGo(0);
		} else {
			findUi();
		}
	}
	/**
	 * What is typed in a find bar, by Fundus' search rules (1.1.0.13 – the same in the list, PDFs, texts
	 * and MiniMark): every word on its own; "in quotes" the words in this order (any spaces, hyphens,
	 * line breaks between them); * and ? as in the search. Words under 2 characters do not count.
	 */
	function findTerms(text) {
		const out = [];
		// quotes also typographic („“ ” « »: the iPhone's keyboard makes those) – as the search itself
		String(text || '').replace(/["\u201E\u201C\u201D\u00AB\u00BB]([^"\u201E\u201C\u201D\u00AB\u00BB]*)["\u201E\u201C\u201D\u00AB\u00BB]?|(\S+)/gu, (m, phrase, word) => {
			const t = (phrase !== undefined ? phrase : word).trim();
			if (t.replace(/[*?]/g, '').length >= 2) {
				out.push(t);
			}
			return m;
		});
		return out;
	}
	/** Typed: after a short pause the PDF or text is searched anew (findTerms). */
	function pdfFindTyped() {
		clearTimeout(pdfQ.t);
		pdfQ.t = setTimeout(() => {
			const P = viewer.pdf;
			const terms = findTerms($('fa-find-q').value);
			if (findText() && viewer.text) {
				textFind(terms);
				return;
			}
			pdfFindClear();
			findUi();
			if (P && terms.length) {
				pdfFind(P, terms).catch(() => {
					find.scanning = false;
					findUi();
				});
			}
		}, 300);
	}

	function closePdf() {
		// a PDF still coming: its download stops (before 1.2.4.8 it went on after Back)
		if (viewer.pdfDl) {
			viewer.pdfDl.cancel();
			viewer.pdfDl = null;
		}
		if (viewer.pdfTask) {
			viewer.pdfTask.destroy();
			viewer.pdfTask = null;
		}
		const P = viewer.pdf;
		$('fa-pdf-zoom').hidden = true;
		$('fa-viewer-frame').style.removeProperty('--fa-pdf-zoom');
		if (!P) {
			return;
		}
		viewer.pdf = null;
		if (P.obs) {
			P.obs.disconnect();
		}
		P.pages.forEach((p) => releasePage(p));
		P.doc.destroy();
	}

	/**
	 * A PDF's OCR result (1.1.1.79, Jo): "OCR" in the list's grey line – in red when it failed, the
	 * reason as tip. In the viewer's title bar: "OCR <date>".
	 */
	function ocrNote(meta, h, viewerLine) {
		if (!h.ocr || (h.ocr.s !== 'done' && h.ocr.s !== 'failed')) {
			return;
		}
		const failed = h.ocr.s === 'failed';
		if (!viewerLine && meta.textContent !== '') {
			meta.appendChild(document.createTextNode(' · '));
		}
		const o = document.createElement('span');
		o.className = 'fx-ocr' + (failed ? ' fx-ocr-failed' : '');
		if (!viewerLine) {
			// in the list: the framed "OCR" of the viewer's button (1.1.1.106, Jo: easier to see)
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge';
			b.textContent = 'OCR';
			o.appendChild(b);
			if (failed || h.ocr.miss) {
				o.appendChild(document.createTextNode(' ' + (failed ? tr('failed') : tr('incomplete'))));
			}
		} else {
			o.textContent = failed ? tr('OCR failed') : (h.ocr.t ? tr('OCR {date}', { date: new Date(h.ocr.t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }) }) : 'OCR');
		}
		o.title = failed ? (h.ocr.why || tr('OCR failed')) : tr('Text recognised by OCR') + ocrMiss(h.ocr);
		meta.appendChild(o);
	}
	/** Pages the text recognition could not read (1.3.6.33): said in the tips, and when the button is pressed – a phone shows no tips. */
	const ocrMiss = (o) => (o.miss ? ' – ' + tr('Pages that could not be read: {list}', { list: o.miss }) : '');
	/**
	 * The OCR button left of the magnifier (1.1.1.88, Jo): for a PDF Fundus recognised. Its tip tells
	 * when; pressed, the recognised text lies over the scan (to judge the recognition). Failed: red,
	 * the reason as tip.
	 */
	function ocrButton(h, mode) {
		const b = $('fa-viewer-ocrbtn');
		const o = h.ocr && (h.ocr.s === 'done' || h.ocr.s === 'failed') && mode === 'pdf' ? h.ocr : null;
		b.hidden = !o;
		b.setAttribute('aria-pressed', 'false');
		b.classList.toggle('fx-ocr-failed', !!o && o.s === 'failed');
		if (!o) {
			return;
		}
		const tip = o.s === 'failed'
			? tr('OCR failed') + (o.why ? ': ' + o.why : '')
			: tr('Recognised by OCR on {date} – show the recognised text', { date: new Date(o.t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }) }) + ocrMiss(o);
		b.title = tip;
		b.setAttribute('aria-label', tip);
	}
	function ocrShow(on) {
		const P = viewer.pdf;
		$('fa-viewer-ocrbtn').setAttribute('aria-pressed', on ? 'true' : 'false');
		if (!P) {
			return;
		}
		P.ocrShow = on;
		if (on && viewer.hit && viewer.hit.ocr && viewer.hit.ocr.miss) {
			toast(tr('Pages that could not be read: {list}', { list: viewer.hit.ocr.miss }), 8000);
		}
		P.pages.forEach((p, i) => {
			if (!on) {
				p.el.querySelectorAll('.fa-ocr-layer').forEach((x) => x.remove());
			} else if (p.drawn) {
				P.doc.getPage(i + 1).then((page) => ocrLayer(P, p, page)).catch(() => {});
			}
		});
	}
	/** The text of one page drawn visibly over it – as an SVG in the page's own units, so it zooms along. */
	async function ocrLayer(P, p, page) {
		if (!P.ocrShow || p.el.querySelector('.fa-ocr-layer')) {
			return;
		}
		const vp = page.getViewport({ scale: 1 });
		const tc = await page.getTextContent();
		if (!P.ocrShow || viewer.pdf !== P || p.el.querySelector('.fa-ocr-layer')) {
			return;
		}
		const NS = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(NS, 'svg');
		svg.setAttribute('class', 'fa-ocr-layer');
		svg.setAttribute('viewBox', '0 0 ' + vp.width + ' ' + vp.height);
		svg.setAttribute('preserveAspectRatio', 'none');
		tc.items.forEach((it) => {
			if (!it.str || !it.str.trim()) {
				return;
			}
			const box = pdfMarkBox(vp, it, tc.styles[it.fontName], 0, it.str.length);
			if (!box) {
				return;
			}
			const [L, T, R, B] = box;
			// the paper behind a little wider than the word: OCR layers often measure words short
			const pad = (B - T) * 0.25;
			const r = document.createElementNS(NS, 'rect');
			r.setAttribute('x', L - pad);
			r.setAttribute('y', T);
			r.setAttribute('width', R - L + 2 * pad);
			r.setAttribute('height', B - T);
			const t = document.createElementNS(NS, 'text');
			t.setAttribute('x', L);
			t.setAttribute('y', B - (B - T) * 0.2);
			t.setAttribute('font-size', (B - T) * 0.82);
			t.setAttribute('textLength', R - L);
			t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
			t.textContent = it.str;
			svg.appendChild(r);
			svg.appendChild(t);
		});
		p.el.appendChild(svg);
	}



	/*
	 * Pin (viewer head): the user's own mark in Fundus, independent of the Nextcloud favourites.
	 * The list shows a small pin, the kind "Pinned" in the filter only these entries.
	 */
	function pinUi() {
		// drawn from the favourites store (1.1.1.56): the button at the top (not with music)
		const h = viewer.hit;
		const on = !!h && h.fileId > 0 && window.FundusFav.isOn(h.fileId, h.pinned);
		const b = $('fa-viewer-pin');
		b.classList.toggle('fa-pinned', on);
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
		const label = tr(on ? 'Remove from favorites' : 'Add to favorites');
		b.setAttribute('aria-label', label);
		b.title = label;
	}
	// every change of a favourite: the viewer's button, the player's "favorites only", the music bar
	window.FundusFav.onChange(() => {
		pinUi();
		favDraw();
		if (music.el) {
			miniDraw();
		}
	});

	function pinShow(h, seq) {
		const b = $('fa-viewer-pin');
		// the player has its star at the cover: none at the top (1.1.1.50, Jo)
		b.hidden = !(h.fileId > 0) || viewer.mode === 'audio';
		b.disabled = false;
		pinUi();
		if (h.fileId > 0 && typeof h.pinned !== 'boolean') {
			// opened from elsewhere (history, a link): asked – the answer goes into the store
			api('/api/pin?id=' + h.fileId).then((r) => {
				if (seq === viewer.seq) {
					window.FundusFav.learnOne(h.fileId, !!r.pinned, r.rev);
				}
			}).catch(() => {});
		}
	}

	function pinToggle() {
		const h = viewer.hit;
		if (h && h.fileId > 0) {
			window.FundusFav.toggleFile(h.fileId, h.pinned);   // shown everywhere at once, saved in order
		}
	}

	/*
	 * The (i) of photos and videos (1.1.0.17): a sheet over the lower part of the picture with when
	 * and where it was taken, camera, lens, exposure and size. It stays open while paging through
	 * the pictures; Esc or a second tap on (i) closes it.
	 */
	const exif = { open: false, seq: 0 };
	function exifShow(h, mode, seq) {
		// also over the 360° viewer (1.3.0.1, Jo: gone for .insp and .insv since 1.2.7.76)
		const can = (mode === 'image' || mode === 'video' || mode === '360') && h.fileId > 0;
		$('fa-viewer-info').hidden = !can;
		if (!can) {
			exifToggle(false, true);
		} else if (exif.open) {
			exifLoad(h, seq);
		}
	}
	async function exifLoad(h, seq) {
		const body = $('fa-exif-body');
		const my = ++exif.seq;
		body.classList.add('fx-exif-loading');
		let d = null;
		try {
			d = await api('/api/exif?fileId=' + h.fileId);
		} catch (e) {
			d = null;
		}
		if (my !== exif.seq || seq !== viewer.seq || !exif.open) {
			return;
		}
		body.classList.remove('fx-exif-loading');
		d = d && d.name !== undefined ? d : { name: h.name, size: h.size, mtime: h.mtime, mime: h.mime || '' };
		const v = viewer.mode === 'video' ? $('fa-viewer-frame').querySelector('video') : null;
		const fill = () => {
			if (v && v.duration && isFinite(v.duration)) {
				d.duration = v.duration;
				d.width = d.width || v.videoWidth;
				d.height = d.height || v.videoHeight;
			}
			window.FundusExif.render(body, d, tr);
		};
		fill();
		exifSlideIn();
		if (v && !(v.duration > 0)) {
			v.addEventListener('loadedmetadata', () => (my === exif.seq && exif.open ? fill() : null), { once: true });
		}
	}
	function exifSlideIn() {
		const sh = $('fa-exif');
		clearTimeout(exif.inT);
		if (exif.open && !sh.classList.contains('fa-exif-in')) {
			void sh.offsetHeight;   // start below, then slide in
			sh.classList.add('fa-exif-in');
		}
	}
	/*
	 * Pull the sheet down by its handle to close it (1.1.0.19): it follows the finger; let go
	 * further than a third of its height (or with a quick flick) and it slides out, else back.
	 */
	function exifDragSetup() {
		const sh = $('fa-exif');
		const grip = sh.querySelector('.fx-exif-grip');
		let d = null;
		grip.addEventListener('pointerdown', (e) => {
			if (!exif.open) {
				return;
			}
			e.stopPropagation();
			d = { y: e.clientY, t: performance.now(), dy: 0, v: 0, moved: false, id: e.pointerId };
			try {
				grip.setPointerCapture(e.pointerId);
			} catch (er) {
				// no capture: still follows while over the handle
			}
			sh.style.transition = 'none';
		});
		grip.addEventListener('pointermove', (e) => {
			if (!d || e.pointerId !== d.id) {
				return;
			}
			e.preventDefault();
			const now = performance.now();
			const dy = e.clientY - d.y;
			d.v = (dy - d.dy) / Math.max(1, now - d.t);   // px per ms, the last step
			d.t = now;
			d.dy = dy;
			if (Math.abs(dy) > 4) {
				d.moved = true;
			}
			sh.style.transform = 'translateY(' + (dy > 0 ? dy : dy * 0.15) + 'px)';   // upwards only a little
		});
		const end = (e) => {
			if (!d || e.pointerId !== d.id) {
				return;
			}
			const g = d;
			d = null;
			sh.style.transition = '';
			if (!g.moved) {
				sh.style.transform = '';
				return;   // a tap: the click closes it
			}
			exif.noClick = true;   // the click that follows the drag does nothing
			setTimeout(() => (exif.noClick = false), 50);
			void sh.offsetHeight;
			sh.style.transform = '';
			if (g.dy > sh.offsetHeight / 3 || g.v > 0.5) {
				exifToggle(false);   // from where the finger left it, down and out
			}
		};
		grip.addEventListener('pointerup', end);
		grip.addEventListener('pointercancel', end);
		// the viewer's own swipes (back, paging) do not see a drag on the handle
		['touchstart', 'touchmove', 'touchend'].forEach((t) => grip.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
	}
	function exifToggle(open, instant) {
		exif.open = !!open;
		const sh = $('fa-exif');
		// slides up from below and back down (1.1.0.19); "instant" when the viewer closes or shows
		// something else
		clearTimeout(exif.hideT);
		clearTimeout(exif.inT);
		if (exif.open) {
			sh.hidden = false;
			sh.style.transform = '';
			// slides in once its lines are there (else it would grow after sliding in); a slow server:
			// in with "Loading …" after 400 ms
			exif.inT = setTimeout(exifSlideIn, 400);
		} else {
			sh.classList.remove('fa-exif-in');
			const quick = instant || sh.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
			if (quick) {
				sh.hidden = true;
			} else {
				exif.hideT = setTimeout(() => {
					if (!exif.open) {
						sh.hidden = true;
					}
				}, 300);
			}
		}
		const b = $('fa-viewer-info');
		b.classList.toggle('fa-active', exif.open);
		b.setAttribute('aria-pressed', exif.open ? 'true' : 'false');
		if (exif.open && viewer.hit) {
			$('fa-exif-body').textContent = tr('Loading') + ' …';
			exifLoad(viewer.hit, viewer.seq);
		} else {
			exif.seq++;
		}
	}
	/*
	 * The title bar of the big music player fades out after 10 s (1.1.1.68, Jo); a tap in the player –
	 * not on a button, the cover or the time bar – brings it back for another 10 s. Every other viewer
	 * keeps its title bar.
	 */
	const headFade = { t: 0 };
	function headShow() {
		const head = document.querySelector('.fa-viewer-head');
		clearTimeout(headFade.t);
		if (head.classList.contains('fa-head-faded')) {
			headShow.at = Date.now();   // it had faded: the tap that brings it back does nothing else
		}
		head.classList.remove('fa-head-faded');
		if (viewer.mode === 'audio') {
			headFade.t = setTimeout(() => {
				if (viewer.mode === 'audio' && !$('fa-viewer').hidden && !volPop && !(matchMedia('(hover: hover)').matches && head.matches(':hover'))) {
					// the bar's own place takes the colour of what lies below it (light and dark design alike),
					// so no strip of the page shows through where it was (1.1.1.69)
					head.style.setProperty('--fa-under', getComputedStyle($('fa-viewer-frame')).backgroundColor);
					head.classList.add('fa-head-faded');
				} else if (viewer.mode === 'audio') {
					headShow();   // the volume slider is open, or the mouse rests on the bar: a little later
				}
			}, 10000);
		}
	}
	function headFadeSetup() {
		// the mouse over the place of the faded bar brings it back too (1.1.1.84, Jo); the faded bar
		// lets the pointer through, so its place is measured
		$('fa-viewer').addEventListener('pointermove', (e) => {
			if (e.pointerType !== 'mouse' || viewer.mode !== 'audio') {
				return;
			}
			const head = document.querySelector('.fa-viewer-head');
			if (e.clientY <= head.getBoundingClientRect().bottom) {
				headShow();
			}
		});
		$('fa-viewer').addEventListener('pointerdown', (e) => {
			if (viewer.mode !== 'audio' || e.target.closest('button, .fa-audio-coverbox, .fa-player-track, .fa-vol-pop, a, input')) {
				return;
			}
			headShow();
		});
	}
	/*
	 * The page moved under the visible part (1.2.4.28, Jo, iPad video: in one column the search bar was gone
	 * and the music bar stood in the middle of the list, moving with it). iPadOS had moved the visible part
	 * down the page without a keyboard (#21, "vv …@661"): everything fixed to the screen – the head, the music
	 * bar, the + button, the arrows – stayed at the old place. The page is scrolled by that much, so it lines
	 * up with what is seen again; the content stays where it is on the screen. Not while typing (the keyboard
	 * moves it on purpose) nor zoomed with two fingers.
	 */
	function vvRealign(v) {
		if (!v || v.offsetTop <= 0.5 || Math.abs((v.scale || 1) - 1) >= 0.01) {
			return;
		}
		if (window.FundusSeen && window.FundusSeen.typing()) {
			return;
		}
		const by = Math.round(v.offsetTop);
		const now = performance.now();
		const last = vvRealign.last;
		if (last && last.by === by && now - last.t < 1500) {
			return;   // the same offset still there right after: once only – never scrolling on and on
		}
		vvRealign.last = { by, t: now };
		window.scrollTo(window.scrollX, window.scrollY + by);
		sizeLog('vv realigned by ' + by);
	}
	/** The field typed in when it stands in a bar at the top: the search field over the list, the one in the viewer. */
	function barField() {
		const a = document.activeElement;
		return a && a.tagName === 'INPUT' && a.closest && a.closest('.fa-head, #fa-pfind') ? a : null;
	}
	/*
	 * Such a field gets the focus from Fundus, without scrolling (1.3.3.9, Jo, iPad video: with 1.3.3.8 the page jumped
	 * away and back twice before it stood). Tapped, iPadOS itself moves the visible part to "bring the field into
	 * sight", even one that is in sight; focus({ preventScroll }) is the one way to tell it not to (Safari 15.5).
	 * Only the first tap: in a field typed in already a tap sets the caret as ever.
	 */
	function barFocus(el) {
		el.focus({ preventScroll: true });
	}
	function barTap(el) {
		let at = null;
		el.addEventListener('touchstart', (e) => {
			const t = e.touches[0];
			at = e.touches.length === 1 && document.activeElement !== el ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
		}, { passive: true });
		el.addEventListener('touchend', (e) => {
			const t = e.changedTouches[0];
			// a finger that moved or stayed (the magnifier, the menu) is iPadOS' own
			if (!at || !e.cancelable || e.touches.length || Math.abs(t.clientX - at.x) > 10 || Math.abs(t.clientY - at.y) > 10 || Date.now() - at.t > 450) {
				at = null;
				return;
			}
			at = null;
			e.preventDefault();   // else iPadOS gives the focus itself – and moves the page
			barFocus(el);
			el.setSelectionRange(el.value.length, el.value.length);
		});
	}
	/*
	 * The net below it: typing in a bar at the top – the search field over the list, the one in the viewer (1.3.3.8, Jo, iPad video:
	 * a tap into the search field and it was gone). Opening its keyboard, iPadOS can move the visible part down the
	 * page although the field is in sight anyway: the list's side with the search field slid out at the top, only
	 * the viewer followed. The visible part goes back to where the page stands (pageTop - offsetTop: the page
	 * itself does not scroll). A few times at most for each time the keyboard comes – never against iPadOS on and
	 * on; should it insist, the head comes down to what is seen (--fa-headdown), so the field is there either way.
	 */
	function barHold(v) {
		const bar = barField();
		const off = v && bar && Math.abs((v.scale || 1) - 1) < 0.01 ? v.offsetTop : 0;
		const root = document.documentElement.style;
		if (!bar || off <= 0.5) {
			if (!bar) {
				barHold.n = 0;
			}
			root.removeProperty('--fa-headdown');
			return;
		}
		const now = performance.now();
		if (barHold.n >= 4) {
			root.setProperty('--fa-headdown', off + 'px');
			return;
		}
		if (barHold.n && now - barHold.t < 60) {
			return;   // the answer to the last one is still on its way (the timers below look again)
		}
		barHold.n = (barHold.n || 0) + 1;
		barHold.t = now;
		sizeLog('bar hold ' + barHold.n + ' vv ' + Math.round(v.height) + '@' + Math.round(off));
		window.scrollTo(window.scrollX, Math.max(0, Math.round(v.pageTop - off)));
		[100, 400].forEach((t) => setTimeout(viewerPin, t));
	}
	/*
	 * The viewer stays in the part of the screen that can be seen (1.1.1.68, Jo: on the iPhone its title
	 * bar left the top – with the keyboard open the page is pushed up): pinned to the visual viewport.
	 */
	function viewerPin() {
		const el = $('fa-viewer');
		const v = window.visualViewport;
		vvRealign(v);
		barHold(v);
		if (!v || el.hidden) {
			el.style.top = '';
			el.style.height = '';
			el.style.bottom = '';
			return;
		}
		// Only while a keyboard can be open (1.2.2.8, Jo: back from Safari the iPad reported a passing smaller
		// size, the viewer kept it and ended at two thirds of the screen): a text field or an editable spot
		// has the focus, here or inside MiniMark's frame. Otherwise the viewer takes the whole screen again.
		const a = window.FundusSeen ? window.FundusSeen.typing() : null;
		const typing = !!a;
		// Typing in a Nextcloud page or another web page shown inside (1.2.6.57, Jo: in the admin settings on the iPad
		// the whole app slid up with every letter until the screen was empty): iPadOS scrolls the app to show the
		// cursor in the frame, the viewer followed the visible part down, the frame moved with it, iPadOS scrolled
		// again – on and on. Here the app stays where it is: the viewer from the top down to the keyboard, and the
		// page in the frame brings its field into view itself.
		if (typing && viewer.mode === 'web') {
			if (window.scrollY !== 0 || window.scrollX !== 0) {
				window.scrollTo(0, 0);
			}
			const hh = v.height > 100 ? Math.min(v.height + v.offsetTop, window.innerHeight) : window.innerHeight;
			el.style.top = '0px';
			el.style.height = hh + 'px';
			el.style.bottom = 'auto';
			if (a !== viewerPin.field) {
				viewerPin.field = a;
				const f = a;
				setTimeout(() => {
					if (viewerPin.field === f && f.isConnected) {
						try {
							f.scrollIntoView({ block: 'center', inline: 'nearest' });
						} catch (e) {
							// an old browser: as it is
						}
						if (window.scrollY !== 0) {
							window.scrollTo(0, 0);   // only the page in the frame scrolls
						}
					}
				}, 350);
			}
			const note = 'pin WEB focus ' + (a ? a.tagName.toLowerCase() : '-') + ' vv ' + Math.round(v.height) + '@' + Math.round(v.offsetTop);
			if (note !== viewerPin.last) {
				viewerPin.last = note;
				sizeLog(note);
			}
			return;
		}
		viewerPin.field = null;
		// Typing in a bar at the top: the page stays (barTap) or comes back at once (barHold) – the viewer does not run
		// after the visible part meanwhile, it only ends above the keyboard (1.3.3.9: it jumped a moment later than the list)
		if (typing && barField()) {
			const low = v.height > 100 && v.height < window.innerHeight - 0.5;
			el.style.top = low ? '0px' : '';
			el.style.height = low ? v.height + 'px' : '';
			el.style.bottom = low ? 'auto' : '';
			return;
		}
		// The visible part moved down the page without a keyboard (1.2.4.23, Jo, iPad: the viewer's head was
		// gone, its lower part at the top and the list below it – the size log: "vv 0@661"): the viewer
		// follows it there too, with the window's height – iPadOS then reported the visible height as 0.
		// (not while the page is zoomed with two fingers: then the visible part moves by right)
		const moved = !typing && v.offsetTop > 0.5 && Math.abs((v.scale || 1) - 1) < 0.01;
		const shifted = moved || (typing && (v.offsetTop > 0.5 || v.height < window.innerHeight - 0.5));
		const hgt = typing && v.height > 100 ? v.height : window.innerHeight;
		el.style.top = shifted ? v.offsetTop + 'px' : '';
		el.style.height = shifted ? hgt + 'px' : '';
		el.style.bottom = shifted ? 'auto' : '';
		// measuring aid (1.2.2.9, Jo: after collecting in Safari the viewer no longer showed): every new
		// decision into the size log – what had the focus, what iOS reported, what the viewer took
		const fe = document.activeElement;
		const note = 'pin ' + (shifted ? (moved ? 'MOVED' : 'ON') : 'off') + ' focus ' + (fe ? fe.tagName.toLowerCase() + (fe.id ? '#' + fe.id : '') : '-')
			+ (a && a !== fe ? '>' + a.tagName.toLowerCase() : '') + ' vv ' + Math.round(v.height) + '@' + Math.round(v.offsetTop);
		if (note !== viewerPin.last) {
			viewerPin.last = note;
			sizeLog(note);
		}
	}

	/**
	 * The sheets over the list (settings, filter, folders) close as soon as the viewer side is used – touched
	 * (1.1.7.1) or given something to show (1.1.7.2, Jo: "Settings in Nextcloud" opened on the right, the
	 * settings stayed open). One column the same (1.2.7.21, Jo: there the settings sheet stayed over the page
	 * opened from it – it had been so for two columns only).
	 */
	function closeListSheets(touched) {
		if (touched && !isSplit()) {
			return;   // a touch on the viewer side: only two columns have one beside the list
		}
		['fa-acct', 'fa-filter', 'fa-folders'].filter((id) => $(id) && !$(id).hidden).forEach((id) => closeSheet(id));
	}

	/**
	 * Cmd/Ctrl+P on a computer (1.1.8.14): the printout of the document shown laid out a moment after
	 * it is there, so the keys open the print dialog at once (js/share.js prime).
	 */
	let primeT = 0;
	function primeShown(ms) {
		clearTimeout(primeT);
		primeT = setTimeout(() => {
			const ui = shareList();
			if (ui && ui.prime) {
				ui.prime($('fa-viewer').hidden ? null : viewer.hit);
			}
		}, ms);
	}

	/** Below the title: where it lies. A mail: sender and account / folder instead of its index path ("/Privat/INBOX/1234"). */
	function viewerSub(h) {
		fitPath($('fa-viewer-sub'), h.attachment ? tr('Attachment of “{subject}”', { subject: h.attachment })
			: h.mail ? [h.mail.from, dirOf(h.path).replace(/^\//, '')].filter(Boolean).join(' · ') : h.sub || h.path);
	}
	function openViewer(h, mode, noPush) {
		if (!leaveAsked(h, () => openViewer(h, mode, noPush))) {
			return;
		}
		viewer.leaveOk = 0;
		sizeLog('open ' + mode);
		setTimeout(() => {
			const el = $('fa-viewer');
			const r = el.getBoundingClientRect();
			sizeLog('shown ' + (el.hidden ? 'HIDDEN' : 'top ' + Math.round(r.top) + ' h ' + Math.round(r.height) + ' w ' + Math.round(r.width))
				+ ' ' + getComputedStyle(el).visibility + '/' + getComputedStyle(el).opacity);
		}, 800);
		closeListSheets();
		primeShown(1500);
		viewer.mmPos = null;   // a place to go back to is set again after opening (viewerPosSet)
		keep.place = null;
		keep.mm = null;
		viewer.mmPosSent = false;
		if (viewer.leaving) {
			// still sliding out (closed a moment ago): finish that at once, the new file comes in
			const fin = viewer.leaving;
			viewer.leaving = null;
			swipeBack.cancel();
			fin();
		}
		closePdf();
		findReset();
		readOutFlush(Number(h.fileId));   // a mail read before this one leaves the list of unread mails
		learnSoon(h);
		viewer.hit = h;
		markLast(h.path);   // paging through pictures: the one seen last stays marked
		$('fa-viewer-gone').hidden = true;
		viewer.mode = mode;
		if (!PAGED.includes(mode)) {
			zoom.img = null;   // nothing here slides or zooms like a picture
			viewer.slideIn = 0;
		}
		viewerEtagTake(h);   // "changed on the server" is measured against this (1.1.2.45)
		headShow();   // the title bar: shown (and in the music player faded out again after 10 s)
		viewerPin();
		// The words of the search that found this file: marked and jumped to inside it.
		// Plus the words of this file that matched in another form ("heißt" for "heise", "Häuser" for "haus").
		viewer.marks = f.q !== '' && mode !== 'help' ? [...new Set(st.marks.concat(h.marks || []))] : [];
		const seq = ++viewer.seq;
		// Above the title (a clip's own title, else the file name), below where the file lies: its
		// whole path with the file name
		$('fa-viewer-title').textContent = h.title || h.name;
		ocrButton(h, mode);
		// also a mail and its attachments: send, save, print (1.1.2.14); a web page: open in the browser, its link (1.1.2.19)
		$('fa-viewer-share').hidden = mode === 'filing';   // nothing there to send
		viewerSub(h);
		// the whole name and path as a tip: on hover, and on a click / tap on the (shortened) title
		document.querySelector('.fa-viewer-titles').dataset.tip = (h.title || h.name) + (h.path ? '\n' + h.path : '');
		if (props) {
			props.show(h);
		}
		$('fa-viewer-count').hidden = true;   // images: "3 of 17" (imgNav)
		pinShow(h, seq);
		exifShow(h, mode, seq);
		mmEditUi(null);   // shown once MiniMark reports that it can switch
		const box = $('fa-viewer-frame');
		viewerLeave();   // the music playing stays alive when its page goes; the rest lets go
		box.textContent = '';
		box.className = 'fa-viewer-frame' + (mode !== 'md' ? ' fa-viewer-' + mode : '');
		const fail = (note, retry) => {
			if (seq === viewer.seq) {
				showFail(h, note || tr('The file could not be loaded.'), retry);
			}
		};
		if (mode === 'md') {
			// The frame goes in with its address already set: a frame that gets its address only after
			// it is on the page adds a step to the browser's history in Safari (Back then showed an
			// empty page first). A MiniMark version being fetched just now is waited for first – else
			// the old one would show this file (js/collect.js).
			// times of this opening, shown with the search times (tap on the hit count): where does a slow clip lose them?
			const ct = { t0: performance.now(), name: h.title || h.name, frame: 0, load: 0, ready: 0, store: '', reports: 0, total: -1, mm: '', sw: '' };
			// a loading bar until MiniMark shows the file (it reports how much it has read)
			viewer.mmBar = window.FundusMiniMark ? window.FundusMiniMark.bar(box, { load: tr('Loading'), build: tr('Building'), finish: tr('Finishing'), cancel: tr('Cancel'), onCancel: closeViewer }) : null;
			st.clipTiming = ct;
			const mmGo = () => {
				if (seq !== viewer.seq) {
					return;
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', 'MiniMark');
				fr.src = minimarkUrl(h);
				ct.frame = performance.now();
				fr.addEventListener('load', () => {
					// a link in the clip to a map or a Nextcloud page opens inside the app (1.1.2.16, Jo):
					// MiniMark opens links with window.open – of this frame (same server), so it is asked here first
					try {
						const w = fr.contentWindow;
						if (w && !w.fxOpenHooked) {
							const own = w.open.bind(w);
							w.open = (u, t, ft) => (/^https?:\/\//i.test(String(u || '')) && openLinkInApp(u) ? null : own(u, t, ft));
							w.fxOpenHooked = true;
							// such a link opens at once, without MiniMark's question "open in the browser?" (1.1.2.18,
							// Jo): MiniMark's openLink() asks before it opens. Its script is a classic one, so the
							// function is a property of its window and every call goes through it – taken here
							// first. (1.1.2.17 listened for the click; MiniMark's own listener comes first, the
							// question came anyway.)
							if (typeof w.openLink === 'function') {
								const ownLink = w.openLink;
								w.openLink = function (href) {
									// web addresses only (1.1.2.19): anchors (#…) and links to other files of the
									// clip (relative) stay MiniMark's; "&amp;" as MiniMark reads it, "www." as https
									let u = String(href || '').trim().replace(/&amp;/g, '&');
									if (/^www\./i.test(u)) {
										u = 'https://' + u;
									}
									return /^https?:\/\//i.test(u) && openLinkInApp(u) ? undefined : ownLink.apply(this, arguments);
								};
							}
						}
					} catch (e) {
						// another page in the frame: as before
					}
					if (!ct.load) {
						ct.load = performance.now();
						try {
							const sw = fr.contentWindow.navigator.serviceWorker;
							ct.store = sw && sw.controller ? 'yes' : 'no';   // MiniMark came from its offline store?
						} catch (e) {
							ct.store = '?';
						}
					}
				});
				viewer.clipTiming = ct;
				if (swipeBack) {
					swipeBack.frame(fr);   // the swipe back works inside MiniMark too
				}
				fr.addEventListener('load', () => {
					try {
						shareList().printKeys(fr.contentWindow, () => ($('fa-viewer').hidden ? null : viewer.hit));   // Cmd+P inside MiniMark
					} catch (e) {
						// not reachable
					}
					if (window.FundusMiniMark && window.FundusMiniMark.escBack) {
						// Esc inside MiniMark while reading: back to the list (as Esc outside it, 1.0.4.81)
						window.FundusMiniMark.escBack(fr, {
							editing: () => $('fa-viewer-edit').classList.contains('fa-editing'),
							findOpen: () => $('fa-viewer-find').classList.contains('fa-active'),
							close: () => {
								escRest();   // as Esc outside it (1.3.3.5: in two columns it emptied the right side)
							},
						});
					}
				});
				box.appendChild(fr);
			};
			const mmWait = window.FundusMiniMark && window.FundusMiniMark.ready(D.minimark);
			// the spinner drawn first, then MiniMark (FundusMiniMark.painted, 1.0.4.70)
			const drawn = () => (window.FundusMiniMark && window.FundusMiniMark.painted ? window.FundusMiniMark.painted() : Promise.resolve());
			(mmWait || Promise.resolve()).then(drawn).then(mmGo);
		} else if (mode === 'image') {
			// the same picture element the paging loaded ahead (imgGet): shown at once, nothing loads again
			const img = imgGet(h);
			img.className = 'fa-zimg';   // (also takes fa-orig away: a picture opened again fills the viewer, zoomTap)
			img.draggable = false;
			img.style.transition = '';
			img.style.transform = '';
			if (img.fxFailed) {
				fail();
			} else {
				img.addEventListener('fxfail', () => fail(), { once: true });
			}
			box.appendChild(img);
			zoom.img = img;
			zoomSet(1, 0, 0, false);
			imgNav(h);
			imgSpin(img, box, seq);
			imgSlideIn(img);
		} else if (mode === 'video') {
			// pages like a picture (1.0.4.53): its element may have been made ahead (length and first
			// frame only – a video is not loaded ahead); it plays after a tap on play
			const m = vidGet(h);
			m.style.transition = '';
			m.style.transform = '';
			// the failed element is not kept (vidGet): "Try again" loads the video afresh (1.2.3.37)
			const vidFail = () => fail(tr('This file cannot be played here.'), () => openViewer(h, mode, true));
			if (m.fxFailed) {
				vidFail();
			} else {
				m.addEventListener('fxfail', vidFail, { once: true });
			}
			box.appendChild(m);
			vidWake(m);
			if (m.readyState < 2 && !m.fxFailed && !m.fxPoster) {
				// its first frame not there yet: the spinner (late, 0.25 s) until it is; nothing after
				// 4 s: fetched once more (as pictures, imgSpin)
				const spinOff = loadCard(box, '', true);
				// over when a picture shows: its first frame, or the server's still picture
				const done = () => {
					clearTimeout(again);
					spinOff();
					m.removeEventListener('loadeddata', done);
					m.removeEventListener('fxfail', done);
					m.removeEventListener('fxposter', done);
					m.removeEventListener('play', done);
				};
				const again = setTimeout(() => {
					// fetched once more only when nothing at all came (1.2.3.37, Jo: over a slow line this
					// threw away what was arriving and made it slower still)
					if (zoom.img === m && m.readyState < 2 && !m.fxFailed && !m.fxPoster && !m.fxGot) {
						const u = m.src;
						m.removeAttribute('src');
						m.src = u;
						m.load();
					}
				}, 4000);
				m.addEventListener('loadeddata', done);
				m.addEventListener('fxfail', done);
				m.addEventListener('fxposter', done);
				m.addEventListener('play', done);
				// the iPhone fetches nothing of a video reached by a swipe until it is tapped (a tap on
				// an arrow counts, a swipe does not): nothing being fetched after 2.5 s and no still
				// picture – the card goes, the play button is what helps then (1.1.0.25)
				setTimeout(() => {
					if (m.networkState !== 2 || m.readyState >= 2) {
						done();
					}
				}, 2500);
				setTimeout(done, 8000);   // never a loading card forever
			}
			zoom.img = m;   // the element that slides – and zooms (1.2.7.81)
			zoom.s = 1;
			zoom.x = 0;
			zoom.y = 0;
			m.controls = true;
			imgNav(h);
			imgSlideIn(m);
		} else if (mode === 'audio') {
			// music (1.1.0.66): the cover from the file, its title, artist, album and year, the player below
			const wrap = document.createElement('div');
			wrap.className = 'fa-audio';
			const cov = document.createElement('img');
			cov.className = 'fa-audio-cover';
			cov.alt = '';
			cov.hidden = true;
			cov.addEventListener('load', () => {
				cov.hidden = false;
				viewer.lastCover = { key: albumOf(h), src: cov.src };
			});
			cov.addEventListener('error', () => {
				if (cov.fxRetrying) {
					return;
				}
				cov.fxRetrying = true;
				const parent = cov.parentNode;
				const next = cov.nextSibling;
				cov.remove();
				// tried again (1.2.3.20): back in its place when it comes, as long as this title is shown
				picRetry(cov, { back: (im) => { if (parent && parent.isConnected && !im.isConnected) parent.insertBefore(im, next && next.parentNode === parent ? next : null); } });
			});
			const tags = document.createElement('div');
			tags.className = 'fa-audio-tags';
			// no waiting for the cover when paging (1.1.1.2): the list says there is one – asked for at
			// once (the neighbours were fetched before); a title of the same album shows the picture it
			// had until its own is there
			const ownCover = h.thumb === '@' && h.fileId > 0 ? coverUrl(h, 800) : '';
			if (ownCover) {
				const last = viewer.lastCover;
				if (last && last.key && last.key === albumOf(h) && last.src !== ownCover) {
					cov.src = last.src;
					cov.hidden = false;
					const im = new Image();
					im.onload = () => {
						cov.src = ownCover;
					};
					im.src = ownCover;
				} else {
					cov.src = ownCover;
				}
			}
			viewer.queue = queueFor(h);   // the list it was opened from goes on, whatever the list beside shows later
			musicPreload(h);
			{
				// the tags from the list at once, the file's own follow
				const t = musicTags(h);
				[['fa-audio-title', t.title], ['fa-audio-artist', t.artist], ['fa-audio-album', t.album]].forEach(([c, v]) => {
					if (v) {
						const d = document.createElement('div');
						d.className = c;
						d.textContent = v;
						tags.appendChild(d);
					}
				});
			}
			// format and bitrate below album and year (1.1.1.74)
			const fmtLine = document.createElement('div');
			fmtLine.className = 'fa-audio-fmt';
			fmtLine.textContent = audioFormatText(h, 0);
			tags.appendChild(fmtLine);
			// the title playing in the background (1.1.0.75): its own player, it plays on undisturbed
			const reuse = !!music.el && sameHit(music.h, h);
			const m = reuse ? music.el : musicElement(h, () => fail(tr('This file cannot be played here.')));
			m.fxFmt = () => {
				if (sameHit(m.fxHit, h)) {
					fmtLine.textContent = audioFormatText(h, m.duration);
				}
			};
			m.fxFmt();
			if (!reuse && music.el && !music.el.paused && !music.el.ended) {
				viewer.autoPlay = true;   // music was playing: the title chosen now plays on in its place (Jo 04.12.2026)
			}
			if (reuse) {
				viewer.autoPlay = false;
				musicQueue(viewer.queue);   // opened from another list: it goes on with that one
			} else if (viewer.autoPlay) {
				// ⏭ ⏮, the end of the title before, or music was playing: this one starts at once
				viewer.autoPlay = false;
				const pr = m.play();
				if (pr && pr.catch) {
					pr.catch(() => {});
				}
			}
			// a cover from the internet (1.1.1.8) had a note "remove" here – gone (1.1.2.21, Jo)
			// Fundus' own player bar (1.1.0.69): the position always shown (the browser's bar showed its
			// dot only under the mouse), the same on every browser
			// a favourite: its star at the cover's corner (1.1.1.35), kept up to date by pinUi
			const covBox = document.createElement('span');
			covBox.className = 'fa-audio-coverbox';
			// clicked away (1.1.1.46) or – not a favourite – an empty star on hover, clicked on (1.1.1.47):
			const favStar = window.FundusFav.star(1, '');
			const favOff = window.FundusFav.star(0, '');
			favOff.classList.add('fx-off');
			[[favStar, tr('Remove from favorites')], [favOff, tr('Add to favorites')]].forEach(([s, t]) => {
				s.classList.add('fx-tap');
				s.setAttribute('role', 'button');
				s.title = t;
				s.setAttribute('aria-label', t);
				s.addEventListener('pointerdown', (e) => e.stopPropagation());
				s.addEventListener('click', (e) => {
					e.preventDefault();
					e.stopPropagation();
					if (h.fileId > 0) {
						window.FundusFav.toggleFile(h.fileId, h.pinned);
					}
				});
			});
			covBox.append(cov, favStar, favOff);
			// drawn from the favourites store (1.1.1.56)
			window.FundusFav.bind(covBox, () => {
				const on = h.fileId > 0 && window.FundusFav.isOn(h.fileId, h.pinned);
				favStar.hidden = !on;
				favOff.hidden = on;
			});
			// "4 of 12" right above the cover, as the album line (1.1.1.105, Jo): the title's place among
			// the songs of the list
			const coverCol = document.createElement('div');
			coverCol.className = 'fa-audio-covercol';
			coverCol.append(covBox);
			if (queueText(viewer.queue, h)) {
				const pos = document.createElement('div');
				pos.className = 'fa-audio-pos';
				pos.textContent = queueText(viewer.queue, h);
				// no cover: above the title instead
				const place = () => (ownCover && cov.parentNode ? coverCol.prepend(pos) : tags.prepend(pos));
				place();
				cov.addEventListener('error', () => setTimeout(place, 0));
			}
			wrap.append(coverCol, tags, m, playerBar(m));
			box.appendChild(wrap);
			playerTapHome(wrap, h);
			// pages like a picture or a video (1.1.0.67): the same arrows, keys, media keys and swipe
			zoom.img = wrap;   // the element that slides
			zoom.s = 1;
			zoom.x = 0;
			zoom.y = 0;
			imgNav(h);
			imgSlideIn(wrap);
			viewer.audio = null;
			if (h.fileId > 0) {
				api('/api/exif?fileId=' + h.fileId).then((d) => {
					if (seq !== viewer.seq || !d) {
						return;
					}
					viewer.audio = d;
					// (without a cover "4 of 12" stands in here: it stays – it vanished as soon as the tags came, up to 1.3.3.14)
					[...tags.children].forEach((x) => x.classList.contains('fa-audio-pos') || x.remove());
					const line = (cls, text) => {
						if (text) {
							const el = document.createElement('div');
							el.className = cls;
							el.textContent = text;
							tags.appendChild(el);
						}
					};
					line('fa-audio-title', d.title);
					line('fa-audio-artist', d.artist);
					line('fa-audio-album', [d.album, d.year].filter(Boolean).join(' · '));
					tags.appendChild(fmtLine);   // format and bitrate stay below
					if (d.cover && !ownCover) {
						cov.src = coverUrl(h, 800);
					}
					if (!m.paused) {
						mediaSessionNow(h);   // already playing: the tags now known
					}
				}).catch(() => {});
			}
		} else if (mode === 'web') {
			// a web page inside the app (1.1.2.16; every link 1.1.2.19) – how far it is trusted: webTarget
			if (h.webKind === 'insecure') {
				showFail(h, tr('This page is not encrypted (http) and cannot be shown inside Fundus. The share button opens it in the browser.'));
			} else {
				const spinOff = loadCard(box);
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.title || h.name || 'Web');
				if (h.webKind === 'nc') {
					fr.allow = 'clipboard-read; clipboard-write; fullscreen';   // this Nextcloud: as it is
				} else {
					// another site: its scripts in its own origin; no taking over the app (no top navigation),
					// no windows, no downloads. Anything else of this server: no scripts and an origin of its own.
					fr.setAttribute('sandbox', h.webKind === 'site' ? 'allow-scripts allow-forms allow-same-origin' : '');
					fr.setAttribute('referrerpolicy', 'no-referrer');
					fr.allow = 'fullscreen';
				}
				fr.src = h.webUrl;   // set as a property, never written into HTML; before it goes in (Safari history)
				fr.addEventListener('load', () => {
					spinOff();
					if (h.webKind === 'nc') {
						ncSidebarOff(fr);
						return;
					}
					// another site that led on to this server: not shown – there it would count as Fundus
					try {
						if (fr.contentWindow.location.origin === location.origin) {
							fr.remove();
							showFail(h, tr('This link leads back to your server in a way Fundus does not open.'));
						}
					} catch (e) {
						// another site's page: as it should be (not readable from here)
					}
				});
				if (h.webKind === 'nc' && swipeBack) {
					// a page of this Nextcloud (settings, Files …): no swipe back inside it at all – ours nor the browser's
					// (1.2.7.17 / 1.2.7.20, Jo: a swipe there went back to the document before and the page was lost);
					// it is left by "‹" only, as a page one works in
					swipeBack.still(fr);
					fr.dataset.still = '1';   // no edge strip over it either (.fa-edge)
				}
				box.appendChild(fr);
				if (h.webKind === 'nc') {
					ncFrameHold(fr);   // its links leave nothing in the history; "Fundus" leads back here (1.3.3.23)
				}
				if (h.webKind === 'site' && !h.webMap) {
					// many sites do not let themselves be shown inside other pages: then the frame stays empty
					const tip = document.createElement('div');
					tip.className = 'fa-web-tip';
					tip.textContent = tr('Page stays empty? The share button opens it in the browser.');
					box.appendChild(tip);
					setTimeout(() => tip.classList.add('fa-web-tip-off'), 6000);
				}
			}
		} else if (mode === '360') {
			// an Insta360 file in the 360° viewer's own lean page (1.2.7.76): black with the loading card until it is there
			// – and with the list's preview behind it until the viewer shows its own picture (1.3.3.8)
			const cover = window.FundusCover360(box, (n) => listPreview(h, n));
			const spinOff = loadCard(box, tr('Opening the 360° viewer …'));
			const url = D.insta360Embed + h.fileId;
			imgNav(h);   // paged among the pictures like any picture: arrows, ← →
			// asked first (1.2.7.78, Jo: a .insv gave Nextcloud's "Internal server error" page in the window): when the
			// 360° viewer cannot show the file, it is said in Fundus' words and opens as an ordinary picture or video
			fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then((r) => {
				if (seq !== viewer.seq) {
					return;
				}
				if (!r.ok) {
					throw new Error(String(r.status));
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.name);
				fr.allow = 'fullscreen; gyroscope; accelerometer; magnetometer; xr-spatial-tracking';
				fr.className = 'fa-360';
				fr.src = url;   // set before it goes in (Safari's Back)
				fr.classList.add('fa-office-wait');
				fr.addEventListener('load', () => {
					fr.classList.remove('fa-office-wait');
					spinOff();
				}, { once: true });
				box.appendChild(fr);
				cover.frame(fr);
			}).catch((e) => {
				if (seq !== viewer.seq) {
					return;
				}
				cover.off();
				spinOff();
				// a photo can be shown as it is; an Insta360 video cannot be played by the browser (1.2.7.79, Jo: a
				// player that only turned) – said, with the way into Nextcloud and "Try again"
				if (showMode(h) === 'image') {
					no360.add(h.fileId);
					toast(tr('The 360° viewer could not open this file (error {n}) – shown as an ordinary file.', { n: e.message || '?' }), 6000);
					openViewer(h, 'image', true);
				} else {
					fail(tr('The 360° viewer could not open this file (error {n}).', { n: e.message || '?' }), () => openViewer(h, '360', true));
				}
			});
		} else if (mode === 'office') {
			const spinOff = loadCard(box, tr('Starting the office app …'));
			officeUrl(h).then((url) => {
				if (seq !== viewer.seq) {
					return;
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.name);
				fr.allow = 'clipboard-read; clipboard-write; fullscreen';
				fr.src = url;   // set before it goes in (else Safari adds a step to Back, see MiniMark above)
				fr.classList.add('fa-office-wait');   // hidden behind the loading card until the document is there
				box.appendChild(fr);
				officeHideClose(fr, () => {
					fr.classList.remove('fa-office-wait');
					spinOff();
				});
			}).catch(() => {
				spinOff();
				fail(office.ok === false ? tr('Nextcloud Office is not available on this server.') : tr('The file could not be opened in Nextcloud Office.'));
			});
		} else if (mode === 'pdf') {
			openPdf(h, box, seq).then(() => {
				if (seq === viewer.seq) {
					viewerKeys();
				}
			}).catch(() => fail());
		} else if (mode === 'mail') {
			viewer.text = null;
			loadCard(box);
			mailFetch(h.fileId).then((m) => {
				if (seq !== viewer.seq) {
					return;
				}
				viewer.mailData = m;   // to send, save and print it as it is shown (1.1.2.14)
				window.FundusMail.render(box, m, tr, {
					preferText: viewer.marks.length > 0,   // search words: the text, where they are marked
					openLink: (u) => openLinkInApp(u),   // links in the mail stay in the app (1.1.2.19)
					// no page zoom over the mail from the moment its text is there – the viewer's frame hook
					// only comes with 'load', which waits for every picture (1.2.4.2)
					frameReady: (fr) => noPageZoom(fr.contentWindow),
					attachmentUrl: (id, part) => D.api + '/api/mail/attachment?id=' + id + '&part=' + encodeURIComponent(part),
					// PDFs and pictures in Fundus' own viewer (1.1.2.14, Jo); Back returns to the mail
					openAttachment: (a, url) => {
						const pdf = /\.pdf$/i.test(a.name) || /pdf/i.test(a.type || '');
						const ah = {
							fileId: 0, name: a.name, title: a.name, path: '', type: pdf ? 'pdf' : 'image', mime: a.type,
							url: url + '&view=1', download: url, attachment: m.subject || h.name,
						};
						viewerStepIn(() => openViewer(ah, pdf ? 'pdf' : 'image'));
					},
					highlight: (pre, t) => {
						const found = mailHeadMarks(viewer.marks).concat(highlightInto(pre, t, viewer.marks));
						viewer.text = { pre, t };   // for the find bar
						find.list = [];
						found.forEach((el) => find.list.push({ group: [el] }));
						if (find.list.length) {
							findGo(0);
						}
					},
					onText: (pre) => {
						if (!pre) {
							viewer.text = null;   // the HTML view: set again when its page is there
						}
						mmFindUi(false);
					},
					// the HTML view (1.1.2.14): the search words marked in it, the find bar for it too
					highlightHtml: (doc) => {
						if (seq !== viewer.seq) {
							return;
						}
						viewer.text = { doc };
						const found = mailHeadMarks(viewer.marks).concat(window.FundusMarks.dom(doc.body, viewer.marks));
						find.list = found.map((el) => ({ group: [el] }));
						find.at = -1;
						if (find.list.length) {
							findGo(0);
						} else {
							findUi();
						}
					},
				});
				viewerKeys();
			}).catch((e) => {
				if (seq === viewer.seq) {
					showFail(h, window.FundusMail.error(e, tr));
				}
			});
		} else if (mode === 'help') {
			// the help as a document (1.2.7.114, Jo): find, print, send as for any other – there is nothing to edit
			loadCard(box);
			const doc = document.createElement('div');
			doc.className = 'fx-help fx-help-doc';
			window.FundusHelp.show(doc, (path) => api(path)).then(() => {
				if (seq !== viewer.seq) {
					return;
				}
				box.textContent = '';
				box.appendChild(doc);
				box.scrollTop = 0;
				viewer.text = { doc: { body: doc } };   // for the find bar
				mmFindUi(false);
				viewerKeys();
			}).catch(() => fail(tr('The help could not be loaded.'), () => openViewer(h, mode, true)));
		} else if (mode === 'filing') {
			box.appendChild(h.page.el);   // the properties of a binder (filingProps() in 15-select.js); leaving takes it out, it stays as it is
			viewerGone.push(() => {
				const a = document.activeElement;
				if (a && h.page.el.contains(a)) {
					a.blur();   // a name being typed is kept, as when one goes to the next field
				}
			});
		} else if (mode === 'text') {
			loadCard(box);   // goes with the frame's content when the text is put in
			davFetch(davUrl(h), { credentials: 'same-origin' }).then((r) => {
				if (!r.ok) {
					throw new Error('HTTP ' + r.status);
				}
				return r.text();
			}).then((t) => {
				if (seq !== viewer.seq) {
					return;
				}
				box.textContent = '';
				const pre = document.createElement('pre');
				pre.className = 'fa-vtext';
				const found = highlightInto(pre, t, viewer.marks);
				box.appendChild(pre);
				viewerKeys();   // arrows scroll the text at once (a Fundus search then puts the cursor in its field)
				viewer.text = { pre, t };   // for the find bar (typed words)
				mmFindUi(false);   // the magnifier: the find bar (as for PDFs and in MiniMark)
				found.forEach((el) => find.list.push({ group: [el] }));
				if (find.list.length) {
					findGo(0);
				}
			}).catch(() => fail());
		}
		const wasHidden = $('fa-viewer').hidden;
		$('fa-viewer').hidden = false;
		// soft in (1.1.2.45/47, Jo: every change soft – one door): from the music bar into the big player;
		// in two columns every file from the list – the first fades in, the next fades over the one before
		// (one column: the viewer slides in, swipeBack.enter; paging has its own slide)
		if (viewer.fadeIn && wasHidden) {
			viewerFade($('fa-viewer'), 320);
		} else if (viewer.fromList && (isSplit() || !wasHidden)) {
			viewerFade(wasHidden ? $('fa-viewer') : $('fa-viewer-frame'), 220);
		}
		viewer.fadeIn = false;
		imgNavFresh();   // the arrows, in every viewer
		navShown();
		miniDraw();   // the music bar steps aside while the viewer is open
		viewerBackIcon();
		viewerDragUi();
		splitRemember(h, mode);   // also in one column: turning to two columns shows it (1.1.2.34)
		if (swipeBack) {
			swipeBack.active(true);
			if (wasHidden && !isSplit()) {
				swipeBack.enter();   // slides in from the right
			}
		}
		// one column: the open file is a step of the back stack (1.2.4.26: not of the browser's history);
		// two columns: no step – Back belongs to the list (1.1.2.32)
		if (!noPush && !isSplit()) {
			nav.viewer = true;
		}
		histSync();
		viewerWhere(h, mode, seq);
	}

	/**
	 * Alongside opening (no wait): is the file still where the list says? Moved meanwhile (the index
	 * had not caught up): open it again from its new place. Gone: close, say so, and the list drops it.
	 */
	async function viewerWhere(h, mode, seq) {
		if (!h.fileId || h.whereChecked || h.mail) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + h.fileId);
		} catch (e) {
			return;   // offline or signed out: opening shows its own message
		}
		if (seq !== viewer.seq || viewer.hit !== h || $('fa-viewer').hidden) {
			return;
		}
		if (r.exists === false) {
			if (viewerDirty()) {
				return;   // checkViewerGone() handles unsaved text
			}
			nav.viewer = false;
			closeViewerNow();
			toast(tr('The file was not found.'));
			search(false, true);
			return;
		}
		if (typeof r.path === 'string' && r.path !== '' && r.path !== h.path) {
			h.path = r.path;
			h.name = r.name || h.name;
			h.whereChecked = true;
			if (!viewerDirty()) {
				openViewer(h, mode, true);
			}
			search(false, true);
		}
	}

	/*
	 * Paging through images in the viewer (1.0.4.39): the images of the list, in its order (with the
	 * list filtered to a folder: that folder's images). Arrows at the sides, a swipe to the left or
	 * right (touch), the arrow keys; "3 of 17" under the title; the next and previous image load ahead.
	 * Paging replaces the shown image – Back still closes the viewer. Near the end of the loaded part
	 * of the list the next one loads by itself (markLast), on both sides (1.3.3.3, Jo: it stopped there).
	 */
	/** What slides and zooms as a page: pictures, videos, the 360° viewer, music (swipe, media keys). */
	const PAGED = ['image', 'video', 'audio', '360'];
	/*
	 * The entry before / after – one door (1.3.3.5, Jo: list and viewer, one column and two, keys, clicks and
	 * swipes alike). Arrows, ← →, swipes, ↑ ↓ and the next one after deleting all ask here: every entry of the
	 * list that Fundus opens, in its order, the next part loaded when what is loaded ends.
	 * opts.any: folders and albums too (↑ ↓ moving the mark, which opens nothing); opts.ok: only these.
	 */
	function entryList(any) {
		return (st.hitList || []).filter((x) => !isDeleted(x)
			&& (x.type === 'folder' || x.type === 'album' ? !!any : !!any || !!(openMode(x) || showMode(x))));
	}
	/** An album has no file of its own: its key; a folder its path. */
	function entryIs(a, b) {
		return a.type === 'album' || b.type === 'album' ? a.type === b.type && entryKey(a) === entryKey(b) : sameHit(a, b);
	}
	/** Among what is loaded; null: none there (perhaps not loaded yet – entryFind). */
	function entryNear(h, dir, opts = {}) {
		const list = entryList(opts.any);
		const i = list.findIndex((x) => entryIs(x, h));
		if (i < 0) {
			return null;
		}
		const rest = dir > 0 ? list.slice(i + 1) : list.slice(0, i).reverse();
		return rest.find(opts.ok ? opts.ok(list) : () => true) || null;
	}
	/**
	 * The same, loading on until there is one – at most ten parts of the list at a time. The list is another one
	 * meanwhile (search changed) and holds this entry further down than loaded: it goes there first (1.3.3.13).
	 */
	async function entryFind(h, dir, opts = {}) {
		let still = 0;
		if (!entryList(opts.any).some((x) => entryIs(x, h)) && !(await listGo(h, 8))) {
			return null;
		}
		for (let n = 0; ; n++) {
			const t = entryNear(h, dir, opts);
			if (t || n >= 10 || !partLeft(dir) || !entryList(opts.any).some((x) => entryIs(x, h))) {
				return t;
			}
			const was = st.base + '-' + st.offset;
			await listPart(dir);
			still = was === st.base + '-' + st.offset ? still + 1 : 0;
			if (st.failed || still > 1) {
				return null;   // the server does not answer: it stays, the next try asks again
			}
		}
	}
	function imgIndex(list, h) {
		return list.findIndex((x) => sameHit(x, h));
	}
	/** Is there anything to turn to, loaded or not yet? */
	function entryMany() {
		return entryList().length > 1 || partLeft(1) || partLeft(-1);
	}
	/** "3 of 17": in a list of nothing else the place in the whole list, else among those loaded ("17+": more to come). */
	function imgCount(list, i) {
		if (st.partOf) {
			return '';   // the part around an entry of a very long list: its place in the whole is not known (1.3.3.11)
		}
		if (list.length === st.hitList.length) {
			return tr('{n} of {all}', { n: fmtN(st.base + i + 1), all: fmtN(st.total) + (st.more ? '+' : '') });
		}
		return st.base > 0 ? '' : tr('{n} of {all}', { n: i + 1, all: list.length + (partLeft(1) || st.more ? '+' : '') });
	}
	/** A song opened from a list that holds other files too, and that list is still shown: paging goes through all of them. */
	function queueMixed(h) {
		const q = viewer.queue;
		return !!q && !q.pure && q.key === st.shownKey && imgIndex(entryList(), h) >= 0;
	}
	/** Another part of the list came while a file is shown, or the viewer became large or small. */
	function imgNavFresh() {
		if (viewer.hit && !$('fa-viewer').hidden && !viewer.leaving) {
			imgNav(viewer.hit);
		}
	}
	/*
	 * The arrows in the viewer – ‹ › to the next file, ↑ ↓ through a document – fade away after some seconds, in
	 * every viewer (1.3.3.3, Jo), and come back as usual elsewhere: the mouse moved or clicked, a tap, a file picked
	 * in the list. Turning on with keys or a swipe leaves them away. A mouse resting on an arrow, or an arrow
	 * reached with the keyboard, keeps them. Over a page of another server (Office, a web page) neither mouse nor
	 * tap can be noticed: there they stay, else nothing would bring them back.
	 * A click or tap in what is shown, not on a control, switches them off and on (1.3.3.6, Jo). Switched off so
	 * they stay away: a moved mouse alone does not bring them back, the next click, tap or file from the list does.
	 */
	const NAV_MS = 4000;
	const NAV_ARROWS = '.fa-imgnav, .fa-totop';
	const navMedia = () => PAGED.includes(viewer.mode) && viewer.mode !== 'audio';
	/*
	 * Two columns, the search changed meanwhile (1.3.3.10, Jo): the list is a new one, the document on the right still
	 * the one before. A click or tap on the document brings its card into sight and marks it – when the list has it.
	 * A card further down than loaded: the server says where it is (parameter "at"), only then the list moves there.
	 * The player has its own way (playerTapHome); while writing a click only sets the caret.
	 */
	async function listFollow(tries = 0) {
		const h = viewer.hit;
		if ($('fa-viewer').hidden || !listInView() || !h || !h.path || viewer.mode === 'audio'
			|| $('fa-viewer-edit').classList.contains('fa-editing')) {
			return;
		}
		if (st.shownKey !== lastKey() || st.fresh || listPart.run) {
			// the list for what was just typed is still on its way
			if (tries < 20) {
				setTimeout(() => {
					if (viewer.hit === h) {
						listFollow(tries + 1);
					}
				}, 250);
			}
			return;
		}
		if (entryList(true).some((x) => entryIs(x, h))) {
			markLast(h.path);
			return;
		}
		const ask = st.shownKey + '|' + st.total + '|' + h.path;
		if (listHolds(h) === false || listFollow.run === ask) {
			return;   // all loaded, or asked already: not in this list
		}
		listFollow.run = ask;
		try {
			if (await listGo(h, 8) && viewer.hit === h) {
				markLast(h.path);
			}
		} catch (e) {
			// no answer: the list stays, the next click asks again
		} finally {
			listFollow.run = null;
		}
	}
	/** Every page shown inside this element is listened to; false: one cannot be (or is not there yet). */
	function navFrames(root) {
		return [...root.querySelectorAll('iframe')].every((fr) => {
			if (!fr.getClientRects().length || fr.offsetWidth < 20 || fr.offsetHeight < 20) {
				return true;   // out of sight
			}
			if (fr.hasAttribute('sandbox') && !fr.sandbox.contains('allow-scripts')) {
				return false;   // Safari runs no listener of ours in a page without scripts
			}
			try {
				const w = fr.contentWindow;
				const d = w.document;
				if (d.readyState !== 'complete' || (w.location.href === 'about:blank' && fr.getAttribute('src'))) {
					return false;   // still loading: its page comes with a window of its own
				}
				if (!w.fxNavHeard) {
					w.fxNavHeard = true;
					navListen(w);
				}
				return navFrames(d);
			} catch (e) {
				return false;
			}
		});
	}
	function navWake() {
		clearTimeout(navWake.t);
		const v = $('fa-viewer');
		if (v.classList.contains('fa-nav-off')) {
			v.classList.remove('fa-nav-off');
			navWake.on = Date.now();
		}
		navWake.put = false;
		if (v.hidden) {
			return;
		}
		navWake.t = setTimeout(() => {
			if (v.hidden) {
				return;
			}
			const arrows = [...v.querySelectorAll(NAV_ARROWS)];
			const mouse = matchMedia('(hover: hover)').matches;
			if (arrows.some((x) => x.matches(':focus-visible') || (mouse && x.matches(':hover'))) || !navFrames($('fa-viewer-frame'))) {
				navWake();
			} else {
				v.classList.add('fa-nav-off');
			}
		}, NAV_MS);
	}
	/** Something to press or write in – everything else is the page itself. */
	function navControl(e) {
		const t = e.target;
		if (!t || t.nodeType !== 1) {
			return false;
		}
		if (t.closest('button, a[href], input, select, textarea, label, summary, audio, [role="button"], [role="slider"], [role="checkbox"], [role="menuitem"], [role="tab"]')) {
			return true;
		}
		if (t.tagName === 'VIDEO') {
			const b = t.getBoundingClientRect();
			return t.controls && e.clientY > b.bottom - 64;   // the browser's own bar at the lower edge
		}
		// the copy button of a code block (MiniMark 1.4.5.2, Jo: for working through an installation guide): it is painted on
		// the block, not an element of its own – MiniMark knows where it is. Without this a tap on it also put the page
		// arrows away. By finger there is no "pointer" cursor to tell it by.
		const w = t.ownerDocument.defaultView;
		if (typeof w.copyHit === 'function' && w.copyHit(e)) {
			return true;
		}
		return w.getComputedStyle(t).cursor === 'pointer';
	}
	/** A click or tap: brings the arrows back, or – in the page shown, not on a control – puts them away. */
	function navTap(e) {
		const v = $('fa-viewer');
		if (e.target && (e.target.ownerDocument !== document || $('fa-viewer-frame').contains(e.target)) && !navControl(e)) {
			listFollow();
		}
		if (v.classList.contains('fa-nav-off')) {
			navWake.at = Date.now();
			/*
			 * By finger the arrows come back only after the click (1.3.3.24, Jo, iPad: "next" and the cover often needed a
			 * second tap, only since the arrows fade and a tap brings them back – 1.3.3.3 and 1.3.3.6). iPhone and iPad send a
			 * mouse move before the click of a tap; when something to press comes into sight just then, they take the tap for
			 * "pointing at it" and give no click. So nothing may appear between the finger going up and the click.
			 */
			clearTimeout(navTap.t);
			if (e.pointerType === 'mouse') {
				navWake();
			} else {
				navTap.t = setTimeout(navWake, 400);
			}
			return;
		}
		const page = e.target && (e.target.ownerDocument !== document || $('fa-viewer-frame').contains(e.target));
		if (!page || navControl(e)
			|| Date.now() - (navWake.on || 0) < 600   // the mouse on its way to this click has just brought them
			|| viewer.mode === 'audio'   // the player: a tap there leads to the list (playerTapHome)
			|| $('fa-viewer-edit').classList.contains('fa-editing')) {   // written in: a click sets the caret
			navWake();
			return;
		}
		clearTimeout(navWake.t);
		v.classList.add('fa-nav-off');
		navWake.put = true;
	}
	/*
	 * EVERY BUTTON ANSWERS THE FIRST TAP on iPhone and iPad (1.3.3.24, Jo: the player's buttons, the cover, and after them
	 * others like the filter button often needed a second one). There a tap becomes a click only after a pretended mouse move;
	 * whatever comes into sight, or is still being pointed at, can swallow the click. So Fundus gives the click itself as
	 * soon as the finger goes up, and iOS' own is called off (preventDefault). One door for all buttons of the app, and in the
	 * music player for its whole page (the cover leads to the list, playerTapHome).
	 *
	 * Left to iOS as before:
	 *  - a finger that moved or stayed (scrolling, a swipe, a long press), two fingers, a tap that stops a coasting list;
	 *  - the rows of the list: they have swipes, long press and links of their own;
	 *  - while something is being typed: iOS then takes the focus away as it should;
	 *  - whoever has handled the tap already (barTap): listened to last, on the document.
	 * Sound may start and windows may open from here: the end of a touch counts as the user's own act.
	 * Android and computers do not need it. Test: tests/ui/tap_first.js (touch events only, without the click).
	 */
	function tapSetup() {
		if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
			return;
		}
		let at = null;
		let scrolled = 0;
		document.addEventListener('scroll', () => {
			scrolled = Date.now();
		}, { capture: true, passive: true });
		const target = (t) => {
			if (!(t instanceof Element) || t.closest('#fa-results')) {
				return null;
			}
			const b = t.closest('button, [role="button"], a, label, input, select, textarea, audio, [role="slider"], [contenteditable]');
			if (b) {
				return b.matches('button:not(:disabled), [role="button"]') ? b : null;
			}
			return viewer.mode === 'audio' && t.closest('#fa-viewer-frame') ? t : null;
		};
		document.addEventListener('touchstart', (e) => {
			const el = e.touches.length === 1 && Date.now() - scrolled > 120 ? target(e.target) : null;
			at = el ? { el, x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
		}, { capture: true, passive: true });
		document.addEventListener('touchmove', (e) => {
			if (at && (e.touches.length !== 1 || Math.hypot(e.touches[0].clientX - at.x, e.touches[0].clientY - at.y) > 12)) {
				at = null;
			}
		}, { capture: true, passive: true });
		document.addEventListener('touchcancel', () => {
			at = null;
		}, { capture: true, passive: true });
		document.addEventListener('touchend', (e) => {
			const a = at;
			at = null;
			const on = document.activeElement;
			if (!a || e.defaultPrevented || !e.cancelable || e.touches.length || Date.now() - a.t > 500 || scrolled > a.t || !a.el.isConnected
				|| (on && (/^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName) || on.isContentEditable))) {
				return;
			}
			e.preventDefault();
			a.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: a.x, clientY: a.y }));
		});
	}
	/*
	 * Measuring aid (1.3.3.24, Jo, Mac: clicked from another program into Fundus, play/pause answers only the second click).
	 * macOS keeps the click that brings a window to the front to itself, unless the browser asks for it. What of it a page
	 * gets to know in Safari's app window is not known here: the first events after the window came to the front go into the size log.
	 */
	function focusProbe() {
		if (splitTouch()) {
			return;
		}
		const KINDS = ['mousemove', 'mouseover', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keyup'];
		window.addEventListener('focus', () => {
			const t0 = performance.now();
			const got = [];
			const hear = (e) => {
				const el = e.target instanceof Element ? e.target.closest('button') || e.target : null;
				if (got.length < 10 && !(e.type === 'mousemove' && got.some((x) => x.startsWith('mousemove')))) {
					got.push(e.type + (e.buttons ? ' b' + e.buttons : '') + (e.metaKey ? ' cmd' : '') + ' +' + Math.round(performance.now() - t0)
						+ (el && el.tagName ? ' ' + (el.id || String(el.className).split(' ')[0] || el.tagName) : ''));
				}
			};
			KINDS.forEach((k) => window.addEventListener(k, hear, { capture: true, passive: true }));
			setTimeout(() => {
				KINDS.forEach((k) => window.removeEventListener(k, hear, { capture: true }));
				sizeLog('window to the front: ' + (got.join(', ') || 'nothing'));
			}, 1000);
		});
	}
	/** A file shown: arrows that had faded stay away while turning on, else the time starts anew. */
	function navShown() {
		const turned = viewer.turned;
		viewer.turned = false;
		if (!turned || !$('fa-viewer').classList.contains('fa-nav-off')) {
			navWake();
		}
	}
	/** The mouse really moved (a new page under a resting one also tells of a move), a click or a tap. */
	function navListen(target) {
		// MiniMark keeps mouse and touch to itself while reading; its own door for "the reader does something" still tells
		const on = (type, fn) => (typeof target.evOn === 'function'
			? target.evOn(target, type, 'Fundus arrows', fn, { capture: true, passive: true, user: true })
			: target.addEventListener(type, fn, { capture: true, passive: true }));
		let at = '';
		on('pointermove', (e) => {
			const now = e.clientX + ',' + e.clientY;
			if (e.pointerType === 'mouse' && now !== at) {
				if (at && !navWake.put) {
					navWake();
				}
				at = now;
			}
		});
		// a tap by finger (a swipe or scrolling is none); a video swallows its click, so it is measured here
		let down = null;
		on('pointerdown', (e) => {
			down = { x: e.clientX, y: e.clientY, t: Date.now() };
		});
		on('pointerup', (e) => {
			if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && Date.now() - down.t < 600) {
				navTap(e);
			}
			down = null;
		});
	}
	// the very tap that brought the arrows back does not press the one that appears under the finger
	$('fa-viewer').addEventListener('click', (e) => {
		if (Date.now() - (navWake.at || 0) < 400 && e.target.closest(NAV_ARROWS)) {
			e.stopPropagation();
			e.preventDefault();
		}
	}, true);
	navListen($('fa-viewer'));
	// a page inside the viewer is listened to as soon as it is there
	$('fa-viewer').addEventListener('load', () => navFrames($('fa-viewer-frame')), true);
	function imgNav(h) {
		// in a picture the arrows lie on it; a document's page scrolls and is emptied and filled by itself: on the viewer
		const media = navMedia();
		const box = media ? $('fa-viewer-frame') : $('fa-viewer');
		const cnt = $('fa-viewer-count');
		const list = entryList();
		const i = list.findIndex((x) => sameHit(x, h));
		document.querySelectorAll('#fa-viewer .fa-imgnav').forEach((x) => {
			if (x.parentNode !== box) {
				x.remove();   // from the file before, in the other place
			}
		});
		// music: through its queue, whatever the list beside it shows (1.3.3.15, Jo)
		const q = viewer.mode === 'audio' && !queueMixed(h) ? viewer.queue : null;
		if (q ? !queueLeft(q, h, 1) && !queueLeft(q, h, -1) : (i < 0 ? !listHolds(h) : !entryMany())) {
			box.querySelectorAll(':scope > .fa-imgnav').forEach((x) => x.remove());
			cnt.hidden = true;
			return;
		}
		cnt.textContent = q ? queueText(q, h) : (i < 0 ? '' : imgCount(list, i));
		if (q && document.querySelector('.fa-audio-pos') && cnt.textContent) {
			document.querySelector('.fa-audio-pos').textContent = cnt.textContent;
		}
		cnt.hidden = cnt.textContent === '';
		const arrow = (dir) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-imgnav fa-imgnav-' + (dir < 0 ? 'prev' : 'next');
			b.setAttribute('aria-label', tr(dir < 0 ? 'Previous file' : 'Next file'));
			b.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'
				+ (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				navWake();
				entryGo(dir);
			});
			return b;
		};
		[[-1, i > 0], [1, i < list.length - 1]].forEach(([dir, near]) => {
			const has = box.querySelector(':scope > .fa-imgnav-' + (dir < 0 ? 'prev' : 'next'));
			if (q ? !queueLeft(q, h, dir) : !near && !partLeft(dir) && i >= 0) {
				if (has) {
					has.remove();
				}
			} else if (!has) {
				box.appendChild(arrow(dir));
			}
		});
		// load ahead, so paging shows the image at once (kept: see imgGet)
		imgKeep([i > 0 ? list[i - 1] : null, h, i < 0 ? null : list[i + 1]]);   // as up to 1.0.4.40: the one before and the one after
	}
	/*
	 * The pictures loaded ahead are kept as elements (1.0.4.47). A loose new Image() could be
	 * thrown away again by the browser – and Nextcloud sends files with "do not store", so the
	 * picture was then loaded anew on paging: black for seconds. Now the very element that loaded
	 * ahead is the one shown. Kept: the shown one and its neighbours; all go when the viewer closes.
	 */
	const imgCache = new Map();   // WebDAV address → <img>
	/*
	 * Pictures in the viewer – loaded as up to 1.0.4.40, when paging on the iPhone was quick: the
	 * original file, and Nextcloud's preview only for a format the browser cannot show (HEIC in
	 * Chrome). What 1.0.4.41–51 added made it slow and is gone again (1.0.4.52):
	 *  - img.decode() on the shown picture and on the ones loaded ahead: it decodes a 12-megapixel
	 *    photo in full (48 MB each) – Safari otherwise draws it at screen size; on the iPhone
	 *    seconds, and its memory threw the decoded pictures out again;
	 *  - will-change: transform and a transform kept on the picture at rest: a layer of its own,
	 *    drawn at full size – a transform is set now only while it moves or is zoomed;
	 *  - Nextcloud's preview first (1.0.4.49): made on the server first (seconds), and none at all
	 *    for HEIC on this server (no Imagick) – the original only after that failed.
	 * Kept from 1.0.4.47: the elements loaded ahead are held (a loose new Image() could be thrown
	 * away – Nextcloud sends files with "do not store"), so paging shows the very element.
	 */
	/** The square preview the list shows, n pixels wide (the same address: the browser has the small one already). */
	function listPreview(h, n) {
		return D.root + '/index.php/core/preview?fileId=' + h.fileId + '&x=' + n + '&y=' + n + '&a=0&mode=cover&forceIcon=0&v=' + (h.mtime || 0);
	}
	function imgPreview(h) {
		return D.root + '/index.php/core/preview?fileId=' + h.fileId + '&x=2048&y=2048&a=1';
	}
	function imgGet(h) {
		const url = davUrl(h);
		let im = imgCache.get(url);
		if (!im) {
			im = new Image();
			im.alt = h.name;
			im.addEventListener('error', () => {
				// Formats the browser cannot show (e.g. HEIC, RAW): Nextcloud's preview instead.
				if (!im.fxTried && h.fileId) {
					im.fxTried = true;
					im.src = imgPreview(h);
				} else {
					im.fxFailed = true;
					im.dispatchEvent(new Event('fxfail'));
				}
			});
			im.src = url;
			imgCache.set(url, im);
		}
		return im;
	}
	/**
	 * A video's element: only its length and first frame are fetched ahead (preload "metadata", and
	 * "#t=0.001" so that Safari shows the first frame), never the video itself. Kept like pictures.
	 */
	function vidGet(h) {
		const url = davUrl(h);
		let m = imgCache.get(url);
		if (!m) {
			m = document.createElement('video');
			m.controls = true;
			m.preload = 'metadata';
			m.playsInline = true;
			m.setAttribute('playsinline', '');
			m.addEventListener('error', () => {
				// what went wrong, in the size log (1.2.3.37, Jo: a video did not play over a slow line);
				// a failed element is not kept – opened again, it loads afresh
				const e = m.error;
				const kind = e ? ({ 1: 'aborted', 2: 'network', 3: 'decode', 4: 'format or server' })[e.code] || 'code ' + e.code : 'unknown';
				sizeLog('video error: ' + kind + (e && e.message ? ' – ' + e.message : '') + ' (' + (h.name || '') + ', ' + (m.fxGot ? 'data had come' : 'no data yet') + ')');
				if (imgCache.get(url) === m) {
					imgCache.delete(url);
				}
				m.fxFailed = true;
				m.dispatchEvent(new Event('fxfail'));
			});
			const got = () => {
				m.fxGot = true;
			};
			m.addEventListener('progress', got);
			m.addEventListener('loadedmetadata', got);
			m.addEventListener('play', () => mediaSessionNow(h));
			// a still picture from the server while the first frame is not there yet (1.1.0.20; none
			// if the server makes no video previews – then nothing is drawn, as before)
			if (h.fileId) {
				// loaded here first: once it is there, the video shows a picture (the iPhone fetches
				// no frame of a video before play is tapped, 1.1.0.23)
				const pi = new Image();
				pi.onload = () => {
					m.fxPoster = true;
					m.dispatchEvent(new Event('fxposter'));
				};
				pi.src = imgPreview(h);
				m.fxPosterImg = pi;   // held, so the browser does not drop it
				m.poster = pi.src;
			}
			m.src = url + '#t=0.001';
			imgCache.set(url, m);
		}
		return m;
	}
	/*
	 * A video that has not fetched anything yet is told to (1.1.0.20). On the iPhone a video made
	 * without a tap (loaded ahead, or reached by a swipe) sometimes stayed black: Safari had not
	 * started fetching its first frame. load() from within the swipe or tap itself, and again when it
	 * is shown and still nothing came.
	 */
	function vidWake(m) {
		if (m && m.tagName === 'VIDEO' && !m.fxFailed && m.readyState === 0 && m.networkState !== 2) {
			try {
				m.load();
			} catch (e) {
				// stays as it is
			}
		}
	}
	/** Loads these ahead (pictures held, not decoded; videos only their first frame); forgets all others. */
	function imgKeep(hits) {
		const keep = new Set();
		hits.forEach((x) => {
			if (x && showMode(x) === 'image') {
				imgGet(x);
				keep.add(davUrl(x));
			} else if (x && showMode(x) === 'video') {
				vidGet(x);
				keep.add(davUrl(x));
			}
		});
		for (const [url, im] of imgCache) {
			if (!keep.has(url) && im !== zoom.img) {
				if (im.pause) {
					im.pause();
					im.removeAttribute('src');   // a video forgotten: its loading stops too
					im.load();
				}
				imgCache.delete(url);
			}
		}
	}
	/** Loaded (the browser draws it as soon as it is shown) – or failed. */
	function imgReady(img) {
		if ((img.complete && img.naturalWidth) || img.fxFailed) {
			return Promise.resolve();
		}
		return new Promise((res) => {
			const done = () => {
				img.removeEventListener('load', done);
				img.removeEventListener('fxfail', done);
				res();
			};
			img.addEventListener('load', done);
			img.addEventListener('fxfail', done);
		});
	}
	/** Still loading after a moment: a spinner in the middle until it is there. */
	/*
	 * The spinner for a file being prepared (all kinds, 1.0.4.68): in the frame at once, visible only
	 * after 0.25 s (fx-spin-late – by the style sheet, so it also turns while the page is busy).
	 * Returns the function that removes it.
	 */
	function viewSpin(box, cls) {
		const sp = document.createElement('div');
		sp.className = 'fx-mmspin fx-spin-late' + (cls ? ' ' + cls : '');
		box.appendChild(sp);
		return () => sp.remove();
	}

	/*
	 * The one loading display of the viewer (1.1.0.23, for all files since 1.1.0.42): the card with
	 * the ring and "Loading" (or what is said, e.g. Office starting) – as MiniMark shows it. The gold
	 * spinner alone was hardly visible on a dark or busy picture. high: higher up (pictures, videos:
	 * not on a video's play button). Returns the function that removes it. Its "Cancel" (after 2 s) is the
	 * viewer's Back (1.2.4.8): closing stops what is still loading.
	 */
	function loadCard(box, label, high, more) {
		const bar = window.FundusMiniMark && window.FundusMiniMark.bar ? window.FundusMiniMark.bar(box, {
			load: label || tr('Loading'),
			cancel: tr('Cancel'),
			onCancel: closeViewer,
			// a download Fundus runs itself (PDF) can also pause and resume (1.2.4.8)
			pause: tr('Pause download'),
			resume: tr('Resume download'),
			paused: tr('Download paused'),
			onPause: more && more.onPause,
		}) : null;
		const card = box.querySelector('.fx-mmring:last-of-type');
		if (card && high) {
			card.classList.add('fa-mediaring');
		}
		if (bar && bar.done) {
			const off = () => bar.done();
			off.progress = (loaded, total) => bar.progress(loaded, total);   // a percentage where it is known (1.1.2.91)
			off.paused = (on, why) => bar.paused(on, why);
			return off;
		}
		return viewSpin(box, 'fa-imgspin');
	}

	function imgSpin(img, box, seq) {
		const spinOff = loadCard(box, '', true);
		// nothing came after a while (Safari now and then leaves a request hanging – the picture
		// stayed black until paged away and back, Jo 1.0.4.54): ask for it once more
		const again = setTimeout(() => {
			if (zoom.img === img && img.tagName === 'IMG' && !(img.complete && img.naturalWidth) && !img.fxFailed) {
				const u = img.src;
				img.removeAttribute('src');
				img.src = u;
			}
		}, 6000);
		imgReady(img).then(() => {
			clearTimeout(again);
			spinOff();
		});
		// another file shown meanwhile: the frame was emptied, the spinner with it
		void seq;
	}

	/**
	 * Turns to the entry before or after (dir) – every way there comes through here: the arrows, ← →, a swipe,
	 * ⏮ ⏭ and the end of a title, ↑ ↓ (1.3.3.5; before, three ways of their own that did not do the same).
	 * opts.play: music starts at once; opts.wrap: past the end the first one again; opts.again: the only one playable starts anew;
	 * opts.music: only music, as its own buttons and the end of a title turn (1.1.0.70);
	 * opts.list: picked in the list (↑ ↓ over it, two columns): opened as by a click, no sliding.
	 */
	async function entryGo(dir, opts = {}) {
		const h = viewer.hit && !$('fa-viewer').hidden ? viewer.hit : (opts.list ? entryLast() : null);
		if (!h) {
			return;
		}
		const player = viewer.mode === 'audio' && !opts.list;
		// in the player a swipe, ← → and the arrows follow the repeat button as the end of a title does (Jo 04.12.2026):
		// shuffle a random title of the list (back the way it came), the list over again at its end. Through the music's
		// queue (1.3.3.15): two columns, another list beside it – the music goes on all the same
		const shuffle = player && repeatMode() === 'shuffle';
		const q = player && viewer.queue && (opts.music || shuffle || favOnly() || !queueMixed(h)) ? viewer.queue : null;
		if (q && opts.wrap === undefined && repeatMode() === 'all') {
			opts = { ...opts, wrap: true };
		}
		const cur = player ? viewerVideo() : null;
		const play = opts.play !== undefined ? opts.play : !!(cur && !cur.paused && !cur.ended);
		if (entryGo.busy) {
			zoomSet(zoom.s, zoom.x, zoom.y, true);   // a turn is under way: the picture back into place
			return;
		}
		if (q && entryGo.sliding) {
			return;   // one page turn at a time
		}
		const list = entryList().some((x) => sameHit(x, h));
		let t = q ? queueNear(q, h, dir) : entryNear(h, dir);
		if (!t && (q ? !(shuffle && dir < 0) && (!q.end[dir] || opts.wrap || (shuffle && dir > 0) || (favOnly() && q.favs === undefined)) : (list ? partLeft(dir) : listHolds(h) !== false))) {
			// the end of what is loaded: the next part of the list first (1.3.3.3)
			entryGo.busy = true;
			const cnt = $('fa-viewer-count');
			const said = cnt.textContent;
			if (!opts.list) {
				zoomSet(zoom.s, zoom.x, zoom.y, true);
				cnt.textContent = tr('Loading …');
				cnt.hidden = false;
			}
			try {
				t = q ? await queueNext(q, h, dir, opts.wrap) : await entryFind(h, dir);
			} catch (e) {
				// stays at this one
			}
			entryGo.busy = false;
			if (!opts.list && viewer.hit === h) {
				cnt.textContent = said;
				cnt.hidden = said === '';
				imgNavFresh();
			}
			if (opts.list && viewer.hit && !$('fa-viewer').hidden && viewer.hit !== h) {
				return;   // another one was opened meanwhile
			}
		}
		if (q && t && sameHit(t, h)) {
			// the only one that may play (favourites only, Jo 05.12.2026): the list over again is this one again
			if (opts.again && viewerVideo()) {
				viewerVideo().currentTime = 0;
				vidPlay(true);
				return;
			}
			t = null;
		}
		if (q && t) {
			if (shuffle) {
				shuffleLeave(h, dir);
			}
			queueAt(q, t);
			viewer.queueKeep = q;
		}
		if (opts.list) {
			if (t) {
				openHit(t);
			}
			return;
		}
		if (t && showMode(t) === 'video' && !entryGo.sliding) {
			vidWake(vidGet(t));   // still inside the swipe or tap: Safari lets a video start fetching
		}
		if (t && viewer.hit === h) {
			if (entryGo.sliding) {
				viewer.queueKeep = null;
				return;   // one page turn at a time
			}
			if (!leaveAsked(t, () => entryGo(dir, opts))) {
				return;   // unsaved text: asked first, as from the list
			}
			entryGo.sliding = true;
			if (player && showMode(t) === 'audio' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
				// music (Jo 04.12.2026): the next title follows the one going out right behind it, like
				// a strip – the old page stays a moment as a picture that slides out with it
				// both pages move as one strip, same time, same curve, from where the finger left them
				// (1.1.1.11: the new one came from further away and faster – a jolt)
				const old = zoom.img;
				const box = $('fa-viewer-frame');
				const w = box.clientWidth;
				const x0 = old ? slideX(old) : 0;
				const ms = slideMs(-dir * w - x0, w);
				if (old) {
					old.remove();
				}
				viewer.slideIn = dir;
				viewer.slideFrom = x0 + dir * w;
				viewer.slideMs = ms;
				viewer.autoPlay = play;
				openViewer(t, 'audio', true);
				if (old) {
					old.classList.add('fa-audio-ghost');
					old.setAttribute('aria-hidden', 'true');
					old.style.transition = 'none';
					old.style.transform = 'translate3d(' + x0 + 'px,0,0)';
					box.appendChild(old);
					void old.offsetWidth;
					await slideTo(old, -dir * w, ms);
					old.remove();
				}
				entryGo.sliding = false;
				return;
			}
			try {
				await imgSlideOut(dir);
			} finally {
				entryGo.sliding = false;
			}
			if (viewer.hit === h) {
				viewer.slideIn = dir;
				viewer.autoPlay = play && showMode(t) === 'audio';
				if (is360(t)) {
					// an Insta360 file among the pictures: in the 360° viewer too (1.2.7.73), right here when it can (1.2.7.76)
					if (D.insta360Embed) {
						viewer.turned = true;
						openViewer(t, '360', true);
					} else {
						openInNextcloud(t);
					}
				} else {
					// from or to a document: it fades over, as one picked in the list (a picture slides)
					const mode = openMode(t) || showMode(t);
					viewer.fromList = !(PAGED.includes(viewer.mode) && PAGED.includes(mode));
					viewer.turned = true;
					openViewer(t, mode, true);
					viewer.fromList = false;
				}
			}
		} else {
			zoomSet(zoom.s, zoom.x, zoom.y, true);   // the end of the list: back into place
		}
	}
	/*
	 * The image in the viewer (1.0.4.41): pinch to zoom (1×–5×, around the fingers), drag to move a
	 * zoomed image, double tap to zoom in / out; unzoomed, the image follows a sideways swipe and
	 * slides out, the next one slides in (arrows and keys slide too). Computer: pinch on the trackpad
	 * (or Ctrl + wheel) zooms, dragging with the mouse moves a zoomed image.
	 */
	const zoom = { img: null, s: 1, x: 0, y: 0 };
	function imgZoomed() {
		return !$('fa-viewer').hidden && viewer.mode === 'image' && zoom.s > 1.01;
	}
	/**
	 * How large the picture or video is drawn, without the zoom: { w, h }. Its element can be larger (object-fit: contain; every
	 * picture since 1.3.5.1, an upright video before that too): what is beside it is empty and must not count when it is moved.
	 */
	function picSize(el) {
		const w = el.offsetWidth;
		const h = el.offsetHeight;
		const nw = el.naturalWidth || el.videoWidth || 0;
		const nh = el.naturalHeight || el.videoHeight || 0;
		if (!nw || !nh) {
			return { w, h };   // not loaded yet, or a drawing without a size of its own
		}
		const k = Math.min(w / nw, h / nh);
		return { w: nw * k, h: nh * k };
	}
	/** Scale and shift, kept so that the image never leaves an empty edge where it could fill it. */
	function zoomSet(sc, x, y, animate) {
		const img = zoom.img;
		if (!img) {
			return;
		}
		sc = Math.min(5, Math.max(1, sc));
		if (img.tagName === 'VIDEO') {
			// a zoomed video: its own controls would grow out of the picture – back with the picture at its size
			img.controls = sc <= 1.01;
		}
		const box = $('fa-viewer-frame');
		const pic = picSize(img);
		const mx = Math.max(0, (pic.w * sc - box.clientWidth) / 2);
		const my = Math.max(0, (pic.h * sc - box.clientHeight) / 2);
		zoom.s = sc;
		zoom.x = Math.min(mx, Math.max(-mx, x));
		zoom.y = Math.min(my, Math.max(-my, y));
		const rest = zoom.s === 1 && !zoom.x && !zoom.y;
		img.style.transition = animate ? 'transform .22s ease-out' : 'none';
		img.style.transform = 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.s + ')';
		if (rest) {
			// at rest: no transform left on the picture (else it stays a layer of its own)
			if (animate) {
				setTimeout(() => {
					if (zoom.img === img && zoom.s === 1 && !zoom.x && !zoom.y) {
						img.style.transition = '';
						img.style.transform = '';
					}
				}, 240);
			} else {
				img.style.transform = '';
			}
		}
	}
	/** Zoom to sc keeping the screen point (px, py) where it is. */
	function zoomAt(sc, px, py, animate) {
		const r = $('fa-viewer-frame').getBoundingClientRect();
		const cx = r.left + r.width / 2;
		const cy = r.top + r.height / 2;
		const k = Math.min(5, Math.max(1, sc)) / zoom.s;
		zoomSet(sc, px - cx - (px - cx - zoom.x) * k, py - cy - (py - cy - zoom.y) * k, animate);
	}
	/*
	 * DOUBLE TAP AND DOUBLE CLICK, one door (1.3.5.1, Jo):
	 *  - a picture enlarged to fill the viewer: to its original size, and with the next one back to filling it;
	 *  - every other picture – larger than the viewer, or enlarged only a little (less than ENLARGED times) – as before: in to
	 *    2.5 times where tapped, and out again. Its original size would look nearly the same, the tap would seem to do nothing;
	 *  - zoomed in by any means: always out, to filling the viewer.
	 * The original size is a limit on the element (a class and its width and height), not a scale below 1: zoom.s stays 1, so
	 * swiping, paging and pinching go on from there without knowing about it. It ends with the picture (12-viewer.js takes the
	 * class away when one is opened). Test: tests/ui/picture_fit.js
	 */
	const ENLARGED = 1.5;
	function zoomTap(px, py) {
		const img = zoom.img;
		const orig = img.classList.contains('fa-orig');
		if (zoom.s > 1.01) {
			img.classList.remove('fa-orig');
			zoomSet(1, 0, 0, true);
			return;
		}
		const was = picSize(img).w;
		if (!orig && !(img.naturalWidth && was / img.naturalWidth >= ENLARGED)) {
			zoomAt(2.5, px, py, true);
			return;
		}
		img.style.setProperty('--fa-ow', img.naturalWidth + 'px');
		img.style.setProperty('--fa-oh', img.naturalHeight + 'px');
		img.classList.toggle('fa-orig', !orig);
		zoomSet(1, 0, 0, false);
		const now = picSize(img).w;
		if (img.animate && now && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			img.animate([{ transform: 'scale(' + was / now + ')' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
		}
	}
	// one soft curve for every page turn (1.1.1.11, Jo: it "flupped" over with a jolt): starts at the
	// speed of the finger, slows down gently at the end
	const SLIDE_EASE = 'cubic-bezier(.25,.75,.3,1)';
	function slideTo(img, x, ms) {
		// An animation with its own start and end (1.1.1.23): Safari on the iPhone let a CSS transition
		// begun right after building the new page jump to its end (Jo: "unschönes Springen" there,
		// smooth in Chrome). The end stays as the page's own style.
		const from = slideX(img);
		img.style.transition = 'none';
		img.style.transform = 'translate3d(' + x + 'px,0,0)';
		// a page out of sight draws no frames (1.1.1.37, Jo: the music played on in the background, the
		// next title stood outside the screen and the player was black): straight to the end
		if (!img.animate || document.hidden) {
			return Promise.resolve();
		}
		const a = img.animate([{ transform: 'translate3d(' + from + 'px,0,0)' }, { transform: 'translate3d(' + x + 'px,0,0)' }],
			{ duration: ms, easing: SLIDE_EASE });
		// it begins once the screen draws smoothly again: the iPhone was busy some 300 ms with the new
		// page, the animation ran on meanwhile and was seen only from the middle on (1.1.1.24). Both
		// pages of one turn wait for the same moment.
		a.pause();
		return new Promise((res) => {
			let done = false;
			const end = () => {
				if (!done) {
					done = true;
					try {
						if (a.playState !== 'finished' && a.playState !== 'idle') {
							a.finish();   // never left standing half way (hidden page, no frames)
						}
					} catch (e) {
						// gone with its element
					}
					res();
				}
			};
			a.onfinish = end;
			a.oncancel = end;
			// Fundus moves it frame by frame (1.1.1.29, Jo's video: after letting go the cover jumped to
			// its place in ~50 ms – the iPhone was busy and the animation's clock ran on unseen). A frame
			// that comes late adds one frame's time only: a busy moment holds the page, it never skips.
			slideReady().then(() => {
				let t = 0;
				let last = 0;
				const step = (now) => {
					if (done || a.playState === 'idle') {
						return;
					}
					if (document.hidden) {
						end();
						return;
					}
					t += last ? Math.min(now - last, 20) : 0;
					last = now;
					if (t >= ms) {
						a.finish();
						return;
					}
					a.currentTime = t;
					requestAnimationFrame(step);
				};
				requestAnimationFrame(step);
			});
			setTimeout(end, ms + 1500);   // a hidden page draws no frames: it ends anyway, at its end
		});
	}
	/**
	 * Resolves when two frames in a row came quickly (the page is drawn, nothing blocks), at the
	 * latest after 450 ms. One answer for all slides asked for within the same moment.
	 */
	let slideWait = null;
	function slideReady() {
		if (slideWait) {
			return slideWait;
		}
		slideWait = new Promise((res) => {
			const t0 = performance.now();
			let last = 0;
			let calm = 0;
			setTimeout(res, 500);   // a hidden page has no frames: it goes on anyway
			const step = (t) => {
				calm = last && t - last < 34 ? calm + 1 : 0;
				last = t;
				if (calm >= 2 || t - t0 > 450) {
					res();
				} else {
					requestAnimationFrame(step);
				}
			};
			requestAnimationFrame(step);
		});
		slideWait.then(() => {
			slideWait = null;
		});
		return slideWait;
	}
	/** Where a page stands sideways now (the finger may have moved it). */
	function slideX(el) {
		try {
			return new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 || 0;
		} catch (e) {
			return 0;
		}
	}
	/** The time for the rest of the way: a page half out already goes faster. */
	function slideMs(rest, w) {
		return Math.round(Math.max(200, Math.min(380, 380 * Math.abs(rest) / Math.max(1, w))));
	}
	/** The shown image slides out to the side (dir 1: to the left, for the next one). */
	function imgSlideOut(dir) {
		const img = zoom.img;
		if (img && img.pause) {
			img.pause();   // a video stops when paged away from
		}
		if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return Promise.resolve();
		}
		const w = $('fa-viewer-frame').clientWidth;
		return slideTo(img, -dir * w, slideMs(-dir * w - slideX(img), w) * 0.75);
	}
	/** The new image comes in from the side it was paged towards (once it can be drawn). */
	function imgSlideIn(img) {
		const dir = viewer.slideIn || 0;
		viewer.slideIn = 0;
		if (!dir || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const w = $('fa-viewer-frame').clientWidth;
		// music: right behind the page going out, wherever the finger left it (1.1.1.11)
		const from = viewer.slideFrom !== undefined ? viewer.slideFrom : dir * w;
		const ms = viewer.slideMs || slideMs(from, w);
		viewer.slideFrom = undefined;
		viewer.slideMs = 0;
		img.style.transition = 'none';
		img.style.transform = 'translate3d(' + from + 'px,0,0)';
		void img.offsetWidth;   // the start place is taken now, so a slide that begins at once is seen
		const go = () => {
			if (zoom.img === img) {
				slideTo(img, 0, ms).then(() => {
					if (zoom.img === img && zoom.s === 1) {
						img.style.transform = '';
					}
				});
			}
		};
		// once it can be drawn – meanwhile the spinner (imgSpin). A video at once (it shows its first
		// frame when it has it). Still loading after 1.2 s: it comes in anyway, the spinner stays
		// until it is there (else the frame stayed black and pushed aside, 1.0.4.55)
		let gone = false;
		const once = () => {
			if (!gone) {
				gone = true;
				go();
			}
		};
		if (img.classList.contains('fa-audio')) {
			// music: its cover made ready first (1.1.1.29) – decoding it in the slide made the iPhone
			// stumble; at most 0.4 s
			const pic = img.querySelector('img');
			if (pic && pic.decode) {
				Promise.race([pic.decode().catch(() => {}), new Promise((r) => setTimeout(r, 400))]).then(once);
			} else {
				once();
			}
		} else if (img.tagName === 'VIDEO') {
			once();   // a video: at once (it shows its first frame when it has it)
		} else {
			imgReady(img).then(once);
			setTimeout(once, 1200);
		}
	}
	function imgSwipeSetup() {
		const box = $('fa-viewer-frame');
		const g = { mode: '', x0: 0, y0: 0, dx: 0, d0: 1, s0: 1, tx: 0, ty: 0, mx: 0, my: 0, lastTap: 0, t0: 0 };
		const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
		const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
		// a picture (zooms, pages) or a video (pages only; 1.0.4.53)
		const isPage = () => PAGED.includes(viewer.mode) && zoom.img && !$('fa-viewer').hidden;
		const isImg = () => viewer.mode === 'image' && isPage();
		// a video or music: the swipe must not begin on the control bar (the time slider is dragged sideways)
		const onControls = (y, target) => {
			if (viewer.mode === 'audio') {
				return !!(target && target.closest && target.closest('audio, .fa-player'));
			}
			if (viewer.mode !== 'video' || !zoom.img) {
				return false;
			}
			return y > zoom.img.getBoundingClientRect().bottom - 64;
		};
		// Safari's own page zoom would scale the whole app: the image zooms instead
		['gesturestart', 'gesturechange'].forEach((n) => box.addEventListener(n, (e) => {
			if (isPage()) {
				e.preventDefault();
			}
		}));
		/*
		 * The trackpad pinch on a Mac in Safari (1.2.7.81, Jo: pictures and videos did not zoom at all): Safari
		 * gives it as gesture events with a scale – the wheel with Ctrl (Chrome's way) does not come then. Pictures
		 * and videos zoom around the point between the fingers; as on the wheel below.
		 */
		const zoomable = () => isPage() && (viewer.mode === 'image' || viewer.mode === 'video');
		let gz = null;
		box.addEventListener('gesturestart', (e) => {
			if (!zoomable()) {
				return;
			}
			e.preventDefault();
			gz = { s0: zoom.s, x: e.clientX, y: e.clientY };
		});
		box.addEventListener('gesturechange', (e) => {
			if (!gz || !zoomable()) {
				return;
			}
			e.preventDefault();
			zoomAt(gz.s0 * (e.scale || 1), gz.x, gz.y, false);
		});
		box.addEventListener('gestureend', (e) => {
			if (gz) {
				e.preventDefault();
				gz = null;
			}
		});
		box.addEventListener('touchstart', (e) => {
			g.touchAt = Date.now();
			if (!isPage() || e.target.closest('.fa-imgnav')) {
				g.mode = '';
				return;
			}
			const t = e.touches;
			if (!isImg()) {
				// a video: only the sideways swipe, from above its control bar
				g.mode = t.length === 1 && t[0].clientX > 32 && !onControls(t[0].clientY, e.target) ? 'swipe' : '';
				g.x0 = t.length ? t[0].clientX : 0;
				g.y0 = t.length ? t[0].clientY : 0;
				g.dx = 0;
				g.t0 = Date.now();
				return;
			}
			if (t.length === 2) {
				g.mode = 'pinch';
				g.d0 = dist(t) || 1;
				g.s0 = zoom.s;
				[g.mx, g.my] = mid(t);
				g.tx = zoom.x;
				g.ty = zoom.y;
			} else if (t.length === 1) {
				g.x0 = t[0].clientX;
				g.y0 = t[0].clientY;
				g.tx = zoom.x;
				g.ty = zoom.y;
				g.dx = 0;
				g.t0 = Date.now();
				// unzoomed: a swipe to page (not from the left edge: that is Back); zoomed: moving the image
				g.mode = zoom.s > 1.01 ? 'pan' : (g.x0 > 32 ? 'swipe' : '');
			}
		}, { passive: true });
		box.addEventListener('touchmove', (e) => {
			if (!g.mode || !isPage()) {
				return;
			}
			const t = e.touches;
			if (g.mode === 'pinch' && t.length === 2) {
				e.preventDefault();
				const [px, py] = mid(t);
				const sc = Math.min(5, Math.max(0.8, g.s0 * dist(t) / g.d0));
				const r = box.getBoundingClientRect();
				const cx = r.left + r.width / 2;
				const cy = r.top + r.height / 2;
				const k = sc / g.s0;
				// the point under the fingers at the start stays under them
				const x = px - cx - (g.mx - cx - g.tx) * k;
				const y = py - cy - (g.my - cy - g.ty) * k;
				zoom.s = sc;
				zoom.x = x;
				zoom.y = y;
				zoom.img.style.transition = 'none';
				zoom.img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + sc + ')';
			} else if (g.mode === 'pan' && t.length === 1) {
				e.preventDefault();
				zoomSet(zoom.s, g.tx + t[0].clientX - g.x0, g.ty + t[0].clientY - g.y0, false);
			} else if (g.mode === 'swipe' && t.length === 1) {
				const dx = t[0].clientX - g.x0;
				const dy = t[0].clientY - g.y0;
				/*
				 * A finger never lies quite still. Taken as a swipe from the first pixel on (until 1.3.3.23), a tap that slipped
				 * a little was held back here (preventDefault), and iPadOS then gives no click at all: the cover needed a
				 * second tap (Jo, 26.12.2026). Test: tests/ui/tap_first.js.
				 */
				if (!g.dx && Math.hypot(dx, dy) < 8) {
					return;
				}
				if (!g.dx && Math.abs(dy) > Math.abs(dx)) {
					g.mode = '';   // up or down: not a page turn
					return;
				}
				e.preventDefault();
				g.dx = dx;
				zoom.img.style.transition = 'none';
				zoom.img.style.transform = 'translate(' + dx + 'px,0)';
			}
		}, { passive: false });
		box.addEventListener('touchend', (e) => {
			if (!isPage()) {
				return;
			}
			const mode = g.mode;
			if (mode === 'pinch') {
				if (e.touches.length) {
					// one finger left: it goes on moving the image
					g.mode = 'pan';
					g.x0 = e.touches[0].clientX;
					g.y0 = e.touches[0].clientY;
					g.tx = zoom.x;
					g.ty = zoom.y;
					return;
				}
				g.mode = '';
				zoomSet(zoom.s < 1.05 ? 1 : zoom.s, zoom.s < 1.05 ? 0 : zoom.x, zoom.s < 1.05 ? 0 : zoom.y, true);
				return;
			}
			g.mode = '';
			const ct = e.changedTouches[0];
			// a double tap: zoom in where tapped, or back out
			const moved = ct ? Math.hypot(ct.clientX - g.x0, ct.clientY - g.y0) : 99;
			if (isImg() && moved < 10 && Date.now() - g.t0 < 300) {
				const now = Date.now();
				if (now - g.lastTap < 320) {
					g.lastTap = 0;
					zoomTap(ct.clientX, ct.clientY);
					return;
				}
				g.lastTap = now;
			}
			if (mode === 'swipe' && g.dx) {
				const fast = Math.abs(g.dx) / Math.max(1, Date.now() - g.t0) > 0.5;
				if (Math.abs(g.dx) > box.clientWidth * 0.25 || (fast && Math.abs(g.dx) > 30)) {
					entryGo(g.dx < 0 ? 1 : -1);
				} else {
					zoomSet(1, 0, 0, true);   // back into place
				}
			}
		});
		// computer: trackpad pinch (a wheel with Ctrl) zooms; two fingers sideways turn the page
		// (the picture follows them; 1.0.4.49 – before only fingers on a touch screen did);
		// the mouse moves a zoomed image
		const W = { acc: 0, timer: 0, lockUntil: 0, last: 0, rise: 0, turnAt: 0 };
		box.addEventListener('wheel', (e) => {
			if (!isPage()) {
				return;
			}
			if (e.ctrlKey && !zoomable()) {
				return;
			}
			if (smartTap(e)) {   // as a double click
				e.preventDefault();
				if (isImg()) {
					zoomTap(e.clientX, e.clientY);
				}
				return;
			}
			if (e.ctrlKey) {
				// a picture or a video (1.2.7.81, Jo: videos zoom too); not twice while a gesture is on
				e.preventDefault();
				if (!gz) {
					zoomAt(zoom.s * Math.exp(-e.deltaY / 100), e.clientX, e.clientY, false);
				}
				return;
			}
			if (zoom.s > 1.01) {
				e.preventDefault();   // zoomed: two fingers move the picture
				zoomSet(zoom.s, zoom.x - e.deltaX, zoom.y - e.deltaY, false);
				return;
			}
			if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !entryMany()) {
				return;   // a single picture: two fingers to the right go back to the list (js/swipe.js)
			}
			e.preventDefault();
			const now = Date.now();
			clearTimeout(W.timer);
			const ad = Math.abs(e.deltaX);
			// one swipe turns one page (1.1.1.8, Jo: the Magic Mouse turned several): the gesture shared
			// with the swipe back (js/swipe.js) – after a turn the rest of it, fingers and momentum,
			// does nothing until the wheel is quiet for a moment
			const g = window.FundusGesture ? window.FundusGesture(e) : null;
			if (g && g.vertical) {
				return;   // began as scrolling up or down
			}
			if ((g && g.spent) || now < W.lockUntil) {
				// the momentum only gets weaker – rising again several times in a row means a new swipe
				// has begun ("nicht immer", Jo 1.0.4.54); not in the first 600 ms after the turn
				W.rise = ad > W.last + 1 ? W.rise + 1 : 0;
				W.last = ad;
				if (W.rise < 4 || now - W.turnAt < 600) {
					W.lockUntil = now + 250;
					return;
				}
				if (g) {
					g.spent = false;
				}
				W.lockUntil = 0;
				W.rise = 0;
				W.acc = 0;
			}
			W.last = ad;
			W.acc -= e.deltaX * (e.deltaMode === 1 ? 16 : 1);
			const w = box.clientWidth;
			const x = Math.max(-w * 0.5, Math.min(w * 0.5, W.acc * 0.8));
			if (Math.abs(x) > Math.min(180, w * 0.22)) {   // a bit further than before 1.1.1.8 (120 px, 15 %)
				// far enough: turn the page now – before 1.0.4.52 only when the wheel went quiet, i.e.
				// after the whole momentum: a second or more with the picture pushed out (black)
				W.acc = 0;
				W.lockUntil = now + 250;
				W.turnAt = now;
				W.rise = 0;
				if (g) {
					g.spent = true;
				}
				entryGo(x < 0 ? 1 : -1);
				return;
			}
			zoom.img.style.transition = 'none';
			// (nothing moves in the dead zone of sideways strokes, js/swipe.js; where it turns the page stays as it was)
			zoom.img.style.transform = 'translate(' + Math.sign(x) * Math.max(0, Math.abs(x) - (window.FundusDead || 0) * 0.8) + 'px,0)';
			// fingers lifted short of it: back into place
			W.timer = setTimeout(() => {
				W.acc = 0;
				zoomSet(1, 0, 0, true);
			}, 150);
		}, { passive: false });
		box.addEventListener('dblclick', (e) => {
			// (not after a touch: the double tap was handled already)
			if (isImg() && !e.target.closest('.fa-imgnav') && Date.now() - (g.touchAt || 0) > 1000) {
				zoomTap(e.clientX, e.clientY);
			}
		});
		box.addEventListener('mousedown', (e) => {
			if (!isImg() || zoom.s <= 1.01 || e.button !== 0) {
				return;
			}
			e.preventDefault();
			const x0 = e.clientX;
			const y0 = e.clientY;
			const tx = zoom.x;
			const ty = zoom.y;
			const mv = (ev) => zoomSet(zoom.s, tx + ev.clientX - x0, ty + ev.clientY - y0, false);
			const up = () => {
				window.removeEventListener('mousemove', mv);
				window.removeEventListener('mouseup', up);
			};
			window.addEventListener('mousemove', mv);
			window.addEventListener('mouseup', up);
		});
		window.addEventListener('resize', () => {
			if (isImg()) {
				zoomSet(zoom.s, zoom.x, zoom.y, false);
			}
		});
	}

	/**
	 * Shows a file as a step of its own: from inside the viewer (a link in MiniMark, a folder
	 * overview) the current file goes on the back stack. Files the app cannot show open in Nextcloud.
	 */
	function showFile(h) {
		if (h.type === 'folder') {
			openWeb(D.root + '/index.php/apps/files/?dir=' + encodeURIComponent(h.path), h);   // inside the app (1.1.2.16)
			return;
		}
		const mode = openMode(h);
		if (!mode) {
			openInNextcloud(h);
			return;
		}
		viewerStepIn(() => openViewer(h, mode));
	}

	/** MiniMark asks to open a linked file (WebDAV address of this user). */
	async function openLinked(dav) {
		const base = D.dav + '/';
		if (typeof dav === 'string' && dav.startsWith(location.origin + '/')) {
			dav = dav.slice(location.origin.length);   // full address → path on this server
		}
		if (typeof dav !== 'string' || !dav.startsWith(base)) {
			return;
		}
		let path;
		try {
			path = '/' + dav.slice(base.length).split('/').map(decodeURIComponent).join('/');
		} catch (e) {
			return;
		}
		try {
			showFile(await api('/api/fileinfo?path=' + encodeURIComponent(path)));
		} catch (e) {
			toast(tr('The file was not found.'));
		}
	}

	/** True if MiniMark shows unsaved changes (same check as on the desktop page). */
	function viewerDirty() {
		try {
			const fr = $('fa-viewer-frame').querySelector('iframe');
			const d = fr && fr.contentDocument;
			return !!(d && (d.querySelector('#tabbar .dirty') || d.querySelector('#savestate .dirtydot')));
		} catch (e) {
			return false;
		}
	}

	/*
	 * MiniMark read / edit switch. MiniMark starts read-only (view=1) and reports {ready, edit};
	 * the button sends {edit: true|false}. Going back to reading saves first (MiniMark does that);
	 * if saving fails it stays in editing and shows the error itself. Older MiniMark versions
	 * report nothing, so the button stays hidden.
	 */
	function mmFrame() {
		return $('fa-viewer-frame').querySelector('iframe');
	}

	function mmEditUi(edit) {
		const b = $('fa-viewer-edit');
		clearTimeout(mmEditUi.wait);
		// while editing: an orange dot at the tick as long as the file has unsaved changes (as in MiniMark)
		clearInterval(mmEditUi.dirtyTimer);
		b.classList.toggle('fa-dirty', edit === true && viewerDirty());
		if (edit === true) {
			mmEditUi.dirtyTimer = setInterval(() => b.classList.toggle('fa-dirty', viewerDirty()), 500);
		}
		b.hidden = edit === null;
		b.disabled = false;
		if (edit === null) {
			mmEditToggle.pending = 0;
			clearTimeout(mmEditToggle.wait);
		}
		b.classList.toggle('fa-editing', edit === true);
		mmFindUi(edit === null ? null : undefined);   // the magnifier comes and goes with the switch
		const label = tr(edit ? 'Done' : 'Edit');
		b.setAttribute('aria-label', label);
		b.title = label;
	}

	/**
	 * Magnifier: opens / closes MiniMark's find bar (reading and editing); MiniMark reports {find} at
	 * every opening and closing (also by keys, ×, Esc), the magnifier shows it in gold while open.
	 * null: hidden (no MiniMark that can); undefined: only shown, state as it is.
	 */
	function mmFindUi(open) {
		const b = $('fa-viewer-find');
		b.hidden = open === null;
		if (open !== undefined) {
			b.classList.toggle('fa-active', open === true);
			b.setAttribute('aria-pressed', open === true ? 'true' : 'false');
		}
	}

	function mmFindToggle() {
		const fr = mmFrame();
		if (!fr || !fr.contentWindow) {
			return;
		}
		const find = !$('fa-viewer-find').classList.contains('fa-active');
		// with its quotes: MiniMark searches by the same rules (1.4.0.7); without a Fundus search the
		// last word looked for in the viewer (1.1.0.35)
		const text = find ? (String(f.q || '').trim() || findRecent()[0] || '') : '';
		// searched with Fundus: MiniMark puts its words into the empty field and searches (MiniMark 1.4.0.5)
		fr.contentWindow.postMessage({ mmFundus: find && text ? { find, text } : { find } }, location.origin);
		if (find) {
			fr.focus();   // the caret goes into MiniMark's search field (iPhone: the keyboard comes)
		}
	}

	function mmEditToggle() {
		const fr = mmFrame();
		const b = $('fa-viewer-edit');
		if (!fr || !fr.contentWindow || b.hidden) {
			return;
		}
		// switched at once (1.1.1.51), every tap sent to MiniMark in order; its answer to the last
		// one decides (it may refuse or still be saving); no answer within 20 s: back as it was
		const edit = !b.classList.contains('fa-editing');
		mmEditToggle.pending = (mmEditToggle.pending || 0) + 1;
		b.classList.toggle('fa-editing', edit);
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
		if (edit && $('fa-viewer-find').classList.contains('fa-active')) {
			// editing starts with the find bar closed, also when it was open for reading (1.2.5.2, Jo)
			fr.contentWindow.postMessage({ mmFundus: { find: false } }, location.origin);
		}
		fr.contentWindow.postMessage({ mmFundus: { edit } }, location.origin);
	}
	/*
	 * MiniMark's toolbar while editing (1.2.5.2, Jo: folded in, it was out again in the next note – the
	 * embedded MiniMark does not keep it): Fundus keeps the last state itself, folded in at first.
	 */
	const TB_KEY = 'fundus.mm.tbFolded';
	function mmToolbarKeep() {
		const fr = mmFrame();
		let d = null;
		try {
			d = fr && fr.contentDocument;
		} catch (e) {
			return;
		}
		if (!d || !d.body) {
			return;
		}
		let want = true;
		try {
			want = localStorage.getItem(TB_KEY) !== '0';
		} catch (e) {
			// no storage: folded in
		}
		const put = () => {
			const t = d.getElementById('tbToggle');
			if (t && d.body.classList.contains('tbcoll') !== want) {
				t.click();   // MiniMark's own button: its own way of folding
			}
		};
		// now and once MiniMark has set up its bars for editing
		put();
		setTimeout(put, 300);
		setTimeout(() => {
			put();
			if (d.fundusTbWatch) {
				return;
			}
			// from here on every change by the user is kept
			d.fundusTbWatch = new MutationObserver(() => {
				if (!$('fa-viewer-edit').classList.contains('fa-editing')) {
					return;   // reading: no toolbar to keep
				}
				try {
					localStorage.setItem(TB_KEY, d.body.classList.contains('tbcoll') ? '1' : '0');
				} catch (e) {
					// no storage
				}
			});
			d.fundusTbWatch.observe(d.body, { attributes: true, attributeFilter: ['class'] });
		}, 800);
	}
	/** MiniMark's answer: shown only when it answers the last tap (earlier answers are on the way). */
	function mmEditReported(edit) {
		mmEditToggle.sure = edit;
		if (edit) {
			viewer.ownEdit = true;   // saving here changes the file's etag: not "changed on the server"
		}
		if (mmEditToggle.pending > 0 && --mmEditToggle.pending > 0) {
			return;
		}
		clearTimeout(mmEditToggle.wait);
		mmEditUi(edit);
		if (edit) {
			mmToolbarKeep();
		}
	}


	window.addEventListener('message', (e) => {
		const fr = mmFrame();
		if (e.origin !== location.origin || !fr || e.source !== fr.contentWindow || !e.data || !e.data.mmFundus) {
			return;
		}
		const m = e.data.mmFundus;
		if (m.pos && mmPosWait.has(m.pos.id)) {
			const pos = Object.assign({}, m.pos);   // all MiniMark tells (i, off, y – and fy once it does)
			delete pos.id;
			mmPosWait.get(m.pos.id)(pos);
			return;
		}
		// a place to go back to (viewerStepBack): handed over at the new frame's first report – MiniMark
		// listens then; once more on "ready" in case the first report came too early (MiniMark 1.4.4.5)
		const fin = m.ready || typeof m.edit === 'boolean';
		if (viewer.mmPos && (fin || (!viewer.mmPosSent && (m.progress || m.build || m.finish)))) {
			fr.contentWindow.postMessage({ mmFundus: { setPos: viewer.mmPos } }, location.origin);
			viewer.mmPosSent = true;
			viewer.mmPosSeq = viewer.seq;
			if (fin) {
				viewer.mmPos = null;
			}
		}
		if (m.exportHtml && m.exportHtml.id && mmExports.has(m.exportHtml.id)) {
			mmExports.get(m.exportHtml.id)(m.exportHtml);
			return;
		}
		if (m.progress && viewer.clipTiming) {
			viewer.clipTiming.reports++;   // how many progress reports, and the size MiniMark knew
			viewer.clipTiming.total = Number(m.progress.total) || 0;
		}
		if (m.progress && viewer.mmBar) {
			viewer.mmBar.progress(m.progress.loaded, m.progress.total);
		}
		if (m.build && viewer.mmBar && viewer.mmBar.build) {
			viewer.mmBar.build(m.build.done, m.build.total);   // MiniMark builds a big document
		}
		if (m.finish && viewer.mmBar && viewer.mmBar.finish) {
			viewer.mmBar.finish();   // MiniMark's last steps after building
		}
		if ((m.ready || typeof m.edit === 'boolean') && viewer.mmBar) {
			viewer.mmBar.done();
			viewer.mmBar = null;
		}
		if (fin) {
			// the document is shown (1.2.3.20): an export waiting for it goes now – asked right after
			// opening, MiniMark gave an empty page (an empty printout, an empty PDF on the iPhone)
			viewer.mmReadySeq = viewer.seq;
			mmReadyWait.splice(0).forEach((go) => go());
			// its place from now on: asked after each scroll of the reader (keep, for width changes)
			keep.mm = null;
			try {
				if (!fr.fxKeepHooked) {
					fr.fxKeepHooked = true;
					fr.contentWindow.addEventListener('scroll', () => keepMmAsk(), { capture: true, passive: true });
				}
			} catch (err) {
				// another origin: no keeping
			}
			setTimeout(keepMmAsk, 1200);
		}
		if (m.ready && !$('fa-viewer').hidden && window.FundusMiniMark && window.FundusMiniMark.focusDoc) {
			// opened from a Fundus search: MiniMark's find bar open with the search word (as for PDFs)
			// back at a place (setPos): no jump to the first hit – the marks stay (MiniMark 1.4.4.5)
			if (!(viewer.mmPosSeq !== viewer.seq && f.q && viewer.marks.length && window.FundusMiniMark.autoFind(fr, f.q))) {
				window.FundusMiniMark.focusDoc(fr);   // arrow keys scroll the text at once
			}
		}
		if (m.ready && viewer.clipTiming && !viewer.clipTiming.ready) {
			const ct = viewer.clipTiming;
			ct.ready = performance.now();   // MiniMark shows the file
			// which MiniMark runs in the frame, and which version its offline helper has (active / waiting)
			try {
				const v = fr.contentDocument.getElementById('ver');
				ct.mm = v ? v.textContent.trim() : '';
			} catch (err) {
				ct.mm = '';
			}
			if (navigator.serviceWorker) {
				navigator.serviceWorker.getRegistration(new URL(D.minimark, location.href).href).then((r) => {
					const ver = (w) => (w && (w.scriptURL.match(/[?&]v=([^&]+)/) || [])[1]) || (w ? '?' : '–');
					ct.sw = r ? ver(r.active) + (r.waiting ? ' / ' + tr('waiting') + ' ' + ver(r.waiting) : '') + (r.installing ? ' / ' + tr('installing') + ' ' + ver(r.installing) : '') : tr('none');
				}).catch(() => {});
			}
			// how long reading the file took (and its size): the rest up to "shown" is MiniMark building the page
			try {
				const f = fr.contentWindow.performance.getEntriesByType('resource').filter((r) => r.name.indexOf('/remote.php/dav/') >= 0 && r.initiatorType === 'fetch');
				const last = f[f.length - 1];
				if (last) {
					ct.fileMs = last.responseEnd - last.startTime;
					ct.fileKb = (last.encodedBodySize || last.transferSize || 0) / 1024;
				}
			} catch (err) {
				// no times from the frame
			}
		}
		if (typeof m.find === 'boolean') {
			mmFindUi(m.find);
			if (window.FundusMiniMark && window.FundusMiniMark.findReported) {
				window.FundusMiniMark.findReported(fr, m.find);
			}
		}
		if (typeof m.edit === 'boolean') {
			mmEditReported(m.edit);
			if (m.edit === false && !$('fa-viewer-gone').classList.contains('fa-viewer-changed')) {
				$('fa-viewer-gone').hidden = true;   // saved (the file exists again) – not the note "changed on the server"
			}
		}
		if (typeof m.open === 'string') {
			openLinked(m.open);   // a link to another file (MiniMark with link support)
		}
	});

	function closeViewerNow() {
		readOutFlush(-1);   // the mail read just now leaves the list of unread mails
		clearTimeout(learnT);   // closed within the 3 seconds: not counted
		clearTimeout(primeT);   // nothing shown: the laid-out printout goes
		if (shareUi && shareUi.prime) {
			shareUi.prime(null);
		}
		clearTimeout(headFade.t);
		document.querySelector('.fa-viewer-head').classList.remove('fa-head-faded');
		const wasPlayer = viewer.mode === 'audio' ? viewer.hit : null;   // the song shown in the player
		volClose();
		const gone = $('fa-viewer').classList.contains('fa-viewer-leaving');   // already out of sight (Office)
		viewerLeave();   // music plays on in the background (1.1.0.75); the rest lets go
		mmEditUi(null);
		exifToggle(false, true);
		if (props) {
			props.show(null);
		}
		// closed on purpose in two columns: the right side stays empty, also after the next start. In one
		// column, closing only goes back to the list – the entry stays marked there and opens again on the
		// right when the device turns across (1.1.2.68, Jo)
		sizeLog('close' + (viewer.byUser ? ' by hand' : '') + (isSplit() ? ' (2)' : ' (1)'));
		if (viewer.byUser && isSplit()) {
			splitRemember(null);
		}
		viewer.byUser = false;
		viewer.hit = null;
		zoom.img = null;
		viewer.prev = [];
		viewer.seq++;
		histSync();   // the open file's entries go from the browser's history (1.2.4.29)
		histGrown();
		setTimeout(refreshIfPending, 0);   // a change while the viewer was open
		findReset();
		// What can wait until the view has slid out (1.0.4.43): hiding it, emptying it
		const finish = () => {
			$('fa-viewer').hidden = true;
			$('fa-viewer').getAnimations().forEach((x) => x.cancel());   // a fade (two columns) ends with it
			$('fa-viewer').classList.remove('fa-viewer-leaving');
			viewerPin();
			miniDraw();
			if (wasPlayer) {
				// the list's mark on the song playing now (1.1.1.58) – after the browser has put the page
				// where it stood for this step of the history (it does so after Back: the list stood at the
				// top again, 1.1.1.59)
				markPlayingSoon(music.h || wasPlayer);
			}
			if (swipeBack) {
				swipeBack.active(false);
			}
			$('fa-viewer-frame').textContent = '';   // also stops a playing video
			imgCache.forEach((im) => {
				if (im.pause) {
					im.pause();
				}
				// a picture or video still coming stops loading (1.2.4.8: "Cancel" in the card)
				if (!(im.complete && im.naturalWidth) && !(im.readyState >= 3)) {
					im.removeAttribute('src');
					if (im.load) {
						im.load();
					}
				}
			});
			imgCache.clear();   // the pictures (and videos) loaded ahead
			closePdf();
			// Should anything have widened or zoomed the page, snap back to the screen width.
			window.scrollTo(0, 0);   // the page itself never scrolls (1.2.4.34)
			document.documentElement.scrollLeft = 0;
			document.body.scrollLeft = 0;
		};
		if (isSplit()) {
			// two columns: the right side empties at once, the list comes back if it was put aside
			if (swipeBack) {
				swipeBack.cancel();
			}
			split.max = false;
			splitLayout();
			splitRemember(null);
			// it fades out (1.1.2.47, Jo: every change soft); a file opened meanwhile ends it at once
			if (!$('fa-viewer').hidden && !gone && Element.prototype.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
				viewer.leaving = finish;
				const a = $('fa-viewer').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
				a.onfinish = () => {
					if (viewer.leaving === finish) {
						viewer.leaving = null;
						finish();
					}
				};
				return;
			}
			finish();
			return;
		}
		if (swipeBack && !$('fa-viewer').hidden && !gone) {
			viewer.leaving = finish;
			swipeBack.leave(() => {
				if (viewer.leaving === finish) {
					viewer.leaving = null;
					finish();
				}
			});
		} else {
			finish();
		}
	}

	/**
	 * Something changed on the server: if it was the open file being deleted (elsewhere – Files
	 * app, another device), the viewer closes and says so. With unsaved changes in MiniMark it
	 * stays open with a notice instead (saving there creates the file anew).
	 */
	/*
	 * An open file changed on the server (1.1.2.45, Jo): a note over the viewer offers to load it anew.
	 * Measured by the file's etag – taken when it is opened, compared at every look for changes. Not for
	 * what saves by itself (Office) or plays (music), nor for mails; not while it is edited here: own
	 * saves change the etag too (the note would answer one's own saving), so after editing the etag
	 * is only taken anew.
	 */
	const CHANGE_WATCH = ['pdf', 'image', 'video', 'md', 'text'];
	function viewerChangedCheck(h, r) {
		if (!r || !r.etag || !CHANGE_WATCH.includes(viewer.mode)) {
			return;
		}
		if (!viewer.etag) {
			viewer.etag = r.etag;
			return;
		}
		if (r.etag === viewer.etag) {
			return;
		}
		const editing = $('fa-viewer-edit').classList.contains('fa-editing') || viewerDirty();
		if (viewer.ownEdit || editing) {
			if (!editing) {
				viewer.etag = r.etag;   // the own saving: the new state is the known one
				viewer.ownEdit = false;
			}
			return;
		}
		viewer.etag = r.etag;
		h.mtime = r.mtime || h.mtime;
		const g = $('fa-viewer-gone');
		g.textContent = '';
		g.classList.add('fa-viewer-changed');
		const t = document.createElement('span');
		t.textContent = tr('This file was changed on the server.');
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'fa-viewer-reload';
		b.textContent = tr('Load anew');
		b.addEventListener('click', (e) => {
			e.stopPropagation();
			g.hidden = true;
			viewerReload();
		});
		g.append(t, b);
		g.hidden = false;
	}
	/*
	 * Soft changes of size (1.1.2.52, Jo: every change soft – one door). softHeight: change() makes an
	 * element taller or shorter (more rows), it glides from the height before to the height after.
	 * softShow: an element comes or goes – it unfolds from nothing and fades in, or folds away and
	 * fades out, the list below moving along. Less motion wanted: at once.
	 */
	const softOk = () => !!Element.prototype.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
	function softHeight(el, change) {
		if (!el || el.hidden || !softOk()) {
			change();
			return;
		}
		const from = el.offsetHeight;
		change();
		const to = el.offsetHeight;
		if (Math.abs(to - from) < 2) {
			return;
		}
		el.style.overflow = 'hidden';
		const a = el.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 260, easing: 'cubic-bezier(.25, .8, .3, 1)' });
		a.onfinish = a.oncancel = () => { el.style.overflow = ''; };
	}
	function softShow(el, show) {
		if (!el) {
			return;
		}
		if (el.fxFolding === false) {
			if (show && el.fxFold) {
				el.fxFold.cancel();   // folding away, and needed again: it simply stays
			}
			return;
		}
		if (el.hidden === !show) {
			return;
		}
		if (el.fxFold) {
			el.fxFold.cancel();
		}
		if (!softOk()) {
			el.hidden = !show;
			return;
		}
		el.hidden = false;
		const cs = getComputedStyle(el);
		const full = { height: el.offsetHeight + 'px', marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 };
		const none = { height: '0px', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
		Object.assign(full, { paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom });
		el.style.overflow = 'hidden';
		el.fxFolding = show ? null : false;
		const a = el.fxFold = el.animate(show ? [none, full] : [full, none], { duration: 280, easing: 'cubic-bezier(.25, .8, .3, 1)' });
		const end = () => {
			el.style.overflow = '';
			el.fxFold = null;
			el.fxFolding = null;
		};
		a.onfinish = () => {
			if (!show) {
				el.hidden = true;
			}
			end();
		};
		a.oncancel = end;
	}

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
	/*
	 * ===== THE RULES OF THE SELECTION (1.3.5.13, Jo) – read before changing anything here =====
	 * Test for each: tests/ui/select.js; the server's side: BulkService (tests/nc_bulk.php), MailService::trashMany (tests/server/bulk_mail.php).
	 *  1. The ways in: a long press on a card (finger, pen, and since 1.3.5.16 the mouse), a right click, the box with a tick in the
	 *     card's pill under the mouse (FundusCardActs, first of its buttons; every card has that pill, also one that cannot be
	 *     deleted); cmd, ctrl or shift and a click. The card is chosen, the bar comes with "File", "Properties", "Favorite", "Delete". So everything one can do
	 *     with cards is reached in one and the same way, for one as for many: choose, then the bar. Therefore no other way to the
	 *     properties in the list – no "…" under the mouse, no long press that opens them. In the viewer its button in the head stays,
	 *     for the document shown.
	 *     Tried and dropped the same day (Jo): a button "Select" in the line above the list (in the filing on an iPhone it left only an
	 *     "N" of "Nebenkosten"), a floating button at the lower left opposite the "+".
	 *  2. While selecting, a tap anywhere on a card chooses it or not and never opens it: no swipe, no star, no label, no long press on
	 *     it. A finger or the mouse drawn over the circles chooses all it passes; shift and a click chooses up to there. None
	 *     chosen is a state like any other: rule 14.
	 *  3. Only what is in the list on screen is chosen (1.3.5.16, Jo). An entry that leaves the list – filed, deleted, another search,
	 *     filter or place in the filing – is dropped from the selection at that moment (pickKeep, pickLeave). It had been the other way
	 *     round in 1.3.5.13, to collect out of several searches: entries filed out of the inbox stayed chosen unseen, and "Delete"
	 *     for the next ones would have taken them along. The number alone does not warn anybody. Do not bring that back.
	 *     Not in the list and not loaded are two things: rows come and go in a long list (its sliding window), so the server says
	 *     which of those not loaded are still in it (POST /api/search/holds). Until it has answered, the bar waits; no answer: dropped.
	 *     The list itself is refreshed and loaded on as ever while selecting; that it never moves then: rule 10 of the list (03-search.js).
	 *  4. "All" means the whole list, also what is not loaded – fetched by the cursor, never counted. More than MAX: refused in
	 *     words, not a part of it chosen without saying so.
	 *  5. The list does not move when the selection begins or ends: the line above it keeps its height, the rows their place.
	 *  6. Deleting: one question for all, with what it is and how many files are in the folders. Gone from the list at once, then
	 *     UNDO_MS to take it back; only after that anything is deleted. Leaving Fundus meanwhile: deleted, as it was confirmed.
	 *  7. What could not be deleted comes back, chosen, with the reason.
	 *  8. One request for many (POST /api/delete, /api/pin/many) – never one per entry.
	 *  9. Locking the private area drops all that is chosen (privacyShut, pickNone); what was confirmed before goes first (pickFlush).
	 * 10. The circles are there only while selecting. Up to 1.3.5.15 the card under the mouse showed one before that, at its left edge
	 *     over the picture; Jo found it ugly (28.12.) and wanted it in the pill, where a card's other buttons are.
	 * 11. One card: "Properties" is the dialog of that entry, as in the viewer; with it closed the card is still chosen (rule 14). Several, or a
	 *     folder: the dialog for many (FundusPropsMany, js/props/02-many.js).
	 * 12. "Done" stands first in the bar, filled with the accent colour (1.3.5.21, Jo, his choice A of three). Up to 1.3.5.20 it was a
	 *     word at the upper right between "4 selected" and the page arrows, and he did not notice it. Not chosen: an outlined "✕ Clear"
	 *     at the same place, a filled pill at the top.
	 * 13. All of the list: a circle like those on the cards, above them, with the number of entries (1.3.5.22, Jo, his choice A of three, in place of
	 *     the word "All"). A dash: some are chosen, a tap takes all; filled with the tick: all are, a tap drops them all; empty: none is. Jo wants to look
	 *     at the dash first; without it the circle would be empty for "some", too (.fa-some). Not chosen: a double tick (says "read" elsewhere), a list with ticks.
	 * 14. ONLY "Done" and Esc end the selection (1.3.5.23; Esc again since 1.3.6.34, Jo, on a computer – last of all, when nothing else lies on top: keyEsc()). Up to 1.3.5.22 it was over as soon as nothing was chosen any more: with the last card
	 *     tapped again, all dropped by the circle above, all of them filed, deleted or not in the next list; also after Esc, "Properties"
	 *     of one card and collecting mails. So nobody could drop all and begin anew: the circles were gone. Now they stay, with "0 selected"
	 *     and the bar's other buttons off. Whoever adds a way to do something with the chosen cards: never call pickEnd() after it –
	 *     its only callers are the button and the key. To drop what is chosen: pickNone(), pickLeave().
	 */
	const PICK_MAX = 2000;
	const UNDO_MS = 8000;
	const pick = { on: false, map: new Map(), last: '', all: '', load: 0, drawn: false, before: null, ask: 0, wait: false };
	const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

	function pickStart() {
		if (pick.on || !D.uid) {
			return;
		}
		const ul = $('fa-results');
		const a = winAnchor(ul);
		$('fa-chips').style.minHeight = $('fa-chips').offsetHeight + 'px';   // rule 5
		pick.on = true;
		document.body.classList.add('fa-picking');
		renderChips();
		pickPaint();
		winKeep(a);
	}
	/** Only for the button "Done" and Esc (rule 14). */
	function pickEnd() {
		if (!pick.on) {
			return;
		}
		const a = winAnchor($('fa-results'));
		pick.on = false;
		pickNone();
		document.body.classList.remove('fa-picking');
		$('fa-chips').style.minHeight = '';
		renderChips();
		pickPaint();
		winKeep(a);
	}
	/** None chosen any more, the selection goes on (rule 14). */
	function pickNone() {
		pick.load++;
		pick.map.clear();
		if (pick.before) {
			pick.before.clear();   // a finger is drawn over the circles just now: it must not bring them back
		}
		pick.last = '';
		pick.all = '';
		pick.ask++;
		pick.wait = false;
		pickPaint();
	}
	function pickSet(h, on) {
		if (on) {
			pick.map.set(entryKey(h), h);
		} else {
			pick.map.delete(entryKey(h));
			pick.all = '';
		}
	}
	/** Entries no longer in the list (rule 3). */
	function pickLeave(gone) {
		if (!pick.on || !gone.some((h) => pick.map.has(entryKey(h)) || (pick.before && pick.before.has(entryKey(h))))) {
			return;   // (deleting many comes here once for each of them: no work for those not chosen)
		}
		gone.forEach((h) => {
			pickSet(h, false);
			if (pick.before) {
				pick.before.delete(entryKey(h));   // a finger is drawn over the circles just now
			}
		});
		pickPaint();
	}
	/** A new answer for the list, or another list: what is not in it is dropped (rule 3). */
	async function pickKeep() {
		if (!pick.on) {
			return;
		}
		const mine = ++pick.ask;
		const here = new Set(st.hitList.map(entryKey));
		const away = [...pick.map.values()].filter((h) => !here.has(entryKey(h)));
		const all = st.end[1] && st.end[-1];   // the whole list is loaded
		pick.wait = away.length > 0 && !all;
		if (!pick.wait) {
			pickLeave(away);
			pickPaint();   // the bar may have waited until now
			return;
		}
		pickPaint();
		let yes = new Set();
		try {
			yes = new Set((await apiPost('/api/search/holds', { list: st.lastQs, keys: away.map(entryKey) })).in);
		} catch (e) {
			// no answer: rather too few chosen than one unseen
		}
		if (mine !== pick.ask) {
			return;   // the selection is over, or another list meanwhile: asked anew
		}
		pick.wait = false;
		const now = new Set(st.hitList.map(entryKey));   // loaded by scrolling meanwhile
		pickLeave(away.filter((h) => !yes.has(entryKey(h)) && !now.has(entryKey(h))));
		pickPaint();
	}
	/** Rows of the list between two entries, both with it; the first one not loaded any more: from the list's upper edge. */
	function pickBetween(from, to) {
		const l = st.hitList;
		const a = Math.max(0, l.findIndex((x) => entryKey(x) === from));
		const b = l.findIndex((x) => entryKey(x) === to);
		return b < 0 ? [] : l.slice(Math.min(a, b), Math.max(a, b) + 1);
	}
	/** A tap or click on a card (e: null for the Enter key). True: it was for the selection. */
	function pickTap(h, e) {
		const more = !!e && (e.metaKey || e.ctrlKey);
		const range = !!e && e.shiftKey;
		if (!D.uid || (!pick.on && !more && !range)) {
			return false;
		}
		if (!pick.on) {
			pickStart();
			const l = range ? entryLast() : null;   // from the card opened last
			pick.last = l ? entryKey(l) : '';
		}
		if (range && pick.last) {
			pickBetween(pick.last, entryKey(h)).forEach((x) => pickSet(x, true));
		} else {
			pickSet(h, !pick.map.has(entryKey(h)));
		}
		pick.last = entryKey(h);
		pickPaint();
		return true;
	}
	/** A long press or a right click on a card (rule 1); while selecting: as a tap. */
	function pickHold(h) {
		pickStart();
		pickTap(h, null);
	}
	/** The circle of a card: a tap chooses, drawn over several it chooses all of them (rule 2). A copy of one, without listeners of
	 *  its own – pickSetup() hears them for the whole list: rows are made while scrolling, there every bit of work shows. */
	let circle = null;
	function pickCircle() {
		if (!circle) {
			circle = document.createElement('span');
			circle.className = 'fa-pick-c';
			circle.innerHTML = CHECK;
		}
		return circle.cloneNode(true);
	}
	function pickDraw(c, h, e0) {
		const start = entryKey(h);
		const on = !pick.map.has(start);
		const before = pick.before = new Map(pick.map);
		let y = e0.clientY;
		let raf = 0;
		pickDraw.moved = false;
		const at = () => {
			const li = [...$('fa-results').children].filter((x) => x.fxHit).find((x, i, all) => y < x.getBoundingClientRect().bottom || i === all.length - 1);
			if (!li) {
				return;
			}
			pick.map = new Map(before);
			pickBetween(start, entryKey(li.fxHit)).forEach((x) => pickSet(x, on));
			pick.last = entryKey(li.fxHit);
			pickPaint();
		};
		// held near the edge: the list goes on under the finger
		const glide = () => {
			const up = window.FundusRows.top() + 40 - y;
			const down = y - (window.FundusRows.bottom() - 40);
			if (up > 0 || down > 0) {
				listBy(up > 0 ? -Math.min(14, up / 3) : Math.min(14, down / 3));
				at();
			}
			raf = requestAnimationFrame(glide);
		};
		const move = (e) => {
			if (e.pointerId !== e0.pointerId) {
				return;
			}
			y = e.clientY;
			if (!pickDraw.moved && Math.abs(y - e0.clientY) < 8) {
				return;
			}
			if (!pickDraw.moved) {
				pickDraw.moved = true;
				raf = requestAnimationFrame(glide);
			}
			at();
		};
		const end = (e) => {
			if (e.pointerId !== e0.pointerId) {
				return;
			}
			cancelAnimationFrame(raf);
			pick.before = null;
			winMove.touch = false;   // the touch began at a row that may be out of the page by now: then nobody else hears it end
			window.removeEventListener('pointermove', move);
			['pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, end));
			setTimeout(() => {
				pickDraw.moved = false;   // the click of this very drag has come by now, or none does
			}, 60);
		};
		try {
			c.setPointerCapture(e0.pointerId);
		} catch (e) {
			// the pointer is up again already
		}
		// on the window, not on the circle (1.3.5.20): drawn far enough, its row is emptied (FundusList, park) – the circle heard no
		// pointerup any more and the list went on gliding with nobody touching it
		window.addEventListener('pointermove', move);
		['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, end));
	}
	/** Is the whole list chosen – by the circle above it, or one by one? */
	function pickFull() {
		return pick.map.size > 0 && ((!!pick.all && pick.all === lastKey()) || (st.shownKey === lastKey() && !st.more && !st.partOf && pick.map.size >= st.total));   // (only entries of this list are ever chosen: rule 3)
	}
	/** The circle for all with the number, "4 selected" in place of the line above the list. True: drawn. */
	function pickHead(box) {
		if (!pick.on) {
			return false;
		}
		let r = box.querySelector(':scope > .fa-pickhead');
		if (!r) {
			box.textContent = '';
			box.classList.remove('fa-chips-closed');
			r = document.createElement('div');
			r.className = 'fa-pickhead';
			const b = (cls, run) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = cls;
				x.addEventListener('click', run);
				return x;
			};
			const n = document.createElement('span');
			n.setAttribute('aria-live', 'polite');
			r.append(b('fa-pickall', pickAll), n);
			box.appendChild(r);
		}
		const [all, n] = r.children;
		const full = pickFull();
		if (!all.firstChild) {   // rule 13
			all.innerHTML = '<span class="fa-pickall-c" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path class="fa-some" d="M6 12h12"/><path class="fa-full" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span></span>';
		}
		all.classList.toggle('fa-pickall-full', full);
		all.classList.toggle('fa-pickall-none', !pick.map.size);
		all.lastChild.textContent = pick.busy ? tr('Loading …') : totalText();
		const label = full ? tr('Clear the selection') : tr('Select all {n}', { n: totalText() });
		if (all.getAttribute('aria-label') !== label) {
			all.setAttribute('aria-label', label);
			all.title = label;
		}
		all.setAttribute('aria-pressed', full ? 'true' : pick.map.size ? 'mixed' : 'false');
		n.textContent = tr('{n} selected', { n: fmtN(pick.map.size) });
		return true;
	}
	/** Everything that shows the selection, as it is now. */
	function pickPaint() {
		if (!pick.on && !pick.drawn) {
			return;   // called with every bite of the list (rule 8 there): nothing chosen, no work
		}
		pick.drawn = pick.on;
		[...$('fa-results').children].forEach((li) => {
			const b = li.fxHit ? li.querySelector('.fa-hit') : null;
			if (!b) {
				return;
			}
			const on = pick.on && pick.map.has(entryKey(li.fxHit));
			li.classList.toggle('fa-picked', on);
			if (pick.on) {
				b.setAttribute('aria-pressed', on ? 'true' : 'false');
			} else {
				b.removeAttribute('aria-pressed');
			}
		});
		pickHead($('fa-chips'));
		const bar = $('fa-pickbar');
		bar.hidden = !pick.on;
		if (!pick.on) {
			return;
		}
		if (!bar.children.length) {
			const add = (cls, svg, run, always) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = cls;
				x.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg><span></span>';
				x.addEventListener('click', () => (always || (pick.map.size > 0 && !pick.wait && st.shownKey === lastKey())) && run());   // another list on its way: rule 3
				bar.appendChild(x);
			};
			// first and filled (rule 12); always there, also while the others wait for the server
			add('fa-pickdone', '<path d="M5 12.5l4.5 4.5L19 7.5"/>', pickEnd, true);
			bar.lastChild.lastChild.textContent = tr('Done');
			add('fa-pick-file', '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13l2.5 2.5 2.5-2.5"/>', () => pickProps(true));
			bar.lastChild.lastChild.textContent = tr('File away');
			// chosen among what is filed: back (1.3.6.8)
			add('fa-pick-inbox', '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13l2.500-7h11L20 13v5a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18z"/>', pickInbox);
			bar.lastChild.lastChild.textContent = tr('Into the inbox');
			add('fa-pick-props', '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>', () => pickProps(false));
			bar.lastChild.lastChild.textContent = tr('Properties');
			// mails among the chosen: as clips (1.3.5.17, js/collect 09-mail-clip.js)
			add('fa-pick-mail', '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9z"/><path d="M13 3v7h7M9 15.5h6M12 12.5v6"/>', () => mailCollect([...pick.map.values()].filter((h) => h.mail)));
			bar.lastChild.lastChild.textContent = tr('Collect');
			add('fa-pick-fav', '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', pickFav);
			add('fa-pick-del', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>', () => pickDelete([...pick.map.values()]));
			bar.lastChild.lastChild.textContent = tr('Delete');
		}
		const anyMail = !!collect && [...pick.map.values()].some((h) => h.mail);
		bar.querySelector('.fa-pick-mail').hidden = !anyMail;
		const filed = [...pick.map.values()].some((h) => h.fileId > 0 && (h.places || []).some((x) => x.id > -2147483648 /* not the private binder */));
		bar.querySelector('.fa-pick-inbox').hidden = !filed;
		bar.querySelector('.fa-pick-file').hidden = !window.FundusFiling.on();
		bar.classList.toggle('fa-pick-five', anyMail || filed);
		bar.classList.toggle('fa-pick-six', filed);
		bar.classList.toggle('fa-pick-wait', pick.wait);
		[...bar.children].forEach((x) => { x.disabled = !pick.map.size && !x.classList.contains('fa-pickdone'); });   // rule 14
		const fav = bar.querySelector('.fa-pick-fav');
		const full = pick.map.size > 0 && pickFavIds().every((id) => window.FundusFav.isOn(id));
		fav.classList.toggle('fa-pick-isfav', full);
		fav.lastChild.textContent = tr(full ? 'No favorite' : 'Favorite');
		[...bar.children].filter((x) => x.fxTip !== x.textContent).forEach((x) => { x.title = x.fxTip = x.textContent; });   // in a very narrow list only the signs show
	}
	/** "Properties" or "File" (rule 11). */
	function pickProps(file) {
		const list = [...pick.map.values()];
		// papers one by one: filing by example. Folders, albums and pictures have nothing to compare: the dialog as before
		if (file && window.FundusPlace && list.length <= 300 && list.every((h) => h.fileId > 0 && h.type !== 'folder' && h.type !== 'album' && !/^(image|video|audio)\//.test(h.mime || ''))) {
			placeOpen(list);
			return;
		}
		const one = list.length === 1 && list[0].fileId > 0 && list[0].type !== 'folder' && list[0].type !== 'album' ? list[0] : null;
		if (one && !file && window.FundusPropsOpen) {
			window.FundusPropsOpen(one);
			return;
		}
		window.FundusPropsMany({
			tr, file, yesClass: 'fa-primary', n: list.length,
			ids: list.flatMap((h) => (h.type === 'folder' ? [] : h.type === 'album' && h.album ? h.album.ids || [] : [h.fileId])),
			folders: list.filter((h) => h.type === 'folder').map((h) => h.path),
			request: (m, path, data) => (m === 'GET' ? api(path) : apiPost(path, data)),
			done: (r) => {
				if (r.failed) {
					toast((r.failed === 1 ? tr('1 entry was not changed.') : tr('{n} entries were not changed.', { n: fmtN(r.failed) })) + '\n' + r.why, 8000);
				} else {
					toast('✓ ' + (r.filed && r.filed.move ? movedText({ n: r.n, name: list[0].title || list[0].name || '', path: r.filed.path }) : r.n === 1 ? tr('1 entry changed') : tr('{n} entries changed', { n: fmtN(r.n) })), 5000);
				}
				st.sig = '';
				search(false, true).then(() => {
					// the server works the filing out in the background: until then the list comes without the new place
					const dirs = list.filter((h) => h.type === 'folder').map((h) => h.path + '/');
					(r.filed ? st.hitList : []).filter((h) => h.type !== 'folder' && (list.some((x) => entryIs(x, h)) || dirs.some((d) => String(h.path).startsWith(d)))).forEach((h) => {
						h.places = (r.filed.move ? [] : h.places || []).filter((p) => p.id !== r.filed.id).concat([{ id: r.filed.id, path: r.filed.path }]);
						h.binders = 1;
						window.FundusDocType.changed(h);
					});
				});
				if (viewer.hit && !$('fa-viewer').hidden && list.some((h) => sameHit(h, viewer.hit)) && r.change.private === undefined) {
					checkViewerGone();   // its title and marks as they are now
				}
			},
		});
	}
	// ------------------------------------------------------------------ filing by example (js/props 03-place.js)
	const placeAsk = (m, path, data) => (m === 'GET' ? api(path) : apiPost(path, data));
	/** The panel for these entries: from a selection of cards and from a right click in the document – one door. */
	function placeOpen(list, word, at) {
		const h = list[0];
		if (/^(image|video)\//.test(h.mime || '') && window.FundusPropsMany && list.length === 1) {
			window.FundusPropsMany({ tr, file: true, yesClass: 'fa-primary', n: 1, ids: [h.fileId], folders: [], request: placeAsk, done: (r) => toast(r.failed ? r.why : '✓ ' + tr('1 entry changed')) });
			return;   // a photo has no words to compare
		}
		const inViewer = () => !!viewer.hit && !$('fa-viewer').hidden;
		const reading = inViewer() && sameHit(viewer.hit, h);
		const order = st.hitList.slice();   // the list as it was: those filed leave it
		const from = order.findIndex((x) => entryIs(x, h));
		window.FundusPlace.open({
			tr, request: placeAsk, yesClass: 'fa-primary', word, at,
			doc: { id: h.fileId, name: h.title || h.name },
			more: list.slice(1).map((x) => x.fileId),
			places: list.length === 1 ? (h.places || []).filter((x) => x.path) : [],
			anchor: () => (inViewer() ? $('fa-viewer') : null),
			next: (r) => {
				// also without the document open: filing starts at the cards (1.3.6.25), on a phone the list covers it
				if (list.length > 1 || from < 0) {
					return null;
				}
				const gone = new Set(r.docs.map((d) => d.id));
				const nx = order.slice(from + 1).concat(order.slice(0, from)).find((x) => x.fileId > 0 && x.type !== 'folder' && x.type !== 'album' && !gone.has(x.fileId) && !isDeleted(x) && ((h.places || []).length > 0 || !(x.places || []).length)
					&& !/^(image|video|audio)\//.test(x.mime || ''));
				return nx ? (up) => {
					window.FundusPlace.close();
					if (pick.on) {   // the chosen card is the one being filed
						pick.map.clear();
						pickSet(nx, true);
						pickPaint();
					}
					if (reading) {
						openHit(nx);
					}
					placeOpen([nx], '', up);
				} : null;
			},
			query: f.q,
			words: f.q === '' ? [] : [...f.q.matchAll(/"([^"]+)"/g)].map((m) => m[1]).concat(st.words || []),
			changed: filingAnew,
		});
	}
	function placeStacks() {
		window.FundusPlace.stacks({ tr, request: placeAsk, yesClass: 'fa-primary', node: 0, closed: () => { st.sig = ''; search(false, true); } });
	}
	// ------------------------------------------------------------------ back into the inbox (1.3.6.8; the server's rules: lib/Service/BinderBack.php)
	const filingPost = (o) => apiPost('/api/binders/alike', o);
	function filingAnew(info) {
		window.FundusFiling.changed(info);
	}
	/** What was moved where, in a sentence. */
	function movedText(i) {
		return i.text || (i.n > 1 ? tr('{n} documents moved to “{path}”', { n: fmtN(i.n), path: i.path }) : tr('“{name}” moved to “{path}”', { name: i.name.length > 60 ? i.name.slice(0, 58) + '…' : i.name, path: i.path }));
	}
	/*
	 * MOVED (1.3.6.20, Jo: "a toast that says it was moved, and the list built anew, so that the file leaves it"). One place for every way there is –
	 * the panel, the properties, several at once, the menus of the filing: whoever changes where papers lie calls FundusFiling.changed(), with what was
	 * moved. The list is asked for anew each time; an entry that lies elsewhere now is not in it any more.
	 */
	if (window.FundusFiling) {
		let soon = 0;
		window.FundusFiling.onChange((info) => {
			seenForget();
			if (!(info && info.away)) {
				changes.f = null;   // changed here: the mark the next answer brings is the new one, not news
			}
			clearTimeout(soon);
			soon = setTimeout(() => {
				st.sig = '';
				search(false, true);
			}, info && info.away ? 400 : 30);
			if (info && !info.away) {
				toast('✓ ' + movedText(info), 5000);
			}
		});
	}
	/** Said, with "Undo" for a while: it brings everything back, deleted binders too. */
	function filingDone(text, token) {
		filingAnew();
		toast(text, 20000, { label: tr('Undo'), run: async () => {
			try {
				await filingPost({ op: 'undo', token });
				toast(tr('Everything is back at its place.'));
			} catch (e) {
				toast(e.message, 6000);
			}
			filingAnew();
		} });
	}
	/**
	 * Held or right-clicked: a binder or tab of the filing. Renaming – for a tab that made itself only where it is a name (a doctor, a sender) – and its
	 * properties. Emptying and deleting stood here until 1.3.6.52; Jo took them out: deleting is the × of the properties, emptying is choosing all and
	 * "Back into the inbox".
	 */
	function filingMenu(node, x, y) {
		const items = node.id > 0 ? [[tr('Rename …'), () => filingRename(node)]] : node.named ? [[tr('Rename or put together …'), () => filingTogether(node)]] : [];
		items.push([tr('Properties …'), () => filingProps(node)]);
		window.FundusPlace.menu(x, y, items, document.body);
	}
	/*
	 * THE PROPERTIES OF A BINDER (1.3.6.53, Jo: "mirror the folders of the settings into the app"): the tree with its rules in the viewer, at the one
	 * right-clicked. One page for the whole time the app is open (js/binders 02-own.js): what is unfolded stays, and it is there at once.
	 *  - Like the help it is a step of its own over an open document: Back returns to that.
	 *  - Right-clicking another binder while it is open moves it there.
	 *  - Locking the private area lets it go (privacyShut()): it may name private folders.
	 */
	const fprops = { page: null, hit: null, id: 0 };
	function filingProps(node) {
		if (!fprops.page) {
			window.FundusFolder.from(foldersPick);
			fprops.page = window.FundusFilingPage({
				t: tr, request: placeAsk, fileUrl: D.api + '/api/binders/export',
				msg: { set textContent(s) { if (s) { toast(s, 6000); } } },   // what went wrong, and what became of a file: nothing is said to be saved here (Jo, 1.3.6.48)
				show: filingDocs,
				deleted: (r) => filingDone(tr('“{name}” deleted', { name: r.name }) + (r.n ? ' · ' + tr('{n} into the inbox', { n: fmtN(r.n) }) : ''), r.token),
				onDraw: (i) => {
					const n = i.nodes.find((x) => x.id === fprops.id);
					if (fprops.hit) {
						fprops.hit.priv = (i.privateFolders || []).length > 0;
						if (n) {
							fprops.hit.sub = tr('Filing') + ' › ' + n.path;   // renamed or moved meanwhile
							if (viewer.hit === fprops.hit) {
								viewerSub(viewer.hit);
							}
						}
					}
				},
			});
		}
		const page = fprops.page;
		fprops.id = node.id;
		const open = viewer.mode === 'filing' && !$('fa-viewer').hidden && !viewer.leaving;
		const way = tr('Filing') + ' › ' + (st.abl ? st.abl.pathOf(node) : node.name);
		const at = () => page.at(node.id).catch((e) => toast(e.message, 6000));
		if (open) {
			viewer.hit.sub = way;
			viewerSub(viewer.hit);
			at();
			return;
		}
		viewerStepIn(() => {   // may ask first (unsaved text)
			fprops.hit = { type: 'filing', fileId: 0, path: '', name: tr('Properties'), title: tr('Properties'), sub: way, page, priv: !!(fprops.hit && fprops.hit.priv) };
			openViewer(fprops.hit, 'filing');
			at();
		});
	}
	/** The documents of a binder, from its number in the properties: in the list. One column: the list lies below, so the viewer goes. */
	function filingDocs(n) {
		if (!isSplit()) {
			closeViewer();
		}
		f.q = '';
		$('fa-q').value = '';
		save();
		qClearUi();
		st.abl.openId(n.id, n.path);
	}
	async function filingRename(node) {
		const a = await window.FundusAsk({ tr, title: node.inside ? tr('Rename tab') : tr('Rename filing binder'), input: { value: node.name, label: tr('Name') }, ok: tr('Rename'), cancel: tr('Cancel') });
		const name = a.ok ? String(a.value || '').trim() : '';
		if (!name || name === node.name) {
			return;
		}
		try {
			await apiPost('/api/binders', { op: 'set', id: node.id, name, quick: true });   // saved, not counted (js/ask 07-nowait.js, rule 2)
			filingAnew();
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/** A tab that made itself: called otherwise wherever the name stands; called like another one, both are one (lib/Service/BinderOrder.php, rule 2). */
	async function filingTogether(node) {
		let l = null;
		try {
			l = await filingPost({ op: 'beside', node: node.id });
		} catch (e) {
			toast(e.message, 6000);
			return;
		}
		const a = await window.FundusAsk({ tr, title: tr('Rename or put together'), input: { value: l.name, label: tr('Name') },
			select: l.others.length ? { label: tr('Put together with'), value: '', options: [['', '–']].concat(l.others.map((x) => [x, x])) } : null, ok: tr('Apply'), cancel: tr('Cancel') });
		const name = a.ok ? String(a.selected || a.value || '').trim() : '';
		if (!name || name === l.name) {
			return;
		}
		try {
			await filingPost({ op: 'tab', node: node.id, a: name });
			filingAnew();
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/** The chosen ones out of the filing: into the inbox, whatever places they had. */
	async function pickInbox() {
		const ids = [...pick.map.values()].filter((h) => h.fileId > 0 && (h.places || []).length).map((h) => h.fileId);
		try {
			const r = await filingPost({ op: 'inbox', ids });
			filingDone(r.n === 1 ? tr('1 entry back in the inbox') : tr('{n} entries back in the inbox', { n: fmtN(r.n) }), r.token);
		} catch (e) {
			toast(e.message, 6000);
		}
	}
	/**
	 * The words marked in the document. A PDF lays its text in pieces, sometimes letter by letter, and the browser puts a line break between them:
	 * pieces that touch each other are one word, a gap or another line is a space.
	 */
	function markedWords() {
		const sel = window.getSelection();
		if (!sel || !sel.rangeCount || sel.isCollapsed) {
			return '';
		}
		const r = sel.getRangeAt(0);
		const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
		const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let out = '';
		let last = null;
		for (let n = w.nextNode(); n && out.length < 2000; n = w.nextNode()) {
			if (!r.intersectsNode(n)) {
				continue;
			}
			const part = document.createRange();
			part.setStart(n, n === r.startContainer ? r.startOffset : 0);
			part.setEnd(n, n === r.endContainer ? r.endOffset : n.data.length);
			const t = part.toString();
			if (!t) {
				continue;
			}
			const b = part.getBoundingClientRect();
			const near = last && Math.abs(b.top - last.top) < b.height / 2 && b.left - last.right < b.height * 0.18;
			out += (last && !near ? ' ' : '') + t;
			last = b;
		}
		return out.replace(/\s+/g, ' ').trim();
	}
	/** Right click in an open document: file it, or what is marked in it must be on the others. Pictures, videos and links keep the browser's menu. */
	function placeMenu() {
		// the panel is open: what is marked with the mouse in the document beside it is taken over (1.3.6.8). Fingers mark in the panel
		$('fa-viewer-frame').addEventListener('pointerup', (e) => {
			if (e.pointerType === 'touch' || e.button !== 0 || !window.FundusPlace || !window.FundusPlace.isOpen()) {
				return;
			}
			setTimeout(() => {   // a double click selects its word a moment later
				const word = markedWords();
				if (word && word.length <= 160 && /[\p{L}\p{N}]/u.test(word)) {
					window.FundusPlace.word(word);
					window.getSelection().removeAllRanges();
				}
			}, 30);
		});
		$('fa-viewer-frame').addEventListener('contextmenu', (e) => {
			const h = viewer.hit;
			if (!window.FundusPlace || !window.FundusFiling.on() || !h || !(h.fileId > 0) || !['pdf', 'text', 'mail', 'office'].includes(viewer.mode) || (e.target.closest && e.target.closest('a[href], img, video, input, textarea'))) {
				return;
			}
			const word = markedWords();
			const items = [];
			if (word && word.length <= 160) {
				const short = word.length > 40 ? word.slice(0, 38) + '…' : word;
				items.push([/^(?:19|20)\d\d$/.test(word) ? tr('File by year …') : tr('File all with “{words}” …', { words: short }), () => window.FundusPlace.word(word, true) || placeOpen([h], word)]);
			}
			items.push([tr('File away …'), () => placeOpen([h])]);
			if (word) {
				items.push([tr('Copy'), () => navigator.clipboard && navigator.clipboard.writeText(String(window.getSelection()))]);
			}
			e.preventDefault();
			window.FundusPlace.menu(e.clientX, e.clientY, items, document.body);
		});
	}
	/** The whole list (rule 4); once more: none. */
	async function pickAll() {
		const key = lastKey();
		if (pick.busy) {
			return;
		}
		if (pickFull()) {
			pickNone();   // the circles stay: rule 14
			return;
		}
		if (st.more || st.partOf || st.total > PICK_MAX) {
			toast(tr('At most {n} entries at once – please narrow the list first, e.g. with the filter or a search term.', { n: fmtN(PICK_MAX) }), 6000);
			return;
		}
		let hits = st.hitList.slice();
		const mine = ++pick.load;
		if (st.shownKey !== key || !st.end[1] || !st.end[-1]) {
			pick.busy = true;
			pickPaint();
			try {
				hits = [];
				for (let d = null; !d || d.rest;) {
					d = await listAsk(st.lastQs, d ? { ...cursorOf('after', hits[hits.length - 1]), offset: hits.length, limit: 100 } : { offset: 0, limit: 100 });
					hits.push(...d.hits.filter((x) => !hits.some((o) => entryIs(o, x))));
					if (mine !== pick.load || !d.hits.length || hits.length > PICK_MAX) {
						break;
					}
				}
			} catch (e) {
				hits = null;
			}
			pick.busy = false;
		}
		if (mine !== pick.load || !pick.on || key !== lastKey()) {
			pickPaint();
			return;   // ended, or another list meanwhile
		}
		if (!hits) {
			toast(tr('That did not work. Please try again.'));
		} else {
			hits.filter((x) => !isDeleted(x)).forEach((x) => pickSet(x, true));
			pick.all = key;
		}
		pickPaint();
	}
	/** Mails into clips: the collect dialog with them. */
	function mailCollect(mails) {
		if (collect && mails.length) {
			closeOverlays();
			collect.open({ mails });
		}
	}
	function pickFavIds() {
		return [...pick.map.values()].flatMap((h) => (h.type === 'album' && h.album ? h.album.ids || [] : h.fileId > 0 ? [h.fileId] : []));
	}
	function pickFav() {
		const ids = pickFavIds();
		const on = !ids.every((id) => window.FundusFav.isOn(id));
		window.FundusFav.setMany(ids, on);
		pickPaint();
		const n = pick.map.size;
		toast(n === 1 ? tr(on ? 'Added to the favorites.' : 'Removed from the favorites.') : tr(on ? '{n} entries added to the favorites.' : '{n} entries removed from the favorites.', { n: fmtN(n) }));
	}

	// ------------------------------------------------------------------ deleting
	/** "9 files, 2 mails and 1 folder with 14 files" */
	function pickWhat(list, files) {
		const mails = list.filter((h) => h.mail).length;
		const dirs = list.filter((h) => h.type === 'folder').length;
		const docs = list.length - mails - dirs;
		const parts = [];
		if (docs) {
			parts.push(docs === 1 ? tr('1 file') : tr('{n} files', { n: fmtN(docs) }));
		}
		if (mails) {
			parts.push(mails === 1 ? tr('1 mail') : tr('{n} mails', { n: fmtN(mails) }));
		}
		if (dirs) {
			const f1 = files === 1 ? tr('with 1 file in it') : files ? tr('with {n} files in it', { n: fmtN(files) }) : tr('(empty)');
			parts.push((dirs === 1 ? tr('1 folder') : tr('{n} folders', { n: fmtN(dirs) })) + ' ' + f1);
		}
		return parts.join(', ');
	}
	/** Asks, takes them out of the list and deletes after UNDO_MS (rule 6). Also for one full folder (the swipe). */
	async function pickDelete(list) {
		const can = list.filter((h) => window.FundusMail.deletable(h) && !(h.mail && !h.mail.del));
		if (pickDelete.busy) {
			return;
		}
		if (!can.length) {
			toast(tr('These entries cannot be deleted here: they belong to someone else, are albums, or deleting mails is switched off in the personal settings.'), 7000);
			return;
		}
		pickDelete.busy = true;
		try {
			const dirs = can.filter((h) => h.type === 'folder').map((h) => h.path);
			const look = await apiPost('/api/delete/look', { folders: dirs });
			const files = Object.values(look.files || {}).reduce((a, b) => a + b, 0);
			const text = [pickWhat(can, files) + '.'];
			if (can.some((h) => !h.mail)) {
				text.push(look.trash ? tr('Files and folders go into Nextcloud’s trash bin.') : tr('Nextcloud’s trash bin is switched off: files and folders are gone for good.'));
			}
			if (can.some((h) => h.mail)) {
				text.push(tr('Mails go into the trash folder of the mail server.'));
			}
			const stay = list.length - can.length;
			if (stay) {
				text.push(stay === 1 ? tr('1 more entry stays: it cannot be deleted here.') : tr('{n} more entries stay: they cannot be deleted here.', { n: fmtN(stay) }));
			}
			const one = can.length === 1 ? can[0].title || can[0].name : '';
			const a = await window.FundusAsk({
				tr, danger: true, title: one ? tr('Delete “{name}”?', { name: one }) : tr('Delete {n} entries?', { n: fmtN(can.length) }),
				text: text.join('\n'), ok: tr('Delete'), cancel: tr('Cancel'),
			});
			if (a.ok) {
				pickFlush();   // one still waiting: now
				pickLeave(can);   // also those not loaded; what cannot be deleted stays chosen
				pickGone(can);
			}
		} catch (e) {
			if (!signedOut(e)) {
				toast(tr('That did not work. Please try again.'));
			}
		} finally {
			pickDelete.busy = false;
		}
	}
	/** Queue of the deletions: what waits for "Undo" (list) – sent when the page goes (FundusLeave) as one request. */
	const pickQ = { list: [], busy: false, now: null, timer: 0, run: Promise.resolve() };
	function pickGone(hits) {
		// with a folder goes what lies in it, also where it stands in the list by itself
		const dirs = hits.filter((h) => h.type === 'folder').map((h) => h.path + '/');
		const along = st.hitList.filter((x) => !x.mail && dirs.some((d) => String(x.path).startsWith(d)) && !hits.some((h) => entryIs(h, x)));
		const all = hits.concat(along);
		all.forEach((h) => {
			justDeleted.set(h.path, { t: 0, id: h.fileId });
			const li = rowOf(h);
			listDrop(h);
			if (li) {
				li.remove();
			}
		});
		if (viewer.hit && !$('fa-viewer').hidden && all.some((h) => sameHit(h, viewer.hit))) {
			nav.viewer = false;
			closeViewerNow();
		}
		st.sig = '';
		search(false, true);
		pickQ.list.push({ hits, along });
		pickQ.timer = setTimeout(pickFlush, UNDO_MS);
		toast(hits.length === 1 ? tr('“{name}” deleted', { name: hits[0].title || hits[0].name }) : tr('{n} entries deleted', { n: fmtN(hits.length) }), UNDO_MS - 300, { label: tr('Undo'), run: pickUndo });
	}
	function pickBack(job) {
		job.forEach((h) => justDeleted.delete(h.path));
		st.sig = '';
		search(false, true);
	}
	function pickUndo() {
		clearTimeout(pickQ.timer);
		const j = pickQ.list.pop();
		if (j) {
			pickBack(j.hits.concat(j.along));
			toast(tr('Nothing was deleted.'));
		}
	}
	const pickItem = (h, i) => ({ k: String(i), id: h.fileId, path: h.path, folder: h.type === 'folder' });
	/** What was confirmed is deleted now. → when it is done */
	function pickFlush() {
		clearTimeout(pickQ.timer);
		const jobs = pickQ.list.splice(0);
		jobs.forEach((j) => {
			pickQ.run = pickQ.run.then(() => pickRun(j));
		});
		return pickQ.run;
	}
	async function pickRun(job) {
		const all = job.hits;
		let open = all.map(pickItem);
		const done = [];
		const failed = [];
		pickQ.busy = true;
		pickQ.now = job;
		delQ.last = Date.now();
		while (open.length) {
			try {
				const r = await apiPost('/api/delete', { items: open.slice(0, 200) });
				const ok = new Set(r.done);
				const bad = new Map(r.failed.map((x) => [x.k, x.why]));
				if (!ok.size && !bad.size) {
					throw new Error('error');
				}
				open.filter((x) => ok.has(x.k)).forEach((x) => done.push(all[x.k]));
				open.filter((x) => bad.has(x.k)).forEach((x) => failed.push({ h: all[x.k], why: bad.get(x.k) }));
				open = open.filter((x) => !ok.has(x.k) && !bad.has(x.k));
				if (open.length) {
					toast(tr('Deleting … {n} of {m}', { n: fmtN(done.length), m: fmtN(all.length) }), 30000);
				}
			} catch (e) {
				open.forEach((x) => failed.push({ h: all[x.k], why: e.message }));
				open = [];
			}
		}
		pickQ.busy = false;
		pickQ.now = null;
		delQ.last = Date.now();
		done.concat(job.along).forEach((h) => justDeleted.set(h.path, { t: Date.now(), id: h.fileId }));
		setTimeout(refreshIfPending, 3100);
		if (!failed.length) {
			if (done.length > 1 || !pickQ.list.length) {
				toast(window.FundusMail.doneText(done, tr));
			}
			return;
		}
		// rule 7: back in the list, chosen, with the reason (a private one without its name)
		pickBack(failed.map((x) => x.h).concat(job.along));
		const x = failed[0];
		const why = pickWhy(x);
		const name = x.h.priv ? '' : tr('“{name}”:', { name: x.h.title || x.h.name }) + ' ';
		toast((failed.length === 1 ? tr('1 entry was not deleted.') : tr('{n} entries were not deleted.', { n: fmtN(failed.length) })) + '\n' + name + why, 9000);
		if (!pick.map.size && listInView() && !failed.some((f1) => f1.h.priv && !privacy.open)) {
			pickStart();
			failed.forEach((f1) => pickSet(f1.h, true));
			pickPaint();
		}
	}
	function pickWhy(x) {
		const s = String(x.why || '');
		if (x.h.mail) {
			return window.FundusMail.trashError(new Error(s), tr);
		}
		return /not yours/.test(s) ? tr('It belongs to someone else, or Nextcloud does not allow it.')
			: /private/.test(s) ? tr('It holds something private. Please unlock the private area first.')
			: /changed/.test(s) ? tr('Another file has this name by now.')
			: /locked/.test(s) ? tr('It is in use at the moment. Please try again later.')
			: tr('That did not work. Please try again.');
	}
	// a page that goes may send 64 KB: files by their number alone, so 2000 fit
	const pickShort = (h, i) => (h.type === 'folder' ? pickItem(h, i) : { k: String(i), id: h.fileId });
	window.FundusLeave(pickQ, (job) => [D.api + '/api/delete', { method: 'POST', body: JSON.stringify({ items: job.hits.map(pickShort) }),
		headers: { 'Content-Type': 'application/json', requesttoken: st.token || '', 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' } }]);

	function pickSetup() {
		placeMenu();
		const on = (type, run) => $('fa-results').addEventListener(type, (e) => {
			const c = e.target instanceof Element && e.target.closest('.fa-pick-c');
			const li = c && c.closest('#fa-results > li');
			if (li && li.fxHit) {
				e.stopPropagation();   // no swipe, no long press, no pull to refresh, not the card's own tap
				run(c, li.fxHit, e);
			}
		}, { capture: true, passive: type === 'touchstart' });
		on('touchstart', () => {});
		on('pointerdown', (c, h, e) => pick.on && e.button === 0 && pickDraw(c, h, e));
		on('click', (c, h, e) => {   // shown while selecting only
			if (pickDraw.moved) {
				pickDraw.moved = false;
				return;
			}
			pickTap(h, e);
		});
		window.FundusFav.onChange(() => pick.on && pickPaint());
		// iOS may end an app in the background without a word: what was confirmed goes now
		document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && pickQ.list.length && pickFlush());
	}

	/*
	 * Language (account menu): automatic (German only when Nextcloud and this device speak German),
	 * German or English – kept on the server for the user; the page is loaded anew in it.
	 */
	function langUi() {
		const cur = document.body.dataset.langChoice || 'auto';
		document.querySelectorAll('.fa-langseg button[data-lang]').forEach((b) => {
			const on = b.dataset.lang === cur;
			b.classList.toggle('fa-on', on);
			b.setAttribute('aria-checked', on ? 'true' : 'false');
		});
	}




	/*
	 * Manage Fundus+: the Nextcloud address for the iOS shortcut (without https://). The copy sign
	 * next to it and "Load the iOS shortcut" both put it into the clipboard, with a message (1.0.4.60).
	 */
	function srvAddrSetup(box, link) {
		if (!box) {
			return;
		}
		const addr = box.querySelector('.fx-srv-addr');
		// the server gives the address; when it came empty (1.2.2.5, Jo: an empty field on the iPad) the
		// page's own address stands in – the same: host and Nextcloud's folder, without https://
		if (!addr.value.trim()) {
			addr.value = location.host + (D.root || '');
		}
		const copy = () => {
			if (copyNow(addr.value, box)) {
				toast(tr('Server address copied: {addr}', { addr: addr.value }));
			}
		};
		addr.addEventListener('focus', () => addr.select());
		box.querySelector('.fx-srv-copy').addEventListener('click', copy);
		if (link) {
			link.addEventListener('click', copy);   // the download goes on as usual
		}
	}

	/*
	 * Another language restarts Fundus (1.1.2.38, Jo: content could be lost unexpectedly): asked
	 * first – music stops, MiniMark's unsaved changes and a link being collected are gone.
	 */
	function langAsk(lang) {
		if (lang === (document.body.dataset.langChoice || 'auto')) {
			return;
		}
		askOpen({
			title: tr('Restart Fundus?'),
			text: tr('Fundus starts anew in the other language. Music stops, and what is not saved yet – changes in MiniMark, a link being collected – is lost.'),
			go: tr('Restart'),
			keep: tr('Cancel'),
			onGo: () => langSet(lang),
		});
	}

	async function langSet(lang) {
		const before = document.body.dataset.langChoice || 'auto';
		if (lang === before) {
			return;
		}
		// shown at once (as the filters); back if the server refuses
		document.body.dataset.langChoice = lang;
		langUi();
		try {
			await window.FundusSend.push(() => apiPost('/api/lang', { lang }));   // in order (1.1.1.51)
		} catch (e) {
			document.body.dataset.langChoice = before;
			langUi();
			toast(tr('No connection to the server.'));
			return;
		}
		try {
			if (window.caches) {
				const names = await caches.keys();
				await Promise.all(names.filter((n) => n.startsWith('fundus-app-')).map((n) => caches.delete(n)));
			}
		} catch (e) {
			// the page comes fresh anyway
		}
		pageAnew(location.pathname + '?fresh=' + Date.now());
	}

	async function logout() {
		const d = deviceGet();
		deviceForget();
		if (d) {
			// the device password goes on the server too (else it would stay in Nextcloud's device list)
			await fetch(D.root + '/ocs/v2.php/core/apppassword?format=json', {
				method: 'DELETE',
				credentials: 'omit',
				cache: 'no-store',
				headers: { Authorization: basic(d), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
			}).catch(() => {});
		}
		const t = await csrf().catch(() => '');
		await pdfKeptClear();   // the PDFs kept on the device (1.2.4.7)
		await swClear();
		location.href = D.root + '/index.php/logout?requesttoken=' + encodeURIComponent(t);
	}

	/**
	 * MiniMark (same origin, embedded) speaks the language Fundus speaks: it reads its language from
	 * its own setting md-editor.lang – set here before any MiniMark frame opens (viewer, note,
	 * document clip). The standalone MiniMark lives on another address and is not touched.
	 */
	/*
	 * MiniMark's measuring aid (&diag=1: page, visible area and document positions live in a
	 * corner) for finding display faults on the iPhone. Switched on and off by tapping the version
	 * line in the account menu five times; kept on this device.
	 */
	function mmDiag() {
		try {
			return localStorage.getItem('fundus.mmdiag') === '1';
		} catch (e) {
			return false;
		}
	}

	function mmDiagTap() {
		const now = Date.now();
		mmDiagTap.n = now - (mmDiagTap.t || 0) < 600 ? (mmDiagTap.n || 0) + 1 : 1;
		mmDiagTap.t = now;
		if (mmDiagTap.n < 5) {
			return;
		}
		mmDiagTap.n = 0;
		const on = !mmDiag();
		try {
			localStorage.setItem('fundus.mmdiag', on ? '1' : '0');
		} catch (e) {
			return;
		}
		toast(on ? 'Diag: on (MiniMark, Office, search times)' : 'Diag: off');
		renderChips();   // the count line's tooltip follows at once
		authLogShow();
	}

	function mmLang() {
		const l = document.body.dataset.lang === 'en' ? 'en' : 'de';
		try {
			localStorage.setItem('md-editor.lang', l);
		} catch (e) {
			// MiniMark then follows the device
		}
	}

	/*
	 * Pull to refresh (1.1.2.13, Jo): at the top of the list, a pull down on the results opens a spinner
	 * above them; let go past the mark and the list is loaded anew. One way for every device (1.1.2.15):
	 * the finger on a phone; on a computer two fingers on the trackpad (or the wheel), a gesture that
	 * begins at the top – the swing of a fast scroll up does not count.
	 * In one piece (1.1.2.16, Jo – "a jerk show"): the whole page below the title bar moves with the
	 * pull, getting stiffer the further it goes, the spinner turning in the gap. Let go and it springs
	 * back up in one move (1.1.2.17, Jo: no stop on the way); the loading shows in the count line, the
	 * old list stays in sight until the new one takes its place. Taps, sideways row swipes,
	 * scrolling and an open sheet or viewer stay as they were. A window further down (A–Z bar) is not the top.
	 */
	function initPullRefresh() {
		const ul = $('fa-results');
		const body = ul ? ul.closest('.fa-body') : null;
		if (!body) {
			return;
		}
		const ptr = document.createElement('div');
		ptr.id = 'fa-ptr';
		ptr.className = 'fa-ptr';
		ptr.setAttribute('aria-hidden', 'true');
		ptr.appendChild(document.createElement('span'));
		body.insertBefore(ptr, body.firstChild);
		const HOLD = 56;   // where the spinner stays while loading; also the mark to pass
		const MAX = 140;   // the pull gets stiffer towards this (1.1.8.4, Jo: more give, a bigger bounce)
		let y = 0;          // shown offset
		let raw = 0;        // the pull as made (before stiffening)
		let pulling = false;
		let busy = false;
		const atTop = () => listY() <= 0 && !st.base && !document.documentElement.classList.contains('fx-lock');
		const stiff = (r) => MAX * (1 - Math.exp(-Math.max(0, r) / MAX));
		const paint = (v, spinning) => {
			y = v;
			body.style.transform = v > 0.5 ? 'translate3d(0,' + v.toFixed(1) + 'px,0)' : '';
			ptr.style.opacity = String(Math.min(1, v / HOLD));
			if (!spinning) {
				ptr.firstElementChild.style.transform = 'rotate(' + Math.round(v * 4) + 'deg)';
			}
			ptr.classList.toggle('fa-ptr-armed', v >= HOLD);
		};
		// let go: a spring to the spinner's place (loading) or back to the top
		const spring = (to) => new Promise((done) => {
			body.classList.add('fa-ptr-spring');
			ptr.classList.add('fa-ptr-spring');
			requestAnimationFrame(() => {
				paint(to, busy);
				setTimeout(() => {
					body.classList.remove('fa-ptr-spring');
					ptr.classList.remove('fa-ptr-spring');
					done();
				}, 620);
			});
		});
		let wheelAnim = 0;
		const start = () => {
			pulling = true;
			raw = 0;
			body.classList.remove('fa-ptr-spring');
			ptr.classList.add('fa-ptr-on');
		};
		const letGo = async () => {
			if (!pulling) {
				return;
			}
			pulling = false;
			cancelAnimationFrame(wheelAnim);
			wheelAnim = 0;
			if (Math.max(y, stiff(raw)) < HOLD || busy) {   // the wheel's pull counts where it points, not where the glide is
				await spring(0);
				ptr.classList.remove('fa-ptr-on');
				return;
			}
			busy = true;
			ptr.classList.add('fa-ptr-busy');   // it turns on while the page springs back
			ptr.firstElementChild.style.transform = '';
			const count = () => document.querySelector('#fa-chips .fa-count');
			const back = spring(0).then(() => ptr.classList.remove('fa-ptr-busy', 'fa-ptr-on'));
			const c0 = count();
			if (c0) {
				c0.classList.add('fa-count-busy');
			}
			const t0 = Date.now();
			try {
				await search(false, true);   // quietly: the list in sight stays until the new one is there
			} finally {
				await new Promise((r) => setTimeout(r, Math.max(0, 500 - (Date.now() - t0))));   // long enough to be seen
				const c = count();
				if (c && !st.searching) {
					c.classList.remove('fa-count-busy');
				}
				await back;
				busy = false;
			}
		};
		// the finger (phone, tablet): the page follows it directly
		let y0 = null;
		let x0 = 0;
		ul.addEventListener('touchstart', (e) => {
			y0 = !busy && atTop() && e.touches.length === 1 ? e.touches[0].clientY : null;
			x0 = y0 === null ? 0 : e.touches[0].clientX;
		}, { passive: true });
		ul.addEventListener('touchmove', (e) => {
			if (y0 === null) {
				return;
			}
			const dy = e.touches[0].clientY - y0;
			const dx = Math.abs(e.touches[0].clientX - x0);
			if (!pulling) {
				if (dy < 8 || dx > dy || listY() > 0) {
					if (dy < -8 || dx > 8 || listY() > 0) {
						y0 = null;   // scrolling, or a row swiped sideways: not a pull
					}
					return;
				}
				start();
			}
			e.preventDefault();   // the page does not scroll while the list is pulled
			paint(stiff(dy - 8));
		}, { passive: false });
		const touchEnd = () => {
			y0 = null;
			letGo();
		};
		ul.addEventListener('touchend', touchEnd);
		ul.addEventListener('touchcancel', touchEnd);
		// the trackpad or the wheel (computer): a gesture is a run of wheel events without a pause; its
		// steps come in bursts, so the page glides towards where they point instead of jumping.
		// Lifting the fingers (1.1.2.18, Jo – the page stayed down a while, then sprang): a Mac goes on
		// sending the swing ("momentum") as ever smaller steps, without a pause – a gesture that only
		// fades counts as let go at its first fading steps, and its swing is not a pull any more.
		let wLast = 0;
		let wOk = false;
		let wEnd = 0;
		let wPrev = 0;
		let wFall = 0;
		let wPeak = 0;
		const glide = () => {
			const to = stiff(raw);
			const v = y + (to - y) * 0.25;
			paint(Math.abs(to - v) < 0.3 ? to : v);
			wheelAnim = pulling && Math.abs(to - y) > 0.3 ? requestAnimationFrame(glide) : 0;
		};
		const wheelLetGo = () => {
			clearTimeout(wEnd);
			wOk = false;
			letGo();
		};
		document.addEventListener('wheel', (e) => {
			const now = Date.now();
			const fresh = now - wLast > 250;
			wLast = now;
			const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
			if (fresh) {
				// not the rest of a gesture that already did something (a back swipe, 1.1.2.30)
				wOk = !busy && atTop() && d < 0 && e.target instanceof Node && body.contains(e.target) && !(window.FundusGesture && window.FundusGesture(e).spent);
				wPrev = 0;
				wFall = 0;
				wPeak = 0;
			}
			if (!wOk || Math.abs(e.deltaX) > Math.abs(e.deltaY) || listY() > 0) {
				return;
			}
			const m = Math.abs(d);
			wPeak = Math.max(wPeak, m);
			wFall = d < 0 && m < wPrev ? wFall + 1 : 0;
			wPrev = m;
			if (pulling && wFall >= 3 && m < wPeak * 0.6) {
				wheelLetGo();   // only fading now: the fingers are off
				return;
			}
			if (!pulling) {
				start();
			}
			raw = Math.max(0, raw - d * 0.45);
			if (!wheelAnim) {
				wheelAnim = requestAnimationFrame(glide);
			}
			clearTimeout(wEnd);
			wEnd = setTimeout(wheelLetGo, 160);   // no more events: let go
		}, { passive: true });
	}

	function init() {
		mmLang();
		if (rootGuard()) {   // first: before anything opened at the start adds a step of its own
			return;
		}
		initPullRefresh();
		// links to a map or a Nextcloud page (the photo's place in its details, …) open inside the app (1.1.2.16)
		document.addEventListener('click', (e) => {
			// every link that would leave the app (a new window) stays in it (1.1.2.19); downloads stay downloads
			const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
			// data-external (1.1.2.45, Jo): the one exception – "Open Fundus in Nextcloud" goes to the browser
			if (a && !e.defaultPrevented && a.target === '_blank' && !a.hasAttribute('download') && !a.hasAttribute('data-external') && openLinkInApp(a.href)) {
				e.preventDefault();
			}
		});
		const nojs = $('fa-nojs');
		if (nojs) {
			nojs.remove();
		}
		if (!D.uid && deviceGet() !== null) {
			// the page came signed out: sign in with the device password and load it again (once a minute)
			let tried = 0;
			try {
				tried = Number(sessionStorage.getItem('fundus.devtry')) || 0;
			} catch (e) {
				tried = 0;
			}
			if (Date.now() - tried > 60000) {
				try {
					sessionStorage.setItem('fundus.devtry', String(Date.now()));
				} catch (e) {
					// once anyway
				}
				authLog('start: page signed out');
				bootShow(tr('Signing in …'));
				// Right after the computer wakes up the network is often not there yet (1.1.5.3, Jo: the app
				// came up half drawn, a second start was fine): no network → try again when it is back, or
				// every few seconds, for about half a minute; only then the sign-in screen.
				const until = Date.now() + 30000;
				const attempt = () => deviceSignIn().then((ok) => {
					if (ok) {
						try {
							sessionStorage.setItem('fundus.devwho', '1');   // said once signed in (1.2.3.15)
						} catch (e) {
							// not said
						}
						pageAnew(location.pathname + (location.search ? location.search + '&' : '?') + 'fresh=' + Date.now());
						return;
					}
					if (deviceNoNet && Date.now() < until) {
						authLog('start: no network yet, trying again');
						let done = false;
						const again = () => {
							if (!done) {
								done = true;
								window.removeEventListener('online', again);
								attempt();
							}
						};
						window.addEventListener('online', again);
						setTimeout(again, 3000);
						return;
					}
					bootDone();
					showLogin(true);
				});
				attempt();
				return;
			}
		}
		if (!D.uid) {
			// Signed out while collecting (iPhone shortcut, bookmark, share): after signing in come
			// back to exactly this address – with the page waiting to be collected and the way back
			// to the article (without it the dialog never opened and the tab stayed open).
			if (location.search) {
				try {
					const a = $('fa-login-btn');
					const u = new URL(a.href, location.href);
					u.searchParams.set('redirect_url', location.pathname + location.search);
					a.href = u.pathname + u.search;
				} catch (e) {
					// the plain sign-in stays
				}
			}
			bootDone();
			showLogin(false);
			return;
		}
		authLog('opened, signed in');
		// this browser's account (1.2.3.15): only it may be signed in again silently; a device password
		// of another account kept here goes at once
		try {
			localStorage.setItem(LASTUID, D.uid);
		} catch (e) {
			// not kept
		}
		{
			const kept = deviceStored();
			if (kept && kept.uid !== D.uid) {
				deviceDrop(kept);
			}
		}
		// signed in again silently with the device password: said, with the account (1.2.3.15)
		try {
			if (sessionStorage.getItem('fundus.devwho')) {
				sessionStorage.removeItem('fundus.devwho');
				setTimeout(() => toast(tr('Signed in again as {name}', { name: D.uid })), 800);
			}
		} catch (e) {
			// nothing said
		}
		// the device password, once (not in the way of the first search) – opened for collecting (Fundus+
		// in Safari, which keeps its own sign-in): at once, the page is often closed again within seconds
		// and Safari then never got one (1.2.3.6, Jo: signing in again and again in Fundus+)
		// (read from the address: fromBrowser and backAfter are only set further down)
		setTimeout(deviceEnsure, new URLSearchParams(location.search).get('collect') === '1' ? 0 : 4000);
		$('fa-main').hidden = false;
		load();
		// Opened again inside an album (1.2.3.8, Jo: closed in an album, after the start there was no way
		// back to the music list but another filter): the step before it is made again – the list without
		// the album –, so the back arrow and Back lead out of it as before. Not for a folder: one chosen in
		// the filter is no step (its chip clears it), and it must not get a back arrow.
		if (album() && !new URLSearchParams(location.search).get('collect')) {
			nav.stack.push({ ...f, album: '', albumName: '' });
			nav.pos.push(null);
			nav.snap.push(null);
			updateBack();
		}
		// Last search term and filters come back when the app is opened again.
		$('fa-q').value = f.q || '';
		// a single "?": the table of search inputs instead of a search (1.1.1.100)
		const syntax = window.FundusSyntax ? window.FundusSyntax.attach($('fa-q'), document.querySelector('.fa-search-row'), tr, 'fa-syntax') : null;
		// typing: the field widens over filter and account (CSS .fa-typing), narrower again on leaving it
		// – only where the room is short (1.3.5.16, Jo): beside the two buttons the field has some 300 px in a head of 420, enough
		// for about 28 letters (an ordinary iPhone has 375 to 402). There the buttons stay, so filter and settings are within reach while typing. The head's width is
		// asked, not the window's (in two columns it is the list's), and not the field's (it changes while it widens).
		// Test: checks.js narrow, bar_tap.js.
		const typeWide = () => {
			const hd = document.querySelector('.fa-head');
			const back = hd.querySelector('.fa-backbtn');
			hd.classList.toggle('fa-typing', hd.clientWidth - (back ? back.offsetWidth : 0) < 420);
		};
		$('fa-q').addEventListener('focus', typeWide);
		$('fa-q').addEventListener('blur', () => document.querySelector('.fa-head').classList.remove('fa-typing'));
		// With a mouse (computer, iPad with trackpad) there is no keyboard to put away (1.2.3.4, Jo): the
		// field gets narrow again once the mouse moves on to the list or the viewer – after a short pause,
		// so a quick pass over the edge does not flicker. The field keeps the focus: typing on (or a click
		// into it) widens it again. Fingers stay as they are – there the keyboard going away does it.
		{
			const head = document.querySelector('.fa-head');
			let narrowT = 0;
			document.addEventListener('pointermove', (e) => {
				if (e.pointerType !== 'mouse' || !head.classList.contains('fa-typing')) {
					return;
				}
				if (head.contains(e.target)) {
					clearTimeout(narrowT);
					narrowT = 0;
				} else if (!narrowT) {
					narrowT = setTimeout(() => {
						narrowT = 0;
						head.classList.remove('fa-typing');
					}, 300);
				}
			}, { passive: true });
			const widen = () => {
				clearTimeout(narrowT);
				narrowT = 0;
				if (document.activeElement === $('fa-q')) {
					typeWide();
				}
			};
			$('fa-q').addEventListener('input', widen);
			$('fa-q').addEventListener('pointerdown', widen);
		}
		// iOS keeps the field focused when the keyboard is put away (its key on the iPad) or when something
		// that takes no focus is tapped – the field stayed wide and covered the account (1.1.2.67, Jo). So: a tap
		// outside the field, or the keyboard going away, lets go of it.
		document.addEventListener('pointerdown', (e) => {
			const q = $('fa-q');
			if (document.activeElement === q && !(e.target instanceof Node && (q.closest('.fa-search').contains(e.target) || e.target.closest('.fx-hist, .fa-syntax')))) {
				q.blur();
			}
		}, true);
		if (window.visualViewport) {
			let low = 0;   // the smallest visible height while typing: the keyboard is open
			window.visualViewport.addEventListener('resize', () => {
				const q = $('fa-q');
				if (document.activeElement !== q) {
					low = 0;
					return;
				}
				const h = window.visualViewport.height;
				if (!low || h < low) {
					low = h;
				} else if (h - low > 120) {
					low = 0;
					q.blur();   // the keyboard went away, the field still had the focus
				}
			});
		}
		qShortSetup();
		barTap($('fa-q'));
		barTap($('fa-find-q'));
		$('fa-q').addEventListener('input', () => {
			if (syntax && syntax.isOpen()) {
				qClearUi();
				return;
			}
			f.q = $('fa-q').value.trim();
			qClearUi();
			save();
			scheduleSearch();
		});
		qClearUi();
		// × in the search field: empties it and shows the latest entries again.
		$('fa-q-clear').addEventListener('click', () => {
			$('fa-q').value = '';
			f.q = '';
			save();
			qClearUi();
			search(false);
			barFocus($('fa-q'));
		});
		$('fa-q').addEventListener('keydown', (e) => {
			if (hist && hist.key(e)) {
				e.preventDefault();
				return;
			}
			if (e.key === 'Enter') {
				if (hist) {
					hist.remember(f.q);
					hist.close();
				}
				$('fa-q').blur();   // closes the keyboard; the search already runs
			} else if (e.key === 'Escape' && !e.isComposing && !(syntax && syntax.isOpen())) {
				// Esc leaves the field as Enter does (1.1.8.23, Jo): it narrows again; the search already runs
				e.preventDefault();
				e.stopPropagation();   // only the field – an open file stays
				$('fa-q').blur();
			}
		});
		// Two columns (1.1.2.32): by the window's size, now and whenever it changes
		splitLoad();
		splitCheck('start');
		splitBarSetup();
		keepSetup();
		zoomSetup();
		noPageZoom(window);
		// iOS shows a button's pressed look (:active) only with a touch listener above it (1.1.2.77)
		document.addEventListener('touchstart', () => {}, { passive: true });
		tapSetup();
		focusProbe();
		// Every size event (1.1.2.66, from FZL-12C): decided once the size has been still for 200 ms; sizes
		// below 200 pt (iOS reports 867×34 or 0×0 in a turn) are passed over and waited out
		let splitT = 0;
		let splitRaf = 0;
		const splitSoon = (e) => {
			const name = typeof e === 'string' ? e : (e && e.type) || 'event';
			sizeLog(name + '·');
			// measuring aid (1.2.4.30, Jo, iPad video: turned upright, the picture from across stayed for
			// seconds): when the page could draw again after a size event – a late picture is noted
			if (!splitSoon.probe) {
				const t = performance.now();
				splitSoon.probe = true;
				requestAnimationFrame(() => {
					splitSoon.probe = false;
					const late = performance.now() - t;
					if (late > 150) {
						sizeLog('drawn only after ' + Math.round(late) + ' ms (' + name + ')');
					}
				});
			}
			// the columns follow the window at once (1.1.2.73, Jo: narrowing the window squeezed the viewer to a
			// strip while the list kept its width); on a computer its size is right at once, so it decides too –
			// only iPad and iPhone wait for the size to settle
			cancelAnimationFrame(splitRaf);
			splitRaf = requestAnimationFrame(() => {
				const w = window.innerWidth;
				const h = window.innerHeight;
				if (!splitTouch()) {
					splitCheck(name);
				} else if (w >= 200 && h >= 200) {
					// iPad turned (1.1.8.16/17, Jo: the columns came late): a real size is decided at once, during
					// iPadOS' own turn; the settle step below checks again should a size in between have been wrong
					splitCheck(name);
				}
			});
			clearTimeout(splitT);
			const settle = () => {
				if (window.innerWidth < 200 || window.innerHeight < 200) {
					splitT = setTimeout(settle, 120);
					return;
				}
				splitCheck(name);
			};
			splitT = setTimeout(settle, 200);
		};
		window.addEventListener('resize', splitSoon);
		window.addEventListener('orientationchange', splitSoon);
		try {
			if (screen.orientation && screen.orientation.addEventListener) {
				screen.orientation.addEventListener('change', splitSoon);
			}
		} catch (e) {
			// an older iOS: resize and orientationchange
		}
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', splitSoon);
		}
		window.addEventListener('pageshow', splitSoon);
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) {
				splitSoon('visible');
			}
		});
		// iPadOS may report the size late at start (1.1.2.65, Jo): asked again shortly after
		[300, 1000, 2500].forEach((t) => setTimeout(() => splitCheck('+' + t), t));
		// long press on the version line: the size log
		const verLine = document.querySelector('.fa-version');
		if (verLine && window.FundusLongPress) {
			// the licence link keeps its tap
			window.FundusLongPress(verLine, sizeLogShow, { skip: (e) => !!e.target.closest('button') });
		}
		$('fa-viewer-full').addEventListener('click', () => splitMax(!split.max));
		document.querySelector('.fa-viewer-titles').addEventListener('dragstart', viewerDragStart);
		document.querySelectorAll('.fa-langseg button[data-side]').forEach((b) => b.addEventListener('click', () => {
			const right = b.dataset.side === 'right';
			if (right === split.right) {
				return;
			}
			split.right = right;
			splitSave();
			splitSlide(splitLayout);
		}));
		// ↑/↓ on a computer (1.2.3.28, Jo): the keys work where the mouse pointer is – over the list they
		// open the entry before / after, over the viewer they scroll what lies under the pointer there.
		// Without a mouse (touch, a keyboard alone) where it was tapped / clicked last (as before).
		const pointAt = (e, fr) => {
			if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
				return;
			}
			keyAt.frame = fr || null;
			keyAt.x = e.clientX;
			keyAt.y = e.clientY;
			const into = fr ? 'viewer' : (e.target instanceof Node && $('fa-viewer').contains(e.target) ? 'viewer' : 'list');
			if (into === 'list' && split.keys === 'viewer') {
				keysOutOfFrame();
			}
			split.keys = into;
		};
		document.addEventListener('pointerdown', (e) => {
			keyAt.frame = null;
			split.keys = e.target instanceof Node && $('fa-viewer').contains(e.target) ? 'viewer' : 'list';
		}, true);
		document.addEventListener('pointerover', (e) => pointAt(e), true);
		document.addEventListener('pointermove', (e) => pointAt(e), true);
		// a page in the viewer (MiniMark, this Nextcloud) hears the keys itself once clicked into: its keys
		// and its pointer are taken there too (load does not bubble – heard on the way down)
		$('fa-viewer').addEventListener('load', (e) => {
			const fr = e.target;
			if (!(fr instanceof HTMLIFrameElement)) {
				return;
			}
			try {
				const w = fr.contentWindow;
				// not over the 360° viewer (1.2.7.80, Jo: its trackpad zoom worked in a tab of its own, not in Fundus):
				// it handles the gestures itself – Fundus' stop of the page zoom took them from it
				if (!fr.classList.contains('fa-360')) {
					noPageZoom(w);
				}
				if (w && w.document && !w.fxKeysHooked) {
					w.fxKeysHooked = true;
					w.document.addEventListener('pointermove', (ev) => pointAt(ev, fr), true);
					w.document.addEventListener('pointerdown', () => {
						keyAt.frame = fr;
						split.keys = 'viewer';
					}, true);
					keysFrame(w);
				}
			} catch (err) {
				// another site's page: its keys stay its own (see keysOutOfFrame)
			}
		}, true);
		// A finger at the left edge over a frame (MiniMark: notes and clips) belongs to Fundus (1.2.4.35, Jo:
		// on iPhone and iPad the swipe back out of a note or clip did nothing – the touch stayed inside
		// MiniMark's page). A thin strip over the frame's left edge, below the head, takes it; only on
		// touch devices and only while a frame shows – elsewhere it stays out of the way.
		(function edgeStrip() {
			const v = $('fa-viewer');
			const strip = document.createElement('div');
			strip.className = 'fa-edge';
			strip.setAttribute('aria-hidden', 'true');
			v.appendChild(strip);
			const place = () => {
				const head = v.querySelector('.fa-viewer-head');
				strip.style.top = (head ? head.offsetHeight : 0) + 'px';
			};
			place();
			if (window.ResizeObserver) {
				new ResizeObserver(place).observe(v.querySelector('.fa-viewer-head'));
			}
		})();
		// Swipe back out of a document or clip: from the left edge (touch), two fingers (trackpad)
		if (window.FundusSwipeBack) {
			swipeBack = window.FundusSwipeBack({
				root: $('fa-viewer'),
				// two columns (1.1.2.45, Jo): the viewer is not pushed out – it is not a page over the list there;
				// only back to the file it was opened from (as its back arrow)
				// a page of this Nextcloud (settings …) is left by "‹" only (1.2.7.20, Jo: a swipe lost it)
				isOpen: () => !$('fa-viewer').hidden && !viewer.leaving && !imgZoomed() && !pdfZoomed() && (!isSplit() || viewer.prev.length > 0)
					&& !(viewer.mode === 'web' && viewer.hit && viewer.hit.webKind === 'nc'),
				// two columns (1.1.2.32): only over the viewer, from its own edge, nothing beside it darkened
				within: (t) => !isSplit() || !(t instanceof Node) || t.ownerDocument !== document || $('fa-viewer').contains(t),
				edgeLeft: () => (isSplit() ? $('fa-viewer').getBoundingClientRect().left : 0),
				noDim: () => isSplit(),
				// pictures: two fingers sideways turn the pages (imgSwipeSetup), not back to the list
				wheelOff: () => PAGED.includes(viewer.mode) && entryMany(),   // a zoomed image is moved, not swiped away
				back: () => (isSplit() ? closeViewer() : navBack('swipe')),   // as the back arrow: asks first with unsaved changes
			});
		}
		// The same swipe back in the list (Jo 04.12.2026): out of an album to the albums, out of a
		// folder, and on through the steps before – as the back arrow
		if (window.FundusSwipeBack) {
			const listBack = window.FundusSwipeBack({
				root: $('fa-results'),
				isOpen: () => ($('fa-viewer').hidden || isSplit()) && nav.stack.length > 0 && !document.querySelector('.fa-sheet-wrap:not([hidden])'),
				// two columns: only over the list
				within: (t) => !isSplit() || (t instanceof Node && t.ownerDocument === document && $('fa-main').contains(t)),
				edgeLeft: () => (isSplit() ? $('fa-main').getBoundingClientRect().left : 0),
				// the list pushed out stays out of sight until the one before is in (1.2.3.10, Jo: back out of
				// an album changed hard – the swipe put the old list back in place for a moment first)
				// (1.2.3.28, Jo: black for 8 s after a swipe in two columns on the iPad) a Back of its own during
				// the swipe – Safari's swipe from the screen's edge, the same finger – is back already: then the
				// list is neither held (nothing would show it again) nor sent back a second time
				back: () => {
					listBack.leave(() => {
						if (backTwin('swipe')) {
							sizeLog('swipe: the browser\'s Back came already – list not held');
							return;
						}
						listHold();
						navBack('swipe');
					});
				},
			});
		}
		// Earlier search terms below the field (js/history.js); picking one keeps the filters.
		if (window.FundusHistory) {
			hist = window.FundusHistory({
				input: $('fa-q'),
				mount: $('fa-q').closest('.fa-search'),
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				pick: (q) => {
					f.q = q;
					qClearUi();
					save();
					search(false);
					$('fa-q').blur();   // keyboard away, the results come into view
				},
				hasHits: () => st.total > 0,
				tr,
				cacheKey: 'fundus.app.history',
			});
		}
		// The list loads on by itself near its end; far rows are emptied in long lists (js/collect.js)
		winWatch();
		listCtl = window.FundusList($('fa-results'), $('fa-more').parentNode, $('fa-more'), {
			scroller: listBox(),   // the list's own box (1.2.4.34)
			more: () => partLeft(1),
			load: () => listPart(1),
			less: () => partLeft(-1),   // the window further up (1.1.1.6)
			loadTop: () => listPart(-1),
			wait: () => st.partMs || 0,   // a slow server: more in hand (1.3.3.14)
			failed: () => st.failed,
			loadingText: tr('Loading …'),
			retryText: tr('Try again'),
			onBack: (li) => {
				const b = li.querySelector('.fa-hit');
				if (b) {
					b.classList.toggle('fa-last', li.dataset.path === lastOpened);
				}
			},
		});

		// Filter sheet: closes only by its own buttons or Esc (it holds input fields).
		// long press on the filter button (1.1.8.26, Jo): the filter back to its default – as "Reset" in the
		// sheet (kinds, folder and order as saved with "Save as default"); the search word stays
		const fbtn = $('fa-filter-btn');
		if (window.FundusLongPress) {
			window.FundusLongPress(fbtn, () => {
				if (!$('fa-filter').hidden) {
					sheet.dirty = false;   // an open filter goes, without a search of its own
					closeSheet('fa-filter');
				}
				Object.assign(f, filterStart());
				kindTidy();
				spanTidy();
				save();
				renderChips();
				search(false);
				toast(tr('Filter reset to default'));
			});
		}
		fbtn.addEventListener('click', () => {
			if (!$('fa-filter').hidden) {
				closeSheet('fa-filter');   // open: the button closes it (1.1.8.5)
				return;
			}
			renderSheet();
			openSheet('fa-filter');
		});
		$('fa-filter-done').addEventListener('click', () => closeSheet('fa-filter'));
		// typed into a field of the filter ("Last [6] h") and straight onto "Show matches" (1.1.8.23, Jo): one
		// tap – the field keeps its value, the keyboard going away no longer moves the button from under the tap
		$('fa-filter-done').addEventListener('pointerdown', (e) => {
			const a = document.activeElement;
			if (a && a !== document.body && $('fa-filter').contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) {
				e.preventDefault();
				a.blur();
				closeSheet('fa-filter');
				// the click that follows must not reach what lies under the closed sheet (a hit of the list)
				const eat = (c) => {
					c.preventDefault();
					c.stopPropagation();
				};
				document.addEventListener('click', eat, { capture: true, once: true });
				setTimeout(() => document.removeEventListener('click', eat, true), 600);
			}
		});
		$('fa-filter').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-filter')));
		// the Fundus sign: back to the start – all filters off, the search field empty, no steps to go
		// back (1.1.1.58, Jo)
		const home = $('fa-home');   // the Fundus sign left the head in 1.1.2.64 (Jo: B2) – kept for a later place
		if (home) home.addEventListener('click', () => {
			Object.assign(f, { q: '' }, filterStart());
			$('fa-q').value = '';
			// an open filter sheet (and its folder choice) closes too (1.1.2.14, Jo) – the search below
			// is the only one
			['fa-folders', 'fa-filter'].forEach((id) => {
				$(id).hidden = true;
			});
			sheet.dirty = false;
			if (hist) {
				hist.close();
			}
			nav.stack.length = 0;
			nav.pos.length = 0;
			nav.snap.length = 0;
			updateBack();
			qClearUi();
			save();
			renderChips();
			listTo(0);
			search(false);
		});
		// the Fundus sign lies under the filter sheet's shade: a tap there still means "back to the start"
		// – filters off, sheet closed (1.1.2.14, Jo)
		$('fa-filter').querySelector('.fa-backdrop').addEventListener('click', (e) => {
			if (!home) {
				return;
			}
			const r = home.getBoundingClientRect();
			if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
				$('fa-home').click();
			}
		});
		$('fa-filter-reset').addEventListener('click', () => {
			Object.assign(f, filterStart());
			sheetChanged();
		});
		$('fa-filter-saveas').addEventListener('click', presetSaveAs);
		$('fa-ask-input').addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				$('fa-ask-discard').click();
			}
		});
		$('fa-filter-save').addEventListener('click', async () => {
			const v = { type: f.type || '', folder: f.folder || '', sort: sortNow() || SORT_DEFAULT, afield: f.afield || '', fav: f.fav === 'only' ? 'only' : '' };
			try {
				const j = await apiPost('/api/filter/default', v);
				if (!j || !j.default) {
					throw new Error('save');
				}
				filterDef = j.default;
				toast(tr('Saved as default – “Reset” brings it back'));
			} catch (e) {
				toast(tr('Could not save the default'));
			}
		});
		$('fa-folder').addEventListener('input', () => {
			f.folder = $('fa-folder').value.trim();
			$('fa-folder-clear').hidden = f.folder === '';
			sheetChanged(true);   // keep typing: no new drawing of the sheet
		});
		$('fa-folder-pick').addEventListener('click', foldersOpen);
		$('fa-folders-take').addEventListener('click', foldersTake);
		$('fa-folders').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => {
			if (fold.onTake) {
				const done = fold.onTake;
				fold.onTake = null;
				done(null);   // the collect sheet keeps its folder
			}
			closeSheet('fa-folders');
		}));
		$('fa-folder-clear').addEventListener('click', () => {
			f.folder = '';
			$('fa-folder').value = '';
			sheetChanged();
		});
		['from', 'to'].forEach((k) => $('fa-' + k).addEventListener('change', () => {
			f[k] = $('fa-' + k).value;
			f.span = 'range';
			sheetChanged(true);
		}));

		// Account sheet (no input fields: a tap beside it closes it too).
		$('fa-account').addEventListener('click', () => {
			if (!$('fa-acct').hidden) {
				closeSheet('fa-acct');   // open: the gear closes it (1.1.8.5)
				return;
			}
			// "Settings", who is signed in below it (1.1.3.3, Jo: choice A)
			whoFill($('fa-acct-who'));
			openSheet('fa-acct');
		});
		$('fa-acct').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-acct')));
		// A tap through a sheet's shade onto the music bar (1.1.3.5, Jo: "next" with the settings open):
		// the sheet closes (its own handler, above) and the button tapped does its work too – for every
		// sheet with a shade that closes it.
		document.addEventListener('click', (e) => {
			if (!e.isTrusted || !e.target.closest || !e.target.closest('.fa-backdrop[data-close]')) {
				return;
			}
			const under = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.closest('.fa-mini'));
			const btn = under ? under.closest('button, [role="button"]') : null;
			if (btn && !btn.disabled) {
				btn.click();
			}
		});
		// Two columns (1.1.7.1, Jo: "a click into the viewer should close the settings"): the sheets over
		// the list (settings, filter, folders) close as soon as the viewer side is touched – the touch
		// itself does its work too. Also inside a frame (a mail, a PDF, MiniMark), which takes the click
		// for itself: the window then loses the focus to it.
		document.addEventListener('pointerdown', (e) => {
			if (e.target instanceof Element && e.target.closest('#fa-viewer, #fa-split-empty, #fa-split-bar')) {
				closeListSheets(true);
			}
		}, true);
		window.addEventListener('blur', () => setTimeout(() => {
			const a = document.activeElement;
			if (a && a.tagName === 'IFRAME' && a.closest('#fa-viewer')) {
				closeListSheets(true);
				let heard = false;
				try {
					heard = !!a.contentWindow.fxNavHeard;
				} catch (e) {
					// a page of another server (Office): its clicks are not told, the focus going there is
				}
				if (!heard) {
					listFollow();
				}
			}
		}, 0));
		$('fa-logout').addEventListener('click', logout);
		document.querySelectorAll('.fa-langseg button[data-lang]').forEach((b) => b.addEventListener('click', () => langAsk(b.dataset.lang)));
		// light or dark (1.1.3.2): at once, on this device (js/theme.js)
		const themeUi = () => {
			const cur = window.FundusTheme ? window.FundusTheme.get() : 'auto';
			document.querySelectorAll('.fa-langseg button[data-theme]').forEach((b) => {
				const on = b.dataset.theme === cur;
				b.classList.toggle('fa-on', on);
				b.setAttribute('aria-checked', on ? 'true' : 'false');
			});
		};
		document.querySelectorAll('.fa-langseg button[data-theme]').forEach((b) => b.addEventListener('click', () => {
			if (window.FundusTheme) {
				window.FundusTheme.set(b.dataset.theme);
			}
			themeUi();
		}));
		themeUi();
		// the design (1.3.3.20): at once, too
		const design = $('fa-design');
		if (window.FundusTheme) {
			design.value = window.FundusTheme.design();
			design.disabled = window.FundusTheme.fixed();   // the page in Nextcloud: always "Nextcloud"
			if (design.disabled) {
				design.title = tr('Always “Nextcloud” inside Nextcloud. You choose the theme in the Fundus app.');
			}
			design.addEventListener('change', () => window.FundusTheme.setDesign(design.value));
			// the window of Fundus+ follows it in whatever browser it opens (1.3.3.24); one chosen earlier is told once
			if (D.uid) {
				// 1: told, 0: chosen since, still to be told (no network, not signed in)
				const TOLD = 'fundus.app.lookTold';
				const told = (v) => {
					try {
						if (v !== undefined) {
							localStorage.setItem(TOLD, v);
						}
						return localStorage.getItem(TOLD);
					} catch (e) {
						return null;
					}
				};
				// One after the other, and only the last of several quick choices: two on their way at once could overtake each other
				let next = null;
				let busy = false;
				const send = async () => {
					if (busy || !next) {
						return;
					}
					busy = true;
					const [c, first, tries] = next;
					next = null;
					try {
						await apiPost('/api/look', { ...c, first: first ? '1' : '' });
						if (!next) {
							told('1');
						}
					} catch (e) {
						if (!next && tries > 0) {
							next = [c, first, tries - 1];
							setTimeout(send, 5000);
							busy = false;
							return;
						}
					}
					busy = false;
					send();
				};
				const tell = (c, first, wait, tries) => {
					next = [c, first, tries];
					setTimeout(send, wait);
				};
				window.FundusTheme.onChoice((c, first) => {
					if (!first) {
						told('0');
						tell(c, false, 400, 3);
					} else if (told() !== '1') {
						tell(c, told() === null, 3000, 1);
					}
				});
			}
		}
		document.querySelector('#fa-acct .fa-version').addEventListener('click', mmDiagTap);
		langUi();

		// Properties of a document (js/props.js, 1.2.6.55 all documents): the button in the viewer's head
		if (window.FundusProps) {
			props = window.FundusProps({
				uid: D.uid || '',
				button: $('fa-viewer-props'),
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				tr,
				dirty: viewerDirty,
				doneClass: 'fa-primary',
				// the filing binders: the personal settings, inside the app (1.2.7.1)
				openBinders: () => openLinkInApp($('fa-settings').href.split('#')[0] + '#fundus-binders'),
				// the viewer's title follows a subject set in the dialog (1.2.6.55)
				changed: (h) => {
					if (viewer.hit === h) {
						$('fa-viewer-title').textContent = window.FundusDocType ? window.FundusDocType.heading(h, tr) : (h.title || h.name);
					}
				},
				reload: () => {
					const fr = mmFrame();
					if (fr && viewer.mode === 'md') {
						mmEditUi(null);
						try {
							fr.contentWindow.location.reload();   // MiniMark reads the file anew
						} catch (e) {
							fr.src = minimarkUrl(viewer.hit);
						}
					}
				},
			});
		}
		// the same dialog for a card chosen in the list (1.3.5.13)
		if (props) {
			window.FundusPropsOpen = (h, closed) => props.open(h, null, closed);
		}
		// the personal settings shown inside the app show a binder's documents here ("Show", 1.2.7.1)
		window.FundusAppSearch = (q) => {
			if (!$('fa-viewer').hidden) {
				closeViewer();
			}
			$('fa-q').value = q;
			f.q = q;
			save();
			qClearUi();
			search(false);
		};
		// The black veil while collecting (boot.js, 1.2.0.3) never outlasts a collect dialog that did not
		// come (1.2.2.4, Jo: on the iPad Fundus+ showed only a black page): after 8 s without the dialog the
		// page shows again – with whatever it has to say (signing in, an error)
		setTimeout(() => {
			if (document.documentElement.classList.contains('fa-collecting') && $('fa-collect').hidden) {
				document.documentElement.classList.remove('fa-collecting');
			}
		}, 8000);
		// Collect (js/collect.js): the "+" button, and "Add to a folder" in the viewer's share sheet.
		if (window.FundusCollect) {
			collect = window.FundusCollect({
				uid: D.uid || '',
				minimark: D.minimark || '',   // notes are written in MiniMark
				body: $('fa-collect-body'),
				pickFolder: foldersPick,   // the button in the folder field (1.1.2.41)
				searchFor: (q) => window.FundusAppSearch(q),   // "Ordner einordnen" → "Show them" (1.2.7.58)
				save: $('fa-collect-save'),
				cancel: $('fa-collect-cancel'),
				show: (on) => {
					if (on) {
						whoFill($('fa-collect-who'));
						openSheet('fa-collect');
						return;
					}
					// the dialog glides out over the black page first (1.2.3.10, Jo); then the window goes (or the
					// list shows, when it stays)
					const glide = sheetFull() && !matchMedia('(prefers-reduced-motion: reduce)').matches ? SHEET_FULL_MS + 40 : 0;
					closeSheet('fa-collect');
					if (!fromBrowser) {
						setTimeout(() => document.documentElement.classList.remove('fa-collecting'), glide);   // the window stays: the list shows (boot.js)
					}
					if (updateHeldBack()) {
						return;   // a new version came while collecting: loaded now
					}
					// Opened by the bookmarklet: closing the dialog closes the little window – once the device
					// password asked for at the start is there (at most 2 s), else this browser never gets one
					const leave = () => {
						if (fromBrowser && backAfter) {
							// the shortcut used the article's tab: back to the article – by its address, so
							// a sign-in page in between does not get in the way
							if (/^https?:\/\//i.test(backAfter)) {
								location.replace(backAfter);
							} else {
								history.back();
							}
						} else if (fromBrowser) {
							window.close();
						}
					};
					// the window could not go (a tab not opened by a script stays): the list shows after all
					const leaveOr = () => {
						leave();
						setTimeout(() => document.documentElement.classList.remove('fa-collecting'), 600);
					};
					const gone = new Promise((r) => setTimeout(r, glide));
					if (fromBrowser && deviceEnsure.busy) {
						Promise.all([gone, Promise.race([deviceEnsure.p, new Promise((r) => setTimeout(r, 2000))])]).then(leaveOr, leaveOr);
					} else {
						gone.then(leaveOr);
					}
				},
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				dav: D.dav,
				token: (fresh) => csrf(fresh),
				// an upload refused because the sign-in ran out (1.2.7.84): signed in again like every other request
				reauth: async () => {
					authLog('upload refused (HTTP 401)');
					let res = { ok: false, status: 401 };
					const probe = async () => {
						try {
							res = await fetch(D.api + '/api/status', { credentials: 'same-origin', cache: 'no-store',
								headers: { requesttoken: await csrf(true), 'OCS-APIREQUEST': 'true', Accept: 'application/json' } });
						} catch (e) {
							// stays refused
						}
					};
					await signInAgain(probe, () => res);
					return !!res.ok;
				},
				imageUrl: (u) => D.api + '/api/collect/image?url=' + encodeURIComponent(u),
				tr,
				openFile: showFile,
				// The list is built anew (same search, same place) – the new clip shows at once.
				saved: (r) => afterCollect(r),
			});
			// a file, link or text dragged onto the window opens the fitting collect dialog (1.1.2.15, Jo)
			if (window.FundusDropIn) {
				window.FundusDropIn(tr('Drop here to collect in Fundus'), (d) => {
					closeOverlays();
					collect.drop(d);
				});
			}
			// Collected in another Fundus window (e.g. the bookmarklet's): this list too
			if (window.FundusCollected) {
				window.FundusCollected((m) => afterCollect(m));
			}
			// the tag list ready (and kept in the browser) before a tag field is reached
			setTimeout(() => window.FundusTags && window.FundusTags.get(), 1500);
			watchChanges();
		}
		pickSetup();
		// "+" in the filing: "Ordner einordnen" with the place one stands at (1.2.7.58, Jo); elsewhere the kind used last
		$('fa-add').addEventListener('click', () => {
			if (!collect) {
				return;
			}
			const at = window.FundusFiling.on() && abl() && abl().filingTarget();
			collect.open(at ? { kind: 'file', keepKind: false, target: at.id } : undefined);
		});
		// Bookmarklet: set-up sheet (account menu); the link itself only works on other pages
		$('fa-bm-open').addEventListener('click', () => {
			closeSheet('fa-acct');
			openSheet('fa-bm');
		});
		// Licence information (1.1.1.20): account sheet → its own sheet
		// over the account sheet, which stays open beneath it and is closed on its own (Jo)
		$('fa-lic-open').addEventListener('click', () => openSheet('fa-lic'));
		$('fa-lic').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-lic')));
		// Help: opens in the viewer like a document (1.2.7.114, Jo) – over the open file, Back returns to that
		$('fa-help-open').addEventListener('click', () => {
			closeListSheets();
			if (viewer.mode !== 'help' || $('fa-viewer').hidden) {
				viewerStepIn(() => openViewer(window.FundusHelp.hit(tr), 'help'));
			}
		});
		srvAddrSetup($('fa-srvaddr'), document.querySelector('#fa-bm a[download="Fundus+.shortcut"]'));
		$('fa-bm').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-bm')));
		document.querySelectorAll('.fa-bmlink:not(.fa-shortcutlink)').forEach((a) => a.addEventListener('click', (e) => {
			e.preventDefault();
			toast(tr('Drag me onto the bookmarks bar'));
		}));
		backAfter = new URLSearchParams(location.search).get('back') || '';
		if (backAfter === '1' && history.length <= 1) {
			backAfter = '';
		}
		if (new URLSearchParams(location.search).get('collect') === '1' && collect) {
			collectFromBrowser(!isAppWindow());   // this window was opened for collecting
		}
		shareIn();
		// Android: a share while the app is already open arrives here (manifest: launch_handler
		// focus-existing) – this window comes to the front and opens the dialog.
		if (window.launchQueue && collect) {
			window.launchQueue.setConsumer((params) => {
				let url = null;
				try {
					url = params && params.targetURL ? new URL(params.targetURL) : null;
				} catch (e) {
					url = null;
				}
				if (!url || url.search === location.search) {
					return;
				}
				// A collecting from the browser: Chrome brings this open app window to the front
				// instead of loading the page anew (manifest: launch_handler focus-existing). The
				// page data waits in the shared browser storage, as for a fresh window.
				if (url.searchParams.get('collect') === '1') {
					if (Date.now() - lastHandoff > 3000) {   // not the start of this very window
						collectFromBrowser(false);
					}
					return;
				}
				shareIn(url.searchParams);
			});
		}
		$('fa-collect-x').addEventListener('click', () => collect && collect.close());
		// Swipe a sheet down to close it – the same way as its × (js/swipe.js)
		if (window.FundusSheetSwipe) {
			[
				['fa-collect', () => (collect ? collect.close() : closeSheet('fa-collect'))],
				['fa-filter', () => closeSheet('fa-filter')],
				['fa-folders', () => closeSheet('fa-folders')],
				['fa-acct', () => closeSheet('fa-acct')],
				['fa-bm', () => closeSheet('fa-bm')],
				['fa-lic', () => closeSheet('fa-lic')],
				['fa-share', () => shareClose()],
			].forEach(([id, fn]) => window.FundusSheetSwipe($(id).querySelector('.fa-sheet'), fn,
				// a note with text: back into place, then the question (js/collect.js)
				id === 'fa-collect' && collect ? collect.canClose : null));
		}

		$('fa-viewer-pin').innerHTML = window.FundusFav.icons(22);   // the star shared with the page
		headFadeSetup();
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', viewerPin);
			window.visualViewport.addEventListener('scroll', viewerPin);
		}
		// typing in a page shown inside: the app itself does not scroll away (1.2.6.57, viewerPin)
		window.addEventListener('scroll', () => {
			if (viewer.mode === 'web' && !$('fa-viewer').hidden && window.scrollY !== 0) {
				viewerPin();
			}
		}, { passive: true });
		// Back in the app, turned, or a field left: measured again, also a moment later when iOS has
		// settled its size (1.2.2.8)
		const pinSoon = () => {
			viewerPin();
			[300, 1000].forEach((t) => setTimeout(viewerPin, t));
		};
		window.addEventListener('resize', pinSoon);
		window.addEventListener('pageshow', pinSoon);
		window.addEventListener('focusout', () => setTimeout(viewerPin, 50));
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) {
				pinSoon();
			}
		});
		// the favourites store (1.1.1.56): how it saves, says a refusal, and – under "Favorites" –
		// lets the list follow once all is saved (an entry taken out goes)
		window.FundusFav.init({
			post: apiPost,
			error: () => toast(tr('The favorite could not be saved.')),
			saved: () => {
				if (kinds().includes('pinned')) {
					refreshList();
				}
			},
		});
		$('fa-viewer-back').addEventListener('click', closeViewer);
		// Nextcloud Office: with the diagnosis switched on (account menu, five taps on the version)
		// a tap on the title tells what Fundus sees inside Office – how its back arrow was found
		// (1.1.0.36/38)
		document.querySelector('.fa-viewer-titles').addEventListener('click', () => {
			const fr = viewer.mode === 'office' && mmDiag() ? $('fa-viewer-frame').querySelector('iframe') : null;
			const d = fr && fr.fxDiag;
			if (d) {
				toast('Office: ' + d.docs + ' pages reachable · Collabora ' + (d.collabora ? 'yes' : 'no') + ' · corner: ' + (d.corner || '–')
					+ ' · messages: ' + (d.events.join(', ') || '–'), 12000);
			}
		});
		$('fa-viewer-share').addEventListener('click', shareViewer);
		$('fa-share').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', shareClose));
		$('fa-viewer-edit').addEventListener('click', mmEditToggle);
		$('fa-viewer-find').addEventListener('click', () => (findCan() ? pdfFindToggle(!pdfQ.open) : mmFindToggle()));
		$('fa-viewer-ocrbtn').addEventListener('click', (e) => {
			const b = e.currentTarget;
			if (b.classList.contains('fx-ocr-failed')) {
				return;   // nothing to show; the tip tells why
			}
			ocrShow(b.getAttribute('aria-pressed') !== 'true');
		});
		$('fa-find-x').addEventListener('click', () => pdfFindToggle(false));
		$('fa-pfind-prev').addEventListener('click', () => {
			findRemember($('fa-find-q').value);
			findGo(find.at - 1, true);
		});
		$('fa-pfind-next').addEventListener('click', () => {
			findRemember($('fa-find-q').value);
			findGo(find.at + 1, true);
		});
		$('fa-pfind-clr').addEventListener('click', () => {
			$('fa-find-q').value = '';
			barFocus($('fa-find-q'));
			pdfFindTyped();
			findUi();
		});
		$('fa-find-q').addEventListener('input', pdfFindTyped);
		findHistSetup();
		$('fa-find-q').addEventListener('keydown', (e) => {
			if (!e.isComposing && findHist && findHist.key(e)) {
				e.preventDefault();
				e.stopPropagation();   // Esc closed the list, not the bar
				return;
			}
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				findRemember($('fa-find-q').value);
				findGo(find.at + (e.shiftKey ? -1 : 1), true);   // Enter: next place, Shift+Enter: the one before
			} else if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();   // closes the field, not the PDF
				pdfFindToggle(false);
			}
		});
		document.querySelector('.fa-viewer-titles').addEventListener('click', (e) => {
			if (window.FundusTip) {
				window.FundusTip.toggle(e.currentTarget);
			}
		});
		$('fa-viewer-pin').addEventListener('click', pinToggle);
		$('fa-viewer-info').addEventListener('click', () => exifToggle(!exif.open));
		// Nextcloud Office's own close button (in its frame): back to the list
		window.addEventListener('message', (e) => {
			if (e.origin !== location.origin || viewer.mode !== 'office' || $('fa-viewer').hidden) {
				return;
			}
			let d = e.data;
			if (typeof d === 'string') {
				try {
					d = JSON.parse(d);
				} catch (er) {
					// a plain word
				}
			}
			const id = typeof d === 'string' ? d : d && (d.MessageId || d.type);
			if (id === 'close' || id === 'UI_Close' || id === 'Close_Button') {
				closeViewer();
			}
		});
		exifDragSetup();
		$('fa-exif').addEventListener('click', (e) => {
			if (!e.target.closest('a') && !exif.noClick) {
				exifToggle(false);   // a tap on the sheet closes it (links aside)
			}
		});
		imgSwipeSetup();
		pdfGestureSetup();
		sheetOutSetup();
		// Cmd/Ctrl+P while a file is shown prints the file, not the screen (js/share.js)
		if (shareList()) {
			shareList().printKeys(window, () => ($('fa-viewer').hidden ? null : viewer.hit));
		}
		$('fa-find-next').addEventListener('click', () => findGo(find.at + 1, true));
		$('fa-find-prev').addEventListener('click', () => findGo(find.at - 1, true));
		$('fa-ask-keep').addEventListener('click', () => closeSheet('fa-ask'));
		$('fa-viewer-gone').addEventListener('click', () => {
			$('fa-viewer-gone').hidden = true;   // tap: away
		});
		$('fa-ask-discard').addEventListener('click', () => {
			closeSheet('fa-ask');
			if (ask.onGo) {
				const fn = ask.onGo;
				ask.onGo = null;
				fn({ value: $('fa-ask-input').value.trim(), checked: $('fa-ask-check').checked });
				return;
			}
			nav.viewer = false;
			closeViewerNow();
		});
		$('fa-back').addEventListener('click', () => navBack('arrow'));
		window.addEventListener('popstate', onPop);

		keysSetup();
		mediaSessionSetup();
		// Progress: a tap opens the detailed view, the next tap closes it (remembered).
		const setOpen = (open, soft) => {
			const pill = $('fa-progress');
			// opening and closing glide (1.1.2.52, Jo: one door): the pill's height from before to after
			softHeight(soft ? pill : null, () => {
				pill.setAttribute('aria-expanded', open ? 'true' : 'false');
				$('fa-progress-more').hidden = !open;
			});
			try {
				localStorage.setItem('fundus.app.progressOpen', open ? '1' : '0');
			} catch (e) {
				// not remembered
			}
		};
		let pOpen = false;
		try {
			pOpen = localStorage.getItem('fundus.app.progressOpen') === '1';
		} catch (e) {
			pOpen = false;
		}
		setOpen(pOpen);
		$('fa-progress').addEventListener('click', () => setOpen($('fa-progress').getAttribute('aria-expanded') !== 'true', true));

		// The app is usable at once: last time's results (or a spinner) while the server answers.
		if (!showLast()) {
			showListLoading();
		}
		bootDone();
		Promise.resolve(search(false)).then(splitRestore, () => {});
		// Counts the server keeps ready: the progress line shows at once, the request updates it.
		try {
			const s0 = JSON.parse(D.status || 'null');
			if (s0) {
				pollStatus(s0);
			}
		} catch (e) {
			// nothing stored yet
		}
		pollStatus();
		// once a minute; while something is under way, every 10 seconds: the bars and numbers move while one looks at
		// them (1.2.7.104, Jo: they did so only after leaving the window and coming back)
		prog.timer = setInterval(() => {
			if (prog.on || Date.now() - prog.last > POLL_STATUS - 5000) {
				pollStatus();
			}
		}, 10000);
		// A new package may bring a new MiniMark: once per Fundus version taken at once (js/collect.js)
		if (window.FundusMiniMark && D.minimark) {
			window.FundusMiniMark.sync(D.minimark, VERSION);
		}

		// Back in the app (iOS keeps it in memory and does not reload it): ask the server at once –
		// its answer carries the version, so an update is noticed right away.
		let lastResume = 0;
		const resumed = () => {
			if (document.visibilityState !== 'visible' || Date.now() - lastResume < 3000) {
				return;
			}
			lastResume = Date.now();
			swCheck();
			pollStatus();
			if (st.failed) {
				search(false);   // the last search failed: try again on return
			}
			checkChanged();   // back in Fundus: changed meanwhile (e.g. deleted in Nextcloud)?
		};
		document.addEventListener('visibilitychange', resumed);
		window.addEventListener('pageshow', resumed);
		window.addEventListener('focus', resumed);
		window.addEventListener('online', () => {
			if (st.failed || st.retries > 0) {
				st.retries = 0;
				search(false);
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
	window.FundusApp = { version: VERSION };
}());
