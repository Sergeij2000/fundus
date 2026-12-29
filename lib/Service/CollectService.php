<?php

declare(strict_types=1);

namespace OCA\Fundus\Service;

use OCA\Fundus\AppInfo\Application;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Http\Client\IClientService;
use OCP\IConfig;
use OCP\IL10N;
use Psr\Log\LoggerInterface;

/**
 * Collecting (as the Joplin / Obsidian web clippers do it): every clip is one Markdown file with
 * front matter (title, source, author, date, tags) in a folder of the user's choice. Kinds:
 * note, link, clip (marked text), page (main content), full (whole page), doc (an uploaded file).
 * Pictures are embedded in the clip as smaller copies (no files next to it since 1.0.2.24). Clips are marked "fundus: clip", so the
 * list shows them with a preview and the filter "Clip" finds them.
 */
class CollectService {

	private const RECENT_KEY = 'collect_folders';
	private const RECENT_MAX = 30;
	public const BASE = '/Fundus';                 // a new folder name without "/" goes here
	// Folder of picture originals next to clips made before 1.0.2.24 (hidden; no longer written)
	public const IMAGES = '.pictures';
	public const EMBED_W = 1200;    // embedded copy: at most this wide …
	public const EMBED_H = 1600;    // … and this high (pixels)
	public const EMBED_Q = 78;      // JPEG quality – the same rule for photos (the browser gets it from the page)
	private const PAGE_MAX = 10 * 1024 * 1024;     // HTML of one page
	/** Fewer letters than this in a locked page loaded here: only its teaser is kept. */
	private const TEASER_CHARS = 1500;
	private const IMAGE_MAX = 15 * 1024 * 1024;    // one image
	private const IMAGES_TOTAL = 80 * 1024 * 1024; // all images of one page
	/*
	 * PICTURES OF A WEB PAGE (1.3.5.2, Jo: a picture series of 62 photos took 96 s, 12 "large pictures" never came).
	 *
	 * WHAT WAS WRONG, all of it rebuilt with a page of 62 pictures:
	 *  - 60 pictures at most, the others stayed web addresses and nothing said so. Now PageConverter::MAX_IMAGES (200), counted.
	 *  - The browser's pictures came four at a time and each time the whole clip was written anew: 57 s on Jo's server (6 s per
	 *    write). Now they are collected in a file in the temp folder (part) and written ONCE, with the last request.
	 *  - Slow pictures were loaded by the server after its answer, in a shutdown function. A format the server cannot read (WebP
	 *    without GD support, as in Nextcloud's snap) was dropped there silently; and without Redis the write always failed ("is
	 *    locked", three times): Nextcloud's database locks are released before shutdown functions run, its own note of them is not.
	 * THE RULES.
	 *  1. The server takes what it can within 20 s. EVERYTHING else is named in webImages and is the browser's (convertWeb in
	 *     06-collect-photos.js), which reads every format. A server that cannot read the page's pictures stops fetching them.
	 *  2. One writer at a time: the browser's pictures first, written once; only then late(), for what was too slow or too large.
	 *  3. late() is an ordinary request, never a shutdown function. What the server cannot read goes back to the browser (left).
	 *  4. The clip never grows beyond roomFor(): more than PHP's memory takes would lose the whole clip, not one picture.
	 *  5. What stays a web address is counted and said.
	 * Tests: tests/server/collect_pictures.php, tests/ui/collect_pictures.js, in the real Nextcloud tests/ui/nc_collect_pictures.js
	 */
	// Ask image servers for formats GD can read; many CDNs send WebP/AVIF only when asked for it.
	private const IMG_ACCEPT = 'image/jpeg,image/png;q=0.9,image/gif;q=0.8,image/*;q=0.1';
	private const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

	public function __construct(
		private IRootFolder $root,
		private IConfig $config,
		private IClientService $http,
		private IL10N $l,
		private LoggerInterface $logger,
		private Indexer $indexer,
		private IndexStore $store,
	) {
	}

	/** Time (ms) of the last change to the files (see IndexStore::markChanged). */
	public function changedAt(): int {
		return $this->store->changedAt();
	}

	public function pageAvailable(): bool {
		return PageConverter::available();
	}

	/** The folders collected into lately (newest first; ones that no longer exist are left out). */
	public function folders(string $uid): array {
		$home = $this->root->getUserFolder($uid);
		$out = [];
		foreach ($this->recent($uid) as $path) {
			try {
				if ($home->get(ltrim($path, '/')) instanceof Folder) {
					$out[] = $path;
				}
			} catch (\Throwable $e) {
				// moved or deleted
			}
		}
		return $out;
	}

	/** Takes one folder off the list of folders collected into lately (null: all); returns the list left. */
	public function forget(string $uid, ?string $path): array {
		$key = $path === null ? null : mb_strtolower($path);
		$list = $key === null ? [] : array_values(array_filter($this->recent($uid), fn ($x) => mb_strtolower($x) !== $key));
		$this->config->setUserValue($uid, Application::APP_ID, self::RECENT_KEY, json_encode($list, JSON_UNESCAPED_UNICODE));
		return $this->folders($uid);
	}

	/**
	 * The file name in the folder for an upload (the browser then writes it via WebDAV).
	 * A file of that name there already (1.2.6.43, Jo): $mode '' answers exists (the dialog asks: cancel,
	 * overwrite, keep both); 'overwrite' gives that name – the upload replaces the file, its former state stays in
	 * Nextcloud's versions; 'keep' gives "Name (1).pdf", "Name (2).pdf" … as macOS does.
	 */
	public function target(string $uid, string $folder, string $name, string $mode = ''): array {
		$f = $this->folder($uid, $folder);
		$clean = ClipMarkdown::cleanName($name, 200);
		if ($clean === '') {
			throw new \InvalidArgumentException($this->l->t('The file name is not usable.'));
		}
		$path = $this->userPath($uid, $f);
		if ($f->nodeExists($clean)) {
			if ($mode === '') {
				return ['exists' => true, 'name' => $clean, 'keep' => ClipMarkdown::freeName($clean, fn ($n) => $f->nodeExists($n)), 'folder' => $path];
			}
			if ($mode === 'overwrite') {
				if (!$f->get($clean) instanceof \OCP\Files\File) {
					throw new \InvalidArgumentException($this->l->t('A folder of this name is there already.'));
				}
			} else {
				$clean = ClipMarkdown::freeName($clean, fn ($n) => $f->nodeExists($n));
			}
		}
		return ['name' => $clean, 'path' => $path . '/' . $clean, 'folder' => $path];
	}

