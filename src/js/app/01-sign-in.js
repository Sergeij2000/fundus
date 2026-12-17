//@@ app.js – security token, signing in again, device sign-in, network errors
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
			throw new Error('HTTP ' + res.status);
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
		const i = st.hitList.findIndex((x) => Number(x.fileId) === Number(id));
		const li = i >= 0 ? $('fa-results').children[i] : null;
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
			const i = st.hitList.findIndex((x) => Number(x.fileId) === Number(id));
			const li = i >= 0 ? $('fa-results').children[i] : null;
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

