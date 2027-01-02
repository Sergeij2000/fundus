/**
 * The browser's confirm() and prompt() are gone from Fundus (1.2.7.10, Jo: "generic Fundus dialogs everywhere"):
 * one dialog in the look of "Discard note?" – a question as the title, what follows from it, two buttons on the
 * right: "Cancel" and the action named as what it does ("Reset filing", not "OK"); red where something is lost.
 * There the focus is on "Cancel", else on the action. Esc or a tap beside it cancels.
 *   FundusAsk({ title, text, chips: [..], input: {value, label, placeholder}, check: {label, checked},
 *               ok, danger, cancel, password, verify }) → Promise({ ok, value, checked })
 * verify(value) → a Promise of an error text: shown below the field, the dialog stays open; '' closes it.
 * password (1.2.7.93, Jo: "a normal small modal dialog" with an eye button): a small centred dialog with a lock, the
 * field hidden with an eye to show it, two equally wide buttons; a wrong one turns the field's border red and stays
 * there, selected, to be corrected. The value is handed on exactly as typed (spaces included). 'nextcloud': the
 * account's own password, which the browser may fill in. Also used by the app since then.
 * The look is its own (injected once), with Nextcloud's colours where there are some, so it is the same on the
 * Fundus page and in the settings.
 */
(function () {
	'use strict';

	const CSS = `
.fundus-ask, .fundus-ask-gone { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; box-sizing: border-box;
	padding: calc(16px + var(--fx-seen-top, 0px)) 16px calc(16px + var(--fx-seen-bottom, 0px));
	background: rgba(0, 0, 0, .45); }
.fundus-ask-panel { width: min(460px, 100%); max-height: 100%; box-sizing: border-box; overflow: auto; display: flex; flex-direction: column; gap: 10px;
	padding: 18px 18px 16px; border-radius: var(--border-radius-large, 12px); background: var(--color-main-background, var(--fa-surface, #fff));
	color: var(--color-main-text, var(--fa-ink, #222)); box-shadow: 0 8px 30px rgba(0, 0, 0, .25); font: inherit; }
.fundus-ask-title { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.3; }
.fundus-ask-text { margin: 0; color: var(--color-text-maxcontrast, var(--fa-muted, #55544f)); line-height: 1.5; white-space: pre-line; }
.fundus-ask-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.fundus-ask-chips span { padding: 3px 10px; border-radius: 8px; background: var(--color-background-dark, rgba(0, 0, 0, .06)); font-size: .95em; }
.fundus-ask-input { width: 100%; box-sizing: border-box; margin: 0 !important; min-height: 36px; }
.fundus-ask-pick { display: block; margin-top: 10px; }
.fundus-ask-pick select { display: block; width: 100%; max-width: 100%; box-sizing: border-box; margin: 4px 0 0 !important; min-height: 36px; }
.fundus-ask-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.fundus-ask-check input { width: 18px; height: 18px; margin: 0 !important; accent-color: var(--color-primary-element, var(--fa-ask-accent, #a08a3c)); }
.fundus-ask-btns { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.fundus-ask-btns button { margin: 0 !important; min-height: 36px; padding: 0 16px; cursor: pointer; }
.fundus-ask-btns .fundus-ask-danger { background: #b3261e !important; border-color: #b3261e !important; color: #fff !important; }
@keyframes fundus-ask-in { from { opacity: 0; } }
@keyframes fundus-ask-up { from { transform: translateY(8px) scale(.98); } }
.fundus-ask { animation: fundus-ask-in .16s ease-out; }
.fundus-ask-panel { animation: fundus-ask-up .16s ease-out; }
.fundus-ask-bye { opacity: 0; transition: opacity .14s ease-in; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .fundus-ask, .fundus-ask-panel { animation: none; } .fundus-ask-bye { transition: none; } }
.fundus-secret { -webkit-text-security: disc; }
.fundus-secret.fundus-secret-shown, .fundus-secret::placeholder { -webkit-text-security: none; }
.fundus-own-field::-webkit-credentials-auto-fill-button, .fundus-own-field::-webkit-contacts-auto-fill-button, .fundus-own-field::-webkit-strong-password-auto-fill-button {
	display: none !important; visibility: hidden; pointer-events: none; width: 0; margin: 0; }
.fundus-ask-err { margin: 0; color: #b3261e; font-size: .9em; }
.fundus-ask-dark .fundus-ask-err { color: #ff9a9a; }
.fundus-ask-pw { width: min(260px, 100%); box-sizing: border-box; gap: 0; padding: 18px; border: 1px solid #ddd9cd; border-radius: 12px; text-align: center; font-size: 14px; }
.fundus-ask-pw.fundus-ask-wide { width: min(320px, 100%); }
.fundus-ask-pw.fundus-ask-dark { border-color: #45433b; color-scheme: dark; }
.fundus-ask-pw .fundus-ask-input::selection { background: var(--fa-ask-sel, #d9c98c); color: #222; }
.fundus-ask-dark .fundus-ask-pwrow .fundus-ask-input::selection { background: var(--fa-ask-sel-dark, #6b5d2a); color: #fff; }
.fundus-ask-lock { width: 40px; height: 40px; margin: 0 auto 10px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--fa-ask-soft, #f1ecd9); color: var(--fa-ask-ico, #7d6b2c); }
.fundus-ask-dark .fundus-ask-lock { background: var(--fa-ask-soft-dark, #37321f); color: var(--fa-ask-ico-dark, #c9ad55); }
.fundus-ask-pw .fundus-ask-title { font-size: 16px; }
.fundus-ask-pw .fundus-ask-text { margin-top: 6px; font-size: 13px; line-height: 1.4; }
.fundus-ask-pwrow { position: relative; margin-top: 14px; }
.fundus-ask-pwrow .fundus-ask-input { display: block; height: 42px !important; min-height: 42px; padding: 0 44px 0 12px !important; border: 1px solid #b9b4a4 !important;
	border-radius: 8px !important; background: #fff !important; color: #222 !important; font: inherit; font-size: 16px !important; box-shadow: none !important; -webkit-appearance: none; appearance: none; outline: none; }
.fundus-ask-dark .fundus-ask-pwrow .fundus-ask-input { border-color: #57543f !important; background: #1a1a18 !important; color: #eceae4 !important; }
.fundus-ask-pwrow .fundus-ask-input:focus { border-color: var(--fa-ask-accent, #a08a3c) !important; }
.fundus-ask-pwrow .fundus-ask-input::-ms-reveal { display: none; }
.fundus-ask-pwrow.fundus-ask-bad .fundus-ask-input { border-color: #b3261e !important; }
.fundus-ask-dark .fundus-ask-pwrow.fundus-ask-bad .fundus-ask-input { border-color: #ff9a9a !important; }
.fundus-ask-eye { position: absolute; top: 1px; right: 1px; width: 42px; height: 40px; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 8px !important;
	display: flex; align-items: center; justify-content: center; background: none !important; box-shadow: none !important; color: var(--fa-ask-ico, #7d6b2c) !important; cursor: pointer; }
.fundus-ask-dark .fundus-ask-eye { color: var(--fa-ask-ico-dark, #c9ad55) !important; }
.fundus-ask-eye:focus-visible { outline: 2px solid currentColor; outline-offset: -4px; }
.fundus-ask-pw .fundus-ask-err { margin-top: 6px; text-align: left; font-size: 13px; line-height: 1.35; }
.fundus-ask-pw .fundus-ask-btns { flex-wrap: nowrap; margin-top: 16px; }
.fundus-ask-pw .fundus-ask-btns button { flex: 1 1 0; width: auto; min-width: 0; min-height: 40px !important; height: auto; padding: 4px 6px !important; border-radius: 8px !important;
	border: 1px solid #c9c4b4 !important; background: none !important; color: inherit !important; font: inherit; font-weight: 600; line-height: 1.2; white-space: normal; box-shadow: none !important; }
.fundus-ask-pw.fundus-ask-dark .fundus-ask-btns .fundus-ask-cancel { border-color: #57543f !important; }
.fundus-ask-pw .fundus-ask-btns .primary { background: var(--fa-ask-btn, #8f7d3a) !important; border-color: var(--fa-ask-btn, #8f7d3a) !important; color: #fff !important; }
.fundus-ask-pw .fundus-ask-btns .fundus-ask-danger { background: #b3261e !important; border-color: #b3261e !important; color: #fff !important; }
.fundus-ask-pw .fundus-ask-btns button:focus-visible { outline: 2px solid var(--fa-ask-ico-dark, #c9ad55); outline-offset: 2px; }
.fundus-ask-pw .fundus-ask-btns button:disabled { opacity: .6; }
`;
	let styled = false;
	const svg = (d, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
	const LOCK = svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 20);
	const EYE = svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 20);
	const EYE_OFF = svg('<path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>', 20);

	/** Is the dialog dark? By its own background, so one answer for the app, the page and the settings. */
	const isDark = (panel) => {
		const c = (getComputedStyle(panel).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
		return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 128;
	};

	const style = () => {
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
	};

	/** Not for the browser's or a password manager's offers: no field of Fundus asks for the website's sign-in. */
	const ownField = (inp) => {
		inp.classList.add('fundus-own-field');   // Safari's key button away
		inp.autocomplete = 'off';
		// 1Password, LastPass, Bitwarden, Dashlane
		inp.setAttribute('data-1p-ignore', '');
		inp.setAttribute('data-lpignore', 'true');
		inp.setAttribute('data-bwignore', 'true');
		inp.setAttribute('data-form-type', 'other');
	};

	/**
	 * A field for a secret that is not the website's password – the private area's, an API key (1.2.7.95, Jo: Safari
	 * offered Nextcloud's password there; it ignores autocomplete="off" on password fields and could offer to save the
	 * other one over it). To the browser and to password managers an ordinary text field; the dots come from the style.
	 * A browser without that style gets a password field: hidden comes first.
	 * → show(on): readable or hidden
	 */
	window.FundusSecret = function (inp) {
		style();
		const dots = !!(window.CSS && window.CSS.supports && window.CSS.supports('-webkit-text-security', 'disc'));
		inp.dataset.fundusSecret = '1';
		ownField(inp);
		inp.autocomplete = dots ? 'off' : 'new-password';
		inp.spellcheck = false;
		inp.setAttribute('autocapitalize', 'off');
		inp.setAttribute('autocorrect', 'off');
		const show = (on) => {
			if (dots) {
				inp.type = 'text';
				inp.classList.add('fundus-secret');
				inp.classList.toggle('fundus-secret-shown', on);
			} else {
				inp.type = on ? 'text' : 'password';
			}
		};
		show(false);
		return show;
	};

	/*
	 * Every field of Fundus, on all its pages, also those that come later in a dialog (1.2.7.95, Jo: "correct that in all
	 * other fields as well"): one place, so a new field needs nothing of its own. Nextcloud's own fields around ours stay
	 * as they are, and so does the one field that does ask for Nextcloud's password (autocomplete="current-password").
	 */
	const TYPED = ['text', 'search', 'url', 'email', 'tel', 'number', 'password', 'textarea'];
	const OURS = '#fundus-admin, .app-fundus, [class^="fundus-"], [class*=" fundus-"], [class^="fx-"], [class*=" fx-"]';
	const isApp = () => !!document.getElementById('fa-results');
	const tend = (inp) => {
		if (!TYPED.includes(inp.type) || inp.classList.contains('fundus-own-field') || inp.autocomplete === 'current-password'
			|| !(isApp() || inp.closest(OURS))) {
			return;
		}
		if (inp.type === 'password' || inp.dataset.fundusSecret) {
			window.FundusSecret(inp);
		} else {
			ownField(inp);
		}
	};
	const tendAll = (root) => root.querySelectorAll('input, textarea').forEach(tend);
	const watch = () => {
		style();
		tendAll(document);
		new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
			if (n.nodeType === 1) {
				if (n.matches('input, textarea')) {
					tend(n);
				}
				tendAll(n);
			}
		}))).observe(document.body, { childList: true, subtree: true });
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', watch);
	} else {
		watch();
	}

	window.FundusAsk = function (o) {
		style();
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
			const pw = !!o.password;
			const word = (s) => (o.tr ? o.tr(s) : (window.t ? window.t('fundus', s) : s));
			if (pw) {
				panel.classList.add('fundus-ask-pw');
				panel.classList.toggle('fundus-ask-wide', !!o.text);   // with an explanation: a little wider
				const ic = el('div', 'fundus-ask-lock');
				ic.innerHTML = LOCK;
				panel.appendChild(ic);
			}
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
			let row = null;
			const val = () => (pw ? inp.value.normalize('NFC') : inp.value.trim());   // a password: as typed
			if (o.input) {
				inp = el('input', 'fundus-ask-input');
				inp.type = o.password === 'nextcloud' ? 'password' : 'text';
				inp.value = o.input.value || '';
				// (none for the private area's: Safari also takes a field that says "Password" for the website's)
				inp.placeholder = pw && o.password !== 'nextcloud' ? '' : o.input.placeholder || '';
				inp.setAttribute('aria-label', o.input.label || o.title || '');
				if (pw) {
					row = el('div', 'fundus-ask-pwrow');
					// Nextcloud's own password: a password field the browser may fill in – there its offer is the right one
					const turn = o.password === 'nextcloud' ? (on) => { inp.type = on ? 'text' : 'password'; } : window.FundusSecret(inp);
					if (o.password === 'nextcloud') {
						inp.autocomplete = 'current-password';
					}
					let shown = false;
					const eye = el('button', 'fundus-ask-eye');
					eye.type = 'button';
					const show = (on) => {
						const at = [inp.selectionStart, inp.selectionEnd];
						shown = on;
						turn(on);
						eye.innerHTML = on ? EYE_OFF : EYE;
						eye.title = word(on ? 'Hide password' : 'Show password');
						eye.setAttribute('aria-label', eye.title);
						eye.setAttribute('aria-pressed', on ? 'true' : 'false');
						if (document.activeElement === inp && at[0] !== null) {
							inp.setSelectionRange(at[0], at[1]);
						}
					};
					eye.addEventListener('pointerdown', (e) => e.preventDefault());   // the field keeps the focus (and the keyboard)
					eye.addEventListener('mousedown', (e) => e.preventDefault());
					eye.addEventListener('click', () => show(!shown));
					show(false);
					inp.addEventListener('input', () => {
						row.classList.remove('fundus-ask-bad');   // being corrected
						inp.removeAttribute('aria-invalid');
						err.hidden = true;
					});
					row.append(inp, eye);
					panel.appendChild(row);
				} else {
					panel.appendChild(inp);
				}
				err = el('p', 'fundus-ask-err');
				err.setAttribute('role', 'alert');
				err.hidden = true;
				panel.appendChild(err);
			}
			// a choice below the name (1.3.1.9): { label, value, options: [[value, text]] }
			let sel = null;
			if (o.select) {
				const lab = el('label', 'fundus-ask-pick', o.select.label);
				sel = el('select');
				o.select.options.forEach(([v, text]) => {
					const x = el('option', '', text);
					x.value = v;
					sel.appendChild(x);
				});
				sel.value = o.select.value || '';
				lab.appendChild(sel);
				panel.appendChild(lab);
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
			// centred in what the on-screen keyboard leaves free: 04-seen.js
			let busy = false;
			const end = async (ok) => {
				if (busy) {
					return;   // the answer to the last one is still on its way
				}
				if (ok && inp && o.input.required && !inp.value.trim()) {
					err.textContent = o.input.required;
					err.hidden = false;
					inp.focus();
					return;
				}
				if (ok && o.verify) {
					go.disabled = true;
					busy = true;
					let why = '';
					try {
						why = (await o.verify(inp ? val() : '')) || '';
					} finally {
						go.disabled = false;
						busy = false;
					}
					if (why) {
						if (err) {
							err.textContent = why;
							err.hidden = false;
						}
						if (pw) {
							row.classList.add('fundus-ask-bad');
							inp.setAttribute('aria-invalid', 'true');
							inp.focus();
							inp.select();
						} else if (inp) {
							inp.value = '';
							inp.focus();
						}
						return;
					}
				}
				document.removeEventListener('keydown', key, true);
				box.className = 'fundus-ask-gone';   // fades out; no longer "the" dialog, the next one may come at once
				box.classList.add('fundus-ask-bye');
				setTimeout(() => box.remove(), 160);
				if (back && typeof back.focus === 'function' && document.contains(back)) {
					back.focus({ preventScroll: true });
				}
				resolve({ ok, value: inp ? val() : undefined, checked: cb ? cb.checked : undefined, selected: sel ? sel.value : undefined });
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
					const f = [...panel.querySelectorAll('input, select, button')];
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
			panel.classList.toggle('fundus-ask-dark', isDark(panel));
			if (inp) {
				inp.focus();
				inp.select();
			} else {
				(o.danger ? no : go).focus();
			}
		});
	};
})();

