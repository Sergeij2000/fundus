//@@ app.js – language, diagnosis, start of the app
	/*
	 * Language (account menu): automatic (German only when Nextcloud and this device speak German),
	 * German or English – kept on the server for the user; the page is loaded anew in it.
	 */
	function langUi() {
		const cur = document.body.dataset.langChoice || 'auto';
		document.querySelectorAll('.fa-langseg button[data-lang]').forEach((b) => {
			const on = b.dataset.lang === cur;
			b.classList.toggle('fa-on', on);
			b.setAttribute('aria-checked', on ? 'true' : 'false');
		});
	}




	/*
	 * Manage Fundus+: the Nextcloud address for the iOS shortcut (without https://). The copy sign
	 * next to it and "Load the iOS shortcut" both put it into the clipboard, with a message (1.0.4.60).
	 */
	function srvAddrSetup(box, link) {
		if (!box) {
			return;
		}
		const addr = box.querySelector('.fx-srv-addr');
		// the server gives the address; when it came empty (1.2.2.5, Jo: an empty field on the iPad) the
		// page's own address stands in – the same: host and Nextcloud's folder, without https://
		if (!addr.value.trim()) {
			addr.value = location.host + (D.root || '');
		}
		const copy = () => {
			if (copyNow(addr.value, box)) {
				toast(tr('Server address copied: {addr}', { addr: addr.value }));
			}
		};
		addr.addEventListener('focus', () => addr.select());
		box.querySelector('.fx-srv-copy').addEventListener('click', copy);
		if (link) {
			link.addEventListener('click', copy);   // the download goes on as usual
		}
	}

	/*
	 * Another language restarts Fundus (1.1.2.38, Jo: content could be lost unexpectedly): asked
	 * first – music stops, MiniMark's unsaved changes and a link being collected are gone.
	 */
	function langAsk(lang) {
		if (lang === (document.body.dataset.langChoice || 'auto')) {
			return;
		}
		askOpen({
			title: tr('Restart Fundus?'),
			text: tr('Fundus starts anew in the other language. Music stops, and what is not saved yet – changes in MiniMark, a link being collected – is lost.'),
			go: tr('Restart'),
			keep: tr('Cancel'),
			onGo: () => langSet(lang),
		});
	}

	async function langSet(lang) {
		const before = document.body.dataset.langChoice || 'auto';
		if (lang === before) {
			return;
		}
		// shown at once (as the filters); back if the server refuses
		document.body.dataset.langChoice = lang;
		langUi();
		try {
			await window.FundusSend.push(() => apiPost('/api/lang', { lang }));   // in order (1.1.1.51)
		} catch (e) {
			document.body.dataset.langChoice = before;
			langUi();
			toast(tr('No connection to the server.'));
			return;
		}
		try {
			if (window.caches) {
				const names = await caches.keys();
				await Promise.all(names.filter((n) => n.startsWith('fundus-app-')).map((n) => caches.delete(n)));
			}
		} catch (e) {
			// the page comes fresh anyway
		}
		pageAnew(location.pathname + '?fresh=' + Date.now());
	}

	async function logout() {
		const d = deviceGet();
		deviceForget();
		if (d) {
			// the device password goes on the server too (else it would stay in Nextcloud's device list)
			await fetch(D.root + '/ocs/v2.php/core/apppassword?format=json', {
				method: 'DELETE',
				credentials: 'omit',
				cache: 'no-store',
				headers: { Authorization: basic(d), 'OCS-APIREQUEST': 'true', Accept: 'application/json' },
			}).catch(() => {});
		}
		const t = await csrf().catch(() => '');
		await pdfKeptClear();   // the PDFs kept on the device (1.2.4.7)
		await swClear();
		location.href = D.root + '/index.php/logout?requesttoken=' + encodeURIComponent(t);
	}

	/**
	 * MiniMark (same origin, embedded) speaks the language Fundus speaks: it reads its language from
	 * its own setting md-editor.lang – set here before any MiniMark frame opens (viewer, note,
	 * document clip). The standalone MiniMark lives on another address and is not touched.
	 */
	/*
	 * MiniMark's measuring aid (&diag=1: page, visible area and document positions live in a
	 * corner) for finding display faults on the iPhone. Switched on and off by tapping the version
	 * line in the account menu five times; kept on this device.
	 */
	function mmDiag() {
		try {
			return localStorage.getItem('fundus.mmdiag') === '1';
		} catch (e) {
			return false;
		}
	}

	function mmDiagTap() {
		const now = Date.now();
		mmDiagTap.n = now - (mmDiagTap.t || 0) < 600 ? (mmDiagTap.n || 0) + 1 : 1;
		mmDiagTap.t = now;
		if (mmDiagTap.n < 5) {
			return;
		}
		mmDiagTap.n = 0;
		const on = !mmDiag();
		try {
			localStorage.setItem('fundus.mmdiag', on ? '1' : '0');
		} catch (e) {
			return;
		}
		toast(on ? 'Diag: on (MiniMark, Office, search times)' : 'Diag: off');
		renderChips();   // the count line's tooltip follows at once
		authLogShow();
	}

	function mmLang() {
		const l = document.body.dataset.lang === 'en' ? 'en' : 'de';
		try {
			localStorage.setItem('md-editor.lang', l);
		} catch (e) {
			// MiniMark then follows the device
		}
	}

	/*
	 * Pull to refresh (1.1.2.13, Jo): at the top of the list, a pull down on the results opens a spinner
	 * above them; let go past the mark and the list is loaded anew. One way for every device (1.1.2.15):
	 * the finger on a phone; on a computer two fingers on the trackpad (or the wheel), a gesture that
	 * begins at the top – the swing of a fast scroll up does not count.
	 * In one piece (1.1.2.16, Jo – "a jerk show"): the whole page below the title bar moves with the
	 * pull, getting stiffer the further it goes, the spinner turning in the gap. Let go and it springs
	 * back up in one move (1.1.2.17, Jo: no stop on the way); the loading shows in the count line, the
	 * old list stays in sight until the new one takes its place. Taps, sideways row swipes,
	 * scrolling and an open sheet or viewer stay as they were. A window further down (A–Z bar) is not the top.
	 */
	function initPullRefresh() {
		const ul = $('fa-results');
		const body = ul ? ul.closest('.fa-body') : null;
		if (!body) {
			return;
		}
		const ptr = document.createElement('div');
		ptr.id = 'fa-ptr';
		ptr.className = 'fa-ptr';
		ptr.setAttribute('aria-hidden', 'true');
		ptr.appendChild(document.createElement('span'));
		body.insertBefore(ptr, body.firstChild);
		const HOLD = 56;   // where the spinner stays while loading; also the mark to pass
		const MAX = 140;   // the pull gets stiffer towards this (1.1.8.4, Jo: more give, a bigger bounce)
		let y = 0;          // shown offset
		let raw = 0;        // the pull as made (before stiffening)
		let pulling = false;
		let busy = false;
		const atTop = () => listY() <= 0 && !st.base && !document.documentElement.classList.contains('fx-lock');
		const stiff = (r) => MAX * (1 - Math.exp(-Math.max(0, r) / MAX));
		const paint = (v, spinning) => {
			y = v;
			body.style.transform = v > 0.5 ? 'translate3d(0,' + v.toFixed(1) + 'px,0)' : '';
			ptr.style.opacity = String(Math.min(1, v / HOLD));
			if (!spinning) {
				ptr.firstElementChild.style.transform = 'rotate(' + Math.round(v * 4) + 'deg)';
			}
			ptr.classList.toggle('fa-ptr-armed', v >= HOLD);
		};
		// let go: a spring to the spinner's place (loading) or back to the top
		const spring = (to) => new Promise((done) => {
			body.classList.add('fa-ptr-spring');
			ptr.classList.add('fa-ptr-spring');
			requestAnimationFrame(() => {
				paint(to, busy);
				setTimeout(() => {
					body.classList.remove('fa-ptr-spring');
					ptr.classList.remove('fa-ptr-spring');
					done();
				}, 620);
			});
		});
		let wheelAnim = 0;
		const start = () => {
			pulling = true;
			raw = 0;
			body.classList.remove('fa-ptr-spring');
			ptr.classList.add('fa-ptr-on');
		};
		const letGo = async () => {
			if (!pulling) {
				return;
			}
			pulling = false;
			cancelAnimationFrame(wheelAnim);
			wheelAnim = 0;
			if (Math.max(y, stiff(raw)) < HOLD || busy) {   // the wheel's pull counts where it points, not where the glide is
				await spring(0);
				ptr.classList.remove('fa-ptr-on');
				return;
			}
			busy = true;
			ptr.classList.add('fa-ptr-busy');   // it turns on while the page springs back
			ptr.firstElementChild.style.transform = '';
			const count = () => document.querySelector('#fa-chips .fa-count');
			const back = spring(0).then(() => ptr.classList.remove('fa-ptr-busy', 'fa-ptr-on'));
			const c0 = count();
			if (c0) {
				c0.classList.add('fa-count-busy');
			}
			const t0 = Date.now();
			try {
				await search(false, true);   // quietly: the list in sight stays until the new one is there
			} finally {
				await new Promise((r) => setTimeout(r, Math.max(0, 500 - (Date.now() - t0))));   // long enough to be seen
				const c = count();
				if (c && !st.searching) {
					c.classList.remove('fa-count-busy');
				}
				await back;
				busy = false;
			}
		};
		// the finger (phone, tablet): the page follows it directly
		let y0 = null;
		let x0 = 0;
		ul.addEventListener('touchstart', (e) => {
			y0 = !busy && atTop() && e.touches.length === 1 ? e.touches[0].clientY : null;
			x0 = y0 === null ? 0 : e.touches[0].clientX;
		}, { passive: true });
		ul.addEventListener('touchmove', (e) => {
			if (y0 === null) {
				return;
			}
			const dy = e.touches[0].clientY - y0;
			const dx = Math.abs(e.touches[0].clientX - x0);
			if (!pulling) {
				if (dy < 8 || dx > dy || listY() > 0) {
					if (dy < -8 || dx > 8 || listY() > 0) {
						y0 = null;   // scrolling, or a row swiped sideways: not a pull
					}
					return;
				}
				start();
			}
			e.preventDefault();   // the page does not scroll while the list is pulled
			paint(stiff(dy - 8));
		}, { passive: false });
		const touchEnd = () => {
			y0 = null;
			letGo();
		};
		ul.addEventListener('touchend', touchEnd);
		ul.addEventListener('touchcancel', touchEnd);
		// the trackpad or the wheel (computer): a gesture is a run of wheel events without a pause; its
		// steps come in bursts, so the page glides towards where they point instead of jumping.
		// Lifting the fingers (1.1.2.18, Jo – the page stayed down a while, then sprang): a Mac goes on
		// sending the swing ("momentum") as ever smaller steps, without a pause – a gesture that only
		// fades counts as let go at its first fading steps, and its swing is not a pull any more.
		let wLast = 0;
		let wOk = false;
		let wEnd = 0;
		let wPrev = 0;
		let wFall = 0;
		let wPeak = 0;
		const glide = () => {
			const to = stiff(raw);
			const v = y + (to - y) * 0.25;
			paint(Math.abs(to - v) < 0.3 ? to : v);
			wheelAnim = pulling && Math.abs(to - y) > 0.3 ? requestAnimationFrame(glide) : 0;
		};
		const wheelLetGo = () => {
			clearTimeout(wEnd);
			wOk = false;
			letGo();
		};
		document.addEventListener('wheel', (e) => {
			const now = Date.now();
			const fresh = now - wLast > 250;
			wLast = now;
			const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
			if (fresh) {
				// not the rest of a gesture that already did something (a back swipe, 1.1.2.30)
				wOk = !busy && atTop() && d < 0 && e.target instanceof Node && body.contains(e.target) && !(window.FundusGesture && window.FundusGesture(e).spent);
				wPrev = 0;
				wFall = 0;
				wPeak = 0;
			}
			if (!wOk || Math.abs(e.deltaX) > Math.abs(e.deltaY) || listY() > 0) {
				return;
			}
			const m = Math.abs(d);
			wPeak = Math.max(wPeak, m);
			wFall = d < 0 && m < wPrev ? wFall + 1 : 0;
			wPrev = m;
			if (pulling && wFall >= 3 && m < wPeak * 0.6) {
				wheelLetGo();   // only fading now: the fingers are off
				return;
			}
			if (!pulling) {
				start();
			}
			raw = Math.max(0, raw - d * 0.45);
			if (!wheelAnim) {
				wheelAnim = requestAnimationFrame(glide);
			}
			clearTimeout(wEnd);
			wEnd = setTimeout(wheelLetGo, 160);   // no more events: let go
		}, { passive: true });
	}

	function init() {
		mmLang();
		if (rootGuard()) {   // first: before anything opened at the start adds a step of its own
			return;
		}
		initPullRefresh();
		// links to a map or a Nextcloud page (the photo's place in its details, …) open inside the app (1.1.2.16)
		document.addEventListener('click', (e) => {
			// every link that would leave the app (a new window) stays in it (1.1.2.19); downloads stay downloads
			const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
			// data-external (1.1.2.45, Jo): the one exception – "Open Fundus in Nextcloud" goes to the browser
			if (a && !e.defaultPrevented && a.target === '_blank' && !a.hasAttribute('download') && !a.hasAttribute('data-external') && openLinkInApp(a.href)) {
				e.preventDefault();
			}
		});
		const nojs = $('fa-nojs');
		if (nojs) {
			nojs.remove();
		}
		if (!D.uid && deviceGet() !== null) {
			// the page came signed out: sign in with the device password and load it again (once a minute)
			let tried = 0;
			try {
				tried = Number(sessionStorage.getItem('fundus.devtry')) || 0;
			} catch (e) {
				tried = 0;
			}
			if (Date.now() - tried > 60000) {
				try {
					sessionStorage.setItem('fundus.devtry', String(Date.now()));
				} catch (e) {
					// once anyway
				}
				authLog('start: page signed out');
				bootShow(tr('Signing in …'));
				// Right after the computer wakes up the network is often not there yet (1.1.5.3, Jo: the app
				// came up half drawn, a second start was fine): no network → try again when it is back, or
				// every few seconds, for about half a minute; only then the sign-in screen.
				const until = Date.now() + 30000;
				const attempt = () => deviceSignIn().then((ok) => {
					if (ok) {
						try {
							sessionStorage.setItem('fundus.devwho', '1');   // said once signed in (1.2.3.15)
						} catch (e) {
							// not said
						}
						pageAnew(location.pathname + (location.search ? location.search + '&' : '?') + 'fresh=' + Date.now());
						return;
					}
					if (deviceNoNet && Date.now() < until) {
						authLog('start: no network yet, trying again');
						let done = false;
						const again = () => {
							if (!done) {
								done = true;
								window.removeEventListener('online', again);
								attempt();
							}
						};
						window.addEventListener('online', again);
						setTimeout(again, 3000);
						return;
					}
					bootDone();
					showLogin(true);
				});
				attempt();
				return;
			}
		}
		if (!D.uid) {
			// Signed out while collecting (iPhone shortcut, bookmark, share): after signing in come
			// back to exactly this address – with the page waiting to be collected and the way back
			// to the article (without it the dialog never opened and the tab stayed open).
			if (location.search) {
				try {
					const a = $('fa-login-btn');
					const u = new URL(a.href, location.href);
					u.searchParams.set('redirect_url', location.pathname + location.search);
					a.href = u.pathname + u.search;
				} catch (e) {
					// the plain sign-in stays
				}
			}
			bootDone();
			showLogin(false);
			return;
		}
		authLog('opened, signed in');
		// this browser's account (1.2.3.15): only it may be signed in again silently; a device password
		// of another account kept here goes at once
		try {
			localStorage.setItem(LASTUID, D.uid);
		} catch (e) {
			// not kept
		}
		{
			const kept = deviceStored();
			if (kept && kept.uid !== D.uid) {
				deviceDrop(kept);
			}
		}
		// signed in again silently with the device password: said, with the account (1.2.3.15)
		try {
			if (sessionStorage.getItem('fundus.devwho')) {
				sessionStorage.removeItem('fundus.devwho');
				setTimeout(() => toast(tr('Signed in again as {name}', { name: D.uid })), 800);
			}
		} catch (e) {
			// nothing said
		}
		// the device password, once (not in the way of the first search) – opened for collecting (Fundus+
		// in Safari, which keeps its own sign-in): at once, the page is often closed again within seconds
		// and Safari then never got one (1.2.3.6, Jo: signing in again and again in Fundus+)
		// (read from the address: fromBrowser and backAfter are only set further down)
		setTimeout(deviceEnsure, new URLSearchParams(location.search).get('collect') === '1' ? 0 : 4000);
		$('fa-main').hidden = false;
		load();
		// Opened again inside an album (1.2.3.8, Jo: closed in an album, after the start there was no way
		// back to the music list but another filter): the step before it is made again – the list without
		// the album –, so the back arrow and Back lead out of it as before. Not for a folder: one chosen in
		// the filter is no step (its chip clears it), and it must not get a back arrow.
		if (album() && !new URLSearchParams(location.search).get('collect')) {
			nav.stack.push({ ...f, album: '', albumName: '' });
			nav.pos.push(null);
			nav.snap.push(null);
			updateBack();
		}
		// Last search term and filters come back when the app is opened again.
		$('fa-q').value = f.q || '';
		// a single "?": the table of search inputs instead of a search (1.1.1.100)
		const syntax = window.FundusSyntax ? window.FundusSyntax.attach($('fa-q'), document.querySelector('.fa-search-row'), tr, 'fa-syntax') : null;
		// typing: the field widens over filter and account (CSS .fa-typing), narrower again on leaving it
		// – only where the room is short (1.3.5.16, Jo): beside the two buttons the field has some 300 px in a head of 420, enough
		// for about 28 letters (an ordinary iPhone has 375 to 402). There the buttons stay, so filter and settings are within reach while typing. The head's width is
		// asked, not the window's (in two columns it is the list's), and not the field's (it changes while it widens).
		// Test: checks.js narrow, bar_tap.js.
		const typeWide = () => {
			const hd = document.querySelector('.fa-head');
			const back = hd.querySelector('.fa-backbtn');
			hd.classList.toggle('fa-typing', hd.clientWidth - (back ? back.offsetWidth : 0) < 420);
		};
		$('fa-q').addEventListener('focus', typeWide);
		$('fa-q').addEventListener('blur', () => document.querySelector('.fa-head').classList.remove('fa-typing'));
		// With a mouse (computer, iPad with trackpad) there is no keyboard to put away (1.2.3.4, Jo): the
		// field gets narrow again once the mouse moves on to the list or the viewer – after a short pause,
		// so a quick pass over the edge does not flicker. The field keeps the focus: typing on (or a click
		// into it) widens it again. Fingers stay as they are – there the keyboard going away does it.
		{
			const head = document.querySelector('.fa-head');
			let narrowT = 0;
			document.addEventListener('pointermove', (e) => {
				if (e.pointerType !== 'mouse' || !head.classList.contains('fa-typing')) {
					return;
				}
				if (head.contains(e.target)) {
					clearTimeout(narrowT);
					narrowT = 0;
				} else if (!narrowT) {
					narrowT = setTimeout(() => {
						narrowT = 0;
						head.classList.remove('fa-typing');
					}, 300);
				}
			}, { passive: true });
			const widen = () => {
				clearTimeout(narrowT);
				narrowT = 0;
				if (document.activeElement === $('fa-q')) {
					typeWide();
				}
			};
			$('fa-q').addEventListener('input', widen);
			$('fa-q').addEventListener('pointerdown', widen);
		}
		// iOS keeps the field focused when the keyboard is put away (its key on the iPad) or when something
		// that takes no focus is tapped – the field stayed wide and covered the account (1.1.2.67, Jo). So: a tap
		// outside the field, or the keyboard going away, lets go of it.
		document.addEventListener('pointerdown', (e) => {
			const q = $('fa-q');
			if (document.activeElement === q && !(e.target instanceof Node && (q.closest('.fa-search').contains(e.target) || e.target.closest('.fx-hist, .fa-syntax')))) {
				q.blur();
			}
		}, true);
		if (window.visualViewport) {
			let low = 0;   // the smallest visible height while typing: the keyboard is open
			window.visualViewport.addEventListener('resize', () => {
				const q = $('fa-q');
				if (document.activeElement !== q) {
					low = 0;
					return;
				}
				const h = window.visualViewport.height;
				if (!low || h < low) {
					low = h;
				} else if (h - low > 120) {
					low = 0;
					q.blur();   // the keyboard went away, the field still had the focus
				}
			});
		}
		qShortSetup();
		barTap($('fa-q'));
		barTap($('fa-find-q'));
		$('fa-q').addEventListener('input', () => {
			if (syntax && syntax.isOpen()) {
				qClearUi();
				return;
			}
			f.q = $('fa-q').value.trim();
			qClearUi();
			save();
			scheduleSearch();
		});
		qClearUi();
		// × in the search field: empties it and shows the latest entries again.
		$('fa-q-clear').addEventListener('click', () => {
			$('fa-q').value = '';
			f.q = '';
			save();
			qClearUi();
			search(false);
			barFocus($('fa-q'));
		});
		$('fa-q').addEventListener('keydown', (e) => {
			if (hist && hist.key(e)) {
				e.preventDefault();
				return;
			}
			if (e.key === 'Enter') {
				if (hist) {
					hist.remember(f.q);
					hist.close();
				}
				$('fa-q').blur();   // closes the keyboard; the search already runs
			} else if (e.key === 'Escape' && !e.isComposing && !(syntax && syntax.isOpen())) {
				// Esc leaves the field as Enter does (1.1.8.23, Jo): it narrows again; the search already runs
				e.preventDefault();
				e.stopPropagation();   // only the field – an open file stays
				$('fa-q').blur();
			}
		});
		// Two columns (1.1.2.32): by the window's size, now and whenever it changes
		splitLoad();
		splitCheck('start');
		splitBarSetup();
		keepSetup();
		zoomSetup();
		noPageZoom(window);
		// iOS shows a button's pressed look (:active) only with a touch listener above it (1.1.2.77)
		document.addEventListener('touchstart', () => {}, { passive: true });
		tapSetup();
		focusProbe();
		// Every size event (1.1.2.66, from FZL-12C): decided once the size has been still for 200 ms; sizes
		// below 200 pt (iOS reports 867×34 or 0×0 in a turn) are passed over and waited out
		let splitT = 0;
		let splitRaf = 0;
		const splitSoon = (e) => {
			const name = typeof e === 'string' ? e : (e && e.type) || 'event';
			sizeLog(name + '·');
			// measuring aid (1.2.4.30, Jo, iPad video: turned upright, the picture from across stayed for
			// seconds): when the page could draw again after a size event – a late picture is noted
			if (!splitSoon.probe) {
				const t = performance.now();
				splitSoon.probe = true;
				requestAnimationFrame(() => {
					splitSoon.probe = false;
					const late = performance.now() - t;
					if (late > 150) {
						sizeLog('drawn only after ' + Math.round(late) + ' ms (' + name + ')');
					}
				});
			}
			// the columns follow the window at once (1.1.2.73, Jo: narrowing the window squeezed the viewer to a
			// strip while the list kept its width); on a computer its size is right at once, so it decides too –
			// only iPad and iPhone wait for the size to settle
			cancelAnimationFrame(splitRaf);
			splitRaf = requestAnimationFrame(() => {
				const w = window.innerWidth;
				const h = window.innerHeight;
				if (!splitTouch()) {
					splitCheck(name);
				} else if (w >= 200 && h >= 200) {
					// iPad turned (1.1.8.16/17, Jo: the columns came late): a real size is decided at once, during
					// iPadOS' own turn; the settle step below checks again should a size in between have been wrong
					splitCheck(name);
				}
			});
			clearTimeout(splitT);
			const settle = () => {
				if (window.innerWidth < 200 || window.innerHeight < 200) {
					splitT = setTimeout(settle, 120);
					return;
				}
				splitCheck(name);
			};
			splitT = setTimeout(settle, 200);
		};
		window.addEventListener('resize', splitSoon);
		window.addEventListener('orientationchange', splitSoon);
		try {
			if (screen.orientation && screen.orientation.addEventListener) {
				screen.orientation.addEventListener('change', splitSoon);
			}
		} catch (e) {
			// an older iOS: resize and orientationchange
		}
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', splitSoon);
		}
		window.addEventListener('pageshow', splitSoon);
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) {
				splitSoon('visible');
			}
		});
		// iPadOS may report the size late at start (1.1.2.65, Jo): asked again shortly after
		[300, 1000, 2500].forEach((t) => setTimeout(() => splitCheck('+' + t), t));
		// long press on the version line: the size log
		const verLine = document.querySelector('.fa-version');
		if (verLine && window.FundusLongPress) {
			// the licence link keeps its tap
			window.FundusLongPress(verLine, sizeLogShow, { skip: (e) => !!e.target.closest('button') });
		}
		$('fa-viewer-full').addEventListener('click', () => splitMax(!split.max));
		document.querySelector('.fa-viewer-titles').addEventListener('dragstart', viewerDragStart);
		document.querySelectorAll('.fa-langseg button[data-side]').forEach((b) => b.addEventListener('click', () => {
			const right = b.dataset.side === 'right';
			if (right === split.right) {
				return;
			}
			split.right = right;
			splitSave();
			splitSlide(splitLayout);
		}));
		// ↑/↓ on a computer (1.2.3.28, Jo): the keys work where the mouse pointer is – over the list they
		// open the entry before / after, over the viewer they scroll what lies under the pointer there.
		// Without a mouse (touch, a keyboard alone) where it was tapped / clicked last (as before).
		const pointAt = (e, fr) => {
			if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
				return;
			}
			keyAt.frame = fr || null;
			keyAt.x = e.clientX;
			keyAt.y = e.clientY;
			const into = fr ? 'viewer' : (e.target instanceof Node && $('fa-viewer').contains(e.target) ? 'viewer' : 'list');
			if (into === 'list' && split.keys === 'viewer') {
				keysOutOfFrame();
			}
			split.keys = into;
		};
		document.addEventListener('pointerdown', (e) => {
			keyAt.frame = null;
			split.keys = e.target instanceof Node && $('fa-viewer').contains(e.target) ? 'viewer' : 'list';
		}, true);
		document.addEventListener('pointerover', (e) => pointAt(e), true);
		document.addEventListener('pointermove', (e) => pointAt(e), true);
		// a page in the viewer (MiniMark, this Nextcloud) hears the keys itself once clicked into: its keys
		// and its pointer are taken there too (load does not bubble – heard on the way down)
		$('fa-viewer').addEventListener('load', (e) => {
			const fr = e.target;
			if (!(fr instanceof HTMLIFrameElement)) {
				return;
			}
			try {
				const w = fr.contentWindow;
				// not over the 360° viewer (1.2.7.80, Jo: its trackpad zoom worked in a tab of its own, not in Fundus):
				// it handles the gestures itself – Fundus' stop of the page zoom took them from it
				if (!fr.classList.contains('fa-360')) {
					noPageZoom(w);
				}
				if (w && w.document && !w.fxKeysHooked) {
					w.fxKeysHooked = true;
					w.document.addEventListener('pointermove', (ev) => pointAt(ev, fr), true);
					w.document.addEventListener('pointerdown', () => {
						keyAt.frame = fr;
						split.keys = 'viewer';
					}, true);
					keysFrame(w);
				}
			} catch (err) {
				// another site's page: its keys stay its own (see keysOutOfFrame)
			}
		}, true);
		// A finger at the left edge over a frame (MiniMark: notes and clips) belongs to Fundus (1.2.4.35, Jo:
		// on iPhone and iPad the swipe back out of a note or clip did nothing – the touch stayed inside
		// MiniMark's page). A thin strip over the frame's left edge, below the head, takes it; only on
		// touch devices and only while a frame shows – elsewhere it stays out of the way.
		(function edgeStrip() {
			const v = $('fa-viewer');
			const strip = document.createElement('div');
			strip.className = 'fa-edge';
			strip.setAttribute('aria-hidden', 'true');
			v.appendChild(strip);
			const place = () => {
				const head = v.querySelector('.fa-viewer-head');
				strip.style.top = (head ? head.offsetHeight : 0) + 'px';
			};
			place();
			if (window.ResizeObserver) {
				new ResizeObserver(place).observe(v.querySelector('.fa-viewer-head'));
			}
		})();
		// Swipe back out of a document or clip: from the left edge (touch), two fingers (trackpad)
		if (window.FundusSwipeBack) {
			swipeBack = window.FundusSwipeBack({
				root: $('fa-viewer'),
				// two columns (1.1.2.45, Jo): the viewer is not pushed out – it is not a page over the list there;
				// only back to the file it was opened from (as its back arrow)
				// a page of this Nextcloud (settings …) is left by "‹" only (1.2.7.20, Jo: a swipe lost it)
				isOpen: () => !$('fa-viewer').hidden && !viewer.leaving && !imgZoomed() && !pdfZoomed() && (!isSplit() || viewer.prev.length > 0)
					&& !(viewer.mode === 'web' && viewer.hit && viewer.hit.webKind === 'nc'),
				// two columns (1.1.2.32): only over the viewer, from its own edge, nothing beside it darkened
				within: (t) => !isSplit() || !(t instanceof Node) || t.ownerDocument !== document || $('fa-viewer').contains(t),
				edgeLeft: () => (isSplit() ? $('fa-viewer').getBoundingClientRect().left : 0),
				noDim: () => isSplit(),
				// pictures: two fingers sideways turn the pages (imgSwipeSetup), not back to the list
				wheelOff: () => PAGED.includes(viewer.mode) && entryMany(),   // a zoomed image is moved, not swiped away
				back: () => (isSplit() ? closeViewer() : navBack('swipe')),   // as the back arrow: asks first with unsaved changes
			});
		}
		// The same swipe back in the list (Jo 04.12.2026): out of an album to the albums, out of a
		// folder, and on through the steps before – as the back arrow
		if (window.FundusSwipeBack) {
			const listBack = window.FundusSwipeBack({
				root: $('fa-results'),
				isOpen: () => ($('fa-viewer').hidden || isSplit()) && nav.stack.length > 0 && !document.querySelector('.fa-sheet-wrap:not([hidden])'),
				// two columns: only over the list
				within: (t) => !isSplit() || (t instanceof Node && t.ownerDocument === document && $('fa-main').contains(t)),
				edgeLeft: () => (isSplit() ? $('fa-main').getBoundingClientRect().left : 0),
				// the list pushed out stays out of sight until the one before is in (1.2.3.10, Jo: back out of
				// an album changed hard – the swipe put the old list back in place for a moment first)
				// (1.2.3.28, Jo: black for 8 s after a swipe in two columns on the iPad) a Back of its own during
				// the swipe – Safari's swipe from the screen's edge, the same finger – is back already: then the
				// list is neither held (nothing would show it again) nor sent back a second time
				back: () => {
					listBack.leave(() => {
						if (backTwin('swipe')) {
							sizeLog('swipe: the browser\'s Back came already – list not held');
							return;
						}
						listHold();
						navBack('swipe');
					});
				},
			});
		}
		// Earlier search terms below the field (js/history.js); picking one keeps the filters.
		if (window.FundusHistory) {
			hist = window.FundusHistory({
				input: $('fa-q'),
				mount: $('fa-q').closest('.fa-search'),
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				pick: (q) => {
					f.q = q;
					qClearUi();
					save();
					search(false);
					$('fa-q').blur();   // keyboard away, the results come into view
				},
				hasHits: () => st.total > 0,
				tr,
				cacheKey: 'fundus.app.history',
			});
		}
		// The list loads on by itself near its end; far rows are emptied in long lists (js/collect.js)
		winWatch();
		listCtl = window.FundusList($('fa-results'), $('fa-more').parentNode, $('fa-more'), {
			scroller: listBox(),   // the list's own box (1.2.4.34)
			more: () => partLeft(1),
			load: () => listPart(1),
			less: () => partLeft(-1),   // the window further up (1.1.1.6)
			loadTop: () => listPart(-1),
			wait: () => st.partMs || 0,   // a slow server: more in hand (1.3.3.14)
			failed: () => st.failed,
			loadingText: tr('Loading …'),
			retryText: tr('Try again'),
			onBack: (li) => {
				const b = li.querySelector('.fa-hit');
				if (b) {
					b.classList.toggle('fa-last', li.dataset.path === lastOpened);
				}
			},
		});

		// Filter sheet: closes only by its own buttons or Esc (it holds input fields).
		// long press on the filter button (1.1.8.26, Jo): the filter back to its default – as "Reset" in the
		// sheet (kinds, folder and order as saved with "Save as default"); the search word stays
		const fbtn = $('fa-filter-btn');
		if (window.FundusLongPress) {
			window.FundusLongPress(fbtn, () => {
				if (!$('fa-filter').hidden) {
					sheet.dirty = false;   // an open filter goes, without a search of its own
					closeSheet('fa-filter');
				}
				Object.assign(f, filterStart());
				kindTidy();
				spanTidy();
				save();
				renderChips();
				search(false);
				toast(tr('Filter reset to default'));
			});
		}
		fbtn.addEventListener('click', () => {
			if (!$('fa-filter').hidden) {
				closeSheet('fa-filter');   // open: the button closes it (1.1.8.5)
				return;
			}
			renderSheet();
			openSheet('fa-filter');
		});
		$('fa-filter-done').addEventListener('click', () => closeSheet('fa-filter'));
		// typed into a field of the filter ("Last [6] h") and straight onto "Show matches" (1.1.8.23, Jo): one
		// tap – the field keeps its value, the keyboard going away no longer moves the button from under the tap
		$('fa-filter-done').addEventListener('pointerdown', (e) => {
			const a = document.activeElement;
			if (a && a !== document.body && $('fa-filter').contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) {
				e.preventDefault();
				a.blur();
				closeSheet('fa-filter');
				// the click that follows must not reach what lies under the closed sheet (a hit of the list)
				const eat = (c) => {
					c.preventDefault();
					c.stopPropagation();
				};
				document.addEventListener('click', eat, { capture: true, once: true });
				setTimeout(() => document.removeEventListener('click', eat, true), 600);
			}
		});
		$('fa-filter').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-filter')));
		// the Fundus sign: back to the start – all filters off, the search field empty, no steps to go
		// back (1.1.1.58, Jo)
		const home = $('fa-home');   // the Fundus sign left the head in 1.1.2.64 (Jo: B2) – kept for a later place
		if (home) home.addEventListener('click', () => {
			Object.assign(f, { q: '' }, filterStart());
			$('fa-q').value = '';
			// an open filter sheet (and its folder choice) closes too (1.1.2.14, Jo) – the search below
			// is the only one
			['fa-folders', 'fa-filter'].forEach((id) => {
				$(id).hidden = true;
			});
			sheet.dirty = false;
			if (hist) {
				hist.close();
			}
			nav.stack.length = 0;
			nav.pos.length = 0;
			nav.snap.length = 0;
			updateBack();
			qClearUi();
			save();
			renderChips();
			listTo(0);
			search(false);
		});
		// the Fundus sign lies under the filter sheet's shade: a tap there still means "back to the start"
		// – filters off, sheet closed (1.1.2.14, Jo)
		$('fa-filter').querySelector('.fa-backdrop').addEventListener('click', (e) => {
			if (!home) {
				return;
			}
			const r = home.getBoundingClientRect();
			if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
				$('fa-home').click();
			}
		});
		$('fa-filter-reset').addEventListener('click', () => {
			Object.assign(f, filterStart());
			sheetChanged();
		});
		$('fa-filter-saveas').addEventListener('click', presetSaveAs);
		$('fa-ask-input').addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				$('fa-ask-discard').click();
			}
		});
		$('fa-filter-save').addEventListener('click', async () => {
			const v = { type: f.type || '', folder: f.folder || '', sort: sortNow() || SORT_DEFAULT, afield: f.afield || '', fav: f.fav === 'only' ? 'only' : '' };
			try {
				const j = await apiPost('/api/filter/default', v);
				if (!j || !j.default) {
					throw new Error('save');
				}
				filterDef = j.default;
				toast(tr('Saved as default – “Reset” brings it back'));
			} catch (e) {
				toast(tr('Could not save the default'));
			}
		});
		$('fa-folder').addEventListener('input', () => {
			f.folder = $('fa-folder').value.trim();
			$('fa-folder-clear').hidden = f.folder === '';
			sheetChanged(true);   // keep typing: no new drawing of the sheet
		});
		$('fa-folder-pick').addEventListener('click', foldersOpen);
		$('fa-folders-take').addEventListener('click', foldersTake);
		$('fa-folders').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => {
			if (fold.onTake) {
				const done = fold.onTake;
				fold.onTake = null;
				done(null);   // the collect sheet keeps its folder
			}
			closeSheet('fa-folders');
		}));
		$('fa-folder-clear').addEventListener('click', () => {
			f.folder = '';
			$('fa-folder').value = '';
			sheetChanged();
		});
		['from', 'to'].forEach((k) => $('fa-' + k).addEventListener('change', () => {
			f[k] = $('fa-' + k).value;
			f.span = 'range';
			sheetChanged(true);
		}));

		// Account sheet (no input fields: a tap beside it closes it too).
		$('fa-account').addEventListener('click', () => {
			if (!$('fa-acct').hidden) {
				closeSheet('fa-acct');   // open: the gear closes it (1.1.8.5)
				return;
			}
			// "Settings", who is signed in below it (1.1.3.3, Jo: choice A)
			whoFill($('fa-acct-who'));
			openSheet('fa-acct');
		});
		$('fa-acct').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-acct')));
		// A tap through a sheet's shade onto the music bar (1.1.3.5, Jo: "next" with the settings open):
		// the sheet closes (its own handler, above) and the button tapped does its work too – for every
		// sheet with a shade that closes it.
		document.addEventListener('click', (e) => {
			if (!e.isTrusted || !e.target.closest || !e.target.closest('.fa-backdrop[data-close]')) {
				return;
			}
			const under = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.closest('.fa-mini'));
			const btn = under ? under.closest('button, [role="button"]') : null;
			if (btn && !btn.disabled) {
				btn.click();
			}
		});
		// Two columns (1.1.7.1, Jo: "a click into the viewer should close the settings"): the sheets over
		// the list (settings, filter, folders) close as soon as the viewer side is touched – the touch
		// itself does its work too. Also inside a frame (a mail, a PDF, MiniMark), which takes the click
		// for itself: the window then loses the focus to it.
		document.addEventListener('pointerdown', (e) => {
			if (e.target instanceof Element && e.target.closest('#fa-viewer, #fa-split-empty, #fa-split-bar')) {
				closeListSheets(true);
			}
		}, true);
		window.addEventListener('blur', () => setTimeout(() => {
			const a = document.activeElement;
			if (a && a.tagName === 'IFRAME' && a.closest('#fa-viewer')) {
				closeListSheets(true);
				let heard = false;
				try {
					heard = !!a.contentWindow.fxNavHeard;
				} catch (e) {
					// a page of another server (Office): its clicks are not told, the focus going there is
				}
				if (!heard) {
					listFollow();
				}
			}
		}, 0));
		$('fa-logout').addEventListener('click', logout);
		document.querySelectorAll('.fa-langseg button[data-lang]').forEach((b) => b.addEventListener('click', () => langAsk(b.dataset.lang)));
		// light or dark (1.1.3.2): at once, on this device (js/theme.js)
		const themeUi = () => {
			const cur = window.FundusTheme ? window.FundusTheme.get() : 'auto';
			document.querySelectorAll('.fa-langseg button[data-theme]').forEach((b) => {
				const on = b.dataset.theme === cur;
				b.classList.toggle('fa-on', on);
				b.setAttribute('aria-checked', on ? 'true' : 'false');
			});
		};
		document.querySelectorAll('.fa-langseg button[data-theme]').forEach((b) => b.addEventListener('click', () => {
			if (window.FundusTheme) {
				window.FundusTheme.set(b.dataset.theme);
			}
			themeUi();
		}));
		themeUi();
		// the design (1.3.3.20): at once, too
		const design = $('fa-design');
		if (window.FundusTheme) {
			design.value = window.FundusTheme.design();
			design.disabled = window.FundusTheme.fixed();   // the page in Nextcloud: always "Nextcloud"
			if (design.disabled) {
				design.title = tr('Always “Nextcloud” inside Nextcloud. You choose the theme in the Fundus app.');
			}
			design.addEventListener('change', () => window.FundusTheme.setDesign(design.value));
			// the window of Fundus+ follows it in whatever browser it opens (1.3.3.24); one chosen earlier is told once
			if (D.uid) {
				// 1: told, 0: chosen since, still to be told (no network, not signed in)
				const TOLD = 'fundus.app.lookTold';
				const told = (v) => {
					try {
						if (v !== undefined) {
							localStorage.setItem(TOLD, v);
						}
						return localStorage.getItem(TOLD);
					} catch (e) {
						return null;
					}
				};
				// One after the other, and only the last of several quick choices: two on their way at once could overtake each other
				let next = null;
				let busy = false;
				const send = async () => {
					if (busy || !next) {
						return;
					}
					busy = true;
					const [c, first, tries] = next;
					next = null;
					try {
						await apiPost('/api/look', { ...c, first: first ? '1' : '' });
						if (!next) {
							told('1');
						}
					} catch (e) {
						if (!next && tries > 0) {
							next = [c, first, tries - 1];
							setTimeout(send, 5000);
							busy = false;
							return;
						}
					}
					busy = false;
					send();
				};
				const tell = (c, first, wait, tries) => {
					next = [c, first, tries];
					setTimeout(send, wait);
				};
				window.FundusTheme.onChoice((c, first) => {
					if (!first) {
						told('0');
						tell(c, false, 400, 3);
					} else if (told() !== '1') {
						tell(c, told() === null, 3000, 1);
					}
				});
			}
		}
		document.querySelector('#fa-acct .fa-version').addEventListener('click', mmDiagTap);
		langUi();

		// Properties of a document (js/props.js, 1.2.6.55 all documents): the button in the viewer's head
		if (window.FundusProps) {
			props = window.FundusProps({
				uid: D.uid || '',
				button: $('fa-viewer-props'),
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				tr,
				dirty: viewerDirty,
				doneClass: 'fa-primary',
				// the filing binders: the personal settings, inside the app (1.2.7.1)
				openBinders: () => openLinkInApp($('fa-settings').href.split('#')[0] + '#fundus-binders'),
				// the viewer's title follows a subject set in the dialog (1.2.6.55)
				changed: (h) => {
					if (viewer.hit === h) {
						$('fa-viewer-title').textContent = window.FundusDocType ? window.FundusDocType.heading(h, tr) : (h.title || h.name);
					}
				},
				reload: () => {
					const fr = mmFrame();
					if (fr && viewer.mode === 'md') {
						mmEditUi(null);
						try {
							fr.contentWindow.location.reload();   // MiniMark reads the file anew
						} catch (e) {
							fr.src = minimarkUrl(viewer.hit);
						}
					}
				},
			});
		}
		// the same dialog for a card chosen in the list (1.3.5.13)
		if (props) {
			window.FundusPropsOpen = (h, closed) => props.open(h, null, closed);
		}
		// the personal settings shown inside the app show a binder's documents here ("Show", 1.2.7.1)
		window.FundusAppSearch = (q) => {
			if (!$('fa-viewer').hidden) {
				closeViewer();
			}
			$('fa-q').value = q;
			f.q = q;
			save();
			qClearUi();
			search(false);
		};
		// The black veil while collecting (boot.js, 1.2.0.3) never outlasts a collect dialog that did not
		// come (1.2.2.4, Jo: on the iPad Fundus+ showed only a black page): after 8 s without the dialog the
		// page shows again – with whatever it has to say (signing in, an error)
		setTimeout(() => {
			if (document.documentElement.classList.contains('fa-collecting') && $('fa-collect').hidden) {
				document.documentElement.classList.remove('fa-collecting');
			}
		}, 8000);
		// Collect (js/collect.js): the "+" button, and "Add to a folder" in the viewer's share sheet.
		if (window.FundusCollect) {
			collect = window.FundusCollect({
				uid: D.uid || '',
				minimark: D.minimark || '',   // notes are written in MiniMark
				body: $('fa-collect-body'),
				pickFolder: foldersPick,   // the button in the folder field (1.1.2.41)
				searchFor: (q) => window.FundusAppSearch(q),   // "Ordner einordnen" → "Show them" (1.2.7.58)
				save: $('fa-collect-save'),
				cancel: $('fa-collect-cancel'),
				show: (on) => {
					if (on) {
						whoFill($('fa-collect-who'));
						openSheet('fa-collect');
						return;
					}
					// the dialog glides out over the black page first (1.2.3.10, Jo); then the window goes (or the
					// list shows, when it stays)
					const glide = sheetFull() && !matchMedia('(prefers-reduced-motion: reduce)').matches ? SHEET_FULL_MS + 40 : 0;
					closeSheet('fa-collect');
					if (!fromBrowser) {
						setTimeout(() => document.documentElement.classList.remove('fa-collecting'), glide);   // the window stays: the list shows (boot.js)
					}
					if (updateHeldBack()) {
						return;   // a new version came while collecting: loaded now
					}
					// Opened by the bookmarklet: closing the dialog closes the little window – once the device
					// password asked for at the start is there (at most 2 s), else this browser never gets one
					const leave = () => {
						if (fromBrowser && backAfter) {
							// the shortcut used the article's tab: back to the article – by its address, so
							// a sign-in page in between does not get in the way
							if (/^https?:\/\//i.test(backAfter)) {
								location.replace(backAfter);
							} else {
								history.back();
							}
						} else if (fromBrowser) {
							window.close();
						}
					};
					// the window could not go (a tab not opened by a script stays): the list shows after all
					const leaveOr = () => {
						leave();
						setTimeout(() => document.documentElement.classList.remove('fa-collecting'), 600);
					};
					const gone = new Promise((r) => setTimeout(r, glide));
					if (fromBrowser && deviceEnsure.busy) {
						Promise.all([gone, Promise.race([deviceEnsure.p, new Promise((r) => setTimeout(r, 2000))])]).then(leaveOr, leaveOr);
					} else {
						gone.then(leaveOr);
					}
				},
				request: (method, path, data) => (method === 'GET' ? api(path) : apiPost(path, data)),
				dav: D.dav,
				token: (fresh) => csrf(fresh),
				// an upload refused because the sign-in ran out (1.2.7.84): signed in again like every other request
				reauth: async () => {
					authLog('upload refused (HTTP 401)');
					let res = { ok: false, status: 401 };
					const probe = async () => {
						try {
							res = await fetch(D.api + '/api/status', { credentials: 'same-origin', cache: 'no-store',
								headers: { requesttoken: await csrf(true), 'OCS-APIREQUEST': 'true', Accept: 'application/json' } });
						} catch (e) {
							// stays refused
						}
					};
					await signInAgain(probe, () => res);
					return !!res.ok;
				},
				imageUrl: (u) => D.api + '/api/collect/image?url=' + encodeURIComponent(u),
				tr,
				openFile: showFile,
				// The list is built anew (same search, same place) – the new clip shows at once.
				saved: (r) => afterCollect(r),
			});
			// a file, link or text dragged onto the window opens the fitting collect dialog (1.1.2.15, Jo)
			if (window.FundusDropIn) {
				window.FundusDropIn(tr('Drop here to collect in Fundus'), (d) => {
					closeOverlays();
					collect.drop(d);
				});
			}
			// Collected in another Fundus window (e.g. the bookmarklet's): this list too
			if (window.FundusCollected) {
				window.FundusCollected((m) => afterCollect(m));
			}
			// the tag list ready (and kept in the browser) before a tag field is reached
			setTimeout(() => window.FundusTags && window.FundusTags.get(), 1500);
			watchChanges();
		}
		pickSetup();
		// "+" in the filing: "Ordner einordnen" with the place one stands at (1.2.7.58, Jo); elsewhere the kind used last
		$('fa-add').addEventListener('click', () => {
			if (!collect) {
				return;
			}
			const at = window.FundusFiling.on() && abl() && abl().filingTarget();
			collect.open(at ? { kind: 'file', keepKind: false, target: at.id } : undefined);
		});
		// Bookmarklet: set-up sheet (account menu); the link itself only works on other pages
		$('fa-bm-open').addEventListener('click', () => {
			closeSheet('fa-acct');
			openSheet('fa-bm');
		});
		// Licence information (1.1.1.20): account sheet → its own sheet
		// over the account sheet, which stays open beneath it and is closed on its own (Jo)
		$('fa-lic-open').addEventListener('click', () => openSheet('fa-lic'));
		$('fa-lic').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-lic')));
		// Help: opens in the viewer like a document (1.2.7.114, Jo) – over the open file, Back returns to that
		$('fa-help-open').addEventListener('click', () => {
			closeListSheets();
			if (viewer.mode !== 'help' || $('fa-viewer').hidden) {
				viewerStepIn(() => openViewer(window.FundusHelp.hit(tr), 'help'));
			}
		});
		srvAddrSetup($('fa-srvaddr'), document.querySelector('#fa-bm a[download="Fundus+.shortcut"]'));
		$('fa-bm').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => closeSheet('fa-bm')));
		document.querySelectorAll('.fa-bmlink:not(.fa-shortcutlink)').forEach((a) => a.addEventListener('click', (e) => {
			e.preventDefault();
			toast(tr('Drag me onto the bookmarks bar'));
		}));
		backAfter = new URLSearchParams(location.search).get('back') || '';
		if (backAfter === '1' && history.length <= 1) {
			backAfter = '';
		}
		if (new URLSearchParams(location.search).get('collect') === '1' && collect) {
			collectFromBrowser(!isAppWindow());   // this window was opened for collecting
		}
		shareIn();
		// Android: a share while the app is already open arrives here (manifest: launch_handler
		// focus-existing) – this window comes to the front and opens the dialog.
		if (window.launchQueue && collect) {
			window.launchQueue.setConsumer((params) => {
				let url = null;
				try {
					url = params && params.targetURL ? new URL(params.targetURL) : null;
				} catch (e) {
					url = null;
				}
				if (!url || url.search === location.search) {
					return;
				}
				// A collecting from the browser: Chrome brings this open app window to the front
				// instead of loading the page anew (manifest: launch_handler focus-existing). The
				// page data waits in the shared browser storage, as for a fresh window.
				if (url.searchParams.get('collect') === '1') {
					if (Date.now() - lastHandoff > 3000) {   // not the start of this very window
						collectFromBrowser(false);
					}
					return;
				}
				shareIn(url.searchParams);
			});
		}
		$('fa-collect-x').addEventListener('click', () => collect && collect.close());
		// Swipe a sheet down to close it – the same way as its × (js/swipe.js)
		if (window.FundusSheetSwipe) {
			[
				['fa-collect', () => (collect ? collect.close() : closeSheet('fa-collect'))],
				['fa-filter', () => closeSheet('fa-filter')],
				['fa-folders', () => closeSheet('fa-folders')],
				['fa-acct', () => closeSheet('fa-acct')],
				['fa-bm', () => closeSheet('fa-bm')],
				['fa-lic', () => closeSheet('fa-lic')],
				['fa-share', () => shareClose()],
			].forEach(([id, fn]) => window.FundusSheetSwipe($(id).querySelector('.fa-sheet'), fn,
				// a note with text: back into place, then the question (js/collect.js)
				id === 'fa-collect' && collect ? collect.canClose : null));
		}

		$('fa-viewer-pin').innerHTML = window.FundusFav.icons(22);   // the star shared with the page
		headFadeSetup();
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', viewerPin);
			window.visualViewport.addEventListener('scroll', viewerPin);
		}
		// typing in a page shown inside: the app itself does not scroll away (1.2.6.57, viewerPin)
		window.addEventListener('scroll', () => {
			if (viewer.mode === 'web' && !$('fa-viewer').hidden && window.scrollY !== 0) {
				viewerPin();
			}
		}, { passive: true });
		// Back in the app, turned, or a field left: measured again, also a moment later when iOS has
		// settled its size (1.2.2.8)
		const pinSoon = () => {
			viewerPin();
			[300, 1000].forEach((t) => setTimeout(viewerPin, t));
		};
		window.addEventListener('resize', pinSoon);
		window.addEventListener('pageshow', pinSoon);
		window.addEventListener('focusout', () => setTimeout(viewerPin, 50));
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden) {
				pinSoon();
			}
		});
		// the favourites store (1.1.1.56): how it saves, says a refusal, and – under "Favorites" –
		// lets the list follow once all is saved (an entry taken out goes)
		window.FundusFav.init({
			post: apiPost,
			error: () => toast(tr('The favorite could not be saved.')),
			saved: () => {
				if (kinds().includes('pinned')) {
					refreshList();
				}
			},
		});
		$('fa-viewer-back').addEventListener('click', closeViewer);
		// Nextcloud Office: with the diagnosis switched on (account menu, five taps on the version)
		// a tap on the title tells what Fundus sees inside Office – how its back arrow was found
		// (1.1.0.36/38)
		document.querySelector('.fa-viewer-titles').addEventListener('click', () => {
			const fr = viewer.mode === 'office' && mmDiag() ? $('fa-viewer-frame').querySelector('iframe') : null;
			const d = fr && fr.fxDiag;
			if (d) {
				toast('Office: ' + d.docs + ' pages reachable · Collabora ' + (d.collabora ? 'yes' : 'no') + ' · corner: ' + (d.corner || '–')
					+ ' · messages: ' + (d.events.join(', ') || '–'), 12000);
			}
		});
		$('fa-viewer-share').addEventListener('click', shareViewer);
		$('fa-share').querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', shareClose));
		$('fa-viewer-edit').addEventListener('click', mmEditToggle);
		$('fa-viewer-find').addEventListener('click', () => (findCan() ? pdfFindToggle(!pdfQ.open) : mmFindToggle()));
		$('fa-viewer-ocrbtn').addEventListener('click', (e) => {
			const b = e.currentTarget;
			if (b.classList.contains('fx-ocr-failed')) {
				return;   // nothing to show; the tip tells why
			}
			ocrShow(b.getAttribute('aria-pressed') !== 'true');
		});
		$('fa-find-x').addEventListener('click', () => pdfFindToggle(false));
		$('fa-pfind-prev').addEventListener('click', () => {
			findRemember($('fa-find-q').value);
			findGo(find.at - 1, true);
		});
		$('fa-pfind-next').addEventListener('click', () => {
			findRemember($('fa-find-q').value);
			findGo(find.at + 1, true);
		});
		$('fa-pfind-clr').addEventListener('click', () => {
			$('fa-find-q').value = '';
			barFocus($('fa-find-q'));
			pdfFindTyped();
			findUi();
		});
		$('fa-find-q').addEventListener('input', pdfFindTyped);
		findHistSetup();
		$('fa-find-q').addEventListener('keydown', (e) => {
			if (!e.isComposing && findHist && findHist.key(e)) {
				e.preventDefault();
				e.stopPropagation();   // Esc closed the list, not the bar
				return;
			}
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				findRemember($('fa-find-q').value);
				findGo(find.at + (e.shiftKey ? -1 : 1), true);   // Enter: next place, Shift+Enter: the one before
			} else if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();   // closes the field, not the PDF
				pdfFindToggle(false);
			}
		});
		document.querySelector('.fa-viewer-titles').addEventListener('click', (e) => {
			if (window.FundusTip) {
				window.FundusTip.toggle(e.currentTarget);
			}
		});
		$('fa-viewer-pin').addEventListener('click', pinToggle);
		$('fa-viewer-info').addEventListener('click', () => exifToggle(!exif.open));
		// Nextcloud Office's own close button (in its frame): back to the list
		window.addEventListener('message', (e) => {
			if (e.origin !== location.origin || viewer.mode !== 'office' || $('fa-viewer').hidden) {
				return;
			}
			let d = e.data;
			if (typeof d === 'string') {
				try {
					d = JSON.parse(d);
				} catch (er) {
					// a plain word
				}
			}
			const id = typeof d === 'string' ? d : d && (d.MessageId || d.type);
			if (id === 'close' || id === 'UI_Close' || id === 'Close_Button') {
				closeViewer();
			}
		});
		exifDragSetup();
		$('fa-exif').addEventListener('click', (e) => {
			if (!e.target.closest('a') && !exif.noClick) {
				exifToggle(false);   // a tap on the sheet closes it (links aside)
			}
		});
		imgSwipeSetup();
		pdfGestureSetup();
		sheetOutSetup();
		// Cmd/Ctrl+P while a file is shown prints the file, not the screen (js/share.js)
		if (shareList()) {
			shareList().printKeys(window, () => ($('fa-viewer').hidden ? null : viewer.hit));
		}
		$('fa-find-next').addEventListener('click', () => findGo(find.at + 1, true));
		$('fa-find-prev').addEventListener('click', () => findGo(find.at - 1, true));
		$('fa-ask-keep').addEventListener('click', () => closeSheet('fa-ask'));
		$('fa-viewer-gone').addEventListener('click', () => {
			$('fa-viewer-gone').hidden = true;   // tap: away
		});
		$('fa-ask-discard').addEventListener('click', () => {
			closeSheet('fa-ask');
			if (ask.onGo) {
				const fn = ask.onGo;
				ask.onGo = null;
				fn({ value: $('fa-ask-input').value.trim(), checked: $('fa-ask-check').checked });
				return;
			}
			nav.viewer = false;
			closeViewerNow();
		});
		$('fa-back').addEventListener('click', () => navBack('arrow'));
		window.addEventListener('popstate', onPop);

		keysSetup();
		mediaSessionSetup();
		// Progress: a tap opens the detailed view, the next tap closes it (remembered).
		const setOpen = (open, soft) => {
			const pill = $('fa-progress');
			// opening and closing glide (1.1.2.52, Jo: one door): the pill's height from before to after
			softHeight(soft ? pill : null, () => {
				pill.setAttribute('aria-expanded', open ? 'true' : 'false');
				$('fa-progress-more').hidden = !open;
			});
			try {
				localStorage.setItem('fundus.app.progressOpen', open ? '1' : '0');
			} catch (e) {
				// not remembered
			}
		};
		let pOpen = false;
		try {
			pOpen = localStorage.getItem('fundus.app.progressOpen') === '1';
		} catch (e) {
			pOpen = false;
		}
		setOpen(pOpen);
		$('fa-progress').addEventListener('click', () => setOpen($('fa-progress').getAttribute('aria-expanded') !== 'true', true));

		// The app is usable at once: last time's results (or a spinner) while the server answers.
		if (!showLast()) {
			showListLoading();
		}
		bootDone();
		Promise.resolve(search(false)).then(splitRestore, () => {});
		// Counts the server keeps ready: the progress line shows at once, the request updates it.
		try {
			const s0 = JSON.parse(D.status || 'null');
			if (s0) {
				pollStatus(s0);
			}
		} catch (e) {
			// nothing stored yet
		}
		pollStatus();
		// once a minute; while something is under way, every 10 seconds: the bars and numbers move while one looks at
		// them (1.2.7.104, Jo: they did so only after leaving the window and coming back)
		prog.timer = setInterval(() => {
			if (prog.on || Date.now() - prog.last > POLL_STATUS - 5000) {
				pollStatus();
			}
		}, 10000);
		// A new package may bring a new MiniMark: once per Fundus version taken at once (js/collect.js)
		if (window.FundusMiniMark && D.minimark) {
			window.FundusMiniMark.sync(D.minimark, VERSION);
		}

		// Back in the app (iOS keeps it in memory and does not reload it): ask the server at once –
		// its answer carries the version, so an update is noticed right away.
		let lastResume = 0;
		const resumed = () => {
			if (document.visibilityState !== 'visible' || Date.now() - lastResume < 3000) {
				return;
			}
			lastResume = Date.now();
			swCheck();
			pollStatus();
			if (st.failed) {
				search(false);   // the last search failed: try again on return
			}
			checkChanged();   // back in Fundus: changed meanwhile (e.g. deleted in Nextcloud)?
		};
		document.addEventListener('visibilitychange', resumed);
		window.addEventListener('pageshow', resumed);
		window.addEventListener('focus', resumed);
		window.addEventListener('online', () => {
			if (st.failed || st.retries > 0) {
				st.retries = 0;
				search(false);
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
	window.FundusApp = { version: VERSION };
}());
