//@@ swipe.js – whole of js/swipe.js
/**
 * Fundus – drag a list row to the left to delete it, with a finger or the mouse. Used by the app
 * (js/app.js), which the Fundus page in Nextcloud shows too.
 *
 * Dragged far enough, the row stays pushed aside and shows a red bin. Only a tap on the bin asks
 * – in a small popup next to it – and only "Delete" there deletes (opts.onDelete(): a promise,
 * true = gone, the row folds away). A tap anywhere else pushes the row back. A drag is never a
 * click (the row does not open). Up and down stays scrolling.
 *
 * opts: { label, ask, cancel, onDelete, right }
 * right (1.1.2.26, a mail: into the spam folder): { label, ask, onAction } – the row can also be
 * dragged to the right; then an orange button with a shield shows on the left, asking the same way.
 */
(function () {
	'use strict';

	const START = 10;     // pixels a finger moves before it counts as a drag
	const START_MOUSE = 20;   // … and the mouse with its button held: a click with a little slip is no drag
	/*
	 * THE DEAD ZONE of sideways scrolling (1.3.3.22, Jo: the cards moved at the slightest sideways touch of his Magic Mouse).
	 * The Magic Mouse speeds sideways strokes up a lot: a slip of a few millimetres arrives as 40 and more pixels, some
	 * of them in a single step. So distance alone is not enough – it takes both: this many pixels in one direction AND
	 * some steps in a row. Until then nothing moves at all; after it the card starts from its place, without a jump.
	 * A stroke that began as scrolling up or down never moves a card, whatever sideways comes in later (gesture.vertical).
	 * One zone for everything that follows a sideways stroke: the cards, the view swiped back, pictures turned.
	 * Test: tests/ui/swipe_deadzone.js.
	 */
	const DEAD = window.FundusDead = 60;
	const DEAD_STEPS = 4;
	const OPEN = 76;      // width of the bin area
	const SNAP = 40;      // dragged at least this far: the row stays open

	let openRow = null;   // the row pushed aside just now ({ close })
	let pop = null;       // the popup asking "Delete?"
	let dragging = null;  // the row being dragged just now: its settle()

	// The drag ends wherever the pointer is let go, and when the window loses the focus
	window.addEventListener('pointerup', () => setTimeout(() => dragging && dragging(), 0), true);
	window.addEventListener('blur', () => dragging && dragging());

	const SHIELD = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2l8 3v6c0 5.2-3.4 9.6-8 11-4.6-1.4-8-5.8-8-11V5l8-3zM9.17 7.76L12 10.59l2.83-2.83 1.41 1.41L13.41 12l2.83 2.83-1.41 1.41L12 13.41l-2.83 2.83-1.41-1.41L10.59 12 7.76 9.17z"/></svg>';
	const BOX = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.3l2.8 2.8L16.2 9.5"/></svg>';
	const BIN = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z"/></svg>';

	function closePop() {
		if (pop) {
			pop.remove();
			pop = null;
		}
	}

	// A tap outside the open row and the popup pushes the row back
	document.addEventListener('pointerdown', (e) => {
		if (pop && pop.contains(e.target)) {
			return;
		}
		if (openRow && !openRow.li.contains(e.target)) {
			closePop();
			openRow.close();
		}
	}, true);
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && (pop || openRow)) {
			closePop();
			if (openRow) {
				openRow.close();
			}
		}
	}, true);
	window.addEventListener('scroll', () => closePop(), true);

	const picking = () => document.body.classList.contains('fa-picking');
	window.FundusSwipe = function (li, row, opts) {
		li.classList.add('fx-swipe');
		row.draggable = false;
		row.addEventListener('dragstart', (e) => e.preventDefault());   // no link/picture drag with the mouse
		const bin = document.createElement('button');
		bin.type = 'button';
		bin.className = 'fx-swipe-bin';
		bin.title = opts.label;
		bin.setAttribute('aria-label', opts.label);
		bin.tabIndex = -1;
		bin.innerHTML = BIN;
		const L = typeof opts.onDelete === 'function';   // a swipe to the left (delete) – a mail may have only the right one
		if (L) {
			li.insertBefore(bin, row);
		}
		// the button on the left for a swipe to the right (only with opts.right)
		const R = opts.right || null;
		let left = null;
		if (R) {
			left = document.createElement('button');
			left.type = 'button';
			left.className = 'fx-swipe-bin fx-swipe-spam';
			left.title = R.label;
			left.setAttribute('aria-label', R.label);
			left.tabIndex = -1;
			left.innerHTML = SHIELD;
			li.insertBefore(left, row);
		}
		const MAX = R ? OPEN : 0;   // how far to the right the row may go

		let id = null;
		let x0 = 0;
		let y0 = 0;
		let base = 0;      // 0 closed, -OPEN open
		let dx = 0;
		let swiping = false;
		let sideways = false;
		const me = { li, close: () => move(0, true) };
		/*
		 * fx-swipe-held: this row takes no swipe and no action for now – an unread mail being read in "Not
		 * read" (1.2.4.46, Jo). Every way in: finger, mouse, two fingers on a trackpad (1.2.4.47: missed in
		 * 1.2.4.46), and a button or question already open.
		 */
		const held = () => li.classList.contains('fx-swipe-held') || picking();   // selecting (1.3.5.13): a drag there chooses cards

		// a springy settle (1.1.2.85, Jo: stronger bounce for the actions) – calmer with reduced motion
		const SPRING = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
			? 'transform .2s ease' : 'transform .45s cubic-bezier(.28, 1.7, .48, 1)';
		let from = 0;      // where the row was when the gesture began
		// Only the button of the side the row moves to shows (1.1.2.86, Jo: on the iPhone both shone
		// through while the row moved); it stays until the row has sprung back.
		let settleT = null;
		function side(x) {
			if (from !== 0) {
				x = from;   // a row pulled back from one side keeps that side's button (also past the middle)
			}
			if (x < 0) {
				li.dataset.dir = 'l';
			} else if (x > 0) {
				li.dataset.dir = 'r';
			}
		}
		// the row's position, at most once per frame (1.1.2.86: Safari on the Mac stuttered)
		let frameX = null;
		function paint(x) {
			side(x);
			if (frameX === null) {
				requestAnimationFrame(() => {
					if (frameX !== null) {
						row.style.transform = 'translateX(' + frameX + 'px)';
						frameX = null;
					}
				});
			}
			frameX = x;
		}
		function move(x, anim) {
			frameX = null;
			const prev = base;
			clearTimeout(settleT);
			if (x === 0 && prev !== 0 && anim) {
				li.classList.add('fx-swipe-settle');
				settleT = setTimeout(() => li.classList.remove('fx-swipe-settle'), 520);
			} else {
				li.classList.remove('fx-swipe-settle');
			}
			side(x);
			row.style.transition = anim ? SPRING : '';
			row.style.transform = x ? 'translateX(' + x + 'px)' : '';
			base = x;
			li.classList.toggle('fx-swipe-open', x !== 0);
			li.classList.toggle('fx-swipe-open-r', x > 0);
			bin.tabIndex = x < 0 ? 0 : -1;
			if (left) {
				left.tabIndex = x > 0 ? 0 : -1;
			}
			if (x === 0 && openRow === me) {
				openRow = null;
			}
			if (x !== 0) {
				if (openRow && openRow !== me) {
					openRow.close();
				}
				openRow = me;
			}
		}

		/** Beyond the bin the row goes on only reluctantly (like a rubber band) – and springs back. */
		function stretch(x) {
			// One gesture, one action (1.1.2.85, Jo): an open row dragged back stops in the middle –
			// a little give past it, but never on into the other side's action
			if (from < 0 && x > 0) {
				return Math.min(x * 0.12, 14);
			}
			if (from > 0 && x < 0) {
				return Math.max(x * 0.12, -14);
			}
			if (x > 0) {
				x = Math.min(x, MAX + 220);
				return x <= MAX ? x : MAX + (x - MAX) * 0.35;
			}
			if (!L) {
				return 0;
			}
			return x >= -OPEN ? x : -OPEN - (Math.min(-x - OPEN, 220)) * 0.35;
		}
		/** Where the row comes to rest after a drag to x. */
		function rest(x) {
			return L && -x >= SNAP ? -OPEN : (R && x >= SNAP ? OPEN : 0);
		}

		row.addEventListener('pointerdown', (e) => {
			if (id !== null || (e.pointerType === 'mouse' && e.button !== 0) || li.classList.contains('fx-swipe-busy') || held()) {
				return;
			}
			id = e.pointerId;
			x0 = e.clientX;
			y0 = e.clientY;
			sideways = false;
			dx = base;
			from = base;
			swiping = false;
		});

		row.addEventListener('pointermove', (e) => {
			if (e.pointerId !== id) {
				return;
			}
			const mx = e.clientX - x0;
			const my = e.clientY - y0;
			if (!swiping) {
				const start = e.pointerType === 'mouse' ? START_MOUSE : START;
				if (Math.abs(my) > start && Math.abs(my) >= Math.abs(mx)) {
					id = null;   // up or down: scrolling, not a swipe
					return;
				}
				if (Math.abs(mx) <= start || Math.abs(mx) <= Math.abs(my)) {
					return;
				}
				if ((base === 0 && mx > 0 && !R) || (base === 0 && mx < 0 && !L)) {
					sideways = true;   // a drag the row has no action for: still no click when let go
					return;
				}
				swiping = true;
				if (e.pointerType === 'mouse') {
					x0 = e.clientX;   // from its place, without a jump
				}
				try {
					row.setPointerCapture(id);
				} catch (err) {
					// the moves still arrive while the pointer stays on the row
				}
				row.style.transition = '';
				li.classList.add('fx-swiping');
				closePop();
				dragging = settle;
			}
			e.preventDefault();
			dx = stretch(base + e.clientX - x0);
			paint(dx);
		});

		const end = (e) => {
			if (e.pointerId !== id) {
				return;
			}
			id = null;
			if (!swiping) {
				if (sideways) {
					swallowClick();
					return;
				}
				// a tap on the open row: back, instead of opening it
				if (base !== 0 && e.type === 'pointerup') {
					swallowClick();
					move(0, true);
				}
				return;
			}
			settle();
		};
		// Wherever the drag ends (also when the browser breaks it off or no "up" arrives, as on the
		// iPhone at times): the row springs to the bin or back – it never stays where it was let go.
		function settle() {
			if (!swiping) {
				return;
			}
			swiping = false;
			id = null;
			if (dragging === settle) {
				dragging = null;
			}
			li.classList.remove('fx-swiping');
			swallowClick();
			move(rest(dx), true);
		}
		row.addEventListener('pointerup', end);
		row.addEventListener('pointercancel', end);
		row.addEventListener('touchend', () => setTimeout(settle, 0), { passive: true });
		row.addEventListener('touchcancel', () => setTimeout(settle, 0), { passive: true });

		// Trackpad: two fingers to the left push the row aside (as in Mail on the Mac), to the right
		// back. The row follows. After the fingers are lifted the browser keeps sending a fading
		// "momentum" for up to a second: as soon as the movement fades the row settles (open or
		// closed) at once, and the rest of the momentum is swallowed.
		let wx = null;
		let wTimer = null;
		let peak = 0;
		let lastAbs = 0;
		let fading = 0;
		let absorbing = false;
		let absorbLast = 0;
		let absorbTimer = null;
		const gate = { sum: 0, n: 0, t: 0 };   // the dead zone: how far and how often this stroke has gone sideways
		const settleWheel = () => {
			clearTimeout(wTimer);
			if (wx === null) {
				return;
			}
			const x = wx;
			wx = null;
			li.classList.remove('fx-swiping');
			move(rest(stretch(x)), true);
		};
		row.addEventListener('wheel', (e) => {
			if (e.ctrlKey || li.classList.contains('fx-swipe-busy') || held()) {   // two fingers on a trackpad too (1.2.4.47)
				return;
			}
			// One gesture, one action (1.1.2.30, Jo): two fingers that just closed a view (back swipe)
			// and the momentum after it must not go on in the row now under the pointer – it opened
			// "Spam" or "Delete" there. The same gesture record as the back swipe and the pages.
			const g = window.FundusGesture ? window.FundusGesture(e) : null;
			if (g && g.spent && wx === null) {
				if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
					e.preventDefault();   // nor the browser's own back swipe
				}
				return;
			}
			if (absorbing) {
				// a new gesture right after (the movement grows again instead of fading): it counts at
				// once (1.1.2.86, Jo: in Safari a swipe after a swipe reacted only after a delay)
				const a = Math.abs(e.deltaX);
				if (a > 6 && a > absorbLast * 2) {
					absorbing = false;
					clearTimeout(absorbTimer);
				} else {
					absorbLast = a;
				}
			}
			if (absorbing) {
				// the momentum after the gesture: swallowed until the wheel is quiet for a moment
				if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
					e.preventDefault();
				}
				clearTimeout(absorbTimer);
				absorbTimer = setTimeout(() => {
					absorbing = false;
				}, 120);
				return;
			}
			if (wx === null && g && g.vertical) {
				return;   // scrolling up or down: the list's, all of it
			}
			if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5) {
				return;
			}
			if (wx === null) {
				if (e.deltaX < 0 && base === 0 && !R) {
					return;   // to the right on a closed row: not ours (the browser's back swipe)
				}
				if (e.deltaX > 0 && base === 0 && !L) {
					return;
				}
				const now = performance.now();
				if (now - gate.t > 160 || gate.sum * e.deltaX < 0) {   // a new stroke, or turned round
					gate.sum = 0;
					gate.n = 0;
				}
				gate.t = now;
				gate.sum += e.deltaX * (e.deltaMode === 1 ? 16 : 1);
				gate.n++;
				if (Math.abs(gate.sum) < DEAD || gate.n < DEAD_STEPS) {
					e.preventDefault();   // held back, but the browser's own back swipe does not get it either
					return;
				}
				gate.t = 0;
				wx = base;
				from = base;
				peak = 0;
				lastAbs = 0;
				fading = 0;
				row.style.transition = '';
				li.classList.add('fx-swiping');
				closePop();
				e.preventDefault();
				wTimer = setTimeout(settleWheel, 160);
				return;   // the step that left the dead zone does not move it yet: no jump
			}
			e.preventDefault();
			const d = e.deltaX * (e.deltaMode === 1 ? 16 : 1);
			const abs = Math.abs(d);
			fading = abs < lastAbs ? fading + 1 : 0;
			lastAbs = abs;
			peak = Math.max(peak, abs);
			wx = Math.max(L ? -OPEN * 2.5 : 0, Math.min(MAX * 2.5, wx - d));
			paint(stretch(wx));
			if (fading >= 3 && abs < peak * 0.5) {
				// the movement fades: the fingers are off, the browser's momentum runs out – settle now
				settleWheel();
				absorbing = true;
				absorbLast = abs;
				clearTimeout(absorbTimer);
				absorbTimer = setTimeout(() => {
					absorbing = false;
				}, 120);
				return;
			}
			clearTimeout(wTimer);
			wTimer = setTimeout(settleWheel, 160);
		}, { passive: false });

		// The click that follows a drag must not open the row
		function swallowClick() {
			const stop = (ev) => {
				ev.preventDefault();
				ev.stopImmediatePropagation();
			};
			row.addEventListener('click', stop, { capture: true, once: true });
			setTimeout(() => row.removeEventListener('click', stop, { capture: true }), 400);
		}

		bin.addEventListener('click', (e) => {
			e.stopPropagation();
			if (held()) {
				move(0, true);
				return;
			}
			if (base < 0) {
				ask(bin, opts.ask, opts.label, opts.onDelete, false);
			}
		});
		if (left) {
			left.addEventListener('click', (e) => {
				e.stopPropagation();
				if (held()) {
					move(0, true);
					return;
				}
				if (base > 0) {
					ask(left, R.ask, R.label, R.onAction, true);
				}
			});
		}
		/** The small popup next to the button; "yes" runs act() – true: the row folds away. */
		function ask(btnEl, question, label, act, onLeft) {
			closePop();
			pop = document.createElement('div');
			pop.className = 'fx-swipe-pop' + (onLeft ? ' fx-swipe-pop-spam' : '');
			pop.setAttribute('role', 'dialog');
			const q = document.createElement('p');
			q.textContent = question;
			const no = document.createElement('button');
			no.type = 'button';
			no.className = 'fx-swipe-no';
			no.textContent = opts.cancel;
			const yes = document.createElement('button');
			yes.type = 'button';
			yes.className = 'fx-swipe-yes';
			yes.textContent = label;
			const btns = document.createElement('div');
			btns.className = 'fx-swipe-popbtns';
			btns.append(no, yes);
			pop.append(q, btns);
			document.body.appendChild(pop);
			// next to the button (left of the bin, right of the left button), vertically centred, inside the window
			const r = btnEl.getBoundingClientRect();
			const pw = pop.offsetWidth;
			const ph = pop.offsetHeight;
			const px = Math.max(8, Math.min(onLeft ? r.right + 8 : r.left - pw - 8, window.innerWidth - pw - 8));
			const top = Math.max(8, Math.min(r.top + r.height / 2 - ph / 2, window.innerHeight - ph - 8));
			pop.style.left = px + 'px';
			pop.style.top = top + 'px';
			no.addEventListener('click', () => {
				closePop();
				move(0, true);
			});
			yes.addEventListener('click', () => {
				closePop();
				if (held()) {   // locked while the question was open
					move(0, true);
					return;
				}
				li.classList.add('fx-swipe-busy');
				Promise.resolve(act()).then((gone) => {
					li.classList.remove('fx-swipe-busy');
					if (gone) {
						if (openRow === me) {
							openRow = null;
						}
						li.style.height = li.offsetHeight + 'px';
						li.classList.add('fx-swipe-gone');
						requestAnimationFrame(() => {
							li.style.height = '0px';
						});
						setTimeout(() => li.remove(), 260);
					} else {
						move(0, true);
					}
				}, () => {
					li.classList.remove('fx-swipe-busy');
					move(0, true);
				});
			});
			yes.focus();
		}
		// the same questions from the small buttons of a card on the Mac (1.2.7.12): next to the button pressed
		return {
			trash: L ? (btnEl) => ask(btnEl, opts.ask, opts.label, opts.onDelete, false) : null,
			spam: R ? (btnEl) => ask(btnEl, R.ask, R.label, R.onAction, true) : null,
			labels: { trash: opts.label, spam: R ? R.label : '' },
		};
	};

	/*
	 * A card's actions without swiping (1.2.7.12, Jo): with a mouse, small buttons at the card's right edge while
	 * the pointer is over it – select (every card, 1.3.5.16), the spam shield (mails), the bin (what may be swiped away).
	 * A right click and a long press, by finger or mouse, select too (the one long-press rule: FundusLongPress).
	 * What selecting is: THE RULES OF THE SELECTION in app/15-select.js. The swipe stays as it is.
	 *   FundusCardActs(li, row, { hold: fn | null, swipe: FundusSwipe's answer | null, tr })
	 */
	const fine = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
	/**
	 * The preview of the list behind the 360° viewer until that shows its own picture (1.3.3.8, Jo, iPhone video:
	 * the list had a picture of the .insv, the tap led to seconds of black). For the app and the page.
	 *  - at once the small one the list has loaded already, then a sharper one;
	 *  - the viewer's page lies over it "lightened": its black lets the picture through, its buttons and its
	 *    wheel stay to be seen and used;
	 *  - it goes when the viewer has drawn something (its canvas is looked at right after it drew), when its
	 *    video runs, or after 20 s; without a preview it is black as before.
	 * url(n): the address of the preview n pixels wide. Returns { frame(iframe), off() }.
	 */
	window.FundusCover360 = function (box, url) {
		const img = document.createElement('img');
		img.className = 'fx-cover360';
		img.alt = '';
		img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none;user-select:none;-webkit-user-select:none';
		let fr = null;
		let gone = false;
		const off = () => {
			if (gone) {
				return;
			}
			gone = true;
			if (fr) {
				fr.style.mixBlendMode = '';
				fr.style.position = '';
				fr.style.zIndex = '';
			}
			img.remove();
			box.style.isolation = '';
		};
		let none = false;
		img.addEventListener('error', () => {
			if (fr) {
				off();
				return;
			}
			none = true;   // no preview: it stays unseen until the page comes, the ground is black with it (CSS)
			img.style.visibility = 'hidden';
		}, { once: true });
		img.addEventListener('load', () => {
			const big = new Image();
			big.addEventListener('load', () => {
				if (!gone) {
					img.src = big.src;
				}
			}, { once: true });
			big.src = url(1024);
		}, { once: true });
		img.src = url(240);
		box.style.isolation = 'isolate';   // blended with the picture only, not with what lies under the box
		box.appendChild(img);

		/** Has the viewer drawn a picture? Its largest canvas, made tiny: anything but black. */
		const mini = document.createElement('canvas');
		mini.width = mini.height = 12;
		const pen = mini.getContext('2d', { willReadFrequently: true });
		const drawn = (doc) => {
			if ([...doc.querySelectorAll('video')].some((v) => v.currentTime > 0)) {
				return true;
			}
			const c = [...doc.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
			if (!c || !c.width || !c.height || !pen) {
				return false;
			}
			pen.clearRect(0, 0, 12, 12);
			pen.drawImage(c, 0, 0, 12, 12);
			const d = pen.getImageData(0, 0, 12, 12).data;
			let n = 0;
			for (let i = 0; i < d.length; i += 4) {
				n += d[i + 3] > 0 && Math.max(d[i], d[i + 1], d[i + 2]) > 16 ? 1 : 0;
			}
			return n > 7;
		};
		return {
			off,
			frame(f) {
				if (none) {
					off();
				}
				if (gone) {
					return;
				}
				fr = f;
				f.style.position = 'relative';
				f.style.zIndex = '1';
				f.style.mixBlendMode = 'lighten';
				const end = Date.now() + 20000;
				const look = () => {
					if (gone) {
						return;
					}
					if (!f.isConnected || Date.now() > end) {
						off();
						return;
					}
					let win = null;
					try {
						win = f.contentWindow;
						if (!win.document) {
							throw new Error('closed');
						}
					} catch (e) {
						off();   // not to be looked into: rather black than two pictures over each other
						return;
					}
					// asked for between two frames, so it comes after the viewer's own drawing – later the
					// browser has taken the picture out of the canvas
					win.requestAnimationFrame(() => {
						try {
							if (drawn(win.document)) {
								off();
							}
						} catch (e) {
							off();
						}
					});
					setTimeout(look, 90);
				};
				if (f.isConnected) {
					look();
				} else {
					setTimeout(look, 0);
				}
			},
		};
	};
	/*
	 * Videos in the list that have no still yet (1.2.7.104, Jo: the previews showed up only after leaving the window and
	 * coming back): their badge is noted, and whenever the status tells that more stills are done, those in sight are
	 * asked for again – the picture then takes the badge's place. For the app and the page.
	 */
	const STILL_MAX = 24;   // asked for at once, at most
	const stillWait = new Map();   // badge → { url, cls, gen, busy }
	let stillDone;       // the count the status told last
	let stillGen = 0;    // goes up whenever more are done: each waiting one in sight is then asked for once
	let stillSoon = 0;
	const stillLook = () => {
		stillSoon = 0;
		let n = 0;
		stillWait.forEach((w, badge) => {
			if (!badge.isConnected) {
				stillWait.delete(badge);   // its card is gone
				return;
			}
			const q = badge.getBoundingClientRect();
			if (n >= STILL_MAX || w.busy || w.gen === stillGen || !q.width || q.bottom < -200 || q.top > window.innerHeight + 200) {
				return;
			}
			n++;
			w.busy = true;
			w.gen = stillGen;
			const img = new Image();
			img.className = w.cls;
			img.alt = '';
			img.addEventListener('load', () => {
				stillWait.delete(badge);
				if (badge.isConnected) {
					badge.replaceWith(img);
				}
			}, { once: true });
			img.addEventListener('error', () => {
				w.busy = false;   // not made yet: again when more are done
			}, { once: true });
			img.src = w.url;
		});
	};
	window.FundusStills = {
		wait(badge, url, cls) {
			stillWait.set(badge, { url, cls, gen: stillGen, busy: false });
		},
		/** s: the status' stills {done, …}, null when none are being made (any more) */
		look(s) {
			const done = s ? s.done : null;
			if (stillDone !== undefined && done !== stillDone) {
				stillGen++;
				stillLook();
			}
			stillDone = done;
		},
	};
	/*
	 * The preview of a photo or video that did not come (1.3.0.2, Jo: after a restart .insv showed "VID", two of them
	 * came with the next one). As the app starts its sign-in is renewed; a picture asked for in that moment is refused –
	 * clips and covers ask again since 1.2.3.20, these did not. Now the badge stands in and the picture takes its
	 * place when a later try brings it. A plain "there is none" (404) ends it at once, except for Insta360 files
	 * (patient): their picture is made by the 360° viewer's service on demand and may only come a little later.
	 * For the app and the page. urls: asked in this order, the first picture counts.
	 */
	const AGAIN = [300, 1500, 4000, 10000];
	const AGAIN_PATIENT = AGAIN.concat([30000, 60000]);
	window.FundusPreviewAgain = function (badge, urls, cls, patient) {
		const waits = patient ? AGAIN_PATIENT : AGAIN;
		let n = 0;
		const next = () => {
			if (n < waits.length) {
				setTimeout(go, waits[n++]);
			}
		};
		const go = async () => {
			if (!badge.isConnected) {
				return;   // its card is gone, or a picture is there already
			}
			let none = 0;
			for (const url of urls) {
				let r = null;
				const ask = async () => {
					r = await fetch(url, { credentials: 'same-origin', cache: 'reload' });
				};
				// in its turn, like the cards' pictures themselves (1.3.3.21, js/collect.js FundusPics)
				await (window.FundusPics ? window.FundusPics.turn(ask) : ask().catch(() => {}));
				if (!r) {
					continue;   // no connection just now
				}
				if (r.ok && /^image\//.test(r.headers.get('Content-Type') || '')) {
					const img = new Image();
					img.className = cls;
					img.alt = '';
					img.addEventListener('load', () => {
						if (badge.isConnected) {
							badge.replaceWith(img);
						}
					}, { once: true });
					img.addEventListener('error', next, { once: true });
					img.src = url;
					return;
				}
				none += r.status === 404 ? 1 : 0;
			}
			if (none < urls.length || patient) {
				next();
			}
		};
		next();
	};
	// those out of sight meanwhile: when they are scrolled into view
	document.addEventListener('scroll', () => {
		if (stillWait.size && !stillSoon) {
			stillSoon = setTimeout(stillLook, 200);
		}
	}, { capture: true, passive: true });

	/**
	 * The page is left while entries just deleted still wait for the server (1.2.7.101, Jo: no browser dialogs): until
	 * then the browser asked "Leave site?". Now what is left is handed to the browser, which sends it on although the
	 * page is gone (fetch, keepalive) – the one just under way once more, its answer may never come. Deleting twice does
	 * no harm. Only a browser that cannot do that still asks, else the deletion would be lost.
	 * q: { list, now, busy }; request(h) → [url, options]
	 */
	window.FundusLeave = function (q, request) {
		if (!window.Request || !('keepalive' in window.Request.prototype)) {
			window.addEventListener('beforeunload', (e) => {
				if (q.busy || q.list.length) {
					e.preventDefault();
					e.returnValue = '';
				}
			});
			return;
		}
		window.addEventListener('pagehide', () => {
			(q.now ? [q.now] : []).concat(q.list.splice(0)).forEach((h) => {
				try {
					const [url, o] = request(h);
					fetch(url, Object.assign({ credentials: 'same-origin', cache: 'no-store', keepalive: true }, o)).catch(() => {});
				} catch (e) {
					// the others still go
				}
			});
		});
	};

	/*
	 * The button pill sits in the card's right corner and makes room only where a button floating over the list
	 * really is in its way (1.2.7.92, Jo: since 1.2.7.88 it stood far from the edge on every card): the paging
	 * arrows and the "+". Worked out for the card under the pointer, again while the list scrolls below it.
	 */
	const ACTS_GAP = 8;   // from the card's edge, and between the pill and a button
	let actsLi = null;
	let actsRaf = 0;
	const actsPlace = () => {
		actsRaf = 0;
		const box = actsLi && actsLi.isConnected ? actsLi.querySelector(':scope > .fx-acts') : null;
		const b = box ? box.getBoundingClientRect() : null;
		if (!b || !b.width) {
			return;
		}
		const right = actsLi.getBoundingClientRect().right;
		let edge = right - ACTS_GAP;
		document.querySelectorAll('#fa-listtop, #fa-listdown, .fa-fab').forEach((x) => {
			const q = x.getBoundingClientRect();
			if (q.width && getComputedStyle(x).visibility !== 'hidden' && q.top < b.bottom + 2 && q.bottom > b.top - 2
				&& q.left < right - ACTS_GAP && q.right > right - ACTS_GAP - b.width) {
				edge = Math.min(edge, q.left - ACTS_GAP);
			}
		});
		box.style.right = Math.round(right - edge) + 'px';
	};
	const actsFor = (li) => {
		actsLi = li;
		actsPlace();
	};
	document.addEventListener('scroll', () => {
		if (actsLi && !actsRaf) {
			actsRaf = requestAnimationFrame(actsPlace);
		}
	}, { capture: true, passive: true });

	window.FundusCardActs = function (li, row, o) {
		const tr = o.tr || ((x) => x);
		let last = 0;
		const hold = () => {
			if (Date.now() - last < 1000) {
				return;   // a long press and the browser's own menu event of the same press: once
			}
			last = Date.now();
			o.hold();
		};
		if (o.hold) {
			if (window.FundusLongPress) {
				window.FundusLongPress(row, hold, { skip: (e) => {
					if (picking()) {
						return true;   // selecting already: a tap however long it takes
					}
					// a mouse button held down too (1.3.5.16, Jo: as on the phone); with cmd, ctrl or shift the click has its own meaning
					if (e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest('.fx-doctype-tap, .fx-acts, input, select, textarea')) {
						return true;
					}
					const l = e.target.closest('a[href]');
					return !!l && l !== row;   // a link inside the card, not the card itself
				} });
			}
			row.addEventListener('contextmenu', (e) => {
				// links inside the card keep the browser's menu; the card itself may be a link (the Fundus page)
				const own = e.target.closest('a[href], input, textarea');
				if (own && own !== row) {
					return;
				}
				e.preventDefault();
				if (!(picking() && e.pointerType === 'touch')) {
					hold();
				}
			});
		}
		if (!fine) {
			return;
		}
		const box = document.createElement('span');
		box.className = 'fx-acts';
		// unseen until the pointer is over them (1.2.7.54): a click right as they appear was meant for the card's corner
		let shownAt = 0;
		box.addEventListener('pointerenter', () => {
			shownAt = Date.now();
		});
		const btn = (cls, title, svg, run) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fx-act ' + cls;
			b.title = title;
			b.setAttribute('aria-label', title);
			b.innerHTML = svg;
			b.addEventListener('pointerdown', (e) => e.stopPropagation());   // no swipe, no long press
			b.addEventListener('click', (e) => {
				e.preventDefault();
				e.stopPropagation();
				if (e.detail > 0 && Date.now() - shownAt < 300) {
					return;   // a mouse click in the moment they appeared: not on purpose
				}
				run(b);
			});
			box.appendChild(b);
		};
		const sw = o.swipe;
		if (o.hold) {
			btn('fx-act-pick', tr('Select'), BOX, o.hold);
		}
		if (sw && sw.spam) {
			btn('fx-act-spam', sw.labels.spam || tr('Spam'), SHIELD, sw.spam);
		}
		if (sw && sw.trash) {
			btn('fx-act-trash', sw.labels.trash || tr('Delete'), BIN, sw.trash);
		}
		if (box.children.length) {
			li.classList.add('fx-acts-on');
			li.appendChild(box);
			li.addEventListener('pointerenter', () => actsFor(li));
			li.addEventListener('focusin', () => actsFor(li));
			li.addEventListener('pointerleave', () => {
				actsLi = actsLi === li ? null : actsLi;
			});
		}
	};
})();