	/**
	 * Collects one clip.
	 *   $in: folder, kind, title, url, text (note text or marked text), note, tags,
	 *        html (the page from the browser, optional), name (uploaded file, kind doc)
	 * Returns folder, path and fileId of the new file.
	 */
	public function collect(string $uid, array $in): array {
		// How long each part took – shown after saving (where does a slow clip lose its time?)
		$t0 = microtime(true);
		$this->imgSecs = 0.0;
		$tConvert = 0.0;
		$tIndex = 0.0;
		$tWrite = 0.0;
		$tz = $this->timezone($uid);
		// back after the question "file already there" (1.2.6.44): written as it was made, not made again
		if (($tok = (string)($in['stash'] ?? '')) !== '') {
			$d = $this->unstash($uid, $tok);
			if ($d === null) {
				throw new \InvalidArgumentException($this->l->t('The clip waited too long – please save it again.'));
			}
			$folder = $this->folder($uid, (string)$d['folder']);
			$folderPath = $this->userPath($uid, $folder);
			if ($d['kind'] === 'pdf') {
				return $this->writePdf($uid, $in, $folder, $folderPath, (string)$d['name'], (string)$d['bin'], (string)$d['url'], $t0);
			}
			$in['dup'] = (string)($d['dup'] ?? '');   // the clip of the same page it may replace (1.2.6.56)
			return $this->writeMd($uid, $in, $folder, $folderPath, (string)$d['name'], (string)$d['md'], (array)$d['tags'], (int)$d['images'], (bool)$d['teaser'], $t0, 0.0);
		}
		// only now: the answer to that question names no kind, just the waiting clip (Jo: "Unknown kind" on Replace)
		$kind = (string)($in['kind'] ?? '');
		if (!in_array($kind, ClipMarkdown::KINDS, true)) {
			throw new \InvalidArgumentException('Unknown kind');
		}
		$folder = $this->folder($uid, (string)($in['folder'] ?? ''));
		$folderPath = $this->userPath($uid, $folder);
		$title = trim((string)($in['title'] ?? ''));
		$tab = trim((string)($in['tabTitle'] ?? ''));   // the browser's title of the page, see PageConverter::nameOf()
		$url = trim((string)($in['url'] ?? ''));
		$text = (string)($in['text'] ?? '');
		$note = (string)($in['note'] ?? '');
		$tags = ClipMarkdown::tags((string)($in['tags'] ?? ''));

		if ($kind === 'doc') {
			// The browser has uploaded the file already; it is a document, not a clip file.
			$name = (string)($in['name'] ?? '');
			if ($name === '' || !$folder->nodeExists($name)) {
				throw new \InvalidArgumentException($this->l->t('The uploaded file was not found.'));
			}
			$this->touch($uid, $folderPath);
			$file = $folder->get($name);
			// Into the index right after this answer (1.1.0.33): before, an uploaded document (PDF,
			// Word …) waited for the background run – minutes in which it was missing from the list,
			// and it looked as if collecting had failed
			if ($file instanceof \OCP\Files\File) {
				$this->indexer->indexAfterResponse($file, $uid);
			}
			return ['folder' => $folderPath, 'path' => $folderPath . '/' . $name, 'fileId' => (int)$file->getId(), 'name' => $name];
		}
		if ($url !== '' || in_array($kind, ['link', 'page', 'full'], true)) {
			$url = $this->checkUrl($url);
		}

		$meta = ['source' => $url, 'author' => '', 'created' => $this->now($tz), 'tags' => $tags, 'image' => ''];
		$quote = '';
		$body = '';
		$images = 0;
		$teaser = false;   // a locked page: only its teaser was kept
		switch ($kind) {
			case 'note':
				if (trim($text) === '') {
					throw new \InvalidArgumentException($this->l->t('Please write something.'));
				}
				$body = ClipMarkdown::text($text);
				if (!empty($in['md'])) {
					// Written in MiniMark: Markdown already, kept as it is. Its first line is the title (the
					// heading below the front matter) – not repeated below it unless the title had to be cut.
					// MiniMark's own document properties (font size and the like) join our front matter.
					[$meta['extra'], $body] = ClipMarkdown::splitFront($body);
					$body = ClipMarkdown::text($body);
					// A document converted into a clip (Markdown, Word, PDF): its heading at the top is the
					// title; without one, the file's name (and the text stays as it is)
					$file = trim((string)($in['file'] ?? ''));
					// The document has its own main heading further down (1.2.3.5, Jo: a PDF report starts with
					// the authority's name, its title "# Aviation Accident Preliminary Report" follows – Fundus
					// put "# HL8088 Preliminary Report" from the file's name above it): that heading is the
					// title – as MiniMark reported it (1.4.4.9), else its own text –, no second one on top
					if ($title === '' && $file !== '') {
						$own = self::ownHeading($body, (string)($in['docTitle'] ?? ''));
						if ($own !== '') {
							$title = $own;
							$meta['ownHeading'] = true;
						}
					}
					if ($title === '' && $file !== '' && !preg_match('/^\s*#{1,6}\s+\S/u', $body)) {
						$title = ClipMarkdown::titleFrom((string)preg_replace('/\.(md|markdown|txt|docx|pdf)$/i', '', basename($file)));
					}
					if ($title === '') {
						$lines = explode("\n", $body);
						while ($lines && trim($lines[0]) === '') {
							array_shift($lines);
						}
						// lines without words (a picture first, e.g. photos) do not make the title: the
						// first line with text does – before, such a clip was called "Note" (Jo 1.0.4.56)
						$at = 0;
						while ($at < count($lines) && ClipMarkdown::plainLine((string)$lines[$at]) === '') {
							$at++;
						}
						$line = (string)($lines[$at] ?? '');
						$first = ClipMarkdown::plainLine($line);
						if ($first !== '' && preg_match('/^\s*#{1,6}\s+\S/u', $line)) {
							// a heading: it becomes the clip's heading in full (not cut to 70 characters –
							// a cut title kept the line and showed the heading twice) and goes from below
							$title = mb_substr($first, 0, 250);
							array_splice($lines, $at, 1);
							$body = trim(implode("\n", $lines));
						} else {
							$title = ClipMarkdown::titleFrom($first);
							if ($title !== '' && $title === $first) {
								array_splice($lines, $at, 1);
								$body = trim(implode("\n", $lines));
							}
						}
					}
					break;
				}
				if ($title === '') {
					// the heading is made from the first line: that line is not repeated below it
					$title = ClipMarkdown::titleFrom($text);
					$lines = explode("\n", $body);
					// also when it was typed as a heading ("# Title"): compared without its marks
					if (ClipMarkdown::plainLine($lines[0]) === $title) {
						$body = trim(implode("\n", array_slice($lines, 1)));
					}
				}
				$body = ClipMarkdown::breaks($body);
				break;
			case 'clip':
				if (trim($text) === '') {
					throw new \InvalidArgumentException($this->l->t('Please paste the text you want to keep.'));
				}
				$quote = $text;
				$title = $title !== '' ? $title : ($url !== '' ? $this->fetchTitle($url, (string)($in['html'] ?? ''), $tab) : ClipMarkdown::titleFrom($text));
				break;
			case 'link':
				$title = $title !== '' ? $title : $this->fetchTitle($url, (string)($in['html'] ?? ''), $tab);
				$body = ClipMarkdown::webLink($url, $url);
				break;
			case 'page':
			case 'full':
				if (!$this->pageAvailable()) {
					throw new \InvalidArgumentException($this->l->t('Saving web pages is not available on this server.'));
				}
				$html = (string)($in['html'] ?? '');
				if (strlen($html) > self::PAGE_MAX) {
					throw new \InvalidArgumentException($this->l->t('The page is too large.'));
				}
				$fromServer = trim($html) === '';
				// A PDF (Safari shows it in its own viewer – what the shortcut sends is no article):
				// the PDF itself is kept in the folder, as a document (1.1.0.32). Fundus reads its text
				// for the search, the viewer shows it with zoom and search – a conversion into Markdown
				// would only make a poor copy of its pages.
				if (self::looksPdf($url, $html)) {
					$pdf = $this->savePdf($uid, $folder, $folderPath, $url, $title, null, $in);
					if ($pdf !== null) {
						return $pdf;
					}
				}
				if (!empty($in['pasted']) && !$fromServer) {
					$html = $this->withHead($html, $url);
				}
				if ($fromServer) {
					[$html, $mime] = $this->fetchBinary($url, self::PDF_MAX, 60);   // a PDF may be large
					if ($mime === 'application/pdf' || strncmp($html, '%PDF', 4) === 0) {
						// a PDF behind an address without ".pdf": kept as a document too
						$pdf = $this->savePdf($uid, $folder, $folderPath, $url, $title, $html, $in);
						if ($pdf !== null) {
							return $pdf;
						}
					}
					if ($mime !== '' && !preg_match('#html|xml|text/plain#i', $mime)) {
						throw new \InvalidArgumentException($this->l->t('This address is not a web page.'));
					}
					if (strlen($html) > self::PAGE_MAX) {
						throw new \InvalidArgumentException($this->l->t('The page is too large.'));
					}
				}
				// Loaded here and the page is for subscribers only: what comes is the teaser plus the
				// site's scripts. Then only the teaser (title, lead text, title picture) – unless the
				// page delivered the article anyway (a trial without pictures tells).
				if ($fromServer && $kind === 'page' && PageConverter::locked($html)
					&& PageConverter::convert($html, $url)['chars'] < self::TEASER_CHARS) {
					$teaser = true;
				}
				$slug = self::slug($title !== '' ? $title : PageConverter::nameOf('', $html, $url, $tab));
				$first = '';
				$tc = microtime(true);
				$this->prefetched = [];
				$this->toBrowser = false;
				$this->embeddedBytes = 0;
				$t0img = microtime(true);
				// Embedded tables (Datawrapper) are loaded from their own site
				PageConverter::$fetchText = fn (string $u): string => $this->fetchBinary($u, 2 * 1024 * 1024, 8)[0];
				$conv = $teaser
					? PageConverter::teaser($html, $url, $this->imageSaver($folder, $slug, $images, $first, $url))
					: PageConverter::convert($html, $url, $this->imageSaver($folder, $slug, $images, $first, $url), $kind === 'full',
						function (array $urls) use ($t0img): void {
							$ts = microtime(true);
							$this->prefetch($urls, $t0img);
							$this->imgSecs += microtime(true) - $ts;
						});
				$this->prefetched = [];
				$title = $title !== '' ? $title : PageConverter::nameOf($conv['title'], $html, $url, $tab);
				$meta['author'] = $conv['byline'];
				$body = $conv['markdown'];
				// An article split into pages: the further pages too (from the browser when it sent
				// them – signed in –, otherwise fetched here), each under its own heading
				if ($teaser) {
					$body = trim($body . "\n\n*" . $this->l->t('Teaser only – the article on this page is for subscribers.') . '*');
				} elseif ($kind === 'page') {
					$body = $this->morePages($body, $html, $url, (array)($in['pages'] ?? []), $folder, $slug, $images, $first);
				}
				$tConvert = microtime(true) - $tc - $this->imgSecs;
				// The title stands above once: a heading with the same text in the page goes
				$body = preg_replace('/^#{1,6}\s+' . preg_quote(ClipMarkdown::inline($title), '/') . '\s*\n+/mu', '', $body, 1) ?? $body;
				$quote = $text;   // marked text (from the browser) on top
				// No "image:" in the header: the list's preview follows the clip's first picture
				break;
		}
		if ($title === '') {
			$title = $kind === 'note' ? $this->l->t('Note') : PageConverter::nameOf('', '', $url, $tab);
		}
		$meta['title'] = $title;
		// clipped from a web page (the whole page, an article, marked text): its address under the heading
		$meta['sourceLink'] = $url !== '' && in_array($kind, ['clip', 'page', 'full'], true);
		$md = ClipMarkdown::document($meta, $note, $quote, $body, $this->l->t('Note'));
		return $this->writeMd($uid, $in, $folder, $folderPath, ClipMarkdown::pageFileName($title), $md, $tags, $images, $teaser, $t0, $tConvert);
	}

	/*
	 * A MAIL AS A CLIP (1.3.5.17, Jo: "a function to collect a mail from the list as a document"; format and attachments chosen by him):
	 *  1. A Markdown clip built like that of a web page (1.3.6.2, Jo): title, the web address when the mail begins with one, the text with its
	 *     pictures. No head (sender, recipients, date) and no signature: WHAT OF A MAIL'S TEXT BELONGS INTO ITS CLIP in MailText. The sender
	 *     stands in the front matter as a page's author does, the day it was sent beside it (sent:). HTML is taken before the plain text
	 *     (PageConverter::mail), a mail of text only stands as it was typed (ClipMarkdown::literal).
	 *  2. Attachments are files of their own beside the clip, linked at its end by a relative address. So an invoice sent by mail is
	 *     read, recognised and filed like any PDF. One already there with the same bytes is used again, never written twice;
	 *     another file of that name keeps its place, the new one becomes "Name (1).pdf". Signatures (S/MIME, PGP) are left out.
	 *  3. The mail stays where it is, also unread.
	 *  4. The clip carries the mail's Message-ID (front matter, mail:). By that, not by the name, a mail collected already is known
	 *     again: asked whether to replace it. Another mail with the same subject ("Re: …") is just numbered, without a question.
	 *  5. Pictures from the internet only on request: loading them tells the sender that and when the mail was opened. Not asked
	 *     for, they are gone from the clip – an address left in it would load them with the next look at the clip.
	 *  6. If something fails, what was written for this mail goes again: no attachments without their clip.
	 *  7. One request per mail (the dialog asks for one after the other): fetching ten mails can take minutes.
	 * Tests: server/mail_clip.php, ui/mail_clip.js, in the real Nextcloud with a real mail server ui/nc_mail_clip.js
	 */
	public function collectMail(string $uid, MailService $mail, int $id, array $in): array {
		$folder = $this->folder($uid, (string)$in['folder']);
		$folderPath = $this->userPath($uid, $folder);
		return $mail->withMail($uid, $id, function (array $m, callable $bytes) use ($uid, $folder, $folderPath, $in): array {
			$t0 = microtime(true);
			$this->imgSecs = 0.0;
			$this->embeddedBytes = 0;
			$this->toBrowser = false;
			$this->prefetched = [];
			$mode = (string)$in['onExists'];
			$title = trim((string)$in['title']) ?: ($m['subject'] ?: $this->l->t('E-mail'));
			$name = ClipMarkdown::pageFileName($title);
			$mid = trim($m['messageId'], '<> ');
			$there = $mid !== '' ? $this->store->clipOfMail($uid, $folderPath, $mid) : null;
			$there = $there !== null && $folder->nodeExists($there) ? $there : ($mid !== '' ? self::mailClipHere($folder, $name, $mid) : null);
			$free = ClipMarkdown::freeName($name, fn ($x) => $folder->nodeExists($x));
			if ($there !== null && $mode === '') {
				return ['exists' => true, 'mail' => true, 'name' => $there, 'keep' => $free, 'folder' => $folderPath];
			}
			$new = [];   // written for this mail (rule 6)
			\OCA\Fundus\Listener\FileEventListener::$indexLater = true;
			try {
				[$files, $skipped] = $this->mailFiles($m, $bytes, $folder, $new);
				$images = 0;
				$left = 0;
				$body = $this->mailBody($m, $bytes, $folder, (bool)$in['pictures'], $images, $left);
				$tz = $this->timezone($uid);
				[$url, $body] = MailText::address(MailText::clean($body));
				// the title stands above once, as with a web page
				$body = preg_replace('/^#{1,6}\s+' . preg_quote(ClipMarkdown::inline($title), '/') . '\s*\n+/mu', '', $body . "\n", 1) ?? $body;
				if ($files !== []) {
					$body = trim($body) . "\n\n**" . $this->l->t('Attachments') . ':** ' . implode(', ', array_map(fn ($f) => ClipMarkdown::link($f['name'], $f['name']), $files));
				}
				$tags = ClipMarkdown::tags((string)$in['tags']);
				$extra = $m['date'] > 0 ? ['sent: ' . (new \DateTime('@' . $m['date']))->setTimezone($tz)->format('Y-m-d\TH:i:sP')] : [];
				$meta = ['title' => $title, 'source' => $url, 'sourceLink' => $url !== '', 'author' => ($m['from'][0]['name'] ?? '') ?: ($m['from'][0]['mail'] ?? ''),
					'created' => $this->now($tz), 'tags' => $tags, 'image' => '', 'extra' => $mid !== '' ? array_merge($extra, ['mail: ' . ClipMarkdown::yaml($mid)]) : $extra];
				$md = ClipMarkdown::document($meta, (string)$in['note'], '', $body, $this->l->t('Note'));
				$over = $there !== null && $mode === 'overwrite';
				$r = $this->writeMd($uid, ['onExists' => $over ? 'overwrite' : 'keep'], $folder, $folderPath, $over ? $there : $free, $md, $tags, $images, false, $t0, 0.0);
			} catch (\Throwable $e) {
				foreach ($new as $f) {
					try {
						$f->delete();
					} catch (\Throwable $x) {
						// it stays: better than hiding the fault itself
					}
				}
				throw $e;
			} finally {
				\OCA\Fundus\Listener\FileEventListener::$indexLater = false;
			}
			foreach ($files as $f) {   // commits: after the answer, one per file saved
				$this->indexer->indexAfterResponse($f['node'], $uid);
			}
			return $r + ['files' => array_map(fn ($f) => ['fileId' => (int)$f['node']->getId(), 'name' => $f['name']], $files), 'skipped' => $skipped, 'leftOut' => $left];
		});
	}