/**
 * The filing changed – binders made, renamed, removed, documents filed by hand (1.3.1.3, Jo: binders made for the first
 * time in the personal settings, and "Filing ›" above the list stayed away until the next start). Whoever changes it
 * says so with changed(); the lists listen, also in another window or in the settings opened inside the app.
 *
 * THE LISTS FOLLOW BY THEMSELVES (1.3.6.44, Jo: an alias or a tab made in the settings did not show in the list until the app was closed and opened again).
 *  1. Every change tells, whatever it is about: binders, tabs, rules, levels, names, aliases (js/personal, call()).
 *  2. Where several come in a row – the settings – with soon(): once it has been quiet for QUIET ms; every further change and every key pressed there starts
 *     the time anew (Jo: not with every letter). Leaving the page: at once.
 *  3. Another browser or device hears nothing of this. There the app compares the filing's mark whenever it asks for changes – on return to its window, on a
 *     tap, once a minute (js/app 10-changes.js, checkChanged(); BinderService::stateMark()) – and tells its own lists with heard().
 * Test: tests/ui/nc_follow.js
 */
(function () {
	'use strict';
	const NAME = 'fundus-filing';
	const heard = [];
	/* info: what was moved here, { n, name, path } or { text } – said by the app in a toast (1.3.6.20); null: only changed; { away: true }: in another window */
	const tell = (info) => heard.forEach((fn) => fn(info || null));
	/*
	 * Filing (experimental), on or off (1.3.6.86; the rules: lib/Service/FilingSwitch.php). Every place that shows something of the filing asks on() when it
	 * is opened or drawn, never once at the start: it can be switched while the app stands open. Who hears of it – another window, the server – says so with
	 * know(); the lists then follow as with every change.
	 */
	let on = !(document.body && document.body.dataset.filing === '0');
	let ch = null;
	try {
		ch = new BroadcastChannel(NAME);
		ch.onmessage = (e) => {
			if (e.data && typeof e.data.on === 'boolean') {
				on = e.data.on;
			}
			tell({ away: true });
		};
	} catch (e) {
		ch = null;   // an old browser: only this window hears it
	}
	const QUIET = 2000;
	let timer = 0;
	const now = () => {
		clearTimeout(timer);
		timer = 0;
		window.FundusFiling.changed();
	};
	document.addEventListener('keydown', () => timer && window.FundusFiling.soon(), true);
	window.addEventListener('pagehide', () => timer && now());
	window.FundusFiling = {
		on: () => on,
		/** As the server has it. */
		know(v) {
			if (v !== on) {
				on = v;
				tell({ away: true });
			}
		},
		/** Switched here, in the personal settings. */
		switched(v) {
			on = v;
			tell({ away: true });
			if (ch) {
				ch.postMessage({ on });
			}
		},
		changed(info) {
			tell(info);
			if (ch) {
				ch.postMessage(1);
			}
		},
		soon() {
			clearTimeout(timer);
			timer = setTimeout(now, QUIET);
		},
		heard: () => tell({ away: true }),
		onChange(fn) {
			heard.push(fn);
		},
	};
}());

/**
 * SAVING ON THE DEVICE – THE ONE DOOR (1.3.1.4, Jo: from the settings opened inside the Fundus app nothing arrived). There the
 * settings stand in a frame, and the app window drops a frame's downloads without a word, or goes white – so the outermost window
 * of Fundus does it, with a plain download address.
 *  1. Every file goes through here: FundusSaveUrl(address, name), FundusSaveData(file) for one made in the browser. Links with
 *     "download" need nothing: in a frame their click is taken over below.
 *  2. Nowhere else ".download = …" or going to a file's address with location: tools/code_check.js ("door") stops the release
 *     (1.3.6.30: the zip of the failed PDFs had been forgotten in 1.3.1.4, the share list had two ways of its own).
 * Test: tests/ui/save_door.js
 */
(function () {
	'use strict';
	/** The outermost window around this one that has this door (the app in Nextcloud's page, the settings in the app); null: this one. */
	const outer = () => {
		let best = null;
		try {
			for (let w = window; w !== w.parent; w = w.parent) {
				if (typeof w.parent.FundusSaveUrl === 'function') {
					best = w.parent;
				}
			}
		} catch (e) {
			// a page of another site around it
		}
		return best;
	};
	window.FundusSaveUrl = (address, name) => {
		const url = new URL(address, location.href).href;   // the window around has another address of its own
		const out = outer();
		if (out) {
			out.FundusSaveUrl(url, name);
			return;
		}
		const a = document.createElement('a');
		a.href = url;
		a.download = name;
		a.rel = 'noopener';
		document.body.appendChild(a);
		a.click();
		a.remove();
	};
	/** A File made here. */
	window.FundusSaveData = (file) => {
		const u = URL.createObjectURL(file);
		window.FundusSaveUrl(u, file.name);
		setTimeout(() => URL.revokeObjectURL(u), 60000);
	};
	document.addEventListener('click', (e) => {
		const a = e.target.closest && e.target.closest('a[download]');
		if (a && !e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && outer()) {
			e.preventDefault();
			window.FundusSaveUrl(a.href, a.getAttribute('download'));
		}
	});
	/** Looked at first whether the server gives the file, then saved. @return {name, data} or null when it does not */
	window.FundusSaveFile = async (url) => {
		try {
			const abs = new URL(url, location.href).href;
			const r = await fetch(abs, { credentials: 'same-origin', cache: 'no-store' });
			const m = /filename="?([^";]+)/.exec(r.headers.get('Content-Disposition') || '');
			const data = await r.json();
			if (!r.ok || !m || data.kind !== 'fundus-binder-template') {
				return null;
			}
			window.FundusSaveUrl(abs, m[1]);
			return { name: m[1], data };
		} catch (e) {
			return null;
		}
	};
	/**
	 * The copy before something is replaced. No web page can see whether a download arrived – so the person is asked
	 * before anything is lost. @return true: go on; false: do not; null: the file could not be made
	 */
	window.FundusCopyFirst = async (url, t, ok) => {
		const f = await window.FundusSaveFile(url);
		if (!f) {
			return null;
		}
		const a = await window.FundusAsk({
			title: t('Has the copy arrived?'),
			text: t('“{name}” should now be in the downloads of your device. Please have a look before the present state is replaced.', { name: f.name })
				+ (f.data.neverLocked ? ' ' + t('“Never file” is not in it: the private area is locked.') : ''),
			ok,
			cancel: t('Cancel'),
			danger: true,
		});
		return a.ok;
	};
}());

