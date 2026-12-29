//@@ collect.js – the collect dialog: photos, documents, saving
		// Photos ------------------------------------------------------------

		/*
		 * When and where a JPEG was taken, from its hidden data (Exif) – read here, before making it smaller
		 * takes that data away: {taken: 'YYYY:MM:DD HH:MM:SS', lat, lon}.
		 */
		function exifOf(buf) {
			try {
				const v = new DataView(buf);
				if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) {
					return {};
				}
				let p = 2;
				while (p + 10 < v.byteLength) {
					const m = v.getUint16(p);
					if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) {
						break;
					}
					const len = v.getUint16(p + 2);
					if (m === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) {
						return exifTiff(v, p + 10);
					}
					p += 2 + len;
				}
			} catch (e) {
				// no readable data
			}
			return {};
		}
		function exifTiff(v, t) {
			const le = v.getUint16(t) === 0x4949;
			const u16 = (o) => v.getUint16(t + o, le);
			const u32 = (o) => v.getUint32(t + o, le);
			const ifd = (o) => {
				const tags = {};
				const n = u16(o);
				for (let i = 0; i < n; i++) {
					const e = o + 2 + i * 12;
					tags[u16(e)] = { type: u16(e + 2), count: u32(e + 4), off: e + 8 };
				}
				return tags;
			};
			const val = (tg) => {
				if (!tg) {
					return null;
				}
				const size = { 2: 1, 3: 2, 4: 4, 5: 8 }[tg.type] || 1;
				const at = size * tg.count > 4 ? u32(tg.off) : tg.off;
				if (tg.type === 2) {
					let str = '';
					for (let i = 0; i < tg.count - 1; i++) {
						str += String.fromCharCode(v.getUint8(t + at + i));
					}
					return str;
				}
				if (tg.type === 5) {
					const r = [];
					for (let i = 0; i < tg.count; i++) {
						r.push(u32(at + i * 8) / (u32(at + i * 8 + 4) || 1));
					}
					return r;
				}
				return tg.type === 3 ? u16(at) : tg.type === 4 ? u32(at) : null;
			};
			const out = {};
			const root = ifd(u32(4));
			if (root[0x8769]) {
				const ex = ifd(val(root[0x8769]));
				out.taken = val(ex[0x9003]) || val(ex[0x9004]) || '';
			}
			out.taken = out.taken || val(root[0x0132]) || '';
			if (root[0x8825]) {
				const g = ifd(val(root[0x8825]));
				const la = val(g[2]);
				const lo = val(g[4]);
				if (la && lo && la.length === 3 && lo.length === 3) {
					const d = (a) => a[0] + a[1] / 60 + a[2] / 3600;
					out.lat = d(la) * (val(g[1]) === 'S' ? -1 : 1);
					out.lon = d(lo) * (val(g[3]) === 'W' ? -1 : 1);
					if (!out.lat && !out.lon) {
						delete out.lat;
						delete out.lon;
					}
				}
			}
			return out;
		}

		/** Made smaller by the rule (upright – browsers turn photos by their hidden data), as JPEG. */
		async function photoShrink(file) {
			const url = URL.createObjectURL(file);
			try {
				// loaded, not decode(): decode() makes Safari decode the full photo at once (12 MP,
				// 48 MB) – with several photos in a row the iPhone ran out of memory (1.0.4.55)
				const img = await new Promise((res, rej) => {
					const im = new Image();
					im.onload = () => res(im);
					im.onerror = () => rej(new Error('unreadable'));
					im.src = url;
				});
				const w = img.naturalWidth;
				const h = img.naturalHeight;
				if (!w || !h) {
					throw new Error('empty');
				}
				const f = Math.min(1, PHOTO.w / w, PHOTO.h / h);
				const c = document.createElement('canvas');
				c.width = Math.max(1, Math.round(w * f));
				c.height = Math.max(1, Math.round(h * f));
				const x = c.getContext('2d');
				x.fillStyle = '#fff';   // transparent parts on white, as on the server
				x.fillRect(0, 0, c.width, c.height);
				x.imageSmoothingQuality = 'high';
				x.drawImage(img, 0, 0, c.width, c.height);
				let out = c.toDataURL('image/jpeg', PHOTO.q);
				if (!out.startsWith('data:image/jpeg')) {
					// Safari gave a PNG (3.5 MB instead of 0.4 – the same photos came out once as 45 MB,
					// once as 9 MB, Jo): the JPEG through toBlob, else the server makes it
					const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', PHOTO.q));
					if (!blob || blob.type !== 'image/jpeg') {
						throw new Error('no JPEG');
					}
					out = await new Promise((r, j) => {
						const fr = new FileReader();
						fr.onload = () => r(String(fr.result));
						fr.onerror = () => j(new Error('read'));
						fr.readAsDataURL(blob);
					});
				}
				c.width = 0;   // the canvas' memory goes at once (Safari keeps it otherwise)
				c.height = 0;
				return out;
			} finally {
				URL.revokeObjectURL(url);
			}
		}

		const lang = () => (document.getElementById('fundus') || document.documentElement).lang || undefined;

		/** "2026:02:12 10:27:33" (Exif) or an ISO date (iPhone shortcut) → Date, else null. */
		function photoDate(v) {
			if (v instanceof Date) {
				return isNaN(v) ? null : v;
			}
			const s = String(v || '').trim();
			// EXIF: "2026:02:12 09:00:00"
			let t = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)(?::(\d\d))?/.exec(s);
			// ISO 8601 as the iPhone shortcut writes it: "2026-12-01T13:19:05+0100" – Safari cannot read
			// that offset without a colon (1.0.4.48 lost every date taken on the iPhone). The time is
			// taken as it was on the clock where the photo was taken; the offset is left aside.
			t = t || /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d))?/.exec(s);
			if (t) {
				return new Date(+t[1], +t[2] - 1, +t[3], +t[4], +t[5], +(t[6] || 0));
			}
			// German date as a phone may write it: "1.12.2026, 13:19" / "01.12.2026 um 13:19"
			t = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\D{0,6}(\d{1,2}):(\d\d)(?::(\d\d))?/.exec(s);
			if (t) {
				return new Date(+t[3], +t[2] - 1, +t[1], +t[4], +t[5], +(t[6] || 0));
			}
			const d = s ? new Date(s) : null;
			return d && !isNaN(d) ? d : null;
		}

		/**
		 * The caption: where and when. With a place name: "<place> on <date> at <time>", the name
		 * being the link to the map (OpenStreetMap at the coordinates); without one: "Taken on <date>
		 * at <time> · <coordinates>", the coordinates the link. Date and time always, as far as known.
		 */
		function photoCaption(m) {
			const when = m.taken ? {
				date: m.taken.toLocaleDateString(lang(), { dateStyle: 'medium' }),
				time: m.taken.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }),
			} : null;
			const place = (m.place || '').replace(/[*_[\]]/g, '');
			let map = '';
			if (Number.isFinite(m.lat) && Number.isFinite(m.lon)) {
				const la = m.lat.toFixed(6);
				const lo = m.lon.toFixed(6);
				map = 'https://www.openstreetmap.org/?mlat=' + la + '&mlon=' + lo + '#map=16/' + la + '/' + lo;
			}
			const link = (label) => (map ? '[' + label + '](' + map + ')' : label);
			let text;
			if (place) {
				// "Berlin am 28.11.2026 um 14:05 Uhr" – the place name is the link to the map (1.0.4.51)
				text = when ? tr('{place} on {date} at {time}', { place: link(place), date: when.date, time: when.time })
					: (m.takenText ? link(place) + ' · ' + tr('Taken: {when}', { when: m.takenText.replace(/[*_[\]]/g, '') }) : link(place));
			} else {
				const parts = [];
				if (when) {
					parts.push(tr('Taken on {date} at {time}', when));
				} else if (m.takenText) {
					parts.push(tr('Taken: {when}', { when: m.takenText.replace(/[*_[\]]/g, '') }));   // unreadable: as it came
				}
				if (map) {
					const num = (x) => Math.abs(x).toLocaleString(lang(), { minimumFractionDigits: 5, maximumFractionDigits: 5 });
					parts.push(link(tr(m.lat >= 0 ? '{d}° N' : '{d}° S', { d: num(m.lat) }) + ', ' + tr(m.lon >= 0 ? '{d}° E' : '{d}° W', { d: num(m.lon) })));
				}
				text = parts.join(' · ');
			}
			return text ? '*' + text + '*' : '';
		}

		/*
		 * One photo ready for the clip: here in the browser, else (a format it cannot read) on the server.
		 * extra: what is known about it besides its own hidden data (date, coordinates, place name), if any.
		 */
		async function photoPrepare(file, extra) {
			// the hidden data of every JPEG, recognised by its content (Android shares come without a file
			// type or ending at times – before, those lost their date and place)
			let meta = exifOf(await file.arrayBuffer());
			let src = null;
			try {
				src = await photoShrink(file);
			} catch (e) {
				src = null;
			}
			if (!src) {
				// e.g. HEIC outside Safari: the server reads JPEG, PNG, GIF, WebP (with their hidden data)
				const buf = new Uint8Array(await file.arrayBuffer());
				let bin = '';
				for (let i = 0; i < buf.length; i += 0x8000) {
					bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
				}
				const r = await o.request('POST', '/api/collect/photo', { data: btoa(bin) });
				src = r.src;
				meta = r;
			}
			extra = extra || {};
			const ph = {
				name: file.name || tr('Photo'),
				src,
				size: Math.round((src.length - src.indexOf(',') - 1) * 3 / 4),
				taken: photoDate(meta.taken) || photoDate(extra.taken),
				takenText: String(extra.taken || '').trim(),
				lat: Number.isFinite(meta.lat) ? meta.lat : extra.lat,
				lon: Number.isFinite(meta.lon) ? meta.lon : extra.lon,
				place: String(extra.place || '').trim(),
			};
			if (!ph.place && Number.isFinite(ph.lat) && Number.isFinite(ph.lon)) {
				// chosen with "+": only coordinates (1.0.4.56); the caption gets "Berlin, Musterstraße",
				// the heading only the city (1.0.4.62)
				const pl = await photoPlace(ph.lat, ph.lon);
				ph.place = pl.place;
				ph.city = pl.city;
			}
			ph.cap = photoCaption(ph);
			return ph;
		}

		/*
		 * The place name for coordinates, looked up by the server at OpenStreetMap (only the two numbers
		 * go there). Not found or not reachable: none – the caption keeps the coordinates.
		 */
		const placeCache = new Map();
		async function photoPlace(lat, lon) {
			const sw = document.querySelector('[data-geocode]');
			if (!sw || sw.dataset.geocode !== '1') {
				return { place: '', city: '' };   // switched off (the default): no lookup at all
			}
			const k = lat.toFixed(4) + ',' + lon.toFixed(4);
			if (!placeCache.has(k)) {
				placeCache.set(k, o.request('GET', '/api/geocode?lat=' + lat.toFixed(6) + '&lon=' + lon.toFixed(6))
					.then((r) => ({ place: String((r && r.place) || '').trim(), city: String((r && r.city) || '').trim() }))
					.catch(() => ({ place: '', city: '' })));
			}
			return placeCache.get(k);
		}

		/** Markdown of photos: each picture with its caption below. */
		function photoBlocks(list) {
			return list.map((ph) => '![](' + ph.src + ')' + (ph.cap ? '\n\n' + ph.cap : '')).join('\n\n');
		}

		/*
		 * The clip's heading: the place most of the photos were taken at (when known) and their day – or
		 * the days from the first to the last photo. Without dates: the day of collecting.
		 */
		function photoTitle(list) {
			const count = {};
			list.forEach((ph) => {
				const where = ph.city || ph.place;
				if (where) {
					count[where] = (count[where] || 0) + 1;
				}
			});
			const place = Object.keys(count).sort((x, y) => count[y] - count[x])[0] || '';
			const days = list.map((ph) => ph.taken).filter(Boolean).sort((x, y) => x - y);
			const fmt = new Intl.DateTimeFormat(lang(), { dateStyle: 'medium' });
			let when;
			if (!days.length) {
				when = fmt.format(new Date());
			} else {
				const a = days[0];
				const z = days[days.length - 1];
				const same = a.toDateString() === z.toDateString();
				when = same ? fmt.format(a) : (fmt.formatRange ? fmt.formatRange(a, z) : fmt.format(a) + ' – ' + fmt.format(z));
			}
			if (place) {
				return place + ', ' + when;
			}
			return tr(list.length > 1 ? 'Photos of {date}' : 'Photo of {date}', { date: when });
		}

		/** Photos chosen: prepared one by one, then (all of them, or added to what is written) into MiniMark. */
		async function photosAdd(files, extras) {
			// pictures – also without a type or ending (Android shares like that at times); not a video or document
			files = files.filter((f) => f && !/^(video|audio|text)\/|^application\/(pdf|zip|json)/.test(f.type || ''));
			if (!files.length) {
				return;
			}
			const added = [];
			for (let i = 0; i < files.length; i++) {
				busy(true, tr('Preparing photo {n} of {all} …', { n: i + 1, all: files.length }));
				try {
					added.push(await photoPrepare(files[i], extras && extras[i]));
				} catch (e) {
					setMsg(tr('“{name}” could not be read: {error}', { name: files[i].name, error: e.message }), true);
				}
			}
			busy(false);
			if (!added.length) {
				return;
			}
			// in the order they were taken (the photo picker gives the newest first); without a date: as chosen
			added.forEach((ph, i) => {
				ph.n = i;
			});
			added.sort((x, y) => (x.taken && y.taken ? x.taken - y.taken : 0) || (x.taken ? -1 : y.taken ? 1 : 0) || x.n - y.n);
			const all = st.photos.concat(added);
			const title = photoTitle(all);
			let md;
			if (st.photos.length && mm.ready && st.photoMd) {
				// more photos later: added at the end of what is written (the text stays); the heading follows
				// the photos as long as it is still the one Fundus wrote
				let now = '';
				try {
					now = await noteText();
				} catch (e) {
					now = '';
				}
				now = now.trim() ? now.replace(/\s+$/, '') : '# ' + title;
				if (st.photoTitle && now.startsWith('# ' + st.photoTitle + '\n')) {
					now = '# ' + title + now.slice(2 + st.photoTitle.length);
				}
				md = now + '\n\n' + photoBlocks(added) + '\n';
			} else {
				md = '# ' + title + '\n\n' + photoBlocks(all) + '\n';
			}
			st.photoTitle = title;
			suggestTitle();
			st.photos = all;
			st.photoMd = new File([md], 'Photos.md', { type: 'text/markdown' });
			st.importing = null;
			renderChosen();
			mmImportNow();
		}

		/*
		 * A title of one's own (photos 1.0.4.58; note and converted document 1.0.4.60): it replaces the
		 * heading at the top (the one made from the photos or the document; replace) or goes on top of
		 * it (a note: what was written stays). No title: as it is.
		 */
		function withTitle(md, title, replace) {
			if (!title) {
				return md;
			}
			const head = '# ' + title.replace(/\s+/g, ' ');
			const fm = /^---\n[\s\S]*?\n---\n/.exec(md);   // MiniMark's document properties stay first
			const front = fm ? fm[0] : '';
			const body = md.slice(front.length).replace(/^\s+/, '');
			return front + (replace && /^# [^\n]*/.test(body) ? body.replace(/^# [^\n]*/, () => head) : head + '\n\n' + body);
		}

		/** A photo taken away: out of the list and out of the clip (picture and caption), the text stays. */
		async function photoRemove(i) {
			const ph = st.photos[i];
			if (!ph) {
				return;
			}
			st.photos.splice(i, 1);
			renderChosen();
			if (!st.photos.length) {
				st.photoMd = null;
				st.photoTitle = '';
				mmStop();   // nothing left: an empty clip
				setKind('photo');
				return;
			}
			let now = '';
			try {
				now = mm.ready ? await noteText() : '';
			} catch (e) {
				now = '';
			}
			const at = now.indexOf(ph.src);
			if (at < 0) {
				setMsg(tr('Please also delete the photo in the clip below.'), false);
				return;
			}
			const start = now.lastIndexOf('![', at);
			let end = now.indexOf(')', at + ph.src.length) + 1;
			if (ph.cap && now.slice(end).replace(/^\s+/, '').startsWith(ph.cap)) {
				end = now.indexOf(ph.cap, end) + ph.cap.length;
			}
			let md = (now.slice(0, start).replace(/\s+$/, '') + '\n\n' + now.slice(end).replace(/^\s+/, '')).trim() + '\n';
			const title = photoTitle(st.photos);
			if (st.photoTitle && md.startsWith('# ' + st.photoTitle + '\n')) {
				md = '# ' + title + md.slice(2 + st.photoTitle.length);
				st.photoTitle = title;
				suggestTitle();
			}
			st.photoMd = new File([md], 'Photos.md', { type: 'text/markdown' });
			st.importing = null;
			mmImportNow();
		}

		photoBtn.addEventListener('click', () => photoInput.click());
		photoInput.addEventListener('change', () => {
			const files = Array.from(photoInput.files || []);
			photoInput.value = '';
			photosAdd(files);
		});

		// Documents -------------------------------------------------------

		docBtn.addEventListener('click', () => docInput.click());
		docInput.addEventListener('change', () => {
			const files = Array.from(docInput.files || []);
			docInput.value = '';
			docsAdd(files);
		});
		/** Files for the kind "Document" – chosen or dropped (1.1.2.15): stored, or one converted. */
		function docsAdd(files) {
			if (!files.length) {
				return;
			}
			if (st.docMode === 'clip') {
				// one file, converted by MiniMark into the document shown below
				st.uploads = files.slice(0, 1);
				st.docName = files[0] ? files[0].name : '';
				st.docTitle = '';
				setTimeout(suggestTitle, 0);   // the file's name, until MiniMark tells its heading
				st.importing = null;
				renderChosen();
				mmImportNow();
				return;
			}
			st.uploads = st.uploads.concat(files);
			renderChosen();
		}

		function fmtSize(n) {
			return n >= 1048576 ? (n / 1048576).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' MB'
				: Math.max(1, Math.round(n / 1024)) + ' KB';
		}

		/*
		 * How large the clip of the chosen photos becomes (1.3.5.2, Jo asked for a limit: the server's memory is one – 200 photos
		 * went through, 250 lost everything on "Collect"). Said while choosing: near the limit in advance, beyond it what to do.
		 * In the clip a photo takes a third more than its size (written as text); PHOTO.room is what the server can take.
		 */
		function photoTotal() {
			const n = st.photos.length;
			const sum = st.photos.reduce((x, ph) => x + ph.size, 0);
			const part = PHOTO.room ? sum * 4 / 3 / PHOTO.room : 0;
			photoSum.hidden = st.kind !== 'photo' || !n;
			photoSum.classList.toggle('fundus-warn', part > 0.8);
			photoSum.textContent = !n ? '' : (n === 1 ? tr('1 photo, {size}', { size: fmtSize(sum) }) : tr('{n} photos, {size}', { n, size: fmtSize(sum) }))
				+ (part > 1 ? ' – ' + tr('too much for one clip on this server. Please remove some and collect them in a second clip.')
					: part > 0.8 ? ' – ' + tr('almost as much as this server can take in one clip.') : '');
		}

		function renderChosen() {
			docList.textContent = '';
			photoList.textContent = '';
			st.photos.forEach((ph, i) => {
				const li = el('li', 'fx-col-chip fx-col-photochip');
				const im = el('img', 'fx-col-photothumb');
				im.src = ph.src;
				im.alt = '';
				const x = el('button', 'fx-col-chip-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove'));
				x.addEventListener('click', () => photoRemove(i));
				li.append(im, el('span', 'fx-col-chip-name', ph.name), el('span', 'fx-col-chip-sub', fmtSize(ph.size)), x);
				photoList.appendChild(li);
			});
			if (st.kind === 'photo') {
				photoBtn.textContent = tr(st.photos.length ? 'Add photos …' : 'Choose photos …');
				hint.hidden = st.photos.length > 0 || hint.textContent === '';
			}
			photoTotal();
			if (st.kind === 'doc' && st.docMode === 'clip') {
				hint.hidden = st.uploads.length > 0 || hint.textContent === '';   // the room goes to the document
			}
			st.uploads.forEach((f, i) => {
				const li = el('li', 'fx-col-chip');
				const x = el('button', 'fx-col-chip-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove'));
				x.addEventListener('click', () => {
					st.uploads.splice(i, 1);
					if (st.docMode === 'clip' && st.kind === 'doc') {
						st.docName = '';
						st.docTitle = '';
						suggestTitle();
						mmStop();   // its converted content goes too
						setKind('doc');
					}
					renderChosen();
				});
				li.append(el('span', 'fx-col-chip-name', f.name), el('span', 'fx-col-chip-sub', fmtSize(f.size)), x);
				docList.appendChild(li);
			});
		}

		// Save --------------------------------------------------------------

		// again: 0 the first try; 1 once more with a fresh security token; 2 after signing in again
		function upload(path, file, onPart, again) {
			const n = again || 0;
			return o.token(n > 0).then((token) => new Promise((resolve, reject) => {
				const x = new XMLHttpRequest();
				x.open('PUT', o.dav + '/' + path.split('/').filter(Boolean).map(encodeURIComponent).join('/'));
				x.setRequestHeader('requesttoken', token);
				x.withCredentials = true;
				x.upload.addEventListener('progress', (e) => {
					if (e.lengthComputable) {
						onPart(e.loaded / e.total);
					}
				});
				x.onload = () => {
					// refused (1.2.7.84, Jo: "HTTP 401" when collecting a document, clips went through): Nextcloud's file
					// storage answers 401 where Fundus' own requests answer 412 – to a security token kept from an earlier
					// sign-in (Nextcloud signs in anew by itself when its session ran out). Those requests ask for a fresh
					// token and try again; the upload did not. Now: once with a fresh token, then after signing in again.
					if (x.status === 401 && n === 0) {
						upload(path, file, onPart, 1).then(resolve, reject);
						return;
					}
					// in words, not "HTTP 401" (1.2.7.88, Jo): what to do, and that nothing is lost
					const signedOut = () => new Error(tr('Not signed in any more – please sign in again and tap “Collect” once more. The files not saved yet stay chosen.'));
					if (x.status === 401 && n === 1 && o.reauth) {
						o.reauth().then((ok) => (ok ? upload(path, file, onPart, 2) : Promise.reject(signedOut()))).then(resolve, reject);
						return;
					}
					if (x.status >= 200 && x.status < 300) {
						resolve();
					} else {
						reject(x.status === 401 ? signedOut() : new Error('HTTP ' + x.status));
					}
				};
				x.onerror = () => reject(new Error(tr('No connection to the server.')));
				x.send(file);
			}));
		}

		async function submit() {
			if (st.done) {
				close(true);
				return;
			}
			if (st.busy || st.waiting) {
				return;
			}
			if (st.kind === 'file' && filing) {
				await filing.run();   // the dialog stays: the result, "Show them" and the learned rule are shown in it
				return;
			}
			hideList();
			// The folder the address suggests may still be looked up on the server (1.2.3.14, Jo: on the
			// iPhone "Collect" was tapped before the answer – the clip went to "/Fundus/spiegel" instead of
			// the "/Dokumente/SPIEGEL" in use): waited for, at most 4 s, while the folder is the suggested one
			if (st.folderAuto && (st.foldersBusy || st.suggesting || st.mailsAsked)) {
				st.waiting = true;
				const t0 = Date.now();
				while (st.folderAuto && (st.foldersBusy || st.suggesting || st.mailsAsked) && Date.now() - t0 < 4000) {
					await new Promise((r) => setTimeout(r, 50));
				}
				st.waiting = false;
			}
			const folder = mInput.value.trim();
			if (!folder) {
				setMsg(tr('Please choose a folder.'), true);
				fold(false);
				mInput.focus();
				return;
			}
			const k = st.kind;
			let noteMd = null;   // the note as Markdown from MiniMark
			const docClip = (k === 'doc' && st.docMode === 'clip') || k === 'photo';
			if (k === 'photo' && !st.photos.length) {
				setMsg(tr('Please choose at least one photo.'), true);
				return;
			}
			if (docClip && k === 'doc' && !st.uploads.length) {
				setMsg(tr('Please choose a file.'), true);
				return;
			}
			if ((k === 'note' || docClip) && mm.fr) {
				try {
					noteMd = await noteText();
				} catch (e) {
					setMsg(e.message, true);
					return;
				}
				if (!noteMd.trim()) {
					setMsg(tr('Please write something.'), true);
					if (mm.ready) {
						mmPost({ focus: true });
					}
					return;
				}
			} else if ((k === 'note' || k === 'clip') && !fText.value.trim()) {
				setMsg(tr(k === 'note' ? 'Please write something.' : 'Please paste the text you want to keep.'), true);
				fText.focus();
				return;
			}
			if ((k === 'link' || k === 'page' || k === 'full') && !fUrl.value.trim()) {
				setMsg(tr('Please enter a web address (https://…).'), true);
				fUrl.focus();
				return;
			}
			if (k === 'doc' && !docClip && !st.uploads.length) {
				setMsg(tr('Please choose at least one file.'), true);
				return;
			}
			try {
				let r = null;
				if (k === 'mail') {
					r = await mails.run({ folder, title: fTitle.value.trim(), tags: fTags.value, note: fNote.value });
					if (!r) {
						return;
					}
					try {
						r.filed = await bpFile(r.ids);
					} catch (e) {
						r.fileErr = e.message;
					}
				} else if (k === 'doc' && !docClip) {
					const files = st.uploads.slice();
					const names = [];   // as saved, for the message at the end
					const filedIds = [];   // into a filing binder afterwards (1.2.7.3)
					let forAll = '';   // "Apply to all": the answer for the next files of the same name too
					for (let i = 0; i < files.length; i++) {
						const f = files[i];
						const label = files.length > 1 ? (i + 1) + '/' + files.length + ' · ' + f.name : f.name;
						busy(true, label, files.length > 1);
						st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
						let t = await o.request('POST', '/api/collect/target', { folder, name: f.name });
						if (t.exists) {
							// a file of that name is there already (1.2.6.43, Jo): cancel, replace or keep both
							busy(false);
							const mode = forAll || await askExists(t, files.length - i > 1);
							if (mode === 'cancel') {
								setMsg(tr('Saving was cancelled – "{name}" and the files after it were not saved.', { name: f.name }), true);
								return;
							}
							if (mode.endsWith('!')) {
								forAll = mode.slice(0, -1);
							}
							busy(true, label, files.length > 1);
							t = await o.request('POST', '/api/collect/target', { folder, name: f.name, mode: mode.replace('!', '') });
						}
						await upload(t.path, f, (p) => setMsg(label + ' · ' + tr('Loading … {p}', { p: Math.round(p * 100) + ' %' })));
						st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
						r = await o.request('POST', '/api/collect', { folder, kind: 'doc', name: t.name });
						if (r && r.fileId) {
							filedIds.push(r.fileId);
							names.push(r.name);
							r.names = names;
						}
						st.uploads.shift();
						renderChosen();
					}
					try {
						const way = await bpFile(filedIds);
						if (way && r) {
							r.filed = way;
						}
					} catch (e) {
						if (r) {
							r.fileErr = e.message;
						}
					}
				} else {
					busy(true, tr('Saving the clip …'));
					// a note's title is its first line (the server takes it); a converted document: its heading
					// at the top, else the file's name
					const asNote = k === 'note' || docClip;
					const data = { folder, kind: asNote ? 'note' : k, title: asNote ? '' : fTitle.value.trim(), tags: fTags.value, note: asNote ? '' : fNote.value };
					if (docClip && k === 'doc') {
						data.file = st.docName;
						data.docTitle = st.docTitle || '';   // its main heading further down is the title (1.2.3.5)
					}
					if (noteMd !== null) {
						// a title of one's own (note, converted document, photos): the heading on top
						// (a note keeps what was written: its own heading stays below the title)
						data.text = withTitle(noteMd, fTitle.value.trim(), k !== 'note');
						data.md = 1;   // Markdown already (not plain text)
					} else if (k === 'note') {
						// plain text (MiniMark not there): its first line is the title
						const t = fTitle.value.trim().replace(/\s+/g, ' ');
						data.text = t ? t + '\n\n' + fText.value : fText.value;
					} else if (k === 'clip') {
						data.text = fText.value;
					}
					if (!asNote) {
						data.url = fUrl.value.trim();
						if (st.pageTitle && data.url === st.pageUrl) {
							data.tabTitle = st.pageTitle;   // for a page that names no title (PageConverter::nameOf)
						}
					}
					// From the bookmarklet: the page as the browser shows it (and the marked text as a quote)
					if (st.browser && !asNote) {
						data.html = st.browser.html;
						if (st.browser.pasted) {
							data.pasted = 1;   // the server adds the page's title picture and lead text
						}
						if (k === 'page' && st.browser.pages && st.browser.pages.length) {
							data.pages = st.browser.pages;   // the article's further pages, loaded signed in
						}
						if ((k === 'page' || k === 'full') && st.browser.selection) {
							data.text = fText.value;
						}
					}
					const t0 = Date.now();
					st.sentAt = Date.now();   // when it was sent: a refusal within a second is an ad blocker's
					r = await o.request('POST', '/api/collect', data);
					st.sentAt = 0;
					if (r && r.exists) {
						// a clip or note of that name is there already (1.2.6.44, Jo: a second one was told apart only
						// by the small "(1)" in its name) – the same question as for documents; the clip waits on the server
						busy(false);
						const mode = (await askExists(r, false)).replace('!', '');
						if (mode === 'cancel') {
							setMsg(tr('Saving was cancelled – nothing was saved.'), true);
							return;
						}
						busy(true, tr('Saving the clip …'));
						r = await o.request('POST', '/api/collect', { stash: r.stash, onExists: mode });
					}
					const left = r.webImages ? r.webImages.length : 0;
					const got = left && o.imageUrl ? await convertWeb(r) : 0;
					r.images = (r.images || 0) + got;
					r.late = got < left && o.imageUrl ? (r.slow || []) : [];   // still coming, in the background (webLate)
					r.webOver = (r.webOver || 0) + (r.over || 0);
					r.webLeft = left - got - r.late.length - (r.over || 0);   // stay web addresses: said in the done line
					r.seconds = (Date.now() - t0) / 1000;
				}
				busy(false);
				st.loaded = 0;   // the list of folders changed
				window.FundusTags.used(fTags.value.split(','));
				done(r);
			} catch (e) {
				busy(false);
				setMsg(e.message || tr('Saving failed.'), true);
			}
		}

		/*
		 * A file of that name is there already (1.2.6.43, Jo): Cancel, Replace (asked once more – the file is
		 * replaced; its former state stays in Nextcloud's versions), Keep both ("Name (1).pdf", as macOS).
		 * more: further files follow – "Apply to all" is offered. Returns 'cancel', 'overwrite' or 'keep',
		 * with "!" when it is to apply to all.
		 */
		async function askExists(t, more) {
			for (;;) {
				// t.same: a clip of the same web page under another name (1.2.6.56)
				const a = await askChoice(t.same ? tr('This page is collected here already') : tr('"{name}" already exists', { name: t.name }),
					t.same ? tr('"{name}" in "{folder}" comes from the same web address. Do you want to replace it, or keep both?', { name: t.name, folder: t.folder || '/' })
						: tr('A file with this name is already in "{folder}". Do you want to replace it, or keep both files?', { folder: t.folder || '/' }),
					[{ id: 'cancel', label: tr('Cancel') }, { id: 'overwrite', label: tr('Replace'), danger: true }, { id: 'keep', label: tr('Keep both') }], more);
				if (a.id !== 'overwrite') {
					return a.id + (a.all && a.id !== 'cancel' ? '!' : '');
				}
				const sure = await askChoice(a.all ? tr('Really replace all files of the same name?') : tr('Really replace "{name}"?', { name: t.name }),
					tr('The existing file is replaced by the new one. Its former state stays in the version history of Nextcloud.'),
					[{ id: 'no', label: tr('Back') }, { id: 'yes', label: tr('Replace'), danger: true }], false);
				if (sure.id === 'yes') {
					return 'overwrite' + (a.all ? '!' : '');
				}
			}
		}

		/*
		 * Pictures the server could not convert (e.g. WebP on servers without WebP support) stayed web
		 * addresses in the clip. The browser can read them: fetched through the server (no cross-site
		 * limits), drawn smaller (at most 1200 × 1600, on white), as JPEG back into the clip. What
		 * fails keeps its web address. Returns how many went in.
		 */
		async function convertWeb(r) {
			const list = r.webImages;
			const page = String(fUrl.value || '').trim();
			const part = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
			const tc = Date.now();
			r.slow = [];
			let next = 0;
			let ready = 0;
			let sent = 0;
			let over = 0;   // converted, but the clip is full
			let batch = [];
			let sending = Promise.resolve();
			// kept on the server until the last one is there – the clip is written once (rule 2 in CollectService.php)
			const send = () => {
				const items = batch;
				batch = [];
				sending = sending.then(() => o.request('POST', '/api/collect/embed', { fileId: r.fileId, items, last: false, part })).then((x) => {
					over += x.over || 0;
					sent += x.over ? 0 : items.length;
				}, () => {
					// these keep their web addresses
				});
			};
			busy(true, tr('Converting pictures … {n} of {total}', { n: 0, total: list.length }), true);
			const worker = async () => {
				while (next < list.length) {
					const url = list[next++];
					const res = await toJpeg(url, page, false);
					if (res.data) {
						batch.push({ url, data: res.data });
						// at most about 3 MB in a request: PHP's own default takes no more than 8
						if (batch.length >= 6 || batch.reduce((n, x) => n + x.data.length, 0) > 3e6) {
							send();
						}
					} else if (res.slow) {
						r.slow.push(url);
					}
					ready++;
					busy(true, tr('Converting pictures … {n} of {total}', { n: ready, total: list.length }), true);
				}
			};
			// four at a time (1.3.5.2): most of the time is waiting for the page's server
			await Promise.all([worker(), worker(), worker(), worker()]);
			if (batch.length) {
				send();
			}
			await sending;
			r.embedTime = { convert: (Date.now() - tc) / 1000, all: 0, server: 0 };
			if (!sent) {
				return 0;
			}
			busy(true, tr('Saving the clip …'));
			const t0 = Date.now();
			let res = null;
			for (let i = 0; i < 2 && !res; i++) {
				try {
					res = await o.request('POST', '/api/collect/embed', { fileId: r.fileId, items: [], last: true, part });
				} catch (e) {
					res = null;   // once more; then they keep their web addresses, and the dialog says so
				}
			}
			// where the time of this step went: on the server, or waiting in the browser/network
			r.embedTime.all = (Date.now() - t0) / 1000;
			r.embedTime.server = (res && res.seconds) || 0;
			r.over = over + ((res && res.over) || 0);
			return (res && res.embedded) || 0;
		}

		/*
		 * The pictures that were too slow or too large, after "Saved in …" is shown (nobody waits): first the server with more
		 * time – it goes on when this window is closed –, then here what the server cannot read. The line tells how it ended.
		 */
		async function webLate(r) {
			const urls = r.late;
			const page = String(fUrl.value || '').trim();
			let got = 0;
			try {
				const res = await o.request('POST', '/api/collect/late', { fileId: r.fileId, urls, page });
				got = res.embedded || 0;
				const items = [];
				const rest = (res.left || []).slice();
				const worker = async () => {
					while (rest.length) {
						const url = rest.shift();
						const x = await toJpeg(url, page, true);
						if (x.data) {
							items.push({ url, data: x.data });
						}
					}
				};
				await Promise.all([worker(), worker(), worker()]);
				if (items.length) {
					got += (await o.request('POST', '/api/collect/embed', { fileId: r.fileId, items, last: true })).embedded || 0;
				}
			} catch (e) {
				// what is missing keeps its web address
			}
			r.images += got;
			r.webLeft += urls.length - got;
			r.late = [];
			if (st.done === r) {
				doneText.textContent = doneLine(r);
			}
			if (got) {
				announce(r);   // the list shows the clip anew
			}
		}

		/** An SVG drawn on a canvas: at least 600 points wide, it has no size of its own to lose. */
		async function svgImage(blob) {
			const u = URL.createObjectURL(blob);
			try {
				const i = new Image();
				i.src = u;
				await i.decode();
				const f = Math.max(1, 600 / (i.naturalWidth || 600));
				const c = document.createElement('canvas');
				c.width = Math.round((i.naturalWidth || 600) * f);
				c.height = Math.round((i.naturalHeight || 400) * f);
				c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
				return c;
			} finally {
				URL.revokeObjectURL(u);
			}
		}

		/** A picture of a web page as a small JPEG: {data}, or {slow: true} when it was only too slow or too large. long: with more time. */
		async function toJpeg(url, page, long) {
			const ctl = new AbortController();
			const timer = setTimeout(() => ctl.abort(), long ? 90000 : 20000);
			try {
				// the page the picture is on goes along (image servers often serve only their own pages)
				const res = await fetch(o.imageUrl(url) + (/^https?:\/\//i.test(page) ? '&page=' + encodeURIComponent(page) : '') + (long ? '&long=1' : ''), { credentials: 'same-origin', signal: ctl.signal });
				if (!res.ok) {
					return { slow: res.status === 504 || res.status === 413 };
				}
				const blob = await res.blob();
				// an SVG: createImageBitmap() refuses it in every browser, an <img> draws it (1.3.5.4)
				const bmp = await createImageBitmap(/svg/.test(blob.type) ? await svgImage(blob) : blob);
				const f = Math.min(1, PHOTO.w / bmp.width, PHOTO.h / bmp.height);
				const c = document.createElement('canvas');
				c.width = Math.max(1, Math.round(bmp.width * f));
				c.height = Math.max(1, Math.round(bmp.height * f));
				const g = c.getContext('2d');
				g.fillStyle = '#fff';
				g.fillRect(0, 0, c.width, c.height);
				g.drawImage(bmp, 0, 0, c.width, c.height);
				bmp.close();   // up to 200 pictures: the memory goes at once
				const data = c.toDataURL('image/jpeg', PHOTO.q);
				c.width = 0;
				return data.startsWith('data:image/jpeg') ? { data } : {};
			} catch (e) {
				return { slow: ctl.signal.aborted };   // else: no picture, or one this browser cannot read either
			} finally {
				clearTimeout(timer);
			}
		}

		/*
		 * Tag suggestions under the tags field (FundusTagSuggest, as in the properties): several tags with commas between
		 * them. A pick replaces the word being typed and adds ", " for the next one.
		 */
		function tagSuggest(input) {
			const box = el('div', 'fx-props-sug fx-col-tagsug');
			box.setAttribute('role', 'listbox');
			box.hidden = true;
			input.parentNode.appendChild(box);
			const parts = () => {
				const all = input.value.split(',');
				const word = all.pop().trim();
				return { done: all.map((t) => t.trim()).filter((t) => t !== ''), word };
			};
			const sug = st.tagSug = window.FundusTagSuggest({ input, box, tr, intoView: true, word: () => parts().word, have: () => parts().done, pick: (tag) => {
				const { done } = parts();
				if (!done.some((t) => t.toLowerCase() === tag.toLowerCase())) {
					done.push(tag);
				}
				input.value = done.join(', ') + ', ';
				input.setSelectionRange(input.value.length, input.value.length);
				sug.show();   // the recent ones again, for the next tag
			} });
		}

		/*
		 * The dialog changing between the form and "Saved in …" (1.2.3.13, Jo: the tall form jumped to the
		 * short note): its height glides from the old to the new, the new content fades in. Both ways
		 * ("Collect more" back to the form). Nothing while it is not shown, nor without motion wanted.
		 */
		function morphStart() {
			const sh = o.body.closest('.fa-sheet');
			if (!sh || !sh.offsetHeight || !sh.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
				return null;
			}
			return { sh, h: sh.getBoundingClientRect().height };
		}
		function morphEnd(m) {
			if (!m) {
				return;
			}
			const h = m.sh.getBoundingClientRect().height;
			const ease = 'cubic-bezier(.22, .8, .24, 1)';
			if (Math.abs(h - m.h) > 2) {
				m.sh.animate([{ height: m.h + 'px', overflow: 'hidden' }, { height: h + 'px', overflow: 'hidden' }], { duration: 340, easing: ease });
			}
			[o.body, m.sh.querySelector('.fa-sheet-foot')].forEach((x) => {
				if (x) {
					x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
				}
			});
		}

		/** What was saved, in words – every picture is counted: kept, still coming, or only a web address (1.3.5.2). */
		function doneLine(r) {
			// with the name it got (1.3.5.6, Jo): the server makes it from the title, cuts it, or adds "(1)" – one door for every
			// kind; several files at once: the folder and their names. Test ui/collect_name.js
			const many = r.names && r.names.length > 1 ? r.names : null;
			const some = many && many.length > 5 ? many.slice(0, 5) : many;
			return (many ? tr('Saved in “{folder}”: {names}.', { folder: r.folder, names: some.join(', ') + (some.length < many.length ? ' … (+' + (many.length - some.length) + ')' : '') })
				: tr('Saved in “{folder}”.', { folder: r.path || r.folder }))
				+ (r.filed ? ' ' + tr('Filed in “{path}”.', { path: r.filed }) : '')
				+ (r.fileErr ? ' ' + tr('Not filed: {error}', { error: r.fileErr }) : '')
				+ (r.pdf ? ' ' + tr('The address is a PDF: it was kept as a document, its text is found by the search.') : '')
				+ (r.images ? ' ' + (r.images === 1 ? tr('1 image kept.') : tr('{n} images kept.', { n: r.images })) : '')
				+ (r.webLeft > 0 ? ' ' + (r.webLeft === 1 ? tr('1 image could not be loaded and stays a web address.') : tr('{n} images could not be loaded and stay web addresses.', { n: r.webLeft })) : '')
				+ (r.webOver > 0 ? ' ' + tr('The page has {n} more images than one clip takes; they stay web addresses.', { n: r.webOver }) : '')
				+ (r.late && r.late.length ? ' ' + (r.late.length === 1 ? tr('1 slow picture is still being loaded – please leave this window open until then.') : tr('{n} slow pictures are still being loaded – please leave this window open until then.', { n: r.late.length })) : '')
				+ (r.teaser ? ' ' + tr('Only the teaser: the article is for subscribers. For the whole text: select all in the browser, copy, and use “Paste content” here.') : '')
				+ (st.kind === 'mail' ? mails.said(r) : '');
		}
		function done(r) {
			const mo = morphStart();
			st.done = r;
			form.hidden = true;
			doneBox.hidden = false;
			doneText.textContent = doneLine(r);
			doneText.classList.toggle('fundus-saved', !r.fileErr);   // green, as every "Saved" (1.3.2.4)
			// Where the time went (from 3 s on): sending the page, the pictures, converting, the index
			const tm = r.timing;
			doneTime.hidden = !(tm && r.seconds >= 3);
			if (!doneTime.hidden) {
				const f = (x) => (Math.round(x * 10) / 10).toLocaleString();
				doneTime.textContent = tr('Took {s} s: sending {t} s · pictures {p} s · page {c} s · file {w} s · index {i} s · rest {o} s', {
					s: f(r.seconds), t: f(Math.max(0, r.seconds - tm.server - (r.embedTime ? r.embedTime.convert + r.embedTime.all : 0))), p: f(tm.pictures), c: f(tm.page), w: f(tm.file || 0), i: f(tm.index), o: f(tm.other),
				}) + (r.embedTime ? ' · ' + tr('pictures in the browser {c} s, saving them {s} s (server {v} s)', { c: f(r.embedTime.convert), s: f(r.embedTime.all), v: f(r.embedTime.server) }) : '');
			}
			o.save.textContent = tr('Done');
			o.cancel.hidden = true;
			doneMore.hidden = st.kind === 'mail';   // the mails are those chosen: nothing more to fill in here
			if (o.saved) {
				o.saved(r);
			}
			announce(r);
			doneOpen.focus();
			morphEnd(mo);
			if (r.late && r.late.length) {
				webLate(r);
			}
		}

		doneOpen.addEventListener('click', () => {
			const r = st.done;
			if (!r) {
				return;
			}
			close(true);
			o.openFile({
				fileId: r.fileId, name: r.name, path: r.path, type: /\.md$/i.test(r.name) ? 'clip' : /\.pdf$/i.test(r.name) ? 'pdf' : /\.(docx?|xlsx?|pptx?|odt|ods|odp|rtf)$/i.test(r.name) ? 'office' : 'other',
				mime: /\.md$/i.test(r.name) ? 'text/markdown' : /\.pdf$/i.test(r.name) ? 'application/pdf' : '', size: 0, mtime: Math.floor(Date.now() / 1000),
			});
		});
		doneMore.addEventListener('click', () => reset(false));

		/* Empty form; the folder, the tags and the kind stay as they were. */
		function reset(all) {
			const mo = st.done ? morphStart() : null;   // from "Saved in …" back to the form
			st.done = null;
			mmStop();   // a new, empty note (MiniMark starts again when the kind is "note")
			mm.failed = !o.minimark;
			mm.retried = false;
			closeAsk();
			[fUrl, fText, fTitle, fNote].forEach((n) => {
				n.value = '';
			});
			st.uploads = [];
			st.docName = '';
			st.importing = null;
			st.photos = [];
			st.photoMd = null;
			st.photoTitle = '';
			st.browser = null;
			st.pageTitle = '';
			dropPaste();
			renderChosen();
			form.hidden = false;
			doneBox.hidden = true;
			saveLabel();
			o.cancel.hidden = false;
			busy(false);
			setMsg('');
			if (all) {
				mInput.value = '';
				fTags.value = '';
			}
			setKind(st.kind);
			fold(false);   // a new clip: Art, Ordner, Tags open
			focusFirst();
			morphEnd(mo);
		}

		function focusFirst() {
			const first = { note: fText, link: fUrl, clip: fText, page: fUrl, full: fUrl, doc: docBtn, photo: photoBtn, mail: null }[st.kind];
			// Not on touch devices right away: the keyboard would cover the sheet while it opens.
			if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
				return;
			}
			foldQuiet = Date.now() + 700;   // the dialog's own first focus keeps Art, Ordner, Tags open
			if (mmUse() && mm.fr) {
				if (mm.ready) {
					mmPost({ focus: true });
				}
				return;
			}
			if (first) {
				setTimeout(() => first.focus(), 50);
			}
		}

		function open(preset) {
			const p = preset || {};
			window.FundusTags.get();   // the tag list ready before the field is reached
			if (st.kind === 'mail') {
				st.kind = st.kindWas || 'page';
			}
			reset(false);
			if (p.html) {
				st.browser = { html: p.html, selection: p.text || '', pages: Array.isArray(p.pages) ? p.pages : [] };
			}
			st.pageUrl = String(p.url || '').trim();   // the address that title belongs to
			st.pageTitle = p.pageTitle || '';   // the shared page's title, for pasted content
			if (p.kind) {
				setKind(p.kind, p.keepKind);
			}
			// "Ordner einordnen": the binders anew; standing in the filing, its place preset (1.2.7.58)
			if (st.kind === 'file' && filing) {
				filing.open(p.folder || '', p.target || 0);
			}
			['url', 'text', 'title', 'note'].forEach((k) => {
				if (p[k]) {
					({ url: fUrl, text: fText, title: fTitle, note: fNote })[k].value = p[k];
				}
			});
			st.folderAuto = true;   // a new dialog: the folder follows the web address again
			if (p.file) {
				// A file from Nextcloud to convert into a clip (share sheet "Convert into a clip"): kind "document",
				// converted by MiniMark, saved next to the file. The kind and mode chosen by hand stay remembered.
				let keep = null;
				try {
					keep = [localStorage.getItem(KIND_KEY), localStorage.getItem(DOCMODE_KEY)];
				} catch (e) {
					keep = null;
				}
				const photo = PHOTO_FILE.test(p.file.name || '') || /^image\//.test(p.file.type || '');
				if (!photo && st.docMode !== 'clip') {
					st.docMode = 'clip';
					if (mm.fr) {
						mmStop();
					}
				}
				setKind(photo ? 'photo' : 'doc');
				if (photo) {
					photosAdd([p.file]);   // a photo from Nextcloud: kind "Photos" with this one
				} else {
					st.uploads = [p.file];
					st.docName = p.file.name;
					st.importing = null;
					renderChosen();
				}
				if (p.folder) {
					st.folderAuto = false;
					mInput.value = p.folder;
				}
				try {
					if (keep) {
						keep[0] === null ? localStorage.removeItem(KIND_KEY) : localStorage.setItem(KIND_KEY, keep[0]);
						keep[1] === null ? localStorage.removeItem(DOCMODE_KEY) : localStorage.setItem(DOCMODE_KEY, keep[1]);
					}
				} catch (e) {
					// as it is
				}
			}
			if (p.kind === 'note' && (p.text || p.html) && mmUse() && o.minimark) {
				// a note written in MiniMark: the dropped text goes in there (1.1.2.16, Jo – it stayed empty)
				st.noteFile = p.html ? new File([p.html], 'Note.html', { type: 'text/html' }) : new File([p.text], 'Note.txt', { type: 'text/plain' });
				st.importing = null;
			}
			if (p.mails && mails) {
				mails.set(p.mails);
				setKind('mail', false);
				fTitle.value = p.mails.length === 1 ? p.mails[0].name || p.mails[0].title || '' : '';   // its subject, as with several
				st.mailsAsked = true;   // "Collect" tapped before the answer waits for it, as for the folder below
				mails.askUrls().then(() => {
					st.mailsAsked = false;
					if (st.kind === 'mail') {
						suggestFolder();
					}
				});
			}
			if (p.docs) {
				// files dropped on the window (1.1.2.15): kind "Document" with them
				setKind('doc');
				docsAdd(p.docs);
			}
			if (p.photos) {
				// photos shared to the app (Android)
				setKind('photo');
				if (p.photos.length) {
					photosAdd(p.photos);
				}
			}
			suggestFolder();
			suggestTitle();
			o.show(true);
			shown = true;
			loadFolders(false);
			bpLoad();   // the filing binders for documents (1.2.7.3)
			focusFirst();
			if ((p.file && st.kind !== 'photo') || st.noteFile) {
				mmImportNow();   // at once if MiniMark is ready, else when it reports ready
			}
		}

		/**
		 * Closes the dialog; a note with text asks first ("Discard note?") unless force.
		 * Resolves true when closed.
		 */
		async function close(force) {
			hideList();
			if (force !== true && askBox && !askBox.hidden) {
				return false;
			}
			if (force !== true && await hasNote()) {
				askDiscard();
				return false;
			}
			closeAsk();
			mmStop();
			o.show(false);
			shown = false;
			return true;
		}
		let shown = false;

		/**
		 * Something dropped on the window (1.1.2.15, Jo): files – only pictures go to "Photos", any other
		 * to "Document" –, a web address to "Link", text to "Note". With the dialog open on the fitting
		 * kind it is added there (what is filled in stays); else the dialog opens with it.
		 */
		function drop(d) {
			const files = (d.files || []).filter((f) => f && f.size !== undefined);
			if (files.length) {
				const photos = files.every((f) => PHOTO_FILE.test(f.name || '') || /^image\//.test(f.type || ''));
				if (shown && st.kind === (photos ? 'photo' : 'doc')) {
					photos ? photosAdd(files) : docsAdd(files);
					return;
				}
				open(photos ? { photos: files } : { docs: files });
				return;
			}
			const url = String(d.url || '').trim();
			if (url) {
				if (shown && ['link', 'page', 'full', 'clip'].includes(st.kind)) {
					fUrl.value = url;
					fUrl.dispatchEvent(new Event('input', { bubbles: true }));
					return;
				}
				open({ kind: 'link', url, title: d.title || '' });
				return;
			}
			const text = String(d.text || '').trim();
			if (text) {
				open({ kind: 'note', text, html: d.html || '' });
			}
		}

		// A web address typed or pasted: the folder follows it (while it is still the suggestion)
		let urlTimer = null;
		fUrl.addEventListener('input', () => {
			clearTimeout(urlTimer);
			urlTimer = setTimeout(suggestFolder, 300);
			suggestTitle();
		});
		fText.addEventListener('input', suggestTitle);
		o.save.addEventListener('click', submit);
		o.cancel.addEventListener('click', () => close());
		// Enter in a one-line field collects (not in the folder field: that picks from its list)
		[fUrl, fTitle, fTags].forEach((n) => n.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				submit();
			}
		}));
		// ⌘/Ctrl + Enter anywhere in the dialog collects
		o.body.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				submit();
			}
		});
		setKind(st.kind);

		return {
			open,
			close,
			drop,
			/** False when closing would throw away a note (swiping down: the sheet springs back, close() asks). */
			canClose: async () => !(await hasNote()),
			/** Esc: first the question or the folder list, then the dialog. True when handled. */
			escape() {
				if (st.tagSug && st.tagSug.isOpen()) {
					st.tagSug.hide();
					return true;
				}
				if (askBox && !askBox.hidden) {
					closeAsk();
					return true;
				}
				if (!mList.hidden) {
					hideList();
					return true;
				}
				return false;
			},
		};
	};