	/** @param int[] $ids @return array<int,string> mail => the address it begins with, '' without (MailText, rule 5) */
	public function mailUrls(string $uid, array $ids): array {
		$out = [];
		foreach ($this->store->textStart($uid, $ids) as $id => $text) {
			$out[$id] = MailText::addressOf($text);
		}
		return $out;
	}

	/** Rule 4 for a clip saved seconds ago, not in the index yet: the files that carry the mail's own name are looked at themselves. */
	private static function mailClipHere(Folder $folder, string $name, string $mid): ?string {
		$line = '/^mail: *"?' . preg_quote($mid, '/') . '"?\s*$/m';
		for ($i = 0, $x = $name; $i < 20 && $folder->nodeExists($x); $x = substr($name, 0, -3) . ' (' . ++$i . ').md') {
			$f = $folder->get($x);
			$h = $f instanceof \OCP\Files\File ? $f->fopen('rb') : false;
			if (is_resource($h)) {
				$top = (string)fread($h, 4000);
				fclose($h);
				if (preg_match($line, $top)) {
					return $x;
				}
			}
		}
		return null;
	}

	/**
	 * The attachments as files beside the clip (rule 2).
	 * @param list<\OCP\Files\File> $new those written
	 * @return array{0:list<array{name:string,node:\OCP\Files\File}>,1:list<array{name:string,why:string}>}
	 */
	private function mailFiles(array $m, callable $bytes, Folder $folder, array &$new): array {
		$list = array_filter($m['files'], fn ($f) => !preg_match('#^application/(x-)?(pkcs7-signature|pgp-signature)$#', $f['type']));
		// a picture the mail calls its own but shows nowhere (sent by some phones): an attachment
		foreach ($m['inline'] as $cid => $part) {
			if (($m['inlineNames'][$cid] ?? '') !== '' && stripos(rawurldecode($m['html']), 'cid:' . $cid) === false) {
				$list[] = ['name' => $m['inlineNames'][$cid], 'named' => true, 'type' => 'image/*', 'size' => 0, 'part' => $part];
			}
		}
		$files = [];
		$skipped = [];
		foreach ($list as $f) {
			$ext = preg_match('/\.[A-Za-z0-9]{1,8}$/', $f['name'], $x) ? $x[0] : '';
			$name = $f['named'] ? ClipMarkdown::cleanName($ext !== '' ? substr($f['name'], 0, -strlen($ext)) : $f['name'], 140) : '';   // too long: its ending stays
			$name .= $name !== '' ? $ext : '';
			if ($name === '') {
				$ext = ['message/rfc822' => 'eml', 'text/calendar' => 'ics', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'application/pdf' => 'pdf', 'text/plain' => 'txt', 'text/html' => 'html'][$f['type']] ?? 'bin';
				$name = $this->l->t('Attachment') . '.' . $ext;
			} elseif ($f['type'] === 'message/rfc822' && !preg_match('/\.eml$/i', $name)) {
				$name .= '.eml';
			}
			try {
				$data = $bytes($f['part']);
				$at = ClipMarkdown::freeName($name, function (string $x) use ($folder, $data): bool {
					if (!$folder->nodeExists($x)) {
						return false;
					}
					$o = $folder->get($x);
					return !($o instanceof \OCP\Files\File && $o->getSize() === strlen($data) && $o->getContent() === $data);   // the same bytes: that one
				});
				if ($folder->nodeExists($at)) {
					$node = $folder->get($at);
				} else {
					$node = $folder->newFile($at, $data);
					$new[] = $node;
				}
				if (!in_array($at, array_column($files, 'name'), true)) {
					$files[] = ['name' => $at, 'node' => $node];
				}
			} catch (\InvalidArgumentException $e) {
				$skipped[] = ['name' => $name, 'why' => $e->getMessage()];   // too large
			} catch (\OCP\Files\InvalidPathException|\OCP\Files\NotPermittedException $e) {
				$skipped[] = ['name' => $name, 'why' => 'not allowed'];   // a name or kind this Nextcloud refuses
			}
			unset($data);
		}
		return [$files, $skipped];
	}

	/** The text of the mail as Markdown; $left: pictures from the internet not taken (rule 5). */
	private function mailBody(array $m, callable $bytes, Folder $folder, bool $web, int &$images, int &$left): string {
		$html = trim((string)$m['html']);
		if ($html === '' || !$this->pageAvailable()) {
			return ClipMarkdown::literal((string)($m['plain'] !== '' ? $m['plain'] : MailService::readableText($html)), (bool)$m['flowed']);
		}
		if ($web && preg_match_all('/<img\b[^>]*\ssrc\s*=\s*["\']?((?:https?:)?\/\/[^"\'\s>]+)/i', $html, $w)) {
			$t = microtime(true);
			$this->prefetch(array_values(array_unique(array_map(fn ($u) => html_entity_decode(str_starts_with($u, '//') ? 'https:' . $u : $u, ENT_QUOTES | ENT_HTML5, 'UTF-8'), $w[1]))), $t);
			$this->imgSecs += microtime(true) - $t;
		}
		$first = '';
		$save = $this->imageSaver($folder, '', $images, $first);
		$n = 0;
		$had = [];
		$md = PageConverter::mail($html, function (string $src) use ($m, $bytes, $web, $save, &$n, &$images, &$left, &$had): ?string {
			if (array_key_exists($src, $had)) {
				return $had[$src];
			}
			$to = null;
			if (preg_match('/^cid:(.+)$/i', $src, $c)) {
				$part = $m['inline'][trim(rawurldecode($c[1]), '<> ')] ?? null;
				$data = $part === null ? null : self::embedded($bytes($part));
				if ($data !== null && $this->embeddedBytes + strlen($data) <= self::roomFor()) {
					$this->embeddedBytes += strlen($data);
					$images++;
					$to = $data;
				}
			} elseif (preg_match('#^https?://#i', $src)) {
				if ($web) {
					$to = $save($src, ++$n) ?? $src;   // not read here: the browser converts it (webImages)
				} else {
					$left++;
				}
			} elseif (preg_match('#^data:image/(png|jpe?g|gif|webp);base64,#i', $src) && strlen($src) < 2 * 1024 * 1024) {
				$to = (string)preg_replace('/\s+/', '', $src);
				$images++;
			}
			return $had[$src] = $to;
		});
		$this->prefetched = [];
		return $md !== '' ? $md : ClipMarkdown::literal((string)$m['plain'], (bool)$m['flowed']);
	}

	/**
	 * Writes a clip or note (1.2.6.44: its own method – also when it comes back after the question below).
	 * A file of that name there already (Jo): $in['onExists'] '' answers exists – the Markdown waits on the server
	 * (stash) until the dialog asks cancel / replace / keep both; 'overwrite' replaces it, 'keep' takes "Name (1).md".
	 */
	private function writeMd(string $uid, array $in, Folder $folder, string $folderPath, string $name, string $md, array $tags, int $images, bool $teaser,
		float $t0, float $tConvert): array {
		[$name, $over, $ask] = $this->placeName($uid, $in, $folder, $folderPath, $name,
			['kind' => 'md', 'md' => $md, 'tags' => $tags, 'images' => $images, 'teaser' => $teaser], null);
		if ($ask !== null) {
			return $ask;
		}
		$tIndex = 0.0;
		$tw = microtime(true);
		\OCA\Fundus\Listener\FileEventListener::$indexLater = true;   // indexed below, timed as "index"
		try {
			if ($over) {
				$file = $folder->get($name);
				$file->putContent($md);   // the former state stays in Nextcloud's versions
			} else {
				$file = $folder->newFile($name, $md);
			}
		} finally {
			\OCA\Fundus\Listener\FileEventListener::$indexLater = false;
		}
		$tWrite = microtime(true) - $tw;
		$this->touch($uid, $folderPath);
		PropsService::touchTags($this->config, $uid, $tags);   // recently used tags (properties panel)
		// Into the index right after this answer (not the background run's turn): the list shows
		// the clip within seconds, and the dialog does not wait for it.
		$ti = microtime(true);
		$this->indexer->indexAfterResponse($file, $uid);
		$tIndex = microtime(true) - $ti;
		$total = microtime(true) - $t0;
		$this->logger->info(sprintf('Fundus: clip saved in %.1f s (pictures %.1f s, page %.1f s, file %.1f s, index %.1f s)',
			$total, $this->imgSecs, $tConvert, $tWrite, $tIndex));
		// pictures that stayed web addresses (formats this server cannot convert, e.g. WebP): the
		// dialog converts them in the browser and sends them back (embedWeb())
		// – and all that were too slow or too large (heise's originals of several MB): first the browser, then late()
		preg_match_all('/!\[[^\]\n]*\]\(\s*<?(https?:\/\/[^)\s>]+)/u', $md, $wm);
		$all = array_values(array_unique($wm[1] ?? []));
		$web = array_slice($all, 0, max(0, PageConverter::MAX_IMAGES - $images));
		return ['folder' => $folderPath, 'path' => $folderPath . '/' . $name, 'fileId' => (int)$file->getId(),
			'name' => $name, 'images' => $images, 'webImages' => $web, 'webOver' => count($all) - count($web), 'teaser' => $teaser,
			'timing' => ['server' => round($total, 1), 'pictures' => round($this->imgSecs, 1), 'page' => round($tConvert, 1),
				'index' => round($tIndex, 1), 'file' => round($tWrite, 1),
				'other' => round(max(0, $total - $this->imgSecs - $tConvert - $tIndex - $tWrite), 1)]];
	}

