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
	 * handed to the page as data-photo-rule="width,height,quality,bytes" (CollectService::EMBED_*, roomFor: how large a clip may be).
	 */
	const PHOTO = (function () {
		const n = document.querySelector('[data-photo-rule]');
		const v = String((n && n.dataset.photoRule) || '1200,1600,78').split(',').map(Number);
		return { w: v[0] || 1200, h: v[1] || 1600, q: (v[2] || 78) / 100, room: v[3] || 0 };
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
	 * Tag suggestions under a field – the one door for the collect dialog and the properties (1.3.3.17; before, two that
	 * looked alike and were kept alike by hand). Into the field: the tags used lately, none chosen yet, so Enter does what
	 * it does without a list. Typing: the tags that begin with the letters, then those that contain them, eight at most.
	 * ↑ ↓ choose, Enter or a tap takes, Esc closes the list only (not the dialog or viewer around it).
	 *   o: input, box (the list, given by the caller), tr,
	 *      word()   the word being typed – the whole field, or what follows the last comma
	 *      have()   the tags there already: not offered again
	 *      pick(tag) one was taken; the caller puts it in, then calls show() for the next
	 *      fresh    a tag that does not exist yet can be made: "Create …" at the end, and the first line is chosen
	 *      intoView the opening list is scrolled into sight (a dialog whose buttons would hide it)
	 *   → { show, hide, isOpen }. A dialog of the browser's own (the Fundus page) hears Esc before the field does:
	 *     what closes it asks isOpen() first – else the whole dialog went, with what had been written (up to 1.3.3.16)
	 */
	window.FundusTagSuggest = function (o) {
		const { input, box } = o;
		const low = (x) => String(x).toLowerCase();
		let list = [];
		let on = -1;
		let seq = 0;
		const hide = () => {
			seq++;   // an answer still on its way does not open it again
			box.hidden = true;
			list = [];
			on = -1;
		};
		const draw = () => {
			box.textContent = '';
			list.forEach((x, i) => {
				const line = (tag, cls, text) => {
					const n = document.createElement(tag);
					n.className = cls;
					n.textContent = text;
					return n;
				};
				const r = line('div', 'fx-props-opt' + (i === on ? ' fx-props-on' : ''), '');
				r.setAttribute('role', 'option');
				r.append(line('span', '', x.fresh ? o.tr('Create “{tag}”', { tag: x.tag }) : x.tag), line('span', 'fx-props-n', x.fresh ? '↩' : (x.n ? String(x.n) : '')));
				r.addEventListener('pointerdown', (e) => {
					e.preventDefault();   // the field keeps the focus (iPhone: the keyboard stays)
					o.pick(x.tag);
				});
				box.appendChild(r);
			});
			const was = box.hidden;
			box.hidden = list.length === 0;
			if (box.children[on]) {
				box.children[on].scrollIntoView({ block: 'nearest' });
			} else if (o.intoView && was && !box.hidden) {
				box.scrollIntoView({ block: 'nearest' });
			}
		};
		const show = async () => {
			const mine = ++seq;
			const d = await window.FundusTags.get();
			if (mine !== seq || document.activeElement !== input) {
				return;   // typed on, or gone elsewhere meanwhile
			}
			const word = o.word();
			const q = low(word);
			const have = new Set(o.have().map(low));
			on = -1;
			if (q === '') {
				const n = new Map(d.tags.map((x) => [low(x.tag), x.n]));
				list = d.recent.filter((t) => !have.has(low(t))).slice(0, 8).map((t) => ({ tag: t, n: n.get(low(t)) || 0 }));
			} else {
				const free = d.tags.filter((x) => !have.has(low(x.tag)) && (o.fresh || low(x.tag) !== q));
				list = free.filter((x) => low(x.tag).startsWith(q)).concat(free.filter((x) => !low(x.tag).startsWith(q) && low(x.tag).includes(q))).slice(0, 8);
				if (o.fresh) {
					if (!list.some((x) => low(x.tag) === q)) {
						list.push({ tag: word, n: 0, fresh: true });
					}
					on = 0;
				}
			}
			draw();
		};
		input.addEventListener('focus', show);
		input.addEventListener('input', show);
		input.addEventListener('pointerdown', () => {
			if (document.activeElement === input && box.hidden) {
				show();
			}
		});
		input.addEventListener('blur', () => setTimeout(() => {
			if (document.activeElement !== input) {
				hide();
			}
		}, 150));
		// asked before the dialog's own keys (Enter collects, Esc closes)
		input.addEventListener('keydown', (e) => {
			if (box.hidden || !list.length || e.isComposing) {
				return;
			}
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				const d = e.key === 'ArrowDown' ? 1 : -1;
				on = on < 0 ? (d > 0 ? 0 : list.length - 1) : (on + d + list.length) % list.length;
				draw();
			} else if (e.key === 'Enter' && on >= 0) {
				e.preventDefault();
				e.stopImmediatePropagation();
				o.pick(list[on].tag);
			} else if (e.key === 'Escape') {
				e.preventDefault();
				e.stopImmediatePropagation();
				hide();
			}
		});
		return { show, hide, isOpen: () => !box.hidden };
	};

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

	/*
	 * Favourites (1.1.1.56, rebuilt – Jo: "eine nachhaltige Lösung"): ONE store for the app and the
	 * Nextcloud page. No star keeps a state of its own; every star (list, lists kept for Back, player,
	 * music bar, viewer, document window, album stars) is drawn from the store.
	 *
	 * - srv: what the server said for each file, with the server's stand number (rev, PinService::rev).
	 *   An answer older than what is known for a file is ignored for it.
	 * - ops: the taps not saved yet, in order. What a star shows = the server's word with the open
	 *   taps laid over it. A tap the server refuses just leaves ops: the star shows the server's word
	 *   again, later taps on it stay.
	 * - albums are counted from their songs: the server sends each album's song ids (album rows, the
	 *   opened album) and each song's album key (ak).
	 * Elements drawn from the store carry the class fx-bound and their own fxPaint(); paint(root)
	 * draws them all anew, onChange(fn) tells the rest (viewer, music bar, player).
	 */
	window.FundusFav = (function () {
		const STAR = '<path d="M12 2.8l2.75 6.1 6.65.6-5.05 4.4 1.5 6.5L12 17l-5.85 3.4 1.5-6.5L2.6 9.5l6.65-.6z"/>';
		const SP = 'M12 4.5l2.3 4.7 5.2.7-3.8 3.6.9 5.1L12 16.2l-4.6 2.4.9-5.1-3.8-3.6 5.2-.7z';
		let clipN = 0;

		// ------------------------------------------------------------------ the store
		const srv = new Map();    // file id -> { on, rev }
		const akOf = new Map();   // file id -> album key
		const ops = [];           // taps not saved yet: { id, on }, { key, ids:Set, on } (an album) or { many, ids:Set, on } (a selection)
		const watchers = [];
		let cfg = { post: null, error: () => {}, saved: () => {} };
		let painting = false;

		function serverSet(id, on, rev) {
			id = Number(id);
			if (!(id > 0)) {
				return;
			}
			const r = Number(rev) || 0;
			const c = srv.get(id);
			if (c && r < c.rev) {
				return;   // an older answer than the one known for this file
			}
			srv.set(id, { on: !!on, rev: r });
		}
		/** What the star of a file shows: the server's word, the open taps laid over it. */
		function isOn(id, fallback) {
			id = Number(id);
			const c = srv.get(id);
			let v = c ? c.on : !!fallback;
			const k = akOf.get(id);
			for (const op of ops) {
				if (op.id === id || (op.ids && (op.ids.has(id) || (k !== undefined && op.key === k)))) {
					v = op.on;
				}
			}
			return v;
		}
		/** An album's star from its songs: { favs, count }; fb: the server's numbers when it sent no ids. */
		function albumState(key, ids, fb) {
			if (ids && ids.length) {
				return { favs: ids.filter((id) => isOn(id)).length, count: ids.length };
			}
			const out = { favs: (fb && fb.favs) || 0, count: (fb && fb.count) || 0 };
			ops.forEach((op) => {
				if (op.ids && op.key === key) {
					out.favs = op.on ? out.count : 0;
				}
			});
			return out;
		}
		/** All stars drawn anew (soon, once for many changes) and the rest told. */
		function notify() {
			if (painting) {
				return;
			}
			painting = true;
			Promise.resolve().then(() => {
				painting = false;
				paint(document);
				watchers.forEach((f) => {
					try {
						f();
					} catch (e) {
						// one watcher's error does not stop the others
					}
				});
			});
		}
		function paint(root) {
			if (!root) {
				return;
			}
			if (root.classList && root.classList.contains('fx-bound') && root.fxPaint) {
				root.fxPaint();
			}
			root.querySelectorAll('.fx-bound').forEach((el) => {
				if (el.fxPaint) {
					el.fxPaint();
				}
			});
		}
		/** A list from the server: what it says of each file, with its stand number. */
		function learn(data, albumKey) {
			if (!data || !Array.isArray(data.hits)) {
				return;
			}
			const rev = data.favRev || 0;
			const album = (key, ids, pins) => {
				const on = new Set((pins || []).map(Number));
				(ids || []).forEach((id) => {
					akOf.set(Number(id), key);
					serverSet(id, on.has(Number(id)), rev);
				});
			};
			data.hits.forEach((h) => {
				if (h.type === 'album') {
					if (h.album && h.album.ids) {
						album(h.album.key, h.album.ids, h.album.pins);
					}
					return;   // its own file id stands for the album, not for one song
				}
				if (h.fileId > 0) {
					serverSet(h.fileId, h.pinned, rev);
					if (h.ak) {
						akOf.set(Number(h.fileId), h.ak);
					}
				}
			});
			if (albumKey && data.albumFavs && data.albumFavs.ids) {
				album(albumKey, data.albumFavs.ids, data.albumFavs.pins);
			}
			notify();
		}
		/** One file's answer (the viewer opened from elsewhere). */
		function learnOne(id, on, rev) {
			serverSet(id, on, rev || 0);
			notify();
		}
		/** A tap: shown at once, saved in order; the server's answer becomes the file's word. */
		function send(op) {
			ops.push(op);
			notify();
			const post = cfg.post;
			window.FundusSend.push(async () => {
				try {
					const r = op.id ? await post('/api/pin', { id: op.id, on: op.on }) : op.many ? await post('/api/pin/many', { ids: [...op.ids], on: op.on }) : await post('/api/pin/album', { album: op.key, on: op.on });
					const rev = (r && r.rev) || Date.now() * 1000;
					if (op.id) {
						serverSet(op.id, !!(r && r.pinned), rev);
					} else {
						((r && r.ids) || []).forEach((id) => {
							if (op.key) {
								akOf.set(Number(id), op.key);
							}
							serverSet(id, op.on, rev);
						});
					}
				} catch (e) {
					cfg.error(e);   // refused: its star shows the server's word again
				}
				ops.splice(ops.indexOf(op), 1);
				notify();
			}, 'fav', () => cfg.saved());
		}
		function toggleFile(id, fallback) {
			send({ id: Number(id), on: !isOn(id, fallback) });
		}
		function toggleAlbum(key, ids, fb) {
			const s = albumState(key, ids, fb);
			send({ key, ids: new Set((ids || []).map(Number)), on: !(s.count > 0 && s.favs >= s.count) });
		}
		/** A selection (1.3.5.13): all of them at once, on or off. */
		function setMany(ids, on) {
			send({ many: true, ids: new Set(ids.map(Number)), on });
		}
		/** The key of a list row without its favourite marks: a star switched never makes a row anew. */
		function rowKey(h, marks) {
			return JSON.stringify([h, marks], (k, v) => (k === 'pinned' || k === 'favs' || k === 'pins' ? undefined : v));
		}

		// ------------------------------------------------------------------ drawing
		/*
		 * The star at the corner of a picture (1.1.1.11 albums; every entry 1.1.1.32; the Nextcloud
		 * page and the player's cover 1.1.1.35; corner cut 1.1.1.48): grey outline (CSS
		 * .fx-favstar-line), gold when a favourite, empty when not, half for an album with some.
		 */
		function starSvg(part) {
			const id = 'fxfh' + (++clipN);
			const big = ' transform="translate(12 12) scale(1.28) translate(-12 -12)"';   // a little smaller (1.1.1.49)
			return '<svg viewBox="0 0 24 24" aria-hidden="true">'
				+ (part <= 0 ? '<path' + big + ' d="' + SP + '" fill="none" class="fx-favstar-line"/>'
					: part >= 1 ? '<path' + big + ' d="' + SP + '" fill="#d4b04a" class="fx-favstar-line" paint-order="stroke"/>'
					: '<defs><clipPath id="' + id + '"><rect x="0" y="0" width="12" height="24"/></clipPath></defs>'
					+ '<path' + big + ' d="' + SP + '" fill="none" class="fx-favstar-line"/>'
					+ '<path' + big + ' clip-path="url(#' + id + ')" d="' + SP + '" fill="#d4b04a"/>')
				+ '</svg>';
		}
		function star(part, title) {
			const s = document.createElement('span');
			s.className = 'fx-favstar';
			if (title) {
				s.title = title;
			}
			s.innerHTML = starSvg(part);
			s.fxPart = part;
			return s;
		}
		/** A star drawn anew – only when it changed (no flicker, no lost hover). */
		function paintStar(s, part) {
			if (s.fxPart === part) {
				return;
			}
			s.fxPart = part;
			s.innerHTML = starSvg(part);
			s.classList.toggle('fx-off', part <= 0);
		}
		/** A star that takes a tap or click (not the row's): go() at once, every tap. */
		function tappable(s, go, swipeable) {
			s.classList.add('fx-tap');
			s.setAttribute('role', 'button');
			s.tabIndex = 0;
			const run = (e) => {
				e.preventDefault();
				e.stopPropagation();   // not the row: no opening, no link
				go();
			};
			s.addEventListener('click', run);
			s.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					run(e);
				}
			});
			if (!swipeable) {
				// a press on the star starts no swipe or drag of the row
				s.addEventListener('pointerdown', (e) => e.stopPropagation());
			}
		}
		/** el drawn from the store: now and at every change (paint). */
		function bind(el, draw) {
			el.classList.add('fx-bound');
			el.fxPaint = draw;
			draw();
			return el;
		}
		/*
		 * A list entry's picture or badge with its corner cut out and a star in it (1.1.1.48, Jo): gold
		 * for a favourite, empty when not (an album: full, half, empty). With tap: the star switches – a
		 * file in or out of the favourites, an album all its songs.
		 */
		function box(h, pic, tr, fmtN, tap) {
			const isAlbum = h.type === 'album' && !!h.album;
			if (!isAlbum && !(h.fileId > 0)) {
				return pic;
			}
			const b = document.createElement('span');
			b.className = 'fx-favbox fx-notch';
			b.appendChild(pic);
			const s = star(0, '');
			s.fxPart = -1;
			b.appendChild(s);
			const ids = isAlbum ? h.album.ids : null;
			const fb = isAlbum ? { favs: h.album.favs || 0, count: h.album.count || 0 } : null;
			const state = () => {
				if (isAlbum) {
					const a = albumState(h.album.key, ids, fb);
					return { n: a.favs, all: a.count > 0 && a.favs >= a.count, count: a.count };
				}
				const on = isOn(h.fileId, h.pinned);
				return { n: on ? 1 : 0, all: on, count: 1 };
			};
			if (tap) {
				// the star switches, with a finger-sized area around it (1.1.2.56, Jo: the whole picture was
				// too much; 1.1.1.58 had made it so because the small star alone was hard to hit). A swipe
				// starting on it still swipes the row (the swipe takes its click).
				tappable(s, () => (isAlbum ? toggleAlbum(h.album.key, ids, fb) : toggleFile(h.fileId, h.pinned)), true);
			}
			return bind(b, () => {
				const { n, all, count } = state();
				paintStar(s, !n ? 0 : all ? 1 : 0.5);
				const t = tap ? (isAlbum ? tr(all ? 'Remove the album from favorites' : 'Add the whole album to favorites')
					: tr(n ? 'Remove from favorites' : 'Add to favorites'))
					: !n ? '' : !isAlbum ? tr('Favorite') : all ? tr('All songs are favourites')
						: tr('{n} of {m} songs are favourites', { n: fmtN(n), m: fmtN(count) });
				const el = s;
				if (el.title !== t) {
					el.title = t;
					if (tap) {
						el.setAttribute('aria-label', t);
					}
				}
			});
		}
		/*
		 * The star of a whole album as a button (1.1.1.36; the look of the pictures' stars 1.1.1.50):
		 * the opened album's count line (app, page) and the page's album rows. All its songs
		 * favourites – or, when all are, none.
		 */
		function albumButton(key, ids, fb, tr, cls) {
			const b = document.createElement('span');
			b.className = cls + ' fx-albumpin';
			b.setAttribute('role', 'button');
			b.tabIndex = 0;
			const s = star(0, '');
			s.fxPart = -1;
			b.appendChild(s);
			const go = (e) => {
				e.preventDefault();
				e.stopPropagation();   // not the row's link
				toggleAlbum(key, ids, fb);
			};
			b.addEventListener('click', go);
			b.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					go(e);
				}
			});
			return bind(b, () => {
				const a = albumState(key, ids, fb);
				const all = a.count > 0 && a.favs >= a.count;
				paintStar(s, all ? 1 : a.favs > 0 ? 0.5 : 0);
				b.classList.toggle('fx-pinned', all);
				b.classList.toggle('fx-pinhalf', !all && a.favs > 0);
				const t = tr(all ? 'Remove the album from favorites' : 'Add the whole album to favorites');
				b.title = t;
				b.setAttribute('aria-label', t);
				b.setAttribute('aria-pressed', all ? 'true' : a.favs > 0 ? 'mixed' : 'false');
			});
		}
		const svg = (cls, size, fill) => '<svg class="' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" stroke="currentColor"'
			+ ' stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" fill="' + fill + '">' + STAR + '</svg>';
		return {
			init: (o) => {
				cfg = Object.assign(cfg, o);
			},
			icons: (size) => svg('fa-pin-o', size, 'none') + svg('fa-pin-f', size, 'currentColor'),
			mark: (size) => svg('fa-pin-mark', size, 'currentColor'),
			isOn,
			albumState,
			learn,
			learnOne,
			toggleFile,
			toggleAlbum,
			setMany,
			rowKey,
			bind,
			paint,
			onChange: (f) => watchers.push(f),
			busy: () => ops.length > 0,
			box,
			star,
			paintStar,
			albumButton,
		};
	}());

	/**
	 * What the search field took over from the filter (ext:, ordner:, after:, before: – 1.1.1.99),
	 * as one line above the list: "From the search field: PDF · /Scans · from 1.1.2025". Both the
	 * app and the Fundus page.
	 */
	window.FundusOverride = function (ov, tr) {
		if (!ov) {
			return '';
		}
		const kinds = { pdf: 'PDF', image: tr('Images'), video: tr('Videos'), audio: tr('Music & audio'), media: tr('Images & videos'),
			office: tr('Office'), text: tr('Text & Markdown'), code: 'Code', clip: 'Clip', mail: tr('E-mail'), folder: tr('Folders') };
		const day = (iso) => {
			const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
			return m ? (+m[3]) + '.' + (+m[2]) + '.' + m[1] : iso;
		};
		const parts = [];
		if (ov.type && ov.type.length) {
			parts.push(ov.type.map((k) => kinds[k] || k).join(', '));
		}
		if (ov.folder) {
			parts.push(ov.folder);
		}
		if (ov.from) {
			parts.push(tr('from {date}', { date: day(ov.from) }));
		}
		if (ov.to) {
			parts.push(tr('until {date}', { date: day(ov.to) }));
		}
		return parts.length ? tr('From the search field: {what}', { what: parts.join(' · ') }) : '';
	};

	/**
	 * One mail from a mail account (1.1.1.120), as the server fetched it from the mail server:
	 * subject, sender, recipients, date, account and folder, its attachments (a tap downloads one,
	 * opts.attachmentUrl(id, part)), then the text – the HTML version in a sandboxed frame without scripts and without
	 * anything loaded from outside (the server put a policy into it), or the plain text. With both,
	 * a switch "HTML | Text". Both the app's viewer and the Fundus page. opts.highlight(node, text):
	 * the plain text with the search words marked.
	 */
	// outlined icons as in the viewer bar (1.1.1.127): paper clip, picture
	const MAIL_ICONS = {
		clip: '<path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
		chevron: '<path d="M6 9l6 6 6-6"/>',
		picture: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.6" cy="9.6" r="1.7"/><path d="M21 15.5l-4.6-4.6a1.6 1.6 0 0 0-2.3 0L5.5 19.5"/>',
	};
	const mailIcon = (name, size) => {
		const ns = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', String(size || 16));
		svg.setAttribute('height', String(size || 16));
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '1.8');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		svg.classList.add('fx-mail-ico');
		svg.innerHTML = MAIL_ICONS[name] || '';
		return svg;
	};
	const FundusMail = window.FundusMail = {
		/** An outlined icon (clip, picture) – also for the lists: a mail with attachments. */
		icon: mailIcon,
		/**
		 * A word found in a folded head (1.1.5.2): the head opens, so the mark is in sight. Called by the
		 * find code of the app and of the Nextcloud page after marking the head.
		 */
		openHead(root) {
			(root || document).querySelectorAll('.fx-mail-head.fx-folded').forEach((h) => {
				if (h.querySelector('.fx-mail-meta mark')) {
					h.classList.remove('fx-folded');
					const b = h.querySelector('.fx-mail-fold');
					if (b) {
						b.setAttribute('aria-expanded', 'true');
					}
				}
			});
		},
		/**
		 * The dot of a mail not read yet (1.1.2.80, Jo): orange as MiniMark's "changed" dot, top right in its
		 * card – both lists. null for a read mail.
		 */
		unreadDot(h, tr) {
			if (!h || !h.mail || !h.mail.unread) {
				return null;
			}
			const d = document.createElement('span');
			d.className = 'fx-unread';
			d.dataset.fid = String(h.fileId);
			d.title = tr ? tr('Not read yet') : '';
			return d;
		},
		/** Opened = read: the dot goes at once, everywhere it shows; the list's data says so too. */
		read(fileId, hits) {
			document.querySelectorAll('.fx-unread[data-fid="' + String(Number(fileId)) + '"]').forEach((n) => n.remove());
			(hits || []).forEach((x) => {
				if (x && x.mail && Number(x.fileId) === Number(fileId)) {
					x.mail.unread = false;
				}
			});
		},
		render(box, m, tr, opts) {
			opts = opts || {};
			const el = (tag, cls, text) => {
				const n = document.createElement(tag);
				if (cls) {
					n.className = cls;
				}
				if (text !== undefined) {
					n.textContent = text;
				}
				return n;
			};
			const who = (list) => (list || []).map((a) => (a.name ? a.name + ' <' + a.mail + '>' : a.mail)).join(', ');
			const wrap = el('div', 'fx-mail');
			const head = el('div', 'fx-mail-head');
			// The head folds (1.1.5.2, Jo): subject and a short line (sender · date) stay; recipients, copy
			// and account show when open. Tap the subject line or the arrow; the choice is kept for every
			// mail (this browser).
			const FOLD_KEY = 'fundus.mail.headFolded';
			let folded = false;
			try {
				folded = localStorage.getItem(FOLD_KEY) === '1';
			} catch (e) { /* private mode */ }
			const top = el('div', 'fx-mail-top');
			top.appendChild(el('h2', 'fx-mail-subject', m.subject || '–'));
			const fold = el('button', 'fx-mail-fold');
			fold.type = 'button';
			fold.title = tr('Show or hide the mail head');
			fold.setAttribute('aria-label', fold.title);
			fold.appendChild(mailIcon('chevron', 18));
			top.appendChild(fold);
			head.appendChild(top);
			const setFold = (on, keep) => {
				head.classList.toggle('fx-folded', on);
				fold.setAttribute('aria-expanded', on ? 'false' : 'true');
				if (keep) {
					try {
						localStorage.setItem(FOLD_KEY, on ? '1' : '0');
					} catch (e) { /* private mode */ }
				}
			};
			top.addEventListener('click', (e) => {
				if (window.getSelection && String(window.getSelection()).length && e.target !== fold && !fold.contains(e.target)) {
					return;   // selecting the subject to copy it does not fold
				}
				setFold(!head.classList.contains('fx-folded'), true);
			});
			const firstFrom = (m.from || [])[0];
			const sumDate = m.date ? new Date(m.date * 1000).toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
			const sum = el('div', 'fx-mail-sum', [firstFrom ? (firstFrom.name || firstFrom.mail) : '', sumDate].filter(Boolean).join(' · '));
			sum.addEventListener('click', () => setFold(false, true));
			head.appendChild(sum);
			const rows = [[tr('Sender'), who(m.from)], [tr('Recipients'), who(m.to)], [tr('Copy to'), who(m.cc)],
				[tr('Date'), m.date ? new Date(m.date * 1000).toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''],
				[tr('Account'), (m.account || '') + (m.folder ? ' · ' + m.folder : '')]];
			const dl = el('dl', 'fx-mail-meta');
			rows.forEach(([k, v]) => {
				if (v) {
					dl.appendChild(el('dt', '', k));
					dl.appendChild(el('dd', '', v));
				}
			});
			head.appendChild(dl);
			setFold(folded, false);
			if (m.attachments && m.attachments.length) {
				const at = el('div', 'fx-mail-att');
				m.attachments.forEach((a) => {
					const kb = a.size > 0 ? ' (' + (a.size >= 1048576 ? (a.size / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(a.size / 1024)) + ' KB') + ')' : '';
					let pill;
					if (a.part && opts.attachmentUrl) {
						// a tap downloads it the browser's own way, fetched from the mail server now (1.1.1.124)
						pill = el('a', 'fx-mail-pill fx-mail-attone');
						// PDFs and pictures open in a new browser tab, everything else downloads (1.1.1.128, Jo)
						const view = /\.(pdf|png|jpe?g|gif|webp)$/i.test(a.name || '') || /^(application\/pdf|image\/(png|jpe?g|gif|webp))$/i.test(a.type || '');
						const url = opts.attachmentUrl(m.id, a.part);
						pill.href = url + (view ? '&view=1' : '');
						if (view) {
							pill.target = '_blank';
							pill.rel = 'noopener';
							pill.title = tr('Open');
							if (opts.openAttachment) {
								// the page's own viewer (1.1.1.132): the link stays for a new tab (Cmd-click, long press)
								pill.addEventListener('click', (e) => {
									if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
										return;
									}
									e.preventDefault();
									opts.openAttachment(a, url);
								});
							}
						} else {
							pill.setAttribute('download', a.name);
							pill.title = tr('Download');
						}
					} else {
						pill = el('span', 'fx-mail-pill fx-mail-attone');
					}
					pill.append(mailIcon('clip'), el('span', '', a.name + kb));
					at.appendChild(pill);
				});
				head.appendChild(at);
			}
			wrap.appendChild(head);
			const body = el('div', 'fx-mail-body');
			let watch = null;
			const pictures = { on: !!m.imagesAuto };   // pictures from the internet: loaded (stays when switching)
			const showText = () => {
				body.textContent = '';
				if (watch) {
					watch.disconnect();
				}
				const pre = el('pre', 'fx-mail-text');
				if (opts.highlight) {
					opts.highlight(pre, m.text || '');
				} else {
					pre.textContent = m.text || '';
				}
				FundusMail.linkify(pre);
				// the find bar writes the text anew (with its marks): the links again (1.1.1.124)
				watch = new MutationObserver(() => {
					watch.disconnect();
					FundusMail.linkify(pre);
					watch.observe(pre, { childList: true });
				});
				watch.observe(pre, { childList: true });
				body.appendChild(pre);
				return pre;
			};
			const showHtml = () => {
				body.textContent = '';
				const fr = document.createElement('iframe');
				fr.className = 'fx-mail-frame';
				// The mail's own scripts never run. Before 1.2.4.2 that was the sandbox alone (no allow-scripts) –
				// but Safari then ran none of Fundus' own listeners in the frame either: a pinch over an HTML
				// mail zoomed the whole app (Jo), links, the height and the scroll guard below were dead there.
				// Now the frame may run Fundus' listeners, and the mail's scripts are stopped by the policy at
				// the very top of the document the server builds (MailService::safeHtml: default-src 'none',
				// so no script of any kind – inline, handler attribute or javascript: link) after it has
				// already taken scripts, handlers and javascript: links out; the page's own policy applies
				// too. Without that policy at the top (anything not built by safeHtml) the old sandbox stays.
				// No allow-forms, no allow-top-navigation: the mail can neither send forms nor lead the app away.
				const guarded = /^<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';/.test(m.html);
				fr.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox' + (guarded ? ' allow-scripts' : ''));
				fr.setAttribute('referrerpolicy', 'no-referrer');
				fr.setAttribute('aria-label', m.subject || '');
				// A mail wider than the window (newsletters with a fixed width) is made smaller until it
				// fits, like mail apps do – before, it was cut off on the right and could not be zoomed out
				// (1.1.1.124). The frame gets the height of what it shows.
				const fit = () => {
					try {
						const d = fr.contentDocument;
						if (!d || !d.documentElement || !d.body) {
							return;
						}
						const html = d.documentElement;
						const b = d.body;
						b.style.transform = '';
						b.style.width = '';
						html.style.overflowX = '';
						// the frame never scrolls on its own (1.1.2.27, Jo: on the iPhone the head stayed and
						// the end of the mail could not be reached – the frame had scrolled inside itself
						// after its content grew): it is as tall as its content, the view scrolls
						html.style.overflowY = 'hidden';
						const avail = fr.clientWidth;
						const w = Math.max(html.scrollWidth, b.scrollWidth);
						const h = html.scrollHeight;
						if (avail > 0 && w > avail + 2) {
							const r = avail / w;
							const mx = parseFloat(d.defaultView.getComputedStyle(b).marginLeft) || 0;
							b.style.width = (w - 2 * mx) + 'px';
							b.style.transformOrigin = '0 0';
							b.style.transform = 'scale(' + r + ')';
							html.style.overflowX = 'hidden';
							fr.style.height = Math.max(120, Math.ceil(h * r) + 4) + 'px';
						} else {
							fr.style.height = Math.max(120, h + 4) + 'px';
						}
					} catch (e) {
						fr.style.height = '70vh';
					}
				};
				const refit = () => {
					clearTimeout(fr._fit);
					fr._fit = setTimeout(fit, 120);
				};
				// pictures from the internet (1.1.1.125): the server gave their addresses as data-fx-src /
				// data-fx-bg (fetched through Fundus); they load at once or after a tap on the button
				const loadPictures = () => {
					try {
						const d = fr.contentDocument;
						d.querySelectorAll('[data-fx-src]').forEach((n) => {
							n.setAttribute('src', n.getAttribute('data-fx-src'));
							n.removeAttribute('data-fx-src');
						});
						d.querySelectorAll('[data-fx-bg]').forEach((n) => {
							n.setAttribute('background', n.getAttribute('data-fx-bg'));
							n.removeAttribute('data-fx-bg');
						});
						d.querySelectorAll('img').forEach((i) => i.addEventListener('load', refit));
					} catch (e) {
						// the frame is gone
					}
				};
				// The frame takes its height as soon as the mail's text is there – not only when every
				// picture has loaded ("load" can take seconds; meanwhile the frame was 200 px high and
				// scrolled inside itself: the header stayed, the end could not be reached – 1.1.2.27, Jo).
				// Any later growth (pictures, fonts, tables laid out late): the frame follows.
				let watched = null;
				const watch = () => {
					try {
						const d = fr.contentDocument;
						if (!d || !d.body || d === watched || !/srcdoc/.test(d.URL)) {
							return !!d && d === watched;
						}
						watched = d;
						if (opts.frameReady) {
							opts.frameReady(fr);   // the page may hook into the mail's document now (app: no page zoom)
						}
						fit();
						if (window.ResizeObserver) {
							new ResizeObserver(refit).observe(d.body);
						}
						if (d.fonts && d.fonts.ready) {
							d.fonts.ready.then(refit, () => {});
						}
						// a mail made smaller to fit keeps its full height inside: it must never be
						// scrolled there (the page around it scrolls)
						d.defaultView.addEventListener('scroll', () => {
							const se = d.scrollingElement;
							if (se && (se.scrollTop || se.scrollLeft)) {
								se.scrollTop = 0;
								se.scrollLeft = 0;
							}
						});
						return true;
					} catch (e) {
						return false;
					}
				};
				let early = 0;
				const watchEarly = () => {
					if (!watch() && fr.isConnected && ++early < 200) {
						setTimeout(watchEarly, 50);
					}
				};
				setTimeout(watchEarly, 0);
				fr.addEventListener('load', () => {
					watch();
					try {
						fr.contentDocument.querySelectorAll('img').forEach((i) => i.addEventListener('load', refit));
					} catch (e) {
						// nothing to watch
					}
					// a link in the mail: where the page wants it (the app: inside the app, 1.1.2.19); the
					// address goes over as it stands – the page decides what it may become
					if (opts.openLink) {
						try {
							fr.contentDocument.addEventListener('click', (e) => {
								const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
								if (a && opts.openLink(a.href)) {
									e.preventDefault();
								}
							}, true);
						} catch (e) {
							// the frame is gone
						}
					}
					if (pictures.on) {
						loadPictures();
					}
					fit();
					setTimeout(fit, 300);
					// search words marked here too, the find bar works in the HTML view (1.1.1.137)
					if (opts.highlightHtml) {
						try {
							const d = fr.contentDocument;
							const st = d.createElement('style');
							st.textContent = 'mark.fx-dm{background:#ffe066;color:inherit;border-radius:2px;padding:0 1px}mark.fx-dm.fa-mark-cur{background:#ff9f1a;outline:2px solid #ff9f1a}';
							(d.head || d.documentElement).appendChild(st);
							opts.highlightHtml(d);
						} catch (e) {
							// the frame is gone
						}
					}
				});
				if (m.images > 0 && !pictures.on) {
					const bar = el('div', 'fx-mail-pics');
					const bP = el('button', 'fx-mail-pill');
					bP.append(mailIcon('picture'), el('span', '', tr('Load pictures from the internet ({n})', { n: m.images })));
					bP.type = 'button';
					bP.title = tr('The sender then learns that you opened the mail.');
					bP.addEventListener('click', () => {
						pictures.on = true;
						m.picsLoaded = true;
						bar.remove();
						loadPictures();
					});
					bar.appendChild(bP);
					body.appendChild(bar);
				}
				const onResize = () => {
					if (!fr.isConnected) {
						window.removeEventListener('resize', onResize);
						return;
					}
					clearTimeout(fr._fit);
					fr._fit = setTimeout(fit, 150);
				};
				window.addEventListener('resize', onResize);
				fr.srcdoc = m.html;
				body.appendChild(fr);
			};
			let textNode = null;
			if (m.html && m.text) {
				const sw = el('div', 'fx-mail-switch');
				const bH = el('button', 'fx-mail-sw', 'HTML');
				const bT = el('button', 'fx-mail-sw', tr('Text'));
				bH.type = 'button';
				bT.type = 'button';
				const pick = (html) => {
					m.shown = html ? 'html' : 'text';   // for sending / printing what is seen (1.1.1.133)
					bH.classList.toggle('fx-on', html);
					bT.classList.toggle('fx-on', !html);
					if (html) {
						showHtml();
						textNode = null;
					} else {
						textNode = showText();
					}
					if (opts.onText) {
						opts.onText(textNode);
					}
				};
				bH.addEventListener('click', () => pick(true));
				bT.addEventListener('click', () => pick(false));
				sw.append(bH, bT);
				head.appendChild(sw);
				wrap.appendChild(body);
				// with search words: the text, where they are marked; otherwise the mail as it looks
				// the view chosen in the personal settings (1.1.1.131); 'auto': HTML, after a search the text
				pick(m.view === 'html' ? true : m.view === 'text' ? false : !opts.preferText);
			} else {
				wrap.appendChild(body);
				if (m.html) {
					showHtml();
				} else {
					textNode = showText();
				}
				if (opts.onText) {
					opts.onText(textNode);
				}
			}
			box.textContent = '';
			box.appendChild(wrap);
			return wrap;
		},
		/**
		 * Web addresses in a plain-text mail as links that open in the browser (1.1.1.124). Works on
		 * the text as it is shown, marks of search words included (a link may hold several).
		 */
		linkify(pre) {
			const full = pre.textContent;
			const re = /\b(?:https?:\/\/|www\.)[^\s<>"'\[\]{}|\\^`]+/gi;
			const found = [];
			let mm;
			while ((mm = re.exec(full)) !== null) {
				let url = mm[0];
				// punctuation at the end belongs to the sentence; a closing bracket only if it opens in the link
				while (/[.,;:!?'")\]]$/.test(url)) {
					if (url.endsWith(')') && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) {
						break;
					}
					url = url.slice(0, -1);
				}
				if (url.length > 8) {
					found.push([mm.index, mm.index + url.length, url]);
				}
			}
			// from the end, so the places before stay valid
			for (let i = found.length - 1; i >= 0; i--) {
				const [from, to, url] = found[i];
				const range = document.createRange();
				let pos = 0;
				let started = false;
				const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
				let n;
				while ((n = walker.nextNode())) {
					const len = n.nodeValue.length;
					if (!started && from < pos + len) {
						range.setStart(n, from - pos);
						started = true;
					}
					if (started && to <= pos + len) {
						range.setEnd(n, to - pos);
						break;
					}
					pos += len;
				}
				if (!started) {
					continue;
				}
				const a = document.createElement('a');
				a.href = /^www\./i.test(url) ? 'https://' + url : url;
				a.target = '_blank';
				a.rel = 'noopener noreferrer';
				a.className = 'fx-mail-link';
				a.appendChild(range.extractContents());
				range.insertNode(a);
			}
		},
		/**
		 * A mail as one web page (1.1.1.133) – to send, save or print: its header (subject, sender,
		 * recipients, date, account, attachment names) above the view shown (HTML or text). Pictures
		 * go in as data, so the page works anywhere; pictures from the internet only if loaded.
		 */
		async page(m, tr) {
			const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
			const who = (list) => (list || []).map((a) => (a.name ? a.name + ' <' + a.mail + '>' : a.mail)).join(', ');
			const date = m.date ? new Date(m.date * 1000).toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
			const rows = [[tr('Sender'), who(m.from)], [tr('Recipients'), who(m.to)], [tr('Copy to'), who(m.cc)], [tr('Date'), date],
				[tr('Account'), (m.account || '') + (m.folder ? ' · ' + m.folder : '')],
				[tr('Attachments'), (m.attachments || []).map((a) => a.name).join(', ')]];
			const head = '<div style="font:14px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#222;border-bottom:1px solid #ccc;margin:0 0 14px;padding:0 0 10px">'
				+ '<h1 style="font-size:20px;margin:0 0 8px">' + esc(m.subject || '–') + '</h1><table style="border-collapse:collapse">'
				+ rows.filter((r) => r[1]).map((r) => '<tr><td style="color:#777;padding:1px 14px 1px 0;vertical-align:top">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('')
				+ '</table></div>';
			const title = esc(m.subject || 'Mail');
			const useHtml = !!m.html && m.shown !== 'text' && !(m.view === 'text' && !m.shown);
			if (!useHtml) {
				return { name: m.subject || 'Mail', html: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + title + '</title></head><body style="margin:16px">' + head
					+ '<pre style="white-space:pre-wrap;word-break:break-word;font:14px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;margin:0">' + esc(m.text || '') + '</pre></body></html>' };
			}
			const doc = new DOMParser().parseFromString(m.html, 'text/html');
			const pics = !!(m.imagesAuto || m.picsLoaded);
			doc.querySelectorAll('[data-fx-src]').forEach((n) => {
				if (pics) {
					n.setAttribute('src', n.getAttribute('data-fx-src'));
				}
				n.removeAttribute('data-fx-src');
			});
			doc.querySelectorAll('[data-fx-bg]').forEach((n) => {
				if (pics) {
					n.setAttribute('background', n.getAttribute('data-fx-bg'));
				}
				n.removeAttribute('data-fx-bg');
			});
			const asData = async (u) => {
				try {
					const r = await fetch(u, { credentials: 'same-origin' });
					if (!r.ok) {
						return null;
					}
					const b = await r.blob();
					if (b.size > 5 * 1024 * 1024) {
						return null;
					}
					return await new Promise((res) => {
						const fr = new FileReader();
						fr.onload = () => res(String(fr.result));
						fr.onerror = () => res(null);
						fr.readAsDataURL(b);
					});
				} catch (e) {
					return null;
				}
			};
			const jobs = [];
			doc.querySelectorAll('img[src], [background]').forEach((n) => {
				const at = n.hasAttribute('src') && n.tagName === 'IMG' ? 'src' : 'background';
				const u = n.getAttribute(at) || '';
				if (u && !/^data:/i.test(u)) {
					jobs.push(asData(u).then((d) => {
						if (d) {
							n.setAttribute(at, d);
						} else {
							n.removeAttribute(at);
						}
					}));
				}
			});
			await Promise.all(jobs);
			doc.querySelectorAll('base').forEach((b) => b.remove());   // links: as they are, not into a new tab
			const t = doc.createElement('title');
			t.textContent = m.subject || 'Mail';
			doc.head.appendChild(t);
			doc.body.insertAdjacentHTML('afterbegin', head);
			return { name: m.subject || 'Mail', html: '<!DOCTYPE html>' + doc.documentElement.outerHTML };
		},
		/** Swipe to delete (1.1.2.23): the same gesture as for clips, with its own words. */
		swipeWords(h, tr) {
			const ask = h.mail ? 'Delete mail?' : h.type === 'clip' ? 'Delete clip?' : h.type === 'folder' ? 'Delete folder?' : 'Delete file?';
			return { label: tr('Delete'), ask: tr(ask), cancel: tr('Cancel') };
		},
		/**
		 * May this row be swiped: a mail that may be deleted or moved to spam; since 1.2.3.34 (Jo) every
		 * document and folder of one's own (the server says del) – never one someone else shared, never
		 * an album. A clip of an older answer without del: as before.
		 */
		deletable(h) {
			if (h.mail) {
				return !!(h.mail.del || h.mail.spam);
			}
			return h.type !== 'album' && (h.del === true || (h.type === 'clip' && h.del !== false && !h.shared));
		},
		/** Why a folder could not be deleted, in words for people (1.2.3.34). */
		folderError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/not empty/.test(s)) {
				return tr('Only empty folders can be deleted.');
			}
			if (/not yours/.test(s)) {
				return tr('This folder belongs to someone else and cannot be deleted here.');
			}
			return s;
		},
		/**
		 * The options for FundusSwipe of one row (one door for the app and the Nextcloud page):
		 * left = delete (clips; mails when allowed), right = into the spam folder (mails whose
		 * account has one, 1.1.2.26). onDelete/onSpam: what the page does then.
		 */
		swipeOpts(h, tr, onDelete, onSpam, folderEmpty) {
			const o = FundusMail.swipeWords(h, tr);
			if (!h.mail || h.mail.del) {
				// a folder only when it is empty (1.2.3.34, Jo): asked first – not empty: the page says so,
				// the row springs back (the server checks again when it deletes)
				o.onDelete = h.type === 'folder' && folderEmpty
					? () => Promise.resolve(folderEmpty(h)).then((ok) => (ok ? onDelete() : false))
					: onDelete;
			}
			if (h.mail && h.mail.spam) {
				o.right = { label: tr('Spam'), ask: tr('Move mail to spam?'), onAction: onSpam };
			}
			return o;
		},
		/** Why a mail could not be moved to spam, in words for people. */
		spamError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/no spam folder/.test(s)) {
				return tr('No spam folder is chosen for this account (personal settings).');
			}
			if (/already in spam/.test(s)) {
				return tr('The mail is already in the spam folder.');
			}
			return FundusMail.error(err, tr);
		},
		/** Why a mail could not be deleted, in words for people. */
		trashError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/no trash folder/.test(s)) {
				return tr('The mail server has no trash folder – the mail stays.');
			}
			if (/already in trash/.test(s)) {
				return tr('The mail is already in the trash folder of the mail server – delete it for good in your mail program.');
			}
			if (/mail delete off/.test(s)) {
				return tr('Deleting mails is switched off in the personal settings.');
			}
			return FundusMail.error(err, tr);
		},
		/** The message after deleting: clips are in Nextcloud's trash bin, mails in the mail server's. */
		doneText(done, tr) {
			const mails = done.filter((h) => h.mail).length;
			const n = done.length;
			if (done.every((h) => h.toSpam)) {
				return n === 1 ? tr('“{name}” is in the spam folder.', { name: done[0].title || done[0].name }) : tr('{n} mails are in the spam folder.', { n });
			}
			if (n === 1) {
				const name = done[0].title || done[0].name;
				return mails ? tr('“{name}” is in the trash folder of the mail server.', { name }) : tr('“{name}” is in the trash bin.', { name });
			}
			if (mails === n) {
				return tr('{n} mails are in the trash folder of the mail server.', { n });
			}
			return mails ? tr('{n} entries are in the trash.', { n })
				: done.every((h) => h.type === 'clip') ? tr('{n} clips are in the trash bin.', { n }) : tr('{n} entries are in the trash bin.', { n });
		},
		/** The message the server gave for a failed fetch, in words for people. */
		error(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/gone/.test(s)) {
				return tr('This mail is no longer on the mail server.');
			}
			if (/imap login/.test(s)) {
				return tr('The mail server refused the sign-in – check the account in the personal settings.');
			}
			if (/imap connect/.test(s)) {
				return tr('The mail server cannot be reached at the moment.');
			}
			if (/not allowed/.test(s)) {
				return tr('E-mail accounts are switched off by the administrator.');
			}
			// the reason in short, so that it can be told apart (1.1.8.32): "HTTP 401", "network" …
			return tr('The mail could not be loaded.') + (/^(HTTP \d+|network)$/.test(s) ? ' (' + s + ')' : '');
		},
	};

	/**
	 * The table of search inputs (1.1.1.100, Jo): a single "?" in the search field shows it, any
	 * other input hides it – softly, under the search row. Both the app and the Fundus page.
	 * attach(input, row, tr, cls) → isOpen(): the page skips its search while it shows.
	 */
	window.FundusSyntax = (function () {
		const ROWS = [
			["invoice telekom", "All words – word beginnings count too"],
			["\"invoice\"", "Only the whole word"],
			["\"invoice telekom\"", "These words in this order"],
			["inv*ce  m?ller", "* any characters, ? one character"],
			["invoice -telekom", "Without this word – also -\"…\" or -( … )"],
			["invoice OR reminder", "One of them – also ODER or |"],
			["(invoice OR reminder) telekom", "Brackets group"],
			["\"invoice * telekom\"", "* alone: one or more words"],
			["invoice AROUND(5) telekom", "At most 5 words between – also NAHE(5)"],
			["100..500", "A number from 100 to 500"],
			["intitle:invoice", "In the name or document title – also titel:"],
			["inurl:scans", "In folder or file names – also pfad:"],
			["intext:invoice", "In the contents only – also text:"],
			["ext:pdf  ext:docx  ext:ocr", "Kind or ending, instead of the filter – also typ:, filetype:"],
			["site:/Scans", "Folder, instead of the filter – also ordner:"],
			["after:2025  before:2025-06", "Period (date of change), instead of the filter – also nach:, vor:"],
			["invoice apple", "A document type among the words: its entries first, from that sender before them"],
			["type:invoice  from:apple", "Only this document type, only this sender – also art:, von:"],
			["binder:Vehicles invoice", "Only what lies in this filing binder (or tab: binder:Vehicles/B-XY123) – binder:inbox what has no place yet; also ablage:"],
		];
		return {
			attach(input, row, tr, cls) {
				const box = document.createElement('div');
				box.className = cls;
				box.hidden = true;
				box.setAttribute('role', 'dialog');
				box.setAttribute('aria-label', tr('Search input'));
				const head = document.createElement('div');
				head.className = cls + '-head';
				const h = document.createElement('strong');
				h.textContent = tr('Search input');
				const x = document.createElement('button');
				x.type = 'button';
				// the close button of the other dialogs (1.2.6.35, Jo: the small × was not to be hit on the iPhone)
				x.className = cls + '-x fa-iconbtn fa-dark';
				x.textContent = '×';
				x.setAttribute('aria-label', tr('Close'));
				head.append(h, x);
				const tbl = document.createElement('table');
				ROWS.forEach(([ex, what]) => {
					const tr0 = document.createElement('tr');
					if (ex.startsWith('binder:')) {
						const own = () => { tr0.hidden = !window.FundusFiling.on(); };
						own();
						window.FundusFiling.onChange(own);
					}
					const a = document.createElement('td');
					const code = document.createElement('code');
					code.textContent = tr(ex);
					a.append(code);
					const b = document.createElement('td');
					b.textContent = tr(what);
					tr0.append(a, b);
					tbl.append(tr0);
				});
				const foot = document.createElement('p');
				foot.className = cls + '-foot';
				// how it closes, by the device (1.2.6.35): no Esc key on a touch screen
				const touch = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
				foot.textContent = tr(touch ? 'Type ? alone to see this table. × or a tap beside it closes it.'
					: 'Type ? alone to see this table. Esc closes it.');
				box.append(head, tbl, foot);
				row.style.position = row.style.position || 'relative';
				row.append(box);
				// scrolling in the table never moves the list behind it (1.1.1.101, Jo): it counts as an open
				// sheet for js/scrolllock.js – the same rule as for every sheet and dialog
				let open = false;
				let t = 0;
				let show = (on) => {
					if (on === open) {
						return;
					}
					open = on;
					clearTimeout(t);
					if (on) {
						box.hidden = false;
						// next frame: from the closed look to the open one (transition in the CSS)
						requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add(cls + '-open')));
					} else {
						box.classList.remove(cls + '-open');
						t = setTimeout(() => {
							box.hidden = true;
						}, 260);
					}
				};
				/*
				 * Closing (1.2.6.35, Jo: on the iPhone neither the × nor the field's clear button closed it, and an
				 * empty field then opened the search history, left only by picking a search): the × of the table,
				 * a tap beside it, Esc, the field's clear button, deleting the "?" – the field ends empty, without
				 * the cursor (no keyboard, no history list).
				 */
				const close = () => {
					input.blur();
					if (input.value !== '') {
						input.value = '';
						input.dispatchEvent(new Event('input', { bubbles: true }));
					}
					show(false);
					watch();
				};
				let watching = 0;
				// the field emptied without an input event (its clear button): noticed while the table shows
				const watch = () => {
					cancelAnimationFrame(watching);
					if (!open) {
						return;
					}
					watching = requestAnimationFrame(() => {
						if (open && input.value.trim() !== '?') {
							if (input.value.trim() === '') {
								input.blur();
							}
							show(false);
						}
						watch();
					});
				};
				const sync = () => {
					show(input.value.trim() === '?');
					document.body.classList.toggle(cls + '-on', open);   // above the list's buttons (CSS)
					watch();
				};
				const shown = show;
				show = (on) => {
					shown(on);
					document.body.classList.toggle(cls + '-on', open);
				};
				input.addEventListener('input', sync);
				input.addEventListener('keydown', (e) => {
					if (e.key === 'Escape' && open) {
						e.stopPropagation();
						close();
					}
				});
				x.addEventListener('click', close);
				// a tap beside it closes it – and only that: the click there is not passed on (an entry of the list)
				let swallow = 0;
				document.addEventListener('pointerdown', (e) => {
					if (open && e.target instanceof Node && !box.contains(e.target) && e.target !== input) {
						close();
						swallow = Date.now();
					}
				}, true);
				document.addEventListener('click', (e) => {
					if (swallow && Date.now() - swallow < 700) {
						e.preventDefault();
						e.stopPropagation();
					}
					swallow = 0;
				}, true);
				sync();
				return { isOpen: () => input.value.trim() === '?' };
			},
		};
	}());

	/*
	 * Document type and sender of a hit (1.2.6.37): "Rechnung · Apple" at the start of its line in the list – the
	 * framed look of "OCR". A mail shows its sender anyway, so only the type there. Same in the app and on the page.
	 */
	window.FundusDocType = (function () {
		const LABELS = { reminder: 'Payment reminder', invoice: 'Invoice', offer: 'Offer', payslip: 'Payslip', statement: 'Bank statement', securities: 'Securities', payment: 'Payment order',
			boarding: 'Boarding pass', flight: 'Flight documents', travel: 'Travel documents', lab: 'Lab report', medical: "Doctor's letter",
			insurance: 'Insurance', contract: 'Contract', notice: 'Official notice', delivery: 'Delivery note', manual: 'Manual', letter: 'Letter',
			budget: 'Budget plan', settlement: 'Statement of charges', minutes: 'Minutes', invitation: 'Invitation' };
		const DOCS = ['pdf', 'office', 'text'];
		const cards = new Map();   // file id → the cards showing it (1.2.6.55)
		const base = (n) => String(n || '').replace(/\.[a-z0-9]{1,5}$/i, '');
		const norm = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
		// a file name that says nothing about the document ("Scan_0012.pdf", "IMG_4711", "20250301-1234.pdf")
		const emptyName = (n) => {
			const b = base(n);
			return !/\p{L}{3}/u.test(b) || /^(scan|scanned|img|dsc|pxl|dok|doc|document|dokument|foto|photo|image|bild|untitled|unbenannt|download|datei|file|kopie|copy|seite|page)[\W_\d]*$/iu.test(b);
		};
		return {
			label: (type, tr) => (LABELS[type] ? tr(LABELS[type]) : ''),
			/**
			 * The heading of a document's card (1.2.6.45, Jo: "the subject, not the file name"): its title or the
			 * subject from its first page (the server sends it as title); without either a name that says nothing gives
			 * way to type · sender · month ("Rechnung · Telekom · März 2025"); else the name without its extension.
			 * Other entries (pictures, music, folders, mails) keep title or name.
			 */
			heading(h, tr) {
				if (h.title) {
					return h.title;
				}
				if (!h || !DOCS.includes(h.type) || h.mail) {
					return h.name;
				}
				if (emptyName(h.name)) {
					const type = h.doctype ? (h.doctypeName || (LABELS[h.doctype] ? tr(LABELS[h.doctype]) : '')) : '';
					if (type || h.sender) {
						const when = h.mtime ? new Date(h.mtime * 1000).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
						return [type, h.sender, when].filter(Boolean).join(' · ');
					}
				}
				return base(h.name) || h.name;
			},
			/** The file name below the heading only when it tells something the heading does not (1.2.6.45). */
			nameAdds(h, heading) {
				if (!h || h.type === 'album' || h.mail || heading === h.name) {
					return false;
				}
				const n = norm(base(h.name));
				return n !== '' && !norm(heading).includes(n);
			},
			/**
			 * Where it lies, in one line (1.2.6.45, Jo: the path took three lines): the last two folders (the last one
			 * only when they are long), "…/" before them when it lies deeper; the whole path as tip.
			 */
			place(dir) {
				const d = String(dir || '');
				const parts = d.split('/').filter(Boolean);
				if (parts.length <= 2) {
					return d;
				}
				const two = parts.slice(-2).join('/');
				return '…/' + (two.length <= 40 ? two : parts[parts.length - 1]);   // long names: the last folder only
			},
			/**
			 * Puts type and place at the start of the hit's line (meta): "Rechnung · Apple" as plain text, the place
			 * in the user's filing binders as the small gold label – a tap on it opens the filing there (1.2.7.12,
			 * Jo: the label jumps into the filing; the properties now by a long press on the card, "…" or a right
			 * click). Nothing for an entry without type and place. A change in the properties redraws it.
			 */
			mark(meta, h, tr) {
				const draw = () => {
					meta.querySelectorAll(':scope > .fx-doctype, :scope > .fx-doctype-text').forEach((old) => {
						if (old.nextSibling && old.nextSibling.nodeType === 3) {
							old.nextSibling.remove();
						}
						old.remove();
					});
					const type = h && h.doctype ? (h.doctypeName || (LABELS[h.doctype] ? tr(LABELS[h.doctype]) : '')) : '';
					// the place in the user's filing binders (1.2.7.1): "Fahrzeuge › B-XY123 +1"
					const place = h && h.places && h.places.length ? h.places[0].path + (h.places.length > 1 ? ' +' + (h.places.length - 1) : '') : '';
					const text = [type, h && h.sender && !h.mail ? h.sender : ''].filter(Boolean).join(' · ');
					if (!type && !place) {
						return;
					}
					if (place) {
						const b = document.createElement('span');
						b.className = 'fx-ocr-badge fx-doctype';
						b.textContent = place;
						if (window.FundusAblageGo) {
							b.classList.add('fx-doctype-tap');
							b.setAttribute('role', 'button');
							b.tabIndex = 0;
							b.title = h.places.length > 1 ? tr('Open in the filing – {n} places', { n: h.places.length }) : tr('Open in the filing');
							const go = (e) => {
								// standing in the filing at this very place: the label is no way anywhere – the tap is the
								// card's, it opens the document (1.2.7.59, Jo: the gold label swallowed it)
								if (window.FundusAblageHere && window.FundusAblageHere(h.places)) {
									if (e.type === 'keydown') {
										e.preventDefault();
										const card = b.parentElement && b.parentElement.closest('.fa-hit');
										if (card) {
											card.click();
										}
									}
									return;   // a click goes on to the card
								}
								e.preventDefault();
								e.stopPropagation();
								window.FundusAblageGo(h.places, b);
							};
							b.addEventListener('click', go);
							b.addEventListener('pointerdown', (e) => e.stopPropagation());   // no long press of the card, no swipe
							b.addEventListener('keydown', (e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									go(e);
								}
							});
						}
						meta.insertBefore(document.createTextNode(' '), meta.firstChild);
						meta.insertBefore(b, meta.firstChild);
					}
					if (text) {
						const t = document.createElement('span');
						t.className = 'fx-doctype-text';
						t.textContent = text + (place ? '' : ' ·');
						meta.insertBefore(document.createTextNode(' '), meta.firstChild);
						meta.insertBefore(t, meta.firstChild);
					}
				};
				draw();
				if (h && h.fileId) {
					const list = cards.get(h.fileId) || [];
					list.push({ meta, h, redraw: () => {
						draw();
						const t = meta.parentElement && meta.parentElement.querySelector('.fa-hit-title');
						if (t) {
							t.textContent = this.heading(h, tr);
						}
					} });
					cards.set(h.fileId, list.filter((c) => c.meta.isConnected || c.meta === meta));
				}
			},
			/** An entry's type, place, sender, subject or tags changed (the dialog): every card showing it anew. */
			changed(h) {
				if (!h) {
					return;
				}
				const list = (cards.get(h.fileId) || []).filter((c) => c.meta.isConnected);
				cards.set(h.fileId, list);
				list.forEach((c) => {
					if (c.h !== h) {
						['doctype', 'doctypeName', 'sender', 'title', 'titleFrom', 'tags', 'places'].forEach((k) => {
							c.h[k] = h[k];
						});
					}
					c.redraw();
				});
			},
			/** Other entries changed too ("also the other documents of this sender"): their cards anew. */
			changedIds(ids, field, value, name) {
				(ids || []).forEach((id) => {
					const list = (cards.get(id) || []).filter((c) => c.meta.isConnected);
					list.forEach((c) => {
						c.h[field] = value;
						if (field === 'doctype') {
							c.h.doctypeName = name;
						}
						c.redraw();
					});
				});
			},
		};
	}());

	/*
	 * Soft scrolling – the one door for all of Fundus (1.3.3.17; before, four movements of their own that did not know of
	 * each other: two could pull at the same list at once). FundusScroll:
	 *   to(el, top, smooth)   to a place (the next match in a text, a row brought into sight); smooth false: at once
	 *   by(el, dy, opt)       by a distance, a page (the paging arrows). opt.steps: see below; opt.whole: to an end –
	 *                         what is left of a glide under way is not added
	 *   top(el)               back to the very beginning (an arrow held)
	 *   end(el)               to the very end, also when the content grows on the way (pictures loading, pages drawn)
	 * el: the scrolling box, null: the page.
	 *
	 * What was learnt the hard way and must stay:
	 *  - Only one movement per box. Paging twice quickly goes two pages: the rest of the first is added to the second.
	 *  - Counted relative to where the box is, never to a fixed place: rows put in or taken out of the list meanwhile
	 *    made it run past (1.2.4.10).
	 *  - A wheel, finger, mouse button or key of the reader stops it. A wheel event made by Fundus itself does not.
	 *  - iPad and iPhone: Safari scrolls a touched box in its own thread and takes no place from the page until that is
	 *    settled – the first glide was thrown back, the arrow seemed to need two taps (1.2.2.7). There Safari's own
	 *    smooth scrolling is used, the box stopped first (overflow off and on ends a coasting flick).
	 *  - … but not for the list (opt.steps): its rows load on while it glides, Safari's own ran past them (1.2.4.34).
	 *  - top() moves also when the device asks for less motion (1.2.2.1); to() and by() then jump.
	 *  - In a MiniMark frame an arrow of Fundus counts as the reader's own scrolling (the wheel event in by(); 1.2.4.16).
	 *  - Duration by distance for to(): short ways gentle, long ones brisk, as MiniMark's smoothTo (1.4.0.15).
	 * Nobody scrolls softly past this door: tools/code_check.js, kind "door". Test: tests/ui/one_door.js.
	 */
	window.FundusScroll = (function () {
		const running = new WeakMap();   // box (or window) → its movement
		const STOPS = ['wheel', 'touchstart', 'mousedown', 'keydown'];
		const asks = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
		const box = (el) => el || document.scrollingElement || document.documentElement;
		const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
		function halt(el) {
			const was = running.get(el || window);
			if (was) {
				was.stop();
			}
			return was ? was.left() : 0;
		}
		/** The movement itself: dist pixels in ms, step by step. */
		function glide(el, dist, ms) {
			halt(el);
			const on = el || window;
			const t0 = performance.now();
			let went = 0;
			let raf = 0;
			const stop = (e) => {
				if (e && e.isTrusted === false) {
					return;   // made by Fundus, not the reader
				}
				cancelAnimationFrame(raf);
				STOPS.forEach((n) => on.removeEventListener(n, stop));
				running.delete(on);
			};
			const step = (now) => {
				const k = Math.min(1, Math.max(0, (now - t0) / ms));
				const want = Math.round(dist * ease(k));
				on.scrollBy(0, want - went);
				went = want;
				if (k < 1) {
					raf = requestAnimationFrame(step);
				} else {
					stop();
				}
			};
			running.set(on, { stop, left: () => dist - went });
			STOPS.forEach((n) => on.addEventListener(n, stop, { passive: true }));
			raf = requestAnimationFrame(step);
		}
		/** Safari's own smooth scrolling on a touch device; false: not there, or not wanted. */
		function own(el, opt) {
			if (!el || (opt && opt.steps) || !asks('(pointer: coarse)') || !('scrollBehavior' in document.documentElement.style)) {
				return false;
			}
			halt(el);
			const ov = el.style.overflowY;
			el.style.overflowY = 'hidden';
			void el.offsetHeight;
			el.style.overflowY = ov;
			return true;
		}
		function to(el, top, smooth) {
			const b = box(el);
			top = Math.max(0, Math.min(top, b.scrollHeight - b.clientHeight));
			halt(el);
			const d = top - b.scrollTop;
			if (!smooth || asks('(prefers-reduced-motion: reduce)') || Math.abs(d) < 2) {
				b.scrollTop = top;
				return;
			}
			glide(el, d, Math.min(450, Math.max(180, 120 + Math.sqrt(Math.abs(d)) * 5)));
		}
		function by(el, dy, opt) {
			if (Math.abs(dy) < 2) {
				return;
			}
			if (el && el.ownerDocument !== document) {
				try {
					const V = el.ownerDocument.defaultView;
					el.dispatchEvent(new V.WheelEvent('wheel', { bubbles: true, deltaY: 0 }));
				} catch (e) {
					// an old browser without WheelEvent: the glide alone
				}
			}
			if (own(el, opt)) {
				el.scrollBy({ top: dy, behavior: 'smooth' });
				return;
			}
			const rest = halt(el);
			const d = opt && opt.whole ? dy : dy + rest;
			if (asks('(prefers-reduced-motion: reduce)')) {
				(el || window).scrollBy(0, d);
				return;
			}
			glide(el, d, 420);
		}
		function top(el) {
			const up = () => {
				const y = box(el).scrollTop;
				if (y > 0) {
					glide(el, -y, Math.min(700, 300 + y / 40));
				}
			};
			if (box(el).scrollTop <= 0) {
				return;
			}
			if (!own(el)) {
				up();
				return;
			}
			el.scrollTo({ top: 0, behavior: 'smooth' });
			// safety: still not at the top after 1.5 s and not touched meanwhile – glide there step by step
			let touched = false;
			const mark = () => {
				touched = true;
			};
			STOPS.forEach((n) => el.addEventListener(n, mark, { passive: true, once: true }));
			setTimeout(() => {
				if (!touched && el.scrollTop > 2) {
					up();
				}
			}, 1500);
		}
		function end(el) {
			const left = () => box(el).scrollHeight - box(el).clientHeight - box(el).scrollTop;
			const on = el ? (el.ownerDocument.defaultView || window) : window;
			let stopped = false;
			const stop = (e) => {
				if (e.isTrusted) {
					stopped = true;
				}
			};
			STOPS.forEach((n) => on.addEventListener(n, stop, { passive: true, capture: true }));
			let round = 0;
			const go = () => {
				if (!stopped && round++ < 8 && left() > 2) {
					by(el, left(), { whole: true });
					setTimeout(go, 520);
					return;
				}
				STOPS.forEach((n) => on.removeEventListener(n, stop, { capture: true }));
			};
			by(el, left(), { whole: true });
			setTimeout(go, 520);
		}
		return { to, by, top, end };
	}());

	/*
	 * THE PICTURES OF THE CARDS – one door for all of them (1.3.3.21). Every picture is a request of its own that the server has
	 * to start up for; the browser's own way (loading="lazy") asked for everything within some screens at once, 80 and more
	 * while scrolling. They filled the server's places, and the list's next part had to queue behind them: on Jo's Mac
	 * 6.3 of 7.3 seconds ("network" in the times), with only 0.9 of real work. So here:
	 *  - only a few at a time (MAX), so the server always has a place left for a question;
	 *  - while the list asks for a part, only pictures in sight, and fewer of them (hold);
	 *  - the ones nearest to what is in sight first, and none for a card already scrolled past.
	 * NEVER set img.src of a card's picture elsewhere, and never loading="lazy" – both go around this door.
	 * Test: tests/ui/list_smooth.js.
	 *   load(img, url)   the picture comes when its turn is there
	 *   turn(work)       something else for a card that asks the server (a second try): waits for its turn as well
	 *   hold(on)         a question of the list is on its way / answered
	 *   root(el)         the box the list scrolls in (null: the page)
	 */
	window.FundusPics = (function () {
		const MAX = 4;
		const HELD = 2;
		const NEAR = 1200;   // pixels above and below what is in sight
		const had = new Set();   // addresses that came once: the browser has them, no turn needed (nothing blinks)
		const near = new Map();   // pictures close enough → address
		const works = [];
		let run = 0;
		let held = 0;
		let box = null;
		let eye = null;
		const url = new WeakMap();
		const watch = () => {
			eye = eye || new IntersectionObserver((ents) => {
				ents.forEach((x) => {
					if (x.isIntersecting && url.has(x.target)) {
						near.set(x.target, url.get(x.target));
					} else {
						near.delete(x.target);
					}
				});
				pump();
			}, { root: box, rootMargin: NEAR + 'px 0px' });
			return eye;
		};
		/** How far a picture is from what is in sight; 0: in sight. */
		const far = (img) => {
			const r = img.getBoundingClientRect();
			const v = box ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
			return Math.max(0, r.top - v.bottom, v.top - r.bottom);
		};
		function pump() {
			const max = held ? HELD : MAX;
			if (run >= max) {
				return;
			}
			const next = [...near.keys()].map((img) => ({ img, d: far(img) })).filter((x) => !held || !x.d).sort((a, b) => a.d - b.d);
			while (run < max && next.length) {
				start(next.shift().img);
			}
			while (run < max && !held && works.length) {
				run++;
				works.shift()().finally(done);
			}
		}
		function done() {
			run--;
			pump();
		}
		function start(img) {
			const u = near.get(img);
			near.delete(img);
			url.delete(img);
			watch().unobserve(img);
			run++;
			let open = true;
			const end = (ok) => {
				if (open) {
					open = false;
					if (ok) {
						had.add(u);
					}
					done();
				}
			};
			img.addEventListener('load', () => end(true), { once: true });
			img.addEventListener('error', () => end(false), { once: true });
			setTimeout(end, 20000);   // a card taken away meanwhile may never say anything
			img.src = u;
		}
		return {
			load(img, u) {
				if (had.has(u) || !window.IntersectionObserver) {
					img.src = u;
					return;
				}
				url.set(img, u);
				watch().observe(img);
			},
			turn(work) {
				return new Promise((ok) => {
					works.push(() => Promise.resolve().then(work).catch(() => {}).then(ok));
					pump();
				});
			},
			hold(on) {
				held = Math.max(0, held + (on ? 1 : -1));
				if (!held) {
					pump();
				}
			},
			root(el) {
				if (el !== box && !eye) {
					box = el;
				}
			},
		};
	}());

	/*
	 * The list loads on by itself (1.1.0.82, Jo; app and Nextcloud page alike): no "Show more" – a
	 * look-out below the last row starts the next part 30 entries before the end (1.3.3.14), so the rows are
	 * there before the eye. A part that fails: "Try again" in its place.
	 * Long lists (over 300 rows): rows far above or below the screen (some 100 rows kept as a buffer)
	 * are emptied – their height stays, so nothing moves; their content waits and comes back as they
	 * come near. The data stays: nothing is asked of the server again.
	 *
	 * ul: the list; foot: the element below it (holds btn); btn: the button for "Try again"
	 * o: { more() → more to load, load() → promise (one part more), failed() → the last part failed,
	 *      loadingText, retryText, onBack(li) → a row filled again (bring its marks up to date),
	 *      less() → entries above the first row (the list is a window, 1.1.1.6), loadTop() → promise,
	 *      wait() → how long the server takes for a part, ms (none: quick),
	 *      scroller: the box the list scrolls in (the app, 1.2.4.34; none: the page) }
	 * → { check() after the list changed, unpark(li), unparkAll() }
	 */
	window.FundusList = function (ul, foot, btn, o) {
		const PARK_FROM = 300;   // rows before far ones are emptied
		/*
		 * Loading ahead (Jo asked for it in 1.1.0.82 and again in 1.3.3.14): this many entries are kept ready beyond what is
		 * in sight, in both directions, fetched in the background. The reader must never reach the end of what is loaded and
		 * never see the list stop. It was 1½ screens before – only about 5 entries with today's tall cards, which a quick
		 * scroll used up. Counted in entries, not in screens, so taller cards do not take it away again. Not below 20.
		 *
		 * 30 are enough only for a quick server. On Jo's own (his video of 25.12.2026: photos and videos, two columns, a
		 * photo open) an answer takes 1.5 to 3.5 seconds, while the previews of the cards are being made – 30 entries are
		 * scrolled past by then. So the stock grows with the waiting time measured (o.wait), and with the speed of the
		 * scrolling. Do not test this with a quick server only.
		 * Test: tests/ui/list_ahead.js (server 400 ms and 3 s slow, Chrome and WebKit).
		 */
		const AHEAD = 30;
		const AHEAD_MAX = 150;
		const KEEP = '9000px';   // about 100 rows above and below the screen stay as they are
		let busy = false;
		const note = document.createElement('span');
		note.className = 'fx-list-loading';
		note.textContent = o.loadingText;
		note.hidden = true;
		foot.insertBefore(note, btn);
		const sc = o.scroller || null;
		window.FundusPics.root(sc);
		const view = () => (sc ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight });
		const pace = { y: 0, t: 0, v: 0, down: true };   // how fast the list is being scrolled, pixels a second, and where to
		const moving = () => performance.now() - pace.t < 400;
		/** Entries to be had in hand; dir: at the end below (1) or above (-1), else as the list lies at rest. */
		function aheadRows(dir) {
			const n = ul.children.length;
			const wait = o.wait ? o.wait() / 1000 : 0;
			const row = n ? ul.offsetHeight / n : 150;
			const fast = dir && moving() && pace.down === dir > 0 ? pace.v / Math.max(40, row) : 0;   // rows a second, only where it goes
			return Math.round(Math.min(AHEAD_MAX, Math.max(AHEAD + 30 * wait, fast * wait * 1.5)));
		}
		function ahead(dir) {
			const n = ul.children.length;
			return Math.max(view().height * 1.5, n ? aheadRows(dir) * (ul.offsetHeight / n) : 0);
		}
		function wantMore() {
			if (busy || !o.more() || ul.offsetParent === null) {
				return false;
			}
			const v = view();
			return foot.getBoundingClientRect().top < v.bottom + ahead(1);
		}
		// the list a window further down (1.1.1.6): the part above loads as the top comes near
		function wantLess() {
			if (busy || !o.less || !o.less() || ul.offsetParent === null) {
				return false;
			}
			const v = view();
			return ul.getBoundingClientRect().top > v.top - ahead(-1);
		}
		/*
		 * WHERE THE READER GOES COMES FIRST (1.3.3.22, Jo, Mac, "Videos": the list once stood still at "Loading …"). Up to then
		 * the end above was looked at first, whichever way the list moved. One part at a time is loaded – so while scrolling
		 * down after a rest (the rows far above had been dropped) it fetched those again first, and that part then waited
		 * for the list to rest before going in: as long as the reader went on, nothing came below, until the end was
		 * reached. His times showed it: "50 candidates" is a part above. So: while the list moves, only the end it moves to;
		 * at rest both, the one below first. Test: tests/ui/list_onward.js.
		 */
		const goes = (dir) => !moving() || pace.down === dir > 0;
		async function next() {
			if (goes(-1) && !(goes(1) && wantMore()) && wantLess()) {
				busy = true;
				try {
					await o.loadTop();
				} finally {
					busy = false;
				}
				requestAnimationFrame(next);
				return;
			}
			if (!goes(1) || !wantMore()) {
				return;
			}
			busy = true;
			btn.hidden = true;
			note.hidden = false;
			try {
				await o.load();
			} finally {
				busy = false;
				note.hidden = true;
			}
			if (o.failed && o.failed()) {
				btn.textContent = o.retryText;
				btn.hidden = !o.more();
				return;
			}
			requestAnimationFrame(next);   // still near the end (a fast scroll, a short part): on
		}
		btn.addEventListener('click', (e) => {
			e.stopImmediatePropagation();
			btn.hidden = true;
			next();
		}, true);
		new IntersectionObserver((ents) => {
			if (ents.some((x) => x.isIntersecting)) {
				next();
			}
		}, { root: sc, rootMargin: '0px 0px 5000px 0px' }).observe(foot);   // this only wakes next(), how far ahead is decided in ahead()
		let scrollT = 0;
		let restT = 0;
		(sc || window).addEventListener('scroll', () => {
			const now = performance.now();
			const y = sc ? sc.scrollTop : window.scrollY;
			if (now - pace.t > 90) {
				// a jump (rows dropped above, a letter of the A–Z bar) is no scrolling: counted as such, it asked for 150
				// entries again right after the list had been tidied, to and fro
				const d = Math.abs(y - pace.y);
				pace.v = now - pace.t < 1000 && d < view().height * 2 ? d / (now - pace.t) * 1000 : 0;
				pace.down = y === pace.y ? pace.down : y > pace.y;
				pace.y = y;
				pace.t = now;
			}
			if (!busy && (o.more() || (o.less && o.less()))) {
				if (!scrollT) {   // at most every 120 ms – not only after scrolling stopped (held arrow key)
					scrollT = setTimeout(() => {
						scrollT = 0;
						next();
					}, 120);
				}   // moved within the margin: the observer says nothing new
			}
			clearTimeout(restT);
			restT = setTimeout(next, 450);   // come to rest: now the other end too
		}, { passive: true });

		// far rows emptied
		function park(li) {
			if (li.fxParked || !li.isConnected || li.classList.contains('fx-swipe-busy') || li.contains(document.activeElement)) {
				return;
			}
			const h = li.offsetHeight;
			if (!h) {
				return;
			}
			const frag = document.createDocumentFragment();
			while (li.firstChild) {
				frag.appendChild(li.firstChild);
			}
			li.fxParked = frag;
			li.style.height = h + 'px';
			li.classList.add('fx-parked');
		}
		function unpark(li) {
			if (!li || !li.fxParked) {
				return;
			}
			li.appendChild(li.fxParked);
			li.fxParked = null;
			li.style.height = '';
			li.classList.remove('fx-parked');
			if (o.onBack) {
				o.onBack(li);
			}
		}
		const far = new IntersectionObserver((ents) => {
			const many = ul.children.length > PARK_FROM;
			ents.forEach((x) => {
				if (x.isIntersecting) {
					unpark(x.target);
				} else if (many) {
					park(x.target);
				}
			});
		}, { root: sc, rootMargin: KEEP + ' 0px' });
		const seen = new WeakSet();
		function watchRows() {
			for (const li of ul.children) {
				if (!seen.has(li) && li.dataset && li.dataset.path) {
					seen.add(li);
					far.observe(li);
				}
			}
		}
		let checkT = 0;
		function check() {
			btn.hidden = true;
			clearTimeout(checkT);
			checkT = setTimeout(next, 0);
		}
		new MutationObserver((muts) => {
			// rows taken out of the list (a new search): no longer watched – the watcher kept every row
			// ever shown alive, with its pictures (1.1.2.21, Jo: the app grew slower while browsing)
			muts.forEach((mu) => mu.removedNodes.forEach((n) => {
				if (n.nodeType === 1 && !n.isConnected) {
					far.unobserve(n);
					seen.delete(n);   // back in a list later: watched again
				}
			}));
			watchRows();
			check();
		}).observe(ul, { childList: true });
		watchRows();
		return {
			check,
			aheadRows,
			/** The reader goes on downwards and the entries in hand there run short. */
			onward: () => moving() && pace.down && o.more() && foot.getBoundingClientRect().top < view().bottom + ahead(1),
			unpark,
			unparkAll() {
				for (const li of ul.children) {
					unpark(li);
				}
			},
		};
	};

	/*
	 * A row of the list brought into sight – one way for the app and the Nextcloud page (1.1.0.57):
	 * the arrow keys move the marker along the list. scrollIntoView knew nothing of the head that stays
	 * at the top (search field, title bar): the row it showed sat under it. Here the visible part starts
	 * below that head; the first row scrolls the list to its very top (count, chips and progress show).
	 *
	 * What lies over the list is known HERE only (1.3.3.12, Jo: a card slid behind the filter and filing line – every
	 * way to a row had worked out "the top" by itself and knew the head alone): above, the head and the line that
	 * stays below it; below, the music bar or the page's foot. Something new that stays over the list goes in here –
	 * never into a caller (tools/code_check.js, kind "edge", reports those).
	 */
	window.FundusRows = (function () {
		function scroller(el) {
			for (let n = el.parentElement; n; n = n.parentElement) {
				const o = getComputedStyle(n).overflowY;
				if (/(auto|scroll)/.test(o) && n.scrollHeight > n.clientHeight + 1) {
					return n;
				}
			}
			return document.scrollingElement || document.documentElement;
		}
		const seen = (q) => [...document.querySelectorAll(q)].filter((el) => !el.hidden && el.offsetHeight > 0);
		const HEAD = '.fa-main:not([hidden]) .fa-head';
		const LINE = '.fa-main:not([hidden]) .fa-chips-stick';
		const FOOT = '.fa-mini, .fa-pickbar';
		/** Where rows begin to be seen, on the screen: below all that stays at the top. */
		function top() {
			const head = seen(HEAD).reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
			// its height, not its place: at the list's start the line may still stand further down
			return seen(LINE).reduce((m, el) => m + el.offsetHeight, head);
		}
		/** … and where they end. */
		function bottom() {
			return seen(FOOT).reduce((m, el) => Math.min(m, el.getBoundingClientRect().top), window.innerHeight);
		}
		function show(li, first, smooth) {
			const sc = scroller(li);
			const win = sc === document.scrollingElement || sc === document.documentElement;
			if (first) {
				sc.scrollTop = 0;
				return;
			}
			const gap = 8;
			const from = Math.max(win ? 0 : sc.getBoundingClientRect().top, top()) + gap;
			const till = Math.min(win ? window.innerHeight : sc.getBoundingClientRect().bottom, bottom()) - gap;
			const r = li.getBoundingClientRect();
			let to = null;
			if (r.top < from) {
				to = sc.scrollTop - (from - r.top);
			} else if (r.bottom > till) {
				to = sc.scrollTop + Math.min(r.bottom - till, r.top - from);   // a row taller than the view: its top
			}
			if (to !== null) {
				// smooth (1.1.1.65, Jo: the music moving on to the next title in the list glides there)
				window.FundusScroll.to(sc, to, !!smooth);
			}
		}
		return { show, top, bottom };
	}());

	/*
	 * Marking the searched words – one set of rules for the app and the Nextcloud page (1.1.0.42;
	 * before, each had its own copy): words of 2 letters and more, and their longer forms; * = any
	 * letters/digits, ? = one; between the words of a phrase any separator (spaces, punctuation,
	 * line breaks, hyphens/dashes/slashes: "long-term" = "long term", 1.1.0.13). No innerHTML.
	 */
	window.FundusMarks = (function () {
		function regex(words) {
			const ws = (words || []).filter((w) => w && w.length >= 2);
			if (!ws.length) {
				return null;
			}
			const esc = ws.map((w) => w.replace(/[.+^${}()|[\]\\]/g, '\\$&')
				.replace(/(?:[\s\-\u2010-\u2015/_]|\\\.)+/g, '[^\\p{L}\\p{N}]+')   // "1_2_6_6" also marks "1.2.6.6" (1.2.6.7)
				.replace(/\*/g, '[\\p{L}\\p{N}._-]*').replace(/\?/g, '[\\p{L}\\p{N}._-]'));
			return new RegExp('(' + esc.join('|') + ')[\\p{L}\\p{N}]*', 'giu');
		}
		/** Puts text into node with the words marked; returns the <mark> elements. */
		function into(node, text, words) {
			const re = regex(words);
			const found = [];
			if (!re) {
				node.textContent = text;
				return found;
			}
			let last = 0;
			let m;
			while ((m = re.exec(text)) !== null) {
				if (m.index > last) {
					node.appendChild(document.createTextNode(text.slice(last, m.index)));
				}
				const mk = document.createElement('mark');
				mk.textContent = m[0];
				node.appendChild(mk);
				found.push(mk);
				last = m.index + m[0].length;
				if (m[0].length === 0) {
					re.lastIndex++;
				}
			}
			if (last < text.length) {
				node.appendChild(document.createTextNode(text.slice(last)));
			}
			return found;
		}
		/**
		 * The words marked in a page that is there already (a mail's HTML, 1.1.1.137): earlier marks of
		 * this kind away, then every text node outside script / style split around the words.
		 * Returns the <mark> elements in page order.
		 */
		function dom(root, words) {
			root.querySelectorAll('mark.fx-dm').forEach((mk) => {
				const p = mk.parentNode;
				while (mk.firstChild) {
					p.insertBefore(mk.firstChild, mk);
				}
				p.removeChild(mk);
				p.normalize();
			});
			const found = [];
			const re = regex(words);
			if (!re) {
				return found;
			}
			const doc = root.ownerDocument;
			const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
				acceptNode: (n) => (n.parentNode && /^(SCRIPT|STYLE|TITLE|TEXTAREA)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
			});
			const nodes = [];
			let n;
			while ((n = walker.nextNode())) {
				nodes.push(n);
			}
			nodes.forEach((t) => {
				const text = t.nodeValue;
				re.lastIndex = 0;
				let m;
				let last = 0;
				const frag = doc.createDocumentFragment();
				let any = false;
				while ((m = re.exec(text)) !== null) {
					if (m[0].length === 0) {
						re.lastIndex++;
						continue;
					}
					any = true;
					if (m.index > last) {
						frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
					}
					const mk = doc.createElement('mark');
					mk.className = 'fx-dm';
					mk.textContent = m[0];
					frag.appendChild(mk);
					found.push(mk);
					last = m.index + m[0].length;
				}
				if (any) {
					if (last < text.length) {
						frag.appendChild(doc.createTextNode(text.slice(last)));
					}
					t.parentNode.replaceChild(frag, t);
				}
			});
			return found;
		}
		return { regex, into, dom };
	}());

	/*
	 * The (i) panel of a photo or video (1.1.0.17) – one rendering for the app's viewer and the
	 * Nextcloud page: date and place on top, then camera, lens, exposure, size. d: /api/exif, plus
	 * duration/width/height a video element knows. tr: the caller's translate function.
	 */
	window.FundusExif = (function () {
		const num = (v, digits) => Number(v).toLocaleString(undefined, { maximumFractionDigits: digits });
		const bytes = (n) => (n >= 1048576 ? num(n / 1048576, 1) + ' MB' : n >= 1024 ? num(n / 1024, 0) + ' KB' : n + ' B');
		const dur = (s) => {
			s = Math.round(s);
			const h = Math.floor(s / 3600);
			const m = Math.floor((s % 3600) / 60);
			const ss = String(s % 60).padStart(2, '0');
			return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
		};
		function render(box, d, tr) {
			box.textContent = '';
			const el = (tag, cls, text) => {
				const n = document.createElement(tag);
				if (cls) {
					n.className = cls;
				}
				if (text !== undefined) {
					n.textContent = text;
				}
				return n;
			};
			const taken = d.taken ? new Date(d.taken) : null;
			const when = taken && !isNaN(taken) ? taken : null;
			box.appendChild(el('div', 'fx-exif-date', when
				? when.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
				: (d.name || '')));
			if (d.lat !== undefined && d.lon !== undefined) {
				const pl = el('div', 'fx-exif-place');
				pl.appendChild(document.createTextNode((d.place || (num(d.lat, 5) + ', ' + num(d.lon, 5))) + (d.alt !== undefined ? ' · ' + num(d.alt, 0) + ' m' : '') + ' · '));
				const a = el('a', '', tr('Map'));
				a.href = 'https://www.openstreetmap.org/?mlat=' + d.lat + '&mlon=' + d.lon + '#map=16/' + d.lat + '/' + d.lon;
				a.target = '_blank';
				a.rel = 'noopener noreferrer';
				pl.appendChild(a);
				box.appendChild(pl);
			}
			const rows = [];
			if (d.camera) {
				rows.push([tr('Camera'), d.camera]);
			}
			if (d.lens) {
				// "iPhone 16 Pro back triple camera 6.765mm f/1.78": the camera's name is above already
				const lens = d.camera && d.lens.toLowerCase().startsWith(d.camera.toLowerCase()) ? d.lens.slice(d.camera.length).trim() : d.lens;
				rows.push([tr('Lens'), lens]);
			}
			const exp = [];
			if (d.fnumber) {
				exp.push('f/' + num(d.fnumber, 1));
			}
			if (d.exposure) {
				exp.push(d.exposure < 1 ? '1/' + Math.round(1 / d.exposure) + ' s' : num(d.exposure, 1) + ' s');
			}
			if (d.iso) {
				exp.push('ISO ' + d.iso);
			}
			if (exp.length) {
				rows.push([tr('Exposure'), exp.join(' · ')]);
			}
			if (d.focal) {
				rows.push([tr('Focal length'), num(d.focal, 1) + ' mm' + (d.focal35 ? ' (' + tr('{n} mm full frame', { n: d.focal35 }) + ')' : '')]);
			}
			if (d.duration) {
				rows.push([tr('Duration'), dur(d.duration)]);
			}
			const dims = d.width && d.height ? d.width + ' × ' + d.height : '';
			rows.push([tr('Size'), [dims, d.size ? bytes(d.size) : ''].filter(Boolean).join(' · ')]);
			if (!when && d.mtime) {
				rows.push([tr('Changed'), new Date(d.mtime * 1000).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })]);
			}
			const tbl = el('div', 'fx-exif-rows');
			rows.filter((r) => r[1]).forEach(([k, v]) => {
				const r = el('div', 'fx-exif-row');
				r.append(el('span', 'fx-exif-k', k), el('span', 'fx-exif-v', v));
				tbl.appendChild(r);
			});
			box.appendChild(tbl);
			if (!d.camera && !d.taken && String(d.mime || '').startsWith('image/')) {
				box.appendChild(el('div', 'fx-exif-none', tr('No photo data in this file.')));
			}
		}
		return { render };
	}());

	/*
	 * The help (help/help.<lang>.html via /api/help, in Fundus' language) as a document, for the app's viewer and
	 * the window of the Nextcloud page (1.2.7.114). get(path): the page's or the app's own request function.
	 */
	window.FundusHelp = (function () {
		async function load(get) {
			const d = await get('/api/help');
			if (!d || !d.html) {
				throw new Error('empty');
			}
			return d;
		}
		/** The entry the viewer and the share list know it by. */
		const hit = (tr) => ({ help: true, fileId: 0, type: 'help', path: '', name: 'Fundus – ' + tr('Help'), title: 'Fundus – ' + tr('Help') });
		/** Its text into box. */
		async function show(box, get) {
			box.innerHTML = (await load(get)).html;   // our own file from the app folder
			// contents and cross references: scroll within the help, never touch the address (the Nextcloud
			// page keeps its state in location.hash)
			box.addEventListener('click', (e) => {
				const a = e.target.closest('a[href^="#"]');
				if (!a) {
					return;
				}
				e.preventDefault();
				const t = box.querySelector(a.getAttribute('href'));
				if (t) {
					t.scrollIntoView({ behavior: 'smooth', block: 'start' });
				}
			});
		}
		const CSS = 'body{margin:20px auto;padding:0 16px;max-width:760px;background:#fff;color:#1d1d1f;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}'
			+ 'h1{font-size:24px}h2{font-size:20px;margin:28px 0 6px;padding-top:10px;border-top:1px solid #ddd}h3{font-size:16px;margin:20px 0 4px}h2,h3{break-after:avoid;page-break-after:avoid}p{margin:6px 0}'
			+ 'figure{margin:10px 0 14px;break-inside:avoid;page-break-inside:avoid}p:has(+figure){break-after:avoid;page-break-after:avoid}figure img{display:block;max-width:100%;height:auto;border:1px solid #ccc;border-radius:8px}'
			+ '.fx-keep,.fx-flow{display:flow-root;break-inside:avoid;page-break-inside:avoid}.fx-right{float:right;margin:6px 0 10px 20px}.fx-flow table{width:auto}'
			+ 'table{border-collapse:collapse;width:100%;margin:8px 0}th,td{text-align:left;vertical-align:top;padding:4px 12px 4px 0;border-bottom:1px solid #e3e3e3}tr{break-inside:avoid;page-break-inside:avoid}'
			+ '.fx-tip{background:#f1efe8;border-radius:8px;padding:8px 12px;break-inside:avoid;page-break-inside:avoid}.fx-toc{columns:2}a{color:inherit}code{font:13px ui-monospace,Menlo,monospace}'
			+ '.fx-hbtn{display:inline-block;color:#806b22;vertical-align:-3px;margin:0 2px}.fx-hbtn i{display:none}';
		/** One web page with everything in it – to send, save and print. → { name, html } */
		async function page(get, title) {
			const d = await load(get);
			const doc = new DOMParser().parseFromString(d.html, 'text/html');
			doc.querySelectorAll('.fx-shot-dark').forEach((n) => n.remove());   // paper is light
			await Promise.all([...doc.querySelectorAll('img')].map(async (img) => {
				img.removeAttribute('loading');
				img.dataset.pt = String(Math.round(Number(img.getAttribute('width')) * 0.64));   // width in the iPhone's PDF
				try {
					const r = await fetch(img.getAttribute('src'), { credentials: 'same-origin' });
					if (!r.ok) {
						throw new Error('HTTP ' + r.status);
					}
					const b = await r.blob();
					img.setAttribute('src', await new Promise((res, rej) => {
						const fr = new FileReader();
						fr.onload = () => res(fr.result);
						fr.onerror = rej;
						fr.readAsDataURL(b);
					}));
				} catch (e) {
					img.closest('figure').remove();   // the text without this picture
				}
			}));
			// a sign the PDF for the iPhone's printing can write (it draws no icons)
			doc.querySelectorAll('.fx-hbtn[data-alt]').forEach((n) => {
				const i = doc.createElement('i');
				i.textContent = n.dataset.alt;
				n.appendChild(i);
			});
			return { name: title, html: '<!DOCTYPE html><html lang="' + d.lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' + title
				+ '</title><style>' + CSS + '</style></head><body><h1>' + title + '</h1>' + doc.body.innerHTML + '</body></html>' };
		}
		return { hit, show, page };
	}());

	window.FundusMiniMark = (function () {
		const KEY = 'fundus.minimark.synced';   // the Fundus version MiniMark was refreshed for
		let running = null;   // the check going on just now
		let taking = null;    // a newer version being taken just now (only this is worth waiting for)
		async function reg(url) {
			const sw = navigator.serviceWorker;
			return sw ? sw.getRegistration(new URL(url, location.href).href) : null;
		}
		/** Takes a fetched version at once; resolves true when it is in charge (false: failed or ms over). */
		function take(w, ms) {
			try {
				w.postMessage('SKIP_WAITING');
			} catch (e) {
				// gone meanwhile
			}
			return new Promise((resolve) => {
				const done = () => w.state === 'activated' || w.state === 'redundant';
				if (done()) {
					resolve(w.state === 'activated');
					return;
				}
				const t = setTimeout(() => resolve(false), ms);
				w.addEventListener('statechange', () => {
					if (done()) {
						clearTimeout(t);
						resolve(w.state === 'activated');
					}
				});
			});
		}
		/**
		 * Looks for a newer MiniMark on the server and takes it. Resolves true when the newest version
		 * is in charge, false without a MiniMark store (never opened on this device: nothing to refresh).
		 */
		function check(url) {
			if (!url) {
				return Promise.resolve(false);
			}
			if (running) {
				return running;
			}
			running = (async () => {
				try {
					const r = await reg(url);
					if (!r) {
						return false;
					}
					await r.update().catch(() => {});
					const w = r.installing || r.waiting;
					if (!w) {
						return true;
					}
					taking = take(w, 30000);
					try {
						return await taking;
					} finally {
						taking = null;
					}
				} catch (e) {
					return false;
				} finally {
					running = null;
				}
			})();
			return running;
		}
		/** At the start: once per Fundus version (a new package may bring a new MiniMark). */
		function sync(url, version) {
			let done = '';
			try {
				done = localStorage.getItem(KEY) || '';
			} catch (e) {
				// no storage: refresh every start
			}
			if (!url || done === version) {
				return;
			}
			check(url).then((ok) => {
				if (ok) {
					try {
						localStorage.setItem(KEY, version);
					} catch (e) {
						// next start again
					}
				}
			});
		}
		/**
		 * Before a MiniMark frame: only while a newer MiniMark is being taken just now (first start of
		 * a new Fundus version, and only when there is one) – a promise to wait for, at most ms.
		 * Otherwise (the usual case) null: load at once, without any extra step.
		 */
		function ready(url, ms) {
			// Not for the check itself (asking the server whether there is a newer MiniMark): that can
			// take seconds on the iPhone – every clip opened meanwhile waited the full 1.5 s (1.0.3.49–57)
			if (!taking) {
				return null;
			}
			return Promise.race([taking.catch(() => {}), new Promise((resolve) => setTimeout(resolve, ms || 1500))]);
		}
		/**
		 * The progress while MiniMark opens a file (app viewer, MiniMark on the Fundus page; design "B",
		 * Jo 1.0.4.74): a ring in the middle with the percentage and the step below it –
		 * "Loading" (gold) while the file comes from the server (MiniMark's {progress}), then
		 * "Building" (green) while MiniMark builds a big document ({build}, MiniMark 1.3.9.22 on),
		 * then "Finishing" (green, turning arc) for its last steps ({finish}, MiniMark 1.3.9.25 on).
		 * Gone when MiniMark shows the file (done) – at the latest after 60 s.
		 * Before the first report (and for files that send none, e.g. from the cache and small)
		 * the same card with a turning arc, appearing after 0.25 s by itself (it turns even while
		 * MiniMark keeps the page busy). labels: {load, build, finish, cancel, onCancel, pause, resume, paused, onPause}.
		 */
		function bar(box, labels) {
			labels = labels || {};
			/*
			 * One card from the start (1.0.4.78): until MiniMark reports how far it is, an arc turns in
			 * the ring ("Laden"); with the first report the same ring shows the percentage. Before, a
			 * spinner showed first and the card replaced it – a visible jump on big files.
			 */
			const R = 30;
			const C = 2 * Math.PI * R;
			const ring = document.createElement('div');
			ring.className = 'fx-mmring fx-mmring-wait';
			ring.setAttribute('role', 'progressbar');
			ring.setAttribute('aria-valuemin', '0');
			ring.setAttribute('aria-valuemax', '100');
			ring.innerHTML = '<svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">'
				+ '<circle class="fx-mmring-bg" cx="36" cy="36" r="' + R + '"/>'
				+ '<circle class="fx-mmring-fg" cx="36" cy="36" r="' + R + '" transform="rotate(-90 36 36)"'
				+ ' stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * 0.72).toFixed(1) + '"/>'
				+ '<text class="fx-mmring-pc" x="36" y="41" text-anchor="middle"></text></svg>'
				+ '<div class="fx-mmring-step"></div>';
			const fg = ring.querySelector('.fx-mmring-fg');
			const pc = ring.querySelector('.fx-mmring-pc');
			const step = ring.querySelector('.fx-mmring-step');
			step.textContent = labels.load || '';
			// a way out of a slow or hanging download (1.2.4.8, Jo): "Pause"/"Resume" (where the page runs
			// the download itself: labels.onPause) and "Cancel" in the card, shown softly once it has taken
			// 2 s – quick ones never show them. What they do is the page's.
			let pz = null;
			const btn = (text, fn) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = 'fx-mmring-x';
				x.textContent = text;
				x.addEventListener('click', (e) => {
					e.stopPropagation();
					fn();
				});
				return x;
			};
			if (labels.onPause || labels.onCancel) {
				const row = document.createElement('div');
				row.className = 'fx-mmring-btns';
				if (labels.onPause) {
					pz = btn(labels.pause || 'Pause', labels.onPause);
					pz.classList.add('fx-mmring-pz');
					row.appendChild(pz);
				}
				if (labels.onCancel) {
					row.appendChild(btn(labels.cancel || 'Cancel', labels.onCancel));
				}
				ring.appendChild(row);
				setTimeout(() => ring.classList.add('fx-mmring-slow'), 2000);
			}
			box.appendChild(ring);
			let phase = '';
			const t0 = Date.now();
			const show = (ph, done, total) => {
				if (!(total > 0)) {
					return;   // size unknown: the arc keeps turning
				}
				if (phase === 'finish') {
					return;   // a late report: MiniMark is already finishing
				}
				const v = Math.max(0, Math.min(100, Math.round(done / total * 100)));
				const waiting = ring.classList.contains('fx-mmring-wait');
				// small files arrive in one go: a ring jumping to 100 % would only flicker – keep turning
				if (waiting && ph === 'load' && (v >= 100 || Date.now() - t0 < 250)) {
					return;
				}
				if (ph !== phase || waiting) {
					// a new step starts where it is, without sliding back from where the last one ended
					phase = ph;
					ring.classList.remove('fx-mmring-wait');
					ring.classList.toggle('fx-mmring-build', ph === 'build');
					step.textContent = ph === 'build' ? (labels.build || '') : (labels.load || '');
					fg.style.transition = 'none';
					fg.setAttribute('stroke-dashoffset', (C * (1 - v / 100)).toFixed(1));
					void fg.getBoundingClientRect();
					fg.style.transition = '';
				}
				fg.setAttribute('stroke-dashoffset', (C * (1 - v / 100)).toFixed(1));
				pc.textContent = v + ' %';
				ring.setAttribute('aria-valuenow', String(v));
				ring.setAttribute('aria-valuetext', step.textContent + ' ' + v + ' %');
			};
			let t = 0;
			const done = () => {
				clearTimeout(t);
				ring.remove();
			};
			t = setTimeout(done, 60000);
			return {
				// paused (by hand, or the connection broke – why): the ring stands, the button says "Resume";
				// it stays however long the pause takes
				paused(on, why) {
					ring.classList.toggle('fx-mmring-paused', on);
					ring.classList.add('fx-mmring-slow');
					if (pz) {
						pz.textContent = on ? (labels.resume || 'Resume') : (labels.pause || 'Pause');
					}
					step.textContent = on ? (why || labels.paused || '') : (phase === 'build' ? (labels.build || '') : (labels.load || ''));
					clearTimeout(t);
					if (!on) {
						t = setTimeout(done, 60000);
					}
				},
				progress(loaded, total) {
					if (phase === 'build') {
						return;   // a late report of the reading: the building is already on
					}
					show('load', loaded, total);
					// every report gives another minute: a big file still coming keeps its ring (1.1.2.91)
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				build(doneN, total) {
					show('build', doneN, total);
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				// MiniMark's last steps after the build ({finish}, 1.3.9.25): no percentage – the arc turns
				// again in the green ring, "Finishing"
				finish() {
					phase = 'finish';
					ring.classList.add('fx-mmring-build', 'fx-mmring-wait');
					step.textContent = labels.finish || '';
					pc.textContent = '';
					fg.style.transition = 'none';
					fg.setAttribute('stroke-dashoffset', (C * 0.72).toFixed(1));
					void fg.getBoundingClientRect();
					fg.style.transition = '';
					ring.removeAttribute('aria-valuenow');
					ring.setAttribute('aria-valuetext', step.textContent);
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				done,
			};
		}
		/*
		 * Resolves once the page has been drawn (two frames on) – the frame with MiniMark goes in only
		 * then (1.0.4.70). A file opened a second time comes from the cache: MiniMark loaded and built
		 * it in one go, before the page had drawn even once since the spinner was put in – Safari then
		 * never showed the spinner (it can turn on its own only once it has been drawn). At most 120 ms.
		 */
		function painted() {
			return new Promise((resolve) => {
				const t = setTimeout(resolve, 120);
				requestAnimationFrame(() => requestAnimationFrame(() => {
					clearTimeout(t);
					resolve();
				}));
			});
		}
		/*
		 * Esc inside MiniMark (the frame has the keys) goes back to the list – while reading, and only
		 * when MiniMark itself did nothing with it: no find bar (findOpen), no dialog of its own open,
		 * not editing (editing() – leaving that stays with the tick). Same-origin frame: listened to
		 * from outside, MiniMark needs nothing for it.
		 */
		function escBack(frame, o) {
			let win;
			try {
				win = frame.contentWindow;
			} catch (e) {
				return;
			}
			if (!win) {
				return;
			}
			win.addEventListener('keydown', (e) => {
				if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
					return;
				}
				try {
					if (o.editing() || o.findOpen() || win.document.querySelector('dialog[open]')) {
						return;
					}
				} catch (err) {
					return;
				}
				e.preventDefault();
				o.close();
			});
		}
		/*
		 * The keys go to the document at once: once MiniMark shows the file, the keys (arrows, page keys,
		 * space, Home/End) scroll the text without a click into it first. MiniMark itself knows where that
		 * is in each of its views (reading, source, pages; reading and editing): it is asked with
		 * {mmFundus:{focusDoc:true}} (MiniMark 1.4.0.14) – Fundus no longer guesses its elements. Not when
		 * something in MiniMark already has the focus (a click, the find bar), unless force.
		 */
		function focusDoc(frame, force) {
			try {
				const d = frame.contentDocument;
				if (!force && d && d.hasFocus() && d.activeElement && d.activeElement !== d.body) {
					return;
				}
				frame.focus();
				frame.contentWindow.postMessage({ mmFundus: { focusDoc: true } }, location.origin);
			} catch (e) {
				// not reachable
			}
		}
		/*
		 * The keys to what the app's PDF and text viewer show (1.1.0.56): its scrolling box gets the
		 * focus, so the arrow keys, page keys and space scroll it (MiniMark: focusDoc above, which asks
		 * MiniMark). Without it the keys scrolled the list behind the viewer, or nothing.
		 */
		function focusBox(box, frame) {
			if (!box) {
				return;
			}
			if (!box.hasAttribute('tabindex')) {
				box.tabIndex = -1;
				box.style.outline = 'none';   // no focus ring around the whole page
			}
			if (frame) {
				frame.focus();
			}
			box.focus({ preventScroll: true });
		}
		/*
		 * Opened from a Fundus search (1.1.0.12): MiniMark starts with its find bar open and the search
		 * word in it – as the PDF and text viewers do. The keys stay with the document (arrows scroll):
		 * once MiniMark reports the bar open, the focus goes back from its field to the text.
		 */
		function autoFind(frame, text) {
			text = String(text || '').trim();   // with its quotes (MiniMark 1.4.0.7: Fundus' rules)
			if (!text || !frame.contentWindow) {
				return false;
			}
			frame.fxAutoFind = true;
			frame.contentWindow.postMessage({ mmFundus: { find: true, text } }, location.origin);
			return true;
		}
		/**
		 * A device with a mouse or trackpad (and so a keyboard): the find field may take the cursor.
		 * On a phone or tablet that would bring up the on-screen keyboard over the text.
		 */
		function keyboardFirst() {
			return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
		}
		/**
		 * MiniMark reported {find} after an autoFind. With a keyboard the cursor stays in the find field
		 * (1.1.0.54: Enter / Shift+Enter go to the next / previous place at once); on a phone or tablet the
		 * focus goes back to the text (no on-screen keyboard).
		 */
		function findReported(frame, open) {
			// the find bar closed (Esc, ×): MiniMark gives the keys back to the text itself (1.4.0.14)
			if (!open) {
				return;
			}
			if (frame && frame.fxAutoFind && open) {
				frame.fxAutoFind = false;
				setTimeout(() => {
					if (!keyboardFirst()) {
						focusDoc(frame, true);
						return;
					}
					try {
						const q = frame.contentDocument.getElementById('q');
						if (q) {
							frame.focus();
							q.focus({ preventScroll: true });
							q.select();
						}
					} catch (e) {
						// not reachable
					}
				}, 0);
			}
		}
		return { check, sync, ready, bar, painted, escBack, focusDoc, focusBox, autoFind, findReported, keyboardFirst };
	}());

	window.FundusCollect = function (o) {
		const tr = o.tr;
		// Whatever is saved from here carries the time zone of this device: the server's own idea of it may be missing, then clips were
		// saved an hour or two early (1.3.6.2, THE TIME A CLIP IS SAVED AT in CollectService). One place for all kinds, mails too.
		const send = o.request;
		o = Object.assign({}, o, {
			request: (method, path, data) => {
				let zone = '';
				try {
					zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
				} catch (e) {
					// without: the server's
				}
				return send(method, path, method === 'POST' && /^\/api\/collect(\/mail)?$/.test(path) ? Object.assign({ zone }, data) : data);
			},
		});
		const st = {
			kind: 'page', folders: [], base: '/Fundus', pageOk: true, loaded: 0, busy: false, done: null, tick: 0, saveLabel: '',
			uploads: [], searchSeq: 0, found: [], listOpen: false, listTyped: false, active: -1,
			docMode: (function () { try { return localStorage.getItem(DOCMODE_KEY) === 'clip' ? 'clip' : 'orig'; } catch (e) { return 'orig'; } }()),
			docName: '', docTitle: '', importing: null,   // a document converted into a clip: its file's name, the file sent to MiniMark
			photos: [], photoMd: null,   // "Photos": the prepared photos ({name, src, size, cap}), the clip made of them
			folderAuto: true,   // the folder is still the suggestion (from the web address), not typed or picked
			browser: null,   // page content from the bookmarklet: {html, selection}
		};
		try {
			const k = localStorage.getItem(KIND_KEY);
			if (KINDS.some((x) => x[0] === k)) {
				st.kind = k;
			}
		} catch (e) {
			// keep the default
		}

		const el = (tag, cls, text) => {
			const n = document.createElement(tag);
			if (cls) {
				n.className = cls;
			}
			if (text !== undefined) {
				n.textContent = text;
			}
			return n;
		};

		// ------------------------------------------------------------------ build

		const form = el('div', 'fx-col');
		const doneBox = el('div', 'fx-col-done');
		doneBox.hidden = true;
		o.body.append(form, doneBox);

		// Kind first: it decides which fields follow. Buttons, as the kinds in the filter (1.0.4.58 – the
		// drop-down is gone again: the top part folds away while writing, so there is room)
		const kindRow = el('div', 'fx-col-kinds');
		const kindBox = el('div', 'fx-col-modes fx-col-kindbtns');
		kindBox.setAttribute('role', 'group');
		kindBox.setAttribute('aria-label', tr('Type'));
		const kindOpt = {};
		KINDS.filter(([id]) => id !== 'file' || window.FundusFile).forEach(([id, label]) => {
			const b = el('button', 'fx-col-mode', tr(label));
			b.type = 'button';
			b.dataset.kind = id;
			b.setAttribute('aria-pressed', 'false');
			b.addEventListener('click', () => {
				setKind(id);
				if (id === 'file' && filing) {
					filing.open('', 0);   // the binders as they are now
				}
			});
			kindOpt[id] = b;
			kindBox.appendChild(b);
		});
		kindRow.append(el('span', 'fx-col-label', tr('Type')), kindBox);

		// Folder: field with a list below (used lately first; typing searches folders; a new name → new folder)
		const mRow = el('div', 'fx-col-mrow');
		const mLabel = el('label', 'fx-col-label', tr('Folder'));
		const mBox = el('div', 'fx-col-mbox');
		const mInput = el('input', 'fx-col-input fx-col-minput');
		mInput.type = 'text';
		mInput.autocomplete = 'off';
		mInput.spellcheck = false;
		mInput.setAttribute('autocapitalize', 'off');
		mInput.placeholder = tr('e.g. Heise or /Work/Clips');
		mInput.id = 'fx-col-folder-' + Math.random().toString(36).slice(2, 8);
		mLabel.htmlFor = mInput.id;
		const mList = el('div', 'fx-col-list');
		mList.hidden = true;
		mList.setAttribute('role', 'listbox');
		mList.addEventListener('mousedown', (e) => e.preventDefault());   // keep the focus in the field
		// a button at the right of the field opens the folder picker (1.1.2.41, Jo: as in the filter) –
		// it starts in the folder already in the field; the app and the Nextcloud page bring their own
		const mField = el('div', 'fx-col-mfield');
		mField.appendChild(mInput);
		if (typeof o.pickFolder === 'function') {
			const pickBtn = el('button', 'fx-col-mpick');
			pickBtn.type = 'button';
			pickBtn.title = tr('Choose folder …');
			pickBtn.setAttribute('aria-label', tr('Choose folder …'));
			pickBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
			pickBtn.addEventListener('mousedown', (e) => e.preventDefault());   // the field keeps no focus: its list stays shut
			pickBtn.addEventListener('click', async () => {
				hideList();
				let p = null;
				try {
					p = await o.pickFolder(mInput.value.trim());
				} catch (e) {
					p = null;
				}
				if (typeof p === 'string') {
					pick(p === '' ? '/' : p);
				}
			});
			mField.classList.add('fx-col-haspick');
			mField.appendChild(pickBtn);
		}
		mBox.append(mField, mList);
		mRow.append(mLabel, mBox);

		// Fields (shown per kind)
		const fields = el('div', 'fx-col-fields');
		const field = (key, label, kind, opts) => {
			const w = el('label', 'fx-col-field');
			w.dataset.f = key;
			const cap = el('span', 'fx-col-label', tr(label));
			const inp = el(kind === 'area' ? 'textarea' : 'input', kind === 'area' ? 'fx-col-area' : 'fx-col-input');
			if (kind !== 'area') {
				inp.type = kind || 'text';
			}
			Object.assign(inp, opts || {});
			w.append(cap, inp);
			fields.appendChild(w);
			return inp;
		};
		const fUrl = field('url', 'Web address', 'url', { placeholder: 'https://…', autocomplete: 'off', spellcheck: false });
		fUrl.setAttribute('autocapitalize', 'off');
		fUrl.setAttribute('inputmode', 'url');
		const fText = field('text', 'Text', 'area', { rows: 6 });
		const fTitle = field('title', 'Title', 'text', { autocomplete: 'off' });
		// Document: choose files (several possible)
		const docBox = el('div', 'fx-col-field fx-col-docs');
		docBox.dataset.f = 'doc';
		const docBtn = el('button', 'fx-col-pickbtn fx-col-default', tr('Choose files …'));   // a source picker: looks like "Choose photos" (1.2.4.3, Jo)
		docBtn.type = 'button';
		const docInput = el('input');
		docInput.type = 'file';
		docInput.multiple = true;
		docInput.hidden = true;
		const docList = el('ul', 'fx-col-chosen');
		// Store the files as they are, or convert one (Markdown, Word, PDF) into a clip with MiniMark
		const modeRow = el('div', 'fx-col-modes');
		modeRow.setAttribute('role', 'group');
		const modeBtn = {};
		[['orig', 'Store as original'], ['clip', 'Convert into a clip']].forEach(([id, label]) => {
			const b = el('button', 'fx-col-mode', tr(label));
			b.type = 'button';
			b.addEventListener('click', () => setDocMode(id));
			modeBtn[id] = b;
			modeRow.appendChild(b);
		});
		docBox.append(el('span', 'fx-col-label', tr('Documents')), modeRow, docBtn, docInput, docList);
		fields.appendChild(docBox);
		// Photos: from the photo library, the camera or files (several), made into one clip
		const photoBox = el('div', 'fx-col-field fx-col-docs fx-col-photos');
		photoBox.dataset.f = 'photos';
		// marked like "From the clipboard" (blue frame): the one thing to do here (Jo, 1.0.4.58)
		const photoBtn = el('button', 'fx-col-pickbtn fx-col-default', tr('Choose photos …'));
		photoBtn.type = 'button';
		const photoInput = el('input');
		photoInput.type = 'file';
		photoInput.multiple = true;
		photoInput.accept = 'image/*';
		photoInput.hidden = true;
		const photoList = el('ul', 'fx-col-chosen fx-col-photolist');
		const photoSum = el('p', 'fx-col-hint fx-col-photosum');   // number and size of all (photoTotal)
		photoSum.hidden = true;
		photoSum.setAttribute('role', 'status');
		photoBox.append(el('span', 'fx-col-label', tr('Photos')), photoBtn, photoInput, photoList, photoSum);
		fields.appendChild(photoBox);
		// mails from the list (1.3.5.17): js/collect 09-mail-clip.js
		const mails = window.FundusMailClip ? window.FundusMailClip({ tr, el, request: o.request, busy, setMsg, askChoice, convertWeb: (r) => (o.imageUrl ? convertWeb(r) : 0),
			changed: () => setKind('mail', false) }) : null;
		if (mails) {
			fields.appendChild(mails.node);
		}
		// Content from the clipboard (copied in the browser, e.g. "Select all" + "Copy" on a phone):
		// the page as the user sees it – signed in – when the bookmarklet is not at hand
		const pasteBox = el('div', 'fx-col-field fx-col-paste');
		pasteBox.dataset.f = 'paste';
		const pasteArea = el('textarea', 'fx-col-area fx-col-pastearea');
		pasteArea.rows = 2;
		pasteArea.placeholder = tr('Paste here (tap and hold, or ⌘V / Ctrl+V)');
		const pasteBtn = el('button', 'fx-col-pickbtn', tr('From the clipboard'));
		pasteBtn.type = 'button';
		pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.read);
		const pasteStat = el('p', 'fx-col-pastestat');
		pasteStat.hidden = true;
		const pasteDrop = el('button', 'fx-col-pickbtn', tr('Remove'));
		pasteDrop.type = 'button';
		pasteDrop.hidden = true;
		const pasteBtns = el('div', 'fx-col-pastebtns');
		pasteBtns.append(pasteBtn, pasteDrop);
		pasteBox.append(el('span', 'fx-col-label', tr('Paste content')), pasteArea, pasteStat, pasteBtns);
		fields.appendChild(pasteBox);
		const fTags = field('tags', 'Tags', 'text', { autocomplete: 'off', placeholder: tr('separated by commas') });
		fTags.setAttribute('autocapitalize', 'off');
		window.FundusTags.use(o.request, o.uid);
		tagSuggest(fTags);
		const fNote = field('note', 'Note', 'area', { rows: 3 });
		// Note: written in MiniMark (embedded, #embed=1&note=1); its first line becomes the title.
		// A MiniMark that does not know this mode (no {ready, note} message) → the plain text field.
		const mmBox = el('div', 'fx-col-field fx-col-mm');
		mmBox.dataset.f = 'mm';
		const mmWait = el('p', 'fx-col-mmwait', tr('Loading …'));
		mmBox.appendChild(mmWait);
		fields.appendChild(mmBox);
		const mm = { fr: null, ready: false, failed: !o.minimark, retried: false, timer: 0, asks: new Map(), n: 0 };

		// Art, Ordner, Tags: on top, in a part that folds to one line while writing below it (more room,
		// above all for MiniMark on a phone); a tap on that line opens it again
		const tagsWrap = fTags.parentNode;
		const top = el('div', 'fx-col-top');
		const topSum = el('button', 'fx-col-topsum');
		topSum.type = 'button';
		topSum.setAttribute('aria-expanded', 'true');
		const topSumText = el('span', 'fx-col-topsumtext');
		topSum.append(topSumText, el('span', 'fx-col-topsumarrow'));
		topSum.addEventListener('click', () => fold(false));
		const topBody = el('div', 'fx-col-topbody');
		// documents from the computer straight into a filing binder (1.2.7.3, Jo): binder and tab as everywhere
		// (js/props.js FundusBinderPick) – only for documents kept as they are, and once the user has binders
		const bp = { pick: null, wrap: el('div', 'fx-col-binders'), has: false, loaded: 0 };
		bp.wrap.hidden = true;
		topBody.append(kindRow, mRow, bp.wrap, tagsWrap);
		top.append(topSum, topBody);

		const hint = el('p', 'fx-col-hint');
		const msg = el('p', 'fx-col-msg');
		msg.setAttribute('aria-live', 'polite');
		// "Ordner einordnen" (1.2.7.58): the documents of a Nextcloud folder into a filing binder – its own fields
		const filing = window.FundusFile ? window.FundusFile({ tr, request: o.request, pickFolder: o.pickFolder, show: o.searchFor,
			close: () => close(true), yesClass: o.save.className }) : null;
		if (filing) {
			filing.node.hidden = true;
		}
		form.append(top, fields, hint, msg);
		if (filing) {
			form.insertBefore(filing.node, hint);
		}

		// Shown after collecting
		const doneText = el('p', 'fx-col-donetext');
		const doneBtns = el('div', 'fx-col-donebtns');
		const doneOpen = el('button', 'fx-col-pickbtn', tr('Open'));
		doneOpen.type = 'button';
		const doneMore = el('button', 'fx-col-pickbtn', tr('Collect more'));
		doneMore.type = 'button';
		doneBtns.append(doneOpen, doneMore);
		const doneTime = el('p', 'fx-col-donetime');
		doneBox.append(doneText, doneTime, doneBtns);

		// ------------------------------------------------------------ behaviour

		/* Which fields a kind uses, in this order. */
		const USE = {
			// tags first, right under the folder (room below for their suggestions); a note has no
			// title field – its first line is the title – and is written in MiniMark ('mm') if possible
			// the same order for every kind (Art, Ordner and Tags stand above, in the part that folds away);
			// a web page gets "Paste content" after the address, marked text comes after the title
			note: ['title', 'text'],
			link: ['url', 'title', 'note'],
			clip: ['url', 'title', 'text', 'note'],
			page: ['url', 'title', 'note'],
			full: ['url', 'title', 'note'],
			doc: ['doc'],
			photo: ['photos', 'title'],
			file: [],   // its fields are the filing's own (FundusFile)
			mail: ['mails', 'title', 'note'],
		};
		const LABEL = {
			text: { note: 'Text', clip: 'Marked text', page: 'Marked text', full: 'Marked text' },
			url: { clip: 'Source (web address)' },
			title: {
				link: 'Title (optional – taken from the page)', page: 'Title (optional – taken from the page)',
				full: 'Title (optional – taken from the page)', clip: 'Title (optional)',
				photo: 'Title (optional – taken from the photos)',
				note: 'Title (optional – taken from the note)', doc: 'Title (optional – taken from the document)',
			},
		};
		const HINT = {
			page: 'Fundus loads the page and keeps its main text and images (without menus and ads).',
			full: 'Fundus keeps the whole page with its images, only without menus, footer and share buttons.',
			doc: 'The files are uploaded into the folder.',
			mail: 'The attachments become files of their own in the same folder. The mail itself stays in your mailbox.',
		};

		// ---- the top part folds while writing below it
		let foldQuiet = 0;   // until then a focus does not fold (the dialog's own first focus)
		function foldText() {
			const k = KINDS.find((x) => x[0] === st.kind);
			const parts = [k ? tr(k[1]) : st.kind === 'mail' ? tr('E-mail') : '', mInput.value.trim() || '…'];
			const tags = fTags.value.split(',').map((t) => t.trim()).filter((t) => t !== '');
			if (tags.length && !tagsWrap.hidden) {
				parts.push(tags.join(', '));
			}
			topSumText.textContent = parts.join(' · ');
		}
		function fold(on, force) {
			if (on && ((!force && Date.now() < foldQuiet) || top.classList.contains('fx-col-folded'))) {
				return;
			}
			if (on) {
				hideList();
				foldText();
			}
			top.classList.toggle('fx-col-folded', on);
			topSum.setAttribute('aria-expanded', on ? 'false' : 'true');
		}
		// a field below gets the focus, or a tap / typing in MiniMark (its frame is of the same origin): fold
		// Only fields to write in: a button below (Choose a file …, the document pills) moved up under the
		// pointer as the part folded on its focus – the click then missed it
		fields.addEventListener('focusin', (e) => {
			if (e.target.matches('textarea, input:not([type="file"]):not([type="button"]):not([type="checkbox"]):not([type="radio"])')) {
				fold(true);
			}
		});
		function foldOnFrame(fr) {
			try {
				const d = fr.contentDocument;
				['pointerdown', 'keydown'].forEach((t) => d.addEventListener(t, () => fold(true), { capture: true, passive: true }));
			} catch (e) {
				// not reachable: stays open
			}
		}

		/** MiniMark is the editor: a note, or a document converted into a clip. */
		function mmUse() {
			return st.kind === 'note' || st.kind === 'photo' || (st.kind === 'doc' && st.docMode === 'clip');
		}
		function setDocMode(id) {
			if (st.docMode === id) {
				return;
			}
			st.docMode = id;
			try {
				localStorage.setItem(DOCMODE_KEY, id);
			} catch (e) {
				// not remembered
			}
			st.uploads = [];
			st.docName = '';
			renderChosen();
			if (mm.fr) {
				mmStop();   // a new, empty document
			}
			setKind(st.kind);
		}

		/** The sheet / dialog around the body (the page's frame). */
		function frameOf() {
			return o.body.closest('.fa-sheet, dialog') || o.body.parentNode;
		}

		// ---- MiniMark for notes
		function mmStart() {
			if (mm.failed || mm.fr) {
				return;
			}
			const fr = el('iframe', 'fx-col-mmframe');
			fr.setAttribute('aria-label', 'MiniMark');
			fr.style.visibility = 'hidden';   // shown once it has said it can do notes
			mmWait.hidden = false;
			mm.timer = setTimeout(mmFail, 15000);
			fr.addEventListener('load', () => {
				if (fr.getAttribute('src')) {
					foldOnFrame(fr);
				}
				if (!mm.ready && fr.getAttribute('src')) {   // not the empty frame before its address is set
					clearTimeout(mm.timer);
					mm.timer = setTimeout(mmFail, 4000);   // loaded but silent: an older MiniMark
				}
			});
			mm.fr = fr;
			// a MiniMark version being fetched just now first (else the old one would answer); the frame
			// goes in with its address set (else Safari adds a step to the browser's history)
			const go = () => {
				if (mm.fr === fr) {
					fr.src = o.minimark + '#embed=1&note=1';
					mmBox.appendChild(fr);
				}
			};
			const wait = window.FundusMiniMark.ready(o.minimark);
			if (wait) {
				wait.then(go);
			} else {
				go();
			}
		}
		function mmStop() {
			clearTimeout(mm.timer);
			if (mm.fr) {
				mm.fr.remove();
				mm.fr = null;
			}
			mm.ready = false;
			mm.asks.forEach((a) => a.reject(new Error('gone')));
			mm.asks.clear();
		}
		/*
		 * A silent frame: most likely an old MiniMark from its store (one without notes). Look for the
		 * new one now and take it (window.FundusMiniMark). True: the newest version is in charge.
		 */
		function mmFresh() {
			return window.FundusMiniMark.check(o.minimark);
		}

		async function mmFail() {
			if (mm.ready || !mm.fr) {
				return;
			}
			const fr = mm.fr;
			if (!mm.retried) {
				// silent: most likely the old version from MiniMark's store – load again once the new one is in charge
				mm.retried = true;
				clearTimeout(mm.timer);
				mm.timer = setTimeout(mmFail, 40000);
				if (await mmFresh() && mm.fr === fr && !mm.ready) {
					clearTimeout(mm.timer);
					mm.timer = setTimeout(mmFail, 15000);
					try {
						fr.contentWindow.location.reload();
					} catch (e) {
						fr.src = fr.src;
					}
					return;
				}
				if (mm.ready || mm.fr !== fr) {
					return;
				}
			}
			mm.failed = true;   // this dialog: the plain text field (the next one tries MiniMark again)
			mmStop();
			if (st.kind === 'note') {
				setKind('note');
			}
		}
		function mmPost(m) {
			try {
				mm.fr.contentWindow.postMessage({ mmFundus: m }, location.origin);
			} catch (e) {
				// gone meanwhile
			}
		}
		window.addEventListener('message', (e) => {
			if (!mm.fr || e.source !== mm.fr.contentWindow || e.origin !== location.origin || !e.data || !e.data.mmFundus) {
				return;
			}
			const m = e.data.mmFundus;
			if (m.ready && m.note && !mm.ready) {
				mm.ready = true;
				clearTimeout(mm.timer);
				mm.fr.style.visibility = '';
				mmWait.hidden = true;
				if (mmUse() && !form.hidden) {
					focusFirst();
				}
				mmImportNow();   // a file chosen while MiniMark was still loading
			}
			if (m.get !== undefined && typeof m.md === 'string') {
				const a = mm.asks.get(m.get);
				if (a) {
					mm.asks.delete(m.get);
					a.resolve(m.md);
				}
			}
			if (m.submit) {
				submit();   // ⌘/Ctrl + Enter inside MiniMark
			}
			if (m.imported) {
				busy(false);
				if (m.imported.ok) {
					setMsg('');
					st.docTitle = String(m.imported.title || '').trim();   // the document's own heading (MiniMark 1.4.4.9)
					suggestTitle();
				} else {
					setMsg(tr('The file could not be converted: {error}', { error: String(m.imported.error || '') }), true);
				}
			}
		});
		/** The note as written: MiniMark's Markdown, or the plain text field. */
		function noteText() {
			if (!mm.fr) {
				return Promise.resolve(fText.value);
			}
			if (!mm.ready) {
				return Promise.resolve('');
			}
			return new Promise((resolve, reject) => {
				const id = ++mm.n;
				const t = setTimeout(() => {
					mm.asks.delete(id);
					reject(new Error(tr('The note could not be read.')));
				}, 5000);
				mm.asks.set(id, {
					resolve: (v) => { clearTimeout(t); resolve(v); },
					reject: (er) => { clearTimeout(t); reject(er); },
				});
				mmPost({ get: id });
			});
		}
		/** The chosen file goes to MiniMark, which converts it into the document shown (Markdown, Word, PDF). */
		async function mmImportNow() {
			const f = st.kind === 'photo' ? st.photoMd : st.kind === 'note' ? st.noteFile
				: (st.docMode === 'clip' && st.kind === 'doc' && st.uploads[0]);
			if (!f || !mm.ready || st.importing === f) {
				return;
			}
			st.importing = f;
			if (st.kind === 'note') {
				// text dropped on the window (1.1.2.16): into the note as it came (with its formatting)
				st.noteFile = null;
				mm.fr.contentWindow.postMessage({ mmFundus: { import: { name: f.name, data: await f.arrayBuffer() } } }, location.origin);
				return;
			}
			if (st.kind !== 'photo') {
				fold(true, true);   // Art, Ordner, Tags to one line: room for the converted document
			}
			// (photos: they stay open – the folder is often changed for photos; 1.0.4.52)
			busy(true, st.kind === 'photo' ? tr('Preparing the photos …') : tr('Converting “{name}” …', { name: f.name }));
			try {
				const data = await f.arrayBuffer();
				mm.fr.contentWindow.postMessage({ mmFundus: { import: { name: f.name, data } } }, location.origin, [data]);
			} catch (e) {
				busy(false);
				setMsg(e.message, true);
			}
		}

		/** A note with text that closing would throw away. */
		async function hasNote() {
			if (st.done || st.busy || !mmUse() || form.hidden) {
				return false;
			}
			try {
				return (await noteText()).trim() !== '';
			} catch (e) {
				return false;
			}
		}

		// ---- "Discard note?" (on Cancel, ×, Esc or swiping down with text in the note)
		let askBox = null;
		function askDiscard() {
			if (!askBox) {
				askBox = el('div', 'fx-col-ask');
				const panel = el('div', 'fx-col-askpanel');
				panel.setAttribute('role', 'alertdialog');
				const go = el('button', o.save.className + ' fx-col-askgo', tr('Discard'));
				go.type = 'button';
				go.addEventListener('click', () => close(true));
				const stay = el('button', o.cancel.className + ' fx-col-askstay', tr('Keep writing'));
				stay.type = 'button';
				stay.addEventListener('click', () => {
					closeAsk();
					if (mm.ready) {
						mmPost({ focus: true });
					}
				});
				panel.append(el('h3', 'fx-col-asktitle', tr(st.kind === 'doc' || st.kind === 'photo' ? 'Discard clip?' : 'Discard note?')), el('p', 'fx-col-asktext', tr('The text you wrote will be lost.')), go, stay);
				askBox.appendChild(panel);
				askBox.addEventListener('click', (e) => {
					if (e.target === askBox) {
						closeAsk();
					}
				});
			}
			askBox.querySelector('.fx-col-asktitle').textContent = tr(st.kind === 'doc' || st.kind === 'photo' ? 'Discard clip?' : 'Discard note?');
			frameOf().appendChild(askBox);
			askBox.hidden = false;
			askBox.querySelector('.fx-col-askstay').focus();
		}
		function closeAsk() {
			if (askBox) {
				askBox.hidden = true;
			}
		}

		/*
		 * A question with several answers (1.2.6.43: a file of that name is there already) – the look of
		 * "Discard note?". buttons: [{id, label, danger}] (the last one has the focus); all: a checkbox "Apply to all"
		 * below the text. Resolves {id, all}; a tap beside it or Esc: the first button's id (cancel).
		 */
		function askChoice(title, text, buttons, all) {
			return new Promise((resolve) => {
				const box = el('div', 'fx-col-ask');
				const panel = el('div', 'fx-col-askpanel fx-col-choice');
				panel.setAttribute('role', 'alertdialog');
				panel.append(el('h3', 'fx-col-asktitle', title), el('p', 'fx-col-asktext', text));
				let cb = null;
				if (all) {
					const lab = el('label', 'fx-col-askall');
					cb = el('input');
					cb.type = 'checkbox';
					lab.append(cb, document.createTextNode(' ' + tr('Apply to all')));
					panel.append(lab);
				}
				const end = (id) => {
					document.removeEventListener('keydown', key, true);
					box.remove();
					resolve({ id, all: !!(cb && cb.checked) });
				};
				const key = (e) => {
					if (e.key === 'Escape') {
						e.preventDefault();
						e.stopPropagation();
						end(buttons[0].id);
					}
				};
				const btns = buttons.map((b) => {
					const x = el('button', (b.danger ? o.save.className + ' fx-col-askgo' : o.cancel.className + ' fx-col-askstay') + ' fx-col-askbtn', b.label);
					x.type = 'button';
					x.addEventListener('click', () => end(b.id));
					return x;
				});
				panel.append(...btns);
				box.appendChild(panel);
				box.addEventListener('click', (e) => {
					if (e.target === box) {
						end(buttons[0].id);
					}
				});
				document.addEventListener('keydown', key, true);
				frameOf().appendChild(box);
				btns[btns.length - 1].focus();
			});
		}

		function setKind(id, keep) {
			if ((id === 'page' || id === 'full') && !st.pageOk) {
				return;
			}
			kindOpt.file && (kindOpt.file.hidden = !window.FundusFiling.on());
			if (id === 'file' && (!filing || !window.FundusFiling.on())) {
				id = 'doc';
			}
			if (id === 'mail' && st.kind !== 'mail') {
				st.kindWas = st.kind;   // back to it with the next opening
			}
			st.kind = id;
			kindRow.hidden = id === 'mail';
			try {
				if (keep !== false && id !== 'mail') {
					localStorage.setItem(KIND_KEY, id);   // not when the filing chose it for where one stands (1.2.7.58)
				}
			} catch (e) {
				// not remembered
			}
			// "Ordner einordnen": the filing's fields instead of the collect fields, its button "Einordnen" (1.2.7.58)
			const isFile = id === 'file';
			mRow.hidden = isFile;
			if (filing) {
				filing.node.hidden = !isFile;
			}
			saveLabel();
			Object.keys(kindOpt).forEach((k) => kindOpt[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'));
			// From the browser with marked text: a web page keeps the marked text as a quote, too
			const use = USE[id].slice();
			if (id === 'mail' && mails.list.length > 1) {
				use.splice(use.indexOf('title'), 1);   // each takes its subject
			}
			if ((id === 'page' || id === 'full') && st.browser && st.browser.selection) {
				use.splice(use.indexOf('title') + 1, 0, 'text');
			}
			// Paste field: for a web page, unless the bookmarklet brought the page already
			if ((id === 'page' || id === 'full') && !(st.browser && !st.browser.pasted)) {
				use.splice(use.indexOf('url') + 1, 0, 'paste');
				markPaste();
			}
			if (id === 'note' && !mm.failed) {
				use[use.indexOf('text')] = 'mm';
				mmStart();
			}
			// a document converted into a clip: the file, then MiniMark showing the result
			const docClip = id === 'doc' && st.docMode === 'clip';
			if (docClip) {
				use.push('title');   // a title of one's own, else the document's (1.0.4.60)
			}
			if (docClip || id === 'photo') {
				use.push('mm');
				mmStart();
			}
			Object.keys(modeBtn).forEach((m) => modeBtn[m].setAttribute('aria-pressed', m === st.docMode ? 'true' : 'false'));
			docInput.multiple = !docClip;
			docInput.accept = docClip ? '.md,.markdown,.txt,.docx,.pdf,.html,.htm' : '';
			docBtn.textContent = tr(docClip ? 'Choose a file …' : 'Choose files …');
			// a note (and a converted document) gets (nearly) the whole screen
			frameOf().classList.toggle('fx-col-tall', id === 'note' || docClip || id === 'photo');
			use.forEach((k) => fields.appendChild(fields.querySelector('[data-f="' + k + '"]')));
			tagsWrap.hidden = (id === 'doc' && !docClip) || isFile;   // an original document gets no tags, a clip does
			bpShow();
			fields.querySelectorAll('[data-f]').forEach((w) => {
				const k = w.dataset.f;
				w.hidden = !use.includes(k);
				const labels = LABEL[k];
				if (labels) {
					w.querySelector('.fx-col-label').textContent = tr(labels[id] || (k === 'url' ? 'Web address' : k === 'title' ? 'Title' : 'Text'));
				}
			});
			hint.textContent = id === 'photo' ? tr('Each photo is made smaller (at most {w} × {h} pixels); when and where it was taken goes below it. You can still write in the clip below.', { w: PHOTO.w, h: PHOTO.h })
				: docClip ? tr('Markdown, Word, PDF or HTML – MiniMark converts it, images included; you can still edit it below.')
				: (id === 'page' || id === 'full') && st.browser
				? tr(st.browser.pasted ? 'The page comes from the clipboard, as you copied it.' : 'The page comes from your browser, as you see it – also parts only visible when signed in.')
				: (HINT[id] ? tr(HINT[id]) : '');
			hint.hidden = hint.textContent === '';
			setMsg('');
			suggestFolder();   // a kind with or without web address
			suggestTitle();
		}

		/*
		 * THE TITLE, PROPOSED (1.3.6.11, Jo): the empty title field shows in grey what the clip will be called without a title of one's own.
		 *  1. A placeholder, no value: who types writes his own title, who leaves it empty gets this one – the server makes it again on saving
		 *     (CollectService::titleFor() is the same rule; test: tests/ui/collect_title.js).
		 *  2. Web page, whole page, link, marked text: the server reads the page. Until it answers the tab's title stands there, if known.
		 *     Photos: place and date. A converted document: its heading, else the file's name. A note: its first line (the plain field;
		 *     MiniMark's stands right below). A mail has its subject in the field already.
		 *  3. Never in the way: after a pause in typing, only for a complete address, no message when it fails, a late answer for another
		 *     address is dropped, an answer had already is kept while the dialog lives.
		 */
		const titles = new Map();   // what was asked => the title
		let titleTimer = null;
		let titleFor = '';
		const firstLine = (s) => {
			const t = (String(s || '').trim().split('\n')[0] || '').replace(/^[#>*\-\s]+/, '').trim();
			return t.length > 70 ? t.slice(0, 70).replace(/\s+\S*$/, '') + ' …' : t;
		};
		function suggestTitle() {
			clearTimeout(titleTimer);
			const put = (t) => {
				fTitle.placeholder = t || '';
			};
			const k = st.kind;
			titleFor = '';
			if (k === 'photo') {
				put(st.photoTitle);
				return;
			}
			if (k === 'doc') {
				put(st.docMode === 'clip' ? st.docTitle || String(st.docName || '').replace(/\.(md|markdown|txt|docx|pdf|html?)$/i, '') : '');
				return;
			}
			const url = fUrl.value.trim();
			if (k === 'note' || (k === 'clip' && !url)) {
				put(k === 'note' && mm.fr ? '' : firstLine(fText.value));
				return;
			}
			if (!['page', 'full', 'link', 'clip'].includes(k) || !/^(https?:\/\/)?[^\s/:]+\.[^\s/.]{2,}([/:?#]|$)/i.test(url)) {
				put('');
				return;
			}
			const html = st.browser ? st.browser.html : '';
			const key = [k, url, html.length].join(' ');
			if (titles.has(key)) {
				put(titles.get(key));
				return;
			}
			const tab = url === st.pageUrl ? st.pageTitle : '';
			put(tab);
			titleFor = key;
			titleTimer = setTimeout(async () => {
				const data = { kind: k, url };
				if (tab) {
					data.tabTitle = tab;
				}
				if (html) {
					data.html = html;
					if (st.browser && st.browser.pasted) {
						data.pasted = 1;
					}
				}
				let t = '';
				try {
					t = String((await o.request('POST', '/api/collect/title', data)).title || '');
				} catch (e) {
					return;   // without a proposal
				}
				if (t) {
					titles.set(key, t);
				}
				if (titleFor === key && t) {
					put(t);
				}
			}, 500);
		}

		/* Takes copied content: HTML when the clipboard has it (headings, pictures), else plain text. */
		function takePaste(html, text) {
			html = String(html || '').trim();
			text = String(text || '').trim();
			if (!html && !text) {
				setMsg(tr('The clipboard is empty.'), true);
				return;
			}
			if (!html) {
				const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
				html = text.split(/\n\s*\n/).map((x) => '<p>' + esc(x.trim()).replace(/\n/g, '<br>') + '</p>').join('\n');
			}
			if (!/<body[\s>]/i.test(html)) {
				// a copied part of a page: a page of its own, titled as the shared page
				const t = (st.pageTitle || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
				html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + t + '</title></head><body>' + html + '</body></html>';
			}
			const pics = (html.match(/<img\b/gi) || []).length;
			const chars = (text || html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').length;
			st.browser = { html, selection: '', pages: [], pasted: true };
			pasteArea.value = '';
			pasteArea.hidden = true;
			pasteBtn.hidden = true;
			pasteBtn.classList.remove('fx-col-default');
			pasteDrop.hidden = false;
			pasteStat.hidden = false;
			pasteStat.textContent = tr('Taken: {chars} characters, {n} pictures.', { chars: chars.toLocaleString(), n: pics });
			setKind(st.kind);
		}

		function dropPaste() {
			if (st.browser && st.browser.pasted) {
				st.browser = null;
			}
			pasteArea.value = '';
			pasteArea.hidden = false;
			pasteBtn.hidden = !(navigator.clipboard && navigator.clipboard.read);
			pasteDrop.hidden = true;
			pasteStat.hidden = true;
		}

		pasteArea.addEventListener('paste', (e) => {
			const cd = e.clipboardData;
			if (!cd) {
				return;   // left to the input event below
			}
			e.preventDefault();
			takePaste(cd.getData('text/html'), cd.getData('text/plain'));
		});
		// Text put in without a paste event (keyboard clipboard suggestions): plain text
		pasteArea.addEventListener('input', () => {
			if (pasteArea.value.trim().length > 20) {
				takePaste('', pasteArea.value);
			}
		});
		/*
		 * "From the clipboard" as the default button while the page is not taken yet: forgetting it
		 * gives only the teaser of a paywalled article. Where the browser lets us look without asking
		 * (permission already given), only when the clipboard really holds something.
		 */
		async function markPaste() {
			const on = (v) => pasteBtn.classList.toggle('fx-col-default', v && !pasteBtn.hidden && !(st.browser && st.browser.pasted));
			on(true);
			try {
				const p = navigator.permissions && await navigator.permissions.query({ name: 'clipboard-read' });
				if (!p || p.state !== 'granted') {
					return;
				}
				let has = false;
				for (const item of await navigator.clipboard.read()) {
					if (item.types.includes('text/html') || item.types.includes('text/plain')) {
						has = true;
					}
				}
				on(has);
			} catch (e) {
				// cannot look: it stays marked
			}
		}
		window.addEventListener('focus', () => {
			if (!pasteBtn.hidden && pasteBox.offsetParent !== null) {
				markPaste();   // back from the browser, maybe with something copied
			}
		});

		pasteBtn.addEventListener('click', async () => {
			try {
				let html = '';
				let text = '';
				for (const item of await navigator.clipboard.read()) {
					if (!html && item.types.includes('text/html')) {
						html = await (await item.getType('text/html')).text();
					}
					if (!text && item.types.includes('text/plain')) {
						text = await (await item.getType('text/plain')).text();
					}
				}
				takePaste(html, text);
			} catch (e) {
				setMsg(tr('The clipboard could not be read. Tap and hold the field and choose “Paste”.'), true);
				pasteArea.focus();
			}
		});
		pasteDrop.addEventListener('click', () => {
			dropPaste();
			setKind(st.kind);
		});

		function setMsg(text, error) {
			// the browser's own words for a request that never left it (Safari "Load failed", Chrome
			// "Failed to fetch", Firefox "NetworkError …") within a second of sending: an ad blocker
			// holding it back (1.2.4.32, Jo: uBlock Origin Lite on the iPhone stopped every clip at once
			// with "Load failed"). Later it is a connection lost on the way – the browser's words stay.
			if (error && st.sentAt && Date.now() - st.sentAt < 1000 && /Load failed|Failed to fetch|NetworkError/i.test(String(text || ''))) {
				text = tr('Collecting failed – is an ad blocker on? Turn it off for this page and try again.');
			}
			if (error) {
				st.sentAt = 0;
			}
			msg.textContent = text || '';
			msg.classList.toggle('fx-col-err', !!error);
			// an error must be seen: the message line may be below the visible part of the sheet
			if (error && text && msg.scrollIntoView) {
				msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
			}
		}

		function busy(on, text, counted) {
			st.busy = on;
			o.save.disabled = on;
			form.classList.toggle('fx-col-busy', on);
			form.querySelectorAll('input, textarea, button, select').forEach((n) => {
				n.disabled = on;
			});
			// The button itself shows that work is going on (turning circle, what happens, seconds):
			// the message line below may be out of sight, and loading a page with its pictures takes a while
			clearInterval(st.tick);
			o.save.classList.toggle('fx-col-saving', on);
			if (on) {
				setMsg(text || tr('Saving …'));
				// the line with the progress in sight (1.2.7.85, Jo: since the dialog grew – binder and tab – it stayed
				// below the visible part when collecting started); only when it is not seen already
				if (msg.scrollIntoView && !st.busySeen) {
					st.busySeen = true;
					msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				}
				if (!st.saveLabel) {
					st.saveLabel = o.save.textContent;
				}
				const t0 = Date.now();
				const show = () => {
					const sec = Math.floor((Date.now() - t0) / 1000);
					// a label with its own count ("2 of 3") shows no seconds: one or the other
					o.save.textContent = (text || tr('Saving …')) + (!counted && sec >= 3 ? ' ' + sec + ' s' : '');
				};
				show();
				st.tick = setInterval(show, 1000);
			} else if (st.saveLabel) {
				o.save.textContent = st.saveLabel;
				st.saveLabel = '';
			}
			if (!on) {
				st.busySeen = false;   // the next collecting brings it into sight again
			}
			if (!on && !st.pageOk) {
				kindOpt.page.disabled = true;
				kindOpt.full.disabled = true;
			}
		}

		// Filing binders (1.2.7.3) ---------------------------------------------

		function bpShow() {
			bp.wrap.hidden = !(bp.has && ((st.kind === 'doc' && st.docMode !== 'clip') || st.kind === 'mail'));
		}
		/** The main button's word: "Collect", or "File it" for "Ordner einordnen" (1.2.7.58). */
		function saveLabel() {
			if (!st.busy && !st.done) {
				o.save.textContent = tr(st.kind === 'file' ? 'File it' : 'Collect');
			}
		}
		async function bpLoad() {
			if (!window.FundusFiling.on()) {
				bp.has = false;
				bp.loaded = 0;
				bpShow();
				return;
			}
			if (!window.FundusBinderPick || Date.now() - bp.loaded < 30000) {
				return;
			}
			try {
				const d = await o.request('GET', '/api/binders?light=1');
				bp.loaded = Date.now();
				bp.has = !!(d.nodes && d.nodes.length);
				if (bp.has && !bp.pick) {
					bp.pick = window.FundusBinderPick({ tr, inCollect: true });
					bp.wrap.appendChild(bp.pick.node);
				}
				if (bp.pick) {
					bp.pick.setData(d);
				}
			} catch (e) {
				bp.has = false;
			}
			bpShow();
		}
		/** After the files are in: into the binder chosen (if one is). @return its way ('' none) */
		async function bpFile(ids) {
			const v = bp.pick && !bp.wrap.hidden ? bp.pick.value() : null;
			if (!v || !v.ok || !ids.length) {
				return '';
			}
			const r = await o.request('POST', '/api/binders/file', { ids, binder: v.binder, binderName: v.binderName, tab: v.tab });
			if (window.FundusFiling) {
				window.FundusFiling.changed();   // the lists show it at once (1.3.1.3)
			}
			bp.loaded = 0;   // a new binder or tab: the lists anew next time
			return r.path || '';
		}

		// Folder list ------------------------------------------------------

		async function loadFolders(force) {
			if (!force && Date.now() - st.loaded < 30000) {
				return;
			}
			st.foldersBusy = true;   // submit waits for it (1.2.3.14)
			try {
				const r = await o.request('GET', '/api/collect/folders');
				st.folders = Array.isArray(r.folders) ? r.folders : [];
				st.base = r.base || '/Fundus';
				st.pageOk = r.page !== false;
				st.loaded = Date.now();
			} catch (e) {
				setMsg(tr('The folders could not be loaded: {err}', { err: e.message }), true);
			}
			st.foldersBusy = false;
			['page', 'full'].forEach((k) => {
				kindOpt[k].disabled = !st.pageOk;
				kindOpt[k].title = st.pageOk ? '' : tr('Saving web pages is not available on this server.');
			});
			if (!st.pageOk && (st.kind === 'page' || st.kind === 'full')) {
				setKind('link');
			}
			if (st.folderAuto || mInput.value.trim() === '') {
				st.folderAuto = true;
				suggestFolder();   // from the web address, else the folder used last
			}
			if (st.listOpen) {
				renderList();
			}
		}

		/**
		 * The folder name a web address suggests: the name of the site, as written there
		 * ("www.spiegel.de" → "spiegel", "www.t-online.de" → "t-online"). '' for no web address.
		 */
		function siteName(url) {
			let host = '';
			try {
				const u = new URL(String(url || '').trim());
				if (!/^https?:$/.test(u.protocol)) {
					return '';
				}
				host = u.hostname.toLowerCase();
			} catch (e) {
				return '';
			}
			if (/^[0-9.]+$/.test(host) || host.includes(':') || !host.includes('.')) {
				return '';   // an address by number: no name
			}
			const parts = host.split('.');
			parts.pop();   // .de, .com …
			if (parts.length > 1 && /^(co|com|org|net|gv|ac|or|ne|go)$/.test(parts[parts.length - 1])) {
				parts.pop();   // .co.uk, .gv.at …
			}
			const name = parts.pop() || '';
			// as in the address ("spiegel", "t-online"); an existing folder in another spelling
			// ("Spiegel", "FAZ") is found by suggestFolder()
			return name;
		}

		/**
		 * Folder from the web address (variant A): "/Fundus/spiegel" – or an existing folder of that
		 * name in any spelling ("/Fundus/Spiegel" if there is one, also among the folders used lately). Only while the folder is still the suggestion (not typed or picked);
		 * without a web address the folder used last.
		 */
		let siteSeq = 0;
		function suggestFolder() {
			if (!st.folderAuto) {
				return;
			}
			const name = USE[st.kind].includes('url') ? siteName(fUrl.value) : st.kind === 'mail' && mails ? siteName(mails.url(siteName)) : '';   // a mail: 09-mail-clip.js, rule 6
			const seq = ++siteSeq;
			if (!name) {
				if (st.folders.length) {
					mInput.value = st.folders[0];
				}
				return;
			}
			const lower = name.toLowerCase();
			const base = (p) => p.replace(/\/+$/, '').split('/').pop().toLowerCase();
			const used = st.folders.find((p) => base(p) === lower);
			mInput.value = used || (st.base || '/Fundus') + '/' + name;
			if (used) {
				return;
			}
			// a folder of that name not used lately (in any spelling, e.g. "Spiegel", "FAZ"): that one
			st.suggesting = seq;
			o.request('GET', '/api/search?q=' + encodeURIComponent(name) + '&type=folder&limit=30').then((r) => {
				if (seq !== siteSeq || !st.folderAuto) {
					return;
				}
				const found = (r.hits || []).filter((h) => h.type === 'folder' && base(h.path) === lower).map((h) => h.path);
				if (found.length) {
					const inBase = found.filter((p) => p.toLowerCase().startsWith((st.base || '/Fundus').toLowerCase() + '/'));
					mInput.value = (inBase.length ? inBase : found).sort((a, b) => a.length - b.length)[0];
				}
			}).catch(() => {
				// the suggestion stays
			}).finally(() => {
				if (st.suggesting === seq) {
					st.suggesting = 0;
				}
			});
		}

		/** What the typed text means as a path ("Heise" → "/Fundus/Heise"). */
		const asPath = (v) => {
			const t = v.trim().replace(/\/+$/, '');
			return t === '' ? '' : (t.startsWith('/') ? t : st.base + '/' + t);
		};
		const same = (a, b) => a.toLowerCase() === b.toLowerCase();

		// The list of folders works as the search history does (1.2.3.30, Jo: one door): on opening the
		// folders used lately, newest first – a new folder in the field (suggested or typed) first of all
		// (1.2.3.32, Jo) –; once typed into, the matching ones, then folders of the same name found in
		// the index (not used yet: no ×). × takes one off, "Clear history" (two taps) all of them.
		function listItems() {
			const typed = mInput.value.trim();
			const path = asPath(typed);
			const known = (p) => st.folders.some((f) => same(f, p));
			let recent = st.folders;
			let found = [];
			if (st.listTyped && typed) {
				const t = typed.toLowerCase();
				recent = st.folders.filter((p) => p.toLowerCase().includes(t));
				found = st.found.filter((p) => !known(p) && p.toLowerCase().includes(t));
			}
			const out = [];
			if (typed && !known(path) && !found.some((p) => same(p, path))) {
				out.push({ path, isNew: true, recent: false });
			}
			recent.concat(found).slice(0, 40).forEach((p) => out.push({ path: p, isNew: false, recent: known(p) }));
			return out;
		}

		let clearTimer = null;
		function forget(path) {
			st.folders = path === null ? [] : st.folders.filter((f) => !same(f, path));
			o.request('POST', '/api/collect/folders/remove', path === null ? { all: '1' } : { path }).then((r) => {
				if (r && Array.isArray(r.folders)) {
					st.folders = r.folders;
					if (st.listOpen) {
						renderList();
					}
				}
			}).catch(() => {});
		}

		function renderList() {
			const items = listItems();
			mList.textContent = '';
			st.active = Math.min(st.active, items.length - 1);
			if (!items.length) {
				mList.hidden = true;
				return;
			}
			items.forEach((it, i) => {
				const row = el('div', 'fx-hist-row' + (i === st.active ? ' fx-hist-on' : '') + (it.isNew ? ' fx-col-new' : '')
					+ (!it.isNew && same(it.path, asPath(mInput.value)) ? ' fx-col-cur' : ''));
				row.setAttribute('role', 'option');
				const b = el('button', 'fx-hist-q');
				b.type = 'button';
				b.textContent = it.isNew ? tr('New folder “{name}”', { name: it.path }) : it.path;
				b.addEventListener('click', () => pick(it.path));
				row.appendChild(b);
				if (it.recent) {
					const del = el('button', 'fx-hist-del');
					del.type = 'button';
					del.textContent = '×';
					del.title = tr('Remove from history');
					del.setAttribute('aria-label', tr('Remove from history') + ': ' + it.path);
					del.addEventListener('click', () => {
						forget(it.path);
						renderList();
					});
					row.appendChild(del);
				}
				mList.appendChild(row);
			});
			if (st.folders.length) {
				const clear = el('button', 'fx-hist-clear');
				clear.type = 'button';
				clear.textContent = tr('Clear history');
				clear.addEventListener('click', () => {
					// two taps: the whole list is gone otherwise by one slip of the finger
					if (!clear.classList.contains('fx-hist-sure')) {
						clear.classList.add('fx-hist-sure');
						clear.textContent = tr('Really clear the whole history?');
						clearTimeout(clearTimer);
						clearTimer = setTimeout(() => {
							if (st.listOpen) {
								renderList();
							}
						}, 4000);
						return;
					}
					forget(null);
					renderList();
				});
				mList.appendChild(clear);
			}
			mList.hidden = false;
		}

		function showList() {
			st.listOpen = true;
			st.active = -1;
			renderList();
		}

		function hideList() {
			st.listOpen = false;
			mList.hidden = true;
		}

		function pick(path) {
			st.folderAuto = false;
			st.listTyped = false;
			mInput.value = path;
			hideList();
		}

		/** Folders whose name contains the typed text (from the index), next to the ones used lately. */
		let folderTimer = null;
		function searchFolders() {
			clearTimeout(folderTimer);
			const q = mInput.value.trim().split('/').filter(Boolean).pop() || '';
			if (q.length < 2) {
				st.found = [];
				return;
			}
			folderTimer = setTimeout(async () => {
				const seq = ++st.searchSeq;
				try {
					const r = await o.request('GET', '/api/search?q=' + encodeURIComponent(q) + '&type=folder&limit=12');
					if (seq === st.searchSeq) {
						st.found = (r.hits || []).filter((h) => h.type === 'folder').map((h) => h.path);
						if (st.listOpen) {
							renderList();
						}
					}
				} catch (e) {
					// the list of folders used lately is enough
				}
			}, 250);
		}

		mInput.addEventListener('focus', () => {
			loadFolders(false);
			showList();
		});
		// A tap or click opens the list (the shared rule for such lists, js/history.js)
		if (window.FundusOpenOnTap) {
			window.FundusOpenOnTap(mInput, showList);
		}
		mInput.addEventListener('input', () => {
			st.folderAuto = false;   // typed: the user's choice from now on
			searchFolders();
			st.listOpen = true;
			st.listTyped = true;   // narrowed to what is typed from now on
			st.active = -1;
			renderList();
		});
		mInput.addEventListener('blur', () => setTimeout(() => {
			hideList();
			// typed into "since the field was entered": the next visit shows all again. Reset here, not on
			// opening the list – an opening that came late (a tap's timer, the folders' answer) undid typing
			if (document.activeElement !== mInput) {
				st.listTyped = false;
			}
		}, 150));
		mInput.addEventListener('keydown', (e) => {
			const n = mList.hidden ? 0 : mList.querySelectorAll('.fx-hist-row').length;
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				if (mList.hidden) {
					showList();
				} else {
					st.active = Math.min(n - 1, st.active + 1);
					renderList();
				}
			} else if (e.key === 'ArrowUp' && n) {
				e.preventDefault();
				st.active = Math.max(-1, st.active - 1);
				renderList();
			} else if (e.key === 'Enter') {
				e.preventDefault();
				if (n && st.active >= 0) {
					pick(listItems()[st.active].path);
				} else {
					hideList();
				}
			} else if (e.key === 'Escape' && !mList.hidden) {
				e.preventDefault();
				e.stopPropagation();
				hideList();
			}
		});

		// Photos ------------------------------------------------------------

		/*
		 * When and where a JPEG was taken, from its hidden data (Exif) – read here, before making it smaller
		 * takes that data away: {taken: 'YYYY:MM:DD HH:MM:SS', lat, lon}.
		 */
		function exifOf(buf) {
			try {
				const v = new DataView(buf);
				if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) {
					return {};
				}
				let p = 2;
				while (p + 10 < v.byteLength) {
					const m = v.getUint16(p);
					if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) {
						break;
					}
					const len = v.getUint16(p + 2);
					if (m === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) {
						return exifTiff(v, p + 10);
					}
					p += 2 + len;
				}
			} catch (e) {
				// no readable data
			}
			return {};
		}
		function exifTiff(v, t) {
			const le = v.getUint16(t) === 0x4949;
			const u16 = (o) => v.getUint16(t + o, le);
			const u32 = (o) => v.getUint32(t + o, le);
			const ifd = (o) => {
				const tags = {};
				const n = u16(o);
				for (let i = 0; i < n; i++) {
					const e = o + 2 + i * 12;
					tags[u16(e)] = { type: u16(e + 2), count: u32(e + 4), off: e + 8 };
				}
				return tags;
			};
			const val = (tg) => {
				if (!tg) {
					return null;
				}
				const size = { 2: 1, 3: 2, 4: 4, 5: 8 }[tg.type] || 1;
				const at = size * tg.count > 4 ? u32(tg.off) : tg.off;
				if (tg.type === 2) {
					let str = '';
					for (let i = 0; i < tg.count - 1; i++) {
						str += String.fromCharCode(v.getUint8(t + at + i));
					}
					return str;
				}
				if (tg.type === 5) {
					const r = [];
					for (let i = 0; i < tg.count; i++) {
						r.push(u32(at + i * 8) / (u32(at + i * 8 + 4) || 1));
					}
					return r;
				}
				return tg.type === 3 ? u16(at) : tg.type === 4 ? u32(at) : null;
			};
			const out = {};
			const root = ifd(u32(4));
			if (root[0x8769]) {
				const ex = ifd(val(root[0x8769]));
				out.taken = val(ex[0x9003]) || val(ex[0x9004]) || '';
			}
			out.taken = out.taken || val(root[0x0132]) || '';
			if (root[0x8825]) {
				const g = ifd(val(root[0x8825]));
				const la = val(g[2]);
				const lo = val(g[4]);
				if (la && lo && la.length === 3 && lo.length === 3) {
					const d = (a) => a[0] + a[1] / 60 + a[2] / 3600;
					out.lat = d(la) * (val(g[1]) === 'S' ? -1 : 1);
					out.lon = d(lo) * (val(g[3]) === 'W' ? -1 : 1);
					if (!out.lat && !out.lon) {
						delete out.lat;
						delete out.lon;
					}
				}
			}
			return out;
		}

		/** Made smaller by the rule (upright – browsers turn photos by their hidden data), as JPEG. */
		async function photoShrink(file) {
			const url = URL.createObjectURL(file);
			try {
				// loaded, not decode(): decode() makes Safari decode the full photo at once (12 MP,
				// 48 MB) – with several photos in a row the iPhone ran out of memory (1.0.4.55)
				const img = await new Promise((res, rej) => {
					const im = new Image();
					im.onload = () => res(im);
					im.onerror = () => rej(new Error('unreadable'));
					im.src = url;
				});
				const w = img.naturalWidth;
				const h = img.naturalHeight;
				if (!w || !h) {
					throw new Error('empty');
				}
				const f = Math.min(1, PHOTO.w / w, PHOTO.h / h);
				const c = document.createElement('canvas');
				c.width = Math.max(1, Math.round(w * f));
				c.height = Math.max(1, Math.round(h * f));
				const x = c.getContext('2d');
				x.fillStyle = '#fff';   // transparent parts on white, as on the server
				x.fillRect(0, 0, c.width, c.height);
				x.imageSmoothingQuality = 'high';
				x.drawImage(img, 0, 0, c.width, c.height);
				let out = c.toDataURL('image/jpeg', PHOTO.q);
				if (!out.startsWith('data:image/jpeg')) {
					// Safari gave a PNG (3.5 MB instead of 0.4 – the same photos came out once as 45 MB,
					// once as 9 MB, Jo): the JPEG through toBlob, else the server makes it
					const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', PHOTO.q));
					if (!blob || blob.type !== 'image/jpeg') {
						throw new Error('no JPEG');
					}
					out = await new Promise((r, j) => {
						const fr = new FileReader();
						fr.onload = () => r(String(fr.result));
						fr.onerror = () => j(new Error('read'));
						fr.readAsDataURL(blob);
					});
				}
				c.width = 0;   // the canvas' memory goes at once (Safari keeps it otherwise)
				c.height = 0;
				return out;
			} finally {
				URL.revokeObjectURL(url);
			}
		}

		const lang = () => (document.getElementById('fundus') || document.documentElement).lang || undefined;

		/** "2026:02:12 10:27:33" (Exif) or an ISO date (iPhone shortcut) → Date, else null. */
		function photoDate(v) {
			if (v instanceof Date) {
				return isNaN(v) ? null : v;
			}
			const s = String(v || '').trim();
			// EXIF: "2026:02:12 09:00:00"
			let t = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)(?::(\d\d))?/.exec(s);
			// ISO 8601 as the iPhone shortcut writes it: "2026-12-01T13:19:05+0100" – Safari cannot read
			// that offset without a colon (1.0.4.48 lost every date taken on the iPhone). The time is
			// taken as it was on the clock where the photo was taken; the offset is left aside.
			t = t || /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d))?/.exec(s);
			if (t) {
				return new Date(+t[1], +t[2] - 1, +t[3], +t[4], +t[5], +(t[6] || 0));
			}
			// German date as a phone may write it: "1.12.2026, 13:19" / "01.12.2026 um 13:19"
			t = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\D{0,6}(\d{1,2}):(\d\d)(?::(\d\d))?/.exec(s);
			if (t) {
				return new Date(+t[3], +t[2] - 1, +t[1], +t[4], +t[5], +(t[6] || 0));
			}
			const d = s ? new Date(s) : null;
			return d && !isNaN(d) ? d : null;
		}

		/**
		 * The caption: where and when. With a place name: "<place> on <date> at <time>", the name
		 * being the link to the map (OpenStreetMap at the coordinates); without one: "Taken on <date>
		 * at <time> · <coordinates>", the coordinates the link. Date and time always, as far as known.
		 */
		function photoCaption(m) {
			const when = m.taken ? {
				date: m.taken.toLocaleDateString(lang(), { dateStyle: 'medium' }),
				time: m.taken.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }),
			} : null;
			const place = (m.place || '').replace(/[*_[\]]/g, '');
			let map = '';
			if (Number.isFinite(m.lat) && Number.isFinite(m.lon)) {
				const la = m.lat.toFixed(6);
				const lo = m.lon.toFixed(6);
				map = 'https://www.openstreetmap.org/?mlat=' + la + '&mlon=' + lo + '#map=16/' + la + '/' + lo;
			}
			const link = (label) => (map ? '[' + label + '](' + map + ')' : label);
			let text;
			if (place) {
				// "Berlin am 28.11.2026 um 14:05 Uhr" – the place name is the link to the map (1.0.4.51)
				text = when ? tr('{place} on {date} at {time}', { place: link(place), date: when.date, time: when.time })
					: (m.takenText ? link(place) + ' · ' + tr('Taken: {when}', { when: m.takenText.replace(/[*_[\]]/g, '') }) : link(place));
			} else {
				const parts = [];
				if (when) {
					parts.push(tr('Taken on {date} at {time}', when));
				} else if (m.takenText) {
					parts.push(tr('Taken: {when}', { when: m.takenText.replace(/[*_[\]]/g, '') }));   // unreadable: as it came
				}
				if (map) {
					const num = (x) => Math.abs(x).toLocaleString(lang(), { minimumFractionDigits: 5, maximumFractionDigits: 5 });
					parts.push(link(tr(m.lat >= 0 ? '{d}° N' : '{d}° S', { d: num(m.lat) }) + ', ' + tr(m.lon >= 0 ? '{d}° E' : '{d}° W', { d: num(m.lon) })));
				}
				text = parts.join(' · ');
			}
			return text ? '*' + text + '*' : '';
		}

		/*
		 * One photo ready for the clip: here in the browser, else (a format it cannot read) on the server.
		 * extra: what is known about it besides its own hidden data (date, coordinates, place name), if any.
		 */
		async function photoPrepare(file, extra) {
			// the hidden data of every JPEG, recognised by its content (Android shares come without a file
			// type or ending at times – before, those lost their date and place)
			let meta = exifOf(await file.arrayBuffer());
			let src = null;
			try {
				src = await photoShrink(file);
			} catch (e) {
				src = null;
			}
			if (!src) {
				// e.g. HEIC outside Safari: the server reads JPEG, PNG, GIF, WebP (with their hidden data)
				const buf = new Uint8Array(await file.arrayBuffer());
				let bin = '';
				for (let i = 0; i < buf.length; i += 0x8000) {
					bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
				}
				const r = await o.request('POST', '/api/collect/photo', { data: btoa(bin) });
				src = r.src;
				meta = r;
			}
			extra = extra || {};
			const ph = {
				name: file.name || tr('Photo'),
				src,
				size: Math.round((src.length - src.indexOf(',') - 1) * 3 / 4),
				taken: photoDate(meta.taken) || photoDate(extra.taken),
				takenText: String(extra.taken || '').trim(),
				lat: Number.isFinite(meta.lat) ? meta.lat : extra.lat,
				lon: Number.isFinite(meta.lon) ? meta.lon : extra.lon,
				place: String(extra.place || '').trim(),
			};
			if (!ph.place && Number.isFinite(ph.lat) && Number.isFinite(ph.lon)) {
				// chosen with "+": only coordinates (1.0.4.56); the caption gets "Berlin, Musterstraße",
				// the heading only the city (1.0.4.62)
				const pl = await photoPlace(ph.lat, ph.lon);
				ph.place = pl.place;
				ph.city = pl.city;
			}
			ph.cap = photoCaption(ph);
			return ph;
		}

		/*
		 * The place name for coordinates, looked up by the server at OpenStreetMap (only the two numbers
		 * go there). Not found or not reachable: none – the caption keeps the coordinates.
		 */
		const placeCache = new Map();
		async function photoPlace(lat, lon) {
			const sw = document.querySelector('[data-geocode]');
			if (!sw || sw.dataset.geocode !== '1') {
				return { place: '', city: '' };   // switched off (the default): no lookup at all
			}
			const k = lat.toFixed(4) + ',' + lon.toFixed(4);
			if (!placeCache.has(k)) {
				placeCache.set(k, o.request('GET', '/api/geocode?lat=' + lat.toFixed(6) + '&lon=' + lon.toFixed(6))
					.then((r) => ({ place: String((r && r.place) || '').trim(), city: String((r && r.city) || '').trim() }))
					.catch(() => ({ place: '', city: '' })));
			}
			return placeCache.get(k);
		}

		/** Markdown of photos: each picture with its caption below. */
		function photoBlocks(list) {
			return list.map((ph) => '![](' + ph.src + ')' + (ph.cap ? '\n\n' + ph.cap : '')).join('\n\n');
		}

		/*
		 * The clip's heading: the place most of the photos were taken at (when known) and their day – or
		 * the days from the first to the last photo. Without dates: the day of collecting.
		 */
		function photoTitle(list) {
			const count = {};
			list.forEach((ph) => {
				const where = ph.city || ph.place;
				if (where) {
					count[where] = (count[where] || 0) + 1;
				}
			});
			const place = Object.keys(count).sort((x, y) => count[y] - count[x])[0] || '';
			const days = list.map((ph) => ph.taken).filter(Boolean).sort((x, y) => x - y);
			const fmt = new Intl.DateTimeFormat(lang(), { dateStyle: 'medium' });
			let when;
			if (!days.length) {
				when = fmt.format(new Date());
			} else {
				const a = days[0];
				const z = days[days.length - 1];
				const same = a.toDateString() === z.toDateString();
				when = same ? fmt.format(a) : (fmt.formatRange ? fmt.formatRange(a, z) : fmt.format(a) + ' – ' + fmt.format(z));
			}
			if (place) {
				return place + ', ' + when;
			}
			return tr(list.length > 1 ? 'Photos of {date}' : 'Photo of {date}', { date: when });
		}

		/** Photos chosen: prepared one by one, then (all of them, or added to what is written) into MiniMark. */
		async function photosAdd(files, extras) {
			// pictures – also without a type or ending (Android shares like that at times); not a video or document
			files = files.filter((f) => f && !/^(video|audio|text)\/|^application\/(pdf|zip|json)/.test(f.type || ''));
			if (!files.length) {
				return;
			}
			const added = [];
			for (let i = 0; i < files.length; i++) {
				busy(true, tr('Preparing photo {n} of {all} …', { n: i + 1, all: files.length }));
				try {
					added.push(await photoPrepare(files[i], extras && extras[i]));
				} catch (e) {
					setMsg(tr('“{name}” could not be read: {error}', { name: files[i].name, error: e.message }), true);
				}
			}
			busy(false);
			if (!added.length) {
				return;
			}
			// in the order they were taken (the photo picker gives the newest first); without a date: as chosen
			added.forEach((ph, i) => {
				ph.n = i;
			});
			added.sort((x, y) => (x.taken && y.taken ? x.taken - y.taken : 0) || (x.taken ? -1 : y.taken ? 1 : 0) || x.n - y.n);
			const all = st.photos.concat(added);
			const title = photoTitle(all);
			let md;
			if (st.photos.length && mm.ready && st.photoMd) {
				// more photos later: added at the end of what is written (the text stays); the heading follows
				// the photos as long as it is still the one Fundus wrote
				let now = '';
				try {
					now = await noteText();
				} catch (e) {
					now = '';
				}
				now = now.trim() ? now.replace(/\s+$/, '') : '# ' + title;
				if (st.photoTitle && now.startsWith('# ' + st.photoTitle + '\n')) {
					now = '# ' + title + now.slice(2 + st.photoTitle.length);
				}
				md = now + '\n\n' + photoBlocks(added) + '\n';
			} else {
				md = '# ' + title + '\n\n' + photoBlocks(all) + '\n';
			}
			st.photoTitle = title;
			suggestTitle();
			st.photos = all;
			st.photoMd = new File([md], 'Photos.md', { type: 'text/markdown' });
			st.importing = null;
			renderChosen();
			mmImportNow();
		}

		/*
		 * A title of one's own (photos 1.0.4.58; note and converted document 1.0.4.60): it replaces the
		 * heading at the top (the one made from the photos or the document; replace) or goes on top of
		 * it (a note: what was written stays). No title: as it is.
		 */
		function withTitle(md, title, replace) {
			if (!title) {
				return md;
			}
			const head = '# ' + title.replace(/\s+/g, ' ');
			const fm = /^---\n[\s\S]*?\n---\n/.exec(md);   // MiniMark's document properties stay first
			const front = fm ? fm[0] : '';
			const body = md.slice(front.length).replace(/^\s+/, '');
			return front + (replace && /^# [^\n]*/.test(body) ? body.replace(/^# [^\n]*/, () => head) : head + '\n\n' + body);
		}

		/** A photo taken away: out of the list and out of the clip (picture and caption), the text stays. */
		async function photoRemove(i) {
			const ph = st.photos[i];
			if (!ph) {
				return;
			}
			st.photos.splice(i, 1);
			renderChosen();
			if (!st.photos.length) {
				st.photoMd = null;
				st.photoTitle = '';
				mmStop();   // nothing left: an empty clip
				setKind('photo');
				return;
			}
			let now = '';
			try {
				now = mm.ready ? await noteText() : '';
			} catch (e) {
				now = '';
			}
			const at = now.indexOf(ph.src);
			if (at < 0) {
				setMsg(tr('Please also delete the photo in the clip below.'), false);
				return;
			}
			const start = now.lastIndexOf('![', at);
			let end = now.indexOf(')', at + ph.src.length) + 1;
			if (ph.cap && now.slice(end).replace(/^\s+/, '').startsWith(ph.cap)) {
				end = now.indexOf(ph.cap, end) + ph.cap.length;
			}
			let md = (now.slice(0, start).replace(/\s+$/, '') + '\n\n' + now.slice(end).replace(/^\s+/, '')).trim() + '\n';
			const title = photoTitle(st.photos);
			if (st.photoTitle && md.startsWith('# ' + st.photoTitle + '\n')) {
				md = '# ' + title + md.slice(2 + st.photoTitle.length);
				st.photoTitle = title;
				suggestTitle();
			}
			st.photoMd = new File([md], 'Photos.md', { type: 'text/markdown' });
			st.importing = null;
			mmImportNow();
		}

		photoBtn.addEventListener('click', () => photoInput.click());
		photoInput.addEventListener('change', () => {
			const files = Array.from(photoInput.files || []);
			photoInput.value = '';
			photosAdd(files);
		});

		// Documents -------------------------------------------------------

		docBtn.addEventListener('click', () => docInput.click());
		docInput.addEventListener('change', () => {
			const files = Array.from(docInput.files || []);
			docInput.value = '';
			docsAdd(files);
		});
		/** Files for the kind "Document" – chosen or dropped (1.1.2.15): stored, or one converted. */
		function docsAdd(files) {
			if (!files.length) {
				return;
			}
			if (st.docMode === 'clip') {
				// one file, converted by MiniMark into the document shown below
				st.uploads = files.slice(0, 1);
				st.docName = files[0] ? files[0].name : '';
				st.docTitle = '';
				setTimeout(suggestTitle, 0);   // the file's name, until MiniMark tells its heading
				st.importing = null;
				renderChosen();
				mmImportNow();
				return;
			}
			st.uploads = st.uploads.concat(files);
			renderChosen();
		}

		function fmtSize(n) {
			return n >= 1048576 ? (n / 1048576).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' MB'
				: Math.max(1, Math.round(n / 1024)) + ' KB';
		}

		/*
		 * How large the clip of the chosen photos becomes (1.3.5.2, Jo asked for a limit: the server's memory is one – 200 photos
		 * went through, 250 lost everything on "Collect"). Said while choosing: near the limit in advance, beyond it what to do.
		 * In the clip a photo takes a third more than its size (written as text); PHOTO.room is what the server can take.
		 */
		function photoTotal() {
			const n = st.photos.length;
			const sum = st.photos.reduce((x, ph) => x + ph.size, 0);
			const part = PHOTO.room ? sum * 4 / 3 / PHOTO.room : 0;
			photoSum.hidden = st.kind !== 'photo' || !n;
			photoSum.classList.toggle('fundus-warn', part > 0.8);
			photoSum.textContent = !n ? '' : (n === 1 ? tr('1 photo, {size}', { size: fmtSize(sum) }) : tr('{n} photos, {size}', { n, size: fmtSize(sum) }))
				+ (part > 1 ? ' – ' + tr('too much for one clip on this server. Please remove some and collect them in a second clip.')
					: part > 0.8 ? ' – ' + tr('almost as much as this server can take in one clip.') : '');
		}

		function renderChosen() {
			docList.textContent = '';
			photoList.textContent = '';
			st.photos.forEach((ph, i) => {
				const li = el('li', 'fx-col-chip fx-col-photochip');
				const im = el('img', 'fx-col-photothumb');
				im.src = ph.src;
				im.alt = '';
				const x = el('button', 'fx-col-chip-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove'));
				x.addEventListener('click', () => photoRemove(i));
				li.append(im, el('span', 'fx-col-chip-name', ph.name), el('span', 'fx-col-chip-sub', fmtSize(ph.size)), x);
				photoList.appendChild(li);
			});
			if (st.kind === 'photo') {
				photoBtn.textContent = tr(st.photos.length ? 'Add photos …' : 'Choose photos …');
				hint.hidden = st.photos.length > 0 || hint.textContent === '';
			}
			photoTotal();
			if (st.kind === 'doc' && st.docMode === 'clip') {
				hint.hidden = st.uploads.length > 0 || hint.textContent === '';   // the room goes to the document
			}
			st.uploads.forEach((f, i) => {
				const li = el('li', 'fx-col-chip');
				const x = el('button', 'fx-col-chip-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove'));
				x.addEventListener('click', () => {
					st.uploads.splice(i, 1);
					if (st.docMode === 'clip' && st.kind === 'doc') {
						st.docName = '';
						st.docTitle = '';
						suggestTitle();
						mmStop();   // its converted content goes too
						setKind('doc');
					}
					renderChosen();
				});
				li.append(el('span', 'fx-col-chip-name', f.name), el('span', 'fx-col-chip-sub', fmtSize(f.size)), x);
				docList.appendChild(li);
			});
		}

		// Save --------------------------------------------------------------

		// again: 0 the first try; 1 once more with a fresh security token; 2 after signing in again
		function upload(path, file, onPart, again) {
			const n = again || 0;
			return o.token(n > 0).then((token) => new Promise((resolve, reject) => {
				const x = new XMLHttpRequest();
				x.open('PUT', o.dav + '/' + path.split('/').filter(Boolean).map(encodeURIComponent).join('/'));
				x.setRequestHeader('requesttoken', token);
				x.withCredentials = true;
				x.upload.addEventListener('progress', (e) => {
					if (e.lengthComputable) {
						onPart(e.loaded / e.total);
					}
				});
				x.onload = () => {
					// refused (1.2.7.84, Jo: "HTTP 401" when collecting a document, clips went through): Nextcloud's file
					// storage answers 401 where Fundus' own requests answer 412 – to a security token kept from an earlier
					// sign-in (Nextcloud signs in anew by itself when its session ran out). Those requests ask for a fresh
					// token and try again; the upload did not. Now: once with a fresh token, then after signing in again.
					if (x.status === 401 && n === 0) {
						upload(path, file, onPart, 1).then(resolve, reject);
						return;
					}
					// in words, not "HTTP 401" (1.2.7.88, Jo): what to do, and that nothing is lost
					const signedOut = () => new Error(tr('Not signed in any more – please sign in again and tap “Collect” once more. The files not saved yet stay chosen.'));
					if (x.status === 401 && n === 1 && o.reauth) {
						o.reauth().then((ok) => (ok ? upload(path, file, onPart, 2) : Promise.reject(signedOut()))).then(resolve, reject);
						return;
					}
					if (x.status >= 200 && x.status < 300) {
						resolve();
					} else {
						reject(x.status === 401 ? signedOut() : new Error('HTTP ' + x.status));
					}
				};
				x.onerror = () => reject(new Error(tr('No connection to the server.')));
				x.send(file);
			}));
		}

		async function submit() {
			if (st.done) {
				close(true);
				return;
			}
			if (st.busy || st.waiting) {
				return;
			}
			if (st.kind === 'file' && filing) {
				await filing.run();   // the dialog stays: the result, "Show them" and the learned rule are shown in it
				return;
			}
			hideList();
			// The folder the address suggests may still be looked up on the server (1.2.3.14, Jo: on the
			// iPhone "Collect" was tapped before the answer – the clip went to "/Fundus/spiegel" instead of
			// the "/Dokumente/SPIEGEL" in use): waited for, at most 4 s, while the folder is the suggested one
			if (st.folderAuto && (st.foldersBusy || st.suggesting || st.mailsAsked)) {
				st.waiting = true;
				const t0 = Date.now();
				while (st.folderAuto && (st.foldersBusy || st.suggesting || st.mailsAsked) && Date.now() - t0 < 4000) {
					await new Promise((r) => setTimeout(r, 50));
				}
				st.waiting = false;
			}
			const folder = mInput.value.trim();
			if (!folder) {
				setMsg(tr('Please choose a folder.'), true);
				fold(false);
				mInput.focus();
				return;
			}
			const k = st.kind;
			let noteMd = null;   // the note as Markdown from MiniMark
			const docClip = (k === 'doc' && st.docMode === 'clip') || k === 'photo';
			if (k === 'photo' && !st.photos.length) {
				setMsg(tr('Please choose at least one photo.'), true);
				return;
			}
			if (docClip && k === 'doc' && !st.uploads.length) {
				setMsg(tr('Please choose a file.'), true);
				return;
			}
			if ((k === 'note' || docClip) && mm.fr) {
				try {
					noteMd = await noteText();
				} catch (e) {
					setMsg(e.message, true);
					return;
				}
				if (!noteMd.trim()) {
					setMsg(tr('Please write something.'), true);
					if (mm.ready) {
						mmPost({ focus: true });
					}
					return;
				}
			} else if ((k === 'note' || k === 'clip') && !fText.value.trim()) {
				setMsg(tr(k === 'note' ? 'Please write something.' : 'Please paste the text you want to keep.'), true);
				fText.focus();
				return;
			}
			if ((k === 'link' || k === 'page' || k === 'full') && !fUrl.value.trim()) {
				setMsg(tr('Please enter a web address (https://…).'), true);
				fUrl.focus();
				return;
			}
			if (k === 'doc' && !docClip && !st.uploads.length) {
				setMsg(tr('Please choose at least one file.'), true);
				return;
			}
			try {
				let r = null;
				if (k === 'mail') {
					r = await mails.run({ folder, title: fTitle.value.trim(), tags: fTags.value, note: fNote.value });
					if (!r) {
						return;
					}
					try {
						r.filed = await bpFile(r.ids);
					} catch (e) {
						r.fileErr = e.message;
					}
				} else if (k === 'doc' && !docClip) {
					const files = st.uploads.slice();
					const names = [];   // as saved, for the message at the end
					const filedIds = [];   // into a filing binder afterwards (1.2.7.3)
					let forAll = '';   // "Apply to all": the answer for the next files of the same name too
					for (let i = 0; i < files.length; i++) {
						const f = files[i];
						const label = files.length > 1 ? (i + 1) + '/' + files.length + ' · ' + f.name : f.name;
						busy(true, label, files.length > 1);
						st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
						let t = await o.request('POST', '/api/collect/target', { folder, name: f.name });
						if (t.exists) {
							// a file of that name is there already (1.2.6.43, Jo): cancel, replace or keep both
							busy(false);
							const mode = forAll || await askExists(t, files.length - i > 1);
							if (mode === 'cancel') {
								setMsg(tr('Saving was cancelled – "{name}" and the files after it were not saved.', { name: f.name }), true);
								return;
							}
							if (mode.endsWith('!')) {
								forAll = mode.slice(0, -1);
							}
							busy(true, label, files.length > 1);
							t = await o.request('POST', '/api/collect/target', { folder, name: f.name, mode: mode.replace('!', '') });
						}
						await upload(t.path, f, (p) => setMsg(label + ' · ' + tr('Loading … {p}', { p: Math.round(p * 100) + ' %' })));
						st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
						r = await o.request('POST', '/api/collect', { folder, kind: 'doc', name: t.name });
						if (r && r.fileId) {
							filedIds.push(r.fileId);
							names.push(r.name);
							r.names = names;
						}
						st.uploads.shift();
						renderChosen();
					}
					try {
						const way = await bpFile(filedIds);
						if (way && r) {
							r.filed = way;
						}
					} catch (e) {
						if (r) {
							r.fileErr = e.message;
						}
					}
				} else {
					busy(true, tr('Saving the clip …'));
					// a note's title is its first line (the server takes it); a converted document: its heading
					// at the top, else the file's name
					const asNote = k === 'note' || docClip;
					const data = { folder, kind: asNote ? 'note' : k, title: asNote ? '' : fTitle.value.trim(), tags: fTags.value, note: asNote ? '' : fNote.value };
					if (docClip && k === 'doc') {
						data.file = st.docName;
						data.docTitle = st.docTitle || '';   // its main heading further down is the title (1.2.3.5)
					}
					if (noteMd !== null) {
						// a title of one's own (note, converted document, photos): the heading on top
						// (a note keeps what was written: its own heading stays below the title)
						data.text = withTitle(noteMd, fTitle.value.trim(), k !== 'note');
						data.md = 1;   // Markdown already (not plain text)
					} else if (k === 'note') {
						// plain text (MiniMark not there): its first line is the title
						const t = fTitle.value.trim().replace(/\s+/g, ' ');
						data.text = t ? t + '\n\n' + fText.value : fText.value;
					} else if (k === 'clip') {
						data.text = fText.value;
					}
					if (!asNote) {
						data.url = fUrl.value.trim();
						if (st.pageTitle && data.url === st.pageUrl) {
							data.tabTitle = st.pageTitle;   // for a page that names no title (PageConverter::nameOf)
						}
					}
					// From the bookmarklet: the page as the browser shows it (and the marked text as a quote)
					if (st.browser && !asNote) {
						data.html = st.browser.html;
						if (st.browser.pasted) {
							data.pasted = 1;   // the server adds the page's title picture and lead text
						}
						if (k === 'page' && st.browser.pages && st.browser.pages.length) {
							data.pages = st.browser.pages;   // the article's further pages, loaded signed in
						}
						if ((k === 'page' || k === 'full') && st.browser.selection) {
							data.text = fText.value;
						}
					}
					const t0 = Date.now();
					st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
					r = await o.request('POST', '/api/collect', data);
					st.sentAt = 0;
					if (r && r.exists) {
						// a clip or note of that name is there already (1.2.6.44, Jo: a second one was told apart only
						// by the small "(1)" in its name) – the same question as for documents; the clip waits on the server
						busy(false);
						const mode = (await askExists(r, false)).replace('!', '');
						if (mode === 'cancel') {
							setMsg(tr('Saving was cancelled – nothing was saved.'), true);
							return;
						}
						busy(true, tr('Saving the clip …'));
						r = await o.request('POST', '/api/collect', { stash: r.stash, onExists: mode });
					}
					const left = r.webImages ? r.webImages.length : 0;
					const got = left && o.imageUrl ? await convertWeb(r) : 0;
					r.images = (r.images || 0) + got;
					r.late = got < left && o.imageUrl ? (r.slow || []) : [];   // still coming, in the background (webLate)
					r.webOver = (r.webOver || 0) + (r.over || 0);
					r.webLeft = left - got - r.late.length - (r.over || 0);   // stay web addresses: said in the done line
					r.seconds = (Date.now() - t0) / 1000;
				}
				busy(false);
				st.loaded = 0;   // the list of folders changed
				window.FundusTags.used(fTags.value.split(','));
				done(r);
			} catch (e) {
				busy(false);
				setMsg(e.message || tr('Saving failed.'), true);
			}
		}

		/*
		 * A file of that name is there already (1.2.6.43, Jo): Cancel, Replace (asked once more – the file is
		 * replaced; its former state stays in Nextcloud's versions), Keep both ("Name (1).pdf", as macOS).
		 * more: further files follow – "Apply to all" is offered. Returns 'cancel', 'overwrite' or 'keep',
		 * with "!" when it is to apply to all.
		 */
		async function askExists(t, more) {
			for (;;) {
				// t.same: a clip of the same web page under another name (1.2.6.56)
				const a = await askChoice(t.same ? tr('This page is collected here already') : tr('"{name}" already exists', { name: t.name }),
					t.same ? tr('"{name}" in "{folder}" comes from the same web address. Do you want to replace it, or keep both?', { name: t.name, folder: t.folder || '/' })
						: tr('A file with this name is already in "{folder}". Do you want to replace it, or keep both files?', { folder: t.folder || '/' }),
					[{ id: 'cancel', label: tr('Cancel') }, { id: 'overwrite', label: tr('Replace'), danger: true }, { id: 'keep', label: tr('Keep both') }], more);
				if (a.id !== 'overwrite') {
					return a.id + (a.all && a.id !== 'cancel' ? '!' : '');
				}
				const sure = await askChoice(a.all ? tr('Really replace all files of the same name?') : tr('Really replace "{name}"?', { name: t.name }),
					tr('The existing file is replaced by the new one. Its former state stays in the version history of Nextcloud.'),
					[{ id: 'no', label: tr('Back') }, { id: 'yes', label: tr('Replace'), danger: true }], false);
				if (sure.id === 'yes') {
					return 'overwrite' + (a.all ? '!' : '');
				}
			}
		}

		/*
		 * Pictures the server could not convert (e.g. WebP on servers without WebP support) stayed web
		 * addresses in the clip. The browser can read them: fetched through the server (no cross-site
		 * limits), drawn smaller (at most 1200 × 1600, on white), as JPEG back into the clip. What
		 * fails keeps its web address. Returns how many went in.
		 */
		async function convertWeb(r) {
			const list = r.webImages;
			const page = String(fUrl.value || '').trim();
			const part = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
			const tc = Date.now();
			r.slow = [];
			let next = 0;
			let ready = 0;
			let sent = 0;
			let over = 0;   // converted, but the clip is full
			let batch = [];
			let sending = Promise.resolve();
			// kept on the server until the last one is there – the clip is written once (rule 2 in CollectService.php)
			const send = () => {
				const items = batch;
				batch = [];
				sending = sending.then(() => o.request('POST', '/api/collect/embed', { fileId: r.fileId, items, last: false, part })).then((x) => {
					over += x.over || 0;
					sent += x.over ? 0 : items.length;
				}, () => {
					// these keep their web addresses
				});
			};
			busy(true, tr('Converting pictures … {n} of {total}', { n: 0, total: list.length }), true);
			const worker = async () => {
				while (next < list.length) {
					const url = list[next++];
					const res = await toJpeg(url, page, false);
					if (res.data) {
						batch.push({ url, data: res.data });
						// at most about 3 MB in a request: PHP's own default takes no more than 8
						if (batch.length >= 6 || batch.reduce((n, x) => n + x.data.length, 0) > 3e6) {
							send();
						}
					} else if (res.slow) {
						r.slow.push(url);
					}
					ready++;
					busy(true, tr('Converting pictures … {n} of {total}', { n: ready, total: list.length }), true);
				}
			};
			// four at a time (1.3.5.2): most of the time is waiting for the page's server
			await Promise.all([worker(), worker(), worker(), worker()]);
			if (batch.length) {
				send();
			}
			await sending;
			r.embedTime = { convert: (Date.now() - tc) / 1000, all: 0, server: 0 };
			if (!sent) {
				return 0;
			}
			busy(true, tr('Saving the clip …'));
			const t0 = Date.now();
			let res = null;
			for (let i = 0; i < 2 && !res; i++) {
				try {
					res = await o.request('POST', '/api/collect/embed', { fileId: r.fileId, items: [], last: true, part });
				} catch (e) {
					res = null;   // once more; then they keep their web addresses, and the dialog says so
				}
			}
			// where the time of this step went: on the server, or waiting in the browser/network
			r.embedTime.all = (Date.now() - t0) / 1000;
			r.embedTime.server = (res && res.seconds) || 0;
			r.over = over + ((res && res.over) || 0);
			return (res && res.embedded) || 0;
		}

		/*
		 * The pictures that were too slow or too large, after "Saved in …" is shown (nobody waits): first the server with more
		 * time – it goes on when this window is closed –, then here what the server cannot read. The line tells how it ended.
		 */
		async function webLate(r) {
			const urls = r.late;
			const page = String(fUrl.value || '').trim();
			let got = 0;
			try {
				const res = await o.request('POST', '/api/collect/late', { fileId: r.fileId, urls, page });
				got = res.embedded || 0;
				const items = [];
				const rest = (res.left || []).slice();
				const worker = async () => {
					while (rest.length) {
						const url = rest.shift();
						const x = await toJpeg(url, page, true);
						if (x.data) {
							items.push({ url, data: x.data });
						}
					}
				};
				await Promise.all([worker(), worker(), worker()]);
				if (items.length) {
					got += (await o.request('POST', '/api/collect/embed', { fileId: r.fileId, items, last: true })).embedded || 0;
				}
			} catch (e) {
				// what is missing keeps its web address
			}
			r.images += got;
			r.webLeft += urls.length - got;
			r.late = [];
			if (st.done === r) {
				doneText.textContent = doneLine(r);
			}
			if (got) {
				announce(r);   // the list shows the clip anew
			}
		}

		/** An SVG drawn on a canvas: at least 600 points wide, it has no size of its own to lose. */
		async function svgImage(blob) {
			const u = URL.createObjectURL(blob);
			try {
				const i = new Image();
				i.src = u;
				await i.decode();
				const f = Math.max(1, 600 / (i.naturalWidth || 600));
				const c = document.createElement('canvas');
				c.width = Math.round((i.naturalWidth || 600) * f);
				c.height = Math.round((i.naturalHeight || 400) * f);
				c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
				return c;
			} finally {
				URL.revokeObjectURL(u);
			}
		}

		/** A picture of a web page as a small JPEG: {data}, or {slow: true} when it was only too slow or too large. long: with more time. */
		async function toJpeg(url, page, long) {
			const ctl = new AbortController();
			const timer = setTimeout(() => ctl.abort(), long ? 90000 : 20000);
			try {
				// the page the picture is on goes along (image servers often serve only their own pages)
				const res = await fetch(o.imageUrl(url) + (/^https?:\/\//i.test(page) ? '&page=' + encodeURIComponent(page) : '') + (long ? '&long=1' : ''), { credentials: 'same-origin', signal: ctl.signal });
				if (!res.ok) {
					return { slow: res.status === 504 || res.status === 413 };
				}
				const blob = await res.blob();
				// an SVG: createImageBitmap() refuses it in every browser, an <img> draws it (1.3.5.4)
				const bmp = await createImageBitmap(/svg/.test(blob.type) ? await svgImage(blob) : blob);
				const f = Math.min(1, PHOTO.w / bmp.width, PHOTO.h / bmp.height);
				const c = document.createElement('canvas');
				c.width = Math.max(1, Math.round(bmp.width * f));
				c.height = Math.max(1, Math.round(bmp.height * f));
				const g = c.getContext('2d');
				g.fillStyle = '#fff';
				g.fillRect(0, 0, c.width, c.height);
				g.drawImage(bmp, 0, 0, c.width, c.height);
				bmp.close();   // up to 200 pictures: the memory goes at once
				const data = c.toDataURL('image/jpeg', PHOTO.q);
				c.width = 0;
				return data.startsWith('data:image/jpeg') ? { data } : {};
			} catch (e) {
				return { slow: ctl.signal.aborted };   // else: no picture, or one this browser cannot read either
			} finally {
				clearTimeout(timer);
			}
		}

		/*
		 * Tag suggestions under the tags field (FundusTagSuggest, as in the properties): several tags with commas between
		 * them. A pick replaces the word being typed and adds ", " for the next one.
		 */
		function tagSuggest(input) {
			const box = el('div', 'fx-props-sug fx-col-tagsug');
			box.setAttribute('role', 'listbox');
			box.hidden = true;
			input.parentNode.appendChild(box);
			const parts = () => {
				const all = input.value.split(',');
				const word = all.pop().trim();
				return { done: all.map((t) => t.trim()).filter((t) => t !== ''), word };
			};
			const sug = st.tagSug = window.FundusTagSuggest({ input, box, tr, intoView: true, word: () => parts().word, have: () => parts().done, pick: (tag) => {
				const { done } = parts();
				if (!done.some((t) => t.toLowerCase() === tag.toLowerCase())) {
					done.push(tag);
				}
				input.value = done.join(', ') + ', ';
				input.setSelectionRange(input.value.length, input.value.length);
				sug.show();   // the recent ones again, for the next tag
			} });
		}

		/*
		 * The dialog changing between the form and "Saved in …" (1.2.3.13, Jo: the tall form jumped to the
		 * short note): its height glides from the old to the new, the new content fades in. Both ways
		 * ("Collect more" back to the form). Nothing while it is not shown, nor without motion wanted.
		 */
		function morphStart() {
			const sh = o.body.closest('.fa-sheet');
			if (!sh || !sh.offsetHeight || !sh.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
				return null;
			}
			return { sh, h: sh.getBoundingClientRect().height };
		}
		function morphEnd(m) {
			if (!m) {
				return;
			}
			const h = m.sh.getBoundingClientRect().height;
			const ease = 'cubic-bezier(.22, .8, .24, 1)';
			if (Math.abs(h - m.h) > 2) {
				m.sh.animate([{ height: m.h + 'px', overflow: 'hidden' }, { height: h + 'px', overflow: 'hidden' }], { duration: 340, easing: ease });
			}
			[o.body, m.sh.querySelector('.fa-sheet-foot')].forEach((x) => {
				if (x) {
					x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
				}
			});
		}

		/** What was saved, in words – every picture is counted: kept, still coming, or only a web address (1.3.5.2). */
		function doneLine(r) {
			// with the name it got (1.3.5.6, Jo): the server makes it from the title, cuts it, or adds "(1)" – one door for every
			// kind; several files at once: the folder and their names. Test ui/collect_name.js
			const many = r.names && r.names.length > 1 ? r.names : null;
			const some = many && many.length > 5 ? many.slice(0, 5) : many;
			return (many ? tr('Saved in “{folder}”: {names}.', { folder: r.folder, names: some.join(', ') + (some.length < many.length ? ' … (+' + (many.length - some.length) + ')' : '') })
				: tr('Saved in “{folder}”.', { folder: r.path || r.folder }))
				+ (r.filed ? ' ' + tr('Filed in “{path}”.', { path: r.filed }) : '')
				+ (r.fileErr ? ' ' + tr('Not filed: {error}', { error: r.fileErr }) : '')
				+ (r.pdf ? ' ' + tr('The address is a PDF: it was kept as a document, its text is found by the search.') : '')
				+ (r.images ? ' ' + (r.images === 1 ? tr('1 image kept.') : tr('{n} images kept.', { n: r.images })) : '')
				+ (r.webLeft > 0 ? ' ' + (r.webLeft === 1 ? tr('1 image could not be loaded and stays a web address.') : tr('{n} images could not be loaded and stay web addresses.', { n: r.webLeft })) : '')
				+ (r.webOver > 0 ? ' ' + tr('The page has {n} more images than one clip takes; they stay web addresses.', { n: r.webOver }) : '')
				+ (r.late && r.late.length ? ' ' + (r.late.length === 1 ? tr('1 slow picture is still being loaded – please leave this window open until then.') : tr('{n} slow pictures are still being loaded – please leave this window open until then.', { n: r.late.length })) : '')
				+ (r.teaser ? ' ' + tr('Only the teaser: the article is for subscribers. For the whole text: select all in the browser, copy, and use “Paste content” here.') : '')
				+ (st.kind === 'mail' ? mails.said(r) : '');
		}
		function done(r) {
			const mo = morphStart();
			st.done = r;
			form.hidden = true;
			doneBox.hidden = false;
			doneText.textContent = doneLine(r);
			doneText.classList.toggle('fundus-saved', !r.fileErr);   // green, as every "Saved" (1.3.2.4)
			// Where the time went (from 3 s on): sending the page, the pictures, converting, the index
			const tm = r.timing;
			doneTime.hidden = !(tm && r.seconds >= 3);
			if (!doneTime.hidden) {
				const f = (x) => (Math.round(x * 10) / 10).toLocaleString();
				doneTime.textContent = tr('Took {s} s: sending {t} s · pictures {p} s · page {c} s · file {w} s · index {i} s · rest {o} s', {
					s: f(r.seconds), t: f(Math.max(0, r.seconds - tm.server - (r.embedTime ? r.embedTime.convert + r.embedTime.all : 0))), p: f(tm.pictures), c: f(tm.page), w: f(tm.file || 0), i: f(tm.index), o: f(tm.other),
				}) + (r.embedTime ? ' · ' + tr('pictures in the browser {c} s, saving them {s} s (server {v} s)', { c: f(r.embedTime.convert), s: f(r.embedTime.all), v: f(r.embedTime.server) }) : '');
			}
			o.save.textContent = tr('Done');
			o.cancel.hidden = true;
			doneMore.hidden = st.kind === 'mail';   // the mails are those chosen: nothing more to fill in here
			if (o.saved) {
				o.saved(r);
			}
			announce(r);
			doneOpen.focus();
			morphEnd(mo);
			if (r.late && r.late.length) {
				webLate(r);
			}
		}

		doneOpen.addEventListener('click', () => {
			const r = st.done;
			if (!r) {
				return;
			}
			close(true);
			o.openFile({
				fileId: r.fileId, name: r.name, path: r.path, type: /\.md$/i.test(r.name) ? 'clip' : /\.pdf$/i.test(r.name) ? 'pdf' : /\.(docx?|xlsx?|pptx?|odt|ods|odp|rtf)$/i.test(r.name) ? 'office' : 'other',
				mime: /\.md$/i.test(r.name) ? 'text/markdown' : /\.pdf$/i.test(r.name) ? 'application/pdf' : '', size: 0, mtime: Math.floor(Date.now() / 1000),
			});
		});
		doneMore.addEventListener('click', () => reset(false));

		/* Empty form; the folder, the tags and the kind stay as they were. */
		function reset(all) {
			const mo = st.done ? morphStart() : null;   // from "Saved in …" back to the form
			st.done = null;
			mmStop();   // a new, empty note (MiniMark starts again when the kind is "note")
			mm.failed = !o.minimark;
			mm.retried = false;
			closeAsk();
			[fUrl, fText, fTitle, fNote].forEach((n) => {
				n.value = '';
			});
			st.uploads = [];
			st.docName = '';
			st.importing = null;
			st.photos = [];
			st.photoMd = null;
			st.photoTitle = '';
			st.browser = null;
			st.pageTitle = '';
			dropPaste();
			renderChosen();
			form.hidden = false;
			doneBox.hidden = true;
			saveLabel();
			o.cancel.hidden = false;
			busy(false);
			setMsg('');
			if (all) {
				mInput.value = '';
				fTags.value = '';
			}
			setKind(st.kind);
			fold(false);   // a new clip: Art, Ordner, Tags open
			focusFirst();
			morphEnd(mo);
		}

		function focusFirst() {
			const first = { note: fText, link: fUrl, clip: fText, page: fUrl, full: fUrl, doc: docBtn, photo: photoBtn, mail: null }[st.kind];
			// Not on touch devices right away: the keyboard would cover the sheet while it opens.
			if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
				return;
			}
			foldQuiet = Date.now() + 700;   // the dialog's own first focus keeps Art, Ordner, Tags open
			if (mmUse() && mm.fr) {
				if (mm.ready) {
					mmPost({ focus: true });
				}
				return;
			}
			if (first) {
				setTimeout(() => first.focus(), 50);
			}
		}

		function open(preset) {
			const p = preset || {};
			window.FundusTags.get();   // the tag list ready before the field is reached
			if (st.kind === 'mail') {
				st.kind = st.kindWas || 'page';
			}
			reset(false);
			if (p.html) {
				st.browser = { html: p.html, selection: p.text || '', pages: Array.isArray(p.pages) ? p.pages : [] };
			}
			st.pageUrl = String(p.url || '').trim();   // the address that title belongs to
			st.pageTitle = p.pageTitle || '';   // the shared page's title, for pasted content
			if (p.kind) {
				setKind(p.kind, p.keepKind);
			}
			// "Ordner einordnen": the binders anew; standing in the filing, its place preset (1.2.7.58)
			if (st.kind === 'file' && filing) {
				filing.open(p.folder || '', p.target || 0);
			}
			['url', 'text', 'title', 'note'].forEach((k) => {
				if (p[k]) {
					({ url: fUrl, text: fText, title: fTitle, note: fNote })[k].value = p[k];
				}
			});
			st.folderAuto = true;   // a new dialog: the folder follows the web address again
			if (p.file) {
				// A file from Nextcloud to convert into a clip (share sheet "Convert into a clip"): kind "document",
				// converted by MiniMark, saved next to the file. The kind and mode chosen by hand stay remembered.
				let keep = null;
				try {
					keep = [localStorage.getItem(KIND_KEY), localStorage.getItem(DOCMODE_KEY)];
				} catch (e) {
					keep = null;
				}
				const photo = PHOTO_FILE.test(p.file.name || '') || /^image\//.test(p.file.type || '');
				if (!photo && st.docMode !== 'clip') {
					st.docMode = 'clip';
					if (mm.fr) {
						mmStop();
					}
				}
				setKind(photo ? 'photo' : 'doc');
				if (photo) {
					photosAdd([p.file]);   // a photo from Nextcloud: kind "Photos" with this one
				} else {
					st.uploads = [p.file];
					st.docName = p.file.name;
					st.importing = null;
					renderChosen();
				}
				if (p.folder) {
					st.folderAuto = false;
					mInput.value = p.folder;
				}
				try {
					if (keep) {
						keep[0] === null ? localStorage.removeItem(KIND_KEY) : localStorage.setItem(KIND_KEY, keep[0]);
						keep[1] === null ? localStorage.removeItem(DOCMODE_KEY) : localStorage.setItem(DOCMODE_KEY, keep[1]);
					}
				} catch (e) {
					// as it is
				}
			}
			if (p.kind === 'note' && (p.text || p.html) && mmUse() && o.minimark) {
				// a note written in MiniMark: the dropped text goes in there (1.1.2.16, Jo – it stayed empty)
				st.noteFile = p.html ? new File([p.html], 'Note.html', { type: 'text/html' }) : new File([p.text], 'Note.txt', { type: 'text/plain' });
				st.importing = null;
			}
			if (p.mails && mails) {
				mails.set(p.mails);
				setKind('mail', false);
				fTitle.value = p.mails.length === 1 ? p.mails[0].name || p.mails[0].title || '' : '';   // its subject, as with several
				st.mailsAsked = true;   // "Collect" tapped before the answer waits for it, as for the folder below
				mails.askUrls().then(() => {
					st.mailsAsked = false;
					if (st.kind === 'mail') {
						suggestFolder();
					}
				});
			}
			if (p.docs) {
				// files dropped on the window (1.1.2.15): kind "Document" with them
				setKind('doc');
				docsAdd(p.docs);
			}
			if (p.photos) {
				// photos shared to the app (Android)
				setKind('photo');
				if (p.photos.length) {
					photosAdd(p.photos);
				}
			}
			suggestFolder();
			suggestTitle();
			o.show(true);
			shown = true;
			loadFolders(false);
			bpLoad();   // the filing binders for documents (1.2.7.3)
			focusFirst();
			if ((p.file && st.kind !== 'photo') || st.noteFile) {
				mmImportNow();   // at once if MiniMark is ready, else when it reports ready
			}
		}

		/**
		 * Closes the dialog; a note with text asks first ("Discard note?") unless force.
		 * Resolves true when closed.
		 */
		async function close(force) {
			hideList();
			if (force !== true && askBox && !askBox.hidden) {
				return false;
			}
			if (force !== true && await hasNote()) {
				askDiscard();
				return false;
			}
			closeAsk();
			mmStop();
			o.show(false);
			shown = false;
			return true;
		}
		let shown = false;

		/**
		 * Something dropped on the window (1.1.2.15, Jo): files – only pictures go to "Photos", any other
		 * to "Document" –, a web address to "Link", text to "Note". With the dialog open on the fitting
		 * kind it is added there (what is filled in stays); else the dialog opens with it.
		 */
		function drop(d) {
			const files = (d.files || []).filter((f) => f && f.size !== undefined);
			if (files.length) {
				const photos = files.every((f) => PHOTO_FILE.test(f.name || '') || /^image\//.test(f.type || ''));
				if (shown && st.kind === (photos ? 'photo' : 'doc')) {
					photos ? photosAdd(files) : docsAdd(files);
					return;
				}
				open(photos ? { photos: files } : { docs: files });
				return;
			}
			const url = String(d.url || '').trim();
			if (url) {
				if (shown && ['link', 'page', 'full', 'clip'].includes(st.kind)) {
					fUrl.value = url;
					fUrl.dispatchEvent(new Event('input', { bubbles: true }));
					return;
				}
				open({ kind: 'link', url, title: d.title || '' });
				return;
			}
			const text = String(d.text || '').trim();
			if (text) {
				open({ kind: 'note', text, html: d.html || '' });
			}
		}

		// A web address typed or pasted: the folder follows it (while it is still the suggestion)
		let urlTimer = null;
		fUrl.addEventListener('input', () => {
			clearTimeout(urlTimer);
			urlTimer = setTimeout(suggestFolder, 300);
			suggestTitle();
		});
		fText.addEventListener('input', suggestTitle);
		o.save.addEventListener('click', submit);
		o.cancel.addEventListener('click', () => close());
		// Enter in a one-line field collects (not in the folder field: that picks from its list)
		[fUrl, fTitle, fTags].forEach((n) => n.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				submit();
			}
		}));
		// ⌘/Ctrl + Enter anywhere in the dialog collects
		o.body.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				submit();
			}
		});
		setKind(st.kind);

		return {
			open,
			close,
			drop,
			/** False when closing would throw away a note (swiping down: the sheet springs back, close() asks). */
			canClose: async () => !(await hasNote()),
			/** Esc: first the question or the folder list, then the dialog. True when handled. */
			escape() {
				if (st.tagSug && st.tagSug.isOpen()) {
					st.tagSug.hide();
					return true;
				}
				if (askBox && !askBox.hidden) {
					closeAsk();
					return true;
				}
				if (!mList.hidden) {
					hideList();
					return true;
				}
				return false;
			},
		};
	};

	/**
	 * Files, a web address or text dragged onto the window from outside (1.1.2.15, Jo): a frame over the
	 * page says where it goes; let go and onDrop({ files, url, title, text }) gets it. Drags that begin
	 * inside the page (a row, a picture) are not meant. The app and the Nextcloud page share this.
	 */
	window.FundusDropIn = function (label, onDrop) {
		let inside = false;
		let depth = 0;
		let veil = null;
		// any drag from outside counts (1.1.2.16, Jo – marked text came through only now and then: some
		// browsers tell its kind late or not at all); text over a field or MiniMark stays theirs
		const wanted = (e) => {
			if (inside || !e.dataTransfer) {
				return false;
			}
			const t = Array.from(e.dataTransfer.types || []);
			const el = e.target instanceof Element ? e.target : null;
			const field = el && el.closest('input, textarea, [contenteditable=""], [contenteditable="true"]');
			return !(field && !t.includes('Files'));
		};
		const hide = () => {
			depth = 0;
			if (veil) {
				veil.remove();
				veil = null;
			}
		};
		document.addEventListener('dragstart', () => {
			inside = true;
		}, true);
		document.addEventListener('dragend', () => {
			inside = false;
			hide();
		}, true);
		document.addEventListener('dragenter', (e) => {
			if (!wanted(e)) {
				return;
			}
			e.preventDefault();
			depth++;
			if (!veil) {
				veil = document.createElement('div');
				veil.className = 'fx-dropveil';
				const b = document.createElement('div');
				b.className = 'fx-dropveil-box';
				b.textContent = label;
				veil.appendChild(b);
				document.body.appendChild(veil);
			}
		});
		document.addEventListener('dragover', (e) => {
			if (!wanted(e)) {
				return;
			}
			e.preventDefault();
			e.dataTransfer.dropEffect = 'copy';
		});
		document.addEventListener('dragleave', () => {
			if (veil && --depth <= 0) {
				hide();
			}
		});
		document.addEventListener('drop', (e) => {
			if (inside || !wanted(e)) {
				return;
			}
			e.preventDefault();
			hide();
			const dt = e.dataTransfer;
			const files = Array.from(dt.files || []);
			let url = '';
			const list = dt.getData('text/uri-list') || '';
			list.split(/\r?\n/).some((l) => {
				const x = l.trim();
				if (x && !x.startsWith('#') && /^https?:\/\//i.test(x)) {
					url = x;
					return true;
				}
				return false;
			});
			const text = dt.getData('text/plain') || '';
			if (!url && /^https?:\/\/\S+$/i.test(text.trim())) {
				url = text.trim();
			}
			if (!files.length && !url && !text.trim()) {
				return;
			}
			const html = url ? '' : (dt.getData('text/html') || '');
			onDrop({ files, url, title: '', text: url ? '' : text, html });
		});
	};

	/*
	 * Helpers of the app and the Nextcloud page (1.1.2.21, "one door"): before, each had its own
	 * identical copy. Plain functions without state of a page.
	 */
	// Shorten a path in the middle of its file name so the whole line fits its box ("/A/B/Long na…me.md").
	// Kept on the element; fitted again whenever the box changes its width.
	const fitObs = typeof ResizeObserver === 'function'
		? new ResizeObserver((list) => list.forEach((e) => e.target.querySelectorAll('[data-fit]').forEach(fitNow)))
		: null;
	const fitWatched = new Set();
	let fitAdded = 0;

	function dirOf(path) {
		const i = path.lastIndexOf('/');
		return i > 0 ? path.slice(0, i) : '/';
	}

	function fitNow(node) {
		const full = node.dataset.fit || '';
		node.textContent = full;
		if (node.clientWidth === 0 || node.scrollWidth <= node.clientWidth) {
			return;
		}
		const cut = full.lastIndexOf('/') + 1;
		const dir = full.slice(0, cut);
		const name = full.slice(cut);
		// shown with n characters left out of the middle of the name, or (when even a short name is
		// too long) out of the middle of the whole line
		const make = (n) => {
			if (n <= name.length - 8) {
				const keep = name.length - n;
				const head = Math.ceil(keep / 2);
				return dir + name.slice(0, head) + '…' + name.slice(name.length - (keep - head));
			}
			const keep = Math.max(full.length - n, 2);
			const head = Math.ceil(keep / 2);
			return full.slice(0, head) + '…' + full.slice(full.length - (keep - head));
		};
		let lo = 1;
		let hi = full.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			node.textContent = make(mid);
			if (node.scrollWidth <= node.clientWidth) {
				hi = mid;
			} else {
				lo = mid + 1;
			}
		}
		node.textContent = make(lo);
	}

	function fitPath(node, text) {
		node.dataset.fit = String(text || '');
		node.title = node.dataset.fit;
		if (fitObs && node.parentElement && !node.parentElement.dataset.fitWatched) {
			node.parentElement.dataset.fitWatched = '1';
			fitObs.observe(node.parentElement);
			fitWatched.add(node.parentElement);
			if (++fitAdded % 200 === 0) {
				// rows of lists shown before (1.1.2.21): the observer kept every one of them alive – let go
				fitWatched.forEach((el) => {
					if (!el.isConnected) {
						fitObs.unobserve(el);
						fitWatched.delete(el);
					}
				});
			}
		}
		fitNow(node);
	}

	/*
	 * Text into the clipboard, at once (in the tap itself – iOS: a promise that ends after the page
	 * went on to the shortcut download was lost, so no copy and no message). True when copied.
	 */
	function copyNow(v, where) {
		let ok = false;
		const ta = document.createElement('textarea');
		ta.value = v;
		ta.readOnly = true;
		ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
		// inside the dialog: outside a modal dialog nothing can be selected
		(where || document.body).appendChild(ta);
		try {
			ta.select();
			ta.setSelectionRange(0, v.length);
			ok = document.execCommand('copy');
		} catch (e) {
			ok = false;
		}
		ta.remove();
		if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(v).catch(() => {});
			ok = true;   // most likely – the message still says what was meant
		}
		return ok;
	}

	/*
	 * Between two real counts (the server counts at most every 30 s) the numbers keep moving
	 * at the pace measured between the last two real changes – a forecast, corrected with every
	 * real count. It never runs more than ~45 s ahead: a forecast that ran too far is pulled back
	 * to that limit (before, one wrong pace stuck for good). Without change for 90 s it stops.
	 */
	function makeLive(render) {
		const L = { real: null, t: 0, rate: 0, shown: 0, total: 0, timer: null, av: 0, at: 0 };
		L.tick = () => {
			if (L.real === null) {
				return;
			}
			const cap = Math.min(L.total, L.real + L.rate * 45);
			const est = Math.min(cap, L.real + (L.rate * (Date.now() - L.t)) / 1000);
			L.shown = Math.max(L.real, Math.min(cap, Math.max(L.shown, est)));
			render(Math.floor(Math.min(L.shown, L.total)), L.total);
		};
		L.set = (real, total) => {
			const now = Date.now();
			if (L.real === null || real < L.real) {
				L.shown = real;
				L.rate = 0;
				L.t = now;
				L.av = real;   // anchor for measuring the pace
				L.at = now;
			} else if (real > L.real) {
				// The pace is measured over at least 20 s since the anchor: two counts that arrive
				// almost together (status from a search and from the poll) would give an absurd pace.
				if (now - L.at >= 20000) {
					const r = (real - L.av) / ((now - L.at) / 1000);
					L.rate = L.rate > 0 ? (L.rate + r) / 2 : r;
					L.av = real;
					L.at = now;
				}
				L.t = now;
			} else if (now - L.t > 90000) {
				L.rate = 0;   // nothing happened for a while: stand still
			}
			L.real = real;
			L.total = total;
			if (!L.timer) {
				L.timer = setInterval(L.tick, 1000);
			}
			L.tick();
		};
		L.stop = () => {
			clearInterval(L.timer);
			L.timer = null;
			L.real = null;
		};
		return L;
	}

	/** A clip without picture: a little page with its title and the start of its text instead of the badge. */
	function miniPage(h, cls) {
		const pg = document.createElement('span');
		pg.className = 'fx-page ' + cls;
		pg.setAttribute('aria-hidden', 'true');
		const t = document.createElement('span');
		t.className = 'fx-page-t';
		const title = h.title || h.name.replace(/\.[^.]+$/, '');
		t.textContent = title;
		const x = document.createElement('span');
		x.className = 'fx-page-x';
		let lead = (h.lead || '').replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();   // no Markdown marks
		if (lead.toLowerCase().startsWith(title.toLowerCase())) {
			lead = lead.slice(title.length).trim();   // the text starts with its heading
		}
		x.textContent = lead;
		pg.append(t, x);
		return pg;
	}

	/*
	 * The list rebuilt for the same search (a quiet refresh): what is on screen stays where it is.
	 * A row in the upper third is the anchor; after the rebuild the list moves so that this row is
	 * at the same height again (rows above it may have gone, e.g. deleted). Before (1.0.4.56) the
	 * place was set while the list was empty – the page jumped (Jo: deleting several quickly).
	 */
	function scrollBoxOf(n) {
		for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
			const oy = getComputedStyle(p).overflowY;
			if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) {
				return p;
			}
		}
		return document.scrollingElement || document.documentElement;
	}

	function listAnchor(ul) {
		const box = scrollBoxOf(ul);
		const third = window.innerHeight / 3;
		for (const li of ul.children) {
			if (!li.dataset.path || li.classList.contains('fx-swipe-gone')) {
				continue;
			}
			const r = li.getBoundingClientRect();
			if (r.bottom > third) {
				return { box, path: li.dataset.path, top: r.top, y: box.scrollTop };
			}
		}
		return { box, path: '', top: 0, y: box.scrollTop };
	}

	function listRestore(ul, a) {
		a.box.scrollTop = a.y;   // first the old place (the list is full again now) …
		const li = a.path ? [...ul.children].find((x) => x.dataset.path === a.path) : null;
		if (li) {
			a.box.scrollTop += li.getBoundingClientRect().top - a.top;   // … then the anchor row back to its height
		}
	}
	window.FundusUtil = { dirOf, fitNow, fitPath, copyNow, makeLive, miniPage, scrollBoxOf, listAnchor, listRestore };

	/*
	 * Paging arrows – the one way for everything that scrolls a long way (1.2.4.13, Jo: the same look and
	 * behaviour everywhere in Fundus – one door): two buttons one under the other,
	 * ↑ one page up, ↓ one page down, both gliding; held (FundusLongPress): to the very beginning or end –
	 * of the whole list on the server, of the document. Shown while there is more than fits; at an end the
	 * arrow concerned is switched off, not hidden, so neither moves. What paging means is the caller's:
	 * o: { up, down: the two buttons (made in o.parent with class o.cls when not given), labels: {up, down},
	 *      onCls: the class while shown, visible(), canUp(), canDown(), page(dir), end(dir) }
	 * → { up, down, update(), place(left, top) }
	 */
	const PAGE_ICON = {
		up: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
		down: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
	};
	window.FundusPager = function (o) {
		const make = (k) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = (o.cls || 'fx-totop') + ' fx-page-' + k;
			b.hidden = true;
			o.parent.appendChild(b);
			return b;
		};
		const up = o.up || make('up');
		const down = o.down || make('down');
		[[up, 'up'], [down, 'down']].forEach(([b, k]) => {
			b.innerHTML = PAGE_ICON[k];
			b.title = o.labels[k];
			b.setAttribute('aria-label', o.labels[k]);
		});
		// the long press first: its click guard must come before the tap (Safari keeps the order at the target)
		if (window.FundusLongPress) {
			window.FundusLongPress(up, () => o.end(-1));
			window.FundusLongPress(down, () => o.end(1));
		}
		up.addEventListener('click', () => o.page(-1));
		down.addEventListener('click', () => o.page(1));
		const onCls = o.onCls || 'fx-totop-on';
		return {
			up,
			down,
			update() {
				const on = !!o.visible();
				up.disabled = on && !o.canUp();
				down.disabled = on && !o.canDown();
				[up, down].forEach((b) => {
					if (on !== !b.hidden) {
						b.classList.toggle(onCls, on);
						b.hidden = !on;
					}
				});
			},
			place(left, top) {
				up.style.left = left;
				down.style.left = left;
				up.style.top = top + 'px';
				down.style.top = (top + 44 + 8) + 'px';
				down.style.bottom = 'auto';
			},
		};
	};

	/*
	 * The element that scrolls the text inside a MiniMark frame (its page is ours, same origin): the one
	 * scrolled furthest, else the largest that can scroll. Found once per page and kept – looking through
	 * all its elements now and then slowed MiniMark (1.2.4.13). null: nothing in it scrolls.
	 */
	const frameFound = new WeakMap();
	window.FundusFrameScroller = function (fr) {
		try {
			const d = fr && fr.contentDocument;
			if (!d || !d.body) {
				return null;
			}
			const had = frameFound.get(d);
			if (had && had.isConnected && had.scrollHeight > had.clientHeight + 8) {
				return had;
			}
			const all = [d.scrollingElement, ...d.querySelectorAll('body *')].filter((el) => el && el.scrollHeight > el.clientHeight + 8 && el.clientHeight > 120
				&& (el === d.scrollingElement || /(auto|scroll)/.test(d.defaultView.getComputedStyle(el).overflowY)));
			all.sort((a, b) => (b.scrollTop - a.scrollTop) || (b.clientHeight - a.clientHeight));
			if (all[0]) {
				frameFound.set(d, all[0]);
			}
			return all[0] || null;
		} catch (e) {
			return null;
		}
	};
	/*
	 * The typing spot in a MiniMark frame stays in sight when the on-screen keyboard opens (1.2.5.1, Jo,
	 * iPhone: it stayed behind the keyboard). Since the app window (1.2.4.34) the page itself no longer
	 * scrolls, so iOS cannot push it up any more; the frame's own scroller is moved instead. Viewer and
	 * collect dialog alike, app and Nextcloud page.
	 */
	window.FundusFrameCaretShow = function (fr) {
		try {
			const d = fr && fr.contentDocument;
			const sel = d && d.getSelection();
			if (!sel || !sel.rangeCount) {
				return false;
			}
			const rg = sel.getRangeAt(0);
			let c = rg.getClientRects()[0] || rg.getBoundingClientRect();
			if (!c || (!c.height && !c.top)) {
				// an empty line has no box of its own: the block it is in
				const n = rg.startContainer.nodeType === 1 ? rg.startContainer : rg.startContainer.parentElement;
				c = n && n.getBoundingClientRect();
			}
			const sc = window.FundusFrameScroller(fr) || (d.activeElement && d.activeElement.isContentEditable ? d.activeElement : null);
			if (!c || !sc) {
				return false;
			}
			const f = fr.getBoundingClientRect();
			const v = window.visualViewport;
			// the text area's own lower edge: MiniMark's status line (zoom, version) lies below it (1.2.5.2, Jo:
			// the line typed in sat half behind it)
			const sb = f.top + sc.getBoundingClientRect().bottom;
			const bottom = Math.min(f.bottom, sb, v ? v.offsetTop + v.height : window.innerHeight);
			const k = window.FundusFrameDocCorner(fr);
			const top = Math.max(f.top, k ? k.y : f.top, v ? v.offsetTop : 0);
			const room = 32;   // a line and a bit between the spot and the keyboard
			const vb = v ? v.offsetTop + v.height : window.innerHeight;
			const y0 = f.top + c.top;
			let y1 = f.top + (c.bottom || c.top + 20);
			if (y1 > bottom - room) {
				const was = sc.scrollTop;
				sc.scrollTop += y1 - (bottom - room);
				y1 -= sc.scrollTop - was;
				// the frame itself lower than the keyboard (the collect dialog's note): what holds it scrolls too
				for (let el = fr.parentElement; el && y1 > vb - room && el !== document.documentElement; el = el.parentElement) {
					if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) {
						const eb = Math.min(el.getBoundingClientRect().bottom, vb) - room;
						if (y1 > eb) {
							const w = el.scrollTop;
							el.scrollTop += y1 - eb;
							y1 -= el.scrollTop - w;
						}
					}
				}
				return true;
			}
			if (y0 < top + room / 2) {
				sc.scrollTop -= (top + room / 2) - y0;
				return true;
			}
			return false;
		} catch (e) {
			return false;
		}
	};
	if (window.visualViewport) {
		// the keyboard opens or the visible part moves while a MiniMark frame takes text: after the
		// viewer or the sheet has taken the new size (and once more when iOS has settled)
		let caretT = 0;
		const caretSoon = () => {
			const fr = document.activeElement;
			if (!fr || fr.tagName !== 'IFRAME') {
				return;
			}
			let a = null;
			try {
				a = fr.contentDocument && fr.contentDocument.activeElement;
			} catch (e) {
				return;
			}
			if (!a || !(a.isContentEditable || a.tagName === 'TEXTAREA')) {
				return;
			}
			// MiniMark holds its text in place for 600 ms after a change of size (layHold – right for a window
			// made bigger or smaller); the spot is brought up at once and again once that hold has ended
			const when = [120, 750, 1100];
			clearTimeout(caretT);
			const next = (k) => {
				caretT = setTimeout(() => {
					window.FundusFrameCaretShow(fr);
					if (k + 1 < when.length) {
						next(k + 1);
					}
				}, when[k] - (k ? when[k - 1] : 0));
			};
			next(0);
		};
		window.visualViewport.addEventListener('resize', caretSoon);
		window.visualViewport.addEventListener('scroll', caretSoon);
		window.addEventListener('resize', caretSoon);
	}
	/** Everything scrolled inside a MiniMark frame: glides back together (1.2.2.7). */
	window.FundusFrameScrolled = function (fr) {
		try {
			const d = fr.contentDocument;
			return [d.scrollingElement, ...d.querySelectorAll('body *')].filter((x) => x && x.scrollTop > 0);
		} catch (e) {
			return [];
		}
	};

	/*
	 * The paging arrows over MiniMark (1.2.4.43/44, Jo): in the top right corner of its white document
	 * area, the same small gap to its top and to its right edge; when the toolbar is folded out it covers
	 * the top of the area – then below the toolbar's lower edge. → the corner { x: right, y: top } in the
	 * window, or null (no MiniMark, another origin).
	 */
	window.FundusFrameDocCorner = function (fr) {
		try {
			const d = fr && fr.contentDocument;
			const ed = d && (d.getElementById('editor') || window.FundusFrameScroller(fr));
			const e = ed && ed.getBoundingClientRect();
			if (!e || !e.width || !e.height) {
				return null;
			}
			const f = fr.getBoundingClientRect();
			const sc = d.getElementById('scroll');
			let top = sc ? Math.max(e.top, sc.getBoundingClientRect().top) : e.top;   // the area scrolled up: its visible top
			const t = d.getElementById('toolbar');
			const r = t && t.getBoundingClientRect();
			if (r && r.height && r.bottom > top && r.left < e.right && r.right > e.right - 60) {
				top = r.bottom;   // the folded out toolbar lies over the top of the area
			}
			return { x: f.left + Math.min(e.right, f.width), y: f.top + Math.max(0, top) };
		} catch (e) {
			return null;
		}
	};
	const PAGER_GAP = 8;   // gap of the arrows to the top and the right edge of MiniMark's document area
	window.FundusPagerGap = PAGER_GAP;
	/** Puts a pair of paging arrows gap pixels inside the corner { x, y } (window coordinates). */
	window.FundusPagerAt = function (pager, corner, gap) {
		let cb = pager.up.parentElement;
		while (cb && cb !== document.body && getComputedStyle(cb).position === 'static') {
			cb = cb.parentElement;
		}
		const c = (cb || document.body).getBoundingClientRect();
		const w = pager.up.offsetWidth || 44;
		pager.place((corner.x - gap - w - c.left - (cb ? cb.clientLeft : 0)) + 'px', corner.y + gap - c.top - (cb ? cb.clientTop : 0) + (cb ? cb.scrollTop : 0));
		[pager.up, pager.down].forEach((b) => { b.style.right = 'auto'; });
	};
	/** Calls fn on every frame while MiniMark's toolbar slides in or out, so the arrows go along. */
	const barWatched = new WeakSet();
	window.FundusFrameBarWatch = function (fr, fn) {
		try {
			const d = fr && fr.contentDocument;
			if (!d || barWatched.has(d)) {
				return;
			}
			barWatched.add(d);
			let until = 0;
			const run = () => {
				fn();
				if (performance.now() < until) {
					requestAnimationFrame(run);
				}
			};
			const go = (e) => {
				if (e.target && e.target.id === 'toolbar') {
					const was = until > performance.now();
					until = performance.now() + 400;
					if (!was) {
						requestAnimationFrame(run);
					}
				}
			};
			d.addEventListener('transitionrun', go, true);
			d.addEventListener('transitionend', go, true);
		} catch (e) {
			// another origin: nothing to watch
		}
	};

	/*
	 * Paging arrows for a box that scrolls a long way – every sheet and dialog (1.2.4.16, Jo: the same
	 * arrows everywhere, one door). Before: one "back to the top" button (FundusToTop, 1.2.2.1).
	 * The arrows sit over the box's top right corner. opt (all optional): el() the element that really
	 * scrolls (a MiniMark frame's text), top() what holding ↑ does, corner() where the arrows sit instead
	 * of the box's top right (MiniMark's document area). → { update }
	 */
	window.FundusBoxPager = function (box, labels, opt) {
		if (!box || box.dataset.pager === '1') {
			return null;
		}
		box.dataset.pager = '1';
		opt = opt || {};
		const el = () => (opt.el && opt.el()) || box;
		const shown = () => box.getClientRects().length > 0;
		const pager = window.FundusPager({
			parent: box.parentElement,
			labels,
			visible: () => shown() && el().scrollHeight > el().clientHeight + 8,
			canUp: () => el().scrollTop > 2,
			canDown: () => { const x = el(); return x.scrollTop + x.clientHeight < x.scrollHeight - 2; },
			page: (dir) => { const x = el(); window.FundusScroll.by(x, dir * Math.max(120, x.clientHeight - 60)); },
			end: (dir) => {
				const x = el();
				if (dir < 0) {
					if (opt.top) {
						opt.top(x);
					} else {
						window.FundusScroll.top(x);
					}
				} else {
					window.FundusScroll.end(x);
				}
			},
		});
		const update = () => {
			if (shown()) {
				const k = opt.corner && opt.corner();
				if (k) {
					window.FundusPagerAt(pager, k, PAGER_GAP);
				} else {
					pager.place('', box.offsetTop + 12);
					[pager.up, pager.down].forEach((b) => { b.style.right = ''; });
				}
			}
			pager.update();
		};
		let queued = false;
		const soon = () => {
			if (!queued) {
				queued = true;
				requestAnimationFrame(() => {
					queued = false;
					update();
				});
			}
		};
		box.addEventListener('scroll', pager.update, { passive: true });
		// opening (size from nothing), new content, a wider window
		if (window.ResizeObserver) {
			new ResizeObserver(soon).observe(box);
		}
		new MutationObserver(soon).observe(box, { childList: true, subtree: true });
		return { update };
	};

	/*
	 * Long press – the one rule for every control (1.1.8.30, Jo): held for 600 ms without moving, the
	 * control pulses once clearly (a gold ring going out; a short buzz where the device has one) and its
	 * long-press action runs. The click that follows does nothing more; the browser's own menu of a long
	 * press stays away. skip(e): a press there keeps its ordinary tap (e.g. a link inside).
	 */
	window.FundusLongPress = function (el, onLong, opts) {
		if (!el) {
			return;
		}
		const o = opts || {};
		const lp = { t: 0, done: false, x: 0, y: 0 };
		const stop = () => clearTimeout(lp.t);
		el.addEventListener('pointerdown', (e) => {
			if (e.button > 0 || (o.skip && o.skip(e))) {
				return;
			}
			lp.done = false;
			lp.x = e.clientX;
			lp.y = e.clientY;
			clearTimeout(lp.t);
			lp.t = setTimeout(() => {
				lp.done = true;
				el.classList.remove('fx-lp-pulse');
				void el.offsetWidth;   // the animation again on a second long press
				el.classList.add('fx-lp-pulse');
				setTimeout(() => el.classList.remove('fx-lp-pulse'), 600);
				if (navigator.vibrate) {
					navigator.vibrate(15);
				}
				onLong();
			}, o.ms || 600);
		});
		el.addEventListener('pointermove', (e) => {
			if (Math.abs(e.clientX - lp.x) > 10 || Math.abs(e.clientY - lp.y) > 10) {
				stop();
			}
		});
		['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, stop));
		el.addEventListener('contextmenu', (e) => e.preventDefault());
		el.addEventListener('click', (e) => {
			if (lp.done) {
				lp.done = false;
				e.stopImmediatePropagation();
				e.preventDefault();
			}
		}, true);
		el.classList.add('fx-lp');
	};

	/*
	 * Period relative to now (1.1.8.22/29): the one place where the app and the Fundus page work it out.
	 * 'last:24h' (h, d, w), 'today', 'yesterday', 'week' (from Monday), 'month', 'year'; 'range' and ''
	 * use the dates. range() gives the moments for the search ("@seconds", in this device's time).
	 */
	const SPAN_RE = /^(today|yesterday|week|month|year|last:\d{1,4}[hdw])$/;
	const SPAN_SECS = { h: 3600, d: 86400, w: 604800 };
	window.FundusSpan = {
		relative: (span) => SPAN_RE.test(span || ''),
		valid: (span) => span === '' || span === 'range' || SPAN_RE.test(span || ''),
		last(span) {
			const m = /^last:(\d{1,4})([hdw])$/.exec(span || '');
			return m ? { n: Number(m[1]), u: m[2] } : null;
		},
		range(span) {
			const now = new Date();
			const at = (d) => '@' + Math.floor(d.getTime() / 1000);
			const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
			const l = this.last(span);
			if (l) {
				return { from: '@' + Math.floor(now.getTime() / 1000 - l.n * SPAN_SECS[l.u]), to: '' };
			}
			if (span === 'yesterday') {
				const y = new Date(day0);
				y.setDate(y.getDate() - 1);
				return { from: at(y), to: '@' + (Math.floor(day0.getTime() / 1000) - 1) };
			}
			if (span === 'week') {
				const w = new Date(day0);
				w.setDate(w.getDate() - ((w.getDay() + 6) % 7));
				return { from: at(w), to: '' };
			}
			if (span === 'month') {
				return { from: at(new Date(now.getFullYear(), now.getMonth(), 1)), to: '' };
			}
			if (span === 'year') {
				return { from: at(new Date(now.getFullYear(), 0, 1)), to: '' };
			}
			if (span === 'today') {
				return { from: at(day0), to: '' };
			}
			return { from: '', to: '' };
		},
		/** As the result row and the Fundus page show it ("Last 24 h", "Today" …). */
		label(span, tr) {
			const l = this.last(span);
			if (l) {
				const unit = l.u === 'h' ? tr('h') : l.u === 'd' ? (l.n === 1 ? tr('day') : tr('days')) : (l.n === 1 ? tr('week') : tr('weeks'));
				return tr('Last {n} {unit}', { n: l.n, unit });
			}
			return tr({ today: 'Today', yesterday: 'Yesterday', week: 'This week', month: 'This month', year: 'This year' }[span] || '');
		},
	};

}());
/*
 * Browsing the filing like a Leitz binder (1.2.7.12, Jo): the line above the list ("2.000+ entries · newest
 * first") gets a small "Filing ›" in front; a tap shows the binders and the inbox as cards above the list.
 * Inside a binder the line becomes the way there ("Filing › Vehicles › B-XY123", each part a step back) with a
 * "←" in front: a tap one step up, a long press to the top of the filing, at the top back to the ordinary list.
 * The list shows what lies in the node itself (in none of its tabs); something searched is searched in the node
 * with all its tabs, and the cards stay and carry the matches in each instead of all documents (1.3.6.22, Jo: with a word left in the search
 * field the filing "did not open"): those without any are not shown, nor named (1.3.6.23, Jo). The number of
 * documents is always in the line, in brackets. The filter chips stay the filter's own (Jo: no mixing).
 *   FundusAblage({ tr, get(url) → Promise(json), box, list, onChange(), relabel(), redrawLine(), searching() }) → controller:
 *     active(), atTop(), params(q) → { binder, loose } for /api/search, line(countEl, totalText) → the line,
 *     openId(id), go(places, anchorEl), placeholder(text), refresh()
 */
