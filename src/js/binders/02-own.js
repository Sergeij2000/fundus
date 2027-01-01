//@@ binders.js – the user's own filing: one connection for the settings and the app (1.3.6.53)
/*
 * THE OWN FILING – ONE CONNECTION (1.3.6.53, Jo: the folders of the settings in the app, too). The editor (00-editor.js) knows nothing of the server; what
 * the user's own filing says to it, and hears from it, stands here once for the section "Filing" of the personal settings (js/personal) and for
 * "Properties …" of a binder in the app (FundusFilingPage below). The administrator's template and a proposal have connections of their own (o.op).
 *
 *   FundusOwnFiling(o)  o.t, o.treeBox, o.msg, o.saved, o.show, o.empty, o.onDraw, o.busyText, o.doneText as for the editor;
 *                       o.request(method, path, data) → Promise(answer)
 *                       o.edited()       a change was made on this page
 *                       o.deleted(gone)  a binder or tab is gone: { name, token … } of BinderBack::emptyNode(), the token undoes it
 *                       o.fileUrl        the address the filing is downloaded from, as a file
 *     → { editor, file (below), call(method, path, data), order (what a level needs, also for a proposal), add() (a new binder, its name to be typed), again() }
 *
 * RULES
 *  1. Every change is told to the lists, once it is quiet (THE LISTS FOLLOW BY THEMSELVES in js/ask 00-ask.js).
 *  2. A change made elsewhere – in the list beside it, in another window – shows here by itself: again(). Not while something of one's own is on its way.
 * Test: tests/ui/nc_filing_page.js
 */
