//@@ ask.js – "Saved" is green, everywhere (1.3.2.4)
/*
 * Jo: all messages that something was saved are green. One place for all of them: whatever text a page puts into a
 * message is looked at here – so a new message is green by itself, and an error or "Saving …" after it is not.
 *   FundusSaid.tr    the words of the app and the Fundus page (they have their own; the settings pages use Nextcloud's)
 *   FundusSaid(el)   el: a box whose messages are watched (a settings page) or one message (a toast)
 */
(function () {
	'use strict';
	if (window.FundusSaid) {
		return;
	}
	const tr = (s) => (window.FundusSaid.tr ? window.FundusSaid.tr(s) : window.t ? window.t('fundus', s) : s);
	// what such a message begins with, up to its first place for a name or number
	const KEYS = ['Saved as “{name}”', 'Saved as default – “Reset” brings it back', 'Saved: {name}', 'Exclusions saved: {checked} entries checked, {n} removed.',
		'Password saved. The private area is on – and unlocked on this device for now.'];
	const good = (text) => {
		const s = text.trim().replace(/^✓\s*/, '');
		const word = tr('Saved');
		return (s.startsWith(word) && /^(\s*[.–:]|$)/.test(s.slice(word.length)))
			|| KEYS.some((k) => s.startsWith(tr(k).split('{')[0]));
	};
	const look = (n) => {
		const e = n.nodeType === 1 ? n : n.parentElement;
		if (e && !e.children.length && !e.matches('button, option, a, label, h2, h3, h4, input, textarea')) {
			e.classList.toggle('fundus-saved', !!e.textContent && good(e.textContent));
		}
	};
	window.FundusSaid = function (el) {
		if (!el) {
			return;
		}
		new MutationObserver((list) => {
			new Set(list.map((m) => m.target)).forEach(look);
			// a message drawn anew together with its row
			list.forEach((m) => m.addedNodes.forEach((n) => {
				if (n.nodeType === 1) {
					look(n);
					n.querySelectorAll('span, p, div').forEach(look);
				}
			}));
		}).observe(el, { childList: true, subtree: true, characterData: true });
	};
	const greet = () => ['fundus-admin', 'fa-toast', 'fundus-toast'].forEach((id) => window.FundusSaid(document.getElementById(id)));
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', greet);
	} else {
		greet();
	}
})();
