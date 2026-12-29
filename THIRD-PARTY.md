# Third-party components

Fundus is licensed under the GNU Affero General Public License v3.0 or later (see `LICENSE` /
`COPYING`). It ships the following components of others. Each keeps its own licence; the licence
texts are in the files named below. All are compatible with the AGPL-3.0-or-later.

## In the app

| Component | Where | Licence | Licence text |
|---|---|---|---|
| PDF.js (Mozilla) 4.10.38 – modified: `pdf.mjs` notes where each letter is drawn (marked "Fundus") | `js/pdfjs/` | Apache-2.0 | `js/pdfjs/LICENSE.txt` |
| jsPDF 4.2.1 – makes a clip a PDF for printing on iPhone/iPad (loaded only then) | `js/jspdf/` | MIT | `js/jspdf/LICENSE.txt` |

`lib/Data/banks.php` and `lib/Data/banks/` list which bank a bank code belongs to, `lib/Data/iban.php` how an IBAN is made up in each country. They are
made by `tools/banks.py` from the lists of the national banks (Germany: Deutsche Bundesbank) and the IBAN register, as the package schwifty (MIT,
Martin Domke) carries them; none of its code is included.

## In MiniMark (the editor shipped in `minimark/`, by the same author, AGPL-3.0-or-later)

| Component | Where | Licence | Licence text |
|---|---|---|---|
| PDF.js (Mozilla) | `minimark/vendor/pdfjs/` | Apache-2.0 | `minimark/vendor/LICENSE-pdfjs.txt` |
| highlight.js | `minimark/vendor/highlight.min.js`, `minimark/vendor/hljs/` | BSD-3-Clause | `minimark/vendor/LICENSE-highlightjs.txt` |
| KaTeX (with its fonts) | `minimark/vendor/katex/` | MIT | `minimark/vendor/LICENSE-katex.txt` |
| Hunspell, compiled to WebAssembly | `minimark/vendor/hunspell.wasm` | used under LGPL-2.1-or-later (Hunspell offers MPL 1.1 / GPL 2.0 / LGPL 2.1) | `minimark/vendor/LICENSE-hunspell.txt` |
| gemoji (GitHub) – emoji list | `minimark/vendor/gemoji.js` | MIT | header of the file |
| Dictionary German (igerman98) | `minimark/dict/de.*` | GPL-2.0 or GPL-3.0 – used under GPL-3.0 | `minimark/dict/LICENSES.txt` |
| Dictionaries English US / GB (SCOWL) | `minimark/dict/en.*`, `minimark/dict/en-GB.*` | SCOWL licence (permissive) | `minimark/dict/LICENSES.txt` |
| Dictionary French (Grammalecte) | `minimark/dict/fr.*` | MPL-2.0 | `minimark/dict/LICENSES.txt` |
| Dictionary Spanish (LibreOffice) | `minimark/dict/es.*` | GPL-3.0+ / LGPL-3.0+ / MPL-1.1+ – used under GPL-3.0-or-later | `minimark/dict/LICENSES.txt` |
| Dictionary Italian | `minimark/dict/it.*` | GPL-3.0 | `minimark/dict/LICENSES.txt` |

The dictionaries come from https://github.com/wooorm/dictionaries (taken from the LibreOffice
dictionaries).

## PHP libraries (installed by Composer into `vendor/` when the package is built)

| Library | Licence |
|---|---|
| smalot/pdfparser | LGPL-3.0 |
| wamania/php-stemmer | MIT |
| fivefilters/readability.php | Apache-2.0 |
| league/html-to-markdown | MIT |

Their own dependencies come with them; every library's licence file stays in its folder under
`vendor/`.
