//@@ page.js – whole of js/page.js
/*
 * The Fundus page in Nextcloud, around the app's frame (1.3.3.18). The app does everything itself; here is only what
 * concerns the window around it. What must differ inside the frame: js/embed.js.
 *
 * THE RULES OF THIS PAGE
 * 1. Unsaved text in MiniMark is never lost by a click on Nextcloud's bar: the app asks first, with its own dialog
 *    (leave()). No dialog of the browser for that (Jo, 1.2.7.10) – it only comes when the tab itself is closed or the
 *    browser's Back leaves the page, where nothing else is possible; MiniMark asks for that one.
 * 2. Signed out: Nextcloud's sign-in takes the whole window, never the frame alone (signIn()).
 * 3. "…/apps/fundus/#q=words" opens the page with that search. The personal settings use it ("Show documents" at a
 *    binder), so it must go on working although the page no longer writes the search into its address itself.
 * 4. The browser's Back: first what the app put into the history (in one column the open document, then the lists before),
 *    then the Nextcloud page before Fundus. The app alone would hold one back at its first list (js/embed.js, 3).
 */
(function () {
	'use strict';

	function start() {
		const frame = document.getElementById('fundus-frame');
		if (!frame) {
			return;
		}
		/** The app's window and page; null while it loads or when something else stands in the frame. */
		const app = () => {
			try {
				const d = frame.contentDocument;
				return d && d.getElementById('fa-results') ? { win: frame.contentWindow, doc: d } : null;
			} catch (e) {
				return null;
			}
		};

		// ---------------------------------------------------------------- signed out

		const signIn = () => {
			let path = '';
			try {
				path = frame.contentWindow.location.pathname;
			} catch (e) {
				return;   // a page of another site (a sign-in of its own): it stays where it is
			}
			if (/\/login(\/|$)/.test(path)) {
				window.location.href = frame.dataset.login;
			}
		};

		// ---------------------------------------------------------------- a search in the address

		let asked = null;
		const search = () => {
			const q = new URLSearchParams(window.location.hash.slice(1)).get('q');
			if (!q) {
				return;
			}
			// taken once: a reload shows the ordinary list again
			window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
			clearInterval(asked);
			let tries = 0;
			const go = () => {
				const a = app();
				if (a && typeof a.win.FundusAppSearch === 'function') {
					clearInterval(asked);
					a.win.FundusAppSearch(q);
				} else if (++tries > 300) {
					clearInterval(asked);   // 30 s: no app came
				}
			};
			asked = setInterval(go, 100);
			go();
		};

		// ---------------------------------------------------------------- leaving with unsaved text

		/** Unsaved changes in MiniMark – the same signs the app goes by (viewerDirty). */
		const unsaved = () => {
			const a = app();
			const mm = a && a.doc.querySelector('#fa-viewer-frame iframe');
			try {
				const d = mm && mm.contentDocument;
				return !!(d && (d.querySelector('#tabbar .dirty') || d.querySelector('#savestate .dirtydot')));
			} catch (e) {
				return false;
			}
		};
		let leaving = null;
		/*
		 * Asks by closing the document in the app, which brings its own question; goes on once it is closed. The viewer's
		 * own back button (fa-viewer-back), pressed although it may be hidden: it closes in one and in two columns alike.
		 * Tried and dropped: the general Back (fa-back) – in two columns it goes through the list and leaves the
		 * document alone, so nothing was asked. MiniMark may be saving just now: the app then waits up to 20 s by itself.
		 */
		const leave = (href) => {
			const a = app();
			const sheet = a.doc.getElementById('fa-ask');
			clearInterval(leaving);
			if (sheet.hidden) {
				a.doc.getElementById('fa-viewer-back').click();
			}
			let seen = false;
			let go = false;   // "Close without saving" pressed: the document still takes a moment to slide away
			let tries = 0;
			a.doc.getElementById('fa-ask-discard').addEventListener('click', () => {
				go = true;
			}, { once: true });
			leaving = setInterval(() => {
				seen = seen || !sheet.hidden;
				if (!unsaved()) {
					clearInterval(leaving);
					window.location.href = href;
				} else if ((seen && !go && sheet.hidden) || ++tries > (seen ? 6000 : 230)) {
					clearInterval(leaving);   // "Keep editing": one stays
				}
			}, 100);
		};
		window.addEventListener('click', (e) => {
			const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
			if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
				|| (link.target && link.target !== '_self') || link.hasAttribute('download')) {
				return;   // opens elsewhere: this page stays
			}
			if (!/^https?:$/.test(link.protocol) || (link.hash && link.href.split('#')[0] === window.location.href.split('#')[0])) {
				return;
			}
			if (unsaved()) {
				e.preventDefault();
				e.stopImmediatePropagation();
				leave(link.href);
			}
		}, true);

		// ---------------------------------------------------------------- start

		const loaded = () => {
			signIn();
			// the keys belong to the app at once, as in its own window – unless the reader is already elsewhere
			if (app() && (!document.activeElement || document.activeElement === document.body)) {
				frame.focus();
			}
		};
		frame.addEventListener('load', loaded);
		if (frame.contentDocument && frame.contentDocument.readyState === 'complete') {
			loaded();   // it was there before this script
		}
		window.addEventListener('hashchange', search);
		search();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}());