	/**
	 * The name a clip, note or PDF is written under (1.2.6.44, Jo: a clip or note made twice was told apart only
	 * by the small "(2)" in its name): free – as it is; taken – with $in['onExists'] '' the answer "exists" (the
	 * content waits, see stash()), 'overwrite' that name to be replaced, 'keep' "Name (1).md".
	 * @return array{0:string,1:bool,2:?array} [name, replace it, the answer to give instead]
	 */
	private function placeName(string $uid, array $in, Folder $folder, string $folderPath, string $name, array $data, ?string $bin): array {
		$mode = (string)($in['onExists'] ?? '');
		// a clip of the same web page in the folder under another name (1.2.6.56, Jo: the page's title had changed):
		// asked as well – "replace" replaces that one, "keep both" writes the new one under its own name
		$dup = (string)($in['dup'] ?? '');
		if ($mode === '' && ($data['kind'] ?? '') === 'md' && ($src = self::sourceOf((string)($data['md'] ?? ''))) !== '') {
			$dup = (string)($this->store->clipWithSource($uid, $folderPath, $src) ?? '');
			if ($dup !== '' && $dup !== $name && $folder->nodeExists($dup)) {
				$keep = $folder->nodeExists($name) ? ClipMarkdown::freeName($name, fn ($x) => $folder->nodeExists($x)) : $name;
				return [$name, false, ['exists' => true, 'same' => true, 'name' => $dup, 'keep' => $keep, 'folder' => $folderPath,
					'stash' => $this->stash($uid, $data + ['name' => $name, 'folder' => $folderPath, 'dup' => $dup], $bin)]];
			}
		}
		if ($dup !== '' && $dup !== $name && $mode !== '') {
			if ($mode === 'overwrite' && $folder->nodeExists($dup) && $folder->get($dup) instanceof \OCP\Files\File) {
				return [$dup, true, null];
			}
			return [$folder->nodeExists($name) ? ClipMarkdown::freeName($name, fn ($x) => $folder->nodeExists($x)) : $name, false, null];
		}
		if (!$folder->nodeExists($name)) {
			return [$name, false, null];
		}
		if ($mode === 'overwrite' && $folder->get($name) instanceof \OCP\Files\File) {
			return [$name, true, null];
		}
		$keep = ClipMarkdown::freeName($name, fn ($x) => $folder->nodeExists($x));
		if ($mode === 'keep') {
			return [$keep, false, null];
		}
		return [$name, false, ['exists' => true, 'name' => $name, 'keep' => $keep, 'folder' => $folderPath,
			'stash' => $this->stash($uid, $data + ['name' => $name, 'folder' => $folderPath], $bin)]];
	}

	/** The web address in a clip's header ("source: …"), '' without. */
	private static function sourceOf(string $md): string {
		if (preg_match('/^---\R(?:.*\R)*?source: *"?([^\s"]+)"?\R/u', substr($md, 0, 4000), $m) && preg_match('#^https?://#i', $m[1])) {
			return $m[1];
		}
		return '';
	}

	/**
	 * Keeps a finished clip (or PDF) on the server while the dialog asks what to do with a name that is taken
	 * (1.2.6.44) – the page is not loaded and converted a second time. In the server's temp folder, for an hour.
	 */
	private function stash(string $uid, array $data, ?string $bin): string {
		$dir = rtrim(sys_get_temp_dir(), '/');
		foreach (glob($dir . '/fundus-stash-*') ?: [] as $old) {
			if (@filemtime($old) < time() - 3600) {
				@unlink($old);
			}
		}
		$tok = bin2hex(random_bytes(12));
		file_put_contents($dir . '/fundus-stash-' . $tok, (string)json_encode(['uid' => $uid] + $data, JSON_UNESCAPED_UNICODE));
		if ($bin !== null) {
			file_put_contents($dir . '/fundus-stash-' . $tok . '.bin', $bin);
		}
		return $tok;
	}

	/** What stash() kept for this user – once; null when gone (an hour passed) or someone else's. */
	private function unstash(string $uid, string $tok): ?array {
		if (!preg_match('/^[a-f0-9]{24}$/', $tok)) {
			return null;
		}
		$f = rtrim(sys_get_temp_dir(), '/') . '/fundus-stash-' . $tok;
		$d = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
		if (!is_array($d) || ($d['uid'] ?? '') !== $uid) {
			return null;
		}
		$d['bin'] = is_file($f . '.bin') ? (string)file_get_contents($f . '.bin') : null;
		@unlink($f);
		@unlink($f . '.bin');
		return $d;
	}

	// ------------------------------------------------------------------- PDF

	private const PDF_MAX = 120 * 1024 * 1024;

	/** The address names a PDF, or the browser's page is only its PDF viewer. */
	private static function looksPdf(string $url, string $html): bool {
		$path = (string)parse_url($url, PHP_URL_PATH);
		if (preg_match('/\.pdf$/i', $path)) {
			return true;
		}
		// Safari's viewer: an <embed>/<object> of the PDF and hardly any text
		return $html !== '' && preg_match('#type=["\']?application/pdf#i', $html)
			&& mb_strlen(trim(strip_tags($html))) < 200;
	}

	/**
	 * Loads the PDF and keeps it in the folder under its own name (or the title given). Null when
	 * the address gives no PDF after all (then it goes on as a web page).
	 */
	private function savePdf(string $uid, Folder $folder, string $folderPath, string $url, string $title, ?string $have = null, array $in = []): ?array {
		$t0 = microtime(true);
		[$bytes, $mime] = $have !== null ? [$have, 'application/pdf'] : $this->fetchBinary($url, self::PDF_MAX, 90, 'application/pdf,*/*;q=0.5');
		if ($mime !== 'application/pdf' && strncmp($bytes, '%PDF', 4) !== 0) {
			return null;
		}
		$base = $title !== '' ? $title : rawurldecode(basename((string)parse_url($url, PHP_URL_PATH)));
		$base = (string)preg_replace('/\.pdf$/i', '', $base);
		$base = trim((string)preg_replace('#[\\/:*?"<>|\x00-\x1f]+#u', ' ', $base));
		if ($base === '') {
			$base = ClipMarkdown::host($url);
		}
		$base = mb_substr($base, 0, 120);
		return $this->writePdf($uid, $in, $folder, $folderPath, $base . '.pdf', $bytes, $url, $t0);
	}

	/** Writes a PDF from the web – asking first when a file of that name is there (1.2.6.44, as writeMd). */
	private function writePdf(string $uid, array $in, Folder $folder, string $folderPath, string $name, string $bytes, string $url, float $t0): array {
		[$name, $over, $ask] = $this->placeName($uid, $in, $folder, $folderPath, $name, ['kind' => 'pdf', 'url' => $url], $bytes);
		if ($ask !== null) {
			return $ask;
		}
		\OCA\Fundus\Listener\FileEventListener::$indexLater = true;   // indexed right below
		try {
			if ($over) {
				$file = $folder->get($name);
				$file->putContent($bytes);   // the former state stays in Nextcloud's versions
			} else {
				$file = $folder->newFile($name, $bytes);
			}
		} finally {
			\OCA\Fundus\Listener\FileEventListener::$indexLater = false;
		}
		$this->touch($uid, $folderPath);
		$this->indexer->indexAfterResponse($file, $uid);   // in the list within seconds (1.1.0.33)
		$this->logger->info(sprintf('Fundus: PDF saved from %s (%.1f MB, %.1f s)', $url, strlen($bytes) / 1048576, microtime(true) - $t0));
		return ['folder' => $folderPath, 'path' => $folderPath . '/' . $name, 'fileId' => (int)$file->getId(), 'name' => $name, 'pdf' => true];
	}

	// ----------------------------------------------------------------- web page

	/**
	 * Appends the further pages of an article to the Markdown of its first page. $given: pages the
	 * browser already loaded ([{url, html}]); the others are fetched here. The article's own list
	 * of its pages ("1. Automotive: … 2. Will China …") leaves the text – it would only point back.
	 */
	private function morePages(string $body, string $html, string $url, array $given, Folder $folder, string $slug, int &$images, string &$first): string {
		$have = [];
		foreach ($given as $p) {
			if (!is_array($p) || !is_string($p['url'] ?? null)) {
				continue;
			}
			if (is_string($p['error'] ?? null) && $p['error'] !== '') {
				// the browser could not prepare this page: loaded here instead; the reason for the log
				$this->logger->warning('Fundus: the browser could not prepare page ' . $p['url'] . ': ' . $p['error']);
			}
			if (is_string($p['html'] ?? null) && $p['html'] !== '') {
				$have[strtok($p['url'], '#') ?: $p['url']] = $p['html'];
			}
		}
		$queue = PageConverter::pageLinks($html, $url);
		if ($queue === []) {
			return $body;
		}
		$seen = [strtok($url, '#') ?: $url => true];
		$parts = [$body];
		$n = 1;
		while ($queue !== [] && $n < PageConverter::MAX_PAGES) {
			$u = (string)array_key_first($queue);
			$label = $queue[$u];
			unset($queue[$u]);
			if (isset($seen[$u])) {
				continue;
			}
			$seen[$u] = true;
			$n++;
			$head = '## ' . ClipMarkdown::inline($label !== '' ? $label : $this->l->t('Page %s', [$n]));
			$ph = $have[$u] ?? null;
			$loadedHere = $ph === null;
			if ($ph === null) {
				try {
					$ph = $this->fetch($u, self::PAGE_MAX, 25, 'text/html');
				} catch (\Throwable $e) {
					$parts[] = $head . "\n\n" . $this->l->t('This page could not be loaded: %s', ['<' . $u . '>']);
					continue;
				}
			}
			// Loaded here (the browser did not send it) and only for subscribers: the page holds
			// the subscription offer, not the article – say so instead of taking it
			if ($loadedHere && PageConverter::locked($ph) && PageConverter::convert($ph, $u, null, false, null, false)['chars'] < self::TEASER_CHARS) {
				$parts[] = $head . "\n\n*" . $this->l->t('This page is for subscribers only and could not be loaded: %s', ['<' . $u . '>']) . '*';
				continue;
			}
			$t0img = microtime(true);
			$c = PageConverter::convert($ph, $u, $this->imageSaver($folder, $slug, $images, $first, $u), false,
				function (array $urls) use ($t0img): void {
					$ts = microtime(true);
					$this->prefetch($urls, $t0img);
					$this->imgSecs += microtime(true) - $ts;
				}, false);   // no second lead text and title picture
			$this->prefetched = [];
			// the page's own first heading is often its name in the list of pages: once is enough
			// (1.2.2.7, Jo: golem.de showed every page heading twice)
			$parts[] = $head . "\n\n" . self::withoutHeading($c['markdown'], $label);
			foreach (PageConverter::pageLinks($ph, $u) as $k => $v) {
				if (!isset($seen[$k]) && !isset($queue[$k])) {
					$queue[$k] = $v;   // a page that only names the next one (rel="next")
				}
			}
		}
		$md = implode("\n\n", $parts);
		// The article's list of its own pages and its page links ("1. Automotive: …", "2", "Next
		// page"): away – lines made only of links to pages of this article (compared like
		// pageLinks() does, so http/https or a missing port do not matter)
		$own = PageConverter::pageStem($url)[0];
		$isOwn = function (string $u) use ($own): bool {
			$s = PageConverter::pageStem($u)[0];
			return preg_replace('#:\d+(?=/)#', '', $s) === preg_replace('#:\d+(?=/)#', '', $own);
		};
		$lines = [];
		foreach (explode("\n", $md) as $line) {
			$rest = preg_replace('/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/', '', $line) ?? $line;
			if (preg_match_all('/\[[^\]\n]*\]\(([^)\s]+)\)/', $rest, $m) && trim(preg_replace('/\[[^\]\n]*\]\([^)\s]+\)/', '', $rest) ?? '') === ''
				&& count(array_filter($m[1], $isOwn)) === count($m[1])) {
				continue;
			}
			$lines[] = $line;
		}
		$md = implode("\n", $lines);
		return preg_replace("/\n{3,}/", "\n\n", $md) ?? $md;
	}

