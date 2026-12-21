//@@ collect.js – kinds, photo rules, "collected" between windows, MiniMark offline
/**
 * Fundus – the "collect" dialog (used by the app and by the web page alike).
 *
 * The page brings the frame in its own style (app: bottom sheet, web page: dialog window) with a
 * title, a close button and two buttons below; this file fills the body and drives the buttons.
 *
 * Like the Joplin and Obsidian web clippers: every clip is one Markdown file in a folder of the
 * user's choice, with title, source, date and tags in its front matter. Kinds: note, link,
 * selection (marked text), simplified page (main content), complete page, document (uploaded).
 * The folder field shows the folders used lately; typing searches folders; a new name makes a
 * new folder (without "/" in /Fundus, with "/" exactly there).
 */
(function () {
	'use strict';

	const KINDS = [
		['note', 'Note'], ['link', 'Link'], ['clip', 'Selection'], ['page', 'Simplified page'], ['full', 'Complete page'], ['doc', 'Document'], ['photo', 'Photos'],
		// a folder's documents into a filing binder (1.2.7.58, Jo: behind the "+" too – before in the settings sheet)
		['file', 'File a folder'],
	];
	const KIND_KEY = 'fundus.collect.kind';

	/*
	 * Photos are embedded by the same rule as the pictures of collected web pages – the server's rule,
	 * handed to the page as data-photo-rule="width,height,quality" (CollectService::EMBED_*).
	 */
	const PHOTO = (function () {
		const n = document.querySelector('[data-photo-rule]');
		const v = String((n && n.dataset.photoRule) || '1200,1600,78').split(',').map(Number);
		return { w: v[0] || 1200, h: v[1] || 1600, q: (v[2] || 78) / 100 };
	}());
	const PHOTO_FILE = /\.(jpe?g|png|gif|webp|heic|heif|avif|tiff?)$/i;
	const DOCMODE_KEY = 'fundus.collect.docmode';   // a document: 'orig' (as it is) or 'clip' (converted)
	const NEWS_KEY = 'fundus.collected';

	/*
	 * "Something was collected" for every open Fundus window of this browser (the app, the
	 * Fundus page in Nextcloud, the little window of the bookmarklet): BroadcastChannel, and the
	 * storage event as a fallback for browsers without it. The window itself is told directly.
	 */
	function announce(r) {
		const msg = { t: Date.now(), path: r && r.path };
		try {
			if (window.BroadcastChannel) {
				const ch = new BroadcastChannel('fundus');
				ch.postMessage({ collected: msg });
				ch.close();
			}
		} catch (e) {
			// no channel: the storage event below
		}
		try {
			localStorage.setItem(NEWS_KEY, JSON.stringify(msg));
		} catch (e) {
			// private mode: only this window knows
		}
	}

	/** Calls fn when another Fundus window of this browser has collected something. */
	window.FundusCollected = function (fn) {
		let last = 0;
		const once = (m) => {
			if (m && m.t && m.t !== last) {
				last = m.t;
				fn(m);
			}
		};
		try {
			if (window.BroadcastChannel) {
				new BroadcastChannel('fundus').addEventListener('message', (e) => once(e.data && e.data.collected));
			}
		} catch (e) {
			// storage event only
		}
		window.addEventListener('storage', (e) => {
			if (e.key === NEWS_KEY && e.newValue) {
				try {
					once(JSON.parse(e.newValue));
				} catch (x) {
					// ignore
				}
			}
		});
	};

	/**
	 * @param {object} o
	 *   body       element the form goes into
	 *   save       main button (Collect / Done)
	 *   cancel     second button (Cancel)
	 *   show(on)   opens / closes the page's frame
	 *   request    (method, path, data) => Promise<json>; errors carry the server's message
	 *   dav        WebDAV address of the user's files (…/remote.php/dav/files/<user>)
	 *   token      (fresh) => Promise<string> security token for uploads (fresh: asked anew, after signing in again)
	 *   reauth     () => Promise<bool> signs in again after an upload was refused (401); true: try once more
	 *   tr         (text, vars) => translated text
	 *   openFile   (hit) => void  shows a file (the new clip) – the dialog is closed before
	 *   saved      (result) => void  after a clip was collected (e.g. refresh the list)
	 */
	/*
	 * The user's tags, shared by the collect dialog and the properties panel: loaded once per page and
	 * kept in the browser (localStorage, per user), so the first suggestions show at once; refreshed
	 * in the background when older than a minute. tags: [{tag, n}] (most used first), recent: the
	 * recently used ones (newest first).
	 */
	window.FundusTags = window.FundusTags || (function () {
		const TTL = 60000;
		let req = null;
		let key = 'fundus.tags';
		let data = null;
		let at = 0;
		let pending = null;
		const save = () => {
			try {
				localStorage.setItem(key, JSON.stringify(data));
			} catch (e) {
				// not kept: loaded again next time
			}
		};
		const load = () => {
			if (!req) {
				return Promise.resolve(data || { tags: [], recent: [] });
			}
			if (!pending) {
				pending = req('GET', '/api/tags').then((r) => {
					data = { tags: r.tags || [], recent: r.recent || [] };
					at = Date.now();
					save();
					return data;
				}).catch(() => data || { tags: [], recent: [] }).finally(() => {
					pending = null;
				});
			}
			return pending;
		};
		return {
			/** request: (method, path) => Promise<json>; uid keeps users of one browser apart. */
			use(request, uid) {
				if (req) {
					return;
				}
				req = request;
				key = 'fundus.tags.' + (uid || '');
				try {
					const c = JSON.parse(localStorage.getItem(key) || 'null');
					if (c && Array.isArray(c.tags)) {
						data = { tags: c.tags, recent: Array.isArray(c.recent) ? c.recent : [] };
					}
				} catch (e) {
					// none kept
				}
			},
			/** The list: at once when known (and refreshed behind when old), else loaded. */
			get() {
				if (data && Date.now() - at < TTL) {
					return Promise.resolve(data);
				}
				if (data) {
					load();
					return Promise.resolve(data);
				}
				return load();
			},
			/** Tags just used: to the front of the recent ones at once; the server list follows. */
			used(tags) {
				const list = (tags || []).map((t) => String(t).trim()).filter((t) => t !== '');
				if (!list.length) {
					return;
				}
				data = data || { tags: [], recent: [] };
				const low = list.map((t) => t.toLowerCase());
				data.recent = list.concat(data.recent.filter((t) => !low.includes(String(t).toLowerCase()))).slice(0, 30);
				list.forEach((t) => {
					if (!data.tags.some((x) => x.tag.toLowerCase() === t.toLowerCase())) {
						data.tags.push({ tag: t, n: 1 });
					}
				});
				save();
				at = 0;   // the server's counts on the next look
			},
		};
	}());

	/*
	 * MiniMark keeps itself in its own offline store (its service worker, scope …/minimark/). After an
	 * update the old version would answer first and the new one take over only a few files later.
	 * MiniMark only changes with a new Fundus package: so once per Fundus version and device (app and
	 * page alike) Fundus fetches MiniMark anew and takes it at once; until the next package nothing is
	 * checked. A note frame that stays silent (an old MiniMark without notes) triggers the same.
	 * (1.0.3.35–43 did this already; on the iPhone clips then opened slowly, because MiniMark's worker
	 * also passed the clip files through – fixed in MiniMark 1.3.8 (23), so it is back since 1.0.3.49.)
	 */
	/*
	 * Switches show their new state at once (1.1.1.51, Jo); the server gets the changes one after
	 * the other, in the order they were made – none is lost, also with quick taps on several.
	 * push(task, key, drained): task() runs when all before it are done; drained() (one per key)
	 * runs once nothing is waiting any more. One queue for every switch of the app and the page.
	 */
	window.FundusSend = (function () {
		let tail = Promise.resolve();
		let waiting = 0;
		const drains = new Map();
		function push(task, key, drained) {
			waiting++;
			if (key && drained) {
				drains.set(key, drained);
			}
			const run = tail.then(() => task());
			tail = run.catch(() => {}).then(() => {
				if (--waiting === 0) {
					const list = [...drains.values()];
					drains.clear();
					list.forEach((f) => {
						try {
							f();
						} catch (e) {
							// one caller's error does not stop the others
						}
					});
				}
			});
			return run;
		}
		return { push, busy: () => waiting > 0 };
	}());

