//@@ frame.js – whole of js/frame.js
/*
 * Safari on a Mac: the app in a frame that fills its window (1.3.6.67, Jo: "the double tap is to be suppressed for the whole Fundus window").
 *
 * WHY. A double tap on the Magic Mouse or trackpad ("smart zoom") enlarges the whole app there, and nothing but Cmd+0 brings it back. WebKit does it without
 * telling the page (ViewGestureControllerMac.mm): it takes the block under the pointer and enlarges the page until that fills the window. Looked for is only in
 * the page itself, not in its frames (ViewGestureGeometryCollector.cpp) – with the app in a frame it is always the frame, which fills the window already. So
 * nothing happens. Tested by Jo on his Mac with a page of its own. Chrome asks first: noPageZoom() in src/js/app/05-columns.js.
 *
 * RULES
 *  1. Runs in the head, before styles and scripts: the page itself goes no further here, the frame loads the same address – from the service worker's store like
 *     the page itself, so offline, too. In the frame this file does nothing.
 *  2. Only what Safari takes from the outer page is done here: its colour for the bar, the keys, pages that are not the app (signing out). The app knows
 *     nothing of it; it finds history, storage and sign-in as before.
 *  3. Not for a window opened to collect: the page that opened it speaks to that window (bookmarklet).
 *  4. A server that forbids frames: the app as before, without one, as long as the window is open. A sign-in page of another server in the frame: once without.
 *  5. Loaded anew by hand (Cmd+R), the app starts with the address it had last: it tidies away what must not happen twice (a shared file, "?fresh=").
 * Test: tests/ui/safari_frame.js
 */
(function () {
	'use strict';
	const q = new URLSearchParams(location.search);
	const mac = /Mac/.test(navigator.platform || '') && !(navigator.maxTouchPoints > 1);
	const NONE = 'fundus.noframe';
	const LAST = 'fundus.framelast';
	const keep = (key, value) => {
		try {
			sessionStorage.setItem(key, value);
			return true;
		} catch (e) {
			return false;
		}
	};
	const kept = (key, once) => {
		try {
			const v = sessionStorage.getItem(key) || '';
			if (once && v) {
				sessionStorage.removeItem(key);
			}
			return v;
		} catch (e) {
			return '';
		}
	};
	// "GestureEvent" is Safari's own; Chrome, Edge and Firefox do not know it
	if (window.top !== window || !mac || !('GestureEvent' in window) || q.has('collect') || q.has('back')) {
		return;
	}
	const without = kept(NONE);
	if (without) {
		if (without === 'once') {
			kept(NONE, true);
		}
		return;
	}
	const how = performance.getEntriesByType('navigation')[0];
	const last = kept(LAST, true);
	const src = (how && how.type === 'reload' && last) || location.pathname + location.search + location.hash;
	const appPath = location.pathname;
	// The rest of the page is read as mere text: no style, no script of it starts. (window.stop() left the page unfinished for ever: no "load", the fonts
	// never ready – WebKit, 1.3.6.67.)
	document.write('<body><plaintext hidden>');
	const rest = document.querySelector('plaintext');
	document.addEventListener('DOMContentLoaded', () => rest.remove());
	// what the address asked for is the app's now: loading the page anew must not ask once more
	history.replaceState(history.state, '', appPath);

	const html = document.documentElement;
	html.style.cssText = 'height:100%;overflow:hidden;background:#242424';
	const body = document.body;
	body.style.cssText = 'margin:0;height:100%;overflow:hidden';
	const frame = document.createElement('iframe');
	frame.id = 'fundus-app';
	frame.setAttribute('aria-label', 'Fundus');
	frame.allow = 'clipboard-read; clipboard-write; fullscreen; autoplay; picture-in-picture; screen-wake-lock; web-share; geolocation';
	frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;display:block';
	frame.src = src;
	body.insertBefore(frame, rest);

	/** The browser's bar has the colour the app gives its own page (js/theme.js). */
	const colours = (d) => {
		const mine = document.querySelectorAll('meta[name="theme-color"]');
		d.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => {
			if (mine[i]) {
				mine[i].setAttribute('content', m.getAttribute('content') || '');
				mine[i].setAttribute('media', m.getAttribute('media') || 'all');
			}
		});
	};
	let shown = false;
	frame.addEventListener('load', () => {
		const d = frame.contentDocument;   // null: a page of another server, or none at all
		if (!d || frame.contentWindow.location.href === 'about:blank') {
			if (keep(NONE, shown ? 'once' : 'always')) {   // rule 4
				location.replace(shown ? appPath : src);
			}
			return;
		}
		if (frame.contentWindow.location.pathname.replace(/\/$/, '') !== appPath.replace(/\/$/, '')) {
			location.replace(frame.contentWindow.location.href);   // signed out, Nextcloud's sign-in: the whole window
			return;
		}
		shown = true;
		colours(d);
		new MutationObserver(() => colours(d)).observe(d.head, { subtree: true, attributes: true, attributeFilter: ['content', 'media'] });
		if (document.title !== d.title && d.title) {
			document.title = d.title;
		}
		frame.contentWindow.focus();
	});
	window.addEventListener('pagehide', () => {
		const l = frame.contentDocument ? frame.contentWindow.location : null;
		keep(LAST, l && l.pathname === appPath ? l.pathname + l.search + l.hash : '');
	});
	window.addEventListener('focus', () => frame.contentWindow && frame.contentWindow.focus());
}());
