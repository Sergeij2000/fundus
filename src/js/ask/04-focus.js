//@@ ask.js – who holds the keyboard: one door (FundusFocus)
/**
 * THE PAGE ALWAYS HOLDS THE KEYBOARD (1.3.4.1, Jo: "only one door").
 *
 * WHAT WENT WRONG. In the Safari web app on the Mac cmd+Q (and the other menu keys) only work while something in the page
 * holds the keyboard. Twice Fundus dropped it, and cmd+Q was dead until Jo clicked into the search field:
 *  - 1.2.6.14: a term picked with the mouse from the list of earlier searches. The list kept the click from being an
 *    ordinary one, then the field let go with blur() – nothing held the keyboard. Solved there only, for that one list.
 *  - 1.3.4.1: gear → settings in Nextcloud → Nextcloud's menu → Fundus. The click gave the keyboard to the page INSIDE the
 *    viewer (an iframe), and toFundus() closed the viewer: the iframe was removed while it held the keyboard. Measured in
 *    Chrome and WebKit alike: afterwards document.hasFocus() is false although the window is in front; a click into a field
 *    makes it true again. That is the state to look for (tests/ui/focus_held.js), cmd+Q itself cannot be tested here.
 *
 * THE RULE. Whatever holds the keyboard hands it on before it lets go or goes away – to the resting place, an invisible
 * element of the page. Nothing in Fundus calls blur() or empties a box with a page in it by itself; tools/code_check.js
 * reports it (kind "focus").
 *   FundusFocus.letGo(field)   instead of field.blur()
 *   FundusFocus.leave(box)     before a box is hidden, emptied or removed
 *   FundusFocus.back(el)       after a dialog: to what had the keyboard before, or to the resting place
 *   FundusFocus.rest()         nothing in particular should hold it
 * And a net below for what goes away without saying so (a menu redrawn, a dialog hidden, a button switched off): what holds
 * the keyboard is watched – only that element and what it stands in, no timer – and lost, the resting place takes over.
 *
 * NOT on iPhone and iPad (touch): there letGo() is blur() as before. There is no cmd+Q problem known, and the field, the
 * screen keyboard and iPadOS moving the page are a balance found with difficulty (1.3.3.8, 1.3.3.9 in 11-text-pdf.js).
 * NOT TAKEN: window.focus() – it could bring a window to the front that the user has put behind another one.
 * NOT TAKEN: the page's <body> as resting place – "nothing focused" and "body focused" look the same to every check.
 * Never stolen: a page that does not have the keyboard itself (typing goes on in the page around it, or in another
 * window) only notes that it owes a resting place, and takes it when the keyboard comes back to it.
 */
(function () {
	'use strict';
	if (window.FundusFocus) {
		return;
	}
	const touch = navigator.maxTouchPoints > 1;
	let sink = null;
	let holder = null;   // what holds the keyboard now (an iframe: the page in it)
	let owed = false;    // lost while the keyboard was elsewhere
	let checking = 0;

	function place() {
		if (!sink || !sink.isConnected) {
			sink = document.createElement('div');
			sink.id = 'fundus-keys';
			sink.tabIndex = -1;   // not reached with Tab
			sink.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;outline:none;pointer-events:none';
			document.body.insertBefore(sink, document.body.firstChild);
		}
		return sink;
	}
	/** Has this page (or a page inside it) the keyboard? In a frame of Nextcloud's page the bar around it may have it. */
	function mine() {
		if (document.hasFocus()) {
			return true;
		}
		try {
			// a removed iframe leaves hasFocus() false (see above): then it is asked who had it, one level up
			return !!holder && holder.tagName === 'IFRAME'
				&& (window.parent === window || window.parent.document.activeElement === window.frameElement);
		} catch (e) {
			return false;   // inside a page of another server
		}
	}
	function rest() {
		if (touch) {
			return;
		}
		if (!mine()) {
			owed = true;
			return;
		}
		owed = false;
		place().focus({ preventScroll: true });
	}
	const nobody = () => !document.activeElement || document.activeElement === document.body;
	const usable = (el) => !!el && el !== document.body && el.isConnected && !el.disabled && el.getClientRects().length > 0;

	const net = new MutationObserver(() => {
		if (!holder || holder.isConnected === false) {
			lost();
		} else if (!checking) {
			checking = requestAnimationFrame(() => {   // hidden? asked once per picture: it costs a layout
				checking = 0;
				if (holder && !usable(holder)) {
					lost();
				}
			});
		}
	});
	/** The holder is gone. Someone may have taken over already (a list redrawn puts the cursor back itself). */
	function lost() {
		if (holder && (nobody() || document.activeElement === holder)) {
			rest();
		}
		keep(null);
	}
	function keep(el) {
		net.disconnect();
		holder = el && el !== document.body && el !== sink ? el : null;
		for (let x = holder; x && x !== document.documentElement; x = x.parentElement) {
			net.observe(x, { childList: x !== holder, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'disabled'] });
		}
	}

	if (!touch) {
		document.addEventListener('focusin', (e) => keep(e.target), true);
		document.addEventListener('focusout', () => queueMicrotask(() => {
			if (holder && !holder.isConnected) {
				lost();
			} else if (nobody() && usable(holder)) {
				keep(null);   // the reader clicked on empty ground: an ordinary click, the browser keeps the keyboard itself
			}
		}), true);
		// a page inside takes the keyboard: no focusin for it here, the window loses it
		window.addEventListener('blur', () => setTimeout(() => {
			if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
				keep(document.activeElement);
			}
		}, 0));
		window.addEventListener('focus', () => {
			if (owed && nobody()) {
				rest();
			}
			owed = false;
		});
	}

	window.FundusFocus = {
		rest,
		letGo(el) {
			const had = !!el && document.activeElement === el;
			if (el) {
				el.blur();   // focus: the door itself
			}
			if (had) {
				rest();
			}
		},
		leave(box) {
			const a = document.activeElement;
			if (!touch && box && a && a !== document.body && box.contains(a)) {
				keep(a);   // an iframe not noted yet counts as the one that had it
				rest();     // BEFORE it goes: from an iframe already removed the keyboard cannot be taken over cleanly
			}
		},
		back(el) {
			if (usable(el)) {
				el.focus({ preventScroll: true });
			} else {
				rest();
			}
		},
	};
})();
