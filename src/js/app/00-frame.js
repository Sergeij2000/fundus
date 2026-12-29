//@@ app.js – frame of the app: version, translation, shared state
/**
 * Fundus as its own app (PWA): search, filters, MiniMark – without Nextcloud's interface.
 * Uses the same API as the Fundus page in Nextcloud. Plain JS, no build step.
 */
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


	const VERSION = '1.3.6.25';

	const body = document.body;
	const D = body.dataset;
	const L10N = (() => {
		try {
			return JSON.parse(D.l10n || '{}');
		} catch (e) {
			return {};
		}
	})();

	document.addEventListener('DOMContentLoaded', () => {
		if (window.FundusSaid) {
			window.FundusSaid.tr = tr;   // "Saved" in green (1.3.2.4)
		}
	});

	/** Translated text with {placeholders}. */
	function tr(key, vars) {
		let s = L10N[key] || key;
		Object.keys(vars || {}).forEach((k) => {
			s = s.split('{' + k + '}').join(vars[k]);
		});
		return s;
	}

	const $ = (id) => document.getElementById(id);
	const fmtN = (n) => Number(n || 0).toLocaleString();

	const FOLDER_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

	const KINDS = [
		['', 'All'], ['pinned', 'Favorites'], ['folder', 'Folders'], ['names', 'File names'], ['unread', 'Not read'], ['ocr', 'OCR'], ['clip', 'Clip'], ['pdf', 'PDF'], ['office', 'Office'],
		['text', 'Text & Markdown'], ['code', 'Code'], ['media', 'Images & videos'], ['audio', 'Music & audio'],
		['mail', 'E-mail'], ['other', 'Other'],
	];
	// What "Reset" and the Fundus sign set the kinds to: "All" (1.3.4.0, Jo). Before that mails (1.1.2.30) and recognised
	// scans (1.1.2.49) were left out – a scan just recognised was then "not found" after a reset. Whoever wants that
	// again sets it in the filter and taps "Save as default" (filterDef below); a default saved earlier stays as it is.
	const TYPE_RESET = '';
	const SORTS = [
		['score', 'Best match', 'best first'], ['date', 'Newest first', 'newest first'],
		['date_asc', 'Oldest first', 'oldest first'], ['name', 'Name A–Z', 'name A–Z'],
		['name_desc', 'Name Z–A', 'name Z–A'],
		// only with the filter "OCR" on: the PDFs recognised last first (1.1.2.81, Jo – the OCR
		// result keeps nearly the original's date, so "newest first" no longer shows them)
		['ocr', 'Recently recognised', 'recently recognised'],
	];
	const TYPE_LABEL = { folder: 'DIR', album: 'ALB', clip: 'CLIP', pdf: 'PDF', office: 'DOC', text: 'TXT', code: 'CODE', image: 'IMG', video: 'VID', audio: 'AUD', mail: 'MAIL', other: '···' };

	const STORE_KEY = 'fundus.app.filters';
	// album/albumName (1.1.0.73): an album opened like a folder – its key for the server, its name for the chip
	// the order a fresh start and "Reset" choose (1.1.2.7, Jo): newest first – "best match" often ranks badly
	const SORT_DEFAULT = 'date';
	/*
	 * What "Reset" brings back (1.1.2.75, Jo): the filter saved as default with "Save as default" (kinds,
	 * folder, order, artist/album/title list, favourites – kept for the user on the server), else the
	 * built-in start: newest first, all kinds.
	 */
	let filterDef = null;
	try {
		filterDef = JSON.parse(document.body.dataset.filterDefault || 'null');
	} catch (e) {
		filterDef = null;
	}
	// saved filters (1.1.2.82, Jo): filter combinations under a name of the user's own, kept on the server
	let presets = [];
	try {
		presets = JSON.parse(document.body.dataset.filterPresets || '[]') || [];
	} catch (e) {
		presets = [];
	}
	function filterStart() {
		const d = filterDef || {};
		return {
			type: d.type !== undefined ? d.type : TYPE_RESET, folder: d.folder || '', from: '', to: '', span: '',
			sort: d.sort || SORT_DEFAULT, afield: d.afield || '', album: '', albumName: '', fav: d.fav || '',
		};
	}
	const f = { q: '', type: '', folder: '', from: '', to: '', span: '', sort: SORT_DEFAULT, afield: '', album: '', albumName: '', fav: '' };
	// two columns (1.1.2.32, Jo): on, list put aside, list on the right, the list's share of the width
	const split = { on: false, max: false, right: false, frac: 0.4, px: 0, keys: 'list', edge: false };   // px: the list's width (1.1.2.55), 0 = 40 % of the window
	let hist = null;   // search history (js/history.js)
	const mmPosWait = new Map();   // getPos questions to MiniMark waiting for their answer
	let swipeBack = null;   // swipe back out of the viewer (js/swipe.js)
	let listCtl = null;     // the list loading on by itself (js/collect.js FundusList)
	let collect = null;   // collect dialog (js/collect.js)
	let props = null;     // properties panel of a Markdown file in the viewer (js/props.js)
	let fromBrowser = false;   // opened by the bookmarklet (?collect=1)
	let backAfter = '';   // opened by the iPhone shortcut in the article's tab: where to go back to (&back=)
	const st = { hitList: [], base: 0, startAt: 0, offset: 0, limit: 30, total: 0, partOf: 0, end: {}, sig0: 0, holdAt: null, marks: [], counts: null, seq: 0, token: '', retries: 0, retryTimer: null, failed: false };

	// ------------------------------------------------------------ helpers