(function () {
	'use strict';

	const ICON = {
		folders: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 21h12a2 2 0 0 0 2-2v-8"/></svg>',
		folder: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
		lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
		tab: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>',
		inbox: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z"/></svg>',
		back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
	};
	const INBOX = 'inbox';   // the inbox as a step of the way
	const PRIVATE = -2147483648;   // the binder "Private"; its tabs lie below (PrivateBinder.php)

	window.FundusAblage = function (o) {
		const tr = o.tr;
		const box = o.box;
		let way = null;      // null: the ordinary list; []: the top of the filing; else [{id, name}] down to the node
		let hits = null;     // searched: { at: place, n: matches per card } of the last answer
		let view = null;     // the answer of /api/binders/browse for where we are
		let seq = 0;
		let longAt = 0;      // when "←" was held last
		let stale = false;
		/*
		 * A place not seen before (1.3.2.3): its documents wait until its tabs are known – else they were pushed down by
		 * the whole height of the tabs a moment later; at most 2.5 s.
		 */
		let ready = Promise.resolve();
		let isReady = () => {};
		let prefetched = false;   // the list's count is of the place before (its answer not there yet)
		// what each node looked like last (1.2.7.13, Jo: it has to appear at once): shown at once, then brought up to date
		const memo = new Map();
		const MEMO_KEY = 'fundus-ablage-top';
		/*
		 * The filing switched off (FilingSwitch.php, rule 5): what is left is the binder "Private" while it is open. There is no top to go to then – the way
		 * begins with the binder itself, and in front of the list stands its name instead of "Filing".
		 */
		const off = () => !window.FundusFiling.on();
		try {
			if (off()) {
				localStorage.removeItem(MEMO_KEY);
			}
			const top = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null');
			if (top && Array.isArray(top.kids)) {
				memo.set(0, top);
			}
		} catch (e) {
			// no storage: the first look waits for the server
		}
		/*
		 * "Filing ›" is not there as long as the filing is being worked out after the app was opened (1.3.6.58, Jo: it showed "(0)" and nothing came of it). Two say so:
		 * the progress (working()) and the filing's own first answer, "pending" with no earlier numbers. Once it has been there it stays for this visit: a count
		 * in between – a rule changed, new mail – has the last numbers to show. How it was is remembered, so that it does not flash up when opened again.
		 */
		const BUSY_KEY = 'fundus-ablage-busy';
		const busy = { by: false, bare: false, answered: false, was: false, settled: false };
		try {
			busy.was = localStorage.getItem(BUSY_KEY) === '1';
		} catch (e) {
			// not remembered: it may be there for a moment
		}
		// (1.3.6.72, Jo: the last filing is to be there at the start) The last result is kept, here and on the server: with its numbers there is something to
		// show, and "Filing ›" is there at once, whatever is being counted behind it
		const known = () => {
			const top = memo.get(0);
			return !!top && !top.quick && (top.kids || []).some((k) => k.count > 0);
		};
		const hidden = () => !busy.settled && !known() && (busy.by || busy.bare || busy.was);
		/** Is this answer worth keeping? One from before a change as well, as long as it has all its numbers: it is shown first and then brought up to date. */
		const whole = (r) => !r.pending || (!!r.old && !(r.kids || []).some((k) => k.count === null));
		const busyNow = (now) => {
			const before = hidden();
			Object.assign(busy, now);
			if (now.by !== undefined || now.bare !== undefined) {
				busy.was = busy.was && !(busy.answered && !busy.by && !busy.bare);
			}
			busy.settled = busy.settled || (busy.answered && !busy.by && !busy.bare);
			try {
				localStorage.setItem(BUSY_KEY, hidden() ? '1' : '');
			} catch (e) {
				// as above
			}
			if (hidden() !== before && o.redrawLine) {
				setTimeout(() => o.redrawLine(), 0);
			}
		};
		// whether the user has filing binders at all (1.2.7.38, Jo): without any, "Filing ›" is not shown – it would only
		// lead to the inbox; null: not known yet (first visit), shown until the server says
		const hasBinders = () => {
			const top = memo.get(0);
			return top ? (top.kids || []).length > 0 : null;
		};
		const keep = (id, r) => {
			const before = id === 0 ? hasBinders() : null;
			memo.set(id, r);
			if (id === 0 && hasBinders() !== before && o.redrawLine) {
				setTimeout(() => o.redrawLine(), 0);
			}
			if (id === 0) {
				try {
					// "Private" is kept nowhere in the browser (PrivateBinder, rule 6)
					localStorage.setItem(MEMO_KEY, JSON.stringify(Object.assign({}, r, { kids: (r.kids || []).filter((k) => !k.priv) })));
				} catch (e) {
					// full or not allowed: only for this visit
				}
			}
		};
		/** The nodes below, fetched quietly so a tap on them shows at once (the server keeps its counts). */
		let warmQ = [];
		const aged = new Set();   // kept, but from before a count that was still under way
		let warming = false;
		let ahead = 0;
		const warm = (ids) => {
			warmQ = ids.filter((id) => !memo.has(id) || aged.has(id)).slice(0, 40);   // (from before a count: once more when that is through, and their lists then)
			ahead = 12;   // so many lists: the server has others to answer, too
			if (warming) {
				return;
			}
			warming = true;
			const next = () => {
				const id = warmQ.shift();
				if (id === undefined) {
					warming = false;
					return;
				}
				o.get('/api/binders/browse?id=' + id).then((r) => {
					if (whole(r)) {
						keep(id, r);
					}
					aged[r.pending ? 'add' : 'delete'](id);
					return !r.pending && r.loose > 0 && !r.priv && o.listAhead && ahead-- > 0 ? o.listAhead(paramsOf(id)) : null;   // and what one sees first in it
				}).catch(() => {}).then(() => setTimeout(next, 30));
			};
			setTimeout(next, 300);
		};
		const el = (tag, cls, text) => {
			const n = document.createElement(tag);
			if (cls) {
				n.className = cls;
			}
			if (text !== undefined) {
				n.textContent = text;
			}
			return n;
		};
		const here = () => (way && way.length ? way[way.length - 1] : null);

		/*
		 * Where the list stood, per place (1.2.7.51, Jo: back from a binder or tab the list as it was – like back from a
		 * document): kept when leaving a place, set again when coming back up to it, once the list is there.
		 */
		const ys = new Map();
		let restoreY = null;
		/*
		 * The list itself is kept as well (1.3.2.1, Jo: back in the binder its tabs stood at the top for a moment, then
		 * jumped to where they were – the place was only set once the list had come from the server). Back up it is there
		 * at once, at its place, as when going back from an album; what changed meanwhile is brought up to date quietly.
		 */
		const lists = new Map();
		let holdY = null;    // to stay there while the cards are drawn anew; the reader's own scrolling ends it
		let holdT = 0;
		const hold = (y) => {
			holdY = y;
			clearTimeout(holdT);
			holdT = setTimeout(() => {
				holdY = null;
			}, 3000);
			settle();
		};
		/*
		 * Scrolled by hand since the place was opened (1.3.2.9, Jo: right after opening the filing the list jumped back to
		 * its top): its list, coming a moment later, then does not start from the top.
		 */
		let read = false;
		/** Nothing of its own follows the cards here (the top; a binder with tabs only): the list left behind goes at once. */
		const bare = () => !!view && way !== null && !(o.searching && o.searching()) && (!way.length || (here().id !== INBOX && view.loose === 0));
		const settle = () => {
			if (holdY !== null && Math.abs(o.scrollY() - holdY) > 1) {
				o.scrollTo(holdY);
			}
		};
		['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => {
			holdY = null;
			read = true;
		}, { capture: true, passive: true }));
		const placeKey = (w) => (w === null ? 'list' : w.length ? String(w[w.length - 1].id) : 'top');
		/*
		 * The binder or tab opened last (1.2.7.52, Jo: marked with the gold frame like the document opened last in the
		 * list – one door): the one gone into, or back up the one come from; kept for the next visit.
		 */
		const LAST_KEY = 'fundus-ablage-last';
		let lastNode = '';
		try {
			lastNode = localStorage.getItem(LAST_KEY) || '';
		} catch (e) {
			lastNode = '';
		}
		const markLast = (id) => {
			lastNode = String(id);
			try {
				localStorage.setItem(LAST_KEY, lastNode);
			} catch (e) {
				// only for this visit
			}
		};
		/** Where we are changed: its tabs from the server, then the host searches anew. */
		async function go(next) {
			if (next !== null && !next.length && off()) {
				next = null;
			}
			if (o.scrollY) {
				holdY = null;
				if (!o.list || !o.list.classList.contains('fx-abl-wait')) {   // (left before its own list was there: what was kept of it before stays)
					ys.set(placeKey(way), o.scrollY());
					lists.delete(placeKey(way));
					const sn = o.keepList ? o.keepList() : null;
					if (sn) {
						lists.set(placeKey(way), sn);
						if (lists.size > 8) {
							lists.delete(lists.keys().next().value);
						}
					}
				}
				// back up (to a place on the way there, the top or the ordinary list): to where it stood
				const up = next === null || (way !== null && next.length < way.length && next.every((x, i) => way[i] && String(way[i].id) === String(x.id)));
				restoreY = up && ys.has(placeKey(next)) ? ys.get(placeKey(next)) : null;
			}
			if (next !== null && next.length && (way === null || next.length > way.length)) {
				markLast(next[next.length - 1].id);   // gone into
			} else if (way !== null && next !== null && way.length > next.length) {
				markLast(way[next.length].id);   // back up: the one come from, on the place shown now
			}
			way = next;
			const mine = ++seq;
			clearTimeout(againT);
			broke = 0;
			listOld = false;
			read = false;
			const h = here();
			const id = h ? h.id : 0;
			view = way === null ? null : (h && h.id === INBOX ? { path: [], kids: [], count: 0, loose: 0, inbox: null } : memo.get(id) || null);
			stale = way !== null;
			isReady();
			if (way !== null && !view) {
				ready = new Promise((res) => {
					isReady = res;
					setTimeout(res, 2500);
				});
			}
			const kept = restoreY !== null ? lists.get(placeKey(next)) : null;
			draw();
			if (kept && o.putList && o.putList(kept)) {
				const y = restoreY;
				restoreY = null;
				stale = false;
				if (o.list) {
					o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
				}
				if (o.redrawLine) {
					o.redrawLine();
				}
				if (o.relabel) {
					o.relabel();
				}
				hold(y);
				o.onChange(true);
			} else {
				leave();
			}
			if (way === null || (h && h.id === INBOX)) {
				return;
			}
			await names(id, h, mine);
		}
		/** Another place whose list must first come from the server. */
		function leave() {
			if (o.list) {
				o.list.classList.toggle('fx-abl-bare', bare());
				o.list.classList.add('fx-abl-wait');   // the list of the place before: dimmed, a spinner, until the new one is there
			}
			if (o.redrawLine) {
				o.redrawLine();   // "←" and the way at once – the count follows with the list
			}
			o.onChange(false);
			if (restoreY !== null) {
				o.scrollTo(restoreY);   // as far as the cards reach, before anything is seen at the top; the rest with the list
			}
		}
		/*
		 * THE FILING STILL BEING WORKED OUT (1.3.5.5, Jo: a new one stood there with 0 entries and without tabs, and
		 * nothing ever changed that). After a change of the rules the server counts everything anew, on a large stock for a
		 * minute or more; what it answers meanwhile is from before the change. It says so now ("pending" with the tabs,
		 * "filingPending" with the list, js/app/03-search.js), and the place we are in is asked for again until it is there –
		 * tabs and list both. Also when the answer broke off: the names stood there with "…" for good.
		 * Every way to a place ends here (names(), pending()); nobody else asks again.
		 * Since 1.3.6.42 (Jo: working it out blocked browsing) no answer waits for the count: the server gives the last result ("pending", "old") and one
		 * request of its own, count(), has it work the new one out. What one stands in is asked for again when that is through.
		 * Tests: tests/ui/ablage_pending.js, ablage_kept.js.
		 */
		let counting = null;
		let sore = 0;   // counts that failed in a row: asked for ever later, in the end not any more
		/** The one place that has the server count. → its answer for the top, null: failed */
		const count = () => counting || (counting = o.get('/api/binders/browse?work=1&id=0').then((r) => {
			sore = 0;
			if (!r.pending) {
				keep(0, r);
			}
			return r;
		}, () => {
			sore++;
			return null;
		}).finally(() => { counting = null; }));
		let againT = 0;
		let listOld = false;   // the list too came from before the change: asked for anew with the tabs
		let broke = 0;         // answers broken off in a row: asked again ever later, in the end not any more
		function again(id, h, mine, failed) {
			clearTimeout(againT);
			broke = failed ? broke + 1 : 0;
			if (broke > 7) {
				return;
			}
			const look = () => {
				if (mine !== seq || way === null) {
					return;
				}
				if (document.hidden) {
					againT = setTimeout(look, 3000);   // not while nobody looks
					return;
				}
				names(id, h, mine);
			};
			if (failed) {
				againT = setTimeout(look, Math.min(60000, 1500 * 2 ** broke));
				return;
			}
			if (sore > 7) {
				return;
			}
			count().then((r) => {
				if (mine === seq) {   // another request at it, or failed: in a while
					clearTimeout(againT);
					againT = setTimeout(look, r && !r.pending ? 0 : r ? 3000 : Math.min(60000, 1500 * 2 ** sore));
				}
			});
		}
		/** The tabs of the place from the server: names and numbers as they are now. */
		async function names(id, h, mine) {
			try {
				if (!view) {
					// nothing seen here yet: the names first (no counting), the numbers right after
					o.get('/api/binders/browse?quick=1&id=' + id).then((q) => {
						if (mine === seq && !view) {
							view = q;
							draw();
							settle();
						}
					}).catch(() => {});
				}
				const r = await o.get('/api/binders/browse?id=' + id);
				if (whole(r)) {
					keep(id, r);   // never the unfinished one: it would be shown first at every visit
				}
				if (mine !== seq) {
					return;
				}
				if (r.pending) {
					listOld = true;
					view = r;
					draw();
					settle();
					again(id, h, mine);
					return;
				}
				view = r;
				if (h && Array.isArray(r.path) && r.path.length) {
					way = r.path.map((p) => ({ id: p.id, name: p.name }));   // the names as they are now
				}
				draw();
				if (o.redrawLine) {
					o.redrawLine();
				}
				settle();
				warm((r.kids || []).map((k) => k.id));
				if (o.relabel) {
					o.relabel();   // the search field's hint with the real name
				}
				if (listOld) {
					listOld = false;
					o.onChange(true);   // where it stands: only brought up to date
				}
			} catch (e) {
				if (mine === seq && h && e && e.status === 422) {   // it is no more – put together with another, an alias now: out of it, to what it lay in (1.3.6.44)
					memo.delete(id);
					go(way.slice(0, -1));
					return;
				}
				if (mine === seq && !view) {
					view = { path: [], kids: [], count: 0, loose: 0, inbox: null, error: true };
					draw();
				}
				if (mine === seq) {
					again(id, h, mine, true);
				}
			}
		}

		/**
		 * A tab's name: whole as long as there is room. One ending in a long number (an account, a contract) is cut in front of its last digits
		 * when the line is too narrow, for these tell it from the others (1.3.6.17). The text itself always stays whole.
		 */
		const nameIn = (n, name) => {
			const m = /^(.*?)((?:\d ?){5}\d)$/.exec(name);
			if (!m || !/\d ?\d$/.test(m[1].trimEnd())) {
				n.textContent = name;
				return n;
			}
			n.classList.add('fx-abl-num');
			n.title = name;
			n.append(el('span', '', m[1]), el('span', '', m[2]));
			return n;
		};
		/** The number for the line: of the list where it is searched, filtered or the inbox, else all in the node with its tabs; '' while not known. */
		const numberHere = (total) => {
			const h = here();
			if ((o.searching && o.searching()) || (o.narrowed && o.narrowed()) || (h && h.id === INBOX)) {
				return stale ? '' : String(total);
			}
			// (kept by a version before 1.3.6.22: the top had none)
			if (!view || (view.pending && !view.old) || view.quick || typeof view.count !== 'number' || (!h && !view.count && ((view.kids || []).some((k) => k.count > 0) || view.inbox > 0))) {
				return '';
			}
			return Number(view.count).toLocaleString();
		};
		/** The cards above the list: the inbox and the binders at the top, a node's tabs inside it. */
		function draw() {
			box.textContent = '';
			const asked = !!(o.searching && o.searching());
			const found = asked && hits && hits.at === placeKey(way) ? hits.n : null;
			// searched: the cards come with the matches; before the first answer, and in the inbox, there are none
			box.hidden = way === null || (asked && !found);
			if (way !== null && view) {
				isReady();   // the list may come – also when there are no cards to wait for
			}
			if (way === null || !view || box.hidden) {
				return;
			}
			if (o.list && o.list.classList.contains('fx-abl-wait')) {
				o.list.classList.toggle('fx-abl-bare', bare());   // known a moment later
			}
			const list = el('ul', 'fx-abl-nodes');
			const card = (icon, name, n, onTap, cls, id, node) => {
				const li = el('li');
				const b = el('button', 'fx-abl-node' + (cls ? ' ' + cls : '') + (id !== undefined && String(id) === lastNode ? ' fx-abl-last' : ''));
				b.type = 'button';
				const ic = el('span', 'fx-abl-ic');
				ic.innerHTML = ICON[icon];
				const nm = nameIn(el('span', 'fx-abl-name'), name);
				const cnt = el('span', 'fx-abl-count', n === null || n === undefined || n < 0 ? '…' : Number(n).toLocaleString());
				b.append(ic, nm, cnt);
				b.addEventListener('click', onTap);
				if (node && o.nodeMenu) {
					// rename, properties (1.3.6.8, 1.3.6.53): held, on a computer the right button – as with the cards of the list
					let at = null;
					const menu = () => at && o.nodeMenu(node, at[0], at[1]);
					b.addEventListener('pointerdown', (e) => { at = [e.clientX, e.clientY]; });
					b.addEventListener('contextmenu', (e) => {
						e.preventDefault();
						if (e.pointerType !== 'touch') {
							at = [e.clientX, e.clientY];
							menu();
						}
					});
					if (window.FundusLongPress) {
						window.FundusLongPress(b, menu);
					}
					b.title = tr('Hold or right-click: rename, properties');
				}
				li.appendChild(b);
				list.appendChild(li);
			};
			const nOf = (id, n) => (found ? found[id] || 0 : n);
			if (!way.length && view.inbox !== null && view.inbox !== undefined && !(found && !nOf(INBOX))) {
				card('inbox', tr('Inbox – without a place'), nOf(INBOX, view.inbox), () => go([{ id: INBOX, name: tr('Filing inbox') }]), 'fx-abl-inbox', INBOX);
			}
			(view.kids || []).filter((k) => !found || nOf(k.id)).forEach((k) => card(way.length ? 'tab' : (k.priv ? 'lock' : 'folder'), k.name, nOf(k.id, k.count), () => go(way.concat([{ id: k.id, name: k.name, named: k.named }])), '', k.id, k.priv ? null : { id: k.id, name: k.name, named: k.named, inside: way.length > 0 }));
			if (list.children.length) {
				box.appendChild(list);
			}
			if (!list.children.length && !found && !way.length) {
				box.appendChild(el('p', 'fx-abl-note', tr('No filing binders yet – set them up in the personal settings of Fundus.')));
			}
			if (found) {
				return;   // below them the matches, not "only what lies in here itself"
			}
			if (way.length && here().id === INBOX && o.stacks) {
				const b = el('button', 'fx-abl-stacks', tr('Lay out in stacks …'));   // js/props 03-place.js
				b.type = 'button';
				b.title = tr('Fundus lays documents that look alike on stacks – file a whole stack at once');
				b.addEventListener('click', () => o.stacks());
				box.appendChild(b);
			}
			if (view.pending && !view.old) {   // (the last numbers there: they are put right in a moment, the progress line tells of it)
				box.appendChild(el('p', 'fx-abl-note', tr('Counting the documents – this may take a while …')));
			}
			if (way.length && here().id !== INBOX && (view.kids || []).length) {
				// what follows: the documents of the node itself
				box.appendChild(el('p', 'fx-abl-sec', view.loose === null || view.loose === undefined ? tr('Only in “{name}”', { name: here().name })
					: tr('Only in “{name}” · {n}', { name: here().name, n: Number(view.loose).toLocaleString() })));
			}
		}

		function paramsOf(id, q) {
			if (id === 0) {
				return { binder: q ? '#all' : '#0' };   // the top: no documents of its own; searched: all that lies in the filing (1.3.6.24, Jo)
			}
			if (id === INBOX) {
				return { binder: 'eingang' };
			}
			return q ? { binder: '#' + id } : { binder: '#' + id, loose: '1' };
		}
		const ctl = {
			/** Resolves when the cards of this place are there: the host draws its list then. */
			ready: () => ready,
			/** The reader has scrolled in this place already: its list does not begin at the top any more. */
			read: () => way !== null && read,
			active: () => way !== null,
			atTop: () => way !== null && way.length === 0,
			/** The search's extra parameters: the node, and "only what lies in it itself" when nothing is searched. */
			params(q) {
				if (way === null) {
					return {};
				}
				const h = here();
				return paramsOf(h ? h.id : 0, q);
			},
			placeholder(text) {
				const h = here();
				return h ? tr('Search in “{name}” …', { name: h.name }) : way !== null ? tr('Search in the filing …') : text;
			},
			/** The line above the list: "Filing ›" in front of the count, or "←" and the way. */
			line(countEl, total) {
				const wrap = el('span', 'fx-abl-line');
				if (way === null && (hasBinders() === false || hidden())) {
					countEl.classList.add('fx-abl-counttext');
					wrap.classList.add('fx-abl-none');
					wrap.append(countEl);
					return wrap;
				}
				if (way === null) {
					const tag = el('button', 'fx-abl-tag');
					tag.type = 'button';
					tag.innerHTML = ICON.folders;
					const lone = off() && memo.get(0) ? memo.get(0).kids[0] : null;
					if (off() && !lone) {   // switched off a moment ago
						wrap.append(countEl);
						return wrap;
					}
					tag.appendChild(el('span', '', (lone ? lone.name : tr('Filing')) + ' ›'));
					tag.title = lone ? lone.name : tr('Browse the filing binders');
					tag.addEventListener('click', (e) => {
						e.stopPropagation();
						go(lone ? [{ id: lone.id, name: lone.name }] : []);
					});
					countEl.classList.add('fx-abl-counttext');
					wrap.append(tag, countEl);
					return wrap;
				}
				const back = el('button', 'fx-abl-back');
				back.type = 'button';
				back.innerHTML = ICON.back;
				back.title = tr('Back one step – long press: to the top of the filing');
				back.setAttribute('aria-label', back.title);
				if (window.FundusLongPress) {
					window.FundusLongPress(back, () => {
						longAt = Date.now();
						go(way.length ? [] : null);
					});   // before the tap (its click guard first)
				}
				back.addEventListener('click', () => {
					// the line is drawn anew after a long press: the finger let go over the new "←" – not a tap
					if (Date.now() - longAt < 900) {
						return;
					}
					go(way.length ? way.slice(0, -1) : null);
				});
				const crumb = el('span', 'fx-abl-crumb');
				const step = (label, next, last) => {
					const b = nameIn(el('button', 'fx-abl-step' + (last ? ' fx-abl-here' : '')), label);
					b.type = 'button';
					b.addEventListener('click', () => {
						if (!last) {
							go(next);
						}
					});
					return b;
				};
				// every step with the separator in front of it, so the front ones can be dropped as a whole
				const parts = off() ? [] : [{ way: [], node: step(tr('Filing'), [], !way.length) }];
				way.forEach((w, i) => parts.push({ way: way.slice(0, i + 1), node: step(w.name, way.slice(0, i + 1), i === way.length - 1) }));
				parts.forEach((pt, i) => {
					if (i) {
						crumb.appendChild(el('span', 'fx-abl-sep', '›'));
					}
					crumb.appendChild(pt.node);
				});
				// how many documents are in here – searched or filtered: of those. Always there, 0 too (1.3.6.22)
				const n = numberHere(total);
				if (n !== '') {
					crumb.appendChild(el('span', 'fx-abl-total', '(' + n + ')'));
				}
				// where one stands: the same menu with the right button (held, the way leads to the top)
				if (way.length && here().id !== INBOX && !(way[0].id <= PRIVATE) && o.nodeMenu) {
					parts[parts.length - 1].node.addEventListener('contextmenu', (e) => {
						e.preventDefault();
						if (e.pointerType !== 'touch') {
							o.nodeMenu({ id: here().id, name: here().name, named: here().named, inside: way.length > 1, here: true }, e.clientX, e.clientY);
						}
					});
				}
				// a long press anywhere on the way leads to the top of the filing, as on "←" (1.2.7.59, Jo)
				crumb.title = tr('Long press: to the top of the filing');
				if (window.FundusLongPress) {
					window.FundusLongPress(crumb, () => {
						longAt = Date.now();
						go([]);
					});
				}
				// the finger let go after a long press: no tap on a step or the "…"
				crumb.addEventListener('click', (e) => {
					if (Date.now() - longAt < 900) {
						e.stopPropagation();
						e.preventDefault();
					}
				}, true);
				wrap.append(back, crumb);
				// too long: the front steps give way to one "…" (a tap goes there), the last one is cut at its end
				const fit = () => {
					if (!crumb.isConnected) {
						window.removeEventListener('resize', fit);
						return;
					}
					let dots = crumb.querySelector('.fx-abl-dots');
					// the last one gives way by itself, so the line never runs over: it has to be asked whether it is cut (1.3.6.18)
					const cut = () => [parts[parts.length - 1].node].concat([...parts[parts.length - 1].node.children]).some((x) => x.scrollWidth > x.clientWidth + 1);
					while ((crumb.scrollWidth > crumb.clientWidth + 1 || cut()) && parts.length > 1) {
						const gone = parts.shift();
						const sep = gone.node.nextSibling;
						gone.node.remove();
						if (sep && sep.classList.contains('fx-abl-sep')) {
							sep.remove();
						}
						if (dots) {
							dots.nextSibling.remove();   // its separator
							dots.remove();
						}
						dots = step('…', gone.way, false);
						dots.classList.add('fx-abl-dots');
						dots.title = (off() ? [] : [tr('Filing')]).concat(gone.way.map((w) => w.name)).join(' › ');
						crumb.insertBefore(el('span', 'fx-abl-sep', '›'), crumb.firstChild);
						crumb.insertBefore(dots, crumb.firstChild);
					}
				};
				requestAnimationFrame(fit);
				window.addEventListener('resize', fit);
				return wrap;
			},
			/**
			 * Whether one of these places is where one stands in the filing (1.2.7.59, Jo: there a tap on the card's
			 * gold label opened the place again instead of the document).
			 */
			isHere(places) {
				const h = here();
				return !!(h && h.id !== INBOX && (places || []).some((p) => String(p.id) === String(h.id)));
			},
			/** A card's place: open that node; several: a small choice first (the menu of the filing: placed, closed by a tap beside it and by Esc there). */
			go(places, anchor) {
				if (!places || !places.length) {
					return;
				}
				if (places.length === 1) {
					ctl.openId(places[0].id, places[0].path);
					return;
				}
				const r = anchor.getBoundingClientRect();
				window.FundusPlace.menu(r.left, r.bottom + 4, places.map((p) => [p.path, () => ctl.openId(p.id, p.path)]), document.body);
			},
			/**
			 * Where one stands, for "+" (1.2.7.58): null outside the filing; else { id } – the binder or tab to file into
			 * (an automatic tab stands for the one above it that is one's own), 0 at the top or in the inbox.
			 */
			filingTarget() {
				if (way === null) {
					return null;
				}
				const own = way.filter((x) => typeof x.id === 'number' && x.id > 0);
				return { id: own.length ? own[own.length - 1].id : 0 };
			},
			/** The filing counted anew where it has to be (the server works it out for this question). */
			count,
			/** One step up: what one stood in is gone. */
			up() {
				if (way !== null && way.length) {
					go(way.slice(0, -1));
				}
			},
			/** The way to a card's node, in words. */
			pathOf: (node) => (node.here ? way : (way || []).concat(node)).map((x) => x.name).join(' › '),
			/** Open a node by its number: its way comes from the server. */
			openId(id, path) {
				go([{ id, name: path ? String(path).split(' › ').pop() : '…' }]);
			},
			/**
			 * The private area was unlocked (1.3.5.11): the binder "Private" comes.
			 */
			privacy() {
				[...memo.keys()].forEach((k) => k <= PRIVATE && memo.delete(k));
				if (way !== null && !way.length) {
					names(0, null, seq);   // at the top: its card comes
				} else if (way === null) {
					look();   // whether there is a filing at all: "Filing ›" in the line
				}
			},
			/**
			 * It is being locked (1.3.5.12; NOTHING PRIVATE STAYS IN SIGHT in js/app/14-dialogs.js): the binder "Private" goes at once,
			 * without asking the server; nothing that was kept of it may be seen again. Who stands in it is led out, to the
			 * ordinary list. True: led out – the list has to be asked for anew, once the server has locked.
			 */
			shut() {
				[...memo.keys()].forEach((k) => k <= PRIVATE && memo.delete(k));
				const bare0 = (r) => (r && r.kids ? Object.assign({}, r, { kids: r.kids.filter((k) => !k.priv) }) : r);
				if (memo.get(0)) {
					memo.set(0, bare0(memo.get(0)));
				}
				lists.clear();
				ys.clear();
				if (Number(lastNode) <= PRIVATE) {
					markLast('');
				}
				clearTimeout(againT);
				seq++;   // tabs on their way are not wanted any more
				asked++;
				isReady();
				if (way && way.length && way[0].id <= PRIVATE) {
					way = null;
					view = null;
					stale = false;
					restoreY = null;
					draw();
					if (o.list) {
						o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
					}
					if (o.relabel) {
						o.relabel();   // the search field no longer names it
					}
					return true;
				}
				if (way !== null) {
					view = bare0(view);
					draw();
				}
				return false;
			},
			/** Locked on the server: what the filing holds now (the card "Private" is gone, perhaps the whole filing). */
			shutDone() {
				const h = here();
				if (way === null) {
					look();
				} else if (!h || h.id !== INBOX) {
					names(h ? h.id : 0, h, seq);
				}
			},
			refresh() {
				if (way !== null) {
					go(way);
				}
			},
			redraw: draw,
			/** The answer of a search: the matches in each binder or tab right below (inPlaces); nothing found at all: none in any. */
			found(data) {
				const n = way !== null && o.searching && o.searching() && !(here() && here().id === INBOX) ? data.inPlaces || (data.total === 0 ? {} : null) : null;
				if (n || !(o.searching && o.searching())) {
					hits = n ? { at: placeKey(way), n } : null;
				}
				draw();
			},
			/** The list's answer for where we are is there: its count may show again. */
			/** The list just come is from before the last change of the filing: asked for again with the tabs (1.3.5.5). */
			pending() {
				const h = here();
				if (way === null) {
					return;
				}
				listOld = true;
				if (h && h.id === INBOX) {   // no tabs of its own: the list alone
					clearTimeout(againT);
					const mine = seq;
					if (sore <= 7) {
						count().then((r) => {
							againT = setTimeout(() => mine === seq && o.onChange(true), r && !r.pending ? 0 : 3000);
						});
					}
					return;
				}
				again(h ? h.id : 0, h, seq);
			},
			landed() {
				stale = false;
				if (o.list) {
					o.list.classList.remove('fx-abl-wait', 'fx-abl-bare');
				}
				if (restoreY !== null && o.scrollTo) {
					const y = restoreY;
					restoreY = null;
					// the list and the cards drawn first; the rows may still come in – tried again a few times until it fits
					let tries = 0;
					const at = seq;   // given up when the user goes elsewhere meanwhile
					const put = () => {
						if (at !== seq) {
							return;
						}
						o.scrollTo(y);
						if (Math.abs(o.scrollY() - y) > 4 && ++tries < 15) {
							setTimeout(put, 100);
						}
					};
					requestAnimationFrame(put);
				}
			},
			/** The progress says whether the filing is being worked out (js/app 10-changes.js). */
			working(on) {
				if (on !== busy.by) {
					busyNow({ by: on });
				}
			},
			/** Fetched quietly once the list is there: a tap on "Filing ›" shows at once. */
			prefetch() {
				if (!prefetched) {
					prefetched = true;
					// soon when it is not known yet whether there are binders at all (the line waits for it)
					setTimeout(look, hasBinders() === null ? 50 : 1500);
				}
			},
		};
		/*
		 * The filing changed elsewhere (1.3.1.3): what was kept of it is out of date. Whether there are binders at all
		 * is asked first without counting – right after the first ones were made the numbers can take a while.
		 */
		let asked = 0;
		const look = async (names) => {
			const mine = ++asked;
			try {
				if (names === true) {
					const q = await o.get('/api/binders/browse?quick=1&id=0');
					if (mine !== asked) {
						return;
					}
					if (((q.kids || []).length > 0) !== hasBinders()) {
						keep(0, q);
					}
				}
				const r = await o.get('/api/binders/browse?id=0');
				if (mine !== asked) {
					return;
				}
				busyNow({ bare: !!r.pending && !r.old, answered: true });
				if (r.pending) {   // still being worked out: the names are known, the numbers in a while (1.3.5.5)
					if (whole(r)) {
						keep(0, r);
						warm((r.kids || []).map((k) => k.id));
					}
					clearTimeout(soon);
					if (sore <= 7) {
						count().then((x) => {
							if (mine === asked) {
								clearTimeout(soon);
								soon = setTimeout(() => look(), x && !x.pending ? 0 : 5000);
							}
						});
					}
					return;
				}
				keep(0, r);
				if (way !== null && hasBinders() === false) {
					go(null);   // standing in a filing that is gone: back to the ordinary list
				}
				warm((r.kids || []).map((k) => k.id));
			} catch (e) {
				// no connection: as it was
			}
		};
		let soon = 0;
		const anew = () => {
			clearTimeout(soon);
			soon = setTimeout(() => {
				[...memo.keys()].forEach((id) => id !== 0 && memo.delete(id));
				look(true);
				// also the cards one is looking at: a binder deleted or renamed here stood there until the next visit (1.3.6.8)
				const h = here();
				if (way !== null && !(h && (h.id === INBOX || h.id <= PRIVATE))) {
					names(h ? h.id : 0, h, seq);
				}
			}, 300);
		};
		if (window.FundusFiling) {
			window.FundusFiling.onChange(anew);
		}
		// back after a while: it may have been changed on another device
		let left = 0;
		document.addEventListener('visibilitychange', () => {
			if (document.hidden) {
				left = Date.now();
			} else if (left && Date.now() - left > 60000) {
				anew();
			}
		});
		return ctl;
	};
}());
/*
 * MAILS IN THE COLLECT DIALOG (1.3.5.17, Jo). What a clip of a mail is: A MAIL AS A CLIP in lib/Service/CollectService.php.
 *  1. The ways in: mails chosen in the list → "Collect" in the bar (15-select.js), and "Collect mail" in the share menu of an open mail. Both
 *     open the usual dialog with the kind "mail" – folder, tags, binder, title, note as for every clip. The kind has no button of its
 *     own there and is never remembered: the next "+" offers the kind chosen before.
 *  2. One request per mail, one after the other; a mail saved leaves the list of those chosen, so after a fault "Collect" goes on
 *     with the rest.
 *  3. A mail collected in this folder before: asked once (replace, keep both, leave it out), with several "Apply to all".
 *  4. The binder chosen takes the clip and its attachments. The tags are the clip's.
 *  5. Pictures from the internet: off unless the personal settings load them always (they tell the sender).
 *  6. The folder (1.3.6.2, Jo): a mail that begins with a web address suggests the folder of that site, as a web page does. The server tells
 *     the address from its index (url). Several mails: only when all lead to the same site – they share one folder.
 * Tests: ui/mail_clip.js, ui/nc_mail_clip.js
 */
