/*
 * Personal settings → Fundus (1.1.1.97): the user's own text recognition – switch, folders to
 * recognise in and folders to leave out. Each change is saved at once (text fields when left
 * or with Enter), as on the admin page.
 */
(function () {
	'use strict';
	function start() {
		mailStart();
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
	 * Mail accounts (1.1.1.120): the list with how far each is indexed, "Add account", and the form
	 * with "Test connection" – which signs in and offers the folders to index (inbox and sent mails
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
				who.textContent = a.username + ' · ' + a.host;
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
			// the folders chosen so far (names as stored); "Test connection" brings the whole list
			folderBoxes(a ? a.folders.map((raw) => ({ raw, name: raw, special: raw.toUpperCase() === 'INBOX' ? 'inbox' : '' })) : [], a ? a.folders : []);
			msg.textContent = '';
			form.host.focus();
		};
		sec.addEventListener('change', () => {
			if (port.value === '993' || port.value === '143' || port.value === '') {
				port.value = sec.value === 'ssl' ? 993 : 143;
			}
		});
		const values = () => ({
			id: editing ? editing.id : 0, label: form.label.value.trim(), host: form.host.value.trim(), security: sec.value,
			port: Number(port.value) || 993, username: form.username.value.trim(), password: form.password.value,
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
		document.getElementById('fundus-mail-add').addEventListener('click', () => openForm(null));
		document.getElementById('fundus-mail-cancel').addEventListener('click', () => {
			form.hidden = true;
			msg.textContent = '';
		});
		document.getElementById('fundus-mail-test').addEventListener('click', async () => {
			msg.textContent = t('Connecting …');
			try {
				const r = await call('test', values());
				const before = Array.from(flist.querySelectorAll('input:checked')).map((c) => c.value);
				folderBoxes(r.folders, before.length ? before : r.suggest);
				msg.textContent = t('Connection works – {n} folders. Choose the folders to index, then save.', { n: r.folders.length });
			} catch (e) {
				msg.textContent = words(e);
			}
		});
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const v = values();
			const boxes = flist.querySelectorAll('input[type=checkbox]');
			if (boxes.length) {
				v.folders = Array.from(boxes).filter((c) => c.checked).map((c) => c.value);
			}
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

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}());
