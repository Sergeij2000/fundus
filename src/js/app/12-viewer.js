//@@ app.js – opening the viewer, preview, spinner
	/** Below the title: where it lies. A mail: sender and account / folder instead of its index path ("/Privat/INBOX/1234"). */
	function viewerSub(h) {
		fitPath($('fa-viewer-sub'), h.attachment ? tr('Attachment of “{subject}”', { subject: h.attachment })
			: h.mail ? [h.mail.from, dirOf(h.path).replace(/^\//, '')].filter(Boolean).join(' · ') : h.sub || h.path);
	}
	function openViewer(h, mode, noPush) {
		if (!leaveAsked(h, () => openViewer(h, mode, noPush))) {
			return;
		}
		viewer.leaveOk = 0;
		sizeLog('open ' + mode);
		setTimeout(() => {
			const el = $('fa-viewer');
			const r = el.getBoundingClientRect();
			sizeLog('shown ' + (el.hidden ? 'HIDDEN' : 'top ' + Math.round(r.top) + ' h ' + Math.round(r.height) + ' w ' + Math.round(r.width))
				+ ' ' + getComputedStyle(el).visibility + '/' + getComputedStyle(el).opacity);
		}, 800);
		closeListSheets();
		primeShown(1500);
		viewer.mmPos = null;   // a place to go back to is set again after opening (viewerPosSet)
		keep.place = null;
		keep.mm = null;
		viewer.mmPosSent = false;
		if (viewer.leaving) {
			// still sliding out (closed a moment ago): finish that at once, the new file comes in
			const fin = viewer.leaving;
			viewer.leaving = null;
			swipeBack.cancel();
			fin();
		}
		closePdf();
		findReset();
		readOutFlush(Number(h.fileId));   // a mail read before this one leaves the list of unread mails
		learnSoon(h);
		viewer.hit = h;
		markLast(h.path);   // paging through pictures: the one seen last stays marked
		$('fa-viewer-gone').hidden = true;
		viewer.mode = mode;
		if (!PAGED.includes(mode)) {
			zoom.img = null;   // nothing here slides or zooms like a picture
			viewer.slideIn = 0;
		}
		viewerEtagTake(h);   // "changed on the server" is measured against this (1.1.2.45)
		headShow();   // the title bar: shown (and in the music player faded out again after 10 s)
		viewerPin();
		// The words of the search that found this file: marked and jumped to inside it.
		// Plus the words of this file that matched in another form ("heißt" for "heise", "Häuser" for "haus").
		viewer.marks = f.q !== '' && mode !== 'help' ? [...new Set(st.marks.concat(h.marks || []))] : [];
		const seq = ++viewer.seq;
		// Above the title (a clip's own title, else the file name), below where the file lies: its
		// whole path with the file name
		$('fa-viewer-title').textContent = h.title || h.name;
		ocrButton(h, mode);
		// also a mail and its attachments: send, save, print (1.1.2.14); a web page: open in the browser, its link (1.1.2.19)
		$('fa-viewer-share').hidden = mode === 'filing';   // nothing there to send
		viewerSub(h);
		// the whole name and path as a tip: on hover, and on a click / tap on the (shortened) title
		document.querySelector('.fa-viewer-titles').dataset.tip = (h.title || h.name) + (h.path ? '\n' + h.path : '');
		if (props) {
			props.show(h);
		}
		$('fa-viewer-count').hidden = true;   // images: "3 of 17" (imgNav)
		pinShow(h, seq);
		exifShow(h, mode, seq);
		mmEditUi(null);   // shown once MiniMark reports that it can switch
		const box = $('fa-viewer-frame');
		viewerLeave();   // the music playing stays alive when its page goes; the rest lets go
		box.textContent = '';
		box.className = 'fa-viewer-frame' + (mode !== 'md' ? ' fa-viewer-' + mode : '');
		const fail = (note, retry) => {
			if (seq === viewer.seq) {
				showFail(h, note || tr('The file could not be loaded.'), retry);
			}
		};
		if (mode === 'md') {
			// The frame goes in with its address already set: a frame that gets its address only after
			// it is on the page adds a step to the browser's history in Safari (Back then showed an
			// empty page first). A MiniMark version being fetched just now is waited for first – else
			// the old one would show this file (js/collect.js).
			// times of this opening, shown with the search times (tap on the hit count): where does a slow clip lose them?
			const ct = { t0: performance.now(), name: h.title || h.name, frame: 0, load: 0, ready: 0, store: '', reports: 0, total: -1, mm: '', sw: '' };
			// a loading bar until MiniMark shows the file (it reports how much it has read)
			viewer.mmBar = window.FundusMiniMark ? window.FundusMiniMark.bar(box, { load: tr('Loading'), build: tr('Building'), finish: tr('Finishing'), cancel: tr('Cancel'), onCancel: closeViewer }) : null;
			st.clipTiming = ct;
			const mmGo = () => {
				if (seq !== viewer.seq) {
					return;
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', 'MiniMark');
				fr.src = minimarkUrl(h);
				ct.frame = performance.now();
				fr.addEventListener('load', () => {
					// a link in the clip to a map or a Nextcloud page opens inside the app (1.1.2.16, Jo):
					// MiniMark opens links with window.open – of this frame (same server), so it is asked here first
					try {
						const w = fr.contentWindow;
						if (w && !w.fxOpenHooked) {
							const own = w.open.bind(w);
							w.open = (u, t, ft) => (/^https?:\/\//i.test(String(u || '')) && openLinkInApp(u) ? null : own(u, t, ft));
							w.fxOpenHooked = true;
							// such a link opens at once, without MiniMark's question "open in the browser?" (1.1.2.18,
							// Jo): MiniMark's openLink() asks before it opens. Its script is a classic one, so the
							// function is a property of its window and every call goes through it – taken here
							// first. (1.1.2.17 listened for the click; MiniMark's own listener comes first, the
							// question came anyway.)
							if (typeof w.openLink === 'function') {
								const ownLink = w.openLink;
								w.openLink = function (href) {
									// web addresses only (1.1.2.19): anchors (#…) and links to other files of the
									// clip (relative) stay MiniMark's; "&amp;" as MiniMark reads it, "www." as https
									let u = String(href || '').trim().replace(/&amp;/g, '&');
									if (/^www\./i.test(u)) {
										u = 'https://' + u;
									}
									return /^https?:\/\//i.test(u) && openLinkInApp(u) ? undefined : ownLink.apply(this, arguments);
								};
							}
						}
					} catch (e) {
						// another page in the frame: as before
					}
					if (!ct.load) {
						ct.load = performance.now();
						try {
							const sw = fr.contentWindow.navigator.serviceWorker;
							ct.store = sw && sw.controller ? 'yes' : 'no';   // MiniMark came from its offline store?
						} catch (e) {
							ct.store = '?';
						}
					}
				});
				viewer.clipTiming = ct;
				if (swipeBack) {
					swipeBack.frame(fr);   // the swipe back works inside MiniMark too
				}
				fr.addEventListener('load', () => {
					try {
						shareList().printKeys(fr.contentWindow, () => ($('fa-viewer').hidden ? null : viewer.hit));   // Cmd+P inside MiniMark
					} catch (e) {
						// not reachable
					}
					if (window.FundusMiniMark && window.FundusMiniMark.escBack) {
						// Esc inside MiniMark while reading: back to the list (as Esc outside it, 1.0.4.81)
						window.FundusMiniMark.escBack(fr, {
							editing: () => $('fa-viewer-edit').classList.contains('fa-editing'),
							findOpen: () => $('fa-viewer-find').classList.contains('fa-active'),
							close: () => {
								escRest();   // as Esc outside it (1.3.3.5: in two columns it emptied the right side)
							},
						});
					}
				});
				box.appendChild(fr);
			};
			const mmWait = window.FundusMiniMark && window.FundusMiniMark.ready(D.minimark);
			// the spinner drawn first, then MiniMark (FundusMiniMark.painted, 1.0.4.70)
			const drawn = () => (window.FundusMiniMark && window.FundusMiniMark.painted ? window.FundusMiniMark.painted() : Promise.resolve());
			(mmWait || Promise.resolve()).then(drawn).then(mmGo);
		} else if (mode === 'image') {
			// the same picture element the paging loaded ahead (imgGet): shown at once, nothing loads again
			const img = imgGet(h);
			img.className = 'fa-zimg';   // (also takes fa-orig away: a picture opened again fills the viewer, zoomTap)
			img.draggable = false;
			img.style.transition = '';
			img.style.transform = '';
			if (img.fxFailed) {
				fail();
			} else {
				img.addEventListener('fxfail', () => fail(), { once: true });
			}
			box.appendChild(img);
			zoom.img = img;
			zoomSet(1, 0, 0, false);
			imgNav(h);
			imgSpin(img, box, seq);
			imgSlideIn(img);
		} else if (mode === 'video') {
			// pages like a picture (1.0.4.53): its element may have been made ahead (length and first
			// frame only – a video is not loaded ahead); it plays after a tap on play
			const m = vidGet(h);
			m.style.transition = '';
			m.style.transform = '';
			// the failed element is not kept (vidGet): "Try again" loads the video afresh (1.2.3.37)
			const vidFail = () => fail(tr('This file cannot be played here.'), () => openViewer(h, mode, true));
			if (m.fxFailed) {
				vidFail();
			} else {
				m.addEventListener('fxfail', vidFail, { once: true });
			}
			box.appendChild(m);
			vidWake(m);
			if (m.readyState < 2 && !m.fxFailed && !m.fxPoster) {
				// its first frame not there yet: the spinner (late, 0.25 s) until it is; nothing after
				// 4 s: fetched once more (as pictures, imgSpin)
				const spinOff = loadCard(box, '', true);
				// over when a picture shows: its first frame, or the server's still picture
				const done = () => {
					clearTimeout(again);
					spinOff();
					m.removeEventListener('loadeddata', done);
					m.removeEventListener('fxfail', done);
					m.removeEventListener('fxposter', done);
					m.removeEventListener('play', done);
				};
				const again = setTimeout(() => {
					// fetched once more only when nothing at all came (1.2.3.37, Jo: over a slow line this
					// threw away what was arriving and made it slower still)
					if (zoom.img === m && m.readyState < 2 && !m.fxFailed && !m.fxPoster && !m.fxGot) {
						const u = m.src;
						m.removeAttribute('src');
						m.src = u;
						m.load();
					}
				}, 4000);
				m.addEventListener('loadeddata', done);
				m.addEventListener('fxfail', done);
				m.addEventListener('fxposter', done);
				m.addEventListener('play', done);
				// the iPhone fetches nothing of a video reached by a swipe until it is tapped (a tap on
				// an arrow counts, a swipe does not): nothing being fetched after 2.5 s and no still
				// picture – the card goes, the play button is what helps then (1.1.0.25)
				setTimeout(() => {
					if (m.networkState !== 2 || m.readyState >= 2) {
						done();
					}
				}, 2500);
				setTimeout(done, 8000);   // never a loading card forever
			}
			zoom.img = m;   // the element that slides – and zooms (1.2.7.81)
			zoom.s = 1;
			zoom.x = 0;
			zoom.y = 0;
			m.controls = true;
			imgNav(h);
			imgSlideIn(m);
		} else if (mode === 'audio') {
			// music (1.1.0.66): the cover from the file, its title, artist, album and year, the player below
			const wrap = document.createElement('div');
			wrap.className = 'fa-audio';
			const cov = document.createElement('img');
			cov.className = 'fa-audio-cover';
			cov.alt = '';
			cov.hidden = true;
			cov.addEventListener('load', () => {
				cov.hidden = false;
				viewer.lastCover = { key: albumOf(h), src: cov.src };
			});
			cov.addEventListener('error', () => {
				if (cov.fxRetrying) {
					return;
				}
				cov.fxRetrying = true;
				const parent = cov.parentNode;
				const next = cov.nextSibling;
				cov.remove();
				// tried again (1.2.3.20): back in its place when it comes, as long as this title is shown
				picRetry(cov, { back: (im) => { if (parent && parent.isConnected && !im.isConnected) parent.insertBefore(im, next && next.parentNode === parent ? next : null); } });
			});
			const tags = document.createElement('div');
			tags.className = 'fa-audio-tags';
			// no waiting for the cover when paging (1.1.1.2): the list says there is one – asked for at
			// once (the neighbours were fetched before); a title of the same album shows the picture it
			// had until its own is there
			const ownCover = h.thumb === '@' && h.fileId > 0 ? coverUrl(h, 800) : '';
			if (ownCover) {
				const last = viewer.lastCover;
				if (last && last.key && last.key === albumOf(h) && last.src !== ownCover) {
					cov.src = last.src;
					cov.hidden = false;
					const im = new Image();
					im.onload = () => {
						cov.src = ownCover;
					};
					im.src = ownCover;
				} else {
					cov.src = ownCover;
				}
			}
			viewer.queue = queueFor(h);   // the list it was opened from goes on, whatever the list beside shows later
			musicPreload(h);
			{
				// the tags from the list at once, the file's own follow
				const t = musicTags(h);
				[['fa-audio-title', t.title], ['fa-audio-artist', t.artist], ['fa-audio-album', t.album]].forEach(([c, v]) => {
					if (v) {
						const d = document.createElement('div');
						d.className = c;
						d.textContent = v;
						tags.appendChild(d);
					}
				});
			}
			// format and bitrate below album and year (1.1.1.74)
			const fmtLine = document.createElement('div');
			fmtLine.className = 'fa-audio-fmt';
			fmtLine.textContent = audioFormatText(h, 0);
			tags.appendChild(fmtLine);
			// the title playing in the background (1.1.0.75): its own player, it plays on undisturbed
			const reuse = !!music.el && sameHit(music.h, h);
			const m = reuse ? music.el : musicElement(h, () => fail(tr('This file cannot be played here.')));
			m.fxFmt = () => {
				if (sameHit(m.fxHit, h)) {
					fmtLine.textContent = audioFormatText(h, m.duration);
				}
			};
			m.fxFmt();
			if (!reuse && music.el && !music.el.paused && !music.el.ended) {
				viewer.autoPlay = true;   // music was playing: the title chosen now plays on in its place (Jo 04.12.2026)
			}
			if (reuse) {
				viewer.autoPlay = false;
				musicQueue(viewer.queue);   // opened from another list: it goes on with that one
			} else if (viewer.autoPlay) {
				// ⏭ ⏮, the end of the title before, or music was playing: this one starts at once
				viewer.autoPlay = false;
				const pr = m.play();
				if (pr && pr.catch) {
					pr.catch(() => {});
				}
			}
			// a cover from the internet (1.1.1.8) had a note "remove" here – gone (1.1.2.21, Jo)
			// Fundus' own player bar (1.1.0.69): the position always shown (the browser's bar showed its
			// dot only under the mouse), the same on every browser
			// a favourite: its star at the cover's corner (1.1.1.35), kept up to date by pinUi
			const covBox = document.createElement('span');
			covBox.className = 'fa-audio-coverbox';
			// clicked away (1.1.1.46) or – not a favourite – an empty star on hover, clicked on (1.1.1.47):
			const favStar = window.FundusFav.star(1, '');
			const favOff = window.FundusFav.star(0, '');
			favOff.classList.add('fx-off');
			[[favStar, tr('Remove from favorites')], [favOff, tr('Add to favorites')]].forEach(([s, t]) => {
				s.classList.add('fx-tap');
				s.setAttribute('role', 'button');
				s.title = t;
				s.setAttribute('aria-label', t);
				s.addEventListener('pointerdown', (e) => e.stopPropagation());
				s.addEventListener('click', (e) => {
					e.preventDefault();
					e.stopPropagation();
					if (h.fileId > 0) {
						window.FundusFav.toggleFile(h.fileId, h.pinned);
					}
				});
			});
			covBox.append(cov, favStar, favOff);
			// drawn from the favourites store (1.1.1.56)
			window.FundusFav.bind(covBox, () => {
				const on = h.fileId > 0 && window.FundusFav.isOn(h.fileId, h.pinned);
				favStar.hidden = !on;
				favOff.hidden = on;
			});
			// "4 of 12" right above the cover, as the album line (1.1.1.105, Jo): the title's place among
			// the songs of the list
			const coverCol = document.createElement('div');
			coverCol.className = 'fa-audio-covercol';
			coverCol.append(covBox);
			if (queueText(viewer.queue, h)) {
				const pos = document.createElement('div');
				pos.className = 'fa-audio-pos';
				pos.textContent = queueText(viewer.queue, h);
				// no cover: above the title instead
				const place = () => (ownCover && cov.parentNode ? coverCol.prepend(pos) : tags.prepend(pos));
				place();
				cov.addEventListener('error', () => setTimeout(place, 0));
			}
			wrap.append(coverCol, tags, m, playerBar(m));
			box.appendChild(wrap);
			playerTapHome(wrap, h);
			// pages like a picture or a video (1.1.0.67): the same arrows, keys, media keys and swipe
			zoom.img = wrap;   // the element that slides
			zoom.s = 1;
			zoom.x = 0;
			zoom.y = 0;
			imgNav(h);
			imgSlideIn(wrap);
			viewer.audio = null;
			if (h.fileId > 0) {
				api('/api/exif?fileId=' + h.fileId).then((d) => {
					if (seq !== viewer.seq || !d) {
						return;
					}
					viewer.audio = d;
					// (without a cover "4 of 12" stands in here: it stays – it vanished as soon as the tags came, up to 1.3.3.14)
					[...tags.children].forEach((x) => x.classList.contains('fa-audio-pos') || x.remove());
					const line = (cls, text) => {
						if (text) {
							const el = document.createElement('div');
							el.className = cls;
							el.textContent = text;
							tags.appendChild(el);
						}
					};
					line('fa-audio-title', d.title);
					line('fa-audio-artist', d.artist);
					line('fa-audio-album', [d.album, d.year].filter(Boolean).join(' · '));
					tags.appendChild(fmtLine);   // format and bitrate stay below
					if (d.cover && !ownCover) {
						cov.src = coverUrl(h, 800);
					}
					if (!m.paused) {
						mediaSessionNow(h);   // already playing: the tags now known
					}
				}).catch(() => {});
			}
		} else if (mode === 'web') {
			// a web page inside the app (1.1.2.16; every link 1.1.2.19) – how far it is trusted: webTarget
			if (h.webKind === 'insecure') {
				showFail(h, tr('This page is not encrypted (http) and cannot be shown inside Fundus. The share button opens it in the browser.'));
			} else {
				const spinOff = loadCard(box);
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.title || h.name || 'Web');
				if (h.webKind === 'nc') {
					fr.allow = 'clipboard-read; clipboard-write; fullscreen';   // this Nextcloud: as it is
				} else {
					// another site: its scripts in its own origin; no taking over the app (no top navigation),
					// no windows, no downloads. Anything else of this server: no scripts and an origin of its own.
					fr.setAttribute('sandbox', h.webKind === 'site' ? 'allow-scripts allow-forms allow-same-origin' : '');
					fr.setAttribute('referrerpolicy', 'no-referrer');
					fr.allow = 'fullscreen';
				}
				fr.src = h.webUrl;   // set as a property, never written into HTML; before it goes in (Safari history)
				fr.addEventListener('load', () => {
					spinOff();
					if (h.webKind === 'nc') {
						ncSidebarOff(fr);
						return;
					}
					// another site that led on to this server: not shown – there it would count as Fundus
					try {
						if (fr.contentWindow.location.origin === location.origin) {
							fr.remove();
							showFail(h, tr('This link leads back to your server in a way Fundus does not open.'));
						}
					} catch (e) {
						// another site's page: as it should be (not readable from here)
					}
				});
				if (h.webKind === 'nc' && swipeBack) {
					// a page of this Nextcloud (settings, Files …): no swipe back inside it at all – ours nor the browser's
					// (1.2.7.17 / 1.2.7.20, Jo: a swipe there went back to the document before and the page was lost);
					// it is left by "‹" only, as a page one works in
					swipeBack.still(fr);
					fr.dataset.still = '1';   // no edge strip over it either (.fa-edge)
				}
				box.appendChild(fr);
				if (h.webKind === 'nc') {
					ncFrameHold(fr);   // its links leave nothing in the history; "Fundus" leads back here (1.3.3.23)
				}
				if (h.webKind === 'site' && !h.webMap) {
					// many sites do not let themselves be shown inside other pages: then the frame stays empty
					const tip = document.createElement('div');
					tip.className = 'fa-web-tip';
					tip.textContent = tr('Page stays empty? The share button opens it in the browser.');
					box.appendChild(tip);
					setTimeout(() => tip.classList.add('fa-web-tip-off'), 6000);
				}
			}
		} else if (mode === '360') {
			// an Insta360 file in the 360° viewer's own lean page (1.2.7.76): black with the loading card until it is there
			// – and with the list's preview behind it until the viewer shows its own picture (1.3.3.8)
			const cover = window.FundusCover360(box, (n) => listPreview(h, n));
			const spinOff = loadCard(box, tr('Opening the 360° viewer …'));
			const url = D.insta360Embed + h.fileId;
			imgNav(h);   // paged among the pictures like any picture: arrows, ← →
			// asked first (1.2.7.78, Jo: a .insv gave Nextcloud's "Internal server error" page in the window): when the
			// 360° viewer cannot show the file, it is said in Fundus' words and opens as an ordinary picture or video
			fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then((r) => {
				if (seq !== viewer.seq) {
					return;
				}
				if (!r.ok) {
					throw new Error(String(r.status));
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.name);
				fr.allow = 'fullscreen; gyroscope; accelerometer; magnetometer; xr-spatial-tracking';
				fr.className = 'fa-360';
				fr.src = url;   // set before it goes in (Safari's Back)
				fr.classList.add('fa-office-wait');
				fr.addEventListener('load', () => {
					fr.classList.remove('fa-office-wait');
					spinOff();
				}, { once: true });
				box.appendChild(fr);
				cover.frame(fr);
			}).catch((e) => {
				if (seq !== viewer.seq) {
					return;
				}
				cover.off();
				spinOff();
				// a photo can be shown as it is; an Insta360 video cannot be played by the browser (1.2.7.79, Jo: a
				// player that only turned) – said, with the way into Nextcloud and "Try again"
				if (showMode(h) === 'image') {
					no360.add(h.fileId);
					toast(tr('The 360° viewer could not open this file (error {n}) – shown as an ordinary file.', { n: e.message || '?' }), 6000);
					openViewer(h, 'image', true);
				} else {
					fail(tr('The 360° viewer could not open this file (error {n}).', { n: e.message || '?' }), () => openViewer(h, '360', true));
				}
			});
		} else if (mode === 'office') {
			const spinOff = loadCard(box, tr('Starting the office app …'));
			officeUrl(h).then((url) => {
				if (seq !== viewer.seq) {
					return;
				}
				const fr = document.createElement('iframe');
				fr.setAttribute('aria-label', h.name);
				fr.allow = 'clipboard-read; clipboard-write; fullscreen';
				fr.src = url;   // set before it goes in (else Safari adds a step to Back, see MiniMark above)
				fr.classList.add('fa-office-wait');   // hidden behind the loading card until the document is there
				box.appendChild(fr);
				officeHideClose(fr, () => {
					fr.classList.remove('fa-office-wait');
					spinOff();
				});
			}).catch(() => {
				spinOff();
				fail(office.ok === false ? tr('Nextcloud Office is not available on this server.') : tr('The file could not be opened in Nextcloud Office.'));
			});
		} else if (mode === 'pdf') {
			openPdf(h, box, seq).then(() => {
				if (seq === viewer.seq) {
					viewerKeys();
				}
			}).catch(() => fail());
		} else if (mode === 'mail') {
			viewer.text = null;
			loadCard(box);
			mailFetch(h.fileId).then((m) => {
				if (seq !== viewer.seq) {
					return;
				}
				viewer.mailData = m;   // to send, save and print it as it is shown (1.1.2.14)
				window.FundusMail.render(box, m, tr, {
					preferText: viewer.marks.length > 0,   // search words: the text, where they are marked
					openLink: (u) => openLinkInApp(u),   // links in the mail stay in the app (1.1.2.19)
					// no page zoom over the mail from the moment its text is there – the viewer's frame hook
					// only comes with 'load', which waits for every picture (1.2.4.2)
					frameReady: (fr) => noPageZoom(fr.contentWindow),
					attachmentUrl: (id, part) => D.api + '/api/mail/attachment?id=' + id + '&part=' + encodeURIComponent(part),
					// PDFs and pictures in Fundus' own viewer (1.1.2.14, Jo); Back returns to the mail
					openAttachment: (a, url) => {
						const pdf = /\.pdf$/i.test(a.name) || /pdf/i.test(a.type || '');
						const ah = {
							fileId: 0, name: a.name, title: a.name, path: '', type: pdf ? 'pdf' : 'image', mime: a.type,
							url: url + '&view=1', download: url, attachment: m.subject || h.name,
						};
						viewerStepIn(() => openViewer(ah, pdf ? 'pdf' : 'image'));
					},
					highlight: (pre, t) => {
						const found = mailHeadMarks(viewer.marks).concat(highlightInto(pre, t, viewer.marks));
						viewer.text = { pre, t };   // for the find bar
						find.list = [];
						found.forEach((el) => find.list.push({ group: [el] }));
						if (find.list.length) {
							findGo(0);
						}
					},
					onText: (pre) => {
						if (!pre) {
							viewer.text = null;   // the HTML view: set again when its page is there
						}
						mmFindUi(false);
					},
					// the HTML view (1.1.2.14): the search words marked in it, the find bar for it too
					highlightHtml: (doc) => {
						if (seq !== viewer.seq) {
							return;
						}
						viewer.text = { doc };
						const found = mailHeadMarks(viewer.marks).concat(window.FundusMarks.dom(doc.body, viewer.marks));
						find.list = found.map((el) => ({ group: [el] }));
						find.at = -1;
						if (find.list.length) {
							findGo(0);
						} else {
							findUi();
						}
					},
				});
				viewerKeys();
			}).catch((e) => {
				if (seq === viewer.seq) {
					showFail(h, window.FundusMail.error(e, tr));
				}
			});
		} else if (mode === 'help') {
			// the help as a document (1.2.7.114, Jo): find, print, send as for any other – there is nothing to edit
			loadCard(box);
			const doc = document.createElement('div');
			doc.className = 'fx-help fx-help-doc';
			window.FundusHelp.show(doc, (path) => api(path)).then(() => {
				if (seq !== viewer.seq) {
					return;
				}
				box.textContent = '';
				box.appendChild(doc);
				box.scrollTop = 0;
				viewer.text = { doc: { body: doc } };   // for the find bar
				mmFindUi(false);
				viewerKeys();
			}).catch(() => fail(tr('The help could not be loaded.'), () => openViewer(h, mode, true)));
		} else if (mode === 'filing') {
			box.appendChild(h.page.el);   // the properties of a binder (filingProps() in 15-select.js); leaving takes it out, it stays as it is
			viewerGone.push(() => {
				const a = document.activeElement;
				if (a && h.page.el.contains(a)) {
					a.blur();   // a name being typed is kept, as when one goes to the next field
				}
			});
		} else if (mode === 'text') {
			loadCard(box);   // goes with the frame's content when the text is put in
			davFetch(davUrl(h), { credentials: 'same-origin' }).then((r) => {
				if (!r.ok) {
					throw new Error('HTTP ' + r.status);
				}
				return r.text();
			}).then((t) => {
				if (seq !== viewer.seq) {
					return;
				}
				box.textContent = '';
				const pre = document.createElement('pre');
				pre.className = 'fa-vtext';
				const found = highlightInto(pre, t, viewer.marks);
				box.appendChild(pre);
				viewerKeys();   // arrows scroll the text at once (a Fundus search then puts the cursor in its field)
				viewer.text = { pre, t };   // for the find bar (typed words)
				mmFindUi(false);   // the magnifier: the find bar (as for PDFs and in MiniMark)
				found.forEach((el) => find.list.push({ group: [el] }));
				if (find.list.length) {
					findGo(0);
				}
			}).catch(() => fail());
		}
		const wasHidden = $('fa-viewer').hidden;
		$('fa-viewer').hidden = false;
		// soft in (1.1.2.45/47, Jo: every change soft – one door): from the music bar into the big player;
		// in two columns every file from the list – the first fades in, the next fades over the one before
		// (one column: the viewer slides in, swipeBack.enter; paging has its own slide)
		if (viewer.fadeIn && wasHidden) {
			viewerFade($('fa-viewer'), 320);
		} else if (viewer.fromList && (isSplit() || !wasHidden)) {
			viewerFade(wasHidden ? $('fa-viewer') : $('fa-viewer-frame'), 220);
		}
		viewer.fadeIn = false;
		imgNavFresh();   // the arrows, in every viewer
		navShown();
		miniDraw();   // the music bar steps aside while the viewer is open
		viewerBackIcon();
		viewerDragUi();
		splitRemember(h, mode);   // also in one column: turning to two columns shows it (1.1.2.34)
		if (swipeBack) {
			swipeBack.active(true);
			if (wasHidden && !isSplit()) {
				swipeBack.enter();   // slides in from the right
			}
		}
		// one column: the open file is a step of the back stack (1.2.4.26: not of the browser's history);
		// two columns: no step – Back belongs to the list (1.1.2.32)
		if (!noPush && !isSplit()) {
			nav.viewer = true;
		}
		histSync();
		viewerWhere(h, mode, seq);
	}

	/**
	 * Alongside opening (no wait): is the file still where the list says? Moved meanwhile (the index
	 * had not caught up): open it again from its new place. Gone: close, say so, and the list drops it.
	 */
	async function viewerWhere(h, mode, seq) {
		if (!h.fileId || h.whereChecked || h.mail) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + h.fileId);
		} catch (e) {
			return;   // offline or signed out: opening shows its own message
		}
		if (seq !== viewer.seq || viewer.hit !== h || $('fa-viewer').hidden) {
			return;
		}
		if (r.exists === false) {
			if (viewerDirty()) {
				return;   // checkViewerGone() handles unsaved text
			}
			nav.viewer = false;
			closeViewerNow();
			toast(tr('The file was not found.'));
			search(false, true);
			return;
		}
		if (typeof r.path === 'string' && r.path !== '' && r.path !== h.path) {
			h.path = r.path;
			h.name = r.name || h.name;
			h.whereChecked = true;
			if (!viewerDirty()) {
				openViewer(h, mode, true);
			}
			search(false, true);
		}
	}

	/*
	 * Paging through images in the viewer (1.0.4.39): the images of the list, in its order (with the
	 * list filtered to a folder: that folder's images). Arrows at the sides, a swipe to the left or
	 * right (touch), the arrow keys; "3 of 17" under the title; the next and previous image load ahead.
	 * Paging replaces the shown image – Back still closes the viewer. Near the end of the loaded part
	 * of the list the next one loads by itself (markLast), on both sides (1.3.3.3, Jo: it stopped there).
	 */
	/** What slides and zooms as a page: pictures, videos, the 360° viewer, music (swipe, media keys). */
	const PAGED = ['image', 'video', 'audio', '360'];
	/*
	 * The entry before / after – one door (1.3.3.5, Jo: list and viewer, one column and two, keys, clicks and
	 * swipes alike). Arrows, ← →, swipes, ↑ ↓ and the next one after deleting all ask here: every entry of the
	 * list that Fundus opens, in its order, the next part loaded when what is loaded ends.
	 * opts.any: folders and albums too (↑ ↓ moving the mark, which opens nothing); opts.ok: only these.
	 */
	function entryList(any) {
		return (st.hitList || []).filter((x) => !isDeleted(x)
			&& (x.type === 'folder' || x.type === 'album' ? !!any : !!any || !!(openMode(x) || showMode(x))));
	}
	/** An album has no file of its own: its key; a folder its path. */
	function entryIs(a, b) {
		return a.type === 'album' || b.type === 'album' ? a.type === b.type && entryKey(a) === entryKey(b) : sameHit(a, b);
	}
	/** Among what is loaded; null: none there (perhaps not loaded yet – entryFind). */
	function entryNear(h, dir, opts = {}) {
		const list = entryList(opts.any);
		const i = list.findIndex((x) => entryIs(x, h));
		if (i < 0) {
			return null;
		}
		const rest = dir > 0 ? list.slice(i + 1) : list.slice(0, i).reverse();
		return rest.find(opts.ok ? opts.ok(list) : () => true) || null;
	}
	/**
	 * The same, loading on until there is one – at most ten parts of the list at a time. The list is another one
	 * meanwhile (search changed) and holds this entry further down than loaded: it goes there first (1.3.3.13).
	 */
	async function entryFind(h, dir, opts = {}) {
		let still = 0;
		if (!entryList(opts.any).some((x) => entryIs(x, h)) && !(await listGo(h, 8))) {
			return null;
		}
		for (let n = 0; ; n++) {
			const t = entryNear(h, dir, opts);
			if (t || n >= 10 || !partLeft(dir) || !entryList(opts.any).some((x) => entryIs(x, h))) {
				return t;
			}
			const was = st.base + '-' + st.offset;
			await listPart(dir);
			still = was === st.base + '-' + st.offset ? still + 1 : 0;
			if (st.failed || still > 1) {
				return null;   // the server does not answer: it stays, the next try asks again
			}
		}
	}
	function imgIndex(list, h) {
		return list.findIndex((x) => sameHit(x, h));
	}
	/** Is there anything to turn to, loaded or not yet? */
	function entryMany() {
		return entryList().length > 1 || partLeft(1) || partLeft(-1);
	}
	/** "3 of 17": in a list of nothing else the place in the whole list, else among those loaded ("17+": more to come). */
	function imgCount(list, i) {
		if (st.partOf) {
			return '';   // the part around an entry of a very long list: its place in the whole is not known (1.3.3.11)
		}
		if (list.length === st.hitList.length) {
			return tr('{n} of {all}', { n: fmtN(st.base + i + 1), all: fmtN(st.total) + (st.more ? '+' : '') });
		}
		return st.base > 0 ? '' : tr('{n} of {all}', { n: i + 1, all: list.length + (partLeft(1) || st.more ? '+' : '') });
	}
	/** A song opened from a list that holds other files too, and that list is still shown: paging goes through all of them. */
	function queueMixed(h) {
		const q = viewer.queue;
		return !!q && !q.pure && q.key === st.shownKey && imgIndex(entryList(), h) >= 0;
	}
	/** Another part of the list came while a file is shown, or the viewer became large or small. */
	function imgNavFresh() {
		if (viewer.hit && !$('fa-viewer').hidden && !viewer.leaving) {
			imgNav(viewer.hit);
		}
	}
	/*
	 * The arrows in the viewer – ‹ › to the next file, ↑ ↓ through a document – fade away after some seconds, in
	 * every viewer (1.3.3.3, Jo), and come back as usual elsewhere: the mouse moved or clicked, a tap, a file picked
	 * in the list. Turning on with keys or a swipe leaves them away. A mouse resting on an arrow, or an arrow
	 * reached with the keyboard, keeps them. Over a page of another server (Office, a web page) neither mouse nor
	 * tap can be noticed: there they stay, else nothing would bring them back.
	 * A click or tap in what is shown, not on a control, switches them off and on (1.3.3.6, Jo). Switched off so
	 * they stay away: a moved mouse alone does not bring them back, the next click, tap or file from the list does.
	 */
	const NAV_MS = 4000;
	const NAV_ARROWS = '.fa-imgnav, .fa-totop';
	const navMedia = () => PAGED.includes(viewer.mode) && viewer.mode !== 'audio';
	/*
	 * Two columns, the search changed meanwhile (1.3.3.10, Jo): the list is a new one, the document on the right still
	 * the one before. A click or tap on the document brings its card into sight and marks it – when the list has it.
	 * A card further down than loaded: the server says where it is (parameter "at"), only then the list moves there.
	 * The player has its own way (playerTapHome); while writing a click only sets the caret.
	 */
	async function listFollow(tries = 0) {
		const h = viewer.hit;
		if ($('fa-viewer').hidden || !listInView() || !h || !h.path || viewer.mode === 'audio'
			|| $('fa-viewer-edit').classList.contains('fa-editing')) {
			return;
		}
		if (st.shownKey !== lastKey() || st.fresh || listPart.run) {
			// the list for what was just typed is still on its way
			if (tries < 20) {
				setTimeout(() => {
					if (viewer.hit === h) {
						listFollow(tries + 1);
					}
				}, 250);
			}
			return;
		}
		if (entryList(true).some((x) => entryIs(x, h))) {
			markLast(h.path);
			return;
		}
		const ask = st.shownKey + '|' + st.total + '|' + h.path;
		if (listHolds(h) === false || listFollow.run === ask) {
			return;   // all loaded, or asked already: not in this list
		}
		listFollow.run = ask;
		try {
			if (await listGo(h, 8) && viewer.hit === h) {
				markLast(h.path);
			}
		} catch (e) {
			// no answer: the list stays, the next click asks again
		} finally {
			listFollow.run = null;
		}
	}
	/** Every page shown inside this element is listened to; false: one cannot be (or is not there yet). */
	function navFrames(root) {
		return [...root.querySelectorAll('iframe')].every((fr) => {
			if (!fr.getClientRects().length || fr.offsetWidth < 20 || fr.offsetHeight < 20) {
				return true;   // out of sight
			}
			if (fr.hasAttribute('sandbox') && !fr.sandbox.contains('allow-scripts')) {
				return false;   // Safari runs no listener of ours in a page without scripts
			}
			try {
				const w = fr.contentWindow;
				const d = w.document;
				if (d.readyState !== 'complete' || (w.location.href === 'about:blank' && fr.getAttribute('src'))) {
					return false;   // still loading: its page comes with a window of its own
				}
				if (!w.fxNavHeard) {
					w.fxNavHeard = true;
					navListen(w);
				}
				return navFrames(d);
			} catch (e) {
				return false;
			}
		});
	}
	function navWake() {
		clearTimeout(navWake.t);
		const v = $('fa-viewer');
		if (v.classList.contains('fa-nav-off')) {
			v.classList.remove('fa-nav-off');
			navWake.on = Date.now();
		}
		navWake.put = false;
		if (v.hidden) {
			return;
		}
		navWake.t = setTimeout(() => {
			if (v.hidden) {
				return;
			}
			const arrows = [...v.querySelectorAll(NAV_ARROWS)];
			const mouse = matchMedia('(hover: hover)').matches;
			if (arrows.some((x) => x.matches(':focus-visible') || (mouse && x.matches(':hover'))) || !navFrames($('fa-viewer-frame'))) {
				navWake();
			} else {
				v.classList.add('fa-nav-off');
			}
		}, NAV_MS);
	}
	/** Something to press or write in – everything else is the page itself. */
	function navControl(e) {
		const t = e.target;
		if (!t || t.nodeType !== 1) {
			return false;
		}
		if (t.closest('button, a[href], input, select, textarea, label, summary, audio, [role="button"], [role="slider"], [role="checkbox"], [role="menuitem"], [role="tab"]')) {
			return true;
		}
		if (t.tagName === 'VIDEO') {
			const b = t.getBoundingClientRect();
			return t.controls && e.clientY > b.bottom - 64;   // the browser's own bar at the lower edge
		}
		// the copy button of a code block (MiniMark 1.4.5.2, Jo: for working through an installation guide): it is painted on
		// the block, not an element of its own – MiniMark knows where it is. Without this a tap on it also put the page
		// arrows away. By finger there is no "pointer" cursor to tell it by.
		const w = t.ownerDocument.defaultView;
		if (typeof w.copyHit === 'function' && w.copyHit(e)) {
			return true;
		}
		return w.getComputedStyle(t).cursor === 'pointer';
	}
	/** A click or tap: brings the arrows back, or – in the page shown, not on a control – puts them away. */
	function navTap(e) {
		const v = $('fa-viewer');
		if (e.target && (e.target.ownerDocument !== document || $('fa-viewer-frame').contains(e.target)) && !navControl(e)) {
			listFollow();
		}
		if (v.classList.contains('fa-nav-off')) {
			navWake.at = Date.now();
			/*
			 * By finger the arrows come back only after the click (1.3.3.24, Jo, iPad: "next" and the cover often needed a
			 * second tap, only since the arrows fade and a tap brings them back – 1.3.3.3 and 1.3.3.6). iPhone and iPad send a
			 * mouse move before the click of a tap; when something to press comes into sight just then, they take the tap for
			 * "pointing at it" and give no click. So nothing may appear between the finger going up and the click.
			 */
			clearTimeout(navTap.t);
			if (e.pointerType === 'mouse') {
				navWake();
			} else {
				navTap.t = setTimeout(navWake, 400);
			}
			return;
		}
		const page = e.target && (e.target.ownerDocument !== document || $('fa-viewer-frame').contains(e.target));
		if (!page || navControl(e)
			|| Date.now() - (navWake.on || 0) < 600   // the mouse on its way to this click has just brought them
			|| viewer.mode === 'audio'   // the player: a tap there leads to the list (playerTapHome)
			|| $('fa-viewer-edit').classList.contains('fa-editing')) {   // written in: a click sets the caret
			navWake();
			return;
		}
		clearTimeout(navWake.t);
		v.classList.add('fa-nav-off');
		navWake.put = true;
	}
	/*
	 * EVERY BUTTON ANSWERS THE FIRST TAP on iPhone and iPad (1.3.3.24, Jo: the player's buttons, the cover, and after them
	 * others like the filter button often needed a second one). There a tap becomes a click only after a pretended mouse move;
	 * whatever comes into sight, or is still being pointed at, can swallow the click. So Fundus gives the click itself as
	 * soon as the finger goes up, and iOS' own is called off (preventDefault). One door for all buttons of the app, and in the
	 * music player for its whole page (the cover leads to the list, playerTapHome).
	 *
	 * Left to iOS as before:
	 *  - a finger that moved or stayed (scrolling, a swipe, a long press), two fingers, a tap that stops a coasting list;
	 *  - the rows of the list: they have swipes, long press and links of their own;
	 *  - while something is being typed: iOS then takes the focus away as it should;
	 *  - whoever has handled the tap already (barTap): listened to last, on the document.
	 * Sound may start and windows may open from here: the end of a touch counts as the user's own act.
	 * Android and computers do not need it. Test: tests/ui/tap_first.js (touch events only, without the click).
	 */
	function tapSetup() {
		if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
			return;
		}
		let at = null;
		let scrolled = 0;
		document.addEventListener('scroll', () => {
			scrolled = Date.now();
		}, { capture: true, passive: true });
		const target = (t) => {
			if (!(t instanceof Element) || t.closest('#fa-results')) {
				return null;
			}
			const b = t.closest('button, [role="button"], a, label, input, select, textarea, audio, [role="slider"], [contenteditable]');
			if (b) {
				return b.matches('button:not(:disabled), [role="button"]') ? b : null;
			}
			return viewer.mode === 'audio' && t.closest('#fa-viewer-frame') ? t : null;
		};
		document.addEventListener('touchstart', (e) => {
			const el = e.touches.length === 1 && Date.now() - scrolled > 120 ? target(e.target) : null;
			at = el ? { el, x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
		}, { capture: true, passive: true });
		document.addEventListener('touchmove', (e) => {
			if (at && (e.touches.length !== 1 || Math.hypot(e.touches[0].clientX - at.x, e.touches[0].clientY - at.y) > 12)) {
				at = null;
			}
		}, { capture: true, passive: true });
		document.addEventListener('touchcancel', () => {
			at = null;
		}, { capture: true, passive: true });
		document.addEventListener('touchend', (e) => {
			const a = at;
			at = null;
			const on = document.activeElement;
			if (!a || e.defaultPrevented || !e.cancelable || e.touches.length || Date.now() - a.t > 500 || scrolled > a.t || !a.el.isConnected
				|| (on && (/^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName) || on.isContentEditable))) {
				return;
			}
			e.preventDefault();
			a.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: a.x, clientY: a.y }));
		});
	}
	/*
	 * Measuring aid (1.3.3.24, Jo, Mac: clicked from another program into Fundus, play/pause answers only the second click).
	 * macOS keeps the click that brings a window to the front to itself, unless the browser asks for it. What of it a page
	 * gets to know in Safari's app window is not known here: the first events after the window came to the front go into the size log.
	 */
	function focusProbe() {
		if (splitTouch()) {
			return;
		}
		const KINDS = ['mousemove', 'mouseover', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keyup'];
		window.addEventListener('focus', () => {
			const t0 = performance.now();
			const got = [];
			const hear = (e) => {
				const el = e.target instanceof Element ? e.target.closest('button') || e.target : null;
				if (got.length < 10 && !(e.type === 'mousemove' && got.some((x) => x.startsWith('mousemove')))) {
					got.push(e.type + (e.buttons ? ' b' + e.buttons : '') + (e.metaKey ? ' cmd' : '') + ' +' + Math.round(performance.now() - t0)
						+ (el && el.tagName ? ' ' + (el.id || String(el.className).split(' ')[0] || el.tagName) : ''));
				}
			};
			KINDS.forEach((k) => window.addEventListener(k, hear, { capture: true, passive: true }));
			setTimeout(() => {
				KINDS.forEach((k) => window.removeEventListener(k, hear, { capture: true }));
				sizeLog('window to the front: ' + (got.join(', ') || 'nothing'));
			}, 1000);
		});
	}
	/** A file shown: arrows that had faded stay away while turning on, else the time starts anew. */
	function navShown() {
		const turned = viewer.turned;
		viewer.turned = false;
		if (!turned || !$('fa-viewer').classList.contains('fa-nav-off')) {
			navWake();
		}
	}
	/** The mouse really moved (a new page under a resting one also tells of a move), a click or a tap. */
	function navListen(target) {
		// MiniMark keeps mouse and touch to itself while reading; its own door for "the reader does something" still tells
		const on = (type, fn) => (typeof target.evOn === 'function'
			? target.evOn(target, type, 'Fundus arrows', fn, { capture: true, passive: true, user: true })
			: target.addEventListener(type, fn, { capture: true, passive: true }));
		let at = '';
		on('pointermove', (e) => {
			const now = e.clientX + ',' + e.clientY;
			if (e.pointerType === 'mouse' && now !== at) {
				if (at && !navWake.put) {
					navWake();
				}
				at = now;
			}
		});
		// a tap by finger (a swipe or scrolling is none); a video swallows its click, so it is measured here
		let down = null;
		on('pointerdown', (e) => {
			down = { x: e.clientX, y: e.clientY, t: Date.now() };
		});
		on('pointerup', (e) => {
			if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && Date.now() - down.t < 600) {
				navTap(e);
			}
			down = null;
		});
	}
	// the very tap that brought the arrows back does not press the one that appears under the finger
	$('fa-viewer').addEventListener('click', (e) => {
		if (Date.now() - (navWake.at || 0) < 400 && e.target.closest(NAV_ARROWS)) {
			e.stopPropagation();
			e.preventDefault();
		}
	}, true);
	navListen($('fa-viewer'));
	// a page inside the viewer is listened to as soon as it is there
	$('fa-viewer').addEventListener('load', () => navFrames($('fa-viewer-frame')), true);
	function imgNav(h) {
		// in a picture the arrows lie on it; a document's page scrolls and is emptied and filled by itself: on the viewer
		const media = navMedia();
		const box = media ? $('fa-viewer-frame') : $('fa-viewer');
		const cnt = $('fa-viewer-count');
		const list = entryList();
		const i = list.findIndex((x) => sameHit(x, h));
		document.querySelectorAll('#fa-viewer .fa-imgnav').forEach((x) => {
			if (x.parentNode !== box) {
				x.remove();   // from the file before, in the other place
			}
		});
		// music: through its queue, whatever the list beside it shows (1.3.3.15, Jo)
		const q = viewer.mode === 'audio' && !queueMixed(h) ? viewer.queue : null;
		if (q ? !queueLeft(q, h, 1) && !queueLeft(q, h, -1) : (i < 0 ? !listHolds(h) : !entryMany())) {
			box.querySelectorAll(':scope > .fa-imgnav').forEach((x) => x.remove());
			cnt.hidden = true;
			return;
		}
		cnt.textContent = q ? queueText(q, h) : (i < 0 ? '' : imgCount(list, i));
		if (q && document.querySelector('.fa-audio-pos') && cnt.textContent) {
			document.querySelector('.fa-audio-pos').textContent = cnt.textContent;
		}
		cnt.hidden = cnt.textContent === '';
		const arrow = (dir) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-imgnav fa-imgnav-' + (dir < 0 ? 'prev' : 'next');
			b.setAttribute('aria-label', tr(dir < 0 ? 'Previous file' : 'Next file'));
			b.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'
				+ (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				navWake();
				entryGo(dir);
			});
			return b;
		};
		[[-1, i > 0], [1, i < list.length - 1]].forEach(([dir, near]) => {
			const has = box.querySelector(':scope > .fa-imgnav-' + (dir < 0 ? 'prev' : 'next'));
			if (q ? !queueLeft(q, h, dir) : !near && !partLeft(dir) && i >= 0) {
				if (has) {
					has.remove();
				}
			} else if (!has) {
				box.appendChild(arrow(dir));
			}
		});
		// load ahead, so paging shows the image at once (kept: see imgGet)
		imgKeep([i > 0 ? list[i - 1] : null, h, i < 0 ? null : list[i + 1]]);   // as up to 1.0.4.40: the one before and the one after
	}
	/*
	 * The pictures loaded ahead are kept as elements (1.0.4.47). A loose new Image() could be
	 * thrown away again by the browser – and Nextcloud sends files with "do not store", so the
	 * picture was then loaded anew on paging: black for seconds. Now the very element that loaded
	 * ahead is the one shown. Kept: the shown one and its neighbours; all go when the viewer closes.
	 */
	const imgCache = new Map();   // WebDAV address → <img>
	/*
	 * Pictures in the viewer – loaded as up to 1.0.4.40, when paging on the iPhone was quick: the
	 * original file, and Nextcloud's preview only for a format the browser cannot show (HEIC in
	 * Chrome). What 1.0.4.41–51 added made it slow and is gone again (1.0.4.52):
	 *  - img.decode() on the shown picture and on the ones loaded ahead: it decodes a 12-megapixel
	 *    photo in full (48 MB each) – Safari otherwise draws it at screen size; on the iPhone
	 *    seconds, and its memory threw the decoded pictures out again;
	 *  - will-change: transform and a transform kept on the picture at rest: a layer of its own,
	 *    drawn at full size – a transform is set now only while it moves or is zoomed;
	 *  - Nextcloud's preview first (1.0.4.49): made on the server first (seconds), and none at all
	 *    for HEIC on this server (no Imagick) – the original only after that failed.
	 * Kept from 1.0.4.47: the elements loaded ahead are held (a loose new Image() could be thrown
	 * away – Nextcloud sends files with "do not store"), so paging shows the very element.
	 */
	/** The square preview the list shows, n pixels wide (the same address: the browser has the small one already). */
	function listPreview(h, n) {
		return D.root + '/index.php/core/preview?fileId=' + h.fileId + '&x=' + n + '&y=' + n + '&a=0&mode=cover&forceIcon=0&v=' + (h.mtime || 0);
	}
	function imgPreview(h) {
		return D.root + '/index.php/core/preview?fileId=' + h.fileId + '&x=2048&y=2048&a=1';
	}
	function imgGet(h) {
		const url = davUrl(h);
		let im = imgCache.get(url);
		if (!im) {
			im = new Image();
			im.alt = h.name;
			im.addEventListener('error', () => {
				// Formats the browser cannot show (e.g. HEIC, RAW): Nextcloud's preview instead.
				if (!im.fxTried && h.fileId) {
					im.fxTried = true;
					im.src = imgPreview(h);
				} else {
					im.fxFailed = true;
					im.dispatchEvent(new Event('fxfail'));
				}
			});
			im.src = url;
			imgCache.set(url, im);
		}
		return im;
	}
	/**
	 * A video's element: only its length and first frame are fetched ahead (preload "metadata", and
	 * "#t=0.001" so that Safari shows the first frame), never the video itself. Kept like pictures.
	 */
	function vidGet(h) {
		const url = davUrl(h);
		let m = imgCache.get(url);
		if (!m) {
			m = document.createElement('video');
			m.controls = true;
			m.preload = 'metadata';
			m.playsInline = true;
			m.setAttribute('playsinline', '');
			m.addEventListener('error', () => {
				// what went wrong, in the size log (1.2.3.37, Jo: a video did not play over a slow line);
				// a failed element is not kept – opened again, it loads afresh
				const e = m.error;
				const kind = e ? ({ 1: 'aborted', 2: 'network', 3: 'decode', 4: 'format or server' })[e.code] || 'code ' + e.code : 'unknown';
				sizeLog('video error: ' + kind + (e && e.message ? ' – ' + e.message : '') + ' (' + (h.name || '') + ', ' + (m.fxGot ? 'data had come' : 'no data yet') + ')');
				if (imgCache.get(url) === m) {
					imgCache.delete(url);
				}
				m.fxFailed = true;
				m.dispatchEvent(new Event('fxfail'));
			});
			const got = () => {
				m.fxGot = true;
			};
			m.addEventListener('progress', got);
			m.addEventListener('loadedmetadata', got);
			m.addEventListener('play', () => mediaSessionNow(h));
			// a still picture from the server while the first frame is not there yet (1.1.0.20; none
			// if the server makes no video previews – then nothing is drawn, as before)
			if (h.fileId) {
				// loaded here first: once it is there, the video shows a picture (the iPhone fetches
				// no frame of a video before play is tapped, 1.1.0.23)
				const pi = new Image();
				pi.onload = () => {
					m.fxPoster = true;
					m.dispatchEvent(new Event('fxposter'));
				};
				pi.src = imgPreview(h);
				m.fxPosterImg = pi;   // held, so the browser does not drop it
				m.poster = pi.src;
			}
			m.src = url + '#t=0.001';
			imgCache.set(url, m);
		}
		return m;
	}
	/*
	 * A video that has not fetched anything yet is told to (1.1.0.20). On the iPhone a video made
	 * without a tap (loaded ahead, or reached by a swipe) sometimes stayed black: Safari had not
	 * started fetching its first frame. load() from within the swipe or tap itself, and again when it
	 * is shown and still nothing came.
	 */
	function vidWake(m) {
		if (m && m.tagName === 'VIDEO' && !m.fxFailed && m.readyState === 0 && m.networkState !== 2) {
			try {
				m.load();
			} catch (e) {
				// stays as it is
			}
		}
	}
	/** Loads these ahead (pictures held, not decoded; videos only their first frame); forgets all others. */
	function imgKeep(hits) {
		const keep = new Set();
		hits.forEach((x) => {
			if (x && showMode(x) === 'image') {
				imgGet(x);
				keep.add(davUrl(x));
			} else if (x && showMode(x) === 'video') {
				vidGet(x);
				keep.add(davUrl(x));
			}
		});
		for (const [url, im] of imgCache) {
			if (!keep.has(url) && im !== zoom.img) {
				if (im.pause) {
					im.pause();
					im.removeAttribute('src');   // a video forgotten: its loading stops too
					im.load();
				}
				imgCache.delete(url);
			}
		}
	}
	/** Loaded (the browser draws it as soon as it is shown) – or failed. */
	function imgReady(img) {
		if ((img.complete && img.naturalWidth) || img.fxFailed) {
			return Promise.resolve();
		}
		return new Promise((res) => {
			const done = () => {
				img.removeEventListener('load', done);
				img.removeEventListener('fxfail', done);
				res();
			};
			img.addEventListener('load', done);
			img.addEventListener('fxfail', done);
		});
	}
	/** Still loading after a moment: a spinner in the middle until it is there. */
	/*
	 * The spinner for a file being prepared (all kinds, 1.0.4.68): in the frame at once, visible only
	 * after 0.25 s (fx-spin-late – by the style sheet, so it also turns while the page is busy).
	 * Returns the function that removes it.
	 */
	function viewSpin(box, cls) {
		const sp = document.createElement('div');
		sp.className = 'fx-mmspin fx-spin-late' + (cls ? ' ' + cls : '');
		box.appendChild(sp);
		return () => sp.remove();
	}

	/*
	 * The one loading display of the viewer (1.1.0.23, for all files since 1.1.0.42): the card with
	 * the ring and "Loading" (or what is said, e.g. Office starting) – as MiniMark shows it. The gold
	 * spinner alone was hardly visible on a dark or busy picture. high: higher up (pictures, videos:
	 * not on a video's play button). Returns the function that removes it. Its "Cancel" (after 2 s) is the
	 * viewer's Back (1.2.4.8): closing stops what is still loading.
	 */
	function loadCard(box, label, high, more) {
		const bar = window.FundusMiniMark && window.FundusMiniMark.bar ? window.FundusMiniMark.bar(box, {
			load: label || tr('Loading'),
			cancel: tr('Cancel'),
			onCancel: closeViewer,
			// a download Fundus runs itself (PDF) can also pause and resume (1.2.4.8)
			pause: tr('Pause download'),
			resume: tr('Resume download'),
			paused: tr('Download paused'),
			onPause: more && more.onPause,
		}) : null;
		const card = box.querySelector('.fx-mmring:last-of-type');
		if (card && high) {
			card.classList.add('fa-mediaring');
		}
		if (bar && bar.done) {
			const off = () => bar.done();
			off.progress = (loaded, total) => bar.progress(loaded, total);   // a percentage where it is known (1.1.2.91)
			off.paused = (on, why) => bar.paused(on, why);
			return off;
		}
		return viewSpin(box, 'fa-imgspin');
	}

	function imgSpin(img, box, seq) {
		const spinOff = loadCard(box, '', true);
		// nothing came after a while (Safari now and then leaves a request hanging – the picture
		// stayed black until paged away and back, Jo 1.0.4.54): ask for it once more
		const again = setTimeout(() => {
			if (zoom.img === img && img.tagName === 'IMG' && !(img.complete && img.naturalWidth) && !img.fxFailed) {
				const u = img.src;
				img.removeAttribute('src');
				img.src = u;
			}
		}, 6000);
		imgReady(img).then(() => {
			clearTimeout(again);
			spinOff();
		});
		// another file shown meanwhile: the frame was emptied, the spinner with it
		void seq;
	}