(function () {
	'use strict';
	/** c: what the dialog lends – { tr, el, request, busy, setMsg, askChoice, convertWeb, changed } */
	window.FundusMailClip = function (c) {
		const { tr, el } = c;
		let list = [];
		const node = el('div', 'fx-col-field fx-col-docs');
		node.dataset.f = 'mails';
		const cap = el('span', 'fx-col-label', '');
		const chips = el('ul', 'fx-col-chosen');
		const lab = el('label', 'fx-col-mailpics');
		const pics = el('input');
		pics.type = 'checkbox';
		lab.append(pics, document.createTextNode(' ' + tr('Load pictures from the internet (the sender learns of it)')));
		node.append(cap, chips, lab);

		function draw() {
			cap.textContent = tr(list.length === 1 ? 'Mail' : 'Mails');
			chips.textContent = '';
			list.forEach((h) => {
				const li = el('li', 'fx-col-chip');
				li.append(el('span', 'fx-col-chip-name', h.title || h.name), el('span', 'fx-col-chip-sub', (h.mail && h.mail.from) || ''));
				if (list.length > 1) {
					const x = el('button', 'fx-col-chip-x', '×');
					x.type = 'button';
					x.setAttribute('aria-label', tr('Remove'));
					x.addEventListener('click', () => {
						list = list.filter((o) => o !== h);
						draw();
						c.changed(list);
					});
					li.appendChild(x);
				}
				chips.appendChild(li);
			});
		}

		let urls = {};
		let asked = 0;
		/** Rule 6: the address all mails still chosen agree on, '' without. site: address → name of the site. */
		function url(site) {
			const all = list.map((h) => urls[h.fileId] || '');
			return all.length && all.every((u) => u && site(u) === site(all[0])) ? all[0] : '';
		}
		/** Asks for the addresses; resolves when known (also when the server does not answer: then without a suggestion). */
		function askUrls() {
			const n = ++asked;
			urls = {};
			return c.request('GET', '/api/collect/mail/urls?ids=' + list.map((h) => h.fileId).join(',')).then((r) => {
				if (n === asked) {
					urls = r.urls || {};
				}
			}).catch(() => {});
		}

		function set(mails) {
			list = mails.slice();
			const d = document.querySelector('[data-mail-pics]');
			pics.checked = !!d && d.dataset.mailPics === '1';
			draw();
		}

		const why = (w) => (/too large/.test(w) ? tr('too large') : tr('not allowed on this server'));

		/** Rule 2. f: folder, title, tags, note. → what the dialog's last page tells, or null (cancelled, said already) */
		async function run(f) {
			const all = list.length;
			const names = [];
			const ids = [];
			const res = { folder: f.folder, names, images: 0, webLeft: 0, skipped: [], leftOut: 0, omitted: 0 };
			const t0 = Date.now();
			let forAll = '';
			let first = null;
			while (list.length) {
				const h = list[0];
				const label = (all > 1 ? (all - list.length + 1) + '/' + all + ' · ' : '') + (h.title || h.name);
				const data = { id: h.fileId, folder: f.folder, title: all === 1 ? f.title : '', tags: f.tags, note: f.note, pictures: pics.checked ? 1 : 0 };
				c.busy(true, label, all > 1);
				let r;
				try {
					r = await c.request('POST', '/api/collect/mail', data);
					if (r.exists) {
						c.busy(false);
						let mode = forAll;
						if (!mode) {
							const btn = [{ id: 'skip', label: tr(all > 1 ? 'Leave out' : 'Cancel') }, { id: 'overwrite', label: tr('Replace'), danger: true }, { id: 'keep', label: tr('Keep both') }];
							const a = await c.askChoice(tr('This mail is collected here already'), tr('It is in “{folder}” as “{name}”. Do you want to replace it, or keep both?', { folder: r.folder || '/', name: r.name }), btn, list.length > 1);
							mode = a.id;
							forAll = a.all ? mode : '';
						}
						if (mode === 'skip') {
							res.omitted++;
							list.shift();
							draw();
							continue;
						}
						c.busy(true, label, all > 1);
						r = await c.request('POST', '/api/collect/mail', Object.assign(data, { onExists: mode }));
					}
				} catch (e) {
					const m = String(e.message || '');
					throw new Error((all > 1 ? '“' + (h.title || h.name) + '”: ' : '') + (/gone/.test(m) ? tr('This mail is no longer on the mail server.')
						: /^imap/.test(m) ? tr('The mail server could not be reached. Please try again later.') : m || tr('Saving failed.')));
				}
				if (r.webImages && r.webImages.length) {
					const got = await c.convertWeb(r);
					r.images += got;
					r.webLeft = r.webImages.length - got;
				}
				first = first || r;
				res.folder = r.folder;
				res.images += r.images || 0;
				res.webLeft += r.webLeft || 0;
				res.leftOut += r.leftOut || 0;
				[r].concat(r.files || []).forEach((x) => {
					ids.push(x.fileId);
					names.push(x.name);
				});
				(r.skipped || []).forEach((x) => res.skipped.push(x.name + ' (' + why(x.why) + ')'));
				list.shift();
				draw();
			}
			if (!first) {
				c.busy(false);
				c.setMsg(tr('Saving was cancelled – nothing was saved.'), true);
				return null;
			}
			return Object.assign({}, first, res, { ids, late: [], webOver: 0, seconds: (Date.now() - t0) / 1000, timing: null });
		}
		/** What the last page adds for mails. */
		const said = (r) => (r.skipped && r.skipped.length ? ' ' + tr('Not taken: {names}.', { names: r.skipped.join(', ') }) : '')
			+ (r.leftOut ? ' ' + (r.leftOut === 1 ? tr('1 picture from the internet was left out.') : tr('{n} pictures from the internet were left out.', { n: r.leftOut })) : '')
			+ (r.omitted ? ' ' + (r.omitted === 1 ? tr('1 mail was here already and was left out.') : tr('{n} mails were here already and were left out.', { n: r.omitted })) : '');

		return { node, set, run, said, url, askUrls, get list() { return list; } };
	};
}());
