//@@ fundus.js – frame, version, presets, API, search, kinds, pins, share menu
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


	const VERSION = '1.3.3.16';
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

