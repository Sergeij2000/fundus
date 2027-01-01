//@@ ask.js – what is pasted into a field of one line (1.3.6.56)
/*
 * PASTED WORDS – THE ONE DOOR. A phrase copied out of a PDF comes with the line ends and the special blanks of its page ("Alpha⏎ ⏎Beta"). A field of one
 * line drops line ends without a word, so "Alpha⏎Beta" became "AlphaBeta", a word that stands on no document (Jo: "some normalising of the terms is missing").
 * Here every run of blanks and line ends becomes one blank, and signs nobody sees (soft hyphens, zero-width blanks) go. For all such fields of Fundus; a text
 * field of several lines and a password keep what was pasted. Test: tests/ui/paste.js
 */
(function () {
	'use strict';
	if (window.FundusPaste) {
		return;
	}
	const tidy = (s) => String(s).replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ');
	window.FundusPaste = tidy;
	document.addEventListener('paste', (e) => {
		const i = e.target;
		if (e.defaultPrevented || !i || i.tagName !== 'INPUT' || !['text', 'search'].includes(i.type) || i.readOnly || i.disabled || !i.closest('[class*="fundus"], [class*="fx-"]')) {
			return;
		}
		const was = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
		const text = tidy(was).trim();
		if (text === was || !text) {
			return;   // nothing to put right: the browser pastes it
		}
		e.preventDefault();
		const room = i.maxLength > 0 ? Math.max(0, i.maxLength - i.value.length + (i.selectionEnd - i.selectionStart)) : text.length;
		i.setRangeText(text.slice(0, room), i.selectionStart, i.selectionEnd, 'end');
		i.dispatchEvent(new Event('input', { bubbles: true }));
	});
}());
