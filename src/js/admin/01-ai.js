//@@ admin.js – the connection to an AI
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