/**
 * Swipe back out of an open document or clip – as in Chrome on the desktop and like the back
 * swipe of Safari:
 *  - touch: from the left edge to the right (the view follows the finger)
 *  - trackpad: two fingers to the right (horizontal scrolling "past the left end")
 * Also inside MiniMark (an iframe of the same server: its window gets the same listeners).
 * The browser's own back swipe is switched off meanwhile (it would go back a second time).
 *
 * o: { root: element that slides, isOpen(), back(), wheelOff() optional: two fingers belong to the view now }
 *   →  { frame(iframe) } to watch an iframe
 *
 * The movement (1.0.4.43, as the back swipe of iPhone apps): the view follows the finger or the
 * two fingers, with a shadow on its left edge; what lies behind it is darkened and brightens as
 * the view moves aside. Let go far enough, it slides out; else it slides back. The same slide on
 * every way of closing (leave(), the app calls it when the view closes) and in from the right on
 * opening (enter()). Unsaved changes: back() asks, the view slides back. Reduced motion: none.
 */
(function () {
	'use strict';

	const EDGE = 28;        // touch must start this close to the left edge
	const TOUCH_GO = 90;    // pixels to the right that go back
	const WHEEL_GO = 170;   // summed horizontal scrolling that goes back
	const QUIET = 260;      // ms without wheel events: a new gesture

	/*
	 * One two-finger gesture, shared by every swipe back (viewer, list, MiniMark inside) – 1.1.0.82:
	 *  - it began as scrolling up or down: it stays scrolling, a little sideways drift never goes back
	 *  - it went back once: the rest of it (the fingers, the momentum after) does nothing more – it
	 *    went back a second time from the list behind ("overshooting" into the album)
	 */
	const gesture = { t: 0, x: 0, y: 0, spent: false, spentAt: 0, vertical: false };
	const SPENT_HOLD = 1200;   // ms a spent gesture stays spent across pauses (the momentum lasts about that long)
	function gestureStep(e) {
		if (e.__fxGesture) {
			return gesture;   // the same event, seen by another swipe back
		}
		e.__fxGesture = true;
		const now = Date.now();
		// a gesture that closed a view stays spent for a while even across a pause: Safari can stall
		// while the list comes back, and the rest of the momentum then looked like a new gesture – it
		// opened "Move to the trash" in the row under the pointer (Jo, 1.2.4.22, video)
		if (now - gesture.t > QUIET && !(gesture.spent && now - gesture.spentAt < SPENT_HOLD)) {
			gesture.x = 0;
			gesture.y = 0;
			gesture.spent = false;
			gesture.vertical = false;
		}
		gesture.t = now;
		const k = e.deltaMode === 1 ? 16 : 1;
		gesture.x += Math.abs(e.deltaX) * k;
		gesture.y += Math.abs(e.deltaY) * k;
		if (!gesture.vertical && gesture.y > 12 && gesture.y > gesture.x) {
			gesture.vertical = true;
		}
		return gesture;
	}

	// the same gesture for paging in the viewer (1.1.1.8): one swipe turns one page
	window.FundusGesture = gestureStep;
	/** The gesture going on (two fingers on a trackpad) has done its part: the rest goes nowhere. */
	function gestureSpend() {
		gesture.spent = true;
		gesture.spentAt = Date.now();
	}
	/**
	 * A Back that came while two fingers were still moving – Safari's own back swipe, not ours: the
	 * rest of that gesture is spent too (1.2.4.22).
	 */
	window.FundusGestureSpend = function () {
		if (Date.now() - gesture.t < QUIET) {
			gestureSpend();
		}
	};

	window.FundusSwipeBack = function (o) {
		let acc = 0;
		let accT = 0;
		let fired = 0;

		const go = () => {
			const now = Date.now();
			if (now - fired < 900) {
				return;
			}
			fired = now;
			gestureSpend();   // the rest of this gesture goes nowhere
			o.back();
			// back() did not close the view (it asks about unsaved changes): back into place
			setTimeout(() => {
				if (!leaving && cur > 0) {
					slide(0, true);
				}
			}, 450);
		};

		/**
		 * Under the pointer is something that scrolls sideways itself (a wide table, a code block):
		 * the two-finger swipe belongs to it – also when it has just reached its left end and the
		 * swipe (or its momentum) goes on. Swiping back works from anywhere else.
		 */
		function inSideScroller(t) {
			for (let e = t; e && e.nodeType === 1; e = e.parentElement) {
				if (e.scrollWidth > e.clientWidth + 1) {
					const ov = e.ownerDocument.defaultView.getComputedStyle(e).overflowX;
					// the page itself is wider than the window (its scrolling element says "visible")
					if (ov === 'auto' || ov === 'scroll' || (e === e.ownerDocument.scrollingElement && ov !== 'hidden')) {
						return true;
					}
				}
			}
			return false;
		}

		let held = false;   // this gesture began over (or passed) such a thing: it never goes back

		function onWheel(e) {
			const g = gestureStep(e);
			// within (1.1.2.32, two columns): only gestures over this side of the window count
			if (!o.isOpen() || leaving || e.ctrlKey || (o.wheelOff && o.wheelOff()) || (o.within && !o.within(e.target))) {
				return;   // ctrl: pinch zoom; wheelOff: the view pages itself with two fingers (pictures)
			}
			if (g.spent || g.vertical) {
				if (acc > 0 && !leaving) {
					acc = 0;
					slide(0, true);
				}
				return;
			}
			const now = Date.now();
			if (now - accT > QUIET) {
				acc = 0;
				held = false;   // a new gesture
			}
			accT = now;
			if (!held && Math.abs(e.deltaX) > 0 && inSideScroller(e.target)) {
				held = true;
			}
			if (held || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5 || e.deltaX >= 0) {
				if (e.deltaX > 0) {
					acc = 0;
				}
				return;
			}
			acc += -e.deltaX * (e.deltaMode === 1 ? 16 : 1);
			if (acc >= WHEEL_GO && g.x > 2.5 * g.y) {   // clearly sideways, not a slanted scroll
				acc = 0;
				clearTimeout(wheelT);
				go();
				return;
			}
			// the view follows the fingers; when they stop short of it, it slides back
			slide(Math.max(0, acc - window.FundusDead) * 0.6, false);
			clearTimeout(wheelT);
			wheelT = setTimeout(() => {
				if (!leaving) {
					slide(0, true);
				}
				acc = 0;
			}, QUIET);
		}

		let wheelT = 0;
		let cur = 0;          // where the view is now (px to the right)
		let leaving = null;   // sliding out: { timer, done }
		let entering = 0;     // counts slides in (a newer one or a drag ends the older)
		const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const isDialog = o.root.tagName === 'DIALOG';
		/** How far the view has to go to be out of the window (a centered dialog: less than the window). */
		const span = () => Math.max(1, window.innerWidth - (o.root.getBoundingClientRect().left - cur));
		let dimEl = null;
		/** Behind the view: darker while it covers it (p = 0), clear once it is aside (p = 1). */
		function dim(p, anim) {
			if (isDialog) {
				// a dialog: its own backdrop is what lies between
				o.root.style.setProperty('--fx-back', String(Math.max(0, 1 - p)));
				return;
			}
			if (o.noDim && o.noDim()) {
				return;   // two columns: what lies beside it stays as it is
			}
			if (!dimEl) {
				dimEl = document.createElement('div');
				dimEl.className = 'fx-swipe-dim';
				const z = parseInt(getComputedStyle(o.root).zIndex, 10);
				dimEl.style.zIndex = String((isNaN(z) ? 1 : z) - 1);
				o.root.parentNode.insertBefore(dimEl, o.root);
			}
			dimEl.style.transition = anim ? 'opacity ' + anim + 'ms ease-out' : 'none';
			dimEl.style.opacity = String(0.28 * Math.max(0, 1 - p));
		}
		function undim() {
			if (dimEl) {
				dimEl.remove();
				dimEl = null;
			}
			if (isDialog) {
				o.root.style.removeProperty('--fx-back');
			}
		}
		function slide(x, anim) {
			cur = Math.max(0, x);
			const w = span();
			o.root.style.transition = anim ? 'transform .2s ease-out' : 'none';
			o.root.style.transform = cur > 0 ? 'translateX(' + cur + 'px)' : '';
			o.root.style.boxShadow = cur > 0 || anim ? '-6px 0 24px rgba(0, 0, 0, .28)' : '';
			if (cur > 0) {
				dim(cur / w, anim ? 200 : 0);
			} else if (anim) {
				dim(0, 200);
				setTimeout(() => {
					if (!cur && !leaving) {
						reset();   // back in place
					}
				}, 220);
			} else {
				reset();
			}
		}
		/** The view slides out to the right, from where it is; then done() (hides it). */
		function leave(done) {
			if (leaving) {
				return;
			}
			if (still() || !o.root.offsetWidth) {
				slide(0, false);
				done();
				return;
			}
			const w = span();
			const ms = Math.round(220 * Math.max(0.4, 1 - cur / w));
			o.root.style.transition = 'transform ' + ms + 'ms ease-out';
			o.root.style.transform = 'translateX(' + w + 'px)';
			o.root.style.boxShadow = '-6px 0 24px rgba(0, 0, 0, .28)';
			dim(cur / w, 0);
			requestAnimationFrame(() => dim(1, ms));
			leaving = {
				done,
				timer: setTimeout(() => {
					const d = leaving.done;
					leaving = null;
					d();
					reset();
				}, ms),
			};
		}
		/** All back to rest (no transform, nothing darkened). */
		function reset() {
			cur = 0;
			o.root.style.transition = '';
			o.root.style.transform = '';
			o.root.style.boxShadow = '';
			undim();
		}

		function watch(win, offsetX) {
			let x0 = null;
			let y0 = 0;
			let dx = 0;
			let dragging = false;
			win.addEventListener('wheel', onWheel, { passive: true });
			win.addEventListener('touchstart', (e) => {
				x0 = null;
				if (!o.isOpen() || leaving || e.touches.length !== 1) {
					return;
				}
				const t = e.touches[0];
				// from the left edge of the view (in two columns not the window's edge, 1.1.2.32)
				const left = o.edgeLeft ? o.edgeLeft() : 0;
				if (t.clientX + offsetX() - left > EDGE || t.clientX + offsetX() < left || (o.within && !o.within(e.target))) {
					return;
				}
				x0 = t.clientX;
				y0 = t.clientY;
				dx = 0;
				dragging = false;
			}, { passive: true });
			win.addEventListener('touchmove', (e) => {
				if (x0 === null) {
					return;
				}
				if (e.touches.length !== 1) {
					// a second finger: a pinch, not a swipe back (it took the PDF's pinch for itself)
					x0 = null;
					if (dragging) {
						dragging = false;
						slide(0, true);
					}
					return;
				}
				const t = e.touches[0];
				const mx = t.clientX - x0;
				const my = t.clientY - y0;
				if (!dragging) {
					if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) {
						x0 = null;   // scrolling
						return;
					}
					if (mx < 12) {
						return;
					}
					dragging = true;
				}
				e.preventDefault();
				dx = Math.max(0, mx);
				entering++;
				slide(dx, false);
			}, { passive: false });
			const end = () => {
				if (x0 === null) {
					return;
				}
				x0 = null;
				if (!dragging) {
					return;
				}
				dragging = false;
				if (dx >= TOUCH_GO) {
					go();   // the view slides on out from here (leave)
				} else {
					slide(0, true);
				}
			};
			win.addEventListener('touchend', end, { passive: true });
			win.addEventListener('touchcancel', end, { passive: true });
		}

		/** The browser's own back swipe goes back too: off while a document is open. */
		function nativeOff(doc) {
			try {
				doc.documentElement.style.overscrollBehaviorX = 'none';
				if (doc.body) {
					doc.body.style.overscrollBehaviorX = 'none';
				}
			} catch (e) {
				// not reachable
			}
		}

		watch(window, () => 0);
		return {
			/** The view closes: slide it out, then done() hides it (at once with reduced motion). */
			leave,
			/** It is wanted again before it is out (a new file opens): stop, back in place – done() is not run. */
			cancel() {
				if (leaving) {
					clearTimeout(leaving.timer);
					leaving = null;
				}
				reset();
			},
			/** Just shown: slide in from the right. */
			enter() {
				if (leaving) {
					clearTimeout(leaving.timer);
					leaving = null;
				}
				reset();
				if (still()) {
					return;
				}
				const w = span();
				o.root.style.transition = 'none';
				o.root.style.transform = 'translateX(' + w + 'px)';
				o.root.style.boxShadow = '-6px 0 24px rgba(0, 0, 0, .28)';
				dim(1, 0);
				void o.root.offsetWidth;
				o.root.style.transition = 'transform .24s ease-out';
				o.root.style.transform = 'translateX(0)';
				dim(0, 240);
				const t0 = ++entering;
				setTimeout(() => {
					if (!leaving && !cur && t0 === entering) {
						reset();
					}
				}, 280);
			},
			/** Sliding out just now. */
			leaving: () => !!leaving,
			/** Call when a document opens (true) and closes (false). */
			active(on) {
				try {
					document.documentElement.style.overscrollBehaviorX = on ? 'none' : '';
					document.body.style.overscrollBehaviorX = on ? 'none' : '';
				} catch (e) {
					// nothing to switch
				}
			},
			/**
			 * An iframe of the same server that is not swiped back from (1.2.7.20, Jo: a swipe in the settings went back to
			 * the document before and the page was lost): no swipe back inside it, ours or the browser's – only "‹".
			 */
			still(fr) {
				fr.addEventListener('load', () => {
					try {
						const d = fr.contentWindow && fr.contentWindow.document;
						if (d) {
							nativeOff(d);
						}
					} catch (e) {
						// another server: nothing to switch off
					}
				});
			},
			/** An iframe (MiniMark) of the same server: swiping inside it counts too. */
			frame(fr) {
				fr.addEventListener('load', () => {
					try {
						const w = fr.contentWindow;
						const d = w && w.document;
						if (!d || d.__fundusSwipeBack || w.location.href === 'about:blank') {
							return;
						}
						d.__fundusSwipeBack = true;
						watch(w, () => fr.getBoundingClientRect().left);
						nativeOff(d);
					} catch (e) {
						// another server: no swiping inside
					}
				});
			},
		};
	};

	/**
	 * Swipe a sheet or dialog down to close it: with a finger, or with two fingers on a trackpad
	 * (the mouse keeps the buttons). The gesture counts anywhere on the sheet as long as nothing
	 * under the pointer is scrolled down when it begins (then it scrolls first, for the whole
	 * gesture) and it goes mainly downwards. Far or fast enough: onClose(), the same way as its
	 * Cancel/× button; otherwise it springs back.
	 * canClose (optional): resolves false when closing needs a question first (unsaved text) –
	 * the sheet then springs back and onClose() asks.
	 */
	window.FundusSheetSwipe = function (card, onClose, canClose) {
		let d = null;   // the touch drag just now: { y0, x0, t0, dy, on }
		let busy = false;

		function scrolledAbove(n) {
			for (; n && n !== card.parentNode; n = n.parentNode) {
				if (n.scrollTop > 0) {
					return true;
				}
			}
			return false;
		}
		function moveTo(y, anim) {
			card.style.transition = anim ? 'transform .2s ease-out' : 'none';
			card.style.transform = y > 0 ? 'translateY(' + y + 'px)' : '';
			if (anim) {
				setTimeout(() => { card.style.transition = ''; }, 220);
			}
		}
		function blurInside() {
			if (document.activeElement && card.contains(document.activeElement)) {
				document.activeElement.blur();   // the keyboard goes away with the sheet
			}
		}
		/** The gesture ended far enough: away (or back, when a question comes first). */
		async function finish() {
			busy = true;
			let ok = true;
			try {
				ok = canClose ? (await canClose()) !== false : true;
			} catch (e) {
				ok = true;
			}
			if (!ok) {
				moveTo(0, true);
				busy = false;
				onClose();   // asks
				return;
			}
			card.style.transition = 'transform .18s ease-in';
			card.style.transform = 'translateY(' + (card.offsetHeight + 40) + 'px)';
			setTimeout(() => {
				// slid away already: no second closing slide (app.js sheetGhost; 1.0.4.43 slid it back
				// up and down again – "jerks down and up")
				card.dataset.fxGone = '1';
				onClose();
				card.style.transition = '';
				card.style.transform = '';   // ready for the next time it opens
				busy = false;
				setTimeout(() => { delete card.dataset.fxGone; }, 0);
			}, 180);
		}

		// ---- finger
		card.addEventListener('touchstart', (e) => {
			if (busy || e.touches.length !== 1 || scrolledAbove(e.target)) {
				d = null;
				return;
			}
			const t = e.touches[0];
			d = { y0: t.clientY, x0: t.clientX, t0: Date.now(), dy: 0, on: false };
		}, { passive: true });

		card.addEventListener('touchmove', (e) => {
			if (!d) {
				return;
			}
			const t = e.touches[0];
			const dy = t.clientY - d.y0;
			const dx = t.clientX - d.x0;
			if (!d.on) {
				if (Math.abs(dy) < 10 && Math.abs(dx) < 10) {
					return;
				}
				if (dy <= 0 || Math.abs(dx) > dy) {
					d = null;   // up or sideways: not ours (scrolling, swipe back, …)
					return;
				}
				d.on = true;
				d.y0 = t.clientY;   // no jump by the start distance
				blurInside();
			}
			d.dy = Math.max(0, t.clientY - d.y0);
			moveTo(d.dy, false);
			e.preventDefault();   // no page bounce underneath
		}, { passive: false });

		card.addEventListener('touchend', () => {
			if (!d || !d.on) {
				d = null;
				return;
			}
			const fast = d.dy > 30 && d.dy / Math.max(1, Date.now() - d.t0) > 0.6;
			const far = d.dy > Math.min(140, card.offsetHeight * 0.3);
			d = null;
			if (fast || far) {
				finish();
			} else {
				moveTo(0, true);
			}
		});
		card.addEventListener('touchcancel', () => {
			if (d && d.on) {
				moveTo(0, true);
			}
			d = null;
		});

		// ---- two fingers on a trackpad: wheel events upwards (deltaY < 0) while nothing above is scrolled
		const W = { acc: 0, t: 0, held: false, timer: 0 };
		card.addEventListener('wheel', (e) => {
			if (busy || e.ctrlKey) {
				return;   // ctrl: pinch zoom
			}
			const now = Date.now();
			if (now - W.t > 200) {
				W.acc = 0;   // a new gesture: it belongs to scrolling if something is scrolled down
				// …and a mouse wheel's notch (one big step at once, unlike a trackpad's gentle start) never closes
				W.held = scrolledAbove(e.target) || e.deltaY > 0 || e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50;
			}
			W.t = now;
			clearTimeout(W.timer);
			if (W.held || Math.abs(e.deltaY) < Math.abs(e.deltaX)) {
				return;
			}
			W.acc = Math.max(0, W.acc - e.deltaY * (e.deltaMode === 1 ? 16 : 1));
			if (W.acc > 0) {
				blurInside();
			}
			moveTo(W.acc * 0.6, false);
			// the gesture (with its momentum) is over when the wheel is quiet for a moment
			W.timer = setTimeout(() => {
				const far = W.acc * 0.6 > Math.min(140, card.offsetHeight * 0.25);
				W.acc = 0;
				if (far) {
					finish();
				} else {
					moveTo(0, true);
				}
			}, 140);
		}, { passive: true });
	};
})();
