//@@ app.js – the list: rows, A-Z bar, delete queue
	/*
	 * The A–Z bar (1.1.1.4, Jo's variant C): with "Music & audio" and Artist, Album or Title chosen,
	 * a column A–Z (and #) on the right; the letters that occur are gold and jump to the first entry
	 * with that letter (tap or slide along), the others are dots. Parts of the list not loaded yet
	 * load first.
	 */
	const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
	let azEl = null;
	let azWant = '';
	let azBusy = false;
	function azDraw() {
		const on = !!(afield() && !album() && st.alpha && Object.keys(st.alpha).length && st.total > 0);
		// measuring aid (1.2.3.9, Jo: now and then the music list showed without the bar and the page
		// arrows): each change of the bar, why, and how it is drawn a moment later
		const why = (afield() || '-') + (album() ? ' album' : '') + ' alpha ' + (st.alpha ? Object.keys(st.alpha).length : 0) + ' total ' + st.total;
		if (on !== azDraw.on) {
			azDraw.on = on;
			sizeLog('az ' + (on ? 'on' : 'off') + ' (' + why + ')');
			if (on) {
				setTimeout(() => {
					if (azEl) {
						const cs = getComputedStyle(azEl);
						const r = azEl.getBoundingClientRect();
						sizeLog('az shown ' + (azEl.hidden ? 'hidden' : cs.display + '/' + cs.opacity + '/' + cs.visibility) + ' ' + Math.round(r.top) + '+' + Math.round(r.height) + (cs.transform !== 'none' ? ' ' + cs.transform : ''));
					}
				}, 800);
			}
		}
		if (!on) {
			if (azEl) {
				azEl.hidden = true;
			}
			document.body.classList.remove('fa-az-on');
			return;
		}
		if (!azEl) {
			azEl = document.createElement('nav');
			azEl.id = 'fa-az';
			azEl.className = 'fa-az';
			azEl.setAttribute('aria-label', tr('Jump to letter'));
			AZ.forEach((L) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.dataset.l = L;
				azEl.appendChild(b);
			});
			const tip = document.createElement('div');
			tip.className = 'fa-az-tip';
			tip.hidden = true;
			document.body.appendChild(tip);
			let down = false;
			let tipT = 0;
			const at = (e) => {
				const r = azEl.getBoundingClientRect();
				const k = Math.floor((e.clientY - r.top) / (r.height / AZ.length));
				return AZ[Math.max(0, Math.min(AZ.length - 1, k))];
			};
			const pick = (e) => {
				const L = at(e);
				if (st.alpha && st.alpha[L] !== undefined) {
					clearTimeout(tipT);
					tip.textContent = L;
					// over the list (1.2.3.7, Jo: in two columns the letter stood in the middle of the
					// screen – under the viewer, never seen)
					const m = isSplit() ? document.querySelector('.fa-main').getBoundingClientRect() : null;
					tip.style.left = m ? Math.round(m.left + m.width / 2) + 'px' : '';
					tip.hidden = false;
					if (L !== pick.last) {
						pick.last = L;
						sizeLog('az ' + L + ' at ' + Math.round(listY()) + ' (' + e.pointerType + ')');   // measuring aid (1.2.3.7)
					}
					azJump(L);
				}
			};
			azEl.addEventListener('pointerdown', (e) => {
				e.preventDefault();
				down = true;
				try {
					azEl.setPointerCapture(e.pointerId);
				} catch (x) {
					// older browsers: without capture
				}
				pick(e);
			});
			azEl.addEventListener('pointermove', (e) => {
				if (down) {
					pick(e);
				}
			});
			const up = () => {
				down = false;
				pick.last = '';
				clearTimeout(tipT);
				tipT = setTimeout(() => { tip.hidden = true; }, 400);
			};
			azEl.addEventListener('pointerup', up);
			azEl.addEventListener('pointercancel', up);
			azEl.addEventListener('click', (e) => {
				const b = e.target.closest('button');
				if (b && e.detail === 0 && st.alpha && st.alpha[b.dataset.l] !== undefined) {
					azJump(b.dataset.l);   // keyboard, screen reader
				}
			});
			document.body.appendChild(azEl);
		}
		[...azEl.children].forEach((b) => {
			const has = st.alpha[b.dataset.l] !== undefined;
			b.textContent = has ? b.dataset.l : '•';
			b.classList.toggle('fa-az-has', has);
			b.tabIndex = has ? 0 : -1;
			b.setAttribute('aria-hidden', has ? 'false' : 'true');
		});
		azPlace();
		azEl.hidden = false;
		document.body.classList.add('fa-az-on');
		azMark();
	}

	/*
	 * The letter of the first row in sight is marked in the bar (1.1.1.11, Jo) – while the list is
	 * scrolled, and after a jump.
	 */
	let azRaf = 0;
	function azMark() {
		if (!azEl || azEl.hidden) {
			return;
		}
		const a = winAnchor($('fa-results'));
		const h = a ? a.li.fxHit : null;
		const L = h && h.letter ? h.letter : '';
		[...azEl.children].forEach((b) => b.classList.toggle('fa-az-cur', b.dataset.l === L));
	}
	listBox().addEventListener('scroll', () => {
		if (azEl && !azEl.hidden && !azRaf) {
			azRaf = requestAnimationFrame(() => {
				azRaf = 0;
				azMark();
			});
		}
	}, { passive: true });
	// the bar starts below the head (its height differs: chips, a second row)
	function azPlace() {
		const head = document.querySelector('.fa-head');
		if (azEl && head) {
			// the head's own height (1.1.2.45, Jo: squeezed to one row on the Mac) – it always stands at the
			// top; its place on screen is no measure: while a sheet holds the page still it is shifted up
			const top = head.offsetHeight + 8 + 'px';
			azEl.style.setProperty('--fa-az-top', top);
			// also as its own value (1.1.2.40, Jo: on the Mac the bar showed only after resizing the
			// window – Safari did not draw it anew for the changed variable alone)
			azEl.style.top = top;
		}
	}
	window.addEventListener('resize', () => { if (azEl && !azEl.hidden) azPlace(); });

	async function azJump(L) {
		azWant = L;
		if (azBusy) {
			return;   // the newest letter is taken up when the running load is done
		}
		azBusy = true;
		try {
			while (azWant) {
				const want = azWant;
				const idx = st.alpha ? st.alpha[want] : undefined;
				if (idx === undefined) {
					break;
				}
				await winAt(idx, 8);
				if (want === azWant) {
					azWant = '';
				}
			}
		} finally {
			azBusy = false;
		}
	}


	/*
	 * Favourites (1.1.1.11, Jo's "A"; for every entry since 1.1.1.32): a small gold star at the
	 * corner of the cover, the clip's picture or the file's badge – not in the title any more. An
	 * album: full when all its songs are favourites, half when some are.
	 */
	function favBox(h, pic) {
		// the star clicked away (1.1.1.46): the list again
		return window.FundusFav.box(h, pic, tr, fmtN, true);
	}

	function renderHit(h) {
		const li = document.createElement('li');
		li.dataset.path = h.path || '';
		li.dataset.thumbKey = [h.fileId, h.mtime, h.thumb || '', h.title || ''].join('|');   // same preview (showResults)
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'fa-hit';
		const badge = document.createElement('span');
		badge.className = 'fa-type fa-type-' + h.type;
		badge.textContent = h.type === 'clip' ? 'CLIP' : /\.(md|markdown|mdown)$/i.test(h.name) ? 'MD' : h.type === 'code' ? codeLabel(h.name) : (TYPE_LABEL[h.type] || '···');
		// Music with a cover (only with the kind "Music & audio" chosen, the server decides; 1.1.0.66):
		// the cover as the clip's picture is shown; when it does not load, the badge. An album: its cover.
		if ((h.type === 'audio' || h.type === 'album') && h.thumb) {
			b.classList.add('fa-hit-clip');
			const img = document.createElement('img');
			img.className = 'fa-thumb';
			img.alt = '';
			window.FundusPics.load(img, coverUrl(h, 240));
			listPic(img, () => badge);
			b.appendChild(favBox(h, img));
		} else if ((h.type === 'image' || h.type === 'video') && h.fileId > 0) {
			// a picture shows itself (1.2.7.77, Jo): Nextcloud's preview – for an Insta360 photo the 360° viewer's own;
			// a video its still too (1.2.7.82/83, Jo); when none comes, the badge
			b.classList.add('fa-hit-clip');
			const img = document.createElement('img');
			img.className = 'fa-thumb';
			img.alt = '';
			const preview = listPreview(h, 240);
			// a video (1.2.7.83): Fundus' own still first (made on the server with ffmpeg – Nextcloud in a snap has
			// none), then Nextcloud's preview; Insta360 files (.insv/.insp) only the 360° viewer's, through Nextcloud
			const own = h.type === 'video' && !/insta360/i.test(String(h.mime || '')) && !/\.(insv|insp)$/i.test(String(h.name || ''));
			// s=2 (1.3.4.0): the browser keeps a still for a year – the black ones made before that version must not come back
			const still = D.root + '/index.php/apps/fundus/api/still/' + h.fileId + '?s=2&v=' + (h.mtime || 0);
			window.FundusPics.load(img, own ? still : preview);
			// no picture for this one (e.g. HEIC without Imagick): the badge at once; asked again only when it may still
			// come – refused while the sign-in is renewed, or being made by the 360° viewer (1.3.0.2)
			const noPic = () => {
				if (own && img.src.indexOf('/api/still/') >= 0) {
					img.addEventListener('error', noPic, { once: true });
					window.FundusPics.load(img, preview);
				} else if (img.isConnected) {
					img.replaceWith(badge);
					if (own) {
						window.FundusStills.wait(badge, still, 'fa-thumb');   // its still may be made any moment
					}
					// The app shows the list of last time before the server has taken its sign-in: every picture is refused
					// then, and the rows stay as they are when the fresh answer brings the same list – so: right after it
					whenSignedIn(() => window.FundusPreviewAgain(badge, own ? [still, preview] : [preview], 'fa-thumb', !own && h.type === 'video' || /insta360/i.test(String(h.mime || '')) || /\.insp$/i.test(String(h.name || ''))));
				}
			};
			img.addEventListener('error', noPic, { once: true });
			b.appendChild(favBox(h, img));
		} else if (h.type === 'album') {
			b.appendChild(favBox(h, badge));
		} else if (h.type === 'clip') {
			b.classList.add('fa-hit-clip');
			if (h.thumb) {
				const img = document.createElement('img');
				img.className = 'fa-thumb';
				img.alt = '';
				img.referrerPolicy = 'no-referrer';
				window.FundusPics.load(img, clipThumbUrl(h));
				listPic(img, () => miniPage(h, 'fa-thumb'));
				b.appendChild(favBox(h, img));
			} else {
				b.appendChild(favBox(h, miniPage(h, 'fa-thumb')));
			}
		} else {
			b.appendChild(favBox(h, badge));
		}
		const bd = document.createElement('span');
		bd.className = 'fa-hit-body';
		const title = document.createElement('span');
		title.className = 'fa-hit-title';
		const hm = h.marks && h.marks.length ? st.marks.concat(h.marks) : undefined;   // this hit's own forms too
		const DT = window.FundusDocType;
		const head = DT ? DT.heading(h, tr) : (h.title || h.name);   // the subject rather than the file name (1.2.6.45)
		highlightInto(title, head, hm);
		privacyMark(title, h, 'fa-privmark');   // a private file, the area unlocked (1.2.7.86)
		bd.appendChild(title);
		const meta = document.createElement('span');
		meta.className = 'fa-hit-meta';
		const parts = [];
		if (DT ? DT.nameAdds(h, head) : (h.title && h.title !== h.name && h.type !== 'album')) {
			parts.push(h.name);
		}
		if (h.type === 'album' && h.album) {
			parts.push(h.album.count === 1 ? tr('1 song') : tr('{n} songs', { n: fmtN(h.album.count) }));
		}
		if (h.mail) {
			// a mail (1.1.1.120): sender, account / folder, date
			parts.push(h.mail.from, dirOf(h.path).replace(/^\//, ''), formatDate(h.mtime));
		} else {
			// the last folders only, the whole path as tip (1.2.6.45)
			parts.push(DT ? DT.place(dirOf(h.path)) : dirOf(h.path), formatDate(h.mtime));
			if (dirOf(h.path)) {
				meta.title = dirOf(h.path);
			}
		}
		if (h.shared && h.owner) {
			parts.push(tr('shared by {user}', { user: h.owner }));
		}
		if (h.why) {
			parts.push(tr(h.why[0], { msg: h.why[1] }));   // why the contents could not be read
		} else if (h.status === 1) {
			parts.push(tr('name only'));
		} else if (h.status === 2) {
			parts.push(tr('content could not be read'));
		} else if (h.status === 3) {
			parts.push(tr('content follows'));
		}
		meta.textContent = parts.filter(Boolean).join(' · ');
		if (window.FundusDocType) {
			window.FundusDocType.mark(meta, h, tr);   // "Rechnung · Apple" (1.2.6.37)
		}
		ocrNote(meta, h);
		mailClip(meta, h);
		bd.appendChild(meta);
		if (h.snippet) {
			const sn = document.createElement('span');
			sn.className = 'fa-hit-snippet';
			highlightInto(sn, h.snippet, hm);
			bd.appendChild(sn);
		}
		b.appendChild(bd);
		if (h.type === 'folder') {
			b.setAttribute('aria-label', tr('Show contents of this folder') + ': ' + h.name);
		} else if (h.type === 'album') {
			b.setAttribute('aria-label', tr('Show the songs of this album') + ': ' + h.name);
		}
		if (h.path && h.path === lastOpened) {
			b.classList.add('fa-last');
		}
		b.appendChild(pickCircle());
		b.addEventListener('click', (e) => pickTap(h, e) || openHit(h));   // selecting (1.3.5.13): chosen, not opened
		if (h.letterFirst) {
			// the first entry with a new letter: a small heading above it (A–Z bar, 1.1.1.4)
			const sec = document.createElement('div');
			sec.className = 'fa-sec';
			sec.textContent = h.letter;
			li.appendChild(sec);
		}
		const dot = window.FundusMail && window.FundusMail.unreadDot ? window.FundusMail.unreadDot(h, tr) : null;
		if (dot) {
			b.appendChild(dot);   // a mail not read yet (1.1.2.80)
		}
		li.appendChild(b);
		// A clip: drag the row to the left (finger or mouse) to delete it, after asking
		// a mail too, when the user allows it in the personal settings (1.1.2.23): into the mail server's trash
		let swipe = null;
		if (window.FundusSwipe && D.uid && window.FundusMail.deletable(h)) {
			swipe = window.FundusSwipe(li, b, window.FundusMail.swipeOpts(h, tr, () => deleteClip(h), () => deleteClip(Object.assign({}, h, { toSpam: true })), folderEmpty));
		}
		// chosen by a long press or a right click (1.3.5.13: rule 1 in 15-select.js); with a mouse also bin and spam as buttons
		if (window.FundusCardActs) {
			window.FundusCardActs(li, b, { hold: D.uid ? () => pickHold(h) : null, swipe, tr });
		}
		// "Not read": a mail read or being read keeps its grey and its lock when the list is drawn anew (1.2.4.47)
		if (h.mail && unreadMails() && (readOut.has(Number(h.fileId)) || (viewer.hit && Number(viewer.hit.fileId) === Number(h.fileId) && !$('fa-viewer').hidden))) {
			li.classList.add('fx-swipe-held');
			if (readOut.has(Number(h.fileId))) {
				li.classList.add('fa-readout');
			}
		}
		return li;
	}

	/**
	 * Delete confirmed: the clip leaves the list at once (and stays out of every refresh); Nextcloud
	 * moves it into the trash bin in the background – on a slow network that may take a while. Only
	 * if that really fails does it come back, with a message.
	 */
	/** A folder to delete by a swipe: empty? Else Fundus asks (1.3.5.13; before: only empty ones). */
	async function folderEmpty(h) {
		try {
			const r = await apiPost('/api/folder/delete', { path: h.path, check: '1' });
			if (r && r.empty) {
				return true;
			}
			pickDelete([h]);   // a full one (1.3.5.13): the same question as for a selection, with the number of files in it
		} catch (err) {
			toast(tr('Could not delete: {err}', { err: (h.title || h.name) + ' – ' + window.FundusMail.folderError(err, tr) }));
		}
		return false;
	}

	function deleteClip(h) {
		// the one open goes – the next of the list takes its place (1.1.2.32)
		const open = viewer.hit && viewer.hit.path === h.path && !$('fa-viewer').hidden ? viewer.hit : null;
		const next = open ? entryNear(h, 1) : null;
		const prev = open ? entryNear(h, -1) : null;
		const show = (t) => (t ? openHit(t) : closeViewerNow());
		justDeleted.set(h.path, { t: 0, id: h.fileId });   // out of the list until it is done
		delQ.last = Date.now();
		listDrop(h);
		if (open && !next && partLeft(1)) {
			// the last one loaded: the list goes on (1.3.3.13 – the one before it came instead)
			(async () => {
				let t = null;
				try {
					if (!prev) {
						await listPart(1);
					}
					t = prev ? await entryFind(prev, 1) : entryList()[0];
				} catch (e) {
					// no answer: the one before
				}
				if (viewer.hit === open) {
					show(t || prev);
				}
			})();
		} else if (open) {
			show(next || prev);
		}
		delQ.list.push(h);
		runDeletes();
		return true;
	}

	/**
	 * Clips to delete, one after the other: the next can be deleted at once (the row is gone), and
	 * none is lost while an earlier one is still being moved into the trash bin – also several
	 * in quick succession. One message at the end.
	 */
	const delQ = { list: [], busy: false, now: null, done: [], last: 0 };
	async function runDeletes() {
		if (delQ.busy) {
			return;   // the running one takes it next
		}
		delQ.busy = true;
		while (delQ.list.length) {
			const h = delQ.list.shift();
			delQ.now = h;
			try {
				// into the spam folder (swipe to the right, 1.1.2.26), into the trash, or a clip into Nextcloud's bin
				await (h.toSpam ? apiPost('/api/mail/spam', { id: h.fileId }) : h.mail ? apiPost('/api/mail/delete', { id: h.fileId })
					: h.type === 'folder' ? apiPost('/api/folder/delete', { path: h.path }) : deleteFile(h));
				justDeleted.set(h.path, { t: Date.now(), id: h.fileId });   // a refresh may still find it for a moment
				delQ.done.push(h);
			} catch (err) {
				justDeleted.delete(h.path);
				toast(tr(h.toSpam ? 'Could not move to spam: {err}' : 'Could not delete: {err}', { err: (h.title || h.name) + ' – ' + (h.toSpam ? window.FundusMail.spamError(err, tr) : h.mail ? window.FundusMail.trashError(err, tr) : h.type === 'folder' ? window.FundusMail.folderError(err, tr) : err.message) }));
				st.sig = '';
				search(false, true);   // back into the list, which stays where it is
			}
		}
		delQ.busy = false;
		delQ.now = null;
		delQ.last = Date.now();
		setTimeout(refreshIfPending, 3100);   // a change held back meanwhile: now
		const n = delQ.done.length;
		if (n) {
			toast(window.FundusMail.doneText(delQ.done, tr));
			delQ.done = [];
		}
	}
	// leaving while some are still waiting: they are deleted all the same (js/swipe.js, 1.2.7.101)
	window.FundusLeave(delQ, (h) => {
		const head = { requesttoken: st.token || '', 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' };
		const post = (path, data) => [D.api + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head), body: JSON.stringify(data) }];
		return h.toSpam ? post('/api/mail/spam', { id: h.fileId }) : h.mail ? post('/api/mail/delete', { id: h.fileId })
			: h.type === 'folder' ? post('/api/folder/delete', { path: h.path }) : [davUrl(h), { method: 'DELETE', headers: head }];
	});


	/**
	 * WebDAV DELETE: Nextcloud puts the file into the trash bin (restorable there). With the same
	 * sign-in handling as api(): a stale token or a sign-in being renewed just then (the first
	 * attempt failed at times) – new token, again; then the silent sign-in. 404: already gone.
	 */
	async function deleteFile(h) {
		// One attempt: at most 2 minutes. A network error counts as status 0 and is tried again.
		const del = async (fresh) => {
			const ctrl = window.AbortController ? new AbortController() : null;
			const timer = ctrl ? setTimeout(() => ctrl.abort(), 120000) : null;
			try {
				return await fetch(davUrl(h), {
					method: 'DELETE', credentials: 'same-origin', cache: 'no-store',
					headers: { requesttoken: await csrf(fresh), 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' },   // no password dialog of the browser (1.2.4.22)
					signal: ctrl ? ctrl.signal : undefined,
				});
			} catch (e) {
				return { ok: false, status: 0 };
			} finally {
				clearTimeout(timer);
			}
		};
		let res = await del(false);
		let authTries = 0;
		for (let i = 0; i < 12 && !res.ok && res.status !== 404; i++) {
			if (res.status === 412 || res.status === 401) {
				if (++authTries > 2) {
					break;
				}
				if (authTries === 2) {
					await authPause();
				}
				res = await del(true);
			} else if (res.status === 0 || res.status === 423) {
				// 0: the network; 423 "locked": an earlier attempt is still moving it into the trash
				await new Promise((r) => setTimeout(r, 2500));
				res = await del(false);
			} else {
				break;
			}
		}
		if (res.status === 401 || res.status === 403) {
			await signInAgain(async () => { res = await del(false); }, () => res);
		}
		// 404: gone – an earlier attempt got through, only its answer was lost
		if (!res.ok && res.status !== 404) {
			throw new Error(res.status ? 'HTTP ' + res.status : tr('no connection'));
		}
	}



