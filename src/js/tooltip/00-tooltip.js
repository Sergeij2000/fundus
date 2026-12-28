//@@ tooltip.js – whole of js/tooltip.js
/*
 * Fundus – own tooltips, in the style of MiniMark's (#mmtip): a small light box below the
 * element (above it when there is no room), after about half a second; right after another one
 * at once. The browser's own title tooltips showed only now and then (Chrome on the Mac in
 * particular, Jo 30.11.2026). Only with a mouse or trackpad; the title text moves to data-tip,
 * so the browser does not show a second one. It works in the whole page of the app.
 */
(function () {
	'use strict';
	// hover tips only with a mouse or trackpad; a tip on request (FundusTip.toggle) everywhere
	const hover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
	const start = () => {
		const scope = document.body;
		const tip = document.createElement('div');
		tip.id = 'fx-tip';
		tip.hidden = true;
		tip.setAttribute('role', 'tooltip');
		document.body.appendChild(tip);
		let tEl = null;
		let tTimer = 0;
		let tShown = 0;
		// A FRAME NEVER GETS A TITLE, its name goes into aria-label (1.3.5.10, Jo: "the Nextcloud tooltip that always appears somewhere
		// in the picture when you want to take a screenshot"): the browser shows a frame's title by itself wherever the pointer
		// rests over the whole page in it. Screen readers read aria-label just as well. Looked for by tools/code_check.js.
		// a frame's name is only for screen readers: no tip – and inside a frame the
		// page gets no mouseout, so a tip there would never go away (Jo 30.11.2026)
		const inScope = (el) => el && el.tagName !== 'IFRAME' && (scope === document.body || scope.contains(el));
		const take = (el) => {
			if (el.hasAttribute('title')) {
				el.dataset.tip = el.getAttribute('title');
				el.removeAttribute('title');
			}
		};
		const hide = () => {
			clearTimeout(tTimer);
			tip.hidden = true;
			tEl = null;
		};
		const place = () => {
			const r = tEl.getBoundingClientRect();
			const w = tip.offsetWidth;
			const h = tip.offsetHeight;
			const x = Math.min(Math.max(6, r.left + r.width / 2 - w / 2), innerWidth - w - 6);
			let y = r.bottom + 6;
			if (y + h > innerHeight - 6) {
				y = Math.max(6, r.top - h - 6);
			}
			tip.style.left = x + 'px';
			tip.style.top = y + 'px';
		};
		const show = (el, delay) => {
			tEl = el;
			tTimer = setTimeout(() => {
				if (tEl !== el || !el.isConnected || !el.dataset.tip) {
					return;
				}
				// an open dialog lies in the top layer: the tip must be inside it to be seen
				const host = el.closest('dialog[open]') || document.body;
				if (tip.parentNode !== host) {
					host.appendChild(tip);
				}
				tip.textContent = el.dataset.tip;
				tip.hidden = false;
				place();
				tShown = Date.now();
			}, delay);
		};
		// On request (a click or tap on a shortened title): the tip at once, until the next click or
		// tap elsewhere, a scroll, or 8 s. A second click on the same element closes it again.
		let gone = null;
		let goneAt = 0;
		let auto = 0;
		window.FundusTip = {
			toggle(el, text) {
				if (gone === el && Date.now() - goneAt < 600) {
					gone = null;
					return;   // this click closed it (the press before hid it)
				}
				hide();
				if (text) {
					el.dataset.tip = text;
				}
				show(el, 0);
				clearTimeout(auto);
				auto = setTimeout(() => {
					if (tEl === el) {
						hide();
					}
				}, 8000);
			},
		};
		['mousedown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => {
			if (tEl && !tip.hidden) {
				gone = tEl;
				goneAt = Date.now();
			}
		}, true));
		['touchstart', 'scroll'].forEach((ev) => window.addEventListener(ev, hide, { capture: true, passive: true }));
		if (!hover) {
			return;
		}
		document.addEventListener('mouseover', (e) => {
			const el = e.target.closest && e.target.closest('[title],[data-tip]');
			if (el === tEl && el) {
				return;
			}
			hide();
			if (!el || !inScope(el)) {
				return;
			}
			take(el);
			if (el.dataset.tip) {
				show(el, Date.now() - tShown < 800 ? 80 : 550);   // right after another one: at once, as on macOS
			}
		}, true);
		document.addEventListener('mouseout', (e) => {
			if (tEl && !tEl.contains(e.relatedTarget)) {
				if (!tip.hidden) {
					tShown = Date.now();
				}
				hide();
			}
		}, true);
		// keyboard: the focused element shows its tip too
		document.addEventListener('focusin', (e) => {
			const el = e.target.closest && e.target.closest('[title],[data-tip]');
			if (!el || !inScope(el) || !el.matches(':focus-visible')) {
				return;
			}
			hide();
			take(el);
			if (el.dataset.tip) {
				show(el, 300);
			}
		}, true);
		document.addEventListener('focusout', hide, true);
		['mousedown', 'keydown', 'wheel', 'blur'].forEach((ev) => window.addEventListener(ev, hide, true));
		// a title set again later (pin, edit, language …): taken on the next hover; shown at once if open
		new MutationObserver((ms) => {
			ms.forEach((m) => {
				const el = m.target;
				if (el.hasAttribute('title') && inScope(el)) {
					take(el);
					if (el === tEl && !tip.hidden) {
						tip.textContent = el.dataset.tip;
						place();
					}
				}
			});
		}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['title'] });
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}());
