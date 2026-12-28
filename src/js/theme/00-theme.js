//@@ theme.js – whole of js/theme.js
/*
 * Fundus app – light or dark, and the design, on choice.
 *
 * NAMES (1.3.3.23, Jo): people read "Design" (Appearance) for light, dark or automatic, and "Thema" (Theme) for Fundus,
 * Nextcloud, Apple … In the code it is the other way round, as both were first called: "theme" is light or dark, "design" is
 * Fundus, Nextcloud, Apple … The choices are kept on the devices under these names – do not rename them.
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
 * THE DESIGN (1.3.3.20, Jo): "Fundus" (none set), "Nextcloud", "Apple", "Android", "Windows" – data-design on <html>, the colours and
 * shapes are in src/css/app/07-designs.css.
 *
 * "Automatic" (1.3.3.22, Jo) is what the app starts with: Apple on Mac, iPhone and iPad, Android on Android, Windows on
 * Windows, Fundus on Linux and everything not recognised. Whoever has chosen a design keeps it.
 *
 * The page in Nextcloud always wears "Nextcloud", and it cannot be changed there (Jo, 1.3.3.22; in 1.3.3.20 it could).
 * js/embed.js, which runs before this, says so on <html>: data-design-fixed. Light or dark it keeps apart from the app:
 * data-store (whose setting it is) and data-scheme (as chosen in Nextcloud, empty: like the device) – that is what
 * "Automatic" means for light and dark there.
 *
 * THE WINDOW OF FUNDUS+ (1.3.3.24, Jo) looks as the app was last set on this kind of device: the bookmarklet often runs in another
 * browser than the app, with a store of its own. So every choice goes to the server too (told; js/app.js sends it), and the
 * page of Fundus+ brings them along (data-look, lib/Service/LookChoice.php). It wins there over what that browser has kept.
 * Test: tests/ui/plus_look.js.
 */
