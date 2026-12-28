//@@ collect.js – one mail: show, swipe, delete
	/**
	 * One mail from a mail account (1.1.1.120), as the server fetched it from the mail server:
	 * subject, sender, recipients, date, account and folder, its attachments (a tap downloads one,
	 * opts.attachmentUrl(id, part)), then the text – the HTML version in a sandboxed frame without scripts and without
	 * anything loaded from outside (the server put a policy into it), or the plain text. With both,
	 * a switch "HTML | Text". Both the app's viewer and the Fundus page. opts.highlight(node, text):
	 * the plain text with the search words marked.
	 */
	// outlined icons as in the viewer bar (1.1.1.127): paper clip, picture
	const MAIL_ICONS = {
		clip: '<path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
		chevron: '<path d="M6 9l6 6 6-6"/>',
		picture: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.6" cy="9.6" r="1.7"/><path d="M21 15.5l-4.6-4.6a1.6 1.6 0 0 0-2.3 0L5.5 19.5"/>',
	};
	const mailIcon = (name, size) => {
		const ns = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', String(size || 16));
		svg.setAttribute('height', String(size || 16));
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '1.8');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		svg.classList.add('fx-mail-ico');
		svg.innerHTML = MAIL_ICONS[name] || '';
		return svg;
	};
	const FundusMail = window.FundusMail = {
		/** An outlined icon (clip, picture) – also for the lists: a mail with attachments. */
		icon: mailIcon,
		/**
		 * A word found in a folded head (1.1.5.2): the head opens, so the mark is in sight. Called by the
		 * find code of the app and of the Nextcloud page after marking the head.
		 */
		openHead(root) {
			(root || document).querySelectorAll('.fx-mail-head.fx-folded').forEach((h) => {
				if (h.querySelector('.fx-mail-meta mark')) {
					h.classList.remove('fx-folded');
					const b = h.querySelector('.fx-mail-fold');
					if (b) {
						b.setAttribute('aria-expanded', 'true');
					}
				}
			});
		},
		/**
		 * The dot of a mail not read yet (1.1.2.80, Jo): orange as MiniMark's "changed" dot, top right in its
		 * card – both lists. null for a read mail.
		 */
		unreadDot(h, tr) {
			if (!h || !h.mail || !h.mail.unread) {
				return null;
			}
			const d = document.createElement('span');
			d.className = 'fx-unread';
			d.dataset.fid = String(h.fileId);
			d.title = tr ? tr('Not read yet') : '';
			return d;
		},
		/** Opened = read: the dot goes at once, everywhere it shows; the list's data says so too. */
		read(fileId, hits) {
			document.querySelectorAll('.fx-unread[data-fid="' + String(Number(fileId)) + '"]').forEach((n) => n.remove());
			(hits || []).forEach((x) => {
				if (x && x.mail && Number(x.fileId) === Number(fileId)) {
					x.mail.unread = false;
				}
			});
		},
		render(box, m, tr, opts) {
			opts = opts || {};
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
			const who = (list) => (list || []).map((a) => (a.name ? a.name + ' <' + a.mail + '>' : a.mail)).join(', ');
			const wrap = el('div', 'fx-mail');
			const head = el('div', 'fx-mail-head');
			// The head folds (1.1.5.2, Jo): subject and a short line (sender · date) stay; recipients, copy
			// and account show when open. Tap the subject line or the arrow; the choice is kept for every
			// mail (this browser).
			const FOLD_KEY = 'fundus.mail.headFolded';
			let folded = false;
			try {
				folded = localStorage.getItem(FOLD_KEY) === '1';
			} catch (e) { /* private mode */ }
			const top = el('div', 'fx-mail-top');
			top.appendChild(el('h2', 'fx-mail-subject', m.subject || '–'));
			const fold = el('button', 'fx-mail-fold');
			fold.type = 'button';
			fold.title = tr('Show or hide the mail head');
			fold.setAttribute('aria-label', fold.title);
			fold.appendChild(mailIcon('chevron', 18));
			top.appendChild(fold);
			head.appendChild(top);
			const setFold = (on, keep) => {
				head.classList.toggle('fx-folded', on);
				fold.setAttribute('aria-expanded', on ? 'false' : 'true');
				if (keep) {
					try {
						localStorage.setItem(FOLD_KEY, on ? '1' : '0');
					} catch (e) { /* private mode */ }
				}
			};
			top.addEventListener('click', (e) => {
				if (window.getSelection && String(window.getSelection()).length && e.target !== fold && !fold.contains(e.target)) {
					return;   // selecting the subject to copy it does not fold
				}
				setFold(!head.classList.contains('fx-folded'), true);
			});
			const firstFrom = (m.from || [])[0];
			const sumDate = m.date ? new Date(m.date * 1000).toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
			const sum = el('div', 'fx-mail-sum', [firstFrom ? (firstFrom.name || firstFrom.mail) : '', sumDate].filter(Boolean).join(' · '));
			sum.addEventListener('click', () => setFold(false, true));
			head.appendChild(sum);
			const rows = [[tr('Sender'), who(m.from)], [tr('Recipients'), who(m.to)], [tr('Copy to'), who(m.cc)],
				[tr('Date'), m.date ? new Date(m.date * 1000).toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''],
				[tr('Account'), (m.account || '') + (m.folder ? ' · ' + m.folder : '')]];
			const dl = el('dl', 'fx-mail-meta');
			rows.forEach(([k, v]) => {
				if (v) {
					dl.appendChild(el('dt', '', k));
					dl.appendChild(el('dd', '', v));
				}
			});
			head.appendChild(dl);
			setFold(folded, false);
			if (m.attachments && m.attachments.length) {
				const at = el('div', 'fx-mail-att');
				m.attachments.forEach((a) => {
					const kb = a.size > 0 ? ' (' + (a.size >= 1048576 ? (a.size / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(a.size / 1024)) + ' KB') + ')' : '';
					let pill;
					if (a.part && opts.attachmentUrl) {
						// a tap downloads it the browser's own way, fetched from the mail server now (1.1.1.124)
						pill = el('a', 'fx-mail-pill fx-mail-attone');
						// PDFs and pictures open in a new browser tab, everything else downloads (1.1.1.128, Jo)
						const view = /\.(pdf|png|jpe?g|gif|webp)$/i.test(a.name || '') || /^(application\/pdf|image\/(png|jpe?g|gif|webp))$/i.test(a.type || '');
						const url = opts.attachmentUrl(m.id, a.part);
						pill.href = url + (view ? '&view=1' : '');
						if (view) {
							pill.target = '_blank';
							pill.rel = 'noopener';
							pill.title = tr('Open');
							if (opts.openAttachment) {
								// the page's own viewer (1.1.1.132): the link stays for a new tab (Cmd-click, long press)
								pill.addEventListener('click', (e) => {
									if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
										return;
									}
									e.preventDefault();
									opts.openAttachment(a, url);
								});
							}
						} else {
							pill.setAttribute('download', a.name);
							pill.title = tr('Download');
						}
					} else {
						pill = el('span', 'fx-mail-pill fx-mail-attone');
					}
					pill.append(mailIcon('clip'), el('span', '', a.name + kb));
					at.appendChild(pill);
				});
				head.appendChild(at);
			}
			wrap.appendChild(head);
			const body = el('div', 'fx-mail-body');
			let watch = null;
			const pictures = { on: !!m.imagesAuto };   // pictures from the internet: loaded (stays when switching)
			const showText = () => {
				body.textContent = '';
				if (watch) {
					watch.disconnect();
				}
				const pre = el('pre', 'fx-mail-text');
				if (opts.highlight) {
					opts.highlight(pre, m.text || '');
				} else {
					pre.textContent = m.text || '';
				}
				FundusMail.linkify(pre);
				// the find bar writes the text anew (with its marks): the links again (1.1.1.124)
				watch = new MutationObserver(() => {
					watch.disconnect();
					FundusMail.linkify(pre);
					watch.observe(pre, { childList: true });
				});
				watch.observe(pre, { childList: true });
				body.appendChild(pre);
				return pre;
			};
			const showHtml = () => {
				body.textContent = '';
				const fr = document.createElement('iframe');
				fr.className = 'fx-mail-frame';
				// The mail's own scripts never run. Before 1.2.4.2 that was the sandbox alone (no allow-scripts) –
				// but Safari then ran none of Fundus' own listeners in the frame either: a pinch over an HTML
				// mail zoomed the whole app (Jo), links, the height and the scroll guard below were dead there.
				// Now the frame may run Fundus' listeners, and the mail's scripts are stopped by the policy at
				// the very top of the document the server builds (MailService::safeHtml: default-src 'none',
				// so no script of any kind – inline, handler attribute or javascript: link) after it has
				// already taken scripts, handlers and javascript: links out; the page's own policy applies
				// too. Without that policy at the top (anything not built by safeHtml) the old sandbox stays.
				// No allow-forms, no allow-top-navigation: the mail can neither send forms nor lead the app away.
				const guarded = /^<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';/.test(m.html);
				fr.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox' + (guarded ? ' allow-scripts' : ''));
				fr.setAttribute('referrerpolicy', 'no-referrer');
				fr.setAttribute('aria-label', m.subject || '');
				// A mail wider than the window (newsletters with a fixed width) is made smaller until it
				// fits, like mail apps do – before, it was cut off on the right and could not be zoomed out
				// (1.1.1.124). The frame gets the height of what it shows.
				const fit = () => {
					try {
						const d = fr.contentDocument;
						if (!d || !d.documentElement || !d.body) {
							return;
						}
						const html = d.documentElement;
						const b = d.body;
						b.style.transform = '';
						b.style.width = '';
						html.style.overflowX = '';
						// the frame never scrolls on its own (1.1.2.27, Jo: on the iPhone the head stayed and
						// the end of the mail could not be reached – the frame had scrolled inside itself
						// after its content grew): it is as tall as its content, the view scrolls
						html.style.overflowY = 'hidden';
						const avail = fr.clientWidth;
						const w = Math.max(html.scrollWidth, b.scrollWidth);
						const h = html.scrollHeight;
						if (avail > 0 && w > avail + 2) {
							const r = avail / w;
							const mx = parseFloat(d.defaultView.getComputedStyle(b).marginLeft) || 0;
							b.style.width = (w - 2 * mx) + 'px';
							b.style.transformOrigin = '0 0';
							b.style.transform = 'scale(' + r + ')';
							html.style.overflowX = 'hidden';
							fr.style.height = Math.max(120, Math.ceil(h * r) + 4) + 'px';
						} else {
							fr.style.height = Math.max(120, h + 4) + 'px';
						}
					} catch (e) {
						fr.style.height = '70vh';
					}
				};
				const refit = () => {
					clearTimeout(fr._fit);
					fr._fit = setTimeout(fit, 120);
				};
				// pictures from the internet (1.1.1.125): the server gave their addresses as data-fx-src /
				// data-fx-bg (fetched through Fundus); they load at once or after a tap on the button
				const loadPictures = () => {
					try {
						const d = fr.contentDocument;
						d.querySelectorAll('[data-fx-src]').forEach((n) => {
							n.setAttribute('src', n.getAttribute('data-fx-src'));
							n.removeAttribute('data-fx-src');
						});
						d.querySelectorAll('[data-fx-bg]').forEach((n) => {
							n.setAttribute('background', n.getAttribute('data-fx-bg'));
							n.removeAttribute('data-fx-bg');
						});
						d.querySelectorAll('img').forEach((i) => i.addEventListener('load', refit));
					} catch (e) {
						// the frame is gone
					}
				};
				// The frame takes its height as soon as the mail's text is there – not only when every
				// picture has loaded ("load" can take seconds; meanwhile the frame was 200 px high and
				// scrolled inside itself: the header stayed, the end could not be reached – 1.1.2.27, Jo).
				// Any later growth (pictures, fonts, tables laid out late): the frame follows.
				let watched = null;
				const watch = () => {
					try {
						const d = fr.contentDocument;
						if (!d || !d.body || d === watched || !/srcdoc/.test(d.URL)) {
							return !!d && d === watched;
						}
						watched = d;
						if (opts.frameReady) {
							opts.frameReady(fr);   // the page may hook into the mail's document now (app: no page zoom)
						}
						fit();
						if (window.ResizeObserver) {
							new ResizeObserver(refit).observe(d.body);
						}
						if (d.fonts && d.fonts.ready) {
							d.fonts.ready.then(refit, () => {});
						}
						// a mail made smaller to fit keeps its full height inside: it must never be
						// scrolled there (the page around it scrolls)
						d.defaultView.addEventListener('scroll', () => {
							const se = d.scrollingElement;
							if (se && (se.scrollTop || se.scrollLeft)) {
								se.scrollTop = 0;
								se.scrollLeft = 0;
							}
						});
						return true;
					} catch (e) {
						return false;
					}
				};
				let early = 0;
				const watchEarly = () => {
					if (!watch() && fr.isConnected && ++early < 200) {
						setTimeout(watchEarly, 50);
					}
				};
				setTimeout(watchEarly, 0);
				fr.addEventListener('load', () => {
					watch();
					try {
						fr.contentDocument.querySelectorAll('img').forEach((i) => i.addEventListener('load', refit));
					} catch (e) {
						// nothing to watch
					}
					// a link in the mail: where the page wants it (the app: inside the app, 1.1.2.19); the
					// address goes over as it stands – the page decides what it may become
					if (opts.openLink) {
						try {
							fr.contentDocument.addEventListener('click', (e) => {
								const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
								if (a && opts.openLink(a.href)) {
									e.preventDefault();
								}
							}, true);
						} catch (e) {
							// the frame is gone
						}
					}
					if (pictures.on) {
						loadPictures();
					}
					fit();
					setTimeout(fit, 300);
					// search words marked here too, the find bar works in the HTML view (1.1.1.137)
					if (opts.highlightHtml) {
						try {
							const d = fr.contentDocument;
							const st = d.createElement('style');
							st.textContent = 'mark.fx-dm{background:#ffe066;color:inherit;border-radius:2px;padding:0 1px}mark.fx-dm.fa-mark-cur{background:#ff9f1a;outline:2px solid #ff9f1a}';
							(d.head || d.documentElement).appendChild(st);
							opts.highlightHtml(d);
						} catch (e) {
							// the frame is gone
						}
					}
				});
				if (m.images > 0 && !pictures.on) {
					const bar = el('div', 'fx-mail-pics');
					const bP = el('button', 'fx-mail-pill');
					bP.append(mailIcon('picture'), el('span', '', tr('Load pictures from the internet ({n})', { n: m.images })));
					bP.type = 'button';
					bP.title = tr('The sender then learns that you opened the mail.');
					bP.addEventListener('click', () => {
						pictures.on = true;
						m.picsLoaded = true;
						bar.remove();
						loadPictures();
					});
					bar.appendChild(bP);
					body.appendChild(bar);
				}
				const onResize = () => {
					if (!fr.isConnected) {
						window.removeEventListener('resize', onResize);
						return;
					}
					clearTimeout(fr._fit);
					fr._fit = setTimeout(fit, 150);
				};
				window.addEventListener('resize', onResize);
				fr.srcdoc = m.html;
				body.appendChild(fr);
			};
			let textNode = null;
			if (m.html && m.text) {
				const sw = el('div', 'fx-mail-switch');
				const bH = el('button', 'fx-mail-sw', 'HTML');
				const bT = el('button', 'fx-mail-sw', tr('Text'));
				bH.type = 'button';
				bT.type = 'button';
				const pick = (html) => {
					m.shown = html ? 'html' : 'text';   // for sending / printing what is seen (1.1.1.133)
					bH.classList.toggle('fx-on', html);
					bT.classList.toggle('fx-on', !html);
					if (html) {
						showHtml();
						textNode = null;
					} else {
						textNode = showText();
					}
					if (opts.onText) {
						opts.onText(textNode);
					}
				};
				bH.addEventListener('click', () => pick(true));
				bT.addEventListener('click', () => pick(false));
				sw.append(bH, bT);
				head.appendChild(sw);
				wrap.appendChild(body);
				// with search words: the text, where they are marked; otherwise the mail as it looks
				// the view chosen in the personal settings (1.1.1.131); 'auto': HTML, after a search the text
				pick(m.view === 'html' ? true : m.view === 'text' ? false : !opts.preferText);
			} else {
				wrap.appendChild(body);
				if (m.html) {
					showHtml();
				} else {
					textNode = showText();
				}
				if (opts.onText) {
					opts.onText(textNode);
				}
			}
			box.textContent = '';
			box.appendChild(wrap);
			return wrap;
		},
		/**
		 * Web addresses in a plain-text mail as links that open in the browser (1.1.1.124). Works on
		 * the text as it is shown, marks of search words included (a link may hold several).
		 */
		linkify(pre) {
			const full = pre.textContent;
			const re = /\b(?:https?:\/\/|www\.)[^\s<>"'\[\]{}|\\^`]+/gi;
			const found = [];
			let mm;
			while ((mm = re.exec(full)) !== null) {
				let url = mm[0];
				// punctuation at the end belongs to the sentence; a closing bracket only if it opens in the link
				while (/[.,;:!?'")\]]$/.test(url)) {
					if (url.endsWith(')') && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) {
						break;
					}
					url = url.slice(0, -1);
				}
				if (url.length > 8) {
					found.push([mm.index, mm.index + url.length, url]);
				}
			}
			// from the end, so the places before stay valid
			for (let i = found.length - 1; i >= 0; i--) {
				const [from, to, url] = found[i];
				const range = document.createRange();
				let pos = 0;
				let started = false;
				const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
				let n;
				while ((n = walker.nextNode())) {
					const len = n.nodeValue.length;
					if (!started && from < pos + len) {
						range.setStart(n, from - pos);
						started = true;
					}
					if (started && to <= pos + len) {
						range.setEnd(n, to - pos);
						break;
					}
					pos += len;
				}
				if (!started) {
					continue;
				}
				const a = document.createElement('a');
				a.href = /^www\./i.test(url) ? 'https://' + url : url;
				a.target = '_blank';
				a.rel = 'noopener noreferrer';
				a.className = 'fx-mail-link';
				a.appendChild(range.extractContents());
				range.insertNode(a);
			}
		},
		/**
		 * A mail as one web page (1.1.1.133) – to send, save or print: its header (subject, sender,
		 * recipients, date, account, attachment names) above the view shown (HTML or text). Pictures
		 * go in as data, so the page works anywhere; pictures from the internet only if loaded.
		 */
		async page(m, tr) {
			const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
			const who = (list) => (list || []).map((a) => (a.name ? a.name + ' <' + a.mail + '>' : a.mail)).join(', ');
			const date = m.date ? new Date(m.date * 1000).toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
			const rows = [[tr('Sender'), who(m.from)], [tr('Recipients'), who(m.to)], [tr('Copy to'), who(m.cc)], [tr('Date'), date],
				[tr('Account'), (m.account || '') + (m.folder ? ' · ' + m.folder : '')],
				[tr('Attachments'), (m.attachments || []).map((a) => a.name).join(', ')]];
			const head = '<div style="font:14px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#222;border-bottom:1px solid #ccc;margin:0 0 14px;padding:0 0 10px">'
				+ '<h1 style="font-size:20px;margin:0 0 8px">' + esc(m.subject || '–') + '</h1><table style="border-collapse:collapse">'
				+ rows.filter((r) => r[1]).map((r) => '<tr><td style="color:#777;padding:1px 14px 1px 0;vertical-align:top">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('')
				+ '</table></div>';
			const title = esc(m.subject || 'Mail');
			const useHtml = !!m.html && m.shown !== 'text' && !(m.view === 'text' && !m.shown);
			if (!useHtml) {
				return { name: m.subject || 'Mail', html: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + title + '</title></head><body style="margin:16px">' + head
					+ '<pre style="white-space:pre-wrap;word-break:break-word;font:14px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;margin:0">' + esc(m.text || '') + '</pre></body></html>' };
			}
			const doc = new DOMParser().parseFromString(m.html, 'text/html');
			const pics = !!(m.imagesAuto || m.picsLoaded);
			doc.querySelectorAll('[data-fx-src]').forEach((n) => {
				if (pics) {
					n.setAttribute('src', n.getAttribute('data-fx-src'));
				}
				n.removeAttribute('data-fx-src');
			});
			doc.querySelectorAll('[data-fx-bg]').forEach((n) => {
				if (pics) {
					n.setAttribute('background', n.getAttribute('data-fx-bg'));
				}
				n.removeAttribute('data-fx-bg');
			});
			const asData = async (u) => {
				try {
					const r = await fetch(u, { credentials: 'same-origin' });
					if (!r.ok) {
						return null;
					}
					const b = await r.blob();
					if (b.size > 5 * 1024 * 1024) {
						return null;
					}
					return await new Promise((res) => {
						const fr = new FileReader();
						fr.onload = () => res(String(fr.result));
						fr.onerror = () => res(null);
						fr.readAsDataURL(b);
					});
				} catch (e) {
					return null;
				}
			};
			const jobs = [];
			doc.querySelectorAll('img[src], [background]').forEach((n) => {
				const at = n.hasAttribute('src') && n.tagName === 'IMG' ? 'src' : 'background';
				const u = n.getAttribute(at) || '';
				if (u && !/^data:/i.test(u)) {
					jobs.push(asData(u).then((d) => {
						if (d) {
							n.setAttribute(at, d);
						} else {
							n.removeAttribute(at);
						}
					}));
				}
			});
			await Promise.all(jobs);
			doc.querySelectorAll('base').forEach((b) => b.remove());   // links: as they are, not into a new tab
			const t = doc.createElement('title');
			t.textContent = m.subject || 'Mail';
			doc.head.appendChild(t);
			doc.body.insertAdjacentHTML('afterbegin', head);
			return { name: m.subject || 'Mail', html: '<!DOCTYPE html>' + doc.documentElement.outerHTML };
		},
		/** Swipe to delete (1.1.2.23): the same gesture as for clips, with its own words. */
		swipeWords(h, tr) {
			const ask = h.mail ? 'Delete mail?' : h.type === 'clip' ? 'Delete clip?' : h.type === 'folder' ? 'Delete folder?' : 'Delete file?';
			return { label: tr('Delete'), ask: tr(ask), cancel: tr('Cancel') };
		},
		/**
		 * May this row be swiped: a mail that may be deleted or moved to spam; since 1.2.3.34 (Jo) every
		 * document and folder of one's own (the server says del) – never one someone else shared, never
		 * an album. A clip of an older answer without del: as before.
		 */
		deletable(h) {
			if (h.mail) {
				return !!(h.mail.del || h.mail.spam);
			}
			return h.type !== 'album' && (h.del === true || (h.type === 'clip' && h.del !== false && !h.shared));
		},
		/** Why a folder could not be deleted, in words for people (1.2.3.34). */
		folderError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/not empty/.test(s)) {
				return tr('Only empty folders can be deleted.');
			}
			if (/not yours/.test(s)) {
				return tr('This folder belongs to someone else and cannot be deleted here.');
			}
			return s;
		},
		/**
		 * The options for FundusSwipe of one row (one door for the app and the Nextcloud page):
		 * left = delete (clips; mails when allowed), right = into the spam folder (mails whose
		 * account has one, 1.1.2.26). onDelete/onSpam: what the page does then.
		 */
		swipeOpts(h, tr, onDelete, onSpam, folderEmpty) {
			const o = FundusMail.swipeWords(h, tr);
			if (!h.mail || h.mail.del) {
				// a folder only when it is empty (1.2.3.34, Jo): asked first – not empty: the page says so,
				// the row springs back (the server checks again when it deletes)
				o.onDelete = h.type === 'folder' && folderEmpty
					? () => Promise.resolve(folderEmpty(h)).then((ok) => (ok ? onDelete() : false))
					: onDelete;
			}
			if (h.mail && h.mail.spam) {
				o.right = { label: tr('Spam'), ask: tr('Move mail to spam?'), onAction: onSpam };
			}
			return o;
		},
		/** Why a mail could not be moved to spam, in words for people. */
		spamError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/no spam folder/.test(s)) {
				return tr('No spam folder is chosen for this account (personal settings).');
			}
			if (/already in spam/.test(s)) {
				return tr('The mail is already in the spam folder.');
			}
			return FundusMail.error(err, tr);
		},
		/** Why a mail could not be deleted, in words for people. */
		trashError(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/no trash folder/.test(s)) {
				return tr('The mail server has no trash folder – the mail stays.');
			}
			if (/already in trash/.test(s)) {
				return tr('The mail is already in the trash folder of the mail server – delete it for good in your mail program.');
			}
			if (/mail delete off/.test(s)) {
				return tr('Deleting mails is switched off in the personal settings.');
			}
			return FundusMail.error(err, tr);
		},
		/** The message after deleting: clips are in Nextcloud's trash bin, mails in the mail server's. */
		doneText(done, tr) {
			const mails = done.filter((h) => h.mail).length;
			const n = done.length;
			if (done.every((h) => h.toSpam)) {
				return n === 1 ? tr('“{name}” is in the spam folder.', { name: done[0].title || done[0].name }) : tr('{n} mails are in the spam folder.', { n });
			}
			if (n === 1) {
				const name = done[0].title || done[0].name;
				return mails ? tr('“{name}” is in the trash folder of the mail server.', { name }) : tr('“{name}” is in the trash bin.', { name });
			}
			if (mails === n) {
				return tr('{n} mails are in the trash folder of the mail server.', { n });
			}
			return mails ? tr('{n} entries are in the trash.', { n })
				: done.every((h) => h.type === 'clip') ? tr('{n} clips are in the trash bin.', { n }) : tr('{n} entries are in the trash bin.', { n });
		},
		/** The message the server gave for a failed fetch, in words for people. */
		error(err, tr) {
			const s = String(err && err.message ? err.message : err || '');
			if (/gone/.test(s)) {
				return tr('This mail is no longer on the mail server.');
			}
			if (/imap login/.test(s)) {
				return tr('The mail server refused the sign-in – check the account in the personal settings.');
			}
			if (/imap connect/.test(s)) {
				return tr('The mail server cannot be reached at the moment.');
			}
			if (/not allowed/.test(s)) {
				return tr('E-mail accounts are switched off by the administrator.');
			}
			// the reason in short, so that it can be told apart (1.1.8.32): "HTTP 401", "network" …
			return tr('The mail could not be loaded.') + (/^(HTTP \d+|network)$/.test(s) ? ' (' + s + ')' : '');
		},
	};

