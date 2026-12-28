//@@ personal.js – what Fundus reads: re-read files, exclusions
/*
 * "Re-read files" and "Do not read these files" (1.3.3.18). They stood in the menu of the old Fundus page; the page now
 * shows the app, which has no such menu, so they are here with the other settings – reached from the app too.
 *
 * Saving the exclusions is three steps, and all three belong together (as on the old page): the list is saved; entries
 * that are excluded now leave the index, part by part, with a running count; and files that are no longer excluded are
 * queued to be read. Without the last one they would be missing from the search until they change.
 */
(function () {
	'use strict';
	function startReading() {
		const $ = (id) => document.getElementById(id);
		if (!$('fundus-reading')) {
			return;
		}
		const t = (s, v) => (window.t ? window.t('fundus', s, v) : s);
		const n = (x) => Number(x || 0).toLocaleString(document.documentElement.lang || undefined);
		const call = async (path, body) => {
			const r = await fetch(window.OC.generateUrl('/apps/fundus' + path), {
				method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
				headers: Object.assign({ requesttoken: window.OC.requestToken, Accept: 'application/json' }, body ? { 'Content-Type': 'application/json' } : {}),
				body: body ? JSON.stringify(body) : undefined,
			});
			const j = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error((j && j.error) || ('HTTP ' + r.status));
			}
			return j;
		};
		const text = $('fundus-rd-text');
		const buttons = [$('fundus-rd-save'), $('fundus-rd-defaults')];
		const rescan = $('fundus-rd-rescan');
		let defaults = '';

		/** At work: a small spinner with the text, field and buttons rest; otherwise only the text. */
		const say = (box, words, on) => {
			box.textContent = '';
			if (on) {
				const sp = document.createElement('span');
				sp.className = 'icon-loading-small fundus-busy-spin';
				sp.setAttribute('aria-hidden', 'true');
				box.appendChild(sp);
			}
			box.appendChild(document.createTextNode(words));
			box.classList.toggle('fundus-busy', !!on);
		};
		const work = (on, words) => {
			say($('fundus-rd-msg'), words, on);
			text.readOnly = on;
			rescan.disabled = on;   // one of the two at a time: both queue files
			buttons.forEach((b) => {
				b.disabled = on;
			});
		};

		rescan.addEventListener('click', async () => {
			const box = $('fundus-rd-rescanmsg');
			rescan.disabled = true;
			say(box, t('Queuing your files …'), true);
			try {
				const r = await call('/api/rescan', {});
				say(box, r.queued ? t('{n} files queued.', { n: n(r.queued) }) : t('Your files are queued already.'), false);
			} catch (e) {
				say(box, t('Could not queue files: {err}', { err: e.message }), false);
			}
			rescan.disabled = false;
		});

		$('fundus-rd-defaults').addEventListener('click', () => {
			text.value = defaults;   // only put into the field: it counts once it is saved
			text.focus();
		});

		$('fundus-rd-save').addEventListener('click', async () => {
			work(true, t('Saving …'));
			try {
				const r = await call('/api/excludes', { text: text.value });
				let checked = 0;
				let removed = 0;
				let after = 0;
				for (;;) {
					work(true, t('Tidying up: {checked} of {total} entries checked, {removed} removed …',
						{ checked: n(checked), total: n(r.total), removed: n(removed) }));
					const step = await call('/api/excludes/cleanup', { after });
					checked += step.checked;
					removed += step.removed;
					after = step.last;
					if (step.done) {
						break;
					}
				}
				if (r.relaxed) {   // a pattern was dropped: files it kept out may come in now
					work(true, t('Queuing files that are no longer excluded …'));
					await call('/api/rescan', {});
				}
				work(false, t('Exclusions saved: {checked} entries checked, {n} removed.', { checked: n(checked), n: n(removed) }));
			} catch (e) {
				work(false, t('Could not save: {err}', { err: e.message }));
			}
		});

		(async () => {
			work(true, t('Loading the list …'));
			try {
				const r = await call('/api/excludes');
				defaults = r.defaults || '';
				text.value = r.text || '';
				work(false, '');
			} catch (e) {
				work(false, t('Could not load the list: {err}', { err: e.message }));
				buttons.forEach((b) => {
					b.disabled = true;   // an empty field must never be saved over the list on the server
				});
				text.readOnly = true;
			}
		})();
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startReading);
	} else {
		startReading();
	}
}());
