//@@ app.js – player for music and video, favourites, shuffle, volume, lock screen
	/** The video or sound file shown in the viewer (its player), or null – the media keys act only then
	 *  (1.1.0.65: with a photo they do nothing). */
	function viewerVideo() {
		if (!shown('fa-viewer') || (viewer.mode !== 'video' && viewer.mode !== 'audio')) {
			return null;
		}
		return $('fa-viewer-frame').querySelector(viewer.mode);
	}
	/**
	 * Play / pause / step for the shown video – the one way for Space, the keyboard's media keys and
	 * the system's media controls (1.1.0.62). A second toggle within 300 ms is the same press arriving
	 * twice (some systems send a key and a media command for it): ignored.
	 */
	const vidCtl = { at: 0 };
	function vidPlay(want) {
		const v = viewerVideo() || musicBehind();
		if (!v) {
			return false;
		}
		const now = Date.now();
		if (want === undefined) {
			if (now - vidCtl.at < 300) {
				return true;
			}
			want = v.paused || v.ended;
		}
		vidCtl.at = now;
		if (want) {
			const pr = v.play();
			if (pr && pr.catch) {
				pr.catch(() => {});
			}
		} else {
			v.pause();
		}
		return true;
	}
	/** Space or the play/pause media key on a video in the viewer: play / pause (1.1.0.61/62) – also
	 *  when the video itself has the focus (its own reaction is held back, else it would toggle twice). */
	function keyPlay(e) {
		const media = e.key === 'MediaPlayPause' || e.key === 'MediaPlay' || e.key === 'MediaPause' || e.key === 'MediaStop';
		if ((e.key !== ' ' && !media) || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.repeat
			|| !(viewerVideo() || (media && musicBehind())) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)
			|| document.activeElement.isContentEditable || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		return vidPlay(e.key === 'MediaPlay' ? true : (e.key === 'MediaPause' || e.key === 'MediaStop' ? false : undefined));
	}
	/**
	 * The system's media controls (keyboard media keys on the Mac and on Windows, headphones, the
	 * control centre) act on the shown video: play, pause, next / previous = the next / previous photo
	 * or video, as ← →. Registered once; outside the video viewer they do nothing.
	 */
	function mediaSessionSetup() {
		const ms = navigator.mediaSession;
		if (!ms || !ms.setActionHandler) {
			return;
		}
		const set = (a, fn) => {
			try {
				ms.setActionHandler(a, fn);
			} catch (e) {
				// this action is not known here
			}
		};
		set('play', () => vidPlay(true));
		set('pause', () => vidPlay(false));
		set('stop', () => vidPlay(false));
		set('nexttrack', mediaNext);
		set('previoustrack', vidPrev);
		// the lock screen shows ⏮ ⏭ instead of the 10-second jumps only while no jump is offered
		// (1.1.1.74, Jo); the bar there moves the position
		set('seekbackward', null);
		set('seekforward', null);
		set('seekto', (d) => {
			const v = viewerVideo() || musicBehind();
			if (v && d && isFinite(d.seekTime)) {
				v.currentTime = d.seekTime;
			}
		});
	}
	/**
	 * "Previous" of the media keys / controls (1.1.0.63): first back to the start of the video, from
	 * there (within the first second) to the photo or video before – as music players do. ← stays a
	 * plain step back.
	 */
	function vidPrev() {
		const v = viewerVideo();
		if ((!v || document.hidden) && music.el && (musicBehind() || v === music.el)) {
			return musicPrev();   // the music in the background (1.1.0.75)
		}
		if (!v || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		if (v.currentTime > 1) {
			v.currentTime = 0;
		} else if (viewer.mode === 'audio' && repeatMode() === 'shuffle' && !shuf.back.length) {
			v.currentTime = 0;   // shuffle goes back the way it came: nothing before this one
		} else if (PAGED.includes(viewer.mode)) {
			entryGo(-1, { play: viewer.mode === 'audio', music: true });   // music: the title before starts at once (1.1.0.70)
		}
		return true;
	}
	/** ⏭: the next one – while a video or music is shown; music: the next title starts at once (1.1.0.70). */
	function mediaNext() {
		const v = viewerVideo();
		// screen off (lock screen ⏭): the same player goes on, the big player follows when the screen
		// is back (1.1.1.74 – a new player started there may be refused by iOS)
		if ((!v || document.hidden) && music.el && (musicBehind() || v === music.el)) {
			musicStep(1, { play: true, wrap: repeatMode() === 'all' });   // the music in the background (1.1.0.75)
			return true;
		}
		if (!v || !PAGED.includes(viewer.mode) || document.querySelector('.fa-sheet-wrap:not([hidden])')) {
			return false;
		}
		entryGo(1, { play: viewer.mode === 'audio', music: true, wrap: viewer.mode === 'audio' && repeatMode() === 'all' });
		return true;
	}
	/*
	 * Repeat for music (1.1.0.70): off (to the end of the list, then stop), the list (after the last title
	 * the first again), one title (it starts again). Kept in this browser.
	 */
	const REPEAT_KEY = 'fundus.app.repeat';
	const REPEATS = ['off', 'all', 'one', 'shuffle'];
	/*
	 * Favourites only (1.1.1.2, the star in the player): only the list's favourites play – the end of
	 * a title, ⏭ ⏮, swipe, keys, shuffle and the music in the background alike. A list without
	 * favourites plays all (the star is grey then).
	 */
	const FAVONLY_KEY = 'fundus.app.favonly';
	function favOnly() {
		try {
			return localStorage.getItem(FAVONLY_KEY) === '1';
		} catch (e) {
			return false;
		}
	}
	const isFav = (x) => x.fileId > 0 && window.FundusFav.isOn(x.fileId, x.pinned);   // from the store (1.1.1.56)
	const hasFav = (list) => list.some((x) => showMode(x) === 'audio' && isFav(x));
	/** Which titles of this queue may play next. */
	function musicFilter(q) {
		const fav = favOnly() && (!!q.favs || hasFav(q.list));
		return (x) => !!x && showMode(x) === 'audio' && (!fav || isFav(x));
	}
	/*
	 * The music's queue – the one door for what plays next and before (1.3.3.15, Jo): the big player, the music bar,
	 * the media keys, ← →, a swipe, the end of a title, repeat, shuffle and "4 of 12" all ask here. It is the list the
	 * title was opened from, whatever the list beside the player shows by now, and goes on from the title itself: the
	 * last one known is the cursor, the server gives what follows. q.list: the titles known in a row around the one
	 * playing; q.edge: the entries at its ends (also ones that are no music); q.end: nothing more that way; q.base:
	 * the place of the first (null: not known).
	 *
	 * THE RULES OF THE MUSIC – each asked for by Jo, each with a test (tests/ui/music_queue.js):
	 *  1. The music goes on in the list it was started from, also when the list beside or behind it shows something else.
	 *     (Until 1.3.3.14 the big player asked the list on the screen: searched for something else, it fell silent at the
	 *     end of the title – two columns only, one column went on.)
	 *  2. Two columns: ← → in the player turn through the music's list, not through the list beside it (25.12.2026).
	 *  3. Opened from another list, the title playing goes on with that one (1.1.0.88).
	 *  4. Started in the middle of a long list it goes on to the list's end; repeat starts with the list's real first title.
	 *  5. Shuffle draws from the whole list, each title once before a new round; back goes the way it came.
	 *  6. Favourites only: the others are passed, however far away the next favourite is; a list without any plays all.
	 *  7. A list with pictures too, and still shown: ← → go through all of them, the end of a title to the next title.
	 * What comes next is fetched while a title plays (queueAhead): with the screen off, iOS lets the music go on only when
	 * the next title is there at once – never make musicEnded wait for the server when it can be avoided.
	 */
	function queueHere() {
		const all = entryList(true);
		const list = all.filter((x) => showMode(x) === 'audio');
		return {
			lk: JSON.stringify([f.q, f.type, f.folder, f.from, f.to, f.span, f.sort, f.afield, f.album, f.fav]), key: st.shownKey,
			list, edge: { [-1]: all[0], 1: all[all.length - 1] }, end: { ...st.end }, qs: st.lastQs || '', total: st.total, more: st.more,
			pure: list.length === all.length, base: st.partOf ? null : st.base, f: { ...f }, label: album() ? f.albumName : '',
		};
	}
	/** The queue for a title that opens: kept while the player turns on, else the list it was picked from, else the music's own. */
	function queueFor(h) {
		const kept = viewer.queueKeep;
		viewer.queueKeep = null;
		if (kept) {
			return kept;
		}
		if (st.shownKey === lastKey() && imgIndex(entryList(), h) >= 0) {
			return queueHere();
		}
		return music.q && imgIndex(music.q.list, h) >= 0 ? music.q
			: { lk: '', key: '', list: [h], edge: {}, end: { [-1]: true, 1: true }, qs: '', total: 1, more: false, pure: false, base: null, f: null, label: '' };
	}
	/** The title is the queue's place now; one from elsewhere (shuffle): its surroundings are asked for when needed. */
	function queueAt(q, h) {
		if (imgIndex(q.list, h) < 0) {
			Object.assign(q, { list: [h], edge: { [-1]: h, 1: h }, end: { [-1]: !q.qs, 1: !q.qs }, base: null });
		}
	}
	/** An answer of the server as the queue's titles. */
	function queuePart(q, d) {
		const list = d.hits.filter((x) => showMode(x) === 'audio');
		q.pure = q.pure && list.length === d.hits.length;
		return list;
	}
	function queueSet(q, d) {
		Object.assign(q, { list: queuePart(q, d), edge: { [-1]: d.hits[0], 1: d.hits[d.hits.length - 1] },
			end: { [-1]: !d.offset && !d.partOf, 1: !d.rest }, base: d.partOf ? null : d.offset, total: d.partOf ? q.total : d.total });
	}
	/** More of the queue behind (1) or in front of (-1) what is known; one after the other. */
	async function queueMore(q, dir) {
		while (q.run) {
			await q.run.catch(() => {});
		}
		const e = q.edge[dir];
		if (q.end[dir] || !e || !q.qs) {
			q.end[dir] = true;
			return;
		}
		q.run = listAsk(q.qs, { ...cursorOf(dir > 0 ? 'after' : 'before', e), limit: 50 });
		try {
			const d = await q.run;
			if (q.edge[dir] !== e) {
				return;   // the queue went elsewhere meanwhile
			}
			if (d.cursor === false || !d.hits.length) {
				q.end[dir] = true;
				return;
			}
			const add = queuePart(q, d).filter((x) => imgIndex(q.list, x) < 0);
			q.list = dir > 0 ? q.list.concat(add) : add.concat(q.list);
			q.edge[dir] = d.hits[dir > 0 ? d.hits.length - 1 : 0];
			q.end[dir] = dir > 0 ? !d.rest : !d.partOf && !d.offset;
			if (d.partOf) {
				q.base = null;
			} else {
				q.base = dir > 0 ? d.offset + d.hits.length - q.list.length : d.offset;
				q.total = d.total;
			}
		} finally {
			q.run = null;
		}
	}
	/** Favourites only: does the queue hold any, also where it is not known yet? */
	async function queueFavs(q) {
		if (hasFav(q.list)) {
			return true;
		}
		if (q.end[1] && q.end[-1]) {
			return false;
		}
		if (q.favs === undefined) {
			q.favs = (await listAsk(q.qs, { ...queueFavAsk(q), limit: 1 })).total > 0;
		}
		return q.favs;
	}
	/** The queue's question for its favourites alone. */
	function queueFavAsk(q) {
		const type = (new URLSearchParams(q.qs).get('type') || '').split(',').filter(Boolean);
		return { type: type.includes('pinned') ? type.join(',') : type.concat('pinned').join(','), fav: 'only' };
	}
	/** The next (1) or previous (-1) title among those known; null: none there. */
	function queueNear(q, h, dir) {
		if (repeatMode() === 'shuffle') {
			return dir < 0 ? shuf.back[shuf.back.length - 1] || null : (q.rnd && sameHit(q.rnd.of, h) && musicFilter(q)(q.rnd.t) ? q.rnd.t : null);
		}
		if (favOnly() && !hasFav(q.list) && q.favs === undefined && !(q.end[1] && q.end[-1])) {
			return null;   // not known yet whether there are favourites: asked first
		}
		const i = imgIndex(q.list, h);
		const rest = dir > 0 ? q.list.slice(i + 1) : q.list.slice(0, Math.max(0, i)).reverse();
		return rest.find(musicFilter(q)) || null;
	}
	/** The same, asking the server on; wrap: past the end the first (last) one of the whole list. */
	async function queueNext(q, h, dir, wrap) {
		if (repeatMode() === 'shuffle') {
			return queueNear(q, h, dir) || (dir > 0 ? shufflePick(q, h) : null);
		}
		if (favOnly()) {
			await queueFavs(q);
		}
		queueAt(q, h);
		for (let n = 0, cur = h, over = false; n < 60; n++) {
			const t = cur ? queueNear(q, cur, dir) : (dir > 0 ? q.list : q.list.slice().reverse()).find(musicFilter(q));
			if (t) {
				return t;
			}
			if (!q.end[dir]) {
				await queueMore(q, dir);
				continue;
			}
			if (!wrap || over) {
				return null;
			}
			over = true;
			cur = null;
			if (!q.end[-dir]) {
				// repeat: the list's own beginning (end), not that of the part known (1.3.3.15)
				queueSet(q, await listAsk(q.qs, { offset: dir > 0 ? 0 : Math.max(0, q.total - 50), limit: 50 }));
			}
		}
		return null;
	}
	/** Is there anything to turn to that way? */
	function queueLeft(q, h, dir) {
		if (repeatMode() === 'shuffle') {
			return dir > 0 ? q.total > 1 : shuf.back.length > 0;
		}
		return !!queueNear(q, h, dir) || !q.end[dir];
	}
	/** "4 of 12": the title's place in the queue; '' – not known. */
	function queueText(q, h) {
		const i = imgIndex(q.list, h);
		if (i < 0 || q.base === null || (q.list.length < 2 && q.end[1] && q.end[-1])) {
			return '';
		}
		if (q.pure) {
			return tr('{n} of {all}', { n: fmtN(q.base + i + 1), all: fmtN(q.total) + (q.more ? '+' : '') });
		}
		return q.end[-1] ? tr('{n} of {all}', { n: i + 1, all: q.list.length + (q.end[1] ? '' : '+') }) : '';
	}
	/*
	 * Shuffle (1.1.0.77): the titles of the list in a random order, each once, then a new round. ⏮
	 * goes back the way it came. The one way for the viewer and the music in the background.
	 * A long list (1.3.3.15): out of the whole of it, not only of what is loaded – a part from a random place is asked
	 * for. Picked ahead of time (queueAhead), so the next title is there at once, also with the screen off.
	 */
	const shuf = { done: new Set(), back: [] };
	const hitKey = (h) => String(h.fileId || h.path);
	/** The title left for another by shuffle: it was played; ⏮ comes back to it. */
	function shuffleLeave(h, dir) {
		if (dir > 0) {
			shuf.done.add(hitKey(h));
			shuf.back.push(h);
		} else {
			const t = shuf.back.pop();
			if (t) {
				shuf.done.delete(hitKey(t));
			}
		}
	}
	async function shufflePick(q, cur) {
		const any = (l) => (l.length ? l[Math.floor(Math.random() * l.length)] : null);
		const fav = favOnly() && await queueFavs(q);
		const ok = musicFilter(q);
		const left = (l) => l.filter((x) => ok(x) && !shuf.done.has(hitKey(x)) && !sameHit(x, cur));
		const whole = q.end[1] && q.end[-1];
		let total = q.total;
		const part = async (offset) => {
			const d = await listAsk(q.qs, { ...(fav ? queueFavAsk(q) : {}), offset, limit: 30 });
			total = d.total;
			return left(d.hits);
		};
		for (let round = 0; round < 2; round++) {
			let t = whole ? any(left(q.list)) : null;
			if (!whole) {
				if (fav) {
					t = any(await part(0));
				}
				for (let n = 0; n < 5 && !t && total > 0; n++) {
					t = any(await part(Math.floor(Math.random() * Math.max(1, total - 15))));
				}
				for (let o = 0; o < total && !t; o += 30) {
					t = any(await part(o));   // nearly all played: the ones left are looked up
				}
			}
			if (t) {
				return t;
			}
			shuf.done.clear();   // all played: a new round, not starting with the one just heard
		}
		return null;
	}
	/** What comes next is made ready while this one plays: at the edge of what is known the next part, with shuffle the pick. */
	function queueAhead(q, h) {
		if (repeatMode() === 'shuffle') {
			if (!q.rnd || !sameHit(q.rnd.of, h)) {
				q.rnd = null;
				shufflePick(q, h).then((t) => {
					q.rnd = t ? { of: h, t } : null;
				}).catch(() => {});
			}
			return;
		}
		const i = imgIndex(q.list, h);
		[1, -1].forEach((dir) => {
			if (!q.end[dir] && (dir > 0 ? q.list.length - 1 - i : i) < 3) {
				queueMore(q, dir).then(() => {
					if (viewer.queue === q && viewer.mode === 'audio') {
						imgNavFresh();
					}
				}).catch(() => {});
			}
		});
	}
	function repeatMode() {
		try {
			const r = localStorage.getItem(REPEAT_KEY);
			return REPEATS.includes(r) ? r : 'off';
		} catch (e) {
			return 'off';
		}
	}
	function repeatNext() {
		const r = REPEATS[(REPEATS.indexOf(repeatMode()) + 1) % REPEATS.length];
		try {
			localStorage.setItem(REPEAT_KEY, r);
		} catch (e) {
			// not kept
		}
		return r;
	}
	/** A title has played to its end: the same again, the next one, or (at the end, without repeat) stop. */
	function musicEnded(m) {
		// Screen off or another app in front (1.1.1.73, Jo: on the iPhone the music stopped at the end
		// of a title now and then): the next title goes into the same player, as for the music behind
		// the list – a new player started without a tap is refused by iOS there. The viewer follows
		// when the screen is back (musicViewerSync).
		if (document.hidden || $('fa-viewer').hidden || viewer.mode !== 'audio' || viewerVideo() !== m) {
			if (m === music.el) {
				// in the background (1.1.0.75): the same again, the next title of its album, or stop
				if (repeatMode() === 'one') {
					m.currentTime = 0;
					m.play().catch(() => {});
				} else {
					musicStep(1, { play: true, wrap: repeatMode() === 'all', ended: true });
				}
			}
			return;
		}
		const r = repeatMode();
		if (r === 'one') {
			m.currentTime = 0;
			vidPlay(true);
			return;
		}
		entryGo(1, { play: true, music: true, wrap: r === 'all', again: true });
	}
	/*
	 * Music in the background (1.1.0.75): the title playing goes on when the viewer closes and a new
	 * search starts, until another title is started. Its queue is the list it was started from (an
	 * album: its songs in their order). Below the list a bar (Jo's choice "1"): the cover – back to
	 * that list –, title and album, ⏮ play/pause ⏭, a gold line for the position. Media keys, repeat
	 * and the end of a title work on it as in the viewer.
	 */
	const music = { el: null, h: null, q: null };
	function sameHit(a, b) {
		return !!a && !!b && (a.fileId ? a.fileId === b.fileId : a.path === b.path);
	}
	/** The music playing (or paused) while the viewer does not show it – what the media keys and the bar act on. */
	function musicBehind() {
		return music.el && !viewerVideo() ? music.el : null;
	}
	/** The album a music hit belongs to, from its line in the list (for keeping the picture). */
	function albumOf(h) {
		const t = musicTags(h);
		return t.album ? (t.album + '\n' + t.artist).toLowerCase() : '';
	}
	/** The covers of the titles before and after are fetched now, so paging shows them at once. */
	function musicPreload(h) {
		const q = viewer.queue;
		queueAhead(q, h);
		const list = q.list;
		const i = imgIndex(list, h);
		const keep = [];
		const ok = musicFilter(q);
		[1, -1].forEach((dir) => {
			for (let j = i + dir, n = 0; list[j] && n < 2; j += dir) {
				if (ok(list[j])) {
					n++;
					if (list[j].thumb === '@' && list[j].fileId > 0) {
						const im = new Image();
						im.src = coverUrl(list[j], 800);
						keep.push(im);
					}
				}
			}
		});
		musicPreload.keep = keep;   // held, so the browser does not drop them early
	}
	/** Title, artist, album of a music hit from its line in the list (title · artist · album …). */
	function musicTags(h) {
		const p = String(h.snippet || '').split(' · ');
		return { title: p[0] || h.name, artist: p[1] || '', album: p[2] || '', cover: h.thumb === '@' };
	}
	/** A player for this title (one per title shown; the one that plays becomes the music). */
	/*
	 * Volume (1.1.1.9, Jo): the speaker button opens a slider pill above it – bottom is 0, which is
	 * "mute"; the level is kept for every title and the music in the background. iPhone and iPad let no page set the volume (their buttons
	 * do it): there the button only mutes, as before.
	 */
	const VOL_KEY = 'fundus.app.volume';
	const volSettable = (() => {
		try {
			const a = document.createElement('audio');
			a.volume = 0.5;
			return Math.abs(a.volume - 0.5) < 0.01;
		} catch (e) {
			return false;
		}
	})();
	function volLevel() {
		try {
			const v = parseFloat(localStorage.getItem(VOL_KEY) || '');
			return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
		} catch (e) {
			return 1;
		}
	}
	function volApply(m) {
		if (!m || !volSettable) {
			return;
		}
		const v = volLevel();
		m.volume = v;
		m.muted = v === 0;
	}
	function volSet(v) {
		v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
		try {
			localStorage.setItem(VOL_KEY, String(v));
		} catch (e) {
			// for the players of now only
		}
		volApply(music.el);
		const vm = viewerVideo();
		if (vm && vm.tagName === 'AUDIO') {
			volApply(vm);
		}
		if (volPop) {
			volPop.fxDraw();
		}
	}
	let volPop = null;
	let volIdle = 0;
	/** Nothing touched for 5 s: the slider closes by itself (Jo). Not while a finger holds it. */
	function volKeepOpen(holding) {
		clearTimeout(volIdle);
		if (volPop && !holding) {
			volIdle = setTimeout(volClose, 5000);
		}
	}
	function volClose() {
		clearTimeout(volIdle);
		if (volPop) {
			volPop.remove();
			volPop = null;
		}
	}
	function volOpen(b) {
		if (volPop) {
			volClose();
			return;
		}
		const pop = document.createElement('div');
		pop.className = 'fa-vol-pop';
		pop.setAttribute('role', 'slider');
		pop.setAttribute('aria-label', tr('Volume'));
		pop.setAttribute('aria-orientation', 'vertical');
		pop.setAttribute('aria-valuemin', '0');
		pop.setAttribute('aria-valuemax', '100');
		pop.tabIndex = 0;
		const rail = document.createElement('div');
		rail.className = 'fa-vol-rail';
		const fill = document.createElement('div');
		fill.className = 'fa-vol-fill';
		const knob = document.createElement('div');
		knob.className = 'fa-vol-knob';
		rail.append(fill, knob);
		// × at the foot of the pill: straight to 0 – silent, as mute (1.1.1.67, Jo)
		const zero = document.createElement('button');
		zero.type = 'button';
		zero.className = 'fa-vol-zero-btn';
		zero.setAttribute('aria-label', tr('Sound off'));
		zero.title = tr('Sound off');
		zero.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
		zero.addEventListener('pointerdown', (e) => e.stopPropagation());   // not a drag on the slider
		zero.addEventListener('click', (e) => {
			e.stopPropagation();
			volSet(0);
			volKeepOpen();
		});
		pop.append(rail, zero);
		pop.fxDraw = () => {
			const v = volLevel();
			fill.style.height = (v * 100) + '%';
			knob.style.bottom = 'calc(' + (v * 100) + '% - 9px)';
			pop.setAttribute('aria-valuenow', String(Math.round(v * 100)));
			pop.classList.toggle('fa-vol-zero', v === 0);
		};
		const at = (e) => {
			const r = rail.getBoundingClientRect();
			return 1 - (e.clientY - r.top) / r.height;
		};
		let drag = false;
		pop.addEventListener('pointerdown', (e) => {
			e.preventDefault();
			e.stopPropagation();
			drag = true;
			volKeepOpen(true);
			try {
				pop.setPointerCapture(e.pointerId);
			} catch (x) {
				// without capture
			}
			volSet(at(e));
		});
		pop.addEventListener('pointermove', (e) => {
			if (drag) {
				volSet(at(e));
			}
		});
		const up = () => {
			drag = false;
			volKeepOpen();
		};
		pop.addEventListener('pointerup', up);
		pop.addEventListener('pointercancel', up);
		pop.addEventListener('wheel', (e) => {
			e.preventDefault();
			volSet(volLevel() - e.deltaY / 400);
			volKeepOpen();
		}, { passive: false });
		pop.addEventListener('keydown', (e) => {
			const d = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
			if (d) {
				e.preventDefault();
				e.stopPropagation();
				volSet(volLevel() + d);
				volKeepOpen();
			}
		});
		document.body.appendChild(pop);
		volPop = pop;
		volKeepOpen();
		pop.fxDraw();
		const r = b.getBoundingClientRect();
		pop.style.left = (r.left + r.width / 2 - pop.offsetWidth / 2) + 'px';
		pop.style.bottom = (window.innerHeight - r.top + 8) + 'px';
		const off = (e) => {
			if (volPop && !volPop.contains(e.target) && !b.contains(e.target)) {
				volClose();
			}
			if (!volPop) {
				document.removeEventListener('pointerdown', off, true);
			}
		};
		document.addEventListener('pointerdown', off, true);
		pop.focus({ preventScroll: true });
	}

	// The choice of speakers, AirPlay addresses and the AirPlay mark (1.1.1.8–1.1.1.32) are gone (Jo
	// 05.12.2026: the Sonos took over again by themselves). A device chosen then is forgotten.
	try {
		localStorage.removeItem('fundus.app.sink');
	} catch (e) {
		// nothing kept
	}
	function musicElement(h, onFail) {
		const m = document.createElement('audio');
		m.preload = 'metadata';
		m.setAttribute('playsinline', '');
		m.fxHit = h;
		m.addEventListener('error', () => {
			if (viewerVideo() === m) {
				onFail();
			}
		});
		m.addEventListener('play', () => {
			musicAdopt(m);
			mediaSessionNow(m.fxHit);   // its name in the system's media controls
		});
		m.addEventListener('ended', () => musicEnded(m));   // the next title, or the same again (repeat)
		// format and bitrate line in the player (1.1.1.74): known once the length is known
		['loadedmetadata', 'durationchange'].forEach((ev) => m.addEventListener(ev, () => {
			if (m.fxFmt) {
				m.fxFmt();
			}
		}));
		['play', 'pause', 'ended', 'timeupdate', 'durationchange'].forEach((ev) => m.addEventListener(ev, () => {
			if (m === music.el) {
				miniDraw();
			}
		}));
		// never onto AirPlay speakers by itself (1.1.1.33, Jo: the Sonos began to play on their own
		// at the next title) – Fundus plays here only
		m.disableRemotePlayback = true;
		m.setAttribute('x-webkit-airplay', 'deny');
		m.src = davUrl(h);
		volApply(m);    // and its volume (1.1.1.9)
		return m;
	}
	/** A title starts: it is the music now – a new one stops the one before; the list it came from is its queue. */
	function musicAdopt(m) {
		const h = m.fxHit;
		if (music.el === m) {
			music.h = h;
			miniDraw();
			return;
		}
		if (music.el) {
			mediaRelease(music.el);   // not only removed: its file let go (1.1.2.21)
		}
		music.el = m;
		music.h = h;
		musicQueue(viewerVideo() === m && viewer.queue ? viewer.queue : music.q);
		miniDraw();
	}
	/** From now on the music goes on in this queue; another list: shuffle starts afresh. */
	function musicQueue(q) {
		if (musicQueue.lk !== q.lk) {
			shuf.done.clear();
			shuf.back = [];
			musicQueue.lk = q.lk;
		}
		music.q = q;
	}
	/**
	 * A media element let go (1.1.2.21, Jo – the app grew slower while browsing albums with music
	 * playing): stopped and its file dropped, so the browser frees its buffer and decoder at once –
	 * a removed <audio> that still has its address keeps them.
	 */
	function mediaRelease(m) {
		if (!m) {
			return;
		}
		try {
			m.pause();
			m.removeAttribute('src');
			m.load();
		} catch (e) {
			// already gone
		}
		m.remove();
	}
	/** What a viewer page set up for its time only (listeners on the music player, frame loops): undone when it goes. */
	const viewerGone = [];
	function viewerOnGone(fn) {
		viewerGone.push(fn);
	}
	/**
	 * The viewer's page goes (closed, another file): the music playing moves out of it and plays on
	 * (musicRescue); everything else of the page lets go (1.1.2.21): its listeners on the music player,
	 * and the players of titles only looked at.
	 */
	function viewerLeave() {
		// every way out of what is shown comes through here: a page in the viewer (Nextcloud's settings, MiniMark, a mail,
		// Office) hands the keyboard on BEFORE its iframe goes – else cmd+Q is dead in the Mac app (1.3.4.1, FundusFocus)
		window.FundusFocus.leave($('fa-viewer-frame'));
		musicRescue();
		viewerGone.splice(0).forEach((fn) => {
			try {
				fn();
			} catch (e) {
				// one of them failing must not keep the others
			}
		});
		$('fa-viewer-frame').querySelectorAll('audio').forEach((a) => {
			if (a !== music.el) {
				mediaRelease(a);
			}
		});
	}
	/** The viewer's page goes (closed, another file): the music playing moves out of it and plays on. */
	function musicRescue() {
		const m = music.el;
		if (m && !m.paused && $('fa-viewer-frame').contains(m)) {
			let home = $('fa-music-home');
			if (!home) {
				home = document.createElement('div');
				home.id = 'fa-music-home';
				home.hidden = true;
				document.body.appendChild(home);
			}
			home.appendChild(m);   // moved, not removed: it keeps playing
		}
	}
	/** Next / previous title of the music's queue (more of a long list fetched first). */
	async function musicStep(dir, opts = {}) {
		const m = music.el;
		if (!m || musicStep.busy) {
			return false;
		}
		const q = music.q;
		const was = music.h;
		const shuffle = repeatMode() === 'shuffle';
		if (shuffle && dir < 0 && !shuf.back.length) {
			m.currentTime = 0;
			return true;
		}
		let h = queueNear(q, was, dir);   // at once when known: with the screen off iOS lets the music go on only so
		if (!h) {
			musicStep.busy = true;
			try {
				h = await queueNext(q, was, dir, opts.wrap);
			} catch (e) {
				// stays with what is known
			}
			musicStep.busy = false;
			if (music.el !== m || music.h !== was) {
				return false;   // another title was started meanwhile
			}
		}
		if (!h) {
			miniDraw();   // the end of the list: it stops
			return false;
		}
		if (shuffle) {
			shuffleLeave(was, dir);
		}
		queueAt(q, h);
		queueAhead(q, h);
		music.h = h;
		m.fxHit = h;
		m.src = davUrl(h);
		if (opts.play !== false) {
			m.play().catch(() => {});
		}
		mediaSessionNow(h);
		miniDraw();
		markPlaying(h, true);   // the list marks the new title (1.1.1.62, Jo), in view or behind the viewer (1.3.3.5)
		return true;
	}
	/**
	 * Back on the screen: the big player shows the title playing – it may have gone on in the background
	 * (screen off) while the player still showed the one before (1.1.1.73). Same player, no break.
	 */
	function musicViewerSync() {
		if (document.hidden || $('fa-viewer').hidden || viewer.mode !== 'audio' || !music.el || !music.h) {
			return;
		}
		if (viewerVideo() === music.el && sameHit(viewer.hit, music.h)) {
			return;
		}
		if (!music.el.paused || sameHit(music.el.fxHit, music.h)) {
			viewer.queueKeep = music.q;
			openViewer(music.h, 'audio', true);
		}
	}
	document.addEventListener('visibilitychange', musicViewerSync);
	/**
	 * Format and bitrate of a title (1.1.1.74, Jo's "A"): the format from the file name, the bitrate as
	 * the average from size and length (right for constant and variable rates; a large picture in the
	 * file adds a few per cent, so a value close to a usual rate shows that rate). An .m4a far above
	 * any AAC rate is Apple Lossless.
	 */
	const AUDIO_FORMATS = { mp3: 'MP3', m4a: 'AAC', m4b: 'AAC', aac: 'AAC', mp4: 'AAC', flac: 'FLAC', ogg: 'Ogg Vorbis', oga: 'Ogg Vorbis',
		opus: 'Opus', wav: 'WAV', aif: 'AIFF', aiff: 'AIFF', wma: 'WMA', alac: 'ALAC', ape: 'APE', wv: 'WavPack' };
	const USUAL_KBPS = [64, 96, 128, 160, 192, 224, 256, 320];
	function audioFormatText(h, dur) {
		const ext = String(h.name || h.path || '').split('.').pop().toLowerCase();
		let name = AUDIO_FORMATS[ext] || ext.toUpperCase();
		let kbps = 0;
		if (h.size > 0 && dur > 1 && isFinite(dur)) {
			kbps = (h.size * 8) / dur / 1000;
			const near = USUAL_KBPS.find((u) => kbps >= u * 0.97 && kbps <= u * 1.06);
			kbps = near || Math.round(kbps);
			if (name === 'AAC' && kbps >= 500) {
				name = 'ALAC';
			}
		}
		return name + (kbps > 0 ? ' · ' + fmtN(kbps) + ' kbit/s' : '');
	}
	/** ⏮ for the music behind: first to the start of the title, then the title before. */
	function musicPrev() {
		const m = music.el;
		if (m.currentTime > 1) {
			m.currentTime = 0;
		} else {
			musicStep(-1, { play: true, wrap: repeatMode() === 'all' });
		}
		return true;
	}
	/*
	 * Two columns, the big player beside a list browsed elsewhere (1.2.3.9, Jo): a tap on the player
	 * – not on one of its buttons, the bar or the star – brings back the list it plays from, like the
	 * cover in the small player does in one column. The player stays as it is. A swipe (paging to the
	 * next title) is no tap.
	 */
	function playerTapHome(wrap, h) {
		let x0 = 0;
		let y0 = 0;
		let t0 = 0;
		wrap.addEventListener('pointerdown', (e) => {
			x0 = e.clientX;
			y0 = e.clientY;
			t0 = Date.now();
		});
		wrap.addEventListener('click', (e) => {
			if (!t0 || Math.hypot(e.clientX - x0, e.clientY - y0) > 10 || Date.now() - t0 > 600
				|| e.target.closest('button, a, input, select, textarea, [role=button], [role=slider], .fa-player')
				|| !music.h || !sameHit(music.h, h) || !sameHit(viewer.hit, h)) {
				return;
			}
			if (listInView()) {
				musicHome(true);
			} else if (Date.now() - Math.max(navWake.at || 0, headShow.at || 0) > 400) {
				// the list out of sight (one column, or put aside): it comes, at this title (1.3.3.5). A tap on
				// a player whose bar or arrows have faded only brings those back
				musicHome(true).then(listShow);
			}
		});
	}
	/**
	 * The cover in the bar: back to the player of the title playing (Jo 04.12.2026) – over the list it
	 * came from, so ← → page through that album and closing the player shows it; Back returns to the
	 * search before. The title plays on without a break (the viewer takes the same player).
	 */
	async function musicHome(listOnly) {
		if (!music.q || !music.q.f || !music.h) {
			return;
		}
		const key = (x) => JSON.stringify([x.q, x.type, x.folder, x.from, x.to, x.sort, x.afield, x.album, x.fav]);
		// the list left behind marks what plays (its song, or its album) before it is kept for Back –
		// Back then shows that entry (1.1.1.60, Jo)
		markPlaying(music.h);
		sizeLog('music home' + (listOnly === true ? ' (player tap)' : '') + (key(f) !== key(music.q.f) ? ' to ' + (music.q.f.albumName || music.q.f.q || music.q.f.afield || 'list') : ' (list already shown)') + ' stack ' + nav.stack.length);
		/*
		 * THE PLAYER FIRST, its list behind it (1.3.3.24, Jo, video: on the way back into the big player one saw an empty list
		 * of titles and that it was being searched for). The player needs nothing of that list – it has the title and its queue.
		 * Waiting for the server's answer before opening it (until 1.3.3.23) showed that emptiness for as long as the answer took.
		 * Test: tests/ui/music_home.js.
		 */
		const play = () => {
			viewer.queueKeep = music.q;   // the list beside or behind is not there yet: the queue it plays from goes on
			viewer.fadeIn = true;
			openHit((st.shownKey === lastKey() && (st.hitList || []).find((x) => sameHit(x, music.h))) || music.h);
			viewer.fadeIn = false;   // only this opening (it may also not open the viewer)
		};
		if (key(f) !== key(music.q.f)) {
			navPush();
			Object.assign(f, music.q.f);
			$('fa-q').value = f.q || '';
			qClearUi();
			save();
			updateBack();
			if (listOnly !== true) {
				play();
			}
			listLeave('in');
			try {
				await search(false);
			} finally {
				listLeaveEnd();
			}
			markPlayingSoon();   // the list beside or behind the player shows the title playing
		} else if (listOnly === true) {
			markPlayingSoon();   // the player stays as it is
		} else {
			play();
		}
	}
	/** The star in the player: on (gold, filled, dot), off (grey outline), no favourites in the list (faint). */
	function favDraw(b) {
		b = b || document.querySelector('#fa-viewer-frame .fa-player-fav');
		if (!b) {
			return;
		}
		// the list that plays (1.1.2.46, Jo: resetting the filters from the player switched the star off –
		// the list shown changed, the music did not); before the music starts, the list shown
		const q = viewer.queue;
		if (!q) {
			return;
		}
		const all = q.end[1] && q.end[-1];
		if (!hasFav(q.list) && !all && q.favs === undefined) {
			queueFavs(q).then(() => favDraw()).catch(() => {});   // a long list: the server knows (1.3.3.15)
			if (favOnly()) {
				return;
			}
		}
		const any = hasFav(q.list) || (!all && !!q.favs);
		if (!any && favOnly()) {
			// a list without favourites: the star is off (1.1.1.7, Jo) – marking a title as favourite
			// later must not turn "favourites only" on by itself; only the star itself does
			try {
				localStorage.setItem(FAVONLY_KEY, '0');
			} catch (e) {
				// stays as it is
			}
		}
		const on = favOnly() && any;
		b.disabled = !any;
		b.dataset.on = on ? '1' : '0';
		const label = tr(!any ? 'No favourites in this list' : (on ? 'Favourites only: on' : 'Favourites only: off'));
		b.title = label;
		b.dataset.tip = label;
		b.setAttribute('aria-label', label);
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
	}
	/** × in the bar: the music stops and is gone (the bar, the media keys) until a title is played again. */
	function musicClose() {
		const m = music.el;
		music.el = null;
		music.h = null;
		if (m) {
			m.pause();
			m.remove();
		}
		try {
			if (navigator.mediaSession) {
				navigator.mediaSession.metadata = null;
				navigator.mediaSession.playbackState = 'none';
			}
		} catch (e) {
			// no media session here
		}
		miniDraw();
	}
	/** The bar below the list: shown while there is music and the viewer does not show it. */
	function miniDraw() {
		let bar = $('fa-mini');
		// two columns (1.1.2.32): beside the viewer too – unless it shows the player itself
		const on = !!music.el && !!music.h && ($('fa-viewer').hidden || (isSplit() && viewer.mode !== 'audio'));
		document.body.classList.toggle('fa-mini-on', on);
		if (!bar) {
			if (!on) {
				return;
			}
			bar = document.createElement('div');
			bar.id = 'fa-mini';
			bar.className = 'fa-mini';
			const ico = (d) => '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
			bar.innerHTML = '<div class="fa-mini-line"><i></i></div><div class="fa-mini-row">'
				+ '<button type="button" class="fa-mini-cover"><img alt=""><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/></svg></button>'
				+ '<span class="fa-mini-text"><span class="fa-mini-t1"></span><span class="fa-mini-t2"></span></span>'
				+ '<button type="button" class="fa-mini-btn fa-mini-prev">' + ico('M6 5h2.2v14H6zM19 5v14L9.2 12z') + '</button>'
				+ '<button type="button" class="fa-mini-btn fa-mini-play"></button>'
				+ '<button type="button" class="fa-mini-btn fa-mini-next">' + ico('M15.8 5H18v14h-2.2zM5 5l9.8 7L5 19z') + '</button>'
				// Jo's "1" (1.1.0.86): a grey × after ⏭, set off by a thin line – it stops the music, the bar goes
				+ '<span class="fa-mini-sep" aria-hidden="true"></span>'
				+ '<button type="button" class="fa-mini-btn fa-mini-close"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>';
			bar.querySelector('.fa-mini-cover').setAttribute('aria-label', tr('Back to the player'));
			bar.querySelector('.fa-mini-cover').title = tr('Back to the player');
			bar.querySelector('.fa-mini-prev').setAttribute('aria-label', tr('Previous file'));
			bar.querySelector('.fa-mini-next').setAttribute('aria-label', tr('Next file'));
			bar.querySelector('.fa-mini-cover').addEventListener('click', musicHome);
			bar.querySelector('.fa-mini-prev').addEventListener('click', () => vidPrev());
			bar.querySelector('.fa-mini-next').addEventListener('click', () => mediaNext());
			bar.querySelector('.fa-mini-play').addEventListener('click', () => vidPlay());
			bar.querySelector('.fa-mini-close').setAttribute('aria-label', tr('Stop and close'));
			bar.querySelector('.fa-mini-close').title = tr('Stop and close');
			bar.querySelector('.fa-mini-close').addEventListener('click', musicClose);
			const img = bar.querySelector('.fa-mini-cover img');
			img.addEventListener('load', () => img.classList.add('fa-mini-has'));
			img.addEventListener('error', () => {
				img.classList.remove('fa-mini-has');
				// tried again (1.2.3.20), unless another title's cover came meanwhile
				const was = img.getAttribute('src');
				if (was && !/[?&]r=\d/.test(was)) {
					picRetry(img, { back: () => {} });
				}
			});
			bar.hidden = true;   // comes in by sliding up, below
			document.body.appendChild(bar);
		}
		// slides up from the bottom and back down (1.1.1.2)
		clearTimeout(miniDraw.t);
		if (on) {
			if (bar.hidden) {
				bar.hidden = false;
				void bar.offsetHeight;   // the start place taken, so the slide is seen
			}
			bar.classList.add('fa-mini-in');
		} else {
			bar.classList.remove('fa-mini-in');
			miniDraw.t = setTimeout(() => {
				if (!bar.classList.contains('fa-mini-in')) {
					bar.hidden = true;
				}
			}, 320);
			return;
		}
		const m = music.el;
		const h = music.h;
		if (bar.dataset.file !== String(h.fileId || h.path)) {
			bar.dataset.file = String(h.fileId || h.path);
			const t = musicTags(h);
			bar.querySelector('.fa-mini-t1').textContent = t.title;
			bar.querySelector('.fa-mini-t2').textContent = music.q.label || [t.artist, t.album].filter(Boolean).join(' · ');
			const img = bar.querySelector('.fa-mini-cover img');
			img.classList.remove('fa-mini-has');
			if (t.cover) {
				img.src = coverUrl(h, 120);
			} else {
				img.removeAttribute('src');
			}
		}
		// the star in the small cover's cut corner too (1.1.1.48): gold or empty, only shown – no click
		const fav = h.fileId > 0 && window.FundusFav.isOn(h.fileId, h.pinned);
		const favOn = fav ? '1' : '0';
		let favStar = bar.querySelector('.fa-mini-cover .fx-favstar');
		if (!favStar || favStar.dataset.on !== favOn) {
			const s = window.FundusFav.star(fav ? 1 : 0, fav ? tr('Favorite') : '');
			s.dataset.on = favOn;
			if (favStar) {
				favStar.replaceWith(s);
			} else {
				bar.querySelector('.fa-mini-cover').appendChild(s);
			}
		}
		const paused = m.paused || m.ended;
		const play = bar.querySelector('.fa-mini-play');
		if (play.dataset.state !== String(paused)) {
			play.dataset.state = String(paused);
			play.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'
				+ (paused ? 'M8 5v14l11-7z' : 'M6.5 5h4v14h-4zM13.5 5h4v14h-4z') + '"/></svg>';
			play.setAttribute('aria-label', tr(paused ? 'Play' : 'Pause'));
		}
		const d = m.duration;
		bar.querySelector('.fa-mini-line i').style.width = (isFinite(d) && d > 0 ? Math.min(100, (m.currentTime / d) * 100) : 0) + '%';
	}
	/** The shown video plays: its name in the system's media controls. */
	function mediaSessionNow(h) {
		try {
			if (navigator.mediaSession && window.MediaMetadata) {
				// music: its title, artist, album and cover (1.1.0.66), else the file name; in the
				// background its tags from the list (1.1.0.75)
				const inView = viewer.mode === 'audio' && sameHit(viewer.hit, h) && shown('fa-viewer');
				const a = inView && viewer.audio ? viewer.audio : (showMode(h) === 'audio' ? musicTags(h) : null);
				mediaSessionSetup();   // iOS forgets the ⏮ ⏭ of a page now and then: given again with every title
				navigator.mediaSession.metadata = new MediaMetadata({
					title: (a && a.title) || h.name || '',
					artist: (a && a.artist) || 'Fundus',
					album: (a && a.album) || '',
					artwork: a && a.cover ? [{ src: new URL(coverUrl(h, 512), location.href).href, sizes: '512x512', type: 'image/jpeg' }] : [],
				});
			}
		} catch (e) {
			// no media session here
		}
	}
	/** Enter on the list (nothing else open, no field in use): the marked entry opens. */
	function keyList(e) {
		if (e.key !== 'Enter' || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
			return false;
		}
		if (e.target === $('fa-q')) {
			// Enter in the search field is the search's: the field lets go of the focus first, so it
			// arrived here and opened the row marked in the old list (#19, 1.2.4.19)
			return false;
		}
		const a = document.activeElement;
		if (a && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(a.tagName) || a.isContentEditable)) {
			return false;   // a field or a button of its own – a focused row opens itself
		}
		if (shown('fa-viewer') || SHEETS.some(shown)) {
			return false;
		}
		const h = entryLast();
		if (h) {
			openHit(h);
		}
		return !!h;
	}

	/*
	 * Back – one door (1.2.4.26, Jo): Fundus' own stack decides, nothing else. Every step deeper (a folder,
	 * an album, a file in one column, a file opened from a file) is on it with the list's place and the
	 * entry marked; Back – the arrow, a swipe, Esc, the browser's or the system's Back – takes exactly one
	 * step off it and shows what that step holds. An empty stack: no back arrow, no swipe back, the
	 * list's own swipes (trash, spam) are free.
	 * The browser's history mirrors the stack (1.2.4.29, Jo, iPad video of 1.2.4.27: a Back out of the
	 * player started Fundus anew, a swipe back in the top list showed a white page): one entry of Fundus
	 * per step, none for the top list. A page cannot delete the history or stop Safari's own Back (the
	 * swipe from the screen's edge, two fingers on a Mac); with nothing of Fundus' in it, that Back has
	 * nowhere to go in the app – the top list is locked. Every Back takes one step off the stack; Fundus
	 * then takes its entry away by itself (histSync). Safari's Back takes the entry itself and Fundus the
	 * step. Both from the same finger count once: after a swipe of ours its entry goes only after
	 * BACK_TWIN, so Safari's Back of the same finger takes that one – never one more, which would leave
	 * the page. A Forward of the browser is taken back.
	 * 1.2.4.25–1.2.4.27 kept a spare entry above the top list instead – that spare entry was what let
	 * Safari swipe back there (white page) and, with a swipe of ours at the same time, leave Fundus.
	 */
	const BACK_TWIN = 700;   // ms: the browser's Back right after one of ours (or ours right after its) is the same Back
	/** Steps Fundus' history entries must stand for: the stack, and in one column the open file with those it came from. */
	function navDepth() {
		if (!nav.mirror) {
			return 0;   // iPhone/iPad as an app: nothing in the history (1.2.4.30)
		}
		return nav.stack.length + (nav.viewer && viewer.hit ? 1 + viewer.prev.length : 0);
	}
	/*
	 * A page loaded anew (an update, a new sign-in) first goes back to Fundus' lowest entry and is
	 * replaced there (1.2.4.30): the entries above it would stay behind as pages of their own – a Back
	 * onto one loaded Fundus anew, and they made the next start keep an entry below the top list (the
	 * white page on a swipe back there, Jo's size log "history before Fundus: yes").
	 */
	function pageAnew(url) {
		pageAnewWatch(url);
		if (nav.guarded && !nav.before) {
			try {
				// the new page starts where this one started: nothing of Fundus' below it (what history.length
				// says then also counts the entries left above – they are no pages before Fundus)
				sessionStorage.setItem('fundus.histbottom', '1');
			} catch (e) {
				// not kept: the new page counts itself
			}
		}
		if (!nav.guarded || nav.hist <= 0 || nav.reloadTo) {
			location.replace(url);
			return;
		}
		nav.reloadTo = url;
		history.go(-nav.hist);
		setTimeout(() => location.replace(url), 700);   // no answer: anew from here
	}
	/*
	 * A safety net for loading anew (1.2.6.1, Jo: after an update the app stayed dark and hanging until it
	 * was quit – "Loading the new version …" over everything, and the new page never came; iOS may drop a
	 * navigation of an app just brought back). Still here after 8 s: loaded once more, the hard way. Still
	 * here after 20 s: the cover goes, so the app can be used, and the next return tries again.
	 */
	function pageAnewWatch(url) {
		if (pageAnewWatch.on) {
			return;
		}
		pageAnewWatch.on = true;
		setTimeout(() => {
			sizeLog('load anew: no new page after 8 s – once more');
			try {
				location.href = url;
			} catch (e) {
				location.reload();
			}
		}, 8000);
		setTimeout(() => {
			sizeLog('load anew: no new page after 20 s – the cover goes');
			pageAnewWatch.on = false;
			upd.busy = false;
			const bt = $('fa-boot');
			if (bt) {
				bt.classList.add('fa-boot-gone');
			}
		}, 20000);
	}
	/** Measuring aid (1.3.3.6): on iPhone/iPad as an app a page in the viewer must leave nothing in the history. */
	function histGrown() {
		if (!nav.mirror && nav.len && history.length > nav.len) {
			sizeLog('history: grown by ' + (history.length - nav.len) + ' while a page was in the viewer (' + viewer.mode + ')');
			nav.len = history.length;
		}
	}
	/** History = stack: entries added at once, surplus ones taken away (after a swipe of ours: BACK_TWIN later). */
	function histSync() {
		if (!nav.guarded || nav.goPending) {
			return;   // a window opened to collect; or a step back in the history still on its way (onPop goes on)
		}
		const want = navDepth();
		while (nav.hist < want) {
			nav.hist++;
			history.pushState({ fa: 'step', d: nav.hist }, '');
		}
		if (nav.hist > want) {
			const wait = nav.goHold - performance.now();
			clearTimeout(nav.goT);
			if (wait > 0) {
				nav.goT = setTimeout(histSync, wait + 10);
				return;
			}
			nav.goPending = nav.hist - want;
			sizeLog('history back ' + nav.goPending + ' (to ' + want + ')');
			history.go(-nav.goPending);
			// a frame's own entries (Office) can take the step instead and no popstate comes: then Fundus
			// counts again from where the history stands
			nav.goWatch = setTimeout(() => {
				if (nav.goPending) {
					const st = history.state || {};
					sizeLog('history back: no answer – counted again');
					nav.goPending = 0;
					nav.hist = st.fa === 'step' && typeof st.d === 'number' ? st.d : nav.hist;
					histSync();
				}
			}, 1500);
		}
	}
	/*
	 * iPhone and iPad as an app, Fundus not at the bottom of the window's history (1.3.3.6, Jo, iPad video: a swipe from
	 * the left edge pushed the whole app out, white for three seconds): signing in inside the app leaves its pages
	 * below, and the entry kept below the top list (rootGuard) gave iOS' own swipe something to go to. The window
	 * began with Fundus ("fundus.home"), so its lowest page is Fundus: the app goes down there and starts there –
	 * nothing below it, nothing to swipe to. True: on its way, this start ends here.
	 */
	const HOME = 'fundus.home';
	function homeDown() {
		try {
			if (sessionStorage.getItem(HOME) !== '1') {
				return false;
			}
			const u = new URL(location.href);
			u.searchParams.delete('fresh');
			sessionStorage.setItem('fundus.hometo', u.pathname + u.search + u.hash);
			sessionStorage.setItem('fundus.histbottom', '1');
			sessionStorage.removeItem(HOME);   // tried once: no answer – the next start keeps its entry as before
		} catch (e) {
			return false;
		}
		sizeLog('history before Fundus: down to its first page (' + (history.length - 1) + ')');
		history.go(1 - history.length);
		setTimeout(() => {
			sessionStorage.removeItem('fundus.histbottom');
			location.replace(location.pathname + '?fresh=' + Date.now());
		}, 2500);
		return true;
	}
	// the lowest page taken out of the browser's memory as it was left (signed out, say): loaded anew there
	window.addEventListener('pageshow', (e) => {
		if (e.persisted && sessionStorage.getItem('fundus.histbottom') === '1') {
			location.replace(location.pathname + '?fresh=' + Date.now());
		}
	});
	/** At the start: the page's entry is the bottom of Fundus' history (not for a window opened to collect).
	 *  True: the page is being left for the lowest one (homeDown). */
	function rootGuard() {
		const q = new URLSearchParams(location.search);
		if (q.get('back') || q.get('collect') === '1') {
			return false;   // goes back to its article by itself
		}
		try {
			history.scrollRestoration = 'manual';   // the lists keep their places themselves
		} catch (e) {
			// an older browser
		}
		// pages before Fundus in this window (a sign-in page, an earlier load): a Back past the top list
		// would leave Fundus and load it anew – then one entry below it keeps Safari's Back inside Fundus.
		// None (opened from the home screen): nothing below – Safari's Back at the top list goes nowhere.
		let bottom = false;
		try {
			bottom = sessionStorage.getItem('fundus.histbottom') === '1';   // loaded anew by Fundus at its lowest entry
			sessionStorage.removeItem('fundus.histbottom');
		} catch (e) {
			// none
		}
		const touchApp = isAppWindow() && splitTouch();
		const was = history.state || {};
		// loaded anew by iOS (the app was long in the background): the entry itself says that it is the lowest
		if (touchApp && was.fa === 'step' && was.home) {
			bottom = true;
		}
		const before = !bottom && history.length > 1;
		if (touchApp && before && homeDown()) {
			return true;
		}
		nav.before = before;
		if (before) {
			history.replaceState({ fa: 'step', d: -1 }, '');
			history.pushState({ fa: 'step', d: 0 }, '');
		} else {
			let to = '';
			try {
				sessionStorage.setItem(HOME, '1');
				to = sessionStorage.getItem('fundus.hometo') || '';   // what the start before was asked to open
				sessionStorage.removeItem('fundus.hometo');
			} catch (e) {
				// nothing kept
			}
			history.replaceState({ fa: 'step', d: 0, home: true }, '', to || undefined);
		}
		nav.hist = 0;
		nav.guarded = true;
		// iPhone and iPad as an app (1.2.4.30, Jo, videos: a white page at the left edge on every swipe back,
		// and past the top list): there Fundus' own swipe does every Back, and an entry in the history only
		// gave iOS' own swipe something to show – a blank page sliding in. So nothing goes into it there;
		// with nothing to go back to, iOS' swipe does nothing and Fundus' own swipe alone acts. A browser tab
		// and the computer keep one entry per step (the back button, two fingers on a Mac).
		nav.mirror = !touchApp;
		nav.len = history.length;
		sizeLog('history before Fundus: ' + (before ? 'yes (' + history.length + ', one entry below kept)' : 'no'));
		sizeLog('app window: ' + (isAppWindow() ? 'yes' : 'no') + (nav.mirror ? '' : ', history: none') + ' (standalone ' + (window.navigator.standalone === true ? 'yes' : String(window.navigator.standalone)) + ')');
		return false;
	}
	/** One step back off the stack. how: 'arrow', 'swipe', 'key', 'browser'. False: nothing was on it. */
	function navBack(how) {
		const now = performance.now();
		if (nav.lastBack && now - nav.lastBack < BACK_TWIN && (how === 'browser') !== (nav.lastBackHow === 'browser')) {
			sizeLog('back (' + how + ') right after ' + nav.lastBackHow + ': the same Back');
			return true;
		}
		nav.lastBack = now;
		nav.lastBackHow = how;
		if (how === 'swipe') {
			nav.goHold = now + BACK_TWIN;   // Safari's Back of the same finger may still come and take the entry
		}
		if (window.FundusGestureSpend) {
			window.FundusGestureSpend();   // the rest of the two fingers goes nowhere (1.2.4.22)
		}
		if (nav.viewer && !$('fa-viewer').hidden) {
			sizeLog('back (' + how + '): the file' + (viewer.prev.length ? ' – to the one before' : ''));
			viewer.byUser = true;
			closeViewer();   // asks first with unsaved changes; a file opened from this one comes back
			return true;
		}
		if (nav.stack.length) {
			const to = nav.stack[nav.stack.length - 1];
			sizeLog('back (' + how + ') stack ' + nav.stack.length + ' to ' + (to.albumName || to.q || to.afield || to.folder || 'list') + (nav.snap[nav.snap.length - 1] ? ' (kept)' : ' (load)'));
			backProbe();
			restore(nav.stack.pop(), nav.pos.pop(), nav.snap.pop());
			histSync();
			return true;
		}
		listLeaveEnd();   // a list held out of sight by a swipe comes back
		sizeLog('back (' + how + '): nothing below');
		return false;
	}
	/** Our Back would be the twin of the browser's just before (the same swipe): checked before a swipe holds the list. */
	function backTwin(how) {
		return !!nav.lastBack && performance.now() - nav.lastBack < BACK_TWIN && (how === 'browser') !== (nav.lastBackHow === 'browser');
	}
	function onPop() {
		if (!nav.guarded) {
			return;   // a window opened to collect: its Back goes to the article
		}
		if (nav.reloadTo) {
			location.replace(nav.reloadTo);   // back at the lowest entry: the page anew here
			return;
		}
		const s = history.state || {};
		let d = s.fa === 'step' && typeof s.d === 'number' ? s.d : null;
		if (d === null) {
			sizeLog('history: an entry not of Fundus\' – left alone');
			return;
		}
		if (d < 0) {
			// past the top list onto the entry below it: back up – Fundus stays (pages were before it)
			history.pushState({ fa: 'step', d: 0 }, '');
			sizeLog('back past the top list: stayed');
			d = 0;
		}
		if (nav.goPending) {
			// Fundus' own step back in the history arrived
			clearTimeout(nav.goWatch);
			nav.goPending = 0;
			nav.hist = d;
			histSync();
			return;
		}
		if (d === nav.hist) {
			return;   // a frame's own step (Office, a Nextcloud page) – nothing of Fundus'
		}
		if (d > nav.hist) {
			// the browser's Forward: Fundus has no step forward – taken back
			sizeLog('history: forward to ' + d + ' – taken back');
			nav.hist = d;
			histSync();
			return;
		}
		// the browser's or the system's Back: it took the entry, Fundus takes the step
		const steps = nav.hist - d;
		nav.hist = d;
		clearTimeout(nav.goT);
		if (backTwin('browser')) {
			sizeLog('back (browser) right after ' + nav.lastBackHow + ': the same Back – its entry taken');
			nav.lastBack = 0;
		} else {
			for (let i = 0; i < steps; i++) {
				navBack('browser');
				nav.lastBack = 0;   // several entries at once (a long press on Back): each one step
			}
		}
		histSync();
	}

	// -------------------------------------------------------- filter chips

