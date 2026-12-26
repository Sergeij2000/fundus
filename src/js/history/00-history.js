//@@ history.js – whole of js/history.js
/**
 * Fundus – search history under the search field (used by the app and by the web page alike).
 *
 * Earlier search terms, newest first, kept on the server in the user's Nextcloud settings, so
 * they are the same on every device. Only the term is kept: picking one leaves the filters as
 * they are. The list opens when the search field is tapped or typed in, and shows the terms that
 * contain what has been typed. A term is remembered when the search is confirmed (Enter, a hit
 * opened, a term picked) or when it has stood for 3 s with results – not every half-typed word.
 */
(function () {
	'use strict';

	const SHOW = 10;
	const IDLE_MS = 3000;

	/**
	 * Opens the list below a field when it is tapped or clicked – the one rule for every such list
	 * (search history, folder field, and any later one): use this, never "pointerdown → show".
	 * iPhone/iPad: something appearing under the finger while it taps (even a moment later, by a
	 * timer) makes iOS drop the tap – the field then gets no cursor and takes no typing. So on
	 * touch the list opens only once the field has the focus. Mouse: at once, also to open it again
	 * in a field that already has the focus.
	 */
	window.FundusOpenOnTap = function (input, show) {
		let tapped = false;
		let tapTimer = null;
		input.addEventListener('pointerdown', (e) => {
			if (e.pointerType === 'mouse' || document.activeElement === input) {
				setTimeout(show, 0);
				return;
			}
			tapped = true;
			clearTimeout(tapTimer);
			tapTimer = setTimeout(() => {
				tapped = false;
			}, 1500);
		});
		input.addEventListener('focus', () => {
			if (tapped) {
				tapped = false;
				show();
			}
		});
	};

	/**
	 * @param {object} o
	 *   input     the search field
	 *   mount     element (position: relative) the list is put into, below the field
	 *   request   (method, path, data) => Promise<{items}>  – talks to /api/history
	 *   pick      (q) => void   put the term into the search and search
	 *   hasHits   () => bool    the current search found something
	 *   tr        (text) => translated text
	 *   cacheKey  localStorage key (the list shows at once, before the server answers)
	 *   noClear   true: no "Clear history" row (the find field in the viewer)
	 *   allUntilTyped true: on opening all words show, also when the field holds one (the find
	 *             field starts with the last word, selected); typing narrows them
	 *   refetchMs how old the list may be when it opens (default 60 s; 0 = read it each time)
	 *   keepFocus true: the field keeps the cursor while a term is picked (the viewer's find field, the
	 *             Nextcloud page); otherwise the click on a term is an ordinary click (the app's search field)
	 *   arrowOpens false: ↓ does not open a closed list (the viewer's find field, 1.2.3.33: the cursor
	 *             is put there when a document opens – ↓ belongs to the document or the list then);
	 *             a click into the field or typing opens it
	 */
	window.FundusHistory = function (o) {
		let items = [];
		let open = false;
		let active = -1;
		let idle = null;
		let confirmTimer = null;
		let fetched = 0;
		let typed = false;   // typed since the list opened (allUntilTyped)

		try {
			items = JSON.parse(localStorage.getItem(o.cacheKey) || '[]') || [];
		} catch (e) {
			items = [];
		}

		const box = document.createElement('div');
		box.className = 'fx-hist';
		box.hidden = true;
		box.setAttribute('role', 'listbox');
		o.mount.appendChild(box);
		// Tapping the list must not take the focus from the field (it would close the list first) – except a
		// term picked: that click is left as an ordinary click (1.2.6.14, Jo: after picking a term with the mouse
		// in the Safari web app, cmd+Q did not quit until he clicked into the field; Enter, which takes no
		// blocked mousedown, was fine). Fields that keep the cursor (keepFocus) stay as they were.
		// The rule behind it, for every place: src/js/ask/04-focus.js (1.3.4.1).
		let pressing = false;   // a term held down: the field's blur must not close the list under the mouse
		box.addEventListener('mousedown', (e) => {
			if (o.keepFocus || !(e.target instanceof Element && e.target.closest('.fx-hist-q'))) {
				e.preventDefault();
			}
		});
		box.addEventListener('pointerdown', (e) => {
			pressing = !o.keepFocus && !!(e.target instanceof Element && e.target.closest('.fx-hist-q'));
		});
		const letGo = () => setTimeout(() => {
			pressing = false;
		}, 400);   // the click comes after pointerup
		document.addEventListener('pointerup', letGo, true);
		document.addEventListener('pointercancel', letGo, true);

		function keep(list) {
			if (!Array.isArray(list)) {
				return;
			}
			items = list;
			try {
				localStorage.setItem(o.cacheKey, JSON.stringify(items));
			} catch (e) {
				// private mode: only from the server
			}
			if (open) {
				render();
			}
		}

		function call(method, path, data) {
			return o.request(method, path, data).then((r) => keep(r && r.items)).catch(() => {});
		}

		function visible() {
			const now = o.input.value.trim().toLowerCase();
			const sub = o.allUntilTyped && !typed ? '' : now;
			return items.filter((x) => {
				const q = x.q.toLowerCase();
				return q !== now && (sub === '' || q.includes(sub));
			}).slice(0, SHOW);
		}

		function render() {
			const list = visible();
			box.textContent = '';
			active = Math.min(active, list.length - 1);
			if (!list.length) {
				box.hidden = true;
				mark();
				return;
			}
			list.forEach((x, i) => {
				const row = document.createElement('div');
				row.className = 'fx-hist-row' + (i === active ? ' fx-hist-on' : '');
				row.setAttribute('role', 'option');
				const q = document.createElement('button');
				q.type = 'button';
				q.className = 'fx-hist-q';
				q.textContent = x.q;
				q.addEventListener('click', () => choose(x.q));
				const del = document.createElement('button');
				del.type = 'button';
				del.className = 'fx-hist-del';
				del.textContent = '×';
				del.title = o.tr('Remove from history');
				del.setAttribute('aria-label', o.tr('Remove from history') + ': ' + x.q);
				del.addEventListener('click', () => {
					items = items.filter((y) => y.q !== x.q);
					render();
					call('POST', '/api/history/remove', { q: x.q });
				});
				row.append(q, del);
				box.appendChild(row);
			});
			const clear = document.createElement('button');
			clear.type = 'button';
			clear.className = 'fx-hist-clear';
			clear.textContent = o.tr('Clear history');
			clear.addEventListener('click', () => {
				// Two taps: the whole list is gone otherwise by one slip of the finger.
				if (!clear.classList.contains('fx-hist-sure')) {
					clear.classList.add('fx-hist-sure');
					clear.textContent = o.tr('Really clear the whole history?');
					clearTimeout(confirmTimer);
					confirmTimer = setTimeout(() => render(), 4000);
					return;
				}
				items = [];
				close();
				call('POST', '/api/history/remove', { all: '1' });
			});
			if (!o.noClear) {
				box.appendChild(clear);
			}
			box.hidden = false;
			mark();
		}

		function show() {
			if (Date.now() - fetched > (o.refetchMs !== undefined ? o.refetchMs : 60000)) {
				fetched = Date.now();
				call('GET', '/api/history');   // another device may have added to it
			}
			open = true;
			active = -1;
			render();
		}
		function showAll() {
			typed = false;
			show();
		}

		function close() {
			open = false;
			active = -1;
			box.hidden = true;
			mark();
		}

		// while a list shows, the page lifts the search head above the list's round buttons (↑ ↓) and hides them
		// (1.2.6.36, Jo: they covered the list's × buttons) – one mark for all lists of the page
		function mark() {
			const on = !box.hidden;
			box.classList.toggle('fx-hist-shown', on);
			document.body.classList.toggle('fx-hist-on', !!document.querySelector('.fx-hist-shown'));
		}

		function choose(q) {
			pressing = false;
			close();
			o.input.value = q;
			o.pick(q);
			remember(q);
		}

		function remember(q) {
			clearTimeout(idle);
			q = (q || '').trim();
			if (q.length < 2) {
				return;
			}
			// shown at once; the server's answer replaces it
			items = [{ q, t: Math.floor(Date.now() / 1000) }].concat(items.filter((x) => x.q.toLowerCase() !== q.toLowerCase()));
			call('POST', '/api/history', { q });
		}

		// Opens by tapping / clicking into the field or typing – not when the page puts the
		// cursor there by itself.
		window.FundusOpenOnTap(o.input, showAll);
		o.input.addEventListener('input', () => {
			typed = true;
			// "?" alone shows the search-input table instead (1.2.6.36, Jo: the list stayed open under it and was
			// left behind when the table closed); a field emptied without the cursor opens nothing
			if (o.input.value.trim() === '?' || document.activeElement !== o.input) {
				close();
				return;
			}
			show();
			clearTimeout(idle);
			const q = o.input.value.trim();
			idle = setTimeout(() => {
				if (o.input.value.trim() === q && o.hasHits()) {
					remember(q);
				}
			}, IDLE_MS);
		});
		o.input.addEventListener('blur', () => setTimeout(() => {
			if (document.activeElement !== o.input && !pressing) {
				close();
			}
		}, 150));
		// a tap beside the list closes it and leaves the field – no keyboard, nothing picked (1.2.6.35, Jo: on
		// the iPhone the list of an empty field was only left by picking a search); the tap itself is not
		// passed on (an entry of the list behind)
		let swallow = 0;
		document.addEventListener('pointerdown', (e) => {
			if (open && !box.hidden && e.target !== o.input && !box.contains(e.target)   // shown, not merely open
				&& !(o.mount.contains(e.target) && e.target.closest('button'))) {   // the field's own × works at the first click (1.3.3.11)
				close();
				if (document.activeElement === o.input) {
					window.FundusFocus.letGo(o.input);   // hands the keyboard on instead of dropping it (1.3.4.1)
				}
				swallow = Date.now();
			}
		}, true);
		document.addEventListener('click', (e) => {
			if (swallow && Date.now() - swallow < 700) {
				e.preventDefault();
				e.stopPropagation();
			}
			swallow = 0;
		}, true);

		fetched = Date.now();
		call('GET', '/api/history');

		return {
			remember,
			close,
			isOpen: () => open && !box.hidden,
			refresh: () => call('GET', '/api/history'),
			/** Keys in the search field; true when the list handled it (the page does nothing then). */
			key(e) {
				const n = box.hidden ? 0 : box.querySelectorAll('.fx-hist-row').length;
				if (e.key === 'ArrowDown') {
					if (!open || box.hidden) {
						if (o.arrowOpens === false) {
							return false;
						}
						showAll();
						return true;
					}
					active = Math.min(n - 1, active + 1);
					render();
					return true;
				}
				if (e.key === 'ArrowUp' && n) {
					active = Math.max(-1, active - 1);
					render();
					return true;
				}
				if (e.key === 'Enter' && n && active >= 0) {
					choose(visible()[active].q);
					return true;
				}
				if (e.key === 'Escape' && open && !box.hidden) {
					close();
					return true;
				}
				return false;
			},
		};
	};
}());
