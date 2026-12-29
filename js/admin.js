/*
 * Administration settings → Fundus (1.1.1.37): each change is saved at once.
 * Text recognition (1.1.1.71): its switch and languages go the same way, one queue for all.
 */
(function () {
	'use strict';
	/** Where the template comes as a file: a plain download address (1.3.1.4) */
	/** The name of a template, for the texts of this page. */
	const baseName = window.FundusTemplateName = (id) => ((window.FundusTemplates || []).find((x) => x.id === id) || { name: id || '' }).name;
	window.FundusTemplateUrl = (base) => window.OC.generateUrl('/apps/fundus/api/admin/bindertemplate/export') + '?base=' + (base || window.FundusTemplateBase || '');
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
			// asked for every 30 s: the same again – nothing is touched; else the list stays where it was scrolled (1.3.2.3)
			const now = JSON.stringify([list, asideNow]);
			if (box.fdShown === now && list.length === failedShown) {
				failedHead();
				return;
			}
			box.fdShown = now;
			const oldL = box.querySelector('.fundus-ocr-failed-list');
			const top = oldL ? oldL.scrollTop : 0;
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
			ul.scrollTop = top;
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
	 * private person's"): the built-in sets and the admin's own, changed in the same editor as the personal page (js/binders.js),
	 * the company's own addresses. Each change is saved at once.
	 */
	function binderTemplate(post, t) {
		const box = document.getElementById('fundus-bt');
		if (!box || typeof window.FundusBinderEditor !== 'function') {
			return;
		}
		const msg = document.getElementById('fundus-bt-msg');
		const listBox = document.getElementById('fundus-bt-list');
		const baseSel = document.getElementById('fundus-bt-base');
		// each part says what became of its changes in a line of its own (1.3.1.11)
		const msgOffer = document.getElementById('fundus-bt-msg-offer');
		const msgHow = document.getElementById('fundus-bt-msg-how');
		const renameBtn = document.getElementById('fundus-bt-rename');
		const removeBtn = document.getElementById('fundus-bt-remove');
		const preset = document.getElementById('fundus-bt-preset');
		const original = document.getElementById('fundus-bt-original');
		const newer = document.getElementById('fundus-bt-newer');
		newer.append(document.createElement('span'), ' ', document.createElement('button'));
		newer.lastChild.type = 'button';
		newer.lastChild.textContent = t('Take the new version …');
		newer.lastChild.addEventListener('click', () => original.click());   // one door: asked first, with a copy
		const baseInfo = document.getElementById('fundus-bt-baseinfo');
		const own = document.getElementById('fundus-bt-own');
		const call = async (body) => {
			const r = await post('bindertemplate', Object.assign({ base: aim() }, body));
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || t('Could not be saved.'));
			}
			return back;
		};
		let info = null;
		/*
		 * Everything of this section one after the other (1.3.2.2): changes and templates being fetched. Side by side,
		 * a late answer brought back the template left meanwhile – its name above, the other one's binders below –, and
		 * the next change went into the wrong one.
		 */
		let want = '';      // the template chosen and still on its way
		let going = 0;      // how many wait or are under way
		let offers = 0;     // of them: changes of the list of templates
		let tail = Promise.resolve();
		const aim = () => want || (info ? info.base : '');
		const inTurn = (fn) => {
			going++;
			const p = tail.then(fn).finally(() => {
				if (!--going && info) {
					head(info);   // the switches as the server has them, now that nothing more is under way
				}
			});
			tail = p.catch(() => {});
			return p;
		};
		/** A change of one value outside the tree: kept in what is on the page when the answer comes. */
		const put = (body, keys) => {
			const b = Object.assign({ base: aim() }, body);
			return inTurn(async () => {
				const r = await call(b);
				keys.forEach((k) => {
					info[k] = r[k];
				});
			});
		};
		const howBox = document.getElementById('fundus-bt-how');
		const doubt = document.getElementById('fundus-bt-doubt');
		const howSave = async (body) => {
			msgHow.textContent = t('Saving …');
			try {
				await put(Object.assign({ op: 'how' }, body), ['how']);
				msgHow.textContent = t('Saved – every user’s filing is worked out anew.');
			} catch (e) {
				msgHow.textContent = e.message;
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
			hint: t('For every user: what lies in these folders (and below) is in no binder and not in the inbox – except in a binder whose rules name the folder. The list and the search still show it.'),
			onChange: async (folders) => {
				msgHow.textContent = t('Saving …');
				try {
					await put({ op: 'never', folders }, ['never']);
					msgHow.textContent = t('Saved – every user’s filing is worked out anew.');
				} catch (e) {
					msgHow.textContent = e.message;
				}
			},
		}) : null;
		if (never) {
			neverBox.appendChild(never.el);
		}
		// info is the tree's own object: a change put into it (how, never, preset) also holds when the tree draws itself anew
		const head = (i) => {
			if (offers && info) {
				i.templates = info.templates;   // ticks still on their way stay
				i.preset = info.preset;
			}
			info = i;
			window.FundusTemplateBase = aim();   // for the export
			window.FundusTemplates = i.templates || [];
			const me = window.FundusTemplates.find((x) => x.id === i.base) || { own: false, on: true, name: '' };
			fillBases(aim());
			drawList();
			original.hidden = me.own;
			renameBtn.hidden = !me.own;
			removeBtn.hidden = !me.own;
			original.disabled = !i.custom || !!want;
			original.title = i.custom ? '' : t('This is the original.');
			// a changed template hides what Fundus brings anew (1.3.6.11, Jo: his came from the AI): said here, with the way to it
			newer.hidden = !i.newer || !!want;
			if (!newer.hidden) {
				newer.firstChild.textContent = t('Fundus brings a new version of “{name}”: seven numbered binders by area of life. Your changed template stays until you replace it.', { name: me.name });
			}
			const when = metaLine(i.meta, t, false);
			baseInfo.textContent = me.own ? t('Own template') + (when ? ' · ' + when : '') : i.custom ? t('Changed by you') + (when ? ' · ' + when : '') : t('Original of Fundus');
			// how the words are looked for (1.2.7.32)
			if (i.how && howBox && (!going || howBox.hidden)) {
				howBox.hidden = false;
				document.getElementById('fundus-bt-where-' + (i.how.where === 'all' ? 'all' : 'head')).checked = true;
				doubt.checked = !!i.how.doubt;
				doubt.disabled = i.how.where === 'all';   // only for words in the head
			}
			if (never && !going) {
				never.set(i.never || []);
			}
			if (document.activeElement !== own && !going) {
				own.value = (i.own || []).join('; ');
			}
		};
		const editor = window.FundusBinderEditor({
			t,
			treeBox: document.getElementById('fundus-bt-tree'),
			msg,
			op: (what) => call(what),
			inTurn,
			stars: true,
			template: true,
			empty: t('No binders in this template.'),
			onDraw: head,
			editTypes: () => window.dispatchEvent(new CustomEvent('fundus-types-open')),
		});
		const fetchOne = async (b) => {
			const r = await post('bindertemplate' + (b ? '?base=' + b : ''), null);
			if (!r.ok) {
				throw new Error(String(r.status));
			}
			return r.json();
		};
		/** The template on the page fetched anew. */
		const load = () => inTurn(async () => {
			if (!want) {   // else another one is on its way anyway
				editor.set(await fetchOne(aim()));
			}
		});
		const doing = [baseSel.parentElement.nextElementSibling, document.getElementById('fundus-bt-add').parentElement];
		const wait = (on) => {
			editor.loading(on);
			doing.forEach((x) => {
				x.inert = on;
			});
		};
		/** Another template: greyed until it is there; of several chosen in a row only the last one counts. */
		const go = async (base) => {
			want = base;
			window.FundusTemplateBase = base;
			wait(true);
			try {
				return await inTurn(async () => {
					if (want !== base) {
						return false;
					}
					const i = await fetchOne(base);
					if (want !== base) {
						return false;
					}
					want = '';
					wait(false);
					editor.set(i);
					return true;
				});
			} catch (e) {
				if (want === base) {
					want = '';
					wait(false);
					head(info);   // back to the one that is drawn
				}
				throw e;
			}
		};
		// the template replaced or changed by an import (1.2.7.15): drawn anew
		window.addEventListener('fundus-template-changed', async (e) => {
			if (e.detail && e.detail.shown) {
				return;   // from here
			}
			try {
				await (e.detail && e.detail.base ? go(e.detail.base) : load());
			} catch (x) {
				// the next change brings it
			}
		});
		// the document types changed below: their names and new ones in the rules (1.2.7.5)
		window.addEventListener('fundus-types-changed', async () => {
			try {
				await load();
			} catch (e) {
				// the next change brings them
			}
		});
		const shown = () => window.dispatchEvent(new CustomEvent('fundus-template-changed', { detail: { shown: true } }));
		baseSel.addEventListener('change', async () => {
			msg.textContent = '';
			try {
				if (await go(baseSel.value)) {
					shown();
				}
			} catch (e) {
				msg.textContent = t('Could not be loaded.');
			}
		});
		/*
		 * The list (1.3.1.9, Jo): a tick – offered to the users; for whom – everyone, or groups of the Nextcloud user
		 * management. Changed is a template only below, in its own part (1.3.1.11).
		 */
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
		const pick = { id: '', q: '', found: null, more: false, seq: 0 };   // the group list that is open
		const offer = async (x, body) => {
			Object.assign(x, body.on === undefined ? { groups: body.groups } : { on: body.on });
			offers++;
			drawList();   // at once; put right by the last answer
			msgOffer.textContent = t('Saving …');
			const ask = { base: aim(), op: 'offer', id: x.id, on: body.on, groups: body.groups && body.groups.map((g) => g.id) };
			try {
				await inTurn(async () => {
					let r;
					try {
						r = await call(ask);
					} finally {
						offers--;
					}
					if (!offers) {
						info.templates = r.templates;
						info.preset = r.preset;
					}
				});
				msgOffer.textContent = offers ? t('Saving …') : t('Saved');
			} catch (e) {
				msgOffer.textContent = e.message;
				load().catch(() => {});
			}
		};
		const findGroups = async () => {
			const seq = ++pick.seq;
			try {
				const r = await post('groups?q=' + encodeURIComponent(pick.q), null);
				const j = await r.json();
				if (seq === pick.seq) {
					pick.found = j.groups || [];
					pick.more = !!j.more;
					fillGroups();
				}
			} catch (e) {
				if (seq === pick.seq) {
					pick.found = [];
					fillGroups();
				}
			}
		};
		/** The ticks of the open group list. */
		const fillGroups = () => {
			const l = listBox.querySelector('.fundus-tl-groups');
			const x = window.FundusTemplates.find((y) => y.id === pick.id);
			if (!l || !x) {
				return;
			}
			l.textContent = '';
			if (pick.found === null) {
				const p = el('p', 'fundus-admin-hint fundus-keep fundus-busy');
				p.append(el('span', 'icon-loading-small fundus-busy-spin'), el('span', '', t('Loading …')));
				l.appendChild(p);
				return;
			}
			const have = x.groups || [];
			// in the order found, a tick moves nothing; before them the chosen ones not among these
			const all = have.filter((h) => !pick.found.some((g) => g.id === h.id)).concat(pick.found);
			all.forEach((g, n) => {
				const w = el('span', 'fundus-bd-check');
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = 'fundus-tl-g-' + n;
				c.checked = have.some((h) => h.id === g.id);
				c.addEventListener('change', () => offer(x, { groups: c.checked ? have.concat([g]) : have.filter((h) => h.id !== g.id) }));
				const lab = el('label', '', g.name + (g.gone ? ' ' + t('(no longer exists)') : ''));
				lab.htmlFor = c.id;
				w.append(c, lab);
				l.appendChild(w);
			});
			if (!all.length) {
				l.appendChild(el('p', 'fundus-admin-hint fundus-keep', t('No groups found.')));
			} else if (pick.more) {
				l.appendChild(el('p', 'fundus-admin-hint fundus-keep', t('There are more groups – type to find them.')));
			}
		};
		// (called by head() with the first answer: functions declared, not constants)
		/** The two choices: which template is changed – all of them –, and which is chosen beforehand – the offered ones. */
		function fillBases(base) {
			const fill = (sel, list, value) => {
				// the same choices: left alone, a list just opened would shut
				const same = JSON.stringify(list.map((x) => [x.id, x.name]));
				if (sel.fdList === same) {
					sel.value = value;
					return;
				}
				sel.fdList = same;
				sel.textContent = '';
				const own = list.filter((x) => x.own);
				const put = (to, l) => l.forEach((x) => {
					const o = el('option', '', x.name);
					o.value = x.id;
					to.appendChild(o);
				});
				if (own.length && own.length < list.length) {
					[[t('From Fundus'), list.filter((x) => !x.own)], [t('Own templates'), own]].forEach(([label, l]) => {
						const g = el('optgroup');
						g.label = label;
						put(g, l);
						sel.appendChild(g);
					});
				} else {
					put(sel, list);
				}
				sel.value = value;
			};
			fill(baseSel, window.FundusTemplates, base);
			const on = window.FundusTemplates.filter((x) => x.on);
			fill(preset, on, info.preset);
			preset.disabled = !on.length;
			preset.title = on.length ? '' : t('Offer the template first.');
		}
		function drawList() {
			const had = document.activeElement && listBox.contains(document.activeElement) ? document.activeElement.id : '';
			const caret = had === 'fundus-tl-q' ? document.activeElement.selectionStart : 0;
			const oldL = listBox.querySelector('.fundus-tl-groups');
			const top = oldL ? oldL.scrollTop : 0;   // a tick does not send the groups back to their top (1.3.2.3)
			listBox.textContent = '';
			const hd = el('div', 'fundus-tl-row fundus-tl-head');
			hd.append(el('span', '', t('Offered')), el('span', '', t('Template')), el('span', '', t('For whom')));
			hd.setAttribute('aria-hidden', 'true');
			listBox.appendChild(hd);
			window.FundusTemplates.forEach((x) => {
				const row = el('div', 'fundus-tl-row' + (x.on ? '' : ' fundus-tl-off'));
				row.dataset.id = x.id;
				const tick = el('span', 'fundus-tl-tick');
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = 'fundus-tl-' + x.id;
				c.checked = !!x.on;
				c.addEventListener('change', () => offer(x, { on: c.checked }));
				const lab = el('label', '');
				lab.htmlFor = c.id;
				lab.setAttribute('aria-label', t('Offer “{name}” to the users', { name: x.name }));
				lab.title = t('Offer “{name}” to the users', { name: x.name });
				tick.append(c, lab);
				const nm = el('label', 'fundus-tl-name', x.name);
				nm.htmlFor = c.id;
				const who = el('div', 'fundus-bd-multi');
				const b = el('button', 'fundus-bd-multibtn');
				b.type = 'button';
				b.id = 'fundus-tl-w-' + x.id;
				const isOpen = pick.id === x.id;
				b.setAttribute('aria-expanded', String(isOpen));
				if ((x.groups || []).length) {
					x.groups.forEach((g) => b.appendChild(el('span', 'fundus-bd-chip', g.name + (g.gone ? ' ' + t('(no longer exists)') : ''))));
				} else {
					b.appendChild(el('span', 'fundus-bd-none', t('All users')));
				}
				const chev = el('span', 'fundus-bd-multichev');
				chev.innerHTML = window.FundusChevron;
				b.appendChild(chev);
				b.addEventListener('click', () => {
					Object.assign(pick, { id: isOpen ? '' : x.id, q: '', found: null, more: false });
					drawList();
					if (!isOpen) {
						findGroups();
					}
				});
				who.appendChild(b);
				if (isOpen) {
					const box2 = el('div', 'fundus-bd-multilist');
					const q = el('input');
					q.type = 'text';
					q.id = 'fundus-tl-q';
					q.value = pick.q;
					q.placeholder = t('Find a group …');
					q.setAttribute('aria-label', t('Find a group …'));
					q.spellcheck = false;
					q.addEventListener('input', () => {
						pick.q = q.value;
						clearTimeout(pick.timer);
						pick.timer = setTimeout(findGroups, 250);
					});
					box2.append(q, el('p', 'fundus-admin-hint fundus-keep', t('Without a tick the template is there for all users.')), el('div', 'fundus-tl-groups fundus-bd-checks'));
					who.appendChild(box2);
				}
				row.append(tick, nm, who);
				listBox.appendChild(row);
			});
			fillGroups();
			if (top) {
				const newL = listBox.querySelector('.fundus-tl-groups');
				if (newL) {
					newL.scrollTop = top;
				}
			}
			const back = had && document.getElementById(had);
			if (back) {
				back.focus({ preventScroll: true });
				if (had === 'fundus-tl-q') {
					back.setSelectionRange(caret, caret);
				}
			}
		}
		/** After a new, renamed or removed template: what the server says is on the page now. */
		const take = (r, text) => {
			editor.set(r);
			msg.textContent = text;
			shown();
		};
		document.getElementById('fundus-bt-new').addEventListener('click', async () => {
			let r = null;
			const a = await window.FundusAsk({
				title: t('New template'),
				input: { label: t('Name'), placeholder: t('Name of the template'), required: t('Please enter a name.') },
				select: { label: t('Start with'), value: '', options: [['', t('An empty template')]].concat(window.FundusTemplates.map((x) => [x.id, t('A copy of “{name}”', { name: x.name })])) },
				ok: t('Create'),
				cancel: t('Cancel'),
				verify: async (name) => {
					try {
						const from = document.querySelector('.fundus-ask-pick select').value;
						r = await inTurn(() => call({ op: 'new', name, from }));
						return '';
					} catch (e) {
						return e.message;
					}
				},
			});
			if (a.ok && r) {
				take(r, t('Created. Tick it in the list as soon as the users may take it.'));
				baseSel.scrollIntoView({ block: 'nearest' });
			}
		});
		renameBtn.addEventListener('click', async () => {
			let r = null;
			const a = await window.FundusAsk({
				title: t('Rename template'),
				input: { label: t('Name'), value: baseName(info.base), required: t('Please enter a name.') },
				ok: t('Rename'),
				cancel: t('Cancel'),
				verify: async (name) => {
					try {
						r = await inTurn(() => call({ op: 'rename', name }));
						return '';
					} catch (e) {
						return e.message;
					}
				},
			});
			if (a.ok && r) {
				take(r, t('Saved'));
			}
		});
		removeBtn.addEventListener('click', async () => {
			const name = baseName(info.base);
			const a = await window.FundusAsk({
				title: t('Delete the template “{name}”?', { name }),
				text: t('It is no longer offered to anyone. The filing binders users have already created from it stay as they are.'),
				check: { label: t('Save the present template as a file first'), checked: true },
				ok: t('Delete template'),
				cancel: t('Cancel'),
				danger: true,
			});
			if (!a.ok) {
				return;
			}
			if (a.checked) {
				msg.textContent = t('Saving a copy …');
				const go = await window.FundusCopyFirst(window.FundusTemplateUrl(), t, t('Delete template'));
				if (!go) {
					msg.textContent = go === null ? t('The copy could not be saved – nothing was deleted.') : t('Nothing was deleted.');
					return;
				}
			}
			try {
				take(await inTurn(() => call({ op: 'remove' })), t('“{name}” is deleted.', { name }));
			} catch (e) {
				msg.textContent = e.message;
			}
		});
		preset.addEventListener('change', async () => {
			msgOffer.textContent = t('Saving …');
			const was = info.preset;
			const now = preset.value;
			info.preset = now;
			try {
				await put({ op: 'preset', base: now }, ['preset']);
				msgOffer.textContent = t('Saved');
			} catch (e) {
				info.preset = was;
				head(info);
				msgOffer.textContent = e.message;
			}
		});
		original.addEventListener('click', async () => {
			const name = baseName(info.base);
			// a copy offered first
			const a = await window.FundusAsk({
				title: t('Back to the original of “{name}”?', { name }),
				text: t('Your changes to the present template are lost. The document types stay as they are, and so do the users’ own filing binders.'),
				check: { label: t('Save the present template as a file first'), checked: true },
				ok: t('Replace template'),
				cancel: t('Cancel'),
				danger: true,
			});
			if (!a.ok) {
				return;
			}
			if (a.checked) {
				msg.textContent = t('Saving a copy …');
				const go = await window.FundusCopyFirst(window.FundusTemplateUrl(), t, t('Replace template'));
				if (!go) {
					msg.textContent = go === null ? t('The copy could not be saved – nothing was reset.') : t('Nothing was replaced.');
					return;
				}
			}
			// said after it: change() ends with its own "Saved"
			if (await editor.change({ op: 'reset' })) {
				msg.textContent = t('“{name}” is the original again.', { name });
				shown();
			}
		});
		own.addEventListener('change', async () => {
			msgHow.textContent = t('Saving …');
			try {
				await put({ op: 'own', own: own.value.split(/[;,\s]+/).map((x) => x.trim()).filter(Boolean) }, ['own']);
				msgHow.textContent = t('Saved');
			} catch (e) {
				msgHow.textContent = e.message;
			}
		});
		document.getElementById('fundus-bt-add').addEventListener('click', () => editor.change({ op: 'add', parent: 0, name: '' }, (r) => {
			editor.focusNew(r.id);
		}));
		(async () => {
			try {
				await load();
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
		const typing = window.FundusTyping(box, () => {});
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
		let turn = Promise.resolve();   // one after the other (1.3.2.2): a new type without its id yet was sent twice
		const save = () => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				timer = 0;
				turn = turn.then(saveNow);
			}, 400);
		};
		const saveNow = async () => {
			msg.textContent = t('Saving …');
			try {
				// the entries themselves: they take their ids; a new row still without a name is not kept – and stays
				const sent = { types: rules.types.filter((e) => e.id || e.name) };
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
					const named = sent[k];
					if ((kept[k] || []).length !== named.length) {
						same = false;
						return;
					}
					named.forEach((e, i) => {
						if (!e.id) {
							e.id = kept[k][i].id;
						}
					});
				});
				// changed again meanwhile, or being typed in: the next answer
				if (!same && !timer && typing.ask()) {
					rules = kept;
					draw();
				}
				msg.textContent = t('Saved – Fundus recognises the documents anew in the background.');
				countTypes();
				window.dispatchEvent(new CustomEvent('fundus-types-changed'));
			} catch (e) {
				msg.textContent = t('Could not be saved.');
			}
		};
		/** A folder more into the field, as in the "Collect" dialog (1.2.6.40, Jo; FundusFolder in js/ask.js). */
		const pickFolder = async (inp, onChange) => {
			if (await window.FundusFolder.add(t('Choose folder …'), inp, split, ', ')) {
				onChange(inp.value);
			}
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
				const b = window.FundusFolder.button(t('Choose folder …'), () => pickFolder(i, onChange));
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
		// types that came with a template's file (1.2.7.22): the list here drawn anew from the server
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
 * Administration settings → Fundus → "AI" (1.2.7.15, Jo): the connection to an AI – provider (Anthropic or an OpenAI-compatible API,
 * which takes local models as well), address, model, key – and a check of it. Each setting is saved at once, like the rest of this page.
 * What it was made for, rules proposed for the filing, is gone since 1.3.6.12: THE CONNECTION ALONE in AiService.
 */
(function () {
	'use strict';
	function startAi() {
		const box = document.getElementById('fundus-ai-body');
		if (!box) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const fmt = (n) => Number(n || 0).toLocaleString();
		const url = (p) => window.OC.generateUrl('/apps/fundus/api/admin/' + p);
		// an AI may think for minutes: no 30-s limit here (the other settings keep theirs)
		const call = async (path, body, ms) => {
			const ac = window.AbortController ? new AbortController() : null;
			const timer = ac ? setTimeout(() => ac.abort(), ms || 30000) : 0;
			try {
				const r = await fetch(url(path), {
					method: body === null ? 'GET' : 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken, 'OCS-APIREQUEST': 'true' },
					body: body === null ? undefined : JSON.stringify(body),
					signal: ac ? ac.signal : undefined,
				});
				const back = await r.json().catch(() => ({}));
				if (!r.ok) {
					throw new Error(back.error || t('Could not be saved.'));
				}
				return back;
			} catch (e) {
				if (e && e.name === 'AbortError') {
					throw new Error(t('No answer in time.'));
				}
				throw e;
			} finally {
				clearTimeout(timer);
			}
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
		let S = null;          // the settings
		let lastTest = '';     // what "Check the connection" found, kept when the form is drawn anew
		let lastTestOk = true;   // green when it answered, red when not (1.2.7.96, Jo)
		const msg = el('p', 'fundus-admin-msg');
		msg.setAttribute('aria-live', 'polite');
		const say = (text, bad) => {
			msg.textContent = text || '';
			msg.classList.toggle('fundus-ai-bad', !!bad);
		};
		let turn = Promise.resolve();   // one setting after the other (1.3.2.2)
		let left = 0;
		let late = false;
		const save = (what) => {
			left++;
			turn = turn.then(() => saveNow(what));
			return turn;
		};
		const saveNow = async (what) => {
			try {
				S = (await call('ai', what)).settings;
				if ('provider' in what || 'url' in what || 'key' in what) {
					lastTest = '';   // another connection: what was found for the last one says nothing about it
				}
				late = true;
				say(t('Saved.'));
			} catch (e) {
				say(e.message, true);
			}
			if (!--left && late) {
				late = false;
				draw();   // when the last one is answered
			}
		};
		const row = (label, input, hint) => {
			const p = el('p', 'fundus-admin-row fundus-ai-row');
			const l = el('label', '', label);
			l.htmlFor = input.id;
			p.append(l, input);
			if (hint) {
				p.appendChild(el('em', 'fundus-admin-hint fundus-admin-hint-block', hint));
			}
			return p;
		};
		const check = (id, on, label, fn) => {
			const p = el('p', 'fundus-admin-row');
			const c = el('input', 'checkbox');
			c.type = 'checkbox';
			c.id = id;
			c.checked = !!on;
			c.addEventListener('change', () => fn(c.checked));
			const l = el('label', '', label);
			l.htmlFor = id;
			p.append(c, l);
			return p;
		};

		/** Not while a word is being typed or a button held down – then right after it; the cursor stays in its field. */
		const typing = window.FundusTyping(box, () => draw());
		function draw() {
			if (!typing.ask()) {
				return;
			}
			const cursor = typing.keep();
			const back = window.FundusKeepScroll(box);
			drawNow();
			cursor();
			back();
		}

		function drawNow() {
			box.textContent = '';
			if (!S) {
				return;
			}
			box.appendChild(check('fundus-ai-on', S.on, t('Connect an AI'), (v) => save({ on: v })));
			const sub = el('div', 'fundus-admin-sub' + (S.on ? '' : ' fundus-off'));
			box.appendChild(sub);
			// provider
			const prov = el('select');
			prov.id = 'fundus-ai-provider';
			[['anthropic', 'Anthropic (Claude)'], ['openai', t('OpenAI-compatible (also local: Ollama, LM Studio …)')]].forEach(([v, l]) => {
				const o = el('option', '', l);
				o.value = v;
				prov.appendChild(o);
			});
			prov.value = S.provider;
			prov.addEventListener('change', () => save({ provider: prov.value }));
			sub.appendChild(row(t('Provider'), prov));
			const addr = el('input');
			addr.id = 'fundus-ai-url';
			addr.type = 'url';
			addr.spellcheck = false;
			addr.value = S.url;
			addr.placeholder = S.urlDefault;
			addr.addEventListener('change', () => save({ url: addr.value.trim() }));
			sub.appendChild(row(t('Address'), addr, t('Empty: the provider’s own. A model in your own network, e.g. http://10.0.0.20:1234/v1 (LM Studio) or http://localhost:11434 (Ollama) – asked even with internet services switched off.')));
			// the model: a choice from what the provider named at "Check the connection" (1.2.7.16, Jo); before that typed
			const models = S.models || [];
			let model;
			if (models.length) {
				model = el('select');
				const opt = (v, l) => {
					const o = el('option', '', l);
					o.value = v;
					model.appendChild(o);
				};
				if (!S.model) {
					opt('', t('Choose …'));
				}
				models.forEach((m) => opt(m.id, m.name && m.name !== m.id ? m.name + ' (' + m.id + ')' : m.id));
				if (S.model && !models.some((m) => m.id === S.model)) {
					opt(S.model, S.model + ' – ' + t('not offered any more'));
				}
				model.value = S.model || '';
				model.addEventListener('change', () => save({ model: model.value }));
			} else {
				model = el('input');
				model.type = 'text';
				model.spellcheck = false;
				model.value = S.model;
				model.placeholder = S.modelDefault || t('e.g. gpt-… or qwen3-8b');
				model.addEventListener('change', () => save({ model: model.value.trim() }));
			}
			model.id = 'fundus-ai-model';
			sub.appendChild(row(t('Model'), model, models.length ? t('{n} models offered at the last check.', { n: models.length }) : t('“Check the connection” fills in the models to choose from.')));
			const key = el('input');
			key.id = 'fundus-ai-key';
			window.FundusSecret(key);   // hidden, but not a password field: no offer of Nextcloud's password (1.2.7.95)
			key.placeholder = S.hasKey ? t('saved – type a new one to change it') : t('API key');
			key.addEventListener('change', () => {
				if (key.value.trim()) {
					save({ key: key.value.trim() });
				}
			});
			const kr = row(t('Key'), key, t('Kept encrypted, never shown again. For a model in your own network usually not needed.'));
			if (S.hasKey) {
				const del = el('button', 'fundus-ai-keydel', t('Remove key'));
				del.type = 'button';
				del.addEventListener('click', () => save({ key: '' }));
				kr.insertBefore(del, kr.querySelector('em'));
			}
			sub.appendChild(kr);
			// the check
			const tp = el('p', 'fundus-admin-row fundus-admin-btns');
			const tb = el('button', '', t('Check the connection'));
			tb.type = 'button';
			const tr = el('span', 'fundus-admin-hint' + (lastTest ? (lastTestOk ? ' fundus-said-ok' : ' fundus-said-bad') : ''), lastTest);
			tr.setAttribute('role', 'status');
			tb.addEventListener('click', async () => {
				tb.disabled = true;
				tr.classList.remove('fundus-said-ok', 'fundus-said-bad');
				tr.textContent = t('Checking …');
				try {
					const r = await call('ai/test', {}, 90000);
					lastTest = r.model ? t('Answer from {model} at {host} in {s} s: “{text}”', { model: r.model, host: r.host, s: (r.ms / 1000).toFixed(1), text: r.text })
						: t('{host} answers and offers {n} models – choose one under “Model”.', { host: r.host, n: r.models.length });
					lastTestOk = true;
					S = (await call('ai', null)).settings;   // the models to choose from, and the one chosen
				} catch (e) {
					lastTest = e.message;
					lastTestOk = false;
				}
				draw();
			});
			tp.append(tb, tr);
			sub.appendChild(tp);
			const u = S.used || {};
			sub.appendChild(el('p', 'fundus-admin-hint fundus-admin-hint-block fundus-keep', t('This month: {calls} questions · {in} tokens read · {out} tokens written', { calls: fmt(u.calls), in: fmt(u.in), out: fmt(u.out) })));
			box.appendChild(msg);
		}

		// the section folded like the document types (1.2.7.19)
		const foldBtn = document.getElementById('fundus-ai-fold');
		const fbody = document.getElementById('fundus-ai-fbody');
		const fold = (open) => {
			if (!foldBtn || !fbody) {
				return;
			}
			fbody.hidden = !open;
			foldBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
			foldBtn.querySelector('.fundus-fold-arrow').textContent = open ? '▾' : '▸';
		};
		if (foldBtn) {
			foldBtn.addEventListener('click', () => fold(fbody.hidden));
		}
		(async () => {
			try {
				const r = await call('ai', null);
				S = r.settings;
				draw();
			} catch (e) {
				box.textContent = t('Could not be loaded.');
			}
		})();
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startAi);
	} else {
		startAi();
	}
}());
(function () {
	'use strict';
	function startFile() {
		const actions = document.querySelector('#fundus-bt .fundus-bd-actions');
		if (!actions || document.getElementById('fundus-bt-export')) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const baseName = (b) => window.FundusTemplateName(b);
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
		const call = async (path, body) => {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/admin/' + path), {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken, 'OCS-APIREQUEST': 'true' },
				body: JSON.stringify(body),
			});
			const back = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(back.error || t('Could not be saved.'));
			}
			return back;
		};
		/*
		 * Export and import of the template (1.2.7.68, Jo: they belong to the filing, as on the personal page – not to the
		 * AI): two buttons beside "New filing binder", their explanation as the buttons' titles, answers in the
		 * filing's message line.
		 */
		function ioButtons() {
			const bmsg = document.getElementById('fundus-bt-msg');
			const say2 = (text, bad) => {
				if (bmsg) {
					bmsg.textContent = text;
					bmsg.classList.toggle('fundus-ai-bad', !!bad);
				}
			};
			// a button like every other (1.2.7.57, Jo: one door – it was a link looking like a button)
			const ex = el('button', '', t('Export the template'));
			ex.id = 'fundus-bt-export';
			ex.title = t('The template with its rules and the document types as a JSON file: for another cloud, or for the Fundus project, whose built-in templates take it over.');
			ex.type = 'button';
			ex.addEventListener('click', async () => {
				ex.disabled = true;
				try {
					const f = await window.FundusSaveFile(window.FundusTemplateUrl());
					say2(f ? t('“{name}” goes to your downloads.', { name: f.name }) : t('The template could not be saved as a file.'), !f);
				} finally {
					ex.disabled = false;
				}
			});
			const file = el('input');
			file.type = 'file';
			file.accept = 'application/json,.json';
			file.hidden = true;
			const im = el('button', '', t('Import a template …'));
			im.id = 'fundus-bt-import';
			im.title = t('Takes the binders and tabs from a file – an exported template or a user’s exported filing – in place of the template.');
			im.type = 'button';
			im.addEventListener('click', () => file.click());
			file.addEventListener('change', async () => {
				const f = file.files && file.files[0];
				file.value = '';
				if (!f) {
					return;
				}
				const text = await f.text();
				// a template goes where it was made from (1.3.1.8); a user's filing: into the one on the page
				let base = window.FundusTemplateBase || 'private';
				try {
					const b = JSON.parse(text).base;
					const known = (window.FundusTemplates || []);
					const here = known.find((x) => x.id === base);
					base = !(here && here.own) && known.some((x) => x.id === b) ? b : base;   // one of the admin's own is filled from any file
				} catch (e) {
					// not a template: the server says so
				}
				const a = await window.FundusAsk({
					title: t('Replace the template “{name}”?', { name: baseName(base) }),
					text: t('The template – and the document types, when the file holds them – are replaced by those in “{name}”. The users’ own filing binders stay as they are.', { name: f.name }),
					check: { label: t('Save the present template as a file first'), checked: true },   // 1.3.1.2: as before a reset
					ok: t('Replace template'),
					cancel: t('Cancel'),
					danger: true,
				});
				if (!a.ok) {
					return;
				}
				if (a.checked) {
					say2(t('Saving a copy …'));
					const go = await window.FundusCopyFirst(window.FundusTemplateUrl(base), t, t('Replace template'));
					if (!go) {
						say2(go === null ? t('The copy could not be saved – nothing was replaced.') : t('Nothing was replaced.'), go === null);
						return;
					}
				}
				try {
					const r = await call('bindertemplate/import', { data: text, base });
					say2(t('Template imported: {n} binders and tabs.', { n: r.nodes }) + (r.types ? ' ' + t('{n} document types.', { n: r.types }) : ''));
					if (r.types) {
						window.dispatchEvent(new CustomEvent('fundus-types-reload'));
					}
					window.dispatchEvent(new CustomEvent('fundus-template-changed', { detail: { base: r.base || base } }));
				} catch (e) {
					say2(e.message === 'not a Fundus template' ? t('This is not a Fundus template.') : e.message, true);
				}
			});
			return [ex, im, file];
		}
		actions.append(...ioButtons());
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startFile);
	} else {
		startFile();
	}
}());
