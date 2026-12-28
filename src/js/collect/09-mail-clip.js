//@@ collect.js – mails as clips: the collect dialog's part for them (1.3.5.17)
/*
 * MAILS IN THE COLLECT DIALOG (1.3.5.17, Jo). What a clip of a mail is: A MAIL AS A CLIP in lib/Service/CollectService.php.
 *  1. The ways in: mails chosen in the list → "Collect" in the bar (15-select.js), and "Collect mail" in the share menu of an open mail. Both
 *     open the usual dialog with the kind "mail" – folder, tags, binder, title, note as for every clip. The kind has no button of its
 *     own there and is never remembered: the next "+" offers the kind chosen before.
 *  2. One request per mail, one after the other; a mail saved leaves the list of those chosen, so after a fault "Collect" goes on
 *     with the rest.
 *  3. A mail collected in this folder before: asked once (replace, keep both, leave it out), with several "Apply to all".
 *  4. The binder chosen takes the clip and its attachments. The tags are the clip's.
 *  5. Pictures from the internet: off unless the personal settings load them always (they tell the sender).
 *  6. The folder (1.3.6.2, Jo): a mail that begins with a web address suggests the folder of that site, as a web page does. The server tells
 *     the address from its index (url). Several mails: only when all lead to the same site – they share one folder.
 * Tests: ui/mail_clip.js, ui/nc_mail_clip.js
 */
(function () {
	'use strict';
	/** c: what the dialog lends – { tr, el, request, busy, setMsg, askChoice, convertWeb, changed } */
	window.FundusMailClip = function (c) {
		const { tr, el } = c;
		let list = [];
		const node = el('div', 'fx-col-field fx-col-docs');
		node.dataset.f = 'mails';
		const cap = el('span', 'fx-col-label', '');
		const chips = el('ul', 'fx-col-chosen');
		const lab = el('label', 'fx-col-mailpics');
		const pics = el('input');
		pics.type = 'checkbox';
		lab.append(pics, document.createTextNode(' ' + tr('Load pictures from the internet (the sender learns of it)')));
		node.append(cap, chips, lab);

		function draw() {
			cap.textContent = tr(list.length === 1 ? 'Mail' : 'Mails');
			chips.textContent = '';
			list.forEach((h) => {
				const li = el('li', 'fx-col-chip');
				li.append(el('span', 'fx-col-chip-name', h.title || h.name), el('span', 'fx-col-chip-sub', (h.mail && h.mail.from) || ''));
				if (list.length > 1) {
					const x = el('button', 'fx-col-chip-x', '×');
					x.type = 'button';
					x.setAttribute('aria-label', tr('Remove'));
					x.addEventListener('click', () => {
						list = list.filter((o) => o !== h);
						draw();
						c.changed(list);
					});
					li.appendChild(x);
				}
				chips.appendChild(li);
			});
		}

		let urls = {};
		let asked = 0;
		/** Rule 6: the address all mails still chosen agree on, '' without. site: address → name of the site. */
		function url(site) {
			const all = list.map((h) => urls[h.fileId] || '');
			return all.length && all.every((u) => u && site(u) === site(all[0])) ? all[0] : '';
		}
		/** Asks for the addresses; resolves when known (also when the server does not answer: then without a suggestion). */
		function askUrls() {
			const n = ++asked;
			urls = {};
			return c.request('GET', '/api/collect/mail/urls?ids=' + list.map((h) => h.fileId).join(',')).then((r) => {
				if (n === asked) {
					urls = r.urls || {};
				}
			}).catch(() => {});
		}

		function set(mails) {
			list = mails.slice();
			const d = document.querySelector('[data-mail-pics]');
			pics.checked = !!d && d.dataset.mailPics === '1';
			draw();
		}

		const why = (w) => (/too large/.test(w) ? tr('too large') : tr('not allowed on this server'));

		/** Rule 2. f: folder, title, tags, note. → what the dialog's last page tells, or null (cancelled, said already) */
		async function run(f) {
			const all = list.length;
			const names = [];
			const ids = [];
			const res = { folder: f.folder, names, images: 0, webLeft: 0, skipped: [], leftOut: 0, omitted: 0 };
			const t0 = Date.now();
			let forAll = '';
			let first = null;
			while (list.length) {
				const h = list[0];
				const label = (all > 1 ? (all - list.length + 1) + '/' + all + ' · ' : '') + (h.title || h.name);
				const data = { id: h.fileId, folder: f.folder, title: all === 1 ? f.title : '', tags: f.tags, note: f.note, pictures: pics.checked ? 1 : 0 };
				c.busy(true, label, all > 1);
				let r;
				try {
					r = await c.request('POST', '/api/collect/mail', data);
					if (r.exists) {
						c.busy(false);
						let mode = forAll;
						if (!mode) {
							const btn = [{ id: 'skip', label: tr(all > 1 ? 'Leave out' : 'Cancel') }, { id: 'overwrite', label: tr('Replace'), danger: true }, { id: 'keep', label: tr('Keep both') }];
							const a = await c.askChoice(tr('This mail is collected here already'), tr('It is in “{folder}” as “{name}”. Do you want to replace it, or keep both?', { folder: r.folder || '/', name: r.name }), btn, list.length > 1);
							mode = a.id;
							forAll = a.all ? mode : '';
						}
						if (mode === 'skip') {
							res.omitted++;
							list.shift();
							draw();
							continue;
						}
						c.busy(true, label, all > 1);
						r = await c.request('POST', '/api/collect/mail', Object.assign(data, { onExists: mode }));
					}
				} catch (e) {
					const m = String(e.message || '');
					throw new Error((all > 1 ? '“' + (h.title || h.name) + '”: ' : '') + (/gone/.test(m) ? tr('This mail is no longer on the mail server.')
						: /^imap/.test(m) ? tr('The mail server could not be reached. Please try again later.') : m || tr('Saving failed.')));
				}
				if (r.webImages && r.webImages.length) {
					const got = await c.convertWeb(r);
					r.images += got;
					r.webLeft = r.webImages.length - got;
				}
				first = first || r;
				res.folder = r.folder;
				res.images += r.images || 0;
				res.webLeft += r.webLeft || 0;
				res.leftOut += r.leftOut || 0;
				[r].concat(r.files || []).forEach((x) => {
					ids.push(x.fileId);
					names.push(x.name);
				});
				(r.skipped || []).forEach((x) => res.skipped.push(x.name + ' (' + why(x.why) + ')'));
				list.shift();
				draw();
			}
			if (!first) {
				c.busy(false);
				c.setMsg(tr('Saving was cancelled – nothing was saved.'), true);
				return null;
			}
			return Object.assign({}, first, res, { ids, late: [], webOver: 0, seconds: (Date.now() - t0) / 1000, timing: null });
		}
		/** What the last page adds for mails. */
		const said = (r) => (r.skipped && r.skipped.length ? ' ' + tr('Not taken: {names}.', { names: r.skipped.join(', ') }) : '')
			+ (r.leftOut ? ' ' + (r.leftOut === 1 ? tr('1 picture from the internet was left out.') : tr('{n} pictures from the internet were left out.', { n: r.leftOut })) : '')
			+ (r.omitted ? ' ' + (r.omitted === 1 ? tr('1 mail was here already and was left out.') : tr('{n} mails were here already and were left out.', { n: r.omitted })) : '');

		return { node, set, run, said, url, askUrls, get list() { return list; } };
	};
}());
