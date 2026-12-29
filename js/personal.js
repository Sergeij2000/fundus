/*
 * Personal settings → Fundus (1.1.1.97): the user's own text recognition – switch, folders to
 * recognise in and folders to leave out. Each change is saved at once (text fields when left
 * or with Enter), as on the admin page.
 */
(function () {
	'use strict';
	/*
	 * "Never file" of the user's own is on its way out (1.3.5.12, Jo): since private folders stand only in the binder
	 * "Private" (1.3.5.11), nobody needs it for private things, and beside "Private folders" the two were mixed up. Rules:
	 *  1. The field is there only while the list holds a folder. Emptied, it is gone for good; new accounts never see it.
	 *  2. An update neither empties the list (what lies there would suddenly stand in the filing) nor makes the folders
	 *     private (they would vanish from list and search). What was entered goes on working until the user takes it out.
	 *  3. A filing imported from an older file may bring a list with it: then the field is there again.
	 *  4. The administrator's list stays. It is told in the filing's part of this page, not in the private area.
	 * It stands in the private area (1.2.7.94, Jo) but is a change to the filing: the filing's editor below saves it (numbers
	 * and tree anew), and tells what it was given. save(folders) → Promise(ok); show(list).
	 * Test: tests/ui/never_ui.js.
	 */
	const neverDoor = { save: null, show: null, again: null };

	/*
	 * The private area (1.2.7.86, Jo): the password, the private folders and the time until it locks again. Folders and
	 * time can be changed only while it is unlocked (or before a PIN is set) – else anybody at an unlocked
	 * computer could take a folder out of it.
	 */
	function privateStart() {
		const root = document.getElementById('fundus-private');
		if (!root) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const $ = (id) => document.getElementById(id);
		const msg = $('fundus-pv-msg');
		const url = (path) => window.OC.generateUrl('/apps/fundus' + path);
		const call = async (method, path, body) => {
			const r = await fetch(url(path), {
				method, credentials: 'same-origin',
				headers: Object.assign({ requesttoken: window.OC.requestToken, Accept: 'application/json' }, body ? { 'Content-Type': 'application/json' } : {}),
				body: body ? JSON.stringify(body) : undefined,
			});
			const j = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error((j && j.error) || ('HTTP ' + r.status));
			}
			return j;
		};
		const why = (m) => {
			const [w, n] = String(m || '').split(':');
			const secs = parseInt(n, 10) || 0;
			const wait = secs > 90 ? t('{n} minutes', { n: String(Math.ceil(secs / 60)) }) : t('{n} seconds', { n: String(secs) });
			if (w === 'wait') {
				return t('Too many wrong passwords – please wait {time}.', { time: wait });
			}
			if (w === 'pin') {
				return secs > 0 ? t('Wrong password. Too many wrong ones – please wait {time}.', { time: wait }) : t('Wrong password.');
			}
			if (w === 'password') {
				return t('Wrong password.');
			}
			if (w === 'locked') {
				return t('Unlock the private area first.');
			}
			return t('That did not work ({error}).', { error: String(m || '') });
		};
		let s = null;
		const folders = window.FundusFolderField ? window.FundusFolderField({
			t, label: t('Private folders'), placeholder: t('e.g. /Health; /Private – separated by ;'),
			hint: t('Separate several folders with “;”. Everything in these folders and below them is private – files added later too. Fundus shows it only in the filing binder “Private”, which stands in the filing while the private area is unlocked: a tab for each folder entered here, below it one for each subfolder. In the list, the search and all other binders it does not appear.'),
			onChange: async (list) => {
				try {
					draw(await call('POST', '/api/private', { folders: list }));
					msg.textContent = t('Saved.');
				} catch (e) {
					await load();   // e.g. locked meanwhile: hidden here too
					msg.textContent = why(e.message);
				}
			},
		}) : null;
		if (folders) {
			$('fundus-pv-folders').append(folders.el);
		}
		// folders never filed (1.2.7.41), the user's own: only while there are any (rules at neverDoor)
		const neverBox = $('fundus-bd-never');
		const never = neverBox && window.FundusFolderField ? window.FundusFolderField({
			t,
			label: t('Never file'),
			placeholder: t('e.g. /Projekte/Quelltext/node_modules – separated by ;'),
			hint: t('What lies in these folders (and below) is in no binder and not in the inbox – except in a binder whose rules name the folder. The list and the search still show it. For private things use “Private folders”. This field disappears once it is empty.'),
			onChange: async (list) => {
				msg.textContent = t('Saving …');
				const ok = neverDoor.save ? await neverDoor.save(list) : false;
				msg.textContent = ok ? t('Saved.') : t('That was not saved.');
				if (!ok) {
					await load();
				}
			},
		}) : null;
		if (never) {
			neverBox.append(never.el);
		}
		neverDoor.show = (list) => {
			if (never) {
				never.set(list || []);
				neverBox.hidden = !(list || []).length;
			}
		};
		const load = () => call('GET', '/api/private').then(draw).catch((e) => {
			msg.textContent = why(e.message);
		});
		// is it still open? Drawn anew only when it locked meanwhile – never over what is being typed
		let lockTimer = 0;
		const follow = () => call('GET', '/api/private').then((v) => {
			if (!s || v.open !== s.open || v.pin !== s.pin) {
				draw(v);
				msg.textContent = v.pin && !v.open ? t('Locked on this device.') : '';
			} else {
				s.until = v.until;
				lockSoon();
			}
		}).catch(() => {});
		const lockSoon = () => {
			clearTimeout(lockTimer);
			if (s.pin && s.open && s.until) {
				lockTimer = setTimeout(follow, Math.min(3600, Math.max(1, s.until - Date.now() / 1000 + 1)) * 1000);
			}
		};
		const minutes = $('fundus-pv-minutes');
		let stood = null;   // password and folders as last seen: the filing depends on them
		function draw(v) {
			s = v;
			if (!s) {
				return;
			}
			const free = !s.pin || s.open;   // changes allowed
			$('fundus-pv-state').textContent = !s.pin ? t('Off – no password set yet. Set one to switch the private area on.')
				: (s.open ? t('On – unlocked on this device.') : t('On – locked.'))
				+ (s.marked ? ' ' + (s.marked === 1 ? t('1 file marked private.') : t('{n} files marked private.', { n: String(s.marked) })) : '');
			// locked: only the way to unlock – nothing of what is private, nothing to change (1.2.7.94, Jo)
			$('fundus-pv-open').hidden = !free;
			$('fundus-pv-pin').hidden = !free;
			$('fundus-pv-pin').textContent = s.pin ? t('Change password …') : t('Set password …');
			$('fundus-pv-unlock').hidden = !s.pin || s.open;
			$('fundus-pv-lock').hidden = !s.pin || !s.open;
			$('fundus-pv-forget').hidden = !s.pin;
			if (folders) {
				folders.set(s.folders || []);
			}
			neverDoor.show(s.never);
			const now = JSON.stringify([s.pin, s.open, s.folders]);
			if (stood !== null && stood !== now && neverDoor.again) {
				neverDoor.again();   // counted anew
			}
			stood = now;
			minutes.value = String(s.minutes || 10);
			// it locks by itself while this page stands open: then hidden here too
			lockSoon();
		}
		const ask = (o) => window.FundusAsk(Object.assign({ cancel: t('Cancel') }, o));
		const pwInput = (label) => ({ value: '', placeholder: label, label });
		$('fundus-pv-unlock').addEventListener('click', () => ask({
			title: t('Private area'), input: pwInput(t('Password')), password: true, ok: t('Unlock'),
			verify: async (pin) => {
				if (!pin) {
					return t('Please enter your password.');
				}
				try {
					await call('POST', '/api/private/unlock', { pin });
					draw(await call('GET', '/api/private'));
					return '';
				} catch (e) {
					return why(e.message);
				}
			},
		}));
		// locked again right here, e.g. after changing the PIN (1.2.7.91, Jo)
		$('fundus-pv-lock').addEventListener('click', async () => {
			try {
				await call('POST', '/api/private/lock');
				draw(await call('GET', '/api/private'));
				msg.textContent = t('Locked on this device.');
			} catch (e) {
				msg.textContent = why(e.message);
			}
		});
		$('fundus-pv-pin').addEventListener('click', async () => {
			let old = '';
			if (s && s.pin) {
				const a = await ask({
					title: t('Change password'), text: t('Enter your current password first.'), input: pwInput(t('Current password')), password: true, ok: t('Next'),
					verify: async (v) => {
						if (!v) {
							return t('Please enter your password.');
						}
						try {
							// checked right here (1.2.7.93) – before, a wrong one was only told after the new one, below the wrong field
							await call('POST', '/api/private/unlock', { pin: v });
							draw(await call('GET', '/api/private'));
							return '';
						} catch (e) {
							return why(e.message);
						}
					},
				});
				if (!a.ok) {
					return;
				}
				old = a.value;
			}
			let first = '';
			const b = await ask({
				title: s && s.pin ? t('Change password') : t('Set password'),
				text: t('At least 4 characters – letters, digits, anything. Fundus asks for it to unlock the private area.'),
				input: pwInput(t('New password')), password: true, ok: t('Next'),
				verify: async (v) => {
					if ([...v].length < 4) {
						return t('At least 4 characters, please.');
					}
					return new TextEncoder().encode(v).length > 72 ? t('That password is too long.') : '';   // as on the server
				},
			});
			if (!b.ok) {
				return;
			}
			first = b.value;
			const c = await ask({
				title: s && s.pin ? t('Change password') : t('Set password'),
				text: t('Enter the new password once more.'),
				input: pwInput(t('New password')), password: true, ok: t('Save'),
				verify: async (v) => {
					if (v !== first) {
						return t('The two passwords are not the same.');
					}
					try {
						draw(await call('POST', '/api/private/pin', { old, pin: v }));
						return '';
					} catch (e) {
						return why(e.message);
					}
				},
			});
			if (c.ok) {
				msg.textContent = t('Password saved. The private area is on – and unlocked on this device for now.');
			}
		});
		$('fundus-pv-forget').addEventListener('click', async () => {
			const a = await ask({
				title: t('Password forgotten?'),
				text: t('With your Nextcloud password, the private area’s password is removed. Your private folders and marks stay, but the private area is off until you set a new one.'),
				input: { value: '', placeholder: t('Nextcloud password'), label: t('Nextcloud password') }, password: 'nextcloud', ok: t('Remove password'), danger: true,
				verify: async (v) => {
					if (!v) {
						return t('Please enter your password.');
					}
					try {
						draw(await call('POST', '/api/private/forget', { password: v }));
						return '';
					} catch (e) {
						return why(e.message);
					}
				},
			});
			if (a.ok) {
				msg.textContent = t('Password removed. Set a new one to switch the private area on again.');
			}
		});
		minutes.addEventListener('change', async () => {
			try {
				draw(await call('POST', '/api/private', { minutes: parseInt(minutes.value, 10) }));
				msg.textContent = t('Saved.');
			} catch (e) {
				await load();
				msg.textContent = why(e.message);
			}
		});
		// back from another tab or a sleeping computer: the timer above may not have run
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden && s && s.pin && s.open) {
				follow();
			}
		});
		load();
	}

	function start() {
		privateStart();
		netStart();
		mailStart();
		binderStart();
		const root = document.getElementById('fundus-my-ocr');
		if (!root) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const msg = document.getElementById('fundus-my-msg');
		const on = document.getElementById('fundus-my-on');
		const sub = document.getElementById('fundus-my-sub');
		const over = document.getElementById('fundus-my-over');
		const draw = () => sub.classList.toggle('fundus-off', !on.checked);
		const show = (back) => {
			on.checked = !!back.on;
			over.checked = !!back.oversample;
			document.getElementById('fundus-my-folders').value = (back.folders || ['/']).join('; ');
			document.getElementById('fundus-my-skip').value = (back.skip || []).join('; ');
			root.querySelectorAll('input[type=text]').forEach((el) => {
				el.dataset.saved = el.value.trim();
			});
			draw();
		};
		let chain = Promise.resolve();
		const save = (el) => {
			const name = el.dataset.name;
			const value = el.type === 'checkbox' ? el.checked : el.value;
			if (el.type !== 'checkbox' && el.value.trim() === el.dataset.saved) {
				return;
			}
			draw();
			// one after the other, in the order made
			chain = chain.then(async () => {
				msg.textContent = t('Saving …');
				try {
					const r = await fetch(window.OC.generateUrl('/apps/fundus/api/ocr/me'), {
						method: 'POST',
						credentials: 'same-origin',
						headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken },
						body: JSON.stringify({ [name]: value }),
					});
					const back = await r.json().catch(() => ({}));
					if (!r.ok) {
						throw new Error(back.error || ('HTTP ' + r.status));
					}
					show(back);
					msg.textContent = t('Saved');
				} catch (e) {
					msg.textContent = e.message === 'invalid folder' ? t('This folder name is not possible.')
						: e.message === 'root not allowed' ? t('/ cannot be left out – to recognise nothing, switch it off above.')
							: t('Could not be saved.');
					if (el.type === 'checkbox') {
						el.checked = !el.checked;
						draw();
					}
				}
			});
		};
		on.addEventListener('change', () => save(on));
		over.addEventListener('change', () => save(over));
		root.querySelectorAll('input[type=text]').forEach((el) => {
			el.dataset.saved = el.value.trim();
			el.addEventListener('change', () => save(el));
			el.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					save(el);
				}
			});
		});
		draw();
	}
	/*
	 * Place names for photos and album covers from the internet (1.1.1.127, before in the app's account
	 * dialog): two switches saved at once, and for covers the numbers with the albums without a match
	 * (search again, take over, exclude – as before in the account dialog).
	 */
	function netStart() {
		const root = document.getElementById('fundus-net');
		if (!root) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const tr = t;
		const msg = document.getElementById('fundus-net-msg');
		const fmtN = (n) => Number(n || 0).toLocaleString();
		let hideT = 0;
		const toast = (text) => {
			msg.textContent = text;
			clearTimeout(hideT);
			hideT = setTimeout(() => {
				msg.textContent = '';
			}, 5000);
		};
		const url = (path) => window.OC.generateUrl('/apps/fundus' + path);
		const apiGet = async (path) => {
			const r = await fetch(url(path), { credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken, Accept: 'application/json' } });
			if (!r.ok) {
				throw new Error('HTTP ' + r.status);
			}
			return r.json();
		};
		const apiPost = async (path, body) => {
			const r = await fetch(url(path), {
				method: 'POST', credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken, Accept: 'application/json' },
				body: JSON.stringify(body),
			});
			if (!r.ok) {
				throw new Error('HTTP ' + r.status);
			}
			return r.json().catch(() => ({}));
		};
		// one request after the other, in the order made
		let chain = Promise.resolve();
		const queue = (fn) => {
			const p = chain.then(fn);
			chain = p.catch(() => {});
			return p;
		};
		['fundus-my-geo', 'fundus-my-covers'].forEach((id) => {
			const cb = document.getElementById(id);
			const key = cb.dataset.url;
			cb.addEventListener('change', async () => {
				const on = cb.checked;
				root.dataset[key === 'geocode' ? 'geocode' : 'covers'] = on ? '1' : '0';
				msg.textContent = t('Saving …');
				try {
					await queue(() => apiPost('/api/' + key, { on }));
					toast(t('Saved'));
				} catch (e) {
					cb.checked = !on;
					root.dataset[key === 'geocode' ? 'geocode' : 'covers'] = on ? '0' : '1';
					toast(t('Could not be saved.'));
				}
				if (key === 'covers') {
					covStats();
				}
			});
		});
		async function covStats(keepOpen) {
			const box = document.getElementById('fundus-covstats');
			if (!box) {
				return;
			}
			if (keepOpen !== true) {
				// the dialog opens with the list closed – at once, not only when the numbers are back
				box.querySelectorAll('.fa-covstats-list').forEach((l) => {
					l.hidden = true;
				});
				box.querySelectorAll('.fa-covstats-more').forEach((b) => b.setAttribute('aria-expanded', 'false'));
			}
			if (root.dataset.covers !== '1') {
				box.hidden = true;
				return;
			}
			let d;
			try {
				d = await apiGet('/api/covers');
			} catch (e) {
				box.hidden = true;
				return;
			}
			if (!d || !d.on) {
				box.hidden = true;
				return;
			}
			box.textContent = '';
			const line = document.createElement('p');
			line.className = 'fa-langhint fa-covstats-line';
			const cnt = { miss: d.miss, off: d.off, open: d.open, ok: d.ok };
			const okEl = document.createElement('span');   // changes when a cover is taken over (1.1.1.55)
			line.append(okEl, ' · ');
			const list = document.createElement('div');
			list.className = 'fa-covstats-list fundus-scrollbox';
			list.hidden = keepOpen !== true;
			if (d.miss > 0) {
				const more = document.createElement('button');
				more.type = 'button';
				more.className = 'fa-covstats-more';
				more.textContent = tr('{n} without a match', { n: fmtN(d.miss) });
				more.fxCount = () => {
					more.textContent = tr('{n} without a match', { n: fmtN(cnt.miss) });
				};
				more.setAttribute('aria-expanded', list.hidden ? 'false' : 'true');
				more.addEventListener('click', () => {
					list.hidden = !list.hidden;
					more.setAttribute('aria-expanded', list.hidden ? 'false' : 'true');
				});
				line.append(more);
			} else {
				line.append(tr('{n} without a match', { n: '0' }));
			}
			const waitEl = document.createElement('span');
			line.append(' · ', waitEl);
			// the excluded albums (1.1.1.25): a tap lists them, each can be taken back into the search
			const offList = document.createElement('div');
			offList.className = 'fa-covstats-list fundus-scrollbox';
			offList.hidden = true;
			const offSep = document.createElement('span');
			const offEl = document.createElement('button');
			offEl.type = 'button';
			offEl.className = 'fa-covstats-more';
			offEl.setAttribute('aria-expanded', 'false');
			offEl.addEventListener('click', () => {
				offList.hidden = !offList.hidden;
				offEl.setAttribute('aria-expanded', offList.hidden ? 'false' : 'true');
			});
			// all albums without a match asked for again in the next runs (1.1.1.28, Jo: after the search
			// was improved) – faint when there are none
			const allBtn = document.createElement('button');
			allBtn.type = 'button';
			allBtn.className = 'fa-covstats-again fa-covstats-all';
			allBtn.textContent = tr('Search all again');
			allBtn.title = tr('Search all without a match again');
			allBtn.setAttribute('aria-label', allBtn.title);
			allBtn.addEventListener('click', () => {
				if (!cnt.miss) {
					return;
				}
				// at once (1.1.1.51): all of them count as waiting, the list of misses is empty; sent in
				// order; once nothing waits the numbers as the server has them (also after a refusal)
				const n = cnt.miss;
				cnt.open += n;
				cnt.miss = 0;
				list.textContent = '';
				list.hidden = true;
				const more = line.querySelector('.fa-covstats-more');
				if (more && more.fxCount) {
					more.fxCount();
					more.setAttribute('aria-expanded', 'false');
				}
				offDraw();
				toast(tr('{n} albums will be searched again', { n: fmtN(n) }));
				queue(() => apiPost('/api/covers/retryall', {})).then(() => covStats(false))
					.catch(() => toast(tr('No connection to the server.')));
			});
			const offDraw = () => {
				okEl.textContent = tr('{n} loaded', { n: fmtN(cnt.ok) });
				allBtn.disabled = !cnt.miss;
				waitEl.textContent = tr('{n} waiting', { n: fmtN(cnt.open) });
				offSep.textContent = cnt.off ? ' · ' : '';
				offEl.hidden = !cnt.off;
				offEl.textContent = tr('{n} excluded', { n: fmtN(cnt.off) });
				if (!cnt.off) {
					offList.hidden = true;
				}
			};
			line.append(offSep, offEl);
			const offRow = (m) => {
				const row = document.createElement('div');
				row.className = 'fa-covstats-row';
				const name = document.createElement('span');
				name.className = 'fa-covstats-name';
				name.textContent = m.artist + ' · ' + m.album;
				const back = document.createElement('button');
				back.type = 'button';
				back.className = 'fa-covstats-again';
				back.textContent = tr('Search again');
				back.addEventListener('click', async () => {
					// at once: the row goes, it counts as waiting – the next run asks for it
					const next = row.nextSibling;
					row.remove();
					cnt.off--;
					cnt.open++;
					offDraw();
					toast(tr('Album taken back into the search'));
					try {
						await queue(() => apiPost('/api/covers/include', { k: m.k }));
					} catch (e) {
						offList.insertBefore(row, next && next.parentNode === offList ? next : null);
						cnt.off++;
						cnt.open--;
						offDraw();
						toast(tr('No connection to the server.'));
					}
				});
				row.append(name, back);
				return row;
			};
			(d.offs || []).forEach((m) => offList.appendChild(offRow(m)));
			offDraw();
			(d.misses || []).forEach((m) => {
				const row = document.createElement('div');
				row.className = 'fa-covstats-row';
				const name = document.createElement('span');
				name.className = 'fa-covstats-name';
				name.textContent = m.artist + ' · ' + m.album;
				name.title = name.textContent;
				if (m.hint) {
					// the closest answer of a service (1.1.1.34): what it knows the album as
					const hint = document.createElement('span');
					hint.className = 'fa-covstats-hint';
					hint.textContent = m.hint;
					hint.title = tr('Closest answer of the cover services') + ': ' + m.hint;
					name.appendChild(hint);
				}
				const again = document.createElement('button');
				again.type = 'button';
				again.className = 'fa-covstats-again';
				again.textContent = tr('Search again');
				again.addEventListener('click', async () => {
					again.disabled = true;
					again.textContent = tr('Searching …');
					let r = 'error';   // only when the request itself failed
					try {
						r = (await apiPost('/api/covers/retry', { k: m.k })).status || 'busy';
					} catch (e) {
						r = 'error';
					}
					again.textContent = r === 'ok' ? tr('Cover found') : r === 'miss' ? tr('No match')
						: r === 'busy' ? tr('The cover services are busy') : r === 'gone' ? tr('Album not found')
						: r === 'blocked' ? tr('Switched off by the administrator') : tr('No connection to the server.');
					again.classList.toggle('fa-on', r === 'ok');
					again.disabled = r === 'ok';
					if (r !== 'ok') {
						setTimeout(() => {
							again.disabled = false;
							again.textContent = tr('Search again');
						}, 4000);
					}
				});
				// left out of the search for good (1.1.1.14): tap, then tap again to confirm
				const off = document.createElement('button');
				off.type = 'button';
				off.className = 'fa-covstats-again fa-covstats-off';
				off.textContent = tr('Exclude');
				let armed = 0;
				off.addEventListener('click', async () => {
					if (!armed) {
						off.textContent = tr('Really exclude?');
						off.classList.add('fa-armed');
						armed = setTimeout(() => {
							armed = 0;
							off.textContent = tr('Exclude');
							off.classList.remove('fa-armed');
						}, 4000);
						return;
					}
					clearTimeout(armed);
					// at once, like deleting a clip (Jo): the row goes, the numbers change, the server is
					// told meanwhile – back as it was if it cannot be reached
					const next = row.nextSibling;
					row.remove();
					cnt.miss--;
					cnt.off++;
					offDraw();
					const more = line.querySelector('.fa-covstats-more');
					if (more && more.fxCount) {
						more.fxCount();
					}
					toast(tr('Album excluded'));
					const offR = offRow(m);
					offList.appendChild(offR);
					try {
						await queue(() => apiPost('/api/covers/exclude', { k: m.k }));
					} catch (e) {
						offR.remove();
						list.insertBefore(row, next && next.parentNode === list ? next : null);
						cnt.miss++;
						cnt.off--;
						offDraw();
						if (more && more.fxCount) {
							more.fxCount();
						}
						off.textContent = tr('Exclude');
						off.classList.remove('fa-armed');
						armed = 0;
						toast(tr('No connection to the server.'));
					}
				});
				// the closest answer taken as the cover by hand (1.1.1.55, Jo): at once the row goes and the
				// numbers change; the server fetches the picture meanwhile – back as it was if it cannot
				const take = document.createElement('button');
				take.type = 'button';
				take.className = 'fa-covstats-again fa-covstats-take';
				take.textContent = tr('Take over');
				take.title = tr('Take the closest answer as the album cover');
				take.hidden = !m.take;
				take.addEventListener('click', () => {
					const next = row.nextSibling;
					row.remove();
					cnt.miss--;
					cnt.ok++;
					offDraw();
					const more = line.querySelector('.fa-covstats-more');
					if (more && more.fxCount) {
						more.fxCount();
					}
					toast(tr('Cover taken over'));
					const back = (msg) => {
						list.insertBefore(row, next && next.parentNode === list ? next : null);
						cnt.miss++;
						cnt.ok--;
						offDraw();
						if (more && more.fxCount) {
							more.fxCount();
						}
						toast(msg);
					};
					queue(() => apiPost('/api/covers/take', { k: m.k })).then((r) => {
						const st2 = (r && r.status) || 'busy';
						if (st2 !== 'ok') {
							back(st2 === 'miss' ? tr('No picture to take over') : st2 === 'gone' ? tr('Album not found')
								: st2 === 'blocked' ? tr('Switched off by the administrator') : tr('The cover services are busy'));
						}
					}).catch(() => back(tr('No connection to the server.')));
				});
				row.append(name, take, again, off);
				list.appendChild(row);
			});
			line.append(allBtn);   // at the end of the numbers line (1.1.1.29)
			box.append(line, list, offList);
			box.hidden = false;
		}

		covStats();
	}
	/*
	 * Mail accounts (1.1.1.120): the list with how far each is indexed, "Add account", and the form
	 * with "Fetch folder list" – which signs in and offers the folders to index (inbox and sent mails
	 * chosen). Deleting asks for a second click.
	 */
	function mailStart() {
		const root = document.getElementById('fundus-mail');
		if (!root) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const n = (x) => Number(x || 0).toLocaleString();
		const msg = document.getElementById('fundus-mail-msg');
		const list = document.getElementById('fundus-mail-list');
		const form = document.getElementById('fundus-mail-form');
		const sec = document.getElementById('fundus-mail-security');
		const port = document.getElementById('fundus-mail-port');
		const fbox = document.getElementById('fundus-mail-folders');
		const flist = document.getElementById('fundus-mail-folderlist');
		let accounts = [];
		try {
			accounts = JSON.parse(root.dataset.accounts || '[]');
		} catch (e) {
			accounts = [];
		}
		let editing = null;   // the account being changed, null: a new one
		const call = async (path, body) => {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/mail/' + path), {
				method: body === undefined ? 'GET' : 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken },
				body: body === undefined ? undefined : JSON.stringify(body),
			});
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || ('HTTP ' + r.status));
			}
			return back;
		};
		const words = (e) => {
			const s = String(e.message || e);
			if (/imap login/.test(s)) {
				return t('The mail server refused the sign-in: {msg}', { msg: s.replace(/^imap login: (sign-in refused: )?/, '') });
			}
			if (/imap connect/.test(s)) {
				return t('No connection to the mail server: {msg}', { msg: s.replace(/^imap connect: /, '') });
			}
			const known = { 'invalid server': t('This server name is not possible.'), 'invalid port': t('This port is not possible.'),
				'user missing': t('Please enter the user name.'), 'password missing': t('Please enter the password.') };
			return known[s] || t('Could not be saved.') + ' (' + s + ')';
		};
		let removed = 0;   // an answer asked for before it does not bring an account back
		const draw = () => {
			list.textContent = '';
			accounts.forEach((a) => {
				const row = document.createElement('div');
				row.className = 'fundus-mail-acct';
				const head = document.createElement('div');
				head.className = 'fundus-mail-acct-head';
				const name = document.createElement('strong');
				name.textContent = a.label;
				const who = document.createElement('span');
				who.className = 'fundus-mail-acct-who';
				who.textContent = a.username + ' · ' + a.host + (a.days > 0 ? ' · ' + t('last {n} days', { n: a.days }) : '');
				head.append(name, who);
				const st = document.createElement('div');
				st.className = 'fundus-admin-hint';
				if (a.error) {
					st.classList.add('fundus-mail-err');
					st.textContent = t('Problem: {msg}', { msg: a.error });
				} else if (!a.enabled) {
					st.textContent = t('Switched off');
				} else if (a.total === 0 && !a.lastSync) {
					st.textContent = t('Waiting for the first run (every 5 minutes) …');
				} else if (a.done < a.total) {
					st.textContent = t('{done} of {total} mails indexed', { done: n(a.done), total: n(a.total) });
				} else {
					st.textContent = t('{n} mails indexed', { n: n(a.done) }) + (a.lastSync ? ' · ' + t('last checked {date}', { date: new Date(a.lastSync * 1000).toLocaleString() }) : '');
				}
				const btns = document.createElement('div');
				btns.className = 'fundus-mail-btns';
				const edit = document.createElement('button');
				edit.type = 'button';
				edit.textContent = t('Change');
				edit.addEventListener('click', () => openForm(a));
				const del = document.createElement('button');
				del.type = 'button';
				del.textContent = t('Remove');
				del.addEventListener('click', async () => {
					if (!del.dataset.sure) {
						del.dataset.sure = '1';
						del.textContent = t('Really remove? Click again');
						del.classList.add('fundus-mail-danger');
						setTimeout(() => {
							delete del.dataset.sure;
							del.textContent = t('Remove');
							del.classList.remove('fundus-mail-danger');
						}, 4000);
						return;
					}
					msg.textContent = t('Removing …');
					removed++;
					try {
						accounts = (await call('accounts/delete', { id: a.id })).accounts;
						draw();
						removed++;
						msg.textContent = t('Removed – its mails are no longer in the index.');
					} catch (e) {
						msg.textContent = words(e);
					}
				});
				btns.append(edit, del);
				row.append(head, st, btns);
				list.appendChild(row);
			});
		};
		const folderBoxes = (folders, chosen) => {
			flist.textContent = '';
			folders.forEach((f, i) => {
				const p = document.createElement('p');
				p.className = 'fundus-admin-row fundus-mail-folder';
				const cb = document.createElement('input');
				cb.type = 'checkbox';
				cb.className = 'checkbox';
				cb.id = 'fundus-mail-f' + i;
				cb.value = f.raw;
				cb.checked = chosen.includes(f.raw);
				const lb = document.createElement('label');
				lb.htmlFor = cb.id;
				lb.textContent = f.special === 'inbox' ? t('Inbox') + ' (INBOX)' : f.name;
				p.append(cb, lb);
				flist.appendChild(p);
			});
			fbox.hidden = folders.length === 0;
		};
		// the spam folder (1.1.2.26): "none" or one of the account's folders; preselected: the one
		// chosen before, else the folder the server marks as spam
		const spamSel = document.getElementById('fundus-mail-spam');
		const spamOptions = (folders, current) => {
			spamSel.textContent = '';
			const none = document.createElement('option');
			none.value = '';
			none.textContent = t('none – no swipe to the right');
			spamSel.appendChild(none);
			const list = folders.slice();
			if (current && !list.some((f) => f.raw === current)) {
				list.push({ raw: current, name: current, special: '' });
			}
			list.forEach((f) => {
				const o = document.createElement('option');
				o.value = f.raw;
				o.textContent = f.special === 'inbox' ? t('Inbox') + ' (INBOX)' : f.name;
				spamSel.appendChild(o);
			});
			spamSel.value = current || '';
		};
		const openForm = (a) => {
			editing = a || null;
			form.hidden = false;
			form.reset();
			form.label.value = a ? a.label : '';
			form.host.value = a ? a.host : '';
			sec.value = a ? a.security : 'ssl';
			port.value = a ? a.port : 993;
			form.mailuser.value = a ? a.username : '';
			form.mailsecret.placeholder = a && a.hasPassword ? t('unchanged') : '';
			// the folders chosen so far (names as stored); "Fetch folder list" brings the whole list
			folderBoxes(a ? a.folders.map((raw) => ({ raw, name: raw, special: raw.toUpperCase() === 'INBOX' ? 'inbox' : '' })) : [], a ? a.folders : []);
			spamOptions([], a ? a.spam || '' : '');
			days.value = a && a.days > 0 ? String(a.days) : '';
			daysX();
			msg.textContent = '';
			form.host.focus();
		};
		sec.addEventListener('change', () => {
			if (port.value === '993' || port.value === '143' || port.value === '') {
				port.value = sec.value === 'ssl' ? 993 : 143;
			}
		});
		// the account's period for mails (1.1.7.3): digits only, × back to all
		const days = document.getElementById('fundus-acct-period');
		const daysXBtn = document.getElementById('fundus-mail-days-x');
		const daysX = () => {
			daysXBtn.hidden = days.value === '';
		};
		days.addEventListener('input', () => {
			const v = days.value.replace(/\D+/g, '').slice(0, 5).replace(/^0+/, '');
			if (v !== days.value) {
				days.value = v;
			}
			daysX();
		});
		daysXBtn.addEventListener('click', () => {
			days.value = '';
			daysX();
			days.focus();
		});
		const values = () => ({
			id: editing ? editing.id : 0, label: form.label.value.trim(), host: form.host.value.trim(), security: sec.value,
			port: Number(port.value) || 993, username: form.mailuser.value.trim(), password: form.mailsecret.value,
			days: days.value.trim(),
		});
		// pictures from the internet at once or by a button in the mail (1.1.1.125)
		const imgs = document.getElementById('fundus-mail-images');
		imgs.addEventListener('change', async () => {
			msg.textContent = t('Saving …');
			try {
				const back = await call('prefs', { images: imgs.checked });
				imgs.checked = !!back.images;
				msg.textContent = t('Saved');
			} catch (e) {
				imgs.checked = !imgs.checked;
				msg.textContent = t('Could not be saved.');
			}
		});
		// mails may be deleted from the list (1.1.2.23): into the mail server's trash
		const del = document.getElementById('fundus-mail-delete');
		del.addEventListener('change', async () => {
			msg.textContent = t('Saving …');
			try {
				const back = await call('prefs', { delete: del.checked });
				del.checked = !!back.delete;
				msg.textContent = t('Saved');
			} catch (e) {
				del.checked = !del.checked;
				msg.textContent = t('Could not be saved.');
			}
		});
		// which view a mail opens in (1.1.1.131)
		const view = document.getElementById('fundus-mail-view');
		view.dataset.saved = view.value;
		view.addEventListener('change', async () => {
			msg.textContent = t('Saving …');
			try {
				const back = await call('prefs', { view: view.value });
				view.value = back.view || view.value;
				view.dataset.saved = view.value;
				msg.textContent = t('Saved');
			} catch (e) {
				view.value = view.dataset.saved;
				msg.textContent = t('Could not be saved.');
			}
		});
		document.getElementById('fundus-mail-add').addEventListener('click', () => openForm(null));
		document.getElementById('fundus-mail-cancel').addEventListener('click', () => {
			form.hidden = true;
			msg.textContent = '';
		});
		// "Fetch folder list" (1.1.2.12): a spinner above the folders while it runs
		const ptr = document.getElementById('fundus-mail-ptr');
		let fetching = false;
		// what the connection said, green or red (1.2.7.96) – a line of its own, so the next message is plain again
		const said = (text, ok) => {
			const x = document.createElement('span');
			x.className = ok ? 'fundus-said-ok' : 'fundus-said-bad';
			x.textContent = text;
			msg.replaceChildren(x);
		};
		const fetchFolders = async () => {
			if (fetching) {
				return;
			}
			fetching = true;
			ptr.style.height = '';
			ptr.classList.add('busy');
			msg.textContent = t('Connecting …');
			try {
				const r = await call('test', values());
				const before = Array.from(flist.querySelectorAll('input:checked')).map((c) => c.value);
				folderBoxes(r.folders, before.length ? before : r.suggest);
				spamOptions(r.folders, spamSel.value || r.junk || '');
				said(t('Connection works – {n} folders. Choose the folders to index, then save.', { n: r.folders.length }), true);
			} catch (e) {
				said(words(e), false);
			} finally {
				fetching = false;
				ptr.classList.remove('busy');
			}
		};
		document.getElementById('fundus-mail-test').addEventListener('click', fetchFolders);
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const v = values();
			// said by Fundus, not in a bubble of the browser (1.2.7.101, Jo) – the field marked and with the cursor in it
			const wrong = !v.host ? [form.host, t('Please enter the mail server.')]
				: !/^\d+$/.test(port.value.trim() || '993') || v.port < 1 || v.port > 65535 ? [port, t('This port is not possible.')]
					: !v.username ? [form.mailuser, t('Please enter the user name.')] : null;
			form.querySelectorAll('.fundus-field-bad').forEach((x) => x.classList.remove('fundus-field-bad'));
			if (wrong) {
				wrong[0].classList.add('fundus-field-bad');
				wrong[0].focus();
				said(wrong[1], false);
				return;
			}
			const boxes = flist.querySelectorAll('input[type=checkbox]');
			if (boxes.length) {
				v.folders = Array.from(boxes).filter((c) => c.checked).map((c) => c.value);
			}
			v.spam = spamSel.value;
			msg.textContent = t('Saving …');
			try {
				accounts = (await call('accounts', v)).accounts;
				form.hidden = true;
				draw();
				msg.textContent = t('Saved. Fundus indexes the mails in the background, newest first.');
			} catch (er) {
				msg.textContent = words(er);
			}
		});
		draw();
		// how far indexing is: fresh every 30 s while the page is open
		setInterval(async () => {
			if (document.visibilityState !== 'visible' || !form.hidden) {
				return;
			}
			try {
				const no = removed;
				const got = (await call('accounts')).accounts;
				// nothing new, one just removed meanwhile, or "Really remove?" open: left alone (1.3.2.3)
				if (no !== removed || JSON.stringify(got) === JSON.stringify(accounts) || list.querySelector('[data-sure]')) {
					return;
				}
				accounts = got;
				draw();
			} catch (e) {
				// next time
			}
		}, 30000);
	}

	/*
	 * Filing binders (1.2.7.1, Jo: like lever arch files with index tabs; defined by each user himself): a tree of
	 * binders, tabs and tabs below (five levels). Every node: its name, how many documents it holds, its rules folded
	 * away (words or numbers, senders, folders – one is enough; only these document types; not what lies in another
	 * binder), "Show" (its documents in the Fundus list), "+ Tab", "Remove". Fundus' proposal for a start: measured on
	 * the user's documents, chosen with ticks. Each change is saved at once, like the rest of this page.
	 */
	function binderStart() {
		const root = document.getElementById('fundus-binders');
		if (!root) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const msg = document.getElementById('fundus-bd-msg');
		const treeBox = document.getElementById('fundus-bd-tree');
		const propBox = document.getElementById('fundus-bd-proposal');
		const inboxEl = document.getElementById('fundus-bd-inbox');
		const url = (path) => window.OC.generateUrl('/apps/fundus/api/binders' + path);
		const call = async (method, path, data) => {
			const r = await fetch(url(path), {
				method,
				credentials: 'same-origin',
				headers: Object.assign({ requesttoken: window.OC.requestToken }, data ? { 'Content-Type': 'application/json' } : {}),
				body: data ? JSON.stringify(data) : undefined,
			});
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || t('Could not be saved.'));
			}
			// the lists show it at once (1.3.1.3)
			if (data && window.FundusFiling && (path === '' ? !['export', 'resetinfo', 'terms', 'base'].includes(data.op) : data.op === 'adopt')) {
				window.FundusFiling.changed();
			}
			return back;
		};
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
		const split = (v) => String(v || '').split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
		let info = { nodes: [], types: [], max: 5, inbox: 0 };

		/** Its documents in the Fundus list: inside the app the app's list, else the Fundus page. */
		const showDocs = (ref) => {
			const q = 'ablage:"' + ref + '"';
			try {
				if (window.parent !== window && typeof window.parent.FundusAppSearch === 'function') {
					window.parent.FundusAppSearch(q);
					return;
				}
			} catch (e) {
				// another page around this one: the Fundus page
			}
			window.location.href = window.OC.generateUrl('/apps/fundus/') + '#q=' + encodeURIComponent(q);
		};
		const refOf = (n) => n.path.split(' › ').join('/');

		let lit = null;        // { had: the binders there before, from: since when the others are lit up }
		/** Again after each redraw – the numbers come a moment later and draw the tree anew. */
		const light = () => {
			const ms = lit ? Date.now() - lit.from : 1e9;
			if (ms > 3500) {
				lit = null;
				return [];
			}
			const rows = [...treeBox.querySelectorAll('[data-node]')].filter((e) => !lit.had.has(e.dataset.node));
			rows.forEach((e) => {
				e.style.setProperty('--fundus-fresh', '-' + ms + 'ms');
				e.classList.add('fundus-bd-fresh');
			});
			return rows;
		};
		let ownEdits = 0;      // changes of the own binders on this page
		// levels of the order (js/ask 05-order.js): one's own are the user's, in the filing and in a proposal alike
		const levelOp = (o) => call('POST', '/alike', o).then((r) => {
			info.levels = r.levels;
			return r;
		});
		const levelName = (k, name) => levelOp({ op: 'level', a: k, b: name });
		const levelAdd = (name, words) => levelOp({ op: 'newlevel', a: name, words });
		const levelNames = (k, words, away) => levelOp({ op: 'names', a: k, words, away });
		const persons = async (n) => (await call('POST', '/alike', { op: 'persons', node: n.id })).names;   // null: still being counted
		const editor = window.FundusBinderEditor({
			t,
			treeBox,
			msg,
			op: (what) => {
				ownEdits++;
				return call('POST', '', what);
			},
			terms: (n) => call('POST', '', { op: 'terms', id: n.id }).then((r) => r.terms || []),
			// the order inside a binder and the one field "Comes in" (1.3.6.14)
			sorted: (n) => call('POST', '/alike', { op: 'sorted', node: n.id, levels: n.rules.auto }),
			levelName, levelAdd, levelNames, persons,
			known: (words) => call('POST', '/alike', { op: 'known', words }).then((r) => r.senders || []),
			reload: () => call('GET', ''),   // the numbers after a change answered without them (1.2.7.71)
			// (the proposal below has an editor of its own)
			show: (n) => showDocs(refOf(n)),
			empty: t('No filing binders yet. “Proposals” shows what Fundus suggests from the template for your documents – or start with “New filing binder”.'),
			onDraw: (i) => {
				info = i;
				if (i.never && neverDoor.show) {
					neverDoor.show(i.never);   // null: the private area is locked
				}
				const all = document.getElementById('fundus-bd-neverall');   // the administrator's, for everyone
				all.textContent = (i.neverAll || []).length ? t('Never filed for everyone (set by the administrator): {list}', { list: i.neverAll.join('; ') }) : '';
				all.hidden = !(i.neverAll || []).length;
				setTimeout(light, 0);
				const tops = i.nodes.filter((n) => n.depth === 1).length;
				document.getElementById('fundus-bd-minen').textContent = tops ? ' (' + tops + ')' : '';
				inboxEl.textContent = '';
				if (i.nodes.length) {
					const b = el('button', 'fundus-bd-inboxbtn', t('Inbox: {n} documents without a place', { n: i.inbox || 0 }));
					b.type = 'button';
					b.title = t('Show them in Fundus');
					b.addEventListener('click', () => showDocs(t('inbox')));
					inboxEl.appendChild(b);
				}
			},
		});
		const change = editor.change;
		neverDoor.save = (folders) => editor.change({ op: 'never', folders });
		neverDoor.again = () => call('GET', '').then((i) => editor.set(i)).catch(() => {});
		const editor2 = editor;
		/*
		 * My filing | Proposals (1.3.2.8, Jo): one at a time. A proposal begun stays as it is while looking at the own
		 * binders – until it is taken over, cancelled or the page is left; one not touched yet is made anew when the own
		 * binders have changed meanwhile.
		 */
		const ownView = document.getElementById('fundus-bd-own-view');
		const mineBtn = document.getElementById('fundus-bd-mine');
		const propBtn = document.getElementById('fundus-bd-propose');
		const topRow = document.querySelector('.fundus-bd-top');
		let madeAt = 0;        // how many there were when the proposal was made
		let touched = () => false;   // was the proposal changed by hand?
		const show2 = (prop, quiet) => {
			const other = propBox.hidden === prop;
			if (prop && ownView.offsetHeight && !propBox.querySelector('.fundus-bd-draft')) {
				propBox.style.minHeight = Math.min(ownView.offsetHeight, window.innerHeight) + 'px';   // the page does not fall together while it is made
			}
			propBox.hidden = !prop;
			ownView.hidden = prop;
			mineBtn.setAttribute('aria-pressed', String(!prop));
			propBtn.setAttribute('aria-pressed', String(prop));
			// the switch in view: what was pressed may have stood far below (reset, "Take over")
			if (other && !quiet && topRow.getBoundingClientRect().top < 60) {
				topRow.scrollIntoView({ block: 'start' });
			}
		};
		const closeProposal = () => {
			propBox.style.minHeight = '';
			propBox.textContent = '';
			touched = () => false;
			show2(false);
		};
		mineBtn.addEventListener('click', () => show2(false));
  // the tree below, set anew after the proposal is taken over

		// ------------------------------------------------ the proposal

		/*
		 * The proposal as a draft (1.2.7.6, Jo: "make binders and tabs and put what is filed wrongly at the right place
		 * right away"): the same tree as below – names, rules, "+ Tab", "×", "+ New filing binder" – with a tick for
		 * what is taken over and the number of documents, counted anew after each change. A tap on the number shows
		 * the documents (“n without a tab” those only in the binder itself), with what each rule catches; ticked ones
		 * are moved to another binder or tab (a new one too) or taken out. Nothing is kept before "Take over".
		 */
		/*
		 * In place of the present filing (1.3.6.11, Jo: "structure the filing completely anew"): ticked, the proposal shows every binder as
		 * a new one – also those there already – and "Take over" removes the old filing in the same step (BinderService::adoptDraft).
		 * With "Reset filing" the old one was gone before the new one was to be seen. The tick outlives another template chosen.
		 */
		let instead = false;
		async function propose(quiet) {
			show2(true, quiet);
			msg.textContent = '';   // what was said about the own filing
			madeAt = ownEdits;
			propBtn.disabled = false;   // to and fro meanwhile
			busy(t('Fundus looks through your documents …'));
			let items;
			let choice;
			try {
				choice = await call('GET', '/proposal');
				items = choice.items || [];
			} catch (e) {
				idle();
				propBox.style.minHeight = '';
				propBox.textContent = e.message;
				return;
			}
			idle();
			if (choice.templates && !choice.templates.length) {
				propBox.style.minHeight = '';
				propBox.textContent = '';
				propBox.appendChild(el('p', 'fundus-admin-hint fundus-keep', t('No template is offered to this account. You can still create filing binders of your own with “New filing binder”.')));   // withdrawn while the page was open
				return;
			}
			const d = { nodes: [], moves: [], counts: {}, loose: {}, docs: null, terms: [], learn: null, open: null, q: '', more: 0 };
			let num = 0;
			let newKey = 0;
			const numOf = {};
			const keyOf = {};
			const nid = (k) => {
				if (!numOf[k]) {
					numOf[k] = ++num;
					keyOf[num] = k;
				}
				return numOf[k];
			};
			items.forEach((it) => d.nodes.push({ key: it.key, parent: it.parent, name: it.name, rules: Object.assign({}, it.rules, { except: it.except || [] }),
				star: !!it.star, had: !!it.exists, some: !!it.count, exists: !!it.exists, on: !!it.count && !it.exists }));
			const afresh = () => d.nodes.forEach((n) => {
				if (n.had) {
					n.exists = !instead;
					n.on = instead && n.some;
				}
			});
			instead = instead && !!info.nodes.length;
			afresh();
			items.forEach((it) => {
				d.counts[it.key] = it.count || 0;
			});
			const byKey = () => {
				const m = {};
				d.nodes.forEach((n) => {
					m[n.key] = n;
				});
				return m;
			};
			const under = (k) => {   // the key and all below it
				const out = [k];
				for (let i = 0; i < out.length; i++) {
					d.nodes.forEach((n) => {
						if (n.parent === out[i]) {
							out.push(n.key);
						}
					});
				}
				return out;
			};
			const tickUp = (k) => {
				const m = byKey();
				for (let n = m[k]; n; n = m[n.parent]) {
					if (!n.exists) {
						n.on = true;
					}
				}
			};
			const pathOf = (k) => {
				const m = byKey();
				const parts = [];
				for (let n = m[k], g = 0; n && g < 8; n = m[n.parent], g++) {
					parts.unshift(n.name);
				}
				return parts;
			};
			/** The tree in its order: a node after its parent, tabs in the draft's order. */
			const ordered = () => {
				const out = [];
				// alphabetical as the tree below and the admin page (1.2.7.10, Jo): umlauts with their base letter
				const byName = (a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base', numeric: true });
				const walk = (p, depth) => d.nodes.filter((n) => (n.parent || null) === p).sort(byName).forEach((n) => {
					out.push([n, depth]);
					walk(n.key, depth + 1);
				});
				walk(null, 1);
				return out;
			};
			// "Take over" waits greyed while there is nothing to take over (1.2.7.37, Jo: buttons that can do nothing look so)
			let goBtn = null;
			// what there is already in "My filing", with nothing new below: one line for all of it (1.3.2.8)
			let showOld = false;
			const oldTops = () => d.nodes.filter((n) => !n.parent && n.exists && under(n.key).every((k) => byKey()[k].exists)
				&& !d.moves.some((m) => under(n.key).includes(m.to)));
			const oldState = () => {
				const olds = oldTops();
				const names = olds.map((n) => n.name).sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
				oldLine.textContent = '';
				oldLine.hidden = !olds.length;
				if (!olds.length) {
					return;
				}
				const first = names.slice(0, 3).join(', ');
				oldLine.append(el('span', '', olds.length === d.nodes.filter((n) => !n.parent).length ? t('You have all binders of this template already.')
					: names.length > 4 ? t('You have these already: {list} and {n} more', { list: first, n: names.length - 3 }) : t('You have these already: {list}', { list: first })));
				const b = el('button', '', showOld ? t('Hide') : t('Show'));
				b.type = 'button';
				b.setAttribute('aria-expanded', String(showOld));
				b.addEventListener('click', () => {
					showOld = !showOld;
					editor.set(view());
				});
				oldLine.appendChild(b);
			};
			const goState = () => {
				oldState();
				if (goBtn) {
					const news = d.nodes.filter((n) => n.on && !n.exists);
					const b = news.filter((n) => !n.parent).length;
					const tabs = news.length - b;
					goBtn.textContent = instead ? t('Replace filing …') : b === 1 ? t('Take over 1 binder') : b ? t('Take over {n} binders', { n: b })
						: tabs === 1 ? t('Take over 1 tab') : tabs ? t('Take over {n} tabs', { n: tabs }) : t('Take over');
					goBtn.disabled = !d.nodes.some((n) => n.on && !n.exists) && !d.moves.length;
					goBtn.title = goBtn.disabled ? t('Tick at least one binder or tab') : b && tabs ? t('with {n} tabs', { n: tabs }) : '';
				}
			};
			const shown = () => {
				const gone = new Set(showOld ? [] : oldTops().flatMap((n) => under(n.key)));
				return ordered().filter(([n]) => !gone.has(n.key));
			};
			const view = () => (setTimeout(goState, 0), {
				nodes: shown().map(([n, depth]) => ({ id: nid(n.key), key: n.key, parent: n.parent ? nid(n.parent) : 0, name: n.name, depth,
					path: pathOf(n.key).join(' › '), rules: Object.assign({}, n.rules, { except: (n.rules.except || []).map(nid) }),
					count: d.counts[n.key] || 0, star: n.star, fixed: n.exists })),
				types: info.types, levels: info.levels || [], max: info.max || 5,
			});
			const send = () => d.nodes.map((n) => ({ key: n.key, parent: n.parent, name: n.name, rules: n.rules }));
			let evalNo = 0;
			let evalGot = 0;
			async function evaluate(learn) {
				const o = d.open;
				const no = ++evalNo;
				const r = await call('POST', '/draft', { op: 'eval', draft: send(), moves: d.moves, want: o ? o.key : '', loose: !!(o && o.loose), q: d.q,
					offset: 0, learn: learn || '' });
				if (no < evalGot) {
					return view();   // a newer count is here already
				}
				evalGot = no;
				d.counts = r.counts || {};
				d.loose = r.loose || {};
				d.docs = r.docs || null;
				d.terms = r.terms || [];
				if (learn) {
					d.learn = r.learn || null;
				}
				return view();
			}
			/** Two draft nodes made one (1.2.7.7): rules joined, tabs below (same name: merged too), moves follow. */
			const mergeDraft = (from, into) => {
				const m = byKey();
				const A = m[from];
				const B = m[into];
				const empty = (r) => !['words', 'senders', 'folders', 'types'].some((k) => (r[k] || []).length) && r.media !== 'images';
				if (empty(B.rules)) {
					B.rules = Object.assign({}, A.rules);
				} else if (!empty(A.rules)) {
					['words', 'senders', 'folders'].forEach((k) => {
						B.rules[k] = [...new Set((B.rules[k] || []).concat(A.rules[k] || []))];
					});
					B.rules.types = (A.rules.types || []).length && (B.rules.types || []).length ? [...new Set(B.rules.types.concat(A.rules.types))] : [];
					B.rules.media = A.rules.media || B.rules.media || '';
				}
				B.rules.except = [...new Set((B.rules.except || []).concat(A.rules.except || []))].filter((k) => k !== from && k !== into);
				B.star = B.star || A.star;
				B.on = B.on || A.on;
				d.nodes.filter((x) => x.parent === from).forEach((kid) => {
					const same = d.nodes.find((x) => x.parent === into && x.name.toLowerCase() === kid.name.toLowerCase());
					if (same) {
						mergeDraft(kid.key, same.key);
					} else {
						kid.parent = into;
					}
				});
				d.nodes = d.nodes.filter((x) => x.key !== from);
				d.nodes.forEach((x) => {
					x.rules.except = [...new Set((x.rules.except || []).map((k) => (k === from ? into : k)))].filter((k) => k !== x.key);
				});
				d.moves.forEach((mv) => {
					if (mv.to === from) {
						mv.to = into;
					}
					if (mv.from === from) {
						mv.from = into;
					}
				});
				if (d.open && d.open.key === from) {
					d.open = null;
				}
			};
			const op = async (what) => {
				const m = byKey();
				let extra = {};
				if (what.op === 'add') {
					const key = 'n' + (++newKey);
					const parent = what.parent ? keyOf[what.parent] : null;
					d.nodes.push({ key, parent, name: what.name || (parent ? t('New tab') : t('New filing binder')), rules: { words: [], senders: [], folders: [], types: [], except: [] },
						star: false, exists: false, on: true });
					tickUp(key);
					extra = { id: nid(key) };
				} else if (what.op === 'set') {
					const n = m[keyOf[what.id]];
					if (what.name) {
						n.name = what.name;
					}
					if (what.rules) {
						n.rules = Object.assign({}, what.rules, { except: (what.rules.except || []).map((x) => keyOf[x]).filter(Boolean) });
					}
				} else if (what.op === 'move') {
					// 1.2.7.7: with all below it (the editor checked depth and itself)
					const n = m[keyOf[what.id]];
					const to = what.parent ? keyOf[what.parent] : null;
					if (d.nodes.some((x) => (x.parent || null) === to && x !== n && x.name.toLowerCase() === n.name.toLowerCase())) {
						throw new Error(t('“{name}” is there already – merge them instead.', { name: n.name }));
					}
					n.parent = to;
					if (n.on) {
						tickUp(n.key);
					}
				} else if (what.op === 'merge') {
					mergeDraft(keyOf[what.id], keyOf[what.into]);
				} else if (what.op === 'del') {
					const gone = new Set(under(keyOf[what.id]));
					d.nodes = d.nodes.filter((n) => !gone.has(n.key));
					d.nodes.forEach((n) => {
						n.rules.except = (n.rules.except || []).filter((x) => !gone.has(x));
					});
					d.moves = d.moves.filter((mv) => !gone.has(mv.to) && !gone.has(mv.from));
					if (d.open && gone.has(d.open.key)) {
						d.open = null;
					}
				}
				return Object.assign(await evaluate(), extra);
			};

			// somebody has read on below meanwhile: what he reads stays, the proposal opens above it
			const was = propBox.getBoundingClientRect();
			const past = was.top < 0;
			propBox.style.minHeight = propBox.offsetHeight + 'px';   // no moment in which the page is shorter and jumps (1.3.2.3)
			propBox.textContent = '';
			propBox.appendChild(el('h4', '', t('Proposal for your filing')));
			propBox.appendChild(el('p', 'fundus-admin-hint', t('With the number of your documents each would hold now – a tap on it shows them. Ticked is what is taken over; ✱ made from your documents. Rename, add tabs and binders, change rules, move documents that are in the wrong place – nothing is kept before “Take over”.')));
			// (the tick "in place of" alone is no change to the proposal)
			const state = () => JSON.stringify([send(), d.moves, d.nodes.map((n) => (n.had ? n.on !== (instead && n.some) : n.on))]);
			const begun = state();
			touched = () => state() !== begun;
			propBox.appendChild(el('p', 'fundus-bd-nothing', t('Nothing is taken over yet – your filing stays as it is.')));
			propBox.appendChild(chooser(choice, state));
			if (info.nodes.length) {
				const p = el('p', 'fundus-admin-row fundus-bd-instead');
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = 'fundus-bd-instead';
				c.checked = instead;
				const l = el('label', '', t('Replace my present filing with this proposal'));
				l.htmlFor = c.id;
				const why = el('em', 'fundus-admin-hint', t('Without the tick the new binders come beside those you have.'));
				c.addEventListener('change', () => {
					instead = c.checked;
					afresh();
					editor.set(view());
				});
				p.append(c, l, el('br'), why);
				propBox.appendChild(p);
			}
			const dBox = el('div', 'fundus-bd-tree fundus-bd-draft');
			const dMsg = el('p', 'fundus-admin-msg');
			dMsg.setAttribute('aria-live', 'polite');
			const oldLine = el('p', 'fundus-bd-oldline');
			propBox.append(dBox, oldLine);

			/** The tick in front of each row, “✱”, “already there” and “n without a tab”. */
			const decorate = (n, head) => {
				const dn = byKey()[n.key];
				const c = el('input', 'checkbox fundus-bd-on');
				c.type = 'checkbox';
				c.id = 'fundus-bdx-on-' + n.id;
				c.checked = !!dn.on;
				c.disabled = !!dn.exists;
				c.setAttribute('aria-label', t('Take over “{name}”', { name: n.name }));
				c.addEventListener('change', () => {
					// a tab brings its binder; a binder taken away takes its tabs
					if (c.checked) {
						tickUp(n.key);
					} else {
						under(n.key).forEach((k) => {
							const x = byKey()[k];
							if (!x.exists) {
								x.on = false;
							}
						});
					}
					editor.set(view());
				});
				// the label right behind the box: Nextcloud hides the box itself and draws the tick on that label – inside
				// the label it was not to be seen at all (1.3.2.8)
				const lab = el('label', '');
				lab.htmlFor = c.id;
				lab.title = t('Take over “{name}”', { name: n.name });
				const tick = el('span', 'fundus-bd-onlab');
				tick.append(c, lab);
				head.insertBefore(tick, head.firstChild);
				if (n.star) {
					head.querySelector('.fundus-bd-name').before(el('span', 'fundus-bd-starmark', '✱'));
				}
				if (dn.exists) {
					const k = under(n.key).filter((x) => !byKey()[x].exists).length;   // folded they would go unseen
					head.appendChild(k ? el('span', 'fundus-bd-new', k === 1 ? t('1 new tab') : t('{n} new tabs', { n: k }))
						: el('span', 'fundus-bd-norules', t('already there')));
				} else if (!dn.parent || byKey()[dn.parent].exists) {
					head.appendChild(el('span', 'fundus-bd-new', t('new')));   // the tabs of a new binder need no mark of their own
				}
				const cnt = head.querySelector('.fundus-bd-count');
				cnt.setAttribute('aria-pressed', d.open && d.open.key === n.key && !d.open.loose ? 'true' : 'false');
				cnt.setAttribute('aria-expanded', cnt.getAttribute('aria-pressed'));   // its documents are open below
				cnt.textContent = Number(cnt.textContent).toLocaleString();
				const ln = d.loose[n.key];
				if (ln) {
					const lb = el('button', 'fundus-bd-loose' + (d.open && d.open.key === n.key && d.open.loose ? ' fundus-bd-on2' : ''), t('{n} without a tab', { n: ln.toLocaleString() }));
					lb.type = 'button';
					lb.setAttribute('aria-expanded', d.open && d.open.key === n.key && d.open.loose ? 'true' : 'false');
					lb.title = t('They lie directly in the binder, because no rule of a tab fits. A tap shows them.');
					lb.addEventListener('click', () => showDocs2(n, true));
					cnt.after(lb);
				}
			};

			/** Opens or closes a row's documents (all, or those without a tab). */
			async function showDocs2(n, loose) {
				const o = d.open;
				d.open = o && o.key === n.key && !!o.loose === !!loose ? null : { key: n.key, loose: !!loose };
				d.q = '';
				d.learn = null;
				editor.change({ op: 'none' });
			}

			/** Below the open row: what its rules catch, its documents, moving and taking out. */
			const after = (n, item) => {
				if (!d.open || d.open.key !== n.key || !d.docs) {
					return;
				}
				const box = el('div', 'fundus-bd-docs');
				if (d.terms.length && !d.open.loose) {
					box.appendChild(el('p', 'fundus-admin-hint fundus-bd-terms', t('What each rule catches among all your documents: {list}',
						{ list: d.terms.slice(0, 12).map((x) => x.value + ' ' + x.n.toLocaleString()).join(' · ') })));
				}
				const qi = el('input', 'fundus-bd-q');
				qi.type = 'search';
				qi.placeholder = t('Search in these documents');
				qi.value = d.q;
				qi.addEventListener('change', () => {
					d.q = qi.value.trim();
					editor.change({ op: 'none' });
				});
				box.appendChild(qi);
				const list = el('div', 'fundus-bd-dlist');
				// what is ticked and chosen below stays when the tree is drawn anew (1.3.2.3)
				const mine = n.key + (d.open.loose ? '/loose' : '');
				if (!d.pick || d.pick.of !== mine) {
					d.pick = { of: mine, ids: new Set(), to: {} };
				}
				const to = d.pick.to;
				const picked = d.pick.ids;
				picked.forEach((id) => {
					if (!d.docs.items.some((x) => x.id === id)) {
						picked.delete(id);
					}
				});
				const head = el('p', 'fundus-bd-dhead');
				const all = el('input', 'checkbox');
				all.type = 'checkbox';
				all.id = 'fundus-bdx-all-' + n.id;
				const allLab = el('label', '', d.docs.total > d.docs.items.length ? t('{shown} of {n} documents (the newest)', { shown: d.docs.items.length, n: d.docs.total.toLocaleString() })
					: t('{n} documents', { n: d.docs.total.toLocaleString() }));
				allLab.htmlFor = all.id;
				head.append(all, allLab);
				box.appendChild(head);
				const boxes = [];
				/*
				 * The rows (1.2.7.11, Jo: "not much to see" with the photos): the name in full width with its folder below,
				 * type · sender · date on the right; pictures as tiles with their preview (Nextcloud's), name and date.
				 * The box is drawn by Fundus itself on its label (Nextcloud hides boxes of class "checkbox", which pushed
				 * the names into a narrow column); a tap on the name opens the file in Files.
				 */
				const pics = d.docs.items.length > 0 && d.docs.items.filter((x) => x.image).length * 2 >= d.docs.items.length;
				list.classList.toggle('fundus-bd-tiles', pics);
				const gen = (u) => (window.OC && window.OC.generateUrl ? window.OC.generateUrl(u) : '/index.php' + u);
				d.docs.items.forEach((doc, i) => {
					const row = el('div', pics ? 'fundus-bd-tile' : 'fundus-bd-doc');
					const c = el('input', 'fundus-bd-cb');
					c.type = 'checkbox';
					c.id = 'fundus-bdx-doc-' + n.id + '-' + i;
					c.addEventListener('change', () => {
						if (c.checked) {
							picked.add(doc.id);
						} else {
							picked.delete(doc.id);
						}
						row.classList.toggle('fundus-bd-picked', c.checked);
						bar.hidden = !picked.size;
					});
					c.checked = picked.has(doc.id);
					row.classList.toggle('fundus-bd-picked', c.checked);
					boxes.push([c, doc.id, row]);
					const lab = el('label', 'fundus-bd-dlab');
					lab.htmlFor = c.id;
					lab.title = t('Select');
					const folder = (doc.path || '').replace(/\/[^/]*$/, '') || '/';
					const open = el('a', 'fundus-bd-dname', doc.name);
					open.href = gen('/apps/files/') + '?dir=' + encodeURIComponent(folder) + '&openfile=' + doc.id;
					open.target = '_blank';
					open.rel = 'noopener';
					open.title = doc.path + ' – ' + t('Open in Files');
					const date = doc.mtime ? new Date(doc.mtime * 1000).toLocaleDateString() : '';
					if (pics) {
						const img = el('img', 'fundus-bd-thumb');
						img.loading = 'lazy';
						img.alt = '';
						img.dataset.preview = gen('/core/preview') + '?fileId=' + doc.id + '&x=160&y=160&a=0&mode=cover&forceIcon=0';
						img.src = img.dataset.preview;
						// no preview (Nextcloud makes none for this one): an empty grey square, still tappable
						const none = () => {
							img.classList.add('fundus-bd-nothumb');
							img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
						};
						img.addEventListener('error', () => {
							if (doc.video) {
								img.addEventListener('error', none, { once: true });
								img.src = gen('/apps/fundus/api/still/') + doc.id + '?s=2';   // Fundus' own picture of a video (1.3.2.6)
							} else {
								none();
							}
						}, { once: true });
						img.addEventListener('click', () => c.click());
						row.append(img, c, lab, open, el('span', 'fundus-bd-dmeta', date));
						row.title = doc.path;
					} else {
						const txt = el('div', 'fundus-bd-dtxt');
						txt.append(open, el('span', 'fundus-bd-dfolder', folder));
						row.append(c, lab, txt, el('span', 'fundus-bd-dmeta', [doc.type, doc.sender, date].filter(Boolean).join(' · ')));
					}
					list.appendChild(row);
				});
				all.addEventListener('change', () => {
					boxes.forEach(([c, id, row]) => {
						c.checked = all.checked;
						row.classList.toggle('fundus-bd-picked', all.checked);
						if (all.checked) {
							picked.add(id);
						} else {
							picked.delete(id);
						}
					});
					bar.hidden = !picked.size;
				});
				box.appendChild(list);
				// moving: binder and tab of the draft, or new ones
				const bar = el('div', 'fundus-bd-mbar');
				bar.hidden = !picked.size;
				const tops = ordered().filter(([x, depth]) => depth === 1).map(([x]) => x);
				const selB = el('select', 'fundus-bd-msel');
				selB.setAttribute('aria-label', t('Filing binder'));
				const selT = el('select', 'fundus-bd-msel');
				selT.setAttribute('aria-label', t('Tab'));
				const newB = el('input', 'fundus-bd-mnew');
				newB.type = 'text';
				newB.placeholder = t('Name of the new filing binder');
				newB.hidden = true;
				const newT = el('input', 'fundus-bd-mnew');
				newT.type = 'text';
				newT.placeholder = t('Name of the new tab');
				newT.hidden = true;
				const opt = (sel, v, l) => {
					const x = el('option', '', l);
					x.value = v;
					sel.appendChild(x);
				};
				opt(selB, '', t('Choose …'));
				tops.forEach((x) => opt(selB, x.key, x.name));
				opt(selB, '+', t('New filing binder …'));
				const fillTabs = () => {
					selT.textContent = '';
					opt(selT, '', t('– no tab –'));
					if (selB.value && selB.value !== '+') {
						const below = under(selB.value);
						ordered().filter(([x]) => x.key !== selB.value && below.includes(x.key))
							.forEach(([x]) => opt(selT, x.key, pathOf(x.key).slice(1).join(' › ')));
					}
					opt(selT, '+', t('New tab …'));
					newT.hidden = selT.value !== '+';
				};
				selB.addEventListener('change', () => {
					newB.hidden = selB.value !== '+';
					fillTabs();
					if (!newB.hidden) {
						newB.focus();
					}
				});
				selT.addEventListener('change', () => {
					newT.hidden = selT.value !== '+';
					if (!newT.hidden) {
						newT.focus();
					}
				});
				// (a binder or tab gone meanwhile: "Choose …" again)
				const again = (f, v) => {
					if (v && (f.tagName !== 'SELECT' || [...f.options].some((x) => x.value === v))) {
						f.value = v;
					}
				};
				again(selB, to.b);
				fillTabs();
				again(selT, to.t);
				again(newB, to.nb);
				again(newT, to.nt);
				newB.hidden = selB.value !== '+';
				newT.hidden = selT.value !== '+';
				bar.addEventListener('input', () => Object.assign(to, { b: selB.value, t: selT.value, nb: newB.value, nt: newT.value }));
				bar.addEventListener('change', () => Object.assign(to, { b: selB.value, t: selT.value, nb: newB.value, nt: newT.value }));
				const go = el('button', 'primary', t('Move here'));
				go.type = 'button';
				const out = el('button', '', t('Take out'));
				out.type = 'button';
				out.title = t('Out of “{name}” – into the inbox', { name: n.name });
				const lab1 = el('span', 'fundus-bd-mlab', t('Move to'));
				bar.append(lab1, selB, newB, selT, newT, go, out);
				box.appendChild(bar);
				const add = (name, parent) => {
					const key = 'n' + (++newKey);
					d.nodes.push({ key, parent, name, rules: { words: [], senders: [], folders: [], types: [], except: [] }, star: false, exists: false, on: true });
					return key;
				};
				go.addEventListener('click', async () => {
					let target = selB.value;
					if (!target) {
						selB.focus();
						return;
					}
					if (target === '+') {
						if (!newB.value.trim()) {
							newB.focus();
							return;
						}
						target = add(newB.value.trim(), null);
					}
					if (selT.value === '+') {
						if (!newT.value.trim()) {
							newT.focus();
							return;
						}
						// "A › B" makes the tabs missing
						newT.value.split(/\s*›\s*/).filter(Boolean).forEach((part) => {
							const have = d.nodes.find((x) => x.parent === target && x.name.toLowerCase() === part.toLowerCase());
							target = have ? have.key : add(part, target);
						});
					} else if (selT.value) {
						target = selT.value;
					}
					tickUp(target);
					picked.forEach((id) => d.moves.push({ id, from: n.key, to: target }));
					const moved = picked.size;
					d.pick = null;
					await editor.change({ op: 'none', learn: target });
					dMsg.textContent = t('{n} moved to “{path}”', { n: moved, path: pathOf(target).join(' › ') });
				});
				out.addEventListener('click', async () => {
					picked.forEach((id) => d.moves.push({ id, from: n.key, to: '' }));
					const moved = picked.size;
					d.pick = null;
					await editor.change({ op: 'none' });
					dMsg.textContent = t('{n} taken out – in the inbox', { n: moved });
				});
				// what the documents moved somewhere have in common: as a rule of the draft?
				if (d.learn) {
					const L = d.learn;
					const lb = el('div', 'fundus-bd-learn');
					const q = L.kind === 'folders' ? t('From now on file everything from the folder {v} in “{path}”?', { v: L.value, path: L.path })
						: L.kind === 'words' ? t('From now on file everything with “{v}” in “{path}”?', { v: L.value, path: L.path })
							: t('From now on file everything from {v} in “{path}”?', { v: L.value, path: L.path });
					const yes = el('button', 'primary', t('Yes'));
					yes.type = 'button';
					const no = el('button', '', t('No'));
					no.type = 'button';
					yes.addEventListener('click', () => {
						const tn = byKey()[L.key];
						if (tn) {
							tn.rules[L.kind] = (tn.rules[L.kind] || []).concat([L.value]);
							if ((L.types || []).length && !(tn.rules.types || []).length) {
								tn.rules.types = L.types;
							}
						}
						d.learn = null;
						editor.change({ op: 'none' });
					});
					no.addEventListener('click', () => {
						d.learn = null;
						lb.remove();
					});
					lb.append(el('span', '', q), yes, no);
					box.appendChild(lb);
				}
				item.appendChild(box);
			};

			const editor = window.FundusBinderEditor({
				t,
				treeBox: dBox,
				msg: dMsg,
				idPrefix: 'fundus-bdx-',
				levelName, levelAdd, levelNames,
				local: true,   // the draft lives on this page, the server only counts: no turn to wait for
				busyText: t('Counting …'),
				doneText: '',
				noConfirm: true,
				countTitle: t('Show these documents'),
				op: (what) => (what.op === 'none' ? evaluate(what.learn) : op(what)),
				show: (n) => showDocs2(n, false),
				decorate,
				after,
			});
			const addB = el('button', '', t('New filing binder'));
			addB.type = 'button';
			addB.addEventListener('click', () => editor.change({ op: 'add', parent: 0, name: '' }, (r) => {
				editor.focusNew(r.id);
			}));
			const go = el('button', 'primary', t('Take over'));
			go.type = 'button';
			goBtn = go;
			const no = el('button', '', t('Cancel'));
			no.type = 'button';
			no.addEventListener('click', async () => {
				if (d.moves.length && !(await window.FundusAsk({
					title: t('Discard the proposal?'),
					text: t('Your changes to it – moved documents, new binders and rules – are lost. Nothing has been kept yet.'),
					ok: t('Discard'),
					cancel: t('Cancel'),
					danger: true,
				})).ok) {
					return;
				}
				closeProposal();
			});
			go.addEventListener('click', async () => {
				const keys = [...new Set(d.nodes.filter((n) => n.on && !n.exists).map((n) => n.key)
					.concat(d.moves.map((m) => m.to).filter(Boolean)))];   // where documents were moved to (there already: kept)
				const replace = instead;
				if (replace) {
					let n;
					try {
						n = await call('POST', '', { op: 'resetinfo' });
					} catch (e) {
						dMsg.textContent = e.message;
						return;
					}
					const a = await window.FundusAsk({
						title: t('Replace your filing with this proposal?'),
						text: t('These are removed:'),
						chips: [t('{n} filing binders', { n: n.binders }), t('{n} tabs', { n: n.tabs }), t('{n} filed by hand', { n: n.hand })],
						after: t('Your files and the private area stay untouched. The copy holds binders, tabs and rules, not what you filed by hand.'),
						check: { label: t('Save your present filing as a file first'), checked: true },
						ok: t('Replace filing'),
						cancel: t('Cancel'),
						danger: true,
					});
					if (!a.ok) {
						return;
					}
					const kept = a.checked ? await window.FundusCopyFirst(fileUrl(), t, t('Replace filing')) : true;
					if (!kept) {
						dMsg.textContent = kept === null ? t('The copy could not be saved – nothing was replaced.') : t('Nothing was replaced.');
						return;
					}
				}
				[go, no, addB].forEach((b) => {
					b.disabled = true;   // waiting while it is saved – and so they look (1.2.7.31)
				});
				msg.textContent = t('Saving …');
				try {
					const r = await call('POST', '/draft', { op: 'adopt', draft: send(), moves: d.moves, keys, replace });
					const had = new Set(info.nodes.map((n) => String(n.id)));
					instead = false;
					closeProposal();
					editor2.set(r);
					fresh(had);
					msg.textContent = t('{n} filing binders and tabs made', { n: r.n || 0 });
				} catch (e) {
					[go, no, addB].forEach((b) => {
						b.disabled = false;
					});
					msg.textContent = e.message;
				}
			});
			const row = el('p', 'fundus-admin-row fundus-bd-dactions');
			row.append(addB, go, no);
			propBox.append(row, dMsg);
			goState();
			editor.set(view());
			editor.change({ op: 'none' });
			propBox.style.minHeight = '';
			if (past && !propBox.contains(document.activeElement)) {
				window.FundusScrollBy(propBox, propBox.getBoundingClientRect().bottom - was.bottom);
			}
		}
		/** The binders just taken over: lit up for a moment, the first of them in view. */
		function fresh(had) {
			lit = { had, from: Date.now() };
			const rows = light();
			if (rows.length) {
				rows[0].scrollIntoView({ block: 'nearest' });
			}
		}

		/*
		 * Which template the proposals come from (1.3.1.8, Jo: not up to the administrator – somebody with a private and a
		 * company account takes another one in each). Kept for the account at once; binders already made stay as they
		 * are. With "Company" its own mail addresses: what comes from them is outgoing.
		 */
		function chooser(choice, state) {
			const wrap = el('div', 'fundus-base-choice');
			const row = el('p', 'fundus-admin-row fundus-base-row');
			row.appendChild(el('span', '', t('Template')));
			let start = '';
			setTimeout(() => {
				start = state();
			}, 0);
			const again = async (body) => {
				if (start !== '' && state() !== start && !(await window.FundusAsk({
					title: t('Discard the proposal?'),
					text: t('Your changes to it – moved documents, new binders and rules – are lost. Nothing has been kept yet.'),
					ok: t('Discard'),
					cancel: t('Cancel'),
					danger: true,
				})).ok) {
					return false;
				}
				try {
					await call('POST', '', Object.assign({ op: 'base' }, body));
				} catch (e) {
					msg.textContent = e.message;
					return false;
				}
				propose();
				return true;
			};
			const list = choice.templates || [];
			if (list.length === 1) {
				row.appendChild(el('span', 'fundus-base-only', list[0].name));   // nothing to choose
			} else {
				const s = el('select');
				s.id = 'fundus-bd-base';
				s.setAttribute('aria-label', t('Template'));
				list.forEach((x) => {
					const o = el('option', '', x.name);
					o.value = x.id;
					s.appendChild(o);
				});
				s.value = choice.base;
				s.addEventListener('change', async () => {
					if (!(await again({ base: s.value }))) {
						s.value = choice.base;
					}
				});
				row.appendChild(s);
			}
			wrap.appendChild(row);
			if (choice.ownUsed) {
				const p = el('p', 'fundus-admin-row fundus-base-own');
				const l = el('label', '', t('Own mail addresses and domains'));
				l.htmlFor = 'fundus-bd-own';
				const i = el('input');
				i.type = 'text';
				i.id = 'fundus-bd-own';
				i.spellcheck = false;
				i.autocapitalize = 'off';
				i.placeholder = t('e.g. info@firma.de; @firma.de – separated by ;');
				i.value = (choice.own || []).join('; ');
				i.addEventListener('change', async () => {
					if (!(await again({ own: i.value }))) {
						i.value = (choice.own || []).join('; ');
					}
				});
				p.append(l, i);
				p.append(el('br'), el('em', 'fundus-admin-hint', t('What comes from these addresses is outgoing: your own invoices, offers and letters.')
					+ ((choice.ownAll || []).length ? ' ' + t('Set by the administrator for all: {list}', { list: choice.ownAll.join('; ') }) : '')));
				wrap.appendChild(p);
			}
			return wrap;
		}

		/*
		 * Something that takes a while (1.2.7.31, Jo: "Reset filing" showed nothing and the page jumped): a line with a
		 * spinner where the proposal will appear, brought into view; the buttons wait meanwhile.
		 */
		const btnIds = ['fundus-bd-add', 'fundus-bd-propose', 'fundus-bd-reset', 'fundus-bd-export', 'fundus-bd-import'];
		function busy(text) {
			const shown = !!propBox.querySelector('.fundus-bd-draft');
			show2(true);
			if (!shown) {
				propBox.textContent = '';
			}
			const p = el('p', 'fundus-admin-hint fundus-busy');
			const sp = el('span', 'icon-loading-small fundus-busy-spin');
			sp.setAttribute('aria-hidden', 'true');
			p.append(sp, el('span', '', text));
			if (shown) {
				// a proposal is there: greyed until the next one takes its place – emptied, the page fell together and jumped (1.3.2.3)
				const v = el('div', 'fundus-bd-veil');
				p.className = 'fundus-bd-veilbox';
				v.appendChild(p);
				propBox.classList.add('fundus-bd-busy');
				propBox.inert = true;
				propBox.appendChild(v);
			} else {
				propBox.appendChild(p);
			}
			btnIds.forEach((id) => {
				const b = document.getElementById(id);
				if (b && !b.disabled) {
					b.disabled = true;
					b.dataset.busy = '1';
				}
			});
		}
		function idle() {
			propBox.inert = false;
			propBox.classList.remove('fundus-bd-busy');
			propBox.querySelectorAll(':scope > .fundus-bd-veil').forEach((v) => v.remove());
			btnIds.forEach((id) => {
				const b = document.getElementById(id);
				if (b && b.dataset.busy) {
					b.disabled = false;
					delete b.dataset.busy;
				}
			});
		}
		document.getElementById('fundus-bd-add').addEventListener('click', () => change({ op: 'add', parent: 0, name: '' }, (r) => {
			editor.focusNew(r.id);
		}));
		propBtn.addEventListener('click', () => {
			if (propBox.querySelector('.fundus-busy, .fundus-bd-veilbox') || (propBox.querySelector('.fundus-bd-draft') && (madeAt === ownEdits || touched()))) {
				show2(true);   // on its way, or as it was left
			} else {
				propose();
			}
		});
		/*
		 * The structure as a file (1.2.7.55, Jo): fundus-ablage-<user>-2026-12-20_16-44.json, in the template's form –
		 * the administrator can take it as the template, and a template's file can become the user's structure.
		 */
		const fileUrl = () => url('/export');   // a plain download address (1.3.1.4)
		const exportBtn = document.getElementById('fundus-bd-export');
		if (exportBtn) {
			exportBtn.addEventListener('click', async () => {
				exportBtn.disabled = true;
				try {
					const f = await window.FundusSaveFile(fileUrl());
					msg.textContent = f ? t('“{name}” goes to your downloads.', { name: f.name }) + (f.data.neverLocked ? ' ' + t('“Never file” is not in it: the private area is locked.') : '')
						: t('The filing could not be saved as a file.');
				} finally {
					exportBtn.disabled = false;
				}
			});
		}
		const importBtn = document.getElementById('fundus-bd-import');
		const importFile = document.getElementById('fundus-bd-importfile');
		if (importBtn && importFile) {
			importBtn.addEventListener('click', () => importFile.click());
			importFile.addEventListener('change', async () => {
				const f = importFile.files && importFile.files[0];
				importFile.value = '';
				if (!f) {
					return;
				}
				const text = await f.text();
				let j = null;
				try {
					j = JSON.parse(text);
				} catch (e) {
					j = null;
				}
				if (!j || j.kind !== 'fundus-binder-template' || !Array.isArray(j.nodes) || !j.nodes.length) {
					msg.textContent = t('This is no file of a Fundus filing structure.');
					return;
				}
				let n = { binders: 0, tabs: 0, hand: 0 };
				try {
					n = await call('POST', '', { op: 'resetinfo' });
				} catch (e) {
					// asked without the numbers
				}
				const tops = j.nodes.filter((x) => !x.parent).length;
				const a = await window.FundusAsk({
					title: t('Replace your filing with “{name}”?', { name: f.name }),
					text: t('In the file: {b} filing binders, {t} tabs.', { b: tops, t: j.nodes.length - tops }) + ' ' + t('These are removed:'),
					chips: [t('{n} filing binders', { n: n.binders }), t('{n} tabs', { n: n.tabs }), t('{n} filed by hand', { n: n.hand })],
					after: t('Your files and the private area stay untouched.'),
					check: n.binders || n.tabs ? { label: t('Save your present filing as a file first'), checked: true } : null,
					ok: t('Replace filing'),
					cancel: t('Cancel'),
					danger: true,
				});
				if (!a.ok) {
					return;
				}
				const go = a.checked ? await window.FundusCopyFirst(fileUrl(), t, t('Replace filing')) : true;
				if (!go) {
					msg.textContent = go === null ? t('The copy could not be saved – nothing was replaced.') : t('Nothing was replaced.');
					return;
				}
				busy(t('Your filing is being replaced …'));
				let ok = false;
				let got = null;
				try {
					ok = await change({ op: 'import', json: text }, (r) => {
						got = r.imported;
					});
				} finally {
					idle();
					closeProposal();
				}
				if (ok && got) {
					msg.textContent = t('Filing imported: {n} binders and tabs.', { n: got.nodes }) + (got.neverLocked ? ' ' + t('“Never file” was not taken over: the private area is locked.') : '') + (got.stars ? ' ' + t('{n} entries marked ✱ of the template were left out – “Proposals” makes them from your documents.', { n: got.stars }) : '');
				}
			});
		}
		// back to the start (1.2.7.8, Jo: to make the sorting better he starts again and again): asked first, then the proposal
		const resetBtn = document.getElementById('fundus-bd-reset');
		if (resetBtn) {
			resetBtn.addEventListener('click', async () => {
				let n;
				try {
					n = await call('POST', '', { op: 'resetinfo' });
				} catch (e) {
					msg.textContent = e.message;
					return;
				}
				if (!n.binders && !n.tabs) {
					msg.textContent = t('No filing binders yet – nothing to reset.');
					return;
				}
				const a = await window.FundusAsk({
					title: t('Reset your whole filing?'),
					text: t('These are removed:'),
					chips: [t('{n} filing binders', { n: n.binders }), t('{n} tabs', { n: n.tabs }), t('{n} filed by hand', { n: n.hand })],
					after: t('Your files and the private area stay untouched. Then the proposal opens.'),
					// a copy first, as for the template (1.2.7.55 – one door)
					check: { label: t('Save your present filing as a file first'), checked: true },
					ok: t('Reset filing'),
					cancel: t('Cancel'),
					danger: true,
				});
				if (!a.ok) {
					return;
				}
				const go = a.checked ? await window.FundusCopyFirst(fileUrl(), t, t('Reset filing')) : true;
				if (!go) {
					msg.textContent = go === null ? t('The copy could not be saved – nothing was reset.') : t('Nothing was replaced.');
					return;
				}
				busy(t('Your filing is being reset …'));
				let ok = false;
				try {
					ok = await change({ op: 'reset' }, () => {});
				} finally {
					idle();
				}
				if (!ok) {
					closeProposal();   // the reason stays in the message line
					return;
				}
				msg.textContent = t('Filing reset.');
				const pb = document.getElementById('fundus-bd-propose');
				if (pb && !pb.disabled) {
					propose();
				} else {
					closeProposal();
				}
			});
		}
		(async () => {
			// a small spinner while the filing is fetched (1.2.7.50, Jo) – it may be worked out first, which takes a while
			msg.textContent = '';
			const ld = el('span', 'icon-loading-small fundus-busy-spin');
			ld.setAttribute('aria-hidden', 'true');
			msg.append(ld, el('span', '', t('Loading …')));
			msg.classList.add('fundus-busy');
			try {
				editor.set(await call('GET', ''));
				msg.classList.remove('fundus-busy');
				msg.textContent = '';
				if (location.hash === '#fundus-propose') {
					// … or when asked for by the hint above the list (1.3.1.6); once – a reload is the ordinary page
					history.replaceState(history.state, '', location.pathname + location.search + '#fundus-binders');
					const h = document.getElementById('fundus-binders');
					if (h) {
						h.scrollIntoView({ block: 'start' });
					}
					propBtn.click();
				} else if (!info.nodes.length && !propBtn.disabled) {
					propose(true);   // no binders yet: what Fundus proposes at once (1.3.2.8)
				}
			} catch (e) {
				msg.classList.remove('fundus-busy');
				msg.textContent = e.message;
			}
		})();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', () => {
			start();
			window.FundusScrollShade();
		});
	} else {
		start();
		window.FundusScrollShade();
	}
}());
/*
 * "Re-read files" and "Do not read these files" (1.3.3.18). They stood in the menu of the old Fundus page; the page now
 * shows the app, which has no such menu, so they are here with the other settings – reached from the app too.
 *
 * Saving the exclusions is three steps, and all three belong together (as on the old page): the list is saved; entries
 * that are excluded now leave the index, part by part, with a running count; and files that are no longer excluded are
 * queued to be read. Without the last one they would be missing from the search until they change.
 */
