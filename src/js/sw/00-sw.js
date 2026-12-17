//@@ sw.js – whole of js/sw.js
/*
 * Fundus app – service worker.
 *
 * Keeps the app page and its files on the device, so the app opens at once instead of
 * waiting for Nextcloud. Served by PwaController::serviceWorker(), which puts the installed
 * version in place of the placeholder below – every Fundus update therefore changes this file, and the
 * browser installs the new worker by itself.
 *
 * Rules:
 *  - App page (navigation to …/app or …/web): from the cache at once, then fetched again in the
 *    background. If the fresh page is a different version or user, the open app is told to
 *    reload. "?fresh=…" in the address means: from the server first (used after an update).
 *    "?collect=1" (bookmarklet, iOS shortcut) too: collecting always runs the
 *    server's current version, never one kept from before an update.
 *  - Fundus' own script, style and image files: from the cache, else from the server.
 *  - Everything else (API, WebDAV, MiniMark, Nextcloud): untouched.
 *  - Never wait endlessly: a server that does not answer within a few seconds is skipped
 *    in favour of the cached page; without a cached page a small "not reachable" page appears.
 */
'use strict';

const VERSION = '__VERSION__';
const CACHE = 'fundus-app-' + VERSION;
const BASE = self.location.pathname.replace(/[^/]*$/, '');   // …/apps/fundus/
const PAGES = [BASE + 'app', BASE + 'web'];

function isPage(url) {
	return PAGES.includes(url.pathname.replace(/\/$/, ''));
}

function isAsset(url) {
	return url.origin === self.location.origin
		&& /\/fundus\//.test(url.pathname)
		&& !/\/minimark\//.test(url.pathname)
		&& /\.(js|mjs|css|png|svg|webmanifest)$/.test(url.pathname)
		&& !url.pathname.endsWith('/sw.js');
}

/** Cache key of a page: its path only (start_url carries "?source=pwa", updates "?fresh=…"). */
function pageKey(url) {
	return self.location.origin + url.pathname.replace(/\/$/, '');
}

/** Only a complete page of a signed-in user is kept (never a sign-in or error page). */
function keepable(res) {
	return res && res.ok && res.type === 'basic' && !res.redirected
		&& (res.headers.get('X-Fundus-User') || '') !== '';
}

function shellId(res) {
	return res ? (res.headers.get('X-Fundus-Version') || '') + '|' + (res.headers.get('X-Fundus-User') || '') : '';
}

function withTimeout(promise, ms) {
	return new Promise((resolve, reject) => {
		const t = setTimeout(() => reject(new Error('timeout')), ms);
		promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
	});
}

async function fetchPage(url) {
	return fetch(url, { credentials: 'same-origin', cache: 'no-store', redirect: 'follow' });
}

/** Script and style files named in a page (they carry "?v=…", so each version has its own). */
function assetsOf(html) {
	const out = [];
	const re = /(?:href|src)="([^"]+\?v=[^"]+)"/g;
	let m;
	while ((m = re.exec(html)) !== null) {
		const u = new URL(m[1].replace(/&amp;/g, '&'), self.location.origin);
		if (isAsset(u)) {
			out.push(u.href);
		}
	}
	return out;
}

/** Stores a fresh page and the files it needs. */
async function storePage(key, res) {
	const cache = await caches.open(CACHE);
	const html = await res.clone().text();
	await cache.put(key, res);
	await Promise.all(assetsOf(html).map(async (a) => {
		if (!(await cache.match(a))) {
			try {
				const r = await fetch(a, { credentials: 'same-origin', cache: 'no-store' });
				if (r.ok) {
					await cache.put(a, r);
				}
			} catch (e) {
				// fetched on demand later
			}
		}
	}));
}

async function tellClients(msg) {
	const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
	all.forEach((c) => c.postMessage(msg));
}

