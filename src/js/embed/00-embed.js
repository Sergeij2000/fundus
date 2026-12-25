//@@ embed.js – whole of js/embed.js
/*
 * The app inside the Fundus page in Nextcloud (1.3.3.18). Runs in the app's page BEFORE the app's own scripts and
 * holds what has to differ there, so that the app itself needs no "if embedded": Jo's rule for this rebuild was that
 * the app is the model and is not changed. Its counterpart around the frame is js/page.js.
 *
 * 1. NO DEVICE PASSWORD. As an app Fundus keeps a password of its own on the device, to sign in again by itself.
 *    Inside Nextcloud that would be dangerous: whoever signs out in Nextcloud's menu on a shared computer expects to be
 *    out – the next person opening Fundus there would be signed in as the one before. The old page never kept one
 *    either. So the request for it is answered with "no" here. (One made earlier by the app in this browser stays.)
 *
 * 2. NEVER AN APP WINDOW. Nextcloud itself can be put on the home screen; the frame then looks like Fundus as an app
 *    to the app's check (display-mode: standalone). On iPhone and iPad the app then clears the window's history down to
 *    its first page – which here is Nextcloud's, so the whole page would be left. Inside the frame the answer is
 *    therefore always "a browser tab": every step gets its entry in the history, and Back closes the document first.
 *
 * 3. BACK LEADS OUT AGAIN. As an app Fundus puts an entry of its own under its first list, so that Back never leaves it.
 *    Inside Nextcloud that would be a trap: from Files to Fundus and no Back to Files. The app leaves this entry out when
 *    it believes to be the first page of the window ("fundus.histbottom") – said to it at every start here.
 *
 * 4. The row "Open Fundus in Nextcloud" in the app's settings leads to where one already is. It becomes the way in the
 *    other direction, "Open or install Fundus in the browser" (it stood in the old page's menu).
 */
(function () {
	'use strict';
	const me = document.currentScript;

	/*
	 * 6. ITS OWN LOOK (Jo): here it is always the design "Nextcloud", not to be changed (1.3.3.22; the choice in the settings
	 *    is greyed out). Light or dark is kept apart from the app, and "Automatic" follows Nextcloud here: somebody who has set Nextcloud to dark expects no white page in it.
	 *    js/theme.js reads these three.
	 */
	const html = document.documentElement;
	html.dataset.store = 'fundus.page';
	html.dataset.designFixed = 'nextcloud';
	try {
		const chosen = window.parent.document.body.getAttribute('data-themes') || '';
		html.dataset.scheme = /dark/.test(chosen) ? 'dark' : /light/.test(chosen) ? 'light' : '';
	} catch (e) {
		// not to be seen: like the device
	}

	const ownFetch = window.fetch;
	window.fetch = function (input) {
		const url = String(input && input.url ? input.url : input);
		if (/\/core\/getapppassword(\?|$)/.test(url)) {
			return Promise.resolve(new Response('{}', { status: 403, headers: { 'Content-Type': 'application/json' } }));
		}
		return ownFetch.apply(this, arguments);
	};

	try {
		Object.defineProperty(window.navigator, 'standalone', { value: false, configurable: true });
	} catch (e) {
		// a browser that does not let it be set: only Safari on iPhone/iPad knows it, and that one does
	}
	const ownMedia = window.matchMedia;
	window.matchMedia = function (q) {
		return ownMedia.call(window, /display-mode/.test(String(q)) ? 'not all' : q);
	};

	// only right inside Nextcloud's page: in the app's viewer (it closes such a page at once, ncFrameHold) the two marks
	// belong to the app around it – cleared here, the iPad could swipe out of Fundus (1.3.3.23)
	const nested = window.parent !== window.top;
	try {
		if (nested) {
			throw new Error('nested');
		}
		window.sessionStorage.setItem('fundus.histbottom', '1');
		window.addEventListener('load', () => {
			// "this window began with Fundus" is not true here, and Fundus as an app would go by it later in the same tab
			window.sessionStorage.removeItem('fundus.home');
		});
	} catch (e) {
		// no storage: Back then stays at the first list, as in the app
	}

	/*
	 * 5. ONE BAR OF NEXTCLOUD IS ENOUGH. The app shows pages of Nextcloud in its viewer (its settings, a folder in Files …)
	 *    with their bar on top; here that bar would stand below the same one. So it is left out in there.
	 */
	document.addEventListener('load', (e) => {
		if (!(e.target instanceof HTMLIFrameElement)) {
			return;
		}
		try {
			const d = e.target.contentDocument;
			if (d && d.querySelector('body > #header, body > header#header') && !d.getElementById('fundus-nobar')) {
				const st = d.createElement('style');
				st.id = 'fundus-nobar';
				st.textContent = ':root, body { --header-height: 0px !important; } #header { display: none !important; }';
				d.head.appendChild(st);
			}
		} catch (err) {
			// a page of another site: none of Nextcloud's bar there
		}
	}, true);

	document.addEventListener('DOMContentLoaded', () => {
		const row = document.getElementById('fa-desktop');
		if (row && me) {
			row.href = me.dataset.browser;
			row.textContent = me.dataset.browserText;
		}
	});
}());