(function () {
	'use strict';
	function startReading() {
		const $ = (id) => document.getElementById(id);
		if (!$('fundus-reading')) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const n = (x) => Number(x || 0).toLocaleString(document.documentElement.lang || undefined);
		const call = async (path, body) => {
			const r = await fetch(window.OC.generateUrl('/apps/fundus' + path), {
				method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
				headers: Object.assign({ requesttoken: window.OC.requestToken, Accept: 'application/json' }, body ? { 'Content-Type': 'application/json' } : {}),
				body: body ? JSON.stringify(body) : undefined,
			});
			const j = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error((j && j.error) || ('HTTP ' + r.status));
			}
			return j;
		};
		const text = $('fundus-rd-text');
		const buttons = [$('fundus-rd-save'), $('fundus-rd-defaults')];
		const rescan = $('fundus-rd-rescan');
		let defaults = '';

		/** At work: a small spinner with the text, field and buttons rest; otherwise only the text. */
		const say = (box, words, on) => {
			box.textContent = '';
			if (on) {
				const sp = document.createElement('span');
				sp.className = 'icon-loading-small fundus-busy-spin';
				sp.setAttribute('aria-hidden', 'true');
				box.appendChild(sp);
			}
			box.appendChild(document.createTextNode(words));
			box.classList.toggle('fundus-busy', !!on);
		};
		const work = (on, words) => {
			say($('fundus-rd-msg'), words, on);
			text.readOnly = on;
			rescan.disabled = on;   // one of the two at a time: both queue files
			buttons.forEach((b) => {
				b.disabled = on;
			});
		};

		rescan.addEventListener('click', async () => {
			const box = $('fundus-rd-rescanmsg');
			rescan.disabled = true;
			say(box, t('Queuing your files …'), true);
			try {
				const r = await call('/api/rescan', {});
				say(box, r.queued ? t('{n} files queued.', { n: n(r.queued) }) : t('Your files are queued already.'), false);
			} catch (e) {
				say(box, t('Could not queue files: {err}', { err: e.message }), false);
			}
			rescan.disabled = false;
		});

		$('fundus-rd-defaults').addEventListener('click', () => {
			text.value = defaults;   // only put into the field: it counts once it is saved
			text.focus();
		});

		$('fundus-rd-save').addEventListener('click', async () => {
			work(true, t('Saving …'));
			try {
				const r = await call('/api/excludes', { text: text.value });
				let checked = 0;
				let removed = 0;
				let after = 0;
				for (;;) {
					work(true, t('Tidying up: {checked} of {total} entries checked, {removed} removed …',
						{ checked: n(checked), total: n(r.total), removed: n(removed) }));
					const step = await call('/api/excludes/cleanup', { after });
					checked += step.checked;
					removed += step.removed;
					after = step.last;
					if (step.done) {
						break;
					}
				}
				if (r.relaxed) {   // a pattern was dropped: files it kept out may come in now
					work(true, t('Queuing files that are no longer excluded …'));
					await call('/api/rescan', {});
				}
				work(false, t('Exclusions saved: {checked} entries checked, {n} removed.', { checked: n(checked), n: n(removed) }));
			} catch (e) {
				work(false, t('Could not save: {err}', { err: e.message }));
			}
		});

		(async () => {
			work(true, t('Loading the list …'));
			try {
				const r = await call('/api/excludes');
				defaults = r.defaults || '';
				text.value = r.text || '';
				work(false, '');
			} catch (e) {
				work(false, t('Could not load the list: {err}', { err: e.message }));
				buttons.forEach((b) => {
					b.disabled = true;   // an empty field must never be saved over the list on the server
				});
				text.readOnly = true;
			}
		})();
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startReading);
	} else {
		startReading();
	}
}());
