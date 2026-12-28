// MiniMark – Word-Export (Editor → .docx), 1.3.3.0 (Jo)
// Gegenstück zu docx-import.js. Ohne Fremdbibliothek: Packen mit dem eingebauten CompressionStream, XML als Text.
// Etappe 1 (Inhalt): Absätze, Überschriften (Word-Formatvorlagen „Überschrift 1–6“), Schrift/Größe/Farben, Ausrichtung,
// Einzüge, Listen (echte Word-Nummerierung), Aufgabenlisten (Word-Kontrollkästchen), Zitate/Hinweiskästen, Code,
// Tabellen (Rahmen, Farben, verbundene Zellen, Nummerierung, Spaltenbreiten), Bilder (auch umflossen), Links,
// Fußnoten (echte Word-Fußnoten), Seitenumbrüche, Formeln als echte Word-Formeln (MathML → OMML) und das
// Inhaltsverzeichnis als Word-Feld (Word aktualisiert Seitenzahlen beim Öffnen).
// Etappe 2 (Seite: Kopf-/Fußzeile, Logo, Titelseite, zweispaltig, Seitenfarben) folgt.
(function () {
  'use strict';

  // ---------- ZIP ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u) => { let c = ~0; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (~c) >>> 0; };
  async function deflate(u) {
    if (typeof CompressionStream === 'undefined') return null;
    try { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }
  }
  async function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    const d = new Date(), dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    for (const f of files) {
      const nm = enc.encode(f.name), raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(raw);
      let comp = f.store ? null : await deflate(raw), method = 8; if (!comp || comp.length >= raw.length) { comp = raw; method = 0; }   // store: unkomprimiert (EPUB: „mimetype“)
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true);
      h.setUint32(14, crc, true); h.setUint32(18, comp.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nm, comp);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true);
      c.setUint32(16, crc, true); c.setUint32(20, comp.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + comp.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Uint8Array(await new Blob([...parts, ...cen, new Uint8Array(e.buffer)]).arrayBuffer());
  }

  // ---------- Helfer ----------
  const X = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '');
  const CLEAN = /[​﻿]/g;
  const mmTw = (mm) => Math.round(mm * 1440 / 25.4);
  const pxTw = (px) => Math.round(px * 15);
  const EMU_PX = 9525;
  const W_NS = 'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:w10="urn:schemas-microsoft-com:office:word" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" mc:Ignorable="w14"';
  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main', PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  // CSS-Farbe → RRGGBB (durchsichtige Farben auf Weiß gemischt)
  let cctx = null;
  // a colour unmixed with its opacity (0..1) – for text boxes, which Word can show see-through (Jo, test 1.3.5.168: the PDF did, Word not)
  function colorA(v) {
    v = String(v || '').trim(); const h = color(v.replace(/^(#[0-9a-f]{6})[0-9a-f]{2}$/i, '$1')); if (!h) return null;
    let m = v.match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i); if (m) return { c: color(v.slice(0, 7)), a: parseInt(m[1], 16) / 255 };
    m = v.replace(/\s+/g, '').match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/i);
    if (m) return { c: [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase(), a: Math.max(0, Math.min(1, +m[4])) };
    return { c: h, a: 1 };
  }
  function color(v) {
    v = String(v || '').trim(); if (!v || /^(transparent|inherit|initial|currentcolor|none)$/i.test(v)) return null;
    if (!cctx) { const c = document.createElement('canvas'); c.width = c.height = 1; cctx = c.getContext('2d'); }
    cctx.fillStyle = '#010203'; cctx.fillStyle = v; const s = cctx.fillStyle;
    if (s === '#010203' && !/^#010203$/i.test(v)) return null;
    let m = s.match(/^#([0-9a-f]{6})$/i); if (m) return m[1].toUpperCase();
    m = s.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/); if (!m) return null;
    const a = m[4] == null ? 1 : +m[4]; if (a <= 0.02) return null;
    return [m[1], m[2], m[3]].map((x) => Math.round(255 + (+x - 255) * a).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const GENERIC = { serif: 'Times New Roman', 'sans-serif': 'Arial', monospace: 'Courier New', cursive: 'Comic Sans MS', fantasy: 'Impact', 'ui-monospace': 'Courier New', 'ui-serif': 'Times New Roman', 'ui-sans-serif': 'Arial' };
  function family(v) {
    for (let f of String(v || '').split(',')) {
      f = f.trim().replace(/^["']|["']$/g, ''); if (!f) continue;
      if (/^(-apple-system|BlinkMacSystemFont|system-ui|ui-rounded|emoji|math|fangsong)$/i.test(f)) continue;
      if (/^(SFMono-Regular|Menlo|Monaco)$/i.test(f)) return 'Consolas';
      return GENERIC[f.toLowerCase()] || f;
    }
    return null;
  }
  // Länge → Punkt (em/% relativ zu base)
  function lenPt(v, base) {
    const m = String(v || '').trim().match(/^(-?[\d.]+)(px|pt|em|rem|%|mm|cm|in)?$/i); if (!m) return null;
    const n = +m[1], u = (m[2] || 'px').toLowerCase();
    return u === 'px' ? n * 0.75 : u === 'pt' ? n : u === 'em' || u === 'rem' ? n * base : u === '%' ? n / 100 * base : u === 'mm' ? n * 72 / 25.4 : u === 'cm' ? n * 720 / 25.4 : n * 72;
  }
  const styleMap = (el) => { const o = {}; const s = el.getAttribute && el.getAttribute('style'); if (!s) return o;
    for (const d of s.split(/;(?![^(]*\))/)) { const i = d.indexOf(':'); if (i > 0) o[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim().replace(/\s*!important$/, ''); } return o; };
  const JC = { left: 'left', start: 'left', center: 'center', right: 'right', end: 'right', justify: 'both' };

  // ---------- Formeln: MathML → OMML ----------
  const NARYC = '∑∏∐∫∬∭∮∯∰∱∲∳⋃⋂⋁⋀⨁⨂⨀⨄⨆';
  const RELOP = /^[=<>≤≥≠≈≡≅∼≃∝→←↔⇒⇐⇔↦⊂⊃⊆⊇∈∉∋≪≫≺≻⪯⪰∣∥⊥]$/;
  const ACCM = { '^': '̂', 'ˆ': '̂', '̂': '̂', '~': '̃', '˜': '̃', '̃': '̃', 'ˉ': '̄', '̄': '̄', '¯': '̄', '→': '⃗', '⃗': '⃗', '˙': '̇', '̇': '̇', '¨': '̈', '̈': '̈', '´': '́', 'ˊ': '́', '`': '̀', 'ˋ': '̀', '˘': '̆', 'ˇ': '̌', '˚': '̊' };
  const SCRV = { 'double-struck': ['double-struck', 'p'], script: ['script', null], 'bold-script': ['script', 'b'], fraktur: ['fraktur', null], 'bold-fraktur': ['fraktur', 'b'], 'sans-serif': ['sans-serif', 'p'], 'bold-sans-serif': ['sans-serif', 'b'], 'sans-serif-italic': ['sans-serif', 'i'], monospace: ['monospace', 'p'] };
  const STYV = { normal: 'p', bold: 'b', italic: 'i', 'bold-italic': 'bi' };
  function mr(text, sty, scr, nor) {
    text = String(text).replace(/[⁡-⁤​]/g, ''); if (!text) return '';
    const pr = nor ? '<m:nor/>' : (scr ? `<m:scr m:val="${scr}"/>` : '') + (sty ? `<m:sty m:val="${sty}"/>` : '');
    return `<m:r>${pr ? '<m:rPr>' + pr + '</m:rPr>' : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${X(text)}</m:t></m:r>`;
  }
  const ch = (n) => n ? [...n.children] : [];
  const mtxt = (n) => (n.textContent || '').replace(/[⁡-⁤​]/g, '').trim();
  const isNaryMo = (n) => n && n.localName === 'mo' && mtxt(n).length === 1 && NARYC.includes(mtxt(n));
  const naryBase = (n) => { if (!n) return null; if (isNaryMo(n)) return n; if (/^(msub|msup|msubsup|munder|mover|munderover)$/.test(n.localName) && isNaryMo(ch(n)[0])) return ch(n)[0]; return null; };
  function om(n, v) {
    if (!n) return '';
    if (n.nodeType === 3) return n.data.trim() ? mr(n.data.trim(), 'p') : '';
    if (n.nodeType !== 1) return '';
    const t = n.localName, c = ch(n), mvv = n.getAttribute('mathvariant') || v;
    switch (t) {
      case 'semantics': return om(c[0], mvv);
      case 'annotation': case 'annotation-xml': return '';
      case 'math': case 'mrow': case 'mstyle': case 'mpadded': case 'merror': return seq(c, mvv);
      case 'mi': { const s = mtxt(n); let vv = n.getAttribute('mathvariant') || v || (s.length > 1 ? 'normal' : '');
        if (SCRV[vv]) return mr(s, SCRV[vv][1], SCRV[vv][0]); return mr(s, STYV[vv] && STYV[vv] !== 'i' ? STYV[vv] : null); }
      case 'mn': { const vv = n.getAttribute('mathvariant') || v; if (SCRV[vv]) return mr(mtxt(n), SCRV[vv][1], SCRV[vv][0]); return mr(mtxt(n), vv === 'bold' ? 'b' : null); }
      case 'mo': return n.children.length ? seq(c, mvv) : mr(mtxt(n), 'p');   // KaTeX packt \\overset u. ä. in <mo>
      case 'mtext': return mr(n.textContent.replace(/\s+/g, ' '), null, null, true);
      case 'ms': return mr('"' + n.textContent + '"', null, null, true);
      case 'mspace': { const w = lenPt(n.getAttribute('width') || '0', 1) || 0; return w >= 0.9 ? mr(' ', 'p') : w >= 0.4 ? mr(' ', 'p') : w >= 0.2 ? mr(' ', 'p') : w > 0.05 ? mr(' ', 'p') : ''; }
      case 'mfrac': { const lt = n.getAttribute('linethickness'); const nb = lt != null && parseFloat(lt) === 0;
        return `<m:f>${nb ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : ''}<m:num>${om(c[0], mvv)}</m:num><m:den>${om(c[1], mvv)}</m:den></m:f>`; }
      case 'msqrt': return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${seq(c, mvv)}</m:e></m:rad>`;
      case 'mroot': return `<m:rad><m:deg>${om(c[1], mvv)}</m:deg><m:e>${om(c[0], mvv)}</m:e></m:rad>`;
      case 'msub': return `<m:sSub><m:e>${om(c[0], mvv)}</m:e><m:sub>${om(c[1], mvv)}</m:sub></m:sSub>`;
      case 'msup': return `<m:sSup><m:e>${om(c[0], mvv)}</m:e><m:sup>${om(c[1], mvv)}</m:sup></m:sSup>`;
      case 'msubsup': return `<m:sSubSup><m:e>${om(c[0], mvv)}</m:e><m:sub>${om(c[1], mvv)}</m:sub><m:sup>${om(c[2], mvv)}</m:sup></m:sSubSup>`;
      case 'munder': case 'mover': case 'munderover': return under(n, c, mvv);
      case 'mtable': return mtable(n, mvv);
      case 'mphantom': return `<m:phant><m:phantPr><m:show m:val="0"/></m:phantPr><m:e>${seq(c, mvv)}</m:e></m:phant>`;
      case 'menclose': { const no = n.getAttribute('notation') || ''; return /box/.test(no) ? `<m:borderBox><m:e>${seq(c, mvv)}</m:e></m:borderBox>` : seq(c, mvv); }
      default: return seq(c, mvv);
    }
  }
  function under(n, c, v) {
    const t = n.localName, base = c[0], a = c[1], b = c[2];
    const sym = (x) => x && x.localName === 'mo' ? mtxt(x) : null;
    if (t !== 'munderover' && a && !mtxt(a) && a.localName !== 'mo') return om(base, v);   // leere Über-/Unterschrift (mhchem-Pfeil)
    if (t === 'mover' && (n.getAttribute('accent') === 'true' || ACCM[sym(a)] !== undefined || sym(a) === '‾' || sym(a) === '⏞')) {
      const s = sym(a);
      if (s === '‾' || s === '¯' && (base && mtxt(base).length > 1)) return `<m:bar><m:barPr><m:pos m:val="top"/></m:barPr><m:e>${om(base, v)}</m:e></m:bar>`;
      if (s === '⏞' || s === '︷') return `<m:groupChr><m:groupChrPr><m:chr m:val="⏞"/><m:pos m:val="top"/><m:vertJc m:val="bot"/></m:groupChrPr><m:e>${om(base, v)}</m:e></m:groupChr>`;
      if (ACCM[s]) return `<m:acc><m:accPr><m:chr m:val="${ACCM[s]}"/></m:accPr><m:e>${om(base, v)}</m:e></m:acc>`;
    }
    if (t === 'munder') {
      const s = sym(a);
      if (s === '⏟' || s === '︸') return `<m:groupChr><m:e>${om(base, v)}</m:e></m:groupChr>`;
      if (s === '‾' || s === '_' || s === '̲') return `<m:bar><m:barPr><m:pos m:val="bot"/></m:barPr><m:e>${om(base, v)}</m:e></m:bar>`;
      return `<m:limLow><m:e>${om(base, v)}</m:e><m:lim>${om(a, v)}</m:lim></m:limLow>`;
    }
    if (t === 'mover') return `<m:limUpp><m:e>${om(base, v)}</m:e><m:lim>${om(a, v)}</m:lim></m:limUpp>`;
    return `<m:limUpp><m:e><m:limLow><m:e>${om(base, v)}</m:e><m:lim>${om(a, v)}</m:lim></m:limLow></m:e><m:lim>${om(b, v)}</m:lim></m:limUpp>`;
  }
  function mtable(n, v) {
    const rows = ch(n).filter((r) => /^(mtr|mlabeledtr)$/.test(r.localName));
    const cols = Math.max(1, ...rows.map((r) => ch(r).filter((d) => d.localName === 'mtd').length));
    let al = (n.getAttribute('columnalign') || '').split(/\s+/).filter(Boolean);
    if (!al.length && n.classList && n.classList.contains('mmal')) al = Array.from({ length: cols }, (_, i) => i % 2 ? 'left' : 'right');
    let mcs = '';
    if (al.length) for (let i = 0; i < cols; i++) { const j = al[Math.min(i, al.length - 1)]; mcs += `<m:mc><m:mcPr><m:count m:val="1"/><m:mcJc m:val="${j === 'left' ? 'left' : j === 'right' ? 'right' : 'center'}"/></m:mcPr></m:mc>`; }
    else mcs = `<m:mc><m:mcPr><m:count m:val="${cols}"/><m:mcJc m:val="center"/></m:mcPr></m:mc>`;
    const body = rows.map((r) => { const ds = ch(r).filter((d) => d.localName === 'mtd'); while (ds.length < cols) ds.push(null);
      return '<m:mr>' + ds.map((d) => `<m:e>${d ? seq(ch(d), v) : ''}</m:e>`).join('') + '</m:mr>'; }).join('');
    return `<m:m><m:mPr><m:plcHide m:val="1"/><m:mcs>${mcs}</m:mcs></m:mPr>${body}</m:m>`;
  }
  const OPEN = '([{⟨⌊⌈|‖〈', isFence = (x) => x && x.localName === 'mo' && x.getAttribute('fence') === 'true';
  function seq(list, v) {
    list = list.filter((x) => x.nodeType === 1 || (x.nodeType === 3 && x.data.trim()));
    let out = '', last = 0;
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (!(/^(msub|msup|msubsup)$/.test(n.localName) && invis(ch(n)[0]))) last = out.length;
      // \left … \right: Klammerpaar mit Inhalt (auch um Matrizen, Fallunterscheidungen)
      if (isFence(n) && (OPEN.includes(mtxt(n)) || mtxt(n) === '') && !n.getAttribute('form')?.match(/postfix/)) {
        let d = 0, j = i + 1;
        for (; j < list.length; j++) { const m = list[j]; if (!isFence(m)) continue; const s = mtxt(m);
          if (m.getAttribute('form') === 'prefix' || (OPEN.includes(s) && s !== '|' && s !== '‖')) d++; else if (d === 0) break; else d--; }
        const inner = list.slice(i + 1, j), end = j < list.length ? mtxt(list[j]) : '';
        out += `<m:d><m:dPr><m:begChr m:val="${X(mtxt(n))}"/><m:endChr m:val="${X(end)}"/></m:dPr><m:e>${seq(inner, v)}</m:e></m:d>`;
        i = j; continue;
      }
      // Summe, Produkt, Integral … mit allem, was bis zum nächsten Vergleichszeichen folgt
      const nb = naryBase(n);
      if (nb) {
        let j = i + 1; while (j < list.length && !(list[j].localName === 'mo' && RELOP.test(mtxt(list[j])))) j++;
        const e = list.slice(i + 1, j), k = n.localName, c = ch(n);
        const sub = k === 'msub' || k === 'msubsup' || k === 'munder' || k === 'munderover' ? c[1] : null;
        const sup = k === 'msup' ? c[1] : k === 'msubsup' || k === 'munderover' ? c[2] : k === 'mover' ? c[1] : null;
        const chr = mtxt(nb), loc = /^m(under|over)/.test(k) || (k === 'mo' && !/[∫∬∭∮∯∰]/.test(chr)) ? 'undOvr' : 'subSup';
        out += `<m:nary><m:naryPr><m:chr m:val="${chr}"/><m:limLoc m:val="${loc}"/>${sub ? '' : '<m:subHide m:val="1"/>'}${sup ? '' : '<m:supHide m:val="1"/>'}</m:naryPr><m:sub>${om(sub, v)}</m:sub><m:sup>${om(sup, v)}</m:sup><m:e>${seq(e, v)}</m:e></m:nary>`;
        i = j - 1; continue;
      }
      // Funktion: sin x, lim_{…} f
      const nx = list[i + 1];
      if (nx && nx.localName === 'mo' && /^⁡$/.test(nx.textContent.trim()) && list[i + 2]) {
        out += `<m:func><m:fName>${om(n, v)}</m:fName><m:e>${om(list[i + 2], v)}</m:e></m:func>`; i += 2; continue;
      }
      if (n.localName === 'mo' && /^[⁡-⁤]$/.test(n.textContent.trim())) continue;
      // Chemie (mhchem) hängt Indizes an eine unsichtbare Basis (H₂O) – sie gehören an das Zeichen davor
      if (/^(msub|msup|msubsup)$/.test(n.localName) && invis(ch(n)[0]) && last < out.length) {
        const prev = out.slice(last), c = ch(n); out = out.slice(0, last);
        out += n.localName === 'msub' ? `<m:sSub><m:e>${prev}</m:e><m:sub>${om(c[1], v)}</m:sub></m:sSub>` : n.localName === 'msup' ? `<m:sSup><m:e>${prev}</m:e><m:sup>${om(c[1], v)}</m:sup></m:sSup>` : `<m:sSubSup><m:e>${prev}</m:e><m:sub>${om(c[1], v)}</m:sub><m:sup>${om(c[2], v)}</m:sup></m:sSubSup>`;
        continue;
      }
      last = out.length; out += om(n, v);
    }
    return out;
  }
  // unsichtbar: nur Platzhalter (mphantom/mpadded ohne sichtbaren Text)
  function invis(n) {
    if (!n || !/^(mphantom|mpadded|mrow|mspace)$/.test(n.localName)) return false;
    if (n.localName === 'mphantom') return true;
    return [...n.childNodes].every((k) => k.nodeType === 3 ? !k.data.trim() : invis(k));
  }
  function mathXml(host, block, jc = 'center') {
    const m = host.querySelector('math');
    if (!m) { const tex = host.dataset.tex || host.textContent || ''; return block ? `<m:oMathPara><m:oMath>${mr(tex, 'p')}</m:oMath></m:oMathPara>` : `<m:oMath>${mr(tex, 'p')}</m:oMath>`; }
    const body = om(m);
    return block ? `<m:oMathPara><m:oMathParaPr><m:jc m:val="${jc}"/></m:oMathParaPr><m:oMath>${body}</m:oMath></m:oMathPara>` : `<m:oMath>${body}</m:oMath>`;
  }

  // ---------- Bilder ----------
  const sniff = (b) => b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 ? 'gif' : '';
  const loadEl = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  async function rasterize(src, w, h) {
    const im = await loadEl(src); if (!im) return null;
    const nw = im.naturalWidth || w || 300, nh = im.naturalHeight || h || 150;
    const sc = /\.svg|image\/svg/i.test(src) || !im.naturalWidth ? Math.max(1, Math.min(4, (2 * (w || nw)) / nw)) : 1;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(nw * sc)); c.height = Math.max(1, Math.round(nh * sc));
    try { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const b = await new Promise((r) => c.toBlob(r, 'image/png')); if (!b) return null;
      return { bytes: new Uint8Array(await b.arrayBuffer()), ext: 'png', nw, nh }; } catch { return null; }
  }
  async function loadImg(src) {
    let bytes = null, url = null;
    try { const r = await fetch(src); if (r.ok) { const b = await r.blob(); bytes = new Uint8Array(await b.arrayBuffer()); url = URL.createObjectURL(b); } } catch {}
    try {
      if (bytes) { const ext = sniff(bytes); const im = await loadEl(url); if (ext && im) return { bytes, ext, nw: im.naturalWidth, nh: im.naturalHeight };
        const r = await rasterize(url); if (r) return r; }
      return await rasterize(src);
    } finally { if (url) URL.revokeObjectURL(url); }
  }

  // ---------- Hauptfunktion ----------
  async function editorToDocx(root, opt = {}) {
    const notes = new Set();
    const base = opt.sizePt || 11, font = opt.font || 'Arial', lang = opt.lang || 'de-DE';
    const pg = opt.page || { w: 210, h: 297, mt: 20, mr: 20, mb: 20, ml: 20 };
    const textTw = mmTw(pg.w - pg.ml - pg.mr), textPx = (pg.w - pg.ml - pg.mr) * 96 / 25.4;
    const anchors = opt.anchors || new Map(), tables = opt.tables || new Map();
    // Editor-Maße (Spaltenbreiten, Tabellenbreite im Verhältnis zur Textbreite)
    const rr = root.getBoundingClientRect(), z = rr.width / (root.offsetWidth || 1) || 1, cs = getComputedStyle(root);
    const edText = (root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) || 0;

    // Teile mit eigenen Beziehungen (Dokument, Fußnoten)
    const media = new Map(); let mediaN = 0;
    const mkPart = (first) => ({ rels: [], n: first, rel(type, target, ext) { const id = 'rId' + (++this.n); this.rels.push(`<Relationship Id="${id}" Type="${REL}/${type}" Target="${X(target)}"${ext ? ' TargetMode="External"' : ''}/>`); return id; }, img: new Map(), links: new Map() });
    const docP = mkPart(10), fnP = mkPart(10);
    let P = docP;   // aktueller Teil
    let bmId = 0, drawId = 0, relH = 1, fnN = 0; const fnXml = [];
    const bmNames = new Map(); const bmName = (slug) => { if (!bmNames.has(slug)) bmNames.set(slug, '_mm' + (bmNames.size + 1)); return bmNames.get(slug); };
    const imgData = new Map();
    for (const im of root.querySelectorAll('img')) { const src = im.currentSrc || im.getAttribute('src') || ''; if (src && !imgData.has(src)) imgData.set(src, null); }
    await Promise.all([...imgData.keys()].map(async (s) => { imgData.set(s, await loadImg(s).catch(() => null)); }));
    // Etappe 2 (Seite, 1.3.3.14): Logo und Seitenhintergründe (Farbfläche als Bild hinter dem Text – Word kennt nur eine
    // Seitenfarbe fürs ganze Dokument und druckt sie standardmäßig nicht)
    const PS = opt.pageSetup || null, bgPng = new Map(); let logoD = null;
    if (PS) {
      if (PS.logo && PS.logo.src) logoD = await loadImg(PS.logo.src).catch(() => null);
      const cols = new Set([PS.bg && PS.bg.doc, PS.bg && PS.bg.start, ...[...(PS.brk ? PS.brk.values() : [])].map((b) => b.bg)].filter(Boolean));
      for (const c of cols) { try { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillStyle = c; g.fillRect(0, 0, 8, 8);
        const b = await new Promise((r) => cv.toBlob(r, 'image/png')); if (b) bgPng.set(c, { bytes: new Uint8Array(await b.arrayBuffer()), ext: 'png', nw: 8, nh: 8 }); } catch {} }
    }

    const lists = []; // numbering: [{lv:[{fmt,start}]}]
    let tocUsed = false, tocPre = false, lastH = 1, imgMax = Infinity, availTw = 0;   // availTw: Breite der Spalte im zweispaltigen Abschnitt (0 = Textbreite)   // imgMax: in Tabellenzellen höchstens Zellbreite

    // ---- Läufe ----
    function rPr(rp) {
      if (!rp) return '';
      let s = '';
      if (rp.style) s += `<w:rStyle w:val="${rp.style}"/>`;
      if (rp.font) s += `<w:rFonts w:ascii="${X(rp.font)}" w:hAnsi="${X(rp.font)}" w:cs="${X(rp.font)}"/>`;
      if (rp.b) s += '<w:b/><w:bCs/>'; else if (rp.b === false) s += '<w:b w:val="0"/><w:bCs w:val="0"/>';
      if (rp.i) s += '<w:i/><w:iCs/>';
      if (rp.strike) s += '<w:strike/>';
      if (rp.color) s += `<w:color w:val="${rp.color}"/>`;
      if (rp.sz) s += `<w:sz w:val="${rp.sz}"/><w:szCs w:val="${rp.sz}"/>`;
      if (rp.hl) s += `<w:highlight w:val="${rp.hl}"/>`;
      if (rp.u) s += '<w:u w:val="single"/>';
      if (rp.shd) s += `<w:shd w:val="clear" w:color="auto" w:fill="${rp.shd}"/>`;
      if (rp.va) s += `<w:vertAlign w:val="${rp.va}"/>`;
      return s ? '<w:rPr>' + s + '</w:rPr>' : '';
    }
    const tRun = (s, rp) => {
      let o = ''; const parts = s.split(/(\t|\n)/);
      for (const p of parts) { if (p === '\t') o += '<w:tab/>'; else if (p === '\n') o += '<w:br/>'; else if (p) o += `<w:t xml:space="preserve">${X(p)}</w:t>`; }
      return o ? `<w:r>${rPr(rp)}${o}</w:r>` : '';
    };
    // Absatz-Sammler: Text mit zusammengefassten Leerzeichen wie im Browser
    function para() { return { items: [], sp: true }; }
    function addText(pp, s, rp, pre) {
      s = s.replace(CLEAN, ''); if (!pre) { s = s.replace(/[ \t\r\n]+/g, ' '); if (pp.sp) s = s.replace(/^ /, ''); }
      if (!s) return; pp.sp = !pre && s.endsWith(' '); pp.items.push({ t: s, rp });
    }
    function trimEnd(items) { for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.t != null) { it.t = it.t.replace(/ +$/, ''); if (it.t) return; } else if (it.link) { trimEnd(it.items); return; } else if (!it.bm) return; } }
    function ser(items) {
      return items.map((it) => it.t != null ? tRun(it.t, it.rp) : it.link ? `<w:hyperlink ${it.link.anchor ? `w:anchor="${X(it.link.anchor)}"` : `r:id="${it.link.rid}"`} w:history="1">${ser(it.items)}</w:hyperlink>` : it.x).join('');
    }

    function inline(node, rp, pp) {
      if (node.nodeType === 3) { addText(pp, node.data, rp, rp && rp.pre); return; }
      if (node.nodeType !== 1) return;
      const el = node, tg = el.localName;
      if (skipEl(el)) return;
      if (tg === 'br') {   // letzter <br> eines Blocks ist nur der Platzhalter des Browsers (leere Zelle/Zeile) – in Word sonst eine zweite Zeile (Jo, 1.3.5.54)
        let nx = el.nextSibling; while (nx && nx.nodeType === 3 && !nx.data.trim()) nx = nx.nextSibling;
        if (!nx) { let up = el.parentElement; while (up && !BLOCK.test(up.localName) && !/^(td|th|li)$/.test(up.localName) && !up.nextSibling) up = up.parentElement; if (up && (BLOCK.test(up.localName) || /^(td|th|li)$/.test(up.localName))) return; }
        pp.items.push({ x: `<w:r>${rPr(rp)}<w:br/></w:r>` }); pp.sp = true; return; }
      if (tg === 'img') { const x = imgXml(el); if (x) { pp.items.push({ x }); if (!/wp:anchor/.test(x)) pp.sp = false; const b = tfXml(el); if (b) pp.items.push({ x: b }); } return; }   // umflossenes Bild: Leerzeichen danach entfällt wie im Browser
      if (el.classList.contains('mathi')) { pp.items.push({ x: mathXml(el, false) }); pp.sp = false; return; }
      if (el.classList.contains('mathb')) { pp.items.push({ x: mathXml(el, false) }); pp.sp = false; return; }
      if (tg === 'sup' && el.dataset.fn != null) { footRef(el.dataset.fn, pp); return; }
      if (tg === 'input' && el.type === 'checkbox') { pp.items.push({ t: el.checked ? '☒ ' : '☐ ', rp }); return; }
      if (tg === 'svg' || tg === 'button' || tg === 'math') return;
      const r = Object.assign({}, rp);
      switch (tg) {
        case 'strong': case 'b': r.b = true; break;
        case 'em': case 'i': case 'cite': case 'dfn': case 'var': r.i = true; break;
        case 'del': case 's': case 'strike': r.strike = true; break;
        case 'u': case 'ins': r.u = true; break;
        case 'sup': r.va = 'superscript'; break;
        case 'sub': r.va = 'subscript'; break;
        case 'mark': r.hl = 'yellow'; break;
        case 'code': case 'kbd': case 'samp': case 'tt': r.font = 'Consolas'; r.shd = r.shd || 'EFF1F3'; r.sz = Math.round((r.sz || base * 2) * 0.92); break;
        case 'small': r.sz = Math.round((r.sz || base * 2) * 0.85); break;
        case 'big': r.sz = Math.round((r.sz || base * 2) * 1.2); break;
        case 'font': if (el.getAttribute('color')) r.color = color(el.getAttribute('color')) || r.color; if (el.getAttribute('face')) r.font = family(el.getAttribute('face')) || r.font; break;
      }
      cssRun(el, r);
      if (tg === 'a') {
        const href = el.getAttribute('href') || '';
        let link = null;
        if (/^#./.test(href)) link = { anchor: bmName(decodeURIComponent(href.slice(1))) };
        else if (/^(https?:|mailto:|ftp:)/i.test(href)) { if (!P.links.has(href)) P.links.set(href, P.rel('hyperlink', href, true)); link = { rid: P.links.get(href) }; }
        if (link) { r.style = 'Hyperlink'; const sub = { items: [], sp: pp.sp }; kidsInline(el, r, sub); pp.sp = sub.sp;
          if (sub.items.length) pp.items.push({ link, items: sub.items }); else { const x = []; addText({ items: x, sp: false }, href, r); pp.items.push({ link, items: x }); }
          return; }
      }
      // Sprungziel (Anker) im Text
      const an = anchors.get(el); if (an) pp.items.push({ bm: 1, x: bmXml(an) });
      kidsInline(el, r, pp);
    }
    const kidsInline = (el, rp, pp) => { for (const c of el.childNodes) inline(c, rp, pp); };
    function cssRun(el, r) {
      const st = styleMap(el);
      if (st.color) { const c = color(st.color); if (c) r.color = c; }
      const bg = st.background || st['background-color']; if (bg) { const c = color(bg); if (c) r.shd = c; }
      if (st['font-family']) { const f = family(st['font-family']); if (f) r.font = f; }
      if (st['font-size']) { const p = lenPt(st['font-size'], (r.sz || base * 2) / 2); if (p) r.sz = Math.max(2, Math.round(p * 2)); }
      if (st['font-weight']) r.b = /bold|[6-9]00/.test(st['font-weight']) ? true : /normal|[1-4]00/.test(st['font-weight']) ? false : r.b;
      if (st['font-style']) r.i = /italic|oblique/.test(st['font-style']);
      if (st['text-decoration'] || st['text-decoration-line']) { const d = st['text-decoration'] || st['text-decoration-line']; if (/underline/.test(d)) r.u = true; if (/line-through/.test(d)) r.strike = true; }
    }
    const bmDone = new Set();
    const bmXml = (slug) => { if (bmDone.has(slug)) return ''; bmDone.add(slug); const id = ++bmId; return `<w:bookmarkStart w:id="${id}" w:name="${bmName(slug)}"/><w:bookmarkEnd w:id="${id}"/>`; };

    // Fußnoten
    const fnMap = new Map();
    function footRef(n, pp) {
      const def = root.querySelector(`[data-fndef="${CSS.escape(String(n))}"]`);
      if (!def) { pp.items.push({ t: '[' + n + ']', rp: { va: 'superscript' } }); return; }
      const id = ++fnN; fnMap.set(n, id);
      const keep = P; P = fnP;
      const out = []; blocks(def, { ind: 0, fn: true, style: 'FootnoteText' }, out, { fnFirst: id });
      if (!out.length) out.push(`<w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r></w:p>`);
      P = keep;
      fnXml.push(`<w:footnote w:id="${id}">${out.join('')}</w:footnote>`);
      pp.items.push({ x: `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${id}"/></w:r>` }); pp.sp = false;
    }

    // Bildrahmen (1.3.5.52): data-bd „1pt solid #000000“ → Linie um das Bild (1 pt = 12700 EMU)
    // Platz für den Rahmen außerhalb des Bildes – sonst schneidet Word die obere Linie an der Zeile ab (Jo, 1.3.5.53)
    function bdExt(el) { const m = String((el && el.dataset && el.dataset.bd) || '').match(/^([\d.]+)(pt|px)/i), e = m ? Math.ceil((m[2].toLowerCase() === 'px' ? +m[1] * 0.75 : +m[1]) * 12700) : 0;
      return `<wp:effectExtent l="${e}" t="${e}" r="${e}" b="${e}"/>`; }
    function bdLn(el) { const m = String((el && el.dataset && el.dataset.bd) || '').match(/^([\d.]+)(pt|px)\s+(solid|dashed|dotted)\s+#([0-9a-f]{6})/i); if (!m) return '';
      const pt = m[2].toLowerCase() === 'px' ? +m[1] * 0.75 : +m[1], d = { dashed: 'dash', dotted: 'sysDot' }[m[3].toLowerCase()];
      if (!(pt > 0)) return '';   // 0 pt: no border, only its colour kept in MiniMark
      return `<a:ln w="${Math.round(pt * 12700)}"><a:solidFill><a:srgbClr val="${m[4].toUpperCase()}"/></a:solidFill>${d ? `<a:prstDash val="${d}"/>` : ''}</a:ln>`; }
    // Bild als Zeichnung (im Text oder umflossen links/rechts)
    function imgXml(el) {
      const src = el.currentSrc || el.getAttribute('src') || '', d = imgData.get(src);
      if (!d) { if (src) notes.add('img');   // Bild ohne Adresse (z. B. gefährliche Adresse entfernt, 1.3.5.43): nur Beschreibung, keine Warnung
      return `<w:r><w:t xml:space="preserve">[${X(el.getAttribute('alt') || src.slice(0, 60))}]</w:t></w:r>`; }
      let key = src.length > 200 ? src.slice(0, 100) + src.length + src.slice(-100) : src;
      if (!media.has(key)) media.set(key, { name: 'image' + (++mediaN) + '.' + (d.ext === 'jpeg' ? 'jpg' : d.ext), d });
      const md = media.get(key);
      if (!P.img.has(key)) P.img.set(key, P.rel('image', 'media/' + md.name));
      const rid = P.img.get(key);
      // Größe wie im Editor: Breite aus dem Dokument (px oder %), sonst Originalgröße; nie breiter als der Text
      const st = styleMap(el); let w = null, h = null;
      const sw = st.width || (el.getAttribute('width') ? el.getAttribute('width') + (/%$/.test(el.getAttribute('width')) ? '' : 'px') : '');
      if (/%$/.test(sw)) w = parseFloat(sw) / 100 * textPx; else if (sw) w = parseFloat(sw);
      if (st.height && /px$/.test(st.height)) h = parseFloat(st.height);
      const nw = d.nw || 300, nh = d.nh || 150;
      if (!w) w = h ? h * nw / nh : nw; if (!h) h = w * nh / nw;
      const maxW = Math.min(textPx, imgMax); if (w > maxW) { h = h * maxW / w; w = maxW; }
      const cx = Math.round(w * EMU_PX), cy = Math.round(h * EMU_PX), id = ++drawId, alt = X(el.getAttribute('alt') || '');
      const graphic = `<a:graphic xmlns:a="${A_NS}"><a:graphicData uri="${PIC_NS}"><pic:pic xmlns:pic="${PIC_NS}"><pic:nvPicPr><pic:cNvPr id="${id}" name="${md.name}" descr="${alt}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${bdLn(el)}</pic:spPr></pic:pic></a:graphicData></a:graphic>`;
      const al = (el.getAttribute('align') || st.float || '').toLowerCase();
      imgFrame = { cx, cy, al };
      // frei verschoben (1.3.3.4): x ab linkem Textrand, y ab der Zeile; umflossen auf der größeren Seite bzw. oben und unten
      const fp = String(el.getAttribute('data-pos') || '').match(/^\s*(-?[\d.]+)mm[\s,]+(-?[\d.]+)mm\s*$/);
      if (fp) {
        const ox = Math.round(Math.max(0, +fp[1]) * 36000), oy = Math.round(Math.max(0, +fp[2]) * 36000), wrap = al === 'left' || al === 'right';
        Object.assign(imgFrame, { fp: true, ox, oy, wrap });
        return `<w:r><w:drawing><wp:anchor distT="0" distB="57150" distL="114300" distR="114300" simplePos="0" relativeHeight="${++relH}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${ox}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${wrap ? 'line' : 'paragraph'}"><wp:posOffset>${wrap ? oy : 0}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/>${bdExt(el)}${wrap ? '<wp:wrapSquare wrapText="largest"/>' : '<wp:wrapTopAndBottom/>'}<wp:docPr id="${id}" name="Bild ${id}" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${A_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr>${graphic}</wp:anchor></w:drawing></w:r>`;
      }
      if (al === 'left' || al === 'right') {
        return `<w:r><w:drawing><wp:anchor distT="0" distB="57150" distL="${al === 'right' ? 114300 : 0}" distR="${al === 'left' ? 114300 : 0}" simplePos="0" relativeHeight="${++relH}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:align>${al}</wp:align></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/>${bdExt(el)}<wp:wrapSquare wrapText="bothSides"/><wp:docPr id="${id}" name="Bild ${id}" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${A_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr>${graphic}</wp:anchor></w:drawing></w:r>`;
      }
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>${bdExt(el)}<wp:docPr id="${id}" name="Bild ${id}" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${A_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr>${graphic}</wp:inline></w:drawing></w:r>`;
    }

    // Text boxes on an image (MiniMark 23, Jo, test 1.3.5.122): Word text boxes over the image, at the place and size measured in the
    // editor (opt.tf: image → {dx, dy, boxes:[{el, x, y, w, h}]}, all in fractions of the image), with background and border
    let imgFrame = null;
    function tfXml(img) {
      const E = opt.tf && opt.tf.get(img), f = imgFrame; if (!E || !f || !E.boxes.length) return '';
      const textEmu = Math.round(textPx * EMU_PX); let o = '';
      for (const B of E.boxes) {
        const bx = Math.round(B.x * f.cx), by = Math.round(B.y * f.cy), cx = Math.max(1, Math.round(B.w * f.cx)), cy = Math.max(1, Math.round(B.h * f.cy));
        let hOff, vRel = 'paragraph', vOff;
        if (f.fp) { hOff = f.ox + bx; vRel = f.wrap ? 'line' : 'paragraph'; vOff = (f.wrap ? f.oy : 0) + by; }
        else if (f.al === 'left' || f.al === 'right') { hOff = (f.al === 'left' ? 0 : textEmu - f.cx) + bx; vOff = by; }
        else { hOff = Math.round(E.dx * f.cx) + bx; vOff = Math.round(E.dy * f.cy) + by; }
        if (B.sh) { o += shXml(B.sh, hOff, vRel, vOff, cx, cy); continue; }   // shape (MiniMark 25)
        const st = styleMap(B.el), bg = color(st.background || st['background-color'] || ''), bd = String(st.border || '').match(/([\d.]+)(px|pt)\s+(solid|dashed|dotted)\s+(#[0-9a-f]{3,6}|rgb\([^)]*\)|\w+)/i);   // frame in pt (since 1.3.5.160) or px
        const bgA = colorA(st.background || st['background-color'] || '');
        const fill = bg && bgA ? `<a:solidFill><a:srgbClr val="${bgA.c}">${bgA.a < 1 ? `<a:alpha val="${Math.round(bgA.a * 100000)}"/>` : ''}</a:srgbClr></a:solidFill>` : '<a:noFill/>';
        const ln = bd ? `<a:ln w="${Math.round(+bd[1] * (bd[2].toLowerCase() === 'pt' ? 12700 : 9525))}"><a:solidFill><a:srgbClr val="${color(bd[4]) || '000000'}"/></a:solidFill>${{ dashed: '<a:prstDash val="dash"/>', dotted: '<a:prstDash val="sysDot"/>' }[bd[3].toLowerCase()] || ''}</a:ln>` : '<a:ln><a:noFill/></a:ln>';
        const pc = blockCtx(B.el, { ind: 0, rp: {} }); delete pc.shd; pc.cell = true; pc.jc = pc.jc || null;
        // lines as close as in the editor (text box: line height 1.25, or its own) – Word's "single" is about 1.15 (Airwork import)
        { const lh = parseFloat(st['line-height']) || 1.25; pc.line = Math.round(lh / 1.15 * 240); }
        const inner = []; blocks(B.el, pc, inner); if (!inner.length) inner.push('<w:p/>');
        const id = ++drawId;
        o += `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${++relH + 1000}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${hOff}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${vRel}"><wp:posOffset>${vOff}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Textfeld ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fill}${ln}</wps:spPr><wps:txbx><w:txbxContent>${inner.join('')}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="38100" tIns="9525" rIns="38100" bIns="9525" anchor="t" anchorCtr="0"><a:spAutoFit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback/></mc:AlternateContent></w:r>`;
      }
      return o;
    }

    // Shapes on an image (MiniMark 25, 1.3.5.134): Word shapes (preset geometry) over the image; lines from corner to corner of the box,
    // mirrored with flipH/flipV like in MiniMark; arrow heads as line ends. A see-through fill (#rrggbbaa) becomes an alpha value.
    function shXml(S, hOff, vRel, vOff, cx, cy) {
      const PR = { rect: 'rect', round: 'roundRect', ellipse: 'ellipse', tri: 'triangle', line: 'straightConnector1', arrow: 'straightConnector1', arrow2: 'straightConnector1' };
      const line = /^(line|arrow2?)$/.test(S.form), id = ++drawId, path = S.form === 'path' && S.path;
      const fc = String(S.bg || '').match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/i);
      const lc = color(S.lc || '#000000') || '000000';
      const ends = (S.form === 'arrow2' || path && S.hs ? '<a:headEnd type="triangle" w="med" len="med"/>' : '') + (/^arrow/.test(S.form) || path && S.he ? '<a:tailEnd type="triangle" w="med" len="med"/>' : '');
      // curve: its outline as Word's own path (same commands, same box)
      const geo = path ? (() => { const T = String(S.path).trim().split(/[\s,]+/), W = Math.round(+T[0] || 1), H = Math.round(+T[1] || 1); let o = '', i = 2, cl = false;
        const pt = () => `<a:pt x="${Math.round(+T[i++])}" y="${Math.round(+T[i++])}"/>`;
        while (i < T.length) { const c = T[i++]; if (c === 'M') o += `<a:moveTo>${pt()}</a:moveTo>`; else if (c === 'L') o += `<a:lnTo>${pt()}</a:lnTo>`; else if (c === 'C') o += `<a:cubicBezTo>${pt()}${pt()}${pt()}</a:cubicBezTo>`; else if (c === 'Q') o += `<a:quadBezTo>${pt()}${pt()}</a:quadBezTo>`; else if (c === 'Z') { o += '<a:close/>'; cl = true; } else break; }
        return { xml: `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${W}" h="${H}">${o}</a:path></a:pathLst></a:custGeom>`, closed: cl }; })() : null;
      const fill = !line && fc && (!geo || geo.closed) ? `<a:solidFill><a:srgbClr val="${fc[1].toUpperCase()}">${fc[2] ? `<a:alpha val="${Math.round(parseInt(fc[2], 16) / 255 * 100000)}"/>` : ''}</a:srgbClr></a:solidFill>` : '<a:noFill/>';
      const ln = S.lw > 0 || line ? `<a:ln w="${Math.round(Math.max(S.lw || 1, 0.5) * 9525)}"><a:solidFill><a:srgbClr val="${lc}"/></a:solidFill>${S.dash ? `<a:prstDash val="${S.st === 'dotted' ? 'sysDot' : 'dash'}"/>` : ''}${ends}</a:ln>` : '<a:ln><a:noFill/></a:ln>';
      const fl = (S.fh ? ' flipH="1"' : '') + (S.fv ? ' flipV="1"' : '');
      return `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${++relH + 1000}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${hOff}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${vRel}"><wp:posOffset>${vOff}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="${line ? 'Gerade Verbindung' : 'Form'} ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp>${line ? '<wps:cNvCnPr/>' : '<wps:cNvSpPr/>'}<wps:spPr><a:xfrm${fl}><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>${geo ? geo.xml : `<a:prstGeom prst="${PR[S.form] || 'rect'}"><a:avLst/></a:prstGeom>`}${fill}${ln}</wps:spPr><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback/></mc:AlternateContent></w:r>`;
    }

    // ---- Absätze ----
    function pPr(pc, extra = {}) {
      let s = '';
      const style = extra.style || pc.style; if (style) s += `<w:pStyle w:val="${style}"/>`;
      if (extra.keepNext) s += '<w:keepNext/>';
      if (extra.num) s += `<w:numPr><w:ilvl w:val="${extra.num.lvl}"/><w:numId w:val="${extra.num.id}"/></w:numPr>`;
      const bd = extra.bdr || pc.bdr;
      if (bd) s += `<w:pBdr>${bd}</w:pBdr>`;
      const shd = extra.shd || pc.shd; if (shd) s += `<w:shd w:val="clear" w:color="auto" w:fill="${shd}"/>`;
      const spc = extra.spacing || (pc.cell ? 'w:before="0" w:after="0"' + (pc.line ? ` w:line="${pc.line}" w:lineRule="auto"` : '') : ''); if (spc) s += `<w:spacing ${spc}/>`;
      const ind = extra.ind != null ? extra.ind : pc.ind;
      if (extra.hang != null) s += `<w:ind w:left="${ind}" w:hanging="${extra.hang}"/>`;
      else if (ind || pc.indR) s += `<w:ind w:left="${ind || 0}"${pc.indR ? ` w:right="${pc.indR}"` : ''}/>`;
      if (extra.ctx) s += '<w:contextualSpacing/>';
      const jc = extra.jc || pc.jc; if (jc) s += `<w:jc w:val="${jc}"/>`;
      if (extra.outline != null) s += `<w:outlineLvl w:val="${extra.outline}"/>`;
      return s ? '<w:pPr>' + s + '</w:pPr>' : '';
    }
    function emitPara(out, pc, pp, extra = {}, pre = '') {
      trimEnd(pp.items);
      const body = ser(pp.items);
      if (!body && !pre && extra.skipEmpty) return;
      out.push(`<w:p>${pPr(pc, extra)}${pre}${body}</w:p>`);
    }
    // Fußnote: erster Absatz beginnt mit der Fußnotenzahl
    const fnHead = (st) => { if (!st || !st.fnFirst) return ''; st.fnFirst = 0; return '<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>'; };

    const BLOCK = /^(p|h[1-6]|ul|ol|blockquote|pre|table|hr|div|figure|figcaption|dl|dt|dd|details|summary|section|article|header|footer|center|aside|nav|main|address)$/;
    const isBlock = (n) => n.nodeType === 1 && (BLOCK.test(n.localName) || n.classList.contains('mathb') || n.classList.contains('htmlb'));
    function skipEl(el) {
      if (el.nodeType !== 1) return false;
      if (el.classList.contains('fmbox') || el.classList.contains('tocupd') || el.id === 'extHint' || el.hasAttribute('data-fndef') || el.hasAttribute('data-ui')) return true;
      if (opt.tf && el.dataset && el.dataset.tf != null && el.classList.contains('xd')) return true;   // text box: drawn over its image (tfXml)
      if (el.localName === 'button' || el.localName === 'style' || el.localName === 'script' || el.localName === 'template') return true;
      return false;
    }

    // Absatzangaben aus align/style eines Blocks
    // dunkler Hintergrund (wie xDark im Editor: Helligkeit < 40 %) – dort ist die Schrift ohne eigene Farbe hell
    function dark(hex) { const m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i); if (!m) return false;
      return (0.2126 * parseInt(m[1], 16) + 0.7152 * parseInt(m[2], 16) + 0.0722 * parseInt(m[3], 16)) / 255 < 0.4; }
    function blockCtx(el, pc) {
      const n = Object.assign({}, pc), st = styleMap(el), al = (el.getAttribute('align') || st['text-align'] || '').toLowerCase();
      if (JC[al]) n.jc = JC[al];
      const ml = st['margin-left'] || st['margin-inline-start'] || st['padding-left']; if (ml) { const p = lenPt(ml, base); if (p) n.ind = (n.ind || 0) + Math.round(p * 20); }
      const bg = st.background || st['background-color']; if (bg) { const c = color(bg); if (c) n.shd = c; }
      const r = Object.assign({}, pc.rp || {}); cssRun({ getAttribute: (k) => k === 'style' ? ['color', 'font-family', 'font-size', 'font-weight', 'font-style'].filter((k2) => st[k2]).map((k2) => k2 + ':' + st[k2]).join(';') : null }, r);
      if (bg && n.shd && dark(n.shd) && !r.color && !(st.color)) r.color = 'F5F5F5';   // Abschnitt mit dunklem Hintergrund (1.3.5.55)
      n.rp = r;
      return n;
    }

    function blocks(container, pc, out, st = {}) {
      let pp = null;
      const flush = () => { if (pp) { if (pp.items.length) emitPara(out, pc, pp, {}, fnHead(st)); pp = null; } };
      for (const n of container.childNodes) {
        if (n.nodeType === 3) { if (!n.data.replace(CLEAN, '').trim() && !pp) continue; pp = pp || para(); addText(pp, n.data, pc.rp); continue; }
        if (n.nodeType !== 1 || skipEl(n)) continue;
        if (!isBlock(n)) { pp = pp || para(); inline(n, pc.rp, pp); continue; }
        flush(); block(n, pc, out, st);
      }
      flush();
    }

    function block(el, pc, out, st) {
      const tg = el.localName;
      if (el.classList.contains('mathb')) {   // Ausrichtung des Abschnitts bzw. freie Lage (1.3.4.43): links mit Einzug
        const fp = String(el.getAttribute('data-pos') || '').match(/^\s*(-?[\d.]+)mm/), jc = fp ? 'left' : pc.jc === 'right' ? 'right' : pc.jc === 'left' ? 'left' : 'center';
        const ex = fp ? { jc, ind: Math.round(Math.max(0, +fp[1]) * 56.7) + (pc.ind || 0) } : { jc };
        out.push(`<w:p>${pPr(pc, ex)}${fnHead(st)}${mathXml(el, true, jc)}</w:p>`); return; }
      if (el.hasAttribute('data-toc')) { if (el.dataset.toc === '1') toc(el, out); else blocks(el, pc, out, st); return; }
      if (el.classList.contains('htmlb')) {
        if (el.classList.contains('xbrk')) { out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'); return; }
        if (el.dataset.lk === 'colbrk') { out.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="column"/></w:r></w:p>'); return; }   // „Ab hier rechte Spalte“
        if (el.dataset.lk === 'clear') { out.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="textWrapping" w:clear="all"/></w:r></w:p>'); return; }   // <br clear=all>: Umfluss beenden
        const gap = (el.dataset.raw || '').match(/padding-top:\s*([\d.]+)em/); if (el.dataset.lk === 'gap' && gap) { out.push(`<w:p>${pPr(pc, { spacing: `w:before="0" w:after="0" w:line="${Math.round(+gap[1] * base * 20)}" w:lineRule="exact"` })}</w:p>`); return; }
        blocks(el, pc, out, st); return;
      }
      if (/^h[1-6]$/.test(tg)) {
        const lv = +tg[1]; lastH = lv; const n = blockCtx(el, pc), pp = para(); kidsInline(el, n.rp, pp);
        const an = anchors.get(el);
        emitPara(out, n, pp, { style: 'Heading' + lv }, (an ? bmXml(an) : '') + fnHead(st)); return;
      }
      if (tg === 'p' || tg === 'dt' || tg === 'summary' || tg === 'figcaption') {
        const n = blockCtx(el, pc), pp = para(), r = Object.assign({}, n.rp || {}); if (tg === 'dt' || tg === 'summary') r.b = true; if (tg === 'figcaption') r.i = true;
        kidsInline(el, r, pp);
        // Absatz nur mit einem Bild ohne Umfluss: Bild steht allein, Ausrichtung des Absatzes gilt
        emitPara(out, n, pp, {}, fnHead(st)); return;
      }
      if (tg === 'ul' || tg === 'ol') { list(el, pc, out, 0, null, st); return; }
      if (tg === 'blockquote') {
        const al = el.dataset.alert, ac = { note: '0969DA', tip: '1A7F37', important: '8250DF', warning: '9A6700', caution: 'CF222E' }[al];
        const n = Object.assign({}, pc, { ind: (pc.ind || 0) + 240, bdr: `<w:left w:val="single" w:sz="${al ? 24 : 18}" w:space="8" w:color="${ac || 'D0D7DE'}"/>`, rp: Object.assign({}, pc.rp, al ? {} : { color: '59636E' }) });
        if (al) { const lb = (opt.labels && opt.labels[al]) || al; out.push(`<w:p>${pPr(n, { keepNext: true, spacing: 'w:after="40"' })}<w:r><w:rPr><w:b/><w:color w:val="${ac}"/></w:rPr><w:t>${X(lb)}</w:t></w:r></w:p>`); }
        blocks(el, n, out, st); return;
      }
      if (tg === 'pre' && (el.dataset.fm != null || el.dataset.refdefs != null)) return;   // Kopfbereich, Link-Verweise: unsichtbar
      if (tg === 'div' && el.classList.contains('mmdv') && el.classList.contains('mmderr')) return;   // a faulty diagram's error note: the code stays
      // Mermaid diagram drawn (MiniMark 30): the picture after it goes into the document, its code does not (1.4.4.13)
      if (tg === 'pre' && /^mermaid$/i.test(el.dataset.lang || '') && el.nextElementSibling && el.nextElementSibling.classList.contains('mmdv') && el.nextElementSibling.querySelector('img')) return;
      if (tg === 'pre' && el.dataset.html != null) {   // roher HTML-Block: Kommentare unsichtbar, sonst wie ein Browser ihn zeigt
        const src = el.textContent.replace(/<!--[\s\S]*?-->/g, '').trim(); if (!src) return;
        const tmp = new DOMParser().parseFromString('<div>' + src + '</div>', 'text/html').body.firstChild;
        if (typeof unsafeUrlsStrip === 'function') unsafeUrlsStrip(tmp);   // gefährliche Adressen (javascript:, data: ohne Bild) weg (1.3.5.43)
        blocks(tmp, pc, out, st); return;
      }
      if (tg === 'pre') {
        const lines = el.textContent.replace(CLEAN, '').replace(/\n$/, '').split('\n');
        lines.forEach((ln, i) => {
          const sp = `w:before="${i ? 0 : 120}" w:after="${i === lines.length - 1 ? 160 : 0}"`;
          out.push(`<w:p>${pPr(pc, { style: 'MMCode', spacing: sp })}${i ? '' : fnHead(st)}${tRun(ln, null)}</w:p>`);
        });
        return;
      }
      if (tg === 'table') { table(el, pc, out); return; }
      if (tg === 'hr') { out.push(`<w:p>${pPr(pc, { bdr: '<w:bottom w:val="single" w:sz="8" w:space="1" w:color="AFB8C1"/>', spacing: 'w:before="120" w:after="240"' })}</w:p>`); return; }
      if (tg === 'dd') { blocks(el, Object.assign({}, pc, { ind: (pc.ind || 0) + 567 }), out, st); return; }
      // Abschnitt (div mit Ausrichtung, Einzug, Hintergrund, Schrift …) und alles andere: Inhalt mit diesen Angaben
      blocks(el, blockCtx(el, pc), out, st);
    }

    // ---- Listen ----
    function listShape(el, lv, shape) {
      if (lv > 8) return; if (!shape[lv]) shape[lv] = { fmt: el.localName === 'ol' ? 'decimal' : 'bullet', start: +(el.getAttribute('start') || 1) || 1 };
      for (const li of el.children) for (const c of li.children) if (c.localName === 'ul' || c.localName === 'ol') listShape(c, lv + 1, shape);
    }
    function list(el, pc, out, lv, num, st) {
      const tasks = el.classList.contains('tasks');
      if (!num && !tasks) { const shape = []; listShape(el, lv, shape); lists.push(shape); num = { id: lists.length }; }
      if (num && el.localName === 'ol' && lv > 0 && !tasks) { /* gleiche Liste, Ebene startet selbst neu */ }
      const ind = (pc.ind || 0) + 360 * (lv + 1);
      for (const li of el.children) {
        if (li.localName !== 'li') continue;
        let pp = para(), first = true, pre = '';
        const r = Object.assign({}, pc.rp || {});
        if (tasks) {
          const on = li.dataset.checked === 'true';
          pre = li.hasAttribute('data-nobox') ? '<w:r><w:t xml:space="preserve">•\t</w:t></w:r>' : `<w:sdt><w:sdtPr><w14:checkbox><w14:checked w14:val="${on ? 1 : 0}"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:rPr><w:rFonts w:ascii="MS Gothic" w:eastAsia="MS Gothic" w:hAnsi="MS Gothic" w:hint="eastAsia"/></w:rPr><w:t>${on ? '☒' : '☐'}</w:t></w:r></w:sdtContent></w:sdt><w:r><w:tab/></w:r>`;
        }
        const ex = () => tasks ? { ind, hang: 360, spacing: 'w:after="40"', ctx: true } : { num: { id: num.id, lvl: Math.min(lv, 8) }, ind, hang: 360, spacing: 'w:after="40"', ctx: true };
        const flush = () => { if (first) { emitPara(out, pc, pp, ex(), pre + fnHead(st)); first = false; } else if (pp.items.length) emitPara(out, Object.assign({}, pc, { ind }), pp, { spacing: 'w:after="40"', ctx: true }); pp = para(); };
        for (const c of li.childNodes) {
          if (c.nodeType === 1 && skipEl(c)) continue;
          if (c.nodeType === 1 && (c.localName === 'ul' || c.localName === 'ol')) { if (first || pp.items.length) flush(); list(c, pc, out, lv + 1, c.classList.contains('tasks') ? null : num, st); continue; }
          if (c.nodeType === 1 && c.localName === 'p') { if (pp.items.length) flush(); kidsInline(c, r, pp); flush(); continue; }
          if (c.nodeType === 1 && isBlock(c)) { if (first || pp.items.length) flush(); block(c, Object.assign({}, pc, { ind }), out, st); continue; }
          if (c.nodeType === 3) addText(pp, c.data, r); else inline(c, r, pp);
        }
        if (first || pp.items.length) flush();
      }
    }

    // ---- Tabellen ----
    function table(t, pc, out) {
      const d = t.dataset, nb = d.noborder || '', dash = d.line === 'dash', dot = d.line === 'dot', blk = d.line === 'black' || dash || dot;
      const lc = /^#[0-9a-f]{6}$/i.test(d.lc || '') ? d.lc.slice(1).toUpperCase() : '';   // line colour (1.3.5.122)
      const bc = lc || (blk ? '1F2328' : 'C9CED6'), bv = dash ? 'dashed' : dot ? 'dotted' : 'single', sz = (() => { const m = /^([\d.]+)(pt|px)?$/.exec(d.lw || ''); return m ? Math.max(2, Math.min(96, Math.round((m[2] === 'px' ? +m[1] * 0.75 : +m[1]) * 8))) : 4; })(), B = (k) => `<w:${k} w:val="${bv}" w:sz="${sz}" w:space="0" w:color="${bc}"/>`, N = (k) => `<w:${k} w:val="nil"/>`;
      const tn = (t.style.getPropertyValue('--tn') || '').replace(/"/g, '').trim(), num = d.num || '';
      const rows = [];
      for (const sec of [t.tHead, ...t.tBodies]) if (sec) for (const r of sec.rows) { if (sec === t.tHead && nb && sec.dataset.empty != null) continue; rows.push({ r, head: sec === t.tHead }); }
      if (!rows.length) return;
      // Zellen je Zeile (verbundene Zellen: data-span an der ersten, data-cov an den verdeckten)
      const grid = rows.map(({ r, head }) => {
        const cells = [...r.cells], o = [];
        for (let i = 0; i < cells.length; i++) { const c = cells[i]; if (c.dataset.cov != null) continue;
          let span = Math.max(1, +(c.dataset.span || 1) || 1);
          // Kopfzeile: Text läuft wie im Editor über leere Nachbarzellen (1.3.5.55)
          if ((d.ovf || head) && !c.dataset.span) { const empty = (x) => !x.textContent.replace(/[​\s]/g, '') && !x.querySelector('img'); if (!empty(c)) while (cells[i + span] && empty(cells[i + span]) && cells[i + span].dataset.cov == null) span++; }
          o.push({ c, span }); if (!c.dataset.span) i += span - 1; }
        return o;
      });
      const ncol = Math.max(...grid.map((g) => g.reduce((a, x) => a + x.span, 0)));
      // Spaltenbreiten wie im Editor (Verhältnis), Tabelle im Verhältnis zur Textbreite
      const tw = t.getBoundingClientRect().width / z;
      let ws = null; const ref = grid.find((g) => g.length === ncol && g.every((x) => x.span === 1));
      if (ref && tw > 0) ws = ref.map((x) => x.c.getBoundingClientRect().width / z);
      const numW = num === 'tz' || num === 'z' ? Math.max(0, tw - (ws ? ws.reduce((a, b) => a + b, 0) : 0)) : 0;
      const maxTw = availTw || textTw; let totalTw = d.full ? maxTw : Math.min(maxTw, tw > 0 ? pxTw(tw) : maxTw);   // 1.3.3.15: zweispaltig höchstens Spaltenbreite (Jo: rechte Spalte ragte über den Rand)   // Breite wie im Editor (1 px = 1/96 Zoll), höchstens Textbreite
      if (!(totalTw > 0)) totalTw = textTw;
      const numTw = numW > 0 && tw > 0 ? Math.round(numW / tw * totalTw) : num === 'tz' ? 600 : num === 'z' ? 400 : 0;
      const colTw = ws ? ws.map((w) => Math.max(200, Math.round(w / ws.reduce((a, b) => a + b, 0) * (totalTw - numTw)))) : Array(ncol).fill(Math.round((totalTw - numTw) / ncol));
      const allCols = numTw ? [numTw, ...colTw] : colTw;
      const n = Object.assign({}, pc), st = styleMap(t);
      const tal = (t.getAttribute('align') || '').toLowerCase(), mlA = st['margin-left'] === 'auto', mrA = st['margin-right'] === 'auto';
      const tjc = tal === 'center' || (mlA && mrA) || pc.jc === 'center' ? 'center' : tal === 'right' || (mlA && !mrA) || pc.jc === 'right' ? 'right' : '';
      const ind = (pc.ind || 0) + (st['margin-left'] && !mlA ? Math.round((lenPt(st['margin-left'], base) || 0) * 20) : 0);
      const borders = nb === '1' ? ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(N).join('') : nb === 'outer' || nb === 'head' ? B('top') + B('left') + B('bottom') + B('right') + N('insideH') + N('insideV') : ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(B).join('');
      const cm = d.dense ? 'w:top w:w="0" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="80" w:type="dxa"/' : 'w:top w:w="45" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:bottom w:w="45" w:type="dxa"/><w:right w:w="140" w:type="dxa"/';
      // frei verschoben (1.3.3.7): umflossen = schwebende Word-Tabelle (tblpPr), oben und unten = Einzug um x
      const fpm = String(d.pos || '').match(/^\s*(-?[\d.]+)mm[\s,]+(-?[\d.]+)mm\s*$/), fw = fpm && /^(left|right)$/.test(d.wrap || '') ? d.wrap : '';
      const fx = fpm ? Math.max(0, Math.round(+fpm[1] * 1440 / 25.4)) : 0, fy = fpm ? Math.max(0, Math.round(+fpm[2] * 1440 / 25.4)) : 0;
      const tblp = fw ? `<w:tblpPr w:leftFromText="${fw === 'right' ? 198 : 0}" w:rightFromText="${fw === 'left' ? 198 : 0}" w:bottomFromText="113" w:vertAnchor="text" w:horzAnchor="margin" w:tblpX="${fx}" w:tblpY="${fy}"/><w:tblOverlap w:val="never"/>` : '';
      let ind2 = fw ? 0 : fpm && !tjc ? (pc.ind || 0) + fx : ind;
      // 1.3.3.19 (Jo): ohne Rahmen bündig mit dem Text – um den Zellabstand nach links (wie im Editor); volle Breite reicht beidseits in den Rand
      const flush = nb === '1' && !fw && !fpm && !tjc && !num, cmL = d.dense ? 80 : 140;
      if (flush) { ind2 -= cmL; if (d.full) allCols[allCols.length - 1] += 2 * cmL; }
      let x = `<w:tbl><w:tblPr>${tblp}<w:tblW w:w="${allCols.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${tjc && !fw ? `<w:jc w:val="${tjc}"/>` : ''}${ind2 ? `<w:tblInd w:w="${ind2}" w:type="dxa"/>` : ''}<w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><${cm}></w:tblCellMar><w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr>`;
      x += '<w:tblGrid>' + allCols.map((w) => `<w:gridCol w:w="${w}"/>`).join('') + '</w:tblGrid>';
      const tbg = color(d.bg || st.background || st['background-color']), zb = d.zebra ? (d.zebra === '1' ? 'EDEEF0' : color(d.zebra) || 'EDEEF0') : null;
      let bodyIdx = 0;
      const tInfo = tables.get(t);
      // keep with the next row, as in MiniMark's page view: a short table (or every table with "Tables not split") as a whole,
      // else the header row with the first two rows and the last two rows together (1.3.6.23, Jo: Word split a short table
      // after one row and had one page more than the page view)
      const inCols = !!t.closest('.xd[style*="column-count"]'), th = t.getBoundingClientRect().height / z;
      const keepAll = !inCols && (opt.keepAll || t.hasAttribute('data-keep') || (opt.keepH > 0 && th > 0 && th < opt.keepH));
      const nHead = rows.filter((x) => x.head).length;
      const keepRow = (ri) => ri < rows.length - 1 && (keepAll || ri < nHead + 1 || ri === rows.length - 2);
      const kn = (xml) => xml.replace(/<w:p>(?!<w:pPr>)/g, '<w:p><w:pPr></w:pPr>').replace(/<w:pPr>((?:(?!<\/w:pPr>)[\s\S])*)<\/w:pPr>/g, (m, inner) =>
        inner.includes('<w:keepNext/>') ? m : '<w:pPr>' + inner.replace(/^(<w:pStyle [^>]*\/>)?/, '$1<w:keepNext/>') + '</w:pPr>');
      rows.forEach(({ r, head }, ri) => {
        const x0 = x.length;
        if (!head) bodyIdx++;
        const rst = styleMap(r), rbg = color(r.dataset.bg || rst.background || rst['background-color']) || (!head && zb && bodyIdx % 2 === 0 ? zb : null);
        const hh = r.dataset.h ? `<w:trHeight w:val="${pxTw(parseFloat(r.dataset.h))}"/>` : '';
        x += `<w:tr><w:trPr><w:cantSplit/>${hh}${head ? '<w:tblHeader/>' : ''}</w:trPr>`;
        const headLine = nb === 'head' && head && (ri === rows.length - 1 || !rows[ri + 1].head);
        const cellBd = headLine ? '<w:tcBorders><w:bottom w:val="' + bv + '" w:sz="4" w:space="0" w:color="' + bc + '"/></w:tcBorders>' : '';
        const headShd = head && nb !== '1' ? 'F6F8FA' : null;
        // Nummernspalte
        if (numTw) {
          const txt = head ? (num === 'tz' ? tn : '') : (num === 'tz' ? (tn ? tn + '.' : '') + bodyIdx : String(bodyIdx));
          const shd = rbg || (nb ? null : 'F6F8FA');
          x += `<w:tc><w:tcPr><w:tcW w:w="${numTw}" w:type="dxa"/>${cellBd}${shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${shd}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>${tRun(txt, { color: head ? null : '59636E', b: head || undefined, sz: Math.round(base * 2 * 0.92) })}</w:p></w:tc>`;
        }
        let col = 0;
        grid[ri].forEach(({ c, span }, ci) => {
          const w = colTw.slice(col, col + span).reduce((a, b) => a + b, 0); col += span;
          const cst = styleMap(c), cbg = color(c.dataset.bg || cst.background || cst['background-color']) || rbg || tbg || headShd;
          const cal = (c.getAttribute('align') || cst['text-align'] || '').toLowerCase();
          const va = (c.getAttribute('valign') || cst['vertical-align'] || '').toLowerCase();
          x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${cellBd}${cbg ? `<w:shd w:val="clear" w:color="auto" w:fill="${cbg}"/>` : ''}${va === 'middle' ? '<w:vAlign w:val="center"/>' : va === 'bottom' ? '<w:vAlign w:val="bottom"/>' : ''}</w:tcPr>`;
          // Schrift des Abschnitts (z. B. <div style="font-size:7pt">) gilt auch in der Tabelle; dunkler Hintergrund → helle Schrift wie im Editor (1.3.5.55)
          const cpc = { ind: 0, jc: JC[cal] || null, rp: Object.assign({}, pc.rp || {}, head && nb !== '1' ? { b: true } : {}), cell: true };
          if (cbg && dark(cbg) && !cpc.rp.color) cpc.rp.color = 'F5F5F5';
          const cout = [];
          // Tabellennummer „3. “ vor der ersten Kopfzelle (Nummerierung „nur Tabellennummer“) und Eintrag fürs Inhaltsverzeichnis
          let lead = '';
          if (ri === 0 && ci === 0) {
            if (tInfo) { lead += bmXml(tInfo.slug); if (opt.tocTables) lead += `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TC "${X(tInfo.text.replace(/"/g, '\''))}" \\l ${Math.min(9, lastH + 1)} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`; }
            if (num === 't' && tn) lead += tRun(tn + '. ', { b: true });
          }
          const keepMax = imgMax; imgMax = Math.max(20, (w - (d.dense ? 160 : 280)) / 15); blocks(c, cpc, cout, {}); imgMax = keepMax;
          if (!cout.length) cout.push('<w:p/>');
          let cx2 = cout.join('').replace(/<w:p\/>/g, '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>');
          // enge Zeilen (1.3.5.55): exactly the line height of the cell in the editor (1.3.6.23 – "1.3 / 1.15 of the font" came out
          // higher in Word than in MiniMark, and the page view had other page breaks than Word); with pictures as before
          const clh = parseFloat(getComputedStyle(c).lineHeight), exact = clh > 4 && !c.querySelector('img,svg,.katex,sup,sub');
          if (d.dense) cx2 = cx2.replace(/<w:spacing w:before="0" w:after="0"\/>/g, exact ? `<w:spacing w:before="0" w:after="0" w:line="${Math.round(clh * 15)}" w:lineRule="exact"/>` : `<w:spacing w:before="0" w:after="0" w:line="${Math.round(1.3 * 240 / 1.15)}" w:lineRule="auto"/>`);
          if (lead) cx2 = cx2.replace(/^(<w:p>(?:<w:pPr>.*?<\/w:pPr>)?)/, '$1' + lead);
          x += cx2 + '</w:tc>';
        });
        if (col < ncol) { const w = colTw.slice(col).reduce((a, b) => a + b, 0); x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${ncol - col > 1 ? `<w:gridSpan w:val="${ncol - col}"/>` : ''}</w:tcPr><w:p/></w:tc>`; }
        if (keepRow(ri)) x = x.slice(0, x0) + kn(x.slice(x0));
        x += '</w:tr>';
      });
      x += '</w:tbl>';
      out.push(x);
      out.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="${Math.round(base * 8)}" w:line="${Math.round(base * 12)}" w:lineRule="exact"/></w:pPr></w:p>`);   // Abstand nach der Tabelle (Word braucht ohnehin einen Absatz dazwischen)
    }

    // ---- Inhaltsverzeichnis als Word-Feld ----
    function toc(el, out) {
      tocUsed = true;
      const ents = [];
      const walk = (ul, d) => { for (const li of ul.children) { if (li.localName !== 'li') continue; const a = li.querySelector(':scope>a, :scope>p>a'); if (a) ents.push({ d, text: a.textContent.replace(CLEAN, '').trim(), href: (a.getAttribute('href') || '').slice(1) });
        for (const s of li.children) if (s.localName === 'ul' || s.localName === 'ol') walk(s, d + 1); } };
      for (const c of el.children) if (c.localName === 'ul' || c.localName === 'ol') walk(c, 1);
      const hs = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => !h.closest('[data-toc],[data-fndef]')).map((h) => +h.localName[1]);
      const one = hs.filter((l) => l === 1).length === 1 && hs[0] === 1;
      const lo = one ? Math.min(...hs.filter((l, i) => i > 0), 6) || 2 : Math.min(...hs, 6) || 1, hi = Math.max(...hs, lo) || 3;
      const instr = ` TOC \\o "${lo}-${hi}" \\h \\z \\u${opt.tocTables ? ' \\l "1-9"' : ''} `;
      const TP = opt.tocPages || null;   // Seitenzahlen aus der Seitenansicht: dann ohne Aktualisieren beim Öffnen (Word setzte dabei überall 1)
      if (TP) tocPre = true;
      const beg = `<w:r><w:fldChar w:fldCharType="begin"${TP ? '' : ' w:dirty="true"'}/></w:r><w:r><w:instrText xml:space="preserve">${X(instr)}</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>`, end = '<w:r><w:fldChar w:fldCharType="end"/></w:r>';
      if (!ents.length) { out.push(`<w:p>${beg}<w:r><w:t>${X(opt.tocEmpty || '…')}</w:t></w:r>${end}</w:p>`); return; }
      ents.forEach((e, i) => {
        const pgn = TP && TP[e.href], bm = bmName(e.href);
        const run = `<w:hyperlink w:anchor="${bm}" w:history="1"><w:r><w:t xml:space="preserve">${X(e.text)}</w:t></w:r>${pgn ? `<w:r><w:tab/></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGEREF ${bm} \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${pgn}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>` : ''}</w:hyperlink>`;
        out.push(`<w:p><w:pPr><w:pStyle w:val="TOC${Math.min(9, e.d)}"/></w:pPr>${i ? '' : beg}${run}${i === ents.length - 1 ? end : ''}</w:p>`);
      });
    }

    // ---- Dokument ----
    const body = [];
    // ---- Seite (Etappe 2): Abschnitte, Kopf-/Fußzeilen, Logo, Hintergrund, Titelseite, Leerseiten, zweispaltig ----
    const hfParts = [];   // {name, kind, part, xml}
    // landscape areas (1.3.6.25): a section with cfg.rot has the paper turned
    const pgWH = (rot) => rot ? [pg.h, pg.w] : [pg.w, pg.h];
    const sectPr = (S, hf) => { const [w, h] = pgWH(S && S.cfg && S.cfg.rot); return `<w:sectPr>${hf || ''}<w:footnotePr><w:numFmt w:val="decimal"/></w:footnotePr>${S && S.type && S.type !== 'nextPage' ? `<w:type w:val="${S.type}"/>` : ''}<w:pgSz w:w="${mmTw(w)}" w:h="${mmTw(h)}"${w > h ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mmTw(pg.mt)}" w:right="${mmTw(pg.mr)}" w:bottom="${mmTw(pg.mb)}" w:left="${mmTw(pg.ml)}" w:header="${mmTw(Math.min(12.5, pg.mt / 2))}" w:footer="${mmTw(Math.min(12.5, pg.mb / 2))}" w:gutter="0"/>${S && S.cols > 1 ? `<w:cols w:num="${S.cols}" w:space="${Math.round(2 * base * 20)}"/>` : '<w:cols w:space="708"/>'}${S && S.vc ? '<w:vAlign w:val="center"/>' : ''}${S && S.title ? '<w:titlePg/>' : ''}</w:sectPr>`; };   // Reihenfolge laut Schema: vAlign vor titlePg
    if (!PS) { blocks(root, { ind: 0, rp: {} }, body); if (!body.length) body.push('<w:p/>'); body.push(sectPr(null)); }
    else {
      const emu = (mm) => Math.round(mm * 36000);
      const addMedia = (key, d) => { if (!media.has(key)) media.set(key, { name: 'image' + (++mediaN) + '.' + (d.ext === 'jpeg' ? 'jpg' : d.ext), d }); const md = media.get(key); if (!P.img.has(key)) P.img.set(key, P.rel('image', 'media/' + md.name)); return [P.img.get(key), md.name]; };
      const anchorPic = (rid, nm, x, y, cx, cy, behind, hAlign) => { const id = ++drawId;
        return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${behind ? 251656000 + behind * 1024 : 251660000 + id}" behindDoc="${behind ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page">${hAlign ? `<wp:align>${hAlign}</wp:align>` : `<wp:posOffset>${x}</wp:posOffset>`}</wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${y}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="${behind === 1 ? 'Hintergrund' : 'Logo'} ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="${PIC_NS}"><pic:pic xmlns:pic="${PIC_NS}"><pic:nvPicPr><pic:cNvPr id="${id}" name="${nm}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`; };
      // Platzhalter → Text bzw. Word-Felder
      const hfRp = (kind) => `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:color w:val="${(kind === 'header' ? PS.colH : PS.colF) || '555555'}"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>`;
      const hfRuns = (v, kind) => { const rp = hfRp(kind), o = []; let last = 0; const src = String(v || '');
        const txt = (t) => t.split(/\s*<br\s*\/?>\s*|\n/i).map((x, i) => (i ? `<w:r>${rp}<w:br/></w:r>` : '') + (x ? `<w:r>${rp}<w:t xml:space="preserve">${X(x)}</w:t></w:r>` : '')).join('');
        const fld = (ins, shown) => `<w:fldSimple w:instr="${X(ins)}"><w:r>${rp}<w:t>${X(shown)}</w:t></w:r></w:fldSimple>`;
        for (const m of src.matchAll(/\{(seite|seiten|titel|datum|heute|page|pages|title|date|today)\}/gi)) {
          if (m.index > last) o.push(txt(src.slice(last, m.index))); const k = m[1].toLowerCase();
          o.push(k === 'seite' || k === 'page' ? fld(' PAGE ', '1') : k === 'seiten' || k === 'pages' ? fld(' NUMPAGES ', '1') : k === 'heute' || k === 'today' ? fld(` DATE \\@ "${PS.dateFmt || 'dd.MM.yyyy'}" `, PS.today || '') : txt(k === 'titel' || k === 'title' ? PS.titleText || '' : PS.docDate || ''));
          last = m.index + m[0].length; }
        if (last < src.length) o.push(txt(src.slice(last))); return o.join(''); };
      // Kopf- oder Fußzeile als eigener Teil; c = {f:[l,m,r], bg, logo, pre:[Absätze davor], part}
      const hfMake = (kind, c) => {
        const key = JSON.stringify([kind, c.f, c.bg || '', !!c.logo, !!c.rot]), [pw, ph] = pgWH(c.rot), textTw = mmTw(pw - pg.ml - pg.mr); if (!c.pre) { const hit = hfParts.find((h) => h.key === key); if (hit) return hit; }
        const n = hfParts.filter((h) => h.kind === kind).length + 1, part = c.part || mkPart(0), name = kind + n + '.xml', keep = P; P = part;
        let anc = '';
        if (c.bg && bgPng.has(c.bg)) { const [rid, nm] = addMedia('bg:' + c.bg, bgPng.get(c.bg)); anc += anchorPic(rid, nm, 0, 0, emu(pw), emu(ph), 1); }
        if (c.logo && logoD && PS.logo) { const L = PS.logo, h = L.h, w = h * (logoD.nw || 1) / (logoD.nh || 1), [rid, nm] = addMedia('logo', logoD);
          const y = L.top ? L.off : ph - L.off - h, x = L.pos === 'l' ? L.left : pw - L.right - w;
          anc += anchorPic(rid, nm, emu(x), emu(y), emu(w), emu(h), L.top ? 2 : 0, L.pos === 'm' ? 'center' : ''); }   // oben: hinter dem Kopfzeilentext (wie die Seitenansicht), über dem Hintergrund
        const f = c.f || ['', '', ''], any = f.some(Boolean), multi = f.some((x) => /<br|\n/i.test(x));
        const pp = (jc, runs, tabs) => `<w:p><w:pPr><w:pStyle w:val="${kind === 'header' ? 'Header' : 'Footer'}"/>${tabs || ''}${jc ? `<w:jc w:val="${jc}"/>` : ''}</w:pPr>${runs}</w:p>`;
        let line;
        if (multi) { const cw = Math.floor(textTw / 3), cell = (v, jc, a) => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/></w:tcPr>${pp(jc, (a || '') + hfRuns(v, kind))}</w:tc>`;
          line = `<w:tbl><w:tblPr><w:tblW w:w="${cw * 3}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>${'<w:gridCol w:w="' + cw + '"/>'.repeat(3)}</w:tblGrid><w:tr>${cell(f[0], 'left', anc)}${cell(f[1], 'center')}${cell(f[2], 'right')}</w:tr></w:tbl>` + pp('', '');   // Tabelle braucht einen Absatz danach
        } else {   // 1.3.3.17: ohne Text ein Leerzeichen neben Logo/Hintergrund (Word zeigte das Logo auf Seite 1 sonst nicht). 1.3.3.15 (Jo): Text weicht dem Logo aus – rechts endet er vor dem Logo, links beginnt er danach
          let rt = textTw, li = 0; if (c.logo && logoD && PS.logo) { const L = PS.logo, lw = mmTw(L.h * (logoD.nw || 1) / (logoD.nh || 1)) + 113; if (L.pos === 'r') rt = Math.max(textTw / 2 + 600, textTw - lw); else if (L.pos === 'l') li = Math.min(textTw / 2 - 600, lw); }
          line = pp('', anc + (any ? hfRuns(f[0], kind) + `<w:r><w:tab/></w:r>` + hfRuns(f[1], kind) + `<w:r><w:tab/></w:r>` + hfRuns(f[2], kind) : anc ? `<w:r>${hfRp(kind)}<w:t xml:space="preserve"> </w:t></w:r>` : ''), `<w:tabs><w:tab w:val="center" w:pos="${Math.round(textTw / 2)}"/><w:tab w:val="right" w:pos="${Math.round(rt)}"/></w:tabs>${li > 0 ? `<w:ind w:left="${Math.round(li)}"/>` : ''}`); }
        const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:${kind === 'header' ? 'hdr' : 'ftr'} ${W_NS}>${(c.pre || []).join('')}${line}</w:${kind === 'header' ? 'hdr' : 'ftr'}>`;
        P = keep; const h = { key, kind, name, part, xml }; hfParts.push(h); return h; };
      const merge = (a, d) => [0, 1, 2].map((i) => (a && a[i]) || (d && d[i]) || '');
      const D = PS.hf || {}, E3 = ['', '', ''];
      // Bereiche: 0 = vor dem ersten Umbruch, dann je Seitenumbruch
      const areaCfg = (brk) => { if (!brk) return { h: merge(D.start && D.start.h, D.doc && D.doc.h), f: merge(D.start && D.start.f, D.doc && D.doc.f), bg: (PS.bg && (PS.bg.start || PS.bg.doc)) || '', rot: !!PS.rot0 };
        const b = PS.brk && PS.brk.get(brk) || {}; return { h: merge(b.h, D.doc && D.doc.h), f: merge(b.f, D.doc && D.doc.f), bg: b.bg || (PS.bg && PS.bg.doc) || '', left: !!b.left, rot: !!b.rot }; };
      const secs = [];   // fertige Abschnitte: {S, at (Index in body)}
      let cur = null, first = true, titleFoot = null;
      const open = (cfg, type, extra = {}) => { cur = Object.assign({ cfg, type, cols: 1, has: false }, extra); availTw = cfg.rot ? mmTw(pgWH(true)[0] - pg.ml - pg.mr) : 0; };
      const close = () => { secs.push({ S: cur, at: body.length }); body.push(null); cur = null; };
      const hfRefs = (S) => { const c = S.cfg, isTitle = !!S.titleArea, logo = !!PS.logo;
        const hd = hfMake('header', { f: c.h, bg: c.bg, logo: logo && PS.logo.top, rot: c.rot }), ft = S.foot || hfMake('footer', { f: c.f, logo: logo && !PS.logo.top, rot: c.rot });
        let x = `<w:headerReference w:type="default" r:id="${docP.rel('header', hd.name)}"/><w:footerReference w:type="default" r:id="${docP.rel('footer', ft.name)}"/>`;
        if (S.title && !isTitle) { const h1 = hfMake('header', { f: E3, bg: c.bg, logo: logo && PS.logo.top, rot: c.rot }), f1 = hfMake('footer', { f: E3, logo: logo && !PS.logo.top, rot: c.rot });
          x += `<w:headerReference w:type="first" r:id="${docP.rel('header', h1.name)}"/><w:footerReference w:type="first" r:id="${docP.rel('footer', f1.name)}"/>`; }
        return x; };
      const kids = [...root.childNodes].filter((n) => !(n.nodeType === 1 && skipEl(n)) && !(n.nodeType === 3 && !n.data.replace(CLEAN, '').trim()));
      const firstBrk = kids.findIndex((n) => n.nodeType === 1 && n.classList.contains('htmlb') && n.classList.contains('xbrk'));
      const isTitle = !!PS.titlePage && firstBrk > 0;
      const st = {}, pc0 = { ind: 0, rp: {} };
      if (isTitle) open({ h: (D.title && D.title.h) || E3, f: (D.title && D.title.f) || E3, bg: (PS.bg && PS.bg.start) || '' }, 'nextPage', { vc: true, titleArea: true });
      else open(areaCfg(null), 'nextPage', { title: !!PS.noFirst });
      let ttlBottom = false, tPart = null; const tPre = [];
      for (let i = 0; i < kids.length; i++) {
        const n = kids[i], el = n.nodeType === 1 ? n : null;
        if (el && el.classList.contains('htmlb') && el.classList.contains('xbrk')) {
          if (cur.has) { if (cur.titleArea && tPre.length) cur.foot = hfMake('footer', { f: cur.cfg.f, logo: !!PS.logo && !PS.logo.top, pre: tPre, part: tPart }); close(); }
          else if (!cur.cont && secs.length) {   // zwei Umbrüche hintereinander: Leerseite mit Hinweis (wie die Seitenansicht)
            body.push(`<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val="555555"/></w:rPr><w:t xml:space="preserve">${X(PS.blankText || '')}</w:t></w:r></w:p>`); cur.vc = true; close(); }
          const cfg = areaCfg(el); first = false; ttlBottom = false;
          // gilt der Umbruch noch für die Leerseite davor (zweiter ohne eigene Angaben), sind es dieselben Angaben – liefert index.html
          open(cfg, cfg.left ? 'evenPage' : 'nextPage'); continue;
        }
        if (cur.titleArea && el && el.classList.contains('htmlb') && el.dataset.lk === 'bot') { ttlBottom = true; tPart = tPart || mkPart(0); continue; }
        if (cur.titleArea && ttlBottom) {   // „Ab hier unten auf der Titelseite“ → steht in der Fußzeile der Titelseite (unten auf der Seite)
          const keep = P; P = tPart; blocks({ childNodes: [n] }, { ind: 0, rp: {}, jc: 'center' }, tPre, st); P = keep; continue; }
        const cols = el && el.classList.contains('xd') && /column-count\s*:\s*[2-9]/i.test(el.getAttribute('style') || '');
        if (cols) {   // zweispaltig: eigener fortlaufender Abschnitt (Word gleicht die Spalten am Ende aus)
          if (cur.has) { const cfg = cur.cfg; close(); open(cfg, 'continuous', { cont: true }); }
          cur.cols = 2; const gapTw = Math.round(2 * base * 20), keepA = availTw, keepM = imgMax; availTw = Math.floor(((keepA || textTw) - gapTw) / 2); imgMax = Math.min(imgMax, availTw / 15);
          blocks(el, blockCtx(el, pc0), body, st); availTw = keepA; imgMax = keepM; cur.has = true;
          const cfg = cur.cfg; close(); open(cfg, 'continuous', { cont: true }); continue; }
        const pc = cur.titleArea ? { ind: 0, rp: {}, jc: 'center' } : pc0, n0 = body.length;
        blocks({ childNodes: [n] }, pc, body, st); if (body.length > n0) { cur.has = true; if (cur.cont) cur.cont = false; }
      }
      if (cur.titleArea && tPre.length) cur.foot = hfMake('footer', { f: cur.cfg.f, logo: !!PS.logo && !PS.logo.top, pre: tPre, part: tPart });
      if (!cur.has && secs.length) { const last = secs.pop(); body.splice(last.at, 1); cur = last.S; }   // leerer Rest (z. B. Umbruch am Ende): kein Abschnitt
      if (!body.filter(Boolean).length) body.push('<w:p/>');
      for (const x of secs) body[x.at] = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sectPr(x.S, hfRefs(x.S))}</w:pPr></w:p>`;
      body.push(sectPr(cur, hfRefs(cur)));
      for (let k = body.length - 1; k >= 0; k--) if (body[k] == null) body.splice(k, 1);
    }
    const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${W_NS}><w:body>${body.join('')}</w:body></w:document>`;

    // Nummerierung
    const BUL = ['•', '◦', '▪'];
    const numXml = lists.length ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:numbering ${W_NS}>` + lists.map((sh, k) => `<w:abstractNum w:abstractNumId="${k}"><w:multiLevelType w:val="hybridMultilevel"/>` +
      Array.from({ length: 9 }, (_, l) => { const s = sh[l] || { fmt: sh[l - 1] ? sh[l - 1].fmt : 'bullet', start: 1 }; const bul = s.fmt === 'bullet';
        return `<w:lvl w:ilvl="${l}"><w:start w:val="${s.start}"/><w:numFmt w:val="${bul ? 'bullet' : 'decimal'}"/><w:lvlText w:val="${bul ? BUL[l % 3] : '%' + (l + 1) + '.'}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 * (l + 1)}" w:hanging="360"/></w:pPr>${bul ? '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:hint="default"/></w:rPr>' : ''}</w:lvl>`; }).join('') + '</w:abstractNum>').join('') +
      lists.map((_, k) => `<w:num w:numId="${k + 1}"><w:abstractNumId w:val="${k}"/></w:num>`).join('') + '</w:numbering>' : null;

    // Fußnoten
    const fnDoc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:footnotes ${W_NS}><w:footnote w:type="separator" w:id="-1"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${fnXml.join('')}</w:footnotes>`;

    // Formatvorlagen
    // Zeilenabstand (1.3.5.53): Word rechnet „Mehrfach“ vom natürlichen Zeilenabstand der Schrift (≈ 1,15 × Schriftgröße), CSS von der
    // Schriftgröße – ohne Umrechnung standen die Zeilen in Word gut 15 % weiter auseinander als in der Seitenansicht (Spalten liefen über)
    const sz = Math.round(base * 2), line = Math.round((opt.line || 1.4) * 240 / 1.15), after = Math.round(base * 0.65 * 20);
    const HS = [2, 1.55, 1.25, 1.08, 1, 0.9];
    const heads = HS.map((f, i) => `<w:style w:type="paragraph" w:styleId="Heading${i + 1}"><w:name w:val="heading ${i + 1}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${Math.round(base * f * 1.4 * 20)}" w:after="${Math.round(base * f * 0.5 * 20)}" w:line="${Math.round(1.25 * 240)}" w:lineRule="auto"/><w:outlineLvl w:val="${i}"/></w:pPr><w:rPr><w:b/><w:bCs/>${i === 5 ? '<w:color w:val="59636E"/>' : ''}<w:sz w:val="${Math.round(sz * f)}"/><w:szCs w:val="${Math.round(sz * f)}"/></w:rPr></w:style>`).join('');
    const tocS = Array.from({ length: 9 }, (_, i) => `<w:style w:type="paragraph" w:styleId="TOC${i + 1}"><w:name w:val="toc ${i + 1}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/><w:unhideWhenUsed/><w:pPr><w:tabs><w:tab w:val="right" w:leader="${opt.tocDots === false ? 'none' : 'dot'}" w:pos="${textTw - 10}"/></w:tabs><w:spacing w:after="40"/><w:ind w:left="${i * 240}"/></w:pPr></w:style>`).join('');
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles ${W_NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${X(font)}" w:eastAsia="${X(font)}" w:hAnsi="${X(font)}" w:cs="${X(font)}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="${X(lang)}" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="${after}" w:line="${line}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:color w:val="1D1D1F"/></w:rPr></w:style>` +
      `<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
      `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
      `<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
      heads +
      `<w:style w:type="paragraph" w:styleId="MMCode"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F6F8FA"/><w:spacing w:before="0" w:after="0" w:line="${Math.round(1.35 * 240)}" w:lineRule="auto"/><w:ind w:left="170" w:right="170"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:noProof/><w:sz w:val="${Math.round(sz * 0.9)}"/><w:szCs w:val="${Math.round(sz * 0.9)}"/></w:rPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="FootnoteText"><w:name w:val="footnote text"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="40" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="${Math.round(sz * 0.85)}"/><w:szCs w:val="${Math.round(sz * 0.85)}"/></w:rPr></w:style>` +
      `<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>` +
      `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="0969DA"/><w:u w:val="single"/></w:rPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Heading1"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/><w:unhideWhenUsed/><w:qFormat/></w:style>` +
      `<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>` +
      tocS + '</w:styles>';

    const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings ${W_NS}><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/>${tocUsed && !tocPre ? '<w:updateFields w:val="true"/>' : ''}<w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><m:mathPr><m:mathFont m:val="Cambria Math"/><m:brkBin m:val="before"/><m:brkBinSub m:val="--"/><m:smallFrac m:val="0"/><m:dispDef/><m:lMargin m:val="0"/><m:rMargin m:val="0"/><m:defJc m:val="centerGroup"/><m:wrapIndent m:val="1440"/><m:intLim m:val="subSup"/><m:naryLim m:val="undOvr"/></m:mathPr><w:themeFontLang w:val="${X(lang)}"/><w:decimalSymbol w:val="${/^de|^fr|^es|^it/.test(lang) ? ',' : '.'}"/><w:listSeparator w:val="${/^de|^fr|^es|^it/.test(lang) ? ';' : ','}"/></w:settings>`;

    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(opt.title || '')}</dc:title><dc:language>${X(lang)}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`;
    const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>MiniMark ${X(opt.version || '')}</Application></Properties>`;

    const exts = new Set([...media.values()].map((m) => m.name.split('.').pop()));
    const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      [...exts].map((e) => `<Default Extension="${e}" ContentType="image/${e === 'jpg' ? 'jpeg' : e}"/>`).join('') +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>` +
      hfParts.map((h) => `<Override PartName="/word/${h.name}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${h.kind}+xml"/>`).join('') +
      (numXml ? '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' : '') +
      `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/></Relationships>`;
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/settings" Target="settings.xml"/><Relationship Id="rId3" Type="${REL}/footnotes" Target="footnotes.xml"/>${numXml ? `<Relationship Id="rId4" Type="${REL}/numbering" Target="numbering.xml"/>` : ''}${docP.rels.join('')}</Relationships>`;
    const files = [
      { name: '[Content_Types].xml', data: ct }, { name: '_rels/.rels', data: rootRels },
      { name: 'docProps/core.xml', data: core }, { name: 'docProps/app.xml', data: app },
      { name: 'word/document.xml', data: docXml }, { name: 'word/_rels/document.xml.rels', data: docRels },
      { name: 'word/styles.xml', data: stylesXml }, { name: 'word/settings.xml', data: settingsXml }, { name: 'word/footnotes.xml', data: fnDoc },
    ];
    if (fnP.rels.length) files.push({ name: 'word/_rels/footnotes.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${fnP.rels.join('')}</Relationships>` });
    if (numXml) files.push({ name: 'word/numbering.xml', data: numXml });
    for (const h of hfParts) { files.push({ name: 'word/' + h.name, data: h.xml }); if (h.part.rels.length) files.push({ name: 'word/_rels/' + h.name + '.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${h.part.rels.join('')}</Relationships>` }); }
    for (const m of media.values()) files.push({ name: 'word/media/' + m.name, data: m.d.bytes });
    return { data: await zip(files), notes: [...notes] };
  }

  window.mmEditorToDocx = editorToDocx;
  window.mmZip = zip;   // 1.3.3.22: auch für den EPUB-Export
})();
