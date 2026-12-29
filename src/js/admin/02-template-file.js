//@@ admin.js – the template as a file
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
