//@@ ask.js – Fundus' own question dialog in place of the browser's (1.2.7.10)
/**
 * The browser's confirm() and prompt() are gone from Fundus (1.2.7.10, Jo: "generic Fundus dialogs everywhere"):
 * one dialog in the look of "Discard note?" – a question as the title, what follows from it, two buttons on the
 * right: "Cancel" and the action named as what it does ("Reset filing", not "OK"); red where something is lost.
 * There the focus is on "Cancel", else on the action. Esc or a tap beside it cancels.
 *   FundusAsk({ title, text, chips: [..], input: {value, label, placeholder}, check: {label, checked},
 *               ok, danger, cancel, secret, verify }) → Promise({ ok, value, checked })
 * secret (1.2.7.86): the input is a PIN – digits, hidden. verify(value) → a Promise of an error text: shown below
 * the field, the dialog stays open; '' closes it.
 * The look is its own (injected once), with Nextcloud's colours where there are some, so it is the same on the
 * Fundus page and in the settings.
 */
(function () {
	'use strict';

	const CSS = `
.fundus-ask { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; padding: 16px;
	background: rgba(0, 0, 0, .45); }
.fundus-ask-panel { width: min(460px, 100%); max-height: calc(100vh - 32px); overflow: auto; display: flex; flex-direction: column; gap: 10px;
	padding: 18px 18px 16px; border-radius: var(--border-radius-large, 12px); background: var(--color-main-background, var(--fa-surface, #fff));
	color: var(--color-main-text, var(--fa-text, #222)); box-shadow: 0 8px 30px rgba(0, 0, 0, .25); font: inherit; }
.fundus-ask-title { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.3; }
.fundus-ask-text { margin: 0; color: var(--color-text-maxcontrast, var(--fa-text-2, #55544f)); line-height: 1.5; white-space: pre-line; }
.fundus-ask-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.fundus-ask-chips span { padding: 3px 10px; border-radius: 8px; background: var(--color-background-dark, rgba(0, 0, 0, .06)); font-size: .95em; }
.fundus-ask-input { width: 100%; box-sizing: border-box; margin: 0 !important; min-height: 36px; }
.fundus-ask-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.fundus-ask-check input { width: 18px; height: 18px; margin: 0 !important; accent-color: var(--color-primary-element, #a08a3c); }
.fundus-ask-btns { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.fundus-ask-btns button { margin: 0 !important; min-height: 36px; padding: 0 16px; cursor: pointer; }
.fundus-ask-btns .fundus-ask-danger { background: #b3261e !important; border-color: #b3261e !important; color: #fff !important; }
.fundus-ask-err { margin: 0; color: #b3261e; font-size: .9em; }
`;
	let styled = false;

	window.FundusAsk = function (o) {
		if (!styled) {
			const st = document.createElement('style');
			st.textContent = CSS;
			const nonce = document.querySelector('script[nonce]');
			if (nonce && nonce.nonce) {
				st.nonce = nonce.nonce;
			}
			document.head.appendChild(st);
			styled = true;
		}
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
		const back = document.activeElement;
		return new Promise((resolve) => {
			const box = el('div', 'fundus-ask');
			const panel = el('div', 'fundus-ask-panel');
			panel.setAttribute('role', 'alertdialog');
			panel.setAttribute('aria-modal', 'true');
			const title = el('h3', 'fundus-ask-title', o.title || '');
			title.id = 'fundus-ask-t' + Date.now();
			panel.setAttribute('aria-labelledby', title.id);
			panel.appendChild(title);
			if (o.text) {
				panel.appendChild(el('p', 'fundus-ask-text', o.text));
			}
			if (o.chips && o.chips.length) {
				const c = el('div', 'fundus-ask-chips');
				o.chips.forEach((x) => c.appendChild(el('span', '', x)));
				panel.appendChild(c);
			}
			if (o.after) {
				panel.appendChild(el('p', 'fundus-ask-text', o.after));
			}
			let inp = null;
			let err = null;
			if (o.input) {
				inp = el('input', 'fundus-ask-input');
				inp.type = o.secret || o.password ? 'password' : 'text';   // password: hidden, any characters
				if (o.secret) {
					inp.inputMode = 'numeric';
					inp.autocomplete = 'off';
					inp.maxLength = 8;
				}
				inp.value = o.input.value || '';
				inp.placeholder = o.input.placeholder || '';
				inp.setAttribute('aria-label', o.input.label || o.title || '');
				panel.appendChild(inp);
				err = el('p', 'fundus-ask-err');
				err.hidden = true;
				panel.appendChild(err);
			}
			let cb = null;
			if (o.check) {
				const lab = el('label', 'fundus-ask-check');
				cb = el('input');
				cb.type = 'checkbox';
				cb.checked = !!o.check.checked;
				lab.append(cb, document.createTextNode(o.check.label));
				panel.appendChild(lab);
			}
			const btns = el('div', 'fundus-ask-btns');
			const no = el('button', 'fundus-ask-cancel', o.cancel || (window.t ? window.t('fundus', 'Cancel') : 'Cancel'));
			no.type = 'button';
			const go = el('button', o.danger ? 'fundus-ask-danger' : 'primary', o.ok || 'OK');
			go.type = 'button';
			btns.append(no, go);
			panel.appendChild(btns);
			box.appendChild(panel);
			const end = async (ok) => {
				if (ok && inp && o.input.required && !inp.value.trim()) {
					err.textContent = o.input.required;
					err.hidden = false;
					inp.focus();
					return;
				}
				if (ok && o.verify) {
					go.disabled = true;
					let why = '';
					try {
						why = (await o.verify(inp ? inp.value.trim() : '')) || '';
					} finally {
						go.disabled = false;
					}
					if (why) {
						if (err) {
							err.textContent = why;
							err.hidden = false;
						}
						if (inp) {
							inp.value = '';
							inp.focus();
						}
						return;
					}
				}
				document.removeEventListener('keydown', key, true);
				box.remove();
				if (back && typeof back.focus === 'function' && document.contains(back)) {
					back.focus({ preventScroll: true });
				}
				resolve({ ok, value: inp ? inp.value.trim() : undefined, checked: cb ? cb.checked : undefined });
			};
			const key = (e) => {
				if (e.key === 'Escape') {
					e.preventDefault();
					e.stopPropagation();
					end(false);
				} else if (e.key === 'Enter' && inp && document.activeElement === inp) {
					e.preventDefault();
					end(true);
				} else if (e.key === 'Tab') {
					// the focus stays in the dialog
					const f = [...panel.querySelectorAll('input, button')];
					const i = f.indexOf(document.activeElement);
					if (e.shiftKey && i <= 0) {
						e.preventDefault();
						f[f.length - 1].focus();
					} else if (!e.shiftKey && i === f.length - 1) {
						e.preventDefault();
						f[0].focus();
					}
				}
			};
			no.addEventListener('click', () => end(false));
			go.addEventListener('click', () => end(true));
			box.addEventListener('click', (e) => {
				if (e.target === box) {
					end(false);
				}
			});
			document.addEventListener('keydown', key, true);
			document.body.appendChild(box);
			if (inp) {
				inp.focus();
				inp.select();
			} else {
				(o.danger ? no : go).focus();
			}
		});
	};
})();
