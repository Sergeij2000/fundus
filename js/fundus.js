/* Fundus — search page. Plain JavaScript, no build step. */
(function () {
	'use strict';
	// shared with the Nextcloud page (1.1.2.21, "one door"): one copy of these helpers, in collect.js
	const { dirOf, fitNow, fitPath, copyNow, makeLive, miniPage, scrollBoxOf, listAnchor, listRestore } = window.FundusUtil;

	/*
	 * iOS zooms the whole page when a text field with a small font gets the focus – also inside
	 * MiniMark's frame (the note in the collect dialog) – and leaves it zoomed, wider than the screen.
	 * maximum-scale=1 stops that; iOS still lets the user zoom with two fingers. Only on iOS:
	 * Android would lose the two-finger zoom with it.
	 */
	(function () {
		const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		const vp = iOS && document.querySelector('meta[name="viewport"]');
		if (vp && !/maximum-scale/.test(vp.content)) {
			vp.content += ', maximum-scale=1';
		}
	}());


	const VERSION = '1.3.3.11';
	const APP = 'fundus';

	/** "1.0.0.0" → "v1.0.0 (0)" */
	function versionLabel(v) {
		const p = String(v).split('.');
		return 'v' + p.slice(0, 3).join('.') + (p.length > 3 ? ' (' + p[3] + ')' : '');
	}

	/** " · MiniMark v1.3.9 (6)" – the bundled MiniMark's version beside Fundus' own, '' if unknown. */
	/**
	 * The version numbers in the line with the credit and the licences, as in the app's account
	 * dialog: "… erstellt · Fundus v1.1.1.22 · MiniMark v1.4.1.0 · Licence information" (1.1.1.22, Jo).
	 */
	function showVersions() {
		const v = document.getElementById('fundus-vers');
		if (v) {
			const mm = ((document.getElementById('fundus') || {}).dataset || {}).mmversion || '';
			v.textContent = 'Fundus v' + VERSION + (mm ? ' · MiniMark v' + mm : '') + ' · ';
		}
	}
	function mmVersionLabel() {
		const v = ((document.getElementById('fundus') || {}).dataset || {}).mmversion || '';
		return v ? ' · MiniMark ' + versionLabel(v) : '';
	}

	// Fundus' own language (LangService on the server): the page brings the translations it needs
	// (none for English) – Nextcloud's own may be of another language than Fundus speaks.
	// Read on first use: this script may run before the page's #fundus element exists.
	let L10N = null;
	const l10n = () => {
		if (L10N === null) {
			const root = document.getElementById('fundus');
			if (!root) {
				return {};   // not there yet: ask again next time
			}
			try {
				L10N = JSON.parse(root.dataset.l10n || '{}');
			} catch (e) {
				L10N = {};
			}
		}
		return L10N;
	};
	setTimeout(() => {
		if (window.FundusSaid) {
			window.FundusSaid.tr = tr;   // "Saved" in green (1.3.2.4)
		}
	}, 0);
	const tr = (s, vars) => String(l10n()[s] || s).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
	const url = (p) => window.OC.generateUrl('/apps/' + APP + p);
	const token = () => (window.OC && window.OC.requestToken) || document.head.dataset.requesttoken || '';

	const $ = (id) => document.getElementById(id);
	let el;
	let hist = null;   // search history (js/history.js)
	let collect = null;   // collect dialog (js/collect.js)
	let listCtl = null;   // the list loading on by itself (js/collect.js FundusList)
	let props = null;     // properties panel of a Markdown file in MiniMark's window (js/props.js)

	const state = { offset: 0, limit: 30, total: 0, words: [], seq: 0 };

	/*
	 * Saved filters (1.1.2.82, Jo): the same list as in the app. Choosing one sets the whole
	 * combination and searches; the list shows the one matching the filter now (else "Choose …").
	 * "Save as …" asks for a name (the same name again replaces it), "Delete" removes the chosen one.
	 */
	let presets = [];
	const PRESET_KEYS = ['type', 'folder', 'sort', 'afield', 'fav', 'from', 'to', 'span'];
	function presetNow(name, withQ) {
		const p = { name, q: withQ ? el.q.value.trim() : '' };
		PRESET_KEYS.forEach((k) => {
			p[k] = el[k] ? String(el[k].value || '').trim() : '';
		});
		p.fav = p.fav === 'only' ? 'only' : '';
		return p;
	}
	function presetOn(p) {
		const now = presetNow(p.name, !!p.q);
		return PRESET_KEYS.concat(['q']).every((k) => String(p[k] || '') === String(now[k] || ''));
	}
	function presetSync() {
		const sel = $('fundus-preset');
		if (!sel) {
			return;
		}
		const on = presets.findIndex(presetOn);
		sel.value = on >= 0 ? String(on) : '';
		$('fundus-preset-del').hidden = on < 0;
	}
	function presetFill() {
		const sel = $('fundus-preset');
		while (sel.options.length > 1) {
			sel.remove(1);
		}
		presets.forEach((p, i) => {
			const o = document.createElement('option');
			o.value = String(i);
			o.textContent = p.q ? p.name + ' · „' + p.q + '“' : p.name;
			sel.appendChild(o);
		});
		presetSync();
	}
	async function presetStore(list, done) {
		const say = (m) => notice(m);   // Fundus' own message, as everywhere (1.3.2.4)
		try {
			const j = await api('/api/filter/presets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ presets: list }) });
			if (!j || !Array.isArray(j.presets)) {
				throw new Error('save');
			}
			presets = j.presets;
			presetFill();
			say(done);
		} catch (e) {
			say(tr('Could not save the filter'));
		}
	}
	function presetSetup() {
		const sel = $('fundus-preset');
		if (!sel) {
			return;
		}
		try {
			presets = JSON.parse($('fundus').dataset.filterPresets || '[]') || [];
		} catch (e) {
			presets = [];
		}
		presetFill();
		sel.addEventListener('change', () => {
			const p = presets[Number(sel.value)];
			if (!p || sel.value === '') {
				presetSync();
				return;
			}
			PRESET_KEYS.forEach((k) => {
				if (el[k]) {
					el[k].value = p[k] || (k === 'sort' ? 'date' : '');
				}
			});
			// a period relative to now ("Last 24 h", 1.1.8.29): kept as it is, worked out at each search
			el.span.value = window.FundusSpan && window.FundusSpan.relative(p.span || '') ? p.span : '';
			spanUi();
			setType(typeValues(), hiddenKinds());   // "Not read" only with mails (1.1.8.29)
			el.q.value = p.q || '';   // the saved search, or emptied (1.1.3.1, Jo)
			['album', 'albumname'].forEach((k) => {
				if (el[k]) {
					el[k].value = '';
				}
			});
			clearUi();
			search(false);
		});
		// name and "with the search" in one Fundus dialog (1.2.7.10, in place of two browser questions)
		$('fundus-preset-save').addEventListener('click', async () => {
			const on = presets.find(presetOn);
			const q = el.q.value.trim();
			const a = await window.FundusAsk({
				title: tr('Save filter'),
				text: tr('Kinds, folder, period and order are kept under this name. The same name again replaces it.'),
				input: { value: on ? on.name : '', label: tr('Name of the filter'), required: tr('Please give it a name.') },
				check: q !== '' ? { label: tr('With the search “{q}”', { q }), checked: true } : null,
				ok: tr('Save'),
				cancel: tr('Cancel'),
			});
			const name = a.ok ? (a.value || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
			if (!name) {
				return;
			}
			const withQ = q !== '' && !!a.checked;
			const p = presetNow(name, withQ);
			const list = presets.slice();
			const i = list.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
			if (i >= 0) {
				list[i] = p;
			} else {
				list.push(p);
			}
			presetStore(list, tr('Saved as “{name}”', { name }));
		});
		$('fundus-preset-del').addEventListener('click', async () => {
			const p = presets[Number(sel.value)];
			if (!p || sel.value === '' || !(await window.FundusAsk({
				title: tr('Delete filter “{name}”?', { name: p.name }),
				text: tr('Only the saved filter is deleted, no documents.'),
				ok: tr('Delete'),
				cancel: tr('Cancel'),
				danger: true,
			})).ok) {
				return;
			}
			presetStore(presets.filter((x) => x.name !== p.name), tr('“{name}” deleted', { name: p.name }));
		});
	}

	/*
	 * "Recently recognised" (1.1.2.81): offered only with the kind "OCR" on (not "without OCR");
	 * chosen before and the kind off again → newest first. Called before every search.
	 */
	function ocrSortSync() {
		const on = el.type.value.split(',').includes('ocr');
		const o = el.sort.querySelector('option[value="ocr"]');
		if (o) {
			o.hidden = !on;
			o.disabled = !on;
		}
		if (!on && el.sort.value === 'ocr') {
			el.sort.value = 'date';
		}
	}

	function params() {
		ocrSortSync();
		presetSync();
		return {
			q: el.q.value.trim(),
			type: el.type.value,
			afield: afield(),
			fav: favMode(),
			album: albumOpen(),
			albumname: albumOpen() ? el.albumname.value : '',
			folder: el.folder.value.trim(),
			tag: el.tag.value.trim(),
			from: spanNow().from,
			to: spanNow().to,
			sort: el.sort.value,
		};
	}

	async function api(path, opts) {
		const o = opts || {};
		const res = await fetch(url(path), Object.assign({}, o, {
			credentials: 'same-origin',
			headers: Object.assign({ requesttoken: token(), 'OCS-APIREQUEST': 'true', Accept: 'application/json' }, o.headers || {}),
		}));
		if (!res.ok) {
			let msg = 'HTTP ' + res.status;
			try {
				const j = await res.json();
				if (j && j.error) {
					msg += ' – ' + j.error;
				}
			} catch (e) {
			}
			throw new Error(msg);
		}
		checkVersion(res.headers.get('X-Fundus-Version'));
		return res.json();
	}

	/**
	 * After an update the server is newer than this page: load it anew (search and filters are
	 * kept in the address). A page left open across an update otherwise goes on with the old
	 * script – e.g. before 1.0.0.78 a page from before 1.0.0.70 kept calling a removed endpoint
	 * and its progress stood still. Once per version, so it can never loop.
	 */
	function checkVersion(server) {
		if (!server || server === VERSION || mmDirty()) {
			return;   // MiniMark holds unsaved changes: on a later answer
		}
		try {
			if (sessionStorage.getItem('fundus.desktop.reloadedFor') === server) {
				return;
			}
			sessionStorage.setItem('fundus.desktop.reloadedFor', server);
		} catch (e) {
			return;
		}
		location.reload();
	}

	// ---------------------------------------------------------------- search

	let timer = null;
	function scheduleSearch() {
		clearTimeout(timer);
		timer = setTimeout(() => search(false), 250);
	}

	/** What the list shows (see the app): a quiet refresh only rebuilds it when this changed. */
	const listSig = (d, p) => JSON.stringify([JSON.stringify(p), d.total, !!d.more, d.typeCounts || null, d.hits]);








	/*
	 * Manage Fundus+: the Nextcloud address for the iOS shortcut (without https://). The copy sign
	 * next to it and "Load the iOS shortcut" both put it into the clipboard, with a message (1.0.4.60).
	 */
	function srvAddrSetup(box, link) {
		if (!box) {
			return;
		}
		const addr = box.querySelector('.fx-srv-addr');
		// empty from the server (1.2.2.5): the page's own address – host and Nextcloud's folder
		if (!addr.value.trim()) {
			addr.value = location.host + ((window.OC && OC.webroot) || '');
		}
		const copy = () => {
			if (copyNow(addr.value, box)) {
				notice(tr('Server address copied: {addr}', { addr: addr.value }));
			}
		};
		addr.addEventListener('focus', () => addr.select());
		box.querySelector('.fx-srv-copy').addEventListener('click', copy);
		if (link) {
			link.addEventListener('click', copy);   // the download goes on as usual
		}
	}

	/*
	 * After collecting (1.1.0.33): the list at once, and – until the new entry is in it – quietly
	 * again after 2, 4, 7, 12 and 20 s. The server reads the new file right after its answer; a
	 * document (PDF, Word) takes a few seconds, and before it seemed as if collecting had failed.
	 */
	function afterCollect(r) {
		search(false);
		const path = r && r.path;
		if (!path) {
			return;
		}
		const delays = [2000, 4000, 7000, 12000, 20000];
		const shown = () => Array.prototype.some.call(document.querySelectorAll('li[data-path]'), (li) => li.dataset.path === path);
		const step = (i) => {
			if (i < delays.length) {
				setTimeout(() => {
					if (!shown()) {
						search(false, true);
						step(i + 1);
					}
				}, delays[i]);
			}
		};
		step(0);
	}

	/*
	 * The browsing view of the filing (1.2.7.12, Jo): "Filing ›" in front of the count, the binders and tabs as
	 * cards above the list, "←" and the way back – the same as in the app (js/collect.js: FundusAblage).
	 */
	let ablCtl = null;
	function abl() {
		if (!ablCtl && window.FundusAblage && document.getElementById('fundus-ablage')) {
			ablCtl = window.FundusAblage({
				tr,
				get: (u) => api(u),
				box: document.getElementById('fundus-ablage'),
				list: el.results,
				// where the page stood (1.2.7.51): back from a binder or tab to where it was
				scrollY: () => window.scrollY,
				scrollTo: (y) => window.scrollTo(0, y),
				searching: () => el.q.value.trim() !== '',
				redrawLine: () => ablLine(ablTotal),
				relabel: () => {
					el.q.placeholder = ablCtl.placeholder(el.q.dataset.ph || (el.q.dataset.ph = el.q.placeholder));
				},
				// the list kept when leaving a place, put in again when coming back up to it (1.3.2.1), as in the app
				keepList: () => {
					const key = listKey();
					if (state.shownKey !== key) {
						return null;
					}
					state.rowsKept = true;
					return { key, rows: [...el.results.children], offset: state.offset, total: state.total, words: state.words, sig: state.sig,
						counts: state.typeCounts, line: ablTotal, text: ablText ? [...ablText.childNodes] : [] };
				},
				putList: (sn) => {
					if (sn.key !== listKey() || sn.rows.some((li) => justDeleted.has(li.dataset.path))) {
						return false;
					}
					state.seq++;   // an answer still on its way is not wanted any more
					Object.assign(state, { offset: sn.offset, total: sn.total, words: sn.words, sig: sn.sig, shownKey: sn.key, failed: false, rowsKept: false, typeCounts: sn.counts });
					el.results.replaceChildren(...sn.rows);
					window.FundusFav.paint(el.results);
					sn.rows.forEach((li) => {
						const a = li.querySelector('.fundus-hit-link');
						if (a) {
							a.classList.toggle('fundus-last', li.dataset.path === lastOpened);
						}
					});
					el.count.replaceChildren(...sn.text);
					ablTotal = sn.line;
					showTypeCounts(sn.counts);
					if (listCtl) {
						listCtl.check();
					}
					return true;
				},
				onChange: (back) => {
					el.q.placeholder = ablCtl.placeholder(el.q.dataset.ph || (el.q.dataset.ph = el.q.placeholder));
					if (back) {
						search(false, true);   // it stands there already: only a look whether something changed
						return;
					}
					window.scrollTo(0, 0);   // another place: from the top, as in the app (back up: to where it stood, 1.2.7.51)
					search(false);
				},
			});
		}
		return ablCtl;
	}
	let ablTotal = '';
	let ablText = null;   // the ordinary list's count text, kept while it is not shown
	/** Which list is asked for: the search and the place in the filing. */
	function listKey() {
		const p = params();
		return JSON.stringify([p, abl() ? abl().params(p.q) : {}]);
	}
	/** The count line with "Filing ›" in front, or "←" and the way (its text kept inside). */
	function ablLine(total) {
		ablTotal = total;
		if (!abl() || albumOpen()) {
			el.count.classList.remove('fx-count-stick');
			return;
		}
		const old = el.count.querySelector(':scope > .fx-abl-line');
		const txt = old ? old.querySelector('.fx-abl-counttext') || document.createElement('span') : document.createElement('span');
		if (!old) {
			while (el.count.firstChild) {
				txt.appendChild(el.count.firstChild);
			}
		}
		ablText = txt;
		el.count.textContent = '';
		el.count.appendChild(abl().line(txt, total));
		// the line stays below the search bar while the list scrolls, in the filing and outside it (1.2.7.35, Jo)
		const stick = true;
		el.count.classList.toggle('fx-count-stick', stick);
		if (stick) {
			const head = document.querySelector('#fundus .fundus-head');
			document.documentElement.style.setProperty('--fx-stick', (head ? head.offsetHeight : 0) + 'px');
		}
	}
	// a card's place label: into the filing there (1.2.7.12)
	window.FundusAblageGo = (places, anchor) => abl() && abl().go(places, anchor);
	window.FundusAblageHere = (places) => !!(abl() && abl().isHere(places));   // 1.2.7.59

	async function search(append, quiet) {
		const p = params();
		saveToUrl(p);
		renderAlbumBar();
		// a quiet refresh asks for as many rows as are shown: the list stays where it is (1.1.1.54,
		// Jo: it jumped when more than the first part was loaded); in parts of 100 (the server's most)
		const want = quiet && !append ? Math.max(state.limit, state.offset) : state.limit;
		const shownTo = state.offset;   // kept when a quiet refresh changes nothing
		if (!append) {
			state.offset = 0;
		}
		const seq = ++state.seq;
		const ap = abl() ? abl().params(p.q) : {};   // the node of the browsing view (1.2.7.12)
		if (!append && ablCtl) {
			ablCtl.redraw();
		}
		const ask = (offset, limit) => api('/api/search?' + new URLSearchParams(Object.assign({}, p, ap, { offset, limit })).toString());
		let data;
		try {
			data = await ask(state.offset, Math.min(100, want));
			while (!append && data.more && data.hits.length < want && seq === state.seq) {
				const more = await ask(data.hits.length, Math.min(100, want - data.hits.length));
				if (!more.hits.length) {
					break;
				}
				data.hits = data.hits.concat(more.hits);
				data.more = more.more;
			}
		} catch (e) {
			if (quiet) {
				state.offset = shownTo;   // only a look: what is shown stays
				return;
			}
			if (seq === state.seq) {
				state.failed = true;
				el.count.textContent = tr('Search failed. Please try again.');
				if (ablCtl) {
					ablCtl.landed();   // not left dimmed
				}
			}
			return;
		}
		state.failed = false;
		if (!append && ablCtl) {
			await ablCtl.ready();   // a binder's tabs and its documents together (1.3.2.3)
		}
		if (seq !== state.seq) {
			return; // a newer search is already under way
		}
		// what it says of the favourites goes into the store – where it is not older than what is known
		window.FundusFav.learn(data, p.album || '');
		data = withoutDeleted(data);
		if (!append) {
			const sig = listSig(data, p);
			if (quiet && sig === state.sig) {
				state.offset = shownTo;
				return;   // a change somewhere on the server, not in what is shown: nothing moves
			}
			// the same rows as shown (only favourites differ – their stars follow the store): nothing anew
			const rows = [...el.results.children];
			if (quiet && data.total === state.total && rows.length === data.hits.length && data.hits.every((h, i) => rows[i].fxKey === window.FundusFav.rowKey(h, data.marks || data.words || []))) {
				state.sig = sig;
				state.offset = shownTo;
				return;
			}
			state.sig = sig;
		}
		state.total = data.total;
		state.words = data.marks || data.words || [];
		const anchor = !append && quiet ? listAnchor(el.results) : null;
		// the previews shown so far, by file: a new row of the same clip takes the old preview element
		// over as it is – a new picture blinked on every letter typed (1.1.0.7, as in the app)
		const thumbs = new Map();
		if (!append && !state.rowsKept) {   // (rows kept for the way back keep their previews)
			el.results.querySelectorAll(':scope > li').forEach((li) => {
				const t = li.querySelector('.fundus-thumb');
				if (t && li.dataset.thumbKey && !li.classList.contains('fx-swipe-gone')) {
					thumbs.set(li.dataset.thumbKey, t);
				}
			});
		}
		if (!append) {
			state.rowsKept = false;
			state.shownKey = listKey();
			state.typeCounts = data.typeCounts;
			el.results.textContent = '';
		}
		data.hits.forEach((h) => {
			const li = renderHit(h);
			li.fxKey = window.FundusFav.rowKey(h, data.marks || data.words || []);
			const old = thumbs.get(li.dataset.thumbKey || '');
			const now = li.querySelector('.fundus-thumb');
			if (old && now && old !== now) {
				now.replaceWith(old);
				thumbs.delete(li.dataset.thumbKey);
			}
			el.results.appendChild(li);
		});
		if (anchor) {
			listRestore(el.results, anchor);
		}
		state.offset = data.offset + data.hits.length;
		if (listCtl) {
			listCtl.check();   // the next part loads by itself near the end (1.1.0.82)
		}
		if (data.total === 0) {
			el.count.textContent = p.q === '' ? (work.running ? tr('The index is being built …') : tr('No files in the index yet.')) : tr('No matches.');
		} else if (p.album) {
			// an opened album: its songs in their order on the album
			el.count.textContent = data.total === 1 ? tr('1 song') : tr('{n} songs', { n: fmtN(data.total) });   // no "order on the album" (1.1.1.46, Jo)
			if (data.albumFavs) {
				// the opened album's star (1.1.1.36), as in the app
				el.count.appendChild(window.FundusFav.albumButton(p.album, data.albumFavs.ids, data.albumFavs, tr, 'fundus-pinbtn fundus-countpin'));
			}
		} else if (p.q === '') {
			el.count.textContent = tr('{n} recently changed entries', { n: fmtN(data.total) + (data.more ? '+' : '') });
		} else {
			el.count.textContent = data.total === 1 && !data.more ? tr('1 match') : tr('{n} matches', { n: fmtN(data.total) + (data.more ? '+' : '') });
		}
		// the search field took the place of the filter (ext:, ordner: … 1.1.1.99)
		const ovText = window.FundusOverride ? window.FundusOverride(data.override, tr) : '';
		if (ovText) {
			const ov = document.createElement('span');
			ov.className = 'fundus-override';
			ov.textContent = ' · ' + ovText;
			el.count.appendChild(ov);
		}
		if (abl()) {
			abl().landed();   // the count is the one of where we are now
			abl().prefetch();   // the filing's top fetched quietly: "Filing ›" shows at once (1.2.7.13)
		}
		ablLine(fmtN(data.total) + (data.more ? '+' : ''));
		if (!append) {
			showTypeCounts(data.typeCounts);
		}
	}

	// ---------------------------------------------------------- type (several)

	/** Chosen kinds: the hidden field holds one or several, comma separated ("image,video"). */
	function typeValues() {
		// "image" or "video" kept from before 1.1.0.18: now the one choice "media"
		return [...new Set(el.type.value.split(',').filter((k) => k && k[0] !== '-').map((k) => (k === 'image' || k === 'video' ? 'media' : k)))];
	}
	/** Kinds left out of the list (1.1.2.28, Jo): "-mail" in the field – the third state of their tick (as in the app). */
	function hiddenKinds() {
		return [...new Set(el.type.value.split(',').filter((k) => k.length > 1 && k[0] === '-').map((k) => k.slice(1)))];
	}
	/** Kinds with three states: only these, then hidden, then off – every kind but "All" and "File names" (1.1.2.29). */
	const HIDEABLE = ['pinned', 'folder', 'ocr', 'clip', 'pdf', 'office', 'text', 'code', 'media', 'audio', 'mail', 'other'];
	function setType(v, h) {
		// "Not read" only with the mails (1.1.8.29), never hidden – old states lose it
		v = v.filter((x) => x !== 'unread' || v.includes('mail'));
		h = h.filter((x) => x !== 'unread');
		const order = typeItems().map((it) => it.querySelector('input').value).concat(['unread']);
		el.type.value = order.filter((x) => x !== '' && v.includes(x)).concat(order.filter((x) => x !== '' && h.includes(x)).map((x) => '-' + x)).join(',');
		ocrSortSync();
	}
	function unreadItems() {
		return [...el.typeMenu.querySelectorAll('.fundus-unreaditem')];
	}

	function typeItems() {
		return [...el.typeMenu.querySelectorAll('.fundus-typeitem')];
	}

	/** Music: the tag the words are looked for in (artist, album, title) – only while "Music & audio" is ticked (1.1.0.66). */
	/** Below "Favorites" (1.1.1.63): '' at the top of the list, 'only' favourites only. */
	function favMode() {
		return typeValues().includes('pinned') && el.fav.value === 'only' ? 'only' : '';
	}
	function favItems() {
		return [...el.typeMenu.querySelectorAll('.fundus-favitem')];
	}
	function afield() {
		return typeValues().includes('audio') && ['artist', 'album', 'title'].includes(el.afield.value) ? el.afield.value : '';
	}
	/** The album opened like a folder (1.1.0.73) – only while "Music & audio" is ticked. */
	function albumOpen() {
		return typeValues().includes('audio') ? el.album.value : '';
	}
	/** Opens an album: its songs in their order on the album; Back (button, browser) returns. */
	function enterAlbum(h) {
		state.albumQ = el.q.value;   // the search that listed the albums, for coming back
		el.album.value = h.album.key;
		el.albumname.value = h.name;
		el.q.value = '';
		history.pushState({ fundusAlbum: 1 }, '', location.href);
		clearUi();
		search(false);
	}
	function leaveAlbum() {
		if (!el.album.value) {
			return;
		}
		el.album.value = '';
		el.albumname.value = '';
		if (state.albumQ !== undefined) {
			el.q.value = state.albumQ;
		}
		state.albumQ = undefined;
		clearUi();
		search(false);
	}
	function renderAlbumBar() {
		const open = albumOpen() !== '';
		el.albumBar.hidden = !open;
		el.albumName.textContent = open ? el.albumname.value : '';
	}
	function afieldItems() {
		return [...el.typeMenu.querySelectorAll('.fundus-afielditem:not(.fundus-favitem):not(.fundus-unreaditem)')];
	}

	/** Ticks and button text follow the hidden field (after load, reset, URL …). */
	function renderType() {
		const v = typeValues();
		const names = [];
		const hid = hiddenKinds();
		typeItems().forEach((it) => {
			const box = it.querySelector('input');
			box.checked = box.value === '' ? v.length === 0 && hid.length === 0 : v.includes(box.value);
			// hidden: a dash in the box, the name crossed out (1.1.2.28)
			const off = box.value !== '' && hid.includes(box.value);
			box.indeterminate = off;
			it.classList.toggle('fundus-type-hide', off);
			if (box.value !== '' && box.checked) {
				names.push(it.dataset.label || it.querySelector('span').textContent);
			}
			if (off) {
				names.push(tr('without {kind}', { kind: it.dataset.label || it.querySelector('span').textContent }));
			}
		});
		// the music tags: open softly with "Music & audio", closed without it (CSS); one at a time
		const music = v.includes('audio');
		afieldItems().forEach((it) => {
			const box = it.querySelector('input');
			it.classList.toggle('fundus-afield-shut', !music);
			box.tabIndex = music ? 0 : -1;
			box.checked = music && el.afield.value === box.value;
			if (box.checked) {
				names.push(it.querySelector('span').textContent);
			}
		});
		// "Not read": open with "E-mail" (1.1.8.29)
		const mails = v.includes('mail');
		unreadItems().forEach((it) => {
			const box = it.querySelector('input');
			it.classList.toggle('fundus-afield-shut', !mails);
			box.tabIndex = mails ? 0 : -1;
			box.checked = mails && v.includes('unread');
			if (box.checked) {
				names.push(it.dataset.label || it.querySelector('span').textContent);
			}
		});
		const favs = v.includes('pinned');
		favItems().forEach((it) => {
			const box = it.querySelector('input');
			it.classList.toggle('fundus-afield-shut', !favs);
			box.tabIndex = favs ? 0 : -1;
			box.checked = favs && favMode() === box.value;
			if (box.checked && box.value === 'only') {
				names.push(it.querySelector('span').textContent);
			}
		});
		const all = typeItems()[0];
		el.typeLabel.textContent = names.length ? names.join(', ') : (all.dataset.label || all.querySelector('span').textContent);
		el.typeBtn.title = names.join(', ');
	}

	function setTypeMenu(open) {
		el.typeMenu.hidden = !open;
		el.typeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
	}

	/** Ticking a kind adds or removes it; "All" clears the choice. Every change searches again. */
	function onTypeTick(e) {
		const box = e.target;
		if (!(box instanceof HTMLInputElement)) {
			return;
		}
		if (box.closest('.fundus-unreaditem')) {
			const v = typeValues().filter((x) => x !== 'unread');
			setType(box.checked ? v.concat('unread') : v, hiddenKinds());
			renderType();
			filterBadge();
			search(false);
			return;
		}
		if (box.closest('.fundus-favitem')) {
			// one of the two, always: a tick on the other one switches (an untick goes back to the top)
			el.fav.value = box.checked ? box.value : '';
			renderType();
			filterBadge();
			search(false);
			return;
		}
		if (box.closest('.fundus-afielditem')) {
			el.afield.value = box.checked ? box.value : '';
			el.album.value = '';   // a new choice: back to the albums (or songs) it lists
			el.albumname.value = '';
			renderType();
			filterBadge();
			search(false);
			return;
		}
		let v = typeValues();
		let h = hiddenKinds();
		if (HIDEABLE.includes(box.value) && v.includes(box.value)) {
			// only these → hidden
			v = v.filter((x) => x !== box.value);
			h.push(box.value);
		} else if (HIDEABLE.includes(box.value) && h.includes(box.value)) {
			// hidden → off
			h = h.filter((x) => x !== box.value);
		} else if (box.value === '') {
			v = [];
			h = [];
		} else if (box.checked) {
			v.push(box.value);
			if (box.value === 'audio') {
				el.afield.value = 'artist';   // music on: "Artist" chosen at once (Jo, 1.1.1.71)
			}
			// the order that fits (1.1.2.14, Jo): mails newest first, music A–Z – as in the app
			if (box.value === 'mail') {
				el.sort.value = 'date';
			} else if (box.value === 'audio') {
				el.sort.value = 'name';
			}
		} else {
			v = v.filter((x) => x !== box.value);
		}
		setType(v, h);
		if (!v.includes('pinned')) {
			el.fav.value = '';   // favourites off: "only" goes with them
		}
		if (!v.includes('audio')) {
			// music off: its artist / album / title choice and an opened album go with it (Jo 04.12.2026)
			el.afield.value = '';
			el.album.value = '';
			el.albumname.value = '';
		}
		renderType();
		filterBadge();
		search(false);
	}

	function initType() {
		el.typeBtn.addEventListener('click', () => setTypeMenu(el.typeMenu.hidden));
		el.typeMenu.addEventListener('change', onTypeTick);
		document.addEventListener('click', (e) => {
			if (!el.typeMenu.hidden && !e.target.closest('.fundus-typefield')) {
				setTypeMenu(false);
			}
		});
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape' && !el.typeMenu.hidden) {
				setTypeMenu(false);
				el.typeBtn.focus();
			}
		});
	}

	/**
	 * "Type" list alphabetically in the user's language; "All", "Pinned", "Clip", "Folders" first
	 * (1.1.0.24), "E-mail" and "Other" last.
	 */
	function sortTypeOptions() {
		const FIRST = ['pinned', 'clip', 'folder'];
		const LAST = ['mail', 'other'];
		const val = (it) => (it.querySelector('input') || {}).value;
		const byVal = (v) => typeItems().filter((it) => val(it) === v);
		const items = typeItems().slice(1).filter((it) => !LAST.includes(val(it)) && !FIRST.includes(val(it)));
		items.sort((a, b) => a.textContent.localeCompare(b.textContent, undefined, { sensitivity: 'base' }));
		const all = [...FIRST.flatMap(byVal), ...items, ...LAST.flatMap(byVal)];
		const af = afieldItems();
		const fv = favItems();
		const ur = unreadItems();
		all.forEach((it) => {
			el.typeMenu.appendChild(it);
			if (val(it) === 'mail') {
				ur.forEach((x) => el.typeMenu.appendChild(x));   // "Not read" right after it
			}
			if (val(it) === 'audio') {
				af.forEach((x) => el.typeMenu.appendChild(x));   // the music tags right after it
			}
			if (val(it) === 'pinned') {
				fv.forEach((x) => el.typeMenu.appendChild(x));   // at the top / only, right after it
			}
		});
	}

	/** Hits per kind in the "Type" list, e.g. "Folders (3)" – only while searching. */
	function showTypeCounts(counts) {
		typeItems().forEach((it) => {
			const sp = it.querySelector('span');
			if (it.dataset.label === undefined) {
				it.dataset.label = sp.textContent;
			}
			const val = it.querySelector('input').value;
			sp.textContent = counts ? it.dataset.label + ' (' + fmtN(counts[val] || 0) + ')' : it.dataset.label;
		});
		unreadItems().forEach((it) => {
			const sp = it.querySelector('span');
			if (it.dataset.label === undefined) {
				it.dataset.label = sp.textContent;
			}
			sp.textContent = counts ? it.dataset.label + ' (' + fmtN(counts.unread || 0) + ')' : it.dataset.label;
		});
	}

	const TYPE_LABEL = { folder: 'DIR', album: 'ALB', clip: 'CLIP', pdf: 'PDF', office: 'DOC', text: 'TXT', code: 'CODE', image: 'IMG', video: 'VID', audio: 'AUD', mail: 'MAIL', other: '···' };



	/* Pin in MiniMark's head: the user's own mark in Fundus (as in the app's viewer). */
	const pinState = { id: 0, seq: 0 };
	function pinUi() {
		// drawn from the favourites store (1.1.1.56)
		const on = pinState.id > 0 && window.FundusFav.isOn(pinState.id);
		const b = $('fundus-mm-pin');
		b.classList.toggle('fx-pinned', on);
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
		const label = tr(on ? 'Remove from favorites' : 'Add to favorites');
		b.title = label;
		b.setAttribute('aria-label', label);
	}
	window.FundusFav.onChange(pinUi);
	function pinLoad(id) {
		const b = $('fundus-mm-pin');
		const seq = ++pinState.seq;
		pinState.id = id || 0;
		b.hidden = !pinState.id;
		b.disabled = false;
		pinUi();
		if (pinState.id) {
			api('/api/pin?id=' + pinState.id).then((r) => {
				if (seq === pinState.seq) {
					window.FundusFav.learnOne(id, !!r.pinned, r.rev);
				}
			}).catch(() => {});
		}
	}
	function pinToggle() {
		if (pinState.id) {
			window.FundusFav.toggleFile(pinState.id);   // shown everywhere at once, saved in order
		}
	}

	/** A favourite: the gold star at the corner of its picture or badge (1.1.1.35, as in the app). */
	function favBox(h, pic) {
		return window.FundusFav.box(h, pic, tr, fmtN, true);
	}

	const SHARE_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
		+ '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

	/**
	 * Share (row button, as the app's share button in its viewer): a small menu below the button with the
	 * same entries as the app's share sheet – they come from js/share.js for both, so they stay the same.
	 */
	const shareM = { ui: null, menu: null, btn: null };
	function shareMenu() {
		if (shareM.ui || !window.FundusShare) {
			return shareM.ui;
		}
		const menu = document.createElement('div');
		menu.id = 'fundus-sharemenu';
		menu.className = 'fundus-menu fundus-sharemenu';
		menu.setAttribute('role', 'menu');
		menu.hidden = true;
		document.getElementById('fundus').appendChild(menu);
		shareM.menu = menu;
		const root = document.getElementById('fundus');
		shareM.ui = window.FundusShare({
			list: menu,
			cls: { row: 'fundus-menuitem fundus-sharerow', main: 'fundus-share-main', sub: 'fundus-share-sub', ready: 'fx-ready', role: 'menuitem', pill: 'fundus-sharepill' },
			tr,
			lang: root.lang || undefined,
			toast: notice,
			api,
			apiPost: postJson,
			// an attachment of a mail (1.1.2.14): its own address on the mail server's way
			davUrl: (h) => h.url || (root.dataset.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/')),
			internalUrl: (h) => location.origin + window.OC.generateUrl('/f/' + h.fileId),
			exportPage: (h) => (el.mm.open && mmState.id === h.fileId && mmFrame() ? mmExportFrame(mmFrame()) : mmExportFor(h)),
			convert: root.dataset.minimark ? (file, folder) => openCollect({ file, folder }) : null,
			// a mail as one web page (1.1.2.14): the one shown in the mail window, else fetched
			mailPage: async (h) => {
				if (h.help) {
					return window.FundusHelp.page((path) => api(path), h.title);
				}
				let m = mailView.data && mailView.data.id === h.fileId ? mailView.data : null;
				if (!m) {
					const r = await fetch(window.OC.generateUrl('/apps/fundus/api/mail/message') + '?id=' + h.fileId, {
						credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken, Accept: 'application/json' },
					});
					m = await r.json();
					if (!r.ok) {
						throw new Error(m.error || ('HTTP ' + r.status));
					}
				}
				return window.FundusMail.page(m, tr);
			},
			openNc: (h) => window.open(window.OC.generateUrl('/f/' + h.fileId), '_blank', 'noopener'),
			// MiniMark alone in a browser tab; the file shown in the dialog: closed first (asks about changes)
			openTab: (h) => {
				const url = minimarkHref(h);
				if (!url) {
					return;
				}
				if (el.mm.open && mmState.id === h.fileId) {
					mmConfirm(() => {
						mmCloseNow();
						window.open(url, 'fundus-minimark');
					});
				} else {
					window.open(url, 'fundus-minimark');
				}
			},
			canTab: (h) => minimarkHref(h) !== null,
			dirty: () => !!(el.mm.open && shareM.h && mmState.id === shareM.h.fileId && mmDirty()),
			close: shareMenuClose,
		});
		document.addEventListener('pointerdown', (e) => {
			if (!menu.hidden && !menu.contains(e.target) && !(shareM.btn && shareM.btn.contains(e.target))) {
				shareMenuClose(true);
			}
		}, true);
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape' && !menu.hidden) {
				e.preventDefault();
				const b = shareM.btn;
				shareMenuClose(true);
				if (b) {
					b.focus();
				}
			}
		});
		window.addEventListener('resize', () => shareMenuClose(true));
		return shareM.ui;
	}
	function shareMenuClose(reset) {
		if (!shareM.menu) {
			return;
		}
		if (reset && shareM.ui) {
			shareM.ui.reset();
		}
		shareM.menu.hidden = true;
		if (shareM.btn) {
			shareM.btn.setAttribute('aria-expanded', 'false');
			shareM.btn.classList.remove('fx-open');
		}
		shareM.btn = null;
	}
	function shareMenuOpen(h, b) {
		const ui = shareMenu();
		if (!ui) {
			return;
		}
		if (shareM.btn === b && !shareM.menu.hidden) {
			shareMenuClose(true);
			return;
		}
		shareMenuClose(true);
		shareM.h = h;
		ui.show(h);
		shareM.btn = b;
		b.setAttribute('aria-expanded', 'true');
		b.classList.add('fx-open');
		const m = shareM.menu;
		// an open dialog lies in the top layer: the menu must be inside it to be seen and used
		const host = b.closest('dialog[open]') || document.getElementById('fundus');
		if (m.parentNode !== host) {
			host.appendChild(m);
		}
		m.hidden = false;
		// below the button, its right edge under the button's; above it when there is no room below
		const r = b.getBoundingClientRect();
		const w = m.offsetWidth;
		const hgt = m.offsetHeight;
		m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
		m.style.top = (r.bottom + 6 + hgt > window.innerHeight - 8 && r.top - 6 - hgt > 8 ? r.top - 6 - hgt : r.bottom + 6) + 'px';
		const first = [...m.querySelectorAll('.fundus-sharerow')].find((x) => !x.hidden);
		// an entry with choices is no button: its first choice takes the focus
		const target = first && first.classList.contains('fx-share-group') ? [...first.querySelectorAll('button')].find((x) => !x.hidden) : first;
		if (target) {
			target.focus({ preventScroll: true });
		}
	}

	/**
	 * A clip as one web page without opening it: MiniMark (read mode) in a hidden frame makes it, as the
	 * app does with the shown clip ({exportHtml}); the frame goes again right after.
	 */
	/** The clip shown in the dialog as one web page – as it is shown, unsaved changes included (as the app). */
	function mmExportFrame(f) {
		return new Promise((resolve, reject) => {
			const id = 'x' + Date.now() + Math.random().toString(36).slice(2, 7);
			const end = (fn, v) => {
				clearTimeout(t);
				window.removeEventListener('message', on);
				fn(v);
			};
			const on = (e) => {
				const x = e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.mmFundus && e.data.mmFundus.exportHtml;
				if (x && x.id === id) {
					if (x.ok && typeof x.html === 'string') {
						end(resolve, x);
					} else {
						end(reject, new Error(x.error || 'failed'));
					}
				}
			};
			const t = setTimeout(() => end(reject, new Error('timeout')), 60000);
			window.addEventListener('message', on);
			// only once MiniMark shows the document (its "ready"); another one opened meanwhile: none
			const load = mmState.load;
			const ask = () => {
				if (mmState.load !== load || mmFrame() !== f) {
					end(reject, new Error('changed'));
					return;
				}
				f.contentWindow.postMessage({ mmFundus: { exportHtml: { id } } }, location.origin);
			};
			if (mmState.readyLoad === load) {
				ask();
			} else {
				(mmState.readyWait = mmState.readyWait || []).push(ask);
			}
		});
	}

	function mmExportFor(h) {
		return new Promise((resolve, reject) => {
			const href = minimarkHref(h);
			if (!href) {
				reject(new Error('no MiniMark'));
				return;
			}
			const f = document.createElement('iframe');
			f.setAttribute('aria-hidden', 'true');
			f.tabIndex = -1;
			f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:700px;border:0;visibility:hidden';
			const id = 'x' + Date.now() + Math.random().toString(36).slice(2, 7);
			let asked = false;
			const end = (fn, v) => {
				clearTimeout(t);
				window.removeEventListener('message', on);
				f.remove();
				fn(v);
			};
			const on = (e) => {
				if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || !e.data.mmFundus) {
					return;
				}
				const m = e.data.mmFundus;
				if (m.ready && !asked) {
					asked = true;
					f.contentWindow.postMessage({ mmFundus: { exportHtml: { id } } }, location.origin);
				}
				const x = m.exportHtml;
				if (x && x.id === id) {
					if (x.ok && typeof x.html === 'string') {
						end(resolve, x);
					} else {
						end(reject, new Error(x.error || 'failed'));
					}
				}
			};
			const t = setTimeout(() => end(reject, new Error('timeout')), 60000);
			window.addEventListener('message', on);
			const root = document.getElementById('fundus');
			const wait = window.FundusMiniMark && root.dataset.minimark && window.FundusMiniMark.ready(root.dataset.minimark);
			(wait || Promise.resolve()).then(() => {
				f.src = href + '&view=1';
				document.body.appendChild(f);
			});
		});
	}

	const INFO_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/></svg>';
	/*
	 * Row button (i) of photos and videos (1.1.0.17): when and where taken, camera, exposure – the
	 * same sheet as in the app's viewer, here in a dialog (pictures open in Nextcloud's own viewer,
	 * which has no place for a button of Fundus).
	 */
	function infoButton(h) {
		const b = document.createElement('span');
		b.className = 'fundus-pinbtn fundus-infobtn';
		b.setAttribute('role', 'button');
		b.tabIndex = 0;
		b.innerHTML = INFO_ICON;
		b.title = tr('Photo details');
		b.setAttribute('aria-label', b.title);
		const go = (e) => {
			e.preventDefault();
			e.stopPropagation();   // not the row's link
			exifOpen(h);
		};
		b.addEventListener('click', go);
		b.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				go(e);
			}
		});
		return b;
	}
	let exifSeq = 0;
	async function exifOpen(h) {
		const dlg = $('fundus-exif');
		const body = $('fundus-exif-body');
		if (!dlg || !window.FundusExif) {
			return;
		}
		const my = ++exifSeq;
		body.textContent = tr('Loading') + ' …';
		body.classList.add('fx-exif-loading');
		if (!dlg.open) {
			dlg.showModal();
		}
		let d = null;
		try {
			d = await api('/api/exif?fileId=' + h.fileId);
		} catch (e) {
			d = null;
		}
		if (my !== exifSeq) {
			return;
		}
		body.classList.remove('fx-exif-loading');
		d = d && d.name !== undefined ? d : { name: h.name, size: h.size, mtime: h.mtime, mime: '' };
		window.FundusExif.render(body, d, tr);
		if (h.type === 'video') {
			// length and picture size: only the video's head is fetched
			const root = document.getElementById('fundus');
			const dav = root && root.dataset.dav;
			if (dav) {
				const v = document.createElement('video');
				v.preload = 'metadata';
				v.muted = true;
				v.addEventListener('loadedmetadata', () => {
					if (my === exifSeq && dlg.open && isFinite(v.duration)) {
						d.duration = v.duration;
						d.width = d.width || v.videoWidth;
						d.height = d.height || v.videoHeight;
						window.FundusExif.render(body, d, tr);
					}
					v.removeAttribute('src');
					v.load();
				}, { once: true });
				v.src = dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
			}
		}
	}

	/** Row button "Share" (shown like the pin): the share menu for this file. */
	function shareButton(h) {
		const b = document.createElement('span');
		b.className = 'fundus-pinbtn fundus-sharebtn';
		b.setAttribute('role', 'button');
		b.setAttribute('aria-haspopup', 'menu');
		b.setAttribute('aria-expanded', 'false');
		b.tabIndex = 0;
		b.innerHTML = SHARE_ICON;
		b.title = tr('Share');
		b.setAttribute('aria-label', b.title);
		const go = (e) => {
			e.preventDefault();
			e.stopPropagation();   // not the row's link
			shareMenuOpen(h, b);
		};
		b.addEventListener('click', go);
		b.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
				go(e);
			}
		});
		return b;
	}

	/*
	 * The entry opened last stays marked (a thin blue frame, as in the app, 1.0.4.73); Enter opens it
	 * again when no field is in use and no dialog is open.
	 */
	const LASTOPEN_KEY = 'fundus.page.lastOpened';
	let lastOpened = '';
	try {
		lastOpened = localStorage.getItem(LASTOPEN_KEY) || '';
	} catch (e) {
		// nothing kept
	}
	/*
	 * "Best match" learns from the user's habits (1.1.9.3, as in the app): a file opened and not left
	 * again within 3 seconds (no other hit opened meanwhile) counts, with the search words it was found by.
	 */
	const learnT = { t: 0 };
	function learnSoon(h) {
		clearTimeout(learnT.t);
		if (!h || !(h.fileId > 0) || h.type === 'folder' || h.type === 'album') {
			return;
		}
		const q = el.q.value.trim();
		learnT.t = setTimeout(() => {
			api('/api/learn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId: h.fileId, q }) }).catch(() => {});
		}, 3000);
	}

	function markLast(path) {
		if (!path) {
			return;
		}
		lastOpened = path;
		try {
			localStorage.setItem(LASTOPEN_KEY, path);
		} catch (e) {
			// kept for this page only
		}
		document.querySelectorAll('#fundus-results > li').forEach((li) => {
			const a = li.querySelector('.fundus-hit-link');
			if (a) {
				a.classList.toggle('fundus-last', li.dataset.path === path);
			}
		});
	}
	/*
	 * Esc closes every window of the page as its × does – cancel, nothing saved (1.1.1.21, Jo: the
	 * licence window stayed; Nextcloud keeps the key from some of them). The window on top: one with
	 * its own Esc handling (collecting, MiniMark: a question first) gets it as before, the others
	 * close through their ×. An open menu (share, type, the page menu) closes first, by itself.
	 */
	/** The square preview the list shows, n pixels wide. */
	function listPreview(h, n) {
		return window.OC.generateUrl('/core/preview') + '?fileId=' + h.fileId + '&x=' + n + '&y=' + n + '&a=0&mode=cover&forceIcon=0&v=' + (h.mtime || 0);
	}
	/** An Insta360 file in the 360° viewer's own page, in a window of Fundus (1.2.7.77): black until it is there. */
	function open360(h, embed) {
		const d = $('fundus-360');
		if (!d) {
			window.location.href = embed + h.fileId;
			return;
		}
		$('fundus-360-title').textContent = h.title || h.name;
		const box = d.querySelector('.fm-frame');
		box.textContent = '';
		const url = embed + h.fileId;
		const cover = window.FundusCover360(box, (n) => listPreview(h, n));   // no black meanwhile (1.3.3.8)
		// asked first (1.2.7.78, Jo: a .insv gave Nextcloud's "Internal server error" page): said in Fundus' words,
		// with the way to the file in Nextcloud
		fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then((r) => {
			if (!r.ok) {
				throw new Error(String(r.status));
			}
			const fr = document.createElement('iframe');
			fr.title = h.name;
			fr.allow = 'fullscreen; gyroscope; accelerometer; magnetometer; xr-spatial-tracking';
			fr.src = url;
			box.appendChild(fr);
			cover.frame(fr);
		}).catch((e) => {
			cover.off();
			const p = document.createElement('p');
			p.className = 'fundus-360-fail';
			p.textContent = tr('The 360° viewer could not open this file (error {n}).', { n: e.message || '?' }) + ' ';
			const a2 = document.createElement('a');
			a2.href = window.OC.generateUrl('/f/' + h.fileId);
			a2.textContent = tr('Open in Nextcloud');
			p.appendChild(a2);
			box.appendChild(p);
		});
		if (!d.dataset.wired) {
			d.dataset.wired = '1';
			const shut = () => {
				d.close();
				box.textContent = '';   // the video stops with it
			};
			d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', shut));
			d.addEventListener('close', () => {
				box.textContent = '';
			});
			// Esc inside the viewer's page: it asks to be closed
			window.addEventListener('message', (e) => {
				if (e.origin === location.origin && e.data && e.data.type === 'insta360-close' && d.open) {
					shut();
				}
			});
		}
		if (!d.open) {
			d.showModal();
		}
	}
	window.addEventListener('keydown', (e) => {   // window, capturing: before Nextcloud's own handlers
		if (e.key !== 'Escape' || e.isComposing) {
			return;
		}
		const open = [...document.querySelectorAll('dialog.fundus-modal[open]')];
		const d = open[open.length - 1];
		if (!d || document.querySelector('.fundus-sharemenu:not([hidden]), .fundus-typemenu:not([hidden]), #fundus-menu:not([hidden])')) {
			return;
		}
		e.preventDefault();
		e.stopPropagation();
		if (!d.dispatchEvent(new Event('cancel', { cancelable: true }))) {
			return;   // the window handles Esc itself
		}
		const x = d.querySelector('.fm-head [data-close]') || d.querySelector('[data-close]');
		if (x) {
			x.click();
		} else {
			d.close();
		}
	}, true);
	// ⌘F / Ctrl+F (1.1.0.34): into Fundus' search field, as in the app (not with a dialog open)
	document.addEventListener('keydown', (e) => {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'f'
			|| document.querySelector('dialog[open]') || !document.getElementById('fundus-q')) {
			return;
		}
		e.preventDefault();
		e.stopPropagation();   // not Nextcloud's own search
		const q = document.getElementById('fundus-q');
		q.focus();
		q.select();
	}, true);
	// Enter opens the marked entry; arrow up/down move the marker to the entry above/below
	document.addEventListener('keydown', (e) => {
		const arrow = e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0);
		if ((e.key !== 'Enter' && !arrow) || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
			return;
		}
		const act = document.activeElement;
		// a row of the list itself (or a button in it) may have the focus – e.g. after a click or after
		// MiniMark closed: arrows still move along the list (before they scrolled the window, 1.0.4.81)
		const inList = !!(act && act.closest && act.closest('#fundus-results'));
		if (act && !inList && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(act.tagName) || act.isContentEditable)) {
			return;
		}
		if (inList && !arrow) {
			return;   // Enter on a focused row: the row opens itself
		}
		if (document.querySelector('#fundus dialog[open]') || !document.getElementById('fundus')) {
			return;
		}
		// rows emptied far from the screen (long lists) count too: filled again when reached
		const rows = [...document.querySelectorAll('#fundus-results > li')].filter((li) => li.dataset.path && !li.classList.contains('fx-swipe-gone') && (li.fxParked || li.querySelector('.fundus-hit-link')));
		const cur = rows.find((x) => x.dataset.path === lastOpened) || null;
		if (cur && listCtl) {
			listCtl.unpark(cur);
		}
		const a = cur ? cur.querySelector('.fundus-hit-link.fundus-last') : null;
		if (!arrow) {
			if (a) {
				e.preventDefault();
				a.click();
			}
			return;
		}
		if (!rows.length) {
			return;
		}
		e.preventDefault();
		const i = a ? rows.indexOf(cur) : -1;
		const li = rows[i < 0 ? (arrow > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, i + arrow))];
		if (listCtl) {
			listCtl.unpark(li);
		}
		markLast(li.dataset.path);
		window.FundusRows.show(li, document.querySelector('#fundus .fundus-head'), li === rows[0]);
		if (inList) {
			// the focus goes along, so Enter opens the marked row
			li.querySelector('.fundus-hit-link').focus({ preventScroll: true });
		}
	});

	/** The mail window's mail and what it shows (1.1.2.14): for its share button. */
	const mailView = { data: null, hit: null, shown: null, readOut: '' };

	/** One mail (1.1.1.120): the server fetches it from the mail server; shown like in the app. */
	async function openMail(h) {
		mailView.data = null;
		mailView.hit = h;
		mailView.shown = h;
		const dlg = $('fundus-mail');
		const body = $('fundus-mail-body');
		$('fundus-mail-title').textContent = h.title || h.name;
		body.textContent = tr('Loading …');
		if (!dlg.open) {
			dlg.showModal();
		}
		try {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/mail/message') + '?id=' + h.fileId, {
				credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken, Accept: 'application/json' },
			});
			const m = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(m.error || ('HTTP ' + r.status));
			}
			if (window.FundusMail && window.FundusMail.read) {
				window.FundusMail.read(h.fileId, [h]);   // opened = read: its dot goes (1.1.2.80)
			}
			if (typeValues().includes('unread') && typeValues().includes('mail')) {
				mailView.readOut = h.path;   // leaves the list of unread mails when the mail window closes (1.1.8.24)
			}
			mailView.data = m;
			const headMarks = () => {
				const found = [...body.querySelectorAll('.fx-mail-head .fx-mail-subject, .fx-mail-head .fx-mail-meta')]
					.flatMap((r) => window.FundusMarks.dom(r, state.words.concat(h.marks || [])));
				window.FundusMail.openHead(body);   // a word in a folded head: it opens (1.1.5.2)
				return found;
			};
			const show = () => (mailView.shown = h, window.FundusMail.render(body, m, tr, {
				preferText: state.words.length > 0,   // search words: the text, where they are marked
				attachmentUrl: (id, part) => window.OC.generateUrl('/apps/fundus/api/mail/attachment') + '?id=' + id + '&part=' + encodeURIComponent(part),
				// the head (subject, sender, recipients …) searched too (1.1.2.14, Jo): a word there
				// is in sight at once, so the view stays at the top
				highlight: (pre, t) => {
					headMarks();
					highlightInto(pre, t, h.marks);
				},
				// the HTML view: the search words marked there too, the first one in sight (1.1.2.14)
				highlightHtml: (doc) => {
					const found = window.FundusMarks.dom(doc.body, state.words.concat(h.marks || []));
					if (headMarks().length) {
						return;
					}
					if (found.length) {
						found[0].classList.add('fa-mark-cur');
						const fr = doc.defaultView.frameElement;
						const r = found[0].getBoundingClientRect();
						const b = body.getBoundingClientRect();
						const fy = fr.getBoundingClientRect().top + r.top;
						if (fy > b.bottom - 40) {
							body.scrollTop += fy - b.top - body.clientHeight / 3;
						}
					}
				},
				// PDFs and pictures in this window (1.1.2.14, Jo): "← mail" brings the mail back
				openAttachment: (a, url) => {
					const pdf = /\.pdf$/i.test(a.name) || /pdf/i.test(a.type || '');
					body.textContent = '';
					// the share button of the window now means this attachment
					mailView.shown = { fileId: 0, name: a.name, title: a.name, path: '', type: pdf ? 'pdf' : 'image', mime: a.type,
						url: url + '&view=1', download: url, attachment: m.subject || h.name };
					const bar = document.createElement('div');
					bar.className = 'fm-attbar';
					const back = document.createElement('button');
					back.type = 'button';
					back.className = 'fx-mail-pill';
					back.textContent = '← ' + tr('Back to the mail');
					back.addEventListener('click', show);
					const name = document.createElement('span');
					name.className = 'fm-attname';
					name.textContent = a.name;
					const dl = document.createElement('a');
					dl.className = 'fx-mail-pill';
					dl.href = url;
					dl.download = a.name;
					dl.textContent = tr('Download');
					bar.append(back, name, dl);
					const view = pdf ? document.createElement('iframe') : document.createElement('img');
					view.className = pdf ? 'fm-attpdf' : 'fm-attimg';
					view.src = url + '&view=1';
					if (pdf) {
						view.title = a.name;
					} else {
						view.alt = a.name;
					}
					body.append(bar, view);
					body.scrollTop = 0;
				},
			}));
			show();
		} catch (e) {
			body.textContent = window.FundusMail.error(e, tr);
		}
	}

	/*
	 * A list picture that failed (1.2.3.20, as in the app): what stands in for it shows at once, the
	 * picture is asked for again after 1.5, 4 and 10 s and takes its place when it comes – a picture
	 * asked for while the sign-in was being renewed was refused and stayed missing.
	 */
	function listPic(img, fallback) {
		img.addEventListener('error', () => {
			if (img.fxRetrying || !img.isConnected) {
				return;
			}
			img.fxRetrying = true;
			const url = img.getAttribute('src') || '';
			const fb = fallback();
			img.replaceWith(fb);
			let n = 0;
			const again = () => {
				if (n >= 3 || !url || /^(data|blob):/i.test(url)) {
					return;
				}
				const k = ++n;
				setTimeout(() => {
					const t = new Image();
					t.referrerPolicy = img.referrerPolicy || '';
					t.onload = () => {
						img.src = t.src;
						if (fb.isConnected) {
							fb.replaceWith(img);
						}
					};
					t.onerror = again;
					t.src = url + (url.includes('?') ? '&' : '?') + 'r=' + k;
				}, [1500, 4000, 10000][k - 1]);
			};
			again();
		});
	}

	function renderHit(h) {
		const li = document.createElement('li');
		li.className = 'fundus-hit';
		li.dataset.path = h.path || '';
		li.dataset.thumbKey = [h.fileId, h.mtime, h.thumb || '', h.title || ''].join('|');   // same preview (search)

		const a = document.createElement('a');
		a.className = 'fundus-hit-link';
		if (h.path && h.path === lastOpened) {
			a.classList.add('fundus-last');
		}
		// a hit opened: this search was worth keeping in the history; it stays marked as opened last
		a.addEventListener('click', () => {
			markLast(h.path);
			if (hist) {
				hist.remember(el.q.value);
			}
			learnSoon(h);
		});
		const mm = minimarkHref(h);
		if (h.type === 'album') {
			// An album opens like a folder, inside Fundus (1.1.0.73)
			a.href = '#';
			a.addEventListener('click', (e) => {
				e.preventDefault();
				enterAlbum(h);
			});
		} else if (h.type === 'folder') {
			// A folder opens in Files.
			a.href = window.OC.generateUrl('/apps/files/') + '?dir=' + encodeURIComponent(h.path);
		} else if (mm) {
			// Markdown opens in MiniMark inside Fundus (works in the installed desktop app too).
			// Cmd/Ctrl/Shift/middle click still opens it in its own browser tab.
			a.href = mm;
			a.target = 'fundus-minimark';
			a.title = tr('Open in MiniMark');
			a.addEventListener('click', (e) => {
				if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
					return;
				}
				e.preventDefault();
				mmState.hit = h;
				openMiniMark(mm, h.title || h.name, h.fileId, h.path);
			});
		} else if (h.mail) {
			// a mail of a mail account (1.1.1.120): fetched from the mail server, shown in a dialog
			a.href = '#';
			a.addEventListener('click', (e) => {
				e.preventDefault();
				openMail(h);
			});
		} else if ($('fundus').dataset.insta360 === '1' && (/^(image|video)\/x-insta360$/i.test(String(h.mime || '')) || /\.(insp|insv)$/i.test(String(h.name || '')))) {
			// an Insta360 file (1.2.7.70, Jo): in the 360° viewer on the server – Nextcloud opens it with it; with the
			// viewer's own page (3.1.7) in a window of Fundus, as in the app (1.2.7.77); a middle click: its own tab
			const dir = String(h.path || '').replace(/\/[^/]*$/, '') || '/';
			const embed = $('fundus').dataset.insta360Embed || '';
			a.href = embed ? embed + h.fileId : window.OC.generateUrl('/apps/files/files/' + h.fileId) + '?dir=' + encodeURIComponent(dir) + '&openfile=true';
			if (embed) {
				a.addEventListener('click', (e) => {
					if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
						return;
					}
					e.preventDefault();
					open360(h, embed);
				});
			}
		} else {
			a.href = window.OC.generateUrl('/f/' + h.fileId);
		}

		const badge = document.createElement('span');
		badge.className = 'fundus-badge fundus-badge-' + h.type;
		// a program file: its ending (PY, CPP …), as in the app
		const codeExt = h.type === 'code' ? String(h.name || '').match(/\.([a-z0-9]{1,4})$/i) : null;
		badge.textContent = h.type === 'code' ? (codeExt ? codeExt[1].toUpperCase() : 'CODE') : (TYPE_LABEL[h.type] || '···');
		// Music with a cover (only with the kind "Music & audio" chosen, the server decides; 1.1.0.66):
		// the cover in the place of a clip's picture; when it does not load, the badge
		if ((h.type === 'audio' || h.type === 'album') && h.thumb) {
			li.classList.add('fundus-hit-clip');
			const img = document.createElement('img');
			img.className = 'fundus-thumb';
			img.alt = '';
			img.loading = 'lazy';
			img.src = window.OC.generateUrl('/apps/fundus/api/thumb') + '?id=' + (h.coverId || h.fileId) + '&s=240&v=' + h.mtime + 'a' + (h.cover || '');
			listPic(img, () => badge);
			a.appendChild(favBox(h, img));
		} else if ((h.type === 'image' || h.type === 'video') && h.fileId > 0) {
			// a picture shows itself (1.2.7.77, Jo): Nextcloud's preview – for an Insta360 photo the 360° viewer's own;
			// a video its still too (1.2.7.82/83, Jo); when none comes, the badge
			li.classList.add('fundus-hit-clip');
			const img = document.createElement('img');
			img.className = 'fundus-thumb';
			img.alt = '';
			img.loading = 'lazy';
			const preview = listPreview(h, 240);
			// a video (1.2.7.83): Fundus' own still first (made on the server with ffmpeg – Nextcloud in a snap has
			// none), then Nextcloud's preview; Insta360 files (.insv/.insp) only the 360° viewer's, through Nextcloud
			const own = h.type === 'video' && !/insta360/i.test(String(h.mime || '')) && !/\.(insv|insp)$/i.test(String(h.name || ''));
			const still = window.OC.generateUrl('/apps/fundus/api/still/') + h.fileId + '?v=' + (h.mtime || 0);
			img.src = own ? still : preview;
			// no picture for this one (e.g. HEIC without Imagick): the badge at once; asked again only when it may still
			// come – refused while the sign-in is renewed, or being made by the 360° viewer (1.3.0.2)
			const noPic = () => {
				if (own && img.src.indexOf('/api/still/') >= 0) {
					img.addEventListener('error', noPic, { once: true });
					img.src = preview;
				} else if (img.isConnected) {
					img.replaceWith(badge);
					if (own) {
						window.FundusStills.wait(badge, still, 'fundus-thumb');   // its still may be made any moment
					}
					window.FundusPreviewAgain(badge, own ? [still, preview] : [preview], 'fundus-thumb', !own && h.type === 'video' || /insta360/i.test(String(h.mime || '')) || /\.insp$/i.test(String(h.name || '')));
				}
			};
			img.addEventListener('error', noPic, { once: true });
			a.appendChild(favBox(h, img));
		} else if (h.type === 'clip') {
			li.classList.add('fundus-hit-clip');
			if (h.thumb) {
				const img = document.createElement('img');
				img.className = 'fundus-thumb';
				img.alt = '';
				img.loading = 'lazy';
				// first picture of the clip; one that stayed on the web straight from there
				img.src = /^https?:\/\//i.test(h.thumb) ? h.thumb : window.OC.generateUrl('/apps/fundus/api/thumb') + '?id=' + h.fileId + '&v=' + h.mtime + 'h';
				img.referrerPolicy = 'no-referrer';
				listPic(img, () => miniPage(h, 'fundus-thumb'));
				a.appendChild(favBox(h, img));
			} else {
				a.appendChild(favBox(h, miniPage(h, 'fundus-thumb')));
			}
		} else {
			a.appendChild(favBox(h, badge));
		}

		const body = document.createElement('div');
		body.className = 'fundus-hit-body';

		const title = document.createElement('div');
		title.className = 'fundus-hit-title';
		const DT = window.FundusDocType;
		const head = DT ? DT.heading(h, tr) : (h.title || h.name);   // the subject rather than the file name (1.2.6.45)
		highlightInto(title, head, h.marks);
		privacyMark(title, h);   // a private file, the area unlocked (1.2.7.86)
		body.appendChild(title);

		const meta = document.createElement('div');
		meta.className = 'fundus-hit-meta';
		const parts = h.type === 'album'
			? [h.album.count === 1 ? tr('1 song') : tr('{n} songs', { n: fmtN(h.album.count) }), dirOf(h.path), formatDate(h.mtime)]
			: h.mail
				// a mail (1.1.1.120): sender, account / folder, date
				? [h.mail.from, dirOf(h.path).replace(/^\//, ''), formatDate(h.mtime)]
				: [DT ? DT.place(dirOf(h.path)) : dirOf(h.path), formatDate(h.mtime), h.type === 'folder' ? tr('Folder') : formatSize(h.size)];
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
		if (!h.mail && dirOf(h.path)) {
			meta.title = dirOf(h.path);   // the whole path (1.2.6.45)
		}
		if (DT ? DT.nameAdds(h, head) : (h.title && h.title !== h.name && h.type !== 'album')) {
			meta.textContent = h.name + ' · ' + meta.textContent;
		}
		if (window.FundusDocType) {
			window.FundusDocType.mark(meta, h, tr);   // "Rechnung · Apple" (1.2.6.37)
		}

		// a PDF's OCR result (1.1.1.79, Jo): "OCR", in red when it failed – the reason as tip
		if (h.ocr && (h.ocr.s === 'done' || h.ocr.s === 'failed')) {
			const failed = h.ocr.s === 'failed';
			meta.appendChild(document.createTextNode(' · '));
			const o = document.createElement('span');
			o.className = 'fx-ocr' + (failed ? ' fx-ocr-failed' : '');
			// the framed "OCR" of the viewer's button (1.1.1.106, Jo: easier to see)
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge';
			b.textContent = 'OCR';
			o.appendChild(b);
			if (failed) {
				o.appendChild(document.createTextNode(' ' + tr('failed')));
			}
			o.title = failed ? (h.ocr.why || tr('OCR failed')) : tr('Text recognised by OCR');
			meta.appendChild(o);
		}
		// a mail with attachments (1.1.2.14): a framed paper clip – the same frame and place as "OCR"
		if (h.mail && h.mail.att && window.FundusMail && window.FundusMail.icon) {
			if (meta.textContent !== '') {
				meta.appendChild(document.createTextNode(' · '));
			}
			const o = document.createElement('span');
			o.className = 'fx-ocr fx-att';
			o.title = tr('Has attachments');
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge fx-att-badge';
			b.setAttribute('role', 'img');
			b.setAttribute('aria-label', o.title);
			b.appendChild(window.FundusMail.icon('clip', 12));
			o.appendChild(b);
			meta.appendChild(o);
		}
		body.appendChild(meta);

		if (h.snippet) {
			const sn = document.createElement('div');
			sn.className = 'fundus-hit-snippet';
			highlightInto(sn, h.snippet, h.marks);
			body.appendChild(sn);
		}

		if (h.tags && h.tags.length) {
			const tags = document.createElement('div');
			tags.className = 'fundus-tags';
			h.tags.forEach((t) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fundus-tag';
				b.textContent = t;
				b.title = tr('Show only this tag');
				b.addEventListener('click', (ev) => {
					ev.preventDefault();
					ev.stopPropagation();
					el.tag.value = t;
					clearUi();
					search(false);
				});
				tags.appendChild(b);
			});
			body.appendChild(tags);
		}

		a.appendChild(body);
		if (h.fileId > 0 && (h.type === 'image' || h.type === 'video')) {
			a.appendChild(infoButton(h));
		}
		if (h.fileId > 0 && h.type !== 'folder') {
			a.appendChild(shareButton(h));
		}
		// no star at the right edge any more (1.1.1.81, Jo): the star on the picture does it, for albums too
		const dot = window.FundusMail && window.FundusMail.unreadDot ? window.FundusMail.unreadDot(h, tr) : null;
		if (dot) {
			a.appendChild(dot);   // a mail not read yet (1.1.2.80)
		}
		li.appendChild(a);
		// A clip: drag the row to the left (mouse or finger) to delete it, after asking (as in the app)
		// a mail too, when the user allows it in the personal settings (1.1.2.23): into the mail server's trash
		let swipe = null;
		if (window.FundusSwipe && window.FundusMail.deletable(h)) {
			swipe = window.FundusSwipe(li, a, window.FundusMail.swipeOpts(h, tr, () => deleteClip(h), () => deleteClip(Object.assign({}, h, { toSpam: true })), folderEmpty));
		}
		// the properties by a long press, "…" or a right click; with a mouse also bin and spam as buttons (1.2.7.12)
		if (window.FundusCardActs) {
			const props = h.fileId > 0 && h.type !== 'folder' && h.type !== 'album' ? () => window.FundusPropsOpen && window.FundusPropsOpen(h) : null;
			window.FundusCardActs(li, a, { props, swipe, tr });
		}
		return li;
	}

	/**
	 * Clips just deleted (path → time): an answer that was under way while deleting must not bring
	 * them back into the list (as in the app).
	 */
	const justDeleted = new Map();
	function withoutDeleted(data) {
		const now = Date.now();
		justDeleted.forEach((t, p) => {
			if (t > 0 && now - t > 120000) {   // 0: still waiting to be deleted
				justDeleted.delete(p);
			}
		});
		if (!justDeleted.size || !Array.isArray(data.hits)) {
			return data;
		}
		const hits = data.hits.filter((h) => !justDeleted.has(h.path));
		return Object.assign({}, data, { hits, total: Math.max(0, (data.total || 0) - (data.hits.length - hits.length)) });
	}

	/**
	 * Delete confirmed: the clip leaves the list at once (and stays out of every refresh); Nextcloud
	 * moves it into the trash bin in the background. Only if that really fails does it come back,
	 * with a message (as in the app).
	 */
	/** A folder to delete by a swipe: empty? Else the reason in a message (1.2.3.34, as in the app). */
	async function folderEmpty(h) {
		try {
			const r = await api('/api/folder/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: h.path, check: '1' }) });
			if (r && r.empty) {
				return true;
			}
			notice(window.FundusMail.folderError(new Error('not empty'), tr));
		} catch (err) {
			notice(tr('Could not delete: {err}', { err: (h.title || h.name) + ' – ' + window.FundusMail.folderError(err, tr) }));
		}
		return false;
	}

	function deleteClip(h) {
		justDeleted.set(h.path, 0);   // out of the list until it is done
		delQ.last = Date.now();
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
				await (h.toSpam ? api('/api/mail/spam', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: h.fileId }) }) : h.mail ? api('/api/mail/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: h.fileId }) })
					: h.type === 'folder' ? api('/api/folder/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: h.path }) }) : deleteFile(h));
				justDeleted.set(h.path, Date.now());   // a refresh may still find it for a moment
				delQ.done.push(h);
			} catch (err) {
				justDeleted.delete(h.path);
				notice(tr(h.toSpam ? 'Could not move to spam: {err}' : 'Could not delete: {err}', { err: (h.title || h.name) + ' – ' + (h.toSpam ? window.FundusMail.spamError(err, tr) : h.mail ? window.FundusMail.trashError(err, tr) : h.type === 'folder' ? window.FundusMail.folderError(err, tr) : err.message) }));
				search(false);   // back into the list
			}
		}
		delQ.busy = false;
		delQ.now = null;
		delQ.last = Date.now();
		const n = delQ.done.length;
		if (n) {
			notice(window.FundusMail.doneText(delQ.done, tr));
			delQ.done = [];
		}
	}
	// leaving while some are still waiting: they are deleted all the same (js/swipe.js, 1.2.7.101)
	window.FundusLeave(delQ, (h) => {
		const head = { requesttoken: token(), 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' };
		const post = (path, data) => [window.OC.generateUrl('/apps/fundus' + path), { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head), body: JSON.stringify(data) }];
		return h.toSpam ? post('/api/mail/spam', { id: h.fileId }) : h.mail ? post('/api/mail/delete', { id: h.fileId })
			: h.type === 'folder' ? post('/api/folder/delete', { path: h.path })
				: [$('fundus').dataset.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/'), { method: 'DELETE', headers: head }];
	});


	/**
	 * WebDAV DELETE: Nextcloud puts the file into the trash bin (restorable there). Slow or flaky
	 * network or 423 (still being moved): again after a moment; a stale security token: a fresh one.
	 * 404: already gone (an earlier attempt got through, only its answer was lost).
	 */
	async function deleteFile(h) {
		const root = $('fundus');
		const url = root.dataset.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
		const del = async (tok) => {
			const ctrl = window.AbortController ? new AbortController() : null;
			const timer = ctrl ? setTimeout(() => ctrl.abort(), 120000) : null;
			try {
				return await fetch(url, { method: 'DELETE', credentials: 'same-origin', cache: 'no-store', headers: { requesttoken: tok, 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' }, signal: ctrl ? ctrl.signal : undefined });
			} catch (e) {
				return { ok: false, status: 0 };
			} finally {
				clearTimeout(timer);
			}
		};
		const fresh = async () => {
			try {
				const t = await (await fetch(window.OC.generateUrl('/csrftoken'), { credentials: 'same-origin', cache: 'no-store' })).json();
				if (t && t.token) {
					window.OC.requestToken = t.token;
					return t.token;
				}
			} catch (e) {
				// stays as it is
			}
			return token();
		};
		let r = await del(token());
		let authTries = 0;
		for (let i = 0; i < 12 && !r.ok && r.status !== 404; i++) {
			if (r.status === 412 || r.status === 401) {
				if (++authTries > 2) {
					break;
				}
				r = await del(await fresh());
			} else if (r.status === 0 || r.status === 423) {
				// 0: the network; 423 "locked": an earlier attempt is still moving it into the trash
				await new Promise((ok) => setTimeout(ok, 2500));
				r = await del(token());
			} else {
				break;
			}
		}
		if (!r.ok && r.status !== 404) {
			throw new Error(r.status ? 'HTTP ' + r.status : tr('no connection'));
		}
	}


	// ------------------------------------------------------------- MiniMark

	let swipeBack = null;   // swipe back out of MiniMark (js/swipe.js)

	/** MiniMark runs in a large window over the Fundus page (an iframe, same server). */
	const mmState = { url: '', after: null, id: 0 };

	function mmFrame() {
		return el.mmFrame.querySelector('iframe');
	}

	/** True if MiniMark shows unsaved changes (a tab marked as changed or the "not saved" dot). */
	function mmDirty() {
		try {
			const f = mmFrame();
			const d = f && f.contentDocument;
			return !!(d && (d.querySelector('#tabbar .dirty') || d.querySelector('#savestate .dirtydot')));
		} catch (e) {
			return false;
		}
	}

	/** Runs fn now, or after asking when there are unsaved changes. */
	function mmConfirm(fn) {
		if (!mmDirty()) {
			fn();
			return;
		}
		askOpen(null, fn);
	}

	/*
	 * The one question dialog (as the app's, 1.1.2.38): MiniMark's unsaved changes, or o = { title,
	 * text, go, keep } for another question (the restart for another language). fn runs on "go".
	 */
	function askOpen(o, fn) {
		const q = o || {};
		$('fundus-mm-ask-title').textContent = q.title || tr('Unsaved changes');
		$('fundus-mm-ask-text').textContent = q.text || tr('MiniMark has changes that are not saved yet. If you close it now, they are lost.');
		$('fundus-mm-discard').textContent = q.go || tr('Close without saving');
		$('fundus-mm-keep').textContent = q.keep || tr('Keep editing');
		mmState.after = fn;
		el.mmAsk.showModal();
	}




	function mmLoad(url, name, id, path) {
		mmState.id = id || 0;
		mmState.load = (mmState.load || 0) + 1;   // each document shown: its own "ready" (1.2.3.20)
		// the file shown, for the share menu (from the list; a moved file keeps its new place)
		if (!mmState.hit || mmState.hit.fileId !== id) {
			mmState.hit = { fileId: id, name: String(path || '').split('/').pop(), path };
		} else if (path) {
			mmState.hit = Object.assign({}, mmState.hit, { path, name: String(path).split('/').pop() });
		}
		$('fundus-mm-gone').hidden = true;
		el.mmFrame.textContent = '';
		// The frame goes in with its address already set (a frame that gets it only after it is on the
		// page adds a step to the browser's history in Safari). A MiniMark version being fetched just
		// now is waited for first – else the old one would show this file (js/collect.js).
		const root = document.getElementById('fundus');
		// a loading bar until MiniMark has read the file (it reports the progress)
		if (mmState.bar) {
			mmState.bar.done();
		}
		mmState.bar = window.FundusMiniMark ? window.FundusMiniMark.bar(el.mmFrame, { load: tr('Loading'), build: tr('Building'), finish: tr('Finishing'), cancel: tr('Cancel'), onCancel: closeMiniMark }) : null;
		const go = () => {
			if (mmState.url !== url || !el.mm.open) {
				return;
			}
			const f = document.createElement('iframe');
			f.title = 'MiniMark';
			// view=1: MiniMark starts read-only; the pencil in the head switches to editing (as in the app)
			f.src = url + '&view=1';
			if (swipeBack) {
				swipeBack.frame(f);   // the swipe back works inside MiniMark too
			}
			f.addEventListener('load', () => {
				try {
					shareMenu().printKeys(f.contentWindow, () => (el.mm.open ? mmState.hit : null));   // Cmd+P inside MiniMark
				} catch (e) {
					// not reachable
				}
				if (window.FundusMiniMark && window.FundusMiniMark.escBack) {
					// Esc inside MiniMark while reading: back to the list (as Esc outside it, 1.0.4.81)
					window.FundusMiniMark.escBack(f, {
						editing: () => $('fundus-mm-edit').classList.contains('fx-editing'),
						findOpen: () => $('fundus-mm-find').classList.contains('fx-active'),
						close: () => {
							if (el.mm.open) {
								closeMiniMark();
							}
						},
					});
				}
			});
			el.mmFrame.appendChild(f);
			f.focus();
		};
		const wait = window.FundusMiniMark && root && root.dataset.minimark && window.FundusMiniMark.ready(root.dataset.minimark);
		// usually at once – after the spinner has been drawn once (FundusMiniMark.painted, 1.0.4.70)
		const drawn = () => (window.FundusMiniMark && window.FundusMiniMark.painted ? window.FundusMiniMark.painted() : Promise.resolve());
		(wait || Promise.resolve()).then(drawn).then(go);
		mmState.url = url;
		setTimeout(() => mmWhere(id, path, url), 0);   // still there? (the dialog is open by then)
		mmEditUi(null);   // until MiniMark reports whether it can switch (older versions: never)
		pinLoad(id);
		el.mmTitle.textContent = name;
		// the whole name and path as a tip: on hover, and on a click / tap on the (shortened) title
		el.mmTitle.parentNode.dataset.tip = name + (path ? '\n' + path : '');
		// under the title: the file's whole path with its name (like the app's viewer)
		el.mmSub.hidden = String(path || '') === '';
		fitPath(el.mmSub, path);
		if (props) {
			props.show(id ? { fileId: id, name: String(path || '').split('/').pop() || 'x.md' } : null);
		}
	}

	function openMiniMark(url, name, id, path) {
		if (mmState.leaving) {
			// still sliding out: close it at once, then open anew
			const fin = mmState.leaving;
			mmState.leaving = null;
			swipeBack.cancel();
			fin();
		}
		if (el.mm.open && mmState.url === url) {
			return;
		}
		if (el.mm.open) {
			mmConfirm(() => mmLoad(url, name, id, path));
			return;
		}
		mmLoad(url, name, id, path);
		el.mm.showModal();
		if (swipeBack) {
			swipeBack.active(true);
			swipeBack.enter();   // slides in from the right
		}
	}

	/**
	 * Alongside opening (no wait): is the file still where the list says? Moved meanwhile (the index had
	 * not caught up): load it from its new place. Gone: close, say so, and the list drops it (as in the app).
	 */
	async function mmWhere(id, path, url) {
		if (!id) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + id);
		} catch (e) {
			return;
		}
		if (!el.mm.open || mmState.id !== id || mmState.url !== url || mmDirty()) {
			return;
		}
		if (r.exists === false) {
			mmCloseNow();
			notice(tr('The file was not found.'));
			search(false, true);
			return;
		}
		if (typeof r.path === 'string' && r.path !== '' && r.path !== path) {
			const mm = minimarkHref({ name: r.name || '', path: r.path });
			if (mm) {
				mmLoad(mm, el.mmTitle.textContent, id, r.path);
			}
			search(false, true);
		}
	}

	/*
	 * MiniMark read / edit switch in the head, as in the app's viewer: MiniMark starts read-only
	 * (view=1) and reports {ready, edit}; the button sends {edit: true|false}. Going back to reading
	 * saves first (MiniMark does that); if saving fails it stays in editing and shows the error.
	 */
	function mmEditUi(edit) {
		const b = $('fundus-mm-edit');
		clearTimeout(mmEditUi.wait);
		clearInterval(mmEditUi.dirtyTimer);
		// while editing: an orange dot at the tick as long as there are unsaved changes
		b.classList.toggle('fx-dirty', edit === true && mmDirty());
		if (edit === true) {
			mmEditUi.dirtyTimer = setInterval(() => b.classList.toggle('fx-dirty', mmDirty()), 500);
		}
		b.hidden = edit === null;
		b.disabled = false;
		if (edit === null) {
			mmEditToggle.pending = 0;
			clearTimeout(mmEditToggle.wait);
		}
		b.classList.toggle('fx-editing', edit === true);
		mmFindUi(edit === null ? null : undefined);   // the magnifier comes and goes with the switch
		const label = tr(edit ? 'Done' : 'Edit');
		b.setAttribute('aria-label', label);
		b.title = label;
	}

	/** Magnifier: MiniMark's find bar open / closed (as in the app); gold while open. */
	function mmFindUi(open) {
		const b = $('fundus-mm-find');
		b.hidden = open === null;
		if (open !== undefined) {
			b.classList.toggle('fx-active', open === true);
			b.setAttribute('aria-pressed', open === true ? 'true' : 'false');
		}
	}

	function mmFindToggle() {
		const f = mmFrame();
		if (!f || !f.contentWindow) {
			return;
		}
		const find = !$('fundus-mm-find').classList.contains('fx-active');
		const text = find ? String(el.q.value || '').trim() : '';   // with its quotes: MiniMark searches by the same rules (1.4.0.7)
		// searched with Fundus: MiniMark puts its words into the empty field and searches (MiniMark 1.4.0.5)
		f.contentWindow.postMessage({ mmFundus: find && text ? { find, text } : { find } }, location.origin);
		if (find) {
			f.focus();
		}
	}

	function mmEditToggle() {
		const f = mmFrame();
		const b = $('fundus-mm-edit');
		if (!f || !f.contentWindow || b.hidden) {
			return;
		}
		// switched at once (1.1.1.51), every tap sent to MiniMark in order; its answer to the last
		// one decides (it may refuse or still be saving); no answer within 20 s: back as it was
		const edit = !b.classList.contains('fx-editing');
		mmEditToggle.pending = (mmEditToggle.pending || 0) + 1;
		b.classList.toggle('fx-editing', edit);
		const label = tr(edit ? 'Done' : 'Edit');
		b.setAttribute('aria-label', label);
		b.title = label;
		clearTimeout(mmEditToggle.wait);
		mmEditToggle.wait = setTimeout(() => {
			mmEditToggle.pending = 0;
			if (!b.hidden) {
				mmEditUi(mmEditToggle.sure === true);
			}
		}, 20000);
		f.contentWindow.postMessage({ mmFundus: { edit } }, location.origin);
	}
	/** MiniMark's answer: shown only when it answers the last tap (earlier answers are on the way). */
	function mmEditReported(edit) {
		mmEditToggle.sure = edit;
		if (mmEditToggle.pending > 0 && --mmEditToggle.pending > 0) {
			return;
		}
		clearTimeout(mmEditToggle.wait);
		mmEditUi(edit);
	}


	function mmCloseNow(atOnce) {
		shareMenuClose(true);
		mmEditUi(null);
		if (props) {
			props.show(null);
		}
		mmState.url = '';
		mmState.id = 0;
		// slides out to the right first (1.0.4.43), then closes
		const finish = () => {
			el.mm.close();
			if (swipeBack) {
				swipeBack.active(false);
			}
			el.mmFrame.textContent = '';   // ends MiniMark in the frame
		};
		if (swipeBack && el.mm.open && !atOnce) {
			mmState.leaving = finish;
			swipeBack.leave(() => {
				if (mmState.leaving === finish) {
					mmState.leaving = null;
					finish();
				}
			});
		} else {
			finish();
		}
	}

	/**
	 * Something changed on the server: if it was the file open in MiniMark being deleted
	 * (elsewhere), MiniMark closes and says so; with unsaved changes it stays open with a notice
	 * (saving creates the file anew). Same rules as in the app.
	 */
	async function mmCheckGone() {
		const id = mmState.id;
		if (!el.mm.open || !id || mmState.gone === id) {
			return;
		}
		let r;
		try {
			r = await api('/api/exists?id=' + id);
		} catch (e) {
			return;
		}
		if (r.exists !== false || mmState.id !== id || !el.mm.open) {
			return;
		}
		if (mmDirty()) {
			mmState.gone = id;   // saving makes a new file (new id): do not close it later for this
			const g = $('fundus-mm-gone');
			g.textContent = tr('This file was deleted. Saving creates it anew.');
			g.hidden = false;
			return;
		}
		const name = el.mmTitle.textContent;
		mmCloseNow();
		notice(tr('“{name}” was deleted.', { name }));
	}

	/** A short message at the bottom of the page (a few seconds). */
	function notice(text) {
		const t = $('fundus-toast');
		// an open dialog (MiniMark, collect, …) lies above the page: the message goes into the top one
		const dlgs = document.querySelectorAll('#fundus dialog[open]');
		const host = dlgs.length ? dlgs[dlgs.length - 1] : document.getElementById('fundus');
		if (host && t.parentNode !== host) {
			host.appendChild(t);
		}
		t.textContent = text;
		t.hidden = false;
		clearTimeout(notice.timer);
		notice.timer = setTimeout(() => {
			t.hidden = true;
		}, 4000);
	}

	function closeMiniMark() {
		mmConfirm(mmCloseNow);
	}

	/** MiniMark link for Markdown files: index.html#nc=<WebDAV path of this file>. */
	function minimarkHref(h) {
		const root = document.getElementById('fundus');
		const mm = root && root.dataset.minimark;
		const dav = root && root.dataset.dav;
		if (!mm || !dav || !(/\.(md|markdown|mdown)$/i.test(h.name) || h.type === 'code')) {   // program files: with syntax colours
			return null;
		}
		const path = h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
		// embed=1: MiniMark shows only this file and does not restore earlier tabs (see app.js).
		return mm + '#nc=' + encodeURIComponent(dav + '/' + path) + '&embed=1';
	}

	// -------------------------------------------------------------- collect

	function openCollect(preset) {
		if (!collect) {
			return;
		}
		// MiniMark has to close first (the dialog would sit below it); unsaved changes: ask.
		mmConfirm(() => {
			if (el.mm.open) {
				mmCloseNow(true);   // at once: the collect dialog must not open below it
			}
			collect.open(preset);
		});
	}

	/** A file to show from the collect dialog or a MiniMark link: Markdown in MiniMark, others in Nextcloud. */
	function showFile(h) {
		const mm = minimarkHref(h);
		if (mm) {
			mmState.hit = h;
			openMiniMark(mm, h.title || h.name, h.fileId, h.path);
		} else if (h.type === 'folder') {
			window.open(window.OC.generateUrl('/apps/files/') + '?dir=' + encodeURIComponent(h.path), '_blank', 'noopener');
		} else {
			window.open(window.OC.generateUrl('/f/' + h.fileId), '_blank', 'noopener');
		}
	}

	/** MiniMark asks to open a linked file (WebDAV address of this user). */
	async function openLinked(dav) {
		const root = document.getElementById('fundus');
		const base = (root && root.dataset.dav) + '/';
		if (typeof dav === 'string' && dav.startsWith(location.origin + '/')) {
			dav = dav.slice(location.origin.length);   // full address → path on this server
		}
		if (typeof dav !== 'string' || !dav.startsWith(base)) {
			return;
		}
		try {
			const path = '/' + dav.slice(base.length).split('/').map(decodeURIComponent).join('/');
			const h = await api('/api/fileinfo?path=' + encodeURIComponent(path));
			const mm = minimarkHref(h);
			if (mm) {
				mmConfirm(() => mmLoad(mm, h.title || h.name, h.fileId, h.path));
			} else {
				showFile(h);
			}
		} catch (e) {
			notice(tr('The file was not found.'));   // as in the app
		}
	}

	/**
	 * Marks the searched words (and longer forms of them) without using innerHTML – the rules shared
	 * with the app (js/collect.js). extra: this hit's own forms of the searched words ("heißt").
	 */
	function highlightInto(node, text, extra) {
		window.FundusMarks.into(node, text, state.words.concat(extra || []));
	}



	/** Date and time of last change, e.g. "28.10.2019, 14:32" (browser language). */
	function formatDate(ts) {
		if (!ts) {
			return '';
		}
		return new Date(ts * 1000).toLocaleString(undefined, {
			year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
		});
	}

	function formatSize(b) {
		if (!b) {
			return '';
		}
		const units = ['B', 'KB', 'MB', 'GB'];
		let i = 0;
		let v = b;
		while (v >= 1024 && i < units.length - 1) {
			v /= 1024;
			i++;
		}
		return new Intl.NumberFormat(undefined, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v) + ' ' + units[i];
	}

	// ---------------------------------------------------------------- status

	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	const fmtN = (n) => new Intl.NumberFormat().format(n || 0);

	function showStatus(s) {
		el.status.textContent = [
			tr('Index: {n} files', { n: fmtN(s.docs) }),
			tr('waiting: {n}', { n: fmtN(s.queue) }),
			tr('content follows: {n}', { n: fmtN(s.queueContent) }),
			// album covers from the internet, when switched on (1.1.1.17; before "PDF text" since 1.1.1.18)
			s.coversAll ? tr('album cover search: {done} of {total} albums', { done: fmtN(s.coversAll.done), total: fmtN(s.coversAll.total) }) : '',
			tr('PDF text: {v}', { v: s.pdf ? tr('on') : tr('missing') }),
			tr('word forms: {v}', { v: s.stemmer === 'snowball' ? (s.stemmerEn ? tr('German + English') : tr('on')) : tr('simple') }),
		].filter(Boolean).join(' · ');
		// the server running short of storage (1.2.0.2): the line the server wrote, as in the app
		const sp = $('fundus-space');
		if (sp) {
			sp.hidden = !s.space;
			sp.textContent = s.space ? s.space.text : '';
			sp.classList.toggle('fundus-space-critical', !!s.space && s.space.level === 'critical');
		}
		window.FundusFilingOffer($('fundus-offer'), s, {
			tr,
			open: () => {
				location.href = OC.generateUrl('/settings/user/fundus') + '#fundus-propose';
			},
			off: () => postJson('/api/binders/offer', {}),
			again: () => loadStatus(),
		});
		privacyShow(s.privacy);   // the lock beside the filter (1.2.7.86)
		showVersions();
	}

	async function loadStatus() {
		try {
			const s = await api('/api/status');
			window.FundusStills.look(s.stills || null);   // stills just made into the list (1.2.7.104)
			showStatus(s);
			return s;
		} catch (e) {
			el.status.textContent = '';
			showVersions();
			return null;
		}
	}

	// ------------------------------------------------------------- progress
	// Files are read in the background only (cron, or "occ fundus:index"); the page shows how
	// far it is.

	const work = { running: false, totalN: 0, totalC: 0, doneN: 0, doneC: 0 };

	/**
	 * @param {boolean} [busy] spinner on/off; default: on while reading runs
	 */
	function progress(text, pct, sub, busy) {
		liveFiles.stop();
		liveContent.stop();
		liveWords.stop();
		liveCovers.stop();
		setFoldable(false);
		el.prog.hidden = false;
		el.progSingle.hidden = false;
		el.progRows.hidden = true;
		el.progText.parentNode.hidden = false;
		el.progEta.textContent = '';
		el.progSpin.hidden = !(busy === undefined ? work.running : busy);
		el.progText.textContent = text;
		el.progSub.textContent = sub || '';
		// pct null: total not known yet – the bar runs to and fro instead of showing a share.
		el.prog.classList.toggle('fundus-progress-open', pct === null);
		el.progBar.style.width = pct === null ? '' : Math.max(0, Math.min(100, pct)) + '%';
		el.prog.classList.toggle('fundus-progress-error', false);
	}

	function progressError(text) {
		progress(text, 100, '', false);
		el.prog.classList.add('fundus-progress-error');
	}

	function setRescanBusy(on, label) {
		el.rescan.disabled = on;
		el.rescan.textContent = on ? label : tr('Re-read files');
	}

	/**
	 * Progress against fixed yardsticks from the server (same numbers after a reload):
	 * "Recording files" = files known to Fundus of all files in the user's Nextcloud,
	 * "Indexing contents" = files with readable content done of those known.
	 */
	function showPhase(s) {
		const p = s.progress;
		if (!p) {
			return;
		}
		el.prog.hidden = false;
		el.progSpin.hidden = !s.busy;
		el.progText.textContent = s.busy ? tr('Reading in the background …') : tr('Waiting for the next background run …');
		// The bars show the activity; the head line (spinner + text) only for background reading.
		el.progText.parentNode.hidden = el.progText.textContent === '';
		el.progSingle.hidden = true;
		el.progRows.hidden = false;
		el.prog.classList.remove('fundus-progress-error');
		// only a few files waiting (settled, just saved or changed): names and contents count as done –
		// the word lists are what is open (as in the app). Those few files had no pace, so the time left
		// was never shown (1.1.0.54).
		const settled = s.queue === 0 || s.settled;
		// Names queue empty: every file there is has been recorded (the rest are exclusions).
		const filesDone = settled || (s.queueNames || 0) === 0 ? p.filesTotal : Math.min(p.filesKnown, p.filesTotal);
		const cDone = settled ? p.contentTotal : p.contentDone;
		const w = s.words || null;
		// clean-up and making of the word lists count differently: a fresh pace when one follows the other (1.2.6.29)
		const mode = w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : '';
		if (work.tidy !== mode) {
			work.tidy = mode;
			work.samples = [];
		}
		const left = eta(filesDone, p.filesTotal, cDone, p.contentTotal, w ? w.done : 0, w ? w.total : 0);
		el.progEta.textContent = left;
		// Folded view: the job that is still open, with percent and time left (like the app).
		const namesOpen = filesDone < p.filesTotal;
		const contentOpen = cDone < p.contentTotal;
		const cv = s.covers || null;
		const oc = s.ocr || null;   // PDFs waiting for text recognition (1.1.1.73)
		const ml = s.mail || null;  // mails being indexed (1.1.1.120)
		const fb = s.filingCalc || null;   // the filing being worked out (1.2.7.45)
		const sv = s.stills || null;   // stills of videos being made (1.2.7.83, Jo)
		const pv = s.previews || null;   // occ fundus:previews at work (1.3.1.5, Jo)
		progShort.kind = namesOpen ? 'f' : (contentOpen ? 'c' : (w ? (w.opt ? 'z' : w.tidy ? 't' : w.cls ? 'k' : 'w') : (fb ? 'b' : (cv ? 'v' : (oc ? 'o' : (ml ? 'm' : (sv ? 's' : (pv ? 'r' : 'c'))))))));
		progShort.left = ['v', 'o', 'm', 'b', 's', 'r'].includes(progShort.kind) ? '' : left;
		// further jobs running at the same time: named in the folded line (1.2.6.32, Jo)
		const others = [namesOpen, contentOpen, w, fb, cv, oc, ml, sv, pv].filter(Boolean).length - 1;
		$('fundus-short-label').textContent = tr({ f: 'Recording files', c: 'Indexing contents', w: 'Making word lists', t: 'Tidying word lists', z: 'Reorganizing the database', k: 'Recognizing document types', b: 'Working out the filing', v: 'Album cover search', o: 'Text recognition', m: ml && ml.att ? 'Reading mail attachments' : 'E-mail', s: 'Video previews', r: pv && pv.repair ? 'Repairing previews' : 'Checking previews' }[progShort.kind])
			+ (others > 0 ? ' · ' + (others === 1 ? tr('1 more') : tr('{n} more', { n: String(others) })) : '');
		el.progSub.textContent = s.current ? tr('File: {file}', { file: s.current }) : '';
		liveFiles.set(filesDone, p.filesTotal);
		liveContent.set(cDone, p.contentTotal);
		// opened view: only the jobs that are running – finished ones (✓) are left out (1.2.6.32, Jo)
		$('fundus-prow-files').hidden = !namesOpen;
		$('fundus-prow-content').hidden = !contentOpen;
		el.rowWords.hidden = !w;
		// a clean-up of the word lists has its own label in the same row (1.2.6.29)
		$('fundus-prow-words-label').textContent = tr(w && w.opt ? 'Reorganizing the database' : w && w.tidy ? 'Tidying word lists' : w && w.cls ? 'Recognizing document types' : 'Making word lists');
		reorgNote(w, progShort.kind === 'm' && ml && ml.att ? 'a' : progShort.kind === 'r' && !pv.repair ? 'p' : progShort.kind);
		if (w) {
			liveWords.set(w.done, w.total);
		} else {
			liveWords.stop();
		}
		$('fundus-prow-filing').hidden = !fb;
		if (fb) {
			setRow($('fundus-bar-filing'), $('fundus-num-filing'), fb.done, fb.total);
			shortRow('b', fb.done, fb.total);
		}
		$('fundus-prow-covers').hidden = !cv;
		if (cv) {
			liveCovers.set(cv.done, cv.total);
		} else {
			liveCovers.stop();
		}
		$('fundus-prow-mail').hidden = !ml;
		if (ml) {
			$('fundus-prow-mail-label').textContent = tr(ml.att ? 'Reading mail attachments' : 'E-mail');   // 1.2.6.46
			setRow($('fundus-bar-mail'), $('fundus-num-mail'), ml.done, ml.total);
			shortRow('m', ml.done, ml.total);
		}
		$('fundus-prow-ocr').hidden = !oc;
		if (oc) {
			setRow($('fundus-bar-ocr'), $('fundus-num-ocr'), oc.done, oc.total);
			shortRow('o', oc.done, oc.total);
			if (oc.hour > 0) {
				// the pace (1.1.1.92, Jo: not to be seen that and how fast it goes on)
				$('fundus-num-ocr').textContent = tr('{n} per hour', { n: fmtN(oc.hour) }) + ' · ' + $('fundus-num-ocr').textContent;
			}
			if (oc.halted) {
				// stopped after an error (1.1.1.80): the admin switches it on again
				$('fundus-num-ocr').textContent = tr('stopped – see the administration settings');
			}
		}
		$('fundus-prow-previews').hidden = !pv;
		if (pv) {
			$('fundus-prow-previews-label').textContent = tr(pv.repair ? 'Repairing previews' : 'Checking previews');
			setRow($('fundus-bar-previews'), $('fundus-num-previews'), pv.done, pv.total);
			shortRow('r', pv.done, pv.total);
		}
		$('fundus-prow-stills').hidden = !sv;
		if (sv) {
			setRow($('fundus-bar-stills'), $('fundus-num-stills'), sv.done, sv.total);
			shortRow('s', sv.done, sv.total);
			if (sv.hour > 0) {
				$('fundus-num-stills').textContent = tr('{n} per hour', { n: fmtN(sv.hour) }) + ' · ' + $('fundus-num-stills').textContent;
			}
		}
		setFoldable(true);
	}

	/*
	 * Reorganized after an update (1.2.6.32, Jo: the users do not know what Fundus does): below the bar
	 * instead of the usual line while it runs, and once as a message – per reorganization and device.
	 */
	/*
	 * The line below the bar names what the running job does (1.2.6.47, Jo: "Reading mail attachments" was explained as
	 * recording names): one line per kind, the files' line for recording and indexing.
	 */
	const SCOPE_NOTES = {
		w: 'Fundus makes word lists from the stored texts, so that “Best match” finds the most fitting hits.',
		t: 'Fundus tidies its word lists – they get smaller, and search keeps working.',
		k: 'Fundus works out what each document is and whom it is from – from the texts it stored, no file is read again.',
		b: 'Fundus works out which documents go into your filing binders and tabs – list and search keep working.',
		s: 'Fundus makes a picture of each video for the lists, newest first.',
		v: 'Fundus looks up album covers for your music online.',
		o: 'Scanned PDFs get a text layer, so that their contents can be found.',
		r: 'Fundus looks through the previews Nextcloud has on record and lets those be made anew whose picture is missing. Your files are not touched.',
		p: 'Fundus looks through the previews Nextcloud has on record, whether their pictures are there. Nothing is changed.',
		m: 'Fundus reads your mails in the background, newest first.',
		a: 'Fundus fetches the PDF attachments of older mails once from the mail server and reads their beginning – so that an invoice sent by mail is recognized as an invoice.',
	};
	function reorgNote(w, kind) {
		if (w && w.opt) {
			// the tables being rewritten (1.2.6.34): the line below the bar, no message – it takes minutes
			$('fundus-progress-scope').textContent = tr('The database is being reorganized in the background. No data is lost, and search keeps working.');
			return;
		}
		const mark = w && w.reorg ? String(w.reorg) : '';
		$('fundus-progress-scope').textContent = tr(mark ? 'After the update, the database is reorganized in the background. No data is lost, and search keeps working.'
			: SCOPE_NOTES[kind] || 'Fundus first records all names, so you find files by their name right away, and then indexes the contents, newest first.');
		if (!mark) {
			return;
		}
		try {
			if (localStorage.getItem('fundus.reorgSeen') === mark) {
				return;
			}
			localStorage.setItem('fundus.reorgSeen', mark);
		} catch (e) {
			return;
		}
		if (window.OC && window.OC.Notification && window.OC.Notification.showTemporary) {
			window.OC.Notification.showTemporary(tr('After the update, the database is reorganized in the background. No data is lost, and search keeps working.'), { timeout: 8 });
		}
	}

	// ------------------------------------------------- fold / unfold progress

	let progOpen = true;
	try {
		progOpen = localStorage.getItem('fundus.progressOpen') !== '0';
	} catch (e) {
		progOpen = true;
	}

	/** Two-row progress can be folded; plain messages (errors, "Preparing …") cannot. */
	function setFoldable(on) {
		el.prog.classList.toggle('fundus-progress-toggle', on);
		el.prog.classList.toggle('fundus-progress-collapsed', on && !progOpen);
		$('fundus-progress-short').hidden = !on || progOpen;
		if (on) {
			el.prog.setAttribute('role', 'button');
			el.prog.setAttribute('tabindex', '0');
			el.prog.setAttribute('aria-expanded', progOpen ? 'true' : 'false');
			el.prog.title = tr('Show or hide details');
		} else {
			['role', 'tabindex', 'aria-expanded', 'title'].forEach((a) => el.prog.removeAttribute(a));
		}
	}

	function toggleProgress() {
		if (!el.prog.classList.contains('fundus-progress-toggle')) {
			return;
		}
		progOpen = !progOpen;
		try {
			localStorage.setItem('fundus.progressOpen', progOpen ? '1' : '0');
		} catch (e) {
			// not remembered
		}
		setFoldable(true);
	}



	// The folded line shows the open job from the same moving count as its row, so both agree.
	const progShort = { kind: '', left: '' };
	function shortRow(kind, d, t) {
		if (progShort.kind !== kind) {
			return;
		}
		const pct = t > 0 ? Math.floor((d * 100) / t) : 100;
		$('fundus-short-val').textContent = pct + ' %' + (progShort.left ? ' · ' + progShort.left : '');
		$('fundus-short-bar').style.width = pct + '%';
	}
	const liveFiles = makeLive((d, t) => {
		setRow(el.barFiles, el.numFiles, d, t);
		shortRow('f', d, t);
	});
	const liveContent = makeLive((d, t) => {
		setRow(el.barContent, el.numContent, d, t);
		shortRow('c', d, t);
	});
	// word lists for "best match" made from the stored texts (1.1.0.50): the third row
	const liveWords = makeLive((d, t) => {
		setRow(el.barWords, el.numWords, d, t);
		shortRow(['t', 'z', 'k'].includes(progShort.kind) ? progShort.kind : 'w', d, t);   // making or tidying the word lists
	});
	// album covers from the internet being looked up (1.1.1.14): the fourth row
	// real numbers only (1.1.1.16): the covers come in bursts, a forecast ran ahead and fell back
	const liveCovers = {
		set: (d, t) => {
			setRow($('fundus-bar-covers'), $('fundus-num-covers'), d, t);
			shortRow('v', d, t);
		},
		stop: () => {},
	};

	function setRow(bar, num, done, total) {
		const pct = total > 0 ? Math.floor((done * 100) / total) : 100;
		bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
		// a step that is finished: a short line with ✓, no bar (1.1.1.103, Jo: full bars said nothing)
		const fin = total > 0 && done >= total;
		const row = bar.closest('.fundus-prow');
		if (row) {
			row.classList.toggle('fundus-prow-done', fin);
		}
		num.textContent = fin ? '✓ ' + fmtN(total) : tr('{done} of {total}', { done: fmtN(done), total: fmtN(total) }) + '   ' + pct + ' %';
	}

	/**
	 * Rough time left from the pace of the last minutes. While names are still recorded only half
	 * of each run goes to contents, so contents speed up about twofold afterwards.
	 */
	function eta(fDone, fTotal, cDone, cTotal, wDone = 0, wTotal = 0) {
		const now = Date.now();
		work.samples = (work.samples || []).filter((x) => now - x.t < 600000);
		work.samples.push({ t: now, f: fDone, c: cDone, w: wDone });
		const first = work.samples[0];
		const secs = (now - first.t) / 1000;
		const remF = Math.max(0, fTotal - fDone);
		const remC = Math.max(0, cTotal - cDone);
		const remW = Math.max(0, wTotal - wDone);
		if (remF === 0 && remC === 0 && remW === 0) {
			return '';
		}
		if (secs < 120) {
			return tr('Time left is being estimated …');
		}
		// word lists are made alongside (a share of each run): the longer of the two
		const rateW = (wDone - (first.w || 0)) / secs;
		const tW = remW > 0 ? (rateW > 0 ? remW / rateW : -1) : 0;
		if (remF === 0 && remC === 0) {
			return tW > 0 ? fmtDuration(tW) : '';
		}
		const tFC = etaFiles(first, secs, fDone, fTotal, cDone, cTotal, remF, remC);
		if (tFC < 0 || tW < 0) {
			return '';
		}
		return fmtDuration(Math.max(tFC, tW));
	}

	/** Seconds left for names and contents (-1: no pace yet). */
	function etaFiles(first, secs, fDone, fTotal, cDone, cTotal, remF, remC) {
		const rateF = (fDone - first.f) / secs;
		const rateC = (cDone - first.c) / secs;
		let t = 0;
		if (remF > 0) {
			if (rateF <= 0) {
				return -1;
			}
			t = remF / rateF;
		}
		// Contents still to come with the files not recorded yet (same share as so far).
		const share = fDone > 0 ? cTotal / fDone : 0;
		const remCAll = remC + remF * share;
		const after = remF > 0 ? rateC * 2 : rateC;
		if (remCAll > 0) {
			if (after <= 0) {
				return -1;
			}
			t += Math.max(0, remCAll - rateC * t) / after;
		}
		return t;
	}

	function fmtDuration(sec) {
		const m = sec / 60;
		if (m < 5) {
			return tr('A few minutes left');
		}
		if (m < 90) {
			return tr('About {n} minutes left', { n: String(Math.round(m / 5) * 5) });
		}
		const h = m / 60;
		if (h < 48) {
			return tr('About {n} hours left', { n: String(Math.round(h)) });
		}
		return tr('About {n} days left', { n: String(Math.round(h / 24)) });
	}

	/**
	 * Shows the progress of the background indexing (cron or "occ fundus:index") while files wait.
	 * The page itself no longer reads files: before 1.0.0.70 it did, in 12-second requests one
	 * after the other, and while it was open no other indexer could work.
	 *
	 * @param {string} [note] shown first and kept in front of the final message (e.g. after saving exclusions)
	 */
	async function watch(note) {
		if (work.running) {
			return;
		}
		Object.assign(work, { running: true, samples: [] });
		if (note) {
			progress(note, 0, '', false);
			await sleep(4000);
		}
		let s = null;
		let lastRefresh = Date.now();
		try {
			for (;;) {
				s = await loadStatus();
				// none or only a few files waiting (just saved or changed), no word lists being made: done
				if (s && !s.fresh && (s.queue === 0 || s.settled) && !s.words && !s.covers && !s.ocr && !s.mail && !s.filingCalc && !s.stills && !s.previews) {
					break;
				}
				if (s && s.fresh) {   // nothing read yet, nothing to measure (1.2.7.107)
					progress(tr('Just installed: Fundus reads your files for the first time with the next background run, usually within a few minutes.'), 0, '', false);
				} else if (s) {
					showPhase(s);
					// New results while the index grows (only when nothing is being searched).
					if (Date.now() - lastRefresh > 60000 && (state.total === 0 || el.q.value.trim() === '')) {
						lastRefresh = Date.now();
						search(false);
					}
				}
				await sleep(15000);
			}
			progress((note ? note + ' ' : '') + tr('Done: {n} files in the index, {c} of them with content.', { n: fmtN(s ? s.docs : 0), c: fmtN(s ? s.docsComplete : 0) }), 100, '', false);
			setTimeout(() => {
				if (!work.running) {
					el.prog.hidden = true;
				}
			}, 8000);
			search(false);
		} finally {
			work.running = false;
		}
	}

	async function rescan() {
		if (work.running) {
			return;
		}
		setRescanBusy(true, tr('Queuing …'));
		progress(tr('Queuing your files …'), 0, '', true);
		try {
			const r = await api('/api/rescan', { method: 'POST' });
			progress(tr('{n} files queued.', { n: fmtN(r.queued) }), 0, '', true);
		} catch (e) {
			setRescanBusy(false);
			progressError(tr('Could not queue files: {err}', { err: e.message }));
			return;
		}
		setRescanBusy(false);
		watch();
	}

	// ---------------------------------------------------------- folder field

	/*
	 * A period relative to now ("Last 24 h", "Today" … 1.1.8.29), as the app has it: it comes with a saved
	 * filter, stays relative and is worked out at each search to the second (js/collect.js). Shown as a
	 * note with × above the dates; a date typed takes its place.
	 */
	function spanNow() {
		const sp = el.span ? el.span.value : '';
		if (window.FundusSpan && window.FundusSpan.relative(sp)) {
			return window.FundusSpan.range(sp);
		}
		return { from: el.from.value, to: el.to.value };
	}
	function spanUi() {
		if (!el.spanNote) {
			return;
		}
		const sp = el.span.value;
		const on = !!(window.FundusSpan && window.FundusSpan.relative(sp));
		el.spanNote.hidden = !on;
		el.spanText.textContent = on ? window.FundusSpan.label(sp, tr) : '';
		if (on) {
			el.from.value = '';
			el.to.value = '';
		}
	}

	/** Every × (folder, tag, from, to) shows only when its field has content. */
	function clearUi() {
		document.querySelectorAll('#fundus .fundus-clearbtn[data-for]').forEach((b) => {   // the private area's × goes its own way
			const f = document.getElementById(b.dataset.for);
			b.hidden = !f || f.value.trim() === '';
		});
		spanUi();
		renderType();
		filterBadge();
	}

	// ------------------------------------------------ filters folded on phones

	/** Number of active filters (type, folder, tag, from, to) on the "Filter" button. */
	function filterBadge() {
		const n = typeValues().length + hiddenKinds().length + (afield() ? 1 : 0) + (favMode() ? 1 : 0) + ['folder', 'tag', 'from', 'to'].filter((k) => el[k] && el[k].value.trim() !== '').length
			+ (el.span && el.span.value ? 1 : 0) + (privacy.open ? 1 : 0);   // the private area unlocked (1.2.7.86)
		el.filterCount.textContent = String(n);
		el.filterCount.hidden = n === 0;
	}

	function setFiltersOpen(open) {
		el.filters.classList.toggle('open', open);
		el.filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		try {
			localStorage.setItem('fundus.filtersOpen', open ? '1' : '0');
		} catch (e) {
			// private mode etc.: just not remembered
		}
	}

	/**
	 * The menu behind the ☰ button (as the app's account menu): manage "Fundus+", exclusions,
	 * re-read my files, the Fundus app. A choice closes it, as do a click elsewhere and Esc.
	 */
	function setupMenu() {
		const btn = $('fundus-menu-btn');
		const menu = $('fundus-menu');
		if (!btn || !menu) {
			return;
		}
		const items = () => [...menu.querySelectorAll('.fundus-menuitem')].filter((x) => !x.hidden);
		const setOpen = (on, focusFirst) => {
			menu.hidden = !on;
			btn.setAttribute('aria-expanded', on ? 'true' : 'false');
			if (on && focusFirst) {
				const first = items().find((x) => !x.disabled);
				if (first) {
					first.focus();
				}
			}
		};
		btn.addEventListener('click', () => setOpen(menu.hidden, false));
		btn.addEventListener('keydown', (e) => {
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				setOpen(true, true);
			}
		});
		menu.addEventListener('click', (e) => {
			if (e.target.closest('.fundus-menuitem')) {
				setOpen(false, false);   // the item does its own thing
			}
		});
		menu.addEventListener('keydown', (e) => {
			const list = items();
			const i = list.indexOf(document.activeElement);
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				const n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
				if (n) {
					n.focus();
				}
			}
		});
		document.addEventListener('pointerdown', (e) => {
			if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) {
				setOpen(false, false);
			}
		});
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape' && !menu.hidden) {
				e.preventDefault();
				setOpen(false, false);
				btn.focus();
			}
		});
	}

	/** Nextcloud's own folder picker (the same dialog as in Files). */
	function pickFolder() {
		const d = window.OC && window.OC.dialogs;
		if (!d || typeof d.filepicker !== 'function') {
			return;
		}
		const start = el.folder.value.trim() || '/';
		d.filepicker(tr('Choose folder …'), (path) => {
			const p = Array.isArray(path) ? path[0] : path;
			if (typeof p !== 'string' || p === '') {
				return;
			}
			el.folder.value = p === '/' ? '' : '/' + p.replace(/^\/+|\/+$/g, '');
			clearUi();
			search(false);
		}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, start, { allowDirectoryChooser: true });
	}

	// ------------------------------------------------------------ exclusions

	let exclDefaults = '';

	/** Dialog at work: spinner with text; list and buttons rest (only × and Cancel stay usable). */
	function exclBusy(on, text) {
		el.exclSpin.hidden = !on;
		el.exclMsg.textContent = text || '';
		el.exclText.readOnly = on;
		el.exclSave.disabled = on;
		el.exclDefaults.disabled = on;
	}


	/*
	 * The private area (1.2.7.86, Jo), as in the app: a filter with a lock once a PIN is set – shut: private files are
	 * left out (the server does not send them); a tap asks for the PIN, then it is gold with the lock open and its ×
	 * locks again. Locked by the server after some minutes without use: the status tells, the list follows.
	 */
	const privacy = { on: false, open: false };

	function privacyShow(p) {
		const field = $('fundus-priv-field');
		if (!field) {
			return;
		}
		const was = privacy.open;
		privacy.on = !!(p && p.on);
		privacy.open = privacy.on && !!(p && p.open);
		field.hidden = !privacy.on;
		const b = $('fundus-priv-btn');
		b.classList.toggle('fx-open', privacy.open);
		$('fundus-priv-label').textContent = tr(privacy.open ? 'unlocked' : 'locked');
		b.title = tr(privacy.open ? 'Private area unlocked – tap to lock' : 'Private area locked – tap to unlock with your password');
		$('fundus-priv-x').hidden = !privacy.open;
		filterBadge();
		if (was && !privacy.open) {
			search(false, true);
		}
	}

	function privacyWhy(msg) {
		const m = String(msg || '');
		const [why, n] = (m.includes(' – ') ? m.split(' – ').pop() : m).split(':');
		const secs = parseInt(n, 10) || 0;
		const wait = secs > 90 ? tr('{n} minutes', { n: String(Math.ceil(secs / 60)) }) : tr('{n} seconds', { n: String(secs) });
		if (why === 'wait') {
			return tr('Too many wrong passwords – please wait {time}.', { time: wait });
		}
		if (why === 'pin') {
			return secs > 0 ? tr('Wrong password. Too many wrong ones – please wait {time}.', { time: wait }) : tr('Wrong password.');
		}
		return tr('That did not work ({error}).', { error: m });
	}

	const privacyPost = (path, data) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) });

	async function privacyLock() {
		try {
			privacyShow(await privacyPost('/api/private/lock'));
		} catch (e) {
			// stays as it is; the next status tells
		}
	}

	async function privacyUnlock() {
		const a = await window.FundusAsk({
			title: tr('Private area'),
			input: { value: '', placeholder: tr('Password'), label: tr('Password') },
			password: true,
			ok: tr('Unlock'),
			cancel: tr('Cancel'),
			verify: async (pin) => {
				if (!pin) {
					return tr('Please enter your password.');
				}
				try {
					privacyShow(await privacyPost('/api/private/unlock', { pin }));
					return '';
				} catch (e) {
					return privacyWhy(e.message);
				}
			},
		});
		if (a.ok) {
			search(false, true);
		}
	}

	/** A private file's card (unlocked): a small lock before its title. */
	function privacyMark(title, h) {
		if (!h.priv) {
			return;
		}
		const m = document.createElement('span');
		m.className = 'fundus-privmark';
		m.title = tr('Private');
		m.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
		title.prepend(m);
	}
	async function openExclusions() {
		el.exclText.value = '';
		el.excl.showModal();
		exclBusy(true, tr('Loading the list …'));
		try {
			const r = await api('/api/excludes');
			exclDefaults = r.defaults || '';
			el.exclText.value = r.text || '';
			exclBusy(false);
			el.exclText.focus();
		} catch (e) {
			exclBusy(false, tr('Could not load the list: {err}', { err: e.message }));
		}
	}

	const postJson = (path, data) => api(path, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(data),
	});

	/** Save, then tidy up page by page (5 000 entries each) with a running count. */
	async function saveExclusions() {
		exclBusy(true, tr('Saving …'));
		try {
			const r = await postJson('/api/excludes', { text: el.exclText.value });
			let checked = 0;
			let removed = 0;
			let after = 0;
			for (;;) {
				exclBusy(true, tr('Tidying up: {checked} of {total} entries checked, {removed} removed …',
					{ checked: fmtN(checked), total: fmtN(r.total), removed: fmtN(removed) }));
				const step = await postJson('/api/excludes/cleanup', { after });
				checked += step.checked;
				removed += step.removed;
				after = step.last;
				if (step.done) {
					break;
				}
			}
			if (r.relaxed) {
				// A pattern was dropped: files it kept out may come in now.
				exclBusy(true, tr('Queuing files that are no longer excluded …'));
				await api('/api/rescan', { method: 'POST' });
			}
			exclBusy(false);
			el.excl.close();
			search(false);
			watch(tr('Exclusions saved: {checked} entries checked, {n} removed.', { checked: fmtN(checked), n: fmtN(removed) }));
		} catch (e) {
			exclBusy(false, tr('Could not save: {err}', { err: e.message }));
		}
	}

	// ------------------------------------------------------------ url state

	const KEYS = ['q', 'type', 'folder', 'tag', 'from', 'to', 'span', 'sort', 'afield', 'fav', 'album', 'albumname'];

	function saveToUrl(p) {
		const qs = new URLSearchParams();
		KEYS.forEach((k) => {
			if (p[k] && !(k === 'sort' && p[k] === 'date')) {   // newest first is the default (1.1.2.7)
				qs.set(k, p[k]);
			}
		});
		const s = qs.toString();
		history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
		try {
			localStorage.setItem(FILTER_KEY, s);   // search and filters come back next time
		} catch (e) {
			// private mode: not remembered
		}
	}

	const FILTER_KEY = 'fundus.desktop.filters';

	/** From the address (a shared link) or else the last search of this browser. */
	function loadFromUrl() {
		let saved = '';
		try {
			saved = localStorage.getItem(FILTER_KEY) || '';
		} catch (e) {
			saved = '';
		}
		const qs = new URLSearchParams(location.hash.length > 1 ? location.hash.replace(/^#/, '') : saved);
		KEYS.forEach((k) => {
			if (qs.has(k) && el[k]) {
				el[k].value = k === 'sort' && qs.get(k) === 'smart' ? 'date' : qs.get(k);   // removed again (1.1.2.9)
			}
		});
		setType(typeValues(), hiddenKinds());   // "image"/"video" from before 1.1.0.18 → "media"; "Not read" only with mails

	}

	// ------------------------------------------------------------------ init

	/**
	 * Install as app (PWA): keep only Fundus' own manifest and home screen icon on this page.
	 * Nextcloud adds its site-wide ones too; browsers would take the first and install
	 * "Nextcloud" instead of Fundus.
	 */
	function useOwnAppManifest() {
		['link[rel="manifest"]', 'link[rel="apple-touch-icon"]', 'link[rel="apple-touch-icon-precomposed"]'].forEach((sel) => {
			if (!document.querySelector(sel + '[data-fundus]')) {
				return;
			}
			document.querySelectorAll(sel + ':not([data-fundus])').forEach((n) => n.remove());
		});
	}

	/** MiniMark (same origin) speaks the language Fundus speaks – see mmLang() in app.js. */
	function mmLang() {
		const root = document.getElementById('fundus');
		try {
			localStorage.setItem('md-editor.lang', root && root.dataset.lang === 'en' ? 'en' : 'de');
		} catch (e) {
			// MiniMark then follows the device
		}
	}

	/*
	 * Windows close the way they opened (1.1.2.47, Jo: every change soft – one door): they fade out,
	 * sinking a little. close() starts it; until it is over the window counts as closed already (open:
	 * false), so opening it again at once works – it then simply stays. Esc closes at once (the browser
	 * does that itself). The MiniMark window slides in its own way. Less motion wanted: at once.
	 */
	function softClose() {
		const proto = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'open');
		const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
		document.querySelectorAll('dialog.fundus-modal:not(.fundus-mm)').forEach((d) => {
			if (d.fxSoft || !proto || !proto.get) {
				return;
			}
			d.fxSoft = true;
			const close = HTMLDialogElement.prototype.close;
			const showModal = HTMLDialogElement.prototype.showModal;
			const show = HTMLDialogElement.prototype.show;
			let t = 0;
			const now = () => {
				clearTimeout(t);
				t = 0;
				d.classList.remove('fx-closing');
			};
			Object.defineProperty(d, 'open', { configurable: true, get: () => !t && proto.get.call(d) });
			d.close = (v) => {
				if (t || !proto.get.call(d)) {
					return;
				}
				if (still()) {
					close.call(d, v);
					return;
				}
				d.classList.add('fx-closing');
				t = setTimeout(() => {
					now();
					close.call(d, v);
				}, 180);
			};
			d.showModal = () => {
				if (t) {
					now();   // opened again while fading out: it stays
					if (proto.get.call(d)) {
						return;
					}
				}
				showModal.call(d);
			};
			d.show = () => {
				if (t) {
					now();
					close.call(d);   // the collect window turns from modal to not modal (folder picker)
				}
				show.call(d);
			};
		});
	}

	/*
	 * Paging arrows on the Nextcloud page as in the app (1.2.4.16, Jo: one door): the list and MiniMark's
	 * window. ↑/↓ one page, gliding; held: to the very start or end. The list loads on as it goes – held ↓
	 * glides on part by part until the server has no more (a wheel, touch or key stops it).
	 */
	function pagersSetup(labels) {
		// MiniMark's window: the text scrolls inside MiniMark's own page
		const mmPager = window.FundusBoxPager(el.mmFrame, labels, {
			el: () => window.FundusFrameScroller(mmFrame()),
			top: (x) => {
				const many = window.FundusFrameScrolled(mmFrame());
				(many.length ? many : [x]).forEach((y) => window.FundusGlideTop(y));
			},
			corner: () => window.FundusFrameDocCorner(mmFrame()),   // MiniMark's document area (1.2.4.44)
		});
		let mmHooked = null;
		setInterval(() => {
			if (!mmPager || !el.mm.open) {
				return;
			}
			window.FundusFrameBarWatch(mmFrame(), mmPager.update);
			const x = window.FundusFrameScroller(mmFrame());
			if (x && x !== mmHooked) {
				mmHooked = x;
				x.addEventListener('scroll', mmPager.update, { passive: true });
			}
			mmPager.update();
		}, 700);

		// the list: the element that scrolls the Nextcloud page (its content area, else the page itself)
		const root = $('fundus');
		const scroller = () => {
			for (let n = root.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
				if (n.scrollHeight > n.clientHeight + 8 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) {
					return n;
				}
			}
			return null;
		};
		const sc = () => scroller() || document.scrollingElement || document.documentElement;
		const glide = (dy) => window.FundusGlideBy(scroller(), dy);
		const head = () => root.querySelector('.fundus-head');
		const more = () => state.offset < state.total && !state.failed;
		const pageSize = () => {
			const h = head();
			return Math.max(120, window.innerHeight - (h ? h.getBoundingClientRect().bottom : 0) - 60);
		};
		const wait = (ms) => new Promise((r) => setTimeout(r, ms));
		const lpager = window.FundusPager({
			parent: root,
			cls: 'fx-totop fundus-listpager',
			labels,
			visible: () => {
				const f = el.results.firstElementChild;
				const s = sc();
				return !!f && el.results.offsetParent !== null && (s.scrollHeight > s.clientHeight + 8 || more());
			},
			canUp: () => sc().scrollTop > 2,
			canDown: () => { const s = sc(); return s.scrollTop + s.clientHeight < s.scrollHeight - 8 || more(); },
			page: (dir) => glide(dir * pageSize()),
			end: async (dir) => {
				if (dir < 0) {
					glide(-sc().scrollTop);
					return;
				}
				let stopped = false;
				const stop = () => {
					stopped = true;
				};
				['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, stop, { passive: true, capture: true, once: true }));
				for (let round = 0; round < 400 && !stopped; round++) {
					const s = sc();
					const before = s.scrollHeight;
					glide(s.scrollHeight - s.clientHeight - s.scrollTop);
					await wait(480);
					if (!more()) {
						break;
					}
					// the list loads its next part by itself near the end (FundusList)
					for (let t = 0; t < 40 && !stopped && sc().scrollHeight === before && more(); t++) {
						await wait(100);
					}
					if (sc().scrollHeight === before) {
						break;
					}
				}
				['wheel', 'touchstart', 'keydown'].forEach((ev) => window.removeEventListener(ev, stop, { capture: true }));
				if (!stopped) {
					const s = sc();
					glide(s.scrollHeight - s.clientHeight - s.scrollTop);
				}
			},
		});
		// over the list's top right corner, below the search bar (which stays on top)
		const place = () => {
			const r = el.results.getBoundingClientRect();
			const h = head();
			const top = Math.max(h ? h.getBoundingClientRect().bottom : 0, r.top) + 12;
			lpager.place(Math.round(r.right - 44) + 'px', Math.round(top));   // flush with the rows' right edge (1.2.4.33)
		};
		let queued = false;
		const update = () => {
			if (queued) {
				return;
			}
			queued = true;
			requestAnimationFrame(() => {
				queued = false;
				lpager.update();
				if (!lpager.up.hidden) {
					place();
				}
			});
		};
		document.addEventListener('scroll', update, { passive: true, capture: true });
		window.addEventListener('resize', update);
		new MutationObserver(update).observe(el.results, { childList: true });
		new MutationObserver(update).observe(root, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
		update();
	}

	/**
	 * The help in a window like MiniMark's (1.2.7.114, Jo): a document to read – with find and share (print,
	 * save, send), without editing. The same text and the same find rules as in the app's viewer.
	 */
	function helpSetup() {
		const dlg = $('fundus-help');
		const open = $('fundus-help-open');
		if (!dlg || !open) {
			return;
		}
		const body = $('fundus-help-body');
		const bar = $('fundus-helpfind');
		const q = $('fundus-helpfind-q');
		const found = { list: [], at: -1, t: 0 };
		const go = (i, smooth) => {
			const n = found.list.length;
			found.at = n ? ((i % n) + n) % n : -1;
			found.list.forEach((m, j) => m.classList.toggle('fa-mark-cur', j === found.at));
			$('fundus-helpfind-n').textContent = q.value.trim().length < 2 ? '' : n ? (found.at + 1) + '/' + n : '0/0';
			['prev', 'next'].forEach((k) => { $('fundus-helpfind-' + k).disabled = n < 2; });
			if (n) {
				const r = found.list[found.at].getBoundingClientRect();
				const b = body.getBoundingClientRect();
				if (r.top < b.top + 40 || r.bottom > b.bottom - 40) {
					window.FundusScroll.to(body, body.scrollTop + r.top - b.top - body.clientHeight / 3, !!smooth);
				}
			}
		};
		const look = () => {
			clearTimeout(found.t);
			// every word on its own, "in quotes" in this order – as in the app's find bar
			const words = (q.value.match(/["„“”«»][^"„“”«»]*["„“”«»]?|\S+/gu) || []).map((w) => w.replace(/["„“”«»]/g, '').trim()).filter((w) => w.replace(/[*?]/g, '').length >= 2);
			found.list = window.FundusMarks.dom(body, words);
			go(0);
		};
		const find = (on) => {
			bar.hidden = !on;
			$('fundus-help-find').classList.toggle('fx-active', on);
			$('fundus-help-find').setAttribute('aria-pressed', on ? 'true' : 'false');
			if (on) {
				q.focus();
				q.select();
			} else {
				q.value = '';
				look();
				body.focus({ preventScroll: true });
			}
		};
		open.addEventListener('click', async () => {
			bar.hidden = true;
			q.value = '';
			found.list = [];
			$('fundus-help-find').classList.remove('fx-active');
			body.textContent = tr('Loading …');
			dlg.showModal();
			const doc = document.createElement('div');
			doc.className = 'fx-help fx-help-doc';
			try {
				await window.FundusHelp.show(doc, (path) => api(path));
				body.replaceChildren(doc);
				body.scrollTop = 0;
				body.focus({ preventScroll: true });   // the arrow and page keys scroll it at once
			} catch (e) {
				body.textContent = tr('The help could not be loaded.');
			}
		});
		$('fundus-help-find').addEventListener('click', () => find(bar.hidden));
		$('fundus-helpfind-x').addEventListener('click', () => find(false));
		$('fundus-helpfind-prev').addEventListener('click', () => go(found.at - 1, true));
		$('fundus-helpfind-next').addEventListener('click', () => go(found.at + 1, true));
		q.addEventListener('input', () => {
			clearTimeout(found.t);
			found.t = setTimeout(look, 300);
		});
		q.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				go(found.at + (e.shiftKey ? -1 : 1), true);
			}
		});
		dlg.addEventListener('keydown', (e) => {
			if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'f') {
				e.preventDefault();
				find(true);
			}
		});
		// Esc: the find bar first, the window with the next one – as in the app
		dlg.addEventListener('cancel', (e) => {
			if (!bar.hidden) {
				e.preventDefault();
				find(false);
			}
		});
		$('fundus-help-share').addEventListener('click', (e) => shareMenuOpen(window.FundusHelp.hit(tr), e.currentTarget));
		dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
	}

	function init() {
		showVersions();   // at once, not only with the first status
		softClose();
		// dialogs to read that scroll a long way – help, mail, licence – have the paging arrows of the app
		// (1.2.4.16; before: one "back to the top" button, 1.2.2.1); dialogs to fill in none (1.2.4.45, Jo)
		const pageLabels = { up: tr('One page up – hold: back to the top'), down: tr('One page down – hold: to the end') };
		document.querySelectorAll('#fundus-help .fm-body, #fundus-mail .fm-body, #fundus-lic .fm-body').forEach((b) => window.FundusBoxPager(b, pageLabels));
		mmLang();
		// Cmd/Ctrl+P while MiniMark shows a file prints the file, not the page (js/share.js)
		if (shareMenu()) {
			shareMenu().printKeys(window, () => (el.mm.open ? mmState.hit : $('fundus-help') && $('fundus-help').open ? window.FundusHelp.hit(tr) : null));
		}
		// Swipe back out of MiniMark: from the left edge (touch), two fingers (trackpad) – as in the app
		if (window.FundusSwipeBack) {
			swipeBack = window.FundusSwipeBack({
				root: document.getElementById('fundus-mm'),
				isOpen: () => document.getElementById('fundus-mm').open && !mmState.leaving,
				back: () => closeMiniMark(),   // asks first with unsaved changes
			});
			document.getElementById('fundus-mm').addEventListener('close', () => swipeBack.active(false));
		}
		useOwnAppManifest();
		el = {
			q: $('fundus-q'),
			type: $('fundus-type'),
			afield: $('fundus-afield'),
			fav: $('fundus-fav'),
			album: $('fundus-album'),
			albumname: $('fundus-albumname'),
			albumBar: $('fundus-albumbar'),
			albumName: $('fundus-album-name'),
			typeBtn: $('fundus-type-btn'),
			typeMenu: $('fundus-type-menu'),
			typeLabel: $('fundus-type-label'),
			folder: $('fundus-folder'),
			tag: $('fundus-tag'),
			from: $('fundus-from'),
			to: $('fundus-to'),
			sort: $('fundus-sort'),
			count: $('fundus-count'),
			results: $('fundus-results'),
			more: $('fundus-more'),
			status: $('fundus-status'),
			rescan: $('fundus-rescan'),
			prog: $('fundus-progress'),
			progText: $('fundus-progress-text'),
			progSingle: $('fundus-progress-single'),
			progRows: $('fundus-progress-rows'),
			progEta: $('fundus-progress-eta'),
			barFiles: $('fundus-bar-files'),
			barContent: $('fundus-bar-content'),
			numFiles: $('fundus-num-files'),
			numContent: $('fundus-num-content'),
			barWords: $('fundus-bar-words'),
			numWords: $('fundus-num-words'),
			rowWords: $('fundus-prow-words'),
			progSub: $('fundus-progress-sub'),
			progSpin: $('fundus-progress-spin'),
			exclSpin: $('fundus-excl-spin'),
			folderPick: $('fundus-folder-pick'),
			excl: $('fundus-excl'),
			filters: $('fundus-filters'),
			filterToggle: $('fundus-filter-toggle'),
			filterCount: $('fundus-filter-count'),
			mm: $('fundus-mm'),
			mmFrame: $('fundus-mm-frame'),
			mmGone: $('fundus-mm-gone'),
			mmTitle: $('fundus-mm-title'),
			mmSub: $('fundus-mm-sub'),
			mmAsk: $('fundus-mm-ask'),
			exclOpen: $('fundus-excl-open'),
			exclText: $('fundus-excl-text'),
			exclMsg: $('fundus-excl-msg'),
			exclSave: $('fundus-excl-save'),
			exclDefaults: $('fundus-excl-defaults'),
			progBar: $('fundus-progress-bar'),
			reset: $('fundus-reset'),
		};
		if (!el.q) {
			return;
		}
		// the period relative to now: a field of its own (kept with the filters), its note above "From"
		el.span = document.createElement('input');
		el.span.type = 'hidden';
		el.spanNote = document.createElement('span');
		el.spanNote.className = 'fundus-spannote';
		el.spanNote.hidden = true;
		el.spanText = document.createElement('span');
		const spanX = document.createElement('button');
		spanX.type = 'button';
		spanX.className = 'fundus-iconbtn fundus-clearbtn-span';
		spanX.textContent = '×';
		spanX.setAttribute('aria-label', tr('Remove filter'));
		spanX.addEventListener('click', () => {
			el.span.value = '';
			spanUi();
			filterBadge();
			search(false);
		});
		el.spanNote.append(el.spanText, spanX);
		const fromLabel = el.from.closest('label');
		if (fromLabel) {
			fromLabel.parentNode.insertBefore(el.spanNote, fromLabel);
		}
		sortTypeOptions();
		initType();
		// an opened album: its button and the browser's Back return to the albums (1.1.0.73)
		$('fundus-album-back').addEventListener('click', () => {
			if (history.state && history.state.fundusAlbum) {
				history.back();   // the step opening it goes too
			} else {
				leaveAlbum();     // opened before a reload
			}
		});
		window.addEventListener('popstate', () => leaveAlbum());
		loadFromUrl();
		clearUi();
		// a single "?": the table of search inputs instead of a search (1.1.1.100)
		const syntax = window.FundusSyntax ? window.FundusSyntax.attach(el.q, el.q.closest('.fundus-searchrow'), tr, 'fundus-syntax') : null;
		el.q.addEventListener('input', () => {
			if (!(syntax && syntax.isOpen())) {
				scheduleSearch();
			}
		});
		['folder', 'tag'].forEach((k) => el[k].addEventListener('input', scheduleSearch));
		['from', 'to'].forEach((k) => el[k].addEventListener('change', () => {
			el.span.value = '';   // a date typed: the dates count, no longer a period relative to now
			spanUi();
			search(false);
		}));
		el.sort.addEventListener('change', () => search(false));
		// Earlier search terms below the field (js/history.js); picking one keeps the filters.
		if (window.FundusHistory) {
			hist = window.FundusHistory({
				input: el.q,
				mount: el.q.closest('.fundus-qbox'),
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data)),
				pick: () => {
					clearUi();
					clearTimeout(timer);
					search(false);
				},
				hasHits: () => state.total > 0,
				tr,
				keepFocus: true,   // 1.2.6.14: picking a term leaves the cursor here, as before
				cacheKey: 'fundus.desktop.history',
			});
		}
		el.q.addEventListener('keydown', (e) => {
			if (hist && hist.key(e)) {
				e.preventDefault();
				return;
			}
			if (e.key === 'Enter' && syntax && syntax.isOpen()) {
				return;   // the table of search inputs stays, no search for "?"
			}
			if (e.key === 'Enter') {
				clearTimeout(timer);
				search(false);
				if (hist) {
					hist.remember(el.q.value);
					hist.close();
				}
			} else if (e.key === 'Escape') {
				el.q.value = '';
				search(false);
			}
		});
		// The list loads on by itself near its end; far rows are emptied in long lists (js/collect.js)
		listCtl = window.FundusList(el.results, el.more.parentNode, el.more, {
			more: () => state.offset < state.total,
			load: () => search(true),
			failed: () => !!state.failed,
			loadingText: tr('Loading …'),
			retryText: tr('Try again'),
			onBack: (li) => {
				const a = li.querySelector('.fundus-hit-link');
				if (a) {
					a.classList.toggle('fundus-last', li.dataset.path === lastOpened);
				}
			},
		});
		pagersSetup(pageLabels);
		$('fundus-mm-pin').innerHTML = window.FundusFav.icons(16);   // the star shared with the app
		// the favourites store (1.1.1.56), as in the app
		window.FundusFav.init({
			post: postJson,
			error: () => notice(tr('The favorite could not be saved.')),
			saved: () => {
				if (typeValues().includes('pinned')) {
					search(false, true);   // "Favorites" first: the list follows once all is saved
				}
			},
		});
		$('fundus-mm-pin').addEventListener('click', pinToggle);
		// Properties of a Markdown file (js/props.js), same as in the app's viewer.
		if (window.FundusProps && $('fundus-mm-props')) {
			props = window.FundusProps({
				uid: (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '',
				button: $('fundus-mm-props'),
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data))
					.catch((e) => {
						throw new Error(String(e.message).replace(/^HTTP \d+ – /, ''));
					}),
				tr,
				host: () => $('fundus') || document.body,   // the page's styles hold inside #fundus
				doneClass: 'primary',
				yesClass: 'primary',
				// the filing binders: the personal settings (1.2.7.1)
				openBinders: () => {
					location.href = OC.generateUrl('/settings/user/fundus') + '#fundus-binders';
				},
				dirty: mmDirty,
				reload: () => {
					const f = mmFrame();
					if (f && mmState.url) {
						try {
							f.contentWindow.location.reload();   // MiniMark reads the file anew
						} catch (e) {
							f.src = mmState.url;
						}
					}
				},
			});
			// the label on a card opens the same dialog (1.2.6.55)
			window.FundusPropsOpen = (h) => props.open(h);
		}
		// Collect dialog (js/collect.js), same as in the app.
		const cDlg = $('fundus-collect');
		if (window.FundusCollect && cDlg) {
			// which account the clip goes into, as in the app (1.2.3.15): server and login name in bold
			{
				const who = $('fundus-collect-who');
				const uid = (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '';
				if (who && uid && window.t) {
					window.t('fundus', 'Signed in to {server} as {name}', { server: '\u0001s\u0001', name: '\u0001n\u0001' }).split('\u0001').forEach((part) => {
						if (part === 's' || part === 'n') {
							const b = document.createElement('strong');
							b.textContent = part === 's' ? location.hostname : uid;
							who.appendChild(b);
						} else if (part !== '') {
							who.appendChild(document.createTextNode(part));
						}
					});
				}
			}
			const root = document.getElementById('fundus');
			collect = window.FundusCollect({
				uid: (window.OC && OC.getCurrentUser && OC.getCurrentUser() && OC.getCurrentUser().uid) || '',
				minimark: root.dataset.minimark || '',   // notes are written in MiniMark
				body: $('fundus-collect-body'),
				searchFor: (q) => {   // "Ordner einordnen" → "Show them" (1.2.7.58)
					el.q.value = q;
					search(false);
				},
				// the button in the folder field (1.1.2.41): Nextcloud's folder picker, starting in its folder
				pickFolder: (start) => new Promise((resolve) => {
					const d = window.OC && window.OC.dialogs;
					if (!d || typeof d.filepicker !== 'function') {
						resolve(null);
						return;
					}
					// a modal dialog lies over everything, Nextcloud's picker too: the collect dialog stays
					// open, but not modal, while the picker is up
					if (cDlg.open && cDlg.matches(':modal')) {
						cDlg.close();
						cDlg.show();
					}
					d.filepicker(tr('Choose folder …'), (path) => {
						const p = Array.isArray(path) ? path[0] : path;
						resolve(typeof p === 'string' && p !== '' ? (p === '/' ? '/' : '/' + p.replace(/^\/+|\/+$/g, '')) : null);
					}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, start || '/', { allowDirectoryChooser: true });
				}),
				save: $('fundus-collect-save'),
				cancel: $('fundus-collect-cancel'),
				show: (on) => {
					if (on && !cDlg.open) {
						cDlg.showModal();
					} else if (!on && cDlg.open) {
						cDlg.close();
					}
				},
				// the server's message without "HTTP 422 – " in front
				request: (method, path, data) => (method === 'GET' ? api(path) : postJson(path, data))
					.catch((e) => {
						throw new Error(String(e.message).replace(/^HTTP \d+ – /, ''));
					}),
				dav: root.dataset.dav,
				token: () => Promise.resolve(token()),
				imageUrl: (u) => url('/api/collect/image?url=' + encodeURIComponent(u)),
				tr,
				openFile: showFile,
				// The list is built anew (same search) – the new clip shows at once.
				saved: (r) => afterCollect(r),
			});
			// a file, link or text dragged onto the page opens the fitting collect dialog (1.1.2.15, Jo)
			if (window.FundusDropIn) {
				window.FundusDropIn(tr('Drop here to collect in Fundus'), (d) => mmConfirm(() => {
					if (el.mm.open) {
						mmCloseNow(true);
					}
					collect.drop(d);
				}));
			}
			// Collected in another Fundus window (e.g. the bookmarklet's): this list too
			// The list follows every change (same as in the app): the server's time of the last
			// change is asked every 10 seconds while the tab is visible and on return; when it moved,
			// the list is built anew – not while more pages are loaded below or a dialog is open.
			const changes = { t: null, pending: false, last: 0 };
			// Fewer requests while nothing happens (1.1.1.41, as in the app): once a minute, and on any
			// click or key if the last check is older than 10 s. To return to the old pace: QUIET_POLL = false.
			const QUIET_POLL = true;
			const checkChanged = async () => {
				if (document.visibilityState !== 'visible') {
					return;
				}
				changes.last = Date.now();
				try {
					const r = await api('/api/changed');
					if (changes.t !== null && r.t !== changes.t) {
						changes.pending = true;
						mmCheckGone();
					}
					changes.t = r.t;
				} catch (e) {
					return;
				}
				// not while clips are being deleted (or just were): the list would be rebuilt under the mouse
				const deleting = delQ.busy || delQ.list.length || Date.now() - delQ.last < 3000;
				if (changes.pending && !deleting && state.offset <= state.limit && !document.querySelector('#fundus dialog[open]')) {
					changes.pending = false;
					search(false, true);
				}
			};
			setInterval(checkChanged, QUIET_POLL ? 60000 : 10000);
			if (QUIET_POLL) {
				const busy = () => {
					if (Date.now() - changes.last > 10000) {
						checkChanged();
					}
				};
				document.addEventListener('pointerdown', busy, { capture: true, passive: true });
				document.addEventListener('keydown', busy, { capture: true, passive: true });
			}
			el.mmGone.addEventListener('click', () => {
				el.mmGone.hidden = true;   // click: away
			});
			document.addEventListener('visibilitychange', checkChanged);
			// A new package may bring a new MiniMark: once per Fundus version taken at once (js/collect.js)
			if (window.FundusMiniMark && root.dataset.minimark) {
				window.FundusMiniMark.sync(root.dataset.minimark, VERSION);
			}
			checkChanged();
			if (window.FundusCollected) {
				window.FundusCollected(() => search(false));
			}
			// the tag list ready (and kept in the browser) before a tag field is reached
			setTimeout(() => window.FundusTags && window.FundusTags.get(), 1500);
			// "+" in the filing: "Ordner einordnen" with the place one stands at (1.2.7.58, Jo); elsewhere the kind used last
			$('fundus-collect-btn').addEventListener('click', () => {
				const at = abl() && abl().filingTarget();
				openCollect(at ? { kind: 'file', keepKind: false, target: at.id } : undefined);
			});
			$('fundus-collect-x').addEventListener('click', () => collect.close());
			// Swipe the dialog down to close it, as in the app (js/swipe.js)
			if (window.FundusSheetSwipe) {
				window.FundusSheetSwipe(cDlg, () => collect.close(), collect.canClose);
			}
			// Esc: first the question or the folder list, then the dialog – a note with text asks first
			cDlg.addEventListener('cancel', (e) => {
				e.preventDefault();
				if (!collect.escape()) {
					collect.close();
				}
			});
		} else if ($('fundus-collect-btn')) {
			$('fundus-collect-btn').hidden = true;
		}
		window.addEventListener('message', (e) => {
			const f = mmFrame();
			if (e.origin !== location.origin || !f || e.source !== f.contentWindow || !e.data || !e.data.mmFundus) {
				return;
			}
			if (typeof e.data.mmFundus.open === 'string') {
				openLinked(e.data.mmFundus.open);
			}
			const p = e.data.mmFundus.progress;
			if (p && mmState.bar) {
				mmState.bar.progress(p.loaded, p.total);   // reading the file: the ring fills
			}
			const bd = e.data.mmFundus.build;
			if (bd && mmState.bar && mmState.bar.build) {
				mmState.bar.build(bd.done, bd.total);   // MiniMark builds a big document
			}
			if (e.data.mmFundus.finish && mmState.bar && mmState.bar.finish) {
				mmState.bar.finish();   // MiniMark's last steps after building
			}
			if (e.data.mmFundus.ready || typeof e.data.mmFundus.edit === 'boolean') {
				// the document is shown (1.2.3.20): an export waiting for it goes now – asked right after
				// opening, MiniMark gave an empty page (an empty printout or PDF)
				mmState.readyLoad = mmState.load;
				(mmState.readyWait || []).splice(0).forEach((go) => go());
			}
			if ((e.data.mmFundus.ready || typeof e.data.mmFundus.edit === 'boolean') && mmState.bar) {
				mmState.bar.done();
				mmState.bar = null;
			}
			if (e.data.mmFundus.ready && el.mm.open && window.FundusMiniMark && window.FundusMiniMark.focusDoc) {
				const f = mmFrame();
				if (f && !(el.q.value.trim() && mmState.hit && window.FundusMiniMark.autoFind(f, el.q.value))) {
					window.FundusMiniMark.focusDoc(f);   // arrow keys scroll the text at once
				}   // opened from a search: MiniMark's find bar open with the search word (as in the app)
			}
			if (typeof e.data.mmFundus.find === 'boolean') {
				mmFindUi(e.data.mmFundus.find);
				if (window.FundusMiniMark && window.FundusMiniMark.findReported) {
					window.FundusMiniMark.findReported(mmFrame(), e.data.mmFundus.find);
				}
			}
			if (typeof e.data.mmFundus.edit === 'boolean') {
				mmEditReported(e.data.mmFundus.edit);
				if (e.data.mmFundus.edit === false) {
					$('fundus-mm-gone').hidden = true;   // saved (the file exists again)
				}
			}
		});
		// × in folder, tag, from and to: empties the field and searches again (one way for all).
		document.querySelectorAll('#fundus .fundus-clearbtn').forEach((b) => {
			const f = document.getElementById(b.dataset.for);
			if (!f) {
				return;
			}
			f.addEventListener('input', clearUi);
			f.addEventListener('change', clearUi);
			b.addEventListener('click', () => {
				f.value = '';
				clearUi();
				search(false);
				f.focus();
			});
		});
		// MiniMark window: × or Esc closes it (asking first if something is not saved); the arrow
		// button moves it to its own browser tab. A click beside it does nothing.
		$('fundus-mm-close').addEventListener('click', closeMiniMark);
		$('fundus-mm-edit').addEventListener('click', mmEditToggle);
		$('fundus-mm-find').addEventListener('click', mmFindToggle);
		el.mmTitle.parentNode.addEventListener('click', (e) => {
			if (window.FundusTip) {
				window.FundusTip.toggle(e.currentTarget);
			}
		});
		// Language (menu): automatic, German or English – kept for the user; the page loads anew in it
		let langCur = document.getElementById('fundus').dataset.langChoice || 'auto';
		const langItems = document.querySelectorAll('#fundus .fundus-langitem[data-lang]');
		const langUi = () => langItems.forEach((x) => x.setAttribute('aria-checked', x.dataset.lang === langCur ? 'true' : 'false'));
		langUi();
		langItems.forEach((b) => {
			b.addEventListener('click', () => {
				if (b.dataset.lang === langCur) {
					return;
				}
				// the page loads anew: asked first (1.1.2.38, as in the app)
				askOpen({
					title: tr('Restart Fundus?'),
					text: tr('Fundus starts anew in the other language. Music stops, and what is not saved yet – changes in MiniMark, a link being collected – is lost.'),
					go: tr('Restart'),
					keep: tr('Cancel'),
				}, () => langChange(b));
			});
		});
		async function langChange(b) {
			const before = langCur;
			langCur = b.dataset.lang;   // shown at once (as the app); back if the server refuses
			langUi();
			try {
				const lang = langCur;
				await window.FundusSend.push(() => postJson('/api/lang', { lang }));   // in order (1.1.1.51)
				location.reload();
			} catch (e) {
				langCur = before;
				langUi();
				notice(tr('No connection to the server.'));
			}
		}
		el.mm.addEventListener('cancel', (e) => {
			e.preventDefault();
			closeMiniMark();
		});
		// Share (dialog head): the same menu as in the list rows – "Open in its own browser tab" is in it
		$('fundus-mm-share').addEventListener('click', (e) => {
			if (mmState.hit) {
				shareMenuOpen(mmState.hit, e.currentTarget);
			}
		});
		el.mmAsk.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
			mmState.after = null;
			el.mmAsk.close();
		}));
		$('fundus-mm-discard').addEventListener('click', () => {
			const fn = mmState.after;
			mmState.after = null;
			el.mmAsk.close();
			if (fn) {
				fn();
			}
		});
		el.exclOpen.addEventListener('click', openExclusions);
		helpSetup();
		const mailDlg = $('fundus-mail');
		if (mailDlg && $('fundus-mail-share')) {
			// share: the mail – or the attachment shown – to send, save or print (1.1.2.14)
			const sb = $('fundus-mail-share');
			sb.innerHTML = SHARE_ICON;
			sb.addEventListener('click', (e) => {
				if (mailView.shown) {
					shareMenuOpen(mailView.shown, e.currentTarget);
				}
			});
		}
		if (mailDlg) {
			mailDlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => mailDlg.close()));
			// "Not read" with "E-mail": the mail read just now leaves that list (1.1.8.24, Jo)
			mailDlg.addEventListener('close', () => {
				const path = mailView.readOut;
				mailView.readOut = '';
				if (!path || !(typeValues().includes('unread') && typeValues().includes('mail'))) {
					return;
				}
				const li = [...document.querySelectorAll('#fundus-results > li')].find((x) => x.dataset.path === path);
				if (li) {
					li.remove();
					state.total = Math.max(0, (state.total || 0) - 1);
					const c = el.count.firstChild;
					if (c && c.nodeType === 3) {
						c.textContent = c.textContent.replace(/\d[\d.,]*/, fmtN(state.total));
					}
				}
			});
			mailDlg.addEventListener('click', (e) => {
				if (e.target === mailDlg) {
					mailDlg.close();   // a click beside the dialog
				}
			});
		}
		const exifDlg = $('fundus-exif');
		if (exifDlg) {
			exifDlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => exifDlg.close()));
			exifDlg.addEventListener('click', (e) => {
				if (e.target === exifDlg) {
					exifDlg.close();   // a click beside the dialog
				}
			});
		}
		// Bookmarklet: how to set it up; the link itself only works on other pages
		const bm = $('fundus-bm');
		if (bm) {
			$('fundus-bm-open').addEventListener('click', () => bm.showModal());
			bm.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => bm.close()));
			srvAddrSetup($('fundus-srvaddr'), bm.querySelector('a[download="Fundus+.shortcut"]'));
			bm.querySelectorAll('.fundus-bmlink:not(.fundus-shortcutlink)').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
		}
		el.exclSave.addEventListener('click', saveExclusions);
		el.exclDefaults.addEventListener('click', () => {
			el.exclText.value = exclDefaults;
			el.exclText.focus();
		});
		// Input dialog: closes with ×, Esc or Cancel – not by a click beside it (edits would be lost).
		el.excl.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => el.excl.close()));
		// licence information (1.1.1.20): the packages used, in a window of their own
		const lic = $('fundus-lic');
		if (lic) {
			$('fundus-lic-open').addEventListener('click', () => lic.showModal());
			lic.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => lic.close()));
			lic.addEventListener('click', (e) => {
				if (e.target === lic) {
					lic.close();   // a click beside the window
				}
			});
		}
		if (window.OC && window.OC.dialogs && typeof window.OC.dialogs.filepicker === 'function') {
			el.folderPick.addEventListener('click', pickFolder);
		} else {
			el.folderPick.hidden = true;
			el.folderPick.parentNode.classList.add('nopick');
		}
		el.rescan.addEventListener('click', rescan);
		// Filters behind the filter button next to the search (remembered); the number shows active ones.
		let open = false;
		try {
			open = localStorage.getItem('fundus.filtersOpen') === '1';
		} catch (e) {
			open = false;
		}
		setFiltersOpen(open);
		el.filterToggle.addEventListener('click', () => setFiltersOpen(!el.filters.classList.contains('open')));
		// the private area (1.2.7.86): the filter with the lock – a tap unlocks (PIN) or locks, its × locks
		$('fundus-priv-btn').addEventListener('click', () => (privacy.open ? privacyLock() : privacyUnlock()));
		$('fundus-priv-x').addEventListener('click', privacyLock);
		setupMenu();
		el.filters.addEventListener('change', filterBadge);
		el.filters.addEventListener('input', filterBadge);
		filterBadge();
		// What "Reset" brings back (1.1.2.75, Jo): the filter saved as default – the same one as in the app –,
		// else newest first without mails and OCR
		let filterDef = null;
		try {
			filterDef = JSON.parse($('fundus').dataset.filterDefault || 'null');
		} catch (e) {
			filterDef = null;
		}
		el.reset.addEventListener('click', () => {
			const d = filterDef || {};
			KEYS.forEach((k) => {
				el[k].value = k === 'sort' ? 'date' : '';   // Reset: newest first (1.1.2.7, Jo)
			});
			el.type.value = d.type !== undefined ? d.type : '-mail,-ocr';   // … without mails (1.1.2.30) and OCR (1.1.2.49)
			el.folder.value = d.folder || '';
			el.sort.value = d.sort || 'date';
			el.afield.value = d.afield || '';
			el.fav.value = d.fav || '';
			clearUi();
			search(false);
			el.q.focus();
		});
		presetSetup();
		const saveDef = $('fundus-save-default');
		if (saveDef) {
			saveDef.addEventListener('click', async () => {
				const v = { type: el.type.value, folder: el.folder.value, sort: el.sort.value, afield: el.afield.value, fav: el.fav.value === 'only' ? 'only' : '' };
				const say = (m) => notice(m);
				try {
					const j = await api('/api/filter/default', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
					filterDef = j && j.default ? j.default : filterDef;
					say(tr('Saved as default – “Reset” brings it back'));
				} catch (e) {
					say(tr('Could not save the default'));
				}
			});
		}
		// ⌘S / Ctrl+S anywhere on the page while MiniMark is open (1.1.2.76, as in the app): saved by MiniMark
		document.addEventListener('keydown', (e) => {
			if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 's') {
				return;
			}
			const fr = el.mm.open ? mmFrame() : null;
			if (!fr) {
				return;
			}
			e.preventDefault();
			fr.contentWindow.postMessage({ mmFundus: { save: true } }, location.origin);
		}, true);
		document.addEventListener('touchstart', () => {}, { passive: true });   // iOS: pressed look of buttons (1.1.2.77)
		el.prog.addEventListener('click', toggleProgress);
		el.prog.addEventListener('keydown', (e) => {
			if ((e.key === 'Enter' || e.key === ' ') && e.target === el.prog) {
				e.preventDefault();
				toggleProgress();
			}
		});
		el.q.focus();
		search(false);
		// Counts the server keeps ready: progress and status line show at once, before asking.
		try {
			const s0 = JSON.parse($('fundus').dataset.status || 'null');
			if (s0) {
				showStatus(s0);
				if (((s0.queue > 0 && !s0.settled) || s0.words || s0.covers || s0.ocr || s0.mail || s0.filingCalc || s0.stills || s0.previews) && s0.progress) {
					showPhase(s0);
				}
			}
		} catch (e) {
			// nothing stored yet: the request below fills it in
		}
		loadStatus().then((s) => {
			// Files waiting, or nothing indexed yet (first start): show how the background gets on.
			if (s && ((s.queue > 0 && !s.settled) || s.docs === 0 || s.words || s.covers || s.ocr || s.mail || s.filingCalc || s.stills || s.previews)) {
				watch();
			} else if (s && !work.running) {
				el.prog.hidden = true;   // the stored counts showed progress, but only a few files wait
			}
		});
		// the filing is worked out when it is first needed (1.2.7.45): a look now and then, the bar comes when it runs
		setInterval(() => {
			if (work.running || document.visibilityState !== 'visible') {
				return;
			}
			loadStatus().then((s) => {
				if (s && (s.filingCalc || s.stills || s.previews) && !work.running) {
					watch();
				}
			}).catch(() => {});
		}, 20000);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
