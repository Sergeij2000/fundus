//@@ ask.js – what is being read stays where it is (1.3.2.3)
/*
 * Something that appears, grows or goes above the part being read – the progress card, a hint, the filing's tree
 * that comes a moment later – moves nothing on the screen (Jo: look for more jumps like the one in the filing).
 * Chrome and Firefox do that by themselves ("scroll anchoring"); Safari did not for a long time. Here the same rule
 * for browsers without it: the first thing in view is remembered; pushed away without anybody having scrolled, the
 * box is scrolled by as much. At the very top nothing is held: there what is new should be seen.
 *   FundusAnchor(el)   el: what lies in the scrolling box (its nearest scrolling ancestor, or the page)
 */
(function () {
	'use strict';
	if (window.FundusAnchor) {
		return;
	}
	const own = window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto') && !window.fundusAnchorTest;
	window.FundusAnchor = function (el) {
		if (own || !el || !window.ResizeObserver) {
			return;
		}
		let held = null;   // { el, at: where it is on the screen (in its box), y: the scroll position then, box }
		const page = () => document.scrollingElement || document.documentElement;
		const boxOf = () => {
			for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
				if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
					return e;
				}
			}
			return page();
		};
		const topOf = (box) => (box === page() ? 0 : box.getBoundingClientRect().top);
		const pick = () => {
			const box = boxOf();
			held = null;
			if (box.scrollTop <= 0) {
				return;
			}
			const top = topOf(box);
			let from = box === page() || !el.contains(box) ? el : box;
			for (let depth = 0; depth < 12; depth++) {
				let next = null;
				for (const k of from.children) {
					const r = k.getBoundingClientRect();
					if (r.height > 0 && r.bottom > top + 1 && !/fixed|sticky|absolute/.test(getComputedStyle(k).position)) {
						next = [k, r.top];
						break;
					}
				}
				if (!next) {
					break;
				}
				from = next[0];
				held = { el: from, at: next[1] - top, y: box.scrollTop, box };
				if (next[1] >= top) {
					break;   // wholly in view: this one
				}
			}
		};
		const check = () => {
			const box = boxOf();
			if (held && held.el.isConnected && held.box === box && Math.abs(box.scrollTop - held.y) < 1 && box.scrollTop > 0) {
				const r = held.el.getBoundingClientRect();
				if (r.height > 0) {
					const by = r.top - topOf(box) - held.at;
					if (Math.abs(by) >= 1) {
						box.scrollTop += by;
						held.y = box.scrollTop;   // the same thing still held at the same place: no rounding adds up
					}
					return;
				}
			}
			pick();
		};
		const sizes = new ResizeObserver(check);
		const watch = () => {
			sizes.disconnect();
			sizes.observe(el);
			[...el.children].forEach((k) => sizes.observe(k));
		};
		watch();
		new MutationObserver(watch).observe(el, { childList: true });
		document.addEventListener('scroll', (e) => {
			const box = boxOf();
			// (not after the scrolling done here: what goes on growing meanwhile would be taken for its place)
			if ((e.target === document || e.target === box) && !(held && held.box === box && Math.abs(box.scrollTop - held.y) < 1)) {
				pick();
			}
		}, { capture: true, passive: true });
	};
	const start = () => {
		['fa-main', 'fundus', 'fundus-admin', 'fundus-personal'].forEach((id) => window.FundusAnchor(document.getElementById(id)));
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})();
