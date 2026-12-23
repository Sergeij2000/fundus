//@@ admin.js – whole of js/admin.js
/*
 * Administration settings → Fundus (1.1.1.37): each change is saved at once.
 * Text recognition (1.1.1.71): its switch and languages go the same way, one queue for all.
 */
(function () {
	'use strict';
	/** The template's file name, with the day and the time (1.2.7.36, Jo): fundus-ablage-vorlage-2026-12-20_15-48.json */
	window.FundusTemplateFileName = () => {
		const d = new Date();
		const z = (n) => String(n).padStart(2, '0');
		return 'fundus-ablage-vorlage-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '_' + z(d.getHours()) + '-' + z(d.getMinutes()) + '.json';
	};
	/**
	 * The template saved as a file (1.2.7.57, Jo: one door – a button, not a link; the same for "Vorlage exportieren"
	 * and the copy before a reset): fetched in full, then saved. @return whether it was saved
	 */
	window.FundusSaveTemplate = async () => {
		try {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/admin/ai/export'), { credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken } });
			if (!r.ok) {
				throw new Error(String(r.status));
			}
			const blob = await r.blob();
			const link = document.createElement('a');
			link.href = URL.createObjectURL(blob);
			link.download = window.FundusTemplateFileName();
			document.body.appendChild(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(link.href), 60000);
			return true;
		} catch (e) {
			return false;
		}
	};
	/**
	 * The copy before the template is replaced (1.3.1.2, Jo: ticked, but no file came): the server puts it into the
	 * admin's own files and reads it back – a download may be dropped by the browser without a word.
	 * @return its path, or '' when it could not be saved
	 */
	window.FundusBackupTemplate = async () => {
		try {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/admin/ai/backup'), { method: 'POST', credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken || '' } });
			return r.ok ? String((await r.json()).saved || '') : '';
		} catch (e) {
			return '';
		}
	};
	/**
	 * When a set was made and changed last, and how (1.2.7.29, Jo): "made on 07.12.2026 · changed last on 20.12.2026
	 * at 13:45 (AI proposals adopted)". Empty for a set from before (no times kept then).
	 */
	function metaLine(m, t, withMade) {
		if (!m || !m.changed) {
			return '';
		}
		const day = (s) => new Date(s * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
		const time = (s) => new Date(s * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
		const how = { hand: t('by hand'), reset: t('reset'), ai: t('AI proposals adopted'), import: t('imported') }[m.how] || t('by hand');
		const parts = [];
		if (withMade && m.created) {
			parts.push(t('made on {date}', { date: day(m.created) }));
		}
		parts.push(t('changed last on {date} at {time} ({how})', { date: day(m.changed), time: time(m.changed), how: how }));
		return parts.join(' · ');
	}
	function start() {
		const root = document.getElementById('fundus-admin');
		if (!root) {
			return;
		}
		const msg = document.getElementById('fundus-admin-msg');
		const sub = document.getElementById('fundus-net-sub') || root.querySelector('.fundus-admin-sub');
		const net = document.getElementById('fundus-net');
		const ocrOn = document.getElementById('fundus-ocr-on');
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const draw = () => {
			sub.classList.toggle('fundus-off', !net.checked);
		};
		// every request ends after 30 s at the latest (1.1.1.87): one that hung held up all later
		// changes, which are sent one after the other
		const post = (path, body) => {
			const ac = window.AbortController ? new AbortController() : null;
			const timer = ac ? setTimeout(() => ac.abort(), 30000) : 0;
			return fetch(window.OC.generateUrl('/apps/fundus/api/admin/' + path), {
				method: body === null ? 'GET' : 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken, 'OCS-APIREQUEST': 'true' },
				body: body === null ? undefined : JSON.stringify(body),
				signal: ac ? ac.signal : undefined,
			}).finally(() => clearTimeout(timer));
		};
		// the command that sets up text recognition and video stills (1.2.7.108): copied with one click
		const cp = document.getElementById('fundus-setup-copy');
		if (cp) {
			const label = cp.textContent;
			let back = 0;
			cp.addEventListener('click', async () => {
				const code = document.getElementById('fundus-setup-cmd');
				let ok = false;
				try {
					await navigator.clipboard.writeText(code.textContent);
					ok = true;
				} catch (e) {
					// no clipboard without https: select the text and copy it the old way
					const r = document.createRange();
					r.selectNodeContents(code);
					const s = window.getSelection();
					s.removeAllRanges();
					s.addRange(r);
					ok = document.execCommand('copy');
				}
				cp.textContent = ok ? t('Copied') : t('Please copy the marked text');
				clearTimeout(back);
				back = setTimeout(() => {
					cp.textContent = label;
				}, 2500);
			});
		}
		// text recognition: how many PDFs wait, are done, …
		const fmt = (n) => Number(n || 0).toLocaleString();
		// all users' progress (1.1.1.104, Jo: only an admin sees the totals): the rows of the progress
		// display, a finished step as "✓ number" without a bar; fresh every 30 s while the page is open
		const allBox = document.getElementById('fundus-all');
		const drawAll = (a) => {
			if (!allBox || !a) {
				return;
			}
			allBox.querySelectorAll('.fundus-all-row').forEach((row) => {
				const v = a[row.dataset.k];
				row.hidden = !v;
				if (!v) {
					return;
				}
				const fin = v.total > 0 && v.done >= v.total;
				const pct = v.total > 0 ? Math.floor((v.done * 100) / v.total) : 100;
				row.classList.toggle('fundus-all-done', fin);
				row.querySelector('.fundus-all-bar span').style.width = Math.min(100, pct) + '%';
				row.querySelector('.fundus-all-num').textContent = fin ? '✓ ' + fmt(v.total)
					: t('{done} of {total}', { done: fmt(v.done), total: fmt(v.total) }) + ' · ' + pct + ' %';
			});
			// the server running short of storage (1.2.0.2): the line the server wrote, as in the other displays
			const sp = document.getElementById('fundus-all-space');
			if (sp) {
				sp.hidden = !a.space;
				sp.textContent = a.space ? a.space.text : '';
				sp.classList.toggle('fundus-space-critical', !!a.space && a.space.level === 'critical');
			}
			const u = document.getElementById('fundus-all-users');
			if (u) {
				u.textContent = t('Files of {n} users with a Fundus index together.', { n: fmt(a.users) });
			}
		};
		if (allBox) {
			try {
				drawAll(JSON.parse(allBox.dataset.all || 'null'));
			} catch (e) {
				// shown at the next refresh
			}
			setInterval(async () => {
				if (document.hidden) {
					return;
				}
				try {
					const r = await fetch(window.OC.generateUrl('/apps/fundus/api/admin/progress'), { credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken } });
					if (r.ok) {
						drawAll(await r.json());
					}
				} catch (e) {
					// next time
				}
			}, 30000);
		}
		// the failed PDFs with date, path (a link into the Files app, to its folder) and reason (1.1.1.94)
		// how many failed in all (1.1.2.31, Jo): the list holds only the newest 200
		let failedTotal = Number(document.getElementById('fundus-ocr-counts')?.dataset.failed || 0);
		let failedShown = 0;
		const failedHead = () => {
			const h = document.querySelector('#fundus-ocr-failed .fundus-ocr-failed-head');
			if (h) {
				h.textContent = failedTotal > failedShown
					? t('Failed PDFs – the newest {n} of {total}', { n: fmt(failedShown), total: fmt(failedTotal) })
					: t('Failed PDFs') + ' (' + fmt(failedShown) + ')';
			}
		};
		// set aside for good (1.2.6.45, Jo: the same signed PDFs came back on every "try again"): signed ones by
		// themselves, others with "Hide" in their row; "Show again" brings the hidden ones back among the failed
		let asideNow = null;
		const asideRow = (box, aside) => {
			if (!aside || !(aside.signed > 0 || aside.hand > 0)) {
				return;
			}
			const p = document.createElement('p');
			p.className = 'fundus-admin-row fundus-ocr-aside-row';
			const parts = [];
			if (aside.signed > 0) {
				parts.push(aside.signed === 1 ? t('1 signed PDF (it cannot be changed without breaking its signature)')
					: t('{n} signed PDFs (they cannot be changed without breaking their signature)', { n: fmt(aside.signed) }));
			}
			if (aside.hand > 0) {
				parts.push(aside.hand === 1 ? t('1 PDF hidden by hand') : t('{n} PDFs hidden by hand', { n: fmt(aside.hand) }));
			}
			p.textContent = t('Set aside for good:') + ' ' + parts.join(' · ');
			if (aside.hand > 0) {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fundus-ocr-aside-back';
				b.textContent = t('Show again');
				b.addEventListener('click', () => setAside([], true));
				p.append(' ', b);
			}
			box.append(p);
		};
		const setAside = (ids, back) => {
			tail = tail.then(async () => {
				try {
					const r = await post('ocr/aside', back ? { back: true } : { ids });
					if (!r.ok) {
						throw new Error('HTTP ' + r.status);
					}
					const j = await r.json();
					counts(j.counts, j.speed);
					failedList(j.failedList, j.aside);
					msg.textContent = t('Saved');
				} catch (e) {
					msg.textContent = t('Could not be saved.');
				}
			});
		};
		const failedList = (list, aside) => {
			const box = document.getElementById('fundus-ocr-failed');
			if (!box || !Array.isArray(list)) {
				return;
			}
			if (aside !== undefined) {
				asideNow = aside;
			}
			box.textContent = '';
			failedShown = list.length;
			if (!list.length) {
				asideRow(box, asideNow);
				return;
			}
			const h = document.createElement('p');
			h.className = 'fundus-admin-row fundus-ocr-failed-head';
			h.textContent = t('Failed PDFs');
			const ul = document.createElement('ul');
			ul.className = 'fundus-ocr-failed-list fundus-scrollbox';
			list.forEach((f) => {
				const li = document.createElement('li');
				const when = document.createElement('span');
				when.className = 'fundus-ocr-failed-when';
				when.textContent = new Date(f.t * 1000).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
				const a = document.createElement('a');
				a.href = f.url;
				a.target = '_blank';
				a.rel = 'noopener';
				a.textContent = f.owner + ': ' + f.path;
				a.title = t('Open the folder in Files (as {user})', { user: f.owner });
				const why = document.createElement('span');
				why.className = 'fundus-ocr-failed-why';
				why.textContent = f.why;
				const hide = document.createElement('button');
				hide.type = 'button';
				hide.className = 'fundus-ocr-aside';
				hide.textContent = t('Hide');
				hide.title = t('Hide this PDF for good – it is no longer tried again (unless the file changes)');
				hide.addEventListener('click', () => {
					li.remove();   // gone at once; the counts follow from the server
					failedShown--;
					failedTotal--;
					failedHead();
					setAside([f.id], false);
				});
				li.append(when, a, hide, why);
				ul.append(li);
			});
			box.append(h, ul);
			asideRow(box, asideNow);
			failedHead();
		};
		const failedBox = document.getElementById('fundus-ocr-failed');
		failedList(JSON.parse(failedBox?.dataset.list || '[]'), JSON.parse(failedBox?.dataset.aside || 'null'));
		const counts = (c, sp) => {
			const el = document.getElementById('fundus-ocr-counts');
			if (!el || !c) {
				return;
			}
			// all users' PDFs (1.1.1.92): the progress row on the Fundus page counts only one's own
			const parts = [[t('Waiting'), fmt(c.queued) + (c.sent > 0 ? ' (' + t('{n} at the OCR service', { n: fmt(c.sent) }) + ')' : '')],
				[t('Done'), fmt(c.done)], [t('Had text already'), fmt(c.hastext)], [t('Failed'), fmt(c.failed)]];
			if (c.skipped > 0) {
				parts.push([t('Skipped'), fmt(c.skipped)]);
			}
			el.textContent = t('All users') + ' – ' + parts.map(([k, n]) => k + ': ' + n).join(' · ');
			failedTotal = Number(c.failed) || 0;
			failedHead();
			// the pace (1.1.1.92, Jo: not to be seen that and how fast it goes on)
			const pace = document.getElementById('fundus-ocr-pace');
			if (pace) {
				const p = [];
				p.push(c.hour > 0 ? t('Last hour: {n} PDFs', { n: fmt(c.hour) }) : t('Last hour: none'));
				if (c.last > 0) {
					const d = new Date(c.last * 1000);
					const today = d.toDateString() === new Date().toDateString();
					p.push(t('last recognised {when}', { when: today ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
						: d.toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }));
				}
				if (c.hour > 0 && c.queued > 0) {
					const h = c.queued / c.hour;
					p.push(h < 48 ? t('about {n} h left at this pace', { n: fmt(Math.max(1, Math.round(h))) })
						: t('about {n} days left at this pace', { n: fmt(Math.round(h / 24)) }));
				}
				pace.textContent = p.join(' · ');
				pace.hidden = c.queued === 0 && c.hour === 0;
			}
			const speed = document.getElementById('fundus-ocr-speed');
			if (speed && sp !== undefined) {
				speed.hidden = !sp;
				if (sp) {
					speed.textContent = t('Speed: the last {files} PDFs with {pages} pages took {secs} s – on average {per} s per page',
						{ files: fmt(sp.files), pages: fmt(sp.pages), secs: Number(sp.secs).toLocaleString(), per: Number(sp.perPage).toLocaleString() });
				}
			}
			document.getElementById('fundus-ocr-retry').hidden = !(c.failed > 0);
			document.getElementById('fundus-ocr-zip').hidden = !(c.failed > 0);
			document.getElementById('fundus-ocr-clear').hidden = !(c.queued > 0);
		};
		const countsEl = document.getElementById('fundus-ocr-counts');
		if (countsEl) {
			const d = countsEl.dataset;
			counts({ queued: +d.queued, done: +d.done, hastext: +d.hastext, failed: +d.failed, skipped: +d.skipped,
				sent: +d.sent || 0, hour: +d.hour || 0, last: +d.last || 0 });
		}
		// shown at once (the switch itself), saved one after the other in the order of the changes;
		// a change the server refuses is undone (1.1.1.51)
		let tail = Promise.resolve();
		const save = (el) => {
			const name = el.dataset.name;
			const v = el.type === 'checkbox' ? el.checked : el.value.trim();
			const before = el.type === 'checkbox' ? !v : (el.dataset.saved || '');
			const api = el.dataset.api || 'net';
			const body = {};
			if (name.startsWith('covers.')) {
				body.covers = { [name.slice(7)]: v };
			} else if (name.startsWith('lang.')) {
				body.lang = { [name.slice(5)]: v };
			} else {
				body[name] = v;
			}
			draw();
			msg.textContent = t('Saving …');
			tail = tail.then(async () => {
				try {
					const r = await post(api, body);
					if (!r.ok) {
						const e = await r.json().catch(() => ({}));
						throw new Error(e.error || ('HTTP ' + r.status));
					}
					const back = api === 'ocr' ? await r.json().catch(() => ({})) : {};
					if (el.type !== 'checkbox') {
						el.dataset.saved = el.value.trim();
					}
					if (api === 'ocr') {
						counts(back.counts, back.speed);
						failedList(back.failedList, back.aside);
						const halt = document.getElementById('fundus-ocr-halt');
						if (halt && name === 'on' && v) {
							halt.remove();   // switched on again: the stop is over
						}
					}
					msg.textContent = t('Saved');
				} catch (e) {
					if (el.type === 'checkbox') {
						el.checked = before;
					} else {
						el.value = before;
					}
					msg.textContent = e.message === 'at least one language' ? t('At least one language must stay chosen.')
						: e.message === 'invalid days' ? t('Enter a number of days, or leave it empty for all mails.')
						: e.message === 'invalid folder' ? t('This folder name is not possible.') : t('Could not be saved.');
					draw();
				}
			});
		};
		root.querySelectorAll('input[type=checkbox][data-name]').forEach((el) => el.addEventListener('change', async () => {
			// e-mail off takes every mail out of the index (1.1.5.1): asked first (a Fundus dialog since 1.2.7.10)
			if (el.dataset.name === 'mail' && !el.checked && !(await window.FundusAsk({
				title: t('Switch e-mail off?'),
				text: t('All mails leave the Fundus index. The mailboxes stay as they are; switched on again, the mails are fetched anew.'),
				ok: t('Switch e-mail off'),
				cancel: t('Cancel'),
				danger: true,
			})).ok) {
				el.checked = true;
				return;
			}
			save(el);
		}));
		// text fields (server address, OCR folder): saved when left or with Enter
		root.querySelectorAll('input[type=url][data-name], input[type=text][data-name], input[type=number][data-name]').forEach((el) => {
			el.dataset.saved = el.value.trim();
			el.addEventListener('change', () => save(el));
		});
		// the failed PDFs as a zip (1.1.2.38): a plain download, only those the admin may open himself
		const zipBtn = document.getElementById('fundus-ocr-zip');
		if (zipBtn) {
			zipBtn.addEventListener('click', () => {
				window.location.href = window.OC.generateUrl('/apps/fundus/api/admin/ocr/failed.zip');
			});
		}
				const retry = document.getElementById('fundus-ocr-retry');
		if (retry) {
			retry.addEventListener('click', () => {
				retry.disabled = true;
				tail = tail.then(async () => {
					try {
						const r = await post('ocr/retry', {});
						if (!r.ok) {
							throw new Error('HTTP ' + r.status);
						}
						const j = await r.json();
						counts(j.counts, j.speed);
						failedList(j.failedList, j.aside);
						// switched on again after a stop (1.1.2.88): the switch shows it, the stop note goes
						if (j.on) {
							root.querySelectorAll('input[type=checkbox][data-name="on"]').forEach((el) => {
								el.checked = true;
							});
							const halt = document.getElementById('fundus-ocr-halt');
							if (halt) {
								halt.remove();
							}
						}
						msg.textContent = t('Saved');
					} catch (e) {
						msg.textContent = t('Could not be saved.');
					}
					retry.disabled = false;
				});
			});
			// "Empty the queue" (1.1.1.85): the first click asks, the second within 4 s empties
			const clear = document.getElementById('fundus-ocr-clear');
			let armed = 0;
			clear.addEventListener('click', () => {
				if (!armed) {
					clear.textContent = clear.dataset.ask;
					clear.classList.add('fundus-admin-ask');
					armed = setTimeout(() => {
						armed = 0;
						clear.textContent = clear.dataset.label;
						clear.classList.remove('fundus-admin-ask');
					}, 4000);
					return;
				}
				clearTimeout(armed);
				armed = 0;
				clear.textContent = clear.dataset.label;
				clear.classList.remove('fundus-admin-ask');
				clear.disabled = true;
				tail = tail.then(async () => {
					try {
						const r = await post('ocr/clear', {});
						if (!r.ok) {
							throw new Error('HTTP ' + r.status);
						}
						const j = await r.json();
						counts(j.counts, j.speed);
						failedList(j.failedList, j.aside);
						msg.textContent = t('Saved');
					} catch (e) {
						msg.textContent = t('Could not be saved.');
					}
					clear.disabled = false;
				});
			});
			// the counts move while the background job works: fresh every 30 s while the page is open
			setInterval(async () => {
				if (document.hidden || !ocrOn.checked) {
					return;
				}
				try {
					const r = await post('ocr', null);
					if (r.ok) {
						const j = await r.json();
						counts(j.counts, j.speed);
						failedList(j.failedList, j.aside);
						// stopped meanwhile (1.1.1.93, Jo: no error was to be seen): the switch goes off,
						// the notice appears without reloading the page
						if (j.halt && !j.on) {
							ocrOn.checked = false;
							let box = document.getElementById('fundus-ocr-halt');
							if (!box) {
								box = document.createElement('p');
								box.className = 'fundus-admin-halt';
								box.id = 'fundus-ocr-halt';
								document.querySelector('#fundus-ocr h3').after(box);
							}
							const h = j.halt;
							box.textContent = t('OCR stopped on {when} after an error and is switched off: {file} – {why}. The file is unchanged. Check it, then switch OCR on again.', {
								when: new Date((h.t || 0) * 1000).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
								file: [h.owner, h.path].filter(Boolean).join(': '), why: h.why || '' });
						}
					}
				} catch (e) {
					// next time
				}
			}, 30000);
		}
		draw();
		docRules(post, msg, t);
		binderTemplate(post, t);
	}

	/*
	 * The template of the filing binders (1.2.7.4, Jo: "the admin may make a company's default set instead of the
	 * private person's"): start from a built-in set, change it in the same editor as the personal page (js/binders.js),
	 * the company's own addresses. Each change is saved at once.
	 */
	function binderTemplate(post, t) {
		const box = document.getElementById('fundus-bt');
		if (!box || typeof window.FundusBinderEditor !== 'function') {
			return;
		}
		const msg = document.getElementById('fundus-bt-msg');
		const none = document.getElementById('fundus-bt-none');
		const reset = document.getElementById('fundus-bt-reset');
		const baseInfo = document.getElementById('fundus-bt-baseinfo');
		const own = document.getElementById('fundus-bt-own');
		const call = async (body) => {
			const r = await post('bindertemplate', body);
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || t('Could not be saved.'));
			}
			return back;
		};
		let info = null;
		const howBox = document.getElementById('fundus-bt-how');
		const doubt = document.getElementById('fundus-bt-doubt');
		const howSave = async (body) => {
			msg.textContent = t('Saving …');
			try {
				head(Object.assign({}, info, { how: (await call(Object.assign({ op: 'how' }, body))).how }));
				msg.textContent = t('Saved – every user’s filing is worked out anew.');
			} catch (e) {
				head(info);   // back as it was
				msg.textContent = e.message;
			}
		};
		if (howBox) {
			howBox.querySelectorAll('input[name="fundus-bt-where"]').forEach((r) => r.addEventListener('change', () => {
				doubt.disabled = r.value === 'all';
				howSave({ where: r.value });
			}));
			doubt.addEventListener('change', () => howSave({ doubt: doubt.checked }));
		}
		// folders never filed, for every user (1.2.7.41) – the same field as in the personal settings
		const neverBox = document.getElementById('fundus-bt-never');
		const never = neverBox && window.FundusFolderField ? window.FundusFolderField({
			t,
			label: t('Never file'),
			placeholder: t('e.g. /Downloads; /Temp – separated by ;'),
			hint: t('For every user: what lies in these folders (and below) is in no binder and not in the inbox. Each user can add folders of their own in the personal settings.'),
			onChange: async (folders) => {
				msg.textContent = t('Saving …');
				try {
					head(Object.assign({}, info, { never: (await call({ op: 'never', folders })).never }));
					msg.textContent = t('Saved – every user’s filing is worked out anew.');
				} catch (e) {
					head(info);
					msg.textContent = e.message;
				}
			},
		}) : null;
		if (never) {
			neverBox.appendChild(never.el);
		}
		const head = (i) => {
			info = i;
			none.hidden = !!(i.nodes && i.nodes.length);
			baseInfo.textContent = !i.chosen ? '' : (i.base === 'private' ? t('Now: the set for a private person, changed as you like')
				: i.base === 'company' ? t('Now: the set for a company, changed as you like') : t('Now: your own set'))
				+ (metaLine(i.meta, t, true) ? ' · ' + metaLine(i.meta, t, true) : '');
			// how the words are looked for (1.2.7.32)
			if (i.how && howBox) {
				howBox.hidden = false;
				document.getElementById('fundus-bt-where-' + (i.how.where === 'all' ? 'all' : 'head')).checked = true;
				doubt.checked = !!i.how.doubt;
				doubt.disabled = i.how.where === 'all';   // only for words in the head
			}
			if (never) {
				never.set(i.never || []);
			}
			// the company's own addresses: not for the private person's set
			document.querySelector('.fundus-bt-ownrow').hidden = i.base === 'private' && !(i.own || []).length;
			if (document.activeElement !== own) {
				own.value = (i.own || []).join('; ');
			}
		};
		const editor = window.FundusBinderEditor({
			t,
			treeBox: document.getElementById('fundus-bt-tree'),
			msg,
			op: (what) => call(what),
			stars: true,
			template: true,
			empty: t('No template yet.'),
			onDraw: head,
			editTypes: () => window.dispatchEvent(new CustomEvent('fundus-types-open')),
		});
		// the template replaced or changed by the AI's rules or an import (1.2.7.15): drawn anew
		window.addEventListener('fundus-template-changed', async () => {
			try {
				const r = await post('bindertemplate', null);
				editor.set(await r.json());
			} catch (e) {
				// the next change brings it
			}
		});
		// the document types changed below: their names and new ones in the rules (1.2.7.5)
		window.addEventListener('fundus-types-changed', async () => {
			try {
				const r = await post('bindertemplate', null);
				editor.set(await r.json());
			} catch (e) {
				// the next change brings them
			}
		});
		reset.addEventListener('change', async () => {
			const base = reset.value;
			reset.value = '';
			if (!base) {
				return;
			}
			const name = base === 'company' ? t('Company') : t('Private person');
			let saved = '';
			if (info && info.nodes.length) {
				// 1.2.7.36 (Jo): what the AI brought into the template goes too – said, and a copy offered first
				const a = await window.FundusAsk({
					title: t('Use the template “{name}”?', { name }),
					text: t('Your changes to the present template are lost – also the rules and binders adopted from the AI, and the AI’s outcome for the filing. The document types stay as they are, and so do the users’ own filing binders.'),
					check: { label: t('Save the present template in your Nextcloud files first'), checked: true },
					ok: t('Replace template'),
					cancel: t('Cancel'),
					danger: true,
				});
				if (!a.ok) {
					return;
				}
				if (a.checked) {
					msg.textContent = t('Saving a copy …');
					saved = await window.FundusBackupTemplate();
					if (!saved) {
						msg.textContent = t('The copy could not be saved – nothing was reset.');
						return;
					}
				}
			}
			// said after it: change() ends with its own "Saved"
			if (await editor.change({ op: 'reset', base })) {
				msg.textContent = t('Template: “{name}”', { name }) + (saved ? ' · ' + t('Copy of the former one: {path}', { path: saved }) : '');
				window.dispatchEvent(new CustomEvent('fundus-template-changed'));
			}
		});
		own.addEventListener('change', () => editor.change({ op: 'own', own: own.value.split(/[;,\s]+/).map((x) => x.trim()).filter(Boolean) }));
		document.getElementById('fundus-bt-add').addEventListener('click', () => editor.change({ op: 'add', parent: 0, name: '' }, (r) => {
			editor.focusNew(r.id);
		}));
		(async () => {
			try {
				const r = await post('bindertemplate', null);
				editor.set(await r.json());
			} catch (e) {
				msg.textContent = t('Could not be loaded.');
			}
		})();
	}

	/*
	 * Document types (1.2.6.38, Jo; the areas gone 1.2.7.4): the list, editable – built-in entries renamed, given words or
	 * switched off; own ones added and removed. Each change is saved at once, like the rest of this page.
	 */
	function docRules(post, msg, t) {
		const box = document.getElementById('fundus-docrules');
		if (!box) {
			return;
		}
		let rules;
		let labels;
		try {
			rules = JSON.parse(box.dataset.rules);
			labels = JSON.parse(box.dataset.labels);
		} catch (e) {
			return;
		}
		const metaEl = document.getElementById('fundus-dr-meta');
		let meta = {};
		try {
			meta = JSON.parse(box.dataset.meta || '{}');
		} catch (e) {
			meta = {};
		}
		// when the list was changed last (1.2.7.29): below the heading, folded or not
		const showMeta = () => {
			if (metaEl) {
				metaEl.textContent = metaLine(meta, t, false);
				metaEl.hidden = metaEl.textContent === '';
			}
		};
		showMeta();
		const list = (v) => (v || []).join(', ');
		const split = (v) => String(v || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
		let timer = 0;
		const save = () => {
			clearTimeout(timer);
			timer = setTimeout(async () => {
				msg.textContent = t('Saving …');
				try {
					const r = await post('docrules', rules);
					if (!r.ok) {
						throw new Error(String(r.status));
					}
					const kept = await r.json();
					meta = kept.meta || meta;
					showMeta();
					// the page stays as it is (1.2.6.40, Jo: it jumped elsewhere after each input – everything was
					// drawn anew): new entries only take their ids; drawn anew only when the server dropped one
					let same = true;
					['types'].forEach((k) => {
						if ((kept[k] || []).length !== rules[k].length) {
							same = false;
							return;
						}
						rules[k].forEach((e, i) => {
							if (!e.id) {
								e.id = kept[k][i].id;
							}
						});
					});
					if (!same) {
						rules = kept;
						draw();
					}
					msg.textContent = t('Saved – Fundus recognises the documents anew in the background.');
					countTypes();
					window.dispatchEvent(new CustomEvent('fundus-types-changed'));
				} catch (e) {
					msg.textContent = t('Could not be saved.');
				}
			}, 400);
		};
		/*
		 * Nextcloud's folder picker (1.2.6.40, Jo: as in the "Collect" dialog) – the folder is added to those
		 * in the field; it starts at the last one there
		 */
		const pickFolder = (inp, onChange) => {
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
					inp.value = have.concat(f).join(', ');
					onChange(inp.value);
				}
			}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, have.length ? have[have.length - 1] : '/', { allowDirectoryChooser: true });
		};
		const field = (cls, label, value, onChange, wide, hint) => {
			const w = document.createElement('label');
			w.className = 'fundus-dr-field ' + cls + (wide ? ' fundus-dr-wide' : '');
			const s = document.createElement('span');
			s.textContent = label;
			const i = document.createElement(wide ? 'textarea' : 'input');
			if (!wide) {
				i.type = 'text';
			} else {
				i.rows = Math.min(6, Math.ceil(String(value).length / 100) + 1);   // all words in view
			}
			i.value = value;
			if (hint) {
				i.placeholder = hint;
			}
			i.spellcheck = false;
			i.addEventListener('change', () => onChange(i.value));
			if (cls === 'fundus-dr-folders') {
				// the picker button at the right of the field – the look of the "Collect" dialog's
				const box = document.createElement('span');
				box.className = 'fundus-dr-pickbox';
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fundus-dr-pick';
				b.title = t('Choose folder …');
				b.setAttribute('aria-label', t('Choose folder …'));
				b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
				b.addEventListener('click', (ev) => {
					ev.preventDefault();   // inside the label: no click on the field
					pickFolder(i, onChange);
				});
				box.append(i, b);
				w.append(s, box);
				return w;
			}
			w.append(s, i);
			return w;
		};
		function row(kind, e) {
			const r = document.createElement('div');
			r.className = 'fundus-dr-row' + (e.off ? ' fundus-dr-off' : '');
			const head = document.createElement('div');
			head.className = 'fundus-dr-head';
			const on = document.createElement('input');
			on.type = 'checkbox';
			on.className = 'checkbox';
			on.id = 'fundus-dr-' + kind + '-' + e.id;
			on.checked = !e.off;
			on.addEventListener('change', () => {
				e.off = !on.checked;
				r.classList.toggle('fundus-dr-off', e.off);
				save();
			});
			const onL = document.createElement('label');
			onL.htmlFor = on.id;
			onL.textContent = t('active');
			const def = e.builtin ? t(labels[kind][e.id] || e.id) : '';
			const name = field('fundus-dr-name', t('Name'), e.name || def, (v) => {
				const isNew = !e.builtin && !e.id && e.name === '';
				e.name = v.trim() === def ? '' : v.trim();   // the built-in name stays translatable
				save();
				// a new entry named (1.2.6.41, Jo): the list sorted again, scrolled to it, the cursor in its words
				if (isNew && e.name !== '') {
					draw();
					show(kind, e, '.fundus-dr-words textarea');
				}
			});
			head.append(on, onL, name);
			if (!e.builtin) {
				const del = document.createElement('button');
				del.type = 'button';
				del.className = 'fundus-dr-del';
				del.textContent = t('Remove');
				del.addEventListener('click', () => {
					rules[kind] = rules[kind].filter((x) => x !== e);
					draw();
					save();
				});
				head.append(del);
			}
			r.append(head, field('fundus-dr-words', t('Words'), list(e.words), (v) => {
				e.words = split(v).map((x) => x.toLowerCase());
				save();
			}, true));
			r.fdEntry = e;
			r.dataset.name = e.name || def;
			return r;
		}
		// shown name: the admin's, else the translated built-in one
		const shownName = (kind, e) => e.name || (e.builtin ? t(labels[kind][e.id] || e.id) : '');
		/*
		 * Each list alphabetically (1.2.6.41, Jo), in a view of its own that scrolls – the page no longer grows
		 * with every entry; a new entry still without a name at the top
		 */
		function draw() {
			box.querySelectorAll('.fundus-dr-list').forEach((l) => {
				const kind = l.dataset.kind;
				const top = l.scrollTop;
				l.textContent = '';
				(rules[kind] || []).slice().sort((a, b) => {
					const na = shownName(kind, a);
					const nb = shownName(kind, b);
					return (na === '' ? 0 : 1) - (nb === '' ? 0 : 1) || na.localeCompare(nb, undefined, { sensitivity: 'base' });
				}).forEach((e) => l.append(row(kind, e)));
				l.scrollTop = top;
			});
		}
		/** Scrolls the list (not the page) to an entry and puts the cursor into one of its fields. */
		function show(kind, e, sel) {
			const l = box.querySelector('.fundus-dr-list[data-kind="' + kind + '"]');
			const r = [...l.children].find((x) => x.fdEntry === e);
			if (!r) {
				return;
			}
			l.scrollTop = Math.max(0, r.offsetTop - 6);   // the list is the row's offset parent (position: relative)
			const f = r.querySelector(sel);
			if (f) {
				f.focus({ preventScroll: true });
			}
		}
		/*
		 * Folded away below the template (1.2.7.5, Jo: rarely changed): "▸ Dokumentenarten (20)"; opened by its
		 * heading or by "Edit document types …" in a binder's rules
		 */
		const foldBtn = document.getElementById('fundus-dr-fold');
		const body = document.getElementById('fundus-dr-body');
		const countEl = document.getElementById('fundus-dr-count');
		function countTypes() {
			if (countEl) {
				countEl.textContent = '(' + (rules.types || []).length + ')';
			}
		}
		const fold = (open) => {
			if (!foldBtn || !body) {
				return;
			}
			body.hidden = !open;
			foldBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
			foldBtn.querySelector('.fundus-fold-arrow').textContent = open ? '▾' : '▸';
		};
		if (foldBtn) {
			foldBtn.addEventListener('click', () => fold(body.hidden));
		}
		// the AI's words or new types adopted (1.2.7.22): the list here drawn anew from the server
		window.addEventListener('fundus-types-reload', async () => {
			try {
				const r = await post('docrules', null);
				if (r.ok) {
					rules = await r.json();
					meta = rules.meta || meta;
					showMeta();
					draw();
					countTypes();
					window.dispatchEvent(new CustomEvent('fundus-types-changed'));
				}
			} catch (e) {
				// shown anew when the page is opened again
			}
		});
		window.addEventListener('fundus-types-open', () => {
			fold(true);
			box.scrollIntoView({ behavior: 'smooth', block: 'start' });
		});
		countTypes();
		box.querySelectorAll('.fundus-dr-add').forEach((b) => b.addEventListener('click', () => {
			const kind = b.dataset.kind;
			const e = { id: '', name: '', words: [], off: false, builtin: false };
			rules[kind].push(e);
			draw();
			// the new row at the top of its list: type the name – saved when it is left (an entry without a name is not kept)
			show(kind, e, '.fundus-dr-name input');
		}));
		draw();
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
