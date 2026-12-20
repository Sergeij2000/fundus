//@@ admin.js – AI for the filing's rules (1.2.7.15)
/*
 * Administration settings → Fundus → "AI for the filing" (1.2.7.15, Jo): the AI's settings (provider – Anthropic or an
 * OpenAI-compatible API, which takes local models as well –, address, model, key, how much is sent, what never is),
 * a check of the connection, the rule run with its progress and its outcome to choose from, and the template as JSON
 * out and in. Each setting is saved at once, like the rest of this page. A run asks one question per step; this page
 * drives it and has to stay open; an interrupted run can be continued.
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
		let run = null;        // the run's summary
		let stopAsked = false;
		let going = false;
		let lastTest = '';     // what "Check the connection" found, kept when the form is drawn anew
		let tops = [];         // the template's binders, for "never to the AI"
		const msg = el('p', 'fundus-admin-msg');
		msg.setAttribute('aria-live', 'polite');
		const say = (text, bad) => {
			msg.textContent = text || '';
			msg.classList.toggle('fundus-ai-bad', !!bad);
		};
		const save = async (what) => {
			try {
				S = (await call('ai', what)).settings;
				say(t('Saved.'));
				draw();
			} catch (e) {
				say(e.message, true);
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

		function draw() {
			box.textContent = '';
			if (!S) {
				return;
			}
			box.appendChild(check('fundus-ai-on', S.on, t('Use an AI for the filing'), (v) => save({ on: v })));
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
			key.type = 'password';
			key.autocomplete = 'new-password';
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
			const tr = el('span', 'fundus-admin-hint', lastTest);
			tb.addEventListener('click', async () => {
				tb.disabled = true;
				tr.textContent = t('Asking …');
				try {
					const r = await call('ai/test', {}, 90000);
					lastTest = r.model ? t('Answer from {model} at {host} in {s} s: “{text}”', { model: r.model, host: r.host, s: (r.ms / 1000).toFixed(1), text: r.text })
						: t('{host} answers and offers {n} models – choose one under “Model”.', { host: r.host, n: r.models.length });
					S = (await call('ai', null)).settings;   // the models to choose from, and the one chosen
				} catch (e) {
					lastTest = e.message;
				}
				draw();
			});
			tp.append(tb, tr);
			sub.appendChild(tp);
			// how much, what never
			const chars = el('input');
			chars.id = 'fundus-ai-chars';
			chars.type = 'number';
			chars.min = '300';
			chars.max = '6000';
			chars.step = '100';
			chars.value = S.chars;
			chars.addEventListener('change', () => save({ chars: chars.value }));
			sub.appendChild(row(t('Characters per document'), chars, t('From the beginning of each sampled document (300–6000).')));
			const sample = el('input');
			sample.id = 'fundus-ai-sample';
			sample.type = 'number';
			sample.min = '5';
			sample.max = '60';
			sample.value = S.sample;
			sample.addEventListener('change', () => save({ sample: sample.value }));
			sub.appendChild(row(t('Documents per filing binder'), sample));
			sub.appendChild(check('fundus-ai-mask', S.mask, t('Replace mail addresses, IBANs and phone numbers before sending'), (v) => save({ mask: v })));
			const nv = el('div', 'fundus-admin-row fundus-ai-never');
			nv.appendChild(el('span', 'fundus-admin-label', t('Never sent to the AI')));
			const nb = el('span', 'fundus-bd-checks');
			tops.forEach((b) => {
				const sp = el('span', 'fundus-bd-check');
				const c = el('input', 'checkbox');
				c.type = 'checkbox';
				c.id = 'fundus-ai-skip-' + b.key;
				c.checked = S.skip.includes(b.key);
				c.addEventListener('change', () => {
					const list = new Set(S.skip);
					if (c.checked) {
						list.add(b.key);
					} else {
						list.delete(b.key);
					}
					save({ skip: [...list] });
				});
				const l = el('label', '', b.name);
				l.htmlFor = c.id;
				sp.append(c, l);
				nb.appendChild(sp);
			});
			nv.appendChild(nb);
			sub.appendChild(nv);
			const folders = el('input');
			folders.id = 'fundus-ai-folders';
			folders.type = 'text';
			folders.spellcheck = false;
			folders.value = S.folders.join('; ');
			folders.placeholder = t('e.g. /Health; /Private – separated by ;');
			folders.addEventListener('change', () => save({ folders: folders.value }));
			sub.appendChild(row(t('Folders never sent'), folders, t('Documents from these folders are never sent – the sure way. A binder ticked above keeps back only what its rules catch.')));
			const u = S.used || {};
			sub.appendChild(el('p', 'fundus-admin-hint fundus-admin-hint-block', t('This month: {calls} questions · {in} tokens read · {out} tokens written', { calls: fmt(u.calls), in: fmt(u.in), out: fmt(u.out) })));
			// the run
			sub.appendChild(el('h4', '', t('Propose rules')));
			sub.appendChild(el('p', 'settings-hint', t('Your own documents are read (the admin signed in). The AI says where its sampled documents belong and proposes the rules of each binder and tab; Fundus tries them out on all documents and shows what changes – you choose what goes into the template.')));
			sub.appendChild(runBox());
			box.appendChild(msg);
			// export, import: also without an AI
			box.appendChild(ioBox());
		}

		function runBox() {
			const wrap = el('div', 'fundus-ai-run');
			const btns = el('p', 'fundus-admin-row fundus-admin-btns');
			const add = (label, fn, cls) => {
				const b = el('button', cls || '', label);
				b.type = 'button';
				b.addEventListener('click', fn);
				btns.appendChild(b);
				return b;
			};
			if (going) {
				const p = el('div', 'fundus-ai-progress');
				const bar = el('span', 'fundus-all-bar');
				const fill = el('span');
				fill.style.width = Math.round((100 * run.at) / Math.max(1, run.steps)) + '%';
				bar.appendChild(fill);
				p.append(el('span', '', t('Asking about “{name}” ({n} of {all}) …', { name: stepName(run.next), n: run.at + 1, all: run.steps })), bar);
				wrap.appendChild(p);
				add(stopAsked ? t('Stopping after this question …') : t('Stop'), () => {
					stopAsked = true;
					draw();
				}).disabled = stopAsked;
			} else if (run && !run.done) {
				wrap.appendChild(el('p', 'fundus-admin-row', t('A run was stopped after {n} of {all} questions.', { n: run.at, all: run.steps })));
				add(t('Continue'), () => go(), 'primary');
				add(t('Discard'), discard);
			} else if (run && run.rows) {
				// kept on the server: the outcome is there again whenever this page is opened (1.2.7.17)
				wrap.appendChild(el('p', 'fundus-admin-row', t('Outcome of the run of {date} – {model}', { date: new Date(run.started * 1000).toLocaleString(), model: run.model })));
				if (run.inboxBefore !== null && run.inboxBefore !== undefined) {
					wrap.appendChild(el('p', 'fundus-admin-hint fundus-admin-hint-block', t('Inbox: {a} before, {b} with all proposals', { a: fmt(run.inboxBefore), b: fmt(run.inboxAfter) })));
				}
				wrap.appendChild(results());
				add(t('Adopt the chosen ones'), adopt, 'primary');
				add(t('Discard'), discard);
				add(t('New run'), begin);
			} else {
				add(t('Propose rules …'), begin, 'primary');
			}
			(run && !run.done && run.errors || []).slice(-3).forEach((e) => wrap.appendChild(el('p', 'fundus-admin-warn', t('“{name}”: {error}', { name: stepName(e.step), error: e.error }))));
			if (run && run.usage && (run.usage.in || run.usage.out)) {
				wrap.appendChild(el('p', 'fundus-admin-hint fundus-admin-hint-block', t('This run: {in} tokens read · {out} tokens written · {model}', { in: fmt(run.usage.in), out: fmt(run.usage.out), model: run.model })));
			}
			wrap.appendChild(btns);
			return wrap;
		}
		const stepName = (n) => (n === 'Inbox' ? t('Filing inbox') : n);

		async function begin() {
			try {
				const r = await call('ai/run', { op: 'start' }, 120000);
				run = r;
				const ok = (await window.FundusAsk({
					title: t('Have the AI propose rules?'),
					text: t('Fundus sends the beginnings of about {docs} documents ({chars} characters each) in {steps} questions to {host}. It takes some minutes; this page has to stay open.', {
						docs: fmt(r.docs), chars: fmt(S.chars), steps: r.steps, host: r.host }),
					ok: t('Send'),
					cancel: t('Cancel'),
				})).ok;
				if (!ok) {
					await discard(true);
					return;
				}
				go();
			} catch (e) {
				say(e.message, true);
			}
		}

		async function go() {
			going = true;
			stopAsked = false;
			say('');
			draw();
			try {
				while (!run.done && !stopAsked) {
					run = await call('ai/run', { op: 'step' }, 900000);
					draw();
				}
				if (run.done) {
					say(t('Trying the rules out …'));
					run = await call('ai/run', { op: 'finish' }, 900000);
					say('');
				}
			} catch (e) {
				say(e.message, true);
				try {
					run = (await call('ai', null)).run;
				} catch (e2) {
					// as it was
				}
			}
			going = false;
			draw();
		}

		async function discard(quiet) {
			try {
				await call('ai/run', { op: 'discard' });
				run = null;
				if (quiet !== true) {
					say(t('Discarded.'));
				}
			} catch (e) {
				say(e.message, true);
			}
			draw();
		}

		const chosen = new Set();
		let chosenFor = 0;   // the run the choice was preset for: the better ones ticked
		/*
		 * The outcome as cards, one per binder or tab with proposed rules (1.2.7.17, Jo: the table ran out of the window
		 * on the phone and the iPad, and scrolling sideways lost the page): nothing wider than the page, on any screen.
		 */
		function results() {
			const wrap = el('div', 'fundus-ai-results');
			const rows = (run.rows || []).filter((r) => r.new);
			if (!rows.length) {
				wrap.appendChild(el('p', 'fundus-admin-hint', t('The AI proposed no changes.')));
				return wrap;
			}
			if (!chosenFor || chosenFor !== run.started) {
				chosenFor = run.started;
				chosen.clear();
				rows.forEach((r) => {
					if (r.better && !(run.adopted || []).includes(r.key)) {
						chosen.add(r.key);
					}
				});
			}
			const diff = (a, b) => {
				const out = el('span', 'fundus-ai-diff');
				const was = new Set((a || []).map((x) => x.toLowerCase()));
				const now = new Set((b || []).map((x) => x.toLowerCase()));
				(b || []).filter((x) => !was.has(x.toLowerCase())).forEach((x) => out.appendChild(el('span', 'fundus-ai-plus', '+ ' + x)));
				(a || []).filter((x) => !now.has(x.toLowerCase())).forEach((x) => out.appendChild(el('span', 'fundus-ai-minus', '− ' + x)));
				return out;
			};
			rows.forEach((r) => {
				const done = (run.adopted || []).includes(r.key);
				const card = el('div', 'fundus-ai-card' + (r.better ? ' fundus-ai-better' : '') + (done ? ' fundus-ai-done' : ''));
				const head = el('label', 'fundus-ai-head');
				const c = el('input', 'fundus-ai-cb');
				c.type = 'checkbox';
				c.checked = chosen.has(r.key);
				c.disabled = done;
				c.addEventListener('change', () => (c.checked ? chosen.add(r.key) : chosen.delete(r.key)));
				head.append(c, el('span', 'fundus-ai-path', r.path.join(' › ') + (done ? ' ✓' : '')));
				card.appendChild(head);
				const nums = el('p', 'fundus-ai-nums');
				nums.append(el('span', '', t('Documents: {a} → {b}', { a: fmt(r.old.count), b: fmt(r.new.count) })),
					el('span', '', t('Sample: ✓ {a} ✗ {b} → ✓ {c} ✗ {d}', { a: r.old.ok, b: r.old.bad, c: r.new.ok, d: r.new.bad })));
				nums.title = t('Of the sampled documents the AI placed: caught rightly / wrongly, before → after');
				card.appendChild(nums);
				let any = false;
				[['words', t('Words')], ['senders', t('Senders')], ['types', t('Types')], ['folders', t('Folders')]].forEach(([k, l]) => {
					const d = diff(r.old.rules[k], r.new.rules[k]);
					if (d.childNodes.length) {
						any = true;
						const line = el('div', 'fundus-ai-line');
						line.append(el('span', 'fundus-ai-k', l + ': '), d);
						card.appendChild(line);
					}
				});
				if (!any) {
					card.appendChild(el('div', 'fundus-ai-line fundus-ai-k', t('unchanged')));
				}
				if (r.reason) {
					card.appendChild(el('p', 'fundus-ai-why', r.reason));
				}
				wrap.appendChild(card);
			});
			return wrap;
		}

		async function adopt() {
			if (!chosen.size) {
				say(t('Nothing chosen.'), true);
				return;
			}
			try {
				run = await call('ai/run', { op: 'adopt', keys: [...chosen] });
				chosen.clear();
				say(t('{n} rules adopted into the template.', { n: run.count }));
				window.dispatchEvent(new CustomEvent('fundus-template-changed'));
			} catch (e) {
				say(e.message, true);
			}
			draw();
		}

		function ioBox() {
			const wrap = el('div', 'fundus-ai-io');
			wrap.appendChild(el('h4', '', t('Template as a file')));
			wrap.appendChild(el('p', 'settings-hint', t('The template with its rules – and what the last AI run found – as a JSON file: for another cloud, or for the Fundus project, whose built-in templates take it over.')));
			const p = el('p', 'fundus-admin-row fundus-admin-btns');
			const ex = el('a', 'button', t('Export the template'));
			ex.href = url('ai/export');
			ex.setAttribute('download', 'fundus-ablage-vorlage-' + new Date().toISOString().slice(0, 10) + '.json');
			const file = el('input');
			file.type = 'file';
			file.accept = 'application/json,.json';
			file.hidden = true;
			const im = el('button', '', t('Import a template …'));
			im.type = 'button';
			im.addEventListener('click', () => file.click());
			file.addEventListener('change', async () => {
				const f = file.files && file.files[0];
				file.value = '';
				if (!f) {
					return;
				}
				const text = await f.text();
				if (!(await window.FundusAsk({
					title: t('Replace the template?'),
					text: t('The template is replaced by the one in “{name}”. The users’ own filing binders stay as they are.', { name: f.name }),
					ok: t('Replace template'),
					cancel: t('Cancel'),
					danger: true,
				})).ok) {
					return;
				}
				try {
					const r = await call('ai/import', { data: text });
					say(t('Template imported: {n} binders and tabs.', { n: r.nodes }));
					window.dispatchEvent(new CustomEvent('fundus-template-changed'));
				} catch (e) {
					say(e.message === 'not a Fundus template' ? t('This is not a Fundus template.') : e.message, true);
				}
			});
			p.append(ex, im, file);
			wrap.appendChild(p);
			return wrap;
		}

		const loadTops = async () => {
			try {
				const r = await call('bindertemplate', null);
				tops = (r.nodes || []).filter((n) => n.depth === 1).map((n) => ({ key: n.key, name: n.name }));
			} catch (e) {
				tops = [];
			}
		};
		window.addEventListener('fundus-template-changed', async () => {
			await loadTops();
			draw();
		});
		(async () => {
			try {
				await loadTops();
				const r = await call('ai', null);
				S = r.settings;
				run = r.run;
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
