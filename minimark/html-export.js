// MiniMark – Export als HTML-Datei und als E-Book (EPUB 3) – 1.3.3.22 (Jo)
// Grundlage ist dieselbe bereinigte Fassung des Dokuments wie für die Seitenansicht (index.html: htmlPayload):
// p = { html: Inhalt des Editors, css: Gestaltung des Editors, title, lang, version }.
// HTML: eine einzige Datei – Bilder eingebettet, Formeln als MathML (zeigt jeder aktuelle Browser ohne Zusatzschriften).
// EPUB: ZIP mit „mimetype“ (unkomprimiert, zuerst), META-INF/container.xml, content.opf, nav.xhtml, toc.ncx,
// style.css, Kapiteln (geteilt an den Überschriften) und Bildern. Den ZIP-Bau liefert docx-export.js (window.mmZip).
(function () {
  const X = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const BASE = 'html{background:#fff;-webkit-text-size-adjust:100%}body{margin:0;padding:2em 1.2em 4em;background:#fff;color:#1d1d1f}' +
    '.mmpage{max-width:48em;margin:0 auto}' +
    // Seitenzahlen des Inhaltsverzeichnisses gibt es nur in Seiten (Druck/PDF) – hier nur die Einträge als Links
    '#editor div[data-toc] a::before,#editor div[data-toc] a::after{content:none!important;display:none!important}#editor div[data-toc] a{display:inline!important}' +
    '#editor .mmmb{text-align:center;margin:.6em 0}' +
    // Titelseite (Inhalt bis zum ersten Seitenumbruch) mittig wie in der Seitenansicht
    '#editor .mmtitle{text-align:center;margin-bottom:2.5em}#editor .mmtitle>*{margin-left:auto;margin-right:auto}#editor .mmtitle img{display:block;margin-left:auto;margin-right:auto}#editor .mmtitle :is(h1,h2,h3,h4,h5,h6,p,li,div,blockquote):not([align]){text-align:center}' +
    '@media print{body{padding:0}.mmpage{max-width:none}}' +
    // always light, also for a reader whose system is dark: the page style clears the backgrounds (pgAppCss) – without this the
    // browser painted its dark canvas under dark text (Jo, 1.3.9.3)
    ':root{color-scheme:light}html,body{background:#fff!important}';

  function htmlDoc(p) {
    return '<!DOCTYPE html>\n<html lang="' + X(p.lang || 'de') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + X(p.title || 'MiniMark') + '</title>\n<meta name="generator" content="MiniMark ' + X(p.version || '') + '">\n' +
      '<style>\n' + p.css + '\n' + BASE + '\n</style>\n</head>\n<body>\n<div class="mmpage"><div id="editor">\n' + p.html + '\n</div></div>\n</body>\n</html>\n';
  }

  // ---------- EPUB ----------
  const XHTML = 'http://www.w3.org/1999/xhtml';
  const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/webp': 'webp' };
  function dataBytes(url) {
    const m = String(url).match(/^data:([^;,]+)(;base64)?,(.*)$/s); if (!m) return null;
    let bytes;
    if (m[2]) { const b = atob(m[3]); bytes = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i); }
    else bytes = new TextEncoder().encode(decodeURIComponent(m[3]));
    return { mime: m[1].toLowerCase(), bytes };
  }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'mm-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
  const hText = (h) => (h.textContent || '').replace(/[​﻿]/g, '').replace(/\s+/g, ' ').trim();

  // EPUB verlangt strenges HTML5/MathML: alte HTML-Merkmale (align, clear, font …) in CSS umsetzen, MathML reparieren
  const MML = 'http://www.w3.org/1998/Math/MathML';
  function html5(ed, dom) {
    const st = (el, css) => el.setAttribute('style', ((el.getAttribute('style') || '').replace(/;?\s*$/, '') + (el.getAttribute('style') ? ';' : '') + css));
    for (const el of [...ed.querySelectorAll('*')]) {
      if (el.namespaceURI !== XHTML) continue;
      const n = el.localName, a = (k) => el.getAttribute(k);
      if (a('align') != null) { const v = a('align').toLowerCase(); el.removeAttribute('align'); el.setAttribute('data-align', v);   // 1.3.3.24: Gestaltungsregeln des Editors greifen weiter (z. B. Tabelle in zentriertem Abschnitt)
        if (n === 'img') { if (v === 'left' || v === 'right') st(el, 'float:' + v); } else if (n === 'table') { if (v === 'center') st(el, 'margin-left:auto;margin-right:auto'); else if (v === 'right') st(el, 'margin-left:auto'); }
        else if (/^(left|right|center|justify)$/.test(v)) st(el, 'text-align:' + v); }
      if (a('valign') != null) { st(el, 'vertical-align:' + a('valign')); el.removeAttribute('valign'); }
      if (a('clear') != null) { st(el, 'clear:' + (a('clear') === 'all' ? 'both' : a('clear'))); el.removeAttribute('clear'); }
      if (a('bgcolor') != null) { st(el, 'background:' + a('bgcolor')); el.removeAttribute('bgcolor'); }
      if (n !== 'img' && n !== 'svg' && n !== 'col' && n !== 'colgroup') for (const k of ['width', 'height']) if (a(k) != null) { const v = a(k); st(el, k + ':' + (/^\d+$/.test(v) ? v + 'px' : v)); el.removeAttribute(k); }
      for (const k of ['border', 'cellpadding', 'cellspacing', 'nowrap', 'color', 'face', 'size', 'contenteditable', 'spellcheck']) if (a(k) != null && !(n === 'font' && /^(color|face|size)$/.test(k))) el.removeAttribute(k);
      if (n === 'font' || n === 'center') { const r = dom.createElement(n === 'center' ? 'div' : 'span'); for (const at of el.attributes) if (!/^(color|face|size)$/.test(at.name)) r.setAttribute(at.name, at.value);
        if (n === 'center') st(r, 'text-align:center'); if (n === 'font') { if (a('color')) st(r, 'color:' + a('color')); if (a('face')) st(r, 'font-family:' + a('face')); }
        while (el.firstChild) r.appendChild(el.firstChild); el.replaceWith(r); }
    }
    // MathML: Elemente, die der HTML-Leser in einem Token (mo …) als HTML gelesen hat, zurück in MathML; Token mit Elementen auflösen
    for (const m of ed.querySelectorAll('math')) {
      for (const el of [...m.querySelectorAll('*')]) if (el.namespaceURI === XHTML) { const r = dom.createElementNS(MML, el.localName); for (const at of el.attributes) r.setAttribute(at.name, at.value); while (el.firstChild) r.appendChild(el.firstChild); el.replaceWith(r); }
      for (const el of [...m.querySelectorAll('mo,mi,mn,ms,mtext')].reverse()) if (el.firstElementChild) { const r = dom.createElementNS(MML, 'mrow'); while (el.firstChild) r.appendChild(el.firstChild); el.replaceWith(r); }
    }
  }
  // CSS für E-Book-Leser: Schreibrichtung (dürfen EPUB-Formatvorlagen nicht setzen), leere Angaben und neuere Auswahlformen weglassen
  function epubCss(css) {
    let sh; try { sh = new CSSStyleSheet(); sh.replaceSync(css); } catch { return css; }
    const out = [];
    const rule = (r) => { if (r.type !== 1) return r.type === 4 ? '@media ' + r.media.mediaText + '{' + [...r.cssRules].map(rule).join('') + '}' : '';
      if (/\si\]|:has\(/.test(r.selectorText)) return '';
      const sel = r.selectorText.replace(/\[align(?=[\]=])/g, '[data-align');   // align ist in EPUB nicht erlaubt – steht dort als data-align
      // Angaben wie geschrieben (Kurzformen mit var() bleiben erhalten – einzeln abgefragt wären sie leer, Rahmen fehlten)
      const d = r.style.cssText.replace(/(^|;)\s*(direction|unicode-bidi)\s*:[^;]*/g, '$1').replace(/(^|;)\s*[a-z-]+\s*:\s*(?=;|$)/g, '$1').replace(/;\s*;+/g, ';').replace(/^\s*;\s*/, '').trim();
      return d ? sel + '{' + d + '}' : ''; };
    for (const r of sh.cssRules) out.push(rule(r));
    return out.filter(Boolean).join('\n');
  }

  async function epub(p) {
    if (!window.mmZip) throw new Error('mmZip');
    const dom = new DOMParser().parseFromString('<!DOCTYPE html><html><body><div id="editor">' + p.html + '</div></body></html>', 'text/html');
    const ed = dom.getElementById('editor');
    html5(ed, dom);
    // Bilder als eigene Dateien
    const imgs = new Map(), files = []; let imgN = 0;
    for (const im of ed.querySelectorAll('img')) {
      const src = im.getAttribute('src') || ''; if (!/^data:/.test(src)) { im.replaceWith(dom.createTextNode(im.getAttribute('alt') ? '[' + im.getAttribute('alt') + ']' : '')); continue; }
      if (!imgs.has(src)) { const d = dataBytes(src); const ext = d && MIME_EXT[d.mime]; if (!ext) { im.remove(); continue; } imgs.set(src, { name: 'images/bild' + (++imgN) + '.' + ext, mime: d.mime, bytes: d.bytes }); }
      im.setAttribute('src', imgs.get(src).name); if (!im.hasAttribute('alt')) im.setAttribute('alt', '');
    }
    // Kapitel: an Überschrift 1 (bzw. 2, wenn es nur eine 1 gibt) auf oberster Ebene teilen
    const kids = [...ed.childNodes];
    const top = (n) => kids.filter((k) => k.nodeType === 1 && k.localName === n).length;
    const lv = top('h1') >= 2 ? 'h1' : top('h2') >= 2 ? 'h2' : '';
    const chs = [{ nodes: [], head: null }];
    for (const k of kids) { if (lv && k.nodeType === 1 && k.localName === lv && chs[chs.length - 1].nodes.some((x) => x.nodeType === 1 || (x.textContent || '').trim())) chs.push({ nodes: [], head: k });
      if (lv && k.nodeType === 1 && k.localName === lv && !chs[chs.length - 1].head) chs[chs.length - 1].head = k;
      chs[chs.length - 1].nodes.push(k); }
    chs.forEach((c, i) => { c.file = 'kapitel' + String(i + 1).padStart(2, '0') + '.xhtml'; c.title = c.head ? hText(c.head) : i === 0 ? (p.title || 'MiniMark') : 'Kapitel ' + (i + 1); });
    // Sprungziele: id → Kapitel; Links „#id“ auf das richtige Kapitel umschreiben
    const where = new Map(); chs.forEach((c) => { for (const n of c.nodes) if (n.nodeType === 1) { if (n.id) where.set(n.id, c.file); n.querySelectorAll('[id]').forEach((e) => where.set(e.id, c.file)); } });
    chs.forEach((c) => { for (const n of c.nodes) if (n.nodeType === 1) n.querySelectorAll('a[href^="#"]').forEach((a) => { const id = decodeURIComponent(a.getAttribute('href').slice(1)), f = where.get(id); if (f && f !== c.file) a.setAttribute('href', f + '#' + a.getAttribute('href').slice(1)); }); });
    // Kapitel als XHTML (wohlgeformtes XML)
    const ser = new XMLSerializer();
    const xdoc = (title, bodyNodes, cls) => {
      const d = document.implementation.createDocument(XHTML, 'html', null), html = d.documentElement;
      html.setAttribute('lang', p.lang || 'de'); html.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:lang', p.lang || 'de');
      const head = d.createElementNS(XHTML, 'head'), t = d.createElementNS(XHTML, 'title'); t.textContent = title; head.appendChild(t);
      const meta = d.createElementNS(XHTML, 'meta'); meta.setAttribute('charset', 'utf-8'); head.appendChild(meta);
      const ln = d.createElementNS(XHTML, 'link'); ln.setAttribute('rel', 'stylesheet'); ln.setAttribute('type', 'text/css'); ln.setAttribute('href', 'style.css'); head.appendChild(ln);
      const body = d.createElementNS(XHTML, 'body'), wrap = d.createElementNS(XHTML, 'div'); wrap.setAttribute('id', cls || 'editor');
      for (const n of bodyNodes) wrap.appendChild(d.importNode(n, true));
      body.appendChild(wrap); html.appendChild(head); html.appendChild(body);
      return '<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n' + ser.serializeToString(d).replace(/^<\?xml[^>]*>\s*/, '');
    };
    const out = [];
    // One more page at the end: Apple Books on the Mac shows two pages side by side and leaves a book of only one page blank (Jo,
    // test books S1–S5: one page – blank; two pages – shown; one page with a narrow window – shown). An empty last page is harmless.
    { const e = ed.ownerDocument.createElement('p'); e.className = 'mmend'; e.setAttribute('style', 'break-before:page;page-break-before:always;margin:0'); e.textContent = '\u00a0'; chs[chs.length - 1].nodes.push(e); }
    chs.forEach((c) => { const xml = xdoc(c.title, c.nodes); c.math = /<math[\s>]/.test(xml); c.svg = /<svg[\s>]/.test(xml); out.push({ name: 'OEBPS/' + c.file, data: xml }); });
    // Inhaltsverzeichnis (nav.xhtml, EPUB 3) mit Unterkapiteln; toc.ncx für ältere Lesegeräte
    const sub = { h1: 'h2', h2: 'h3', '': 'h1' }[lv];
    const navLi = chs.map((c) => { const subs = c.nodes.filter((n) => n.nodeType === 1 && n.localName === sub && n.id);
      return '<li><a href="' + c.file + '">' + X(c.title) + '</a>' + (subs.length ? '<ol>' + subs.map((h) => '<li><a href="' + c.file + '#' + X(h.id) + '">' + X(hText(h)) + '</a></li>').join('') + '</ol>' : '') + '</li>'; }).join('\n');
    const navLabel = /^de/i.test(p.lang || '') ? 'Inhalt' : 'Contents';
    // Cover picture (title and author on white): readers show it in the library (1.3.5.182). No title page, no landmarks: with them
    // Apple Books opened on page 2 (Jo, test books P/Q/R); the blank page came from books of only one page (empty last page, 1.3.5.184).
    let cover = null;
    try {
      const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 1800; const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1800); g.fillStyle = '#1d1d1f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const font = (px, w) => (w || '') + ' ' + px + 'px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
      const lines = (txt, px, max) => { g.font = font(px, '600'); const out = []; let cur = '';
        for (const w of String(txt).split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }
        if (cur) out.push(cur); return out; };
      let px = 110, L = lines(p.title || 'MiniMark', px, 1000); while (L.length > 5 && px > 50) { px -= 10; L = lines(p.title || 'MiniMark', px, 1000); }
      g.font = font(px, '600'); const y0 = 760 - (L.length - 1) * px * 0.6; L.forEach((t, i) => g.fillText(t, 600, y0 + i * px * 1.2));
      g.fillRect(450, y0 + L.length * px * 1.2 - px * 0.4, 300, 6);
      if (p.author) { g.font = font(56); g.fillStyle = '#555'; g.fillText(p.author, 600, y0 + L.length * px * 1.2 + 100); }
      const b = await new Promise((res) => cv.toBlob(res, 'image/png'));
      if (b) cover = new Uint8Array(await b.arrayBuffer());
    } catch {}
    const nav = '<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="' + X(p.lang || 'de') + '" xml:lang="' + X(p.lang || 'de') + '"><head><meta charset="utf-8"/><title>' + X(navLabel) + '</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body><nav epub:type="toc" id="toc"><h1>' + X(navLabel) + '</h1><ol>\n' + navLi + '\n</ol></nav></body></html>';
    const id = 'urn:uuid:' + uuid();
    const ncx = '<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="' + id + '"/></head><docTitle><text>' + X(p.title || 'MiniMark') + '</text></docTitle><navMap>' +
      chs.map((c, i) => '<navPoint id="np' + (i + 1) + '" playOrder="' + (i + 1) + '"><navLabel><text>' + X(c.title) + '</text></navLabel><content src="' + c.file + '"/></navPoint>').join('') + '</navMap></ncx>';
    const css = epubCss(p.css) + '\n' + 'body{margin:0 4%;background:#fff;color:#1d1d1f}' +
      '#editor div[data-toc] a::before,#editor div[data-toc] a::after{content:none!important;display:none!important}#editor div[data-toc] a{display:inline!important}' +
      '#editor .mmtitle{text-align:center;margin-bottom:2.5em}#editor .mmtitle>*{margin-left:auto;margin-right:auto}#editor .mmtitle img{display:block;margin-left:auto;margin-right:auto}#editor .mmtitle :is(h1,h2,h3,h4,h5,h6,p,li,div,blockquote):not([align]){text-align:center}' + '#editor .mmmb{text-align:center;margin:.6em 0}#editor img{max-width:100%;height:auto}#toc ol{list-style:none;padding-left:1.2em}';
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const opf = '<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="' + X(p.lang || 'de') + '">' +
      '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">' + id + '</dc:identifier><dc:title>' + X(p.title || 'MiniMark') + '</dc:title><dc:language>' + X(p.lang || 'de') + '</dc:language>' +
      (p.author ? '<dc:creator>' + X(p.author) + '</dc:creator>' : '') + '<meta property="dcterms:modified">' + now + '</meta><meta name="generator" content="MiniMark ' + X(p.version || '') + '"/>' + (cover ? '<meta name="cover" content="cover"/>' : '') + '</metadata><manifest>' +
      '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/>' + (cover ? '<item id="cover" href="images/cover.png" media-type="image/png" properties="cover-image"/>' : '') +
      chs.map((c, i) => { const pr = [c.math && 'mathml', c.svg && 'svg'].filter(Boolean).join(' '); return '<item id="k' + (i + 1) + '" href="' + c.file + '" media-type="application/xhtml+xml"' + (pr ? ' properties="' + pr + '"' : '') + '/>'; }).join('') +
      [...imgs.values()].map((m, i) => '<item id="img' + (i + 1) + '" href="' + m.name + '" media-type="' + m.mime + '"/>').join('') +
      '</manifest><spine toc="ncx">' + chs.map((c, i) => '<itemref idref="k' + (i + 1) + '"/>').join('') + '</spine></package>';
    const container = '<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
    files.push({ name: 'mimetype', data: 'application/epub+zip', store: true }, { name: 'META-INF/container.xml', data: container }, { name: 'OEBPS/content.opf', data: opf },
      { name: 'OEBPS/nav.xhtml', data: nav }, { name: 'OEBPS/toc.ncx', data: ncx }, { name: 'OEBPS/style.css', data: css }, ...(cover ? [{ name: 'OEBPS/images/cover.png', data: cover }] : []), ...out,
      ...[...imgs.values()].map((m) => ({ name: 'OEBPS/' + m.name, data: m.bytes })));
    return { data: await window.mmZip(files), chapters: chs.length, images: imgs.size };
  }

  window.mmHtmlDoc = htmlDoc;
  window.mmEpub = epub;
})();
