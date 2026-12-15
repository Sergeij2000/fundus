//@@ theme.js – whole of js/theme.js
/*
 * Fundus app – light or dark on choice (1.1.3.2, Jo: account sheet, "Automatic", "Light", "Dark").
 * Loaded in the body before the first paint, after the style sheets.
 *
 * The look follows the device through "prefers-color-scheme" rules in the style sheets. A page cannot
 * tell the browser which scheme the device has, so for "Light" or "Dark" those rules are switched
 * themselves: a dark rule then always applies (Dark) or never (Light), a light rule the other way
 * round. "Automatic" gives every rule its own condition back. Kept per device (localStorage), like the
 * zoom; window.FundusTheme for the account sheet.
 */
(function () {
	'use strict';
	const KEY = 'fundus.app.theme';
	const YES = '(min-width: 0px)';
	const NO = '(max-width: 1px)';
	const orig = new WeakMap();   // media rule → its own condition

	function read() {
		try {
			const v = localStorage.getItem(KEY);
			return v === 'light' || v === 'dark' ? v : 'auto';
		} catch (e) {
			return 'auto';
		}
	}

	function condition(text, theme) {
		if (theme === 'auto') {
			return text;
		}
		return text
			.replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, theme === 'dark' ? YES : NO)
			.replace(/\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi, theme === 'light' ? YES : NO);
	}

	function walk(rules, theme) {
		for (const r of rules) {
			if (r.media && r.cssRules) {   // @media
				let own = orig.get(r);
				if (own === undefined) {
					own = r.media.mediaText;
					orig.set(r, own);
				}
				if (/prefers-color-scheme/i.test(own)) {
					const want = condition(own, theme);
					if (r.media.mediaText !== want) {
						r.media.mediaText = want;
					}
				}
			}
			if (r.cssRules) {
				walk(r.cssRules, theme);   // nested in @supports, @layer, @media …
			}
		}
	}

	function apply(theme) {
		for (const s of Array.from(document.styleSheets)) {
			let rules = null;
			try {
				rules = s.cssRules;
			} catch (e) {
				continue;   // a sheet of another origin: not ours
			}
			if (rules) {
				walk(rules, theme);
			}
		}
		// the colour of the browser's own bar
		document.querySelectorAll('meta[name="theme-color"][media]').forEach((m) => {
			if (!m.dataset.media) {
				m.dataset.media = m.getAttribute('media');
			}
			m.setAttribute('media', condition(m.dataset.media, theme).replace(YES, 'all').replace(NO, 'not all'));
		});
		// form controls and scroll bars of the browser
		document.documentElement.style.colorScheme = theme === 'auto' ? '' : theme;
		document.documentElement.dataset.theme = theme;
	}

	let cur = read();
	if (cur !== 'auto') {
		apply(cur);
	}

	window.FundusTheme = {
		get: () => cur,
		set(theme) {
			cur = theme === 'light' || theme === 'dark' ? theme : 'auto';
			try {
				if (cur === 'auto') {
					localStorage.removeItem(KEY);
				} else {
					localStorage.setItem(KEY, cur);
				}
			} catch (e) {
				// kept for this visit only
			}
			apply(cur);
		},
		// a style sheet added later (e.g. a module's own): switched the same way
		refresh: () => apply(cur),
	};
})();