	/** $md without its first line when that is a heading saying the same as $label (case, marks and spaces aside). */
	/**
	 * A converted document's own main heading when it does not stand at the very top (1.2.3.5): the
	 * title MiniMark reported (its first heading), else the text of the first "# " line. '' when the
	 * document starts with a heading (that one becomes the title as before) or has no main heading.
	 */
	public static function ownHeading(string $body, string $said): string {
		// not a "# comment" in a code block
		$plain = preg_replace('/^(```|~~~)[^\n]*\n.*?^\1[ \t]*$/msu', '', $body) ?? $body;
		if (preg_match('/^\s*#{1,6}\s+\S/u', $body) || !preg_match('/^#[ \t]+(.+?)[ \t#]*$/mu', $plain, $h1)) {
			return '';
		}
		$said = ClipMarkdown::plainLine(trim($said));
		return mb_substr($said !== '' ? $said : ClipMarkdown::plainLine('# ' . $h1[1]), 0, 250);
	}

	public static function withoutHeading(string $md, string $label): string {
		$norm = static function (string $t): string {
			$t = preg_replace('/[*_`\\\\]+/u', '', $t) ?? $t;
			$t = preg_replace('/[\s\x{00A0}]+/u', ' ', $t) ?? $t;
			$t = preg_replace('/^[\s.:\x{2013}-]+|[\s.:\x{2013}-]+$/u', '', $t) ?? $t;
			return mb_strtolower($t);
		};
		$want = $norm($label);
		if ($want === '') {
			return $md;
		}
		$lead = ltrim($md);
		if (!preg_match('/^#{1,6}[ \t]+([^\n]*?)[ \t#]*(?:\n|$)/u', $lead, $m) || $norm($m[1]) !== $want) {
			return $md;
		}
		return ltrim(substr($lead, strlen($m[0])), "\n");
	}

	/**
	 * Fetches each picture and returns what the clip shows: a smaller copy embedded as text (JPEG,
	 * small SVGs as they are); null when that cannot be made – the web address stays.
	 */
	private function imageSaver(Folder $folder, string $slug, int &$count, string &$first, string $page = ''): callable {
		// The page the pictures are on goes along as "Referer": image servers (CDNs such as
		// cdni.…) often hand a picture out only to their own pages – without it they answered
		// 403 and the clip kept only the picture's web address (Jo, 1.0.4.73).
		$this->imgReferer = preg_match('#^https?://#i', $page) ? $page : '';
		$total = 0;
		$imgDir = null;
		$start = microtime(true);
		return function (string $src, int $n) use ($folder, $slug, &$total, &$count, &$imgDir, &$first, $start): ?string {
			$ts = microtime(true);
			try {
				return $this->saveImage($src, $n, $folder, $slug, $total, $count, $imgDir, $first, $start);
			} finally {
				$this->imgSecs += microtime(true) - $ts;
			}
		};
	}

	/** The page whose pictures are fetched (sent as Referer, see imageSaver). */
	private string $imgReferer = '';

	/** Headers for fetching a picture: like a browser showing it on its page. */
	private function imgHeaders(): array {
		$h = ['User-Agent' => self::UA, 'Accept-Language' => 'de,en;q=0.8', 'Accept' => self::IMG_ACCEPT,
			'Sec-Fetch-Dest' => 'image', 'Sec-Fetch-Mode' => 'no-cors'];
		if ($this->imgReferer !== '') {
			$h['Referer'] = $this->imgReferer;
			$h['Sec-Fetch-Site'] = 'cross-site';
		}
		return $h;
	}

	/** Seconds spent on the pictures of the clip being saved. */
	private float $imgSecs = 0.0;

	/** Pictures fetched ahead, all at the same time: address → [bytes, mime] or null (failed). */
	private array $prefetched = [];

	/**
	 * Fetches the pictures of a page at the same time (8 at once) instead of one after the other –
	 * a page with 10 pictures took 10 × the time of one before. Nextcloud's own client (it keeps
	 * the rules about addresses in the local network). Same limits: 8 s each, 20 s in all.
	 */
	/** A response header as text – the responses of parallel requests give it as a list. */
	private static function headerText(object $resp, string $name): string {
		if (method_exists($resp, 'getHeaderLine')) {
			return (string)$resp->getHeaderLine($name);
		}
		$h = $resp->getHeader($name);
		return is_array($h) ? (string)($h[0] ?? '') : (string)$h;
	}

	private function prefetch(array $urls, float $start): void {
		$urls = array_values(array_filter($urls, fn ($u) => preg_match('#^https?://#i', $u) && !array_key_exists($u, $this->prefetched)));
		if ($urls === []) {
			return;
		}
		try {
			$client = $this->http->newClient();
		} catch (\Throwable $e) {
			return;
		}
		if (!method_exists($client, 'getAsync')) {
			return;   // older Nextcloud: one after the other, as before
		}
		foreach (array_chunk($urls, 8) as $batch) {
			$left = 20 - (microtime(true) - $start);
			if ($left < 1 || $this->toBrowser) {
				return;
			}
			$came = $unread = 0;
			$promises = [];
			foreach ($batch as $u) {
				try {
					$promises[$u] = $client->getAsync($u, [
						'timeout' => (int)min(8, ceil($left)),
						'connect_timeout' => (int)min(5, ceil($left)),
						'headers' => $this->imgHeaders(),
					]);
				} catch (\Throwable $e) {
					// not started: fetched later one by one, as before
				}
			}
			foreach ($promises as $u => $p) {
				try {
					$resp = $p->wait(true);
					$body = $resp->getBody();
					$body = is_resource($body) ? (string)stream_get_contents($body, self::IMAGE_MAX + 1) : (string)$body;
					$this->prefetched[$u] = strlen($body) > self::IMAGE_MAX ? null
						: [$body, strtolower(trim(explode(';', self::headerText($resp, 'Content-Type'))[0]))];
					$came++;
					$unread += self::readable($body) ? 0 : 1;
				} catch (\Throwable $e) {
					$this->prefetched[$u] = null;   // the web address stays in the page
				}
			}
			// a whole batch this server cannot read: the page's other pictures are the same – not fetched twice (rule 1)
			$this->toBrowser = $came >= 3 && $unread === $came;
		}
	}

	/** The page's pictures come in a format this server cannot read: the browser fetches and converts them. */
	private bool $toBrowser = false;

	/** Can GD or ImageMagick read it? Only the formats known to be missing at times are looked at; anything else counts as yes. */
	public static function readable(string $bytes): bool {
		$webp = strncmp($bytes, 'RIFF', 4) === 0 && substr($bytes, 8, 4) === 'WEBP';
		$avif = in_array(substr($bytes, 4, 8), ['ftypavif', 'ftypavis'], true);
		if ((!$webp && !$avif) || class_exists(\Imagick::class)) {
			return true;
		}
		$types = function_exists('imagetypes') ? imagetypes() : 0;
		return ($types & ($webp ? IMG_WEBP : (defined('IMG_AVIF') ? IMG_AVIF : 0))) !== 0;
	}

	/** One picture of imageSaver(): fetch it and return what the clip shows. */
	private function saveImage(string $src, int $n, Folder $folder, string $slug, int &$total, int &$count, ?Folder &$imgDir, string &$first, float $start): ?string {
		// One that hangs must not hold up the clip: after 20 s in all, the rest keep their web
		// address (fetched ahead pictures are already here).
		$left = 20 - (microtime(true) - $start);
		if (!preg_match('#^https?://#i', $src) || $total > self::IMAGES_TOTAL) {
			return null;
		}
		if (($left < 1 || $this->toBrowser) && !isset($this->prefetched[$src])) {
			return null;   // out of time, or not for this server: the browser's
		}
		if (array_key_exists($src, $this->prefetched)) {
			if ($this->prefetched[$src] === null) {
				return null;   // could not be fetched in time
			}
			[$bytes, $mime] = $this->prefetched[$src];
		} else {
			try {
				[$bytes, $mime] = $this->fetchBinary($src, self::IMAGE_MAX, (int)min(8, ceil($left)), self::IMG_ACCEPT);
			} catch (\Throwable $e) {
				return null;
			}
		}
		$ext = self::imageExt($mime, $src);
		if ($ext === null || strlen($bytes) < 200) {
			return null;
		}
		$total += strlen($bytes);
		// Only into the clip itself, smaller (1.0.2.24): no files next to it that stay behind when
		// the clip is deleted, and the clip shows its pictures anywhere (Obsidian, other editors).
		// A picture that cannot be converted keeps its web address.
		$data = $ext === 'svg' ? self::embeddedSvg($bytes) : self::embedded($bytes);
		if ($data !== null && $this->embeddedBytes + strlen($data) > self::roomFor()) {
			return null;   // rule 4
		}
		if ($data !== null) {
			$count++;
			$this->embeddedBytes += strlen($data);
		}
		return $data;
	}

	/** A small SVG (logos, diagrams) as it is, embedded as text. */
	private static function embeddedSvg(string $bytes): ?string {
		return strlen($bytes) <= 300 * 1024 && stripos($bytes, '<svg') !== false
			? 'data:image/svg+xml;base64,' . base64_encode($bytes) : null;
	}

