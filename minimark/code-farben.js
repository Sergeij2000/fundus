// MiniMark: Farben für Code-Dateien im Hintergrund (1.3.5.29) – damit das Tippen in großen Dateien nicht stockt.
// Bekommt {id, v (Text), l (Sprache)}, schickt {id, h (HTML mit hljs-Klassen) oder null} zurück.
importScripts('vendor/highlight.min.js');
onmessage = e => {
  const { id, v, l, s } = e.data; let h = null;
  // a further language (vendor/hljs/…, 1.4.0.1): its file once, when the language is not built in
  if (s && !hljs.getLanguage(l)) { try { importScripts(s); } catch (err) {} }
  try { h = hljs.highlight(v, { language: l, ignoreIllegals: true }).value; } catch (err) {}
  postMessage({ id, h });
};
