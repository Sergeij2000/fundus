<?php
/**
 * The packages Fundus and its MiniMark use (1.1.1.19/20, Jo): a list for the window "Licence
 * information" – each name links to its project page (OpenStreetMap: its licence page), the
 * licence beside it. Shared by the app and the Nextcloud page – one list.
 */
$fundusCredits = [
	['PDF.js', 'https://mozilla.github.io/pdf.js/', 'Apache-2.0'],
	['PdfParser', 'https://github.com/smalot/pdfparser', 'LGPL-3.0'],
	['PHP Stemmer', 'https://github.com/wamania/php-stemmer', 'MIT'],
	['Readability.php', 'https://github.com/fivefilters/readability.php', 'Apache-2.0'],
	['HTML To Markdown', 'https://github.com/thephpleague/html-to-markdown', 'MIT'],
	['highlight.js', 'https://highlightjs.org/', 'BSD-3-Clause'],
	['KaTeX', 'https://katex.org/', 'MIT'],
	['Mermaid', 'https://mermaid.js.org/', 'MIT'],
	['Hunspell', 'https://hunspell.github.io/', 'LGPL-2.1'],
	['gemoji', 'https://github.com/github/gemoji', 'MIT'],
	['Dictionaries', 'https://github.com/wooorm/dictionaries', 'GPL-3.0 · MPL-2.0 · SCOWL (per language)'],
	['OpenStreetMap', 'https://www.openstreetmap.org/copyright', 'ODbL'],
];
echo '<ul class="fx-lic-list">';
foreach ($fundusCredits as [$name, $url, $lic]) {
	echo '<li><a href="' . htmlspecialchars($url, ENT_QUOTES) . '" target="_blank" rel="noopener noreferrer">'
		. htmlspecialchars($name) . '</a><span class="fx-lic">' . htmlspecialchars($lic) . '</span></li>';
}
echo '</ul>';