	/**
	 * Preview for the list: the first picture the clip shows (embedded or a file next to it) as a
	 * small square JPEG, or null. Follows the clip's content – change the first picture, the
	 * preview changes with it.
	 */
	public function thumb(string $uid, int $id, int $size = 240): ?string {
		$home = $this->root->getUserFolder($uid);
		$f = $home->getById($id)[0] ?? null;
		if (!$f instanceof \OCP\Files\File) {
			return null;
		}
		// music: the cover in the file (1.1.0.66) – the list's preview and, larger, the player's picture
		if (AudioTags::isAudio((string)$f->getMimetype(), $f->getName())) {
			$h = $f->fopen('rb');
			if ($h === false) {
				return null;
			}
			try {
				$c = AudioTags::read($h)['cover'];
			} finally {
				fclose($h);
			}
			if ($c === null) {
				// none in the file: one from the internet, when the user switched that on (1.1.1.8)
				$oc = \OCP\Server::get(OnlineCovers::class);
				$doc = $oc->enabled($uid) ? $this->store->getDoc($id) : null;
				$ak = $doc === null ? null
					: SearchService::albumKeyOf(AudioTags::slots((string)($this->store->contents([$id])[$id] ?? '')), (string)$doc['path']);
				$bytes = $ak === null ? null : $oc->picture($ak);
				if ($bytes === null) {
					return null;
				}
				$c = ['data' => $bytes, 'mime' => str_starts_with($bytes, "\x89PNG") ? 'image/png' : 'image/jpeg'];
			}
			return self::square($c['data'], max(64, min(1024, $size))) ?? ($c['mime'] === 'image/jpeg' ? $c['data'] : null);
		}
		// Only the head of the file: the preview is one of the first pictures, and a converted
		// magazine with all its pictures embedded can be far bigger than any limit (24 MB, 1.0.4.37).
		// A picture cut off at the end of the head does not decode and is skipped.
		$head = '';
		$h = $f->fopen('rb');
		if ($h !== false) {
			$head = (string)stream_get_contents($h, 16 * 1024 * 1024);
			fclose($h);
		}
		// both ways of writing a picture, in order (MiniMark writes sized pictures as <img>; 1.0.4.20)
		$srcs = array_values(array_filter(TextExtractor::imageSources($head), fn ($t) => $t !== ''));
		if ($srcs === []) {
			return null;
		}
		$dir = dirname((string)$home->getRelativePath($f->getPath()));
		foreach (array_slice($srcs, 0, 10) as $t) {
			$bytes = null;
			if (stripos($t, 'data:') === 0) {
				$bytes = base64_decode((string)preg_replace('/\s+/', '', substr($t, (int)strpos($t, ',') + 1)), true);
			} elseif (!preg_match('#^[a-z][a-z0-9+.-]*:#i', $t)) {
				$rel = rawurldecode((string)preg_replace('/[?#].*$/', '', $t));
				$parts = [];
				foreach (explode('/', (str_starts_with($rel, '/') ? '' : $dir . '/') . $rel) as $seg) {
					if ($seg === '..') {
						array_pop($parts);
					} elseif ($seg !== '' && $seg !== '.') {
						$parts[] = $seg;
					}
				}
				try {
					$n = $home->get(implode('/', $parts));
					if ($n instanceof \OCP\Files\File && $n->getSize() <= self::IMAGE_MAX) {
						$bytes = (string)$n->getContent();
						if (self::square($bytes, 240) === null) {
							// a format GD cannot read (WebP, AVIF, HEIC on some servers): Nextcloud's previews
							$bytes = (string)\OCP\Server::get(\OCP\IPreview::class)->getPreview($n, 480, 480)->getContent();
						}
					}
				} catch (\Throwable $e) {
					$bytes = null;
				}
			}
			$jpg = is_string($bytes) && $bytes !== '' ? self::square($bytes, 240) : null;
			// an (almost) empty square – a blank page taken over as a picture – shows nothing: try the next one
			if ($jpg !== null && !self::blank($jpg)) {
				return $jpg;
			}
		}
		return null;
	}

	/** True when a picture is (almost) one flat colour: hardly any pixel differs from the average. */
	private static function blank(string $bytes): bool {
		$im = function_exists('imagecreatefromstring') ? @imagecreatefromstring($bytes) : false;
		if ($im === false) {
			return false;
		}
		// single pixels on a 48 × 48 grid (no averaging: fine texture or noise would blur into one grey)
		$w = imagesx($im);
		$h = imagesy($im);
		$v = [];
		for ($y = 0; $y < 48; $y++) {
			for ($x = 0; $x < 48; $x++) {
				$c = imagecolorat($im, (int)(($x + 0.5) * $w / 48), (int)(($y + 0.5) * $h / 48));
				$v[] = (($c >> 16) & 255) * 0.3 + (($c >> 8) & 255) * 0.59 + ($c & 255) * 0.11;
			}
		}
		imagedestroy($im);
		$avg = array_sum($v) / count($v);
		$off = count(array_filter($v, fn ($p) => abs($p - $avg) > 24));
		return $off < count($v) * 0.01;
	}

