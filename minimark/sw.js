// MiniMark – Service Worker
// Die Versionsnummer steht in genau dieser Zeile; update_web.sh liest sie für die Gegenprobe.
const VERSION = '1.4.5.2';
const CACHE = 'minimark-' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './vendor/gemoji.js'
];
// Nicht zwingend: fehlt die Datei auf dem Server, bleibt Code einfarbig – das Update scheitert nicht daran.
const OPTIONAL = ['./vendor/highlight.min.js', './help.de.md', './help.en.md', './manual.de.md', './manual.en.md', './vendor/mmspell.js', './vendor/hunspell.wasm', './seiten.html', './docx-import.js', './docx-export.js', './code-farben.js', './html-export.js', './vendor/paged.js', './vendor/pdfjs/pdf.mjs', './vendor/pdfjs/pdf.worker.mjs', './vendor/mermaid/mermaid.min.js',   // PDF import and KI attachments (1.3.5.132)
  './vendor/katex/katex.min.css', './vendor/katex/katex.min.js', './vendor/katex/mhchem.min.js',   // Formeln (1.3.1.7)
  './vendor/katex/fonts/KaTeX_AMS-Regular.woff2', './vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2', './vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2', './vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2', './vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2', './vendor/katex/fonts/KaTeX_Main-Bold.woff2', './vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2', './vendor/katex/fonts/KaTeX_Main-Italic.woff2', './vendor/katex/fonts/KaTeX_Main-Regular.woff2', './vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2', './vendor/katex/fonts/KaTeX_Math-Italic.woff2', './vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2', './vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2', './vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2', './vendor/katex/fonts/KaTeX_Script-Regular.woff2', './vendor/katex/fonts/KaTeX_Size1-Regular.woff2', './vendor/katex/fonts/KaTeX_Size2-Regular.woff2', './vendor/katex/fonts/KaTeX_Size3-Regular.woff2', './vendor/katex/fonts/KaTeX_Size4-Regular.woff2', './vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2'];
// The help's pictures (written by tools/help/build.py): <lang>-<name>-<look>.webp
const HELP_PICS = ['ai-keys', 'ai-panel', 'alert', 'changed', 'compare', 'deepl-menu', 'deepl-result', 'desktop-menu', 'desktop-update', 'export', 'ext-cols', 'ext-std', 'ext-tools', 'find', 'find-recent', 'footnote', 'img-insert', 'img-resize', 'img-text', 'img-wrap', 'import', 'link-dialog', 'math', 'mermaid', 'overview', 'page-setup', 'pages', 'settings', 'setup-ai', 'setup-deepl', 'setup-download', 'setup-mode', 'setup-open', 'setup-save', 'setup-start', 'sidebar', 'table-border', 'table-insert', 'table-menu', 'table-plus', 'table-row', 'table-whole', 'tabs', 'toc', 'trouble-overwrite', 'write-block', 'write-font', 'write-lists', 'write-spell'];
for (const n of HELP_PICS) for (const l of ['de', 'en']) for (const k of ['light', 'dark']) OPTIONAL.push(`./help-img/${l}-${n}-${k}.webp`);

// Neue Version: alles frisch vom Server holen (am Browser-Cache vorbei).
// Gibt es den Cache dieser Version schon, ist das keine neue Version, sondern nur eine neue
// Adresse (sw.js?v=…) nach dem Neuladen – dann sofort übernehmen, ohne erneuten Hinweis.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const again = await caches.has(CACHE);
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(OPTIONAL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    if (again) self.skipWaiting();
  })());
});

// Alte Versionen wegräumen. Nur eigene Caches – andere Apps derselben Domain bleiben unberührt.
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // alte Caches entfernen – auch die vom früheren Namen „MiniMarkie“
    for (const k of await caches.keys()) if (/^minimark(ie)?-/.test(k) && k !== CACHE && k !== 'minimark-nc') await caches.delete(k);   // minimark-nc: the page's store of Nextcloud files (04)
    await self.clients.claim();
  })());
});

// Die Seite bestätigt das Update erst auf Knopfdruck („Neu laden“), damit nichts mitten im Schreiben wechselt.
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  else if (e.data === 'VERSION' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

// Aus dem Cache liefern, sonst aus dem Netz. Fremde Adressen (z.B. Bilder aus dem Netz) laufen ungestört durch.
// Only from this version's own cache: a match over all caches also found files of older versions not yet removed
// (Jo, Fundus/iPhone 26.11.2026)
const own = (r) => caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true }));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // Only MiniMark's own folder (the scope) is the app's business. Everything else on the same server – in Fundus above all
  // WebDAV files (/remote.php/dav/…), images of the Fundus folders, /index.php/… (csrftoken) – goes straight to the browser:
  // passing a large answer through the worker made iOS WebKit very slow (2.4 MB clip: 5.4 s instead of a fraction; Jo, 29.11.2026)
  if (!new URL(r.url).pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // Downloads der Desktop-Apps (dist/) nie abfangen – sonst zeigte ein Link
  // auf die .dmg/.exe/.AppImage bei installierter App nur die App selbst.
  if (new URL(r.url).pathname.includes('/dist/')) return;
  if (r.mode === 'navigate') {
    // Seitenansicht (1.3.0.9) lädt seiten.html in einen Rahmen – das ist auch eine „Navigation“, aber nicht die App
    if (new URL(r.url).pathname.endsWith('/seiten.html')) { e.respondWith(own(r).then(m => m || fetch(r))); return; }
    // Only the app's own address opens the app. Any other page typed in or linked (vendor/LICENSE-pdfjs.txt, the manual …)
    // comes from the server – before, every address showed MiniMark with an empty file (Jo, 1.3.7.16); offline: from the cache
    const p = new URL(r.url).pathname, base = new URL('./', self.registration.scope).pathname;
    if (p !== base && p !== base + 'index.html') { e.respondWith(fetch(r).catch(() => own(r).then(m => m || Response.error()))); return; }
    e.respondWith(own('./index.html').then(m => m || fetch(r)));
    return;
  }
  // Nachinstallierbare Wörterbücher (dict/x/, 1.2.7.17): legt die Seite selbst in ihren eigenen Speicher – hier nur durchreichen
  if (new URL(r.url).pathname.includes('/dict/x/')) return;
  // Wörterbücher der Rechtschreibprüfung (1.2.7.12) and the further languages of the code colours (vendor/hljs/, 1.4.0.1):
  // loaded when first needed, then kept for offline use
  if (new URL(r.url).pathname.includes('/dict/') || new URL(r.url).pathname.includes('/vendor/hljs/')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const m = await c.match(r, { ignoreSearch: true }); if (m) return m;
      const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res;
    }));
    return;
  }
  e.respondWith(own(r).then(m => m || fetch(r)));
});
