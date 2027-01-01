//@@ app.js – turning pages, picture zoom, MiniMark editing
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