/**
 * The hint that Fundus can propose filing binders (1.3.1.6, Jo): above the list, in quiet gold – unlike the missing
 * template nothing is wrong. Only once the files are read: before, proposals would have gaps. The same in the app and on
 * the page. o: { tr, open() – the proposals in the personal settings, off() → Promise – not shown again,
 * again() – the status asked anew }
 */
(function () {
	'use strict';
	let gone = false;   // said here just now: a status still on its way does not bring it back
	window.FundusFilingOffer = (box, s, o) => {
		if (!box) {
			return;
		}
		const read = !s.fresh && (s.queue === 0 || !!s.settled) && s.docs !== 0;
		const show = !gone && !!(s.filing && s.filing.offer) && read;
		box.hidden = !show;
		if (!show || box.firstChild) {
			return;   // drawn once: a status every minute must not take the focus away
		}
		const tr = o.tr;
		const text = document.createElement('span');
		const b = document.createElement('strong');
		b.textContent = tr('Fundus can sort your documents into filing binders.');
		text.append(b, ' ' + tr('You have not created any yet. Fundus proposes fitting ones; your files stay where they are.'));
		const acts = document.createElement('span');
		acts.className = 'fundus-offer-acts';
		const btn = (label, fn) => {
			const x = document.createElement('button');
			x.type = 'button';
			x.textContent = label;
			x.addEventListener('click', fn);
			return x;
		};
		const off = btn(tr('Do not show again'), async () => {
			off.disabled = true;
			try {
				await o.off();
				gone = true;
				box.hidden = true;
			} catch (e) {
				off.disabled = false;   // no connection: it stays, to try again
			}
		});
		if (window.FundusFiling && o.again) {
			// the first binders just made, in the settings or another tab: gone at once, not with the next status
			window.FundusFiling.onChange(() => {
				if (!box.hidden) {
					o.again();
				}
			});
		}
		acts.append(btn(tr('Look at the proposals …'), () => o.open()), off);
		box.append(text, acts);
	};
}());
/*
 * Something that appears, grows or goes above the part being read – the progress card, a hint, the filing's tree
 * that comes a moment later – moves nothing on the screen (Jo: look for more jumps like the one in the filing).
 * Chrome and Firefox do that by themselves ("scroll anchoring"); Safari did not for a long time. Here the same rule
 * for browsers without it: the first thing in view is remembered; pushed away without anybody having scrolled, the
 * box is scrolled by as much. At the very top nothing is held: there what is new should be seen.
 *   FundusAnchor(el)   el: what lies in the scrolling box (its nearest scrolling ancestor, or the page)
 */
(function () {
	'use strict';
	if (window.FundusAnchor) {
		return;
	}
	const own = window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto') && !window.fundusAnchorTest;
	window.FundusAnchor = function (el) {
		if (own || !el || !window.ResizeObserver) {
			return;
		}
		let held = null;   // { el, at: where it is on the screen (in its box), y: the scroll position then, box }
		const page = () => document.scrollingElement || document.documentElement;
		const boxOf = () => {
			for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
				if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
					return e;
				}
			}
			return page();
		};
		const topOf = (box) => (box === page() ? 0 : box.getBoundingClientRect().top);
		const pick = () => {
			const box = boxOf();
			held = null;
			if (box.scrollTop <= 0) {
				return;
			}
			const top = topOf(box);
			let from = box === page() || !el.contains(box) ? el : box;
			for (let depth = 0; depth < 12; depth++) {
				let next = null;
				for (const k of from.children) {
					const r = k.getBoundingClientRect();
					if (r.height > 0 && r.bottom > top + 1 && !/fixed|sticky|absolute/.test(getComputedStyle(k).position)) {
						next = [k, r.top];
						break;
					}
				}
				if (!next) {
					break;
				}
				from = next[0];
				held = { el: from, at: next[1] - top, y: box.scrollTop, box };
				if (next[1] >= top) {
					break;   // wholly in view: this one
				}
			}
		};
		const check = () => {
			const box = boxOf();
			if (held && held.el.isConnected && held.box === box && Math.abs(box.scrollTop - held.y) < 1 && box.scrollTop > 0) {
				const r = held.el.getBoundingClientRect();
				if (r.height > 0) {
					const by = r.top - topOf(box) - held.at;
					if (Math.abs(by) >= 1) {
						box.scrollTop += by;
						held.y = box.scrollTop;   // the same thing still held at the same place: no rounding adds up
					}
					return;
				}
			}
			pick();
		};
		const sizes = new ResizeObserver(check);
		const watch = () => {
			sizes.disconnect();
			sizes.observe(el);
			[...el.children].forEach((k) => sizes.observe(k));
		};
		watch();
		new MutationObserver(watch).observe(el, { childList: true });
		document.addEventListener('scroll', (e) => {
			const box = boxOf();
			// (not after the scrolling done here: what goes on growing meanwhile would be taken for its place)
			if ((e.target === document || e.target === box) && !(held && held.box === box && Math.abs(box.scrollTop - held.y) < 1)) {
				pick();
			}
		}, { capture: true, passive: true });
	};
	const start = () => {
		['fa-main', 'fundus', 'fundus-admin', 'fundus-personal'].forEach((id) => window.FundusAnchor(document.getElementById(id)));
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})();
/*
 * Jo: all messages that something was saved are green. One place for all of them: whatever text a page puts into a
 * message is looked at here – so a new message is green by itself, and an error or "Saving …" after it is not.
 *   FundusSaid.tr    the words of the app and the Fundus page (they have their own; the settings pages use Nextcloud's)
 *   FundusSaid(el)   el: a box whose messages are watched (a settings page) or one message (a toast)
 */
(function () {
	'use strict';
	if (window.FundusSaid) {
		return;
	}
	const tr = (s) => (window.FundusSaid.tr ? window.FundusSaid.tr(s) : window.t ? window.t('fundus', s) : s);
	// what such a message begins with, up to its first place for a name or number
	const KEYS = ['Saved as “{name}”', 'Saved as default – “Reset” brings it back', 'Saved: {name}', 'Exclusions saved: {checked} entries checked, {n} removed.',
		'Password saved. The private area is on – and unlocked on this device for now.'];
	const good = (text) => {
		const s = text.trim().replace(/^✓\s*/, '');
		const word = tr('Saved');
		return (s.startsWith(word) && /^(\s*[.–:]|$)/.test(s.slice(word.length)))
			|| KEYS.some((k) => s.startsWith(tr(k).split('{')[0]));
	};
	const look = (n) => {
		const e = n.nodeType === 1 ? n : n.parentElement;
		if (e && !e.children.length && !e.matches('button, option, a, label, h2, h3, h4, input, textarea')) {
			e.classList.toggle('fundus-saved', !!e.textContent && good(e.textContent));
		}
	};
	window.FundusSaid = function (el) {
		if (!el) {
			return;
		}
		new MutationObserver((list) => {
			new Set(list.map((m) => m.target)).forEach(look);
			// a message drawn anew together with its row
			list.forEach((m) => m.addedNodes.forEach((n) => {
				if (n.nodeType === 1) {
					look(n);
					n.querySelectorAll('span, p, div').forEach(look);
				}
			}));
		}).observe(el, { childList: true, subtree: true, characterData: true });
	};
	const greet = () => ['fundus-admin', 'fa-toast'].forEach((id) => window.FundusSaid(document.getElementById(id)));
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', greet);
	} else {
		greet();
	}
})();
/*
 * Every "Choose folder …" on Nextcloud's own pages (the Fundus page, personal and administration settings) comes through
 * here; before, five places called the picker, each with its own handling of what it answers. In the app there is no
 * picker of Nextcloud: it has its own sheet (foldersPick in src/js/app/09-filters.js), given to this door with from() (1.3.6.53).
 *   FundusFolder.from(ask)             ask(start) → Promise(folder, null: cancelled): asked in place of Nextcloud's picker
 * It lies in ask.js because that is the one script all these pages load.
 *   FundusFolder.can()                 is there a picker?
 *   FundusFolder.pick(title, start)    → Promise of the folder ('/Scans/2026', '/' for the top), null: no picker.
 *                                        Cancelled: it never answers (Nextcloud says nothing then)
 *   FundusFolder.add(title, input, split, sep) → Promise(true) when a folder was added to those in the field; it starts at
 *                                        the last one there; the top and one already there are not added
 *   FundusFolder.button(title, onClick) the button with the folder at the right of such a field
 * What Nextcloud answers differs: a list or a text, with or without "/" at the ends – put right here only.
 * tools/code_check.js, kind "door", reports a call of the picker anywhere else. Test: tests/ui/one_door.js.
 */
