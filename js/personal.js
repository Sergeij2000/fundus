/*
 * Personal settings → Fundus (1.1.1.97): the user's own text recognition – switch, folders to
 * recognise in and folders to leave out. Each change is saved at once (text fields when left
 * or with Enter), as on the admin page.
 */
(function () {
	'use strict';
	function start() {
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
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}());
