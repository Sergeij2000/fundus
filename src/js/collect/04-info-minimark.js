//@@ collect.js – photo info panel, MiniMark versions
	/*
	 * The (i) panel of a photo or video (1.1.0.17) – one rendering for the app's viewer and the
	 * Nextcloud page: date and place on top, then camera, lens, exposure, size. d: /api/exif, plus
	 * duration/width/height a video element knows. tr: the caller's translate function.
	 */
	window.FundusExif = (function () {
		const num = (v, digits) => Number(v).toLocaleString(undefined, { maximumFractionDigits: digits });
		const bytes = (n) => (n >= 1048576 ? num(n / 1048576, 1) + ' MB' : n >= 1024 ? num(n / 1024, 0) + ' KB' : n + ' B');
		const dur = (s) => {
			s = Math.round(s);
			const h = Math.floor(s / 3600);
			const m = Math.floor((s % 3600) / 60);
			const ss = String(s % 60).padStart(2, '0');
			return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
		};
		function render(box, d, tr) {
			box.textContent = '';
			const el = (tag, cls, text) => {
				const n = document.createElement(tag);
				if (cls) {
					n.className = cls;
				}
				if (text !== undefined) {
					n.textContent = text;
				}
				return n;
			};
			const taken = d.taken ? new Date(d.taken) : null;
			const when = taken && !isNaN(taken) ? taken : null;
			box.appendChild(el('div', 'fx-exif-date', when
				? when.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
				: (d.name || '')));
			if (d.lat !== undefined && d.lon !== undefined) {
				const pl = el('div', 'fx-exif-place');
				pl.appendChild(document.createTextNode((d.place || (num(d.lat, 5) + ', ' + num(d.lon, 5))) + (d.alt !== undefined ? ' · ' + num(d.alt, 0) + ' m' : '') + ' · '));
				const a = el('a', '', tr('Map'));
				a.href = 'https://www.openstreetmap.org/?mlat=' + d.lat + '&mlon=' + d.lon + '#map=16/' + d.lat + '/' + d.lon;
				a.target = '_blank';
				a.rel = 'noopener noreferrer';
				pl.appendChild(a);
				box.appendChild(pl);
			}
			const rows = [];
			if (d.camera) {
				rows.push([tr('Camera'), d.camera]);
			}
			if (d.lens) {
				// "iPhone 16 Pro back triple camera 6.765mm f/1.78": the camera's name is above already
				const lens = d.camera && d.lens.toLowerCase().startsWith(d.camera.toLowerCase()) ? d.lens.slice(d.camera.length).trim() : d.lens;
				rows.push([tr('Lens'), lens]);
			}
			const exp = [];
			if (d.fnumber) {
				exp.push('f/' + num(d.fnumber, 1));
			}
			if (d.exposure) {
				exp.push(d.exposure < 1 ? '1/' + Math.round(1 / d.exposure) + ' s' : num(d.exposure, 1) + ' s');
			}
			if (d.iso) {
				exp.push('ISO ' + d.iso);
			}
			if (exp.length) {
				rows.push([tr('Exposure'), exp.join(' · ')]);
			}
			if (d.focal) {
				rows.push([tr('Focal length'), num(d.focal, 1) + ' mm' + (d.focal35 ? ' (' + tr('{n} mm full frame', { n: d.focal35 }) + ')' : '')]);
			}
			if (d.duration) {
				rows.push([tr('Duration'), dur(d.duration)]);
			}
			const dims = d.width && d.height ? d.width + ' × ' + d.height : '';
			rows.push([tr('Size'), [dims, d.size ? bytes(d.size) : ''].filter(Boolean).join(' · ')]);
			if (!when && d.mtime) {
				rows.push([tr('Changed'), new Date(d.mtime * 1000).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })]);
			}
			const tbl = el('div', 'fx-exif-rows');
			rows.filter((r) => r[1]).forEach(([k, v]) => {
				const r = el('div', 'fx-exif-row');
				r.append(el('span', 'fx-exif-k', k), el('span', 'fx-exif-v', v));
				tbl.appendChild(r);
			});
			box.appendChild(tbl);
			if (!d.camera && !d.taken && String(d.mime || '').startsWith('image/')) {
				box.appendChild(el('div', 'fx-exif-none', tr('No photo data in this file.')));
			}
		}
		return { render };
	}());

	window.FundusMiniMark = (function () {
		const KEY = 'fundus.minimark.synced';   // the Fundus version MiniMark was refreshed for
		let running = null;   // the check going on just now
		let taking = null;    // a newer version being taken just now (only this is worth waiting for)
		async function reg(url) {
			const sw = navigator.serviceWorker;
			return sw ? sw.getRegistration(new URL(url, location.href).href) : null;
		}
		/** Takes a fetched version at once; resolves true when it is in charge (false: failed or ms over). */
		function take(w, ms) {
			try {
				w.postMessage('SKIP_WAITING');
			} catch (e) {
				// gone meanwhile
			}
			return new Promise((resolve) => {
				const done = () => w.state === 'activated' || w.state === 'redundant';
				if (done()) {
					resolve(w.state === 'activated');
					return;
				}
				const t = setTimeout(() => resolve(false), ms);
				w.addEventListener('statechange', () => {
					if (done()) {
						clearTimeout(t);
						resolve(w.state === 'activated');
					}
				});
			});
		}
		/**
		 * Looks for a newer MiniMark on the server and takes it. Resolves true when the newest version
		 * is in charge, false without a MiniMark store (never opened on this device: nothing to refresh).
		 */
		function check(url) {
			if (!url) {
				return Promise.resolve(false);
			}
			if (running) {
				return running;
			}
			running = (async () => {
				try {
					const r = await reg(url);
					if (!r) {
						return false;
					}
					await r.update().catch(() => {});
					const w = r.installing || r.waiting;
					if (!w) {
						return true;
					}
					taking = take(w, 30000);
					try {
						return await taking;
					} finally {
						taking = null;
					}
				} catch (e) {
					return false;
				} finally {
					running = null;
				}
			})();
			return running;
		}
		/** At the start: once per Fundus version (a new package may bring a new MiniMark). */
		function sync(url, version) {
			let done = '';
			try {
				done = localStorage.getItem(KEY) || '';
			} catch (e) {
				// no storage: refresh every start
			}
			if (!url || done === version) {
				return;
			}
			check(url).then((ok) => {
				if (ok) {
					try {
						localStorage.setItem(KEY, version);
					} catch (e) {
						// next start again
					}
				}
			});
		}
		/**
		 * Before a MiniMark frame: only while a newer MiniMark is being taken just now (first start of
		 * a new Fundus version, and only when there is one) – a promise to wait for, at most ms.
		 * Otherwise (the usual case) null: load at once, without any extra step.
		 */
		function ready(url, ms) {
			// Not for the check itself (asking the server whether there is a newer MiniMark): that can
			// take seconds on the iPhone – every clip opened meanwhile waited the full 1.5 s (1.0.3.49–57)
			if (!taking) {
				return null;
			}
			return Promise.race([taking.catch(() => {}), new Promise((resolve) => setTimeout(resolve, ms || 1500))]);
		}
		/**
		 * The progress while MiniMark opens a file (app viewer, MiniMark on the Fundus page; design "B",
		 * Jo 1.0.4.74): a ring in the middle with the percentage and the step below it –
		 * "Loading" (gold) while the file comes from the server (MiniMark's {progress}), then
		 * "Building" (green) while MiniMark builds a big document ({build}, MiniMark 1.3.9.22 on),
		 * then "Finishing" (green, turning arc) for its last steps ({finish}, MiniMark 1.3.9.25 on).
		 * Gone when MiniMark shows the file (done) – at the latest after 60 s.
		 * Before the first report (and for files that send none, e.g. from the cache and small)
		 * the same card with a turning arc, appearing after 0.25 s by itself (it turns even while
		 * MiniMark keeps the page busy). labels: {load, build, finish, cancel, onCancel, pause, resume, paused, onPause}.
		 */
		function bar(box, labels) {
			labels = labels || {};
			/*
			 * One card from the start (1.0.4.78): until MiniMark reports how far it is, an arc turns in
			 * the ring ("Laden"); with the first report the same ring shows the percentage. Before, a
			 * spinner showed first and the card replaced it – a visible jump on big files.
			 */
			const R = 30;
			const C = 2 * Math.PI * R;
			const ring = document.createElement('div');
			ring.className = 'fx-mmring fx-mmring-wait';
			ring.setAttribute('role', 'progressbar');
			ring.setAttribute('aria-valuemin', '0');
			ring.setAttribute('aria-valuemax', '100');
			ring.innerHTML = '<svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">'
				+ '<circle class="fx-mmring-bg" cx="36" cy="36" r="' + R + '"/>'
				+ '<circle class="fx-mmring-fg" cx="36" cy="36" r="' + R + '" transform="rotate(-90 36 36)"'
				+ ' stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * 0.72).toFixed(1) + '"/>'
				+ '<text class="fx-mmring-pc" x="36" y="41" text-anchor="middle"></text></svg>'
				+ '<div class="fx-mmring-step"></div>';
			const fg = ring.querySelector('.fx-mmring-fg');
			const pc = ring.querySelector('.fx-mmring-pc');
			const step = ring.querySelector('.fx-mmring-step');
			step.textContent = labels.load || '';
			// a way out of a slow or hanging download (1.2.4.8, Jo): "Pause"/"Resume" (where the page runs
			// the download itself: labels.onPause) and "Cancel" in the card, shown softly once it has taken
			// 2 s – quick ones never show them. What they do is the page's.
			let pz = null;
			const btn = (text, fn) => {
				const x = document.createElement('button');
				x.type = 'button';
				x.className = 'fx-mmring-x';
				x.textContent = text;
				x.addEventListener('click', (e) => {
					e.stopPropagation();
					fn();
				});
				return x;
			};
			if (labels.onPause || labels.onCancel) {
				const row = document.createElement('div');
				row.className = 'fx-mmring-btns';
				if (labels.onPause) {
					pz = btn(labels.pause || 'Pause', labels.onPause);
					pz.classList.add('fx-mmring-pz');
					row.appendChild(pz);
				}
				if (labels.onCancel) {
					row.appendChild(btn(labels.cancel || 'Cancel', labels.onCancel));
				}
				ring.appendChild(row);
				setTimeout(() => ring.classList.add('fx-mmring-slow'), 2000);
			}
			box.appendChild(ring);
			let phase = '';
			const t0 = Date.now();
			const show = (ph, done, total) => {
				if (!(total > 0)) {
					return;   // size unknown: the arc keeps turning
				}
				if (phase === 'finish') {
					return;   // a late report: MiniMark is already finishing
				}
				const v = Math.max(0, Math.min(100, Math.round(done / total * 100)));
				const waiting = ring.classList.contains('fx-mmring-wait');
				// small files arrive in one go: a ring jumping to 100 % would only flicker – keep turning
				if (waiting && ph === 'load' && (v >= 100 || Date.now() - t0 < 250)) {
					return;
				}
				if (ph !== phase || waiting) {
					// a new step starts where it is, without sliding back from where the last one ended
					phase = ph;
					ring.classList.remove('fx-mmring-wait');
					ring.classList.toggle('fx-mmring-build', ph === 'build');
					step.textContent = ph === 'build' ? (labels.build || '') : (labels.load || '');
					fg.style.transition = 'none';
					fg.setAttribute('stroke-dashoffset', (C * (1 - v / 100)).toFixed(1));
					void fg.getBoundingClientRect();
					fg.style.transition = '';
				}
				fg.setAttribute('stroke-dashoffset', (C * (1 - v / 100)).toFixed(1));
				pc.textContent = v + ' %';
				ring.setAttribute('aria-valuenow', String(v));
				ring.setAttribute('aria-valuetext', step.textContent + ' ' + v + ' %');
			};
			let t = 0;
			const done = () => {
				clearTimeout(t);
				ring.remove();
			};
			t = setTimeout(done, 60000);
			return {
				// paused (by hand, or the connection broke – why): the ring stands, the button says "Resume";
				// it stays however long the pause takes
				paused(on, why) {
					ring.classList.toggle('fx-mmring-paused', on);
					ring.classList.add('fx-mmring-slow');
					if (pz) {
						pz.textContent = on ? (labels.resume || 'Resume') : (labels.pause || 'Pause');
					}
					step.textContent = on ? (why || labels.paused || '') : (phase === 'build' ? (labels.build || '') : (labels.load || ''));
					clearTimeout(t);
					if (!on) {
						t = setTimeout(done, 60000);
					}
				},
				progress(loaded, total) {
					if (phase === 'build') {
						return;   // a late report of the reading: the building is already on
					}
					show('load', loaded, total);
					// every report gives another minute: a big file still coming keeps its ring (1.1.2.91)
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				build(doneN, total) {
					show('build', doneN, total);
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				// MiniMark's last steps after the build ({finish}, 1.3.9.25): no percentage – the arc turns
				// again in the green ring, "Finishing"
				finish() {
					phase = 'finish';
					ring.classList.add('fx-mmring-build', 'fx-mmring-wait');
					step.textContent = labels.finish || '';
					pc.textContent = '';
					fg.style.transition = 'none';
					fg.setAttribute('stroke-dashoffset', (C * 0.72).toFixed(1));
					void fg.getBoundingClientRect();
					fg.style.transition = '';
					ring.removeAttribute('aria-valuenow');
					ring.setAttribute('aria-valuetext', step.textContent);
					clearTimeout(t);
					t = setTimeout(done, 60000);
				},
				done,
			};
		}
		/*
		 * Resolves once the page has been drawn (two frames on) – the frame with MiniMark goes in only
		 * then (1.0.4.70). A file opened a second time comes from the cache: MiniMark loaded and built
		 * it in one go, before the page had drawn even once since the spinner was put in – Safari then
		 * never showed the spinner (it can turn on its own only once it has been drawn). At most 120 ms.
		 */
		function painted() {
			return new Promise((resolve) => {
				const t = setTimeout(resolve, 120);
				requestAnimationFrame(() => requestAnimationFrame(() => {
					clearTimeout(t);
					resolve();
				}));
			});
		}
		/*
		 * Esc inside MiniMark (the frame has the keys) goes back to the list – while reading, and only
		 * when MiniMark itself did nothing with it: no find bar (findOpen), no dialog of its own open,
		 * not editing (editing() – leaving that stays with the tick). Same-origin frame: listened to
		 * from outside, MiniMark needs nothing for it.
		 */
		function escBack(frame, o) {
			let win;
			try {
				win = frame.contentWindow;
			} catch (e) {
				return;
			}
			if (!win) {
				return;
			}
			win.addEventListener('keydown', (e) => {
				if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
					return;
				}
				try {
					if (o.editing() || o.findOpen() || win.document.querySelector('dialog[open]')) {
						return;
					}
				} catch (err) {
					return;
				}
				e.preventDefault();
				o.close();
			});
		}
		/*
		 * The help (help/help.<lang>.html via /api/help, in Fundus' language) into box – once; get(path)
		 * is the page's or the app's own request function (it returns the parsed JSON).
		 */
		async function help(box, get, failText) {
			if (box.dataset.loaded === '1') {
				return;
			}
			try {
				const d = await get('/api/help');
				if (!d || !d.html) {
					throw new Error('empty');
				}
				box.innerHTML = d.html;   // our own file from the app folder
				box.dataset.loaded = '1';
				// the buttons the text names, as small pictures (1.2.1.3, Jo): the icon of the real button
				// on this page – <span data-btn="app-id page-id"> – so the help never shows a stale one;
				// a button this page does not have leaves nothing behind
				box.querySelectorAll('[data-btn]').forEach((m) => {
					let src = null;
					for (const id of m.dataset.btn.split(/\s+/)) {
						const b = id ? document.getElementById(id) : null;
						if (b && b.querySelector('svg')) {
							src = b;
							break;
						}
					}
					if (!src) {
						m.remove();
						return;
					}
					const svg = src.querySelector('svg').cloneNode(true);
					svg.removeAttribute('id');
					svg.setAttribute('aria-hidden', 'true');
					svg.setAttribute('width', '15');
					svg.setAttribute('height', '15');
					m.textContent = '';
					m.appendChild(svg);
					m.classList.add('fx-hbtn');
					m.setAttribute('role', 'img');
					m.setAttribute('aria-label', src.getAttribute('aria-label') || '');
				});
				// table of contents and cross references: scroll within the help, never touch the
				// address (the Nextcloud page keeps its state in location.hash)
				box.addEventListener('click', (e) => {
					const a = e.target.closest('a[href^="#"]');
					if (!a) {
						return;
					}
					e.preventDefault();
					const t = box.querySelector(a.getAttribute('href'));
					if (t) {
						t.scrollIntoView({ behavior: 'smooth', block: 'start' });
					}
				});
			} catch (e) {
				box.textContent = failText;
			}
		}
		/*
		 * The keys go to the document at once: once MiniMark shows the file, the keys (arrows, page keys,
		 * space, Home/End) scroll the text without a click into it first. MiniMark itself knows where that
		 * is in each of its views (reading, source, pages; reading and editing): it is asked with
		 * {mmFundus:{focusDoc:true}} (MiniMark 1.4.0.14) – Fundus no longer guesses its elements. Not when
		 * something in MiniMark already has the focus (a click, the find bar), unless force.
		 */
		function focusDoc(frame, force) {
			try {
				const d = frame.contentDocument;
				if (!force && d && d.hasFocus() && d.activeElement && d.activeElement !== d.body) {
					return;
				}
				frame.focus();
				frame.contentWindow.postMessage({ mmFundus: { focusDoc: true } }, location.origin);
			} catch (e) {
				// not reachable
			}
		}
		/*
		 * The keys to what the app's PDF and text viewer show (1.1.0.56): its scrolling box gets the
		 * focus, so the arrow keys, page keys and space scroll it (MiniMark: focusDoc above, which asks
		 * MiniMark). Without it the keys scrolled the list behind the viewer, or nothing.
		 */
		function focusBox(box, frame) {
			if (!box) {
				return;
			}
			if (!box.hasAttribute('tabindex')) {
				box.tabIndex = -1;
				box.style.outline = 'none';   // no focus ring around the whole page
			}
			if (frame) {
				frame.focus();
			}
			box.focus({ preventScroll: true });
		}
		/*
		 * Opened from a Fundus search (1.1.0.12): MiniMark starts with its find bar open and the search
		 * word in it – as the PDF and text viewers do. The keys stay with the document (arrows scroll):
		 * once MiniMark reports the bar open, the focus goes back from its field to the text.
		 */
		function autoFind(frame, text) {
			text = String(text || '').trim();   // with its quotes (MiniMark 1.4.0.7: Fundus' rules)
			if (!text || !frame.contentWindow) {
				return false;
			}
			frame.fxAutoFind = true;
			frame.contentWindow.postMessage({ mmFundus: { find: true, text } }, location.origin);
			return true;
		}
		/**
		 * A device with a mouse or trackpad (and so a keyboard): the find field may take the cursor.
		 * On a phone or tablet that would bring up the on-screen keyboard over the text.
		 */
		function keyboardFirst() {
			return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
		}
		/**
		 * MiniMark reported {find} after an autoFind. With a keyboard the cursor stays in the find field
		 * (1.1.0.54: Enter / Shift+Enter go to the next / previous place at once); on a phone or tablet the
		 * focus goes back to the text (no on-screen keyboard).
		 */
		function findReported(frame, open) {
			// the find bar closed (Esc, ×): MiniMark gives the keys back to the text itself (1.4.0.14)
			if (!open) {
				return;
			}
			if (frame && frame.fxAutoFind && open) {
				frame.fxAutoFind = false;
				setTimeout(() => {
					if (!keyboardFirst()) {
						focusDoc(frame, true);
						return;
					}
					try {
						const q = frame.contentDocument.getElementById('q');
						if (q) {
							frame.focus();
							q.focus({ preventScroll: true });
							q.select();
						}
					} catch (e) {
						// not reachable
					}
				}, 0);
			}
		}
		return { check, sync, ready, bar, painted, escBack, help, focusDoc, focusBox, autoFind, findReported, keyboardFirst };
	}());