window.FundusFolder = window.FundusFolder || (function () {
	let ask = null;
	const clean = (p) => (typeof p === 'string' ? '/' + p.replace(/^\/+|\/+$/g, '') : null);
	const dialogs = () => (window.OC && window.OC.dialogs && typeof window.OC.dialogs.filepicker === 'function' ? window.OC.dialogs : null);
	function pick(title, start) {
		if (ask) {
			return ask(start || '/').then(clean);
		}
		return new Promise((resolve) => {
			const d = dialogs();
			if (!d) {
				resolve(null);
				return;
			}
			d.filepicker(title, (path) => {
				const p = Array.isArray(path) ? path[0] : path;
				resolve(p === '' ? null : clean(p));
			}, false, ['httpd/unix-directory'], true, d.FILEPICKER_TYPE_CHOOSE || 1, start || '/', { allowDirectoryChooser: true });
		});
	}
	async function add(title, input, split, sep) {
		const have = split(input.value);
		const f = await pick(title, have.length ? have[have.length - 1] : '/');
		const now = split(input.value);
		if (!f || f === '/' || now.includes(f)) {
			return false;
		}
		input.value = now.concat(f).join(sep);
		return true;
	}
	function button(title, onClick) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'fundus-dr-pick';
		b.title = title;
		b.setAttribute('aria-label', title);
		b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 13h6M13 10l3 3-3 3"/></svg>';
		b.addEventListener('click', (e) => {
			e.preventDefault();   // inside a label: no click on the field
			onClick();
		});
		return b;
	}
	return { can: () => !!(ask || dialogs()), pick, add, button, from: (fn) => { ask = fn; } };
}());
/*
 * THE KEYBOARD AND WHAT LIES OVER THE PAGE (1.3.5.15, Jo, iPad in two columns: a tap into "Filing binder" and the keyboard
 * pushed the properties out of the picture, only their lower third was left at the upper edge. "We had this elsewhere
 * before. One door!")
 *
 * With its keyboard iOS leaves a window of its old height and shows a part of it (visualViewport): the keyboard hides the
 * lower end (below), and to bring the field into sight iOS moves the part shown DOWN the page (offsetTop). Something fixed
 * to the window therefore loses at BOTH ends. Every place had its own sum for that: the questions (1.2.7.10) knew both ends,
 * the properties (1.2.6.55) had copied only the lower one – right on the phone, where the sheet stands at the bottom, and
 * wrong in the middle of an iPad; the sheets ("Collect", filter, settings) had none, their last button lay behind the keyboard.
 *
 *  1. Only this file adds it up. It says --fx-seen-top and --fx-seen-bottom (pixels hidden at either end) and the class
 *     fx-kb on <html>; without a keyboard all three are gone. The style sheets take them as padding of the box that covers
 *     the window, so its shade still covers everything and heights in % count from what is seen.
 *  2. A new dialog or sheet uses these names – never a sum of its own (tools/code_check.js, kind door).
 *  3. Only while a field is typed in: coming back from another app the iPad reports a passing smaller size (1.2.2.8), and
 *     zoomed with two fingers the part shown is smaller by right.
 *  4. The field typed in, with the list open below it, comes into sight inside the dialog – once for each field and each new
 *     size, never against someone who scrolls. The foot that stays in view (.fx-pd-foot) counts as hidden for the field.
 *  5. The viewer and the search bars are pinned by the app itself (viewerPin, barHold in 11-text-pdf.js): they are not over
 *     the page, they are the page. They ask typing() here.
 * Test: tests/ui/seen_dialogs.js (every dialog and sheet with a field, iPad and iPhone).
 */
(function () {
	'use strict';
	const root = document.documentElement;
	const FIELD = (e) => !!e && (e.tagName === 'TEXTAREA' || e.isContentEditable
		|| (e.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(e.type || '')));
	/** The field or editable spot typed in, also inside a frame of our own (MiniMark); null: none. */
	function typing() {
		let a = document.activeElement;
		try {
			if (a && a.tagName === 'IFRAME') {
				a = a.contentDocument ? a.contentDocument.activeElement : null;
			}
		} catch (e) {
			a = null;   // a page of another server
		}
		return FIELD(a) ? a : null;
	}
	const LISTS = '.fx-col-list:not([hidden]), .fx-props-sug:not([hidden])';
	/** Rule 4. */
	function bring() {
		const f = document.activeElement;
		const box = root.classList.contains('fx-kb') && FIELD(f) && f.closest('.fx-pd-panel, .fa-sheet-body, .fundus-ask-panel');
		if (!box) {
			return;
		}
		const b = box.getBoundingClientRect();
		const r = f.getBoundingClientRect();
		const foot = box.querySelector('.fx-pd-foot');
		const list = [...box.querySelectorAll(LISTS)].find((l) => l.getBoundingClientRect().height && l.parentElement.contains(f));
		const low = b.bottom - (foot && !list ? foot.offsetHeight : 0) - 8;
		const need = list ? list.getBoundingClientRect().bottom : r.bottom;
		if (need > low) {
			box.scrollTop += Math.max(0, Math.min(need - low, r.top - b.top - 8));   // the field itself never leaves at the top
		} else if (r.top < b.top + 8) {
			box.scrollTop -= b.top + 8 - r.top;
		}
	}
	let was = '';
	let soon = [];
	function measure() {
		const v = window.visualViewport;
		const f = typing();
		const ok = v && f && v.height > 100 && Math.abs((v.scale || 1) - 1) < 0.01;
		const top = ok ? Math.max(0, Math.round(v.offsetTop)) : 0;
		const low = ok ? Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) : 0;
		const kb = top + low > 80;
		const now = kb ? top + '/' + low : '';
		if (now === was) {
			return;
		}
		was = now;
		root.classList.toggle('fx-kb', kb);
		if (kb) {
			root.style.setProperty('--fx-seen-top', top + 'px');
			root.style.setProperty('--fx-seen-bottom', low + 'px');
			bringSoon();
		} else {
			root.style.removeProperty('--fx-seen-top');
			root.style.removeProperty('--fx-seen-bottom');
		}
	}
	/** The lists open a moment after their field got the focus, some after an answer of the server. */
	function bringSoon() {
		soon.forEach(clearTimeout);
		soon = [0, 120, 400].map((t) => setTimeout(bring, t));
	}
	if (window.visualViewport) {
		window.visualViewport.addEventListener('resize', measure);
		window.visualViewport.addEventListener('scroll', measure);
		window.addEventListener('resize', measure);
		document.addEventListener('focusin', () => {
			measure();
			bringSoon();
		});
		// from one field to the next the focus is nowhere for a moment: looked at afterwards
		document.addEventListener('focusout', () => setTimeout(measure, 60));
	}
	window.FundusSeen = { typing };
}());
/*
 * THE ORDER INSIDE A BINDER, drawn (Jo: "Health → recipient → doctor → years"; "slim, no hundreds of definitions, nothing to look up"). One look for
 * the panel in the app (js/props 03-place.js) and the rules on the settings page (js/binders 00-editor.js); the server: lib/Service/BinderOrder.php.
 *
 *   FundusOrder.path(box, o)   Health › [Recipient Erika Muster] › [Year 2026]. A tap on a level opens what can be done with it, right below
 *       o.tr, o.start (names before it), o.levels [{ k, name, v, is, all, own }], o.change(levels), o.rename(level) for own ones, o.hint (nothing there yet),
 *       o.all (levels to add: [{ id, name }]) – only where no document is at hand to tap in
 *       o.own(name, kind, entries, label) → the new level { k, name }: "A level of your own …" at the end of that list (1.3.6.15); what it is – a name, a word, a
 *       number – is chosen first (1.3.6.39), then only what belongs to that can be entered. o.kind(level, 'name'|'word'): changed later
 *       o.also(level, entry, add, away): its aliases ("+ Alias …", 1.3.6.40, Jo: like "+ and …"), at every level something is entered (1.3.6.43); a level's 'also': entry → aliases
 *       o.names(level, add, away): its names or words, at the level. o.known(level id or '', typed): the known names (06-names.js). Of a level: kind, label
 *       o.keep  an object that lives longer than the drawing: which level stands open – the page is drawn anew whenever a number comes in
 *   FundusOrder.tree(box, r, o)  what sorted() answered: names and numbers, "without …" faint
 * Tests: ui/order.js, ui/order_rules.js
 */