/** Server not there (or Fundus being installed): a calm page that tries again by itself. */
function waitPage() {
	const again = '?fresh=' + Date.now();
	const html = '<!doctype html><html lang="de"><head><meta charset="utf-8">'
		+ '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
		+ '<meta http-equiv="refresh" content="5;url=' + again + '">'
		+ '<meta name="theme-color" content="#242424"><title>Fundus</title>'
		+ '<style>@keyframes t{to{transform:rotate(360deg)}}</style></head>'
		+ '<body style="margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;'
		+ 'justify-content:center;gap:20px;background:#242424;color:#e8e8e4;'
		+ 'font:16px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:24px">'
		+ '<div style="width:28px;height:28px;border:3px solid rgba(255,255,255,.18);border-top-color:#D78D37;'
		+ 'border-radius:50%;animation:t .8s linear infinite"></div>'
		+ '<div>Fundus ist gerade nicht erreichbar oder wird aktualisiert.<br>'
		+ '<span style="color:#b5b5af">Neuer Versuch in wenigen Sekunden …</span></div>'
		+ '<a href="' + again + '" style="color:#242424;background:#D78D37;padding:12px 22px;'
		+ 'border-radius:12px;text-decoration:none;font-weight:600">Jetzt versuchen</a></body></html>';
	return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function handlePage(event) {
	const url = new URL(event.request.url);
	const key = pageKey(url);
	const cache = await caches.open(CACHE);
	const cached = await cache.match(key);
	const fresh = url.searchParams.has('fresh');
	// Collecting from the browser: the server's page first (1.0.4.62). Before, the first collecting
	// after an update ran the version kept on the device – in Safari that may be several versions
	// old (Safari keeps its own copy, apart from the app on the home screen), with the old faults.
	const collecting = url.searchParams.has('collect');

	if (fresh || collecting || !cached) {
		// From the server first (after an update, or nothing cached yet).
		try {
			// "?fresh" (an update is being loaded): wait for the server however long it takes –
			// a timeout here used to hand back the OLD page when Nextcloud was slow, and the
			// update looked swallowed. The app shows "Loading the new version …" meanwhile.
			const res = fresh ? await fetchPage(event.request.url)
				: await withTimeout(fetchPage(event.request.url), 30000);
			if (keepable(res)) {
				event.waitUntil(storePage(key, res.clone()));
				return res;
			}
			if (res.ok && !(res.headers.get('X-Fundus-User') || '')) {
				event.waitUntil(cache.delete(key));   // signed out: forget the old page
				return res;                           // the app's own sign-in screen
			}
			// 404/500/503 – e.g. Fundus is being installed right now: never show Nextcloud's error
			// page (it led away from the app). Wait and try again by itself.
			return waitPage();
		} catch (e) {
			return cached || waitPage();
		}
	}

	// From the cache at once. The app asks for a fresh copy ("fundus-check") once it is signed in.
	return cached;
}

/** Fetches the app page anew; if it differs (version, user), the app is told to reload. */
async function recheck(path) {
	const url = new URL(path, self.location.origin);
	if (!isPage(url)) {
		return;
	}
	const key = pageKey(url);
	const cache = await caches.open(CACHE);
	const cached = await cache.match(key);
	try {
		const res = await withTimeout(fetchPage(key), 30000);
		if (keepable(res)) {
			const changed = !cached || shellId(res) !== shellId(cached);
			await storePage(key, res);
			if (cached && changed) {
				await tellClients({ type: 'fundus-reload', version: res.headers.get('X-Fundus-Version') || '' });
			}
		} else if (res.ok && !(res.headers.get('X-Fundus-User') || '')) {
			await cache.delete(key);
			await tellClients({ type: 'fundus-reload', version: '' });   // signed out meanwhile
		}
	} catch (e) {
		// offline or slow: the cached page stays
	}
}

/*
 * A page of the version before may still run while this worker has taken over (iOS keeps the app in
 * the background; 1.2.6.1, Jo: after an update parts of the old version stayed active – the list dark
 * and hanging until Fundus was quit). What it loads later is taken from its own version's store where
 * it is there, so it never mixes its old scripts with new ones from the server. The store of the
 * version before is therefore kept until the next update (see activate).
 */
async function handleAsset(event) {
	const cache = await caches.open(CACHE);
	const hit = await cache.match(event.request, { ignoreVary: true })
		|| await caches.match(event.request, { ignoreVary: true });   // the version before
	if (hit) {
		return hit;
	}
	const res = await fetch(event.request);
	if (res.ok && res.type === 'basic') {
		event.waitUntil(cache.put(event.request, res.clone()));
	}
	return res;
}

self.addEventListener('install', (event) => {
	// Prepare the new version's page in the background, then take over at once – an update
	// must never wait until every window was closed (iOS hardly ever closes them).
	event.waitUntil((async () => {
		try {
			const key = self.location.origin + PAGES[0];
			const res = await withTimeout(fetchPage(key), 20000);
			if (keepable(res)) {
				await storePage(key, res);
			}
		} catch (e) {
			// not fatal: the page is fetched on first use
		}
		await self.skipWaiting();
	})());
});

self.addEventListener('activate', (event) => {
	event.waitUntil((async () => {
		// the store of the version before stays (a page of it may still run, see handleAsset); older ones go
		const names = (await caches.keys()).filter((n) => n.startsWith('fundus-app-') && n !== CACHE);
		let keep = '';
		try {
			keep = (await (await caches.open('fundus-meta')).match('/last-version').then((r) => (r ? r.text() : ''))) || '';
		} catch (e) {
			keep = '';
		}
		await Promise.all(names.filter((n) => n !== keep).map((n) => caches.delete(n)));
		try {
			await (await caches.open('fundus-meta')).put('/last-version', new Response(CACHE));
		} catch (e) {
			// not kept: the next update clears all older stores
		}
		await self.clients.claim();
		await tellClients({ type: 'fundus-activated', version: VERSION });
	})());
});

self.addEventListener('message', (event) => {
	const d = event.data || {};
	if (d.type === 'fundus-check' && d.path) {
		event.waitUntil(recheck(d.path));
	} else if (d.type === 'fundus-clear') {
		// Sign-out: nothing of this user stays on the device.
		event.waitUntil(caches.keys().then((names) => Promise.all(
			names.filter((n) => n.startsWith('fundus-app-')).map((n) => caches.delete(n)))));
	}
});

/*
 * Android: shared to Fundus from another app (manifest share_target, POST with photos): kept in the
 * cache "fundus-share" (photos and any text), then the app page opens with ?shared=1 and takes them.
 */
async function shareTarget(req, url) {
	try {
		const fd = await req.formData();
		await caches.delete('fundus-share');
		const c = await caches.open('fundus-share');
		const base = BASE + '__share/';
		const meta = { title: String(fd.get('share_title') || ''), text: String(fd.get('share_text') || ''), url: String(fd.get('share_url') || ''), files: [] };
		let i = 0;
		for (const f of fd.getAll('photos')) {
			if (f && typeof f === 'object' && f.size) {
				const key = self.location.origin + base + (i++);
				await c.put(key, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || '') } }));
				meta.files.push(key);
			}
		}
		await c.put(self.location.origin + base + 'meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
	} catch (e) {
		// nothing kept: the app opens as usual
	}
	return Response.redirect(url.pathname + '?shared=1', 303);
}

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method === 'POST' && isPage(new URL(req.url))) {
		event.respondWith(shareTarget(req, new URL(req.url)));
		return;
	}
	if (req.method !== 'GET') {
		return;
	}
	const url = new URL(req.url);
	if (url.origin !== self.location.origin) {
		return;
	}
	if (req.mode === 'navigate' && isPage(url)) {
		event.respondWith(handlePage(event));
	} else if (isAsset(url)) {
		event.respondWith(handleAsset(event));
	}
});
