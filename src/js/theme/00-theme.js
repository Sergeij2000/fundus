//@@ theme.js – whole of js/theme.js
/*
 * Fundus app – light or dark, and the design, on choice.
 *
 * LIGHT OR DARK (1.1.3.2, Jo: account sheet, "Automatic", "Light", "Dark").
 * Loaded at the end of <head>, after the style sheets and before anything of the page can show.
 *
 * The look follows the device through "prefers-color-scheme" rules in the style sheets. A page cannot
 * tell the browser which scheme the device has, so for "Light" or "Dark" those rules are switched
 * themselves: a dark rule then always applies (Dark) or never (Light), a light rule the other way
 * round. "Automatic" gives every rule its own condition back. Kept per device (localStorage), like the
 * zoom; window.FundusTheme for the account sheet.
 *
 * THE DESIGN (1.3.3.20, Jo): "Fundus" (none set), "Nextcloud", "Apple", "Android" – data-design on <html>, the colours and
 * shapes are in src/css/app/07-designs.css.
 *
 * The page in Nextcloud keeps both apart from the app (Jo: it starts with "Nextcloud", the app with "Fundus"). js/embed.js,
 * which runs before this, says so on <html>: data-store (whose settings these are), data-design-default, and data-scheme
 * (light or dark as chosen in Nextcloud, empty: like the device) – that is what "Automatic" means there.
 */
(function () {
	'use strict';
	const root = document.documentElement;
	const STORE = root.dataset.store || 'fundus.app';
	const KEY = STORE + '.theme';
	const DESIGN = STORE + '.design';
	const DESIGNS = ['fundus', 'nextcloud', 'apple', 'android'];
	const FIRST = root.dataset.designDefault || 'fundus';
	const AUTO = root.dataset.scheme || 'auto';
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

	function apply(chosen) {
		const theme = chosen === 'auto' ? AUTO : chosen;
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
		root.style.colorScheme = theme === 'auto' ? '' : theme;
		root.dataset.theme = theme;
	}

	/** The browser's own bar takes the colour of the head, light and dark – the values of --fa-head in src/css/app. */
	function bar(design) {
		const heads = { fundus: ['#242424', '#0c0c0b'], nextcloud: ['#ffffff', '#171717'], apple: ['#f2f2f7', '#000000'], android: ['#fef7ff', '#141218'] }[design];
		document.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => {
			m.setAttribute('content', heads[i] || heads[0]);
		});
	}
	function dress(design) {
		if (design === 'fundus') {
			delete root.dataset.design;   // the app as it always was: nothing set at all
		} else {
			root.dataset.design = design;
		}
		bar(design);
	}
	let look = FIRST;
	try {
		const v = localStorage.getItem(DESIGN);
		look = DESIGNS.includes(v) ? v : FIRST;
	} catch (e) {
		// no storage: the first one
	}
	if (look !== 'fundus') {
		dress(look);
	}

	let cur = read();
	if (cur !== 'auto' || AUTO !== 'auto') {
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
		design: () => look,
		setDesign(design) {
			look = DESIGNS.includes(design) ? design : FIRST;
			try {
				localStorage.setItem(DESIGN, look);
			} catch (e) {
				// kept for this visit only
			}
			// the change glides where the browser can do that
			const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if (document.startViewTransition && !still) {
				const t = document.startViewTransition(() => dress(look));
				t.ready.catch(() => {});   // the next choice made before this one had glided in: no error, only skipped
			} else {
				dress(look);
			}
		},
		// a style sheet added later (e.g. a module's own): switched the same way
		refresh: () => apply(cur),
	};
})();