(function () {
	'use strict';
	if (window.FundusOrder) {
		return;
	}
	/* one look on the app's page and on Nextcloud's settings pages; both bring their own colours, these are the common ground */
	const LOOK = `
.fx-ord { --ord-line: var(--fa-card-line, var(--color-border-dark, #cdbf94)); --ord-ink: var(--fa-ink, var(--color-main-text, #222)); --ord-sub: var(--fa-sub-2, var(--color-text-maxcontrast, #6f6c64));
	--ord-field: var(--fa-field, var(--color-background-hover, #f4f0e2)); --ord-card: var(--fa-card, var(--color-main-background, #fff)); color: var(--ord-ink); min-width: 0; }
.fx-ord[hidden] { display: none; }
.fx-ord-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fx-ord-start { font-weight: 600; overflow-wrap: anywhere; }
.fx-ord-sep, .fx-ord-hint { color: var(--ord-sub); }
.fx-ord button.fx-ord-level, #fundus-admin .fx-ord button.fx-ord-level { display: inline-flex; flex-direction: column; align-items: flex-start; justify-content: center; min-height: 40px; max-width: 100%; margin: 0; padding: 3px 11px; box-sizing: border-box;
	border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-field); color: inherit; font: inherit; font-weight: normal; line-height: 1.25; text-align: left; cursor: pointer; }
.fx-ord button.fx-ord-level.fx-ord-on, #fundus-admin .fx-ord button.fx-ord-level.fx-ord-on { background: var(--ord-field); outline: 2px solid var(--fa-gold-dark, #8a6d1c); outline-offset: -1px; }
.fx-ord-what { font-size: 11.5px; color: var(--ord-sub); }
.fx-ord-value { overflow-wrap: anywhere; }
.fx-ord-none { color: var(--ord-sub); font-style: italic; }
.fx-ord-menu { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; padding: 8px; border-radius: 9px; background: var(--ord-field); }
.fx-ord-menu[hidden] { display: none; }
.fx-ord button.fx-ord-act, #fundus-admin .fx-ord button.fx-ord-act { min-height: 36px; margin: 0; padding: 4px 11px; border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-card); color: inherit; font: inherit; font-size: 14px; font-weight: normal; cursor: pointer; }
.fx-ord select { max-width: 100%; width: auto; min-height: 36px; margin: 0; }
.fx-ord-menu .fx-ord-names { flex: 1 1 100%; }
.fx-ord-words { flex: 1 1 100%; min-width: 0; }
.fx-ord-wordlist { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; }
.fx-ord-word { display: inline-flex; align-items: center; max-width: 100%; box-sizing: border-box; padding: 2px 3px 2px 10px; border: 1px solid var(--ord-line); border-radius: 999px; background: var(--ord-card); font-size: 14px; overflow-wrap: anywhere; }
.fx-ord button.fx-ord-wordx, #fundus-admin .fx-ord button.fx-ord-wordx { min-width: 0; min-height: 0; width: 24px; height: 24px; margin: 0; padding: 0; border: 0 !important; background: transparent; color: inherit; font-size: 16px; line-height: 1; cursor: pointer; }
.fx-ord input.fx-ord-field, #fundus-admin .fx-ord input.fx-ord-field { flex: 1 1 140px; min-width: 0; min-height: 36px; margin: 0; box-sizing: border-box; }
.fx-ord-nline { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 5px 6px; margin-top: 4px; padding: 4px 6px; border: 1px solid var(--ord-line); border-radius: 9px; background: var(--ord-card); }
.fx-ord-nline > .fx-ord-word { background: #f3e0ea; border-color: #e3c4d4; color: #74204d; }
.fx-ord button.fx-ord-alias, #fundus-admin .fx-ord button.fx-ord-alias { min-height: 30px; padding: 1px 9px; }
@media (pointer: coarse) { .fx-ord button.fx-ord-alias, #fundus-admin .fx-ord button.fx-ord-alias { min-height: 36px; } }
.fx-ord button.fx-ord-shut, #fundus-admin .fx-ord button.fx-ord-shut { margin-left: auto; width: 30px; height: 30px; font-size: 20px; }
@media (prefers-color-scheme: dark) { .fx-ord-nline > .fx-ord-word { background: #4d2a3d; border-color: #6d4058; color: #f5d3e4; } }
body[data-themes*="dark"] .fx-ord-nline > .fx-ord-word { background: #4d2a3d; border-color: #6d4058; color: #f5d3e4; }
body[data-themes*="light"] .fx-ord-nline > .fx-ord-word { background: #f3e0ea; border-color: #e3c4d4; color: #74204d; }
.fx-ord-new { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.fx-ord-new input.fx-ord-field, #fundus-admin .fx-ord .fx-ord-new input.fx-ord-field { flex: none; width: 100%; }
.fx-ord-btns { display: flex; justify-content: flex-end; gap: 8px; }
.fx-ord button.fx-ord-yes, #fundus-admin .fx-ord button.fx-ord-yes { font-weight: 600; }
.fx-ord-empty { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 6px; }
.fx-ord button.fx-ord-act[hidden], #fundus-admin .fx-ord button.fx-ord-act[hidden] { display: none; }
.fx-ord-kinds { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fx-ord button.fx-ord-kind, #fundus-admin .fx-ord button.fx-ord-kind { min-height: 36px; margin: 0; padding: 4px 13px; border: 1px solid var(--ord-line) !important; border-radius: 9px; background: var(--ord-card); color: inherit; font: inherit; font-size: 14px; font-weight: normal; cursor: pointer; }
.fx-ord button.fx-ord-kind[aria-pressed=true], #fundus-admin .fx-ord button.fx-ord-kind[aria-pressed=true] { background: #7d671f; border-color: #7d671f !important; color: #fff; }
.fx-names { width: 100%; min-width: 0; margin-top: 6px; --ord-line: var(--fa-card-line, var(--color-border-dark, #cdbf94)); --ord-card: var(--fa-card, var(--color-main-background, #fff)); }
.fx-names input.fx-ord-field, #fundus-admin .fx-names input.fx-ord-field { width: 100%; min-height: 36px; margin: 0; box-sizing: border-box; }
.fx-names-list { margin-top: 4px; }
.fx-names-said { margin-top: 5px; font-size: 14px; } .fx-names-said[hidden] { display: none; }
.fx-names button.fx-names-row, #fundus-admin .fx-names button.fx-names-row { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 36px; margin: 0; padding: 6px 9px; box-sizing: border-box; border: 0 !important;
	border-bottom: 1px solid var(--ord-line) !important; border-radius: 0; background: transparent; color: inherit; font: inherit; font-weight: normal; line-height: 1.35; text-align: left; overflow-wrap: anywhere; white-space: normal; cursor: pointer; }
.fx-names button.fx-names-row.fx-on, #fundus-admin .fx-names button.fx-names-row.fx-on { background: #efe6c8; color: #4c3f10; }
.fx-names-line { display: flex; align-items: center; border-bottom: 1px solid var(--ord-line); }
.fx-names .fx-names-line button.fx-names-row, #fundus-admin .fx-names .fx-names-line button.fx-names-row { flex: 1 1 0; min-width: 0; align-items: center; border-bottom: 0 !important; }
.fx-names-line > .fx-ord-alias { flex: none; margin-left: 6px !important; }
.fx-names .fx-on .fx-ord-n { color: inherit; }
.fx-names .fx-ord-n { flex: none; white-space: nowrap; }
.fx-ord-words:has(> .fx-ord-nline > .fx-names) > .fx-names { display: none; }   /* an alias is being chosen: one list at a time */
@media (hover: hover) { .fx-names button.fx-names-row:not(.fx-on):hover, #fundus-admin .fx-names button.fx-names-row:not(.fx-on):hover { background: var(--fa-field, var(--color-background-hover, #f4f0e2)); } }
@media (pointer: coarse) { .fx-names button.fx-names-row, #fundus-admin .fx-names button.fx-names-row { min-height: 44px; } }
.fx-ord-err { color: #b3261e; } .fx-ord-err:empty { display: none; }
.fx-ord-tree { list-style: none; margin: 0; padding: 0; }
.fx-ord-tree li { display: flex; gap: 10px; justify-content: space-between; padding: 2px 4px; }
.fx-ord-tree .fx-ord-name { overflow-wrap: anywhere; min-width: 0; }
.fx-ord-tree .fx-ord-here > .fx-ord-name { font-weight: 600; }
.fx-ord-n, .fx-ord-more { color: var(--fa-sub-2, var(--color-text-maxcontrast, #6f6c64)); font-variant-numeric: tabular-nums; }
.fx-ord-more { font-size: 13px; padding: 2px 4px; }
`;
	let dressed = false;
	const dress = () => {
		if (!dressed) {
			const st = document.createElement('style');
			st.textContent = LOOK;
			const nonce = document.querySelector('script[nonce]');
			if (nonce && nonce.nonce) {
				st.nonce = nonce.nonce;
			}
			document.head.appendChild(st);
			dressed = true;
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
	const btn = (cls, text, run) => {
		const b = el('button', cls, text);
		b.type = 'button';
		b.addEventListener('click', run);
		return b;
	};

	/**
	 * Asked before a name, an alias or a word is taken away (1.3.6.42, Jo): they belong to the level, not to the binder one is in, so it goes in all of
	 * them. Adding is not asked for. of: whose alias it is. In the administrator's template a name is part of that template alone: not asked.
	 */
	const left = async (tr, known, n, of, also, run) => {
		if (known) {
			const a = await window.FundusAsk({
				tr, title: of ? tr('Remove the alias “{name}”?', { name: n }) : tr('Remove “{name}”?', { name: n }),
				text: of ? tr('Documents with “{name}” then no longer lie with “{of}”. This holds in all your filing binders.', { name: n, of })
					: (also.length ? tr('It is removed with its aliases ({names}) in all your filing binders, not only in this one.', { names: also.join(' · ') })
						: tr('It is removed in all your filing binders, not only in this one.')),
				after: tr('Your files stay untouched.'), ok: tr('Remove'), cancel: tr('Cancel'), danger: true,
			});
			if (!a.ok) {
				return;
			}
		}
		run();
	};
	/** The same entry, though the server may write it in another order ("Erika Sample", "Sample, Erika"). */
	const alike = (a, b) => [a, b].map((x) => x.toLowerCase().split(/[^\p{L}\p{N}:]+/u).filter(Boolean).sort().join(' ')).reduce((x, y) => x === y);
	/**
	 * The aliases behind a name, each with its ×, and "+ Alias …" – THE ONE DOOR for all places that show an entry of a level: its own list and, since
	 * 1.3.6.57, the lines of the rules (Jo: "Apple" alias "Apple Store" right at the sender). q: tr; l: { k, kind } the level; n: the name; also: its aliases;
	 * fixed: one of them that cannot be taken away here; caught, known: as FundusNames(); keep: what stands open; edit: may be changed; add(a), away(a);
	 * again(): draws the line anew and gives it back; fresh(): the name was entered only for an alias, and none was chosen
	 */
	const aliases = (box, q) => {
		const { tr, l, n, also, keep } = q;
		const me = l.k + '|' + n;
		also.forEach((a) => {
			const c = el('span', 'fx-ord-word', a);
			box.append(el('span', 'fx-ord-sep', tr('alias')), c);
			if (q.edit && a !== q.fixed) {
				const x = btn('fx-ord-wordx', '×', () => left(tr, q.known, a, n, [], () => q.away(a)));
				x.setAttribute('aria-label', tr('Remove “{name}”', { name: a }));
				c.appendChild(x);
			}
		});
		if (!q.edit) {
			return;
		}
		if (keep.alias && alike(keep.alias, me)) {
			const x = btn('fx-ord-wordx fx-ord-shut', '×', () => shut());
			const shut = () => {
				const fresh = keep.fresh && alike(keep.fresh, me) && !also.length;
				keep.alias = keep.fresh = null;
				if (fresh) {
					q.fresh();
				} else {
					q.again();
				}
			};
			x.setAttribute('aria-label', tr('Cancel'));
			box.append(el('span', 'fx-ord-sep', tr('alias')), x, window.FundusNames({ tr, level: l.k, kind: l.kind, like: n, have: [n].concat(also), caught: q.caught, keep: keep.names.alias = keep.names.alias || {}, known: q.known, close: shut,
				pick: (a) => {
					keep.alias = keep.fresh = null;
					q.add(a);
				} }));
			return;
		}
		box.appendChild(btn('fx-ord-act fx-ord-alias', '+ ' + tr('Alias …'), () => {
			keep.alias = me;
			keep.fresh = null;
			keep.names = keep.names || {};
			keep.names.alias = {};
			const now = q.again();
			if (now && !window.matchMedia('(pointer: coarse)').matches) {
				now.querySelector('.fx-names input').focus({ preventScroll: true });
			}
		}));
	};

	function path(box, o) {
		const tr = o.tr;
		dress();
		box.classList.add('fx-ord');
		box.textContent = '';
		const line = el('div', 'fx-ord-line');
		(o.start || []).forEach((n) => line.append(el('span', 'fx-ord-start', n), el('span', 'fx-ord-sep', '›')));
		const menu = el('div', 'fx-ord-menu');
		menu.hidden = true;
		const levels = o.levels;
		const keep = o.keep || {};
		let sel = -1;
		const set = (l) => o.change(l);
		const words = (v) => String(v || '').split(/[;,\n]+/).map((x) => x.trim()).filter(Boolean);
		const key = (l) => l.k || l.name;
		const open = (i, b) => {
			sel = sel === i ? -1 : i;
			keep.at = sel < 0 ? undefined : key(levels[i]);
			line.querySelectorAll('.fx-ord-level').forEach((x) => {
				x.classList.toggle('fx-ord-on', x === b && sel >= 0);
				x.setAttribute('aria-expanded', x === b && sel >= 0 ? 'true' : 'false');
			});
			menu.textContent = '';
			menu.hidden = sel < 0;
			box.querySelectorAll('.fx-ord-empty button').forEach((x) => { x.hidden = sel >= 0 && key(levels[sel]) === x.dataset.k; });   // it stands open already
			if (sel < 0) {
				return;
			}
			const l = levels[i];
			const swap = (j) => {
				const n = levels.slice();
				[n[i], n[j]] = [n[j], n[i]];
				set(n);
			};
			if ((l.all || []).length) {   // a paper that does not say it itself (a scan): one of the names there are
				const s = el('select', 'fx-pd-select fx-ord-names');
				s.setAttribute('aria-label', l.name);
				[['', tr('{name}: as Fundus reads it', { name: l.name })]].concat(l.all.map((x) => [x, x])).forEach(([v, t]) => {
					const op = el('option', '', t);
					op.value = v;
					s.appendChild(op);
				});
				s.value = l.pick ? l.v : '';
				s.addEventListener('change', () => set(levels.map((x, j) => (j === i ? Object.assign({}, x, s.value ? { v: s.value, pick: true } : { v: '', pick: false }) : x))));
				menu.appendChild(s);
			}
			if (l.names && o.names) {
				menu.appendChild(namesOf(l));
			} else if (l.label) {
				menu.appendChild(el('div', 'fx-ord-words fx-ord-what', tr('The number behind “{name}”', { name: l.label })));
			}
			if (i > 0) {
				menu.appendChild(btn('fx-ord-act', '← ' + tr('further up'), () => swap(i - 1)));
			}
			if (i < levels.length - 1) {
				menu.appendChild(btn('fx-ord-act', tr('further down') + ' →', () => swap(i + 1)));
			}
			if (o.rename && String(l.k).startsWith('p:')) {
				menu.appendChild(btn('fx-ord-act', tr('Rename …'), () => o.rename(l)));
			}
			menu.appendChild(btn('fx-ord-act', tr('Remove'), () => {
				keep.at = undefined;
				set(levels.filter((x, j) => j !== i));
			}));
		};
		const leave = (n, of, also, run) => left(tr, o.known, n, of, also, run);
		/** All entries of a level with their aliases: what they hold is not offered again. */
		const caught = (l) => Object.fromEntries((l.names || []).map((n) => [n, (l.also || {})[n] || []]));
		/** What is entered at a level, a line each with its aliases: seen, taken away, added. */
		const namesOf = (l) => {
			const w = el('div', 'fx-ord-words');
			const name = l.kind === 'name';
			const kindOf = l.k === 'kind' && !!o.also;   // the kind of document: Fundus knows most of them, their tabs are offered like names
			const byItself = (name || kindOf) && !String(l.k).startsWith('p:');   // Fundus reads it without any help
			if (o.kind && !byItself && String(l.k).startsWith('p:')) {
				w.appendChild(kinds(['name', 'word'], l.kind, (k) => k !== l.kind && o.kind(l, k)));
			}
			w.appendChild(el('div', 'fx-ord-what', byItself ? (kindOf ? tr('Fundus recognises most kinds of document by itself. A word entered here counts wherever it stands in the text.') : l.k === 'person' ? tr('Fundus reads the recipient from the address by itself. Names entered here also count in the file name or title and as the patient in letters to a practice.')
				: tr('Fundus reads this name from the document by itself. Names entered here also count in the file name or title.'))
				: (name ? tr('Each of these gets a tab of its own. A name counts when it sent the document or got it, not when the text only mentions it.')
					: (l.kind === 'number' ? (l.label ? tr('The number behind “{name}”', { name: l.label }) + '. ' : '') + tr('Every number gets a tab by itself. Enter one here to put others with it as aliases, or a name of your own for several numbers.')
						: tr('Each of these gets a tab of its own')))));
			keep.names = keep.names || {};
			if (l.names.length && o.known) {
				w.appendChild(el('div', 'fx-ord-what', tr('What is entered here holds with its aliases in all your filing binders: entered once, taken away everywhere.')));
			}
			if (l.names.length && o.also) {
				w.appendChild(el('div', 'fx-ord-what', name ? tr('The name is what the tab is called. Documents with one of its aliases lie there, too.')
					: tr('What stands first in a line is what the tab is called. Documents with one of its aliases lie there, too.')));
			}
			if (!l.names.length && o.also && o.known && l.kind !== 'word' || !l.names.length && kindOf) {
				w.appendChild(el('div', 'fx-ord-what', tr('Two spellings of the same? “+ Alias …” at a line puts them into one tab.')));
			}
			if (l.kind === 'word' && !o.also) {   // the administrator's template: words alone
				const list = el('div', 'fx-ord-wordlist');
				chips(list, l.names, (n) => leave(n, '', [], () => o.names(l, [], [n])));
				w.appendChild(list);
				list.appendChild(wordField((v) => o.names(l, v, [])));
				return w;
			}
			l.names.forEach((n) => w.appendChild(nameLine(l, n)));
			if (l.kind === 'word' && !(kindOf && o.known)) {
				const list = el('div', 'fx-ord-wordlist');
				list.appendChild(wordField((v) => o.names(l, v, [])));
				w.appendChild(list);
			} else {
				w.appendChild(window.FundusNames({ tr, level: l.k, kind: l.kind, have: l.names, caught: caught(l), keep: keep.names[l.k] = keep.names[l.k] || {}, known: o.known, pick: (n) => o.names(l, [n], []),
					alias: o.also ? (n) => {   // entered for its alias: taken back when none is chosen
						keep.alias = keep.fresh = l.k + '|' + n;
						keep.names.alias = {};
						keep.typing = true;
						o.names(l, [n], []);
					} : null }));
			}
			return w;
		};
		/** An entry with its aliases in a line, as the lines of the rules: "Sample, Erika alias Sample, Erika Maria [+ Alias …]". */
		const nameLine = (l, n) => {
			const also = (l.also || {})[n] || [];
			const box = el('div', 'fx-ord-nline');
			chips(box, [n], () => leave(n, '', also, () => o.names(l, [], [n])));
			if (o.also || also.length) {
				aliases(box, { tr, l, n, also, caught: caught(l), known: o.known, keep, edit: !!o.also, add: (a) => o.also(l, n, [a], []), away: (a) => o.also(l, n, [], [a]),
					fresh: () => o.names(l, [], [n]),
					again: () => {
						const now = nameLine(l, n);
						box.replaceWith(now);
						return now;
					} });
			}
			return box;
		};
		/** Entered already: each with a × */
		const chips = (list, all, away) => all.forEach((n) => {
			const c = el('span', 'fx-ord-word', n);
			const x = btn('fx-ord-wordx', '×', () => away(n));
			x.setAttribute('aria-label', tr('Remove “{name}”', { name: n }));
			c.appendChild(x);
			list.appendChild(c);
		});
		/** quiet: left with something typed, nothing happens yet (the form takes it along when it is sent: drawn anew now, the tap on "Add" would be lost) */
		const wordField = (run, quiet) => {
			const inp = field(tr('add a word …'));
			const take = () => {
				const v = words(inp.value);
				inp.value = '';
				if (v.length) {
					run(v);
				}
			};
			inp.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					take();
				}
			});
			if (!quiet) {
				inp.addEventListener('change', take);
			}
			return inp;
		};
		/** What a level is – KINDS in lib/Service/Slots.php. */
		const kinds = (which, now, run) => {
			const r = el('div', 'fx-ord-kinds');
			r.setAttribute('role', 'group');
			r.setAttribute('aria-label', tr('This is'));
			r.appendChild(el('span', 'fx-ord-what', tr('This is')));
			which.forEach((k) => {
				const b = btn('fx-ord-kind', { name: tr('a name'), word: tr('a word'), number: tr('a number') }[k], () => run(k));
				b.setAttribute('aria-pressed', String(k === now));
				r.appendChild(b);
			});
			return r;
		};
		const field = (hint) => {
			const i = el('input', 'fx-pd-input fx-ord-field');
			i.type = 'text';
			i.autocomplete = 'off';
			i.placeholder = hint;
			i.setAttribute('aria-label', hint);
			return i;
		};
		/** "A level of your own …": its name, what it is, and then only what belongs to that. What is entered so far lives in keep.form. */
		const ownForm = () => {
			keep.at = '+';
			sel = -1;
			line.querySelectorAll('.fx-ord-level').forEach((x) => {
				x.classList.remove('fx-ord-on');
				x.setAttribute('aria-expanded', 'false');
			});
			const d = keep.form = keep.form || { name: '', kind: '', list: [], label: '', names: {} };
			menu.textContent = '';
			menu.hidden = false;
			const f = el('form', 'fx-ord-new');
			const name = field(tr('Name, e.g. property management'));
			name.maxLength = 40;
			name.value = d.name;
			name.addEventListener('input', () => { d.name = name.value; });
			const again = () => {
				const typing = document.activeElement === name;
				ownForm();
				if (typing) {
					menu.querySelector('input').focus({ preventScroll: true });
				}
			};
			const err = el('div', 'fx-ord-err', d.err || '');
			err.setAttribute('aria-live', 'polite');
			const shut = () => {
				keep.at = keep.form = undefined;
			};
			const no = btn('fx-ord-act', tr('Cancel'), () => {
				shut();
				menu.hidden = true;
				menu.textContent = '';
			});
			const yes = el('button', 'fx-ord-act fx-ord-yes', tr('Add'));
			yes.type = 'submit';
			const row = el('div', 'fx-ord-btns');
			row.append(no, yes);
			f.append(name, kinds(['name', 'word', 'number'], d.kind, (k) => {
				d.kind = k;
				d.list = [];
				d.err = '';
				again();
			}));
			const list = el('div', 'fx-ord-wordlist');
			const put = (v) => {
				d.list = [...new Set(d.list.concat(v))];
				again();
				const i = menu.querySelector('.fx-ord-wordlist input');
				if (i) {
					i.focus({ preventScroll: true });
				}
			};
			chips(list, d.list, (n) => {
				d.list = d.list.filter((x) => x !== n);
				again();
			});
			if (d.kind === 'name') {
				f.append(el('div', 'fx-ord-what', tr('Each of these gets a tab of its own. A name counts when it sent the document or got it, not when the text only mentions it.')), list,
					window.FundusNames({ tr, level: '', have: d.list, caught: caught({ names: d.list }), keep: d.names, known: o.known, pick: (n) => put([n]) }));
			} else if (d.kind === 'word') {
				list.appendChild(wordField(put, true));
				f.append(el('div', 'fx-ord-what', tr('Each word gets a tab. You can also leave this empty and tap the words in your documents when you file.')), list);
			} else if (d.kind === 'number') {
				const lab = field(tr('What stands before the number, e.g. customer number'));
				lab.maxLength = 60;
				lab.value = d.label;
				lab.addEventListener('input', () => { d.label = lab.value; });
				f.append(el('div', 'fx-ord-what', tr('Fundus reads the number behind these words, and each number gets a tab.')), lab);
			}
			f.append(err, row);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				if (!d.name.trim()) {
					name.focus();
					return;
				}
				if (!d.kind) {
					err.textContent = tr('Please choose what it is.');
					return;
				}
				if (d.kind === 'word' && list.querySelector('input').value.trim()) {   // typed, not yet taken
					d.list = [...new Set(d.list.concat(words(list.querySelector('input').value)))];
				}
				yes.disabled = true;
				try {
					const l = await o.own(d.name.trim(), d.kind, d.kind === 'number' ? [] : d.list, d.kind === 'number' ? d.label.trim() : '');
					shut();
					menu.querySelectorAll('input').forEach((x) => { x.value = ''; });   // nothing typed is left: the page may be drawn anew
					if (levels.some((x) => key(x) === l.k)) {
						set(levels);
					} else {
						set(levels.concat([l]));
					}
				} catch (x) {
					yes.disabled = false;
					err.textContent = x.message;
				}
			});
			menu.appendChild(f);
			return name;
		};
		levels.forEach((l, i) => {
			if (i) {
				line.appendChild(el('span', 'fx-ord-sep', '›'));
			}
			const b = btn('fx-ord-level', undefined, () => open(i, b));
			b.setAttribute('aria-expanded', 'false');
			b.dataset.k = l.k || l.name;
			const v = l.v || l.is;
			b.append(el('span', v || l.is === '' ? 'fx-ord-what' : '', l.name));
			if (v) {
				b.append(el('span', 'fx-ord-value', v));
			} else if (l.is === '' && l.k !== 'folder') {
				b.append(el('span', 'fx-ord-value fx-ord-none', tr('not found')));
			}
			line.appendChild(b);
		});
		if (!levels.length && o.hint) {
			line.appendChild(el('span', 'fx-ord-hint', o.hint));
		}
		if (o.all && levels.length < 6) {
			const s = el('select', 'fx-ord-add');
			const have = levels.map((l) => l.k);
			s.setAttribute('aria-label', tr('Add a level'));
			[['', '+ ' + tr('Level')]].concat(o.all.filter((x) => x.id === 'folder' || !have.includes(x.id)).map((x) => [x.id, x.name])).forEach(([v, t]) => {
				const op = el('option', '', t);
				op.value = v;
				s.appendChild(op);
			});
			if (o.own) {
				const op = el('option', '', tr('A level of your own …'));
				op.value = '+';
				s.appendChild(op);
			}
			s.addEventListener('change', () => {
				if (s.value === '+') {
					s.value = '';
					ownForm().focus();
				} else if (s.value) {
					set(levels.concat([{ k: s.value, name: o.all.find((x) => x.id === s.value).name }]));
				}
			});
			if (levels.length) {
				line.appendChild(el('span', 'fx-ord-sep', '›'));
			}
			line.appendChild(s);
		}
		box.append(line);
		// levels only an entry makes, and there is none: said, else one looks for tabs that never come
		const empty = o.names ? levels.map((l, i) => [l, i]).filter(([l]) => l.names && l.kind !== 'number' && !l.names.length && String(l.k).startsWith('p:')) : [];
		empty.forEach(([l, i]) => {
			const p = el('div', 'fx-ord-empty', (l.kind === 'name' ? tr('“{name}” has no names yet and does nothing.', { name: l.name }) : tr('“{name}” has no words yet and does nothing.', { name: l.name })) + ' ');
			const add = btn('fx-ord-act', l.kind === 'name' ? tr('Add names …') : tr('Add words …'), () => {
				const b = line.querySelectorAll('.fx-ord-level')[i];
				if (sel !== i) {
					open(i, b);
				}
				const f = menu.querySelector('input.fx-ord-field');
				if (f) {
					f.focus({ preventScroll: true });
					menu.scrollIntoView({ block: 'nearest' });
				}
			});
			add.dataset.k = key(l);
			p.appendChild(add);
			box.append(p);
		});
		box.append(menu);
		const typing = keep.typing;
		keep.typing = false;
		if (typing) {   // after "+ Alias …" at a name of the list: its field stands at the top now
			setTimeout(() => {
				const f = menu.querySelector('.fx-ord-nline .fx-names input');
				if (f && f.isConnected) {
					if (!window.matchMedia('(pointer: coarse)').matches) {
						f.focus({ preventScroll: true });
					}
					f.closest('.fx-ord-nline').scrollIntoView({ block: 'nearest' });
				}
			}, 0);
		}
		if (keep.at === '+' && o.own) {
			ownForm();
		} else if (keep.at !== undefined) {
			const i = levels.findIndex((l) => key(l) === keep.at);
			if (i >= 0) {
				open(i, line.querySelectorAll('.fx-ord-level')[i]);
			}
		}
	}

	function tree(box, r, o) {
		const tr = o.tr;
		dress();
		box.textContent = '';
		const rows = r.rows || [];
		if (!rows.length) {
			return;
		}
		const num = (n) => Number(n).toLocaleString();
		const list = el('ul', 'fx-ord-tree');
		const max = o.max || 10;
		// the way of this document stays in view, whatever is cut
		let at = Math.max(0, rows.findIndex((x) => x.here) - 2);
		if (at + max > rows.length || rows.length <= max) {
			at = Math.max(0, rows.length - max);
		}
		const more = r.more + rows.length - Math.min(rows.length, max);
		if (at > 0) {
			while (at > 0 && rows[at].depth > 1) {
				at--;
			}
		}
		rows.slice(at, at + max).forEach((x) => {
			const li = el('li', (x.none ? 'fx-ord-none' : '') + (x.here ? ' fx-ord-here' : ''));
			li.style.paddingLeft = (x.depth - 1) * 16 + 'px';
			li.append(el('span', 'fx-ord-name', x.name), el('span', 'fx-ord-n', num(x.n)));
			list.appendChild(li);
		});
		box.appendChild(list);
		if (more > 0) {
			box.appendChild(el('div', 'fx-ord-more', tr('… and {n} more tabs', { n: num(more) })));
		}
	}

	window.FundusOrder = { path, tree, dress, el, aliases, alike };
})();
/*
 * A NAME IS ENTERED HERE AND NOWHERE ELSE (Jo: "a name must be enterable at a level that consumes a name … and nowhere else"; "I see no way here to choose
 * names that are known already"). Used by the lines of the rules (js/binders 01-lines.js), at a level and for a new level (05-order.js). The server's list
 * and its rules: BinderLines::namesFor(); the kinds of levels: Slots, KINDS.
 *
 *   FundusNames(o) → the element
 *     o.tr
 *     o.level     whose names: a level's id, '' for one just being made
 *     o.kind      'word' or 'number': an entry of such a level (1.3.6.43); else a name
 *     o.known(level, typed, whole) → Promise({ names: [{ v, n, also }], more, pending, old }); none: nobody's papers are known (the administrator's template), only typing
 *     o.pick(name)   chosen or entered anew
 *     o.alias(name)  "+ Alias …" at every row (1.3.6.55): the name is entered and its alias asked for in one go; none: no such button
 *     o.have         names not to be offered again
 *     o.caught    { entry: [aliases] } – all there is at the level. What one of them holds is not offered any more (1.3.6.45, Jo), be it as the same name,
 *                 as an alias or by a star; typed all the same, the entry it belongs to is named. Not for the lines of the rules: there entries are chosen
 *     o.like         an alias for this name is looked for: those that only have more given names stand first
 *     o.keep         an object that lives longer than the drawing: what is typed
 *     o.close()      Esc; none: Esc only empties the field
 *     o.free         a remark for what else may be typed ("@address")
 *   FundusNames.said(text, tip, name, also, tr)  "… and aliases" in an element's text, the aliases in the tip
 *   FundusNames.forget()  something was entered or taken away: the lists are shown as they are and asked for again meanwhile
 *
 * RULES
 *  1. The list stands there before anything is typed, the most frequent first, each with how many documents it has.
 *  2. Any part of the name, in any order: "Sample, Max", "Max Sample" and "max sam" find the same. A comma belongs to the name and divides nothing.
 *  3. ENTER TAKES WHAT WAS TYPED, never another name (1.3.6.41, Jo: he typed a name, and each time a longer one that begins alike was put in its place).
 *     What is typed stands first and is marked: 'Enter "…" anew', or the known name when it is that very one, in either order. Any other name is taken by a
 *     tap or with the arrows only. With a "*" (Names, rule 7) the number of all it means stands beside it. A name that is there already is said to be.
 *  4. Leaving the field does nothing: what is typed stays, the list stays. A finger on a phone goes from the field to the list.
 *     One entered with aliases says so, "… and aliases" (1.3.6.42, Jo): which ones stands in the tip, and typing one of them finds the name.
 *  5. Typing never waits for the server (1.3.6.40, Jo: "much, much too long"): a level's names are fetched once for the page and looked through here. Only
 *     when there are more than were sent it is asked, too, and what it says comes in behind. A list that is old is shown and fetched anew meanwhile.
 */