	/** Square JPEG of the middle of a picture (null when GD cannot read it). */
	public static function square(string $bytes, int $size): ?string {
		if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
			return null;
		}
		$im = @imagecreatefromstring($bytes);
		if ($im === false) {
			return null;
		}
		$w = imagesx($im);
		$h = imagesy($im);
		$side = min($w, $h);
		$out = imagecreatetruecolor($size, $size);
		imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
		imagecopyresampled($out, $im, 0, 0, (int)(($w - $side) / 2), (int)(($h - $side) / 2), $size, $size, $side, $side);
		ob_start();
		imagejpeg($out, null, 80);
		$jpg = (string)ob_get_clean();
		imagedestroy($im);
		imagedestroy($out);
		return $jpg === '' ? null : $jpg;
	}

	/** A smaller JPEG copy as data: address (null when GD cannot read the image). */
	public static function embedded(string $bytes): ?string {
		if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
			return self::embeddedImagick($bytes);
		}
		$im = @imagecreatefromstring($bytes);
		if ($im === false) {
			return self::embeddedImagick($bytes);   // WebP, AVIF, HEIC where GD cannot read them
		}
		$w = imagesx($im);
		$h = imagesy($im);
		$f = min(1, self::EMBED_W / max(1, $w), self::EMBED_H / max(1, $h));
		$nw = max(1, (int)round($w * $f));
		$nh = max(1, (int)round($h * $f));
		$out = imagecreatetruecolor($nw, $nh);
		// transparent parts (PNG, GIF) on white, not black
		imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
		imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
		ob_start();
		imagejpeg($out, null, self::EMBED_Q);
		$jpg = (string)ob_get_clean();
		imagedestroy($im);
		imagedestroy($out);
		return $jpg === '' ? null : 'data:image/jpeg;base64,' . base64_encode($jpg);
	}

	/**
	 * A picture from the web for the browser to convert (formats this server cannot read): the
	 * bytes as they come, only pictures, through Nextcloud's own client (no local network).
	 *
	 * @return array{0:string,1:string} bytes and MIME type
	 */
	public function webImage(string $url, string $page = '', bool $long = false): array {
		$this->imgReferer = preg_match('#^https?://#i', $page) ? $page : '';   // see imageSaver
		if (!preg_match('#^https?://#i', $url)) {
			throw new \InvalidArgumentException('not a web address');
		}
		[$bytes, $mime] = $this->fetchBinary($url, $long ? self::LATER_MAX : self::IMAGE_MAX, $long ? 60 : 15, self::IMG_ACCEPT);
		if (!str_starts_with($mime, 'image/') && self::imageExt($mime, $url) === null) {
			throw new \InvalidArgumentException('not a picture');
		}
		return [$bytes, str_starts_with($mime, 'image/') ? $mime : 'application/octet-stream'];
	}

	private const LATER_MAX = 60 * 1024 * 1024;   // one picture that was too slow or too large before: with more time
	/** Bytes of the pictures put into the clip being made. */
	private int $embeddedBytes = 0;

	/**
	 * How large a clip may become, in bytes. Saving one takes about 5 times its size in memory (measured: 91 MB went through
	 * with PHP's 512 MB, 114 MB did not), and PHP takes no request beyond post_max_size. The browser warns of it when own photos
	 * are chosen (data-photo-rule in templates/app.php).
	 */
	public static function roomFor(bool $sent = false): int {
		$bytes = function (string $key): int {
			$v = trim((string)ini_get($key));
			$n = (int)$v * ([ 'k' => 1024, 'm' => 1048576, 'g' => 1073741824][strtolower(substr($v, -1))] ?? 1);
			return $n > 0 ? $n : PHP_INT_MAX;   // -1 or 0: no limit
		};
		$room = min(200 * 1048576, intdiv($bytes('memory_limit'), 11) * 2);
		return $sent ? min($room, $bytes('post_max_size')) : $room;
	}

	/**
	 * Puts pictures' data in place of their web addresses – only where the address is a picture's ("![…](url"), not a link's
	 * target: a link to the same picture (to see it large) keeps it. All in one pass; $room: how large the clip may become.
	 *
	 * @param array<string,string> $data address => data
	 * @param array<string,true> $done the addresses put in
	 */
	public static function putPictures(string $md, array $data, int $room, ?array &$done = null): string {
		$done = [];
		$size = strlen($md);
		return preg_replace_callback('/(!\[[^\]\n]*\]\(\s*<?)(https?:\/\/[^\s)>]+)(?=>?[\s)])/u', function (array $m) use ($data, $room, &$done, &$size): string {
			$d = $data[$m[2]] ?? null;
			if ($d === null || $size + strlen($d) > $room) {
				return $m[0];
			}
			$size += strlen($d);
			$done[$m[2]] = true;
			return $m[1] . $d;
		}, $md) ?? $md;
	}

	/**
	 * The one place that puts pictures into a finished clip (rule 2): reads it as it is now, writes it once. Someone else
	 * writing just then (MiniMark, a sync client): tried again. Returns the addresses put in.
	 *
	 * @param array<string,string> $data
	 * @return array<string,true>
	 */
	private function writePictures(string $uid, int $fileId, array $data): array {
		for ($try = 1; ; $try++) {   // commits: after the answer, one per picture collected
			$f = $this->root->getUserFolder($uid)->getById($fileId)[0] ?? null;
			if (!$f instanceof File) {
				throw new \InvalidArgumentException($this->l->t('The file was not found.'));
			}
			try {
				$md = (string)$f->getContent();
				if (!preg_match('/\A---[\s\S]*?\nfundus:\s*clip\s*\n/', substr($md, 0, 20000))) {
					throw new \InvalidArgumentException('not a clip');
				}
				$md = self::putPictures($md, $data, self::roomFor(), $done);
				if ($done !== []) {
					\OCA\Fundus\Listener\FileEventListener::$indexLater = true;   // the text stays the same: indexed once, below
					try {
						$f->putContent($md);
					} finally {
						\OCA\Fundus\Listener\FileEventListener::$indexLater = false;
					}
					unset($md);
					$this->indexer->indexAfterResponse($f, $uid);
				}
				return $done;
			} catch (\OCP\Lock\LockedException $e) {
				if ($try >= 5) {
					throw $e;
				}
				sleep(2);
			}
		}
	}

	/** The file in the temp folder that collects the browser's pictures; cleaned up with the waiting clips (stash()). */
	private static function partFile(string $uid, int $fileId, string $part): string {
		return rtrim(sys_get_temp_dir(), '/') . '/fundus-stash-' . hash('sha256', $uid . "\n" . $fileId . "\n" . $part) . '.part';
	}

	/**
	 * The browser converted pictures that stayed web addresses: they take the address' place in the clip (only Fundus clips of
	 * this user; only JPEG data, at most 4 MB each). They come in several requests with the same $part and are written with the
	 * last one. Without $part (a window still open from before 1.3.5.2): written with each request, as then.
	 *
	 * @param list<array{url:string,data:string}> $items
	 */
	public function embedWeb(string $uid, int $fileId, array $items, bool $last = true, string $part = ''): array {
		$t0 = microtime(true);
		$file = preg_match('/^[a-f0-9]{24}$/', $part) ? self::partFile($uid, $fileId, $part) : '';
		$data = [];
		foreach ($items as $it) {
			$u = is_array($it) ? (string)($it['url'] ?? '') : '';
			$d = is_array($it) ? (string)($it['data'] ?? '') : '';
			if ($u !== '' && strlen($d) <= 4 * 1024 * 1024 && preg_match('#^data:image/jpeg;base64,[A-Za-z0-9+/=]+$#D', $d)) {
				$data[$u] = $d;
			}
		}
		if ($file !== '' && !$last) {
			$out = '';
			foreach ($data as $u => $d) {
				$out .= json_encode([$u, $d], JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) . "\n";
			}
			if ((int)@filesize($file) + strlen($out) > self::roomFor()) {
				return ['embedded' => 0, 'over' => count($data)];   // rule 4: the clip is full, the dialog says so
			}
			if (@file_put_contents($file, $out, FILE_APPEND | LOCK_EX) !== strlen($out)) {
				throw new \RuntimeException('The pictures could not be kept.');   // the temp folder is full: the browser sees which are missing
			}
			return ['embedded' => 0, 'kept' => count($data), 'seconds' => round(microtime(true) - $t0, 1)];
		}
		if ($file !== '' && ($h = @fopen($file, 'rb')) !== false) {
			while (($line = fgets($h)) !== false) {
				$x = json_decode($line, true);
				if (is_array($x) && count($x) === 2) {
					$data[(string)$x[0]] = (string)$x[1];
				}
			}
			fclose($h);
		}
		$done = $data === [] ? [] : $this->writePictures($uid, $fileId, $data);
		if ($file !== '') {
			@unlink($file);   // only now: a write that failed can be tried again
		}
		$this->logger->info(sprintf('Fundus: %d pictures embedded in %.1f s', count($done), microtime(true) - $t0));
		return ['embedded' => count($done), 'over' => count($data) - count($done), 'seconds' => round(microtime(true) - $t0, 1)];
	}

	/**
	 * Pictures that were too slow or too large for the time a person waits: up to 60 s and 60 MB each, 4 minutes in all. An
	 * ordinary request the dialog does not wait for; it goes on when the window is closed. left: what this server could load
	 * but not read, or did not get to – the browser converts those, if it is still there.
	 *
	 * @param list<string> $urls
	 */
	public function late(string $uid, int $fileId, array $urls, string $page = ''): array {
		ignore_user_abort(true);
		@set_time_limit(600);
		$this->imgReferer = preg_match('#^https?://#i', $page) ? $page : '';
		$t0 = microtime(true);
		$data = [];
		$left = [];
		foreach (array_slice(array_values(array_unique(array_filter($urls, 'is_string'))), 0, PageConverter::MAX_IMAGES) as $u) {
			if (!preg_match('#^https?://#i', $u)) {
				continue;
			}
			if (microtime(true) - $t0 > 240) {
				$left[] = $u;   // out of time here: the browser, if it is still there
				continue;
			}
			try {
				[$bytes, $mime] = $this->fetchBinary($u, self::LATER_MAX, 60, self::IMG_ACCEPT);
			} catch (\Throwable $e) {
				continue;   // keeps its web address
			}
			$ext = self::imageExt($mime, $u);
			$d = $ext === null ? null : ($ext === 'svg' ? self::embeddedSvg($bytes) : self::embedded($bytes));
			unset($bytes);
			if ($d !== null) {
				$data[$u] = $d;
			} elseif ($ext !== null) {
				$left[] = $u;
			}
		}
		$done = $data === [] ? [] : $this->writePictures($uid, $fileId, $data);
		$this->logger->info(sprintf('Fundus: %d of %d slow pictures put into the clip (%.1f s), %d for the browser', count($done), count($urls), microtime(true) - $t0, count($left)));
		return ['embedded' => count($done), 'left' => $left];
	}

	/**
	 * A photo the browser cannot read itself (HEIC in Chrome, …), for the collect dialog's "Photos"
	 * (1.0.4.31): turned upright, made smaller by the rule for embedded pictures, without its hidden
	 * data – and what that data said: when it was taken and where (for the caption the browser writes).
	 *
	 * @return array{src:string, taken?:string, lat?:float, lon?:float}
	 */
	public function photo(string $bytes): array {
		if ($bytes === '' || strlen($bytes) > 60 * 1024 * 1024) {
			throw new \InvalidArgumentException('No photo, or more than 60 MB.');
		}
		$meta = [];
		$src = null;
		if (class_exists(\Imagick::class)) {
			try {
				$im = new \Imagick();
				$im->readImageBlob($bytes);
				$im->setIteratorIndex(0);
				$p = $im->getImageProperties('exif:*');
				$meta = self::photoMeta(
					(string)($p['exif:DateTimeOriginal'] ?? $p['exif:DateTimeDigitized'] ?? $p['exif:DateTime'] ?? ''),
					(string)($p['exif:GPSLatitude'] ?? ''), (string)($p['exif:GPSLatitudeRef'] ?? ''),
					(string)($p['exif:GPSLongitude'] ?? ''), (string)($p['exif:GPSLongitudeRef'] ?? ''),
				);
				switch ($im->getImageOrientation()) {
					case \Imagick::ORIENTATION_BOTTOMRIGHT:
						$im->rotateImage('#000', 180);
						break;
					case \Imagick::ORIENTATION_RIGHTTOP:
						$im->rotateImage('#000', 90);
						break;
					case \Imagick::ORIENTATION_LEFTBOTTOM:
						$im->rotateImage('#000', -90);
						break;
				}
				$im->setImageOrientation(\Imagick::ORIENTATION_TOPLEFT);
				$im->stripImage();
				$src = self::embeddedImagick($im->getImageBlob());
				$im->clear();
			} catch (\Throwable $e) {
				$src = null;
			}
		}
		if ($src === null && function_exists('imagecreatefromstring')) {
			// GD (JPEG, PNG, GIF, WebP): the hidden data read with exif_read_data where there is one
			$exif = function_exists('exif_read_data') ? @exif_read_data('data://image/jpeg;base64,' . base64_encode($bytes)) : false;
			if (is_array($exif)) {
				$rat = fn ($a) => is_array($a) ? implode(',', $a) : '';
				$meta = self::photoMeta((string)($exif['DateTimeOriginal'] ?? $exif['DateTime'] ?? ''),
					$rat($exif['GPSLatitude'] ?? null), (string)($exif['GPSLatitudeRef'] ?? ''),
					$rat($exif['GPSLongitude'] ?? null), (string)($exif['GPSLongitudeRef'] ?? ''));
			}
			$im = @imagecreatefromstring($bytes);
			if ($im !== false) {
				$turn = [3 => 180, 6 => -90, 8 => 90][(int)(is_array($exif) ? ($exif['Orientation'] ?? 1) : 1)] ?? 0;
				if ($turn !== 0) {
					$r = imagerotate($im, $turn, 0);
					if ($r !== false) {
						imagedestroy($im);
						$im = $r;
					}
				}
				ob_start();
				imagepng($im);
				$png = (string)ob_get_clean();
				imagedestroy($im);
				$src = self::embedded($png);
			}
		}
		if ($src === null) {
			throw new \InvalidArgumentException('This photo format cannot be read on the server.');
		}
		return ['src' => $src] + $meta;
	}

	/** Date taken and place from the photo's hidden data ("47/1, 37/1, 5233/100" + "N"). */
	private static function photoMeta(string $taken, string $lat, string $latRef, string $lon, string $lonRef): array {
		$out = [];
		if (preg_match('/^\d{4}:\d\d:\d\d \d\d:\d\d(:\d\d)?/', trim($taken))) {
			$out['taken'] = trim($taken);
		}
		$deg = function (string $v): ?float {
			$parts = array_map('trim', explode(',', $v));
			if (count($parts) !== 3) {
				return null;
			}
			$n = [];
			foreach ($parts as $x) {
				[$a, $b] = array_pad(explode('/', $x), 2, '1');
				if (!is_numeric($a) || !is_numeric($b) || (float)$b === 0.0) {
					return null;
				}
				$n[] = (float)$a / (float)$b;
			}
			return $n[0] + $n[1] / 60 + $n[2] / 3600;
		};
		$la = $deg($lat);
		$lo = $deg($lon);
		if ($la !== null && $lo !== null && !($la === 0.0 && $lo === 0.0)) {
			$out['lat'] = round(strtoupper(trim($latRef)) === 'S' ? -$la : $la, 6);
			$out['lon'] = round(strtoupper(trim($lonRef)) === 'W' ? -$lo : $lo, 6);
		}
		return $out;
	}

	/** Same with ImageMagick (Nextcloud's previews use it; it reads WebP, AVIF, HEIC …). */
	private static function embeddedImagick(string $bytes): ?string {
		if (!class_exists(\Imagick::class)) {
			return null;
		}
		try {
			$im = new \Imagick();
			$im->readImageBlob($bytes);
			$im->setIteratorIndex(0);   // first frame (animated GIF/WebP)
			$w = $im->getImageWidth();
			$h = $im->getImageHeight();
			$f = min(1, self::EMBED_W / max(1, $w), self::EMBED_H / max(1, $h));
			if ($f < 1) {
				$im->thumbnailImage(max(1, (int)round($w * $f)), max(1, (int)round($h * $f)));
			}
			$im->setImageBackgroundColor('white');
			$im = $im->mergeImageLayers(\Imagick::LAYERMETHOD_FLATTEN);
			$im->setImageFormat('jpeg');
			$im->setImageCompressionQuality(self::EMBED_Q);
			$jpg = $im->getImageBlob();
			$im->clear();
			return $jpg === '' ? null : 'data:image/jpeg;base64,' . base64_encode($jpg);
		} catch (\Throwable $e) {
			return null;
		}
	}

	/**
	 * Pasted content lacks the head of its page: its title, title picture, lead text and author come from there (free to load also for
	 * paywalled articles). Used when saving and for the title proposed before (titleFor()).
	 */
	private function withHead(string $html, string $url): string {
		if (PageConverter::metaTags($html) !== '') {
			return $html;
		}
		try {
			$head = PageConverter::metaTags($this->fetch($url, 2 * 1024 * 1024, 8, 'text/html'));
			if ($head !== '') {
				return preg_match('/<head\b[^>]*>/i', $html)
					? preg_replace('/<head\b[^>]*>/i', '$0' . "\n" . str_replace(['\\', '$'], ['\\\\', '\\$'], $head), $html, 1) ?? $html
					: $head . $html;
			}
		} catch (\Throwable $e) {
			// without them
		}
		return $html;
	}

	/**
	 * THE TITLE BEFORE SAVING (1.3.6.11, Jo: "show the title made from the article in the title field already, in grey") – tests:
	 * tests/server/collect_title.php, tests/ui/collect_title.js.
	 *  1. It is the title collect() gives a clip without one of its own: the same functions on the same page (convert()/teaser(), nameOf()),
	 *     nothing of its own – else the grey line would promise another name than the file gets.
	 *  2. Nothing is written, no picture is loaded.
	 *  3. A page that cannot be read gets no proposal ('') – an address made into words would look like the article's title. No error: whoever
	 *     saves is told then. A PDF neither: it keeps its own name.
	 *  4. The field stays empty: the grey text is no value, and saving works the title out again (the page may have changed).
	 * $in: kind, url, html, pasted, text, tabTitle as for collect().
	 */
	public function titleFor(array $in): string {
		$kind = (string)($in['kind'] ?? '');
		$url = trim((string)($in['url'] ?? ''));
		$html = (string)($in['html'] ?? '');
		$tab = trim((string)($in['tabTitle'] ?? ''));
		if ($kind === 'clip' && $url === '') {
			return ClipMarkdown::titleFrom((string)($in['text'] ?? ''));
		}
		if (!in_array($kind, ['link', 'clip', 'page', 'full'], true) || strlen($html) > self::PAGE_MAX) {
			return '';
		}
		try {
			$url = $this->checkUrl($url);
			$own = trim($html) === '';
			if ($own) {
				$html = $this->fetch($url, self::PAGE_MAX, 15, 'text/html');
			}
			if (strncmp($html, '%PDF', 4) === 0 || self::looksPdf($url, $html)) {
				return '';
			}
			if ($kind === 'link' || $kind === 'clip' || !$this->pageAvailable()) {
				return PageConverter::nameOf('', $html, $url, $tab);
			}
			if (!$own && !empty($in['pasted'])) {
				$html = $this->withHead($html, $url);
			}
			PageConverter::$fetchText = null;   // no tables from other sites for a title
			$conv = PageConverter::convert($html, $url, null, $kind === 'full');
			if ($own && $kind === 'page' && PageConverter::locked($html) && $conv['chars'] < self::TEASER_CHARS) {
				$conv = PageConverter::teaser($html, $url, null);
			}
			return PageConverter::nameOf($conv['title'], $html, $url, $tab);
		} catch (\Throwable $e) {
			return '';
		}
	}

	/** Title of a page (from the page the browser brought, or loaded quickly; its address if none). */
	private function fetchTitle(string $url, string $html, string $tab = ''): string {
		try {
			return PageConverter::nameOf('', $html !== '' ? $html : $this->fetch($url, 2 * 1024 * 1024, 8, 'text/html'), $url, $tab);
		} catch (\Throwable $e) {
			return PageConverter::nameOf('', '', $url, $tab);
		}
	}

	private function fetch(string $url, int $max, int $timeout, string $want): string {
		[$body, $mime] = $this->fetchBinary($url, $max, $timeout);
		if ($want === 'text/html' && $mime !== '' && !preg_match('#html|xml|text/plain#i', $mime)) {
			throw new \InvalidArgumentException($this->l->t('This address is not a web page.'));
		}
		return $body;
	}

	/** @return array{0:string,1:string} body and MIME type */
	// (codes 413 too large, 504 too slow: for collectImage – such a picture gets a second, longer try)
	private function fetchBinary(string $url, int $max, int $timeout, ?string $accept = null): array {
		$headers = ['User-Agent' => self::UA, 'Accept-Language' => 'de,en;q=0.8'];
		if ($accept !== null) {
			$headers['Accept'] = $accept;
		}
		if ($accept === self::IMG_ACCEPT) {
			$headers = $this->imgHeaders();   // a picture: with the page it is on (Referer)
		}
		try {
			// Nextcloud's client: no addresses in the local network (unless the admin allows them).
			$resp = $this->http->newClient()->get($url, [
				'timeout' => $timeout,
				'connect_timeout' => min(5, $timeout),
				'headers' => $headers,
			]);
		} catch (\Throwable $e) {
			$this->logger->info('Fundus: fetching ' . $url . ' failed: ' . $e->getMessage());
			throw new \InvalidArgumentException($this->l->t('The page could not be loaded: %s', [self::shortErr($e)]), preg_match('/timed out|cURL error 28/i', $e->getMessage()) ? 504 : 0);
		}
		$len = (int)($resp->getHeader('Content-Length') ?: 0);
		if ($len > $max) {
			throw new \InvalidArgumentException($this->l->t('The page is too large.'), 413);
		}
		$body = $resp->getBody();
		$body = is_resource($body) ? (string)stream_get_contents($body, $max + 1) : (string)$body;
		if (strlen($body) > $max) {
			throw new \InvalidArgumentException($this->l->t('The page is too large.'), 413);
		}
		return [$body, strtolower(trim(explode(';', (string)$resp->getHeader('Content-Type'))[0]))];
	}

	private static function shortErr(\Throwable $e): string {
		$m = $e->getMessage();
		if (preg_match('/\b(\d{3})\b/', $m, $x) && (int)$x[1] >= 400) {
			return 'HTTP ' . $x[1];
		}
		return mb_substr(preg_replace('/\s+/', ' ', $m) ?? $m, 0, 120);
	}

	private static function imageExt(string $mime, string $url): ?string {
		$map = ['image/jpeg' => 'jpg', 'image/jpg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp',
			'image/svg+xml' => 'svg', 'image/avif' => 'avif', 'image/heic' => 'heic'];
		if (isset($map[$mime])) {
			return $map[$mime];
		}
		if (preg_match('/\.(jpe?g|png|gif|webp|svg|avif)(?:$|[?#])/i', $url, $m)) {
			return strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
		}
		return null;
	}

	/** ASCII name part for image files ("Über Flüge" → "ueber-fluege"). */
	public static function slug(string $s): string {
		$s = strtr(mb_strtolower($s), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
		$t = function_exists('iconv') ? @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) : false;
		$s = preg_replace('/[^a-z0-9]+/', '-', is_string($t) ? strtolower($t) : $s) ?? '';
		$s = trim(substr(trim($s, '-'), 0, 40), '-');
		return $s === '' ? 'bild' : $s;
	}

	// ------------------------------------------------------------------ helpers

	private function checkUrl(string $url): string {
		$url = trim($url);
		if ($url !== '' && !preg_match('#^[a-z][a-z0-9+.-]*://#i', $url) && preg_match('#^[\w.-]+\.[a-z]{2,}(/|$)#i', $url)) {
			$url = 'https://' . $url;   // "example.com/x"
		}
		if (!preg_match('#^https?://[^/\s]+#i', $url)) {
			throw new \InvalidArgumentException($this->l->t('Please enter a web address (https://…).'));
		}
		return $url;
	}

	/**
	 * The folder to collect into: "/Work/Clips" exactly so; a name without "/" lies in /Fundus.
	 * Missing folders are made (also several levels).
	 */
	private function folder(string $uid, string $input): Folder {
		$input = trim($input);
		if ($input === '') {
			throw new \InvalidArgumentException($this->l->t('Please choose a folder.'));
		}
		$path = str_starts_with($input, '/') ? $input : self::BASE . '/' . $input;
		$segs = [];
		foreach (explode('/', $path) as $seg) {
			$c = ClipMarkdown::cleanName($seg);
			if ($c !== '') {
				$segs[] = $c;
			}
		}
		if ($segs === []) {
			throw new \InvalidArgumentException($this->l->t('Please choose a folder.'));
		}
		$f = $this->root->getUserFolder($uid);
		foreach ($segs as $seg) {
			// same name with other upper/lower case: the existing folder
			$next = null;
			if ($f->nodeExists($seg)) {
				$next = $f->get($seg);
			} else {
				foreach ($f->getDirectoryListing() as $n) {
					if ($n instanceof Folder && mb_strtolower($n->getName()) === mb_strtolower($seg)) {
						$next = $n;
						break;
					}
				}
			}
			if ($next === null) {
				try {
					$next = $f->newFolder($seg);
				} catch (\Throwable $e) {
					throw new \InvalidArgumentException($this->l->t('The folder could not be created: %s', [$e->getMessage()]));
				}
			}
			if (!$next instanceof Folder) {
				throw new \InvalidArgumentException($this->l->t('“%s” is a file, not a folder.', [$seg]));
			}
			$f = $next;
		}
		return $f;
	}

	/** Path relative to the user's files ("/Fundus/…"). */
	private function userPath(string $uid, \OCP\Files\Node $n): string {
		$home = $this->root->getUserFolder($uid)->getPath();
		$p = $n->getPath();
		return str_starts_with($p, $home) ? substr($p, strlen($home)) : $p;
	}

	/** The time zone the app sent with the request ("Europe/Berlin"), '' without. */
	private string $zone = '';

	/**
	 * THE TIME A CLIP IS SAVED AT (1.3.6.2; Jo: the time of a collected mail was wrong): the clock of the device it is collected on. Nextcloud keeps a
	 * time zone per user, but only from its own sign-in form: with app passwords, sign-in by another service or an older account there is
	 * none, and the time was that of UTC, an hour or two early. So the app tells its zone with every collecting; it is remembered for what
	 * comes without (the iPhone shortcut). Test: server/collect_time.php
	 */
	public function atZone(string $uid, string $zone): void {
		if ($zone === '' || !in_array($zone, \DateTimeZone::listIdentifiers(\DateTimeZone::ALL_WITH_BC), true)) {
			return;
		}
		$this->zone = $zone;
		if ($this->config->getUserValue($uid, Application::APP_ID, 'zone', '') !== $zone) {
			$this->config->setUserValue($uid, Application::APP_ID, 'zone', $zone);
		}
	}

	private function timezone(string $uid): \DateTimeZone {
		foreach ([$this->zone, $this->config->getUserValue($uid, Application::APP_ID, 'zone', ''), $this->config->getUserValue($uid, 'core', 'timezone', ''),
			date_default_timezone_get()] as $z) {
			try {
				if ($z !== '') {
					return new \DateTimeZone($z);
				}
			} catch (\Throwable $e) {
				// an unknown name: the next one
			}
		}
		return new \DateTimeZone('UTC');
	}

	/** Date and time for the front matter, ISO style (Obsidian and others read it). */
	private function now(\DateTimeZone $tz): string {
		return (new \DateTime('now', $tz))->format('Y-m-d\TH:i');
	}

	/** @return list<string> */
	private function recent(string $uid): array {
		$list = json_decode($this->config->getUserValue($uid, Application::APP_ID, self::RECENT_KEY, '[]'), true);
		return is_array($list) ? array_values(array_filter($list, 'is_string')) : [];
	}

	private function touch(string $uid, string $path): void {
		$key = mb_strtolower($path);
		$list = array_values(array_filter($this->recent($uid), fn ($x) => mb_strtolower($x) !== $key));
		array_unshift($list, $path);
		$this->config->setUserValue($uid, Application::APP_ID, self::RECENT_KEY,
			json_encode(array_slice($list, 0, self::RECENT_MAX), JSON_UNESCAPED_UNICODE));
	}
}
