//@@ collect.js – search inputs table, scrolling, list loading on, marking words
	/**
	 * The table of search inputs (1.1.1.100, Jo): a single "?" in the search field shows it, any
	 * other input hides it – softly, under the search row. Both the app and the Fundus page.
	 * attach(input, row, tr, cls) → isOpen(): the page skips its search while it shows.
	 */
	window.FundusSyntax = (function () {
		const ROWS = [
			["invoice telekom", "All words – word beginnings count too"],
			["\"invoice\"", "Only the whole word"],
			["\"invoice telekom\"", "These words in this order"],
			["inv*ce  m?ller", "* any characters, ? one character"],
			["invoice -telekom", "Without this word – also -\"…\" or -( … )"],
			["invoice OR reminder", "One of them – also ODER or |"],
			["(invoice OR reminder) telekom", "Brackets group"],
			["\"invoice * telekom\"", "* alone: one or more words"],
			["invoice AROUND(5) telekom", "At most 5 words between – also NAHE(5)"],
			["100..500", "A number from 100 to 500"],
			["intitle:invoice", "In the name or document title – also titel:"],
			["inurl:scans", "In folder or file names – also pfad:"],
			["intext:invoice", "In the contents only – also text:"],
			["ext:pdf  ext:docx  ext:ocr", "Kind or ending, instead of the filter – also typ:, filetype:"],
			["site:/Scans", "Folder, instead of the filter – also ordner:"],
			["after:2025  before:2025-06", "Period (date of change), instead of the filter – also nach:, vor:"],
			["invoice apple", "A document type among the words: its entries first, from that sender before them"],
			["type:invoice  from:apple", "Only this document type, only this sender – also art:, von:"],
			["binder:Vehicles invoice", "Only what lies in this filing binder (or tab: binder:Vehicles/B-XY123) – binder:inbox what has no place yet; also ablage:"],
		];
		return {
			attach(input, row, tr, cls) {
				const box = document.createElement('div');
				box.className = cls;
				box.hidden = true;
				box.setAttribute('role', 'dialog');
				box.setAttribute('aria-label', tr('Search input'));
				const head = document.createElement('div');
				head.className = cls + '-head';
				const h = document.createElement('strong');
				h.textContent = tr('Search input');
				const x = document.createElement('button');
				x.type = 'button';
				// the close button of the other dialogs (1.2.6.35, Jo: the small × was not to be hit on the iPhone)
				x.className = cls + '-x fa-iconbtn fa-dark';
				x.textContent = '×';
				x.setAttribute('aria-label', tr('Close'));
				head.append(h, x);
				const tbl = document.createElement('table');
				ROWS.forEach(([ex, what]) => {
					const tr0 = document.createElement('tr');
					if (ex.startsWith('binder:')) {
						const own = () => { tr0.hidden = !window.FundusFiling.on(); };
						own();
						window.FundusFiling.onChange(own);
					}
					const a = document.createElement('td');
					const code = document.createElement('code');
					code.textContent = tr(ex);
					a.append(code);
					const b = document.createElement('td');
					b.textContent = tr(what);
					tr0.append(a, b);
					tbl.append(tr0);
				});
				const foot = document.createElement('p');
				foot.className = cls + '-foot';
				// how it closes, by the device (1.2.6.35): no Esc key on a touch screen
				const touch = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
				foot.textContent = tr(touch ? 'Type ? alone to see this table. × or a tap beside it closes it.'
					: 'Type ? alone to see this table. Esc closes it.');
				box.append(head, tbl, foot);
				row.style.position = row.style.position || 'relative';
				row.append(box);
				// scrolling in the table never moves the list behind it (1.1.1.101, Jo): it counts as an open
				// sheet for js/scrolllock.js – the same rule as for every sheet and dialog
				let open = false;
				let t = 0;
				let show = (on) => {
					if (on === open) {
						return;
					}
					open = on;
					clearTimeout(t);
					if (on) {
						box.hidden = false;
						// next frame: from the closed look to the open one (transition in the CSS)
						requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add(cls + '-open')));
					} else {
						box.classList.remove(cls + '-open');
						t = setTimeout(() => {
							box.hidden = true;
						}, 260);
					}
				};
				/*
				 * Closing (1.2.6.35, Jo: on the iPhone neither the × nor the field's clear button closed it, and an
				 * empty field then opened the search history, left only by picking a search): the × of the table,
				 * a tap beside it, Esc, the field's clear button, deleting the "?" – the field ends empty, without
				 * the cursor (no keyboard, no history list).
				 */
				const close = () => {
					input.blur();
					if (input.value !== '') {
						input.value = '';
						input.dispatchEvent(new Event('input', { bubbles: true }));
					}
					show(false);
					watch();
				};
				let watching = 0;
				// the field emptied without an input event (its clear button): noticed while the table shows
				const watch = () => {
					cancelAnimationFrame(watching);
					if (!open) {
						return;
					}
					watching = requestAnimationFrame(() => {
						if (open && input.value.trim() !== '?') {
							if (input.value.trim() === '') {
								input.blur();
							}
							show(false);
						}
						watch();
					});
				};
				const sync = () => {
					show(input.value.trim() === '?');
					document.body.classList.toggle(cls + '-on', open);   // above the list's buttons (CSS)
					watch();
				};
				const shown = show;
				show = (on) => {
					shown(on);
					document.body.classList.toggle(cls + '-on', open);
				};
				input.addEventListener('input', sync);
				input.addEventListener('keydown', (e) => {
					if (e.key === 'Escape' && open) {
						e.stopPropagation();
						close();
					}
				});
				x.addEventListener('click', close);
				// a tap beside it closes it – and only that: the click there is not passed on (an entry of the list)
				let swallow = 0;
				document.addEventListener('pointerdown', (e) => {
					if (open && e.target instanceof Node && !box.contains(e.target) && e.target !== input) {
						close();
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
				sync();
				return { isOpen: () => input.value.trim() === '?' };
			},
		};
	}());

	/*
	 * Document type and sender of a hit (1.2.6.37): "Rechnung · Apple" at the start of its line in the list – the
	 * framed look of "OCR". A mail shows its sender anyway, so only the type there. Same in the app and on the page.
	 */
	window.FundusDocType = (function () {
		const LABELS = { reminder: 'Payment reminder', invoice: 'Invoice', offer: 'Offer', payslip: 'Payslip', statement: 'Bank statement', securities: 'Securities', payment: 'Payment order',
			boarding: 'Boarding pass', flight: 'Flight documents', travel: 'Travel documents', lab: 'Lab report', medical: "Doctor's letter",
			insurance: 'Insurance', contract: 'Contract', notice: 'Official notice', delivery: 'Delivery note', manual: 'Manual', letter: 'Letter',
			budget: 'Budget plan', settlement: 'Statement of charges', minutes: 'Minutes', invitation: 'Invitation' };
		const DOCS = ['pdf', 'office', 'text'];
		const cards = new Map();   // file id → the cards showing it (1.2.6.55)
		const base = (n) => String(n || '').replace(/\.[a-z0-9]{1,5}$/i, '');
		const norm = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
		// a file name that says nothing about the document ("Scan_0012.pdf", "IMG_4711", "20250301-1234.pdf")
		const emptyName = (n) => {
			const b = base(n);
			return !/\p{L}{3}/u.test(b) || /^(scan|scanned|img|dsc|pxl|dok|doc|document|dokument|foto|photo|image|bild|untitled|unbenannt|download|datei|file|kopie|copy|seite|page)[\W_\d]*$/iu.test(b);
		};
		return {
			label: (type, tr) => (LABELS[type] ? tr(LABELS[type]) : ''),
			/**
			 * The heading of a document's card (1.2.6.45, Jo: "the subject, not the file name"): its title or the
			 * subject from its first page (the server sends it as title); without either a name that says nothing gives
			 * way to type · sender · month ("Rechnung · Telekom · März 2025"); else the name without its extension.
			 * Other entries (pictures, music, folders, mails) keep title or name.
			 */
			heading(h, tr) {
				if (h.title) {
					return h.title;
				}
				if (!h || !DOCS.includes(h.type) || h.mail) {
					return h.name;
				}
				if (emptyName(h.name)) {
					const type = h.doctype ? (h.doctypeName || (LABELS[h.doctype] ? tr(LABELS[h.doctype]) : '')) : '';
					if (type || h.sender) {
						const when = h.mtime ? new Date(h.mtime * 1000).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
						return [type, h.sender, when].filter(Boolean).join(' · ');
					}
				}
				return base(h.name) || h.name;
			},
			/** The file name below the heading only when it tells something the heading does not (1.2.6.45). */
			nameAdds(h, heading) {
				if (!h || h.type === 'album' || h.mail || heading === h.name) {
					return false;
				}
				const n = norm(base(h.name));
				return n !== '' && !norm(heading).includes(n);
			},
			/**
			 * Where it lies, in one line (1.2.6.45, Jo: the path took three lines): the last two folders (the last one
			 * only when they are long), "…/" before them when it lies deeper; the whole path as tip.
			 */
			place(dir) {
				const d = String(dir || '');
				const parts = d.split('/').filter(Boolean);
				if (parts.length <= 2) {
					return d;
				}
				const two = parts.slice(-2).join('/');
				return '…/' + (two.length <= 40 ? two : parts[parts.length - 1]);   // long names: the last folder only
			},
			/**
			 * Puts type and place at the start of the hit's line (meta): "Rechnung · Apple" as plain text, the place
			 * in the user's filing binders as the small gold label – a tap on it opens the filing there (1.2.7.12,
			 * Jo: the label jumps into the filing; the properties now by a long press on the card, "…" or a right
			 * click). Nothing for an entry without type and place. A change in the properties redraws it.
			 */
			mark(meta, h, tr) {
				const draw = () => {
					meta.querySelectorAll(':scope > .fx-doctype, :scope > .fx-doctype-text').forEach((old) => {
						if (old.nextSibling && old.nextSibling.nodeType === 3) {
							old.nextSibling.remove();
						}
						old.remove();
					});
					const type = h && h.doctype ? (h.doctypeName || (LABELS[h.doctype] ? tr(LABELS[h.doctype]) : '')) : '';
					// the place in the user's filing binders (1.2.7.1): "Fahrzeuge › B-XY123 +1"
					const place = h && h.places && h.places.length ? h.places[0].path + (h.places.length > 1 ? ' +' + (h.places.length - 1) : '') : '';
					const text = [type, h && h.sender && !h.mail ? h.sender : ''].filter(Boolean).join(' · ');
					if (!type && !place) {
						return;
					}
					if (place) {
						const b = document.createElement('span');
						b.className = 'fx-ocr-badge fx-doctype';
						b.textContent = place;
						if (window.FundusAblageGo) {
							b.classList.add('fx-doctype-tap');
							b.setAttribute('role', 'button');
							b.tabIndex = 0;
							b.title = h.places.length > 1 ? tr('Open in the filing – {n} places', { n: h.places.length }) : tr('Open in the filing');
							const go = (e) => {
								// standing in the filing at this very place: the label is no way anywhere – the tap is the
								// card's, it opens the document (1.2.7.59, Jo: the gold label swallowed it)
								if (window.FundusAblageHere && window.FundusAblageHere(h.places)) {
									if (e.type === 'keydown') {
										e.preventDefault();
										const card = b.parentElement && b.parentElement.closest('.fa-hit');
										if (card) {
											card.click();
										}
									}
									return;   // a click goes on to the card
								}
								e.preventDefault();
								e.stopPropagation();
								window.FundusAblageGo(h.places, b);
							};
							b.addEventListener('click', go);
							b.addEventListener('pointerdown', (e) => e.stopPropagation());   // no long press of the card, no swipe
							b.addEventListener('keydown', (e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									go(e);
								}
							});
						}
						meta.insertBefore(document.createTextNode(' '), meta.firstChild);
						meta.insertBefore(b, meta.firstChild);
					}
					if (text) {
						const t = document.createElement('span');
						t.className = 'fx-doctype-text';
						t.textContent = text + (place ? '' : ' ·');
						meta.insertBefore(document.createTextNode(' '), meta.firstChild);
						meta.insertBefore(t, meta.firstChild);
					}
				};
				draw();
				if (h && h.fileId) {
					const list = cards.get(h.fileId) || [];
					list.push({ meta, h, redraw: () => {
						draw();
						const t = meta.parentElement && meta.parentElement.querySelector('.fa-hit-title');
						if (t) {
							t.textContent = this.heading(h, tr);
						}
					} });
					cards.set(h.fileId, list.filter((c) => c.meta.isConnected || c.meta === meta));
				}
			},
			/** An entry's type, place, sender, subject or tags changed (the dialog): every card showing it anew. */
			changed(h) {
				if (!h) {
					return;
				}
				const list = (cards.get(h.fileId) || []).filter((c) => c.meta.isConnected);
				cards.set(h.fileId, list);
				list.forEach((c) => {
					if (c.h !== h) {
						['doctype', 'doctypeName', 'sender', 'title', 'titleFrom', 'tags', 'places'].forEach((k) => {
							c.h[k] = h[k];
						});
					}
					c.redraw();
				});
			},
			/** Other entries changed too ("also the other documents of this sender"): their cards anew. */
			changedIds(ids, field, value, name) {
				(ids || []).forEach((id) => {
					const list = (cards.get(id) || []).filter((c) => c.meta.isConnected);
					list.forEach((c) => {
						c.h[field] = value;
						if (field === 'doctype') {
							c.h.doctypeName = name;
						}
						c.redraw();
					});
				});
			},
		};
	}());

	/*
	 * Soft scrolling – the one door for all of Fundus (1.3.3.17; before, four movements of their own that did not know of
	 * each other: two could pull at the same list at once). FundusScroll:
	 *   to(el, top, smooth)   to a place (the next match in a text, a row brought into sight); smooth false: at once
	 *   by(el, dy, opt)       by a distance, a page (the paging arrows). opt.steps: see below; opt.whole: to an end –
	 *                         what is left of a glide under way is not added
	 *   top(el)               back to the very beginning (an arrow held)
	 *   end(el)               to the very end, also when the content grows on the way (pictures loading, pages drawn)
	 * el: the scrolling box, null: the page.
	 *
	 * What was learnt the hard way and must stay:
	 *  - Only one movement per box. Paging twice quickly goes two pages: the rest of the first is added to the second.
	 *  - Counted relative to where the box is, never to a fixed place: rows put in or taken out of the list meanwhile
	 *    made it run past (1.2.4.10).
	 *  - A wheel, finger, mouse button or key of the reader stops it. A wheel event made by Fundus itself does not.
	 *  - iPad and iPhone: Safari scrolls a touched box in its own thread and takes no place from the page until that is
	 *    settled – the first glide was thrown back, the arrow seemed to need two taps (1.2.2.7). There Safari's own
	 *    smooth scrolling is used, the box stopped first (overflow off and on ends a coasting flick).
	 *  - … but not for the list (opt.steps): its rows load on while it glides, Safari's own ran past them (1.2.4.34).
	 *  - top() moves also when the device asks for less motion (1.2.2.1); to() and by() then jump.
	 *  - In a MiniMark frame an arrow of Fundus counts as the reader's own scrolling (the wheel event in by(); 1.2.4.16).
	 *  - Duration by distance for to(): short ways gentle, long ones brisk, as MiniMark's smoothTo (1.4.0.15).
	 * Nobody scrolls softly past this door: tools/code_check.js, kind "door". Test: tests/ui/one_door.js.
	 */
	window.FundusScroll = (function () {
		const running = new WeakMap();   // box (or window) → its movement
		const STOPS = ['wheel', 'touchstart', 'mousedown', 'keydown'];
		const asks = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
		const box = (el) => el || document.scrollingElement || document.documentElement;
		const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
		function halt(el) {
			const was = running.get(el || window);
			if (was) {
				was.stop();
			}
			return was ? was.left() : 0;
		}
		/** The movement itself: dist pixels in ms, step by step. */
		function glide(el, dist, ms) {
			halt(el);
			const on = el || window;
			const t0 = performance.now();
			let went = 0;
			let raf = 0;
			const stop = (e) => {
				if (e && e.isTrusted === false) {
					return;   // made by Fundus, not the reader
				}
				cancelAnimationFrame(raf);
				STOPS.forEach((n) => on.removeEventListener(n, stop));
				running.delete(on);
			};
			const step = (now) => {
				const k = Math.min(1, Math.max(0, (now - t0) / ms));
				const want = Math.round(dist * ease(k));
				on.scrollBy(0, want - went);
				went = want;
				if (k < 1) {
					raf = requestAnimationFrame(step);
				} else {
					stop();
				}
			};
			running.set(on, { stop, left: () => dist - went });
			STOPS.forEach((n) => on.addEventListener(n, stop, { passive: true }));
			raf = requestAnimationFrame(step);
		}
		/** Safari's own smooth scrolling on a touch device; false: not there, or not wanted. */
		function own(el, opt) {
			if (!el || (opt && opt.steps) || !asks('(pointer: coarse)') || !('scrollBehavior' in document.documentElement.style)) {
				return false;
			}
			halt(el);
			const ov = el.style.overflowY;
			el.style.overflowY = 'hidden';
			void el.offsetHeight;
			el.style.overflowY = ov;
			return true;
		}
		function to(el, top, smooth) {
			const b = box(el);
			top = Math.max(0, Math.min(top, b.scrollHeight - b.clientHeight));
			halt(el);
			const d = top - b.scrollTop;
			if (!smooth || asks('(prefers-reduced-motion: reduce)') || Math.abs(d) < 2) {
				b.scrollTop = top;
				return;
			}
			glide(el, d, Math.min(450, Math.max(180, 120 + Math.sqrt(Math.abs(d)) * 5)));
		}
		function by(el, dy, opt) {
			if (Math.abs(dy) < 2) {
				return;
			}
			if (el && el.ownerDocument !== document) {
				try {
					const V = el.ownerDocument.defaultView;
					el.dispatchEvent(new V.WheelEvent('wheel', { bubbles: true, deltaY: 0 }));
				} catch (e) {
					// an old browser without WheelEvent: the glide alone
				}
			}
			if (own(el, opt)) {
				el.scrollBy({ top: dy, behavior: 'smooth' });
				return;
			}
			const rest = halt(el);
			const d = opt && opt.whole ? dy : dy + rest;
			if (asks('(prefers-reduced-motion: reduce)')) {
				(el || window).scrollBy(0, d);
				return;
			}
			glide(el, d, 420);
		}
		function top(el) {
			const up = () => {
				const y = box(el).scrollTop;
				if (y > 0) {
					glide(el, -y, Math.min(700, 300 + y / 40));
				}
			};
			if (box(el).scrollTop <= 0) {
				return;
			}
			if (!own(el)) {
				up();
				return;
			}
			el.scrollTo({ top: 0, behavior: 'smooth' });
			// safety: still not at the top after 1.5 s and not touched meanwhile – glide there step by step
			let touched = false;
			const mark = () => {
				touched = true;
			};
			STOPS.forEach((n) => el.addEventListener(n, mark, { passive: true, once: true }));
			setTimeout(() => {
				if (!touched && el.scrollTop > 2) {
					up();
				}
			}, 1500);
		}
		function end(el) {
			const left = () => box(el).scrollHeight - box(el).clientHeight - box(el).scrollTop;
			const on = el ? (el.ownerDocument.defaultView || window) : window;
			let stopped = false;
			const stop = (e) => {
				if (e.isTrusted) {
					stopped = true;
				}
			};
			STOPS.forEach((n) => on.addEventListener(n, stop, { passive: true, capture: true }));
			let round = 0;
			const go = () => {
				if (!stopped && round++ < 8 && left() > 2) {
					by(el, left(), { whole: true });
					setTimeout(go, 520);
					return;
				}
				STOPS.forEach((n) => on.removeEventListener(n, stop, { capture: true }));
			};
			by(el, left(), { whole: true });
			setTimeout(go, 520);
		}
		return { to, by, top, end };
	}());

	/*
	 * THE PICTURES OF THE CARDS – one door for all of them (1.3.3.21). Every picture is a request of its own that the server has
	 * to start up for; the browser's own way (loading="lazy") asked for everything within some screens at once, 80 and more
	 * while scrolling. They filled the server's places, and the list's next part had to queue behind them: on Jo's Mac
	 * 6.3 of 7.3 seconds ("network" in the times), with only 0.9 of real work. So here:
	 *  - only a few at a time (MAX), so the server always has a place left for a question;
	 *  - while the list asks for a part, only pictures in sight, and fewer of them (hold);
	 *  - the ones nearest to what is in sight first, and none for a card already scrolled past.
	 * NEVER set img.src of a card's picture elsewhere, and never loading="lazy" – both go around this door.
	 * Test: tests/ui/list_smooth.js.
	 *   load(img, url)   the picture comes when its turn is there
	 *   turn(work)       something else for a card that asks the server (a second try): waits for its turn as well
	 *   hold(on)         a question of the list is on its way / answered
	 *   root(el)         the box the list scrolls in (null: the page)
	 */
	window.FundusPics = (function () {
		const MAX = 4;
		const HELD = 2;
		const NEAR = 1200;   // pixels above and below what is in sight
		const had = new Set();   // addresses that came once: the browser has them, no turn needed (nothing blinks)
		const near = new Map();   // pictures close enough → address
		const works = [];
		let run = 0;
		let held = 0;
		let box = null;
		let eye = null;
		const url = new WeakMap();
		const watch = () => {
			eye = eye || new IntersectionObserver((ents) => {
				ents.forEach((x) => {
					if (x.isIntersecting && url.has(x.target)) {
						near.set(x.target, url.get(x.target));
					} else {
						near.delete(x.target);
					}
				});
				pump();
			}, { root: box, rootMargin: NEAR + 'px 0px' });
			return eye;
		};
		/** How far a picture is from what is in sight; 0: in sight. */
		const far = (img) => {
			const r = img.getBoundingClientRect();
			const v = box ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
			return Math.max(0, r.top - v.bottom, v.top - r.bottom);
		};
		function pump() {
			const max = held ? HELD : MAX;
			if (run >= max) {
				return;
			}
			const next = [...near.keys()].map((img) => ({ img, d: far(img) })).filter((x) => !held || !x.d).sort((a, b) => a.d - b.d);
			while (run < max && next.length) {
				start(next.shift().img);
			}
			while (run < max && !held && works.length) {
				run++;
				works.shift()().finally(done);
			}
		}
		function done() {
			run--;
			pump();
		}
		function start(img) {
			const u = near.get(img);
			near.delete(img);
			url.delete(img);
			watch().unobserve(img);
			run++;
			let open = true;
			const end = (ok) => {
				if (open) {
					open = false;
					if (ok) {
						had.add(u);
					}
					done();
				}
			};
			img.addEventListener('load', () => end(true), { once: true });
			img.addEventListener('error', () => end(false), { once: true });
			setTimeout(end, 20000);   // a card taken away meanwhile may never say anything
			img.src = u;
		}
		return {
			load(img, u) {
				if (had.has(u) || !window.IntersectionObserver) {
					img.src = u;
					return;
				}
				url.set(img, u);
				watch().observe(img);
			},
			turn(work) {
				return new Promise((ok) => {
					works.push(() => Promise.resolve().then(work).catch(() => {}).then(ok));
					pump();
				});
			},
			hold(on) {
				held = Math.max(0, held + (on ? 1 : -1));
				if (!held) {
					pump();
				}
			},
			root(el) {
				if (el !== box && !eye) {
					box = el;
				}
			},
		};
	}());

	/*
	 * The list loads on by itself (1.1.0.82, Jo; app and Nextcloud page alike): no "Show more" – a
	 * look-out below the last row starts the next part 30 entries before the end (1.3.3.14), so the rows are
	 * there before the eye. A part that fails: "Try again" in its place.
	 * Long lists (over 300 rows): rows far above or below the screen (some 100 rows kept as a buffer)
	 * are emptied – their height stays, so nothing moves; their content waits and comes back as they
	 * come near. The data stays: nothing is asked of the server again.
	 *
	 * ul: the list; foot: the element below it (holds btn); btn: the button for "Try again"
	 * o: { more() → more to load, load() → promise (one part more), failed() → the last part failed,
	 *      loadingText, retryText, onBack(li) → a row filled again (bring its marks up to date),
	 *      less() → entries above the first row (the list is a window, 1.1.1.6), loadTop() → promise,
	 *      wait() → how long the server takes for a part, ms (none: quick),
	 *      scroller: the box the list scrolls in (the app, 1.2.4.34; none: the page) }
	 * → { check() after the list changed, unpark(li), unparkAll() }
	 */
	window.FundusList = function (ul, foot, btn, o) {
		const PARK_FROM = 300;   // rows before far ones are emptied
		/*
		 * Loading ahead (Jo asked for it in 1.1.0.82 and again in 1.3.3.14): this many entries are kept ready beyond what is
		 * in sight, in both directions, fetched in the background. The reader must never reach the end of what is loaded and
		 * never see the list stop. It was 1½ screens before – only about 5 entries with today's tall cards, which a quick
		 * scroll used up. Counted in entries, not in screens, so taller cards do not take it away again. Not below 20.
		 *
		 * 30 are enough only for a quick server. On Jo's own (his video of 25.12.2026: photos and videos, two columns, a
		 * photo open) an answer takes 1.5 to 3.5 seconds, while the previews of the cards are being made – 30 entries are
		 * scrolled past by then. So the stock grows with the waiting time measured (o.wait), and with the speed of the
		 * scrolling. Do not test this with a quick server only.
		 * Test: tests/ui/list_ahead.js (server 400 ms and 3 s slow, Chrome and WebKit).
		 */
		const AHEAD = 30;
		const AHEAD_MAX = 150;
		const KEEP = '9000px';   // about 100 rows above and below the screen stay as they are
		let busy = false;
		const note = document.createElement('span');
		note.className = 'fx-list-loading';
		note.textContent = o.loadingText;
		note.hidden = true;
		foot.insertBefore(note, btn);
		const sc = o.scroller || null;
		window.FundusPics.root(sc);
		const view = () => (sc ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight });
		const pace = { y: 0, t: 0, v: 0, down: true };   // how fast the list is being scrolled, pixels a second, and where to
		const moving = () => performance.now() - pace.t < 400;
		/** Entries to be had in hand; dir: at the end below (1) or above (-1), else as the list lies at rest. */
		function aheadRows(dir) {
			const n = ul.children.length;
			const wait = o.wait ? o.wait() / 1000 : 0;
			const row = n ? ul.offsetHeight / n : 150;
			const fast = dir && moving() && pace.down === dir > 0 ? pace.v / Math.max(40, row) : 0;   // rows a second, only where it goes
			return Math.round(Math.min(AHEAD_MAX, Math.max(AHEAD + 30 * wait, fast * wait * 1.5)));
		}
		function ahead(dir) {
			const n = ul.children.length;
			return Math.max(view().height * 1.5, n ? aheadRows(dir) * (ul.offsetHeight / n) : 0);
		}
		function wantMore() {
			if (busy || !o.more() || ul.offsetParent === null) {
				return false;
			}
			const v = view();
			return foot.getBoundingClientRect().top < v.bottom + ahead(1);
		}
		// the list a window further down (1.1.1.6): the part above loads as the top comes near
		function wantLess() {
			if (busy || !o.less || !o.less() || ul.offsetParent === null) {
				return false;
			}
			const v = view();
			return ul.getBoundingClientRect().top > v.top - ahead(-1);
		}
		/*
		 * WHERE THE READER GOES COMES FIRST (1.3.3.22, Jo, Mac, "Videos": the list once stood still at "Loading …"). Up to then
		 * the end above was looked at first, whichever way the list moved. One part at a time is loaded – so while scrolling
		 * down after a rest (the rows far above had been dropped) it fetched those again first, and that part then waited
		 * for the list to rest before going in: as long as the reader went on, nothing came below, until the end was
		 * reached. His times showed it: "50 candidates" is a part above. So: while the list moves, only the end it moves to;
		 * at rest both, the one below first. Test: tests/ui/list_onward.js.
		 */
		const goes = (dir) => !moving() || pace.down === dir > 0;
		async function next() {
			if (goes(-1) && !(goes(1) && wantMore()) && wantLess()) {
				busy = true;
				try {
					await o.loadTop();
				} finally {
					busy = false;
				}
				requestAnimationFrame(next);
				return;
			}
			if (!goes(1) || !wantMore()) {
				return;
			}
			busy = true;
			btn.hidden = true;
			note.hidden = false;
			try {
				await o.load();
			} finally {
				busy = false;
				note.hidden = true;
			}
			if (o.failed && o.failed()) {
				btn.textContent = o.retryText;
				btn.hidden = !o.more();
				return;
			}
			requestAnimationFrame(next);   // still near the end (a fast scroll, a short part): on
		}
		btn.addEventListener('click', (e) => {
			e.stopImmediatePropagation();
			btn.hidden = true;
			next();
		}, true);
		new IntersectionObserver((ents) => {
			if (ents.some((x) => x.isIntersecting)) {
				next();
			}
		}, { root: sc, rootMargin: '0px 0px 5000px 0px' }).observe(foot);   // this only wakes next(), how far ahead is decided in ahead()
		let scrollT = 0;
		let restT = 0;
		(sc || window).addEventListener('scroll', () => {
			const now = performance.now();
			const y = sc ? sc.scrollTop : window.scrollY;
			if (now - pace.t > 90) {
				// a jump (rows dropped above, a letter of the A–Z bar) is no scrolling: counted as such, it asked for 150
				// entries again right after the list had been tidied, to and fro
				const d = Math.abs(y - pace.y);
				pace.v = now - pace.t < 1000 && d < view().height * 2 ? d / (now - pace.t) * 1000 : 0;
				pace.down = y === pace.y ? pace.down : y > pace.y;
				pace.y = y;
				pace.t = now;
			}
			if (!busy && (o.more() || (o.less && o.less()))) {
				if (!scrollT) {   // at most every 120 ms – not only after scrolling stopped (held arrow key)
					scrollT = setTimeout(() => {
						scrollT = 0;
						next();
					}, 120);
				}   // moved within the margin: the observer says nothing new
			}
			clearTimeout(restT);
			restT = setTimeout(next, 450);   // come to rest: now the other end too
		}, { passive: true });

		// far rows emptied
		function park(li) {
			if (li.fxParked || !li.isConnected || li.classList.contains('fx-swipe-busy') || li.contains(document.activeElement)) {
				return;
			}
			const h = li.offsetHeight;
			if (!h) {
				return;
			}
			const frag = document.createDocumentFragment();
			while (li.firstChild) {
				frag.appendChild(li.firstChild);
			}
			li.fxParked = frag;
			li.style.height = h + 'px';
			li.classList.add('fx-parked');
		}
		function unpark(li) {
			if (!li || !li.fxParked) {
				return;
			}
			li.appendChild(li.fxParked);
			li.fxParked = null;
			li.style.height = '';
			li.classList.remove('fx-parked');
			if (o.onBack) {
				o.onBack(li);
			}
		}
		const far = new IntersectionObserver((ents) => {
			const many = ul.children.length > PARK_FROM;
			ents.forEach((x) => {
				if (x.isIntersecting) {
					unpark(x.target);
				} else if (many) {
					park(x.target);
				}
			});
		}, { root: sc, rootMargin: KEEP + ' 0px' });
		const seen = new WeakSet();
		function watchRows() {
			for (const li of ul.children) {
				if (!seen.has(li) && li.dataset && li.dataset.path) {
					seen.add(li);
					far.observe(li);
				}
			}
		}
		let checkT = 0;
		function check() {
			btn.hidden = true;
			clearTimeout(checkT);
			checkT = setTimeout(next, 0);
		}
		new MutationObserver((muts) => {
			// rows taken out of the list (a new search): no longer watched – the watcher kept every row
			// ever shown alive, with its pictures (1.1.2.21, Jo: the app grew slower while browsing)
			muts.forEach((mu) => mu.removedNodes.forEach((n) => {
				if (n.nodeType === 1 && !n.isConnected) {
					far.unobserve(n);
					seen.delete(n);   // back in a list later: watched again
				}
			}));
			watchRows();
			check();
		}).observe(ul, { childList: true });
		watchRows();
		return {
			check,
			aheadRows,
			/** The reader goes on downwards and the entries in hand there run short. */
			onward: () => moving() && pace.down && o.more() && foot.getBoundingClientRect().top < view().bottom + ahead(1),
			unpark,
			unparkAll() {
				for (const li of ul.children) {
					unpark(li);
				}
			},
		};
	};

	/*
	 * A row of the list brought into sight – one way for the app and the Nextcloud page (1.1.0.57):
	 * the arrow keys move the marker along the list. scrollIntoView knew nothing of the head that stays
	 * at the top (search field, title bar): the row it showed sat under it. Here the visible part starts
	 * below that head; the first row scrolls the list to its very top (count, chips and progress show).
	 *
	 * What lies over the list is known HERE only (1.3.3.12, Jo: a card slid behind the filter and filing line – every
	 * way to a row had worked out "the top" by itself and knew the head alone): above, the head and the line that
	 * stays below it; below, the music bar or the page's foot. Something new that stays over the list goes in here –
	 * never into a caller (tools/code_check.js, kind "edge", reports those).
	 */
	window.FundusRows = (function () {
		function scroller(el) {
			for (let n = el.parentElement; n; n = n.parentElement) {
				const o = getComputedStyle(n).overflowY;
				if (/(auto|scroll)/.test(o) && n.scrollHeight > n.clientHeight + 1) {
					return n;
				}
			}
			return document.scrollingElement || document.documentElement;
		}
		const seen = (q) => [...document.querySelectorAll(q)].filter((el) => !el.hidden && el.offsetHeight > 0);
		const HEAD = '.fa-main:not([hidden]) .fa-head';
		const LINE = '.fa-main:not([hidden]) .fa-chips-stick';
		const FOOT = '.fa-mini, .fa-pickbar';
		/** Where rows begin to be seen, on the screen: below all that stays at the top. */
		function top() {
			const head = seen(HEAD).reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
			// its height, not its place: at the list's start the line may still stand further down
			return seen(LINE).reduce((m, el) => m + el.offsetHeight, head);
		}
		/** … and where they end. */
		function bottom() {
			return seen(FOOT).reduce((m, el) => Math.min(m, el.getBoundingClientRect().top), window.innerHeight);
		}
		function show(li, first, smooth) {
			const sc = scroller(li);
			const win = sc === document.scrollingElement || sc === document.documentElement;
			if (first) {
				sc.scrollTop = 0;
				return;
			}
			const gap = 8;
			const from = Math.max(win ? 0 : sc.getBoundingClientRect().top, top()) + gap;
			const till = Math.min(win ? window.innerHeight : sc.getBoundingClientRect().bottom, bottom()) - gap;
			const r = li.getBoundingClientRect();
			let to = null;
			if (r.top < from) {
				to = sc.scrollTop - (from - r.top);
			} else if (r.bottom > till) {
				to = sc.scrollTop + Math.min(r.bottom - till, r.top - from);   // a row taller than the view: its top
			}
			if (to !== null) {
				// smooth (1.1.1.65, Jo: the music moving on to the next title in the list glides there)
				window.FundusScroll.to(sc, to, !!smooth);
			}
		}
		return { show, top, bottom };
	}());

	/*
	 * Marking the searched words – one set of rules for the app and the Nextcloud page (1.1.0.42;
	 * before, each had its own copy): words of 2 letters and more, and their longer forms; * = any
	 * letters/digits, ? = one; between the words of a phrase any separator (spaces, punctuation,
	 * line breaks, hyphens/dashes/slashes: "long-term" = "long term", 1.1.0.13). No innerHTML.
	 */
	window.FundusMarks = (function () {
		function regex(words) {
			const ws = (words || []).filter((w) => w && w.length >= 2);
			if (!ws.length) {
				return null;
			}
			const esc = ws.map((w) => w.replace(/[.+^${}()|[\]\\]/g, '\\$&')
				.replace(/(?:[\s\-\u2010-\u2015/_]|\\\.)+/g, '[^\\p{L}\\p{N}]+')   // "1_2_6_6" also marks "1.2.6.6" (1.2.6.7)
				.replace(/\*/g, '[\\p{L}\\p{N}._-]*').replace(/\?/g, '[\\p{L}\\p{N}._-]'));
			return new RegExp('(' + esc.join('|') + ')[\\p{L}\\p{N}]*', 'giu');
		}
		/** Puts text into node with the words marked; returns the <mark> elements. */
		function into(node, text, words) {
			const re = regex(words);
			const found = [];
			if (!re) {
				node.textContent = text;
				return found;
			}
			let last = 0;
			let m;
			while ((m = re.exec(text)) !== null) {
				if (m.index > last) {
					node.appendChild(document.createTextNode(text.slice(last, m.index)));
				}
				const mk = document.createElement('mark');
				mk.textContent = m[0];
				node.appendChild(mk);
				found.push(mk);
				last = m.index + m[0].length;
				if (m[0].length === 0) {
					re.lastIndex++;
				}
			}
			if (last < text.length) {
				node.appendChild(document.createTextNode(text.slice(last)));
			}
			return found;
		}
		/**
		 * The words marked in a page that is there already (a mail's HTML, 1.1.1.137): earlier marks of
		 * this kind away, then every text node outside script / style split around the words.
		 * Returns the <mark> elements in page order.
		 */
		function dom(root, words) {
			root.querySelectorAll('mark.fx-dm').forEach((mk) => {
				const p = mk.parentNode;
				while (mk.firstChild) {
					p.insertBefore(mk.firstChild, mk);
				}
				p.removeChild(mk);
				p.normalize();
			});
			const found = [];
			const re = regex(words);
			if (!re) {
				return found;
			}
			const doc = root.ownerDocument;
			const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
				acceptNode: (n) => (n.parentNode && /^(SCRIPT|STYLE|TITLE|TEXTAREA)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
			});
			const nodes = [];
			let n;
			while ((n = walker.nextNode())) {
				nodes.push(n);
			}
			nodes.forEach((t) => {
				const text = t.nodeValue;
				re.lastIndex = 0;
				let m;
				let last = 0;
				const frag = doc.createDocumentFragment();
				let any = false;
				while ((m = re.exec(text)) !== null) {
					if (m[0].length === 0) {
						re.lastIndex++;
						continue;
					}
					any = true;
					if (m.index > last) {
						frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
					}
					const mk = doc.createElement('mark');
					mk.className = 'fx-dm';
					mk.textContent = m[0];
					frag.appendChild(mk);
					found.push(mk);
					last = m.index + m[0].length;
				}
				if (any) {
					if (last < text.length) {
						frag.appendChild(doc.createTextNode(text.slice(last)));
					}
					t.parentNode.replaceChild(frag, t);
				}
			});
			return found;
		}
		return { regex, into, dom };
	}());

