//@@ zoom.js – whole of js/zoom.js
/*
 * Fundus app – its own zoom on iPhone and iPad (1.1.2.78, Jo). Loaded in the head, before the first paint.
 *
 * A page cannot set the browser's zoom. On phones and tablets the page can say how wide it wants to be
 * laid out instead (the viewport's width): narrower = everything larger. All layout, the dividing line,
 * the letter bar keep working, since for the page the window simply is that wide. Computers ignore this
 * width; there ⌘+ / ⌘− of the browser zoom (and the account sheet shows no zoom).
 * Kept per device (localStorage); window.FundusZoom for the account sheet.
 */
(function () {
	'use strict';
	const KEY = 'fundus.app.zoom';
	const STEPS = [0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
	const ua = navigator.userAgent || '';
	const touch = /iPad|iPhone|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
	const iOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
	const meta = document.querySelector('meta[name="viewport"]');
	// iOS: maximum-scale keeps a focused small text field from zooming the page (see app.js) – here too
	const plain = meta ? meta.getAttribute('content') + (iOS && !/maximum-scale/.test(meta.getAttribute('content')) ? ', maximum-scale=1' : '') : '';
	let z = 1;
	try {
		z = parseFloat(localStorage.getItem(KEY) || '1') || 1;
	} catch (e) {
		z = 1;
	}
	if (STEPS.indexOf(z) < 0) {
		z = 1;
	}
	// the window's own width at scale 1 – also with a zoom already set (visual width × its scale)
	function windowWidth() {
		const v = window.visualViewport;
		return v ? v.width * v.scale : window.innerWidth;
	}
	function apply() {
		if (!touch || !meta) {
			return;
		}
		if (z === 1) {   // (also when the page starts: the iOS addition at once)
			if (meta.getAttribute('content') !== plain) {
				meta.setAttribute('content', plain);
			}
			return;
		}
		const n = Math.round(windowWidth() / z);
		// iOS: the scale fixed to that width (no zoom on a focused field); Android keeps two-finger zoom
		const sc = (windowWidth() / n).toFixed(4);
		const want = 'width=' + n + (iOS ? ', initial-scale=' + sc + ', minimum-scale=' + sc + ', maximum-scale=' + sc : '') + ', viewport-fit=cover';
		if (meta.getAttribute('content') !== want) {
			meta.setAttribute('content', want);
		}
	}
	apply();
	// turned, another window size: the width follows (only when the window itself changed)
	let last = Math.round(windowWidth());
	const again = () => {
		const w = Math.round(windowWidth());
		if (Math.abs(w - last) > 2) {
			last = w;
			apply();
		}
	};
	window.addEventListener('orientationchange', () => setTimeout(again, 300));
	window.addEventListener('resize', again);
	window.FundusZoom = {
		on: touch,
		steps: STEPS,
		get: () => z,
		set(v) {
			if (STEPS.indexOf(v) < 0 || v === z) {
				return;
			}
			z = v;
			try {
				localStorage.setItem(KEY, String(z));
			} catch (e) {
				// not kept
			}
			apply();
			last = Math.round(windowWidth());
		},
	};
})();
