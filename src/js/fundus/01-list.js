//@@ fundus.js – web export, info, hits, mail, deleting
	/**
	 * A clip as one web page without opening it: MiniMark (read mode) in a hidden frame makes it, as the
	 * app does with the shown clip ({exportHtml}); the frame goes again right after.
	 */
	/** The clip shown in the dialog as one web page – as it is shown, unsaved changes included (as the app). */
	function mmExportFrame(f) {
		return new Promise((resolve, reject) => {
			const id = 'x' + Date.now() + Math.random().toString(36).slice(2, 7);
			const end = (fn, v) => {
				clearTimeout(t);
				window.removeEventListener('message', on);
				fn(v);
			};
			const on = (e) => {
				const x = e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.mmFundus && e.data.mmFundus.exportHtml;
				if (x && x.id === id) {
					if (x.ok && typeof x.html === 'string') {
						end(resolve, x);
					} else {
						end(reject, new Error(x.error || 'failed'));
					}
				}
			};
			const t = setTimeout(() => end(reject, new Error('timeout')), 60000);
			window.addEventListener('message', on);
			// only once MiniMark shows the document (its "ready"); another one opened meanwhile: none
			const load = mmState.load;
			const ask = () => {
				if (mmState.load !== load || mmFrame() !== f) {
					end(reject, new Error('changed'));
					return;
				}
				f.contentWindow.postMessage({ mmFundus: { exportHtml: { id } } }, location.origin);
			};
			if (mmState.readyLoad === load) {
				ask();
			} else {
				(mmState.readyWait = mmState.readyWait || []).push(ask);
			}
		});
	}

	function mmExportFor(h) {
		return new Promise((resolve, reject) => {
			const href = minimarkHref(h);
			if (!href) {
				reject(new Error('no MiniMark'));
				return;
			}
			const f = document.createElement('iframe');
			f.setAttribute('aria-hidden', 'true');
			f.tabIndex = -1;
			f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:700px;border:0;visibility:hidden';
			const id = 'x' + Date.now() + Math.random().toString(36).slice(2, 7);
			let asked = false;
			const end = (fn, v) => {
				clearTimeout(t);
				window.removeEventListener('message', on);
				f.remove();
				fn(v);
			};
			const on = (e) => {
				if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || !e.data.mmFundus) {
					return;
				}
				const m = e.data.mmFundus;
				if (m.ready && !asked) {
					asked = true;
					f.contentWindow.postMessage({ mmFundus: { exportHtml: { id } } }, location.origin);
				}
				const x = m.exportHtml;
				if (x && x.id === id) {
					if (x.ok && typeof x.html === 'string') {
						end(resolve, x);
					} else {
						end(reject, new Error(x.error || 'failed'));
					}
				}
			};
			const t = setTimeout(() => end(reject, new Error('timeout')), 60000);
			window.addEventListener('message', on);
			const root = document.getElementById('fundus');
			const wait = window.FundusMiniMark && root.dataset.minimark && window.FundusMiniMark.ready(root.dataset.minimark);
			(wait || Promise.resolve()).then(() => {
				f.src = href + '&view=1';
				document.body.appendChild(f);
			});
		});
	}

	const INFO_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/></svg>';
	/*
	 * Row button (i) of photos and videos (1.1.0.17): when and where taken, camera, exposure – the
	 * same sheet as in the app's viewer, here in a dialog (pictures open in Nextcloud's own viewer,
	 * which has no place for a button of Fundus).
	 */
	function infoButton(h) {
		const b = document.createElement('span');
		b.className = 'fundus-pinbtn fundus-infobtn';
		b.setAttribute('role', 'button');
		b.tabIndex = 0;
		b.innerHTML = INFO_ICON;
		b.title = tr('Photo details');
		b.setAttribute('aria-label', b.title);
		const go = (e) => {
			e.preventDefault();
			e.stopPropagation();   // not the row's link
			exifOpen(h);
		};
		b.addEventListener('click', go);
		b.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				go(e);
			}
		});
		return b;
	}
	let exifSeq = 0;
	async function exifOpen(h) {
		const dlg = $('fundus-exif');
		const body = $('fundus-exif-body');
		if (!dlg || !window.FundusExif) {
			return;
		}
		const my = ++exifSeq;
		body.textContent = tr('Loading') + ' …';
		body.classList.add('fx-exif-loading');
		if (!dlg.open) {
			dlg.showModal();
		}
		let d = null;
		try {
			d = await api('/api/exif?fileId=' + h.fileId);
		} catch (e) {
			d = null;
		}
		if (my !== exifSeq) {
			return;
		}
		body.classList.remove('fx-exif-loading');
		d = d && d.name !== undefined ? d : { name: h.name, size: h.size, mtime: h.mtime, mime: '' };
		window.FundusExif.render(body, d, tr);
		if (h.type === 'video') {
			// length and picture size: only the video's head is fetched
			const root = document.getElementById('fundus');
			const dav = root && root.dataset.dav;
			if (dav) {
				const v = document.createElement('video');
				v.preload = 'metadata';
				v.muted = true;
				v.addEventListener('loadedmetadata', () => {
					if (my === exifSeq && dlg.open && isFinite(v.duration)) {
						d.duration = v.duration;
						d.width = d.width || v.videoWidth;
						d.height = d.height || v.videoHeight;
						window.FundusExif.render(body, d, tr);
					}
					v.removeAttribute('src');
					v.load();
				}, { once: true });
				v.src = dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
			}
		}
	}

	/** Row button "Share" (shown like the pin): the share menu for this file. */
	function shareButton(h) {
		const b = document.createElement('span');
		b.className = 'fundus-pinbtn fundus-sharebtn';
		b.setAttribute('role', 'button');
		b.setAttribute('aria-haspopup', 'menu');
		b.setAttribute('aria-expanded', 'false');
		b.tabIndex = 0;
		b.innerHTML = SHARE_ICON;
		b.title = tr('Share');
		b.setAttribute('aria-label', b.title);
		const go = (e) => {
			e.preventDefault();
			e.stopPropagation();   // not the row's link
			shareMenuOpen(h, b);
		};
		b.addEventListener('click', go);
		b.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
				go(e);
			}
		});
		return b;
	}

	/*
	 * The entry opened last stays marked (a thin blue frame, as in the app, 1.0.4.73); Enter opens it
	 * again when no field is in use and no dialog is open.
	 */
	const LASTOPEN_KEY = 'fundus.page.lastOpened';
	let lastOpened = '';
	try {
		lastOpened = localStorage.getItem(LASTOPEN_KEY) || '';
	} catch (e) {
		// nothing kept
	}
	/*
	 * "Best match" learns from the user's habits (1.1.9.3, as in the app): a file opened and not left
	 * again within 3 seconds (no other hit opened meanwhile) counts, with the search words it was found by.
	 */
	const learnT = { t: 0 };
	function learnSoon(h) {
		clearTimeout(learnT.t);
		if (!h || !(h.fileId > 0) || h.type === 'folder' || h.type === 'album') {
			return;
		}
		const q = el.q.value.trim();
		learnT.t = setTimeout(() => {
			api('/api/learn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId: h.fileId, q }) }).catch(() => {});
		}, 3000);
	}

	function markLast(path) {
		if (!path) {
			return;
		}
		lastOpened = path;
		try {
			localStorage.setItem(LASTOPEN_KEY, path);
		} catch (e) {
			// kept for this page only
		}
		document.querySelectorAll('#fundus-results > li').forEach((li) => {
			const a = li.querySelector('.fundus-hit-link');
			if (a) {
				a.classList.toggle('fundus-last', li.dataset.path === path);
			}
		});
	}
	/*
	 * Esc closes every window of the page as its × does – cancel, nothing saved (1.1.1.21, Jo: the
	 * licence window stayed; Nextcloud keeps the key from some of them). The window on top: one with
	 * its own Esc handling (collecting, MiniMark: a question first) gets it as before, the others
	 * close through their ×. An open menu (share, type, the page menu) closes first, by itself.
	 */
	/** The square preview the list shows, n pixels wide. */
	function listPreview(h, n) {
		return window.OC.generateUrl('/core/preview') + '?fileId=' + h.fileId + '&x=' + n + '&y=' + n + '&a=0&mode=cover&forceIcon=0&v=' + (h.mtime || 0);
	}
	/** An Insta360 file in the 360° viewer's own page, in a window of Fundus (1.2.7.77): black until it is there. */
	function open360(h, embed) {
		const d = $('fundus-360');
		if (!d) {
			window.location.href = embed + h.fileId;
			return;
		}
		$('fundus-360-title').textContent = h.title || h.name;
		const box = d.querySelector('.fm-frame');
		box.textContent = '';
		const url = embed + h.fileId;
		const cover = window.FundusCover360(box, (n) => listPreview(h, n));   // no black meanwhile (1.3.3.8)
		// asked first (1.2.7.78, Jo: a .insv gave Nextcloud's "Internal server error" page): said in Fundus' words,
		// with the way to the file in Nextcloud
		fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then((r) => {
			if (!r.ok) {
				throw new Error(String(r.status));
			}
			const fr = document.createElement('iframe');
			fr.title = h.name;
			fr.allow = 'fullscreen; gyroscope; accelerometer; magnetometer; xr-spatial-tracking';
			fr.src = url;
			box.appendChild(fr);
			cover.frame(fr);
		}).catch((e) => {
			cover.off();
			const p = document.createElement('p');
			p.className = 'fundus-360-fail';
			p.textContent = tr('The 360° viewer could not open this file (error {n}).', { n: e.message || '?' }) + ' ';
			const a2 = document.createElement('a');
			a2.href = window.OC.generateUrl('/f/' + h.fileId);
			a2.textContent = tr('Open in Nextcloud');
			p.appendChild(a2);
			box.appendChild(p);
		});
		if (!d.dataset.wired) {
			d.dataset.wired = '1';
			const shut = () => {
				d.close();
				box.textContent = '';   // the video stops with it
			};
			d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', shut));
			d.addEventListener('close', () => {
				box.textContent = '';
			});
			// Esc inside the viewer's page: it asks to be closed
			window.addEventListener('message', (e) => {
				if (e.origin === location.origin && e.data && e.data.type === 'insta360-close' && d.open) {
					shut();
				}
			});
		}
		if (!d.open) {
			d.showModal();
		}
	}
	window.addEventListener('keydown', (e) => {   // window, capturing: before Nextcloud's own handlers
		if (e.key !== 'Escape' || e.isComposing) {
			return;
		}
		const open = [...document.querySelectorAll('dialog.fundus-modal[open]')];
		const d = open[open.length - 1];
		if (!d || document.querySelector('.fundus-sharemenu:not([hidden]), .fundus-typemenu:not([hidden]), #fundus-menu:not([hidden])')) {
			return;
		}
		e.preventDefault();
		e.stopPropagation();
		if (!d.dispatchEvent(new Event('cancel', { cancelable: true }))) {
			return;   // the window handles Esc itself
		}
		const x = d.querySelector('.fm-head [data-close]') || d.querySelector('[data-close]');
		if (x) {
			x.click();
		} else {
			d.close();
		}
	}, true);
	// ⌘F / Ctrl+F (1.1.0.34): into Fundus' search field, as in the app (not with a dialog open)
	document.addEventListener('keydown', (e) => {
		if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'f'
			|| document.querySelector('dialog[open]') || !document.getElementById('fundus-q')) {
			return;
		}
		e.preventDefault();
		e.stopPropagation();   // not Nextcloud's own search
		const q = document.getElementById('fundus-q');
		q.focus();
		q.select();
	}, true);
	// Enter opens the marked entry; arrow up/down move the marker to the entry above/below
	document.addEventListener('keydown', (e) => {
		const arrow = e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0);
		if ((e.key !== 'Enter' && !arrow) || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
			return;
		}
		const act = document.activeElement;
		// a row of the list itself (or a button in it) may have the focus – e.g. after a click or after
		// MiniMark closed: arrows still move along the list (before they scrolled the window, 1.0.4.81)
		const inList = !!(act && act.closest && act.closest('#fundus-results'));
		if (act && !inList && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(act.tagName) || act.isContentEditable)) {
			return;
		}
		if (inList && !arrow) {
			return;   // Enter on a focused row: the row opens itself
		}
		if (document.querySelector('#fundus dialog[open]') || !document.getElementById('fundus')) {
			return;
		}
		// rows emptied far from the screen (long lists) count too: filled again when reached
		const rows = [...document.querySelectorAll('#fundus-results > li')].filter((li) => li.dataset.path && !li.classList.contains('fx-swipe-gone') && (li.fxParked || li.querySelector('.fundus-hit-link')));
		const cur = rows.find((x) => x.dataset.path === lastOpened) || null;
		if (cur && listCtl) {
			listCtl.unpark(cur);
		}
		const a = cur ? cur.querySelector('.fundus-hit-link.fundus-last') : null;
		if (!arrow) {
			if (a) {
				e.preventDefault();
				a.click();
			}
			return;
		}
		if (!rows.length) {
			return;
		}
		e.preventDefault();
		const i = a ? rows.indexOf(cur) : -1;
		const li = rows[i < 0 ? (arrow > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, i + arrow))];
		if (listCtl) {
			listCtl.unpark(li);
		}
		markLast(li.dataset.path);
		window.FundusRows.show(li, document.querySelector('#fundus .fundus-head'), li === rows[0]);
		if (inList) {
			// the focus goes along, so Enter opens the marked row
			li.querySelector('.fundus-hit-link').focus({ preventScroll: true });
		}
	});

	/** The mail window's mail and what it shows (1.1.2.14): for its share button. */
	const mailView = { data: null, hit: null, shown: null, readOut: '' };

	/** One mail (1.1.1.120): the server fetches it from the mail server; shown like in the app. */
	async function openMail(h) {
		mailView.data = null;
		mailView.hit = h;
		mailView.shown = h;
		const dlg = $('fundus-mail');
		const body = $('fundus-mail-body');
		$('fundus-mail-title').textContent = h.title || h.name;
		body.textContent = tr('Loading …');
		if (!dlg.open) {
			dlg.showModal();
		}
		try {
			const r = await fetch(window.OC.generateUrl('/apps/fundus/api/mail/message') + '?id=' + h.fileId, {
				credentials: 'same-origin', headers: { requesttoken: window.OC.requestToken, Accept: 'application/json' },
			});
			const m = await r.json().catch(() => ({}));
			if (!r.ok) {
				throw new Error(m.error || ('HTTP ' + r.status));
			}
			if (window.FundusMail && window.FundusMail.read) {
				window.FundusMail.read(h.fileId, [h]);   // opened = read: its dot goes (1.1.2.80)
			}
			if (typeValues().includes('unread') && typeValues().includes('mail')) {
				mailView.readOut = h.path;   // leaves the list of unread mails when the mail window closes (1.1.8.24)
			}
			mailView.data = m;
			const headMarks = () => {
				const found = [...body.querySelectorAll('.fx-mail-head .fx-mail-subject, .fx-mail-head .fx-mail-meta')]
					.flatMap((r) => window.FundusMarks.dom(r, state.words.concat(h.marks || [])));
				window.FundusMail.openHead(body);   // a word in a folded head: it opens (1.1.5.2)
				return found;
			};
			const show = () => (mailView.shown = h, window.FundusMail.render(body, m, tr, {
				preferText: state.words.length > 0,   // search words: the text, where they are marked
				attachmentUrl: (id, part) => window.OC.generateUrl('/apps/fundus/api/mail/attachment') + '?id=' + id + '&part=' + encodeURIComponent(part),
				// the head (subject, sender, recipients …) searched too (1.1.2.14, Jo): a word there
				// is in sight at once, so the view stays at the top
				highlight: (pre, t) => {
					headMarks();
					highlightInto(pre, t, h.marks);
				},
				// the HTML view: the search words marked there too, the first one in sight (1.1.2.14)
				highlightHtml: (doc) => {
					const found = window.FundusMarks.dom(doc.body, state.words.concat(h.marks || []));
					if (headMarks().length) {
						return;
					}
					if (found.length) {
						found[0].classList.add('fa-mark-cur');
						const fr = doc.defaultView.frameElement;
						const r = found[0].getBoundingClientRect();
						const b = body.getBoundingClientRect();
						const fy = fr.getBoundingClientRect().top + r.top;
						if (fy > b.bottom - 40) {
							body.scrollTop += fy - b.top - body.clientHeight / 3;
						}
					}
				},
				// PDFs and pictures in this window (1.1.2.14, Jo): "← mail" brings the mail back
				openAttachment: (a, url) => {
					const pdf = /\.pdf$/i.test(a.name) || /pdf/i.test(a.type || '');
					body.textContent = '';
					// the share button of the window now means this attachment
					mailView.shown = { fileId: 0, name: a.name, title: a.name, path: '', type: pdf ? 'pdf' : 'image', mime: a.type,
						url: url + '&view=1', download: url, attachment: m.subject || h.name };
					const bar = document.createElement('div');
					bar.className = 'fm-attbar';
					const back = document.createElement('button');
					back.type = 'button';
					back.className = 'fx-mail-pill';
					back.textContent = '← ' + tr('Back to the mail');
					back.addEventListener('click', show);
					const name = document.createElement('span');
					name.className = 'fm-attname';
					name.textContent = a.name;
					const dl = document.createElement('a');
					dl.className = 'fx-mail-pill';
					dl.href = url;
					dl.download = a.name;
					dl.textContent = tr('Download');
					bar.append(back, name, dl);
					const view = pdf ? document.createElement('iframe') : document.createElement('img');
					view.className = pdf ? 'fm-attpdf' : 'fm-attimg';
					view.src = url + '&view=1';
					if (pdf) {
						view.title = a.name;
					} else {
						view.alt = a.name;
					}
					body.append(bar, view);
					body.scrollTop = 0;
				},
			}));
			show();
		} catch (e) {
			body.textContent = window.FundusMail.error(e, tr);
		}
	}

	/*
	 * A list picture that failed (1.2.3.20, as in the app): what stands in for it shows at once, the
	 * picture is asked for again after 1.5, 4 and 10 s and takes its place when it comes – a picture
	 * asked for while the sign-in was being renewed was refused and stayed missing.
	 */
	function listPic(img, fallback) {
		img.addEventListener('error', () => {
			if (img.fxRetrying || !img.isConnected) {
				return;
			}
			img.fxRetrying = true;
			const url = img.getAttribute('src') || '';
			const fb = fallback();
			img.replaceWith(fb);
			let n = 0;
			const again = () => {
				if (n >= 3 || !url || /^(data|blob):/i.test(url)) {
					return;
				}
				const k = ++n;
				setTimeout(() => {
					const t = new Image();
					t.referrerPolicy = img.referrerPolicy || '';
					t.onload = () => {
						img.src = t.src;
						if (fb.isConnected) {
							fb.replaceWith(img);
						}
					};
					t.onerror = again;
					t.src = url + (url.includes('?') ? '&' : '?') + 'r=' + k;
				}, [1500, 4000, 10000][k - 1]);
			};
			again();
		});
	}

	function renderHit(h) {
		const li = document.createElement('li');
		li.className = 'fundus-hit';
		li.dataset.path = h.path || '';
		li.dataset.thumbKey = [h.fileId, h.mtime, h.thumb || '', h.title || ''].join('|');   // same preview (search)

		const a = document.createElement('a');
		a.className = 'fundus-hit-link';
		if (h.path && h.path === lastOpened) {
			a.classList.add('fundus-last');
		}
		// a hit opened: this search was worth keeping in the history; it stays marked as opened last
		a.addEventListener('click', () => {
			markLast(h.path);
			if (hist) {
				hist.remember(el.q.value);
			}
			learnSoon(h);
		});
		const mm = minimarkHref(h);
		if (h.type === 'album') {
			// An album opens like a folder, inside Fundus (1.1.0.73)
			a.href = '#';
			a.addEventListener('click', (e) => {
				e.preventDefault();
				enterAlbum(h);
			});
		} else if (h.type === 'folder') {
			// A folder opens in Files.
			a.href = window.OC.generateUrl('/apps/files/') + '?dir=' + encodeURIComponent(h.path);
		} else if (mm) {
			// Markdown opens in MiniMark inside Fundus (works in the installed desktop app too).
			// Cmd/Ctrl/Shift/middle click still opens it in its own browser tab.
			a.href = mm;
			a.target = 'fundus-minimark';
			a.title = tr('Open in MiniMark');
			a.addEventListener('click', (e) => {
				if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
					return;
				}
				e.preventDefault();
				mmState.hit = h;
				openMiniMark(mm, h.title || h.name, h.fileId, h.path);
			});
		} else if (h.mail) {
			// a mail of a mail account (1.1.1.120): fetched from the mail server, shown in a dialog
			a.href = '#';
			a.addEventListener('click', (e) => {
				e.preventDefault();
				openMail(h);
			});
		} else if ($('fundus').dataset.insta360 === '1' && (/^(image|video)\/x-insta360$/i.test(String(h.mime || '')) || /\.(insp|insv)$/i.test(String(h.name || '')))) {
			// an Insta360 file (1.2.7.70, Jo): in the 360° viewer on the server – Nextcloud opens it with it; with the
			// viewer's own page (3.1.7) in a window of Fundus, as in the app (1.2.7.77); a middle click: its own tab
			const dir = String(h.path || '').replace(/\/[^/]*$/, '') || '/';
			const embed = $('fundus').dataset.insta360Embed || '';
			a.href = embed ? embed + h.fileId : window.OC.generateUrl('/apps/files/files/' + h.fileId) + '?dir=' + encodeURIComponent(dir) + '&openfile=true';
			if (embed) {
				a.addEventListener('click', (e) => {
					if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
						return;
					}
					e.preventDefault();
					open360(h, embed);
				});
			}
		} else {
			a.href = window.OC.generateUrl('/f/' + h.fileId);
		}

		const badge = document.createElement('span');
		badge.className = 'fundus-badge fundus-badge-' + h.type;
		// a program file: its ending (PY, CPP …), as in the app
		const codeExt = h.type === 'code' ? String(h.name || '').match(/\.([a-z0-9]{1,4})$/i) : null;
		badge.textContent = h.type === 'code' ? (codeExt ? codeExt[1].toUpperCase() : 'CODE') : (TYPE_LABEL[h.type] || '···');
		// Music with a cover (only with the kind "Music & audio" chosen, the server decides; 1.1.0.66):
		// the cover in the place of a clip's picture; when it does not load, the badge
		if ((h.type === 'audio' || h.type === 'album') && h.thumb) {
			li.classList.add('fundus-hit-clip');
			const img = document.createElement('img');
			img.className = 'fundus-thumb';
			img.alt = '';
			img.loading = 'lazy';
			img.src = window.OC.generateUrl('/apps/fundus/api/thumb') + '?id=' + (h.coverId || h.fileId) + '&s=240&v=' + h.mtime + 'a' + (h.cover || '');
			listPic(img, () => badge);
			a.appendChild(favBox(h, img));
		} else if ((h.type === 'image' || h.type === 'video') && h.fileId > 0) {
			// a picture shows itself (1.2.7.77, Jo): Nextcloud's preview – for an Insta360 photo the 360° viewer's own;
			// a video its still too (1.2.7.82/83, Jo); when none comes, the badge
			li.classList.add('fundus-hit-clip');
			const img = document.createElement('img');
			img.className = 'fundus-thumb';
			img.alt = '';
			img.loading = 'lazy';
			const preview = listPreview(h, 240);
			// a video (1.2.7.83): Fundus' own still first (made on the server with ffmpeg – Nextcloud in a snap has
			// none), then Nextcloud's preview; Insta360 files (.insv/.insp) only the 360° viewer's, through Nextcloud
			const own = h.type === 'video' && !/insta360/i.test(String(h.mime || '')) && !/\.(insv|insp)$/i.test(String(h.name || ''));
			const still = window.OC.generateUrl('/apps/fundus/api/still/') + h.fileId + '?v=' + (h.mtime || 0);
			img.src = own ? still : preview;
			// no picture for this one (e.g. HEIC without Imagick): the badge at once; asked again only when it may still
			// come – refused while the sign-in is renewed, or being made by the 360° viewer (1.3.0.2)
			const noPic = () => {
				if (own && img.src.indexOf('/api/still/') >= 0) {
					img.addEventListener('error', noPic, { once: true });
					img.src = preview;
				} else if (img.isConnected) {
					img.replaceWith(badge);
					if (own) {
						window.FundusStills.wait(badge, still, 'fundus-thumb');   // its still may be made any moment
					}
					window.FundusPreviewAgain(badge, own ? [still, preview] : [preview], 'fundus-thumb', !own && h.type === 'video' || /insta360/i.test(String(h.mime || '')) || /\.insp$/i.test(String(h.name || '')));
				}
			};
			img.addEventListener('error', noPic, { once: true });
			a.appendChild(favBox(h, img));
		} else if (h.type === 'clip') {
			li.classList.add('fundus-hit-clip');
			if (h.thumb) {
				const img = document.createElement('img');
				img.className = 'fundus-thumb';
				img.alt = '';
				img.loading = 'lazy';
				// first picture of the clip; one that stayed on the web straight from there
				img.src = /^https?:\/\//i.test(h.thumb) ? h.thumb : window.OC.generateUrl('/apps/fundus/api/thumb') + '?id=' + h.fileId + '&v=' + h.mtime + 'h';
				img.referrerPolicy = 'no-referrer';
				listPic(img, () => miniPage(h, 'fundus-thumb'));
				a.appendChild(favBox(h, img));
			} else {
				a.appendChild(favBox(h, miniPage(h, 'fundus-thumb')));
			}
		} else {
			a.appendChild(favBox(h, badge));
		}

		const body = document.createElement('div');
		body.className = 'fundus-hit-body';

		const title = document.createElement('div');
		title.className = 'fundus-hit-title';
		const DT = window.FundusDocType;
		const head = DT ? DT.heading(h, tr) : (h.title || h.name);   // the subject rather than the file name (1.2.6.45)
		highlightInto(title, head, h.marks);
		privacyMark(title, h);   // a private file, the area unlocked (1.2.7.86)
		body.appendChild(title);

		const meta = document.createElement('div');
		meta.className = 'fundus-hit-meta';
		const parts = h.type === 'album'
			? [h.album.count === 1 ? tr('1 song') : tr('{n} songs', { n: fmtN(h.album.count) }), dirOf(h.path), formatDate(h.mtime)]
			: h.mail
				// a mail (1.1.1.120): sender, account / folder, date
				? [h.mail.from, dirOf(h.path).replace(/^\//, ''), formatDate(h.mtime)]
				: [DT ? DT.place(dirOf(h.path)) : dirOf(h.path), formatDate(h.mtime), h.type === 'folder' ? tr('Folder') : formatSize(h.size)];
		if (h.shared && h.owner) {
			parts.push(tr('shared by {user}', { user: h.owner }));
		}
		if (h.why) {
			parts.push(tr(h.why[0], { msg: h.why[1] }));   // why the contents could not be read
		} else if (h.status === 1) {
			parts.push(tr('name only'));
		} else if (h.status === 2) {
			parts.push(tr('content could not be read'));
		} else if (h.status === 3) {
			parts.push(tr('content follows'));
		}
		meta.textContent = parts.filter(Boolean).join(' · ');
		if (!h.mail && dirOf(h.path)) {
			meta.title = dirOf(h.path);   // the whole path (1.2.6.45)
		}
		if (DT ? DT.nameAdds(h, head) : (h.title && h.title !== h.name && h.type !== 'album')) {
			meta.textContent = h.name + ' · ' + meta.textContent;
		}
		if (window.FundusDocType) {
			window.FundusDocType.mark(meta, h, tr);   // "Rechnung · Apple" (1.2.6.37)
		}

		// a PDF's OCR result (1.1.1.79, Jo): "OCR", in red when it failed – the reason as tip
		if (h.ocr && (h.ocr.s === 'done' || h.ocr.s === 'failed')) {
			const failed = h.ocr.s === 'failed';
			meta.appendChild(document.createTextNode(' · '));
			const o = document.createElement('span');
			o.className = 'fx-ocr' + (failed ? ' fx-ocr-failed' : '');
			// the framed "OCR" of the viewer's button (1.1.1.106, Jo: easier to see)
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge';
			b.textContent = 'OCR';
			o.appendChild(b);
			if (failed) {
				o.appendChild(document.createTextNode(' ' + tr('failed')));
			}
			o.title = failed ? (h.ocr.why || tr('OCR failed')) : tr('Text recognised by OCR');
			meta.appendChild(o);
		}
		// a mail with attachments (1.1.2.14): a framed paper clip – the same frame and place as "OCR"
		if (h.mail && h.mail.att && window.FundusMail && window.FundusMail.icon) {
			if (meta.textContent !== '') {
				meta.appendChild(document.createTextNode(' · '));
			}
			const o = document.createElement('span');
			o.className = 'fx-ocr fx-att';
			o.title = tr('Has attachments');
			const b = document.createElement('span');
			b.className = 'fx-ocr-badge fx-att-badge';
			b.setAttribute('role', 'img');
			b.setAttribute('aria-label', o.title);
			b.appendChild(window.FundusMail.icon('clip', 12));
			o.appendChild(b);
			meta.appendChild(o);
		}
		body.appendChild(meta);

		if (h.snippet) {
			const sn = document.createElement('div');
			sn.className = 'fundus-hit-snippet';
			highlightInto(sn, h.snippet, h.marks);
			body.appendChild(sn);
		}

		if (h.tags && h.tags.length) {
			const tags = document.createElement('div');
			tags.className = 'fundus-tags';
			h.tags.forEach((t) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'fundus-tag';
				b.textContent = t;
				b.title = tr('Show only this tag');
				b.addEventListener('click', (ev) => {
					ev.preventDefault();
					ev.stopPropagation();
					el.tag.value = t;
					clearUi();
					search(false);
				});
				tags.appendChild(b);
			});
			body.appendChild(tags);
		}

		a.appendChild(body);
		if (h.fileId > 0 && (h.type === 'image' || h.type === 'video')) {
			a.appendChild(infoButton(h));
		}
		if (h.fileId > 0 && h.type !== 'folder') {
			a.appendChild(shareButton(h));
		}
		// no star at the right edge any more (1.1.1.81, Jo): the star on the picture does it, for albums too
		const dot = window.FundusMail && window.FundusMail.unreadDot ? window.FundusMail.unreadDot(h, tr) : null;
		if (dot) {
			a.appendChild(dot);   // a mail not read yet (1.1.2.80)
		}
		li.appendChild(a);
		// A clip: drag the row to the left (mouse or finger) to delete it, after asking (as in the app)
		// a mail too, when the user allows it in the personal settings (1.1.2.23): into the mail server's trash
		let swipe = null;
		if (window.FundusSwipe && window.FundusMail.deletable(h)) {
			swipe = window.FundusSwipe(li, a, window.FundusMail.swipeOpts(h, tr, () => deleteClip(h), () => deleteClip(Object.assign({}, h, { toSpam: true })), folderEmpty));
		}
		// the properties by a long press, "…" or a right click; with a mouse also bin and spam as buttons (1.2.7.12)
		if (window.FundusCardActs) {
			const props = h.fileId > 0 && h.type !== 'folder' && h.type !== 'album' ? () => window.FundusPropsOpen && window.FundusPropsOpen(h) : null;
			window.FundusCardActs(li, a, { props, swipe, tr });
		}
		return li;
	}

	/**
	 * Clips just deleted (path → time): an answer that was under way while deleting must not bring
	 * them back into the list (as in the app).
	 */
	const justDeleted = new Map();
	function withoutDeleted(data) {
		const now = Date.now();
		justDeleted.forEach((t, p) => {
			if (t > 0 && now - t > 120000) {   // 0: still waiting to be deleted
				justDeleted.delete(p);
			}
		});
		if (!justDeleted.size || !Array.isArray(data.hits)) {
			return data;
		}
		const hits = data.hits.filter((h) => !justDeleted.has(h.path));
		return Object.assign({}, data, { hits, total: Math.max(0, (data.total || 0) - (data.hits.length - hits.length)) });
	}

	/**
	 * Delete confirmed: the clip leaves the list at once (and stays out of every refresh); Nextcloud
	 * moves it into the trash bin in the background. Only if that really fails does it come back,
	 * with a message (as in the app).
	 */
	/** A folder to delete by a swipe: empty? Else the reason in a message (1.2.3.34, as in the app). */
	async function folderEmpty(h) {
		try {
			const r = await api('/api/folder/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: h.path, check: '1' }) });
			if (r && r.empty) {
				return true;
			}
			notice(window.FundusMail.folderError(new Error('not empty'), tr));
		} catch (err) {
			notice(tr('Could not delete: {err}', { err: (h.title || h.name) + ' – ' + window.FundusMail.folderError(err, tr) }));
		}
		return false;
	}

	function deleteClip(h) {
		justDeleted.set(h.path, 0);   // out of the list until it is done
		delQ.last = Date.now();
		delQ.list.push(h);
		runDeletes();
		return true;
	}

	/**
	 * Clips to delete, one after the other: the next can be deleted at once (the row is gone), and
	 * none is lost while an earlier one is still being moved into the trash bin – also several
	 * in quick succession. One message at the end.
	 */
	const delQ = { list: [], busy: false, now: null, done: [], last: 0 };
	async function runDeletes() {
		if (delQ.busy) {
			return;   // the running one takes it next
		}
		delQ.busy = true;
		while (delQ.list.length) {
			const h = delQ.list.shift();
			delQ.now = h;
			try {
				// into the spam folder (swipe to the right, 1.1.2.26), into the trash, or a clip into Nextcloud's bin
				await (h.toSpam ? api('/api/mail/spam', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: h.fileId }) }) : h.mail ? api('/api/mail/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: h.fileId }) })
					: h.type === 'folder' ? api('/api/folder/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: h.path }) }) : deleteFile(h));
				justDeleted.set(h.path, Date.now());   // a refresh may still find it for a moment
				delQ.done.push(h);
			} catch (err) {
				justDeleted.delete(h.path);
				notice(tr(h.toSpam ? 'Could not move to spam: {err}' : 'Could not delete: {err}', { err: (h.title || h.name) + ' – ' + (h.toSpam ? window.FundusMail.spamError(err, tr) : h.mail ? window.FundusMail.trashError(err, tr) : h.type === 'folder' ? window.FundusMail.folderError(err, tr) : err.message) }));
				search(false);   // back into the list
			}
		}
		delQ.busy = false;
		delQ.now = null;
		delQ.last = Date.now();
		const n = delQ.done.length;
		if (n) {
			notice(window.FundusMail.doneText(delQ.done, tr));
			delQ.done = [];
		}
	}
	// leaving while some are still waiting: they are deleted all the same (js/swipe.js, 1.2.7.101)
	window.FundusLeave(delQ, (h) => {
		const head = { requesttoken: token(), 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' };
		const post = (path, data) => [window.OC.generateUrl('/apps/fundus' + path), { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head), body: JSON.stringify(data) }];
		return h.toSpam ? post('/api/mail/spam', { id: h.fileId }) : h.mail ? post('/api/mail/delete', { id: h.fileId })
			: h.type === 'folder' ? post('/api/folder/delete', { path: h.path })
				: [$('fundus').dataset.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/'), { method: 'DELETE', headers: head }];
	});


	/**
	 * WebDAV DELETE: Nextcloud puts the file into the trash bin (restorable there). Slow or flaky
	 * network or 423 (still being moved): again after a moment; a stale security token: a fresh one.
	 * 404: already gone (an earlier attempt got through, only its answer was lost).
	 */
	async function deleteFile(h) {
		const root = $('fundus');
		const url = root.dataset.dav + '/' + h.path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
		const del = async (tok) => {
			const ctrl = window.AbortController ? new AbortController() : null;
			const timer = ctrl ? setTimeout(() => ctrl.abort(), 120000) : null;
			try {
				return await fetch(url, { method: 'DELETE', credentials: 'same-origin', cache: 'no-store', headers: { requesttoken: tok, 'OCS-APIREQUEST': 'true', 'X-Requested-With': 'XMLHttpRequest' }, signal: ctrl ? ctrl.signal : undefined });
			} catch (e) {
				return { ok: false, status: 0 };
			} finally {
				clearTimeout(timer);
			}
		};
		const fresh = async () => {
			try {
				const t = await (await fetch(window.OC.generateUrl('/csrftoken'), { credentials: 'same-origin', cache: 'no-store' })).json();
				if (t && t.token) {
					window.OC.requestToken = t.token;
					return t.token;
				}
			} catch (e) {
				// stays as it is
			}
			return token();
		};
		let r = await del(token());
		let authTries = 0;
		for (let i = 0; i < 12 && !r.ok && r.status !== 404; i++) {
			if (r.status === 412 || r.status === 401) {
				if (++authTries > 2) {
					break;
				}
				r = await del(await fresh());
			} else if (r.status === 0 || r.status === 423) {
				// 0: the network; 423 "locked": an earlier attempt is still moving it into the trash
				await new Promise((ok) => setTimeout(ok, 2500));
				r = await del(token());
			} else {
				break;
			}
		}
		if (!r.ok && r.status !== 404) {
			throw new Error(r.status ? 'HTTP ' + r.status : tr('no connection'));
		}
	}


	// ------------------------------------------------------------- MiniMark

	let swipeBack = null;   // swipe back out of MiniMark (js/swipe.js)

	/** MiniMark runs in a large window over the Fundus page (an iframe, same server). */
	const mmState = { url: '', after: null, id: 0 };

