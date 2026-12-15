//@@ collect.js – favourites, gliding to a place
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
		const ops = [];           // taps not saved yet: { id, on } or { key, ids:Set, on }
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
					const r = op.id ? await post('/api/pin', { id: op.id, on: op.on }) : await post('/api/pin/album', { album: op.key, on: op.on });
					const rev = (r && r.rev) || Date.now() * 1000;
					if (op.id) {
						serverSet(op.id, !!(r && r.pinned), rev);
					} else {
						((r && r.ids) || []).forEach((id) => {
							akOf.set(Number(id), op.key);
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

	/*
	 * Gliding to a place – the same movement as MiniMark's smoothTo (1.4.0.15), so the next / previous
	 * match feels the same in MiniMark and in the app's PDF and text viewer (1.1.0.59): own animation on
	 * the scrolling element (not scrollIntoView – on the iPhone it moves the window too), duration by
	 * distance (short ways gentle, long ones brisk), ease-in-out; a new step starts from where it is,
	 * wheel / trackpad / touch stop it; "reduce motion" jumps.
	 */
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

