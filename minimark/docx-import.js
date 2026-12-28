// MiniMark – Word-Import (.docx → MiniMark-Markdown), 1.3.2.0 (Jo)
// Ohne Fremdbibliothek: Entpacken mit dem eingebauten DecompressionStream, XML mit DOMParser.
// Ergebnis ist Markdown im MiniMark-Format (Kopfbereich mit Seite/Rand/Kopf- und Fußzeile, HTML-Tabellen mit Farben,
// <span style>, <div align>, zweispaltige Abschnitte, Seitenumbrüche, eingebettete Bilder, Fußnoten, Formeln als LaTeX).
// Zeichnungen (Linien, Pfeile, Formen) lassen sich nicht übernehmen – Textfelder kommen als umrandete Kästen in Leserichtung.
(function () {
  'use strict';

  // ---------- ZIP ----------
  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('nozip');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const files = new Map(), dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      files.set(name, { method, csize, off });
      p += 46 + nl + xl + cl;
    }
    const cache = new Map();
    async function bytes(name) {
      const f = files.get(name); if (!f) return null;
      if (cache.has(name)) return cache.get(name);
      const lnl = dv.getUint16(f.off + 26, true), lxl = dv.getUint16(f.off + 28, true), st = f.off + 30 + lnl + lxl;
      const raw = u8.subarray(st, st + f.csize);
      let out;
      if (f.method === 0) out = raw.slice();
      else if (f.method === 8) out = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else throw new Error('zipmethod');
      cache.set(name, out); return out;
    }
    async function text(name) { const b = await bytes(name); return b ? new TextDecoder('utf-8').decode(b) : null; }
    return { has: (n) => files.has(n), bytes, text, names: () => [...files.keys()] };
  }

  // ---------- XML-Helfer ----------
  const xml = (s) => s ? new DOMParser().parseFromString(s, 'application/xml') : null;
  const kids = (el, ln) => el ? [...el.children].filter((c) => !ln || c.localName === ln) : [];
  const kid = (el, ln) => el ? [...el.children].find((c) => c.localName === ln) || null : null;
  const deep = (el, ln) => el ? [...el.getElementsByTagNameNS('*', ln)] : [];
  const av = (el, name) => el ? (el.getAttribute('w:' + name) ?? el.getAttribute(name)) : null;
  const on = (el) => { if (!el) return null; const v = av(el, 'val'); return !(v === '0' || v === 'false' || v === 'none'); };
  const twMm = (tw) => Math.round((+tw || 0) / 56.692 * 10) / 10;   // Twips → mm
  const emuPx = (e) => Math.round((+e || 0) / 9525);
  const hex = (c) => c && /^[0-9a-f]{6}$/i.test(c) && !/^auto$/i.test(c) ? '#' + c.toLowerCase() : '';
  const HL = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', blue: '#0000ff', red: '#ff0000', darkBlue: '#000080', darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0', black: '#000000' };
  // Schattierung: Muster (pct20 …) aus Vorder- und Hintergrundfarbe mischen; sehr dunkles Grau = normale Schrift
  let KEEP_WHITE = false;   // Seiten mit farbigem Hintergrund (1.3.2.7): weiße Schattierung bleibt sichtbar
  function shdColor(shd) {
    if (!shd) return '';
    const val = av(shd, 'val') || 'clear', fill = hex(av(shd, 'fill')), col = hex(av(shd, 'color'));
    if (val === 'nil') return '';
    const pct = val === 'solid' ? 100 : (val.match(/^pct(\d+)$/) || [])[1];
    if (pct == null) return fill && (fill !== '#ffffff' || KEEP_WHITE) ? fill : '';
    const a = (fill || '#ffffff').slice(1).match(/../g).map((x) => parseInt(x, 16)), b = (col || '#000000').slice(1).match(/../g).map((x) => parseInt(x, 16));
    const m = a.map((v, i) => Math.round(v + (b[i] - v) * (+pct / 100)));
    const h = '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('');
    return h === '#ffffff' && !KEEP_WHITE ? '' : h;
  }
  // Wingdings → Unicode (Telefon, Brief, Hand, Häkchen …; 1.3.2.10 ergänzt)
  const WD = { 0x9e: '·', 0x28: '☎', 0x29: '✆', 0x2a: '✉', 0x2b: '✉', 0x2c: '✉', 0x2d: '✉', 0x2e: '✉', 0x2f: '✉', 0x22: '✂', 0x21: '✏', 0x3a: '💻', 0x3c: '💾', 0x36: '⌛', 0x4c: '☹', 0x4b: '😐', 0x4e: '☠', 0x4f: '⚐', 0x51: '✈', 0x52: '☼', 0x54: '❄', 0x55: '✝', 0x58: '✠', 0x5b: '☪', 0x6f: '□', 0x71: '❑', 0x75: '◆', 0x77: '⬥', 0x9f: '•', 0xa1: '○', 0xa2: '⭕', 0xa4: '◉', 0xab: '★', 0xef: '⇦', 0xf0: '⇨', 0xf1: '⇧', 0xf2: '⇩', 0xc4: '➢', 0xd5: '⌫', 0xe0: '→', 0xe8: '➔', 0xdf: '←', 0xe1: '↑', 0xe2: '↓', 0xd8: '➢', 0xfc: '✓', 0xfb: '✗', 0xfd: '☒', 0xfe: '☑', 0x6c: '●', 0x6e: '■', 0xa7: '▪', 0xa8: '◆', 0x76: '❖', 0x4a: '☺', 0x46: '☞' };
  const nearBlack = (c) => { const v = c.slice(1).match(/../g).map((x) => parseInt(x, 16)); return Math.max(...v) < 0x40 && Math.max(...v) - Math.min(...v) < 0x18; };
  const escMd = (s) => s.replace(/\\/g, '\\\\').replace(/([*_`\[\]<>~|])/g, '\\$1');
  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

  // ---------- Formeln: OMML → LaTeX ----------
  // 1.3.3.0: Schriftart der Formelteile (aufrecht, fett, ℝ, Text), Funktionsnamen (\sin, \lim), Akzente, Klammer-Matrizen
  // (pmatrix/cases), ausgerichtete Gleichungen, Unter-/Überklammern, ausgeblendete Grenzen an Summen/Integralen.
  const NARY = { '∑': '\\sum', '∏': '\\prod', '∐': '\\coprod', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '⋃': '\\bigcup', '⋂': '\\bigcap', '⋁': '\\bigvee', '⋀': '\\bigwedge', '⨁': '\\bigoplus', '⨂': '\\bigotimes' };
  const ACC = { '̂': '\\hat', '^': '\\hat', 'ˆ': '\\hat', '̃': '\\tilde', '~': '\\tilde', '˜': '\\tilde', '̄': '\\bar', '¯': '\\bar', '‾': '\\bar', '⃗': '\\vec', '→': '\\vec', '̇': '\\dot', '˙': '\\dot', '̈': '\\ddot', '¨': '\\ddot', '́': '\\acute', '̀': '\\grave', '̆': '\\breve', '̌': '\\check', 'ˇ': '\\check' };
  const ARR = { '→': '\\xrightarrow', '⟶': '\\xrightarrow', '←': '\\xleftarrow', '⟵': '\\xleftarrow', '↔': '\\xleftrightarrow', '⟷': '\\xleftrightarrow', '⇒': '\\xRightarrow', '⟹': '\\xRightarrow', '⇐': '\\xLeftarrow', '⇔': '\\xLeftrightarrow', '↦': '\\xmapsto' };
  const FUNC = /^(sin|cos|tan|cot|sec|csc|log|ln|lg|exp|lim|liminf|limsup|max|min|sup|inf|det|dim|ker|deg|gcd|arg|arcsin|arccos|arctan|sinh|cosh|tanh|coth|Pr)$/;
  const OPLIM = /^\\(lim|liminf|limsup|max|min|sup|inf|det|gcd|Pr) ?$/;
  const SCR = { 'double-struck': '\\mathbb', script: '\\mathcal', fraktur: '\\mathfrak', 'sans-serif': '\\mathsf', monospace: '\\mathtt' };
  const mv = (p) => p ? (av(p, 'val') ?? p.getAttribute('m:val')) : null;
  const texEsc = (s) => s.replace(/([#%&$_{}])/g, '\\$1');
  const textEsc = (s) => s.replace(/\\/g, '\\textbackslash ').replace(/([#%&$_{}])/g, '\\$1').replace(/\^/g, '\\^{}').replace(/~/g, '\\~{}');
  function omml(el) {
    if (!el) return '';
    const all = (x) => kids(x).map(omml).join('');
    const arg = (x, ln) => all(kid(x, ln));
    const pr = (x, prn, ln) => mv(kid(kid(x, prn), ln));
    switch (el.localName) {
      case 'oMathPara': case 'oMath': case 'e': case 'num': case 'den': case 'sub': case 'sup': case 'deg': case 'fName': case 'lim': return all(el);
      case 'r': {
        const s = kids(el, 't').map((t) => t.textContent).join('').replace(/[\u200b\u2061-\u2064]/g, '');
        if (!s) return '';
        const rp = kid(el, 'rPr'), sty = mv(kid(rp, 'sty')), scr = mv(kid(rp, 'scr'));
        if (kid(rp, 'nor')) return /^[\s\d.,+\-−=<>()]*$/.test(s) ? texEsc(s) : '\\text{' + textEsc(s) + '}';
        if (/\\[A-Za-z]/.test(s)) return s;   // LaTeX-Quelltext in der Formel (fehlerhafte Formel aus MiniMark, Word-Linearformat): unverändert (1.3.3.1)
        if (FUNC.test(s)) return '\\' + s + ' ';
        if (scr && SCR[scr] && /^[A-Za-z0-9]+$/.test(s)) return SCR[scr] + '{' + s + '}';
        if (sty === 'b' && /[A-Za-z0-9]/.test(s)) return '\\mathbf{' + texEsc(s) + '}';
        if (sty === 'bi' && /[A-Za-z0-9]/.test(s)) return '\\boldsymbol{' + texEsc(s) + '}';
        if (sty === 'p' && /^[A-Za-z]+$/.test(s)) return '\\mathrm{' + s + '}';
        return texEsc(s);
      }
      case 'f': { const t = pr(el, 'fPr', 'type'); const a = arg(el, 'num'), b = arg(el, 'den'); return t === 'lin' ? a + '/' + b : t === 'noBar' ? '\\genfrac{}{}{0pt}{}{' + a + '}{' + b + '}' : t === 'skw' ? '{}^{' + a + '}/_{' + b + '}' : '\\frac{' + a + '}{' + b + '}'; }
      case 'sSup': return '{' + arg(el, 'e') + '}^{' + arg(el, 'sup') + '}';
      case 'sSub': return '{' + arg(el, 'e') + '}_{' + arg(el, 'sub') + '}';
      case 'sSubSup': return '{' + arg(el, 'e') + '}_{' + arg(el, 'sub') + '}^{' + arg(el, 'sup') + '}';
      case 'sPre': return '{}_{' + arg(el, 'sub') + '}^{' + arg(el, 'sup') + '}' + arg(el, 'e');
      case 'rad': { const d = mv(kid(kid(el, 'radPr'), 'degHide')); const g = /^(1|on|true)$/.test(d || '') ? '' : arg(el, 'deg'); return '\\sqrt' + (g ? '[' + g + ']' : '') + '{' + arg(el, 'e') + '}'; }
      case 'd': {
        const b = pr(el, 'dPr', 'begChr') ?? '(', e = pr(el, 'dPr', 'endChr') ?? ')', s = pr(el, 'dPr', 'sepChr') ?? '|';
        const es = kids(el, 'e'), only = es.length === 1 && kids(es[0]).length === 1 && kids(es[0])[0].localName === 'm' ? kids(es[0])[0] : null;
        const fr = es.length === 1 && kids(es[0]).length === 1 && kids(es[0])[0].localName === 'f' && mv(kid(kid(kids(es[0])[0], 'fPr'), 'type')) === 'noBar' ? kids(es[0])[0] : null;
        if (fr && b === '(' && e === ')') return '\\binom{' + arg(fr, 'num') + '}{' + arg(fr, 'den') + '}';   // Binomialkoeffizient (Word: Klammer um Bruch ohne Strich)
        if (only) {   // Klammer um eine Matrix: pmatrix, bmatrix, cases …
          const env = b === '(' && e === ')' ? 'pmatrix' : b === '[' && e === ']' ? 'bmatrix' : b === '{' && e === '}' ? 'Bmatrix' : b === '|' && e === '|' ? 'vmatrix' : b === '‖' && e === '‖' ? 'Vmatrix' : b === '{' && e === '' ? 'cases' : '';
          if (env) return '\\begin{' + env + '}' + mRows(only) + '\\end{' + env + '}';
        }
        const m = (c) => c === '' ? '.' : c === '{' ? '\\{' : c === '}' ? '\\}' : c === '〈' || c === '⟨' ? '\\langle' : c === '〉' || c === '⟩' ? '\\rangle' : c === '⌊' ? '\\lfloor' : c === '⌋' ? '\\rfloor' : c === '⌈' ? '\\lceil' : c === '⌉' ? '\\rceil' : c === '‖' ? '\\|' : c;
        return '\\left' + m(b) + es.map(omml).join(s === '|' ? '\\middle|' : s) + '\\right' + m(e); }
      case 'nary': { const c = pr(el, 'naryPr', 'chr') ?? '∫', on = (k) => /^(1|on|true)$/.test(pr(el, 'naryPr', k) || '');
        const lo = on('subHide') ? '' : arg(el, 'sub'), hi = on('supHide') ? '' : arg(el, 'sup');
        return (NARY[c] || c) + (lo ? '_{' + lo + '}' : '') + (hi ? '^{' + hi + '}' : '') + ' ' + arg(el, 'e'); }
      case 'func': { const f = arg(el, 'fName').trim();
        return (/^\\[A-Za-z]+$/.test(f) || OPLIM.test(f) || /^\\[A-Za-z]+_\{/.test(f) ? f : FUNC.test(f.replace(/^\\mathrm\{(.*)\}$/, '$1')) ? '\\' + f.replace(/^\\mathrm\{(.*)\}$/, '$1') : '\\operatorname{' + f.replace(/^\\mathrm\{(.*)\}$/, '$1') + '}') + ' ' + arg(el, 'e'); }
      case 'limLow': { const b = arg(el, 'e'), l = arg(el, 'lim');
        if (ARR[b.trim()]) return ARR[b.trim()] + '[' + l + ']{}';   // Pfeil mit Text darunter (\xrightarrow[…]{})
        if (/^⏟$/.test(l.trim())) return '\\underbrace{' + b + '}';
        const nb = b.trim(); if (OPLIM.test(nb + ' ')) return nb + '_{' + l + '}';
        if (/^\\underbrace\{/.test(nb) && !/_\{/.test(nb.slice(-1))) return nb + '_{' + l + '}';
        return '\\underset{' + l + '}{' + b + '}'; }
      case 'limUpp': { const b = arg(el, 'e'), l = arg(el, 'lim');
        if (ARR[b.trim()]) return ARR[b.trim()] + '{' + l + '}';   // Pfeil mit Text darüber
        if (/^\\x[A-Za-z]+\[[\s\S]*\]\{\}$/.test(b.trim())) return b.trim().slice(0, -2) + '{' + l + '}';
        if (/^⏞$/.test(l.trim())) return '\\overbrace{' + b + '}';
        if (/^\\overbrace\{/.test(b.trim())) return b.trim() + '^{' + l + '}';
        return '\\overset{' + l + '}{' + b + '}'; }
      case 'acc': { const c = pr(el, 'accPr', 'chr') ?? '̂'; return (ACC[c] || '\\hat') + '{' + arg(el, 'e') + '}'; }
      case 'bar': return (pr(el, 'barPr', 'pos') === 'bot' ? '\\underline{' : '\\overline{') + arg(el, 'e') + '}';
      case 'groupChr': { const c = pr(el, 'groupChrPr', 'chr') ?? '⏟', top = pr(el, 'groupChrPr', 'pos') === 'top' || c === '⏞';
        if (ARR[c]) return top ? ARR[c] + '[' + arg(el, 'e') + ']{}' : ARR[c] + '{' + arg(el, 'e') + '}';   // Word: Pfeil unter bzw. über dem Text
        return (top ? '\\overbrace{' : '\\underbrace{') + arg(el, 'e') + '}'; }
      case 'borderBox': return '\\boxed{' + arg(el, 'e') + '}';
      case 'box': return arg(el, 'e');
      case 'phant': return '\\phantom{' + arg(el, 'e') + '}';
      case 'eqArr': return '\\begin{aligned}' + kids(el, 'e').map((x) => omml(x).replace(/\\&/g, '&')).join('\\\\') + '\\end{aligned}';
      case 'm': {
        // Spalten abwechselnd rechts/links (so speichern Word und pandoc ausgerichtete Gleichungen) → aligned
        const jc = kids(kid(kid(el, 'mPr'), 'mcs'), 'mc').flatMap((c) => { const p = kid(c, 'mcPr'); return Array(+(mv(kid(p, 'count')) || 1)).fill(mv(kid(p, 'mcJc')) || 'center'); });
        const al = jc.length >= 2 && jc.length % 2 === 0 && jc.every((j, i) => j === (i % 2 ? 'left' : 'right'));
        return al ? '\\begin{aligned}' + mRows(el) + '\\end{aligned}' : '\\begin{matrix}' + mRows(el) + '\\end{matrix}'; }
      case 'ctrlPr': case 'rPr': return '';
      default: return kids(el).length ? all(el) : '';
    }
  }
  const mRows = (m) => kids(m, 'mr').map((r) => kids(r, 'e').map(omml).join(' & ')).join('\\\\');

  // ---------- Shared document setup (Word and PDF import, 1.3.6.8) ----------
  // page size by name (A4, A5 quer …): sizes in mm, 4 mm tolerance; unknown: A4 (hit false)
  function pageName(w, h) { const land = w > h, a = Math.min(w, h), b = Math.max(w, h);
    const SZ = { A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], B5: [176, 250], Letter: [215.9, 279.4], Legal: [215.9, 355.6] };
    const hit = Object.entries(SZ).find(([, d]) => Math.abs(d[0] - a) < 4 && Math.abs(d[1] - b) < 4); return { v: (hit ? hit[0] : 'A4') + (land ? ' quer' : ''), hit: !!hit }; }
  // margins top/right/bottom/left in mm (already rounded) → „rand“ value
  const randVal = (m) => m.every((x) => x === m[0]) ? m[0] + 'mm' : m.map((x) => x + 'mm').join(' ');
  // font name → „schrift“ value with its generic family
  const fontVal = (fnt) => JSON.stringify(fnt + (/times|cambria|georgia|garamond|book|serif/i.test(fnt) ? ', serif' : ', sans-serif'));
  // a paragraph's markdown must not start like a heading, quote or list item: „01. Juli“ – the dot is masked (not the digit: „\01“ stayed visible)
  // a paragraph of nothing but dashes, stars or underscores would be a rule line in Markdown, of equals signs a heading line
  const mdEsc = (md) => /^\s*([-*_=])(\s*\1){2,}\s*$/.test(md) ? md.replace(/[-*_=]/, '\\$&') : md.replace(/^(\s*)(#{1,6}|[>+\-])(\s)/, '$1\\$2$3').replace(/^(\s*)(\d+)([.)])(\s)/, '$1$2\\$3$4');
  // logo lines: h 'l' | 'm' | 'r', top: in the header
  const logoFm = (src, top, h, hmm) => ['logo: ' + src, 'logo-position: ' + (top ? 'oben-' : '') + ({ l: 'links', m: 'mitte', r: 'rechts' })[h], 'logo-hoehe: ' + hmm + 'mm'];
  // page colours: a marker <!--mmbg:#rrggbb--> goes to the page break before it (data-hintergrund); before the first break into fm
  function bgPass(mdb, fm, ext) {
  { const BR = '<div style="break-after:page"'; let m;
    while ((m = /<!--mmbg:(#[0-9a-f]{6})-->\n*/.exec(mdb))) {
      const at = mdb.lastIndexOf(BR, m.index), col = m[1], done = at >= 0 ? false : fm.some((x) => x.startsWith('hintergrund-anfang:'));
      mdb = mdb.slice(0, m.index) + mdb.slice(m.index + m[0].length);
      if (at >= 0) { const end = mdb.indexOf('>', at); if (!/data-hintergrund=/.test(mdb.slice(at, end))) mdb = mdb.slice(0, at + BR.length) + ` data-hintergrund="${col}"` + mdb.slice(at + BR.length); }
      else if (at < 0 && !done && ext) { if (!fm.length) fm.push('minimark: 1'); fm.push('hintergrund-anfang: ' + col); } } }
    return mdb; }

  // ---------- MiniMark writer (shared by the Word and the PDF import, 1.3.6.8) ----------
  // Segments (runs of text with b/i/u/color …) and blocks (p, h, li, tab, code, tbl, page, colbrk, pagebg …) → MiniMark markdown.
  function mdWriter(opt = {}) {
    // ---------- Segmente → Markdown / HTML ----------
  const same = (a, b) => ['b', 'i', 'u', 's', 'sub', 'sup', 'color', 'bg', 'href', 'nb'].every((k) => (a[k] || '') === (b[k] || ''));
  function inline(segs, html, cell) {
    // benachbarte Textstücke mit gleicher Gestaltung zusammenfassen
    const L = [];
    for (const s of segs) { const p = L[L.length - 1]; if (s.t !== undefined && p && p.t !== undefined && same(p, s)) p.t += s.t; else L.push(Object.assign({}, s)); }
    let o = '';
    for (const s of L) {
      if (s.br) { o += html || cell ? '<br>' : '<br>'; continue; }
      if (s.tab) { o += '  '; continue; }
      if (s.fn) { o += '[^' + s.fn + ']'; continue; }
      if (s.math !== undefined) { if (s.math) o += '$' + s.math + '$'; continue; }
      if (s.img) { o += html || s.w ? `<img src="${s.img}" alt="${escAttr(s.alt || '')}"${s.w ? ` width="${s.w}"` : ''}>` : `![${escMd(s.alt || '')}](${s.img})`; continue; }
      if (s.page) continue;
      let t = s.t; if (!t) continue;
      const lead = t.match(/^\s*/)[0], trail = t.slice(lead.length).match(/\s*$/)[0]; let core = t.slice(lead.length, t.length - trail.length);
      if (!core) { o += t; continue; }
      core = html ? escHtml(core) : escMd(core);
      if (s.sub) core = `<sub>${core}</sub>`; if (s.sup) core = `<sup>${core}</sup>`;
      if (s.u) core = `<u>${core}</u>`;
      const st = []; if (s.color && opt.ext !== false) st.push('color:' + s.color); if (s.nb && opt.ext !== false) st.push('font-weight:normal');   // not bold in a bold header cell if (s.bg && opt.ext !== false) st.push('background:' + s.bg);
      if (html) { if (s.s) core = `<del>${core}</del>`; if (s.i) core = `<em>${core}</em>`; if (s.b) core = `<strong>${core}</strong>`; }
      else { if (s.s) core = `~~${core}~~`; if (s.i) core = `*${core}*`; if (s.b) core = `**${core}**`; }
      if (st.length) core = `<span style="${st.join(';')}">${core}</span>`;
      if (s.href) core = html ? `<a href="${escAttr(s.href)}">${core}</a>` : `[${core}](${s.href.replace(/\s/g, '%20').replace(/\)/g, '%29')})`;
      o += lead + core + trail;
    }
    o = o.replace(/\*\*\*\*/g, '').replace(/(<br>)+$/, '');
    if (cell) o = o.replace(/\|/g, '\\|');
    return o;
  }

  function segCells(segs) {
    const cells = [[]]; let lead = true, leadTab = false;
    for (const s of segs) { if (s.tab) { if (lead) { leadTab = true; continue; } if (cells[cells.length - 1].length) cells.push([]); continue; } if (s.t !== undefined && !s.t.trim() && (lead || !cells[cells.length - 1].length)) continue; lead = false; cells[cells.length - 1].push(s); }
    const out = cells.map((c) => inline(c, false, true).trim()); while (out.length && !out[out.length - 1]) out.pop();
    out.lead = leadTab; return out;   // ob die Zeile in Spalte 2 fortsetzt, entscheidet render() anhand von P.x0
  }

  const wrapDiv = (attr, inner) => `<div ${attr}>\n\n${inner}\n\n</div>`;
  function render(list) {
    const res = []; let i = 0;
    while (i < list.length) {
      const b = list[i];
      if (b.kind === 'page') { res.push('<div style="break-after:page"' + (b.ori && opt.ext !== false ? ` data-seite="${b.ori}"` : '') + (b.cont && opt.ext !== false ? ' data-mmcont="1"' : '') + '></div>'); i++; continue; }   // ori: landscape area (1.3.6.25)
      if (b.kind === 'colbrk') { if (opt.ext !== false) res.push('<div style="break-before:column"></div>'); i++; continue; }
      if (b.kind === 'pagebg') { if (opt.ext !== false) res.push('<!--mmbg:' + b.bg + '-->'); i++; continue; }
      if (opt.ext !== false) { const bx = shadedBox(list, i); if (bx) { res.push(bx.md); i = bx.j; continue; } }
      if (b.kind === 'code') {   // Codeblock (1.3.4.8): aufeinanderfolgende Code-Absätze zusammen, Leerzeile dazwischen bleibt
        let j = i, txt = ''; while (j < list.length && list[j].kind === 'code') { txt += (j > i ? '\n' + (list[j].gap ? '\n' : '') : '') + list[j].text; j++; }
        txt = txt.replace(/^\n+|\n+$/g, ''); const f = '`'.repeat(Math.max(3, ...(txt.match(/`{3,}/g) || []).map((x) => x.length + 1)));
        res.push(f + '\n' + txt + '\n' + f); i = j; continue; }
      if (b.kind === 'h') { res.push(b.bg || b.align ? alignWrap(b.md, b.align, b.bg) : b.md); i++; continue; }
      if (b.kind === 'raw') { res.push(b.md); i++; continue; }   // markdown made by the caller (PDF: a printed table of contents, 1.3.9.14)
      // table of contents typed in Word (entry ⇥ dot leader ⇥ page): MiniMark's own one – page numbers and dots from the page view,
      // entries link to their headings; a header line like "Seite" before it is dropped (Jo, test 1.3.5.140)
      if (b.kind === 'tab' && opt.ext !== false) { const isE = (x) => x && x.kind === 'tab' && !x.blank && x.P && x.P.dots && x.cells.length >= 2 && /^\d{1,4}$/.test(x.cells[x.cells.length - 1].trim());
        const k = !isE(b) && b.cells.filter(Boolean).length === 1 && isE(list[i + 1]) ? i + 1 : i; let m = k; while (m < list.length && (isE(list[m]) || (list[m].kind === 'tab' && list[m].blank && isE(list[m + 1])))) m++;
        const es = list.slice(k, m).filter(isE);
        if (es.length >= 3) { const slug = (t) => t.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
          res.push('<!-- toc -->\n' + es.map((x) => { const t = x.cells.slice(0, -1).filter(Boolean).join(' ').replace(/\\([\\`*_{}\[\]()#+.!|-])/g, '$1').replace(/\*\*|__/g, ''); return '- [' + t.replace(/[\[\]\\]/g, '\\$&') + '](#' + slug(t) + ')'; }).join('\n') + '\n<!-- /toc -->'); i = m; continue; } }
      if (b.kind === 'tab') {   // Tabulator-Zeilen: ab zwei aufeinanderfolgenden als Tabelle ohne Rahmen
        let j = i; while (j < list.length && list[j].kind === 'tab' && (list[j].bg || '') === (b.bg || '')) j++;
        let grp = list.slice(i, j); i = j; while (grp.length && grp[grp.length - 1].blank) grp.pop(); while (grp.length && grp[0].blank) grp.shift();
        // Spalte: beginnt eine Zeile (nach führenden Tabulatoren) deutlich rechts vom Anfang der übrigen, setzt sie in Spalte 2 fort
        const xs = grp.filter((g) => !g.blank && g.x0 != null).map((g) => g.x0), base = xs.length ? Math.min(...xs) : 0;
        const rows = grp.map((g) => (!g.blank && g.x0 != null && g.x0 > base + 600 ? [''].concat(g.cells) : g.cells));
        for (const r of rows) if (r[0]) r[0] = r[0].replace(/^(\d+[.)]) /, '$1\u00a0');   // „3. Landeklappen“ nicht zwischen Nummer und Wort umbrechen
        const ip = base >= 280 ? Math.round(base / 120) * 6 : 0;
        const indW = (md) => ip && opt.ext !== false ? wrapDiv(`style="margin-left:${ip}pt"`, md) : md;   // Einzug der Absätze bleibt
        // Aufzählung von Hand (1.3.4.8, Jo): „1.⇥Text“, „a)⇥Text“, „-⇥Text“ – meist nur Zeichen + ein Text: Liste statt Tabelle;
        // Zeilen ohne Zeichen (oft mit Tabulator vorn) gehören als Folgezeilen zum Punkt darüber
        const en = grp.filter((g) => !g.blank && enumOf(g.cells[0]));
        if (en.length >= 2 && en.filter((g) => g.cells.filter(Boolean).length <= 2).length >= en.length * .6) {
          let md = tabList(grp); const ex = []; while (opt.ext !== false && i < list.length && isCont(list[i]) && list[i].ind >= 24) ex.push(list[i++]);   // eingerückte Absätze darunter gehören zum letzten Punkt (1.3.4.12)
          if (ex.length) { const L = md.split('\n'); let k = L.length - 1; while (k > 0 && !/^\s*(\d+\.|-)\s/.test(L[k])) k--; const m = L[k].match(/^(\s*)(\d+\.|-)\s/); md += contMd(m ? m[0].replace(/\S/g, ' ') : '   ', ex); }
          res.push(indW(md)); continue; }
        if (grp.length >= 2 && rows.some((c) => c.length >= 2)) {
          const n = Math.max(...rows.map((c) => c.length)); const row = (c) => '| ' + Array.from({ length: n }, (_, k) => c[k] || ' ').join(' | ') + ' |';
          const rAl = grp.some((g) => g.P) && grp.every((g) => !g.P || g.P.rtab);   // rechtsbündiger Tabstopp: letzte Spalte rechts
          const al = Array(n).fill('---'); if (rAl && n > 1) al[n - 1] = '--:';
          let tb = (opt.ext !== false ? '<!-- rahmen: keine, eng -->' : '<!-- borderless -->') + '\n' + row([]) + '\n|' + al.join('|') + '|\n' + rows.map(row).join('\n');
          if (b.bg && opt.ext !== false) tb = wrapDiv(`style="background:${b.bg};padding:.2em .5em;margin:0"`, tb);
          res.push(indW(tb));   // ohne Rahmen, enge Zeilen, leere Kopfzeile
        } else for (const g of grp) res.push(indW(alignWrap(g.cells.filter(Boolean).join('\u2003\u2003'), g.align, g.bg)));
        continue;
      }
      if (b.kind === 'li') { let j = i; while (j < list.length && list[j].kind === 'li' && (list[j].bg || '') === (b.bg || '')) j++;   // gleicher Hintergrund (1.3.2.7)
        const contd = i > 0 && list[i - 1].kind === 'li';   // nur durch anderen Hintergrund getrennt: Nummerierung läuft weiter
        const items = list.slice(i, j);
        // eingerückte Absätze/Code direkt nach einem Punkt gehören zu ihm (1.3.4.12, Jo) – die Liste läuft danach weiter
        let jx = j; if (opt.ext !== false && !b.bg) { let last = list[j - 1];
          while (jx < list.length) { const x = list[jx];
            if (x.kind === 'li' && !x.bg && jx > j && (x.lpos || 0) === (b.lpos || 0) && (x.il > 0 || x.ord === b.ord)) { last = x; jx++; continue; }   // gleiche Liste läuft weiter
            if (isCont(x) && x.ind >= Math.max(12, (last.tl || 18) - 6)) { jx++; continue; }   // mindestens so weit eingerückt wie der Text des Punkts
            break; }
          }
        // Aufzählung mit Tabulatoren (z. B. „Avgas ⇥ 100LL“): als Tabelle ohne Rahmen mit Aufzählungszeichen – Werte stehen untereinander wie in Word
        if (items.filter((x) => x.segs && x.segs.some((q) => q.tab)).length >= 2 && opt.ext !== false) {
          const rows = []; const cnt2 = [];
          for (const x of items) { cnt2.length = x.il + 1; cnt2[x.il] = (cnt2[x.il] || 0) + 1; const mark = x.ord ? cnt2[x.il] + '.' : '•';
            const lines = [[]]; for (const q of x.segs) { if (q.br) lines.push([]); else lines[lines.length - 1].push(q); }
            lines.forEach((ln, k) => { const c = segCells(ln); if (c.length || !k) rows.push([k ? '' : mark].concat(k && c.lead ? [''] : [], c.length ? c : [''])); }); }   // Folgezeile mit Tabulator vorn: in die Wertespalte
          // HTML-Tabelle: Zeile mit weniger Zellen (z. B. nur Begriff) – letzte Zelle über die restlichen Spalten, damit lange Begriffe die Spalten nicht verbreitern
          const n = Math.max(...rows.map((r) => r.length)), mdh = (h) => h.replace(/\*\*([\s\S]*?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>').replace(/\\\|/g, '|');
          const tr = (c) => { let k = c.length; while (k > 1 && !c[k - 1]) k--; const cs = c.slice(0, k); return '<tr>' + cs.map((x, q) => `<td${q === cs.length - 1 && cs.length < n ? ` colspan="${n - cs.length + 1}"` : ''}>${mdh(x)}</td>`).join('') + '</tr>'; };
          let md = '<!-- rahmen: keine, eng -->\n<table>\n<thead>\n<tr>' + '<th></th>'.repeat(n) + '</tr>\n</thead>\n<tbody>\n' + rows.map(tr).join('\n') + '\n</tbody>\n</table>';
          if (b.lpos >= 6) md = wrapDiv(`style="margin-left:${b.lpos}pt"`, md);
          res.push(md); i = j; continue;
        }
        const cnt = contd ? render.cnt || [] : []; render.cnt = cnt; const parts = []; let pad = '', pend = [];
        const flush = () => { if (pend.length && parts.length) parts[parts.length - 1] += contMd(pad, pend); pend = []; };
        for (const x of list.slice(i, jx)) {
          if (x.kind !== 'li') { pend.push(x); continue; } flush();
          cnt.length = x.il + 1; cnt[x.il] = (cnt[x.il] || 0) + 1; const mk = x.ord ? (x.num != null ? x.num : cnt[x.il]) + '. ' : '- ';
          parts.push('   '.repeat(x.il) + (x.ord ? mk + x.md.slice(3) : x.md)); pad = '   '.repeat(x.il) + ' '.repeat(mk.length); }
        flush(); let md = parts.join('\n'); j = jx;   // Nummer wie in Word (läuft über Unterbrechungen weiter, 1.3.4.8)
        const lp = b.lpos;   // Word: Aufzählungszeichen eingerückt → ganze Liste einrücken
        if (lp >= 6 && opt.ext !== false) md = wrapDiv(`style="margin-left:${lp}pt"`, md);
        if (b.bg && opt.ext !== false) md = wrapDiv(`style="background:${b.bg};padding:.2em .5em;margin:0"`, md);
        res.push(md); i = j; continue; }
      if (b.kind === 'p') {   // gleiche Ausrichtung/Hintergrund/Einzug zusammenfassen
        let j = i; while (j < list.length && list[j].kind === 'p' && list[j].align === b.align && (list[j].bg || '') === (b.bg || '') && (list[j].ind || 0) === (b.ind || 0)) j++;
        let md = joinP(list.slice(i, j)); if (b.align || b.bg) md = alignWrap(md, b.align, b.bg);
        if (b.ind && opt.ext !== false && b.align !== 'center' && b.align !== 'right') md = wrapDiv(`style="margin-left:${b.ind}pt"`, md);
        res.push(md); i = j; continue;
      }
      res.push(b.md); i++;
    }
    return res;
  }
  // ---------- Shaded box → table (Jo, test 1.3.5.137: the boxes of the emergency checklist) ----------
  // A shaded title paragraph followed by paragraphs, list items or tab lines shaded in another colour (until the next paragraph in the
  // title's colour, an unshaded one or a break) is one box in Word: it becomes a borderless full-width table – the title its header row,
  // each paragraph a row (list items: number | text, tab lines: one cell per field). Chosen, moved and split like any table.
  function shadedBox(list, i) {
    const b = list[i]; if (!b || b.kind !== 'p' || !b.bg || !b.psegs || b.md.length > 300) return null;
    // the title may be several paragraphs in its colour
    let h = i + 1; while (h < list.length && list[h].kind === 'p' && list[h].bg === b.bg && list[h].psegs && list[h].md.length <= 300) h++;
    let j = h; while (j < list.length && ['p', 'li', 'tab'].includes(list[j].kind) && list[j].bg && list[j].bg !== b.bg) j++;
    const body = list.slice(h, j).filter((x) => !x.blank); if (!body.length) return null;
    const tabSegs = (sg) => (sg || []).map((q) => q.tab ? { t: '\u2003\u2003' } : q);
    const cellsH = (sg) => { const c = [[]]; let lead = true; for (const q of sg || []) { if (q.tab) { if (!lead && c[c.length - 1].length) c.push([]); continue; } if (q.t !== undefined && !q.t.trim() && (lead || !c[c.length - 1].length)) continue; lead = false; c[c.length - 1].push(q); }
      const o = c.map((x) => inline(x, true).trim()); while (o.length && !o[o.length - 1]) o.pop(); return o; };
    // background of the row dropped from the text; a space between two formatted pieces moves into the second (a lone space between tags is lost in a cell)
    const strip = (h, bg) => h.replace(new RegExp(';?background:' + bg.replace('#', '#?'), 'gi'), '').replace(/style=";/g, 'style="').replace(/<span style="">([\s\S]*?)<\/span>/g, '$1')
      .replace(/(<\/(?:span|strong|em|u|del)>) (<(?:span|strong|em|u|del)\b[^>]*>)/g, '$1$2 ');
    const rows = []; const cnt = [], hasLi = body.some((x) => x.kind === 'li');
    for (const x of body) {
      // with list items the first column holds the numbers: tab lines then stay one cell (fields apart by spaces)
      if (x.kind === 'tab' && hasLi) { const h = inline(tabSegs(x.lsegs), true).trim(); if (h) rows.push({ bg: x.bg, h, al: x.align }); continue; }
      if (x.kind === 'tab') { const c = cellsH(x.lsegs); if (c.length) rows.push({ bg: x.bg, cells: c, rt: !!(x.P && x.P.rtab) }); continue; }
      if (x.kind === 'li') { cnt.length = x.il + 1; cnt[x.il] = (cnt[x.il] || 0) + 1; const n = x.ord ? (x.num != null ? x.num : cnt[x.il]) + '.' : '•';
        rows.push({ bg: x.bg, li: true, mark: (x.il ? '\u2003'.repeat(x.il) : '') + n, h: inline(tabSegs(x.segs), true).trim() }); continue; }
      rows.push({ bg: x.bg, h: inline(tabSegs(x.psegs), true).trim(), al: x.align });
    }
    if (!rows.length) return null;
    // indent after a line break (spaces in Word) stays visible in the cell
    for (const r of rows) if (r.h) r.h = r.h.replace(/<br>( +)/g, (m, sp) => '<br>' + '\u2003'.repeat(sp.length));
    const n = Math.max(1, ...rows.map((r) => r.cells ? r.cells.length : r.li ? 2 : 1));
    const td = (h, span, al) => `<td${span > 1 ? ` colspan="${span}"` : ''}${al ? ` align="${al}"` : ''}>${h}</td>`;
    const tr = (r) => `<tr style="background:${r.bg}">` + (r.cells ? r.cells.map((c, k) => td(strip(c, r.bg), k === r.cells.length - 1 ? n - k : 1, r.rt && k && k === r.cells.length - 1 ? 'right' : '')).join('')
      : r.li ? td(r.mark, 1) + td(strip(r.h, r.bg), n - 1) : td(strip(r.h, r.bg), n, r.al === 'center' || r.al === 'right' ? r.al : '')) + '</tr>';
    const head = `<tr style="background:${b.bg}"><th${n > 1 ? ` colspan="${n}"` : ''}${b.align === 'center' || b.align === 'right' ? ` align="${b.align}"` : ' align="left"'}>${list.slice(i, h).map((x) => strip(inline(tabSegs(x.psegs).map((q) => q.t !== undefined && !q.b && q.t.trim() ? Object.assign({}, q, { nb: true }) : q), true).trim(), b.bg)).join('<br>')}</th></tr>`;
    return { j, md: '<!-- rahmen: keine, volle-breite, eng' + (hasLi ? ', nummernspalte' : '') + ' -->\n<table>\n<thead>\n' + head + '\n</thead>\n<tbody>\n' + rows.map(tr).join('\n') + '\n</tbody>\n</table>' };
  }
  // Folgeabsatz eines Listenpunkts: eingerückt, ohne Hintergrund, nicht zentriert/rechts (Absatz oder Codeblock)
  function isCont(x) { return !!x && x.ind > 0 && !x.bg && (x.kind === 'code' || x.kind === 'p' && x.align !== 'center' && x.align !== 'right' && !/^\$\$/.test(x.md || '')); }
  // als Teil des Punkts schreiben: Absätze als Zeilen (harter Umbruch), Code als eingerückter Codeblock
  function contMd(pad, xs) { let o = '', code = false;
    for (const x of xs) {
      if (x.kind === 'code') { const t = x.text.replace(/^\n+|\n+$/g, ''); const f = '`'.repeat(Math.max(3, ...(t.match(/`{3,}/g) || []).map((y) => y.length + 1)));
        o += '\n' + pad + f + '\n' + t.split('\n').map((l) => l ? pad + l : '').join('\n') + '\n' + pad + f; code = true; continue; }
      const L = x.md.split('\n').map((l) => l.replace(/^\s+/, ''));
      o += (code ? '\n' : '  \n') + L.map((l) => pad + l).join('\n'); code = false; }
    return o; }
  // Aufzählungszeichen von Hand: Zahl, Buchstabe oder Strich/Punkt
  function enumOf(c) { const m = String(c || '').replace(/\\/g, '').replace(/\*\*/g, '').trim().match(/^(?:(\d{1,3})[.)]|([a-z])[.)]|([-–•·*▪◦]))$/i);
    return m ? { n: m[1] ? +m[1] : null, alpha: !!m[2], bul: !!m[3] } : null; }
  function tabList(grp) {
    const items = []; let seenNum = false;
    for (const g of grp) { if (g.blank) continue; const e = enumOf(g.cells[0]); const txt = (e ? g.cells.slice(1) : g.cells).filter(Boolean).join(' ').replace(/\\\|/g, '|').trim();
      if (e && txt) { const lv = e.alpha || (e.bul && seenNum) ? 1 : 0; if (e.n != null) seenNum = true;
        items.push({ pre: lv ? '   ' : '', mk: e.n != null ? e.n + '. ' : e.alpha ? '1. ' : '- ', txt, cont: [] }); }
      else if (txt) { if (items.length) items[items.length - 1].cont.push(txt); else items.push({ pre: '', mk: '', txt, cont: [] }); } }
    return items.map((x) => x.pre + x.mk + x.txt + x.cont.map((t) => '  \n' + x.pre + ' '.repeat(x.mk.length) + t).join('')).join('\n'); }
  // Absätze ohne Abstand dazwischen (Word: Abstand nach/vor ≈ 0) als Zeilen eines Absatzes – so eng wie im Original
  function joinP(ps) { let o = ''; ps.forEach((x, k) => { if (k) o += (ps[k - 1].after <= 100 && x.before <= 100 && !x.gap && !/^\$\$/.test(x.md) && !/^\$\$/.test(ps[k - 1].md) ? '  \n' : '\n\n'); o += x.md; }); return o; }
  function alignWrap(md, al, bg) {
    if (opt.ext === false) return md;
    if (bg) return wrapDiv(`style="background:${bg};padding:.2em .5em;margin:0${al === 'center' || al === 'right' || al === 'justify' ? ';text-align:' + al : ''}"`, md);
    if (al === 'center' || al === 'right') return wrapDiv(`align="${al}"`, md);
    if (al === 'justify') return wrapDiv('style="text-align:justify"', md);
    return md;
  }
    // table model → MiniMark table: rows [{cells:[{h (HTML), span, bg, w (px), al}], head}], noBorder, line (', schwarz' …),
    // full (', volle-breite'), fancy (HTML needed: colours, spans), center; frame/marks: other frame kinds and marks (PDF import)
    function tableMd(m) {
      const { rows, noBorder, line, full, fancy } = m;
      const center = (md) => opt.ext !== false && m.center ? '<div align="center">\n\n' + md + '\n\n</div>' : md;
      const ncol = Math.max(...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0)));
      for (const r of rows) { const n = r.cells.reduce((a, c) => a + c.span, 0); for (let i = n; i < ncol; i++) r.cells.push({ h: '', span: 1, bg: '', w: 0, al: '' }); }
      const pre = opt.ext !== false ? (noBorder ? '<!-- rahmen: keine' + full + ', eng' + (m.marks || '') + ' -->\n' : '<!-- rahmen: ' + (m.frame || 'alle') + line + full + ', eng' + (m.marks || '') + ' -->\n') : noBorder ? '<!-- borderless -->\n' : '';
      // Kopfzeile nur, wenn die erste Zeile wie eine aussieht (als Kopf markiert, fett oder hinterlegt) – sonst leere Kopfzeile, die MiniMark nicht zeigt
      const r0 = rows[0].cells; const headOk = rows[0].head || (r0.some((c) => c.h) && r0.every((c) => !c.h || c.bg || /^<strong>[\s\S]*<\/strong>$/.test(c.h)));
      if (!headOk && noBorder) rows.unshift({ cells: Array.from({ length: ncol }, () => ({ h: '', span: 1, bg: '', w: 0, al: '' })), head: true });
      if (!fancy || opt.ext === false) {
        // Markdown-Tabelle; Zellen-HTML zurück in Markdown-Schreibweise
        const md = (h) => h.replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**').replace(/<em>([\s\S]*?)<\/em>/g, '*$1*').replace(/<del>([\s\S]*?)<\/del>/g, '~~$1~~')
          .replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (m, u, t) => `[${t}](${u.replace(/&amp;/g, '&').replace(/&quot;/g, '"')})`).replace(/\|/g, '\\|').replace(/\n/g, ' ')
          .replace(/&lt;/g, '\\<').replace(/&gt;/g, '\\>').replace(/&amp;/g, '&');   // the cell's HTML entities as Markdown (Jo, test 1.3.6.8: „&gt;“ showed as such)
        const line = (r) => '| ' + r.cells.flatMap((c) => [md(c.h) || ' ', ...Array(c.span - 1).fill(' ')]).join(' | ') + ' |';
        // Spaltenausrichtung: haben alle gefüllten Zellen einer Spalte dieselbe Ausrichtung, gilt sie für die Spalte
        const sep = Array.from({ length: ncol }, (_, k) => { const al = new Set(rows.slice(1).map((r) => r.cells[k]).filter((c) => c && c.h && c.span === 1).map((c) => c.al || 'left'));
          return al.size === 1 ? ({ center: ':---:', right: '---:' })[[...al][0]] || '---' : '---'; });
        return center(pre + [line(rows[0]), '|' + sep.join('|') + '|', ...rows.slice(1).map(line)].join('\n'));
      }
      // HTML-Tabelle (Farben, verbundene Zellen); Kopfzeile = erste Zeile
      // 1.3.3.19 (Jo): haben alle Zellen einer Zeile dieselbe Farbe, gilt sie für die Zeile – wie in MiniMark „Hintergrund für Zeile“; dann bekommt auch die Nummer der Zeile diese Farbe
      const rowBg = (r) => { const b = r.cells[0] && r.cells[0].bg; return b && r.cells.every((c) => c.bg === b) ? b : ''; };
      const cellH = (c, tag, rb) => { const st = []; if (c.bg && c.bg !== rb) st.push('background:' + c.bg); if (c.w) st.push('width:' + c.w + 'px');
        return `<${tag}${c.span > 1 ? ` colspan="${c.span}"` : ''}${c.al ? ` align="${c.al}"` : ''}${st.length ? ` style="${st.join(';')}"` : ''}>${c.h}</${tag}>`; };
      const trH = (r, tag) => { const rb = rowBg(r); return `<tr${rb ? ` style="background:${rb}"` : ''}>` + r.cells.map((c) => cellH(c, tag, rb)).join('') + '</tr>'; };
      const L = ['<table>', '<thead>', trH(rows[0], 'th'), '</thead>'];
      if (rows.length > 1) L.push('<tbody>', ...rows.slice(1).map((r) => trH(r, 'td')), '</tbody>');
      L.push('</table>');
      return center(pre + L.join('\n'));
    }
    return { inline, segCells, render, wrapDiv, alignWrap, tableMd };
  }

  // ---------- Hauptfunktion ----------
  async function docxToMd(buf, opt = {}) {
    const { inline, segCells, render, wrapDiv, alignWrap, tableMd } = mdWriter(opt);   // the MiniMark writer shared with the PDF import
    const z = await unzip(buf);
    const warn = new Set();
    const relsOf = async (part) => { const p = part.replace(/([^/]+)$/, '_rels/$1.rels'); const d = xml(await z.text(p)); const m = new Map();
      if (d) for (const r of d.getElementsByTagName('Relationship')) m.set(r.getAttribute('Id'), { t: r.getAttribute('Target'), ext: r.getAttribute('TargetMode') === 'External', type: r.getAttribute('Type') || '' });
      return m; };
    const docXml = xml(await z.text('word/document.xml')); if (!docXml) throw new Error('nodocx');
    let defTab = 708; try { const st = xml(await z.text('word/settings.xml')); const t = st && deep(st, 'defaultTabStop')[0]; if (t && +av(t, 'val') > 0) defTab = +av(t, 'val'); } catch {}
    const rels = await relsOf('word/document.xml');
    const stylesXml = xml(await z.text('word/styles.xml')), numXml = xml(await z.text('word/numbering.xml'));

    // Formatvorlagen
    const styles = new Map(); let defRpr = null, defPpr = null, defPStyle = null;
    if (stylesXml) {
      const dd = deep(stylesXml, 'docDefaults')[0]; if (dd) { defRpr = deep(dd, 'rPr')[0] || null; defPpr = deep(dd, 'pPr')[0] || null; }
      for (const s of deep(stylesXml, 'style')) {
        const id = av(s, 'styleId'), nm = av(kid(s, 'name'), 'val') || id, type = av(s, 'type');
        styles.set(id, { id, name: nm, type, base: av(kid(s, 'basedOn'), 'val'), pPr: kid(s, 'pPr'), rPr: kid(s, 'rPr') });
        if (type === 'paragraph' && av(s, 'default') === '1') defPStyle = id;
      }
    }
    const chain = (id) => { const out = []; const seen = new Set(); while (id && styles.has(id) && !seen.has(id)) { seen.add(id); const s = styles.get(id); out.push(s); id = s.base; } return out; };
    const headLevel = (id) => { for (const s of chain(id)) { const m = String(s.name).match(/^(?:heading|überschrift|berschrift)\s*(\d)$/i); if (m) return Math.min(6, +m[1]);
        if (/^(title|titel)$/i.test(s.name)) return 1; const ol = kid(s.pPr, 'outlineLvl'); if (ol) { const v = +av(ol, 'val'); if (v >= 0 && v < 6) return v + 1; } } return 0; };
    const stylePProp = (id, ln) => { for (const s of chain(id)) { const x = kid(s.pPr, ln); if (x) return x; } return null; };
    const styleRProp = (id, ln) => { for (const s of chain(id)) { const x = kid(s.rPr, ln); if (x) return x; } return null; };

    // Nummerierung
    const nums = new Map(), absts = new Map(), numOv = new Map(), numCnt = new Map();
    if (numXml) {
      for (const a of deep(numXml, 'abstractNum')) { const lv = new Map(); for (const l of kids(a, 'lvl')) { const ind = kid(kid(l, 'pPr'), 'ind'); lv.set(+av(l, 'ilvl'), { fmt: av(kid(l, 'numFmt'), 'val') || 'bullet', text: av(kid(l, 'lvlText'), 'val') || '', left: ind ? +(av(ind, 'left') ?? av(ind, 'start') ?? 0) : null, hang: ind ? +(av(ind, 'hanging') || 0) : 0, start: kid(l, 'start') ? +av(kid(l, 'start'), 'val') : 1 }); } absts.set(av(a, 'abstractNumId'), lv); }
      for (const n of deep(numXml, 'num')) { nums.set(av(n, 'numId'), av(kid(n, 'abstractNumId'), 'val'));
        for (const o of kids(n, 'lvlOverride')) { const so = kid(o, 'startOverride'); if (so) { if (!numOv.has(av(n, 'numId'))) numOv.set(av(n, 'numId'), new Map()); numOv.get(av(n, 'numId')).set(+av(o, 'ilvl'), +av(so, 'val')); } } }
    }
    const numFmt = (numId, ilvl) => { const a = absts.get(nums.get(numId)); const l = a && a.get(ilvl); return l ? l.fmt : 'bullet'; };
    const numLvl = (numId, ilvl) => { const a = absts.get(nums.get(numId)); return (a && a.get(ilvl)) || null; };
    // Nummer eines Listenpunkts wie in Word (1.3.4.8): je Liste (numId) weiterzählen, auch wenn andere Absätze dazwischen stehen; tiefere Ebenen beginnen neu
    const numNext = (numId, il) => { const c = numCnt.get(numId) || []; numCnt.set(numId, c); c.length = il + 1;
      if (c[il] == null) { const ov = numOv.get(numId); const lv = numLvl(numId, il); c[il] = ov && ov.has(il) ? ov.get(il) : lv ? lv.start : 1; } else c[il]++; return c[il]; };

    // Bilder
    const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff' };
    const imgCache = new Map();
    async function imgData(relMap, rid, base = 'word/') {
      const r = relMap.get(rid); if (!r || r.ext) return null;
      const path = (base + r.t).replace(/[^/]+\/\.\.\//g, '').replace(/^\//, '').replace(/^word\/\/?word\//, 'word/');
      const p = r.t.startsWith('/') ? r.t.slice(1) : path;
      if (imgCache.has(p)) return imgCache.get(p);
      const ext = (p.split('.').pop() || '').toLowerCase(), mime = MIME[ext];
      if (!mime) { warn.add('img:' + ext); imgCache.set(p, null); return null; }
      const b = await z.bytes(p); if (!b) return null;
      let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      const url = 'data:' + mime + ';base64,' + btoa(s); imgCache.set(p, url); return url;
    }

    const sp0 = deep(docXml, 'body')[0] && kid(deep(docXml, 'body')[0], 'sectPr'), mg0 = kid(sp0, 'pgMar');
    const pgW = +av(kid(sp0, 'pgSz'), 'w') || 11906, pgH = +av(kid(sp0, 'pgSz'), 'h') || 16838;
    // theme colours (accent1 … for schemeClr)
    const theme = new Map(); try { const t = xml(await z.text('word/theme/theme1.xml')); const cs = t && deep(t, 'clrScheme')[0];
      for (const c of kids(cs)) { const v = kid(c, 'srgbClr'), s = kid(c, 'sysClr'); theme.set(c.localName, hex(v ? v.getAttribute('val') : s ? s.getAttribute('lastClr') : '')); } } catch {}
    const SCH = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };
    // Farbflächen (Formen ohne Text, hinter dem Text): seitengroß = Seitenhintergrund, flacher Balken = Absatzhintergrund (1.3.2.7)
    function shapeFill(holder) {
      if (holder.localName !== 'anchor' || av(holder, 'behindDoc') !== '1' || deep(holder, 'txbxContent').length || deep(holder, 'blip').length) return null;
      // a theme colour too (Jo, test 1.3.6.22: checklist B's half-transparent page tint in accent4 came in as an empty drawing)
      const sp = deep(holder, 'spPr')[0], sf = sp && kid(sp, 'solidFill'), sc = sf && kid(sf, 'schemeClr'), c = sf && (kid(sf, 'srgbClr') || sc); if (!c) return null;
      let col = c === sc ? theme.get(SCH[sc.getAttribute('val')] || sc.getAttribute('val')) || '' : hex(c.getAttribute('val')); if (!col) return null;
      const al = kid(c, 'alpha'); if (al) { const a = +al.getAttribute('val') / 100000; col = '#' + col.slice(1).match(/../g).map((x) => Math.round(255 - (255 - parseInt(x, 16)) * a).toString(16).padStart(2, '0')).join(''); }
      const ext = kid(holder, 'extent'), cx = ext ? +ext.getAttribute('cx') : 0, cy = ext ? +ext.getAttribute('cy') : 0;
      if (cx >= pgW * 635 * .6 && cy >= pgH * 635 * .6) return { page: col };
      if (cy > 0 && cy <= 540000 && cx >= pgW * 635 * .35) return { bar: col };
      return null; }
    // the same as a VML shape (older Word files, checklist A: half-transparent page tints as v:rect) – 1.3.6.26
    function vmlFill(pict) {
      if (deep(pict, 'txbxContent').length || deep(pict, 'imagedata').length) return null;
      const sh = kids(pict).find((x) => /^(rect|shape|roundrect)$/.test(x.localName)); if (!sh) return null;
      const st = sh.getAttribute('style') || '', pt = (k) => { const m = st.match(new RegExp('(?:^|;)\\s*' + k + ':\\s*([\\d.]+)(pt|in|cm|mm)?')); if (!m) return 0; return +m[1] * ({ in: 72, cm: 72 / 2.54, mm: 72 / 25.4 }[m[2]] || 1); };
      const w = pt('width'), h = pt('height'); if (sh.getAttribute('filled') === 'f') return null;
      let fc = (sh.getAttribute('fillcolor') || '').trim().split(/\s/)[0]; if (/^#[0-9a-f]{3}$/i.test(fc)) fc = '#' + fc.slice(1).split('').map((x) => x + x).join('');
      let col = /^#[0-9a-f]{6}$/i.test(fc) ? fc.toLowerCase() : ''; if (!col) return null;
      const fl = kid(sh, 'fill'), op = fl && fl.getAttribute('opacity'); if (op) { let a = parseFloat(op); if (/f$/.test(op)) a /= 65536; if (a > 0 && a < 1) col = '#' + col.slice(1).match(/../g).map((x) => Math.round(255 - (255 - parseInt(x, 16)) * a).toString(16).padStart(2, '0')).join(''); }
      if (w * 20 >= pgW * .6 && h * 20 >= pgH * .6) return { page: col };
      if (h > 0 && h <= 42.5 && w * 20 >= pgW * .35) return { bar: col };
      return null; }
    KEEP_WHITE = deep(docXml, 'anchor').some((h) => { const f = shapeFill(h); return f && f.page; }) || deep(docXml, 'pict').some((p) => { const f = vmlFill(p); return f && f.page; });
    const pgM = { t: (+av(mg0, 'top') || 1417) * 635, l: (+av(mg0, 'left') || 1417) * 635 };   // Twips → EMU
    // Fußnoten
    const fnMap = new Map(); let fnNo = 0; const fnDefs = [];
    const fnXml = xml(await z.text('word/footnotes.xml')), fnRels = await relsOf('word/footnotes.xml');

    // ---------- Absatzinhalt → Segmente ----------
    // Segment: {t:text, b,i,u,s,sub,sup,color,bg,href} | {img:url,w} | {br:1} | {tab:1} | {fn:n} | {math:latex}
    async function runsOf(el, ctx, out, fmt) {
      for (const c of kids(el)) {
        const ln = c.localName;
        if (ln === 'r') await runOf(c, ctx, out, fmt);
        else if (ln === 'hyperlink') { const rid = c.getAttribute('r:id'); const r = rid && ctx.rels.get(rid); const href = r ? r.t : (av(c, 'anchor') ? '#' + av(c, 'anchor') : '');
          await runsOf(c, ctx, out, Object.assign({}, fmt, { href })); }
        else if (ln === 'fldSimple' && hfField(c, ctx, out)) continue;
        else if (ln === 'ins' || ln === 'smartTag' || ln === 'customXml' || ln === 'fldSimple' || ln === 'sdtContent' || ln === 'dir' || ln === 'bdo') await runsOf(c, ctx, out, fmt);
        else if (ln === 'sdt') await runsOf(kid(c, 'sdtContent'), ctx, out, fmt);
        else if (ln === 'oMath') out.push({ math: omml(c).trim() });
        else if (ln === 'oMathPara') out.push({ math: omml(c).trim(), block: true });
        else if (ln === 'AlternateContent') { const ch = kid(c, 'Choice'); if (ch) await runsOf(ch, ctx, out, fmt); }
      }
    }
    const HF_FLD = /^(PAGE|NUMPAGES|SECTIONPAGES|DATE|PRINTDATE|TIME)\b/, hfPh = (k) => k === 'PAGE' ? '{seite}' : k === 'DATE' || k === 'PRINTDATE' || k === 'TIME' ? '{heute}' : '{seiten}';   // Datumsfeld → {heute} (1.3.3.18)
    function hfField(c, ctx, out) { if (!ctx.hf) return false; const m = String(av(c, 'instr') || '').trim().match(HF_FLD); if (!m) return false; out.push({ t: hfPh(m[1]) }); return true; }
    // Schrift und Größe des Textes zählen – die häufigste wird Dokumentschrift
    const stat = { font: new Map(), sz: new Map(), lh: new Map() };
    function countRun(r, ctx, len) {
      const rPr = kid(r, 'rPr'); { const so = kid(rPr, 'sz') || (ctx.pStyle && styleRProp(ctx.pStyle, 'sz')) || (defRpr && kid(defRpr, 'sz')); var szR = so ? +av(so, 'val') : 20; }
      if (!len || ctx.hf) return szR;
      const fo = kid(rPr, 'rFonts') || (ctx.pStyle && styleRProp(ctx.pStyle, 'rFonts')) || (defRpr && kid(defRpr, 'rFonts')); const fn = fo && (av(fo, 'ascii') || av(fo, 'hAnsi'));
      const so = kid(rPr, 'sz') || (ctx.pStyle && styleRProp(ctx.pStyle, 'sz')) || (defRpr && kid(defRpr, 'sz')); const sz = so ? +av(so, 'val') : 20;
      if (fn && !/wingdings|webdings|symbol/i.test(fn)) stat.font.set(fn, (stat.font.get(fn) || 0) + len); if (!headLevel(ctx.pStyle)) stat.sz.set(sz, (stat.sz.get(sz) || 0) + len);
      return sz;
    }
    const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    function rFmt(rPr, pStyle, rStyle) {
      const g = (ln) => kid(rPr, ln) || (rStyle ? styleRProp(rStyle, ln) : null) || (pStyle && !ctxIsHead(pStyle) ? styleRProp(pStyle, ln) : null);
      const f = {};
      if (on(g('b'))) f.b = 1; if (on(g('i'))) f.i = 1;
      const u = g('u'); if (u && av(u, 'val') !== 'none') f.u = 1;
      if (on(g('strike')) || on(g('dstrike'))) f.s = 1;
      const va = av(g('vertAlign'), 'val'); if (va === 'superscript') f.sup = 1; else if (va === 'subscript') f.sub = 1;
      const col = hex(av(g('color'), 'val')); if (col && !nearBlack(col)) f.color = col;
      const hl = av(g('highlight'), 'val'); if (hl && HL[hl]) f.bg = HL[hl];
      const fill = shdColor(g('shd')); if (fill && !f.bg) f.bg = fill;
      if (on(g('vanish'))) f.hide = 1;
      if (on(g('caps'))) f.caps = 1;
      return f;
    }
    const ctxIsHead = (id) => headLevel(id) > 0;
    // Schrift mit fester Zeichenbreite (Code) – 1.3.4.8
    const MONO = /mono|courier|consolas|menlo|monaco|lucida console|lucida sans typewriter|source code|fira code|jetbrains|inconsolata|andale/i;
    function monoRun(r, ctx) { const fo = kid(kid(r, 'rPr'), 'rFonts') || (ctx.pStyle && styleRProp(ctx.pStyle, 'rFonts')) || (defRpr && kid(defRpr, 'rFonts')); const fn = fo && (av(fo, 'ascii') || av(fo, 'hAnsi')); return !!fn && MONO.test(fn); }
    // Formatvorlage für vorformatierten Text / Code (in jeder Sprache von Word)
    const preStyle = (id) => { for (const s of chain(id)) if (/preformatted|vorformatiert|^code$|quelltext|source ?code|plain text|nur text|html.*pre/i.test(String(s.name || ''))) return true; return false; };
    function symFont(r, ctx) { const fo = kid(kid(r, 'rPr'), 'rFonts') || (ctx.pStyle && styleRProp(ctx.pStyle, 'rFonts')); const fn = fo && (av(fo, 'ascii') || av(fo, 'hAnsi') || av(fo, 'cs')); return !!fn && /wingdings/i.test(fn); }
    async function runOf(r, ctx, out, fmt) {
      const f = Object.assign({}, fmt, rFmt(kid(r, 'rPr'), ctx.pStyle, av(kid(kid(r, 'rPr'), 'rStyle'), 'val')));
      if (f.hide) return;
      for (const c of kids(r)) {
        const ln = c.localName;
        if (ctx.fld && ctx.fld.skip && ln !== 'fldChar' && ln !== 'instrText') continue;
        if (ln === 't') { let tx = c.textContent; if (symFont(r, ctx)) tx = [...tx].map((ch) => { const k = ch.codePointAt(0); return k >= 0xf000 && k <= 0xf0ff || k < 0x100 && k > 0x20 ? (WD[k & 0xff] || '•') : ch; }).join('');   // Wingdings-Text: Zeichen sind Symbole
          else tx = tx.replace(/[\uf020-\uf0ff]/g, (ch) => WD[ch.charCodeAt(0) & 0xff] || '•');   // Symbol aus privatem Bereich ohne Schriftangabe
          out.push(Object.assign({ t: f.caps ? tx.toUpperCase() : tx, sz: countRun(r, ctx, c.textContent.length) }, monoRun(r, ctx) ? { mono: 1 } : null, f)); }
        else if (ln === 'tab' || ln === 'ptab') out.push({ tab: 1 });
        else if (ln === 'br' || ln === 'cr') { const ty = av(c, 'type'); if (ty === 'page') out.push({ page: 1 }); else if (ty === 'column') out.push({ colbr: 1 }); else out.push({ br: 1 }); }
        else if (ln === 'noBreakHyphen') out.push(Object.assign({ t: '‑' }, f));
        else if (ln === 'sym') { const ch = av(c, 'char'); if (ch) { const code = parseInt(ch, 16); out.push(Object.assign({ t: code >= 0xf000 ? (WD[code & 0xff] || '•') : String.fromCharCode(code) }, f)); } }
        else if (ln === 'footnoteReference') { const id = av(c, 'id'); if (!fnMap.has(id)) fnMap.set(id, ++fnNo); out.push({ fn: fnMap.get(id) }); }
        else if (ln === 'fldChar') { const ty = av(c, 'fldCharType'); if (ty === 'begin') { ctx.fld = { code: '', skip: true };
            // altes Word-Formularfeld „Kontrollkästchen“ (Mac: Entwicklertools › Kontrollkästchen) – hat kein eigenes Zeichen (1.3.3.4)
            const cb = kid(kid(c, 'ffData'), 'checkBox'); if (cb) { const ck = kid(cb, 'checked'), df = kid(cb, 'default'); const on = ck ? !/^(0|false|off)$/.test(av(ck, 'val') || '') : /^(1|true|on)$/.test(av(df, 'val') || ''); out.push({ t: on ? '☒' : '☐', cbx: true }); } } else if (ty === 'separate' && ctx.fld) { ctx.fld.skip = !!ctx.fld.done; } else if (ty === 'end') ctx.fld = null; }
        else if (ln === 'instrText') { if (ctx.fld) { ctx.fld.code += c.textContent; const m = ctx.fld.code.trim().match(HF_FLD); if (m && ctx.hf) { out.push({ t: hfPh(m[1]) }); ctx.fld.skip = true; ctx.fld.done = true; } } }
        else if (ln === 'drawing') await drawingOf(c, ctx, out);
        else if (ln === 'pict' || ln === 'object') await pictOf(c, ctx, out);
        else if (ln === 'AlternateContent') { const ch = kid(c, 'Choice'); if (ch) for (const d of kids(ch)) { if (d.localName === 'drawing') await drawingOf(d, ctx, out); else if (d.localName === 'pict') await pictOf(d, ctx, out); } }
      }
    }
    // Zeichnung: Bild (inline/verankert) oder Textfeld (Kasten); reine Formen werden gezählt
    async function drawingOf(d, ctx, out) {
      for (const holder of kids(d)) {
        const anchored = holder.localName === 'anchor';
        // shape, group or canvas (not a page/bar background): part of a drawing (drawMd)
        { const gd = deep(holder, 'graphicData')[0], u = gd ? gd.getAttribute('uri') || '' : '';
          if (DRAW && ctx.draw && /wordprocessing(Shape|Group|Canvas)/.test(u) && !shapeFill(holder)) { ctx.draw.push({ holder, rels: ctx.rels }); continue; } }
        const ext = kid(holder, 'extent'), w = ext ? emuPx(ext.getAttribute('cx')) : 0;
        const blip = deep(holder, 'blip')[0];
        const txbx = deep(holder, 'txbxContent');
        if (txbx.length) { for (const t of txbx) { if (t.closest && t.closest('Fallback')) continue; ctx.boxes.push({ el: t, pos: anchorPos(holder, ctx), rels: ctx.rels }); } continue; }
        if (blip) { const rid = blip.getAttribute('r:embed') || blip.getAttribute('r:link'); const url = await imgData(ctx.rels, rid, ctx.base);
          if (url) { const seg = { img: url, w, hpx: ext ? emuPx(ext.getAttribute('cy')) : 0, alt: (kid(holder, 'docPr') || {}).getAttribute?.('descr') || '' };
            if (anchored) { const ph = kid(holder, 'positionH'); const al = ph && kid(ph, 'align'); const of = ph && kid(ph, 'posOffset');
              seg.hal = al ? al.textContent.trim() : ''; seg.hx = of ? +of.textContent : null; seg.hrel = ph ? ph.getAttribute('relativeFrom') : ''; ctx.floats.push(seg); }
            else out.push(seg); }
          continue; }
        const sf = shapeFill(holder); if (sf) { if (sf.page) { ctx.pageBg = sf.page; ctx.pageBgPre = !out.some((q) => q.page); } else ctx.barBg = sf.bar; continue; }
        ctx.shapes++;
      }
    }
    async function pictOf(p, ctx, out) {
      // a floating VML drawing (shapes, lines, groups, text boxes): part of a drawing, like DrawingML (1.3.6.26); a floating picture
      // too while a drawing is being gathered (checklist D: Word's picture of a turned WordArt label stood below the drawing – Jo, test 1.3.6.26)
      { const root = kids(p).find((x) => VML_SHAPES.test(x.localName));
        if (DRAW && ctx.draw && root && !vmlFill(p) && /position:\s*absolute/i.test(root.getAttribute('style') || '') && !(root.localName !== 'group' && kid(root, 'imagedata') && !state.drw)) { ctx.draw.push({ vml: root, holder: root, rels: ctx.rels }); return; } }
      const tb = deep(p, 'txbxContent'); if (tb.length) { for (const t of tb) ctx.boxes.push({ el: t, pos: { y: 0, x: 0, i: ctx.boxes.length }, rels: ctx.rels }); return; }
      const im = deep(p, 'imagedata')[0]; if (im) { const url = await imgData(ctx.rels, im.getAttribute('r:id'), ctx.base); const sh = deep(p, 'shape')[0]; const st = sh ? sh.getAttribute('style') || '' : ''; const m = st.match(/width:([\d.]+)pt/);
        if (url) out.push({ img: url, w: m ? Math.round(+m[1] * 96 / 72) : 0, alt: '' }); return; }
      const vf = vmlFill(p); if (vf) { if (vf.page) { ctx.pageBg = vf.page; ctx.pageBgPre = !out.some((q) => q.page); } else ctx.barBg = vf.bar; return; }
      ctx.shapes++;
    }
    function anchorPos(h, ctx) {
      const pv = kid(h, 'positionV'), ph = kid(h, 'positionH');
      const off = (x) => { const o = kid(x, 'posOffset'); return o ? +o.textContent : 0; };
      const rv = pv ? pv.getAttribute('relativeFrom') : 'paragraph', rh = ph ? ph.getAttribute('relativeFrom') : 'column';
      const y = rv === 'page' ? off(pv) - pgM.t : (rv === 'margin' || rv === 'topMargin') ? off(pv) : (ctx.yEst || 0) + off(pv);
      const x = (ph ? off(ph) : 0) - (rh === 'page' ? pgM.l : 0);   // alles auf den Textbereich beziehen
      return { y, x, i: ctx.boxes.length };
    }

    // ---------- Drawings → image with shapes and text boxes on it (MiniMark 25, 1.3.5.136, Jo: Airwork and traffic circuit) ----------
    // With Extended MD a drawing becomes one image (white, or the pictures of the drawing put together) with MiniMark shapes and text
    // boxes on it. A drawing is a Word drawing canvas or group (one anchor), or the loose shapes of consecutive paragraphs without text
    // (each anchored to its own paragraph – their height is worked out from the heights of the paragraphs before, as Word lays them out).
    const DRAW = opt.ext !== false;
    // colour of a fill/line element: srgbClr | schemeClr | prstClr (+ alpha) → '#rrggbb' or '#rrggbbaa'
    function dmlColor(el) { if (!el) return ''; let c = kid(el, 'srgbClr'), v = '';
      if (c) v = hex(c.getAttribute('val')); else if ((c = kid(el, 'schemeClr'))) { const n = c.getAttribute('val'); v = theme.get(SCH[n] || n) || (/^(tx1|dk1)$/.test(n) ? '#000000' : /^(bg1|lt1)$/.test(n) ? '#ffffff' : ''); }
      else if ((c = kid(el, 'prstClr'))) v = { black: '#000000', white: '#ffffff', red: '#ff0000', blue: '#0000ff', green: '#008000', yellow: '#ffff00' }[c.getAttribute('val')] || '#000000';
      else if ((c = kid(el, 'sysClr'))) v = hex(c.getAttribute('lastClr')) || '#000000';
      if (!v || !c) return v; const al = kid(c, 'alpha'); if (al) { const a = Math.round(+al.getAttribute('val') / 100000 * 255); if (a < 250) v += a.toString(16).padStart(2, '0'); }
      return v; }
    const xfrmOf = (pr) => { const x = kid(pr, 'xfrm'); if (!x) return null; const g = (ln, a) => { const e = kid(x, ln); return e ? +e.getAttribute(a) || 0 : 0; };
      return { x: g('off', 'x'), y: g('off', 'y'), cx: g('ext', 'cx'), cy: g('ext', 'cy'), chx: g('chOff', 'x'), chy: g('chOff', 'y'), chcx: g('chExt', 'cx'), chcy: g('chExt', 'cy'),
        rot: (+x.getAttribute('rot') || 0) / 60000, fh: x.getAttribute('flipH') === '1', fv: x.getAttribute('flipV') === '1' }; };
    // line and fill of a shape (spPr, else the shape style's references)
    function dmlLook(sp, sty) {
      const ln = kid(sp, 'ln'), lnRef = kid(sty, 'lnRef'), fillRef = kid(sty, 'fillRef');
      let lw = 0, lc = '#000000', dash = false, dot = false, hs = false, he = false, bg = '';
      if (ln && kid(ln, 'noFill')) lw = 0; else if (ln || (lnRef && +lnRef.getAttribute('idx') > 0)) { lw = Math.max(0.25, Math.round((ln && +ln.getAttribute('w') || 9525) / 12700 * 100) / 100);   // in pt, as Word has it (Jo, 10.11.2026: one unit for all lines)
        lc = (ln && dmlColor(kid(ln, 'solidFill'))) || dmlColor(lnRef) || '#000000'; }
      if (ln) { const d = kid(ln, 'prstDash'); dash = !!d && d.getAttribute('val') !== 'solid'; dot = dash && /dot/i.test(d.getAttribute('val')) && !/dash/i.test(d.getAttribute('val')); const t = (n) => { const e = kid(ln, n); return !!e && !/^none$/.test(e.getAttribute('type') || 'none'); }; hs = t('headEnd'); he = t('tailEnd'); }
      if (kid(sp, 'noFill')) bg = ''; else if (kid(sp, 'solidFill')) bg = dmlColor(kid(sp, 'solidFill')); else if (kid(sp, 'gradFill')) bg = dmlColor(deep(kid(sp, 'gradFill'), 'gs')[0]); else if (fillRef && +fillRef.getAttribute('idx') > 0) bg = dmlColor(fillRef);
      return { lw, lc: lc.slice(0, 7), dash, dot, hs, he, bg }; }
    // Word's custom outline → "W H M x y C … Z" (arcs as short lines)
    function custPath(g) {
      const P = kids(kid(g, 'pathLst'), 'path'); if (!P.length) return null; const W = +P[0].getAttribute('w') || 0, H = +P[0].getAttribute('h') || 0; let d = [], cur = [0, 0];
      for (const p of P) { const sx = W && +p.getAttribute('w') ? W / +p.getAttribute('w') : 1, sy = H && +p.getAttribute('h') ? H / +p.getAttribute('h') : 1;
        const pt = (e) => [+e.getAttribute('x') * sx || 0, +e.getAttribute('y') * sy || 0];
        for (const c of kids(p)) { const q = kids(c, 'pt').map(pt);
          if (c.localName === 'moveTo' && q[0]) { d.push('M', ...q[0]); cur = q[0]; }
          else if (c.localName === 'lnTo' && q[0]) { d.push('L', ...q[0]); cur = q[0]; }
          else if (c.localName === 'cubicBezTo' && q.length === 3) { d.push('C', ...q[0], ...q[1], ...q[2]); cur = q[2]; }
          else if (c.localName === 'quadBezTo' && q.length === 2) { d.push('Q', ...q[0], ...q[1]); cur = q[1]; }
          else if (c.localName === 'arcTo') { const wr = +c.getAttribute('wR') * sx, hr = +c.getAttribute('hR') * sy, st = +c.getAttribute('stAng') / 60000 * Math.PI / 180, sw = +c.getAttribute('swAng') / 60000 * Math.PI / 180;
            const cx = cur[0] - wr * Math.cos(st), cy = cur[1] - hr * Math.sin(st); for (let k = 1; k <= 12; k++) { const a = st + sw * k / 12; cur = [cx + wr * Math.cos(a), cy + hr * Math.sin(a)]; d.push('L', ...cur); } }
          else if (c.localName === 'close') d.push('Z'); } }
      const r = (v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v;
      return W && H && d.length ? { w: W, h: H, d: d.map(r).join(' ') } : null; }
    // all parts of one anchored drawing, in absolute EMU (x from the column, y from the start of the drawing region)
    function drawParts(item, out) {
      if (item.pic) { out.push({ k: 'pic', url: item.url, bx: item.bx, by: item.by, bw: item.bw, bh: item.bh, alt: item.alt, top: !!item.top, z: -1, n: out.length }); return; }
      if (item.vml) { vmlParts(item, out); return; }
      const h = item.holder, ext = kid(h, 'extent'), W = ext ? +ext.getAttribute('cx') : 0, H = ext ? +ext.getAttribute('cy') : 0;
      const ph = kid(h, 'positionH'), pv = kid(h, 'positionV'), off = (x) => { const o = kid(x, 'posOffset'); return o ? +o.textContent : 0; };
      const rh = ph ? ph.getAttribute('relativeFrom') : 'column', rv = pv ? pv.getAttribute('relativeFrom') : 'paragraph';
      const al = (x) => { const a = kid(x, 'align'); return a ? a.textContent.trim() : ''; }, colW = (pgW - (+av(kid(sp0, 'pgMar'), 'left') || 1417) - (+av(kid(sp0, 'pgMar'), 'right') || 1417)) * 635;
      let X = h.localName === 'inline' ? 0 : (al(ph) === 'center' ? (colW - W) / 2 : al(ph) === 'right' ? colW - W : off(ph)) - (rh === 'page' ? pgM.l : 0);
      let Y = h.localName === 'inline' || rv === 'paragraph' || rv === 'line' ? item.py + (h.localName === 'inline' ? 0 : off(pv)) : (off(pv) - (rv === 'page' ? pgM.t : 0)) - (item.top || 0);
      const z = +h.getAttribute('relativeHeight') || 0, rels = item.rels;
      const gd = deep(h, 'graphicData')[0], root = gd && kids(gd)[0]; if (!root) return;
      const add = (o) => { o.z = z; o.n = out.length; out.push(o); };
      const T0 = { ox: X, oy: Y, sx: 1, sy: 1, cx0: 0, cy0: 0 };
      const map = (T, x, y) => [T.ox + (x - T.cx0) * T.sx, T.oy + (y - T.cy0) * T.sy];
      const prim = (el, T, top, G) => {
        const ln = el.localName;
        if (ln === 'wsp') { const sp = kid(el, 'spPr'), xf = xfrmOf(sp); let bx, by, bw, bh;
          if (top || !xf) { bx = X; by = Y; bw = W; bh = H; } else { [bx, by] = map(T, xf.x, xf.y); bw = xf.cx * T.sx; bh = xf.cy * T.sy; }
          const pg = kid(sp, 'prstGeom'), cg = kid(sp, 'custGeom'), prst = pg ? pg.getAttribute('prst') : cg ? 'cust' : 'rect';
          const tx = deep(el, 'txbxContent').filter((t) => !(t.closest && t.closest('Fallback')))[0];
          add({ k: 'sp', G, el, prst, cust: cg ? custPath(cg) : null, tx, bx, by, bw, bh, rot: xf ? xf.rot : 0, fh: !!(xf && xf.fh), fv: !!(xf && xf.fv), look: dmlLook(sp, kid(el, 'style')), body: kid(el, 'bodyPr'), rels }); return; }
        if (ln === 'pic') { const sp = kid(el, 'spPr'), xf = xfrmOf(sp), bl = deep(el, 'blip')[0]; let bx, by, bw, bh;
          if (top || !xf) { bx = X; by = Y; bw = W; bh = H; } else { [bx, by] = map(T, xf.x, xf.y); bw = xf.cx * T.sx; bh = xf.cy * T.sy; }
          // cropped picture (srcRect, 1/1000 %): only that part is drawn – Word crops small pieces out of a larger picture (Jo, test 1.3.5.148)
          const sr = deep(el, 'srcRect')[0], cr = (a) => sr ? (+sr.getAttribute(a) || 0) / 100000 : 0;
          if (bl) add({ k: 'pic', G, rid: bl.getAttribute('r:embed') || bl.getAttribute('r:link'), bx, by, bw, bh, crop: sr ? [cr('l'), cr('t'), cr('r'), cr('b')] : null, rels }); return; }
        // nested groups map through their parent's transform (T), not the drawing's – otherwise their parts land near the top left corner
        if (ln === 'wgp' || ln === 'grpSp') { const xf = xfrmOf(kid(el, 'grpSpPr')); let TG = T;
          if (xf) { let gx, gy, gw, gh; if (top) { gx = X; gy = Y; gw = W; gh = H; } else { [gx, gy] = map(T, xf.x, xf.y); gw = xf.cx * T.sx; gh = xf.cy * T.sy; }
            TG = { ox: gx, oy: gy, cx0: xf.chx, cy0: xf.chy, sx: xf.chcx ? gw / xf.chcx : 1, sy: xf.chcy ? gh / xf.chcy : 1 }; }
          for (const c of kids(el)) prim(c, TG, false, G || (top ? null : el)); return; }
        if (ln === 'wpc') { const T = { ox: X, oy: Y, sx: 1, sy: 1, cx0: 0, cy0: 0 };
          const bgf = kid(kid(el, 'bg'), 'solidFill'); if (bgf) add({ k: 'bg', col: dmlColor(bgf), bx: X, by: Y, bw: W, bh: H });
          for (const c of kids(el)) prim(c, T, false, null); return; }
      };
      prim(root, T0, true, null);
    }
    // ---------- VML drawings (older Word files: checklist A and C „Airwork“, „Platzrundenschema“) → the same parts as DrawingML (1.3.6.26) ----------
    const VML_SHAPES = /^(group|line|shape|rect|oval|roundrect|polyline)$/;
    const vmlStyle = (el) => { const o = {}; for (const kv of (el.getAttribute('style') || '').split(';')) { const i = kv.indexOf(':'); if (i > 0) o[kv.slice(0, i).trim().toLowerCase()] = kv.slice(i + 1).trim(); } return o; };
    // absolute length → EMU (no unit: px, as in VML at the top level)
    const vmlLen = (v) => { const m = String(v == null ? '' : v).trim().match(/^(-?[\d.]+)\s*(pt|in|cm|mm|px|emu)?$/i); if (!m) return 0; return +m[1] * ({ pt: 12700, in: 914400, cm: 360000, mm: 36000, px: 9525, emu: 1 }[(m[2] || 'px').toLowerCase()]); };
    const vmlPair = (v, d0 = 0, d1 = 0) => { const p = String(v || '').split(','); return [p[0] !== undefined && p[0].trim() !== '' ? parseFloat(p[0]) : d0, p[1] !== undefined && p[1].trim() !== '' ? parseFloat(p[1]) : d1]; };
    const VML_COL = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', gray: '#808080', silver: '#c0c0c0', maroon: '#800000', navy: '#000080', lime: '#00ff00', aqua: '#00ffff', teal: '#008080', olive: '#808000', purple: '#800080', fuchsia: '#ff00ff' };
    function vmlColor(v) { let c = String(v || '').trim().split(/[\s[]/)[0].toLowerCase(); if (/^#[0-9a-f]{3}$/.test(c)) c = '#' + c.slice(1).split('').map((x) => x + x).join(''); return /^#[0-9a-f]{6}$/.test(c) ? c : VML_COL[c] || ''; }
    // the shape type (v:shapetype by id): its path and defaults
    function vmlType(el) { const t = (el.getAttribute('type') || '').replace(/^#/, ''); if (!t) return null; return deep(docXml, 'shapetype').find((s) => s.getAttribute('id') === t) || { spt: +((t.match(/_t(\d+)$/) || [])[1] || 0), getAttribute: () => null }; }
    // VML path (m l c x e, relative t r v) in the shape's coordinate space → "W H M x y …" (null: formulas, arcs – not drawn as path)
    function vmlPath(path, cs, co) {
      if (!path || /@|w[ar]|a[tr]|q[xy]|h[a-z]/i.test(path)) return null;
      const d = []; let cur = [0, 0], start = [0, 0];
      for (const [, cmd, nums] of String(path).matchAll(/([a-z]+)([^a-z]*)/gi)) {
        const n = nums.replace(/(\d|\.)-/g, '$1,-').split(/[,\s]/).map((x) => x.trim() === '' ? 0 : +x); if (nums.trim() === '') n.length = 0;
        const P = (x, y) => [x - co[0], y - co[1]];
        const c = cmd.toLowerCase();
        if (c === 'm' || c === 't') { for (let i = 0; i + 1 < n.length; i += 2) { cur = c === 'm' ? [n[i], n[i + 1]] : [cur[0] + n[i], cur[1] + n[i + 1]]; d.push(i ? 'L' : 'M', ...P(...cur)); if (!i) start = cur; } }
        else if (c === 'l' || c === 'r') { for (let i = 0; i + 1 < n.length; i += 2) { cur = c === 'l' ? [n[i], n[i + 1]] : [cur[0] + n[i], cur[1] + n[i + 1]]; d.push('L', ...P(...cur)); } }
        else if (c === 'c' || c === 'v') { for (let i = 0; i + 5 < n.length; i += 6) { const q = c === 'c' ? n.slice(i, i + 6) : n.slice(i, i + 6).map((v, k) => v + cur[k % 2]); d.push('C', ...P(q[0], q[1]), ...P(q[2], q[3]), ...P(q[4], q[5])); cur = [q[4], q[5]]; } }
        else if (c === 'x') { d.push('Z'); cur = start; }
        else if (c === 'e' || c === 'nf' || c === 'ns') continue;
        else return null; }
      const r = (v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v;
      return cs[0] > 0 && cs[1] > 0 && d.length ? { w: cs[0], h: cs[1], d: d.map(r).join(' ') } : null; }
    function vmlLook(el, ty) {
      const at = (k) => el.getAttribute(k) ?? (ty && ty.getAttribute(k)), sk = kid(el, 'stroke'), fl = kid(el, 'fill');
      const stroked = at('stroked') !== 'f' && at('stroked') !== 'false' && !(sk && /^(f|false)$/.test(sk.getAttribute('on') || ''));
      const filled = at('filled') !== 'f' && at('filled') !== 'false' && !(fl && /^(f|false)$/.test(fl.getAttribute('on') || ''));
      const lw = stroked ? Math.max(0.25, Math.round((vmlLen(at('strokeweight') || '.75pt') / 12700) * 100) / 100) : 0;
      const ds = sk ? sk.getAttribute('dashstyle') || '' : '', dash = !!ds && ds !== 'solid', dot = dash && /dot/i.test(ds) && !/dash/i.test(ds);
      const arr = (k) => { const v = sk && sk.getAttribute(k); return !!v && v !== 'none'; };
      let bg = filled ? vmlColor(at('fillcolor')) || '#ffffff' : '';
      const op = fl && fl.getAttribute('opacity'); if (bg && op) { let a = parseFloat(op); if (/f$/.test(op)) a /= 65536; if (a <= 0) bg = ''; else if (a < 1) bg += Math.round(a * 255).toString(16).padStart(2, '0'); }
      return { lw, lc: vmlColor(at('strokecolor')) || '#000000', dash, dot, hs: arr('startarrow'), he: arr('endarrow'), bg }; }
    // all parts of one VML drawing (like drawParts): absolute EMU, x from the column, y from the start of the drawing region
    function vmlParts(item, out) {
      const root = item.vml, rels = item.rels, s0 = vmlStyle(root), colW = (pgW - (+av(kid(sp0, 'pgMar'), 'left') || 1417) - (+av(kid(sp0, 'pgMar'), 'right') || 1417)) * 635;
      const hr = s0['mso-position-horizontal-relative'] || 'text', vr = s0['mso-position-vertical-relative'] || 'text', W0 = vmlLen(s0.width), H0 = vmlLen(s0.height);
      const ha = s0['mso-position-horizontal'] || '';
      const X = (ha === 'center' ? (colW - W0) / 2 : ha === 'right' ? colW - W0 : vmlLen(s0['margin-left']) + vmlLen(s0.left)) - (hr === 'page' ? pgM.l : 0);
      const Y = vr === 'page' || vr === 'margin' || vr === 'top-margin-area' ? vmlLen(s0['margin-top']) + vmlLen(s0.top) - (vr === 'page' ? pgM.t : 0) - (item.top || 0) : item.py + vmlLen(s0['margin-top']) + vmlLen(s0.top);
      const z0 = parseFloat(s0['z-index']) || 0;
      const add = (o) => { o.z = z0; o.n = out.length; out.push(o); };
      const map = (T, x, y) => [T.ox + (x - T.cx0) * T.sx, T.oy + (y - T.cy0) * T.sy];
      const prim = (el, T, top, G) => {
        const ln = el.localName; if (!VML_SHAPES.test(ln)) return;
        const st = vmlStyle(el); let bx, by, bw, bh;
        if (top) { bx = X; by = Y; bw = W0; bh = H0; } else { [bx, by] = map(T, parseFloat(st.left) || 0, parseFloat(st.top) || 0); bw = (parseFloat(st.width) || 0) * T.sx; bh = (parseFloat(st.height) || 0) * T.sy; }
        const rot = (parseFloat(st.rotation) || 0) / (/fd$/.test(st.rotation || '') ? 65536 : 1), fh = /x/.test(st.flip || ''), fv = /y/.test(st.flip || '');
        if (ln === 'group') { const cs = vmlPair(el.getAttribute('coordsize'), 1000, 1000), co = vmlPair(el.getAttribute('coordorigin'));
          const TG = { ox: bx, oy: by, cx0: co[0], cy0: co[1], sx: cs[0] ? bw / cs[0] : 1, sy: cs[1] ? bh / cs[1] : 1 };
          for (const c of kids(el)) prim(c, TG, false, G || (top ? null : el)); return; }
        if (ln === 'line') { const pt = (v) => { const [a, b] = String(v || '0,0').split(',').map((x) => x.trim()); return top ? [X + vmlLen(a || 0) - vmlLen(s0['margin-left']) - vmlLen(s0.left), Y + vmlLen(b || 0) - vmlLen(s0['margin-top']) - vmlLen(s0.top)] : map(T, parseFloat(a) || 0, parseFloat(b) || 0); };
          const p1 = pt(el.getAttribute('from')), p2 = pt(el.getAttribute('to'));
          add({ k: 'sp', G, el, prst: 'line', bx: Math.min(p1[0], p2[0]), by: Math.min(p1[1], p2[1]), bw: Math.abs(p2[0] - p1[0]), bh: Math.abs(p2[1] - p1[1]), rot: 0, fh: (p1[0] > p2[0]) !== fh, fv: (p1[1] > p2[1]) !== fv, look: vmlLook(el, null), rels }); return; }
        const ty = vmlType(el), spt = ty ? +(ty.getAttribute && ty.getAttribute('o:spt')) || ty.spt || 0 : 0;
        const im = kid(el, 'imagedata'); if (im) { const rid = im.getAttribute('r:id') || im.getAttribute('r:pict');
          // cropped picture (checklist C: the small planes are parts of one photo – they showed the whole photo, too small to see)
          const cf = (k) => { const v = String(im.getAttribute(k) || '0'); return /f$/.test(v) ? parseFloat(v) / 65536 : parseFloat(v) || 0; }, crop = ['cropleft', 'croptop', 'cropright', 'cropbottom'].map(cf);
          if (rid) add({ k: 'pic', G, rid, bx, by, bw, bh, crop: crop.some((v) => v) ? crop : null, rels }); return; }
        // WordArt (checklist C: „Gegenanflug“, „Querabflug“ … along the circuit): its text as a text field the height of the shape
        const tp = kid(el, 'textpath'); if (tp) { const str = tp.getAttribute('string') || ''; if (!str.trim() || !(bh > 0)) return;
          const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', pt = Math.max(5, Math.round(bh / 12700 * 0.8 * 2) / 2), col = vmlColor(el.getAttribute('fillcolor')) || '#000000';
          const tst = vmlStyle(tp), bold = /bold|[6-9]00/.test(tst['font-weight'] || '') || /bold/i.test(tst['font-family'] || '');
          const x = new DOMParser().parseFromString(`<w:txbxContent xmlns:w="${W}"><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:color w:val="${col.slice(1)}"/><w:sz w:val="${pt * 2}"/></w:rPr><w:t xml:space="preserve">${str.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r></w:p></w:txbxContent>`, 'application/xml').documentElement;
          const m = { lIns: 0, tIns: 0, rIns: 0, bIns: 0 };
          add({ k: 'sp', G, el, prst: 'rect', tx: x, bx, by, bw, bh, rot, fh, fv, look: { lw: 0, lc: '', bg: '', dash: false, dot: false, hs: false, he: false }, body: { getAttribute: (k) => m[k] ?? null }, rels }); return; }
        if (spt === 75 || spt === 136) return;
        const tb = kid(el, 'textbox'), tx = tb && kid(tb, 'txbxContent');
        let body = null; if (tb) { const v = String(tb.getAttribute('inset') || '').split(','), d = ['0.1in', '0.05in', '0.1in', '0.05in'], e = (i) => vmlLen((v[i] || '').trim() || d[i]);
          const m = { lIns: e(0), tIns: e(1), rIns: e(2), bIns: e(3) }; body = { getAttribute: (k) => m[k] ?? null }; }
        let prst = ln === 'oval' ? 'ellipse' : ln === 'roundrect' ? 'roundRect' : 'rect', cust = null;
        if (ln === 'shape' || ln === 'polyline') { if (spt === 5) prst = 'triangle'; else if (spt === 32 || spt === 20) prst = 'line';
          else if (ln === 'polyline') { const pts = String(el.getAttribute('points') || '').split(/[\s,]+/).filter(Boolean).map(vmlLen); if (pts.length >= 4) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); y0 = Math.min(y0, pts[i + 1]); x1 = Math.max(x1, pts[i]); y1 = Math.max(y1, pts[i + 1]); }
            const d = []; for (let i = 0; i + 1 < pts.length; i += 2) d.push(i ? 'L' : 'M', Math.round((pts[i] - x0) / 9525 * 10) / 10, Math.round((pts[i + 1] - y0) / 9525 * 10) / 10); cust = { w: Math.max(1, (x1 - x0) / 9525), h: Math.max(1, (y1 - y0) / 9525), d: d.join(' ') }; prst = 'cust';
            if (top) { bx = X + x0; by = Y + y0; } else { [bx, by] = map(T, x0 / 12700, y0 / 12700); } bw = x1 - x0; bh = y1 - y0; } }
          else if (!tx) { const p = el.getAttribute('path') || (ty && ty.getAttribute && ty.getAttribute('path'));
            const cs = vmlPair(el.getAttribute('coordsize') || (ty && ty.getAttribute && ty.getAttribute('coordsize')) || '21600,21600', 21600, 21600), co = vmlPair(el.getAttribute('coordorigin'));
            cust = vmlPath(p, cs, co); if (cust) prst = 'cust'; else if (spt === 19 || p) return; } }
        add({ k: 'sp', G, el, prst, cust, tx, bx, by, bw, bh, rot, fh, fv, look: vmlLook(el, ty && ty.getAttribute ? ty : null), body, rels }); };
      prim(root, null, true, null);
    }
    // estimated height of a paragraph (EMU) as Word lays it out: spacing before/after, line height from font size and line rule
    function parH(P) {
      const p = P.el, pPr = kid(p, 'pPr'), sp = kid(pPr, 'spacing') || stylePProp(P.pStyle, 'spacing') || (defPpr && kid(defPpr, 'spacing'));
      const szE = kid(kid(pPr, 'rPr'), 'sz') || deep(p, 'sz').find((s) => s.parentNode && s.parentNode.parentNode && s.parentNode.parentNode.localName === 'r') || styleRProp(P.pStyle, 'sz') || (defRpr && kid(defRpr, 'sz'));
      const pt = (szE ? +av(szE, 'val') : 24) / 2; let line = pt * 1.15;
      const lr = sp && av(sp, 'lineRule'), lv = sp && +av(sp, 'line');
      if (lv) line = !lr || lr === 'auto' ? line * lv / 240 : lr === 'exact' ? lv / 20 : Math.max(line, lv / 20);
      const colPt = (pgW - (+av(kid(sp0, 'pgMar'), 'left') || 1417) - (+av(kid(sp0, 'pgMar'), 'right') || 1417)) / 20;
      const n = Math.max(1, Math.ceil(String(P.text || '').length * pt * 0.5 / Math.max(50, colPt)));
      return Math.round(((P.before || 0) / 20 + n * line + (P.after || 0) / 20) * 12700); }
    // one drawing region → markdown: image + shapes/text boxes (null: nothing to draw)
    let drawNo = 0;
    async function drawMd(items) {
      const parts = []; for (const it of items) drawParts(it, parts);
      // a plain filled rectangle without text or line, grouped with a picture, masks part of that picture (Word: white patches over
      // a cropped picture piece) – it is painted into the image instead of becoming many tiny shapes (Jo, test 1.3.5.148)
      for (const o of parts) if (o.k === 'sp' && o.G && !o.tx && o.prst === 'rect' && o.look.bg && !(o.look.lw > 0) && parts.some((q) => q.k === 'pic' && q.G === o.G)) o.k = 'mask';
      const shapes = parts.filter((o) => o.k === 'sp' && !o.tx && o.prst !== 'textPlain'); if (!shapes.length && !parts.some((o) => o.k === 'pic')) return null;
      // lines: both ends after mirroring and turning about the box centre (Word: flip, then rotate)
      for (const o of parts) { if (o.k !== 'sp') continue; const r = (o.rot % 360 + 360) % 360;
        if (/^(line|straightConnector1|bentConnector\d|curvedConnector\d)$/.test(o.prst)) {
          const cx = o.bx + o.bw / 2, cy = o.by + o.bh / 2, a = r * Math.PI / 180, R = ([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
          o.p1 = R([o.fh ? o.bx + o.bw : o.bx, o.fv ? o.by + o.bh : o.by]); o.p2 = R([o.fh ? o.bx : o.bx + o.bw, o.fv ? o.by : o.by + o.bh]); o.line = true; }
        else if (Math.abs(r - 90) < 1 || Math.abs(r - 270) < 1) { const cx = o.bx + o.bw / 2, cy = o.by + o.bh / 2; [o.bw, o.bh] = [o.bh, o.bw]; o.bx = cx - o.bw / 2; o.by = cy - o.bh / 2; }
        else if (Math.abs(r - 180) < 1) { o.fh = !o.fh; o.fv = !o.fv; } }
      // bounds (lines by their ends) + a small margin
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
      for (const o of parts) { if (o.line) { grow(...o.p1); grow(...o.p2); } else { grow(o.bx, o.by); grow(o.bx + o.bw, o.by + o.bh); } }
      // one picture holding everything: it is the image itself (unchanged); otherwise a white area with a small margin
      const pics = parts.filter((o) => o.k === 'pic' && !o.top), tol = 9525 * 3, one = pics.length === 1 && pics[0].url && x0 >= pics[0].bx - tol && y0 >= pics[0].by - tol && x1 <= pics[0].bx + pics[0].bw + tol && y1 <= pics[0].by + pics[0].bh + tol ? pics[0] : null;
      if (one) { x0 = one.bx; y0 = one.by; x1 = one.bx + one.bw; y1 = one.by + one.bh; } else { const M = 9525 * 8; x0 -= M; y0 -= M; x1 += M; y1 += M; }
      const EW = x1 - x0, EH = y1 - y0; if (!(EW > 0 && EH > 0)) return null;
      const px = (e) => e / 9525, PW = Math.max(1, Math.round(px(EW))), PH = Math.max(1, Math.round(px(EH)));
      // the image: white, the drawing's pictures and coloured canvas painted on it (2× for sharpness)
      const S = 2, cv = document.createElement('canvas'); cv.width = PW * S; cv.height = PH * S; const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
      let photo = false;
      for (const o of parts) { const X = px(o.bx - x0) * S, Y = px(o.by - y0) * S, Wd = px(o.bw) * S, Hd = px(o.bh) * S;
        if (o.k === 'bg' && o.col) { g.fillStyle = o.col.slice(0, 7); g.fillRect(X, Y, Wd, Hd); }
        if (one) break;
        if (o.k === 'mask') { g.save(); g.translate(X + Wd / 2, Y + Hd / 2); g.rotate((o.rot || 0) * Math.PI / 180); g.fillStyle = o.look.bg.slice(0, 7); g.fillRect(-Wd / 2, -Hd / 2, Wd, Hd); g.restore(); }
        if (o.k === 'pic' && !o.top) { const url = o.url || await imgData(o.rels, o.rid, 'word/'); if (!url) continue; try { const im = new Image(); im.src = url; await im.decode();
          if (o.crop) { const [l, t, r, b] = o.crop, iw = im.naturalWidth, ih = im.naturalHeight; g.drawImage(im, iw * l, ih * t, Math.max(1, iw * (1 - l - r)), Math.max(1, ih * (1 - t - b)), X, Y, Wd, Hd); }
          else g.drawImage(im, X, Y, Wd, Hd); photo = photo || /jpe?g/.test(url.slice(5, 20)); } catch {} } }
      const src = one ? one.url : photo ? cv.toDataURL('image/jpeg', 0.9) : cv.toDataURL('image/png');
      const id = 'zeichnung-' + (++drawNo), pc = (v, t) => Math.round(v / t * 10000) / 100;
      // wider than the text column (in Word a drawing may reach into the margin): image, text boxes and their text shrink together –
      // otherwise the image is narrowed to the column while the boxes keep their size (Jo, test 1.3.5.136: boxes overlapping on A5)
      const colEmu = (pgW - (+av(kid(sp0, 'pgMar'), 'left') || 1417) - (+av(kid(sp0, 'pgMar'), 'right') || 1417)) * 635, K = !one && EW > colEmu ? colEmu / EW : 1, kz = (v) => Math.round(v * K * 10) / 10;
      const md = [`<a id="${id}"></a><img src="${src}" alt="${one && one.alt ? String(one.alt).replace(/["<>]/g, '') : 'Zeichnung'}" width="${Math.round(PW * K)}">`];
      // centred on the text column in Word (both sides reaching equally far, also into the margins): centred here too – left-aligned,
      // the text beside it reached further on the right only (Jo, test 1.3.5.161: the circuit diagram)
      if (Math.abs((x0 + x1) / 2 - colEmu / 2) < colEmu * 0.05) md[0] = `<div align="center">\n\n${md[0]}\n\n</div>`;
      const ord = parts.filter((o) => o.k === 'sp').sort((a, b) => a.z - b.z || a.n - b.n);
      for (const o of ord) { const L = o.look, st = [];
        if (o.tx || o.prst === 'textPlain') {   // text box: border and fill of the shape, its width, the text's size
          const lines = []; let szs = []; const fonts = new Map();
          for (const r of deep(o.tx || o.el, 'r')) { const fo = kid(kid(r, 'rPr'), 'rFonts'), fn = fo && (av(fo, 'ascii') || av(fo, 'hAnsi')); if (fn) fonts.set(fn, (fonts.get(fn) || 0) + r.textContent.length); }
          for (const c of kids(o.tx || o.el)) { if (c.localName !== 'p') continue; const P = await para(c, 'word/', o.rels); for (const q of P.segs) if (q.sz) szs.push(q.sz);
            const h = inline(P.segs).replace(/\s+$/, '').replace(/^(\s*)(\d+)([.)])(?=\s)/, '$1$2\\$3').replace(/^(\s*)([-+*#>])(?=\s)/, '$1\\$2'); lines.push(P.list ? '• ' + h : h); }
          while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); if (!lines.some((l) => l.trim())) continue;
          const b = o.body, ins = (k, d) => px(b && b.getAttribute(k) != null ? +b.getAttribute(k) : d);
          const sz = szs.length ? szs.sort((a, b2) => szs.filter((v) => v === b2).length - szs.filter((v) => v === a).length)[0] : 20;
          if (L.bg) st.push('background:' + L.bg); if (L.lw > 0) st.push(`border:${L.lw}pt ${L.dot ? 'dotted' : L.dash ? 'dashed' : 'solid'} ${L.lc}`);
          st.push(`width:${Math.round(px(o.bw) * K)}px`, `padding:${kz(ins('tIns', 45720))}px ${kz(ins('rIns', 91440))}px ${kz(ins('bIns', 45720))}px ${kz(ins('lIns', 91440))}px`, `font-size:${Math.round(sz / 2 * K * 0.96 * 10) / 10}pt`, 'line-height:1.15');   // 4 % smaller: the browser's letters are a little wider than Word's – lines that just fit in Word wrapped and the box grew over the one below (Jo, test 1.3.6.26: checklist A Airwork at 100 %)
          { const fn = top(fonts); if (fn && !/wingdings|symbol/i.test(fn)) st.push(`font-family:${/\s/.test(fn) ? "'" + fn + "'" : fn},${/narrow|condensed/i.test(fn) ? "'Arial Narrow','Liberation Sans Narrow','Helvetica Neue Condensed','Roboto Condensed'," : ''}${/times|serif|roman|georgia|garamond|cambria/i.test(fn) ? 'serif' : 'sans-serif'}`); }   // narrow fonts: narrow stand-ins where the font is missing
          md.push(`<div data-textfeld="${id} ${pc(o.bx - x0, EW)} ${pc(o.by - y0, EH)}" style="${st.join(';')}">\n\n${lines.map((l) => l || '&nbsp;').join('  \n')}\n\n</div>`); continue; }
        if (L.bg) st.push('background:' + L.bg); if (L.lw > 0) st.push(`border:${L.lw}pt ${L.dot ? 'dotted' : L.dash ? 'dashed' : 'solid'} ${L.lc}`);
        let form, x, y, w, h, fl = '';
        if (o.line) { let [a, b] = [o.p1, o.p2]; if (L.hs && !L.he) [a, b] = [b, a];
          form = L.hs && L.he ? 'arrow2' : L.hs || L.he ? 'arrow' : 'line'; x = Math.min(a[0], b[0]); y = Math.min(a[1], b[1]); w = Math.abs(b[0] - a[0]); h = Math.abs(b[1] - a[1]); fl = (a[0] > b[0] ? 'h' : '') + (a[1] > b[1] ? 'v' : ''); if (!st.length) st.push('border:1px solid #000000'); }
        else { form = o.cust ? 'path' : { rect: 'rect', roundRect: 'round', ellipse: 'ellipse', triangle: 'tri', flowChartConnector: 'ellipse' }[o.prst] || 'rect'; x = o.bx; y = o.by; w = o.bw; h = o.bh;
          if (form === 'path') fl = (o.fh ? 'h' : '') + (o.fv ? 'v' : '') + (L.hs ? 's' : '') + (L.he ? 'e' : ''); }
        const att = `data-textfeld="${id} ${pc(x - x0, EW)} ${pc(y - y0, EH)} ${form} ${pc(w, EW)} ${pc(h, EH)}${fl ? ' ' + fl : ''}"` + (form === 'path' ? ` data-path="${o.cust.w} ${o.cust.h} ${o.cust.d}"` : '');
        md.push(`<div ${att}${st.length ? ` style="${st.join(';')}"` : ''}>\n\n</div>`); }
      // a small picture alone in a line of the drawing (checklist D: Word's picture of the turned label „Queranflug“): its own field on top –
      // in the image it lay under the lines and could not be picked (Jo, test 1.3.6.28); after the shapes, so it lies above
      // their lines and can be clicked (Jo, test 1.3.6.29: it was emitted first and lay under them)
      for (const o of parts) if (o.k === 'pic' && o.top && o.url) md.push(`<div data-textfeld="${id} ${pc(o.bx - x0, EW)} ${pc(o.by - y0, EH)}" style="width:${Math.round(px(o.bw) * K)}px;padding:0">\n\n<img src="${o.url}" alt="${String(o.alt || '').replace(/["<>]/g, '')}" width="${Math.round(px(o.bw) * K)}">\n\n</div>`);
      return md.join('\n\n'); }

    // ---------- Absätze ----------
    async function para(p, base, relMap, hf) {
      const pPr = kid(p, 'pPr'), pStyle = av(kid(pPr, 'pStyle'), 'val') || defPStyle;
      const ctx = { rels: relMap, base, pStyle, boxes: [], floats: [], shapes: 0, hf, yEst: base === 'word/' ? state.y : 0, draw: base === 'word/' && !hf ? [] : null };
      const segs = []; await runsOf(p, ctx, segs, {});
      const P = { segs, ctx, pStyle, el: p };
      P.head = headLevel(pStyle);
      const numPr = kid(pPr, 'numPr') || stylePProp(pStyle, 'numPr');
      if (numPr && !P.head) { const numId = av(kid(numPr, 'numId'), 'val'); if (numId && numId !== '0') { const il = +(av(kid(numPr, 'ilvl'), 'val') || 0); P.list = { il, ord: !/^(bullet|none)$/.test(numFmt(numId, il)) }; if (!ctx.hf && base === 'word/') P.list.num = numNext(numId, il);
        // Lage des Aufzählungszeichens (links minus hängend) – für den Einzug der ganzen Liste
        const lv = numLvl(numId, il), x = kid(pPr, 'ind'); let left = x && (av(x, 'left') ?? av(x, 'start')) != null ? +(av(x, 'left') ?? av(x, 'start')) : lv && lv.left != null ? lv.left : 360 * (il + 1);
        let hang = x && av(x, 'hanging') != null ? +av(x, 'hanging') : x && av(x, 'firstLine') != null ? -(+av(x, 'firstLine')) : lv ? lv.hang : 360; P.list.pos = Math.max(0, left - hang - 720 * il); P.list.tl = left; } }
      // Word-Kontrollkästchen (w14:checkbox) am Absatzanfang → Aufgabenliste „- [x] “ (1.3.3.3, Jo)
      { const first = kids(p).find((c) => c.localName === 'sdt' || c.localName === 'r' && kids(c, 't').some((t) => t.textContent.trim()));
        const cb = first && first.localName === 'sdt' ? deep(kid(first, 'sdtPr'), 'checkbox')[0] : null;
        const s0 = segs.find((q) => q.t !== undefined && q.t.trim() || q.img || q.math || q.tab), legacy = !cb && s0 && s0.cbx;   // Formularfeld am Anfang
        if ((cb || legacy) && !P.head) {
          const ck = cb && kid(cb, 'checked'), on = legacy ? s0.t === '☒' : /^(1|true|on)$/.test((ck && (ck.getAttribute('w14:val') ?? av(ck, 'val'))) || '');
          let k = segs.findIndex((q) => q.t !== undefined && /[☐☒☑✓✗]/.test(q.t));
          if (k >= 0) { segs[k].t = segs[k].t.replace(/^\s*[☐☒☑✓✗]\s*/, ''); if (!segs[k].t) segs.splice(k, 1); else k++;
            while (segs[k] && (segs[k].tab || segs[k].t !== undefined && !segs[k].t.trim())) segs.splice(k, 1); }
          const x = kid(pPr, 'ind'), left = x ? +(av(x, 'left') ?? av(x, 'start') ?? 0) || 0 : 0;
          if (!P.list) P.list = { il: Math.max(0, Math.min(8, Math.round(left / 360) - 1)), ord: false, pos: 0 };
          P.list.task = on;
        } }
      const jc = av(kid(pPr, 'jc') || stylePProp(pStyle, 'jc'), 'val'); P.align = jc === 'center' ? 'center' : (jc === 'right' || jc === 'end') ? 'right' : jc === 'both' || jc === 'distribute' ? 'justify' : '';
      const fill = shdColor(kid(pPr, 'shd') || stylePProp(pStyle, 'shd')); if (fill) P.bg = fill;
      const spOf = (k) => { const x = kid(pPr, 'spacing'); let v = x && av(x, k); if (v == null) { const y = stylePProp(pStyle, 'spacing'); v = y && av(y, k); } if (v == null) { const z2 = defPpr && kid(defPpr, 'spacing'); v = z2 && av(z2, k); } return v == null ? 0 : +v; };
      P.before = spOf('before'); P.after = spOf('after');
      { const x = kid(pPr, 'ind') || stylePProp(pStyle, 'ind'); const left = x ? +(av(x, 'left') ?? av(x, 'start') ?? 0) || 0 : 0, fl = x ? (+(av(x, 'firstLine') || 0) - +(av(x, 'hanging') || 0)) : 0;
        P.left = left; P.first = Math.max(0, left + fl);
        // kurze (einzeilige) Absätze: Lage der ersten Zeile; längere: linker Einzug (bei „hängend“ stehen die Folgezeilen dort)
        P.ind = (segs.filter((q) => q.t !== undefined).map((q) => q.t).join('').length < 100 ? P.first : Math.max(left, P.first)); }
      // Anfang des Textes nach führenden Leerzeichen/Tabulatoren (Twips) – entscheidet über die Spalte in Tabulator-Zeilen
      { const stops = []; for (const tb of [...kids(stylePProp(pStyle, 'tabs')), ...kids(kid(pPr, 'tabs'))]) { const pos = +av(tb, 'pos'); if (av(tb, 'val') === 'clear') { const i = stops.indexOf(pos); if (i >= 0) stops.splice(i, 1); } else if (pos > 0) stops.push(pos); }
        stops.sort((a, b) => a - b); P.stops = stops; P.dots = [...kids(stylePProp(pStyle, 'tabs')), ...kids(kid(pPr, 'tabs'))].some((tb) => av(tb, 'leader') === 'dot' && av(tb, 'val') !== 'clear'); P.stopT = {}; for (const tb of [...kids(stylePProp(pStyle, 'tabs')), ...kids(kid(pPr, 'tabs'))]) P.stopT[+av(tb, 'pos')] = av(tb, 'val'); let x0 = P.first;
        for (const q of segs) { if (q.tab) { const nx = stops.find((v) => v > x0 + 10); x0 = nx != null ? nx : (Math.floor(x0 / defTab) + 1) * defTab; continue; } if (q.t !== undefined && !q.t.trim()) { x0 += q.t.length * 55; continue; } break; }
        P.x0 = x0; const all = [...kids(stylePProp(pStyle, 'tabs')), ...kids(kid(pPr, 'tabs'))].filter((tb) => av(tb, 'val') !== 'clear'); P.rtab = all.length > 0 && av(all[all.length - 1], 'val') === 'right'; }   // erste Zeile eingerückt zählt mit (meist einzeilige Absätze)
      P.pbb = !!on(kid(pPr, 'pageBreakBefore')); P.pageBefore = P.pbb || segs.some((s) => s.page);
      // Word last laid the paragraph out at the top of a page (its mark comes before any text)
      P.lrpb = lrpbOf(p);
      P.sect = kid(pPr, 'sectPr');
      P.text = segs.filter((s) => s.t !== undefined).map((s) => s.t).join('');
      // line spacing of the text (most of it) → document setting „zeilenabstand“; Word's "single" is about 1.15 lines (1.3.5.138)
      { const x = kid(pPr, 'spacing') || stylePProp(pStyle, 'spacing') || (defPpr && kid(defPpr, 'spacing')), rule = x && av(x, 'lineRule'), lv = x && +av(x, 'line');
        if (!hf && P.text.trim() && (!rule || rule === 'auto')) { const f = (Math.round((lv ? lv / 240 : 1) * 1.15 * 20) / 20).toFixed(2).replace(/0$/, ''); stat.lh.set(f, (stat.lh.get(f) || 0) + P.text.length); } }
      P.empty = !P.text.trim() && !segs.some((s) => s.img || s.math || s.fn);
      P.tabs = segs.some((s) => s.tab) && !P.list && !P.head;
      // Code (1.3.4.8, Jo): Formatvorlage „Vorformatierter Text“/„Code“ … oder der ganze Text in einer Schrift mit fester Zeichenbreite
      { const tx = segs.filter((q) => q.t !== undefined && q.t.trim()); P.pre = !P.head && !P.list && !segs.some((q) => q.img || q.math || q.fn) && (preStyle(pStyle) ? true : tx.length > 0 && tx.every((q) => q.mono)); }
      if (ctx.shapes) state.shapes += ctx.shapes;
      return P;
    }
    // Schriftgröße, in der der meiste Text steht
    function domSz(ts) { const m = new Map(); for (const q of ts) m.set(q.sz || 0, (m.get(q.sz || 0) || 0) + q.t.trim().length); return top(m) || 0; }
    // reiner Text für Codeblöcke (Tabulator bleibt Tabulator, Zeilenumbruch neue Zeile)
    function plainOf(segs) { let k = 0; while (k < segs.length && segs[k].tab) k++; segs = segs.slice(k);   // Tabulatoren vorn = Einzug in Word
      return segs.map((q) => q.t !== undefined ? q.t : q.tab ? '\t' : q.br ? '\n' : '').join('').replace(/[ \t\u00a0]+$/gm, '').replace(/\u00a0/g, ' '); }
    // Absatz mit Tabulatoren in Spalten zerlegen
    function tabCells(P) { return segCells(P.segs); }
    // ---------- Tabellen ----------
    async function table(tbl, base, relMap) {
      const tblPr = kid(tbl, 'tblPr');
      const borders = kid(tblPr, 'tblBorders') || (av(kid(tblPr, 'tblStyle'), 'val') ? styleTblBorders(av(kid(tblPr, 'tblStyle'), 'val')) : null);
      const noBorder = !borders || kids(borders).every((b) => /^(nil|none)$/.test(av(b, 'val') || ''));
      // Linienart (1.3.2.12): Word-Rahmen „auto“/dunkel = schwarz, gepunktet/gestrichelt = gestrichelt, sonst grau
      let line = ''; if (!noBorder) { const bs = kids(borders).filter((b) => !/^(nil|none)$/.test(av(b, 'val') || ''));
        if (bs.length && bs.every((b) => /^dot/i.test(av(b, 'val') || ''))) line = ', gepunktet';
        else if (bs.length && bs.every((b) => /dot|dash/i.test(av(b, 'val') || ''))) line = ', gestrichelt';
        else if (bs.length && bs.every((b) => { const c = av(b, 'color'); if (!c || c === 'auto') return true; const v = (hex(c) || '#000000').slice(1).match(/../g).map((x) => parseInt(x, 16)); return Math.max(...v) < 0x70; })) line = ', schwarz';
        // weight in pt (eighths in Word); Word's usual 0.5/0.75 pt stays MiniMark's normal line (Jo, 10.11.2026: one unit for all lines)
        const sz = Math.max(...bs.map((b) => +av(b, 'sz') || 4)); if (bs.length && sz > 6) line += ', staerke ' + Math.min(5, Math.round(sz / 8 * 100) / 100) + 'pt'; }
      const rows = [];
      for (const tr of kids(tbl, 'tr')) {
        const row = []; const trPr = kid(tr, 'trPr');
        for (const tc of kids(tr, 'tc')) {
          const tcPr = kid(tc, 'tcPr'); const span = +(av(kid(tcPr, 'gridSpan'), 'val') || 1);
          const vm = kid(tcPr, 'vMerge'); const cont = vm && av(vm, 'val') !== 'restart';
          const bg = shdColor(kid(tcPr, 'shd')); const tw = kid(tcPr, 'tcW');
          let w = 0; if (tw && av(tw, 'type') === 'dxa') w = Math.round(+av(tw, 'w') / 15);
          const parts = []; let al = '';
          for (const c of kids(tc)) {
            if (c.localName === 'p') { const P = await para(c, base, relMap); if (P.ctx.boxes.length) state.boxesInCells += P.ctx.boxes.length; if (P.ctx.pageBg && !state.cellBg) state.cellBg = P.ctx.pageBg;
              if (!al && P.align && P.align !== 'justify') al = P.align;
              let h = inline(P.segs.concat(P.ctx.floats), true); if (P.list) h = (P.list.ord ? '' : '• ') + h; parts.push(h); }
            else if (c.localName === 'tbl') { parts.push(...(await tableText(c, base, relMap, true))); state.nested++; }
            else if (c.localName === 'sdt') { for (const q of deep(c, 'p')) { const P = await para(q, base, relMap); parts.push(inline(P.segs, true)); } }
          }
          while (parts.length && !parts[parts.length - 1]) parts.pop(); while (parts.length && !parts[0]) parts.shift();
          const cell = { h: cont ? '' : parts.join('<br>'), span, bg: bg && (bg !== '#ffffff' || KEEP_WHITE) ? bg : '', w, al, vm: !!cont };
          row.push(cell);
        }
        // an empty row without outer side lines: Word's spacing between separate boxes kept in one table (checklist A, B walk-round)
        const tcs = kids(tr, 'tc'), bd = (tc, side) => av(kid(kid(kid(tc, 'tcPr'), 'tcBorders'), side), 'val') || '';
        const gap = row.length > 0 && row.every((c) => !c.bg && !c.vm && !/<img/i.test(c.h) && !c.h.replace(/<[^>]*>|&nbsp;|\s/g, '')) && /^(nil|none)$/.test(bd(tcs[0], 'left') || bd(tcs[0], 'start')) && /^(nil|none)$/.test(bd(tcs[tcs.length - 1], 'right') || bd(tcs[tcs.length - 1], 'end'));
        if (row.length) rows.push({ cells: row, head: on(kid(trPr, 'tblHeader')), gap, pg: rows.length > 0 && tcs.some((tc) => lrpbOf(deep(tc, 'p')[0])) });
      }
      // empty rows at the end (no text, no colour): invisible in Word, here they went alone onto the next page with the repeated head
      // (Jo, test 1.3.6.26: emergency page of checklist B)
      while (rows.length > 1 && rows[rows.length - 1].cells.every((c) => !c.bg && !/<img/i.test(c.h) && !c.h.replace(/<[^>]*>|&nbsp;|\s/g, ''))) rows.pop();
      if (!rows.length) return '';
      { const lay = await layoutCols(rows); if (lay) return lay; }
      // split at those rows into separate tables (1.3.6.26, Jo: "all single tables shown as one table")
      if (rows.some((r) => r.gap) && rows.some((r) => !r.gap)) { const grp = [[]]; for (const r of rows) { if (r.gap) { if (grp[grp.length - 1].length) grp.push([]); } else grp[grp.length - 1].push(r); }
        const parts = []; for (const g of grp) if (g.length) parts.push(await tableRows(g)); return parts.join('\n\n'); }
      return tableRows(rows);
      // Word layout table: two columns of checklist boxes side by side, separated by a narrow empty column (checklist A–E
      // emergency pages). As one table it broke as a whole – a box split without arrows, the closing text in a box row with an arrow
      // (Jo, test 1.3.6.28). Now: each box its own table in a two-column section (like a two-column Word section, ae), left boxes,
      // column break, right boxes; rows Word started on a new page start a new pair; full-width rows and loose text after it
      async function layoutCols(rows) {
        if (opt.ext === false || rows.length < 4) return null;
        { let e = tbl, sp = null; while ((e = e.nextElementSibling)) if (e.localName === 'p' && (sp = kid(kid(e, 'pPr'), 'sectPr'))) break;
          sp = sp || kid(tbl.parentNode, 'sectPr'); if (sp && +(av(kid(sp, 'cols'), 'num') || 1) > 1) return null; }   // already in a column section
        const n = Math.max(...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0))); if (n < 3) return null;
        const txt = (c) => !!(c && (/<img/i.test(c.h) || c.h.replace(/<[^>]*>|&nbsp;|\s/g, '')));
        const empty = (c) => !c.bg && !txt(c);
        const at = (r) => { let x = 0; return r.cells.map((c) => { const o = { c, x }; x += c.span; return o; }); };
        let g = -1;
        for (let k = 1; k < n - 1 && g < 0; k++) {
          let ok = true, wg = 0, wo = 0;
          for (const r of rows) { const xs = at(r), hit = xs.find((o) => o.x <= k && o.x + o.c.span > k);
            if (hit && hit.c.span >= n) continue;   // full-width row
            if (!hit || hit.x !== k || hit.c.span !== 1 || !empty(hit.c)) { ok = false; break; }
            wg = Math.max(wg, hit.c.w); wo = Math.max(wo, ...xs.filter((o) => o.x !== k).map((o) => o.c.w)); }
          if (ok && wg > 0 && wg * 6 <= wo) g = k; }
        if (g < 0) return null;
        const full = rows.map((r) => r.cells.length === 1 && r.cells[0].span >= n);
        let f0 = 0; while (f0 < rows.length && full[f0]) f0++; let f1 = rows.length; while (f1 > f0 && full[f1 - 1]) f1--;
        if (full.slice(f0, f1).some(Boolean)) return null;   // a full-width row between the boxes: no plain two columns
        const side = (r, left) => at(r).filter((o) => left ? o.x < g : o.x > g).map((o) => o.c);
        const mid = rows.slice(f0, f1);
        if (mid.filter((r) => side(r, true).some(txt)).length < 2 || mid.filter((r) => side(r, false).some(txt)).length < 2) return null;
        // the boxes' title colour: the colour of the first cell of a box (after the top or an empty line) – most often
        const hc = new Map(); for (const left of [true, false]) { let prev = true; for (const r of mid) { const sr = side(r, left); if (sr.every(empty)) { prev = true; continue; }
          if (prev && sr[0].bg) hc.set(sr[0].bg, (hc.get(sr[0].bg) || 0) + 1); prev = false; } }
        const H = [...hc].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || '';
        // cell HTML as paragraph text: bold/italic in Markdown (MiniMark shows <strong> outside tables as text)
        const plain = (sr) => sr.filter(txt).map((c) => c.h).join(' ').replace(/<strong>([\s\S]*?)<\/strong>/g, '**$1**').replace(/<em>([\s\S]*?)<\/em>/g, '*$1*').replace(/\s+$/, '');
        const lum = (h) => { const v = h.slice(1).match(/../g).map((x) => parseInt(x, 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const parts = [], tail = [];
        for (const r of rows.slice(0, f0)) parts.push({ head: true, md: plain(r.cells) });
        // pages as Word laid them out
        const pages = [[]]; for (const r of mid) { if (r.pg && pages[pages.length - 1].length) pages.push([]); pages[pages.length - 1].push(r); }
        const cols = [];
        for (const pr of pages) for (const left of [true, false]) {
          const items = []; let cur = null;
          for (let ri = 0; ri < pr.length; ri++) { const sr = side(pr[ri], left).map((c) => Object.assign({}, c, { w: 0 }));
            if (sr.every((c) => empty(c) || c.vm)) { cur = null; continue; }
            // a title: the boxes' title colour or another dark colour (checklist D: „Notlandung …“ in bright red right below the box before it)
            const isH = !!sr[0].bg && (sr[0].bg === H || lum(sr[0].bg) < 0.5);
            // text without colour below all coloured rows of this column: outside the boxes (checklist A–C: „Bei allen Notfällen:“)
            if (!sr.some((c) => c.bg) && !(cur && cur.rows.length === 1) && items.some((x) => x.rows && x.rows.some((y) => y.some((c) => c.bg))) && !pr.slice(ri + 1).some((r) => side(r, left).some((c) => c.bg))) {
              const l = items[items.length - 1]; if (l && l.loose !== undefined && !cur) l.loose += '<br>' + plain(sr); else items.push({ loose: plain(sr) }); cur = null; continue; }
            if (!cur || (isH && cur.rows.length > 1 && !cur.rows[cur.rows.length - 1].every((c) => c.bg === sr[0].bg))) { cur = { rows: [], t: isH }; items.push(cur); }
            cur.rows.push(sr); }
          cols.push(items); }
        // a column that begins without a title continues the last box of the column before (checklist D: „Notlandung mit ausgefallenem
        // Motor“ goes on at the top of the right column) – one box, split by the page view with its arrows (Jo, test 1.3.6.28)
        for (let k = 1; k < cols.length; k++) { const a = cols[k - 1][cols[k - 1].length - 1], b = cols[k][0];
          if (a && a.rows && b && b.rows && !b.t) { a.rows.push(...b.rows); cols[k].shift(); } }
        // loose text at the end of the last columns belongs to the closing rows below the boxes (checklist A/B: „Bei allen Notfällen:“)
        if (f1 < rows.length) for (const it of cols.slice(-2)) { const k = it.length; let j = k; while (j > 0 && it[j - 1].loose !== undefined) j--; tail.push(...it.splice(j).map((x) => x.loose)); }
        for (const r of rows.slice(f1)) tail.push(plain(r.cells));
        const out = [];
        for (let k = 0; k < cols.length; k++) { if (k) out.push('<div style="break-before:column"></div>');
          for (const it of cols[k]) out.push(it.loose !== undefined ? it.loose : await tableRows(it.rows.map((cells) => ({ cells, head: false })), true)); }
        const res = parts.map((x) => x.md).filter(Boolean);
        res.push(`<div style="column-count:2;column-gap:9pt">\n\n${out.filter(Boolean).join('\n\n')}\n\n</div>`);
        // the closing text as a one-cell table without lines: its lines as close as the rows in Word (a paragraph took more height
        // and pushed the last box of checklist A's emergency page onto the next one)
        if (tail.some(Boolean)) res.push(await tableRows([{ cells: [{ h: tail.filter(Boolean).join('<br>'), span: 1, bg: '', w: 0, al: '' }], head: true }], true));
        return res.join('\n\n');
      }
      async function tableRows(rows, flat) {
      let fancy = rows.some((r) => r.cells.some((cl) => cl.span > 1 || cl.bg || cl.vm));
      // grid columns at the right that no cell uses (empty in every row, no colour of their own): Word keeps them in the grid for
      // merged cells elsewhere (Jo, test 1.3.6.22: two empty columns at the right of checklist B's walk-round table) – 1.3.6.25
      for (let n = Math.max(...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0))), c = n - 1; c >= 1; c--) {
        let used = false;
        for (const r of rows) { let x = 0; for (const cell of r.cells) { if (x === c) { if (cell.bg || /<img/i.test(cell.h) || cell.h.replace(/<[^>]*>|&nbsp;|\s/g, '')) used = true; } x += cell.span; } }
        if (used) break;
        for (const r of rows) { let x = 0; r.cells = r.cells.filter((cell) => { const at = x; x += cell.span; if (at === c && cell.span === 1) return false; if (at <= c && at + cell.span > c) cell.span--; return true; }); }
        fancy = rows.some((r) => r.cells.some((cl) => cl.span > 1 || cl.bg || cl.vm)); }
      // enge Zeilen wie in Word (Jo, 1.3.2.3); ohne Rahmen: „keine“
      // in Word mittig gesetzte Tabelle: mittig
      const fpp = kid(tblPr, 'tblpPr'), tjc = av(kid(tblPr, 'jc'), 'val');
      // as wide as the text (or wider) in Word: full width in MiniMark – flush with headings and bars above it (Jo, test 1.3.5.144:
      // "Vorflugkontrolle" bar wider than its tables). MiniMark's text width: the page minus the smallest margins of all sections
      let full = ''; { const tw = +av(kid(tblPr, 'tblW'), 'w') || 0, tt = av(kid(tblPr, 'tblW'), 'type'), gw = kids(kid(tbl, 'tblGrid'), 'gridCol').reduce((a, g) => a + (+av(g, 'w') || 0), 0);
        const mg = deep(docXml, 'pgMar'), mL = Math.min(...mg.map((g) => +av(g, 'left') || 1417)), mR = Math.min(...mg.map((g) => +av(g, 'right') || 1417)), txt = pgW - mL - mR;
        if ((tt === 'pct' && tw >= 4750) || (tt === 'dxa' ? tw : gw) >= txt * 0.9) full = ', volle-breite'; }
      return tableMd({ rows, noBorder, line, full, fancy, center: !flat && (tjc === 'center' || !!(fpp && av(fpp, 'tblpXSpec') === 'center')) });
      }
    }
    async function tableText(tbl, base, relMap, html) { const out = []; for (const p of deep(tbl, 'p')) { const P = await para(p, base, relMap); const h = inline(P.segs, html); if (h) out.push(h); } return out; }
    function styleTblBorders(id) { for (const s of chain(id)) { const tp = s.pPr && s.pPr.parentNode ? kid(s.pPr.parentNode, 'tblPr') : null; const b = tp && kid(tp, 'tblBorders'); if (b) return b; }
      const st = stylesXml && [...deep(stylesXml, 'style')].find((x) => av(x, 'styleId') === id); const b = st && deep(st, 'tblBorders')[0]; return b || null; }

    // ---------- Textfelder → Kästen ----------
    async function boxesMd(boxes) {
      if (!boxes.length) return [];
      if (opt.debug) (window.__mmBox = window.__mmBox || []).push(...boxes.map((b) => [b.pos.x, b.pos.y, b.el.textContent.slice(0, 20)]));
      // Leserichtung: liegen die Kästen in zwei Spalten, erst die linke, dann die rechte – jeweils von oben nach unten
      const xs = boxes.map((b) => b.pos.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      const two = Math.max(...xs) - Math.min(...xs) > 1800000 && boxes.some((b) => b.pos.x < mid) && boxes.some((b) => b.pos.x >= mid);
      const ord = [...boxes].sort((a, b) => two && (a.pos.x < mid) !== (b.pos.x < mid) ? (a.pos.x < mid ? -1 : 1) : (a.pos.y - b.pos.y) || (a.pos.x - b.pos.x) || (a.pos.i - b.pos.i));
      const out = []; const seen = new Set();
      for (const b of ord) {
        const lines = [];
        for (const c of kids(b.el)) {
          if (c.localName === 'p') { const P = await para(c, 'word/', b.rels); const h = inline(P.segs).replace(/\s+$/, '').replace(/^(\s*)(\d+)([.)])(?=\s)/, '$1$2\\$3').replace(/^(\s*)([-+*#>])(?=\s)/, '$1\\$2'); if (P.list) lines.push('• ' + h); else if (h.trim()) lines.push(h); }
          else if (c.localName === 'tbl') lines.push(...(await tableText(c, 'word/', b.rels)));
        }
        const key = lines.join('\n'); if (!key.trim() || seen.has(key)) continue; seen.add(key);
        out.push(opt.ext === false ? lines.map((l) => l + '  ').join('\n') : '<div style="border:1px solid #888;padding:.2em .6em;margin:.4em 0">\n\n' + lines.join('  \n') + '\n\n</div>');
      }
      return out;
    }

    // ---------- Durchlauf ----------
    const state = { gap: false, y: 0, shapes: 0, boxesInCells: 0, nested: 0, drw: null };
    const blocks = [];   // {md, kind, align, bg, cols}
    const body = deep(docXml, 'body')[0];
    let sections = []; const pend = [];
    const indPt = (P) => !P.head && !P.list && P.ind >= 280 ? Math.round(P.ind / 120) * 6 : 0;
    // drawing region: paragraphs from the first one with a drawing until text follows (or a page break, table, section end)
    async function flushDraw() { const R = state.drw; state.drw = null; if (!R || !R.items.length) return;
      let md = null; try { md = await drawMd(R.items); } catch (e) { console.warn(e); }
      if (md) { await flushBoxes(); blocks.push({ kind: 'draw', md }); return; }
      for (const it of R.items) for (const t of deep(it.holder, 'txbxContent')) if (!(t.closest && t.closest('Fallback'))) pend.push({ el: t, pos: { x: 0, y: it.py, i: pend.length }, rels: it.rels });   // only text boxes: as before
      state.shapes += R.items.length; }
    // Word last laid this paragraph out at the top of a page (its mark comes before any text)
    function lrpbOf(p) { if (!p) return false; for (const e of deep(p, '*')) { if (e.localName === 'lastRenderedPageBreak') return true; if (e.localName === 't' && e.textContent.trim()) return false; } return false; }
    // page colour mark at the start of the page area (after the last break), so it does not split lists or paragraphs
    // own: anchored in a text paragraph (a chapter title). If the page area has much content already and another or no colour, that
    // paragraph begins a new page in Word (checklist C: the emergency tint sits in „Notfall-Checkliste“ – the normal checklist turned red,
    // Jo, test 1.3.6.27); a file without Word's page marks gives no other hint
    function addPageBg(bg, own) { let at = sections.length ? sections[sections.length - 1].at : 0; for (let q = blocks.length - 1; q >= at; q--) if (blocks[q].kind === 'page' || blocks[q].kind === 'pgstart') { at = q + 1; break; }
      if (own) { const ex = blocks.slice(at).find((x) => x.kind === 'pagebg'), n = blocks.slice(at).filter((x) => x.kind !== 'pagebg').length;
        if (n >= 4 && (!ex || ex.bg !== bg)) { blocks.push({ kind: 'page', cont: true }, { kind: 'pagebg', bg }); return; } }
      if (!blocks.slice(at).some((x) => x.kind === 'pagebg')) blocks.splice(at, 0, { kind: 'pagebg', bg }); }
    async function flushBoxes() { if (!pend.length) return; const bl = await boxesMd(pend.splice(0)); for (const b of bl) blocks.push({ kind: 'box', md: b }); }   // Abschnittsgrenzen: Index in blocks + sectPr
    // Seitenumbruch mitten im Absatz (z. B. „Seite absichtlich freigelassen⏎Normal-Checkliste“): in Teile vor/nach dem Umbruch zerlegen (1.3.2.8)
    function splitPage(P) {
      // Spaltenumbruch (1.3.3.18): Teil danach beginnt in der nächsten Spalte; steht er am Anfang, gilt er für den ganzen Absatz
      if (P.segs.some((q) => q.colbr)) { const i = P.segs.findIndex((q) => q.colbr), before = P.segs.slice(0, i), after = P.segs.slice(i + 1).filter((q) => !q.colbr);
        const mk = (sg, extra) => { const text = sg.filter((q) => q.t !== undefined).map((q) => q.t).join(''); return Object.assign({}, P, { segs: sg, text, empty: !text.trim() && !sg.some((q) => q.img || q.math || q.fn), tabs: sg.some((q) => q.tab) && !P.list && !P.head }, extra); };
        if (!before.some((q) => (q.t && q.t.trim()) || q.img || q.math)) return splitPage(mk(after, { colBefore: true }));
        return [mk(before, { sect: null }), ...splitPage(mk(after, { colBefore: true, pageBefore: false, pbb: false, ctx: { boxes: [], floats: [], shapes: 0, draw: [] } }))]; }
      const parts = [[]]; for (const q of P.segs) { if (q.page) parts.push([]); else parts[parts.length - 1].push(q); }
      if (parts.length < 2 || !parts[0].some((q) => (q.t && q.t.trim()) || q.img)) return [P];
      return parts.map((sg, k) => { const text = sg.filter((q) => q.t !== undefined).map((q) => q.t).join('');
        return Object.assign({}, P, { segs: sg, text, empty: !text.trim() && !sg.some((q) => q.img || q.math || q.fn), tabs: sg.some((q) => q.tab) && !P.list && !P.head,
          pageBefore: k ? true : P.pbb, sect: k === parts.length - 1 ? P.sect : null, ctx: k ? { boxes: [], floats: [], shapes: 0, draw: [] } : P.ctx }); });
    }
    async function walk(el) {
      for (const c of kids(el)) {
        if (c.localName === 'p') {
          const P0 = await para(c, 'word/', rels);
          for (const P of splitPage(P0)) {
          { const D = P.ctx.draw || [];
            const lone = !!state.drw && !D.length && !P.pageBefore && P.segs.some((q) => q.img && q.w) && !P.segs.some((q) => (q.t && q.t.trim()) || q.math);
            if (state.drw && !lone && (P.pageBefore || (!P.empty && !D.length) || (!P.empty && String(P.text || '').trim()))) await flushDraw();   // a text paragraph Word put at the top of a page: the drawing before it ends there
            if (D.length && !state.drw) state.drw = { items: [], y: 0 };
            if (state.drw) { for (const it of D) state.drw.items.push(Object.assign(it, { py: state.drw.y }));
              // a picture in the same paragraph as the drawing (MiniMark's own Word export: shapes over an image) is the drawing's base
              // also a picture alone in a line inside the drawing (checklist D: Word's picture of the turned label „Queranflug“ – it stood below
              // the drawing and could not be moved into it, Jo, test 1.3.6.26)
              if (D.length || lone) for (let k = P.segs.length - 1; k >= 0; k--) { const q = P.segs[k]; if (!q.img || !q.w) continue;
                const colW = (pgW - (+av(kid(sp0, 'pgMar'), 'left') || 1417) - (+av(kid(sp0, 'pgMar'), 'right') || 1417)) * 635, w = q.w * 9525, hh = (q.hpx || q.w) * 9525;
                state.drw.items.push({ pic: true, url: q.img, bx: P.align === 'center' ? (colW - w) / 2 : P.align === 'right' ? colW - w : 0, by: state.drw.y + (P.before || 0) * 635, bw: w, bh: hh, alt: q.alt, top: lone || w < colW * 0.3 });   // a small one lies on top, a large one is the drawing's base (checklist D „Queranflug“ was behind the lines)
                P.segs.splice(k, 1); }
              if ((D.length || lone) && !P.segs.some((q) => (q.t && q.t.trim()) || q.img || q.math)) P.empty = true;
              state.drw.y += parH(P); } }
          if (P.ctx.barBg && !P.bg && !P.empty) P.bg = P.ctx.barBg;   // farbiger Balken hinter dem Absatz
          state.y += 190500 * (1 + (P.text.length / 90 | 0));   // geschätzte Höhe für verankerte Kästen
          if (!P.empty && !P.ctx.boxes.length || P.pageBefore || (P.lrpb && !P.empty)) await flushBoxes();   // Kästen einer Zeichnung gemeinsam ordnen; a paragraph Word put at the top of a page: the boxes anchored before it belong to the page before (1.3.6.25)
          // a page tint before the page break inside the same paragraph belongs to the page before (checklist C: the last emergency page's tint
          // sits in „Bannerschlepp“ ahead of its break – Bannerschlepp turned red, Jo, test 1.3.6.28)
          if (P.ctx.pageBg && P.ctx.pageBgPre && !P.pbb && P.segs.some((q) => q.page)) { addPageBg(P.ctx.pageBg); P.ctx.pageBg = ''; }
          if (P.pageBefore && blocks.length) blocks.push({ kind: 'page' });
          else if (P.lrpb && blocks.length) blocks.push({ kind: 'pgstart' });   // Word's page starts here (mark only, see below)
          if (P.colBefore) { blocks.push({ kind: 'colbrk' }); state.gap = false; }
          else if (/absichtlich\s+(frei|leer)\s*gelassen|intentionally\s+(left\s+)?blank/i.test(P.text) && P.text.trim().length < 60 && blocks.length && blocks[blocks.length - 1].kind !== 'page') { await flushBoxes(); blocks.push({ kind: 'page' }); }   // Leerseite: in Word durch viele leere Absätze auf eine eigene Seite geschoben (1.3.2.9)
          if (P.ctx.pageBg) addPageBg(P.ctx.pageBg, !P.empty && String(P.text || '').trim());
          pend.push(...P.ctx.boxes);
          const mathBlock = P.segs.find((s) => s.block);
          if (mathBlock && P.segs.filter((s) => s.t && s.t.trim()).length === 0) blocks.push({ kind: 'p', md: '$$\n' + mathBlock.math + '\n$$' });
          else if (P.empty && P.segs.some((x) => x.tab) && blocks.length && blocks[blocks.length - 1].kind === 'tab') blocks.push({ kind: 'tab', cells: [], blank: true, bg: P.bg, ind: indPt(P) });   // Leerzeile innerhalb von Tabulator-Zeilen
          else if (P.empty && P.pre && blocks.length && blocks[blocks.length - 1].kind === 'code') blocks[blocks.length - 1].text += '\n';   // Leerzeile im Code bleibt
          else if (P.empty && !P.ctx.boxes.length && !P.ctx.floats.length) { if (!P.colBefore) state.gap = true; }   // Leerzeile in Word = Abstand
          else if (!P.empty) {
            if (P.pre) { blocks.push({ kind: 'code', text: plainOf(P.segs), gap: state.gap, ind: indPt(P) }); state.gap = false; }
            else if (P.tabs) { if (state.gap && blocks.length && blocks[blocks.length - 1].kind === 'tab') blocks.push({ kind: 'tab', cells: [], blank: true, bg: P.bg, ind: indPt(P) });
              if (P.segs.some((q) => q.br)) {   // mehrere Zeilen (Zeilenumbruch) in einem Absatz: jede Zeile eine Tabellenzeile
                const lines = [[]]; for (const q of P.segs) { if (q.br) lines.push([]); else lines[lines.length - 1].push(q); }
                lines.forEach((ln, k) => { const cells = segCells(ln); if (!cells.length) return; blocks.push({ kind: 'tab', cells, align: P.align, bg: P.bg, ind: indPt(P), x0: k && cells.lead ? P.x0 + 1000 : P.x0, P, lsegs: ln }); });
              } else blocks.push({ kind: 'tab', cells: tabCells(P), align: P.align, bg: P.bg, ind: indPt(P), x0: P.x0, P, lsegs: P.segs });
              state.gap = false; }
            else {
              let md = inline(P.segs, false).trim();
              if (P.head) md = '#'.repeat(P.head) + ' ' + md.replace(/^\*\*([\s\S]*)\*\*$/, '$1');
              else if (P.list) md = (P.list.ord ? '1. ' : '- ') + (P.list.task != null ? (P.list.task ? '[x] ' : '[ ] ') : '') + md;
              else md = mdEsc(md);   // „01. Juli“: Punkt maskieren (nicht die Ziffer – „\01“ blieb sichtbar)
              // mögliche Überschrift ohne Formatvorlage: kurz, ganz fett, große Schrift (Größe wird nach dem Durchlauf mit der Textgröße verglichen)
              const ts = P.segs.filter((q) => q.t && q.t.trim() && !/^[\s:.!?–-]+$/.test(q.t)), tt = P.text.trim();   // nicht fetter Doppelpunkt am Ende zählt nicht
              const hsz = !P.head && !P.list && ts.length && ts.every((q) => q.b) && tt.length <= 80 && !/[.;,:]$/.test(tt) && !/^\(.*\)$/.test(tt) ? domSz(ts) : 0;   // Größe des meisten Textes (1.3.4.8 – ein größeres Zeichen hob die Zeile eine Ebene zu hoch)
              const hmd = hsz ? inline(P.segs.map((q) => q.b ? Object.assign({}, q, { b: 0 }) : q), false).trim() : '';
              blocks.push({ lrpb: P.lrpb, hsz, hmd, hl: P.head || 0, hs: P.head ? domSz(ts) : 0, num: P.list && P.list.ord ? P.list.num : null, kind: P.head ? 'h' : P.list ? 'li' : 'p', md, align: P.head ? '' : P.align, bg: P.bg, il: P.list ? P.list.il : 0, ord: P.list ? P.list.ord : false, lpos: P.list ? Math.round(P.list.pos / 120) * 6 : 0, tl: P.list && P.list.tl != null ? Math.round(P.list.tl / 20) : 0, segs: P.list ? P.segs : null, psegs: P.segs, before: P.before, after: P.after, gap: state.gap, ind: !P.head && !P.list && P.ind >= 280 ? Math.round(P.ind / 120) * 6 : 0 });   // auf 6 pt gerundet: 708 und 720 Twips gelten als gleich
              state.gap = false;
            }
          }
          for (const f of P.ctx.floats) blocks.push({ kind: 'p', md: inline([f], false), align: '' });
          if (state.defer) { blocks.push(state.defer); state.defer = null; }
          if (P.sect) { await flushDraw(); await flushBoxes(); sections.push({ at: blocks.length, sp: P.sect }); }
          }
        } else if (c.localName === 'tbl') { await flushDraw(); await flushBoxes(); state.cellBg = ''; if (blocks.length && lrpbOf(deep(c, 'p')[0])) blocks.push({ kind: 'pgstart' });
          const md = await table(c, 'word/', rels); state.y += 400000;
          if (state.cellBg) addPageBg(state.cellBg);   // page colour shape anchored in a cell (checklist B: „Kabelbrand im Flugzeug“, 1.3.6.26)
          // schwebende Tabelle, deutlich unter dem folgenden Absatz verankert: erst nach diesem Absatz (Word zeigt sie dort)
          const fp = kid(kid(c, 'tblPr'), 'tblpPr'), nx = c.nextElementSibling;
          if (md && fp && (av(fp, 'vertAnchor') || 'text') === 'text' && +(av(fp, 'tblpY') || 0) >= 300 && nx && nx.localName === 'p' && nx.textContent.trim()) state.defer = { kind: 'tbl', md };
          else if (md) blocks.push({ kind: 'tbl', md }); }
        else if (c.localName === 'sdt') await walk(kid(c, 'sdtContent'));
        else if (c.localName === 'customXml' || c.localName === 'ins') await walk(c);
      }
    }
    await walk(body); await flushDraw(); await flushBoxes();
    // no heading: text without letters (a page number in white, Jo: „14“) or only a date („Stand 10.08.2026“ on the cover) – 1.3.6.25
    const hPlain = (t) => String(t).replace(/<[^>]*>|[*_\\#]/g, '').replace(/&nbsp;/g, ' ').trim();
    const noHead = (t) => { t = hPlain(t); return !/\p{L}/u.test(t) || (t.length <= 40 && /\b\d{1,2}\.\s?\d{1,2}\.\s?(\d{4}|\d{2})\b|\b\d{4}-\d{2}-\d{2}\b/.test(t) && !/\p{L}{3,}/u.test(t.replace(/^(stand|version|ausgabe|revision|rev\.?|datum|date|as of|edition|vom)\b:?/i, ''))); };
    for (const b of blocks) if (b.kind === 'h' && noHead(b.md)) { b.kind = 'p'; b.md = b.md.replace(/^#+\s*/, ''); }
    { const body0 = top(stat.sz) || 20, isH = (b) => b.kind === 'p' && b.hsz && !noHead(b.hmd) && (b.hsz >= body0 + 4 || (b.align === 'center' && b.hsz >= body0 + 2)), cand = blocks.filter((b, k) => isH(b) && !(k && isH(blocks[k - 1])));   // mind. 2 pt größer (zentriert: 1 pt); direkt darunter folgende Zeile = Untertitel   // mind. 2 pt größer; direkt darunter folgende Zeile = Untertitel
      // Rangfolge nach Schriftgröße (1.3.4.8, Jo): Zeilen, die nur durch Größe und Fettdruck Überschriften sind, und Überschriften mit Formatvorlage
      // gemeinsam ordnen – größte Schrift = Ebene 1. Gleich große teilen sich eine Ebene; verschiedene Formatvorlagen gleicher Größe bleiben gestuft.
      if (cand.length) {
        const heads = blocks.filter((b) => b.kind === 'h' && b.hl), bySz = new Map(), add = (sz, hl) => { if (!bySz.has(sz)) bySz.set(sz, new Set()); bySz.get(sz).add(hl); };
        for (const b of cand) add(b.hsz, 0); for (const b of heads) if (b.hs > body0) add(b.hs, b.hl);
        const L = new Map(); let lv = 0;
        for (const sz of [...bySz.keys()].sort((a, b) => b - a)) { const hs = [...bySz.get(sz)].filter((x) => x > 0).sort((a, b) => a - b); lv++; L.set(sz + '|0', lv);
          if (hs.length) { L.set(sz + '|' + hs[0], lv); for (const h of hs.slice(1)) L.set(sz + '|' + h, ++lv); } }
        for (const b of cand) { const l = L.get(b.hsz + '|0'); b.kind = 'h'; b.md = '#'.repeat(Math.min(6, b.align === 'center' ? Math.min(2, l) : l)) + ' ' + b.hmd; }   // zentrierte Zeilen sind Abschnittsüberschriften: höchstens Ebene 2
        for (const b of heads) { const l = b.hs > body0 ? L.get(b.hs + '|' + b.hl) : Math.max(b.hl, lv + 1); if (l) b.md = b.md.replace(/^#+/, '#'.repeat(Math.min(6, l))); }
      } }
    // a table of contents typed in Word names the chapters: their headings get one level (the most common one – Jo, test 1.3.6.22:
    // „Normal-Checkliste“ came in a level lower) and, where Word last put them at the top of a page, a page break before (the
    // chapter began on a new page because the one before filled its page; in MiniMark the tables are lower)
    { const key = (t) => hPlain(t).toLowerCase().replace(/\s+/g, ' ');
      const names = new Set(blocks.filter((x) => x.kind === 'tab' && !x.blank && x.P && x.P.dots && x.cells.length >= 2 && /^\d{1,4}$/.test(String(x.cells[x.cells.length - 1]).trim())).map((x) => key(x.cells.slice(0, -1).filter(Boolean).join(' '))));
      if (names.size >= 3) {
        const hs = blocks.filter((x) => x.kind === 'h' && names.has(key(x.md))), cnt = new Map();
        for (const h of hs) { const l = (h.md.match(/^#+/) || [''])[0].length; cnt.set(l, (cnt.get(l) || 0) + 1); }
        const lv = [...cnt].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
        if (lv && lv[1] >= 2) for (const h of hs) h.md = h.md.replace(/^#+/, '#'.repeat(lv[0]));
        for (let k = blocks.length - 1; k > 0; k--) { const h = blocks[k]; if (h.kind !== 'h' || !h.lrpb || !hs.includes(h)) continue;
          // back to where Word's page began (an empty paragraph with the page's colour shape may come first)
          let j0 = k; while (j0 > 0 && (blocks[j0 - 1].kind === 'pgstart' || blocks[j0 - 1].kind === 'pagebg')) j0--;
          if (!j0 || blocks[j0 - 1].kind === 'page' || sections.some((x) => x.at >= j0 && x.at <= k)) continue;   // a break or a section (its own break) is there
          let j = j0; while (j < k && blocks[j].kind !== 'pgstart') j++;
          blocks.splice(j, 0, { kind: 'page', cont: true }); for (const x of sections) if (x.at >= j) x.at++; } } }
    // the same heading again right after itself (Word: the chapter title repeated on its next page – checklist B „Vorflugkontrolle“): no
    // second entry in the outline, it stays as bold text (1.3.6.26)
    { let last = ''; for (const b of blocks) { if (b.kind !== 'h') continue; const t = hPlain(b.md).toLowerCase();
        if (t && t === last) { b.kind = 'p'; b.md = '**' + b.md.replace(/^#+\s*/, '').trim() + '**'; } else last = t; } }
    for (let q = blocks.length - 1; q >= 0; q--) if (blocks[q].kind === 'pgstart') { blocks.splice(q, 1); for (const x of sections) if (x.at > q) x.at--; }
    const lastSect = kid(body, 'sectPr'); sections.push({ at: blocks.length, sp: lastSect });

    // Fußnoten-Texte
    if (fnXml && fnMap.size) {
      for (const f of deep(fnXml, 'footnote')) { const id = av(f, 'id'); if (!fnMap.has(id)) continue;
        const parts = []; for (const p of kids(f, 'p')) { const P = await para(p, 'word/', fnRels); const h = inline(P.segs, false).trim(); if (h) parts.push(h); }
        fnDefs.push([fnMap.get(id), parts.join('\n\n    ')]); }
      fnDefs.sort((a, b) => a[0] - b[0]);
    }

    // Kopf-/Fußzeile (Standard des letzten Abschnitts)
    async function hfText(sp, kind) { const rid = hfRid(sections.length - 1, kind, 'default'); const r = rid ? await hfFrom(rid, kind) : null; return r ? r.txt : ''; }
    // Verweis eines Abschnitts auf Kopf-/Fußzeile; fehlt er, gilt der des vorigen Abschnitts (wie in Word) – 1.3.3.18
    function hfRid(k, kind, type) { for (let j = k; j >= 0; j--) { const sp = sections[j] && sections[j].sp; const ref = sp && kids(sp, kind + 'Reference').find((r) => (av(r, 'type') || 'default') === type); if (ref) return ref.getAttribute('r:id'); } return null; }
    // einfarbiges Bild (seitengroße Farbfläche als Bild) → Farbe
    async function solidColor(url) { try { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data; for (let i = 4; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) > 6 || Math.abs(d[i + 1] - d[1]) > 6 || Math.abs(d[i + 2] - d[2]) > 6) return ''; if (d[3] < 200) return '';
      return '#' + [d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, '0')).join(''); } catch { return ''; } }
    const hfCache = new Map();
    // Kopf-/Fußzeile lesen: txt (links | Mitte | rechts), bg (seitengroße Farbfläche dahinter), paras (die ersten skip Absätze mit Text als Markdown)
    async function hfFrom(rid, kind, skip = 0, secW = 0) {   // secW: page width of the section (a landscape section has its tab stops further right)
      const ck = rid + '|' + kind + '|' + skip + '|' + secW; if (hfCache.has(ck)) return hfCache.get(ck);
      const res = { txt: '', bg: '', paras: [] }; hfCache.set(ck, res);
      const sp = lastSect || sp0;
      const r = rels.get(rid); if (!r) return res;
      const part = 'word/' + r.t.replace(/^\/?word\//, ''); const d = xml(await z.text(part)); if (!d) return res;
      const hrels = await relsOf(part); const pos3 = [[], [], []]; const cols = {};   // Texte links | Mitte | rechts, über alle Zeilen gesammelt
      for (const p of deep(d, 'p')) { if (p.parentNode && p.parentNode.localName === 'txbxContent') continue;
        const P = await para(p, 'word/', hrels, true);
        if (P.ctx.pageBg) res.bg = res.bg || P.ctx.pageBg;   // Farbfläche als Form
        for (const im of P.ctx.floats.slice()) if (im.w >= pgW / 15 * .9 && im.hpx >= pgH / 15 * .9) { const c = await solidColor(im.img); if (c) { res.bg = res.bg || c; P.ctx.floats.splice(P.ctx.floats.indexOf(im), 1); } }   // seitengroßes einfarbiges Bild = Seitenhintergrund
        // Bild in Kopf-/Fußzeile → Logo (1.3.2.4): das erste nehmen; Lage links/Mitte/rechts aus Ausrichtung bzw. Versatz
        for (const im of [...P.ctx.floats, ...P.segs.filter((q) => q.img)]) {
          let h = 'r';
          if (im.hal) h = /left|inside/.test(im.hal) ? 'l' : im.hal === 'center' ? 'm' : 'r';
          else if (im.hx != null) { const pw = pgW * 635, x = im.hx + (im.hrel === 'margin' || im.hrel === 'column' ? pgM.l : 0) + (im.w || 0) * 9525 / 2; h = x < pw / 3 ? 'l' : x > pw * 2 / 3 ? 'r' : 'm'; }
          else { const idx = P.segs.slice(0, P.segs.indexOf(im)).filter((q) => q.tab).length; h = P.align === 'center' ? 'm' : P.align === 'right' ? 'r' : idx === 0 ? 'l' : idx === 1 ? 'm' : 'r'; }
          (state.hfImgs = state.hfImgs || []).push({ src: im.img, w: im.w, hpx: im.hpx, h, top: kind === 'header' });
        }
        if (skip > 0 && P.text.trim()) { res.paras.push({ md: inline(P.segs.filter((q) => !q.img), false).trim(), align: P.align }); skip--; continue; }
        for (const s of P.segs) if (s.t && s.t.trim()) { const k = s.color || ''; cols[k] = (cols[k] || 0) + s.t.trim().length; }   // Textfarbe zählen (1.3.2.6)
        // Felder nach Tabulatoren; Lage jedes Felds aus den Tabstopps (Twips) – entscheidet links/Mitte/rechts (1.3.2.12)
        const parts = []; let cur = [], x = P.first || 0; const xs = [x], ty = ['left'];
        for (const s of P.segs) { if (s.tab) { parts.push(cur); cur = []; const nx = (P.stops || []).find((v) => v > x + 10); x = nx != null ? nx : (Math.floor(x / defTab) + 1) * defTab; xs.push(x); ty.push(nx != null ? P.stopT[nx] : 'left'); }
          else if (!s.img) { cur.push(s); if (s.t) x += s.t.length * 100; } }
        parts.push(cur);
        const tx = parts.map((x) => x.filter((s) => s.t !== undefined).map((s) => s.t).join('').trim());
        { const tw = (secW || pgW) - (+av(kid(sp, 'pgMar'), 'left') || 1417) - (+av(kid(sp, 'pgMar'), 'right') || 1417);
          const idx = tx.map((t, k) => t ? k : -1).filter((k) => k >= 0);
          if (idx.length && P.stops && P.stops.length && tx.length > 1) {
            const allRight = idx.every((k) => xs[k] >= tw * .45 && ty[k] !== 'center');   // Feld an einem zentrierten Tabstopp ist Mitte (1.3.3.18)   // ganze Zeile im rechten Block (Briefkopf)
            const ln = [[], [], []]; for (const k of idx) { const r = xs[k] / tw; ln[ty[k] === 'center' && r > .35 && r < .65 ? 1 : allRight || r >= .6 || (ty[k] === 'right' && r > .5) ? 2 : r < .35 ? 0 : 1].push(tx[k]); }
            ln.forEach((a, f) => { if (a.length) pos3[f].push(a.join('\u2003')); });   // Felder derselben Zeile bleiben in einer Zeile
            continue; } }
        while (tx.length && !tx[tx.length - 1]) tx.pop(); while (tx.length > 1 && !tx[0] && tx.length > 3) tx.shift();
        if (!tx.some(Boolean)) continue;
        if (tx.length === 1) pos3[P.align === 'center' ? 1 : P.align === 'right' ? 2 : 0].push(tx[0]);
        else if (tx.length === 2) { if (tx[0]) pos3[0].push(tx[0]); if (tx[1]) pos3[2].push(tx[1]); }
        else { if (tx[0]) pos3[0].push(tx[0]); if (tx[1]) pos3[1].push(tx.slice(1, -1).filter(Boolean).join(' ')); if (tx[tx.length - 1]) pos3[2].push(tx[tx.length - 1]); }
      }
      // mehrere Zeilen je Feld mit „ · “ verbinden (MiniMark-Kopfzeile ist einzeilig)
      { const c = Object.entries(cols).sort((a, b) => b[1] - a[1])[0]; if (c && c[0]) (state.hfCol = state.hfCol || {})[kind] = c[0].toLowerCase(); }
      const t3 = pos3.map((a) => a.map((x) => x.replace(/[ \t\n]+/g, ' ').trim()).filter(Boolean).join(opt.ext !== false ? '<br>' : ' · ')).map((x) => x.replace(/\|/g, '/'));   // mehrere Zeilen: Zeilenumbruch wie in Word (1.3.2.13)
      if (!t3.some(Boolean)) return res;
      res.txt = !t3[0] && !t3[2] ? t3[1] : t3.join(' | ');
      return res;
    }
    // Zahl der Absätze mit Text in einer Kopf-/Fußzeile
    async function hfParaCount(rid) { const r = rels.get(rid); if (!r) return 0; const d = xml(await z.text('word/' + r.t.replace(/^\/?word\//, ''))); if (!d) return 0;
      return deep(d, 'p').filter((p) => !(p.parentNode && p.parentNode.localName === 'txbxContent') && p.textContent.trim()).length; }

    // ---------- Zusammenbau ----------
    const out = [];
    // Abschnitte: zweispaltige in <div style="column-count:2">; Abschnittswechsel „neue Seite“ = Seitenumbruch
    // Seiten je Abschnitt (1.3.3.18): Kopf-/Fußzeile, Seitenhintergrund (seitengroße Farbfläche in der Kopfzeile), Titelseite
    // (erster Abschnitt senkrecht mittig), erste Seite anders, „gerade Seite“ = auf linker Seite beginnen
    const SI = [], ext = opt.ext !== false, BLANK = /absichtlich\s+(frei|leer)\s*gelassen|intentionally\s+(left\s+)?blank/i;
    for (let k = 0; k < sections.length; k++) { const sp = sections[k].sp;
      const ty = k ? av(kid(sp, 'type'), 'val') || 'nextPage' : 'nextPage', tp = !!kid(sp, 'titlePg') && av(kid(sp, 'titlePg'), 'val') !== '0' && av(kid(sp, 'titlePg'), 'val') !== 'false';
      const one = async (kind, type) => { const rid = hfRid(k, kind, type); return rid ? await hfFrom(rid, kind, 0, +av(kid(sp, 'pgSz'), 'w') || 0) : { txt: '', bg: '', paras: [] }; };
      const H = await one('header', 'default'), F = await one('footer', 'default');
      const I = { type: ty, page: !k || ty !== 'continuous', h: H.txt, f: F.txt, bg: H.bg || F.bg, tp, vc: av(kid(sp, 'vAlign'), 'val') === 'center', cols: +(av(kid(sp, 'cols'), 'num') || 1), gap: +(av(kid(sp, 'cols'), 'space') || 0) };
      { const z0 = kid(sp, 'pgSz'); I.land = !!z0 && +av(z0, 'w') > +av(z0, 'h'); }   // orientation of the section (landscape areas, 1.3.6.25)
      if (tp) { const H1 = await one('header', 'first'), F1 = await one('footer', 'first'); I.h1 = H1.txt; I.f1 = F1.txt; I.bg1 = H1.bg || F1.bg; }
      SI.push(I); }
    const isTitle = ext && sections.length > 1 && SI[0].vc && SI.length > 1 && SI[1].page;
    if (isTitle) { const I = SI[0], rid = hfRid(0, 'footer', I.tp ? 'first' : 'default');
      I.th = I.tp ? I.h1 : I.h; I.tf = I.tp ? I.f1 : I.f; I.tbg = (I.tp ? I.bg1 : '') || I.bg;
      const n = rid ? await hfParaCount(rid) : 0; if (n > 1) { const R = await hfFrom(rid, 'footer', n - 1); I.tf = R.txt; I.bottom = R.paras; } }   // mehrere Absätze in der Fußzeile der Titelseite: die oberen stehen unten auf der Seite
    const most = (arr) => { const m = new Map(); for (const x of arr) m.set(x, (m.get(x) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
    const pageSecs = SI.filter((x, k) => x.page && !(isTitle && k === 0));
    const D = { h: most(pageSecs.map((x) => x.h)), f: most(pageSecs.map((x) => x.f)), bg: most(pageSecs.map((x) => x.bg)) };
    const qa = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const landDoc = (() => { const z0 = kid(lastSect, 'pgSz'); return !!z0 && +av(z0, 'w') > +av(z0, 'h'); })();
    let from = 0;
    for (let k = 0; k < sections.length; k++) { const s = sections[k], I = SI[k];
      let part = blocks.slice(from, s.at); from = s.at;
      if (k && I.page) while (part.length && part[0].kind === 'page') part = part.slice(1);   // Umbruch kommt vom Abschnittswechsel
      if (ext && k && I.page && part.length && part.every((b) => b.kind === 'page' || (b.kind === 'p' && BLANK.test(b.md) && b.md.replace(/<[^>]*>|[*_]/g, '').trim().length < 80))) part = [];   // Leerseite: zwei Umbrüche hintereinander
      if (k && I.page && ext) { const at = [];
        if (I.h && I.h !== D.h) at.push(`data-kopfzeile="${qa(I.h)}"`); if (I.f && I.f !== D.f) at.push(`data-fusszeile="${qa(I.f)}"`);
        if (I.bg && I.bg !== D.bg) at.push(`data-hintergrund="${I.bg}"`); if (I.type === 'evenPage') at.push('data-links="ja"'); if (I.land !== landDoc) at.push(`data-seite="${I.land ? 'quer' : 'hoch'}"`);
        out.push(`<div style="break-after:page"${at.length ? ' ' + at.join(' ') : ''}></div>`); }
      else if (k && I.page) out.push('<div style="break-after:page"></div>');
      let md = render(part).join('\n\n');
      if (k === 0 && isTitle && I.bottom && I.bottom.length) md += '\n\n<div style="margin-top:auto"></div>\n\n' + I.bottom.map((x) => x.md).filter(Boolean).join('\n\n');
      if (md.trim()) out.push(I.cols > 1 && ext ? wrapDiv(`style="column-count:${I.cols}${I.gap ? ';column-gap:' + Math.round(I.gap / 20) + 'pt' : ''}"`, md) : md);
    }

    // Kopfbereich
    const fm = [];
    if (opt.ext !== false) {
      const sp = lastSect, sz = kid(sp, 'pgSz'), mg = kid(sp, 'pgMar');
      fm.push('minimark: 1');
      try { const core = xml(await z.text('docProps/core.xml')); const t = core && deep(core, 'title')[0]; if (t && t.textContent.trim()) fm.push('titel: ' + JSON.stringify(t.textContent.trim())); } catch {}
      if (sz) { const pg = pageName(twMm(av(sz, 'w')), twMm(av(sz, 'h'))); fm.push('seite: ' + pg.v); if (!pg.hit) warn.add('size'); }
      // MiniMark has one margin for the whole document: per side the smallest of all sections, so every page's text fits as in Word (Jo, 1.3.5.139)
      if (mg) { const all = sections.map((x) => kid(x.sp, 'pgMar')).filter(Boolean);
        const m = ['top', 'right', 'bottom', 'left'].map((k) => Math.max(0, Math.round(twMm(Math.min(...all.map((g) => +av(g, k)).filter((v) => !isNaN(v)), +av(mg, k))) * 2) / 2));
        // a table reaching into the margins in Word (checklist A–C: the emergency checklists are wider than the text): left and right
        // margin as narrow as the widest table needs (the same on both sides), so it keeps Word's width and its rows wrap as there –
        // as with the smallest margin of all sections (Jo, test 1.3.6.26: "set the margin to the smallest value")
        { const mL = Math.min(...all.map((g) => +av(g, 'left') || 1417)), mR = Math.min(...all.map((g) => +av(g, 'right') || 1417)), txt = pgW - mL - mR; let wMax = 0;
          for (const t of deep(body, 'tbl')) { let up = t.parentNode, nested = false; while (up && up !== body) { if (up.localName === 'tc') { nested = true; break; } up = up.parentNode; } if (nested) continue;
            const pr = kid(t, 'tblPr'), tw = kid(pr, 'tblW'), gw = kids(kid(t, 'tblGrid'), 'gridCol').reduce((x, g) => x + (+av(g, 'w') || 0), 0);
            const w = tw && av(tw, 'type') === 'dxa' && +av(tw, 'w') ? +av(tw, 'w') : gw; if (w < pgW * 0.97) wMax = Math.max(wMax, w); }
          if (wMax > txt * 1.03) { const side = Math.max(5, Math.floor(twMm((pgW - wMax) / 2) * 2) / 2); m[1] = Math.min(m[1], side); m[3] = Math.min(m[3], side); } }
        fm.push('rand: ' + randVal(m)); }
      const hd = D.h, ft = D.f, I0 = SI[0];
      if (hd) fm.push('kopfzeile: ' + JSON.stringify(hd)); if (ft) fm.push('fusszeile: ' + JSON.stringify(ft));
      if (D.bg) fm.push('hintergrund: ' + D.bg);
      if (SI[0] && SI[0].land !== landDoc && !isTitle) fm.push('seite-anfang: ' + (SI[0].land ? 'quer' : 'hoch'));
      if (isTitle) { fm.push('titelseite: ja'); if (I0.th) fm.push('kopfzeile-titelseite: ' + JSON.stringify(I0.th)); if (I0.tf) fm.push('fusszeile-titelseite: ' + JSON.stringify(I0.tf)); if (I0.tbg && I0.tbg !== D.bg) fm.push('hintergrund-anfang: ' + I0.tbg); }
      else if (I0) { if (I0.h && I0.h !== hd) fm.push('kopfzeile-anfang: ' + JSON.stringify(I0.h)); if (I0.f && I0.f !== ft) fm.push('fusszeile-anfang: ' + JSON.stringify(I0.f)); if (I0.bg && I0.bg !== D.bg) fm.push('hintergrund-anfang: ' + I0.bg);
        if (I0.tp && !I0.h1 && !I0.f1 && (I0.h || I0.f)) fm.push('kopf-fuss-erste-seite: nein'); }
      // Logo: lieber ein schmales Bild (Firmenlogo) als ein seitenbreites Band; weitere Bilder fallen weg (Hinweis)
      if (state.hfImgs && state.hfImgs.length) { const pwPx = pgW / 15, im = state.hfImgs; state.logo = im.find((x) => x.top && x.w && x.w < pwPx * .6) || im.find((x) => x.w && x.w < pwPx * .6) || im[0]; if (im.length > 1) state.hfImg = im.length - 1; }
      if (state.logo) { const L = state.logo; let hmm = L.hpx ? L.hpx * 25.4 / 96 : 15; const wmm = L.w ? L.w * 25.4 / 96 : 0;
        const cw = (pgW - (+av(kid(sp, 'pgMar'), 'left') || 0) - (+av(kid(sp, 'pgMar'), 'right') || 0)) / 56.692; if (wmm && wmm > cw) hmm = hmm * cw / wmm;   // nicht breiter als der Textbereich
        hmm = Math.max(5, Math.min(40, Math.round(hmm)));
        fm.push(...logoFm(L.src, L.top, L.h, hmm)); }
      // Farbe von Kopf-/Fußzeilentext (1.3.2.6): helle Schrift nur, wenn dort auch das Logo liegt – sonst wäre sie auf weißem Papier unsichtbar
      for (const [kind, key, txt] of [['header', 'kopfzeile-farbe', hd], ['footer', 'fusszeile-farbe', ft]]) {
        const c = state.hfCol && state.hfCol[kind]; if (!c || !txt) continue;
        const v = c.slice(1).match(/../g).map((x) => parseInt(x, 16)), light = Math.min(...v) > 0xd0;
        if (light && !(state.logo && state.logo.top === (kind === 'header'))) continue;
        fm.push(key + ': ' + (c === '#ffffff' ? 'weiß' : c)); }
      const fnt = top(stat.font);
      if (fnt) fm.push('schrift: ' + fontVal(fnt));
      const szv = top(stat.sz); if (szv) fm.push('schriftgroesse: ' + (szv / 2) + 'pt');
      const lhv = top(stat.lh); if (lhv) fm.push('zeilenabstand: ' + lhv);
      { const ind = []; for (const b of blocks) if (b.kind === 'code') for (const l of b.text.split('\n')) { const m = l.match(/^ +(?=\S)/); if (m) ind.push(m[0].length); }   // Tab-Breite aus der Einrückung im Code (1.3.4.13)
        if (ind.length >= 2) { const g = (x, y) => y ? g(y, x % y) : x; const d = ind.reduce(g); if ([2, 3].includes(d)) fm.push('tabulator: ' + d); } }
    }

    // Seitenhintergrund (1.3.2.7): an den Seitenumbruch davor (data-hintergrund), für die ersten Seiten in die Dokumenteigenschaften
    let mdb = bgPass(out.join('\n\n'), fm, opt.ext !== false);
    // a page break added inside a Word section (chapter at the top of a page) keeps that section's header, footer and orientation –
    // they belong to the break before it; the page colour comes from shapes page by page (1.3.6.26, Jo: checklist B „Vorflugkontrolle“ page 2 and „Kabelbrand“ turned white)
    { const fmv = (k) => { const l = fm.find((x) => x.startsWith(k + ': ')); return l ? l.slice(k.length + 2).replace(/^"(.*)"$/, '$1') : ''; };
      let prev = {}; for (const [a, k] of [['hintergrund', 'hintergrund-anfang'], ['kopfzeile', 'kopfzeile-anfang'], ['fusszeile', 'fusszeile-anfang'], ['seite', 'seite-anfang']]) { const v = fmv(k); if (v) prev[a] = v; }
      const att = (t) => { const o = {}; for (const m of t.matchAll(/ data-([a-z]+)="([^"]*)"/g)) o[m[1]] = m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&'); return o; };
      const qa = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      mdb = mdb.replace(/<div style="break-after:page"([^>]*)><\/div>/g, (m, t) => { const own = att(t);
        if (!own.mmcont) { prev = own; return m; }
        delete own.mmcont; const o = { ...prev, ...own }; delete o.links; if (!own.hintergrund) delete o.hintergrund; prev = o;
        return '<div style="break-after:page"' + Object.entries(o).map(([k, v]) => ` data-${k}="${qa(v)}"`).join('') + '></div>'; }); }
    let md = (fm.length ? '---\n' + fm.join('\n') + '\n---\n\n' : '') + mdb;
    if (fnDefs.length) md += '\n\n' + fnDefs.map(([n, t]) => `[^${n}]: ${t}`).join('\n\n');
    md = md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
    const notes = [];
    if (state.shapes) notes.push('shapes');
    if (state.hfImg) notes.push('hfimg:' + state.hfImg);
    for (const w of warn) notes.push(w);
    return { md, notes };
  }

  window.mmDocxToMd = docxToMd;
  window.mmImportKit = { mdWriter, pageName, randVal, fontVal, logoFm, bgPass, mdEsc };   // for the PDF import
})();