(function () {
	'use strict';
	const root = document.documentElement;
	const STORE = root.dataset.store || 'fundus.app';
	const KEY = STORE + '.theme';
	const DESIGN = STORE + '.design';
	const DESIGNS = ['auto', 'fundus', 'nextcloud', 'apple', 'android', 'windows'];
	const FIXED = root.dataset.designFixed || '';
	/** The design of this system. Android first: its browsers say "Linux" too. An iPad may call itself a Mac – the same design. */
	function ofSystem() {
		const s = ((navigator.userAgentData && navigator.userAgentData.platform) || '') + ' ' + (navigator.platform || '') + ' ' + (navigator.userAgent || '');
		return /android/i.test(s) ? 'android' : /mac|iphone|ipad|ipod|\bios\b/i.test(s) ? 'apple' : /win/i.test(s) ? 'windows' : 'fundus';
	}
	const AUTO = root.dataset.scheme || 'auto';
	/** The kind of device, as the server keeps the choice. An iPad may call itself a Mac – one with a touch screen. */
	function system() {
		const s = (navigator.platform || '') + ' ' + (navigator.userAgent || '');
		return /android/i.test(s) ? 'android' : /iphone|ipad|ipod/i.test(s) || (/mac/i.test(s) && navigator.maxTouchPoints > 1) ? 'ios'
			: /mac/i.test(s) ? 'mac' : /win/i.test(s) ? 'windows' : 'other';
	}
	let given = null;   // Fundus+: as chosen in the app
	try {
		given = JSON.parse(root.dataset.look || 'null');
		given = given && given[system()] || null;
	} catch (e) {
		given = null;
	}
	const YES = '(min-width: 0px)';
	const NO = '(max-width: 1px)';
	const orig = new WeakMap();   // media rule → its own condition

	function read() {
		if (given) {
			return given.theme;
		}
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
		const heads = { fundus: ['#242424', '#0c0c0b'], nextcloud: ['#ffffff', '#171717'], apple: ['#f2f2f7', '#000000'], android: ['#fef7ff', '#141218'], windows: ['#f3f3f3', '#202020'] }[design];
		document.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => {
			m.setAttribute('content', heads[i] || heads[0]);
		});
	}
	function dress(chosen) {
		const design = chosen === 'auto' ? ofSystem() : chosen;
		if (design === 'fundus') {
			delete root.dataset.design;   // the app as it always was: nothing set at all
		} else {
			root.dataset.design = design;
		}
		bar(design);
	}
	let look = FIXED || 'auto';
	try {
		const v = FIXED ? '' : given ? given.design : localStorage.getItem(DESIGN);
		look = DESIGNS.includes(v) ? v : look;
	} catch (e) {
		// no storage: automatic
	}
	if (look !== 'fundus') {
		dress(look);
	}

	let cur = read();
	if (cur !== 'auto' || AUTO !== 'auto') {
		apply(cur);
	}

	/*
	 * MINIMARK WEARS THE SAME LOOK (MiniMark 1.4.5.3, 1.3.3.22). Every MiniMark in a frame of this page – the viewer, a note
	 * being written, a hidden one that prints – says at its start {mmFundus:{look:1}}; older ones do not and get nothing.
	 * It is answered at once and told again at every change of design or light and dark, also when "Automatic" follows
	 * the device. One place for all frames: nobody who opens a MiniMark has to think of it.
	 *  - Always all values: each message counts by itself, what is missing falls back to MiniMark's own.
	 *  - Colours worked out to #rrggbb – MiniMark takes no var(), rgb() or rgba().
	 *  - Its sheet of paper keeps MiniMark's own light or dark (Jo's decision); too weak colours it corrects itself.
	 * Test: tests/ui/minimark_look.js.
	 */
	const readers = [];   // the MiniMark windows that asked
	const pen = document.createElement('canvas').getContext('2d');
	function lookNow() {
		const s = getComputedStyle(root);
		const v = (name, fall) => s.getPropertyValue(name).trim() || fall;
		// older names have no light value at :root, only a fallback where they are used (src/css/app/00-base.css)
		const hex = (name, fall) => {
			pen.fillStyle = fall;
			pen.fillStyle = v(name, fall);
			return /^#[0-9a-f]{6}$/i.test(pen.fillStyle) ? pen.fillStyle : fall;
		};
		const dark = root.dataset.theme === 'dark' || (root.dataset.theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
		return {
			scheme: dark ? 'dark' : 'light',
			accent: hex('--fa-gold', '#a08a3c'),
			onAccent: hex('--fa-on-gold', '#1b1b1b'),
			paper: hex('--fa-surface', '#ffffff'),
			ink: hex('--fa-ink', '#1d1d1b'),
			muted: hex('--fa-muted', '#5f5f5a'),
			line: hex('--fa-ctl-line', '#dcdad4'),
			field: hex('--fa-field', '#f1f0ec'),
			radius: parseFloat(v('--fa-r-box', '12')) || 12,
			font: v('--fa-font', 'sans-serif').slice(0, 300),
		};
	}
	const tell = (w) => {
		try {
			w.postMessage({ fundusLook: lookNow() }, location.origin);
		} catch (e) {
			// gone meanwhile
		}
	};
	function tellAll() {
		for (let i = readers.length - 1; i >= 0; i--) {
			if (readers[i].closed) {
				readers.splice(i, 1);   // its frame was taken away
			} else {
				tell(readers[i]);
			}
		}
	}
	window.addEventListener('message', (e) => {
		if (e.origin === location.origin && e.source && e.data && e.data.mmFundus && e.data.mmFundus.look) {
			if (!readers.includes(e.source)) {
				readers.push(e.source);
			}
			tell(e.source);
		}
	});
	window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(tellAll, 0));

	/** Somebody wants to know of every choice (js/app.js, for the server); at once: one made before the server was told (first). */
	let told = null;
	const choice = () => ({ system: system(), theme: cur, design: look });
	function tellChoice() {
		if (told && !FIXED) {
			told(choice(), false);
		}
	}

	window.FundusTheme = {
		onChoice(fn) {
			told = fn;
			let own = false;
			try {
				own = !!(localStorage.getItem(KEY) || localStorage.getItem(DESIGN));
			} catch (e) {
				// nothing kept
			}
			if (own && !given && !FIXED) {
				fn(choice(), true);
			}
		},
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
			tellAll();
			tellChoice();
		},
		design: () => look,
		fixed: () => !!FIXED,
		setDesign(design) {
			if (FIXED) {
				return;
			}
			look = DESIGNS.includes(design) ? design : 'auto';
			try {
				localStorage.setItem(DESIGN, look);
			} catch (e) {
				// kept for this visit only
			}
			tellChoice();
			// the change glides where the browser can do that
			const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if (document.startViewTransition && !still) {
				const t = document.startViewTransition(() => {
					dress(look);
					tellAll();
				});
				t.ready.catch(() => {});   // the next choice made before this one had glided in: no error, only skipped
			} else {
				dress(look);
				tellAll();
			}
		},
		// a style sheet added later (e.g. a module's own): switched the same way
		refresh: () => apply(cur),
	};
})();
