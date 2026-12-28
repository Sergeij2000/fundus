//@@ ask.js – what can be seen while the on-screen keyboard is open: one door for every dialog and sheet (1.3.5.15)
/*
 * THE KEYBOARD AND WHAT LIES OVER THE PAGE (1.3.5.15, Jo, iPad in two columns: a tap into "Filing binder" and the keyboard
 * pushed the properties out of the picture, only their lower third was left at the upper edge. "We had this elsewhere
 * before. One door!")
 *
 * With its keyboard iOS leaves a window of its old height and shows a part of it (visualViewport): the keyboard hides the
 * lower end (below), and to bring the field into sight iOS moves the part shown DOWN the page (offsetTop). Something fixed
 * to the window therefore loses at BOTH ends. Every place had its own sum for that: the questions (1.2.7.10) knew both ends,
 * the properties (1.2.6.55) had copied only the lower one – right on the phone, where the sheet stands at the bottom, and
 * wrong in the middle of an iPad; the sheets ("Collect", filter, settings) had none, their last button lay behind the keyboard.
 *
 *  1. Only this file adds it up. It says --fx-seen-top and --fx-seen-bottom (pixels hidden at either end) and the class
 *     fx-kb on <html>; without a keyboard all three are gone. The style sheets take them as padding of the box that covers
 *     the window, so its shade still covers everything and heights in % count from what is seen.
 *  2. A new dialog or sheet uses these names – never a sum of its own (tools/code_check.js, kind door).
 *  3. Only while a field is typed in: coming back from another app the iPad reports a passing smaller size (1.2.2.8), and
 *     zoomed with two fingers the part shown is smaller by right.
 *  4. The field typed in, with the list open below it, comes into sight inside the dialog – once for each field and each new
 *     size, never against someone who scrolls. The foot that stays in view (.fx-pd-foot) counts as hidden for the field.
 *  5. The viewer and the search bars are pinned by the app itself (viewerPin, barHold in 11-text-pdf.js): they are not over
 *     the page, they are the page. They ask typing() here.
 * Test: tests/ui/seen_dialogs.js (every dialog and sheet with a field, iPad and iPhone).
 */
(function () {
	'use strict';
	const root = document.documentElement;
	const FIELD = (e) => !!e && (e.tagName === 'TEXTAREA' || e.isContentEditable
		|| (e.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(e.type || '')));
	/** The field or editable spot typed in, also inside a frame of our own (MiniMark); null: none. */
	function typing() {
		let a = document.activeElement;
		try {
			if (a && a.tagName === 'IFRAME') {
				a = a.contentDocument ? a.contentDocument.activeElement : null;
			}
		} catch (e) {
			a = null;   // a page of another server
		}
		return FIELD(a) ? a : null;
	}
	const LISTS = '.fx-col-list:not([hidden]), .fx-props-sug:not([hidden])';
	/** Rule 4. */
	function bring() {
		const f = document.activeElement;
		const box = root.classList.contains('fx-kb') && FIELD(f) && f.closest('.fx-pd-panel, .fa-sheet-body, .fundus-ask-panel');
		if (!box) {
			return;
		}
		const b = box.getBoundingClientRect();
		const r = f.getBoundingClientRect();
		const foot = box.querySelector('.fx-pd-foot');
		const list = [...box.querySelectorAll(LISTS)].find((l) => l.getBoundingClientRect().height && l.parentElement.contains(f));
		const low = b.bottom - (foot && !list ? foot.offsetHeight : 0) - 8;
		const need = list ? list.getBoundingClientRect().bottom : r.bottom;
		if (need > low) {
			box.scrollTop += Math.max(0, Math.min(need - low, r.top - b.top - 8));   // the field itself never leaves at the top
		} else if (r.top < b.top + 8) {
			box.scrollTop -= b.top + 8 - r.top;
		}
	}
	let was = '';
	let soon = [];
	function measure() {
		const v = window.visualViewport;
		const f = typing();
		const ok = v && f && v.height > 100 && Math.abs((v.scale || 1) - 1) < 0.01;
		const top = ok ? Math.max(0, Math.round(v.offsetTop)) : 0;
		const low = ok ? Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) : 0;
		const kb = top + low > 80;
		const now = kb ? top + '/' + low : '';
		if (now === was) {
			return;
		}
		was = now;
		root.classList.toggle('fx-kb', kb);
		if (kb) {
			root.style.setProperty('--fx-seen-top', top + 'px');
			root.style.setProperty('--fx-seen-bottom', low + 'px');
			bringSoon();
		} else {
			root.style.removeProperty('--fx-seen-top');
			root.style.removeProperty('--fx-seen-bottom');
		}
	}
	/** The lists open a moment after their field got the focus, some after an answer of the server. */
	function bringSoon() {
		soon.forEach(clearTimeout);
		soon = [0, 120, 400].map((t) => setTimeout(bring, t));
	}
	if (window.visualViewport) {
		window.visualViewport.addEventListener('resize', measure);
		window.visualViewport.addEventListener('scroll', measure);
		window.addEventListener('resize', measure);
		document.addEventListener('focusin', () => {
			measure();
			bringSoon();
		});
		// from one field to the next the focus is nowhere for a moment: looked at afterwards
		document.addEventListener('focusout', () => setTimeout(measure, 60));
	}
	window.FundusSeen = { typing };
}());