(function () {
	'use strict';
	if (window.FundusNames) {
		return;
	}
	const { el } = window.FundusOrder;
	const parts = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	/** A name as it is compared: its words, whatever stands between them and in whatever order. */
	const same = (s) => parts(s).sort().join(' ');
	/** Does this entry – a star in it or not – hold the name? As Names::fits() on the server, whose list has the last word; here so that it shows at once. */
	const holds = (entry, name) => {
		if (!entry.includes('*')) {
			return same(entry) === same(name);
		}
		const flat = (s) => parts(s).join(' ');
		const p = entry.split(',');
		const ways = p.length === 2 ? [entry, p[1].trim() + ' ' + p[0].trim()] : [entry, entry.trim().replace(/^(.*\*) ([^ *]+)$/, '$2, $1')];   // "Sample, Erika*" is "Erika* Sample", too
		const re = ways.map((w) => w.split('*').map((x) => flat(x).replace(/[^\p{L}\p{N} ]/gu, '')).join('[\\p{L}\\p{N} ]*').replace(/\]\*(?=[\p{L}\p{N}])/gu, ']* '));
		return re.some((r) => new RegExp('^' + r + '$', 'u').test(flat(name)));
	};
	const SHOWN = 8;
	/** level => { a: the answer, asking } (rule 5) */
	const lists = new Map();
	/** A level changed from a word to a name has other ones to offer. */
	const idOf = (o) => o.level + (o.kind === 'word' || o.kind === 'number' ? '|' + o.kind : '');
	const fetchAll = (o, whole) => {
		const l = lists.get(idOf(o)) || {};
		lists.set(idOf(o), l);
		if (!l.asking) {
			l.asking = o.known(o.level, '', !!whole).then((a) => {
				if (a.pending && l.a && (o.kind === 'word' || o.kind === 'number')) {   // being counted anew (something was just entered): the values known before stay on offer
					a.names = a.names.concat(l.a.names.filter((x) => !a.names.some((y) => y.v === x.v)));
				}
				l.a = a;
			}).finally(() => { l.asking = null; });
		}
		return l.asking;
	};

	window.FundusNames = function (o) {
		const tr = o.tr;
		const keep = o.keep || {};
		const have = (o.have || []).map(same);
		const caught = Object.entries(o.caught || {});
		/** Which entry of the level holds this name already? */
		const owner = (v) => (caught.find(([n, also]) => [n].concat(also).some((x) => holds(x, v))) || [null])[0];
		const like = o.like ? o.like.toLowerCase() : '';
		window.FundusOrder.dress();
		const box = el('div', 'fx-names');
		const inp = el('input', 'fx-pd-input fx-ord-field');
		inp.type = 'text';
		inp.spellcheck = false;
		const sort = o.kind === 'word' || o.kind === 'number' ? o.kind : 'name';
		inp.autocapitalize = sort === 'name' ? 'words' : 'off';
		inp.autocomplete = 'off';
		inp.placeholder = sort === 'word' ? tr('Search or enter a word') : sort === 'number' ? tr('Search or enter a number') : o.known ? tr('Search or enter a name') : tr('Enter a name');
		inp.value = keep.q || '';
		inp.setAttribute('aria-label', inp.placeholder);
		inp.setAttribute('role', 'combobox');
		inp.setAttribute('aria-expanded', 'true');
		const list = el('div', 'fx-names-list');
		list.setAttribute('role', 'listbox');
		const said = el('div', 'fx-names-said');
		said.setAttribute('aria-live', 'polite');
		const note = el('div', 'fx-ord-what');
		note.setAttribute('aria-live', 'polite');
		let rows = [];
		let mark = 0;
		let gone = null;   // the name gone to with the arrows: it stays marked when the list is drawn anew
		let timer = 0;
		const take = (v, run) => {
			clearTimeout(timer);
			keep.q = inp.value = '';
			inp.blur();   // nothing typed is left: the page may be drawn anew
			(run || o.pick)(v);
		};
		const lit = () => rows.forEach((r, i) => {
			r.b.classList.toggle('fx-on', i === mark);
			r.b.setAttribute('aria-selected', String(i === mark));
		});
		const allOf = (x) => x.w || (x.w = [x.v].concat(x.also || []).map(parts));
		const found = (names, q) => names.filter((x) => allOf(x).some((w) => q.every((y) => w.some((z) => z.startsWith(y)))) && !have.includes(same(x.v)) && !(caught.length && owner(x.v)));
		const show = () => {
			const q = inp.value.trim();
			const l = lists.get(idOf(o)) || {};
			const a = l.a || {};
			let hits = found(a.names || [], parts(q));
			if (keep.for === q && keep.of) {   // what the server found beyond the names sent
				hits = hits.concat(found(keep.of.names, []).filter((x) => !hits.some((y) => y.v === x.v)));
			}
			if (like) {
				const near = (x) => (x.v.toLowerCase().startsWith(like) ? 0 : 1);
				hits = hits.map((x, i) => [x, i]).sort((x, y) => near(x[0]) - near(y[0]) || x[1] - y[1]).map((x) => x[0]);
			}
			const star = sort === 'name' && q.includes('*');
			const there = q && !star ? (o.have || []).find((x) => same(x) === same(q)) : null;
			const of = q && !star && !there ? owner(q) : null;
			const exact = star ? null : hits.find((x) => same(x.v) === same(q));
			const more = Math.max(0, hits.length - SHOWN) + (q ? 0 : a.more || 0);
			hits = exact ? [exact].concat(hits.filter((x) => x !== exact)) : hits;
			rows = hits.slice(0, SHOWN).map((x) => ({ v: x.v, n: x.n, also: x.also }));
			if (star) {
				rows.unshift({ v: q, star: true, n: hits.reduce((n, x) => n + x.n, 0) });
			} else if (q && !exact && !there && !(of && !o.like)) {   // as an alias a name may still be brought over from another entry
				rows.unshift({ v: q, anew: true });
			}
			const at = gone === null ? -1 : rows.findIndex((r) => r.v === gone);
			mark = at >= 0 ? at : q && !there && !(of && !o.like) ? 0 : -1;   // rule 3
			said.textContent = there ? (sort === 'name' ? tr('“{name}” is entered already; the order of given and family name does not matter.', { name: there }) : tr('“{name}” is entered already.', { name: there })) : of ? tr('“{name}” belongs to “{of}” already.', { name: q, of }) : '';
			said.hidden = !there && !of;
			list.textContent = '';
			rows.forEach((r) => {
				r.b = el('button', 'fx-names-row');
				r.b.type = 'button';
				r.b.setAttribute('role', 'option');
				r.b.append(el('span', '', r.star ? tr('All names like “{name}”', { name: r.v }) : r.anew ? (o.known ? tr('Enter “{name}” anew', { name: r.v }) : tr('Take “{name}”', { name: r.v })) : r.v));
				window.FundusNames.said(r.b.firstChild, r.b, r.v, r.also, tr);
				if (r.n) {
					r.b.append(el('span', 'fx-ord-n', Number(r.n).toLocaleString()));
				}
				r.b.addEventListener('click', () => take(r.v));
				if (!o.alias || r.star) {
					list.appendChild(r.b);
					return;
				}
				const line = el('div', 'fx-names-line');
				const plus = el('button', 'fx-ord-act fx-ord-alias', '+ ' + tr('Alias …'));
				plus.type = 'button';
				plus.setAttribute('aria-label', tr('Alias for “{name}”', { name: r.v }));
				plus.addEventListener('click', () => take(r.v, o.alias));
				line.append(r.b, plus);
				list.appendChild(line);
			});
			lit();
			note.textContent = o.known && !l.a && !l.failed ? tr('Loading …') : [l.failed || '', a.pending ? (sort === 'name' ? tr('Fundus is still working out senders and recipients: names may be missing here.') : tr('The filing is still being worked out: some may be missing here.')) : '',
				more > 0 ? tr('{n} more – type to find them', { n: Number(more).toLocaleString() }) : '', o.known && !q && !rows.length && !l.failed && sort === 'name' ? tr('No names known yet.') : '', o.free || ''].filter(Boolean).join(' ');
			note.hidden = !note.textContent;
		};
		/** The level's names, once for the page; then, when they are old, once more behind the reader's back. */
		const load = async () => {
			if (!o.known) {
				return;
			}
			const l = lists.get(idOf(o)) || {};
			if (!l.a) {
				await fetchAll(o).catch((e) => { (lists.get(idOf(o)) || {}).failed = e.message || tr('This did not work.'); });
			}
			const now = lists.get(idOf(o)) || {};
			if (box.isConnected) {
				show();
			}
			if (now.a && (now.a.old || now.again)) {
				const whole = now.a.old;
				now.a.old = now.again = false;
				await fetchAll(o, whole).catch(() => {});
				if (box.isConnected) {
					show();
				}
			}
		};
		/** Only when the level has more names than were sent. */
		const ask = async () => {
			const q = inp.value.trim();
			const a = (lists.get(idOf(o)) || {}).a;
			if (!o.known || !a || !a.more || q.length < 2 || keep.for === q) {
				return;
			}
			const more = await o.known(o.level, q, false).catch(() => null);
			if (more && inp.value.trim() === q) {
				keep.for = q;
				keep.of = more;
				if (box.isConnected) {
					show();
				}
			}
		};
		inp.addEventListener('input', () => {
			keep.q = inp.value;
			gone = null;
			show();
			clearTimeout(timer);
			timer = setTimeout(ask, 180);
		});
		inp.addEventListener('keydown', async (e) => {
			if (e.isComposing) {
				return;
			}
			if (e.key === 'Enter') {
				e.preventDefault();
				const q = inp.value.trim();
				if (q && o.known) {   // typed faster than the list came
					clearTimeout(timer);
					const l = lists.get(idOf(o)) || {};
					if (!l.a && l.asking) {
						await l.asking.catch(() => {});
					}
					await ask();
					show();
					if (inp.value.trim() !== q) {
						return;
					}
				}
				if (rows[mark]) {
					take(rows[mark].v);
				}
			} else if (e.key === 'Escape' && (o.close || inp.value)) {
				e.preventDefault();
				e.stopPropagation();   // the field shuts, not the page around it
				keep.q = inp.value = '';
				if (o.close) {
					inp.blur();   // nothing typed is left: the page may be drawn anew
					o.close();
				} else {
					show();
				}
			} else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
				e.preventDefault();
				mark = e.key === 'ArrowDown' ? (mark + 1) % rows.length : (Math.max(mark, 0) + rows.length - 1) % rows.length;
				gone = rows[mark].v;
				lit();
				rows[mark].b.scrollIntoView({ block: 'nearest' });
			}
		});
		box.append(inp, said, list, note);
		show();
		setTimeout(load, 0);   // the box is in the page by then
		return box;
	};
	/** A name shown somewhere that has aliases says so, and which they are in the tip (rule 3). None: as it is. */
	window.FundusNames.said = (text, tip, name, also, tr) => {
		if (also && also.length) {
			text.textContent = tr('{name} and aliases', { name });
			tip.title = tr('Aliases: {names}', { names: also.join(' · ') });
		}
	};
	window.FundusNames.forget = () => lists.forEach((l) => { l.again = true; });
})();
/*
 * A CHANGE SHOWS AT ONCE – THE ONE DOOR (Jo: "changing the rules and levels takes very long, because after every entry the server's answer is waited for …
 * a rule for all changes in the filing not to wait for the server as far as possible, 'only one door'"). What the reader does is done on the page; the server
 * is told behind his back, one change after the other.
 *
 *   const door = FundusNow({ done(error), turn })
 *     done(error)  all changes are answered; error: the first that was refused, or null – then the page is to be brought back to what the server has
 *     turn(run)    a queue shared with others (the administrator's templates), else the door has its own
 *   door.change({ now, send, got }) → Promise(ok)
 *     now()    does it on the page, before this returns
 *     send()   tells the server → Promise(answer); called when its turn comes
 *     got(answer)
 *   door.waiting   how many are not answered
 *   door.later()   a number for something new, until the server gives it its own: door.is(later, own); door.own(id) → the server's, or id itself
 *
 * RULES
 *  1. Every change to the filing goes through here. No field, button or list is locked or greyed while the server saves; the next change is made at once.
 *  2. The server is asked to SAVE ONLY ("quick"): it does not count. What has to be counted is asked for once, when nobody has changed anything for a moment;
 *     until then the old numbers stand there, pale.
 *  3. One after the other, in the order they were made: two at once would undo each other.
 *  4. Refused, or the connection gone: said, and the page shows again what the server has. Nothing pretends to be kept that is not.
 *  5. Leaving the page: what still waits is sent off at once.
 *  6. Waiting is right only where the answer IS the next step (which papers went along, a whole filing imported or reset) or a form that may be refused.
 * Test: tests/ui/nowait.js
 */