(function () {
	'use strict';
	window.FundusOwnFiling = function (o) {
		let mine = false;   // what the lists hear next was said by this page itself
		const call = async (method, path, data) => {
			let back;
			try {
				back = await o.request(method, '/api/binders' + path, data);
			} catch (e) {
				throw e.said === false ? new Error(o.t('Could not be saved.')) : e;
			}
			if (data && window.FundusFiling && (path === '' ? !['export', 'resetinfo', 'terms', 'base'].includes(data.op)
				: data.op === 'adopt' || (path === '/alike' && ['level', 'newlevel', 'levelkind', 'names', 'also'].includes(data.op)))) {
				mine = true;
				window.FundusFiling.soon();
			}
			return back;
		};
		const levelOp = (what) => call('POST', '/alike', what);
		/* levels of the order (js/ask 05-order.js): one's own are the user's, in the filing and in a proposal alike */
		const order = {
			levelName: (k, name) => levelOp({ op: 'level', a: k, b: name }),
			levelAdd: (name, kind, words, label) => levelOp({ op: 'newlevel', a: name, b: kind, words, label }),
			levelKind: (k, kind) => levelOp({ op: 'levelkind', a: k, b: kind }),
			levelNames: (k, words, away) => levelOp({ op: 'names', a: k, words, away }),
			levelAlso: (k, name, words, away) => levelOp({ op: 'also', a: k, b: name, words, away }),
			known: (k, q, whole) => levelOp({ op: 'known', a: k, b: q, whole }),   // the names a level may have (js/ask 06-names.js)
		};
		const editor = window.FundusBinderEditor(Object.assign({
			t: o.t, treeBox: o.treeBox, msg: o.msg, saved: o.saved, show: o.show, empty: o.empty, onDraw: o.onDraw, busyText: o.busyText, doneText: o.doneText, levels: o.levels, quiet: o.quiet,
			quick: true,
			op: async (what) => {
				if (o.edited) {
					o.edited();
				}
				const r = await call('POST', '', what);
				if (r.gone && r.gone.token && o.deleted) {
					o.deleted(r.gone);
				}
				return r;
			},
			terms: (n) => call('POST', '', { op: 'terms', id: n.id }).then((r) => r.terms || []),
			// the order inside a binder and the one field "Comes in" (1.3.6.14)
			sorted: (n) => levelOp({ op: 'sorted', node: n.id, levels: n.rules.auto }),
			truth: () => call('GET', '?quick=1'),
			reload: () => call('GET', ''),   // the numbers after a change answered without them (1.2.7.71)
		}, order));
		let turn = 0;
		/** The filing as the server has it now. Something of one's own on its way, or changed meanwhile: not asked for, not taken – the count after it brings everything. */
		const again = async (quick) => {
			const at = editor.asked();
			const mineNow = ++turn;
			if (at === null) {
				return;
			}
			const i = await call('GET', quick ? '?quick=1' : '');
			if (mineNow === turn) {
				editor.set(i, at);
			}
		};
		if (window.FundusFiling) {
			window.FundusFiling.onChange((info) => {
				const own = mine && !info;
				if (!info) {
					mine = false;   // (news from elsewhere may come before one's own)
				}
				if (!own && o.treeBox.isConnected) {
					again().catch(() => {});   // offline: what stands here stays
				}
			});
		}
		/*
		 * THE FILING AS A FILE (1.2.7.55, Jo; here for both places since 1.3.6.84): fundus-ablage-<user>-2026-12-20_16-44.json, in the template's form – the
		 * administrator can take it as the template, and a template's file can become the user's structure.
		 */
		const t = o.t;
		const file = {
			/**
			 * The question before the present filing goes (proposal, file, reset): what is removed, and a copy first. n: { binders, tabs, hand }; w: title, text before
			 * the list, after, ok, say (where it says why nothing happened), failed. → true: go on
			 */
			async wipe(n, w) {
				const a = await window.FundusAsk({
					title: w.title,
					text: (w.text || '') + t('These are removed:'),
					chips: [t('{n} filing binders', { n: n.binders }), t('{n} tabs', { n: n.tabs }), t('{n} filed by hand', { n: n.hand })],
					after: w.after,
					check: n.binders || n.tabs ? { label: t('Save your present filing as a file first'), checked: true } : null,
					ok: w.ok, cancel: t('Cancel'), danger: true,
				});
				if (!a.ok) {
					return false;
				}
				const kept = a.checked ? await window.FundusCopyFirst(o.fileUrl, t, w.ok) : true;
				if (!kept) {
					w.say.textContent = kept === null ? w.failed || t('The copy could not be saved – nothing was replaced.') : t('Nothing was replaced.');
				}
				return !!kept;
			},
			async save() {
				await call('POST', '', { op: 'resetinfo' }).catch(() => {});   // signs in again where that is needed (the app); a download cannot
				const f = await window.FundusSaveFile(o.fileUrl);
				o.msg.textContent = f ? t('“{name}” goes to your downloads.', { name: f.name }) + (f.data.neverLocked ? ' ' + t('“Never file” is not in it: the private area is locked.') : '')
					: t('The filing could not be saved as a file.');
			},
			/** @param w busy(), idle(): around the replacing, which takes a while */
			async take(f, w) {
				const text = await f.text();
				let j = null;
				try {
					j = JSON.parse(text);
				} catch (e) {
					j = null;
				}
				if (!j || j.kind !== 'fundus-binder-template' || !Array.isArray(j.nodes) || !j.nodes.length) {
					o.msg.textContent = t('This is no file of a Fundus filing structure.');
					return;
				}
				let n = { binders: 0, tabs: 0, hand: 0 };
				try {
					n = await call('POST', '', { op: 'resetinfo' });
				} catch (e) {
					// asked without the numbers
				}
				const tops = j.nodes.filter((x) => !x.parent).length;
				if (!(await file.wipe(n, { title: t('Replace your filing with “{name}”?', { name: f.name }), ok: t('Replace filing'), say: o.msg,
					text: t('In the file: {b} filing binders, {t} tabs.', { b: tops, t: j.nodes.length - tops }) + ' ', after: t('Your files and the private area stay untouched.') }))) {
					return;
				}
				w.busy();
				let ok = false;
				let got = null;
				try {
					ok = await editor.change({ op: 'import', json: text }, (r) => {
						got = r.imported;
					});
				} finally {
					w.idle();
				}
				if (ok && got) {
					o.msg.textContent = t('Filing imported: {n} binders and tabs.', { n: got.nodes }) + (got.neverLocked ? ' ' + t('“Never file” was not taken over: the private area is locked.') : '') + (got.stars ? ' ' + t('{n} entries marked ✱ of the template were left out – “Proposals” makes them from your documents.', { n: got.stars }) : '');
				}
			},
			/** The two buttons and the hidden field for the file. */
			buttons(save, take, field, w) {
				save.addEventListener('click', async () => {
					save.disabled = true;
					try {
						await file.save();
					} finally {
						save.disabled = false;
					}
				});
				take.addEventListener('click', () => field.click());
				field.addEventListener('change', () => {
					const f = field.files && field.files[0];
					field.value = '';
					if (f) {
						file.take(f, w);
					}
				});
			},
		};
		return {
			editor, file, call, order, again,
			add: () => editor.change({ op: 'add', parent: 0, name: '' }, (r) => {
				editor.focusNew(r.id);
			}),
		};
	};

	/*
	 * THE FILING IN THE APP (1.3.6.53, Jo): the folders with their rules, opened at one of them; the menu of a binder calls it "Properties …" (js/app
	 * 15-select.js). Everything of the settings but what concerns the filing as a whole: no proposals, no reset (Jo). The file – export, import – since 1.3.6.84 (Jo).
	 *   FundusFilingPage(o)  o as above → { el, at(node, again) }: el goes into the viewer; at() shows a node – now if it is known, else when the server has answered
	 */
	window.FundusFilingPage = function (o) {
		const el = document.createElement('div');
		el.className = 'fundus-bd-app';
		const tree = document.createElement('div');
		tree.className = 'fundus-bd-tree';
		const acts = document.createElement('p');
		acts.className = 'fundus-bd-actions';
		const button = (text, title) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.textContent = text;
			b.title = title || '';
			return b;
		};
		const plus = button('+ ' + o.t('New filing binder'));
		const save = button(o.t('Export filing'), o.t('Your filing binders and tabs with their rules as a JSON file – the administrator can also take it as the template.'));
		const take = button(o.t('Import filing …'), o.t('Takes the binders and tabs from a file – your own or the administrator’s template – in place of yours.'));
		const field = document.createElement('input');
		field.type = 'file';
		field.accept = 'application/json,.json';
		field.hidden = true;
		acts.hidden = true;   // with the tree
		acts.append(plus, save, take, field);
		el.append(tree, acts);
		const own = window.FundusOwnFiling(Object.assign({}, o, { treeBox: tree, busyText: '', doneText: '', quiet: true, onDraw: (i) => {
			acts.hidden = false;
			if (o.onDraw) {
				o.onDraw(i);
			}
		} }));
		plus.addEventListener('click', own.add);
		own.file.buttons(save, take, field, {
			busy: () => {
				acts.inert = true;
				own.editor.loading(true);
			},
			idle: () => {
				acts.inert = false;
				own.editor.loading(false);
			},
		});
		let hand = 0;   // once the reader has touched it, nothing brings him to a binder any more but he himself
		['pointerdown', 'keydown', 'wheel'].forEach((k) => el.addEventListener(k, () => hand++, { capture: true, passive: true }));
		return {
			el,
			async at(id) {
				const known = own.editor.at(id);
				const was = ++hand;
				if (!known && acts.hidden) {
					own.editor.loading(true);
				}
				try {
					await own.again(true);
				} finally {
					own.editor.loading(false);
				}
				return known || (was === hand && own.editor.at(id));
			},
		};
	};
})();
