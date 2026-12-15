//@@ scrolllock.js – whole of js/scrolllock.js
/*
 * Fundus – the list behind an open sheet or dialog stays still (Jo 01.12.2026: with the account sheet
 * or "Manage Fundus+" open, a trackpad swipe on the Mac or a finger on the iPhone scrolled the list
 * behind it). One rule for both front ends:
 *  - app: while a sheet (.fa-sheet-wrap) is shown;
 *  - Fundus page in Nextcloud: while one of its dialogs (#fundus dialog) is open.
 * Then (class fx-lock on html) a wheel or touch move only goes through where a
 * part of the open sheet can scroll in that direction (its list, a text field) – never on to the page.
 * Frames inside (MiniMark) handle their own scrolling.
 *
 * Also without a sheet (1.1.0.53): a sideways trackpad swipe that nothing on the page can scroll
 * sideways is kept from the browser – in the Mac app it paged back and the whole app slid away to
 * the right. The app's own sideways swipes (a row, the pictures, the viewer) still get the wheel:
 * only the browser's own reaction is stopped.
 */
(function () {
	'use strict';

	// also the table of search inputs ("?" in the search field, 1.1.1.101)
	const OPEN = '.fa-sheet-wrap:not([hidden]), #fundus dialog[open], .fa-syntax:not([hidden]), .fundus-syntax:not([hidden])';

	/** z-index of an open sheet as stacked on the page (auto counts as 0). */
	function layer(el) {
		const z = parseInt(getComputedStyle(el).zIndex, 10);
		return isNaN(z) ? 0 : z;
	}

	/**
	 * The topmost open sheet or dialog, or null. With a target: the open sheet that holds it –
	 * only what is on top can be touched (1.2.3.18, Jo: the folder chooser over the collect sheet
	 * did not scroll – the collect sheet comes later in the page and was taken as "on top").
	 * Otherwise the one stacked highest; equal height: the later one in the page.
	 */
	function top(target) {
		const all = Array.from(document.querySelectorAll(OPEN));
		if (!all.length) {
			return null;
		}
		const n = target && (target.nodeType === 1 ? target : target.parentElement);
		if (n) {
			// innermost first: a sheet inside another open one wins
			for (let i = all.length - 1; i >= 0; i--) {
				if (all[i].contains(n) && !all.some((o) => o !== all[i] && all[i].contains(o) && o.contains(n))) {
					return all[i];
				}
			}
		}
		return all.reduce((a, b) => (layer(b) >= layer(a) ? b : a));
	}

	function update() {
		document.documentElement.classList.toggle('fx-lock', top() !== null);
	}

	/**
	 * May this move scroll something inside the open sheet? dy > 0: towards the end (content moves
	 * up). A scrolling part at its end lets the move go to the next scrolling part outside it – but
	 * only while that is still inside the sheet.
	 */
	function canScroll(target, sheet, dx, dy) {
		const horizontal = Math.abs(dx) > Math.abs(dy);
		for (let n = target && target.nodeType === 1 ? target : target && target.parentElement; n && sheet.contains(n); n = n.parentElement) {
			const s = getComputedStyle(n);
			if (horizontal) {
				if (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1
					&& (dx > 0 ? n.scrollLeft + n.clientWidth < n.scrollWidth - 1 : n.scrollLeft > 0)) {
					return true;
				}
			} else if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1
				&& (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) {
				return true;
			}
			if (n === sheet) {
				break;
			}
		}
		return false;
	}

	function guard(e, dx, dy) {
		// typing, moving the caret, selecting text: always the browser's
		if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) {
			return;
		}
		// two columns (1.1.7.1, Jo): a sheet over the list leaves the viewer side free – it scrolls
		if (document.body.classList.contains('fa-split') && e.target && e.target.closest && e.target.closest('#fa-viewer, #fa-split-empty')) {
			return;
		}
		// a window of someone else on top (Nextcloud's folder picker over the collect dialog,
		// 1.2.3.18): its own lists scroll – it is not the page behind
		if (e.target && e.target.closest && !e.target.closest(OPEN)
			&& e.target.closest('[role="dialog"], .modal-mask, .oc-dialog, dialog[open]')) {
			return;
		}
		const sheet = top(e.target);
		if (sheet && e.cancelable && !canScroll(e.target, sheet, dx, dy)) {
			e.preventDefault();
		}
	}

	/** Sideways wheel with no sheet open: never the browser's back / forward. */
	function guardSideways(e) {
		if (top() || !e.cancelable || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
			return;
		}
		if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) {
			return;
		}
		if (!canScroll(e.target, document.documentElement, e.deltaX, 0)) {
			e.preventDefault();
		}
	}

	const start = () => {
		update();
		// every sheet / dialog, whoever shows it: watched for "hidden" (app) and "open" (dialogs)
		new MutationObserver(update).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'], childList: true });
		window.addEventListener('wheel', (e) => {
			guard(e, e.deltaX, e.deltaY);
			guardSideways(e);
		}, { passive: false });
		let x0 = 0;
		let y0 = 0;
		window.addEventListener('touchstart', (e) => {
			if (e.touches.length === 1) {
				x0 = e.touches[0].clientX;
				y0 = e.touches[0].clientY;
			}
		}, { passive: true });
		window.addEventListener('touchmove', (e) => {
			if (e.touches.length !== 1) {
				return;   // pinch zoom stays the browser's
			}
			const t = e.touches[0];
			guard(e, x0 - t.clientX, y0 - t.clientY);
			x0 = t.clientX;
			y0 = t.clientY;
		}, { passive: false });
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}());
