<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

/**
 * Web page → Markdown: the main content only (no menus, ads, footers), images handed to a
 * callback that stores them and returns the local path to use instead. Uses
 * fivefilters/readability.php and league/html-to-markdown; without them available() is false
 * and Fundus offers no "web page" (everything else keeps working).
 * No Nextcloud dependencies, so it can be tested on its own.
 */
class PageConverter {

	public const MAX_IMAGES = 200;   // of one web page (60 before 1.3.5.2); their size: CollectService::roomFor()

	/** See convert(). */
	private static $prefetch = null;

	/** @var ?callable(string $url): string  loads a data file from the web (set by the caller; null: no loading) */
	public static $fetchText = null;

	/** At most this many embedded tables are loaded per page. */
	private const MAX_TABLES = 12;
	private const MAX_ROWS = 80;   // of a table taken over from Datawrapper; more are the points of a curve

	public static function available(): bool {
		return class_exists(\fivefilters\Readability\Readability::class)
			&& class_exists(\League\HTMLToMarkdown\HtmlConverter::class);
	}

	/**
	 * @param callable(string $url, int $n): ?string $saveImage  stores one image, returns the
	 *        path to put in the Markdown (relative to the page) or null to keep the web address
	 * @param ?callable(list<string> $urls): void $prefetch  gets all picture addresses before the
	 *        first $saveImage call, so they can be fetched at the same time instead of one by one
	 * @return array{title:string, markdown:string, byline:string, excerpt:string, locked:bool, chars:int}
	 */
	public static function convert(string $html, string $url, ?callable $saveImage = null, bool $full = false, ?callable $prefetch = null, bool $withLead = true): array {
		self::$prefetch = $prefetch;
		$html = self::utf8($html);
		$locked = self::locked($html);
		$pageTitle = self::titleOf($html);
		$lead = self::metaOf($html, ['og:image', 'twitter:image']);
		$leadText = self::metaOf($html, ['og:description', 'twitter:description']);
		if ($leadText === '') {
			// the plain description often only describes the site ("Aviation Herald - News, Incidents and
			// Accidents in Aviation", 1.2.3.2): taken only when it shares a word with the page's title
			$desc = self::metaOf($html, ['description']);
			$leadText = $desc !== '' && self::sharesWord($desc, $pageTitle) ? $desc : '';
		}
		$html = self::prepare($html, $full, $url);
		if ($full) {
			return ['locked' => $locked] + self::full($html, $url, $saveImage);
		}
		$cfg = new \fivefilters\Readability\Configuration([
			'FixRelativeURLs' => true,
			'OriginalURL' => $url,
			'SummonCthulhu' => false,
		]);
		$r = new \fivefilters\Readability\Readability($cfg);
		$title = '';
		$content = '';
		try {
			$r->parse($html);
			$title = trim((string)$r->getTitle());
			$content = (string)$r->getContent();
		} catch (\fivefilters\Readability\ParseException $e) {
			// No main content found (very short page): take the whole body below.
		}
		if (trim(strip_tags($content)) === '') {
			$content = self::bodyOf($html);
		}
		// The page names no title (a copied page has no head): the heading of the text found – BEFORE the series takes its place.
		// 1.3.5.4 looked for it only at the very top; a series begins with its pictures, the heading stands below them, and
		// every one was called "n-tv.de" (1.3.5.5, test server/page_series.php)
		if ($title === '' && preg_match_all('/<h[1-3]\b[^>]*>(.*?)<\/h[1-3]>/is', $content, $hs)) {
			foreach ($hs[1] as $h) {
				$h = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $h)), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
				if (mb_strlen($h) >= 10) {
					$title = str_replace(self::NUM_MARK, '', $h);
					break;
				}
			}
		}
		$content = self::withSeries($content, $html, $url);
		$content = self::tablesBack($content);
		if ($title === '') {
			$title = self::titleOf($html);
		}
		// A further page of an article: its lead text and title picture are those of page 1 – once is enough
		$top = $withLead ? self::leadIn($content, $lead, $leadText, $url) : '';
		$content = self::images($content, $url, $saveImage);
		$conv = new \League\HTMLToMarkdown\HtmlConverter([
			'strip_tags' => true,
			'header_style' => 'atx',
			'remove_nodes' => 'script style noscript iframe form button svg',
			'hard_break' => false,
			'strip_placeholder_links' => true,
		]);
		$conv->getEnvironment()->addConverter(new \League\HTMLToMarkdown\Converter\TableConverter());
		$md = self::lineBreaks($conv->convert(self::linesApartIn($content)));   // EVERY LINE STAYS A LINE
		// The article's own heading at the top is the better title (the <title> of the tab often
		// carries the site name: "… | heise online"); it then stands only once, above.
		$md = ltrim($md);
		// Not a heading of a side box ("Mehr lesen über"): it must share a word with the page's own title.
		if (preg_match('/^#{1,6}\s+(.+?)\s*#*\s*(\n+|$)/u', $md, $hm) && mb_strlen(trim($hm[1])) >= 10
			&& self::sharesWord($hm[1], $pageTitle)) {
			$title = trim(str_replace(['\\[', '\\]', '\\_', '\\*'], ['[', ']', '_', '*'], $hm[1]));
			$md = substr($md, strlen($hm[0]));
		}
		if ($top !== '') {
			$md = trim(self::lineBreaks($conv->convert(self::linesApartIn(self::images($top, $url, $saveImage))))) . "\n\n" . ltrim($md);
		}
		$md = self::colorMarks($md);
		$md = self::captionsApart($md);   // pictures one below the other, captions below them
		$md = self::joinTableRows($md);
		$md = self::plainEntities($md);
		$md = self::dropJunk($md);
		$md = self::tidyLines($md);
		$md = self::numbersBack($md);   // last: a caption stands at the start of its line only since captionsApart()
		return [
			'title' => str_replace(self::NUM_MARK, '', $title),
			'markdown' => trim($md),
			'locked' => $locked,
			'chars' => self::textChars($md, $leadText),
			'byline' => self::byline($html, trim((string)($r->getAuthor() ?? ''))),
			'excerpt' => trim((string)($r->getExcerpt() ?? '')),
		];
	}

	/*
	 * MENUS, SERIES AND DATES (1.3.5.4, Jo: a picture series of n-tv with 56 photos). Three rules, each with its reason:
	 *  1. "Whole page" means everything the page has to say – not its menus, footer, share buttons and social icons
	 *     (dropMenus). They were 300 links before the first picture, and two icons counted as "could not be loaded".
	 *  2. "Simplified page" keeps the pictures of a series (withSeries). Readability looks for running text; a series has
	 *     hardly any, so it kept the two sentences of the introduction and none of the photos.
	 *  3. "7. Januar: …" is a date, no list item (markNumbers/numbersBack). Written plainly it is a numbered list for every
	 *     Markdown editor, and one that saves the file counts it through: 5., 7., 30. January became 5., 6., 7. – the
	 *     clip said "32. Juli". Only a real <ol> may start a line with a number and a dot.
	 * Test: server/page_series.php (all three fail on 1.3.5.3).
	 */

	/**
	 * EVERY LINE STAYS A LINE (1.3.6.4 for mails; everywhere 1.3.6.5, Jo: "if it is a known gap, close it").
	 * The converter ends a <div> or <p> with a new line, but begins none, and knows no other box: two lines became one word. By place:
	 *  1. Loose text right before a block ("one<div>two</div>", the way Apple Mail nests its lines) gets a box of its own, in list items too.
	 *  2. Boxes the converter does not know (section, address, dl …) become <div>.
	 *  3. In a table cell a line ends with <br>, as MiniMark writes it: a row of a Markdown table is one line. List items there begin with "•".
	 *  4. In a heading and in a link a line break is a space: a second line would fall out of the heading, an empty line breaks the link.
	 *     A link around a heading (a teaser) is left as it is.
	 * All three ways to Markdown pass here right before the converter: the page's article (never earlier – the new boxes misled the search for
	 * the article: over 116 sample pages adverts came in and paragraphs went missing), the complete page, the mail.
	 * Test: server/lines_apart.php
	 */
	private const BLOCKS = ['div', 'p', 'ul', 'ol', 'table', 'blockquote', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
	private const BOXES = ['section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'address', 'center', 'dl', 'dt', 'dd', 'details', 'summary', 'fieldset', 'hgroup'];
	/** Stands for the end of a line in a table cell until the page is Markdown; a character no page uses. */
	private const LINE_MARK = "\u{E0F2}";

	private static function linesApart(\DOMDocument $doc): void {
		$xp = new \DOMXPath($doc);
		$any = fn (array $l): string => '(self::' . implode(' or self::', $l) . ')';
		$list = fn (string $q, ?\DOMNode $in = null): array => iterator_to_array($xp->query($q, $in) ?: []);
		foreach ($list('//*[' . $any(self::BOXES) . ']') as $e) {   // 2.
			$box = $doc->createElement('div');
			while ($e->firstChild !== null) {
				$box->appendChild($e->firstChild);
			}
			$e->parentNode?->replaceChild($box, $e);
		}
		/** A block's words without the block, $mark on both sides. */
		$open = function (\DOMElement $e, string $mark) use ($doc): void {
			$e->parentNode?->insertBefore($doc->createTextNode($mark), $e);
			while ($e->firstChild !== null) {
				$e->parentNode?->insertBefore($e->firstChild, $e);
			}
			$e->parentNode?->replaceChild($doc->createTextNode($mark), $e);
		};
		// 3. cells of tables that stay tables; innermost first, so that an inner table is not opened
		foreach ($list('//*[self::td or self::th][not(.//table)][not(.//pre)]') as $cell) {
			foreach ($list('.//li', $cell) as $li) {
				$li->insertBefore($doc->createTextNode('• '), $li->firstChild);
				$open($li, self::LINE_MARK);
			}
			foreach (array_reverse($list('.//*[' . $any(['div', 'p', 'ul', 'ol', 'blockquote', 'br']) . ']', $cell)) as $e) {
				$open($e, self::LINE_MARK);
			}
		}
		// 4.
		foreach ($list('//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6 or self::a[not(.//h1 or .//h2 or .//h3 or .//h4 or .//h5 or .//h6 or .//table or .//ul or .//ol)]]') as $line) {
			if ($xp->evaluate('boolean(ancestor::td or ancestor::th)', $line)) {
				continue;
			}
			$had = false;
			foreach (array_reverse($list('.//*[self::div or self::p or self::br]', $line)) as $e) {
				$open($e, ' ');
				$had = true;
			}
			// the spaces put in at both ends go again: "[Words ](…)" is not marked as a link's words everywhere
			while ($had && $line->firstChild instanceof \DOMText && ($line->firstChild->data = ltrim($line->firstChild->data)) === '') {
				$line->removeChild($line->firstChild);
			}
			while ($had && $line->lastChild instanceof \DOMText && ($line->lastChild->data = rtrim($line->lastChild->data)) === '') {
				$line->removeChild($line->lastChild);
			}
		}
		// 1.
		$ends = 'boolean(self::*[' . $any(self::BLOCKS) . '] or descendant::*[' . $any(self::BLOCKS) . '] or self::figure or self::img or self::br)';
		foreach ($list('//*[' . $any(self::BLOCKS) . '][not(ancestor::td or ancestor::th or ancestor::a or ancestor::pre or ancestor::button)]') as $e) {
			$in = $e->parentNode instanceof \DOMElement ? $e->parentNode->nodeName : '';
			if (in_array($in, ['ul', 'ol', 'table', 'tbody', 'thead', 'tr'], true) || in_array($e->nodeName, ['ul', 'ol'], true) && $in === 'li') {
				continue;   // between the points of a list or the rows of a table is no loose text; a list below its point: the converter does that
			}
			$run = [];
			$words = false;
			for ($n = $e->previousSibling; $n !== null; $n = $n->previousSibling) {
				if ($n instanceof \DOMElement && $xp->evaluate($ends, $n)) {
					break;   // a line ends there already
				}
				$run[] = $n;
				$words = $words || trim($n->textContent, " \t\r\n\u{a0}") !== '';
			}
			if (!$words) {
				continue;
			}
			$box = $doc->createElement('div');
			$e->parentNode?->insertBefore($box, $e);
			foreach (array_reverse($run) as $n) {
				$box->appendChild($n);
			}
		}
	}

	/** The same for a piece of HTML. */
	private static function linesApartIn(string $html): string {
		$doc = new \DOMDocument();
		$prev = libxml_use_internal_errors(true);
		$ok = trim($html) !== '' && $doc->loadHTML('<?xml encoding="utf-8"?><div id="fundus-root">' . $html . '</div>', LIBXML_NOERROR | LIBXML_NOWARNING);
		libxml_clear_errors();
		libxml_use_internal_errors($prev);
		$root = $ok ? $doc->getElementById('fundus-root') : null;
		if ($root === null) {
			return $html;
		}
		self::linesApart($doc);
		$out = '';
		foreach ($root->childNodes as $c) {
			$out .= $doc->saveHTML($c);
		}
		return $out;
	}

	/** The marks of rule 3 as <br>, none at the ends of a cell. */
	private static function lineBreaks(string $md): string {
		$m = self::LINE_MARK;
		$md = preg_replace('/(?:[ \t\x{a0}]*' . $m . '[ \t\x{a0}]*)+/u', $m, $md) ?? $md;
		$md = preg_replace('/(^|\|)' . $m . '/mu', '$1 ', $md) ?? $md;
		$md = preg_replace('/' . $m . '(?=\||$)/mu', ' ', $md) ?? $md;
		return str_replace($m, '<br>', $md);
	}

	/** Stands between a number and its dot until the page is Markdown; a character no page uses. */
	private const NUM_MARK = "\u{E0F1}";

	/** Marks "7." or "7)" at the start of a text (rule 3); in code nothing. */
	private static function markNumbers(\DOMDocument $doc): void {
		foreach (iterator_to_array((new \DOMXPath($doc))->query('//body//text()[not(ancestor::pre or ancestor::code or ancestor::script or ancestor::style)]') ?: []) as $t) {
			/** @var \DOMText $t */
			if (preg_match('/^\s*\d{1,9}[.)](\s|$)/u', $t->data)) {
				$t->data = preg_replace('/^(\s*\d{1,9})(?=[.)])/u', '$1' . self::NUM_MARK, $t->data) ?? $t->data;
			}
		}
	}

	/** The mark becomes a backslash where the number begins a line, else it goes. */
	private static function numbersBack(string $md): string {
		$md = preg_replace('/^((?:[ \t]*(?:>|[-*+](?=[ \t])|\d+\.(?=[ \t])))*[ \t]*\d{1,9})' . self::NUM_MARK . '\\\\?/mu', '$1\\\\', $md) ?? $md;
		return str_replace(self::NUM_MARK, '', $md);
	}

	/** Words of a class or id that name a menu. */
	private const MENU_WORDS = ['nav', 'navbar', 'navi', 'navigation', 'menu', 'menubar', 'breadcrumb', 'breadcrumbs', 'sitemap'];

	/** Addresses of share and follow buttons. */
	private const SHARE = '#^(https?:)?//((www|m)\.)?(facebook\.com/(share|sharer|dialog)|(twitter|x)\.com/(share|intent)|wa\.me/|api\.whatsapp\.com/|whatsapp\.com/channel/|linkedin\.com/share|pinterest\.[a-z.]+/pin/create|t\.me/share|telegram\.me/share|xing\.com/(spi|social)|reddit\.com/submit|getpocket\.com/save|flipboard\.com/|google\.com/preferences/)|^(mailto:\?|whatsapp:)#i';

	/**
	 * Menus, page footer and share buttons go (rule 1). A heading inside a menu bar (the page's own title beside the
	 * breadcrumb) stays. If hardly anything is left, the page is made of links (a link collection): then all stays.
	 */
	private static function dropMenus(\DOMDocument $doc): void {
		$body = $doc->getElementsByTagName('body')->item(0);
		if (!$body instanceof \DOMElement) {
			return;
		}
		$xp = new \DOMXPath($doc);
		$inArticle = fn (\DOMElement $e): bool => (bool)$xp->evaluate('boolean(ancestor::main or ancestor::article)', $e);
		$drop = [];
		foreach (iterator_to_array($body->getElementsByTagName('*')) as $e) {
			/** @var \DOMElement $e */
			$tag = strtolower($e->tagName);
			if (in_array($tag, ['main', 'article', 'a', 'span', 'h1', 'h2', 'h3', 'img'], true) || $e->getElementsByTagName('main')->length > 0 || $e->getElementsByTagName('article')->length > 0) {
				continue;
			}
			$role = strtolower($e->getAttribute('role'));
			$words = preg_split('/[^a-z0-9]+/', strtolower($e->getAttribute('class') . ' ' . $e->getAttribute('id'))) ?: [];
			if ($tag === 'nav' || ($tag === 'footer' && !$inArticle($e)) || in_array($role, ['navigation', 'menu', 'menubar', 'contentinfo', 'search'], true)
				|| (array_intersect($words, self::MENU_WORDS) !== [] && self::linkShare($e) > 0.6)) {
				$drop[] = $e;
			}
		}
		$before = mb_strlen(self::plain($body->textContent));
		$gone = 0;
		foreach ($drop as $e) {
			if (!$xp->evaluate('boolean(ancestor::*[@data-fundus-menu])', $e)) {
				$e->setAttribute('data-fundus-menu', '1');
				$gone += mb_strlen(self::plain($e->textContent));
			}
		}
		$keep = $before - $gone < 200 && $body->getElementsByTagName('figure')->length === 0;
		foreach ($drop as $e) {
			$top = $e->hasAttribute('data-fundus-menu');
			$e->removeAttribute('data-fundus-menu');
			if ($keep || !$top || $e->parentNode === null) {
				continue;
			}
			foreach (iterator_to_array($e->getElementsByTagName('h1')) as $h) {
				$e->parentNode->insertBefore($h, $e);
			}
			$e->parentNode->removeChild($e);
		}
		self::dropShare($doc);
	}

	/** Part of an element's text that is links, 0 to 1. */
	private static function linkShare(\DOMElement $e): float {
		$all = mb_strlen(self::plain($e->textContent));
		$in = 0;
		foreach ($e->getElementsByTagName('a') as $a) {
			$in += mb_strlen(self::plain($a->textContent));
		}
		return $all === 0 ? 1.0 : $in / $all;
	}

	/** Share and follow buttons, and what held only them ("Folgen auf:"). */
	private static function dropShare(\DOMDocument $doc): void {
		foreach (iterator_to_array($doc->getElementsByTagName('a')) as $a) {
			/** @var \DOMElement $a */
			if (!preg_match(self::SHARE, trim($a->getAttribute('href'))) || $a->parentNode === null || mb_strlen(self::plain($a->textContent)) > 40) {
				continue;
			}
			$p = $a->parentNode;
			$p->removeChild($a);
			while ($p instanceof \DOMElement && in_array(strtolower($p->tagName), ['div', 'li', 'ul', 'span', 'section', 'p'], true) && $p->parentNode !== null
				&& mb_strlen(self::plain($p->textContent)) <= 20 && $p->getElementsByTagName('a')->length === 0 && $p->getElementsByTagName('img')->length === 0) {
				$up = $p->parentNode;
				$up->removeChild($p);
				$p = $up;
			}
		}
	}

	/**
	 * The pictures of a series back into the simplified page (rule 2): when at least six pictures of the page's content
	 * are missing in what Readability found, and it has less than half of them. Pictures that lead to other pages
	 * (teasers) do not count. Taken is the smallest part of the page with four fifths of them – with the captions.
	 */
	private static function withSeries(string $content, string $html, string $url): string {
		$load = function (string $h): \DOMDocument {
			$d = new \DOMDocument();
			$prev = libxml_use_internal_errors(true);
			$d->loadHTML('<?xml encoding="utf-8"?>' . $h, LIBXML_NOERROR | LIBXML_NOWARNING);
			libxml_clear_errors();
			libxml_use_internal_errors($prev);
			return $d;
		};
		$page = $load($html);
		self::dropMenus($page);
		$pics = [];
		foreach ($page->getElementsByTagName('img') as $img) {
			$src = self::bestSrc($img, $url);
			if ($src === '' || isset($pics[$src]) || self::isIcon($src) || preg_match('/logo/i', $src)
				|| ((int)$img->getAttribute('width') > 0 && (int)$img->getAttribute('width') < 200)) {
				continue;
			}
			for ($a = $img->parentNode; $a instanceof \DOMElement && strtolower($a->tagName) !== 'a'; $a = $a->parentNode);
			$to = $a instanceof \DOMElement ? trim($a->getAttribute('href')) : '';
			if ($to !== '' && !str_starts_with($to, '#') && stripos($to, 'javascript:') !== 0 && !preg_match('/\.(jpe?g|png|webp|gif|avif)([?#]|$)/i', $to)) {
				continue;
			}
			$pics[$src] = $img;
		}
		if (count($pics) < 6) {
			return $content;
		}
		$have = [];
		foreach ($load('<div>' . $content . '</div>')->getElementsByTagName('img') as $img) {
			$have[self::bestSrc($img, $url)] = true;
		}
		$there = count(array_intersect_key($pics, $have));
		if ($there * 2 >= count($pics) || count($pics) - $there < 6) {
			return $content;
		}
		// up from a picture in the middle until four fifths are inside
		$need = (int)ceil(count($pics) * 0.8);
		$box = array_values($pics)[intdiv(count($pics), 2)]->parentNode;
		while ($box instanceof \DOMElement) {
			$n = 0;
			foreach ($box->getElementsByTagName('img') as $img) {
				$n += in_array($img, $pics, true) ? 1 : 0;
			}
			if ($n >= $need) {
				break;
			}
			$box = $box->parentNode;
		}
		if (!$box instanceof \DOMElement) {
			return $content;
		}
		$series = (string)$page->saveHTML(strtolower($box->tagName) === 'body' || strtolower($box->tagName) === 'html' ? $page->getElementsByTagName('body')->item(0) : $box);
		$series = self::absoluteLinks(preg_replace('/^<body\b[^>]*>|<\/body>$/i', '', $series) ?? $series, $url);
		// an article with pictures between its paragraphs and teasers around it (telegraph, washingtonpost in the parser's own
		// test pages) is no series: the text found lies inside that part, or the part is mostly links or running text
		$text = self::plain($box->textContent);
		$start = mb_substr(self::plain(strip_tags($content)), 0, 60);
		if ($there > 0 || self::linkShare($box) > 0.25 || mb_strlen($text) > 1200 * count($pics) || ($start !== '' && str_contains($text, $start) && mb_strlen(self::plain(strip_tags($content))) > 1500)) {
			return $content;
		}
		// What was found stands in that part already, perhaps in another order (n-tv: heading and introduction below the
		// pictures): not a second time. Looked at piece by piece – 1.3.5.4 compared only the beginning in one go (1.3.5.5)
		$all = $known = 0;
		foreach (preg_split('/<[^>]+>/', $content) ?: [] as $piece) {
			$piece = self::plain(html_entity_decode($piece, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
			$all += mb_strlen($piece);
			$known += $piece !== '' && str_contains($text, $piece) ? mb_strlen($piece) : 0;
		}
		return $known >= $all * 0.8 ? $series : $content . $series;
	}

	/**
	 * A series shown twice (1.3.5.5, n-tv: all pictures one below the other, and the first ten again in the slide show the page
	 * builds from them): the second one goes. The same picture is one with the same caption AND the same running number
	 * ("Bild 3 von 35", "3/35") – "Foto: dpa" alone stands below many.
	 */
	private static function dropRepeated(\DOMDocument $doc): void {
		$seen = [];
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			/** @var \DOMElement $img */
			$box = $img->parentNode;
			while ($box instanceof \DOMElement && self::plain($box->textContent) === '' && $box->parentNode instanceof \DOMElement) {
				$box = $box->parentNode;
			}
			if (!$box instanceof \DOMElement || in_array(strtolower($box->tagName), ['body', 'html', 'main', 'article'], true) || $box->getElementsByTagName('img')->length !== 1) {
				continue;
			}
			$text = self::plain($box->textContent);
			if (!preg_match('/\b\d{1,3}\s*(?:von|of|\/)\s*\d{1,3}\b/iu', $text)) {
				continue;
			}
			if (isset($seen[$text])) {
				$box->parentNode?->removeChild($box);
			}
			$seen[$text] = true;
		}
	}

	/** Small signs of the page (share buttons, logos of services), no pictures of its content. */
	private static function isIcon(string $src): bool {
		return (bool)preg_match('#/[^/?]*icons?[^/?]*/[^?]*\.svg([?\#]|$)|/(icons?|sprite)[-_.\w]*\.svg([?\#]|$)#i', $src);
	}

	/** The complete page (no main-content detection): everything in <body> except scripts, menus and the like. */
	private static function full(string $html, string $url, ?callable $save): array {
		$body = self::bodyOf($html);
		$body = self::absoluteLinks($body, $url);
		$body = self::images($body, $url, $save);
		$conv = new \League\HTMLToMarkdown\HtmlConverter([
			'strip_tags' => true,
			'header_style' => 'atx',
			'remove_nodes' => 'script style noscript iframe form button svg template canvas',
			'hard_break' => false,
			'strip_placeholder_links' => true,
		]);
		$conv->getEnvironment()->addConverter(new \League\HTMLToMarkdown\Converter\TableConverter());
		$md = self::lineBreaks($conv->convert(self::linesApartIn($body)));
		$md = self::captionsApart($md);
		$md = self::joinTableRows($md);
		$md = self::plainEntities($md);
		$md = self::dropJunk($md);
		$md = preg_replace("/\n{3,}/", "\n\n", $md) ?? $md;
		$md = self::numbersBack($md);
		$title = self::titleOf($html);
		return ['title' => str_replace(self::NUM_MARK, '', $title), 'markdown' => trim($md), 'byline' => '', 'excerpt' => '', 'locked' => false, 'chars' => 0];
	}

	/**
	 * The HTML of a mail as Markdown (1.3.5.17; what a clip of a mail is: CollectService::collectMail). Not convert(): a mail is no article – nothing
	 * in it is a menu, an advert or a teaser to be left out, whatever its classes are called, and the text that is found is all of it.
	 * What goes: what the mail itself hides (the preview line newsletters put in front), counting pixels, tables that only lay out.
	 * $pic gets each picture's address (cid:…, https://…) and gives what stands in its place; null: the picture goes.
	 */
	public static function mail(string $html, callable $pic): string {
		$html = self::utf8($html);
		$doc = new \DOMDocument();
		$prev = libxml_use_internal_errors(true);
		$ok = trim($html) !== '' && $doc->loadHTML('<?xml encoding="utf-8"?>' . $html, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_COMPACT);
		libxml_clear_errors();
		libxml_use_internal_errors($prev);
		if (!$ok || $doc->documentElement === null) {
			return '';
		}
		$xp = new \DOMXPath($doc);
		foreach (iterator_to_array($xp->query('//script|//style|//title|//comment()|//*[@hidden]') ?: []) as $e) {
			$e->parentNode?->removeChild($e);
		}
		foreach (iterator_to_array($xp->query('//*[@style]') ?: []) as $e) {
			/** @var \DOMElement $e */
			if (preg_match('/display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all|(?<![\w-])(max-height|opacity)\s*:\s*0(px)?\s*(;|!|$)/i', $e->getAttribute('style'))) {
				$e->parentNode?->removeChild($e);
			}
		}
		// the signature where the mail program marks it (MailText, rule 2) – but not one inside the mail answered to
		$sig = '//*[contains(concat(" ",normalize-space(@class)," ")," gmail_signature ") or @data-smartmail="gmail_signature" or contains(@class,"moz-signature")'
			. ' or contains(@class,"protonmail_signature_block") or contains(@class,"tutanota_signature") or @id="Signature" or @id="signature" or @id="AppleMailSignature"'
			. ' or @id="ms-outlook-mobile-signature" or @id="ms-outlook-mobile-body-separator-line"][not(ancestor::blockquote)]';
		foreach (iterator_to_array($xp->query($sig) ?: []) as $e) {
			$e->parentNode?->removeChild($e);
		}
		self::plainCode($doc);
		self::dropSpacers($doc);
		// one cell in every row: a table that only lays out
		foreach ($doc->getElementsByTagName('table') as $t) {
			$most = 0;
			foreach ($t->getElementsByTagName('tr') as $tr) {
				$most = max($most, $xp->query('./td|./th', $tr)->length);
			}
			if ($most < 2) {
				$t->setAttribute('role', 'presentation');
			}
		}
		self::layoutTables($doc);
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			/** @var \DOMElement $img */
			$src = trim($img->getAttribute('src'));
			$to = $src === '' ? null : $pic(str_starts_with($src, '//') ? 'https:' . $src : $src);
			if ($to === null) {
				$img->parentNode?->removeChild($img);
				continue;
			}
			$alt = trim($img->getAttribute('alt'));
			foreach (iterator_to_array($img->attributes) as $a) {
				$img->removeAttribute($a->nodeName);
			}
			$img->setAttribute('src', $to);
			$img->setAttribute('alt', preg_match('/^\S+\.(jpe?g|png|gif|webp)$/i', $alt) ? '' : $alt);
		}
		// a link with nothing left in it (its picture is gone)
		foreach (iterator_to_array($xp->query('//a[not(.//img)]') ?: []) as $a) {
			if (trim($a->textContent, " \t\r\n\u{a0}") === '') {
				$a->parentNode?->removeChild($a);
			}
		}
		self::linesApart($doc);
		self::markNumbers($doc);
		$body = $doc->getElementsByTagName('body')->item(0) ?? $doc->documentElement;
		$out = '';
		foreach ($body->childNodes as $c) {
			$out .= $doc->saveHTML($c);
		}
		$conv = new \League\HTMLToMarkdown\HtmlConverter([
			'strip_tags' => true, 'header_style' => 'atx', 'hard_break' => false, 'strip_placeholder_links' => true,
			'remove_nodes' => 'script style noscript iframe object embed form button svg template canvas video audio',
		]);
		$conv->getEnvironment()->addConverter(new \League\HTMLToMarkdown\Converter\TableConverter());
		$md = self::lineBreaks($conv->convert($out));
		return trim(self::numbersBack(self::tidyLines(self::plainEntities(self::joinTableRows(self::captionsApart($md))))));
	}

	/** Words of a class or id that mark advertising, video players and other page furniture. */
	/** Area marks of boxes that point to other articles (only in data-area-like attributes, not in classes). */
	private const RELATED_WORDS = ['related', 'teaser', 'teasers', 'recommendation', 'recommendations', 'recommended'];

	private const JUNK_WORDS = ['ad', 'ads', 'adslot', 'adunit', 'advert', 'adverts', 'advertisement', 'werbung',
		'anzeige', 'sponsor', 'sponsored', 'promo', 'banner', 'outbrain', 'taboola', 'player', 'videoplayer'];

	/**
	 * A picture the page draws by script (heise: <a-img src="original 5760 px">, or an <img> that is
	 * only a placeholder) often has its plain twin right after it in <noscript>: the picture in the
	 * sizes the page shows (srcset). That twin is taken – the original can be many megabytes and
	 * then fails to load in time. The browser sends the twin as <i data-fundus-img data-src
	 * data-srcset> (a live page keeps <noscript> only as text). A custom image element without a
	 * twin but with a real picture inside (loaded by the page's script) gives that one.
	 */
	private static function fallbackImages(\DOMDocument $doc): void {
		$real = fn (string $v): bool => trim($v) !== '' && !str_starts_with(trim($v), 'data:');
		$isCustom = fn (\DOMElement $e): bool => str_contains($e->tagName, '-')
			&& in_array(substr(strrchr(strtolower($e->tagName), '-') ?: '', 1), ['img', 'image', 'picture'], true);
		$placeholder = function (\DOMElement $e) use ($real): bool {
			if (strtolower($e->tagName) !== 'img') {
				return false;
			}
			foreach (['src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src'] as $a) {
				if ($real($e->getAttribute($a))) {
					return false;
				}
			}
			return true;
		};
		$twins = [];
		foreach (iterator_to_array($doc->getElementsByTagName('noscript')) as $n) {
			$twins[] = $n;
		}
		foreach (iterator_to_array($doc->getElementsByTagName('i')) as $n) {
			if ($n->hasAttribute('data-fundus-img')) {
				$twins[] = $n;
			}
		}
		foreach ($twins as $n) {
			/** @var \DOMElement $n */
			$prev = $n->previousSibling;
			while ($prev !== null && !$prev instanceof \DOMElement) {
				$prev = $prev->previousSibling;
			}
			if (!$prev instanceof \DOMElement || $n->parentNode === null) {
				continue;
			}
			if (strtolower($n->tagName) === 'noscript') {
				$imgs = $n->getElementsByTagName('img');
				if ($imgs->length !== 1) {
					continue;
				}
				/** @var \DOMElement $t */
				$t = $imgs->item(0);
				$src = $t->getAttribute('src');
				$set = $t->getAttribute('srcset');
				$alt = $t->getAttribute('alt');
			} else {
				$src = $n->getAttribute('data-src');
				$set = $n->getAttribute('data-srcset');
				$alt = $n->getAttribute('data-alt');
			}
			if (!$real($src) && !$real($set)) {
				continue;
			}
			if (!$isCustom($prev) && !$placeholder($prev)) {
				continue;
			}
			$img = $doc->createElement('img');
			$img->setAttribute('src', $real($src) ? $src : '');
			if ($real($set)) {
				$img->setAttribute('srcset', $set);
			}
			$alt = $prev->getAttribute('alt') !== '' ? $prev->getAttribute('alt') : $alt;
			if ($alt !== '') {
				$img->setAttribute('alt', $alt);
			}
			if ($prev->hasAttribute('title')) {
				$img->setAttribute('title', $prev->getAttribute('title'));
			}
			$prev->parentNode?->replaceChild($img, $prev);
			$n->parentNode->removeChild($n);
		}
		// custom image elements left: a real picture inside (put there by the page's script) wins
		foreach (iterator_to_array($doc->getElementsByTagName('*')) as $e) {
			/** @var \DOMElement $e */
			if (!$isCustom($e) || $e->parentNode === null) {
				continue;
			}
			foreach ($e->getElementsByTagName('img') as $in) {
				/** @var \DOMElement $in */
				if (!$placeholder($in)) {
					if ($in->getAttribute('alt') === '' && $e->getAttribute('alt') !== '') {
						$in->setAttribute('alt', $e->getAttribute('alt'));
					}
					$e->parentNode->replaceChild($in, $e);
					break;
				}
			}
		}
	}

	/**
	 * Before the main content is looked for: custom image elements (heise: <a-img src=…>) become
	 * plain <img>; advertising, video players, menus and hidden parts go. Readability alone keeps
	 * an ad's picture and drops the article's title picture on such pages. The whole page ($full)
	 * keeps its navigation and side columns.
	 */
	/**
	 * One picture, several sizes: sites put the same picture twice into one teaser or figure (one for wide, one for
	 * narrow screens, the other hidden by CSS – e.g. SPIEGEL's "Mehr zum Thema"). An image is dropped when the next
	 * image follows with no text in between, has the same description (alt or title, long enough to be specific) and
	 * sits in the same link, list item, figure or picture. The larger one stays (declared width), else the first.
	 */
	private static function imageTwins(\DOMDocument $doc): void {
		$key = function (\DOMElement $i): string {
			$k = trim(preg_replace('/\s+/u', ' ', $i->getAttribute('alt') ?: $i->getAttribute('title')) ?? '');
			return mb_strlen($k) >= 12 ? mb_strtolower($k) : '';
		};
		// the links, list items, figures and pictures around an image (near ones only)
		$boxes = function (\DOMNode $n): array {
			$out = [];
			$p = $n->parentNode;
			for ($d = 0; $p instanceof \DOMElement && $d < 8; $d++, $p = $p->parentNode) {
				if (in_array(strtolower($p->tagName), ['a', 'li', 'figure', 'picture'], true)) {
					$out[] = $p;
				}
			}
			return $out;
		};
		$together = function (array $a, array $b): bool {
			foreach ($a as $x) {
				if (in_array($x, $b, true)) {
					return true;
				}
			}
			return false;
		};
		// the next node in document order after $n's own subtree
		$after = function (\DOMNode $n): ?\DOMNode {
			while ($n !== null && $n->nextSibling === null) {
				$n = $n->parentNode;
			}
			return $n?->nextSibling;
		};
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			/** @var \DOMElement $img */
			if ($img->parentNode === null || ($k = $key($img)) === '' || !($b = $boxes($img))) {
				continue;
			}
			// one picture may come three or four times (each size plus its <noscript> copy): go on until no twin follows
			while ($img->parentNode !== null) {
				// walk on to the next image; any text on the way ends the search
				$n = $after($img);
				$next = null;
				for ($steps = 0; $n !== null && $steps < 60; $steps++) {
					if ($n instanceof \DOMText) {
						if (trim($n->data) !== '') {
							break;
						}
						$n = $after($n);
						continue;
					}
					if ($n instanceof \DOMElement && strtolower($n->tagName) === 'img') {
						$next = $n;
						break;
					}
					// <noscript> copies (raw text here), scripts and the like are not visible text
					if ($n instanceof \DOMElement && in_array(strtolower($n->tagName), ['noscript', 'script', 'style', 'template'], true)) {
						$n = $after($n);
						continue;
					}
					$n = $n->firstChild ?? $after($n);
				}
				if (!$next instanceof \DOMElement || $key($next) !== $k || !$together($boxes($next), $b)) {
					break;
				}
				$w1 = (int)$img->getAttribute('width');
				$w2 = (int)$next->getAttribute('width');
				if ($w1 > 0 && $w2 > $w1) {
					$img->parentNode->removeChild($img);
					$img = $next;   // the larger one carries on
					$b = $boxes($img);
				} else {
					$next->parentNode->removeChild($next);
				}
			}
		}
	}

	public static function prepare(string $html, bool $full = false, string $url = ''): string {
		if (strlen($html) < 20 || !class_exists(\DOMDocument::class)) {
			return $html;
		}
		$doc = new \DOMDocument();
		$prev = libxml_use_internal_errors(true);
		$ok = $doc->loadHTML('<?xml encoding="utf-8"?>' . $html, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_COMPACT);
		libxml_clear_errors();
		libxml_use_internal_errors($prev);
		if (!$ok || $doc->documentElement === null) {
			return $html;
		}
		self::fallbackImages($doc);
		self::imageTwins($doc);
		self::embeddedTables($doc);
		self::dropConsentBoxes($doc, $url);
		if (!$full) {
			self::dropPromoBanners($doc, $url);
		}
		self::plainCode($doc);
		self::dropSpacers($doc);
		self::pullQuotes($doc);
		self::boxesToQuotes($doc);
		self::layoutTables($doc);
		if (!$full) {
			self::holdTables($doc);
		} else {
			self::$heldTables = [];
		}
		$drop = [];
		foreach (iterator_to_array($doc->getElementsByTagName('*')) as $e) {
			/** @var \DOMElement $e */
			$tag = strtolower($e->tagName);
			if (str_contains($tag, '-')) {
				$parts = preg_split('/-+/', $tag) ?: [];
				if (array_intersect($parts, ['ad', 'ads', 'video', 'player', 'audio', 'paternoster']) !== []) {
					$drop[] = $e;
					continue;
				}
				$src = trim($e->getAttribute('src') ?: $e->getAttribute('data-src'));
				if (in_array(end($parts), ['img', 'image', 'picture'], true) && $src !== '' && !str_starts_with($src, 'data:')) {
					$img = $doc->createElement('img');
					$img->setAttribute('src', $src);
					foreach (['srcset', 'alt', 'title'] as $a) {
						if ($e->hasAttribute($a)) {
							$img->setAttribute($a, $e->getAttribute($a));
						}
					}
					$e->parentNode?->replaceChild($img, $e);
					continue;
				}
			}
			if (in_array($tag, $full ? ['video', 'audio', 'dialog'] : ['video', 'audio', 'nav', 'aside', 'form', 'button', 'dialog', 'menu'], true)
				|| $e->hasAttribute('hidden')
				|| preg_match($full ? '/^(dialog|alertdialog)$/' : '/^(dialog|alertdialog|menu|menubar|navigation|banner|complementary)$/', strtolower($e->getAttribute('role')))
				|| ($tag === 'img' && preg_match('/\b(video|abspielen|play)\b/iu', $e->getAttribute('alt')))) {
				$drop[] = $e;
				continue;
			}
			$words = preg_split('/[^a-z0-9]+/', strtolower($e->getAttribute('class') . ' ' . $e->getAttribute('id'))) ?: [];
			if (array_intersect($words, self::JUNK_WORDS) !== [] && $tag !== 'body' && $tag !== 'html' && $tag !== 'main' && $tag !== 'article') {
				$drop[] = $e;
				continue;
			}
			// Teasers for other articles, named by the page's own area marks (SPIEGEL: data-area="related_articles",
			// "article_teaser>…", data-sara-component {"name":"related-articles"}): "Außerdem in dieser Ausgabe"
			if (!$full && $tag !== 'body' && $tag !== 'html' && $tag !== 'main') {
				$area = strtolower($e->getAttribute('data-area') . ' ' . $e->getAttribute('data-sara-component'));
				if ($area !== '' && array_intersect(preg_split('/[^a-z0-9]+/', $area) ?: [], self::RELATED_WORDS) !== []) {
					// with the box it sits in, when that holds little else (its title "Außerdem in dieser Ausgabe")
					$box = $e;
					$own = mb_strlen(trim($e->textContent));
					for ($p = $e->parentNode; $p instanceof \DOMElement && in_array(strtolower($p->tagName), ['div', 'section', 'aside'], true); $p = $p->parentNode) {
						if (mb_strlen(trim($p->textContent)) - $own > 80) {
							break;
						}
						$box = $p;
					}
					$drop[] = $box;
				}
			}
		}
		foreach ($drop as $e) {
			$e->parentNode?->removeChild($e);
		}
		// Portraits of the authors, avatars and small icons are no pictures of the article (t-online
		// shows the author's photo above the title picture – it became the clip's preview)
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			if (self::isPortrait($img)) {
				$a = $img->parentNode;
				$img->parentNode?->removeChild($img);
				// the author link around it is empty now: away too
				if ($a instanceof \DOMElement && strtolower($a->tagName) === 'a' && trim($a->textContent) === ''
					&& $a->getElementsByTagName('img')->length === 0) {
					$a->parentNode?->removeChild($a);
				}
			}
		}
		// A <span> holding paragraphs made of two line breaks (The Aviation Herald: the whole article in one
		// <span class="sitetext">, 1.2.3.2) is a block: as a span its first paragraph ran into the second
		$xp0 = new \DOMXPath($doc);
		foreach (iterator_to_array($xp0->query('//span[br[following-sibling::node()[not(self::text() and normalize-space(.)="")][1][self::br]]]') ?: []) as $span) {
			/** @var \DOMElement $span */
			$div = $doc->createElement('div');
			if ($span->hasAttribute('class')) {
				$div->setAttribute('class', $span->getAttribute('class'));
			}
			while ($span->firstChild) {
				$div->appendChild($span->firstChild);
			}
			$span->parentNode?->replaceChild($div, $span);
		}
		// A paragraph inside a <span> (Spiegel caption: <span>Foto: <p>Name</p></span>) breaks the
		// line in two – it is only a run of text there
		foreach (iterator_to_array((new \DOMXPath($doc))->query('//span//p') ?: []) as $p) {
			/** @var \DOMElement $p */
			$p->parentNode?->insertBefore($doc->createTextNode(' '), $p);
			while ($p->firstChild) {
				$p->parentNode?->insertBefore($p->firstChild, $p);
			}
			$p->parentNode?->removeChild($p);
		}
		// Headings built from parts – kicker and headline in their own spans ("…und teuer" +
		// "Mercedes-Benz …"): without a gap the words run together in title and text
		$xp = new \DOMXPath($doc);
		foreach (iterator_to_array($xp->query('//h1//*|//h2//*|//h3//*') ?: []) as $e) {
			$next = $e->nextSibling;
			if ($next instanceof \DOMElement && !in_array(strtolower($e->tagName), ['a', 'em', 'i', 'b', 'strong', 'sup', 'sub', 'br'], true)
				&& preg_match('/\S$/u', $e->textContent) && preg_match('/^[\p{L}\p{N}]/u', $next->textContent)) {
				$e->parentNode?->insertBefore($doc->createTextNode(' '), $next);
			}
		}
		if ($full) {
			self::dropMenus($doc);
		} else {
			self::dropShare($doc);
		}
		self::dropRepeated($doc);
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			if (self::isIcon($img->getAttribute('src'))) {
				$img->parentNode?->removeChild($img);
				continue;
			}
			// a file's name is no description ("2026-11-19T200609Z_3125903620_MRPRC20V…")
			$alt = trim($img->getAttribute('alt'));
			if (preg_match('/^\S+\.(jpe?g|png|gif|webp|avif)$/i', $alt) || (mb_strlen($alt) >= 16 && !preg_match('/\s/u', $alt) && preg_match('/\d/', $alt) && preg_match('/[_\-]/', $alt))) {
				$img->setAttribute('alt', '');
			}
		}
		// a caption made of parts, each a line of its own on the page: <span>… sein.</span><span>Bild 1 von 56</span> ran together
		foreach (iterator_to_array((new \DOMXPath($doc))->query('//span[preceding-sibling::node()[1][self::span]]') ?: []) as $e) {
			$prev = $e->previousSibling;
			if ($prev !== null && preg_match('/[.!?:"“”»)]$/u', $prev->textContent) && preg_match('/^[\p{L}\p{N}]/u', $e->textContent)) {
				$e->parentNode?->insertBefore(strtolower($e->parentNode->nodeName) === 'figcaption' ? $doc->createElement('br') : $doc->createTextNode(' '), $e);
			}
		}
		// <figure> and <figcaption> are blocks; the converter knows neither and wrote the next picture behind the caption
		foreach (['figcaption', 'figure'] as $t) {
			foreach (iterator_to_array($doc->getElementsByTagName($t)) as $e) {
				if ($e->getElementsByTagName('table')->length > 0 || (new \DOMXPath($doc))->evaluate('boolean(ancestor::a or ancestor::li or ancestor::td)', $e)) {
					continue;
				}
				$e->appendChild($doc->createElement('div'));   // an empty block at the end: what follows begins a new paragraph
			}
		}
		self::markNumbers($doc);
		$out = $doc->saveHTML($doc->documentElement);
		return is_string($out) && $out !== '' ? '<!DOCTYPE html>' . $out : $html;
	}

	/** A picture of an author, an avatar or an icon: small by its declared size, or in a byline / author link. */
	private static function isPortrait(\DOMElement $img): bool {
		$px = fn (string $a) => preg_match('/^\s*(\d+)\s*(px)?\s*$/i', $img->getAttribute($a), $m) ? (int)$m[1] : 0;   // not "100%"
		$w = $px('width');
		$h = $px('height');
		if (($w > 0 && $w <= 150) && ($h === 0 || $h <= 150) || ($h > 0 && $h <= 150 && $w === 0)) {
			return true;
		}
		$n = $img;
		for ($i = 0; $i < 8 && $n instanceof \DOMElement; $i++, $n = $n->parentNode) {
			$words = strtolower($n->getAttribute('class') . ' ' . $n->getAttribute('id') . ' ' . $n->getAttribute('rel') . ' ' . $n->getAttribute('itemprop'));
			if (preg_match('/(^|[^a-z])(author|authors|autor|autoren|byline|avatar|profile|profil)([^a-z]|$)/', $words)) {
				return true;
			}
			if (strtolower($n->tagName) === 'a' && preg_match('#/(author|autor|autoren|profil|profile)[/_-]#i', $n->getAttribute('href'))) {
				return true;
			}
		}
		return false;
	}

	/** At most this many pages of one article are put together. */
	public const MAX_PAGES = 10;

	/**
	 * Further pages of an article split into pages (Golem: "…-215690-2.html", others "?page=2",
	 * "/seite-2/"): links on the page whose address is this one plus a page number. Without
	 * such links: the link marked rel="next" (one page – the next one is asked again).
	 *
	 * @return array<string, string> address => link text (the page's heading, if the link has one)
	 */
	public static function pageLinks(string $html, string $url): array {
		$doc = new \DOMDocument();
		$prev = libxml_use_internal_errors(true);
		$ok = @$doc->loadHTML('<?xml encoding="utf-8"?>' . self::utf8($html), LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_COMPACT);
		libxml_clear_errors();
		libxml_use_internal_errors($prev);
		if (!$ok) {
			return [];
		}
		$self = strtok($url, '#') ?: $url;
		[$stem, $cur] = self::pageStem($self);
		$found = [];
		$next = null;
		foreach ($doc->getElementsByTagName('a') as $a) {
			/** @var \DOMElement $a */
			$href = trim($a->getAttribute('href'));
			if ($href === '' || str_starts_with($href, '#') || stripos($href, 'javascript:') === 0) {
				continue;
			}
			$abs = strtok(self::absolute(html_entity_decode($href, ENT_QUOTES | ENT_HTML5, 'UTF-8'), $self), '#') ?: '';
			if ($abs === '' || $abs === $self) {
				continue;
			}
			if (strtolower($a->getAttribute('rel')) === 'next') {
				$next ??= $abs;
			}
			[$s, $n] = self::pageStem($abs);
			if ($s === $stem && $n > $cur && $n <= $cur + self::MAX_PAGES) {
				$text = self::plain($a->textContent);
				if (!isset($found[$n]) || ($found[$n][1] === '' || preg_match('/^\d+$/', $found[$n][1])) && $text !== '' && !preg_match('/^\d+$/', $text)) {
					$found[$n] = [$abs, preg_match('/^\d+$|^(nächste|next|weiter)/iu', $text) ? '' : $text];
				}
			}
		}
		if ($found === [] && $next === null) {
			foreach ($doc->getElementsByTagName('link') as $l) {
				if (strtolower($l->getAttribute('rel')) === 'next' && trim($l->getAttribute('href')) !== '') {
					$next = strtok(self::absolute($l->getAttribute('href'), $self), '#') ?: null;
					break;
				}
			}
		}
		if ($found !== []) {
			ksort($found);
			$out = [];
			foreach ($found as [$u, $t]) {
				$out[$u] = $t;
			}
			return $out;
		}
		return $next !== null && $next !== $self ? [$next => ''] : [];
	}

	/**
	 * An address split into the part shared by all pages of an article and the page number
	 * (1 when it has none): "…-215690-2.html" → ["…-215690|.html", 2].
	 *
	 * @return array{0:string,1:int}
	 */
	public static function pageStem(string $u): array {
		$p = parse_url($u);
		$path = (string)($p['path'] ?? '');
		$query = (string)($p['query'] ?? '');
		$host = strtolower((string)($p['host'] ?? ''));
		$n = 1;
		// ?page=2 / &seite=3 / ?p=2
		if ($query !== '' && preg_match('/(^|&)(page|seite|p|pg)=(\d{1,2})(&|$)/i', $query, $m)) {
			$n = (int)$m[3];
			$query = trim(preg_replace('/(^|&)(page|seite|p|pg)=\d{1,2}(?=&|$)/i', '', $query) ?? $query, '&');
			$path = preg_replace('#(/?|\.[a-z0-9]{2,5})$#i', '|$1', $path, 1) ?? $path;
		} elseif (preg_match('#^(.*?)(?:[-_/](?:page|seite|teil)?[-_]?)(\d{1,2})(/?|\.[a-z0-9]{2,5})$#i', $path, $m)) {
			// …-2.html, …/seite-2/, …/page/2, …_2.htm (at most 2 digits: "…-215690.html" is an
			// article number, not a page)
			$n = (int)$m[2];
			$path = $m[1] . '|' . $m[3];
		} else {
			$path = preg_replace('#(/?|\.[a-z0-9]{2,5})$#i', '|$1', $path, 1) ?? $path;
		}
		return [$host . $path . '?' . $query, $n];
	}

	/** Content of the first <meta> with one of these names / properties. */
	/**
	 * Lines that hold only spaces (also non-breaking ones, from empty paragraphs of the page) become
	 * empty; a picture link keeps no spaces inside its brackets ("[ ![a](b) ](c)" → "[![a](b)](c)").
	 */
	public static function tidyLines(string $md): string {
		$md = preg_replace('/^[ \t\x{00A0}\x{2007}\x{202F}]+$/mu', '', $md) ?? $md;
		// an empty quote (a box with nothing left in it) on its own: gone
		$md = preg_replace('/(?<=\n\n)>[ \t\x{00A0}]*\n(?=\n)/u', '', $md) ?? $md;
		$md = preg_replace('/\[[ \t\x{00A0}]+(!\[[^\]\n]*\]\([^)\n]*\))[ \t\x{00A0}]+\]\(/u', '[$1](', $md) ?? $md;
		return preg_replace("/\n{3,}/", "\n\n", $md) ?? $md;
	}

	/**
	 * The author: what the page names in its head (meta "author"), unless that is only the site's
	 * own name ("heise online") – the main-text detection sometimes takes a site link for the byline.
	 */
	private static function byline(string $html, string $found): string {
		$meta = self::metaOf($html, ['author', 'article:author', 'parsely-author', 'sailthru.author']);
		$site = mb_strtolower(self::metaOf($html, ['og:site_name', 'application-name']));
		$isSite = fn (string $v): bool => $v === '' || preg_match('#^https?://#i', $v)
			|| ($site !== '' && (str_contains(mb_strtolower($v), $site) || str_contains($site, mb_strtolower($v))));
		foreach ([$meta, $found] as $v) {
			if (!$isSite($v)) {
				return $v;
			}
		}
		return $found !== '' ? $found : $meta;
	}

	private static function metaOf(string $html, array $names): string {
		$head = substr($html, 0, 300000);
		foreach ($names as $n) {
			$q = preg_quote($n, '/');
			if (preg_match('/<meta\b[^>]*\b(?:property|name)=["\']' . $q . '["\'][^>]*\bcontent=["\']([^"\']*)/i', $head, $m)
				|| preg_match('/<meta\b[^>]*\bcontent=["\']([^"\']*)["\'][^>]*\b(?:property|name)=["\']' . $q . '["\']/i', $head, $m)) {
				$v = trim(html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8'));
				if ($v !== '') {
					return $v;
				}
			}
		}
		return '';
	}

	/**
	 * The page's lead text and title picture (from its meta data) go first when the main content
	 * lacks them (returned as HTML to put first) – news pages keep both above the article body, where readability does not look.
	 */
	private static function leadIn(string $content, string $image, string $text, string $base): string {
		$top = '';
		$plain = self::plain(html_entity_decode(strip_tags($content), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
		$t = self::plain($text);
		if (mb_strlen($t) >= 40 && !str_contains($plain, mb_substr($t, 0, 40))) {
			$top .= '<p><em>' . htmlspecialchars($t, ENT_QUOTES) . '</em></p>';
		}
		if ($image !== '' && !str_starts_with($image, 'data:')) {
			$abs = self::absolute($image, $base);
			$file = strtolower(basename((string)parse_url($abs, PHP_URL_PATH)));
			$file = preg_replace('/\.[a-z0-9]+$/', '', $file) ?? $file;
			// Only real pictures count – not placeholders of lazy loading (they go later) – and the
			// file name only in a picture's addresses: in the text it is often just a word of the
			// article (Tagesspiegel: "…/merz.jpeg", and "Merz" is in the text).
			$known = false;
			$first = null;
			// Long codes in the og:image address (uuid or 16+ letters/digits) name the picture itself
			preg_match_all('/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|(?<![A-Za-z0-9])(?=[A-Za-z]*[0-9])(?=[0-9]*[A-Za-z])[A-Za-z0-9]{16,}(?![A-Za-z0-9])/i',
				(string)parse_url($abs, PHP_URL_PATH), $idm);
			$ids = array_values(array_unique(array_map('strtolower', $idm[0])));
			preg_match_all('/<img\b[^>]*>/i', $content, $tags, PREG_OFFSET_CAPTURE);
			foreach ($tags[0] as [$tag, $pos]) {
				preg_match_all('/\b(?:src|srcset|data-src|data-srcset|data-lazy-src|data-original)\s*=\s*["\']([^"\']*)/i', $tag, $at);
				$urls = implode(' ', array_filter($at[1], fn ($u) => trim($u) !== '' && !str_starts_with(trim($u), 'data:')));
				if ($urls === '') {
					continue;
				}
				$first ??= $pos;
				$urls = html_entity_decode($urls, ENT_QUOTES | ENT_HTML5, 'UTF-8');
				if ($file !== '' && stripos($urls, $file) !== false) {
					$known = true;
				}
				foreach ($ids as $idPart) {
					if (stripos($urls, $idPart) !== false) {
						$known = true;
					}
				}
			}
			// A picture near the start of the article is its title picture already (news sites
			// often give og:image another address or size than the picture on the page). Not when
			// the og:image has an id of its own (Spiegel: a long code in every size of a picture):
			// then only that id decides – an early picture without it is something else (Spiegel:
			// the cover of the magazine in an ad box).
			if ($first !== null && $ids === []) {
				$before = self::plain(html_entity_decode(strip_tags(substr($content, 0, $first)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
				$known = $known || mb_strlen($before) < 600;
			}
			if (!$known) {
				$top .= '<p><img src="' . htmlspecialchars($abs, ENT_QUOTES) . '" alt=""></p>';
			}
		}
		return $top;
	}

	/** Text right after a picture (its caption) on a line of its own. */
	/**
	 * The converter leaves "&amp;", "&quot;", "&nbsp;" … in the text ("Berlin &amp; Brandenburg"):
	 * readable characters instead. Not in code, and not "&lt;"/"&gt;" (there they keep text like
	 * "<b>" from becoming HTML). An "&" that would then start another entity stays "&amp;".
	 */
	private static function plainEntities(string $md): string {
		$parts = preg_split('/(```.*?```|`[^`\n]*`|\]\([^)\n]*\))/s', $md, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$md];
		foreach ($parts as $i => $part) {
			if ($i % 2 === 1) {
				continue;   // code, or a link's address
			}
			// "&amp;amp;" (encoded twice on the page) as well
			$part = preg_replace('/&amp;(?:amp;)+/i', '&amp;', $part) ?? $part;
			// an "&" from "&amp;" marked first: if a name like "lt;" follows, it must stay "&amp;"
			$part = preg_replace('/&(?:amp|#0*38|#x0*26);/i', "\x01", $part) ?? $part;
			$part = preg_replace_callback('/&(?:quot|apos|nbsp|#0*39|#x0*27|#0*160|#x0*a0|#0*34|#x0*22);/i', function ($m) {
				$c = html_entity_decode($m[0], ENT_QUOTES | ENT_HTML5, 'UTF-8');
				return $c === "\u{a0}" ? ' ' : $c;
			}, $part) ?? $part;
			$part = preg_replace('/\x01(?=[a-z][a-z0-9]{1,8};|#[0-9]{1,6};|#x[0-9a-f]{1,6};)/i', '&amp;', $part) ?? $part;
			$parts[$i] = str_replace("\x01", '&', $part);
		}
		return implode('', $parts);
	}

	private static function captionsApart(string $md): string {
		// Line by line: inside a quote (a text box) the new lines keep the quote mark
		return implode("\n", array_map(function (string $line): string {
			preg_match('/^((?:>[ \t]?)*)(.*)$/su', $line, $m);
			$pre = $m[1];
			$gap = "\n" . rtrim($pre) . "\n" . $pre;
			$rest = preg_replace('/\)(!\[)/', ')' . $gap . '$1', $m[2]) ?? $m[2];   // pictures one below the other
			// a picture right behind the end of a sentence or credit ("Foto: REUTERS![…") – not in a table row
			if (!str_starts_with(ltrim($m[2]), '|')) {
				$rest = preg_replace('/(?<=[\p{L}\p{N}.!?"“”»])(?=!\[[^\]\n]*\]\()/u', str_replace('$', '\\$', $gap), $rest) ?? $rest;
			}
			$rest = preg_replace('/(!\[[^\]\n]*\]\([^)\s]*+\))[ \t]*(?=[^\s!\[\]])/u', '$1' . str_replace('$', '\\$', $gap), $rest) ?? $rest;
			return $pre . $rest;
		}, explode("\n", $md)));
	}

	/** Relative link addresses → absolute (readability does this for the main content itself). */
	private static function absoluteLinks(string $html, string $base): string {
		return preg_replace_callback('/(<a\b[^>]*\bhref=)(["\'])([^"\']*)\2/i',
			fn ($m) => $m[1] . $m[2] . (str_starts_with($m[3], '#') || $m[3] === '' ? $m[3] : htmlspecialchars(self::absolute(html_entity_decode($m[3], ENT_QUOTES | ENT_HTML5, 'UTF-8'), $base), ENT_QUOTES)) . $m[2],
			$html) ?? $html;
	}

	/**
	 * The page says its article is only for subscribers (schema.org "isAccessibleForFree": false,
	 * which news sites set for search engines on paywalled articles).
	 */
	public static function locked(string $html): bool {
		return (bool)preg_match('/["\']?isAccessibleForFree["\']?\s*[:=]\s*["\']?(false|no)\b/i', $html)
			|| (bool)preg_match('/<meta\b[^>]*\b(?:name|property)=["\'](?:article:content_tier|og:article:content_tier)["\'][^>]*\bcontent=["\'](?:locked|metered)["\']/i', $html);
	}

	/**
	 * The teaser of a page from its meta data (title, lead text, title picture) – what a locked
	 * page shows everybody. Same shape as convert().
	 */
	public static function teaser(string $html, string $url, ?callable $saveImage = null): array {
		$html = self::utf8($html);
		$image = self::metaOf($html, ['og:image', 'twitter:image']);
		$text = self::metaOf($html, ['og:description', 'description', 'twitter:description']);
		$top = '';
		if (self::plain($text) !== '') {
			$top .= '<p><em>' . htmlspecialchars(self::plain($text), ENT_QUOTES) . '</em></p>';
		}
		if ($image !== '' && !str_starts_with($image, 'data:')) {
			$top .= '<p><img src="' . htmlspecialchars(self::absolute($image, $url), ENT_QUOTES) . '" alt=""></p>';
		}
		$conv = new \League\HTMLToMarkdown\HtmlConverter(['strip_tags' => true, 'header_style' => 'atx', 'hard_break' => false]);
		$md = $top === '' ? '' : trim($conv->convert(self::images($top, $url, $saveImage)));
		return ['title' => self::titleOf($html), 'markdown' => self::plainEntities($md), 'byline' => self::metaOf($html, ['author', 'article:author']),
			'excerpt' => self::plain($text), 'locked' => true, 'chars' => 0];
	}

	/** True when $a shares a word of 4+ letters with $b – or when $b is empty (nothing to compare). */
	private static function sharesWord(string $a, string $b): bool {
		$words = fn (string $s) => array_filter(preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($s)) ?: [], fn ($w) => mb_strlen($w) >= 4);
		$wb = $words($b);
		return $wb === [] || array_intersect($words($a), $wb) !== [];
	}

	/** Letters of real text in the Markdown (no pictures, links, the lead text) – how much article there is. */
	private static function textChars(string $md, string $lead): int {
		$t = preg_replace('/!\[[^\]]*\]\([^)]*\)|\]\([^)]*\)|^#.*$/mu', '', $md) ?? $md;
		$t = str_replace(self::plain($lead), '', self::plain($t));
		return mb_strlen(preg_replace('/[^\p{L}]+/u', '', $t) ?? '');
	}

	/**
	 * Removes what is not text: script code a page wrote as text (paragraphs full of {;}()=), and
	 * template placeholders like "__proto_headline__". Code blocks stay.
	 */
	public static function dropJunk(string $md): string {
		$parts = preg_split('/(\n{2,})/', $md, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$md];
		$fence = false;
		$out = [];
		foreach ($parts as $p) {
			if (preg_match('/^\n{2,}$/', $p)) {
				$out[] = $p;
				continue;
			}
			$fences = preg_match_all('/^\s*(```|~~~)/m', $p);
			$inCode = $fence || $fences > 0 || preg_match('/^( {4}|\t|\s*\|)/', $p);   // code, tables
			if ($fences % 2 === 1) {
				$fence = !$fence;
			}
			if (!$inCode) {
				$t = trim($p);
				if (preg_match('/^(\\\\?_){2}[\p{L}\p{N}\\\\_]+(\\\\?_){2}$/u', $t)) {
					continue;   // __proto_headline__
				}
				$len = mb_strlen($t);
				$code = preg_match_all('/[{};=()\[\]&|<>]/', $t);
				if ($len >= 60 && $code / $len > 0.08 && preg_match('/function\s*\(|=>|\)\s*\{|\}\s*\)|&&|\|\||;\s*\w+\s*=|var\s+\w|\w\(\w*,\w/', $t)
					&& !preg_match('/[.!?]["“”»«]?$/u', $t)) {
					continue;
				}
			}
			$out[] = $p;
		}
		return implode('', $out);
	}

	/**
	 * The page's meta data that describes it (og:/twitter:/article: tags, description, author) as
	 * HTML for a <head> – for pasted content, which lacks the head of its page.
	 */
	public static function metaTags(string $html): string {
		preg_match_all('/<meta\b[^>]*\b(?:property|name)=["\'](?:og:[\w:]+|twitter:[\w:]+|article:[\w:]+|description|author)["\'][^>]*>/i',
			substr(self::utf8($html), 0, 300000), $m);
		return implode("\n", array_unique($m[0]));
	}

	/**
	 * Tables embedded from Datawrapper (heise, Spiegel, Zeit …) are frames from another site – the
	 * page itself holds no data. Datawrapper publishes each table's data as a file next to it
	 * (…/dataset.csv): it is loaded and becomes a real table, with the frame's title above it.
	 */
	private static function embeddedTables(\DOMDocument $doc): void {
		if (self::$fetchText === null) {
			return;
		}
		$n = 0;
		$seen = [];
		// frames as delivered, and the markers the bookmarklet leaves in their place
		foreach (iterator_to_array((new \DOMXPath($doc))->query('//iframe|//*[@data-fundus-dw]') ?: []) as $f) {
			/** @var \DOMElement $f */
			$src = trim($f->getAttribute('data-fundus-dw') ?: $f->getAttribute('src') ?: $f->getAttribute('data-src'));
			if (!preg_match('#^(?:https?:)?//datawrapper\.dwcdn\.net/([A-Za-z0-9]{4,8})(?:/(\d+))?/?#', $src, $m) || $n >= self::MAX_TABLES) {
				continue;
			}
			if (isset($seen[$m[1]])) {
				$f->parentNode?->removeChild($f);   // the same table twice (frame and fallback)
				continue;
			}
			$seen[$m[1]] = true;
			$n++;
			[$ver, $page] = self::chartNow($m[1], $m[2] ?? '');
			try {
				$csv = (string)(self::$fetchText)('https://datawrapper.dwcdn.net/' . $m[1] . '/' . $ver . '/dataset.csv');
			} catch (\Throwable $e) {
				$csv = '';
			}
			$rows = self::csvRows($csv);
			$title = trim(html_entity_decode($f->getAttribute('data-title') ?: $f->getAttribute('title'), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
			if ($title === '' || preg_match('/^(?:datawrapper|chart|table|embed|iframe)$/i', $title)) {
				$title = preg_match('#<title[^>]*>(.*?)</title>#is', $page, $t) ? trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($t[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '') : '';
			}
			$wrap = $doc->createElement('div');
			if (count($rows) < 2 || count($rows) > self::MAX_ROWS) {   // a line of a thousand points is a drawing: its picture, title and source are in it
				$img = $doc->createElement('img');
				$img->setAttribute('src', 'https://datawrapper.dwcdn.net/' . $m[1] . '/full.png');
				$img->setAttribute('alt', $title);
				$fig = $doc->createElement('figure');
				$fig->appendChild($img);
				$wrap->appendChild($fig);
				self::inPlaceOf($f, $wrap);
				continue;
			}
			if ($title !== '') {
				$pEl = $doc->createElement('p');
				$st = $doc->createElement('strong');
				$st->appendChild($doc->createTextNode($title));
				$pEl->appendChild($st);
				$wrap->appendChild($pEl);
			}
			$table = $doc->createElement('table');
			$head = $doc->createElement('thead');
			$tr = $doc->createElement('tr');
			foreach ($rows[0] as $c) {
				$th = $doc->createElement('th');
				$th->appendChild($doc->createTextNode($c));
				$tr->appendChild($th);
			}
			$head->appendChild($tr);
			$table->appendChild($head);
			$body = $doc->createElement('tbody');
			foreach (array_slice($rows, 1) as $row) {
				$tr = $doc->createElement('tr');
				foreach ($row as $c) {
					$td = $doc->createElement('td');
					$td->appendChild($doc->createTextNode($c));
					$tr->appendChild($td);
				}
				$body->appendChild($tr);
			}
			$table->appendChild($body);
			$wrap->appendChild($table);
			self::inPlaceOf($f, $wrap);
		}
	}

	/** The frame often waits behind a consent box ("Empfohlener redaktioneller Inhalt", heise: <a-opt-in>…<noscript><iframe>): $new takes the place of the whole box. */
	private static function inPlaceOf(\DOMElement $f, \DOMElement $new): void {
		$target = $f;
		for ($p = $f->parentNode; $p instanceof \DOMElement && strtolower($p->tagName) !== 'body'; $p = $p->parentNode) {
			$pt = strtolower($p->tagName);
			if ($pt === 'noscript' || str_contains($pt, 'opt-in') || preg_match('/(^|[\s_-])(opt-?in|consent|embed-consent)([\s_-]|$)/i', $p->getAttribute('class'))) {
				$target = $p;
			}
		}
		// boxes around it that hold nothing else go with it: one is called "widget" (n-tv), and the search for the article throws such away with all there is in it
		for ($p = $target->parentNode; $p instanceof \DOMElement && in_array(strtolower($p->tagName), ['div', 'figure', 'section', 'aside', 'span'], true); $p = $p->parentNode) {
			$media = fn (string $in): int => (new \DOMXPath($p->ownerDocument))->query($in . 'img|' . $in . 'iframe|' . $in . 'video', $in === './/' ? $p : $target)->length;
			if (trim($p->textContent) !== trim($target->textContent) || $media('.//') > $media('descendant-or-self::')) {
				break;
			}
			$target = $p;
		}
		$target->parentNode?->replaceChild($new, $target);
	}

	/**
	 * A Datawrapper address may leave out the version (n-tv, 1.3.6.58, Jo: the table was missing in the clip): then the page there leads on to the one of now – by a
	 * line in its head, which no client follows. Assuming version 1 instead fetched nothing. @return array{0:string,1:string} the version, and the chart's page
	 */
	private static function chartNow(string $id, string $ver): array {
		$at = 'https://datawrapper.dwcdn.net/' . $id . '/';
		$get = function (string $u): string {
			try {
				return (string)(self::$fetchText)($u);
			} catch (\Throwable $e) {
				return '';
			}
		};
		$page = '';
		if ($ver === '') {
			$page = $get($at);
			$ver = preg_match('#' . $id . '\\\\?/(\d+)(?!\d)#', $page, $m) || preg_match('#(?:url=|href\s*=\s*["\'])(?:\./|\.\./)?(\d+)/#i', $page, $m) || preg_match('/publicVersion\W{1,6}(\d+)/', $page, $m) ? $m[1] : '1';
		}
		return [$ver, stripos($page, '<title') !== false && stripos($page, 'http-equiv="refresh"') === false ? $page : $get($at . $ver . '/')];
	}

	/**
	 * Rows of a Datawrapper data file (tabs, semicolons or commas; cells may hold a little HTML,
	 * e.g. a grey unit line). Empty columns at the end go; all rows get the same width.
	 *
	 * @return list<list<string>>
	 */
	private static function csvRows(string $csv): array {
		$csv = str_replace(["\r\n", "\r"], "\n", trim(self::utf8($csv), "\xEF\xBB\xBF \n"));
		if ($csv === '' || stripos(substr($csv, 0, 200), '<html') !== false) {
			return [];
		}
		$first = strtok($csv, "\n") ?: '';
		$sep = substr_count($first, "\t") > 0 ? "\t" : (substr_count($first, ';') > substr_count($first, ',') ? ';' : ',');
		$rows = [];
		$fh = fopen('php://memory', 'r+');
		fwrite($fh, $csv);
		rewind($fh);
		while (($r = fgetcsv($fh, 0, $sep, '"', '')) !== false) {
			$rows[] = array_map(function ($c) {
				$c = preg_replace('#<br\s*/?>#i', ' ', (string)$c) ?? (string)$c;
				$c = html_entity_decode(strip_tags($c), ENT_QUOTES | ENT_HTML5, 'UTF-8');
				$c = preg_replace('/\s+/u', ' ', $c) ?? $c;
				$c = preg_replace('/\]\s*(?=\S)/u', '] ', $c) ?? $c;
				return trim(preg_replace('/(\S)\[/u', '$1 [', $c) ?? $c);
			}, $r);
			if (count($rows) > 500) {
				break;
			}
		}
		fclose($fh);
		$rows = array_values(array_filter($rows, fn ($r) => implode('', $r) !== ''));
		$width = 0;
		foreach ($rows as $r) {
			for ($i = count($r); $i > 0 && $r[$i - 1] === ''; $i--) {
			}
			$width = max($width, $i);
		}
		return array_map(fn ($r) => array_pad(array_slice($r, 0, $width), $width, ''), $rows);
	}

	/**
	 * Consent boxes that are left ("Empfohlener redaktioneller Inhalt – mit Ihrer Zustimmung wird hier
	 * … geladen"): what they hold is not in the page, a clip cannot show it. Embedded tables were
	 * already put in their place. Also empty table rows (spacers) – they cut a Markdown table apart.
	 */
	private static function dropConsentBoxes(\DOMDocument $doc, string $url = ''): void {
		$xp = new \DOMXPath($doc);
		// Recognised by their wording (1.2.3.11, Jo: Spiegel's "Empfohlener externer Inhalt" came into the
		// clip as plain text, as if it were part of the article): the smallest part holding the heading
		// and the consent sentence
		$heads = '/^\s*(Empfohlener (externer|redaktioneller) Inhalt|Externer Inhalt|Recommended (external|editorial) content)\s*$/iu';
		$consent = '/einverstanden, dass|Zustimmung jederzeit|externe Inhalte angezeigt|I agree|consent to/iu';
		foreach (iterator_to_array($xp->query('//text()[contains(., "mpfohlener") or contains(., "xterner Inhalt") or contains(., "ecommended")]') ?: []) as $t) {
			if (!preg_match($heads, $t->nodeValue ?? '')) {
				continue;
			}
			for ($e = $t->parentNode; $e instanceof \DOMElement && strtolower($e->tagName) !== 'body'; $e = $e->parentNode) {
				$text = $e->textContent;
				if (mb_strlen($text) > 1500) {
					break;
				}
				if (preg_match($consent, $text)) {
					if ($e->parentNode !== null) {
						self::markEmbed($doc, $e, $url);
					}
					break;
				}
			}
		}
		$q = '//*[contains(local-name(), "opt-in") or contains(concat(" ", normalize-space(@class), " "), " opt-in ")'
			. ' or contains(@class, "opt-in__") or contains(@class, "embed-consent") or contains(@class, "consent-box")]';
		foreach (iterator_to_array($xp->query($q) ?: []) as $e) {
			/** @var \DOMElement $e */
			if ($e->parentNode === null || $e->getElementsByTagName('table')->length > 0 || $e->hasAttribute('data-fundus-dw')) {
				continue;
			}
			// the outermost box only (its parts were found too)
			for ($p = $e->parentNode; $p instanceof \DOMElement; $p = $p->parentNode) {
				if (str_contains(strtolower($p->tagName), 'opt-in') || preg_match('/(^|\s)opt-in(\s|$)/', $p->getAttribute('class'))) {
					continue 2;
				}
			}
			self::markEmbed($doc, $e, $url);
		}
		foreach (iterator_to_array($doc->getElementsByTagName('tr')) as $tr) {
			/** @var \DOMElement $tr */
			if (trim(str_replace("\xC2\xA0", ' ', $tr->textContent)) === '' && $tr->getElementsByTagName('img')->length === 0) {
				$tr->parentNode?->removeChild($tr);
			}
		}
	}

	/**
	 * A consent box in place of an embedded piece (a video, a post) becomes a short note in the clip
	 * (1.2.3.11): what it was, from where, and a link to it – the piece itself is not in the page:
	 * "> **Externer Inhalt: YouTube** – nicht im Clip enthalten. [Im Original ansehen](…)". The link is the
	 * embedded piece's own address when the box carries one (any attribute, a template), else the article.
	 */
	private static function markEmbed(\DOMDocument $doc, \DOMElement $e, string $url): void {
		$text = trim(preg_replace('/\s+/u', ' ', $e->textContent) ?? '');
		// the wrappers around nothing but the box go with it: the note stands among the paragraphs
		// (a lone note in an empty wrapper is taken for page furniture and left out of the clip)
		// – also the parts of the embed beside it (Spiegel: the video in a <template>, a hidden "revoke" line):
		// visible text only a little more, no paragraph of the article
		$vis = static function (\DOMElement $n): int {
			$t = $n->textContent;
			foreach (['style', 'script', 'template', 'noscript'] as $tag) {
				foreach ($n->getElementsByTagName($tag) as $x) {
					$t = str_replace($x->textContent, '', $t);
				}
			}
			return mb_strlen(trim(preg_replace('/\s+/u', ' ', $t) ?? ''));
		};
		$own = $vis($e);
		for ($p = $e->parentNode; $p instanceof \DOMElement && !in_array(strtolower($p->tagName), ['body', 'article', 'main'], true)
			&& $p->getElementsByTagName('p')->length === $e->getElementsByTagName('p')->length
			&& $p->getElementsByTagName('h2')->length === $e->getElementsByTagName('h2')->length && $vis($p) <= $own + 400; $p = $p->parentNode) {
			$e = $p;
		}
		$de = (bool)preg_match('/[äöüß]|Inhalt|Zustimmung|einverstanden/iu', $text);
		$from = '';
		if (preg_match('/(?:Inhalt|content)\s+(?:von|from)\s+([A-Z][\w.+-]*(?:\s[A-Z][\w.+-]*)?)/u', $text, $m)) {
			$from = rtrim($m[1], '.,');
		}
		// the piece's own address, if the box carries it somewhere (not the privacy page or a consent link)
		$link = '';
		$html = $doc->saveHTML($e) ?: '';
		if (preg_match_all('#https?:(?:\\\\?/){2}[^\s"\'<>\\\\]+#i', html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8'), $all)) {
			foreach ($all[0] as $u) {
				$u = str_replace('\\/', '/', $u);
				if (preg_match('#(youtube(-nocookie)?\.com/(embed/|watch|shorts/)|youtu\.be/|vimeo\.com/|twitter\.com/|//x\.com/|instagram\.com/|tiktok\.com/|facebook\.com/|spotify\.com/|soundcloud\.com/|bsky\.app/|mastodon|datawrapper\.de|datawrapper\.dwcdn|flourish\.studio|podigee|apple\.com/.*podcast)#i', $u)
					&& !preg_match('#datenschutz|privacy|/consent|cookie-?(policy|richtlinie|hinweis)#i', $u)) {
					$link = preg_replace('#youtube(-nocookie)?\.com/embed/([\w-]+).*#i', 'youtube.com/watch?v=$2', $u) ?? $u;
					// without the services' tracking parts (utm_…, ig_rid; 1.2.3.22)
					do {
						$was = $link;
						$link = preg_replace('#([?&])(?:utm_[a-z]+|ig_rid|igsh|si|fbclid)=[^&\#]*&?#i', '$1', $link) ?? $link;
					} while ($link !== $was);
					$link = rtrim($link, '?&');
					if ($from === '' && preg_match('#//(?:www\.)?([a-z0-9-]+)\.#i', $link, $h)) {
						$from = ['youtube' => 'YouTube', 'youtu' => 'YouTube', 'twitter' => 'X', 'x' => 'X', 'instagram' => 'Instagram', 'tiktok' => 'TikTok', 'vimeo' => 'Vimeo',
							'facebook' => 'Facebook', 'spotify' => 'Spotify', 'soundcloud' => 'SoundCloud', 'bsky' => 'Bluesky', 'datawrapper' => 'Datawrapper'][strtolower($h[1])] ?? '';
					}
					break;
				}
			}
		}
		// the piece's own title (Spiegel: the video's frame carries it)
		$title = '';
		foreach ($e->getElementsByTagName('iframe') as $f) {
			$title = trim(preg_replace('/\s+/u', ' ', $f->getAttribute('title')) ?? '');
			if ($title !== '') {
				break;
			}
		}
		if ($title === '') {
			// Fundus+ notes it on the element around the frame it drops (1.2.3.22)
			$xp = new \DOMXPath($doc);
			foreach ($xp->query('descendant-or-self::*[@data-fundus-embed-title]', $e) ?: [] as $f) {
				$title = trim(preg_replace('/\s+/u', ' ', $f->getAttribute('data-fundus-embed-title')) ?? '');
				if ($title !== '') {
					break;
				}
			}
		}
		$q = $doc->createElement('blockquote');
		$pEl = $doc->createElement('p');
		$st = $doc->createElement('strong');
		$st->appendChild($doc->createTextNode(($de ? 'Externer Inhalt' : 'External content') . ($from !== '' ? ': ' . $from : '')));
		$pEl->appendChild($st);
		if ($title !== '') {
			$pEl->appendChild($doc->createTextNode($de ? ' – „' . $title . '“' : ' – “' . $title . '”'));
		}
		$pEl->appendChild($doc->createTextNode($de ? ' – nicht im Clip enthalten. ' : ' – not in the clip. '));
		$target = $link !== '' ? $link : $url;
		if ($target !== '') {
			$a = $doc->createElement('a');
			$a->setAttribute('href', $target);
			$a->appendChild($doc->createTextNode($de ? ($link !== '' ? 'Im Original ansehen' : 'Im Artikel ansehen') : ($link !== '' ? 'View the original' : 'View in the article')));
			$pEl->appendChild($a);
		}
		$q->appendChild($pEl);
		$q->setAttribute('data-fundus-embed', '1');
		$e->parentNode?->replaceChild($q, $e);
	}

	/**
	 * A Markdown table broken by blank lines between its rows (one row per paragraph) is put
	 * together again – only rows with the same number of cells as the table above.
	 */
	public static function joinTableRows(string $md): string {
		$lines = explode("\n", $md);
		$out = [];
		$cells = fn (string $l) => substr_count(preg_replace('/\\\\\|/', '', $l) ?? $l, '|');
		for ($i = 0, $n = count($lines); $i < $n; $i++) {
			$l = $lines[$i];
			if (trim($l) === '' && $out !== [] && str_starts_with(ltrim(end($out)), '|')) {
				$j = $i;
				while ($j < $n && trim($lines[$j]) === '') {
					$j++;
				}
				if ($j < $n && str_starts_with(ltrim($lines[$j]), '|') && $cells($lines[$j]) === $cells(end($out))) {
					$i = $j - 1;   // skip the blank lines
					continue;
				}
			}
			$out[] = $l;
		}
		return implode("\n", $out);
	}

	/**
	 * Promotion inside the article: a picture that is nothing but a link to another page carrying
	 * campaign tracking (wt_mc=, utm_…, affiliate…, campaign) – a newsletter or subscription banner.
	 * Pictures of the article link to the picture itself or carry no such tracking.
	 */
	private static function dropPromoBanners(\DOMDocument $doc, string $url = ''): void {
		$base = static fn (string $h): string => (string)preg_replace('/^www\d*\./', '', strtolower($h));
		$host = $base((string)parse_url($url, PHP_URL_HOST));
		foreach (iterator_to_array($doc->getElementsByTagName('a')) as $a) {
			/** @var \DOMElement $a */
			$href = html_entity_decode($a->getAttribute('href'), ENT_QUOTES | ENT_HTML5, 'UTF-8');
			if ($a->parentNode === null || $a->getElementsByTagName('img')->length === 0 || trim($a->textContent) !== '') {
				continue;
			}
			$path = (string)parse_url($href, PHP_URL_PATH);
			if (preg_match('/\.(jpe?g|png|gif|webp|avif|svg)(\?|$)/i', $path)) {
				continue;   // a picture linked to its large version
			}
			$q = (string)parse_url($href, PHP_URL_QUERY);
			// a tracked advertising link
			$ad = $q !== '' && preg_match('/(^|&)(wt_mc|wt_zmc|utm_[a-z]+|affiliate[a-z_]*|campaign|cmp|ito)=/i', $q);
			// the site advertising itself: a picture linked to its own start or section page
			// ("Mehr von c't Magazin" → heise.de/ct)
			$own = $host !== '' && $base((string)parse_url($href, PHP_URL_HOST)) === $host
				&& count(array_filter(explode('/', $path), fn ($s) => $s !== '')) <= 1;
			if ($ad || $own) {
				$a->parentNode->removeChild($a);
			}
		}
	}

	/** Tables taken out for the main-content detection (prepare), put back afterwards. */
	private static array $heldTables = [];

	/**
	 * Tables that only lay the page out (1.2.3.2, Jo: The Aviation Herald builds the whole page from
	 * tables – the clip became one giant table row, navigation buttons, ads and comments in it) are
	 * taken apart: each cell becomes a plain block, so the main-content detection finds the article
	 * and the buttons go like on any other page. A table is a layout table when the page says so
	 * (role="presentation"), when it holds another table, or when it has no head cells or caption and
	 * a cell holds a long text (over 500 letters) or boxes, forms or headings of its own. Tables of data (head cells, short cells) stay.
	 */
	private static function layoutTables(\DOMDocument $doc): void {
		$layout = function (\DOMElement $t): bool {
			$role = strtolower(trim($t->getAttribute('role')));
			if ($role === 'presentation' || $role === 'none') {
				return true;
			}
			if ($t->getElementsByTagName('table')->length > 0) {
				return true;
			}
			if ($t->getElementsByTagName('th')->length > 0 || $t->getElementsByTagName('caption')->length > 0
				|| $t->getElementsByTagName('thead')->length > 0) {
				return false;
			}
			foreach ($t->getElementsByTagName('td') as $td) {
				/** @var \DOMElement $td */
				if (mb_strlen(trim(preg_replace('/\s+/u', ' ', $td->textContent) ?? '')) > 500) {
					return true;
				}
				// not <p> or lists: shops and wikis put those in cells of real tables
				foreach (['div', 'form', 'hr', 'h1', 'h2', 'h3'] as $block) {
					if ($td->getElementsByTagName($block)->length > 0) {
						return true;
					}
				}
			}
			return false;
		};
		// decided first for all (an outer table holds the inner ones until it is taken apart)
		$apart = array_values(array_filter(iterator_to_array($doc->getElementsByTagName('table')), $layout));
		foreach ($apart as $t) {
			/** @var \DOMElement $t */
			if ($t->parentNode === null) {
				continue;
			}
			$box = $doc->createElement('div');
			foreach (iterator_to_array($t->getElementsByTagName('tr')) as $tr) {
				/** @var \DOMElement $tr */
				$own = $tr;
				for ($p = $tr->parentNode; $p instanceof \DOMElement && strtolower($p->tagName) !== 'table'; $p = $p->parentNode);
				if ($p !== $t) {
					continue;   // a row of an inner table: goes with that one
				}
				foreach (iterator_to_array($own->childNodes) as $cell) {
					if (!$cell instanceof \DOMElement || !in_array(strtolower($cell->tagName), ['td', 'th'], true)) {
						continue;
					}
					$div = $doc->createElement('div');
					while ($cell->firstChild) {
						$div->appendChild($cell->firstChild);
					}
					$box->appendChild($div);
				}
			}
			// what stood in the table outside rows (a form wrapped around cells)
			$t->parentNode->replaceChild($box, $t);
		}
	}

	/**
	 * Tables wait outside while the main content is looked for: a big table (a test table full of
	 * commas) otherwise counts as the article, and the text around it – even its title and head
	 * row – was dropped. A short marker keeps its place.
	 */
	private static function holdTables(\DOMDocument $doc): void {
		self::$heldTables = [];
		foreach (iterator_to_array($doc->getElementsByTagName('table')) as $t) {
			/** @var \DOMElement $t */
			if ($t->parentNode === null) {
				continue;
			}
			for ($p = $t->parentNode; $p instanceof \DOMElement; $p = $p->parentNode) {
				if (strtolower($p->tagName) === 'table') {
					continue 2;   // inside another table: goes with it
				}
			}
			$n = count(self::$heldTables);
			self::$heldTables[$n] = (string)$doc->saveHTML($t);
			// a little of the table's text, so the marker counts like a paragraph of the article
			$m = $doc->createElement('p');
			$m->appendChild($doc->createTextNode('FUNDUSTABLE' . $n . 'X ' . mb_substr(trim(preg_replace('/\s+/u', ' ', $t->textContent) ?? ''), 0, 300, 'UTF-8')));
			$t->parentNode->replaceChild($m, $t);
		}
	}

	/** Puts the tables held by holdTables() back in place of their markers. */
	private static function tablesBack(string $html): string {
		if (self::$heldTables === []) {
			return $html;
		}
		$out = preg_replace_callback('#<p\b[^>]*>\s*FUNDUSTABLE(\d+)X.*?</p>#su', fn ($m) => self::$heldTables[(int)$m[1]] ?? '', $html) ?? $html;
		$out = preg_replace('#FUNDUSTABLE\d+X#', '', $out) ?? $out;   // a marker that lost its paragraph
		self::$heldTables = [];
		return $out;
	}

	/** Class words that mark a text box beside the article ("Wie diese Geschichte entstanden ist"). */
	private const BOX_WORDS = ['box', 'infobox', 'kasten', 'infokasten', 'textbox', 'factbox', 'faktenbox', 'callout',
		'infoblock', 'hinweis', 'notice', 'note', 'highlight', 'background', 'hintergrund', 'explainer', 'info'];
	/** …and words that mark boxes that are no text: links, authors, sharing, ads. */
	private const NOBOX_WORDS = ['sidebar', 'related', 'teaser', 'teasers', 'nav', 'navigation', 'menu', 'comment', 'comments',
		'newsletter', 'author', 'autor', 'share', 'social', 'footer', 'header', 'paywall', 'login', 'consent', 'cookie',
		'publish', 'meta', 'tags', 'breadcrumb', 'search', 'gallery', 'video', 'audio', 'podcast', 'toc',
		'abo', 'subscription', 'subscribe', 'plus', 'premium', 'offer', 'upsell', 'promo', 'ad', 'ads', 'anzeige',
		// the running text itself, only styled (SPIEGEL: "RichText RichText--highlight" holds a whole interview)
		'richtext'];

	/**
	 * Code blocks as plain text: pages colour their code with a <span> per word (syntax highlighting);
	 * the Markdown converter kept those tags inside the code block ("<span>function</span> …", ZeroBrane,
	 * 1.0.4.29). Each <pre> gets just its text, in a <code> carrying the language when the page names it
	 * (class language-lua / lang-lua / highlight-source-lua on the block or a wrapper), for a ```lua fence.
	 */
	private static function plainCode(\DOMDocument $doc): void {
		foreach (iterator_to_array($doc->getElementsByTagName('pre')) as $pre) {
			/** @var \DOMElement $pre */
			$lang = '';
			for ($n = $pre->getElementsByTagName('code')->item(0) ?? $pre, $i = 0; $n instanceof \DOMElement && $i < 5; $n = $n->parentNode, $i++) {
				if (preg_match('/(?:^|\s)(?:language|lang|highlight-source)-([a-z0-9_+#-]{1,20})(?:\s|$)/i', $n->getAttribute('class'), $m)) {
					$lang = strtolower($m[1]);
					break;
				}
			}
			// line breaks written as <br> stay line breaks
			foreach (iterator_to_array($pre->getElementsByTagName('br')) as $br) {
				$br->parentNode?->replaceChild($doc->createTextNode("\n"), $br);
			}
			$text = rtrim($pre->textContent, "\r\n");
			while ($pre->firstChild) {
				$pre->removeChild($pre->firstChild);
			}
			$code = $doc->createElement('code');
			if ($lang !== '' && $lang !== 'plaintext' && $lang !== 'text') {
				$code->setAttribute('class', 'language-' . $lang);
			}
			$code->appendChild($doc->createTextNode($text));
			$pre->appendChild($code);
		}
	}

	/**
	 * Spacer pictures (a transparent "t.gif" that only carries a CSS background, as a sprite – ZeroBrane)
	 * show nothing in a clip: out with them, by name or by a size of at most 2 px.
	 */
	private static function dropSpacers(\DOMDocument $doc): void {
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			/** @var \DOMElement $img */
			$src = (string)parse_url($img->getAttribute('src'), PHP_URL_PATH);
			$w = $img->getAttribute('width');
			$h = $img->getAttribute('height');
			if (preg_match('#(^|/)(t|spacer|blank|pixel|1x1|transparent|clear|clearpixel|dot)\.(gif|png)$#i', $src)
				|| ($w !== '' && (int)$w <= 2 && $h !== '' && (int)$h <= 2)
				// hidden by the page itself (a counting pixel, 1.2.3.2)
				|| preg_match('/display\s*:\s*none|visibility\s*:\s*hidden/i', $img->getAttribute('style'))) {
				$img->parentNode?->removeChild($img);
			}
		}
	}

	/**
	 * A coloured quote (1.2.3.12): its marks become a span with the colour – the form MiniMark shows
	 * and keeps (Extended MD, shown also with the tools off). Marks left over go.
	 */
	public static function colorMarks(string $md): string {
		$md = preg_replace('/\x{E000}(#[0-9a-f]{6})\x{E001}(.*?)\x{E002}/us', '<span style="color:$1">$2</span>', $md) ?? $md;
		return str_replace(["\u{E000}", "\u{E001}", "\u{E002}"], '', $md);
	}

	/**
	 * Highlighted quotes ("pull quotes", 1.2.3.10, Jo): on the page large, bold and coloured – as a plain
	 * quote in Markdown they went under in the text. They become a quote in bold: "> **»…«**", a line
	 * after it (who said it) stays plain. Found by: a part marked as a quote (data-area="quote", a class
	 * with quote/pullquote/pull-quote/zitat), a <figure> holding only a <blockquote> (and a caption), a
	 * short <aside>, or a short line in large bold letters (text-2xl …) that starts with a quotation mark.
	 * Quotes in the running text (a <blockquote> with paragraphs) stay as they are.
	 */
	private static function pullQuotes(\DOMDocument $doc): void {
		$xp = new \DOMXPath($doc);
		$done = [];
		$inside = function (\DOMNode $e) use (&$done): bool {
			for ($p = $e; $p instanceof \DOMElement; $p = $p->parentNode) {
				if (isset($done[spl_object_id($p)]) || strtolower($p->tagName) === 'blockquote' && $p !== $e) {
					return true;
				}
			}
			return false;
		};
		$norm = fn (string $t): string => trim(preg_replace('/\s+/u', ' ', $t) ?? '');
		$widget = fn (\DOMElement $e): bool => $e->hasAttribute('x-data')
			|| ($xp->query('.//button|.//input|.//select|.//textarea|.//form|.//article|.//h1|.//pre|.//table|.//ul|.//ol', $e)?->length ?? 0) > 0;
		$turn = function (\DOMElement $e, array $lines) use ($doc, $xp, &$done): void {
			// its colour on the page, as Fundus+ read it there (1.2.3.12): kept with marks the Markdown
			// converter leaves alone, made a coloured span afterwards (colorMarks)
			$col = strtolower($e->getAttribute('data-fundus-color'));
			if ($col === '') {
				$c = $xp->query('.//*[@data-fundus-color]', $e)?->item(0);
				$col = $c instanceof \DOMElement ? strtolower($c->getAttribute('data-fundus-color')) : '';
			}
			$col = preg_match('/^#[0-9a-f]{6}$/', $col) ? $col : '';
			$q = $doc->createElement('blockquote');
			foreach ($lines as $i => $t) {
				$pEl = $doc->createElement('p');
				if ($i === 0) {
					$st = $doc->createElement('strong');
					$st->appendChild($doc->createTextNode($col !== '' ? "\u{E000}" . $col . "\u{E001}" . $t . "\u{E002}" : $t));
					$pEl->appendChild($st);
				} else {
					$pEl->appendChild($doc->createTextNode($t));
				}
				$q->appendChild($pEl);
			}
			$e->parentNode?->replaceChild($q, $e);
			$done[spl_object_id($q)] = true;
		};
		// the lines of a box: the text of its innermost blocks, in order
		$lines = function (\DOMElement $e) use ($xp, $norm): array {
			$out = [];
			foreach (iterator_to_array($xp->query('.//*[self::p or self::div or self::span or self::blockquote or self::cite or self::figcaption or self::footer or self::q]'
				. '[not(.//p or .//div or .//blockquote or .//figcaption or .//footer or .//cite)]', $e) ?: []) as $b) {
				$t = $norm($b->textContent);
				if ($t !== '' && !in_array($t, $out, true) && !array_filter($out, fn ($o) => str_contains($o, $t))) {
					$out[] = $t;
				}
			}
			return $out ?: [$norm($e->textContent)];
		};
		foreach (iterator_to_array($doc->getElementsByTagName('*')) as $e) {
			/** @var \DOMElement $e */
			$tag = strtolower($e->tagName);
			if (!in_array($tag, ['div', 'section', 'aside', 'figure', 'p', 'span'], true) || $inside($e)) {
				continue;
			}
			$cls = strtolower($e->getAttribute('class') . ' ' . $e->getAttribute('id') . ' ' . $e->getAttribute('data-area'));
			$words = preg_split('/[^a-z0-9]+/', $cls) ?: [];
			$text = $norm($e->textContent);
			$len = mb_strlen($text);
			if ($len < 15 || $len > 600 || $widget($e)) {
				continue;
			}
			$marked = in_array($tag, ['div', 'section', 'aside', 'figure'], true) && array_intersect($words, ['quote', 'pullquote', 'zitat']) !== [];
			$figure = $tag === 'figure' && $e->getElementsByTagName('blockquote')->length === 1
				&& ($xp->query('.//p[not(ancestor::blockquote) and not(ancestor::figcaption)]', $e)?->length ?? 0) === 0;
			$aside = $tag === 'aside' && $len <= 300 && $e->getElementsByTagName('p')->length <= 2;
			$styled = !$e->getElementsByTagName('div')->length && !$e->getElementsByTagName('p')->length && $len <= 300
				&& preg_match('/(^|\s)font-(bold|extrabold|black)(\s|$)/', $cls) && preg_match('/(^|\s)(\w+:)?text-[2-5]xl(\s|$)/', $cls)
				&& preg_match('/^[»«„“”"‚‘\']/u', $text);
			if (!$marked && !$figure && !$aside && !$styled) {
				continue;
			}
			$linked = 0;
			foreach ($e->getElementsByTagName('a') as $a) {
				$linked += mb_strlen(trim($a->textContent));
			}
			if ($linked / $len > 0.4 || $e->getElementsByTagName('img')->length > 0 && !$figure) {
				continue;   // a list of links or a picture box: no quote
			}
			$ls = $lines($e);
			// a quote in the running text that is marked as such (several paragraphs): left to the boxes
			if (count($ls) > 3 || mb_strlen($ls[0]) > 400) {
				continue;
			}
			$turn($e, $ls);
		}
	}

	/**
	 * Text boxes beside the running text (a grey "how this story came about", a fact box) become a
	 * quote: Markdown has no box, a quote sets it apart the same way. Their headings become bold
	 * lines (a heading inside a quote is dropped by the main-content detection). Lists of links
	 * (related articles) and parts holding the whole article stay as they are.
	 */
	private static function boxesToQuotes(\DOMDocument $doc): void {
		$body = $doc->getElementsByTagName('body')->item(0);
		$all = $body instanceof \DOMElement ? mb_strlen(trim($body->textContent)) : 0;
		$xp = new \DOMXPath($doc);
		$done = [];
		foreach (iterator_to_array($doc->getElementsByTagName('*')) as $e) {
			/** @var \DOMElement $e */
			$tag = strtolower($e->tagName);
			if (!in_array($tag, ['div', 'section', 'aside'], true)) {
				continue;
			}
			$cls = strtolower($e->getAttribute('class') . ' ' . $e->getAttribute('id') . ' ' . $e->getAttribute('data-area'));
			$words = preg_split('/[^a-z0-9]+/', $cls) ?: [];
			// A highlighted quote from the text ("pull quote")
			$pull = array_intersect($words, ['quote', 'zitat', 'pullquote', 'blockquote']) !== [];
			// Tailwind-styled pages (Spiegel) mark a box only by its background colour
			$shaded = (bool)preg_match('/(^|\s)bg-(?!white|transparent|none|cover|center|no-repeat)[a-z]/', $cls);
			if (array_intersect($words, self::NOBOX_WORDS) !== []
				|| ($tag !== 'aside' && !$pull && !$shaded && array_intersect($words, self::BOX_WORDS) === [])) {
				continue;
			}
			// a code block is no text box (its wrapper is often class "highlight")
			if ($e->getElementsByTagName('pre')->length > 0) {
				continue;
			}
			// Widgets are no text boxes: anything with buttons, inputs or script-driven parts
			// (an AI summary to unfold, a "gifted article" counter)
			if ($e->hasAttribute('x-data') || ($xp->query('.//button|.//input|.//select|.//textarea|.//template|.//*[@x-data or @x-show or @x-text]', $e)?->length ?? 0) > 0) {
				continue;
			}
			for ($p = $e->parentNode; $p instanceof \DOMElement; $p = $p->parentNode) {
				if (isset($done[spl_object_id($p)])) {
					continue 2;   // inside a box already turned
				}
			}
			$text = trim(preg_replace('/\s+/u', ' ', $e->textContent) ?? '');
			$len = mb_strlen($text);
			if ($len < ($pull ? 20 : 120) || $len > ($pull ? 600 : 4000) || ($all > 0 && $len > $all * 0.3)
				|| preg_match('/\b(abonn|abo\b|jetzt (lesen|testen|bestellen)|im digitalen|subscribe|subscription)/iu', $text)) {
				continue;
			}
			$linked = 0;
			foreach ($e->getElementsByTagName('a') as $a) {
				$linked += mb_strlen(trim($a->textContent));
			}
			if ($linked / $len > 0.4 || $e->getElementsByTagName('article')->length > 0 || $e->getElementsByTagName('h1')->length > 0
				|| $e->getElementsByTagName('form')->length > 0) {
				continue;
			}
			// The box's own heading, also when it is only a bold line of a <span>/<div> (Spiegel)
			$heads = [];
			foreach (iterator_to_array($xp->query('.//span|.//div|.//p', $e) ?: []) as $he) {
				/** @var \DOMElement $he */
				$t = trim(preg_replace('/\s+/u', ' ', $he->textContent) ?? '');
				if ($t !== '' && mb_strlen($t) <= 100 && $he->getElementsByTagName('*')->length === 0
					&& preg_match('/(^|\s)(font-(semi)?bold|font-extrabold|font-black|title|headline|heading|ueberschrift)(\s|$)/', strtolower($he->getAttribute('class')))) {
					$heads[] = $he;
				}
				break;   // only the first block of the box
			}
			foreach ($heads as $he) {
				$pEl = $doc->createElement('p');
				$st = $doc->createElement('strong');
				$st->appendChild($doc->createTextNode(trim(preg_replace('/\s+/u', ' ', $he->textContent) ?? '')));
				$pEl->appendChild($st);
				$he->parentNode?->replaceChild($pEl, $he);
			}
			foreach (['h2', 'h3', 'h4', 'h5', 'h6'] as $h) {
				foreach (iterator_to_array($e->getElementsByTagName($h)) as $he) {
					$pEl = $doc->createElement('p');
					$st = $doc->createElement('strong');
					$st->appendChild($doc->createTextNode(trim(preg_replace('/\s+/u', ' ', $he->textContent) ?? '')));
					$pEl->appendChild($st);
					$he->parentNode?->replaceChild($pEl, $he);
				}
			}
			$q = $doc->createElement('blockquote');
			while ($e->firstChild) {
				$q->appendChild($e->firstChild);
			}
			$e->parentNode?->replaceChild($q, $e);
			$done[spl_object_id($q)] = true;
		}
	}

	/**
	 * WHAT A SAVED PAGE IS CALLED (1.3.5.5, Jo: every picture series of n-tv became "n-tv.de.md" – the second one was then
	 * "already there", and "Replace" would have overwritten another series). A page without a title got the name of its site,
	 * which is the same for all its pages. Now everything that names THIS page comes first, in this order: the article's own
	 * title, the page's <title>, the title of the browser's tab, its main heading, the words of its address
	 * ("…/Der-Volksaufstand-vom-17-Juni-1953-article21….html"). The site's name only when there is really nothing else.
	 * One door: page, whole page, link and the pictures' names all ask here. Test: tests/server/page_name.php
	 */
	public static function nameOf(string $own, string $html, string $url, string $tab = ''): string {
		$host = ClipMarkdown::host($url);
		$bare = fn (string $s): string => preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($s, 'UTF-8')) ?? '';
		$sites = array_filter([$bare($host), $bare((string)preg_replace('/\.[a-z]+$/i', '', $host)), $bare(self::metaOf($html, ['og:site_name']))]);
		$heading = preg_match('/<h1\b[^>]*>(.*?)<\/h1>/is', $html, $m) ? html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8') : '';
		foreach ([$own, self::titleOf($html), $tab, $heading, self::wordsOfAddress($url)] as $t) {
			$t = trim(preg_replace('/\s+/u', ' ', $t) ?? '');
			// "Title - n-tv.de": without the site
			if (preg_match('/^(.{4,}?)\s+[-–—|·:]\s+([^-–—|·]*(?:-[^-–—|·\s]+)*)$/u', $t, $x) && in_array($bare($x[2]), $sites, true)) {
				$t = $x[1];
			}
			if ($bare($t) !== '' && !in_array($bare($t), $sites, true)) {
				return $t;
			}
		}
		return trim($own) !== '' ? trim($own) : $host;
	}

	/** "/politik/Der-Volksaufstand-vom-17-Juni-1953-article21001.html" → "Der Volksaufstand vom 17 Juni 1953"; '' when it says nothing. */
	private static function wordsOfAddress(string $url): string {
		$best = '';
		foreach (explode('/', rawurldecode((string)parse_url($url, PHP_URL_PATH))) as $part) {
			$part = preg_replace('/\.[a-z]{3,5}$/i', '', $part) ?? $part;
			$part = preg_replace('/[-_,.](?:article|artikel|id|a|art|story|news)?[-_]?\d{5,}$/i', '', $part) ?? $part;
			$words = preg_split('/[-_+\s]+/u', $part, -1, PREG_SPLIT_NO_EMPTY) ?: [];
			if (count(array_filter($words, fn ($w) => preg_match('/^\p{L}{2,}$/u', $w))) >= 2) {
				$best = implode(' ', $words);   // the last speaking part
			}
		}
		return mb_check_encoding($best, 'UTF-8') ? $best : '';
	}

	/** Only the <title> of a page (for a link without a title). */
	public static function titleOf(string $html): string {
		if (preg_match('/<meta[^>]+property=["\']og:title["\'][^>]*content=["\']([^"\']+)/i', $html, $m)
			|| preg_match('/<title[^>]*>(.*?)<\/title>/is', $html, $m)) {
			return trim(html_entity_decode(strip_tags(self::utf8($m[1])), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
		}
		return '';
	}

	/** Text as UTF-8: charset from <meta>, otherwise invalid bytes treated as Windows-1252. */
	public static function utf8(string $html): string {
		if (preg_match('/<meta[^>]+charset=["\']?\s*([\w-]+)/i', substr($html, 0, 4096), $m)) {
			$cs = strtoupper($m[1]);
			if ($cs !== 'UTF-8' && $cs !== 'UTF8') {
				try {
					$conv = mb_convert_encoding($html, 'UTF-8', $cs);
				} catch (\ValueError $e) {
					$conv = null;   // unknown charset name
				}
				if (is_string($conv)) {
					$html = preg_replace('/(<meta[^>]+charset=["\']?\s*)[\w-]+/i', '${1}utf-8', $conv, 1) ?? $conv;
				}
			}
		}
		if (!mb_check_encoding($html, 'UTF-8')) {
			$html = mb_convert_encoding($html, 'UTF-8', 'Windows-1252');
		}
		return $html;
	}

	private static function plain(string $s): string {
		return trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
	}

	private static function bodyOf(string $html): string {
		if (preg_match('/<body[^>]*>(.*)<\/body>/is', $html, $m)) {
			return $m[1];
		}
		return $html;
	}

	/** Every image: best address (srcset, lazy loading), stored via the callback. */
	private static function images(string $content, string $base, ?callable $save): string {
		if (stripos($content, '<img') === false) {
			return $content;
		}
		$doc = new \DOMDocument();
		$prev = libxml_use_internal_errors(true);
		$doc->loadHTML('<?xml encoding="utf-8"?><div id="fundus-root">' . $content . '</div>', LIBXML_NOERROR | LIBXML_NOWARNING);
		libxml_clear_errors();
		libxml_use_internal_errors($prev);
		// <picture>: only the <img> inside counts (the converter would drop the whole element)
		foreach (iterator_to_array($doc->getElementsByTagName('picture')) as $pic) {
			foreach (iterator_to_array($pic->getElementsByTagName('img')) as $img) {
				$pic->parentNode?->insertBefore($img, $pic);
			}
			$pic->parentNode?->removeChild($pic);
		}
		// Zoom buttons drawn as pictures ("Vergrößern des Bildes", a magnifier icon): no content
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			if (preg_match('/vergr(ö|oe)(ß|ss)er|enlarge|zoom|vollbild|full ?screen|lupe/iu', $img->getAttribute('alt') . ' ' . $img->getAttribute('title'))) {
				$img->parentNode?->removeChild($img);
			}
		}
		// A link around a picture that only opens the page's own picture viewer (t-online:
		// href="#focus-0", with the caption inside): the link goes, picture and caption stay.
		// Also any link around more than one picture or around paragraphs – Markdown cannot
		// hold that, the picture would show as text.
		foreach (iterator_to_array($doc->getElementsByTagName('a')) as $a) {
			/** @var \DOMElement $a */
			$imgs = $a->getElementsByTagName('img')->length;
			if ($imgs === 0) {
				continue;
			}
			$href = trim($a->getAttribute('href'));
			$blocks = 0;
			foreach (['p', 'div', 'figure', 'figcaption', 'ul', 'ol', 'table', 'h2', 'h3', 'h4'] as $t) {
				$blocks += $a->getElementsByTagName($t)->length;
			}
			if ($href === '' || str_starts_with($href, '#') || stripos($href, 'javascript:') === 0 || $imgs > 1 || $blocks > 0) {
				while ($a->firstChild) {
					$a->parentNode?->insertBefore($a->firstChild, $a);
				}
				$a->parentNode?->removeChild($a);
			}
		}
		if ($save !== null && self::$prefetch !== null) {
			$all = [];
			foreach ($doc->getElementsByTagName('img') as $img) {
				$src = self::bestSrc($img, $base);
				if ($src !== '' && !str_starts_with($src, 'data:')) {
					$all[$src] = true;
				}
			}
			(self::$prefetch)(array_slice(array_keys($all), 0, self::MAX_IMAGES));
		}
		$n = 0;
		$done = [];
		foreach (iterator_to_array($doc->getElementsByTagName('img')) as $img) {
			/** @var \DOMElement $img */
			$src = self::bestSrc($img, $base);
			if ($src === '' || str_starts_with($src, 'data:')) {
				$img->parentNode?->removeChild($img);   // placeholders of lazy loading
				continue;
			}
			$local = null;
			if ($save !== null && $n < self::MAX_IMAGES) {
				if (isset($done[$src])) {
					$local = $done[$src];
				} else {
					$n++;
					$local = $save($src, $n);
					$done[$src] = $local;
				}
			}
			$img->setAttribute('src', $local ?? $src);
			foreach (['srcset', 'data-src', 'data-srcset', 'sizes', 'loading', 'width', 'height', 'style', 'class'] as $a) {
				$img->removeAttribute($a);
			}
		}

		$root = $doc->getElementById('fundus-root');
		$out = '';
		if ($root) {
			foreach ($root->childNodes as $c) {
				$out .= $doc->saveHTML($c);
			}
		}
		return $out;
	}

	private static function bestSrc(\DOMElement $img, string $base): string {
		$best = '';
		$bestW = -1;
		foreach (['srcset', 'data-srcset'] as $attr) {
			foreach (explode(',', $img->getAttribute($attr)) as $part) {
				$p = preg_split('/\s+/', trim($part)) ?: [];
				if (($p[0] ?? '') === '') {
					continue;
				}
				$w = isset($p[1]) ? (int)$p[1] : 1;
				if ($w > $bestW) {
					$bestW = $w;
					$best = $p[0];
				}
			}
		}
		if ($best === '') {
			foreach (['data-src', 'data-original', 'data-lazy-src', 'src'] as $attr) {
				$v = trim($img->getAttribute($attr));
				if ($v !== '' && !str_starts_with($v, 'data:')) {
					$best = $v;
					break;
				}
			}
		}
		return $best === '' ? '' : self::absolute(html_entity_decode($best, ENT_QUOTES | ENT_HTML5, 'UTF-8'), $base);
	}

	public static function absolute(string $u, string $base): string {
		if (preg_match('/^[a-z][a-z0-9+.-]*:/i', $u)) {
			return $u;
		}
		$p = parse_url($base);
		$scheme = ($p['scheme'] ?? 'https');
		if (str_starts_with($u, '//')) {
			return $scheme . ':' . $u;
		}
		$root = $scheme . '://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '');
		if (str_starts_with($u, '/')) {
			return $root . $u;
		}
		$dir = preg_replace('#/[^/]*$#', '/', $p['path'] ?? '/') ?: '/';
		$path = $dir . $u;
		$out = [];
		foreach (explode('/', $path) as $seg) {
			if ($seg === '..') {
				array_pop($out);
			} elseif ($seg !== '.') {
				$out[] = $seg;
			}
		}
		return $root . implode('/', $out);
	}
}