(function () {
	'use strict';
	if (window.FundusNow) {
		return;
	}
	window.FundusNow = function (o) {
		const own = new Map();
		let next = 9e12;
		const jobs = [];
		let busy = false;
		let waiting = 0;
		let wrong = null;
		const work = async (j) => {
			let ok = true;
			try {
				const r = await (j.sent || j.send());
				if (j.got) {
					j.got(r);
				}
			} catch (e) {
				ok = false;
				wrong = wrong || e;
			}
			if (!--waiting) {
				const w = wrong;
				wrong = null;
				o.done(w);
			}
			j.end(ok);
		};
		const go = async () => {
			if (busy) {
				return;
			}
			busy = true;
			while (jobs.length) {
				await work(jobs.shift());
			}
			busy = false;
		};
		window.addEventListener('pagehide', () => {   // rule 5
			jobs.filter((j) => !j.sent).forEach((j) => {
				j.sent = j.send();
				j.sent.catch(() => {});
			});
		});
		return {
			change(j) {
				waiting++;
				const p = new Promise((end) => { j.end = end; });
				if (j.now) {
					j.now();
				}
				if (o.turn) {
					o.turn(() => work(j));
				} else {
					jobs.push(j);
					go();
				}
				return p;
			},
			get waiting() { return waiting; },
			later: () => ++next,
			is: (later, id) => own.set(later, id),
			own: (id) => (own.has(id) ? own.get(id) : id),
		};
	};
})();
/*
 * PASTED WORDS – THE ONE DOOR. A phrase copied out of a PDF comes with the line ends and the special blanks of its page ("Alpha⏎ ⏎Beta"). A field of one
 * line drops line ends without a word, so "Alpha⏎Beta" became "AlphaBeta", a word that stands on no document (Jo: "some normalising of the terms is missing").
 * Here every run of blanks and line ends becomes one blank, and signs nobody sees (soft hyphens, zero-width blanks) go. For all such fields of Fundus; a text
 * field of several lines and a password keep what was pasted. Test: tests/ui/paste.js
 */
(function () {
	'use strict';
	if (window.FundusPaste) {
		return;
	}
	const tidy = (s) => String(s).replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ');
	window.FundusPaste = tidy;
	document.addEventListener('paste', (e) => {
		const i = e.target;
		if (e.defaultPrevented || !i || i.tagName !== 'INPUT' || !['text', 'search'].includes(i.type) || i.readOnly || i.disabled || !i.closest('[class*="fundus"], [class*="fx-"]')) {
			return;
		}
		const was = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
		const text = tidy(was).trim();
		if (text === was || !text) {
			return;   // nothing to put right: the browser pastes it
		}
		e.preventDefault();
		const room = i.maxLength > 0 ? Math.max(0, i.maxLength - i.value.length + (i.selectionEnd - i.selectionStart)) : text.length;
		i.setRangeText(text.slice(0, room), i.selectionStart, i.selectionEnd, 'end');
		i.dispatchEvent(new Event('input', { bubbles: true }));
	});
}());
