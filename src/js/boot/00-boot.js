//@@ boot.js – whole of js/boot.js
/*
 * Fundus app – the start screen in place (1.0.4.64). Loaded right after it, before the first paint.
 *
 * The home screen app on the iPhone first lays the page out a little lower than the screen (the
 * window grows to the full screen a moment later). The start screen, centred in that window, came up
 * about 30 points too high and then jumped down – after iOS's own start picture had shown the logo
 * in the right place (Jo: "the icon twitches"). Here it is centred on the whole screen from the
 * start, so it stays where iOS showed the logo. Only when the window fills the screen's width and
 * nearly its height (the home screen app); in a browser tab or a smaller window as before.
 */
(function () {
	'use strict';
	// Opened for collecting (bookmark, share menu): the list behind the collect
	// dialog is veiled from the first paint on (1.1.2.80, Jo: the whole page with its hits showed
	// behind it). app.js lifts the veil when the dialog closes and the window stays.
	try {
		const q = new URLSearchParams(location.search);
		if (q.get('collect') === '1' || q.has('share_url') || q.has('share_text') || q.has('share_title')) {
			document.documentElement.classList.add('fa-collecting');
		}
	} catch (e) {
		// no veil
	}
	const b = document.getElementById('fa-boot');
	if (!b || !window.screen) {
		return;
	}
	function place() {
		const w = window.innerWidth;
		const h = window.innerHeight;
		const long = Math.max(screen.width, screen.height);
		const short = Math.min(screen.width, screen.height);
		const across = w > h;
		const sw = across ? long : short;
		const sh = across ? short : long;
		if (Math.abs(w - sw) <= 2 && sh >= h && sh - h < 120) {
			b.style.bottom = 'auto';
			b.style.height = sh + 'px';   // the whole screen, from its top
		} else {
			b.style.bottom = '';
			b.style.height = '';
		}
	}
	place();
	window.addEventListener('resize', place);
}());
