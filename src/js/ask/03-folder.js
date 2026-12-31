//@@ ask.js – Nextcloud's folder picker, the one door (1.3.3.17)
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
