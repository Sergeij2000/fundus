//@@ collect.js – drop onto the window, helpers of app and page, back to top, long press, periods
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
	 * Back to the top (1.2.2.1, Jo: "also in the help") – the one button for everything that scrolls a
	 * long way: the viewer and the list have had it (app.js), now every sheet and dialog body too (help,
	 * filter, settings, Fundus+, collect …; app and Nextcloud page). Over the top right of the box once it
	 * is scrolled down more than a screen; a tap glides it back up (FundusGlideTop, also the viewer's).
	 */
	window.FundusGlideTop = function (el) {
		const from = el.scrollTop;
		if (from <= 0) {
			return;
		}
		// iPad and iPhone (1.2.2.7, Jo: the first tap only made the viewer flicker, the second went up):
		// Safari scrolls a touched box in its own thread and takes no scrollTop from the page until that
		// scroll is settled – the first glide was thrown back. Its own smooth scrolling runs in that same
		// thread, so there it is used; the box is first stopped (overflow off and on ends a coasting flick).
		const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
		if (touch && 'scrollBehavior' in document.documentElement.style) {
			const ov = el.style.overflowY;
			el.style.overflowY = 'hidden';
			void el.offsetHeight;
			el.style.overflowY = ov;
			el.scrollTo({ top: 0, behavior: 'smooth' });
			// safety: still not at the top after 1.5 s and not touched meanwhile – glide there frame by frame
			let touched = false;
			const mark = () => {
				touched = true;
			};
			['wheel', 'touchstart', 'mousedown', 'keydown'].forEach((e) => el.addEventListener(e, mark, { passive: true, once: true }));
			setTimeout(() => {
				if (!touched && el.scrollTop > 2) {
					glideFrames(el);
				}
			}, 1500);
			return;
		}
		glideFrames(el);
	};
	function glideFrames(el) {
		const from = el.scrollTop;
		if (from <= 0) {
			return;
		}
		// frame by frame: the browser's smooth scrolling jumps when the device asks for less motion;
		// at most 0.7 s; a wheel or touch on the way stops it
		const ms = Math.min(700, 300 + from / 40);
		const t0 = performance.now();
		let stop = false;
		const quit = () => {
			stop = true;
		};
		['wheel', 'touchstart', 'mousedown', 'keydown'].forEach((e) => el.addEventListener(e, quit, { passive: true, once: true }));
		const step = (t) => {
			if (stop) {
				return;
			}
			const k = Math.min(1, (t - t0) / ms);
			const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
			el.scrollTop = Math.round(from * (1 - ease));
			if (k < 1) {
				requestAnimationFrame(step);
			}
		};
		requestAnimationFrame(step);
	}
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
			page: (dir) => { const x = el(); window.FundusGlideBy(x, dir * Math.max(120, x.clientHeight - 60)); },
			end: (dir) => {
				const x = el();
				if (dir < 0) {
					if (opt.top) {
						opt.top(x);
					} else {
						window.FundusGlideTop(x);
					}
				} else {
					window.FundusGlideEnd(x);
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
	 * A glide by dy (el: a scrolling box, null: the page; opt.steps: step by step also on touch devices) – step by step relative to where it is, so that
	 * rows put in or taken out meanwhile (a list window loading on) do not make it run past (1.2.4.10).
	 * A wheel, touch or key on the way stops it. On iPad and iPhone a touched box takes its own smooth
	 * scrolling (see FundusGlideTop).
	 */
	window.FundusGlideBy = function (el, dy, opt) {
		if (Math.abs(dy) < 2) {
			return;
		}
		// inside a MiniMark frame: MiniMark holds the start of a note in reading mode until the reader
		// scrolls himself (a wheel, touch or key in its page) – an arrow of Fundus counts as that (1.2.4.16)
		if (el && el.ownerDocument !== document) {
			try {
				const W = el.ownerDocument.defaultView;
				el.dispatchEvent(new W.WheelEvent('wheel', { bubbles: true, deltaY: 0 }));
			} catch (e) {
				// an old browser without WheelEvent: the glide alone
			}
		}
		// opt.steps: always step by step – the list's own box (1.2.4.34), whose window of rows loads on while
		// it glides (the browser's own smooth scrolling ran past rows put in or taken out meanwhile)
		const touch = el && !(opt && opt.steps) && window.matchMedia && matchMedia('(pointer: coarse)').matches && 'scrollBehavior' in document.documentElement.style;
		if (touch) {
			const ov = el.style.overflowY;
			el.style.overflowY = 'hidden';
			void el.offsetHeight;
			el.style.overflowY = ov;
			el.scrollBy({ top: dy, behavior: 'smooth' });
			return;
		}
		const by = (d) => (el ? el.scrollBy(0, d) : window.scrollBy(0, d));
		if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
			by(dy);
			return;
		}
		const on = el || window;
		const t0 = performance.now();
		const T = 420;
		let went = 0;
		let raf = 0;
		const stop = (e) => {
			if (e && e.isTrusted === false) {
				return;   // a take-over wheel of a later glide, not the reader
			}
			cancelAnimationFrame(raf);
			['wheel', 'touchstart', 'keydown'].forEach((ev) => on.removeEventListener(ev, stop));
		};
		['wheel', 'touchstart', 'keydown'].forEach((ev) => on.addEventListener(ev, stop, { passive: true }));
		const step = (now) => {
			const k = Math.min(1, (now - t0) / T);
			const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
			const want = Math.round(dy * e);
			by(want - went);
			went = want;
			if (k < 1) {
				raf = requestAnimationFrame(step);
			} else {
				stop();
			}
		};
		raf = requestAnimationFrame(step);
	};

	/*
	 * A glide to the very end of el (null: the page) that follows when the content grows on the way –
	 * pictures loading, pages drawn (1.2.4.16). A wheel, touch or key stops it.
	 */
	window.FundusGlideEnd = function (el) {
		const x = () => el || document.scrollingElement || document.documentElement;
		const left = () => x().scrollHeight - x().clientHeight - x().scrollTop;
		const on = el ? (el.ownerDocument.defaultView || window) : window;
		let stopped = false;
		const stop = (e) => {
			if (e.isTrusted) {   // not the take-over wheel of FundusGlideBy
				stopped = true;
			}
		};
		['wheel', 'touchstart', 'keydown'].forEach((ev) => on.addEventListener(ev, stop, { passive: true, capture: true }));
		let round = 0;
		const go = () => {
			if (!stopped && round++ < 8 && left() > 2) {
				window.FundusGlideBy(el, left());
				setTimeout(go, 520);
				return;
			}
			['wheel', 'touchstart', 'keydown'].forEach((ev) => on.removeEventListener(ev, stop, { capture: true }));
		};
		window.FundusGlideBy(el, left());
		setTimeout(go, 520);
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
