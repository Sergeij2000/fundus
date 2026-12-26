//@@ app.js – text view, PDF, OCR and EXIF display, viewer head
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
			window.FundusFocus.letGo(q);   // hands the keyboard on instead of dropping it (1.3.4.1)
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
			if (failed) {
				o.appendChild(document.createTextNode(' ' + tr('failed')));
			}
		} else {
			o.textContent = failed ? tr('OCR failed') : (h.ocr.t ? tr('OCR {date}', { date: new Date(h.ocr.t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }) }) : 'OCR');
		}
		o.title = failed ? (h.ocr.why || tr('OCR failed')) : tr('Text recognised by OCR');
		meta.appendChild(o);
	}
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
			: tr('Recognised by OCR on {date} – show the recognised text', { date: new Date(o.t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }) });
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
		const ed = (e) => !!e && (e.tagName === 'TEXTAREA' || e.isContentEditable
			|| (e.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(e.type || '')));
		let a = document.activeElement;
		try {
			if (a && a.tagName === 'IFRAME' && a.contentDocument) {
				a = a.contentDocument.activeElement;
			}
		} catch (e) {
			a = null;
		}
		if (ed(a)) {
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
		const editable = (e) => !!e && (e.tagName === 'TEXTAREA' || e.isContentEditable
			|| (e.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(e.type || '')));
		let a = document.activeElement;
		if (a && a.tagName === 'IFRAME') {
			// MiniMark's frame (our own page): typing only when a spot inside it takes text
			try {
				a = a.contentDocument ? a.contentDocument.activeElement : null;
			} catch (e) {
				a = null;
			}
		}
		const typing = editable(a);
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

