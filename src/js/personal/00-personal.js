//@@ personal.js – whole of js/personal.js
/*
 * Personal settings → Fundus (1.1.1.97): the user's own text recognition – switch, folders to
 * recognise in and folders to leave out. Each change is saved at once (text fields when left
 * or with Enter), as on the admin page.
 */
(function () {
	'use strict';
	function start() {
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
					try {
						accounts = (await call('accounts/delete', { id: a.id })).accounts;
						draw();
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
			form.username.value = a ? a.username : '';
			form.password.placeholder = a && a.hasPassword ? t('unchanged') : '';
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
			port: Number(port.value) || 993, username: form.username.value.trim(), password: form.password.value,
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
				msg.textContent = t('Connection works – {n} folders. Choose the folders to index, then save.', { n: r.folders.length });
			} catch (e) {
				msg.textContent = words(e);
			} finally {
				fetching = false;
				ptr.classList.remove('busy');
			}
		};
		document.getElementById('fundus-mail-test').addEventListener('click', fetchFolders);
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const v = values();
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
				accounts = (await call('accounts')).accounts;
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
		const open = new Set();   // nodes whose rules are unfolded
		let focusAfter = 0;       // a new node: its name field gets the cursor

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

		async function change(what, done) {
			msg.textContent = t('Saving …');
			try {
				const r = await call('POST', '', what);
				info = r;
				if (done) {
					done(r);
				}
				draw();
				msg.textContent = t('Saved');
			} catch (e) {
				msg.textContent = e.message;
				draw();
			}
		}

		/** Nextcloud's folder picker, as for the areas on the admin page. */
		const pickFolder = (inp, onPick) => {
			const d = window.OC && window.OC.dialogs;
			if (!d || typeof d.filepicker !== 'function') {
				return;
			}
			const have = split(inp.value);
			d.filepicker(t('Choose folder …'), (path) => {
				const p = Array.isArray(path) ? path[0] : path;
				if (typeof p !== 'string' || p === '' || p === '/') {
					return;
				}
				const f = '/' + p.replace(/^\/+|\/+$/g, '');
				if (!have.includes(f)) {
					inp.value = have.concat(f).join('; ');
					onPick(inp.value);
				}
			}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, have.length ? have[have.length - 1] : '/', { allowDirectoryChooser: true });
		};
		const field = (label, value, hint, onChange, wide, folders) => {
			const w = el('label', 'fundus-dr-field' + (wide ? ' fundus-dr-wide' : '') + (folders ? ' fundus-dr-folders' : ''));
			const i = el(wide ? 'textarea' : 'input');
			if (!wide) {
				i.type = 'text';
			} else {
				i.rows = Math.min(5, Math.ceil(String(value).length / 90) + 1);
			}
			i.value = value;
			i.placeholder = hint;
			i.spellcheck = false;
			i.autocapitalize = 'off';
			i.addEventListener('change', () => onChange(i.value));
			w.appendChild(el('span', '', label));
			if (folders) {
				const box = el('span', 'fundus-dr-pickbox');
				const b = el('button', 'fundus-dr-pick');
				b.type = 'button';
				b.title = t('Choose folder …');
				b.setAttribute('aria-label', t('Choose folder …'));
				b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
				b.addEventListener('click', (ev) => {
					ev.preventDefault();
					pickFolder(i, onChange);
				});
				box.append(i, b);
				w.appendChild(box);
			} else {
				w.appendChild(i);
			}
			return w;
		};

		function rulesOf(n) {
			const r = n.rules || {};
			const save = (patch) => change({ op: 'set', id: n.id, rules: Object.assign({}, r, patch) });
			const box = el('div', 'fundus-dr-row fundus-bd-rules');
			box.appendChild(el('p', 'fundus-admin-hint fundus-dr-wide', t('Fundus files a document here when it has one of these words, senders or folders – and, if types are ticked, is of one of them. A tab only gets documents that also suit the binders above it. Without any rules only what you put here yourself.')));
			box.appendChild(field(t('Words or numbers'), (r.words || []).join('; '), t('e.g. B-VF533; Kfz-Steuer – separated by ;'), (v) => save({ words: split(v) }), true));
			box.appendChild(field(t('Senders'), (r.senders || []).join('; '), t('Company names or mail addresses (@domain.de), separated by ;'), (v) => save({ senders: split(v) })));
			box.appendChild(field(t('Folders'), (r.folders || []).join('; '), t('e.g. /House/Craftsmen'), (v) => save({ folders: split(v) }), false, true));
			// only these document types
			const types = el('div', 'fundus-dr-field fundus-dr-wide fundus-bd-types');
			types.appendChild(el('span', '', t('Only these document types (none ticked: all)')));
			const tl = el('div', 'fundus-bd-checks');
			info.types.forEach((ty) => {
				const id = 'fundus-bd-t-' + n.id + '-' + ty.id;
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = id;
				c.checked = (r.types || []).includes(ty.id);
				c.addEventListener('change', () => save({ types: info.types.filter((x) => x.id === ty.id ? c.checked : (r.types || []).includes(x.id)).map((x) => x.id) }));
				const lab = el('label', '', ty.name);
				lab.htmlFor = id;
				const w = el('span', 'fundus-bd-check');
				w.append(c, lab);
				tl.appendChild(w);
			});
			types.appendChild(tl);
			box.appendChild(types);
			// not what lies in another binder (only binders at the top, not its own)
			const tops = info.nodes.filter((x) => x.depth === 1 && !n.path.startsWith(x.path + ' › ') && x.id !== n.id);
			if (tops.length) {
				const ex = el('div', 'fundus-dr-field fundus-dr-wide fundus-bd-types');
				ex.appendChild(el('span', '', t('Not what already lies in')));
				const el2 = el('div', 'fundus-bd-checks');
				tops.forEach((x) => {
					const id = 'fundus-bd-x-' + n.id + '-' + x.id;
					const c = el('input', 'checkbox');
					c.type = 'checkbox';
					c.id = id;
					c.checked = (r.except || []).includes(x.id);
					c.addEventListener('change', () => save({ except: tops.filter((y) => y.id === x.id ? c.checked : (r.except || []).includes(y.id)).map((y) => y.id) }));
					const lab = el('label', '', x.name);
					lab.htmlFor = id;
					const w = el('span', 'fundus-bd-check');
					w.append(c, lab);
					el2.appendChild(w);
				});
				ex.appendChild(el2);
				box.appendChild(ex);
			}
			return box;
		}

		function nodeEl(n) {
			const item = el('div', 'fundus-bd-node fundus-bd-d' + n.depth);
			const head = el('div', 'fundus-bd-head');
			const fold = el('button', 'fundus-bd-fold', open.has(n.id) ? '▾' : '▸');
			fold.type = 'button';
			fold.title = t('Rules');
			fold.setAttribute('aria-label', t('Rules'));
			fold.setAttribute('aria-expanded', open.has(n.id) ? 'true' : 'false');
			fold.addEventListener('click', () => {
				if (open.has(n.id)) {
					open.delete(n.id);
				} else {
					open.add(n.id);
				}
				draw();
			});
			const name = el('input', 'fundus-bd-name');
			name.type = 'text';
			name.value = n.name;
			name.setAttribute('aria-label', n.depth === 1 ? t('Name of the filing binder') : t('Name of the tab'));
			name.addEventListener('change', () => {
				const v = name.value.trim();
				if (v && v !== n.name) {
					change({ op: 'set', id: n.id, name: v });
				} else {
					name.value = n.name;
				}
			});
			name.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					name.blur();
				}
			});
			const rules = n.rules || {};
			const ruled = ['words', 'senders', 'folders', 'types'].some((k) => (rules[k] || []).length);
			const count = el('button', 'fundus-bd-count', String(n.count || 0));
			count.type = 'button';
			count.title = t('Show its documents in Fundus');
			count.addEventListener('click', () => showDocs(refOf(n)));
			head.append(fold, name, count);
			if (!ruled) {
				head.appendChild(el('span', 'fundus-bd-norules', t('only by hand')));
			}
			if (n.depth < info.max) {
				const add = el('button', 'fundus-bd-addtab', t('+ Tab'));
				add.type = 'button';
				add.title = t('A new tab in “{name}”', { name: n.name });
				add.addEventListener('click', () => change({ op: 'add', parent: n.id, name: '' }, (r) => {
					focusAfter = r.id;
				}));
				head.appendChild(add);
			}
			const del = el('button', 'fundus-bd-del', '×');
			del.type = 'button';
			del.title = t('Remove “{name}”', { name: n.name });
			del.setAttribute('aria-label', del.title);
			del.addEventListener('click', () => {
				const below = info.nodes.filter((x) => x.path.startsWith(n.path + ' › ')).length;
				const q = below ? t('Remove “{name}” with its {n} tabs? Your documents stay where they are.', { name: n.name, n: below })
					: t('Remove “{name}”? Your documents stay where they are.', { name: n.name });
				if (window.confirm(q)) {
					open.delete(n.id);
					change({ op: 'del', id: n.id });
				}
			});
			head.appendChild(del);
			item.appendChild(head);
			if (open.has(n.id)) {
				item.appendChild(rulesOf(n));
			}
			return item;
		}

		function draw() {
			treeBox.textContent = '';
			const kids = {};
			info.nodes.forEach((n) => {
				(kids[n.parent] = kids[n.parent] || []).push(n);
			});
			const walk = (parent, into) => {
				(kids[parent] || []).forEach((n) => {
					const item = nodeEl(n);
					into.appendChild(item);
					if (kids[n.id]) {
						const sub = el('div', 'fundus-bd-kids');
						item.appendChild(sub);
						walk(n.id, sub);
					}
				});
			};
			walk(0, treeBox);
			if (!info.nodes.length) {
				treeBox.appendChild(el('p', 'fundus-admin-hint', t('No filing binders yet.')));
			}
			inboxEl.textContent = '';
			if (info.nodes.length) {
				const b = el('button', 'fundus-bd-inboxbtn', t('Inbox: {n} documents without a place', { n: info.inbox || 0 }));
				b.type = 'button';
				b.title = t('Show them in Fundus');
				b.addEventListener('click', () => showDocs(t('inbox')));
				inboxEl.appendChild(b);
			}
			if (focusAfter) {
				const i = info.nodes.findIndex((x) => x.id === focusAfter);
				focusAfter = 0;
				const inp = treeBox.querySelectorAll('.fundus-bd-name')[i];
				if (inp) {
					inp.focus({ preventScroll: true });
					inp.select();
					inp.scrollIntoView({ block: 'nearest' });
				}
			}
		}

		// ------------------------------------------------ the proposal

		async function propose() {
			propBox.hidden = false;
			propBox.textContent = '';
			propBox.appendChild(el('p', 'fundus-admin-hint', t('Fundus looks through your documents …')));
			let items;
			try {
				items = (await call('GET', '/proposal')).items || [];
			} catch (e) {
				propBox.textContent = e.message;
				return;
			}
			propBox.textContent = '';
			propBox.appendChild(el('h4', '', t('Proposal for your filing')));
			propBox.appendChild(el('p', 'fundus-admin-hint', t('With the number of your documents each would hold now. Ticked are those with documents; ✱ made from your documents (number plates, craftsmen, shops). You can rename, change and remove everything afterwards.')));
			const list = el('div', 'fundus-bd-plist');
			const boxes = {};
			const byKey = {};
			items.forEach((it) => {
				byKey[it.key] = it;
			});
			items.forEach((it) => {
				const row = el('div', 'fundus-bd-prow fundus-bd-d' + it.depth + (it.count ? '' : ' fundus-bd-empty'));
				const id = 'fundus-bd-p-' + items.indexOf(it);
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = id;
				c.checked = !!it.count && !it.exists;
				c.disabled = !!it.exists;
				boxes[it.key] = c;
				c.addEventListener('change', () => {
					// a tab brings its binder; a binder taken away takes its tabs
					if (c.checked) {
						for (let p = byKey[it.parent]; p; p = byKey[p.parent]) {
							if (boxes[p.key] && !boxes[p.key].disabled) {
								boxes[p.key].checked = true;
							}
						}
					} else {
						items.filter((x) => x.key.startsWith(it.key + '.')).forEach((x) => {
							if (!boxes[x.key].disabled) {
								boxes[x.key].checked = false;
							}
						});
					}
				});
				const lab = el('label', '', (it.star ? '✱ ' : '') + it.name);
				lab.htmlFor = id;
				row.append(c, lab, el('span', 'fundus-bd-pcount', it.exists ? t('already there') : String(it.count)));
				list.appendChild(row);
			});
			propBox.appendChild(list);
			const go = el('button', 'primary', t('Take over'));
			go.type = 'button';
			const no = el('button', '', t('Cancel'));
			no.type = 'button';
			no.addEventListener('click', () => {
				propBox.hidden = true;
				propBox.textContent = '';
			});
			go.addEventListener('click', () => {
				const keys = items.filter((it) => boxes[it.key].checked && !it.exists).map((it) => it.key);
				go.disabled = true;
				change({ op: 'adopt', keys }, (r) => {
					propBox.hidden = true;
					propBox.textContent = '';
					msg.textContent = t('{n} filing binders and tabs made', { n: r.n || 0 });
				});
			});
			const row = el('p', 'fundus-admin-row');
			row.append(go, no);
			propBox.appendChild(row);
			propBox.scrollIntoView({ block: 'nearest' });
		}

		document.getElementById('fundus-bd-add').addEventListener('click', () => change({ op: 'add', parent: 0, name: '' }, (r) => {
			focusAfter = r.id;
		}));
		document.getElementById('fundus-bd-propose').addEventListener('click', propose);
		(async () => {
			msg.textContent = t('Loading …');
			try {
				info = await call('GET', '');
				msg.textContent = '';
				draw();
				if (!info.nodes.length) {
					propose();   // a start: Fundus' proposal right away
				}
			} catch (e) {
				msg.textContent = e.message;
			}
		})();
	}

	/*
	 * The shadow at the edge of a framed list where more follows (1.2.6.42, .fundus-scrollbox in admin.css) – set
	 * while scrolling and whenever lists change or appear. The same in admin.js and personal.js.
	 */
	function scrollShade() {
		const mark = (el) => {
			el.classList.toggle('fsb-more-up', el.scrollTop > 2);
			el.classList.toggle('fsb-more-down', el.scrollTop + el.clientHeight < el.scrollHeight - 2);
		};
		const all = () => document.querySelectorAll('.fundus-scrollbox').forEach(mark);
		document.addEventListener('scroll', (e) => {
			if (e.target instanceof Element && e.target.classList.contains('fundus-scrollbox')) {
				mark(e.target);
			}
		}, true);
		let queued = false;
		const soon = () => {
			if (!queued) {
				queued = true;
				requestAnimationFrame(() => {
					queued = false;
					all();
				});
			}
		};
		new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
		window.addEventListener('resize', soon);
		all();
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', () => {
			start();
			scrollShade();
		});
	} else {
		start();
		scrollShade();
	}
}());
