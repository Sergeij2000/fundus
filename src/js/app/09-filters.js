//@@ app.js – filter sheet, folder choice, saved filters
	/** Chosen kinds: f.type holds one or several, comma separated ("image,video"). */
	function kinds() {
		// "image" or "video" kept from before 1.1.0.18: now the one choice "media"
		return [...new Set(f.type.split(',').filter((k) => k && k[0] !== '-').map((k) => (k === 'image' || k === 'video' ? 'media' : k)))];
	}
	/** Kinds left out of the list (1.1.2.28, Jo): "-mail" in f.type – the third state of their button. */
	function hiddenKinds() {
		return [...new Set(f.type.split(',').filter((k) => k.length > 1 && k[0] === '-').map((k) => k.slice(1)))];
	}
	/** f.type from the chosen and the hidden kinds, in the order of KINDS. */
	function typeOf(k, h) {
		return KINDS.map((x) => x[0]).filter((x) => k.includes(x)).concat(KINDS.map((x) => x[0]).filter((x) => x && h.includes(x)).map((x) => '-' + x)).join(',');
	}
	const EYE_OFF = '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.6 3.4M6.3 7.6C4.3 8.9 3 10.8 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
	/**
	 * Kinds whose button has three states – only these, then hide, then off (1.1.2.28, Jo: mail;
	 * 1.1.2.29: every kind). Not "All", and not "File names" (a way of searching, nothing to hide).
	 */
	const HIDEABLE = KINDS.map((k) => k[0]).filter((k) => k !== '' && k !== 'names' && k !== 'unread');
	/*
	 * "Not read" (1.1.8.25, Jo): only for mails – a choice after "E-mail", as the music tags after
	 * "Music & audio"; off with the mails. Old filters with it alone (unreadable files) lose it.
	 */
	function kindTidy() {
		const k = kinds();
		const h = hiddenKinds();
		if ((k.includes('unread') && !k.includes('mail')) || h.includes('unread')) {
			f.type = typeOf(k.filter((x) => x !== 'unread' || k.includes('mail')), h.filter((x) => x !== 'unread'));
		}
	}
	function tapKind(id) {
		if (HIDEABLE.includes(id)) {
			const h = hiddenKinds();
			if (kinds().includes(id)) {
				toggleKind(id);   // only these → off …
				f.type = typeOf(kinds(), h.concat(id));   // … and hidden
				return;
			}
			if (h.includes(id)) {
				f.type = typeOf(kinds(), h.filter((x) => x !== id));   // hidden → off
				return;
			}
		}
		toggleKind(id);
	}

	/** Tapping a kind adds or removes it; "All" clears the choice. */
	/** Music: the words only in its artist, album or title (1.1.0.66), in this order after "Music & audio". */
	const AFIELDS = [['artist', 'Artist'], ['album', 'Album'], ['title', 'Title']];
	/** The tag to search in – only while "Music & audio" is chosen. */
	function afield() {
		return kinds().includes('audio') && AFIELDS.some((x) => x[0] === f.afield) ? f.afield : '';
	}
	/**
	 * Below "Favorites" (1.1.1.63, Jo), as the music tags below "Music & audio": "At the top of the
	 * list" (favourites first, then all others – as before) or "Favorites only". One of the two.
	 */
	const FAVMODES = [['', 'At the top of the list'], ['only', 'Favorites only']];
	function favMode() {
		return kinds().includes('pinned') && f.fav === 'only' ? 'only' : '';
	}
	/*
	 * Period (1.1.8.22, Jo): a chip "Period" among the kinds; on, its choices follow it as the music
	 * tags follow "Music & audio" – "Last 24 h" (number and unit to change), today, yesterday, this
	 * week, month, year, or "From – to …" with the two date fields. One at a time. A relative one is
	 * worked out at each search (in this device's time) and stays relative in a saved filter.
	 * f.span: '' (off), 'last:24h', 'today', 'yesterday', 'week', 'month', 'year', 'range'.
	 */
	const SPANS = [['last', 'Last'], ['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['range', 'From – to …']];
	const LAST_DEFAULT = 'last:24h';
	function spanKind() {
		return /^last:/.test(f.span || '') ? 'last' : f.span || '';
	}
	function spanLast() {
		const m = /^last:(\d{1,4})([hdw])$/.exec(f.span || '') || /^last:(\d{1,4})([hdw])$/.exec(spanLast.kept || LAST_DEFAULT);
		return { n: Number(m[1]), u: m[2] };
	}
	function unitText(u, n) {
		if (u === 'h') {
			return tr('h');
		}
		if (u === 'd') {
			return n === 1 ? tr('day') : tr('days');
		}
		return n === 1 ? tr('week') : tr('weeks');
	}
	/** The period as the result row shows it. */
	function spanLabel() {
		return window.FundusSpan ? window.FundusSpan.label(f.span || '', tr) : '';
	}
	/** From and to for the search: dates for "From – to", moments ("@seconds") for the others (js/collect.js). */
	function spanRange() {
		if (spanKind() === 'range') {
			return { from: f.from || '', to: f.to || '' };
		}
		return window.FundusSpan ? window.FundusSpan.range(f.span || '') : { from: '', to: '' };
	}
	/** Kept consistent: dates only with "From – to", old filters with dates become "From – to". */
	function spanTidy() {
		if (typeof f.span !== 'string' || !(window.FundusSpan ? window.FundusSpan.valid(f.span) : f.span === '')) {
			f.span = '';
		}
		if (!f.span && (f.from || f.to)) {
			f.span = 'range';
		}
		if (f.span !== 'range') {
			f.from = '';
			f.to = '';
		}
	}

	/** The album opened (1.1.0.73) – only while "Music & audio" is chosen. */
	function album() {
		return kinds().includes('audio') ? f.album || '' : '';
	}

	function toggleKind(id) {
		if (id === '') {
			f.type = '';
			return;
		}
		const k = kinds();
		const i = k.indexOf(id);
		if (i >= 0) {
			k.splice(i, 1);
			if (id === 'pinned') {
				f.fav = '';   // favourites off: "only" goes with them
			}
			if (id === 'mail') {
				const u = k.indexOf('unread');
				if (u >= 0) {
					k.splice(u, 1);   // "Not read" goes with the mails (1.1.8.25)
				}
			}
			if (id === 'audio') {
				// music off: its artist / album / title choice and an opened album go with it (Jo 04.12.2026)
				f.afield = '';
				f.album = '';
				f.albumName = '';
			}
		} else {
			k.push(id);
			if (id === 'audio') {
				f.afield = 'artist';   // music on: "Artist" chosen at once (Jo, 1.1.1.71)
			}
			// the order that fits (1.1.2.14, Jo): mails newest first, music A–Z
			if (id === 'mail') {
				f.sort = 'date';
			} else if (id === 'audio') {
				f.sort = 'name';
			}
		}
		f.type = typeOf(k, hiddenKinds());
	}

	/** Number of hits; "2.000+" when the server cut the list off. */
	function totalText() {
		return fmtN(st.partOf || st.total) + (st.more ? '+' : '');
	}

	function activeCount() {
		return kinds().length + hiddenKinds().length + (afield() ? 1 : 0) + (album() ? 1 : 0) + (favMode() ? 1 : 0) + (f.folder !== '' ? 1 : 0)
			+ (privacy.open ? 1 : 0)   // the private area unlocked (1.2.7.86)
			+ (spanKind() === 'range' ? ['from', 'to'].filter((k) => f[k] !== '').length : (f.span ? 1 : 0));
	}

	function kindLabel(id) {
		const k = KINDS.find((x) => x[0] === id);
		return k ? tr(k[1]) : id;
	}

	const CHIPS_KEY = 'fundus.app.chipsOpen';
	let chipsOpen = true;
	try {
		chipsOpen = localStorage.getItem(CHIPS_KEY) !== '0';
	} catch (e) {
		chipsOpen = true;
	}
	function renderChips() {
		// back at the top (no folder, album or artist list) by any way – ×, a chip, "Reset": no steps left to
		// go back (1.1.2.67, Jo: a back arrow stayed over the list; the Fundus sign that used to clear them is gone)
		if (nav.stack.length && !f.folder && !f.album && !f.afield) {
			nav.stack.length = 0;
			nav.pos.length = 0;
			nav.snap.length = 0;
			updateBack();
		}
		const box = $('fa-chips');
		box.textContent = '';
		const add = (label, clear, icon, own) => {
			const c = document.createElement('button');
			c.type = 'button';
			c.className = 'fa-chip';
			c.setAttribute('aria-label', tr('Remove filter') + ': ' + label);
			if (icon) {
				c.insertAdjacentHTML('beforeend', icon);
			}
			c.appendChild(document.createTextNode(label));
			c.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
			c.addEventListener('click', () => {
				if (own) {
					own();   // does its own work (the private area: locked on the server first)
					return;
				}
				clear();
				save();
				search(false);
			});
			box.appendChild(c);
		};
		// the private area unlocked (1.2.7.86, Jo): a chip with the open lock – its × locks it again
		if (privacy.open) {
			add(tr('Private'), null, PRIV_OPEN.replace('fa-kind-ico', 'fa-chip-ico'), privacyLock);
			box.lastChild.classList.add('fa-chip-priv');
		}
		kinds().forEach((id) => {
			if (id === 'unread') {
				return;   // after "E-mail" (below)
			}
			add(kindLabel(id), () => toggleKind(id));
			if (id === 'mail' && kinds().includes('unread')) {
				add(tr('Not read'), () => toggleKind('unread'));
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'pinned' && favMode()) {
				add(tr('Favorites only'), () => { f.fav = ''; });
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'audio' && afield()) {
				add(tr(AFIELDS.find((x) => x[0] === afield())[1]), () => { f.afield = ''; });
				box.lastChild.classList.add('fa-afield');
			}
			if (id === 'audio' && album()) {
				// the opened album, with a record sign (1.1.0.73)
				add(f.albumName || tr('Album'), () => { f.album = ''; f.albumName = ''; },
					'<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/></svg>');
				box.lastChild.classList.add('fa-afield');
			}
		});
		hiddenKinds().forEach((id) => {
			add(tr('without {kind}', { kind: kindLabel(id) }), () => { f.type = typeOf(kinds(), hiddenKinds().filter((x) => x !== id)); },
				EYE_OFF.replace('fa-kind-ico', 'fa-chip-ico'));
			box.lastChild.classList.add('fa-chip-hide');
		});
		if (f.folder) {
			// the folder with a folder sign: a folder named like a kind ("Bilder") looked like the kind twice
			add(f.folder.split('/').filter(Boolean).pop() || '/', () => { f.folder = ''; },
				'<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>');
		}
		const clock = '<svg class="fa-chip-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
		if (spanKind() === 'range') {
			const off = () => {
				if (!f.from && !f.to) {
					f.span = '';
				}
			};
			if (f.from) {
				add(tr('from {date}', { date: shortDate(f.from) }), () => { f.from = ''; off(); }, clock);
			}
			if (f.to) {
				add(tr('until {date}', { date: shortDate(f.to) }), () => { f.to = ''; off(); }, clock);
			}
		} else if (f.span) {
			add(spanLabel(), () => { f.span = ''; }, clock);
		}
		// The filter row folds away like the progress pill (1.1.2.76, Jo): folded, one small chip with the
		// number of filters stands for them; a tap unfolds them again (remembered on this device).
		const nChips = box.children.length;
		box.classList.toggle('fa-chips-closed', nChips > 0 && !chipsOpen);
		if (nChips > 0) {
			const tog = document.createElement('button');
			tog.type = 'button';
			tog.className = 'fa-chip fa-chips-tog';
			tog.setAttribute('aria-expanded', chipsOpen ? 'true' : 'false');
			tog.setAttribute('aria-label', tr(chipsOpen ? 'Hide filters' : 'Show filters'));
			tog.title = tog.getAttribute('aria-label');
			tog.innerHTML = '<svg class="fa-chip-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>' +
				'<span>' + nChips + '</span>' +
				'<svg class="fa-chips-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
			tog.addEventListener('click', () => {
				chipsOpen = !chipsOpen;
				try {
					localStorage.setItem(CHIPS_KEY, chipsOpen ? '1' : '0');
				} catch (e) {
					// not remembered
				}
				softHeight(box, renderChips);   // gliding, as the progress pill (one door)
			});
			box.insertBefore(tog, box.firstChild);
		}
		const count = document.createElement('span');
		count.className = 'fa-count' + (st.searching ? ' fa-count-busy' : '');
		if (album()) {
			// an opened album: its songs in their order on the album, whatever the chosen order
			count.textContent = st.total === 1 && !st.more ? tr('1 song') : tr('{n} songs', { n: totalText() });   // no "order on the album" (1.1.1.46, Jo)
		} else if (f.q === '') {
			// No search term: everything (in the chosen folder/period), in the chosen order;
			// "best match" has nothing to rank by and means newest first here.
			const s0 = SORTS.find((x) => x[0] === sortNow() && x[0] !== 'score') || SORTS[1];
			count.textContent = (st.total === 1 && !st.more ? tr('1 entry') : tr('{n} entries', { n: totalText() })) + ' · ' + tr(s0[2]);
		} else {
			const s = SORTS.find((x) => x[0] === sortNow()) || SORTS[0];
			count.textContent = (st.total === 1 && !st.more ? tr('1 match') : tr('{n} matches', { n: totalText() })) + ' · ' + tr(s[2]);
		}
		// the search field took the place of the filter (ext:, ordner: … 1.1.1.99)
		const ovText = f.q !== '' && window.FundusOverride ? window.FundusOverride(st.override, tr) : '';
		if (ovText) {
			const ov = document.createElement('span');
			ov.className = 'fa-override';
			ov.textContent = ' · ' + ovText;
			count.appendChild(ov);
		}
		// where the time of the last search went: a measuring aid, only with the diagnosis switched on – under the mouse
		// (1.2.7.102, Jo) and by a tap (1.2.7.103, Jo)
		if (mmDiag()) {
			count.title = timingText();
			count.addEventListener('click', () => {
				// a toggle: tapping again hides it
				if (timingShown()) {
					hideToast();
					return;
				}
				const t = timingText();
				if (t) {
					toast(t, 15000);
					$('fa-toast').dataset.timing = '1';
				}
			});
		}
		// "Filing ›" in front of it, or "←" and the way in the filing (1.2.7.12)
		box.appendChild(abl() && !album() ? abl().line(count, totalText()) : count);
		// the line stays below the search bar while the list scrolls – in the filing and in the ordinary list, one and
		// two columns (1.2.7.14; 1.2.7.35, Jo: "always" – it scrolled away outside the filing)
		const stick = !!(abl() && !album());
		box.classList.toggle('fa-chips-stick', stick);
		if (stick) {
			const head = document.querySelector('.fa-head');
			document.documentElement.style.setProperty('--fa-stick', (head ? head.offsetHeight : 0) + 'px');
		}
		if (album() && st.albumFavs) {
			// the opened album's star (1.1.1.36): all its songs favourites, or none – as on the page
			box.appendChild(window.FundusFav.albumButton(f.album, st.albumFavs.ids, st.albumFavs, tr, 'fa-albumpin'));
		}
		const n = activeCount();
		$('fa-filter-count').textContent = String(n);
		$('fa-filter-count').hidden = n === 0;
	}

	// --------------------------------------------------------- filter sheet

	/*
	 * The kind buttons are made once and then only updated (1.1.0.66): the music tags ("Artist",
	 * "Album", "Title") right after "Music & audio" open and close softly with it – buttons made anew on
	 * every tap could not move.
	 */
	const kindBtns = { built: false, byId: {}, af: {}, fav: {}, span: {}, period: null, lastN: null, lastU: null };
	function renderSheet() {
		const kindBox = $('fa-kinds');
		if (!kindBtns.built || !kindBox.firstChild) {
			const resetBtn = $('fa-filter-reset');   // kept while the box is emptied (it may sit in it)
			kindBox.textContent = '';
			// alphabetically in the user's language, "All" first, "E-mail" and "Other" last (as the
			// Nextcloud page, 1.1.0.22);
			// "Pinned", "Clip", "Folders" right after "All" (1.1.0.24)
			const FIRST = ['', 'pinned', 'clip', 'folder'];
			const LAST = ['mail', 'other'];
			const pick = (ids) => ids.map((id) => KINDS.find((k) => k[0] === id));
			const sorted = [...pick(FIRST), ...KINDS.filter((k) => !FIRST.includes(k[0]) && !LAST.includes(k[0])).sort((x, y) => tr(x[1]).localeCompare(tr(y[1]), undefined, { sensitivity: 'base' })),
				...pick(LAST)];
			sorted.filter(([id]) => id !== 'unread').forEach(([id]) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fa-kind';
				b.addEventListener('click', () => {
					tapKind(id);
					sheetChanged();
				});
				kindBox.appendChild(b);
				kindBtns.byId[id] = b;
				// right after "Favorites": at the top of the list or favourites only (1.1.1.63), as the music tags
				if (id === 'pinned') {
					FAVMODES.forEach(([fid]) => {
						const a = document.createElement('button');
						a.type = 'button';
						a.className = 'fa-kind fa-afield fa-afield-shut';
						a.addEventListener('click', () => {
							f.fav = fid;
							sheetChanged();
						});
						kindBox.appendChild(a);
						kindBtns.fav[fid] = a;
					});
				}
				// right after "E-mail": "Not read" – only the mails not read yet (1.1.8.25, Jo)
				if (id === 'mail') {
					const a = document.createElement('button');
					a.type = 'button';
					a.className = 'fa-kind fa-afield fa-afield-shut';
					a.addEventListener('click', () => {
						toggleKind('unread');
						sheetChanged();
					});
					kindBox.appendChild(a);
					kindBtns.unread = a;
				}
				// right after "Music & audio": search only in one of its tags, in a colour of their own,
				// one at a time; shown only while music is chosen
				if (id === 'audio') {
					AFIELDS.forEach(([fid]) => {
						const a = document.createElement('button');
						a.type = 'button';
						a.className = 'fa-kind fa-afield fa-afield-shut';
						a.addEventListener('click', () => {
							f.afield = f.afield === fid ? '' : fid;
							f.album = '';   // a new choice: back to the albums (or songs) it lists
							f.albumName = '';
							sheetChanged();
						});
						kindBox.appendChild(a);
						kindBtns.af[fid] = a;
					});
				}
			});
			// "Period" and its choices after the kinds (1.1.8.22, Jo), as the music tags after "Music & audio"
			const per = document.createElement('button');
			per.type = 'button';
			per.className = 'fa-kind fa-period';
			per.addEventListener('click', () => {
				if (f.span) {
					if (spanKind() === 'last') {
						spanLast.kept = f.span;   // the hours or days typed come back with it
					}
					f.span = '';
				} else {
					f.span = spanLast.kept || LAST_DEFAULT;   // on: "Last 24 h" chosen at once
				}
				spanTidy();
				sheetChanged();
			});
			kindBox.appendChild(per);
			kindBtns.period = per;
			SPANS.forEach(([sid]) => {
				const a = document.createElement(sid === 'last' ? 'div' : 'button');
				a.className = 'fa-kind fa-afield fa-afield-shut fa-span';
				if (sid === 'last') {
					// "Last [24] [h]": the number can be typed, the unit changes with a tap (h → days → weeks)
					a.classList.add('fa-lastchip');
					a.setAttribute('role', 'button');
					const lab = document.createElement('span');
					lab.className = 'fa-lastlab';
					const n = document.createElement('input');
					n.type = 'text';
					n.inputMode = 'numeric';
					n.maxLength = 4;
					n.className = 'fa-lastn';
					n.setAttribute('aria-label', tr('Number'));
					const u = document.createElement('button');
					u.type = 'button';
					u.className = 'fa-lastu';
					a.append(lab, n, u);
					n.addEventListener('input', () => {
						n.value = n.value.replace(/\D/g, '').slice(0, 4);
						const v = Number(n.value);
						if (v > 0) {
							f.span = 'last:' + v + spanLast().u;
							spanTidy();
							sheetChanged();
						}
					});
					n.addEventListener('blur', () => renderSheet());
					n.addEventListener('focus', () => n.select());   // typing replaces the number
					u.addEventListener('click', (e) => {
						e.stopPropagation();
						const l = spanLast();
						f.span = 'last:' + l.n + { h: 'd', d: 'w', w: 'h' }[l.u];
						spanTidy();
						sheetChanged();
					});
					a.addEventListener('click', (e) => {
						if (e.target === n || spanKind() === 'last') {
							if (spanKind() !== 'last') {
								f.span = 'last:' + spanLast().n + spanLast().u;
								spanTidy();
								sheetChanged();
							}
							return;
						}
						f.span = 'last:' + spanLast().n + spanLast().u;
						spanTidy();
						sheetChanged();
					});
					kindBtns.lastN = n;
					kindBtns.lastU = u;
					kindBtns.lastLab = lab;
				} else {
					a.type = 'button';
					a.addEventListener('click', () => {
						if (spanKind() === 'last') {
							spanLast.kept = f.span;
						}
						f.span = sid;
						spanTidy();
						sheetChanged();
					});
				}
				kindBox.appendChild(a);
				kindBtns.span[sid] = a;
			});
			// the private area (1.2.7.86, Jo): a pill with a lock – a tap asks for the PIN; open, a tap locks again
			const pv = document.createElement('button');
			pv.type = 'button';
			pv.className = 'fa-kind fa-privkind';
			pv.addEventListener('click', () => (privacy.open ? privacyLock() : privacyUnlock()));
			kindBox.appendChild(pv);
			kindBtns.priv = pv;
			kindBox.appendChild(resetBtn);   // the last one, pushed to the right edge (1.1.2.39)
			kindBtns.built = true;
			Object.values(kindBtns.span).forEach((a) => a.classList.toggle('fa-afield-shut', !f.span));
			// as it is now, without moving (the sheet just opened)
			const music = kinds().includes('audio');
			Object.values(kindBtns.af).forEach((a) => a.classList.toggle('fa-afield-shut', !music));
			const favs = kinds().includes('pinned');
			Object.values(kindBtns.fav).forEach((a) => a.classList.toggle('fa-afield-shut', !favs));
			if (kindBtns.unread) {
				kindBtns.unread.classList.toggle('fa-afield-shut', !kinds().includes('mail'));
			}
		}
		const mails = kinds().includes('mail');
		if (kindBtns.unread) {
			const a = kindBtns.unread;
			const n = st.counts ? (st.counts.unread || 0) : null;
			a.textContent = tr('Not read') + (n !== null && mails ? ' ' + fmtN(n) : '');
			a.setAttribute('aria-pressed', kinds().includes('unread') ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !mails);
			a.tabIndex = mails ? 0 : -1;
			a.setAttribute('aria-hidden', mails ? 'false' : 'true');
		}
		KINDS.forEach(([id, label]) => {
			const b = kindBtns.byId[id];
			if (!b) {
				return;   // "Not read": a choice of the mails (above)
			}
			const n = st.counts ? (st.counts[id] || 0) : null;
			const on = id === '' ? f.type === '' : kinds().includes(id);
			const off = id !== '' && hiddenKinds().includes(id);   // third state: left out (1.1.2.28)
			b.setAttribute('aria-pressed', on ? 'true' : 'false');
			b.classList.toggle('fa-kind-hide', off);
			b.textContent = tr(label) + (n !== null ? ' ' + fmtN(n) : '');
			if (off) {
				b.insertAdjacentHTML('afterbegin', EYE_OFF);
				b.setAttribute('aria-label', tr('{kind} hidden', { kind: tr(label) }));
			} else {
				b.removeAttribute('aria-label');
			}
		});
		const music = kinds().includes('audio');
		AFIELDS.forEach(([fid, flabel]) => {
			const a = kindBtns.af[fid];
			a.textContent = tr(flabel);
			a.setAttribute('aria-pressed', f.afield === fid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !music);   // slides open / closed (CSS)
			a.tabIndex = music ? 0 : -1;
			a.setAttribute('aria-hidden', music ? 'false' : 'true');
		});
		const favs = kinds().includes('pinned');
		FAVMODES.forEach(([fid, flabel]) => {
			const a = kindBtns.fav[fid];
			a.textContent = tr(flabel);
			a.setAttribute('aria-pressed', favs && (f.fav === 'only' ? 'only' : '') === fid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !favs);
			a.tabIndex = favs ? 0 : -1;
			a.setAttribute('aria-hidden', favs ? 'false' : 'true');
		});
		if (kindBtns.priv) {
			const b = kindBtns.priv;
			b.hidden = !privacy.on;
			b.setAttribute('aria-pressed', privacy.open ? 'true' : 'false');
			b.textContent = tr('Private');
			b.insertAdjacentHTML('afterbegin', privacy.open ? PRIV_OPEN : PRIV_SHUT);
			b.title = tr(privacy.open ? 'Private area unlocked – tap to lock' : 'Private area locked – tap to unlock with your password');
		}
		const perOn = !!f.span;
		kindBtns.period.textContent = tr('Period');
		kindBtns.period.insertAdjacentHTML('afterbegin', '<svg class="fa-kind-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>');
		kindBtns.period.setAttribute('aria-pressed', perOn ? 'true' : 'false');
		SPANS.forEach(([sid, slabel]) => {
			const a = kindBtns.span[sid];
			if (sid === 'last') {
				const l = spanLast();
				kindBtns.lastLab.textContent = tr(slabel);
				if (document.activeElement !== kindBtns.lastN) {
					kindBtns.lastN.value = String(l.n);
				}
				kindBtns.lastU.textContent = unitText(l.u, l.n);
				kindBtns.lastU.title = tr('Hours, days or weeks');
				kindBtns.lastN.tabIndex = perOn ? 0 : -1;
				kindBtns.lastU.tabIndex = perOn ? 0 : -1;
			} else {
				a.textContent = tr(slabel);
				a.tabIndex = perOn ? 0 : -1;
			}
			a.setAttribute('aria-pressed', spanKind() === sid ? 'true' : 'false');
			a.classList.toggle('fa-afield-shut', !perOn);
			a.setAttribute('aria-hidden', perOn ? 'false' : 'true');
		});
		$('fa-dates').hidden = spanKind() !== 'range';
		const sorts = $('fa-sorts');
		sorts.textContent = '';
		SORTS.forEach(([id, label]) => {
			if (id === 'ocr' && !ocrOnly()) {
				return;   // "Recently recognised" only with the filter "OCR" on
			}
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-sort';
			b.setAttribute('role', 'radio');
			b.setAttribute('aria-checked', sortNow() === id ? 'true' : 'false');
			b.textContent = tr(label);
			b.insertAdjacentHTML('beforeend', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>');
			b.addEventListener('click', () => {
				f.sort = id;
				sheetChanged();
			});
			sorts.appendChild(b);
		});
		presetsRender();
		if (document.activeElement !== $('fa-folder')) {
			$('fa-folder').value = f.folder;
		}
		$('fa-folder-clear').hidden = f.folder === '';
		$('fa-from').value = f.from;
		$('fa-to').value = f.to;
		$('fa-filter-done').textContent = sheet.dirty ? tr('Show matches') : tr('Show {n} matches', { n: totalText() });
	}

	/*
	 * Filter sheet: a tap shows its effect on the buttons at once; the search runs only when the
	 * sheet is closed (Done, Esc) – not after every tap, which made the buttons lag behind.
	 */
	const sheet = { dirty: false };

	/*
	 * Folder choice for the filter (the Fundus page uses Nextcloud's file picker; the app has
	 * none): a sheet over the filter, one folder level at a time from /api/folders. The path above
	 * goes back; the button below takes the folder shown.
	 */
	const fold = { path: '', seq: 0, onTake: null };   // onTake: the folder goes there, not into the filter (collect)

	function foldersOpen() {
		fold.onTake = null;
		const cur = $('fa-folder').value.trim();
		openSheet('fa-folders');
		foldersLoad(cur.replace(/\/+$/, ''), true);
	}

	async function foldersLoad(path, fallback) {
		const seq = ++fold.seq;
		const list = $('fa-folders-list');
		const take = $('fa-folders-take');
		take.disabled = true;
		list.textContent = '';
		const wait = document.createElement('p');
		wait.className = 'fa-folders-note';
		wait.textContent = tr('Loading …');
		list.appendChild(wait);
		let r;
		try {
			r = await api('/api/folders?path=' + encodeURIComponent(path));
		} catch (e) {
			if (seq !== fold.seq) {
				return;
			}
			if (fallback && path !== '') {
				foldersLoad('', false);   // the folder in the field is gone: start at the top
				return;
			}
			wait.textContent = e.message || tr('No connection to the server.');
			return;
		}
		if (seq !== fold.seq) {
			return;
		}
		fold.path = r.path || '';
		foldersPath();
		list.textContent = '';
		(r.folders || []).forEach((name) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-row fa-folder-row';
			b.innerHTML = FOLDER_ICON;
			const t = document.createElement('span');
			t.className = 'fa-folder-name';
			t.textContent = name;
			const arrow = document.createElement('span');
			arrow.className = 'fa-folder-go';
			arrow.textContent = '›';
			b.append(t, arrow);
			b.addEventListener('click', () => foldersLoad(fold.path + '/' + name, false));
			list.appendChild(b);
		});
		if (!(r.folders || []).length) {
			const none = document.createElement('p');
			none.className = 'fa-folders-note';
			none.textContent = tr('No folders in here.');
			list.appendChild(none);
		}
		const shown = fold.path === '' ? tr('All folders') : fold.path.split('/').pop();
		take.textContent = tr('Choose “{name}”', { name: shown });
		take.disabled = false;
	}

	function foldersPath() {
		const nav = $('fa-folders-path');
		nav.textContent = '';
		const parts = fold.path.split('/').filter(Boolean);
		const crumb = (label, path, last) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-crumb' + (last ? ' fa-crumb-here' : '');
			b.textContent = label;
			b.disabled = last;
			b.addEventListener('click', () => foldersLoad(path, false));
			nav.appendChild(b);
		};
		crumb(tr('All files'), '', parts.length === 0);
		parts.forEach((p, i) => {
			const sep = document.createElement('span');
			sep.className = 'fa-crumb-sep';
			sep.textContent = '›';
			nav.appendChild(sep);
			crumb(p, '/' + parts.slice(0, i + 1).join('/'), i === parts.length - 1);
		});
	}

	/** The folder picker for the collect sheet (1.1.2.41): starts in its folder; resolves with the folder or null. */
	function foldersPick(start) {
		return new Promise((resolve) => {
			if (fold.onTake) {
				fold.onTake(null);
			}
			fold.onTake = resolve;
			openSheet('fa-folders');
			foldersLoad(String(start || '').replace(/\/+$/, ''), true);
		});
	}

	function foldersTake() {
		if (fold.onTake) {
			const done = fold.onTake;
			fold.onTake = null;
			closeSheet('fa-folders');
			done(fold.path);
			return;
		}
		f.folder = fold.path;
		$('fa-folder').value = fold.path;
		$('fa-folder-clear').hidden = fold.path === '';
		closeSheet('fa-folders');
		sheetChanged();
	}

	/*
	 * Saved filters (1.1.2.82, Jo: choice A). A tap sets the whole combination (the search runs when
	 * the sheet closes, as with every filter tap); the one matching the filter now is gold. Its × asks to
	 * delete it. "Save as …" under the order keeps the filter now under a name;
	 * the same name again replaces it.
	 */
	function presetOf(name, withQ) {
		return { name, type: f.type || '', folder: f.folder || '', sort: sortNow() || SORT_DEFAULT, afield: f.afield || '',
			fav: f.fav === 'only' ? 'only' : '', from: f.from || '', to: f.to || '', span: f.span || '', q: withQ ? f.q : '' };
	}
	function presetOn(p) {
		const now = presetOf(p.name, p.q !== '');
		return ['type', 'folder', 'sort', 'afield', 'fav', 'from', 'to', 'span', 'q'].every((k) => String(p[k] || '') === String(now[k] || ''));
	}
	function presetApply(p) {
		Object.assign(f, { type: p.type || '', folder: p.folder || '', sort: p.sort || SORT_DEFAULT, afield: p.afield || '',
			fav: p.fav || '', from: p.from || '', to: p.to || '', span: p.span || '', album: '', albumName: '' });
		kindTidy();
		spanTidy();
		// the search field takes the saved search, or is emptied (1.1.3.1, Jo)
		f.q = p.q || '';
		$('fa-q').value = f.q;
		sheetChanged();
	}
	async function presetsStore(list, done) {
		try {
			const j = await apiPost('/api/filter/presets', { presets: list });
			if (!j || !Array.isArray(j.presets)) {
				throw new Error('save');
			}
			presets = j.presets;
			renderSheet();
			toast(done);
		} catch (e) {
			toast(tr('Could not save the filter'));
		}
	}
	function presetSaveAs() {
		const on = presets.find(presetOn);
		askOpen({
			title: tr('Save filter as …'),
			text: tr('Kinds, folder, period and order are kept under this name. The same name again replaces it.'),
			input: { value: on ? on.name : '', placeholder: tr('e.g. Scans 2026') },
			check: f.q ? { label: tr('With the search “{q}”', { q: f.q }), checked: !!(on && on.q) } : null,
			go: tr('Save'),
			keep: tr('Cancel'),
			primaryGo: true,
			onGo: (r) => {
				const name = r && r.value ? r.value.replace(/\s+/g, ' ').slice(0, 40) : '';
				if (!name) {
					toast(tr('No name – nothing saved'));
					return;
				}
				const p = presetOf(name, !!(r.checked && f.q));
				const list = presets.slice();
				const i = list.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
				if (i >= 0) {
					list[i] = p;
				} else {
					list.push(p);
				}
				presetsStore(list, tr('Saved as “{name}”', { name }));
			},
		});
	}
	function presetDelete(p) {
		askOpen({
			title: tr('Delete saved filter?'),
			text: '„' + p.name + '“',
			go: tr('Delete'),
			keep: tr('Cancel'),
			onGo: () => presetsStore(presets.filter((x) => x.name !== p.name), tr('“{name}” deleted', { name: p.name })),
		});
	}
	function presetsRender() {
		const box = $('fa-presets');
		$('fa-presets-box').hidden = presets.length === 0;
		box.textContent = '';
		presets.forEach((p) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'fa-kind fa-preset';
			b.appendChild(Object.assign(document.createElement('span'), { className: 'fa-preset-name', textContent: p.name }));
			b.title = p.q ? tr('With the search “{q}”', { q: p.q }) : '';
			b.setAttribute('aria-pressed', presetOn(p) ? 'true' : 'false');
			// the × deletes (asks first) – like the × of the filter chips and of the search history
			// (1.1.2.89, Jo: one way to delete instead of a long press of its own)
			const x = document.createElement('span');
			x.className = 'fa-preset-x';
			x.setAttribute('role', 'button');
			x.setAttribute('aria-label', tr('Delete saved filter?') + ' ' + p.name);
			x.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
			b.appendChild(x);
			b.addEventListener('click', (e) => {
				if (e.target.closest('.fa-preset-x')) {
					e.preventDefault();
					presetDelete(p);
					return;
				}
				presetApply(p);
			});
			box.appendChild(b);
		});
	}

	/** The filter "OCR" shows only recognised PDFs (not "without OCR"). */
	function ocrOnly() {
		return String(f.type || '').split(',').includes('ocr');
	}
	/** The order asked for: "Recently recognised" counts only with the filter "OCR" on, else newest first. */
	function sortNow() {
		return f.sort === 'ocr' && !ocrOnly() ? 'date' : f.sort;
	}

	function sheetChanged(noRender) {
		kindTidy();
		save();
		sheet.dirty = true;
		if (!noRender) {
			renderSheet();
		}
		renderChips();
		$('fa-filter-done').textContent = tr('Show matches');
	}

	/*
	 * Sheets slide away as they came (1.0.4.43): opening slides them up (CSS); when one is hidden
	 * – by any way: ×, Cancel, the backdrop, done – a copy of it takes its place for a moment and
	 * slides down and fades, its backdrop clearing. The real sheet is closed at once, so nothing
	 * waits for the animation. The copy has no frames (MiniMark) and cannot be touched.
	 */
	function sheetOutSetup() {
		if (!window.MutationObserver) {
			return;
		}
		// where each scrolling part of a sheet stood: a hidden sheet reads 0
		document.addEventListener('scroll', (e) => {
			const t = e.target;
			if (t && t.nodeType === 1 && t.closest('.fa-sheet-wrap')) {
				t.fxTop = t.scrollTop;
			}
		}, true);
		const mo = new MutationObserver((list) => {
			for (const m of list) {
				if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
					continue;
				}
				if (m.target.hidden && m.oldValue === null) {
					sheetGhost(m.target);
					const sh = m.target.querySelector('.fa-sheet');
					if (sh && sh.style.animation === 'none') {
						sh.style.animation = '';   // hidden now: the next opening in the app lifts in as usual
					}
				} else if (!m.target.hidden && m.oldValue !== null && sheetFull()) {
					sheetSlideIn(m.target);
				}
			}
		});
		document.querySelectorAll('.fa-sheet-wrap').forEach((w) => mo.observe(w, { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true }));
	}
	/*
	 * Collecting from outside (Fundus+: bookmark, shortcut, share menu – 1.2.3.10, Jo): the
	 * dialogs glide all the way in from the bottom edge over the black page and all the way out again,
	 * instead of the short lift of the sheets in the app.
	 */
	const SHEET_FULL_MS = 360;
	function sheetFull() {
		return document.documentElement.classList.contains('fa-collecting');
	}
	function sheetSlideIn(w) {
		const sh = w.querySelector('.fa-sheet');
		if (!sh || !sh.animate) {
			return;
		}
		// below the edge from the first frame on – the page may still be drawing its first picture
		sh.style.animation = 'none';
		sh.style.transform = 'translateY(100%)';
		requestAnimationFrame(() => requestAnimationFrame(() => {
			sh.style.transform = '';
			// the sheets' own short lift (CSS) stays off while it is open: switched on again it would play a
			// second time (1.2.3.11, Jo: after gliding in, the dialog dropped and rose once more)
			sh.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: SHEET_FULL_MS, easing: 'cubic-bezier(.22, .8, .24, 1)',
				fill: 'backwards' });   // below the edge until it really runs: now and then its first picture came a moment before (1.3.3.0)
		}));
	}
	function sheetGhost(w) {
		const sheetEl = w.querySelector('.fa-sheet');
		if (!sheetEl || sheetEl.dataset.fxGone) {
			return;   // swiped down: it is out of sight already
		}
		const g = w.cloneNode(true);
		g.hidden = false;
		g.classList.remove('fa-sheet-wrap');   // not counted as an open sheet anywhere
		g.classList.add('fa-sheet-ghost');
		g.setAttribute('aria-hidden', 'true');
		g.inert = true;
		// what was typed and chosen (a copy has the values the page came with)
		const fo = w.querySelectorAll('input, textarea, select');
		const fc = g.querySelectorAll('input, textarea, select');
		fo.forEach((el, i) => {
			if (fc[i] && el.type !== 'file') {
				fc[i].value = el.value;
				if ('checked' in el) {
					fc[i].checked = el.checked;
				}
			}
		});
		const so = [...w.querySelectorAll('*')];
		const sc = [...g.querySelectorAll('*')];
		// frames and players: an empty area instead (a copied frame would load again)
		g.querySelectorAll('iframe, video, audio').forEach((f) => {
			const d = document.createElement('div');
			d.className = f.className + ' fa-ghost-frame';
			f.replaceWith(d);
		});
		w.after(g);
		so.forEach((el, i) => {
			if (el.fxTop && sc[i]) {
				sc[i].scrollTop = el.fxTop;
			}
		});
		const full = sheetFull();
		const ms = full ? SHEET_FULL_MS : 220;
		const sh = g.querySelector('.fa-sheet');
		const bd = g.querySelector('.fa-backdrop');
		if (sh && sh.animate) {
			sh.animate(full ? [{ transform: 'none' }, { transform: 'translateY(100%)' }]
				: [{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px)', opacity: 0 }],
			{ duration: ms, easing: full ? 'cubic-bezier(.4, 0, 1, 1)' : 'ease-in', fill: 'forwards' });
		}
		if (bd && bd.animate) {
			bd.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
		}
		setTimeout(() => g.remove(), ms + 20);
	}

	/**
	 * "Signed in to cloud.example.com as …" – server and login name in bold (1.2.3.1/1.2.3.2). Under the title of
	 * the settings and of the collect dialog (1.2.3.15, Jo: clips went into another account unnoticed).
	 */
	function whoFill(who) {
		if (!who) {
			return;
		}
		const parts = tr('Signed in to {server} as {name}', { server: '\u0001s\u0001', name: '\u0001n\u0001' }).split('\u0001');
		who.textContent = '';
		parts.forEach((part) => {
			if (part === 's' || part === 'n') {
				const b = document.createElement('strong');
				b.textContent = part === 's' ? location.hostname : D.uid;
				who.appendChild(b);
			} else if (part !== '') {
				who.appendChild(document.createTextNode(part));
			}
		});
	}

	/**
	 * The button that opens a sheet shows while it is open (1.1.8.6, Jo): the gear for the settings,
	 * the filter button for the filter – the on-state of the viewer's head buttons (a gold icon).
	 */
	const SHEET_BUTTONS = { 'fa-acct': 'fa-account', 'fa-filter': 'fa-filter-btn' };
	function sheetButton(id, open) {
		// the search field rests while a sheet over the list is open (1.1.8.8)
		setTimeout(() => {
			const any = ['fa-acct', 'fa-filter', 'fa-folders'].some((x) => $(x) && !$(x).hidden);
			document.body.classList.toggle('fa-listsheet', any);
			if (any && document.activeElement === $('fa-q')) {
				window.FundusFocus.letGo($('fa-q'));   // hands the keyboard on instead of dropping it (1.3.4.1)
			}
		}, 0);
		const b = SHEET_BUTTONS[id] ? $(SHEET_BUTTONS[id]) : null;
		if (b) {
			b.classList.toggle('fa-active', open);   // the viewer head's on-state (find, details)
			b.setAttribute('aria-expanded', open ? 'true' : 'false');
		}
	}

	// The sheets over the list (settings, filter, folders): their shade starts below the list's head
	// (1.1.8.7, Jo: choice A) – the head stays bright, the gear and the filter button show their gold
	// on-state and work as ever (a second tap closes).
	const LIST_SHEETS = ['fa-acct', 'fa-filter', 'fa-folders'];
	// edge: not a row – a sheet's shade, over the line below the head too
	function shadeTop(id) {
		const head = document.querySelector('.fa-head');
		if (LIST_SHEETS.includes(id) && head && !$('fa-main').hidden) {
			$(id).style.setProperty('--fa-shade-top', Math.max(0, Math.round(head.getBoundingClientRect().bottom)) + 'px');
		}
	}
	window.addEventListener('resize', () => LIST_SHEETS.forEach((id) => {
		if ($(id) && !$(id).hidden) {
			shadeTop(id);
		}
	}));

	function openSheet(id) {
		// the head stays usable: the gear while the filter is open (or the other way round) swaps them
		const other = { 'fa-acct': 'fa-filter', 'fa-filter': 'fa-acct' }[id];
		if (other && !$(other).hidden) {
			closeSheet(other);
			if (other === 'fa-filter' && !$('fa-folders').hidden) {
				closeSheet('fa-folders');
			}
		}
		shadeTop(id);
		$(id).hidden = false;
		sheetButton(id, true);
		// every sheet opens at its top (1.1.2.91, Jo: the filter kept where it was scrolled to when closed)
		$(id).querySelectorAll('.fa-sheet-body').forEach((el) => {
			el.scrollTop = 0;
		});
	}

	function closeSheet(id) {
		window.FundusFocus.leave($(id));   // a field or button in it held the keyboard (1.3.4.1)
		$(id).hidden = true;
		sheetButton(id, false);
		if (id === 'fa-filter' && sheet.dirty) {
			sheet.dirty = false;
			search(false);   // the filters chosen in the sheet, all at once
			return;
		}
		refreshIfPending();
	}

	// ------------------------------------------------------------ progress

	const prog = { samples: [], timer: null, on: false, last: 0 };


	const pctOf = (d, t) => (t > 0 ? Math.floor((d * 100) / t) : 100);
	// The folded line shows the open job from the same moving count as its row, so both agree.
	const progShort = { kind: '', left: '' };
	const rowRender = (id, kind) => (d, t) => {
		// a step that is finished: a short line with ✓, no bar (1.1.1.103, Jo: full bars said nothing)
		const fin = t > 0 && d >= t;
		const row = $(id + '-bar').closest('.fa-prow');
		if (row) {
			row.classList.toggle('fa-prow-done', fin);
		}
		$(id + '-num').textContent = fin ? '✓ ' + fmtN(t) : tr('{done} of {total}', { done: fmtN(d), total: fmtN(t) }) + ' · ' + pctOf(d, t) + ' %';
		$(id + '-bar').style.width = pctOf(d, t) + '%';
		if (progShort.kind === kind || (kind === 'w' && ['t', 'z', 'k'].includes(progShort.kind))) {   // making or tidying the word lists
			$('fa-progress-val').textContent = pctOf(d, t) + ' %' + (progShort.left ? ' · ' + progShort.left : '');
			$('fa-progress-bar').style.width = pctOf(d, t) + '%';
		}
	};
	const liveFiles = makeLive(rowRender('fa-pf', 'f'));
	const liveContent = makeLive(rowRender('fa-pc', 'c'));
	const liveWords = makeLive(rowRender('fa-pw', 'w'));
	// album covers from the internet (1.1.1.14): real numbers only – they come in bursts (a run every
	// 10 minutes), a forecast ran ahead and fell back (1.1.1.16, Jo: 126, then 106)
	const coversRow = rowRender('fa-pv', 'v');
	const liveCovers = { set: (d, t) => coversRow(d, t), stop: () => {} };
	// scanned PDFs waiting for text recognition (1.1.1.73): real numbers, like the covers
	const ocrRow = rowRender('fa-po', 'o');
	const filingRow = rowRender('fa-pb', 'b');   // the filing being worked out (1.2.7.45)
	// mails of the mail accounts being indexed (1.1.1.120): real numbers, like the covers
	const mailRow = rowRender('fa-pm', 'm');
	const previewRow = rowRender('fa-pr', 'r');   // occ fundus:previews at work (1.3.1.5)
	const stillRow = rowRender('fa-ps', 's');   // stills of videos being made (1.2.7.83): real numbers, like the covers

	/*
	 * The list follows every change: the server notes the time of the last change to the files
	 * (written or removed in the index, any file event). Asked every 10 seconds while the app is
	 * visible and on return; when it moved, the list is built anew – unless more pages are loaded
	 * below (they would be thrown away), the viewer or a sheet is open: then as soon as that is over.
	 */
	const changes = { t: null, pending: false, timer: null, last: 0 };
	/*
	 * Fewer requests while nothing happens (1.1.1.41, Jo): an open Fundus asked the server every
	 * 10 s (changes) and 20 s (progress) – the connection was never idle, and iOS kept a slow mobile
	 * connection even after joining a WLAN (an idle one is closed; the next request takes the WLAN).
	 * Now once a minute, and on any tap or key if the last check is older than 10 s. To return to
	 * the old pace: QUIET_POLL = false.
	 */
	const QUIET_POLL = true;
	const POLL_CHANGES = QUIET_POLL ? 60000 : 10000;
	const POLL_STATUS = QUIET_POLL ? 60000 : 20000;

	function canRefresh() {
		// not while clips are being deleted (or just were): the list would be rebuilt under the finger
		if (delQ.busy || delQ.list.length || Date.now() - delQ.last < 3000) {
			return false;
		}
		// a long list is refreshed where it stands too (searchRun, 1.1.1.54)
		// also behind an open file (1.3.3.5: with one column only once it was closed)
		return !document.querySelector('.fa-sheet-wrap:not([hidden])');
	}
	/** The list as the server has it, where it stands – now, or once the viewer or sheet is closed. */
	function refreshList() {
		if (canRefresh()) {
			changes.pending = false;
			search(false, true);
		} else {
			changes.pending = true;
		}
	}

