/*
 * Fundus bookmarklet ("Collect in Fundus"). The server turns this file into a javascript: link
 * (comments and line breaks removed, __URL__ = Fundus' receiving address on this server).
 * Runs on the page being read: takes address, title, the marked text and the page as it is shown
 * (also behind a paywall the reader is signed in to) and sends them to Fundus like a filled-in
 * form, in a small window (or a tab). No talking between the windows: many pages and Nextcloud
 * cut that link off for security. Only plain browser JavaScript, no // comments, every statement
 * ends with a semicolon (the line breaks go).
 * An article split into pages (Golem "…-2.html", "?page=2", "/seite-2/"): its further pages of
 * the same site are loaded here too – signed in, like the page itself – and sent along.
 * The same code runs in the iPhone/iPad shortcut ("Run JavaScript on web page", which hands over a
 * function completion): there no window may be opened – the form goes in the same tab, and Fundus
 * goes back to the article (its address is sent along) when the dialog closes.
 */
(function () {
	var U = '__URL__';
	var MAXP = 10;
	var LIMIT = 7000000;
	var sel = '';
	try {
		sel = String(window.getSelection()).trim();
	} catch (e) {}
	var junkSel = 'script,style,noscript,iframe,svg,template,canvas,video,audio,object,embed,link,meta[http-equiv]';
	/* Tables embedded from Datawrapper are frames (often behind a consent box, in a <noscript>):
	   a marker with their address goes instead - the server loads the table data. Used for this
	   page and for the further pages of an article alike. */
	var dw = /^(?:https?:)?\/\/datawrapper\.dwcdn\.net\/([A-Za-z0-9]{4,8})(?:\/\d+)?\/?/;
	var markTables = function (root, doc) {
		var seen = {};
		var fr = root.querySelectorAll('iframe,noscript');
		for (var k = 0; k < fr.length; k++) {
			var f = fr[k];
			var src = '';
			var title = '';
			if (!f.parentNode) {
				continue;
			}
			if (f.tagName === 'IFRAME') {
				src = f.getAttribute('src') || f.getAttribute('data-src') || '';
				title = f.getAttribute('title') || '';
			} else {
				/* a live page keeps <noscript> as text, a parsed one as elements */
				var t = f.innerHTML || f.textContent || '';
				var m1 = t.match(/src=["']([^"']*datawrapper\.dwcdn\.net[^"']*)["']/);
				var m2 = t.match(/title=["']([^"']*)["']/);
				src = m1 ? m1[1].replace(/&amp;/g, '&') : '';
				title = m2 ? m2[1] : '';
			}
			var md = src.match(dw);
			if (!md) {
				continue;
			}
			/* the outermost <noscript> around it goes too (clean() would take the marker with it) */
			var target = f;
			for (var p = f.parentNode; p && p !== root; p = p.parentNode) {
				if (p.tagName === 'NOSCRIPT') {
					target = p;
				}
			}
			var d = doc.createElement('div');
			if (!seen[md[1]]) {
				d.setAttribute('data-fundus-dw', src);
				d.setAttribute('data-title', title);
				seen[md[1]] = 1;
			}
			if (target.parentNode) {
				target.parentNode.replaceChild(d, target);
			}
		}
	};
	/* A picture the page draws by script (heise: <a-img> with the original of several MB, or an
	   <img> placeholder) has its plain twin in the <noscript> right after it, in the sizes the page
	   shows. A live page keeps <noscript> only as text and clean() drops it: the twin's addresses go
	   as <i data-fundus-img> instead, the server takes them in place of the original. */
	var unq = function (v) {
		return v.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
	};
	var markTwins = function (root, doc) {
		var ns = root.querySelectorAll('noscript');
		for (var k = 0; k < ns.length; k++) {
			var n = ns[k];
			var p = n.previousElementSibling;
			if (!p || !n.parentNode) {
				continue;
			}
			var tag = p.tagName.toLowerCase();
			var custom = /-(img|image|picture)$/.test(tag);
			var ph = tag === 'img' && !/^(?!data:)\S/.test(p.getAttribute('src') || '') && !p.getAttribute('srcset') && !p.getAttribute('data-src') && !p.getAttribute('data-srcset');
			if (!custom && !ph) {
				continue;
			}
			var t = n.innerHTML || n.textContent || '';
			var imgs = t.match(/<img\b[^>]*>/gi);
			if (!imgs || imgs.length !== 1) {
				continue;
			}
			var at = function (a) {
				var m = imgs[0].match(new RegExp('\\s' + a + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
				return m ? unq(m[1] !== undefined ? m[1] : m[2]) : '';
			};
			var src = at('src');
			var set = at('srcset');
			if (!(src && src.indexOf('data:') !== 0) && !set) {
				continue;
			}
			var i = doc.createElement('i');
			i.setAttribute('data-fundus-img', '1');
			i.setAttribute('data-src', src.indexOf('data:') === 0 ? '' : src);
			i.setAttribute('data-srcset', set);
			i.setAttribute('data-alt', at('alt'));
			n.parentNode.replaceChild(i, n);
		}
	};
	var clean = function (root) {
		var junk = root.querySelectorAll(junkSel);
		for (var j = 0; j < junk.length; j++) {
			junk[j].parentNode.removeChild(junk[j]);
		}
	};
	var html = '';
	try {
		var root = document.documentElement;
		var copy = root.cloneNode(true);
		var a = root.querySelectorAll('img');
		var b = copy.querySelectorAll('img');
		for (var i = 0; i < a.length && i < b.length; i++) {
			if (a[i].currentSrc) {
				b[i].setAttribute('src', a[i].currentSrc);
			}
		}
		markTables(copy, document);
		markTwins(copy, document);
		clean(copy);
		html = '<!doctype html>' + copy.outerHTML;
	} catch (e) {}
	if (html.length > LIMIT) {
		html = '';
	}
	var stem = function (u) {
		try {
			var x = new URL(u, location.href);
			var path = x.pathname;
			var q = x.search.replace(/^\?/, '');
			var n = 1;
			var m = q.match(/(^|&)(page|seite|p|pg)=(\d{1,2})(&|$)/i);
			if (m) {
				n = parseInt(m[3], 10);
				q = q.replace(/(^|&)(page|seite|p|pg)=\d{1,2}(?=&|$)/i, '').replace(/^&+|&+$/g, '');
				path = path.replace(/(\/?|\.[a-z0-9]{2,5})$/i, '|$1');
			} else {
				m = path.match(/^(.*?)(?:[-_\/](?:page|seite|teil)?[-_]?)(\d{1,2})(\/?|\.[a-z0-9]{2,5})$/i);
				if (m) {
					n = parseInt(m[2], 10);
					path = m[1] + '|' + m[3];
				} else {
					path = path.replace(/(\/?|\.[a-z0-9]{2,5})$/i, '|$1');
				}
			}
			return { s: x.host.toLowerCase() + path + '?' + q, n: n, u: x.origin + x.pathname + x.search };
		} catch (e) {
			return null;
		}
	};
	var pageList = function () {
		var me = stem(location.href);
		var out = [];
		if (!me) {
			return out;
		}
		var seen = {};
		var links = document.querySelectorAll('a[href]');
		for (var k = 0; k < links.length; k++) {
			var t = stem(links[k].href);
			if (t && t.s === me.s && t.n > me.n && t.n <= me.n + MAXP && t.u.indexOf(location.origin) === 0 && !seen[t.n]) {
				seen[t.n] = true;
				out.push(t);
			}
		}
		out.sort(function (p, q) {
			return p.n - q.n;
		});
		return out;
	};
	var SC = typeof completion === 'function';
	var finish = function () {
		if (SC) {
			try {
				completion(true);
			} catch (e) {}
		}
	};
	var name = 'fundus_collect';
	var w = null;
	if (!SC) {
		try {
			w = window.open('', name, 'width=560,height=860');
		} catch (e) {}
	}
	var send = function (pages) {
		var f = document.createElement('form');
		f.method = 'POST';
		f.action = U;
		f.acceptCharset = 'UTF-8';
		f.target = SC ? '_self' : (w ? name : '_blank');
		f.style.display = 'none';
		var data = { url: location.href, title: document.title, selection: sel, html: html, pages: pages.length ? JSON.stringify(pages) : '', back: SC ? location.href : '', sv: '__VER__', via: SC ? 'shortcut' : 'bookmark' };
		for (var key in data) {
			var t = document.createElement('textarea');
			t.name = key;
			t.value = data[key];
			f.appendChild(t);
		}
		document.body.appendChild(f);
		f.submit();
		setTimeout(function () {
			f.parentNode.removeChild(f);
		}, 1000);
		finish();
	};
	var list = html ? pageList() : [];
	if (!list.length || !window.fetch || !window.DOMParser) {
		send([]);
		return;
	}
	/* The further pages are an extra: whatever goes wrong with one (an error, no answer), the
	   capture goes on without it, and after 40 s at the latest it is sent with what is there. */
	var status = function (t) {
		try {
			if (w && w.document && w.document.body) {
				w.document.body.textContent = t;
			}
		} catch (e) {}
	};
	var total = html.length;
	var got = [];
	var sent = false;
	var sendOnce = function () {
		if (!sent) {
			sent = true;
			send(got);
		}
	};
	setTimeout(sendOnce, 40000);
	var next = function (idx) {
		if (sent) {
			return;
		}
		if (idx >= list.length) {
			sendOnce();
			return;
		}
		status('Fundus: ' + (idx + 2) + ' / ' + (list.length + 1) + ' …');
		var timer = new Promise(function (res) {
			setTimeout(function () {
				res(null);
			}, 15000);
		});
		Promise.race([fetch(list[idx].u, { credentials: 'same-origin' }).then(function (r) {
			return r.ok ? r.text() : null;
		}), timer]).then(function (txt) {
			try {
				if (txt) {
					var d = new DOMParser().parseFromString(txt, 'text/html');
					markTables(d.documentElement, d);
					markTwins(d.documentElement, d);
					clean(d.documentElement);
					var h = '<!doctype html>' + d.documentElement.outerHTML;
					if (total + h.length <= LIMIT) {
						total += h.length;
						got.push({ url: list[idx].u, html: h });
					}
				}
			} catch (e) {
				/* the server loads this page itself; the reason goes along for its log */
				got.push({ url: list[idx].u, html: '', error: String((e && e.message) || e).slice(0, 300) });
			}
			next(idx + 1);
		}, function () {
			next(idx + 1);
		});
	};
	next(0);
})();
