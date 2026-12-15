//@@ props.js – whole of js/props.js
/**
 * Fundus – the "Properties" panel of a Markdown file in the viewer (used by the app and by the
 * web page alike): source, author and date of its front matter shown, the tags editable as chips,
 * with suggestions from the tags already in use. Every change is written at once.
 *
 *   o.button   the head's button that opens and closes the panel
 *   o.panel    the (empty) element the panel goes into, below the head
 *   o.request(method, path, data)   Promise of the server's answer (errors: Error with the message)
 *   o.tr(text, vars)
 *   o.dirty()  true while MiniMark holds unsaved changes (then the tags wait)
 *   o.reload() shows the file anew after a change
 */
(function () {
	'use strict';

	window.FundusProps = function (o) {
		const tr = o.tr;
		// want: changes not yet written ({id, tags}); saving: a write under way; mtime: per file, the
		// change time of the server's last answer (a write is refused if the file changed elsewhere)
		const st = { h: null, props: null, open: false, all: null, recent: [], sug: [], active: -1, want: null, saving: false, timer: 0, mtime: {} };

		if (window.FundusTags) {
			window.FundusTags.use(o.request, o.uid);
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

		const rows = el('div', 'fx-props-rows');
		const chips = el('div', 'fx-props-chips');
		const input = el('input', 'fx-props-input');
		input.type = 'text';
		input.placeholder = tr('Add a tag …');
		input.setAttribute('aria-label', tr('Add a tag …'));
		input.autocomplete = 'off';
		input.enterKeyHint = 'done';
		const sug = el('div', 'fx-props-sug');
		sug.setAttribute('role', 'listbox');
		sug.hidden = true;
		const status = el('div', 'fx-props-status');
		// input on top (full width, also on a phone), suggestions right below it, the tags under that
		const tagBox = el('div', 'fx-props-tagbox');
		tagBox.append(input, sug, chips);
		const tagRow = el('div', 'fx-props-row');
		tagRow.append(el('span', 'fx-props-k', tr('Tags')), tagBox);
		o.panel.textContent = '';
		o.panel.append(rows, tagRow, status);

		function setStatus(text, error) {
			status.textContent = text || '';
			status.classList.toggle('fx-props-err', !!error);
			clearTimeout(setStatus.t);
			if (text && !error) {
				setStatus.t = setTimeout(() => {
					status.textContent = '';
				}, 2500);
			}
		}

		const isMd = (h) => !!h && /\.(md|markdown|mdown)$/i.test(h.name || '');

		function fmtDate(v) {
			const d = new Date(String(v).replace(' ', 'T'));
			if (!v || isNaN(d.getTime())) {
				return String(v || '');
			}
			const timed = /T\d|\s\d{1,2}:\d/.test(String(v));
			return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' })
				+ (timed ? ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '');
		}

		function render() {
			rows.textContent = '';
			const p = st.props || {};
			const row = (k, v) => {
				const r = el('div', 'fx-props-row');
				r.append(el('span', 'fx-props-k', k), v);
				rows.appendChild(r);
			};
			if (p.source) {
				// a link only for web addresses: a file's "source" could be javascript:… (pentest 1.0.4.7)
				if (/^https?:\/\//i.test(p.source.trim())) {
					const a = el('a', 'fx-props-link', p.source.replace(/^https?:\/\/(www\.)?/i, ''));
					a.href = p.source.trim();
					a.target = '_blank';
					a.rel = 'noopener noreferrer';
					a.title = p.source;
					row(tr('Source'), a);
				} else {
					row(tr('Source'), el('span', '', p.source));
				}
			}
			if (p.author) {
				row(tr('Author'), el('span', '', p.author));
			}
			if (p.created) {
				row(p.clip ? tr('Collected') : tr('Created'), el('span', '', fmtDate(p.created)));
			}
			renderChips();
		}

		/** The tag chips, below the input field (which stays where it is and keeps the focus). */
		function renderChips() {
			const p = st.props || {};
			chips.textContent = '';
			(p.tags || []).forEach((t) => {
				const c = el('span', 'fx-props-chip');
				c.appendChild(el('span', '', t));
				const x = el('button', 'fx-props-x', '×');
				x.type = 'button';
				x.setAttribute('aria-label', tr('Remove tag {tag}', { tag: t }));
				x.addEventListener('click', () => change((st.props.tags || []).filter((y) => y !== t)));
				c.appendChild(x);
				chips.appendChild(c);
			});
			chips.hidden = !(p.tags || []).length;
		}

		async function load() {
			const h = st.h;
			if (!st.open || !isMd(h)) {
				return;
			}
			setStatus(tr('Loading …'));
			try {
				const p = await o.request('GET', '/api/props?id=' + h.fileId);
				if (st.h !== h) {
					return;
				}
				st.props = p;
				st.mtime[h.fileId] = p.mtime;
				render();
				setStatus('');
			} catch (e) {
				if (st.h === h) {
					setStatus(e.message, true);
				}
			}
		}

		async function allTags() {
			const d = await window.FundusTags.get();   // shared with the collect dialog (js/collect.js)
			st.all = d.tags;
			st.recent = d.recent;
			return st.all;
		}

		/**
		 * A change of the tags: shown at once, written right after – changes in quick succession go
		 * out together, and a change made while a write is under way follows it (never two at once).
		 * The viewer shows the file anew when all is written.
		 */
		function change(tags) {
			if (!st.props) {
				return;
			}
			if (o.dirty()) {
				setStatus(tr('Save your changes in MiniMark first.'), true);
				return;
			}
			const before = new Set((st.props.tags || []).map((t) => t.toLowerCase()));
			window.FundusTags.used(tags.filter((t) => !before.has(t.toLowerCase())));   // newly added: recently used
			st.props = Object.assign({}, st.props, { tags });
			renderChips();
			setStatus(tr('Saving …'));
			st.want = { id: st.h.fileId, tags };
			clearTimeout(st.timer);
			st.timer = setTimeout(flush, 300);
		}

		async function flush() {
			clearTimeout(st.timer);
			if (st.saving || !st.want) {
				return;   // the write under way calls again when it is done
			}
			const w = st.want;
			st.want = null;
			st.saving = true;
			try {
				const p = await o.request('POST', '/api/props/tags', { id: w.id, tags: w.tags, mtime: st.mtime[w.id] || 0 });
				st.mtime[w.id] = p.mtime;
				if (st.h && st.h.fileId === w.id && !st.want) {
					st.props = p;   // as the server wrote them (tidied)
					renderChips();
					setStatus('✓ ' + tr('Saved'));
					o.reload();
				}
			} catch (e) {
				if (st.h && st.h.fileId === w.id) {
					st.want = null;
					setStatus(e.message, true);
					load();   // e.g. changed meanwhile: shows what is there now
				}
			} finally {
				st.saving = false;
				if (st.want) {
					flush();
				}
			}
		}

		function addTyped(text) {
			const add = String(text || '').split(',').map((t) => t.replace(/["']/g, '').replace(/\s+/g, ' ').trim()).filter((t) => t !== '');
			if (!add.length || !st.props) {
				return;
			}
			const tags = (st.props.tags || []).slice();
			add.forEach((t) => {
				if (!tags.some((y) => y.toLowerCase() === t.toLowerCase())) {
					tags.push(t);
				}
			});
			input.value = '';
			hideSug();
			if (tags.length !== (st.props.tags || []).length) {
				change(tags);
			}
			if (document.activeElement === input) {
				showSug();   // the recent tags again, for the next one
			}
		}

		// ---------------------------------------------------------------- suggestions

		function hideSug() {
			sug.hidden = true;
			st.sug = [];
			st.active = -1;
		}

		async function showSug() {
			const q = input.value.trim().toLowerCase();
			const have = new Set((st.props && st.props.tags || []).map((t) => t.toLowerCase()));
			const all = await allTags();
			if (input.value.trim().toLowerCase() !== q) {
				return;   // typed on meanwhile
			}
			if (q === '') {
				// empty field: the recently used tags (LRU), none chosen yet – Enter adds nothing
				if (document.activeElement !== input) {
					return;
				}
				const n = new Map(all.map((x) => [x.tag.toLowerCase(), x.n]));
				st.sug = st.recent.filter((t) => !have.has(t.toLowerCase())).slice(0, 8)
					.map((t) => ({ tag: t, n: n.get(t.toLowerCase()) || 0 }));
				st.active = -1;
				drawSug();
				return;
			}
			const starts = [];
			const within = [];
			all.forEach((x) => {
				const t = x.tag.toLowerCase();
				if (have.has(t)) {
					return;
				}
				if (t.startsWith(q)) {
					starts.push(x);
				} else if (t.includes(q)) {
					within.push(x);
				}
			});
			st.sug = starts.concat(within).slice(0, 8);
			if (!st.sug.some((x) => x.tag.toLowerCase() === q)) {
				st.sug.push({ tag: input.value.trim(), n: 0, fresh: true });
			}
			st.active = 0;
			drawSug();
		}

		function drawSug() {
			sug.textContent = '';
			st.sug.forEach((x, i) => {
				const r = el('div', 'fx-props-opt' + (i === st.active ? ' fx-props-on' : ''));
				r.setAttribute('role', 'option');
				r.append(el('span', '', x.fresh ? tr('Create “{tag}”', { tag: x.tag }) : x.tag), el('span', 'fx-props-n', x.fresh ? '↩' : (x.n ? String(x.n) : '')));
				// pointerdown: before the field loses focus
				r.addEventListener('pointerdown', (e) => {
					e.preventDefault();
					addTyped(x.tag);
				});
				sug.appendChild(r);
			});
			sug.hidden = st.sug.length === 0;
			const on = sug.children[st.active];
			if (on) {
				on.scrollIntoView({ block: 'nearest' });
			}
		}

		input.addEventListener('input', () => {
			if (input.value.includes(',')) {
				addTyped(input.value);   // a comma ends a tag
				return;
			}
			showSug();
		});
		input.addEventListener('keydown', (e) => {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				if (st.sug.length) {
					e.preventDefault();
					st.active = st.active < 0 ? (e.key === 'ArrowDown' ? 0 : st.sug.length - 1)
						: (st.active + (e.key === 'ArrowDown' ? 1 : -1) + st.sug.length) % st.sug.length;
					drawSug();
				}
			} else if (e.key === 'Enter') {
				e.preventDefault();
				addTyped(st.active >= 0 && st.sug[st.active] ? st.sug[st.active].tag : input.value);
			} else if (e.key === 'Escape' && !sug.hidden) {
				e.preventDefault();
				e.stopPropagation();   // closes the list, not the viewer
				hideSug();
			}
		});
		// into the field: the recently used tags open at once
		input.addEventListener('focus', () => showSug());
		input.addEventListener('pointerdown', () => {
			if (document.activeElement === input && sug.hidden) {
				showSug();
			}
		});
		input.addEventListener('blur', () => setTimeout(() => {
			if (document.activeElement !== input) {
				hideSug();
			}
		}, 150));

		// ---------------------------------------------------------------- open / close

		function setOpen(on) {
			st.open = on;
			o.panel.hidden = !on;
			o.button.classList.toggle('fx-props-open', on);
			o.button.setAttribute('aria-expanded', on ? 'true' : 'false');
			if (on) {
				load();
			} else {
				hideSug();
			}
		}

		o.button.addEventListener('click', () => setOpen(!st.open));
		o.button.setAttribute('aria-expanded', 'false');
		o.panel.hidden = true;

		return {
			/** A file is shown in the viewer (null: none). Only Markdown files have the panel. */
			show(h) {
				if (st.want) {
					flush();   // the previous file's last change still goes out
				}
				st.h = h;
				st.props = null;
				input.value = '';
				hideSug();
				setStatus('');
				const md = isMd(h);
				o.button.hidden = !md;
				// every document starts with the panel closed
				st.open = false;
				o.panel.hidden = true;
				o.button.classList.remove('fx-props-open');
				o.button.setAttribute('aria-expanded', 'false');
				rows.textContent = '';
				chips.textContent = '';
			},
		};
	};
})();
